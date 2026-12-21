-- WYDO: in-app notifications and an email outbox.
--
-- How it fits together:
--   * Anything that should tell a user something calls public.notify_user(...).
--     It writes an in-app notification and, unless the user turned that kind of
--     email off, queues an email in public.email_outbox.
--   * The send-emails Edge Function drains the outbox. Until a provider is set
--     up it runs in "log" mode: it renders each email and marks it logged, and
--     sends nothing.
--   * Welcome happens here (on sign-up). Receipts, payment failures and
--     "video reviewed" are queued by the payments and recordings code by
--     calling notify_user. Practice reminders come from
--     public.queue_practice_reminders(), run once a day (see the bottom).
--
-- Depends on auth.users, public.profiles (0001) and private.is_admin (0003_accounts).

-- 1. In-app notifications ----------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('welcome', 'receipt', 'payment_failed', 'recording_reviewed', 'practice_reminder', 'call_reminder', 'general')),
  title text not null,
  body text not null default '',
  -- Where tapping goes, as an app path such as /journey. Never a full URL.
  link text check (link is null or link ~ '^/[^/]'),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  -- Stops the same event notifying twice (webhooks retry).
  dedupe_key text unique
);

create index notifications_user_created on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

create policy "Users read their own notifications"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

-- Users can only mark their own as read: no other column is writable.
create policy "Users mark their own notifications read"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
revoke all on public.notifications from anon, authenticated;
grant select, update (read_at) on public.notifications to authenticated;
grant all on public.notifications to service_role;

-- So the bell updates live.
alter publication supabase_realtime add table public.notifications;

-- 2. Email settings (and when the user was last seen, for reminders) --------

create table public.notification_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- "Your video was reviewed" and similar. Receipts and account emails always go.
  email_updates boolean not null default true,
  -- Practice and call reminders.
  email_reminders boolean not null default true,
  last_seen_at timestamptz not null default now(),
  last_reminded_at timestamptz
);

alter table public.notification_settings enable row level security;

create policy "Users read their own settings"
  on public.notification_settings for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users change their own settings"
  on public.notification_settings for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
revoke all on public.notification_settings from anon, authenticated;
grant select, update (email_updates, email_reminders, last_seen_at) on public.notification_settings to authenticated;
grant all on public.notification_settings to service_role;

-- 3. Email outbox -------------------------------------------------------------

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  to_email text not null,
  template text not null check (template in ('welcome', 'receipt', 'payment_failed', 'recording_reviewed', 'practice_reminder', 'call_reminder')),
  data jsonb not null default '{}',
  -- queued -> sending -> sent | logged (test mode) | skipped (not on the test list) | failed
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'logged', 'skipped', 'failed')),
  attempts int not null default 0,
  send_after timestamptz not null default now(),
  subject text,
  provider_id text,
  error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  dedupe_key text unique
);

create index email_outbox_due on public.email_outbox (send_after) where status = 'queued';

alter table public.email_outbox enable row level security;

-- Admins can see what went out. Nobody writes over the API; the Edge
-- Function uses the service role.
create policy "Admins read the outbox"
  on public.email_outbox for select to authenticated
  using ((select private.is_admin()));
revoke all on public.email_outbox from anon, authenticated;
grant select on public.email_outbox to authenticated;
grant all on public.email_outbox to service_role;

-- 4. notify_user: the one way to tell someone something ----------------------

create function public.notify_user(
  p_user uuid,
  p_kind text,
  p_title text,
  p_body text default '',
  p_link text default null,
  p_email_data jsonb default null,   -- null = in-app only
  p_dedupe_key text default null,
  p_send_after timestamptz default now()
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_email text;
  v_settings public.notification_settings;
  v_wants_email boolean := true;
begin
  insert into public.notifications (user_id, kind, title, body, link, dedupe_key)
  values (p_user, p_kind, p_title, coalesce(p_body, ''), p_link, p_dedupe_key)
  on conflict (dedupe_key) do nothing
  returning id into v_id;

  -- Already done for this event, or in-app only.
  if v_id is null or p_email_data is null or p_kind = 'general' then
    return v_id;
  end if;

  select email into v_email from auth.users where id = p_user;
  select * into v_settings from public.notification_settings where user_id = p_user;
  if p_kind in ('recording_reviewed') then
    v_wants_email := coalesce(v_settings.email_updates, true);
  elsif p_kind in ('practice_reminder', 'call_reminder') then
    v_wants_email := coalesce(v_settings.email_reminders, true);
  end if;

  if v_email is not null and v_wants_email then
    insert into public.email_outbox (user_id, to_email, template, data, send_after, dedupe_key)
    values (p_user, v_email, p_kind, p_email_data, coalesce(p_send_after, now()), p_dedupe_key)
    on conflict (dedupe_key) do nothing;
  end if;

  return v_id;
end;
$$;

-- Server-side only: triggers, the service role (Edge Functions, webhooks).
revoke execute on function public.notify_user(uuid, text, text, text, text, jsonb, text, timestamptz) from public, anon, authenticated;
grant execute on function public.notify_user(uuid, text, text, text, text, jsonb, text, timestamptz) to service_role;

-- 5. Welcome on sign-up ---------------------------------------------------------

create function private.welcome_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := coalesce(new.raw_user_meta_data ->> 'name', '');
begin
  insert into public.notification_settings (user_id) values (new.id) on conflict do nothing;
  perform public.notify_user(
    new.id, 'welcome', 'Welcome to WYDO School',
    'Start by trying the piece you want to play. The guide will help with the hard parts.',
    '/journey', jsonb_build_object('name', v_name), 'welcome:' || new.id
  );
  return new;
end;
$$;
revoke execute on function private.welcome_new_user() from public, anon, authenticated;

create trigger on_auth_user_created_welcome
  after insert on auth.users
  for each row execute function private.welcome_new_user();

-- 6. Sending: the Edge Function claims a batch, then reports back ------------

-- Takes up to p_limit due emails and marks them sending. Rows stuck in
-- sending for 10 minutes (a crashed run) go back in the queue first.
create function public.claim_emails(p_limit int default 20)
returns setof public.email_outbox
language plpgsql security definer set search_path = '' as $$
begin
  update public.email_outbox set status = 'queued'
  where status = 'sending' and send_after < now() - interval '10 minutes';

  return query
  update public.email_outbox o
  set status = 'sending', attempts = o.attempts + 1, send_after = now()
  where o.id in (
    select id from public.email_outbox
    where status = 'queued' and send_after <= now()
    order by send_after
    limit greatest(1, least(p_limit, 100))
    for update skip locked
  )
  returning o.*;
end;
$$;
revoke execute on function public.claim_emails(int) from public, anon, authenticated;
grant execute on function public.claim_emails(int) to service_role;

-- 7. Practice reminders -------------------------------------------------------

-- Students not seen for 3 days, reminded at most once a week. Returns how
-- many were queued.
create function public.queue_practice_reminders()
returns int
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_count int := 0;
  v_days int;
begin
  for r in
    select s.user_id, s.last_seen_at, p.display_name
    from public.notification_settings s
    join public.profiles p on p.id = s.user_id
    where p.role = 'student'
      and s.last_seen_at < now() - interval '3 days'
      and (s.last_reminded_at is null or s.last_reminded_at < now() - interval '7 days')
  loop
    v_days := extract(day from now() - r.last_seen_at)::int;
    perform public.notify_user(
      r.user_id, 'practice_reminder', 'Ten minutes on the cello today?',
      'It''s been ' || v_days || ' days. Pick up where you left off.',
      '/journey',
      jsonb_build_object('name', r.display_name, 'days', v_days),
      'practice:' || r.user_id || ':' || to_char(now(), 'IYYY-IW')
    );
    update public.notification_settings set last_reminded_at = now() where user_id = r.user_id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke execute on function public.queue_practice_reminders() from public, anon, authenticated;
grant execute on function public.queue_practice_reminders() to service_role;

-- 8. Schedule (not switched on yet) -------------------------------------------
-- Once the send-emails function is deployed, run this in the SQL Editor to
-- send every minute and queue reminders each morning. It needs the pg_cron
-- and pg_net extensions (Database > Extensions) and the function's secret:
--
-- select cron.schedule('send-emails', '* * * * *', $$
--   select net.http_post(
--     url := 'https://ywcuilupzkuzesatqkxd.supabase.co/functions/v1/send-emails',
--     headers := jsonb_build_object('x-cron-secret', '<EMAIL_CRON_SECRET>')
--   ) $$);
-- select cron.schedule('practice-reminders', '0 9 * * *', $$ select public.queue_practice_reminders() $$);
