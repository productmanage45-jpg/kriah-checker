# Parent emails: one-time setup

The **Emails** tab (admins only) replaces the old Google Sheet's "📧 Send Marks" menu.

## 1. Create the database tables (required)
In Supabase: **SQL Editor → New query**, paste [`sql/email-system.sql`](../sql/email-system.sql), and click **Run**.
It adds the melamed name and email to `classes`, plus the `email_settings`, `email_templates` and `email_log` tables. Running it twice is safe.

## 2. Bring over the old sheet's settings and messages (optional)
The old Email Settings and per-darga messages (א–ח) were converted into an SQL file that is kept **outside the repo**, because it holds staff emails. Run it the same way, after step 1.
Then fill in parent emails in **Emails → Parents & melamdim → Paste from the old sheet** (copy the rows of the old hidden *Parent Emails* tab).

## 3. Send straight from Gmail (optional, recommended)
Without this, each email is copied and pasted into Gmail by hand. With it, one click sends the whole batch from the signed-in person's school Gmail.
1. Go to <https://console.cloud.google.com/>, signed in with the school account, and create a project (e.g. "Kriah emails").
2. **APIs & Services → Library**: enable the **Gmail API**.
3. **APIs & Services → OAuth consent screen**: choose **Internal** (only school accounts, no Google review needed). Fill in the app name and support email.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**: type **Web application**. Under **Authorized JavaScript origins** add every address the app runs from:
   `https://kriah-checker-v2.vercel.app` (the new-system test copy) and `https://productmanage45-jpg.github.io` (the regular site).
5. Copy the **Client ID** (it ends in `.apps.googleusercontent.com`; it is not a secret) and send it to whoever updates the site; it goes into `school.html`:
   `window.KRIAH_GOOGLE_CLIENT_ID='…';`
6. The first time an admin presses Send, Google asks them to allow "send email on your behalf". Tick the box. Emails go out from that admin's own school Gmail.

## How it works (new system, v2 branch)
- **Test mode starts ON.** Every email goes to the test recipient with "[TEST]" in the subject and a yellow box saying who would get it. Turn it off in **Settings** when ready.
- **Only approved results are sent.** After an admin approves results in **Results**, the app offers to send those parent emails right away (or, without step 3, opens **Emails → Send** to copy them into Gmail).
- Each email: the boy's Hebrew name, the darga, the melamed and the Hebrew date; the message for his color; a box with his score, sounds read, reading speed and time next to the class average (only when 3+ boys in his class took it); a button to his results page; the progress bar.
- **Attachments:** for yellow and red, that darga's practice pages (`practice/dNN.pdf`) or the pages of the rules he missed (`practice/rNN.pdf`) are attached as PDF files when sent from the app.
- **Grand test rounds ב–ד** have their own entries; until they get their own messages they use darga יג's. Their box shows his speed this round, last round and the change.
- Every send is logged in `email_log` and on the result itself (`tests_v2.emailed_at` / `emailed_to`, from `sql/emails-v2.sql`); Results shows "Emailed" with the date.

## Not ported (yet)
- **Kriah Schedule** section (this week's parsha and the next 3 dargas, read from the "מבחן" sheet).
- **One-page results PDF.** The results page link shows the same thing.
- Emails copied by hand into Gmail are not marked as sent.
- Class-level darga skips (old Class Page Access column E) in the progress bar.
