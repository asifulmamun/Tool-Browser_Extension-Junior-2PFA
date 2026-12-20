// Remote, read-only sources: external JSON/CSV URLs and Google Sheets.
import { parseRemote } from './entries.js';
import { unsealEntries } from './seal.js';

const ext = globalThis.browser ?? globalThis.chrome;

/** Inspect a user-supplied link and work out how to fetch it. */
export function analyzeUrl(input) {
  let url;
  try { url = new URL(String(input).trim()); } catch { throw new Error('That is not a valid link.'); }
  if (url.protocol !== 'https:') throw new Error('Only https:// links are allowed, so secrets are never sent in plain text.');
  if (url.hostname === 'docs.google.com' && url.pathname.startsWith('/spreadsheets/')) {
    const gid = (url.hash.match(/gid=(\d+)/) || url.search.match(/gid=(\d+)/) || [])[1];
    const pub = url.pathname.match(/^\/spreadsheets\/d\/e\/([\w-]+)/);
    const doc = url.pathname.match(/^\/spreadsheets\/d\/([\w-]+)/);
    let fetchUrl;
    if (pub) fetchUrl = `https://docs.google.com/spreadsheets/d/e/${pub[1]}/pub?output=csv${gid ? '&gid=' + gid : ''}`;
    else if (doc) fetchUrl = `https://docs.google.com/spreadsheets/d/${doc[1]}/export?format=csv${gid ? '&gid=' + gid : ''}`;
    else throw new Error('Could not find the spreadsheet id in that Google Sheets link.');
    return {
      type: 'sheet', url: url.href, fetchUrl,
      origins: ['https://docs.google.com/*', 'https://*.googleusercontent.com/*'],
      credentials: 'include', // lets a private sheet work when the browser is signed in to Google
      defaultName: 'Google Sheet',
    };
  }
  if (/\.(csv|tsv|txt|xlsx?)$/i.test(url.pathname)) {
    throw new Error('Direct CSV or Excel links are not supported. Put the file in Google Sheets and add the sheet link, or use Import for a local copy.');
  }
  // Google Apps Script web apps redirect to script.googleusercontent.com.
  const origins = url.hostname === 'script.google.com'
    ? ['https://script.google.com/*', 'https://script.googleusercontent.com/*']
    : [`${url.origin}/*`];
  return {
    type: 'url', url: url.href, fetchUrl: url.href,
    origins, credentials: 'omit',
    defaultName: url.hostname + url.pathname.replace(/\/$/, ''),
  };
}

export async function hasAccess(origins) {
  try { return await ext.permissions.contains({ origins }); } catch { return false; }
}

/** Must be called directly from a click handler (user gesture), before any await. */
export function requestAccess(origins) {
  return ext.permissions.request({ origins });
}

export async function removeAccess(origins) {
  try { await ext.permissions.remove({ origins }); } catch { /* ignore */ }
}

/** Fetch and parse a source. Returns { kind, entries, skipped }. */
// Headers the browser controls; fetch() drops or rejects them, so refuse them up front.
const FORBIDDEN_HEADERS = /^(accept-charset|accept-encoding|access-control-request-.*|connection|content-length|cookie2?|date|dnt|expect|host|keep-alive|origin|referer|set-cookie|te|trailer|transfer-encoding|upgrade|via|proxy-.*|sec-.*)$/i;

/**
 * Parse "Name: value" lines into [[name, value], ...]. Throws on invalid lines.
 * Used for JSON links that need a token, e.g. "Authorization: Bearer …".
 */
export function parseHeaders(text) {
  const out = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const i = line.indexOf(':');
    if (i < 1) throw new Error(`Header line "${line.slice(0, 40)}" needs the form Name: value`);
    const name = line.slice(0, i).trim(), value = line.slice(i + 1).trim();
    if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) throw new Error(`"${name}" is not a valid header name`);
    if (FORBIDDEN_HEADERS.test(name)) throw new Error(`The browser does not allow setting the "${name}" header`);
    if (/[\r\n\0]/.test(value)) throw new Error(`The value of "${name}" has invalid characters`);
    out.push([name, value]);
  }
  return out;
}

/** Normalize request options stored on a source: { method, headers, body }. */
export function requestOptions(src) {
  const method = src.method === 'POST' ? 'POST' : 'GET';
  const headers = new Headers(src.headers || []);
  let body;
  if (method === 'POST' && src.body) {
    body = src.body;
    if (!headers.has('Content-Type')) headers.set('Content-Type', /^\s*[[{]/.test(body) ? 'application/json' : 'text/plain');
  }
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  return { method, headers, body };
}

export const headersToText = headers => (headers || []).map(([n, v]) => `${n}: ${v}`).join('\n');

export async function loadSource(src) {
  const info = analyzeUrl(src.url);
  // Method, custom headers and body apply to JSON/API links only; Google's CSV export is a plain GET.
  const req = info.type === 'url' ? requestOptions(src) : { method: 'GET' };
  const res = await fetch(info.fetchUrl, { ...req, credentials: info.credentials, cache: 'no-store', redirect: 'follow' });
  if (!res.ok) throw new Error(`The server answered ${res.status}. Check the link and who can open it.`);
  const text = await res.text();
  if (/^\s*<(!doctype|html)/i.test(text)) {
    throw new Error(info.type === 'sheet'
      ? 'Google returned a sign-in page. Sign in to Google in this browser with an account that can open the sheet.'
      : 'The link returned a web page, not JSON or CSV.');
  }
  const parsed = parseRemote(text, info.type);
  await unsealEntries(parsed.entries, src.passphrase);
  parsed.entries.forEach((e, i) => { e.id = `${src.id}:${i}`; e.readOnly = true; });
  return parsed;
}

export const KIND_LABEL = { sheet: 'Google Sheet', json: 'JSON', csv: 'CSV', xlsx: 'Excel', text: 'Text', url: 'Link' };
