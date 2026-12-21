-- WYDO: parents. A parent account is linked to one or more students and can
-- read (never write) their progress. Signing up with the parent email an
-- admin put on a student makes a parent account linked to that student.

create table public.parent_links (
  parent_user uuid not null references auth.users (id) on delete cascade,
  student_id text not null references public.students (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (parent_user, student_id)
);
alter table public.parent_links enable row level security;
create index parent_links_student_idx on public.parent_links (student_id);

create policy "Parents read their links, admins read all" on public.parent_links
  for select to authenticated using (parent_user = (select auth.uid()) or (select private.is_admin()));
create policy "Admins add links" on public.parent_links
  for insert to authenticated with check ((select private.is_admin()));
create policy "Admins remove links" on public.parent_links
  for delete to authenticated using ((select private.is_admin()));

-- Is this student one of the signed-in parent's children?
create function private.is_my_child(sid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.parent_links where parent_user = (select auth.uid()) and student_id = sid);
$$;
revoke execute on function private.is_my_child(text) from public, anon;
grant execute on function private.is_my_child(text) to authenticated;

create policy "Parents read their children" on public.students
  for select to authenticated using ((select private.is_my_child(id)));
create policy "Parents read their children's progress" on public.student_progress
  for select to authenticated using ((select private.is_my_child(student_id)));

-- Sign-up: admin invite, then the student's own email, then a parent email.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  invite public.admin_invites;
  mail text := lower(coalesce(new.email, ''));
  display text := coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(mail, '@', 1));
  sid text;
begin
  select * into invite from public.admin_invites where email = mail;
  if invite.email is not null then
    insert into public.profiles (id, display_name, email, role, is_owner)
    values (new.id, display, mail, 'admin', invite.is_owner);
    delete from public.admin_invites where email = mail;
    return new;
  end if;

  -- A student the admin already added with this email: link it.
  update public.students set user_id = new.id
    where id = (select id from public.students where email = mail and user_id is null order by created_at limit 1)
    returning id into sid;

  -- Not a student, but the parent email on one or more students: a parent.
  if sid is null and mail <> '' and exists (
    select 1 from public.students where lower(access -> 'parent' ->> 'email') = mail
  ) then
    insert into public.profiles (id, display_name, email, role) values (new.id, display, mail, 'parent');
    insert into public.parent_links (parent_user, student_id)
      select new.id, id from public.students where lower(access -> 'parent' ->> 'email') = mail;
    return new;
  end if;

  insert into public.profiles (id, display_name, email, role) values (new.id, display, mail, 'student');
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

-- When an admin puts a parent email on a student after the parent already
-- has an account, link them.
create function private.link_parent_on_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  mail text := lower(coalesce(new.access -> 'parent' ->> 'email', ''));
begin
  if mail = '' or (tg_op = 'UPDATE' and mail = lower(coalesce(old.access -> 'parent' ->> 'email', ''))) then
    return new;
  end if;
  insert into public.parent_links (parent_user, student_id)
    select p.id, new.id from public.profiles p where p.email = mail and p.role = 'parent'
    on conflict do nothing;
  return new;
end;
$$;
revoke execute on function private.link_parent_on_change() from public, anon, authenticated;

create trigger link_parent_on_change
  after insert or update of access on public.students
  for each row execute function private.link_parent_on_change();
