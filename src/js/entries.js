// Entry model: normalize, parse many import formats, build otpauth URIs, CSV I/O.
import { cleanSecret, isValidBase32 } from './base32.js';
import { isSealed } from './seal.js';
import { hostOf } from './match.js';

export const EXPORT_FORMAT = '2fa-vault';

const pick = (o, keys) => {
  for (const k of keys) {
    for (const ok of Object.keys(o)) {
      if (ok.toLowerCase().replace(/[\s_-]/g, '') === k && o[ok] !== undefined && o[ok] !== null && o[ok] !== '') return o[ok];
    }
  }
  return undefined;
};

/** Turn any supported shape into a clean entry, or null if unusable. */
export function normalizeEntry(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') return raw.trim().startsWith('otpauth://') ? parseOtpauth(raw.trim()) : null;
  if (typeof raw !== 'object') return null;

  // Password entries: kind=password, or a password field without an OTP secret.
  const kindField = String(pick(raw, ['kind', 'entrytype', 'category']) || '').toLowerCase();
  const pwField = pick(raw, ['password', 'pass', 'pwd', 'passwd', 'loginpassword']);
  if (kindField === 'password' || (pwField !== undefined && !pick(raw, ['secret', 'secretkey', 'seed', 'totpsecret']))) {
    return normalizePassword(raw);
  }

  const uri = pick(raw, ['uri', 'otpauth', 'otpauthuri', 'url', 'link']);
  if (typeof uri === 'string' && uri.trim().startsWith('otpauth://')) {
    const e = parseOtpauth(uri.trim());
    if (e) {
      const domain = pick(raw, ['domain', 'website', 'site']);
      const notes = pick(raw, ['notes', 'note', 'comment']);
      if (domain) e.domain = String(domain);
      if (notes) e.notes = String(notes);
      if (raw.id) e.id = String(raw.id);
    }
    return e;
  }

  // 2FAS (services[]) and Aegis (entries[].info) nest OTP details.
  const nested = raw.otp && typeof raw.otp === 'object' ? raw.otp : raw.info && typeof raw.info === 'object' ? raw.info : {};
  const merged = { ...raw, ...nested };
  const secret = pick(merged, ['secret', 'secretkey', 'key', 'seed', 'totpsecret', 'totp']);
  if (!secret || !(isValidBase32(secret) || isSealed(secret))) return null;
  let type = String(pick(merged, ['tokentype', 'type', 'otptype', 'kind']) || 'totp').toLowerCase();
  type = type === 'hotp' ? 'hotp' : 'totp';
  const site = pick(raw, ['website', 'site', 'domain']);
  const urlField = pick(raw, ['url']);
  const e = {
    type,
    issuer: String(pick(merged, ['issuer', 'service', 'provider', 'name']) || ''),
    label: String(pick(merged, ['label', 'account', 'username', 'user', 'email', 'login']) || ''),
    secret: isSealed(secret) ? String(secret).trim() : cleanSecret(secret),
    algorithm: normAlgo(pick(merged, ['algorithm', 'algo', 'hash'])),
    digits: clampInt(pick(merged, ['digits', 'length']), 6, 6, 10),
    period: clampInt(pick(merged, ['period', 'interval', 'step']), 30, 1, 3600),
    counter: clampInt(pick(merged, ['counter']), 0, 0, Number.MAX_SAFE_INTEGER),
    domain: String(site || (typeof urlField === 'string' && !urlField.startsWith('otpauth') ? urlField : '') || ''),
    notes: String(pick(raw, ['notes', 'note', 'comment']) || ''),
  };
  // If the issuer came from the "name" field and equals the label, avoid duplication.
  if (e.issuer && e.issuer === e.label) e.label = '';
  if (raw.id) e.id = String(raw.id);
  return e;
}

function normalizePassword(raw) {
  const password = pick(raw, ['password', 'pass', 'pwd', 'passwd', 'loginpassword']);
  if (password === undefined || password === '') return null;
  const url = String(pick(raw, ['url', 'loginuri', 'website', 'site', 'link', 'uri', 'domain']) || '');
  const e = {
    kind: 'password',
    title: String(pick(raw, ['title', 'name', 'issuer', 'service']) || hostOf(url) || ''),
    url,
    username: String(pick(raw, ['username', 'loginusername', 'user', 'login', 'email', 'account', 'label']) || ''),
    password: String(password),
    notes: String(pick(raw, ['notes', 'note', 'comment']) || ''),
  };
  if (raw.id) e.id = String(raw.id);
  return e;
}

export const isPassword = e => e?.kind === 'password';

function normAlgo(a) {
  const k = String(a || 'SHA1').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return ['SHA1', 'SHA256', 'SHA512'].includes(k) ? k : 'SHA1';
}
function clampInt(v, def, min, max) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= min && n <= max ? n : def;
}

export function parseOtpauth(uri) {
  let url;
  try { url = new URL(uri); } catch { return null; }
  if (url.protocol !== 'otpauth:') return null;
  // URL parsing of non-special schemes: host = type, pathname = "/label".
  const type = (url.host || url.pathname.replace(/^\/\//, '').split('/')[0]).toLowerCase();
  if (type !== 'totp' && type !== 'hotp') return null;
  const path = url.host ? url.pathname.slice(1) : url.pathname.replace(/^\/\/[^/]+\//, '');
  let label = safeDecode(path);
  const p = url.searchParams;
  const secret = p.get('secret');
  if (!secret || !isValidBase32(secret)) return null;
  let issuer = p.get('issuer') || '';
  const colon = label.indexOf(':');
  if (colon !== -1) {
    const prefix = label.slice(0, colon).trim();
    if (!issuer) issuer = prefix;
    if (prefix === issuer) label = label.slice(colon + 1).trim();
  }
  return {
    type, issuer, label,
    secret: cleanSecret(secret),
    algorithm: normAlgo(p.get('algorithm')),
    digits: clampInt(p.get('digits'), 6, 6, 10),
    period: clampInt(p.get('period'), 30, 1, 3600),
    counter: clampInt(p.get('counter'), 0, 0, Number.MAX_SAFE_INTEGER),
    domain: '', notes: '',
  };
}

function safeDecode(s) { try { return decodeURIComponent(s); } catch { return s; } }

/** Build a Key URI Format string (Google Authenticator compatible). */
export function buildOtpauth(e, { includeAdvanced = true } = {}) {
  const label = e.issuer ? `${e.issuer}:${e.label || ''}` : (e.label || '');
  let uri = `otpauth://${e.type}/${encodeURIComponent(label).replace(/%3A/g, ':')}?secret=${cleanSecret(e.secret)}`;
  if (e.issuer) uri += `&issuer=${encodeURIComponent(e.issuer)}`;
  if (e.type === 'hotp') uri += `&counter=${e.counter || 0}`;
  if (includeAdvanced) {
    if (e.algorithm && e.algorithm !== 'SHA1') uri += `&algorithm=${e.algorithm}`;
    if (e.digits && e.digits !== 6) uri += `&digits=${e.digits}`;
    if (e.type === 'totp' && e.period && e.period !== 30) uri += `&period=${e.period}`;
  }
  return uri;
}

/** Parse text that may be JSON, CSV/TSV or a list of otpauth:// lines. */
export function parseAny(text) {
  const t = String(text || '').replace(/^\uFEFF/, '').trim();
  let kind = 'text';
  let items = [];
  if (t.startsWith('{') || t.startsWith('[')) {
    const j = JSON.parse(t);
    kind = 'json';
    if (Array.isArray(j)) items = j;
    else if (Array.isArray(j.entries)) items = j.entries;
    else if (Array.isArray(j.services)) items = j.services; // 2FAS
    else if (j.db && Array.isArray(j.db.entries)) items = j.db.entries; // Aegis (plain)
    else if (j.db && typeof j.db === 'string') throw new Error('This backup is encrypted. Export it without encryption first.');
    else items = [j];
  } else if (/^otpauth:\/\//m.test(t) && !/[,\t;]/.test(t.split('\n')[0])) {
    items = t.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  } else {
    kind = 'csv';
    items = csvToObjects(t);
  }
  const entries = [];
  let skipped = 0;
  for (const it of items) {
    const e = normalizeEntry(it);
    if (e) entries.push(e); else skipped++;
  }
  return { kind, entries, skipped };
}

// ---------- CSV ----------
export function parseCsv(text) {
  const first = text.split(/\r?\n/, 1)[0];
  const delim = first.includes('\t') ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',');
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim() !== ''));
}

export function csvToObjects(text) {
  return rowsToObjects(parseCsv(text));
}

/** Header row + data rows (from CSV or Excel) -> objects keyed by header. */
export function rowsToObjects(rows) {
  rows = rows.map(r => r.map(v => String(v ?? ''))).filter(r => r.some(v => v.trim() !== ''));
  if (!rows.length) return [];
  const header = rows[0].map(h => h.trim());
  const looksLikeHeader = header.some(h => /^(secret|key|uri|otpauth|issuer|label|name|account|title|url|username|password|kind)$/i.test(h.replace(/[\s_-]/g, '')));
  if (!looksLikeHeader) {
    // No header: accept a column of otpauth URIs.
    return rows.map(r => r.find(v => v.trim().startsWith('otpauth://')) || null);
  }
  return rows.slice(1).map(r => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])));
}

export const CSV_COLS = ['type', 'issuer', 'label', 'secret', 'algorithm', 'digits', 'period', 'counter', 'domain', 'notes', 'uri'];

/** Password export/template columns. */
export const PW_COLS = ['kind', 'title', 'url', 'username', 'password', 'notes'];
const colsFor = entries => (entries.length && entries.every(isPassword) ? PW_COLS : CSV_COLS);

export function toCsv(entries, { omitUri = false } = {}) {
  const esc = v => {
    const s = String(v ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const cols = colsFor(entries);
  const lines = [cols.join(',')];
  for (const e of entries) lines.push(cols.map(c => esc(c === 'uri' ? (omitUri ? '' : buildOtpauth(e)) : e[c])).join(','));
  return '\uFEFF' + lines.join('\r\n') + '\r\n'; // BOM so Excel reads UTF-8
}

/** Same columns as CSV, for Excel export. */
export function toRows(entries, { omitUri = false } = {}) {
  const cols = colsFor(entries);
  return [cols, ...entries.map(e => cols.map(c => (c === 'uri' ? (omitUri ? '' : buildOtpauth(e)) : e[c] ?? '')))];
}

/** Normalize already-split rows (e.g. from an .xlsx file). */
export function parseRows(rows) {
  const entries = [];
  let skipped = 0;
  for (const it of rowsToObjects(rows)) {
    const e = normalizeEntry(it);
    if (e) entries.push(e); else skipped++;
  }
  return { kind: 'xlsx', entries, skipped };
}

/** Sample entries for the downloadable templates. The secret is the well-known demo key. */
export const DEMO_ENTRIES = [
  { type: 'totp', issuer: 'Example', label: 'you@example.com', secret: 'JBSWY3DPEHPK3PXP', algorithm: 'SHA1', digits: 6, period: 30, counter: 0, domain: 'example.com', notes: 'Demo TOTP row, replace with your own' },
  { type: 'totp', issuer: 'Example Bank', label: 'customer-1001', secret: 'KRSXG5CTMVRXEZLUKN2XAZLSKNSWC4TF', algorithm: 'SHA256', digits: 8, period: 60, counter: 0, domain: 'bank.example', notes: 'Demo with advanced options' },
  { type: 'hotp', issuer: 'Example VPN', label: 'admin', secret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', algorithm: 'SHA1', digits: 6, period: 30, counter: 0, domain: 'vpn.example', notes: 'Demo counter-based (HOTP) row' },
];

/**
 * Strict parser for live sources. Only the template formats are accepted:
 * - JSON: { "format": "2fa-vault", "entries": [...] } as written by Export / the JSON template
 * - Google Sheet (CSV export): a header row using the template column names
 */
export function parseRemote(text, sourceType) {
  const t = String(text || '').replace(/^\uFEFF/, '').trim();
  if (sourceType === 'sheet') {
    const rows = parseCsv(t);
    const header = (rows[0] || []).map(h => h.trim().toLowerCase());
    const unknown = header.filter(h => h && !CSV_COLS.includes(h) && !PW_COLS.includes(h) && h !== 'id');
    if (!header.includes('secret') && !header.includes('uri') && !header.includes('password')) {
      throw new Error('The sheet must use the template columns (2FA: type, issuer, label, secret, … / passwords: kind, title, url, username, password, notes). Download a CSV template and copy its header row.');
    }
    const r = parseRows(rows);
    return { ...r, kind: 'sheet', ignoredColumns: unknown };
  }
  let j;
  try { j = JSON.parse(t); } catch {
    throw new Error('This link is not JSON. Live links must be a Google Sheet or a JSON file in the template format. Import CSV files locally instead.');
  }
  if (j && j.error && !j.entries) throw new Error(`The server refused the request: ${String(j.error).slice(0, 80)}. Check the key or headers.`);
  if (!j || j.format !== EXPORT_FORMAT || !Array.isArray(j.entries)) {
    throw new Error('This JSON is not in the template format. Download the JSON template or use Export, and keep its "format" and "entries" fields.');
  }
  const entries = [];
  let skipped = 0;
  for (const it of j.entries) {
    const e = normalizeEntry(it);
    if (e) entries.push(e); else skipped++;
  }
  return { kind: 'json', entries, skipped };
}

/** Sample password rows for the templates. */
export const DEMO_PASSWORDS = [
  { kind: 'password', title: 'Example mail', url: 'https://mail.example.com/login', username: 'you@example.com', password: 'replace-me-1', notes: 'Demo row, replace with your own' },
  { kind: 'password', title: 'Example shop', url: 'https://shop.example', username: 'customer-1001', password: 'replace-me-2', notes: '' },
];

export function toExportJson(entries) {
  const clean = entries.map(e => isPassword(e)
    ? (({ id, kind, title, url, username, password, notes }) => ({ id, kind, title, url, username, password, notes }))(e)
    : (({ id, type, issuer, label, secret, algorithm, digits, period, counter, domain, notes }) =>
      ({ id, type, issuer, label, secret, algorithm, digits, period, counter, domain, notes }))(e));
  return JSON.stringify({ format: EXPORT_FORMAT, version: 1, exportedAt: new Date().toISOString(), entries: clean }, null, 2);
}

export function sameEntry(a, b) {
  if (isPassword(a) || isPassword(b)) {
    return isPassword(a) && isPassword(b) && hostOf(a.url) === hostOf(b.url) && (a.username || '') === (b.username || '') && (a.title || '') === (b.title || '');
  }
  return cleanSecret(a.secret) === cleanSecret(b.secret) && (a.issuer || '') === (b.issuer || '') && (a.label || '') === (b.label || '');
}

/** Lowercase haystack for search. */
export function searchText(e) {
  return [e.issuer, e.label, e.domain, e.notes, e.title, e.url, e.username].join(' ').toLowerCase();
}

export function matches(e, query) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const h = searchText(e);
  return terms.every(t => h.includes(t));
}
