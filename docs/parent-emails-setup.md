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
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**: type **Web application**. Under **Authorized JavaScript origins** add the site's address (e.g. `https://<user>.github.io`).
5. Copy the **Client ID** (it ends in `.apps.googleusercontent.com`; it is not a secret) into `school.html`:
   `window.KRIAH_GOOGLE_CLIENT_ID='…';`

## How it works
- **Test mode starts ON.** Every email goes to the test recipient with "[TEST]" in the subject and a yellow box saying who would get it. Turn it off in **Settings** when ready.
- Each boy's color comes from his **latest test on the chosen darga**: % of words read with no mistake. Defaults: green 95%+, yellow 85%+, otherwise red (19 / 17 on a 20-word test, as in the old sheet). Boys with no test on that darga get the 🟠 message, and are not ticked unless you tick them.
- The progress bar follows the old rules: green or yellow = passed; א and ב count as passed; ה passes together with ד.
- Every send is logged in `email_log`, and the Send list shows who already got that darga's email.

## Not ported (yet)
- **Kriah Schedule** section (this week's parsha and the next 3 dargas, read from the "מבחן" sheet).
- **Real file attachments.** Attachment links appear as buttons in the email instead; share each file as "Anyone with the link can view".
- Class-level darga skips (old Class Page Access column E) in the progress bar.
