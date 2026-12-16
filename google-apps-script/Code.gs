/**
 * VU Student Recruitment Workspace
 * Bound to a dedicated Google Sheet. Keep this project separate from all other apps.
 *
 * First-time setup:
 * 1. Create a blank Google Sheet.
 * 2. Extensions > Apps Script; replace the starter code with this file.
 * 3. Run setupVUWorkspace() and approve permissions.
 * 4. Project Settings > Script properties: add ADMIN_TOKEN with a long random value.
 * 5. Deploy > New deployment > Web app; Execute as: Me; Who has access: Anyone.
 * 6. Keep the deployment URL private for the admin. Public form submissions use doPost.
 *
 * Applicant data is personal information. Restrict access to the Sheet and script project.
 */

const VU_SPREADSHEET_ID = '1Megjt_UaVqwMkSSqxckgGTMv2f_VS3kbLgMwGaU9Ero';
const VU_SHEET_NAME = 'Applicants';
const VU_HEADERS = [
  'Reference', 'Submitted At', 'Status', 'Surname', 'Given Name',
  'Phone', 'WhatsApp', 'Email', 'Preferred Intake', 'Level of Study',
  'Faculty', 'Programme', 'Qualification', 'Study Mode', 'Applicant Message',
  'Follow-up Notes', 'Source'
];

function setupVUWorkspace() {
  const ss = SpreadsheetApp.openById(VU_SPREADSHEET_ID);
  if (!ss) throw new Error('Open this script from the dedicated VU Google Sheet.');
  let sheet = ss.getSheetByName(VU_SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(VU_SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, VU_HEADERS.length).setValues([VU_HEADERS]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, VU_HEADERS.length).setFontWeight('bold');
    sheet.autoResizeColumns(1, VU_HEADERS.length);
  }
  let config = ss.getSheetByName('Workspace');
  if (!config) config = ss.insertSheet('Workspace');
  if (config.getLastRow() === 0) {
    config.getRange(1, 1, 5, 2).setValues([
      ['Workspace', 'VU Student Recruitment'],
      ['Purpose', 'Private applicant follow-up and recruitment management'],
      ['Owner', 'Davis Israel'],
      ['Privacy', 'Restrict this spreadsheet to authorised users only'],
      ['Reminder', 'This is an independent recruitment support workspace, not VU official admissions']
    ]);
    config.autoResizeColumns(1, 2);
  }
  return 'VU workspace is ready.';
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Admin')
    .setTitle('VU Recruitment Command Centre')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function doPost(e) {
  try {
    const p = (e && e.parameter) ? e.parameter : {};
    const action = String(p.action || 'submit');
    if (action !== 'submit') return json_({ ok: false, error: 'Unsupported action' });
    const ss = SpreadsheetApp.openById(VU_SPREADSHEET_ID);
    if (!ss) throw new Error('Workspace spreadsheet is not configured.');
    let sheet = ss.getSheetByName(VU_SHEET_NAME);
    if (!sheet) {
      setupVUWorkspace();
      sheet = ss.getSheetByName(VU_SHEET_NAME);
    }
    const reference = 'VU-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss') + '-' + Utilities.getUuid().slice(0, 5).toUpperCase();
    const row = [
      reference, new Date(), 'New',
      safe_(p.surname), safe_(p.given_name), safe_(p.phone_number),
      safe_(p.whatsapp_number), safe_(p.email), safe_(p.preferred_intake),
      safe_(p.level_of_study), safe_(p.faculty), safe_(p.course_of_interest),
      safe_(p.highest_academic_qualification), safe_(p['preferred_sessions[]'] || p.preferred_sessions),
      safe_(p.additional_information), '', safe_(p.source || 'VU recruitment website')
    ];
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try { sheet.appendRow(row); } finally { lock.releaseLock(); }
    return json_({ ok: true, reference: reference });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'Could not save the enquiry.' });
  }
}

function getDashboard(token) {
  requireAdmin_(token);
  const sheet = SpreadsheetApp.openById(VU_SPREADSHEET_ID).getSheetByName(VU_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return { total: 0, newCount: 0, contacted: 0, inProgress: 0, applicants: [] };
  const values = sheet.getDataRange().getValues();
  const headers = values.shift();
  const applicants = values.map((r, i) => {
    const obj = { row: i + 2 };
    headers.forEach((h, j) => obj[h] = r[j] instanceof Date ? r[j].toISOString() : String(r[j] == null ? '' : r[j]));
    return obj;
  }).reverse();
  return {
    total: applicants.length,
    newCount: applicants.filter(a => a.Status === 'New').length,
    contacted: applicants.filter(a => a.Status === 'Contacted').length,
    inProgress: applicants.filter(a => a.Status === 'In progress').length,
    applicants: applicants
  };
}

function updateApplicant(token, rowNumber, status, notes) {
  requireAdmin_(token);
  const allowed = ['New', 'Contacted', 'In progress', 'Documents pending', 'Admitted', 'Not proceeding'];
  if (allowed.indexOf(String(status)) === -1) throw new Error('Invalid status.');
  const sheet = SpreadsheetApp.openById(VU_SPREADSHEET_ID).getSheetByName(VU_SHEET_NAME);
  const row = Number(rowNumber);
  if (!sheet || !Number.isInteger(row) || row < 2 || row > sheet.getLastRow()) throw new Error('Applicant record not found.');
  sheet.getRange(row, 3).setValue(status);
  sheet.getRange(row, 16).setValue(safe_(notes));
  return { ok: true };
}

function requireAdmin_(token) {
  const expected = PropertiesService.getScriptProperties().getProperty('ADMIN_TOKEN');
  if (!expected || !token || !constantTimeEquals_(String(token), expected)) {
    throw new Error('Unauthorised. Check your admin token.');
  }
}

function constantTimeEquals_(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function safe_(value) {
  let s = String(value == null ? '' : value).trim().slice(0, 4000);
  if (/^[=+@]/.test(s)) s = "'" + s;
  return s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
