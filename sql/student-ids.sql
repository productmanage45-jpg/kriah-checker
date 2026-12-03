-- Ties each boy to the school's System Id (e.g. s2294272) from the school's student export.
-- Run once in Supabase: SQL Editor → New query → paste → Run. Safe to run twice.
-- The app already links tests to each boy's internal id, never to his name. This adds the
-- school's own id as well, so a roster re-import or a renamed boy can never be confused
-- with another (two boys can share a name, e.g. the two Meir Kotlarskys in P1A Vav).
-- It is not shown to teachers.

alter table students add column if not exists system_id text;

-- No two boys may have the same System Id (boys without one yet are allowed).
create unique index if not exists students_system_id_key on students (system_id) where system_id is not null;

-- Hebrew names, spelled exactly as on the old marking sheet. Teachers see these; the English
-- name (students.name) and the System Id stay behind the scenes.
alter table students add column if not exists first_he text;
alter table students add column if not exists last_he text;
