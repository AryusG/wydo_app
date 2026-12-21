-- WYDO: student recordings, stored privately, marked by an admin.
-- Needs 0003_accounts (public.students, private.is_admin, private.my_student_id, private.my_cohort_id).
--
-- Files live in the private Storage bucket "recordings", one folder per student:
--   recordings/<student id>/<recording id>.<ext>
-- The browser only ever gets signed links that expire. Nothing is public.
--
-- Who sees a recording:
--   * the student who sent it,
--   * admins,
--   * classmates (same cohort), only once an admin passed it AND the student
--     chose to share it with their class. Never the whole school.
-- Under-18s can only share when their parent said yes (students.parent_consent).

-- 1. The bucket. 50 MB per file is the Free plan ceiling; raise it on Pro.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recordings', 'recordings', false, 52428800, array['video/webm', 'video/mp4', 'video/quicktime', 'audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- 2. One row per recording.
create type public.recording_status as enum ('waiting', 'passed', 'failed');

create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  student_id text not null references public.students (id) on delete cascade,
  -- Where in the course it was sent from. Text ids, like the rest of the content.
  lesson_id text not null default '',
  block_id text not null default '',
  title text not null default '',
  storage_path text not null unique,
  mime_type text not null default 'video/webm',
  size_bytes bigint not null default 0,
  duration_seconds numeric,
  status public.recording_status not null default 'waiting',
  admin_note text not null default '',
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  is_shared_with_class boolean not null default false,
  created_at timestamptz not null default now(),
  -- The file must sit in the student's own folder.
  constraint recordings_path_in_student_folder check (split_part(storage_path, '/', 1) = student_id)
);

create index recordings_student_idx on public.recordings (student_id, created_at desc);
create index recordings_waiting_idx on public.recordings (created_at) where status = 'waiting';

alter table public.recordings enable row level security;

-- May this student share with their class? Adults always; under-18s only with parent consent.
create function private.may_share_with_class(sid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.birth_year is null
         or extract(year from now())::int - s.birth_year >= 18
         or s.parent_consent
       from public.students s where s.id = sid),
    false);
$$;
revoke execute on function private.may_share_with_class(text) from public, anon;
grant execute on function private.may_share_with_class(text) to authenticated;

-- The cohort a student is in (security definer: students is admin-only to read in full).
create function private.cohort_of(sid text) returns text
language sql stable security definer set search_path = '' as $$
  select s.cohort_id from public.students s where s.id = sid;
$$;
revoke execute on function private.cohort_of(text) from public, anon;
grant execute on function private.cohort_of(text) to authenticated;

-- Read: your own, admins everything, classmates' passed and shared ones.
create policy "Recordings: own, admins, and shared with my class"
  on public.recordings for select to authenticated
  using (
    student_id = (select private.my_student_id())
    or (select private.is_admin())
    or (
      status = 'passed'
      and is_shared_with_class
      and (select private.my_cohort_id()) is not null
      and private.cohort_of(student_id) = (select private.my_cohort_id())
    )
  );

-- Send: only as yourself, into your own folder, and it starts waiting.
create policy "Recordings: students send their own"
  on public.recordings for insert to authenticated
  with check (
    student_id = (select private.my_student_id())
    and status = 'waiting'
    and admin_note = ''
    and reviewed_by is null
    and not is_shared_with_class
  );

-- Change: students only their own (the trigger below limits them to the share switch); admins mark.
create policy "Recordings: students change their own, admins mark"
  on public.recordings for update to authenticated
  using (student_id = (select private.my_student_id()) or (select private.is_admin()))
  with check (student_id = (select private.my_student_id()) or (select private.is_admin()));

-- Delete: a student may take back one that hasn't been marked; admins any.
create policy "Recordings: take back unmarked, admins any"
  on public.recordings for delete to authenticated
  using ((student_id = (select private.my_student_id()) and status = 'waiting') or (select private.is_admin()));

-- Guard the columns: students can only flip the share switch, and only when allowed.
-- Admins mark; marking a recording failed (or back to waiting) also un-shares it.
create function private.guard_recording_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.id <> old.id or new.student_id <> old.student_id or new.storage_path <> old.storage_path
     or new.created_at <> old.created_at then
    raise exception 'These fields cannot change';
  end if;
  -- Server jobs (service role, SQL editor) have no signed-in user: trust them.
  if (select auth.uid()) is null then
    return new;
  end if;

  if private.is_admin() then
    if new.status is distinct from old.status then
      new.reviewed_by := (select auth.uid());
      new.reviewed_at := case when new.status = 'waiting' then null else now() end;
    end if;
    if new.status <> 'passed' then
      new.is_shared_with_class := false;
    end if;
  else
    if new.status is distinct from old.status or new.admin_note is distinct from old.admin_note
       or new.reviewed_by is distinct from old.reviewed_by or new.reviewed_at is distinct from old.reviewed_at
       or new.title is distinct from old.title or new.lesson_id is distinct from old.lesson_id
       or new.block_id is distinct from old.block_id or new.mime_type is distinct from old.mime_type
       or new.size_bytes is distinct from old.size_bytes or new.duration_seconds is distinct from old.duration_seconds then
      raise exception 'Only your teacher can mark a recording';
    end if;
  end if;

  if new.is_shared_with_class and not old.is_shared_with_class then
    if new.status <> 'passed' then
      raise exception 'Only passed recordings can be shared';
    end if;
    if not private.may_share_with_class(new.student_id) then
      raise exception 'A parent needs to say yes before this can be shared';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function private.guard_recording_update() from public, anon, authenticated;

create trigger recordings_guard_update
  before update on public.recordings
  for each row execute function private.guard_recording_update();

-- 3. Storage rules for the bucket. The first folder is the student id.
create policy "Recording files: students upload into their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'recordings'
    and (storage.foldername(name))[1] = (select private.my_student_id())
  );

-- Signed links need read access. Same people as the table: the row decides.
create policy "Recording files: read if you can read the recording"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'recordings'
    and (
      (storage.foldername(name))[1] = (select private.my_student_id())
      or (select private.is_admin())
      or exists (select 1 from public.recordings r where r.storage_path = objects.name)
    )
  );

create policy "Recording files: take back unmarked, admins any"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'recordings'
    and (
      (select private.is_admin())
      or exists (
        select 1 from public.recordings r
        where r.storage_path = objects.name and r.student_id = (select private.my_student_id()) and r.status = 'waiting'
      )
    )
  );
-- No update policy on files: a recording is never overwritten, only sent again.

-- 4. Tell the student when a recording is marked (in-app + email), through
-- public.notify_user from 0009_notifications_and_emails. Skipped quietly if
-- that migration isn't applied yet, so the two can land in either order.
create function private.notify_recording_reviewed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_passed boolean := new.status = 'passed';
  v_what text := coalesce(nullif(new.title, ''), 'your recording');
begin
  if new.status = old.status or new.status = 'waiting' then
    return new;
  end if;
  if to_regprocedure('public.notify_user(uuid,text,text,text,text,jsonb,text,timestamptz)') is null then
    return new;
  end if;
  select s.user_id into v_user from public.students s where s.id = new.student_id;
  if v_user is null then
    return new;
  end if;
  execute 'select public.notify_user(p_user => $1, p_kind => $2, p_title => $3, p_body => $4, p_link => $5, p_email_data => $6, p_dedupe_key => $7)'
    using v_user,
      'recording_reviewed',
      'Your video was reviewed',
      case when v_passed then 'Passed: ' || v_what else 'Have another go: ' || v_what end
        || case when new.admin_note <> '' then '. "' || left(new.admin_note, 140) || '"' else '' end,
      '/journey',
      jsonb_build_object('lesson', v_what, 'passed', v_passed, 'note', new.admin_note, 'link', 'https://app.wydo.uk/journey'),
      'rec:' || new.id || ':' || new.status::text;
  return new;
end;
$$;
revoke execute on function private.notify_recording_reviewed() from public, anon, authenticated;

create trigger recordings_notify_reviewed
  after update of status on public.recordings
  for each row execute function private.notify_recording_reviewed();
