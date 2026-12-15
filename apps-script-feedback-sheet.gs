/**
 * Christmas Iron Chef 2026 — Click-to-Pin Feedback Backend (Google Apps Script)
 * Account: admin.easystriketools@gmail.com (Work Drive)
 *
 * Setup (60 seconds):
 * 1. Create a new Google Sheet in admin.easystriketools@gmail.com
 *    (e.g., "Christmas Iron Chef 2026 — Website Feedback").
 * 2. Open Extensions -> Apps Script, replace the code with this file, and Save.
 * 3. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me (admin.easystriketools@gmail.com)
 *      - Who has access: Anyone
 * 4. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *    and paste it into GOOGLE_SHEET_WEBHOOK_URL in review-pins.js.
 */

const SHEET_NAME = 'Feedback';
const HEADERS = [
  'Pin ID',
  'Timestamp',
  'Reviewer',
  'Section',
  'Priority',
  'Comment',
  'X%',
  'Y%',
  'Viewport',
  'Status',
  'Page URL'
];

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length)
      .setFontWeight('bold')
      .setBackground('#7c1720')
      .setFontColor('#ffffff');
    sheet.setColumnWidths(1, HEADERS.length, 140);
    sheet.setColumnWidth(6, 360); // Comment
  }
  return sheet;
}

function jsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  try {
    const sheet = getOrCreateSheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      return jsonOutput_({ ok: true, pins: [] });
    }
    const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
    const pins = values
      .filter(r => r[0])
      .map(r => ({
        id: String(r[0]),
        timestamp: String(r[1]),
        reviewer: String(r[2]),
        section: String(r[3]),
        priority: String(r[4]),
        comment: String(r[5]),
        xPct: Number(r[6]),
        yPct: Number(r[7]),
        viewport: String(r[8]),
        status: String(r[9] || 'Open'),
        pageUrl: String(r[10] || '')
      }));
    return jsonOutput_({ ok: true, pins: pins });
  } catch (err) {
    return jsonOutput_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const data = JSON.parse(raw);
    const sheet = getOrCreateSheet_();

    if (data.action === 'resolve' && data.id) {
      const lastRow = sheet.getLastRow();
      if (lastRow >= 2) {
        const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (let i = 0; i < ids.length; i++) {
          if (String(ids[i][0]) === String(data.id)) {
            const nextStatus = data.status === 'Open' ? 'Open' : 'Resolved';
            sheet.getRange(i + 2, 10).setValue(nextStatus);
            return jsonOutput_({ ok: true, id: data.id, status: nextStatus });
          }
        }
      }
      return jsonOutput_({ ok: false, error: 'Pin ID not found' });
    }

    const id = data.id || ('PIN-' + Date.now());
    const timestamp = data.timestamp || new Date().toISOString();
    sheet.appendRow([
      id,
      timestamp,
      String(data.reviewer || 'Guest').slice(0, 80),
      String(data.section || 'top').slice(0, 60),
      String(data.priority || 'Quick Tweak').slice(0, 40),
      String(data.comment || '').slice(0, 2000),
      Number(data.xPct || 0),
      Number(data.yPct || 0),
      String(data.viewport || ''),
      'Open',
      String(data.pageUrl || '')
    ]);

    return jsonOutput_({ ok: true, id: id });
  } catch (err) {
    return jsonOutput_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
