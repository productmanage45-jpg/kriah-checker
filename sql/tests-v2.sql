-- New Kriah assessments (test copy): results go in their own table, so the live site's tests are never touched.
-- Paste into Supabase > SQL Editor > Run. Safe to run again.
create table if not exists tests_v2 (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  student_id uuid references students(id) on delete cascade,
  class_id uuid references classes(id) on delete cascade,
  teacher_id uuid default auth.uid(),
  teacher_email text,
  test text not null,            -- d1 … d13, or rules
  round int not null default 1,  -- grand test (d13) rounds 1–4
  marks jsonb not null default '{}',
  secs int, correct int, total int, items_ok int, pct int, color text, fluency int,
  letter_pct int, nikud_pct int, skips int, rules_known int, practice jsonb,
  status text not null default 'pending',   -- pending → approved (by an admin) before any parent email
  approved_by text, approved_at timestamptz
);
create index if not exists tests_v2_student on tests_v2(student_id, test);
create index if not exists tests_v2_class on tests_v2(class_id, test);
grant select, insert, update, delete on public.tests_v2 to authenticated;
alter table tests_v2 enable row level security;
drop policy if exists "v2: read" on tests_v2;
create policy "v2: read" on tests_v2 for select to authenticated using (public.can_class(class_id));
drop policy if exists "v2: add" on tests_v2;
create policy "v2: add" on tests_v2 for insert to authenticated with check (public.can_class(class_id) and status = 'pending');
drop policy if exists "v2: approve" on tests_v2;
create policy "v2: approve" on tests_v2 for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "v2: remove" on tests_v2;
-- teachers may delete only results still waiting for approval; admins any
create policy "v2: remove" on tests_v2 for delete to authenticated using (public.is_admin() or (public.can_class(class_id) and status <> 'approved'));

-- Recordings (Dec 17): every new-system test is recorded. Files go in recordings/v2/…; only admins can play them
-- (the existing "recordings: read" rule lets teachers play only files listed in the old tests table).
alter table tests_v2 add column if not exists audio_path text;
alter table tests_v2 add column if not exists audio_type text;

-- Training tests (Dec 21): "★ Training only (no student)" saves with no boy and no class, status 'training'.
-- They are recordings for the AI only: never approved, never on a grid, never emailed. Admins see them in Results.
drop policy if exists "v2: training add" on tests_v2;
create policy "v2: training add" on tests_v2 for insert to authenticated with check (student_id is null and class_id is null and status = 'training');
drop policy if exists "v2: training read" on tests_v2;
create policy "v2: training read" on tests_v2 for select to authenticated using (status = 'training' and (public.is_admin() or teacher_email = auth.jwt() ->> 'email'));
