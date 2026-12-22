-- Parent email system: settings, per-darga messages, melamed per class, and a send log.
-- Run once in Supabase: SQL Editor → New query → paste this file → Run. Safe to run again.
-- Uses the existing is_admin() function (from update-access.sql).

-- Melamed name + email on each class (used for {melamed} and for CC)
alter table classes add column if not exists melamed text;
alter table classes add column if not exists melamed_email text;
drop policy if exists "admins update classes" on classes;
create policy "admins update classes" on classes for update to authenticated using (is_admin()) with check (is_admin());

-- students.parent_email already exists; it may hold several addresses separated by commas.

-- General email settings (one row)
create table if not exists email_settings (
  id int primary key default 1 check (id = 1),
  test_mode boolean not null default true,      -- ON = everything goes to the test recipient, never to parents
  test_recipient text,
  sender_name text,
  reply_to text,
  subject text default '{darga} Results – {student}',
  intro text,                                   -- HTML (bold / links kept)
  signature text,                               -- HTML
  cc_melamed boolean not null default true,
  updated_at timestamptz default now(),
  updated_by text
);
insert into email_settings (id) values (1) on conflict (id) do nothing;

-- One row per darga: the four messages, color cut-offs and attachment links
create table if not exists email_templates (
  level_id text primary key,                    -- matches levels.js ids: l1 … l27, sofi1, sofi2
  green text, yellow text, red text, na text,   -- HTML
  green_min int not null default 95,            -- % of words read correctly for green
  yellow_min int not null default 85,           -- % for yellow; below this is red
  attachments text,                             -- links, one per line
  updated_at timestamptz default now(),
  updated_by text
);

-- Every send attempt
create table if not exists email_log (
  id uuid primary key default gen_random_uuid(),
  sent_at timestamptz not null default now(),
  mode text not null,                           -- TEST or LIVE
  level_id text,
  class_id uuid,
  student_id uuid,
  sent_to text,
  cc text,
  color text,
  status text not null,                         -- Sent / FAILED
  details text,
  sent_by text default (auth.jwt() ->> 'email')
);
create index if not exists email_log_level_idx on email_log (level_id, student_id);

alter table email_settings enable row level security;
alter table email_templates enable row level security;
alter table email_log enable row level security;

drop policy if exists "read settings" on email_settings;
drop policy if exists "admins write settings" on email_settings;
create policy "read settings" on email_settings for select to authenticated using (true);
create policy "admins write settings" on email_settings for all to authenticated using (is_admin()) with check (is_admin());

drop policy if exists "read templates" on email_templates;
drop policy if exists "admins write templates" on email_templates;
create policy "read templates" on email_templates for select to authenticated using (true);
create policy "admins write templates" on email_templates for all to authenticated using (is_admin()) with check (is_admin());

drop policy if exists "admins read log" on email_log;
drop policy if exists "admins add log" on email_log;
create policy "admins read log" on email_log for select to authenticated using (is_admin());
create policy "admins add log" on email_log for insert to authenticated with check (is_admin());

-- Dec 21: one shared message set ('nall' in email_templates) with a {description} per darga, and the
-- introduction that starts a boy's first email of the school year.
alter table email_settings add column if not exists descriptions jsonb;
alter table email_settings add column if not exists first_intro text;
