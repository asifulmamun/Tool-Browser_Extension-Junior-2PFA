/**
 * Junior 2FA Pass Local Vault — private Google Sheet bridge (Google Apps Script web app).
 * MIT License. Developed by Al Mamun (asifulmamun) — https://asifulmamun.info.bd/tools?slug=junior-2fa-pass-local-vault
 *
 * Keeps your sheet private: the extension calls this web app with a secret access key and
 * gets back JSON in the Junior 2FA Pass Local Vault template format. Without the key it returns nothing.
 *
 * Sheet layout (tab names are case-sensitive):
 *   Codes   — required. 2FA template columns: id, type, issuer, label, secret, algorithm, digits,
 *             period, counter, domain, notes. Password rows: id, kind=password, title, url,
 *             username, password, notes. Put sealed values ("sealed1.…") in secret/password.
 *   Details — optional ("split" mode). Columns: id, issuer, label, domain, notes, title, url, username.
 *             Rows are joined to Codes by "id". Details may also live in another spreadsheet:
 *             set the script property DETAILS_SHEET_ID to that spreadsheet's id.
 *
 * Setup (see the Setup guide in the extension):
 *   1. Run setupKey() once and copy the access key from the execution log.
 *   2. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone.
 *   3. In the extension: Add a source → the web app URL, Method POST, body {"key":"<access key>"}.
 */

const CODES_TAB = 'Codes';
const DETAILS_TAB = 'Details';
const FIELDS = ['kind', 'type', 'issuer', 'label', 'secret', 'algorithm', 'digits', 'period', 'counter', 'domain', 'notes',
  'title', 'url', 'username', 'password'];

/** Run once (and again to rotate). The new key is printed in the execution log. */
function setupKey() {
  const key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('ACCESS_KEY', key);
  Logger.log('Access key (keep it private): ' + key);
}

function doGet(e) {
  return respond_(e && e.parameter && e.parameter.key);
}

function doPost(e) {
  let key = e && e.parameter && e.parameter.key;
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body && body.key) key = body.key;
  } catch (err) { /* not JSON: fall back to the form/query parameter */ }
  return respond_(key);
}

function respond_(key) {
  const expected = PropertiesService.getScriptProperties().getProperty('ACCESS_KEY');
  if (!expected || !key || !safeEqual_(String(key), expected)) return json_({ error: 'unauthorized' });
  return json_({ format: '2fa-vault', version: 1, exportedAt: new Date().toISOString(), entries: readEntries_() });
}

function readEntries_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const detailsId = PropertiesService.getScriptProperties().getProperty('DETAILS_SHEET_ID');
  const codes = readTab_(ss, CODES_TAB);
  const details = readTab_(detailsId ? SpreadsheetApp.openById(detailsId) : ss, DETAILS_TAB);
  const byId = {};
  details.forEach(d => { if (d.id) byId[d.id] = d; });
  return codes
    .map(c => {
      const d = (c.id && byId[c.id]) || {};
      const e = {};
      if (c.id) e.id = c.id;
      FIELDS.forEach(k => { const v = c[k] || d[k]; if (v) e[k] = v; });
      return e;
    })
    .filter(e => e.secret || e.password);
}

function readTab_(ss, name) {
  const sh = ss.getSheetByName(name);
  if (!sh) return [];
  const values = sh.getDataRange().getDisplayValues();
  if (values.length < 2) return [];
  const header = values[0].map(h => String(h).trim().toLowerCase());
  return values.slice(1)
    .filter(r => r.some(c => String(c).trim() !== ''))
    .map(r => {
      const o = {};
      header.forEach((h, i) => { if (h) o[h] = String(r[i] == null ? '' : r[i]).trim(); });
      return o;
    });
}

function safeEqual_(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
