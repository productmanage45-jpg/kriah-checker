-- Dargas a whole class is allowed to skip (Rabbi Greenfeld's spec: "a skipped darga counts as passed for that class").
-- New darga numbers 1–13. Set by an admin in Classes → Skipped dargas. Paste into Supabase > SQL Editor > Run. Safe to run again.
alter table classes add column if not exists skipped_dargas int[] not null default '{}';

-- NA on a new-system test: "not tested / could not be tested". It never passes a darga.
alter table tests_v2 add column if not exists na boolean not null default false;
