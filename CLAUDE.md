# Kriah Checker — project notes

## What this is
A static web app (GitHub Pages, no build step) for Kriah testing in Oholei Torah's pre-1א grade.
Data lives in Supabase (`tests`, `students`, `classes`, `recordings`, `class_access`, `admins`, `shares`).
- `school.html` — main app: teacher sign-in, roster, record a boy reading, AI checks it (onnxruntime-web model).
- `core.js` — expected sounds per word (Chabad / Sefardi pronunciation). `levels.js` — the old random test-word generator (practice only now).
- `dargas.js` — the official darga list and fixed test sheets, copied from the Kriah Test Generator spreadsheet (versions = sheet 1 / 2). Admin edits live in `test_banks` and replace them.
- `banks.js` — shared darga logic (`window.KB`): sheets, each test's result (score / max / fluency / NA), colors, progress rules (§6.5). `wordlists.js` — admin **Word lists** tab: edit and print sheets. SQL in `sql/test-banks.sql`.
- Tests store `level_id`, `bank_version`, `score`, `max_score`, `fluency`, `na`; `source='old-sheet'` rows are marks imported from the old sheet on 2026-12-03 (no recording).
- `reports.js` — class overview, report cards, parent emails (Gmail), share links, practice worksheets.
- `teachers.js` — admin vs teacher access. `progress.js` — AI accuracy tracking. `sounds.js` — sound trainer.
- `emails.js` — admin **Emails** tab ported from the old sheet: settings, per-darga green/yellow/red/not-tested messages, parent + melamed emails, preview/send, log. Tables in `sql/email-system.sql`; setup in `docs/parent-emails-setup.md`.
- **`v2` branch = the new system test copy** (Rabbi Greenfeld's 13 dargas; kriah-checker-v2.vercel.app). Work on it there; never merge to `main` until the user says so. It uses the same live database.
  - `assess.js` — new Test screen from `assessments.json`; saves to `tests_v2` (`sql/tests-v2.sql`). `results-v2.js` — Results tab: approvals and where each boy is holding.
  - `oldmarks.js` (`window.KO`) — reads the old marks in `tests` and converts them to the new darga numbers on the fly; never writes to them. The table is `MAP` (Rabbi Greenfeld still has to confirm it).
  - `reports.js` on this branch is rebuilt for the 13 dargas (reads `tests_v2` + converted old marks). Parent links are admin-only and hold approved results only. `testview.js` (`window.KV`) draws a marked test; also used by `share.html`.
  - `legacy/fake-v2.js` — made-up boys for testing v2 on localhost without the real database.
  - `edits.js` (`window.KE`) — admin **Edit tests** tab (replaces Word lists, which is hidden): change what's inside a box, never the layout. History + undo in `assessment_edits` (`sql/assessment-edits.sql`); `KE.apply(A)` puts the edits into the loaded assessments (originals kept on `it._orig`); each result saves the changed boxes in `tests_v2.edits`, and `KV.html/mistakes(id,marks,edits)` draw with them. `KE.printTest(id)` prints `paper/dNN.html` (the paper design, each box tagged `data-n`) with the edits filled in.
  - `paper/dNN.pdf` / `paper/rules.pdf` = the package's paper tests, one per file. `practice/dNN.pdf` (dargas 1–12) and `practice/rNN.pdf` (rules 1–13) = the practice pages for one darga / one rule; results, report cards, the parent page and parent emails link only to those.
  - `emails.js` on this branch sends from `tests_v2`, **approved results only**, with messages under ids `n1`…`n13`, `nrules` (the old `l…` messages are untouched). Each email gets a parent-page link (share.html) made when it is sent or copied.
  - Teachers see Test, Results, Reports. The old Review list is admin-only ("Review (old system)").
  - `speed.js` (`window.KS`) — speed color (Dec 20 spec): fluency vs a fixed target per test/round (`speed_targets`, median of the first 20 approved results, set on approval; admins can change it and the 80/60 lines in Boys to watch → Speed settings, `kriah_settings`). Speed never decides a pass. Grids show split boxes (`KS.box`, switch Both/Accuracy/Speed + key); report card, results card, Results list, parent page and parent email show both colors; red speed attaches `fluency/home/dNN.pdf` when that file exists (not in the repo yet). After approval `KS.afterApprove` logs retests to `score_changes`, puts boys on the accuracy/fluency lists (`watch_flags`, notes in `watch_notes`) and emails the resource department (`staff_roles`, role `resource` = Rabbi Laufer, who sees every class via `can_class`/`is_resource()`). Tabs: **Boys to watch**, **Score changes**. SQL: `sql/speed-resource.sql`. Fluency staff (role `fluency`) logins aren't wired to their boys yet.
- `sql/` — SQL to run by hand in the Supabase SQL editor (the app can't change the schema itself).
- `students.system_id` = the school's System Id (e.g. s2294272, from the school's student export); unique, hidden from teachers. Match boys by it, never by name (two boys can share a name).
- `students.first_he` / `last_he` = the boy's Hebrew name, spelled exactly as on the old marking sheet. Teachers see these (`studentLabel()` in school.html); the English `name` stays behind the scenes and is still used in parent emails. Name tables and the Reports grid run right to left.
- `share.html` — public parent report page. `practice.html` — standalone checker/trainer.
- After changing a shared script, bump its `?v=` cache-buster where it is loaded.

## The goal right now
Move features from the **old system** (a Google Sheet + Apps Script, "5787 תכנית פרי-1א") into this app, one feature at a time, as the user picks them.

The old system is documented locally in `legacy/` (git-ignored, **never commit it**: it holds live class-link tokens and the repo is public):
- `legacy/HANDOFF.md` — full developer handoff: tabs, features, rules, known problems, and the complete source.
- `legacy/apps-script/` — the bound Apps Script project (`Code.gs`, `SendDialog.html`, `AddDarga.html`).
- `legacy/seed/email-seed.sql` — the old email settings + messages converted for the new tables (has staff emails).
- `legacy/test-emails.html` — local test page for `emails.js` with a fake database (serve the repo root over http and open it).

Read the relevant handoff section before porting a feature. Rules to port exactly: progress/failing (§6.5), NA (§9.5), class skips (§9.10), per-darga color thresholds, email content (§6.2).

## Standing rules (from the user)
- **Always ask before sending real emails to parents.**
- **Don't change real marks while building or testing.**
- Hebrew-name tables run right-to-left (names on the right).
- Use **כיתה**, never שכבה.
- Don't make teachers fight Google multi-account sign-in. Old `?k=<token>` class links should keep working or redirect.
- Commit/push only when the user asks.

- Dec 21–22 (Greenfeld): newest result on a darga counts (`KO.fromNew`/`KO.boy`: approved beats waiting; an old-system pass is overridden by any new result). Repeated letter mistakes: a letter wrong only in the letter zone 3+ times counts twice (`score()` in assess.js, `KV.letterCap`); raw marks saved unchanged. Practice steps link to their booklet page (`KV.stepLink`). Parent emails: shared message set `nall` with `{description}` (email_settings.descriptions) and `{speed}`; a darga's own row overrides it; a boy's first LIVE email after Aug 1 starts with email_settings.first_intro. `paper/placement.pdf` = the quick placement check.
