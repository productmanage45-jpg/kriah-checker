-- New-system parent emails: record on each result when its parent email went out and to whom.
-- (The email itself is also logged in email_log.) Admins send, and only admins may update tests_v2.
alter table tests_v2 add column if not exists emailed_at timestamptz;
alter table tests_v2 add column if not exists emailed_to text;
