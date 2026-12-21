-- WYDO: real accounts. Admin roles, students, progress, shared content,
-- community and activity, all behind Row Level Security.
-- Contract for other features: see the comments on each table.

------------------------------------------------------------------------
-- Roles: 'teacher' becomes 'admin'. The owner can never lose admin.
------------------------------------------------------------------------
alter type public.user_role rename value 'teacher' to 'admin';

alter table public.profiles
  add column email text not null default '',
  add column is_owner boolean not null default false;

create index profiles_email_idx on public.profiles (lower(email));

-- Is the signed-in user an admin? The one check every policy uses.
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'
  );
$$;
revoke execute on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

-- Kept so older policies and code keep working. Same answer as is_admin().
create or replace function private.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin();
$$;

-- Admins can change anyone's role. The trigger below guards the edges.
create policy "Admins update profiles"
  on public.profiles for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Nobody removes the owner's admin, nobody removes their own, and only the
-- SQL editor (no signed-in user) can change who the owner is or an email.
create function private.guard_profile_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    return new; -- SQL editor or service role
  end if;
  if new.is_owner is distinct from old.is_owner or new.email is distinct from old.email then
    raise exception 'Only the database owner can change this';
  end if;
  if old.role = 'admin' and new.role <> 'admin' then
    if old.is_owner then
      raise exception 'The owner always keeps admin access';
    end if;
    if old.id = (select auth.uid()) then
      raise exception 'You cannot remove your own admin access';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function private.guard_profile_change() from public, anon, authenticated;

create trigger guard_profile_change
  before update on public.profiles
  for each row execute function private.guard_profile_change();

-- People invited to be admins before they have an account. Signing up with
-- this email makes them an admin straight away.
create table public.admin_invites (
  email text primary key check (email = lower(email)),
  invited_by uuid references auth.users (id) on delete set null,
  is_owner boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.admin_invites enable row level security;

create policy "Admins read invites" on public.admin_invites
  for select to authenticated using ((select private.is_admin()));
create policy "Admins add invites" on public.admin_invites
  for insert to authenticated with check ((select private.is_admin()) and is_owner = false);
create policy "Admins cancel invites" on public.admin_invites
  for delete to authenticated using ((select private.is_admin()) and is_owner = false);

------------------------------------------------------------------------
-- Shared content: courses, map, cohorts, spaces, events, plans, pricing.
-- One row (id 1), one jsonb document. Cohorts live here with text ids.
------------------------------------------------------------------------
create table public.app_content (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
alter table public.app_content enable row level security;

create policy "Signed-in users read content" on public.app_content
  for select to authenticated using (true);
create policy "Admins add content" on public.app_content
  for insert to authenticated with check ((select private.is_admin()));
create policy "Admins change content" on public.app_content
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

------------------------------------------------------------------------
-- Students. A row can exist before the person signs up (added on a sales
-- call); user_id links it once they do. Only admins (and the service role,
-- e.g. the Stripe webhook) change this table: access, cohort, contact.
------------------------------------------------------------------------
create table public.students (
  id text primary key,
  user_id uuid unique references auth.users (id) on delete set null,
  email text not null default '' check (email = lower(email)),
  name text not null default '',
  cohort_id text,
  birth_year int,
  -- A parent agreed to class sharing (needed for under-18s).
  parent_consent boolean not null default false,
  -- courseAccess ('all' or course ids), hasCommunity, timezone, parent, referredBy, joinedAt.
  access jsonb not null default '{"courseAccess": [], "hasCommunity": true}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.students enable row level security;
create index students_email_idx on public.students (email);
create index students_cohort_idx on public.students (cohort_id);

-- The signed-in user's student id and cohort, for policies.
create function private.my_student_id() returns text
language sql stable security definer set search_path = '' as $$
  select id from public.students where user_id = (select auth.uid());
$$;
create function private.my_cohort_id() returns text
language sql stable security definer set search_path = '' as $$
  select cohort_id from public.students where user_id = (select auth.uid());
$$;
revoke execute on function private.my_student_id() from public, anon;
revoke execute on function private.my_cohort_id() from public, anon;
grant execute on function private.my_student_id() to authenticated;
grant execute on function private.my_cohort_id() to authenticated;

-- Students see themselves and their classmates (same cohort); admins see all.
create policy "Read own, classmates, or all as admin" on public.students
  for select to authenticated using (
    user_id = (select auth.uid())
    or (cohort_id is not null and cohort_id = (select private.my_cohort_id()))
    or (select private.is_admin())
  );
create policy "Admins add students" on public.students
  for insert to authenticated with check ((select private.is_admin()));
create policy "Admins change students" on public.students
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins remove students" on public.students
  for delete to authenticated using ((select private.is_admin()));

-- Progress: lessons done, tries, look, plan, certificates. The student writes
-- their own; admins write anyone's.
create table public.student_progress (
  student_id text primary key references public.students (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.student_progress enable row level security;

create policy "Read own, classmates, or all as admin" on public.student_progress
  for select to authenticated using (
    student_id = (select private.my_student_id())
    or (select private.is_admin())
    or exists (
      select 1 from public.students s
      where s.id = student_id and s.cohort_id is not null and s.cohort_id = (select private.my_cohort_id())
    )
  );
create policy "Write own or as admin" on public.student_progress
  for insert to authenticated with check (student_id = (select private.my_student_id()) or (select private.is_admin()));
create policy "Change own or as admin" on public.student_progress
  for update to authenticated
  using (student_id = (select private.my_student_id()) or (select private.is_admin()))
  with check (student_id = (select private.my_student_id()) or (select private.is_admin()));
create policy "Admins remove progress" on public.student_progress
  for delete to authenticated using ((select private.is_admin()));

------------------------------------------------------------------------
-- Community: posts, replies, wins and before/after transformations.
-- author_id is a student id or 'teacher' (an admin). cohort_id set: only
-- that cohort (and admins) can read it.
------------------------------------------------------------------------
create table public.community_items (
  id text primary key,
  kind text not null check (kind in ('post', 'reply', 'win', 'transformation')),
  author_id text not null,
  author_user uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id text references public.community_items (id) on delete cascade,
  cohort_id text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.community_items enable row level security;
create index community_items_parent_idx on public.community_items (parent_id);

create policy "Read the school's and your cohort's" on public.community_items
  for select to authenticated using (
    cohort_id is null or cohort_id = (select private.my_cohort_id()) or (select private.is_admin())
  );
create policy "Post as yourself" on public.community_items
  for insert to authenticated with check (
    author_user = (select auth.uid())
    and (
      (select private.is_admin())
      or (author_id = (select private.my_student_id())
          and (cohort_id is null or cohort_id = (select private.my_cohort_id())))
    )
  );
create policy "Edit your own, admins edit any" on public.community_items
  for update to authenticated
  using (author_user = (select auth.uid()) or (select private.is_admin()))
  with check (author_user = (select auth.uid()) or (select private.is_admin()));
create policy "Delete your own, admins delete any" on public.community_items
  for delete to authenticated using (author_user = (select auth.uid()) or (select private.is_admin()));

------------------------------------------------------------------------
-- Activity: lessons done and visits, for the dashboard.
------------------------------------------------------------------------
create table public.activity (
  id bigint generated always as identity primary key,
  student_id text not null references public.students (id) on delete cascade,
  kind text not null,
  at timestamptz not null default now()
);
alter table public.activity enable row level security;
create index activity_student_idx on public.activity (student_id, at);

create policy "Admins read activity" on public.activity
  for select to authenticated using ((select private.is_admin()) or student_id = (select private.my_student_id()));
create policy "Log your own activity" on public.activity
  for insert to authenticated with check (student_id = (select private.my_student_id()) or (select private.is_admin()));

------------------------------------------------------------------------
-- Sign-up: make the profile; admins by invite; students linked by email.
------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  invite public.admin_invites;
  mail text := lower(coalesce(new.email, ''));
  display text := coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(mail, '@', 1));
  sid text;
begin
  select * into invite from public.admin_invites where email = mail;
  insert into public.profiles (id, display_name, email, role, is_owner)
  values (new.id, display, mail,
          case when invite.email is not null then 'admin'::public.user_role else 'student'::public.user_role end,
          coalesce(invite.is_owner, false));
  if invite.email is not null then
    delete from public.admin_invites where email = mail;
    return new;
  end if;

  -- A student the admin already added with this email: link it.
  update public.students set user_id = new.id
    where id = (select id from public.students where email = mail and user_id is null order by created_at limit 1)
    returning id into sid;
  if sid is null then
    sid := 's' || substr(replace(new.id::text, '-', ''), 1, 12);
    insert into public.students (id, user_id, email, name, access)
    values (sid, new.id, mail, display,
            jsonb_build_object('courseAccess', '[]'::jsonb, 'hasCommunity', true,
                               'joinedAt', (extract(epoch from now()) * 1000)::bigint));
  end if;
  insert into public.student_progress (student_id) values (sid) on conflict do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- The owner: run once in the SQL editor, with your own email:
-- insert into public.admin_invites (email, is_owner) values ('you@example.com', true);
