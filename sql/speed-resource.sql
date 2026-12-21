-- Speed color and the resource department (Rabbi Greenfeld's spec, December 20). Safe to run again.

-- Settings an admin can change: the 80% / 60% lines, the "in a row" counts, the two speed notes for parents
create table if not exists kriah_settings (key text primary key, value jsonb not null, updated_by text, updated_at timestamptz default now());
insert into kriah_settings(key,value) values ('speed','{"green":80,"yellow":60,"accRun":3,"speedRun":3,"noteYellow":"","noteRed":""}') on conflict do nothing;

-- One target per test (and per grand-test round): the median fluency of its first 20 approved results, fixed for the year
create table if not exists speed_targets (
  test text not null, round int not null default 1,
  target int not null, n int, source text not null default 'auto',   -- auto (first 20) or admin (changed by hand)
  school_year text, updated_by text, updated_at timestamptz default now(),
  primary key (test, round));

-- Resource department: Rabbi Laufer (resource) and fluency staff (fluency)
create table if not exists staff_roles (email text primary key, role text not null check (role in ('resource','fluency')), name text);
create or replace function public.is_resource() returns boolean language sql stable security definer set search_path = public
  as $$ select exists (select 1 from staff_roles where role = 'resource' and lower(email) = lower(auth.jwt() ->> 'email')) $$;
grant execute on function public.is_resource() to authenticated;
-- Rabbi Laufer sees and tests every class (he still can't approve, edit tests or email parents: those stay admin-only)
create or replace function public.can_class(cid uuid) returns boolean language sql stable security definer set search_path = public
  as $$ select public.is_admin() or public.is_resource()
       or exists (select 1 from class_access where class_id = cid and lower(email) = lower(auth.jwt() ->> 'email')) $$;

-- Notes, "working with him" and the staff member, per boy per list (accuracy / fluency)
create table if not exists watch_notes (
  student_id uuid not null references students(id) on delete cascade, list text not null check (list in ('accuracy','fluency')),
  note text, working boolean not null default false, staff_email text, updated_by text, updated_at timestamptz default now(),
  primary key (student_id, list));
-- Each time an approved test puts a boy on a list (so the email goes out once)
create table if not exists watch_flags (
  id bigserial primary key, student_id uuid not null references students(id) on delete cascade, class_id uuid,
  list text not null, test_id uuid, reason text, created_at timestamptz default now(), emailed_at timestamptz, emailed_to text,
  unique (test_id, list));
-- Score changes log (like the old sheet's "Mark Changes")
create table if not exists score_changes (
  id bigserial primary key, created_at timestamptz default now(), student_id uuid references students(id) on delete cascade, class_id uuid,
  test text, round int, was text, now text, what text, by_email text default (auth.jwt() ->> 'email'));

grant select, insert, update, delete on kriah_settings, speed_targets, staff_roles, watch_notes, watch_flags, score_changes to authenticated;
grant usage on sequence watch_flags_id_seq, score_changes_id_seq to authenticated;
alter table kriah_settings enable row level security; alter table speed_targets enable row level security; alter table staff_roles enable row level security;
alter table watch_notes enable row level security; alter table watch_flags enable row level security; alter table score_changes enable row level security;

drop policy if exists "settings: read" on kriah_settings; create policy "settings: read" on kriah_settings for select to authenticated using (true);
drop policy if exists "settings: admin" on kriah_settings; create policy "settings: admin" on kriah_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "targets: read" on speed_targets; create policy "targets: read" on speed_targets for select to authenticated using (true);
drop policy if exists "targets: admin" on speed_targets; create policy "targets: admin" on speed_targets for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "staff: read" on staff_roles; create policy "staff: read" on staff_roles for select to authenticated using (true);
drop policy if exists "staff: admin" on staff_roles; create policy "staff: admin" on staff_roles for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- Watch lists: admins and Rabbi Laufer see all; a melamed sees his own classes; a fluency staff member his own boys
drop policy if exists "notes: read" on watch_notes; create policy "notes: read" on watch_notes for select to authenticated
  using (public.is_admin() or public.is_resource() or lower(staff_email) = lower(auth.jwt() ->> 'email')
         or exists (select 1 from students s where s.id = student_id and public.can_class(s.class_id)));
drop policy if exists "notes: write" on watch_notes; create policy "notes: write" on watch_notes for all to authenticated
  using (public.is_admin() or public.is_resource() or lower(staff_email) = lower(auth.jwt() ->> 'email'))
  with check (public.is_admin() or public.is_resource() or lower(staff_email) = lower(auth.jwt() ->> 'email'));
drop policy if exists "flags: read" on watch_flags; create policy "flags: read" on watch_flags for select to authenticated using (public.can_class(class_id));
drop policy if exists "flags: admin" on watch_flags; create policy "flags: admin" on watch_flags for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "changes: read" on score_changes; create policy "changes: read" on score_changes for select to authenticated using (public.can_class(class_id));
drop policy if exists "changes: add" on score_changes; create policy "changes: add" on score_changes for insert to authenticated with check (public.can_class(class_id));

-- Fluency staff (Dec 21): each sees only the boys Rabbi Laufer gave him (watch_notes, list 'fluency').
-- These policies only ADD access; the existing class rules are untouched.
create or replace function public.is_my_fluency_boy(sid uuid) returns boolean language sql stable security definer set search_path = public
  as $$ select exists (select 1 from watch_notes w where w.student_id = sid and w.list = 'fluency' and lower(w.staff_email) = lower(auth.jwt() ->> 'email')) $$;
grant execute on function public.is_my_fluency_boy(uuid) to authenticated;
drop policy if exists "fluency staff: my boys" on students;
create policy "fluency staff: my boys" on students for select to authenticated using (public.is_my_fluency_boy(id));
drop policy if exists "fluency staff: their classes" on classes;
create policy "fluency staff: their classes" on classes for select to authenticated using (exists (select 1 from students s where s.class_id = classes.id and public.is_my_fluency_boy(s.id)));
drop policy if exists "fluency staff: read results" on tests_v2;
create policy "fluency staff: read results" on tests_v2 for select to authenticated using (public.is_my_fluency_boy(student_id));
drop policy if exists "fluency staff: retest" on tests_v2;
create policy "fluency staff: retest" on tests_v2 for insert to authenticated with check (public.is_my_fluency_boy(student_id) and status = 'pending');
drop policy if exists "fluency staff: old marks" on tests;
create policy "fluency staff: old marks" on tests for select to authenticated using (public.is_my_fluency_boy(student_id));
-- Fluency staff can add to the score-changes log for their own boys (a retest they save)
drop policy if exists "changes: add" on score_changes; create policy "changes: add" on score_changes for insert to authenticated with check (public.can_class(class_id) or public.is_my_fluency_boy(student_id));
