-- WYDO: stop the API from calling the security-definer helper functions.
-- Clears the Supabase security advisor warnings (lints 0028/0029).

-- Trigger function: nobody needs to call it over the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Move is_teacher out of the exposed API schema.
create schema if not exists private;
grant usage on schema private to authenticated;

create function private.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'teacher'
  );
$$;
revoke execute on function private.is_teacher() from public, anon;
grant execute on function private.is_teacher() to authenticated;

drop policy "Users read their own profile, teachers read all" on public.profiles;
create policy "Users read their own profile, teachers read all"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_teacher()));

drop function public.is_teacher();
