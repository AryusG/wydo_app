# WYDO accounts schema (owned by the "Add real accounts and admin access" thread)

Migration: supabase/migrations/0003_accounts.sql and 0004_parents.sql.
Other threads: number your migrations 0010+ (recordings 0010, billing 0011, others 0012+).

## Roles
- public.profiles(id uuid = auth.users.id, email text, display_name, role user_role, is_owner bool)
- user_role enum: 'admin' | 'student' | 'parent'  ('teacher' renamed to 'admin')
- Admin check: private.is_admin()  (security definer, granted to authenticated)
  private.is_teacher() stays as an alias that calls is_admin(), so old code keeps working.
- Admins are granted in the app (Settings > Admins): by email. If the person has no account yet,
  public.admin_invites(email) holds it and the sign-up trigger makes them admin.
- Owner (is_owner) can never lose admin. Nobody can remove their own admin.

## Students
- public.students(id text pk, user_id uuid unique null -> auth.users, email citext-ish lower text,
  name, cohort_id text null, birth_year int, parent_consent bool default false,
  access jsonb (courseAccess, hasCommunity, timezone, parent, referredBy, joinedAt...), created_at)
  A student row can exist before the person signs up (added by sales). On sign-up the trigger
  links it by lower(email); with no match it creates one with no course access.
- public.student_progress(student_id text pk -> students, data jsonb, updated_at)
  The student can write their own progress; only admins write public.students.
- Helpers: private.my_student_id() -> text, private.my_cohort_id() -> text.
- Cohorts (the "class") live in public.app_content (jsonb, one row id=1) with courses, map etc.
  Membership = students.cohort_id. Cohort ids are text like 'c1'.

## Content
- public.app_content(id int pk = 1, data jsonb, updated_at): courses, map, cohorts, spaces, events,
  pricing, sales.plans/extras, etc. Read: any signed-in user. Write: admins.

## Community
- public.community_items(id text pk, kind 'post'|'reply'|'win'|'transformation', author_id text,
  parent_id text null, cohort_id text null, data jsonb, created_at)

## Activity
- public.activity(id bigserial, student_id text, kind text, at timestamptz)

## App
- The browser uses supabase.auth (email + password). supabase.functions.invoke sends the user's
  access token automatically, so Edge Functions can read the user with it.

## Parents (0004_parents.sql)
- public.parent_links(parent_user uuid, student_id text). Parents read their children's students and
  student_progress rows, never write. Helper: private.is_my_child(student_id).
- Sign-up order: admin invite -> student's own email -> a student's access.parent.email (parent) -> new student.
