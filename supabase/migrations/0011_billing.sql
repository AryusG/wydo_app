-- Billing: what each person has bought through Stripe, and every charge.
-- Written only by the stripe-webhook Edge Function (service role).
-- Read: people see their own rows; admins (private.is_admin(), from 0003_accounts) see all.

create type public.membership_status as enum ('active', 'past_due', 'cancelling', 'ended');
create type public.payment_status as enum ('paid', 'failed', 'refunded');

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  email text,
  -- The app's demo student id from the checkout link, until real accounts replace it.
  student_ref text,
  plan_id text not null,
  status public.membership_status not null default 'active',
  -- Access lasts until here. Extended by each paid month; not cut short by a cancel.
  access_until timestamptz,
  -- When the first monthly charge is due (end of the months the up-front payment covers).
  monthly_starts_at timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text unique,
  stripe_checkout_session_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index memberships_user_idx on public.memberships (user_id);
create index memberships_email_idx on public.memberships (lower(email));

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  email text,
  student_ref text,
  membership_id uuid references public.memberships (id) on delete set null,
  -- 'plan' or 'extra', and which one (ids from src/payments/catalog.ts).
  item text not null,
  item_id text not null,
  amount integer not null, -- pence
  currency text not null default 'gbp',
  status public.payment_status not null,
  failure_message text,
  -- One Stripe object per row: the checkout session, invoice or payment intent.
  stripe_ref text not null unique,
  stripe_payment_intent_id text,
  created_at timestamptz not null default now()
);
create index payments_user_idx on public.payments (user_id);
create index payments_intent_idx on public.payments (stripe_payment_intent_id);

-- Webhook events already handled, so a retried event does nothing twice.
-- RLS on with no policies: only the service role can use it.
create table public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

-- Fill user_id from the email when the buyer already has an account.
create function private.billing_fill_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is null and new.email is not null then
    select u.id into new.user_id from auth.users u where lower(u.email) = lower(new.email) limit 1;
  end if;
  if tg_table_name = 'memberships' then new.updated_at := now(); end if;
  return new;
end $$;
create trigger memberships_fill_user before insert or update on public.memberships
  for each row execute function private.billing_fill_user();
create trigger payments_fill_user before insert or update on public.payments
  for each row execute function private.billing_fill_user();

-- Someone who paid before signing up gets their purchases once they sign up.
create function private.billing_link_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.memberships set user_id = new.id where user_id is null and lower(email) = lower(new.email);
  update public.payments set user_id = new.id where user_id is null and lower(email) = lower(new.email);
  return new;
end $$;
create trigger on_auth_user_created_link_billing after insert on auth.users
  for each row execute function private.billing_link_new_user();

revoke execute on function private.billing_fill_user() from public, anon, authenticated;
revoke execute on function private.billing_link_new_user() from public, anon, authenticated;

-- Does this person have paid access right now? For RLS elsewhere and the app.
create function public.has_paid_access(uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.user_id = uid
      and (uid = (select auth.uid()) or (select private.is_admin()))
      and m.status <> 'ended' and (m.access_until is null or m.access_until > now())
  );
$$;
revoke all on function public.has_paid_access(uuid) from public, anon;
grant execute on function public.has_paid_access(uuid) to authenticated;

alter table public.memberships enable row level security;
alter table public.payments enable row level security;
alter table public.stripe_events enable row level security;

create policy "Read own or all as admin" on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "Read own or all as admin" on public.payments for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

revoke insert, update, delete on public.memberships, public.payments from anon, authenticated;
revoke all on public.memberships, public.payments from anon;
-- No policies on stripe_events: only the service role (webhook) touches it.
revoke all on public.stripe_events from anon, authenticated;

-- Paying opens the student's courses; when every plan has ended they close.
-- Students live in public.students (0003_accounts). The student is found by
-- account, then email, then the demo id from the checkout link.
create function private.billing_sync_student_access() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  sid text;
  is_paid boolean;
begin
  select s.id into sid from public.students s
  where (new.user_id is not null and s.user_id = new.user_id)
     or (new.email is not null and lower(s.email) = lower(new.email))
     or (new.student_ref is not null and s.id = new.student_ref)
  order by (s.user_id = new.user_id) desc nulls last
  limit 1;
  if sid is null then return new; end if;

  select exists (
    select 1 from public.memberships m
    where m.status <> 'ended' and (m.access_until is null or m.access_until > now())
      and ((new.user_id is not null and m.user_id = new.user_id)
        or (new.email is not null and lower(m.email) = lower(new.email))
        or (new.student_ref is not null and m.student_ref = new.student_ref))
  ) into is_paid;

  update public.students
  set access = coalesce(access, '{}'::jsonb)
    || jsonb_build_object(
         'courseAccess', case when is_paid then to_jsonb('all'::text) else '[]'::jsonb end,
         'hasCommunity', is_paid,
         'planId', new.plan_id,
         'membershipStatus', new.status)
  where id = sid;
  return new;
end $$;
revoke execute on function private.billing_sync_student_access() from public, anon, authenticated;
create trigger memberships_sync_student_access after insert or update on public.memberships
  for each row execute function private.billing_sync_student_access();
