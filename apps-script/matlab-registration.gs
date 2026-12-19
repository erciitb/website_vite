/**
 * MATLAB bootcamp team registration -> Google Sheet
 * Bound to the Sheet: Extensions > Apps Script, paste this in Code.gs.
 *
 * POST  (JSON body)       -> saves a team. The second member is OPTIONAL: if the
 *                            client sends soloTeam:true (or an empty/N/A member 2),
 *                            member 2 is stored as "N/A" and its checks are skipped.
 *                            While REGISTRATIONS_OPEN is false, every POST is rejected
 *                            with { success: false, error: 'REGISTRATIONS_CLOSED' }.
 * GET   ?roll=25B1042     -> { registered: true/false }  (checks Member 1 AND Member 2 roll columns)
 *                            When registered it also returns the team, for the roadmap's
 *                            "Team details" box:
 *                            { registered: true, team: { teamName, member1Name, member1Roll,
 *                                                        member2Name, member2Roll } }
 *                            (member 2 fields are "N/A" for solo teams). Only names and roll
 *                            numbers are sent: never emails, phone numbers or departments.
 *                            Still works while closed: the website uses it to let
 *                            registered students into the bootcamp roadmap.
 *
 * After editing: Deploy > Manage deployments > (pencil) Edit > Version: New version > Deploy.
 * That keeps the same /exec URL the website uses.
 */

// Set to true to reopen registrations.
const REGISTRATIONS_OPEN = false;

const SHEET_NAME = 'Registrations';
const HEADERS = [
  'Timestamp',
  'Team Name',
  'Member 1 Name', 'Member 1 Roll Number', 'Member 1 LDAP Email', 'Member 1 Phone', 'Member 1 Department',
  'Member 2 Name', 'Member 2 Roll Number', 'Member 2 LDAP Email', 'Member 2 Phone', 'Member 2 Department',
];
const ROLL_COLS = [4, 9]; // Member 1 Roll Number, Member 2 Roll Number
const NA = 'N/A';

function doPost(e) {
  // Registrations closed: refuse before touching the sheet.
  if (!REGISTRATIONS_OPEN) {
    return jsonResponse({ success: false, error: 'REGISTRATIONS_CLOSED' });
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000); // handles many people registering at once

    const data = JSON.parse(e.postData.contents);

    const teamName = String(data.teamName || '').trim();
    const m1 = cleanMember(data.member1);

    // Second member is optional. Treat as solo if the client said so, or if the
    // second member arrived blank / as N/A (keeps old clients working too).
    const solo = data.soloTeam === true || isBlankMember(data.member2);
    const m2 = solo ? naMember() : cleanMember(data.member2);

    // Member 1 is always required.
    if (!teamName || !isComplete(m1)) {
      throw new Error('Missing required fields');
    }

    // Member 2 is only validated when the team is NOT solo.
    if (!solo) {
      if (!isComplete(m2)) {
        throw new Error('Missing required fields');
      }
      if (m1.rollNumber === m2.rollNumber) {
        throw new Error('Both members must have different roll numbers');
      }
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) sheet = ss.insertSheet(SHEET_NAME);

    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }

    // Backstop against duplicates. Member 1 is always checked; member 2 only when
    // present, so the "N/A" placeholder is never treated as a duplicate.
    if (isRegistered(sheet, m1.rollNumber)) {
      return jsonResponse({ success: false, error: 'ALREADY_REGISTERED', roll: m1.rollNumber });
    }
    if (!solo && isRegistered(sheet, m2.rollNumber)) {
      return jsonResponse({ success: false, error: 'ALREADY_REGISTERED', roll: m2.rollNumber });
    }

    sheet.appendRow([
      new Date(),
      teamName,
      m1.name, m1.rollNumber, m1.ldapEmail, m1.phone, m1.department,
      m2.name, m2.rollNumber, m2.ldapEmail, m2.phone, m2.department,
    ]);

    return jsonResponse({ success: true });
  } catch (err) {
    return jsonResponse({ success: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// ?roll=25B1042 -> { registered: false }
//               -> { registered: true, team: { teamName, member1Name, member1Roll, member2Name, member2Roll } }
// No roll param -> { status: 'ok', registrationsOpen } so you can test the /exec URL in a browser
function doGet(e) {
  try {
    const roll = e && e.parameter && e.parameter.roll;
    if (!roll) return jsonResponse({ status: 'ok', registrationsOpen: REGISTRATIONS_OPEN });

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    const team = sheet ? findTeam(sheet, roll) : null;
    if (!team) return jsonResponse({ registered: false });
    return jsonResponse({ registered: true, team: team });
  } catch (err) {
    return jsonResponse({ error: String(err) });
  }
}

/*
  The team row containing this roll (as Member 1 or Member 2), or null.
  Returns names and roll numbers only.
*/
function findTeam(sheet, roll) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  const target = String(roll).trim().toUpperCase();
  const rows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  const col = function (header) { return HEADERS.indexOf(header); }; // 0-based
  const text = function (v) { return String(v == null ? '' : v).trim(); };

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const m1Roll = text(r[col('Member 1 Roll Number')]).toUpperCase();
    const m2Roll = text(r[col('Member 2 Roll Number')]).toUpperCase();
    if (m1Roll !== target && m2Roll !== target) continue;
    return {
      teamName: text(r[col('Team Name')]),
      member1Name: text(r[col('Member 1 Name')]),
      member1Roll: m1Roll,
      member2Name: text(r[col('Member 2 Name')]) || NA,
      member2Roll: m2Roll || NA,
    };
  }
  return null;
}

function cleanMember(m) {
  m = m || {};
  return {
    name: String(m.name || '').trim(),
    rollNumber: String(m.rollNumber || '').trim().toUpperCase(),
    ldapEmail: String(m.ldapEmail || '').trim().toLowerCase(),
    phone: String(m.phone || '').trim(),
    department: String(m.department || '').trim(),
  };
}

// A placeholder member whose every field is "N/A" (used for solo teams).
function naMember() {
  return { name: NA, rollNumber: NA, ldapEmail: NA, phone: NA, department: NA };
}

// True when a member object is missing or every field is empty / "N/A".
function isBlankMember(m) {
  if (!m) return true;
  const vals = [m.name, m.rollNumber, m.ldapEmail, m.phone, m.department];
  return vals.every(function (v) {
    const s = String(v == null ? '' : v).trim().toUpperCase();
    return s === '' || s === NA;
  });
}

function isComplete(m) {
  return m.name && m.rollNumber && m.ldapEmail && m.phone && m.department;
}

// Case-insensitive lookup in BOTH roll number columns (Member 1 and Member 2).
// Real roll numbers never equal "N/A", so solo placeholders are never matched.
function isRegistered(sheet, roll) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return false;

  const target = String(roll).trim().toUpperCase();
  return ROLL_COLS.some(function (col) {
    const values = sheet.getRange(2, col, lastRow - 1, 1).getValues();
    return values.some(function (row) {
      return String(row[0]).trim().toUpperCase() === target;
    });
  });
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
