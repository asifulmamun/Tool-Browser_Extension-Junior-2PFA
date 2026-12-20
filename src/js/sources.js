// Remote, read-only sources: external JSON/CSV URLs and Google Sheets.
import { parseRemote } from './entries.js';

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
  return {
    type: 'url', url: url.href, fetchUrl: url.href,
    origins: [`${url.origin}/*`], credentials: 'omit',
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
export async function loadSource(src) {
  const info = analyzeUrl(src.url);
  const res = await fetch(info.fetchUrl, { credentials: info.credentials, cache: 'no-store', redirect: 'follow' });
  if (!res.ok) throw new Error(`The server answered ${res.status}. Check the link and who can open it.`);
  const text = await res.text();
  if (/^\s*<(!doctype|html)/i.test(text)) {
    throw new Error(info.type === 'sheet'
      ? 'Google returned a sign-in page. Sign in to Google in this browser with an account that can open the sheet.'
      : 'The link returned a web page, not JSON or CSV.');
  }
  const parsed = parseRemote(text, info.type);
  parsed.entries.forEach((e, i) => { e.id = `${src.id}:${i}`; e.readOnly = true; });
  return parsed;
}

export const KIND_LABEL = { sheet: 'Google Sheet', json: 'JSON', csv: 'CSV', xlsx: 'Excel', text: 'Text', url: 'Link' };
