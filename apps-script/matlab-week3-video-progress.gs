/**
 * MATLAB bootcamp: WEEK 3 lecture video PROGRESS tracking.
 *
 * Week 3 has its OWN progress spreadsheet: this is not the Week 1 or Week 2 progress sheet.
 * Only reports for the Week 3 video (video: 'week3') are accepted; others get WRONG_VIDEO.
 *
 * This script is BOUND to the Week 3 progress Google Sheet. That sheet's first tab is a copy
 * of the registrations with a "Time" column right after each member's roll number:
 *
 *   Timestamp | Team Name | Member 1 Name | Member 1 Roll Number | Time | Member 2 Name | Member 2 Roll Number | Time
 *
 * - The website sends the furthest point watched (in SECONDS) every ~20 s. The roll number
 *   (from ITC SSO) is matched against the Member 1 / Member 2 roll columns, and the Time cell
 *   right after the matching roll is updated.
 * - The time only ever goes UP: a smaller value (rewinding) is ignored.
 * - Skipping is flagged by the website and logged to a "Flags" tab (created automatically).
 *   Students never see it.
 *
 * Setup:
 *  1. Create a NEW Google Sheet for Week 3 progress. Copy the registrations into its first tab
 *     and insert an empty "Time" column right after Member 1 Roll Number and after
 *     Member 2 Roll Number (same layout as the Week 1 progress sheet).
 *     If you start from a copy of an earlier week's progress sheet, CLEAR both Time columns
 *     first: any time left in them counts as Week 3 progress (and can unlock the assignment).
 *     Then Extensions -> Apps Script, paste this whole file, save.
 *  2. Deploy -> New deployment -> type "Web app"
 *       Execute as: Me
 *       Who has access: Anyone
 *  3. Copy the /exec URL into WEEK3_PROGRESS_SCRIPT_URL in src/components/MatlabShared.tsx.
 *
 * After editing this script: Deploy -> Manage deployments -> edit -> Version: New version
 * (keeps the same /exec URL).
 */

/* ---------- Config ---------- */

// The only video this sheet records (matches video="week3" on the website).
const VIDEO_ID = 'week3';

// Tab holding the roster + Time columns. Leave '' to use the FIRST tab of the spreadsheet.
const PROGRESS_TAB_NAME = '';
// Roll columns are found by headers starting with these (case-insensitive), so
// "Member 1 Roll", "Member 1 Roll Number" and "Member 1 Roll No." all work.
// The Time column is the column immediately to the RIGHT of each roll column.
const M1_ROLL_PREFIX = 'member 1 roll';
const M2_ROLL_PREFIX = 'member 2 roll';

const FLAGS_TAB_NAME = 'Flags';
const FLAG_HEADERS = ['Logged At', 'Roll', 'Team Name', 'Member', 'Video', 'Reason', 'From (s)', 'To (s)', 'Skip Count'];

const MAX_SECONDS = 6 * 60 * 60; // sanity cap on reported times

/* ---------- Helpers ---------- */

const norm_ = (v) => String(v == null ? '' : v).trim().toUpperCase();

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function progressSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = PROGRESS_TAB_NAME ? ss.getSheetByName(PROGRESS_TAB_NAME) : ss.getSheets()[0];
  if (!sheet) throw new Error('Progress tab "' + PROGRESS_TAB_NAME + '" not found');
  return sheet;
}

/*
  Finds the roll in the progress tab.
  Returns { sheet, row (1-based), timeCol (1-based), member (1|2), teamName, time } or null.
*/
function findMember_(roll) {
  const sheet = progressSheet_();
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return null;

  const headers = values[0].map((h) => String(h).trim().toLowerCase());
  const m1Col = headers.findIndex((h) => h.indexOf(M1_ROLL_PREFIX) === 0);
  const m2Col = headers.findIndex((h) => h.indexOf(M2_ROLL_PREFIX) === 0);
  if (m1Col === -1 || m2Col === -1) {
    throw new Error('Progress tab needs "Member 1 Roll..." and "Member 2 Roll..." headers');
  }
  const teamCol = headers.indexOf('team name');

  for (let r = 1; r < values.length; r++) {
    const member = norm_(values[r][m1Col]) === roll ? 1 : norm_(values[r][m2Col]) === roll ? 2 : 0;
    if (!member) continue;
    const timeIdx = (member === 1 ? m1Col : m2Col) + 1; // 0-based
    return {
      sheet,
      row: r + 1,
      timeCol: timeIdx + 1,
      member,
      teamName: teamCol === -1 ? '' : String(values[r][teamCol]).trim(),
      time: Number(values[r][timeIdx]) || 0,
    };
  }
  return null;
}

function flagsSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(FLAGS_TAB_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(FLAGS_TAB_NAME);
    sheet.appendRow(FLAG_HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, FLAG_HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

const secs_ = (v) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 0 && n <= MAX_SECONDS ? n : null;
};

/* ---------- Web app ---------- */

// GET ?roll=25B1042
//  -> { registered: true, member: 1|2, time: <seconds stored> }
//  -> { error: 'NOT_REGISTERED' }
function doGet(e) {
  try {
    const roll = norm_(e && e.parameter && e.parameter.roll);
    if (!roll) return json_({ error: 'BAD_REQUEST' });
    const m = findMember_(roll);
    if (!m) return json_({ error: 'NOT_REGISTERED' });
    return json_({ registered: true, member: m.member, time: m.time });
  } catch (err) {
    return json_({ error: String(err) });
  }
}

// POST { action: 'progress', roll, video, time }
//  -> { success: true, time: <stored seconds, never lower than before> }
// POST { action: 'flag', roll, video, reason, from, to, skips }
//  -> { success: true }
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const data = JSON.parse(e.postData.contents);
    const roll = norm_(data.roll);
    if (!roll) return json_({ success: false, error: 'MISSING_ROLL' });
    if (String(data.video || '') !== VIDEO_ID) return json_({ success: false, error: 'WRONG_VIDEO' });

    if (data.action === 'progress') {
      const time = secs_(data.time);
      if (time === null) return json_({ success: false, error: 'BAD_TIME' });
      const m = findMember_(roll);
      if (!m) return json_({ success: false, error: 'NOT_REGISTERED' });
      // Only the furthest point counts: rewinding never lowers the stored time.
      if (time > m.time) {
        m.sheet.getRange(m.row, m.timeCol).setValue(time);
        SpreadsheetApp.flush();
        return json_({ success: true, time });
      }
      return json_({ success: true, time: m.time });
    }

    if (data.action === 'flag') {
      const m = findMember_(roll);
      flagsSheet_().appendRow([
        new Date(),
        roll,
        m ? m.teamName : '(not in progress sheet)',
        m ? 'Member ' + m.member : '',
        String(data.video || ''),
        String(data.reason || '').slice(0, 100),
        secs_(data.from),
        secs_(data.to),
        Number(data.skips) || 0,
      ]);
      return json_({ success: true });
    }

    return json_({ success: false, error: 'BAD_ACTION' });
  } catch (err) {
    return json_({ success: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
