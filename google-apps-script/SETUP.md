# VU Google Sheets workspace setup

This is a separate, low-cost Google Apps Script backend for the VU student-recruitment website. It is preconfigured for Davis's existing Google Sheet. It does not connect to or reuse the Davis AI or Kampala Threads databases.

## 1. Use the Google Sheet you already created
Use this exact spreadsheet — do not create another one:

https://docs.google.com/spreadsheets/d/1Megjt_UaVqwMkSSqxckgGTMv2f_VS3kbLgMwGaU9Ero/edit

The backend is already configured with this spreadsheet ID. It adds an `Applicants` tab and a `Workspace` tab without deleting your existing tabs or data. Keep the spreadsheet private and share it only with people you explicitly authorise.

## 2. Add the Apps Script files
1. Open the spreadsheet above while signed in to the Google account that should own the applicant records.
2. Open **Extensions → Apps Script**.
2. Replace the contents of the default `Code.gs` with the contents of this repository's `google-apps-script/Code.gs`.
3. In Apps Script, click **+ → HTML**, name the file exactly `Admin` (without the .html extension), and paste the contents of `google-apps-script/Admin.html`.
4. Save the project.
5. Select `setupVUWorkspace` and click **Run**. Review and approve Google's permission prompt. This creates the Applicants and Workspace tabs.

## 3. Set the private admin token
1. In Apps Script, open **Project Settings**.
2. Under **Script properties**, add:
   - Property: `ADMIN_TOKEN`
   - Value: a long, unique random password (at least 32 characters).
3. Save. Do not put this token in the public website, GitHub, or a message.

## 4. Deploy the web app
1. Click **Deploy → New deployment**.
2. Select **Web app**.
3. Execute as: **Me**.
4. Who has access: **Anyone** (the public form needs to submit enquiries without a Google sign-in).
5. Deploy and complete Google's authorisation.
6. Copy the Web app URL ending in `/exec`. Keep it private until the public form integration is configured.

The web app URL is not the admin password. The dashboard asks for the ADMIN_TOKEN before loading applicant records. The public submission endpoint accepts form fields and writes a new enquiry row.

## 5. Connect the public form
The current website continues to submit to Formspree so existing email notifications remain intact. The Google Sheets endpoint URL must be added to the website's integration setting after deployment. Do not remove the Formspree submission or replace it with a Sheets-only flow.

When connecting it, send these form fields: `surname`, `given_name`, `phone_number`, `whatsapp_number`, `email`, `preferred_intake`, `level_of_study`, `course_of_interest`, `highest_academic_qualification`, `preferred_sessions[]`, and `additional_information`.

**Important:** the existing upload inputs are not copied into Google Sheets as file attachments. Keep the current Formspree upload handling as-is and arrange document follow-up separately, as already agreed.

## 6. Open the admin dashboard
Open the deployed Web app URL ending in `/exec`, enter the ADMIN_TOKEN, and use the command centre to view enquiries, search records, change follow-up status, and add notes.

## Privacy and operational notes
- This is an independent recruitment support workspace, not Victoria University's official admissions system.
- Keep the spreadsheet private. Do not share applicant data or the admin token.
- Anyone who obtains the public endpoint can submit an enquiry; that is necessary for a public form. The admin read/update functions require the token.
- Google Apps Script quotas and Google account policies apply.
- Test with a dummy enquiry before advertising the form.