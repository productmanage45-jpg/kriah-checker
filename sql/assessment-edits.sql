-- Live editing of the new assessments by admins (Rabbi Greenfeld's feedback, Dec 17, point 6).
-- Every change is a new row (history). The newest row that is not undone wins; undo = mark it undone.
-- Results keep the exact words the boy read: tests_v2.edits holds the changed items in force at that test.
create table if not exists assessment_edits (
  id bigserial primary key,
  test text not null,                 -- d1 … d13
  item_n int not null,                -- the box number inside the test
  units jsonb not null,               -- the box's sounds: [{t, kind, base, v}]
  edited_by text default (auth.jwt() ->> 'email'),
  edited_at timestamptz not null default now(),
  undone boolean not null default false,
  undone_by text, undone_at timestamptz
);
create index if not exists assessment_edits_test on assessment_edits(test, item_n, edited_at);
grant select, insert, update on public.assessment_edits to authenticated;
grant usage on sequence assessment_edits_id_seq to authenticated;
alter table assessment_edits enable row level security;
drop policy if exists "edits: read" on assessment_edits;
create policy "edits: read" on assessment_edits for select to authenticated using (true);
drop policy if exists "edits: add" on assessment_edits;
create policy "edits: add" on assessment_edits for insert to authenticated with check (public.is_admin());
drop policy if exists "edits: undo" on assessment_edits;
create policy "edits: undo" on assessment_edits for update to authenticated using (public.is_admin()) with check (public.is_admin());
alter table tests_v2 add column if not exists edits jsonb;
