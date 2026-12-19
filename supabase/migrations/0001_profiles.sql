-- WYDO: one profile per signed-in user, with their role.
-- Run in Supabase: SQL Editor > New query > paste > Run.

create type public.user_role as enum ('teacher', 'student', 'parent');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  role public.user_role not null default 'student',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Is the signed-in user a teacher? security definer so it can read profiles
-- without tripping the policies below.
create function public.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'teacher'
  );
$$;

create policy "Users read their own profile, teachers read all"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_teacher());

-- Users may rename themselves but not change their role.
create policy "Users update their own name"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and role = (select p.role from public.profiles p where p.id = (select auth.uid())));

-- New sign-ups get a student profile automatically. Make yourself a teacher
-- once, in the Table Editor (profiles > role).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
