/**
 * MATLAB bootcamp — WEEK 3 TEAM assignment submissions.
 *
 * Week 3 has its OWN submissions spreadsheet: this is not the Week 1 or Week 2 submissions sheet.
 * This script only accepts week 3; anything else is rejected with INVALID_WEEK.
 *
 * Two separate Google Sheets are involved:
 *   - WEEK 3 SUBMISSIONS sheet (this script is bound to it) -> submissions are written here.
 *   - REGISTRATION sheet (a different spreadsheet)    -> only READ, by its ID, to look up
 *     each student's team: Team Name, Member 1 Roll Number, Member 2 Roll Number.
 *     Nothing is ever written to it, and the registration script is not involved.
 *
 * Rules:
 *  - One submission per TEAM per week. Either teammate can submit.
 *  - Once a team has submitted, neither member can submit again (no edits).
 *  - Only roll numbers found in the registration sheet can submit.
 *
 * Setup:
 *  1. Create a NEW Google Sheet for Week 3 submissions (e.g. "MATLAB Week 3 Submissions").
 *     Open it -> Extensions -> Apps Script, paste this whole file.
 *  2. Fill in REGISTRATION_SHEET_ID below. It's the long code in the REGISTRATION sheet's URL:
 *       https://docs.google.com/spreadsheets/d/<THIS PART>/edit
 *     Save.
 *  3. Deploy -> New deployment -> type "Web app"
 *       Execute as: Me            (this Google account must be able to open the registration sheet)
 *       Who has access: Anyone
 *     Approve the permissions prompt (it asks for access to your spreadsheets, because the
 *     script opens the registration sheet by ID).
 *  4. Copy the /exec URL into WEEK3_SUBMISSION_SCRIPT_URL in src/components/MatlabShared.tsx.
 *
 * If you edit this script later: Deploy -> Manage deployments -> edit -> Version: New version.
 * That keeps the same /exec URL. ("New deployment" would give a different URL.)
 *
 * Submissions go to a "Week 3" tab, created on the first submission:
 *   Submitted At | Team Name | Submitted By (Roll) | Submitted By (Name) | Member 1 Roll | Member 2 Roll | Drive Link
 */

/* ---------- Config ---------- */

// The Week 3 SUBMISSIONS sheet. Needed only if this script was created on its own
// (script.google.com -> New project) instead of from the sheet (Extensions -> Apps Script).
// It's the long code in the submissions sheet's URL: https://docs.google.com/spreadsheets/d/<THIS>/edit
// Leave '' when the script is opened from the sheet itself.
const SUBMISSIONS_SHEET_ID = '';

const REGISTRATION_SHEET_ID = '1kHpUv8Pq4v8YUerUBU9GNumjWpAbVrtWkXuA4Pof02Q';
// Tab and column headers in the REGISTRATION sheet (match the registration script).
const REGISTRATION_TAB_NAME = 'Registrations';
const REG_TEAM_HEADER = 'Team Name';
const REG_M1_ROLL_HEADER = 'Member 1 Roll Number';
const REG_M2_ROLL_HEADER = 'Member 2 Roll Number';
// Shown on the website's submission card. (Emails and phone numbers are deliberately NOT sent.)
const REG_M1_NAME_HEADER = 'Member 1 Name';
const REG_M1_DEPT_HEADER = 'Member 1 Department';
const REG_M2_NAME_HEADER = 'Member 2 Name';
const REG_M2_DEPT_HEADER = 'Member 2 Department';

// The only week this sheet accepts.
const WEEK = 3;
const DRIVE_RE = /^https:\/\/(drive|docs)\.google\.com\/\S+$/i;
const NA = 'N/A';
const HEADERS = [
  'Submitted At',
  'Team Name',
  'Submitted By (Roll)',
  'Submitted By (Name)',
  'Member 1 Roll',
  'Member 2 Roll',
  'Drive Link',
];
const C = { AT: 0, TEAM: 1, BY_ROLL: 2, BY_NAME: 3, M1: 4, M2: 5, LINK: 6 }; // 0-based

/* ---------- Helpers ---------- */

const norm_ = (v) => String(v == null ? '' : v).trim().toUpperCase();
const isRoll_ = (v) => !!v && v !== NA;

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function fmt_(date) {
  return Utilities.formatDate(date, 'Asia/Kolkata', 'dd MMM yyyy, hh:mm a');
}

function validWeek_(week) {
  return week === WEEK;
}

/*
  Looks up a roll number in the REGISTRATION sheet (a different spreadsheet).
  Returns { teamName, member1Roll, member1Name, member1Dept, member2Roll, member2Name, member2Dept }
  or null if not registered. Member 2 fields are 'N/A' for solo teams.
*/
function findTeam_(roll) {
  if (!REGISTRATION_SHEET_ID || REGISTRATION_SHEET_ID.indexOf('PASTE_') === 0) {
    throw new Error('REGISTRATION_SHEET_ID is not set in the submissions script');
  }
  const sheet = SpreadsheetApp.openById(REGISTRATION_SHEET_ID).getSheetByName(REGISTRATION_TAB_NAME);
  if (!sheet) throw new Error('Tab "' + REGISTRATION_TAB_NAME + '" not found in the registration sheet');

  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return null;

  const headers = values[0].map((h) => String(h).trim());
  const teamCol = headers.indexOf(REG_TEAM_HEADER);
  const m1Col = headers.indexOf(REG_M1_ROLL_HEADER);
  const m2Col = headers.indexOf(REG_M2_ROLL_HEADER);
  if (teamCol === -1 || m1Col === -1 || m2Col === -1) {
    throw new Error('Registration sheet is missing one of: ' + [REG_TEAM_HEADER, REG_M1_ROLL_HEADER, REG_M2_ROLL_HEADER].join(', '));
  }

  // Optional display columns: blank if a header is missing.
  const cell = (row, header) => {
    const i = headers.indexOf(header);
    return i === -1 ? '' : String(row[i] == null ? '' : row[i]).trim();
  };

  for (let r = 1; r < values.length; r++) {
    const m1 = norm_(values[r][m1Col]);
    const m2 = norm_(values[r][m2Col]);
    if ((isRoll_(m1) && m1 === roll) || (isRoll_(m2) && m2 === roll)) {
      const solo = !isRoll_(m2);
      return {
        teamName: String(values[r][teamCol]).trim(),
        member1Roll: m1,
        member1Name: cell(values[r], REG_M1_NAME_HEADER),
        member1Dept: cell(values[r], REG_M1_DEPT_HEADER),
        member2Roll: solo ? NA : m2,
        member2Name: solo ? NA : cell(values[r], REG_M2_NAME_HEADER),
        member2Dept: solo ? NA : cell(values[r], REG_M2_DEPT_HEADER),
      };
    }
  }
  return null;
}

function teamRolls_(team) {
  return [team.member1Roll, team.member2Roll].filter(isRoll_);
}

function getWeekSheet_(week) {
  // The SUBMISSIONS sheet: by ID if set, else the sheet this script is attached to.
  const ss = SUBMISSIONS_SHEET_ID
    ? SpreadsheetApp.openById(SUBMISSIONS_SHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error(
      'This script is not attached to a sheet: set SUBMISSIONS_SHEET_ID, or open it from the ' +
        'submissions sheet via Extensions -> Apps Script',
    );
  }
  const name = 'Week ' + week;
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

// Returns the existing submission row (array) for any of these rolls, or null.
function findSubmission_(sheet, rolls) {
  const last = sheet.getLastRow();
  if (last < 2) return null;
  const rows = sheet.getRange(2, 1, last - 1, HEADERS.length).getValues();
  for (let i = 0; i < rows.length; i++) {
    const rowRolls = [rows[i][C.M1], rows[i][C.M2], rows[i][C.BY_ROLL]].map(norm_);
    if (rolls.some((r) => rowRolls.indexOf(r) !== -1)) return rows[i];
  }
  return null;
}

// What the website's "Submission completed" card shows.
// Team name and member details come from the REGISTRATION sheet (`team`);
// who submitted, when, and the link come from the submission row.
function submissionInfo_(row, team) {
  const at = row[C.AT];
  return {
    ...team,
    submitted: true,
    submittedByRoll: String(row[C.BY_ROLL]),
    submittedByName: String(row[C.BY_NAME]),
    link: String(row[C.LINK]),
    submittedAt: at instanceof Date ? fmt_(at) : String(at),
  };
}

/* ---------- Web app ---------- */

// GET ?roll=25B1042&week=1
//  -> { submitted: false, ...team }
//  -> { submitted: true, ...team, submittedByRoll, submittedByName, link, submittedAt }
//     (team = teamName, member1Roll/Name/Dept, member2Roll/Name/Dept)
//  -> { error: 'NOT_REGISTERED' }
function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    const roll = norm_(p.roll);
    const week = Number(p.week);
    if (!roll || !validWeek_(week)) return json_({ error: 'BAD_REQUEST' });

    const team = findTeam_(roll);
    if (!team) return json_({ error: 'NOT_REGISTERED' });

    const existing = findSubmission_(getWeekSheet_(week), teamRolls_(team));
    if (existing) return json_(submissionInfo_(existing, team));
    return json_({ ...team, submitted: false });
  } catch (err) {
    return json_({ error: String(err) });
  }
}

// POST { week, roll, name, link }
//  -> { success: true, ...submission info }
//  -> { success: false, error: 'ALREADY_SUBMITTED', ...existing submission info }
//  -> { success: false, error: 'NOT_REGISTERED' | 'INVALID_LINK' | ... }
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000); // stops both teammates submitting at the same instant
  try {
    const data = JSON.parse(e.postData.contents);
    const roll = norm_(data.roll);
    const name = String(data.name || '').trim();
    const week = Number(data.week);
    const link = String(data.link || '').trim();

    if (!roll) return json_({ success: false, error: 'MISSING_ROLL' });
    if (!validWeek_(week)) return json_({ success: false, error: 'INVALID_WEEK' });
    if (!DRIVE_RE.test(link)) return json_({ success: false, error: 'INVALID_LINK' });

    const team = findTeam_(roll);
    if (!team) return json_({ success: false, error: 'NOT_REGISTERED' });

    const sheet = getWeekSheet_(week);
    const existing = findSubmission_(sheet, teamRolls_(team));
    if (existing) {
      return json_(Object.assign({ success: false, error: 'ALREADY_SUBMITTED' }, submissionInfo_(existing, team)));
    }

    const row = [new Date(), team.teamName, roll, name, team.member1Roll, team.member2Roll, link];
    sheet.appendRow(row);
    SpreadsheetApp.flush();
    return json_(Object.assign({ success: true }, submissionInfo_(row, team)));
  } catch (err) {
    return json_({ success: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
