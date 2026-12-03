-- Fixed test sheets per darga (word lists), plus score / fluency on each test.
-- Run once in Supabase: SQL Editor → New query → paste → Run. Safe to run twice. It doesn't change any existing marks.

-- Each test now stores its own result, so marks can be saved without a recording
-- (timer only, or marks imported from the old sheet).
alter table tests alter column audio_path drop not null;
alter table tests add column if not exists level_id text;           -- darga id from dargas.js (l1 … l27, sofi1, lech, …)
alter table tests add column if not exists bank_version int;        -- which sheet of that darga (1, 2, …)
alter table tests add column if not exists score int;               -- items read correctly
alter table tests add column if not exists max_score int;           -- items on the sheet (20, 50, 100)
alter table tests add column if not exists fluency real;            -- words (or letters) per minute
alter table tests add column if not exists na boolean not null default false;  -- "NA": could not be tested
alter table tests add column if not exists letters_missed text;     -- e.g. "צ, ת, שׂ" (from the old sheet)
alter table tests add column if not exists source text not null default 'app'; -- app | old-sheet
alter table tests add column if not exists errors int;              -- items read wrong (exact, as on the old sheet)
create index if not exists tests_student_level_idx on tests (student_id, level_id);

-- Admin edits to a darga's sheet. A row here replaces that sheet in dargas.js; no row = the generator's words.
create table if not exists test_banks (
  level_id text not null,
  version int not null,
  title text,                       -- header shown on the screen and the printed sheet
  rows text[] not null,             -- one entry per printed row, items separated by spaces, read right to left
  updated_at timestamptz default now(),
  updated_by text default (auth.jwt() ->> 'email'),
  primary key (level_id, version)
);
grant select, insert, update, delete on test_banks to authenticated;
alter table test_banks enable row level security;
drop policy if exists "read banks" on test_banks;
drop policy if exists "admins write banks" on test_banks;
create policy "read banks" on test_banks for select to authenticated using (true);
create policy "admins write banks" on test_banks for all to authenticated using (is_admin()) with check (is_admin());
