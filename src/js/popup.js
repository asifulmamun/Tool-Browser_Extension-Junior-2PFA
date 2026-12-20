// Toolbar popup: unlock, show the password / 2FA code for the open site, copy or fill.
// Runs only while the popup is open; closing it frees everything (no background work).
import { Vault, vaultExists } from './vault.js';
import { codeForEntry, secondsLeft } from './otp.js';
import { hostOf, siteMatches, otpMatches } from './match.js';
import { matches, isPassword } from './entries.js';
import { analyzeUrl, hasAccess, loadSource } from './sources.js';

const ext = globalThis.browser ?? globalThis.chrome;
const $ = id => document.getElementById(id);
const show = (el, on) => { el.hidden = !on; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let vault = null, tab = null, host = '', active = 'password', live = [], timer = null;

function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.style.opacity = '1';
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.style.opacity = '0'; }, 1600);
}
async function copy(text, what) {
  try { await navigator.clipboard.writeText(text); toast(what); } catch { toast('Copy failed'); }
}

async function init() {
  [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  host = hostOf(tab?.url);
  $('siteHost').textContent = host || 'No website in this tab';
  if (!(await vaultExists())) { show($('noVault'), true); return; }
  const remembered = await Vault.fromSession();
  if (remembered) { vault = remembered; opened(); return; }
  show($('unlockForm'), true);
  $('masterPw').focus();
}

/** After unlock: show this site's local entries at once, then look in live sources (one fetch each, now only). */
function opened() {
  show($('unlockForm'), false);
  show($('main'), true);
  const pw = siteEntries('password').length, otp = siteEntries('otp').length;
  setTab(pw || !otp ? 'password' : 'otp');
  loadLive();
}

$('btnDashboard').addEventListener('click', () => {
  ext.tabs.create({ url: ext.runtime.getURL('dashboard.html') });
  window.close();
});

$('unlockForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  $('unlockBtn').disabled = true;
  show($('unlockError'), false);
  try {
    vault = await Vault.unlock($('masterPw').value);
    $('masterPw').value = '';
    if ($('rememberMe').checked) await vault.remember(); else await Vault.forgetSession();
    opened();
  } catch (e) {
    $('unlockError').textContent = e.message; show($('unlockError'), true);
  } finally { $('unlockBtn').disabled = false; }
});

// Lock forgets a remembered session too.
$('btnLockPopup').addEventListener('click', async () => { await Vault.forgetSession(); window.close(); });

const allEntries = () => [...(vault?.data.entries || []), ...live];
const kindOf = e => (isPassword(e) ? 'password' : 'otp');
const belongs = e => (isPassword(e) ? siteMatches(hostOf(e.url), host) : otpMatches(e, host));
function siteEntries(kind) { return allEntries().filter(e => kindOf(e) === kind && belongs(e)); }

function setTab(kind) {
  active = kind;
  for (const b of document.querySelectorAll('[data-tab]')) {
    const on = b.dataset.tab === kind;
    b.classList.toggle('bg-neutral-900', on); b.classList.toggle('text-white', on);
    b.classList.toggle('dark:bg-neutral-100', on); b.classList.toggle('dark:text-neutral-900', on);
  }
  render();
}
document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
$('popupSearch').addEventListener('input', () => render());

function render() {
  const q = $('popupSearch').value.trim();
  const list = q ? allEntries().filter(e => kindOf(e) === active && matches(e, q)).slice(0, 30) : siteEntries(active);
  $('tabPw').textContent = `Password (${siteEntries('password').length})`;
  $('tabOtp').textContent = `2FA code (${siteEntries('otp').length})`;
  $('matchNote').textContent = q ? `${list.length} found` : list.length ? `Saved for ${host}` : host ? `Nothing saved for ${host}. Search to find another entry.` : 'Search to find an entry.';
  $('results').innerHTML = list.map((e, i) => (isPassword(e) ? pwItem(e, i) : otpItem(e, i))).join('');
  state.items = list;
  clearInterval(timer); timer = null;
  if (active === 'otp' && list.length) { tick(); timer = setInterval(tick, 1000); }
}
const state = { items: [] };

function pwItem(e, i) {
  const ok = siteMatches(hostOf(e.url), host);
  return `<div class="card space-y-2 p-3" data-i="${i}">
    <div class="min-w-0"><p class="truncate text-sm font-medium">${esc(e.title || hostOf(e.url))}</p>
    <p class="truncate text-xs text-neutral-500">${esc(e.username || 'No username')} · ${esc(hostOf(e.url))}</p></div>
    <div class="flex flex-wrap gap-1.5">
      ${e.username ? '<button class="btn" data-act="user">Copy user</button>' : ''}
      <button class="btn" data-act="pass">Copy password</button>
      <button class="btn-primary" data-act="fill" ${ok ? '' : 'disabled title="Only on the saved website"'}>Fill</button>
    </div></div>`;
}
function otpItem(e, i) {
  const ok = otpMatches(e, host);
  return `<div class="card space-y-2 p-3" data-i="${i}">
    <div class="flex items-center gap-2"><p class="min-w-0 flex-1 truncate text-sm font-medium">${esc(e.issuer || e.label)}</p><span class="secs badge"></span></div>
    <p class="truncate text-xs text-neutral-500">${esc(e.issuer ? e.label : '')}</p>
    <div class="flex items-center gap-2">
      <span class="code font-mono text-2xl font-medium tabular-nums text-teal-700 dark:text-teal-300">··· ···</span>
      <button class="btn ml-auto" data-act="code">Copy</button>
      <button class="btn-primary" data-act="fillcode" ${ok ? '' : 'disabled title="Only on the matching website"'}>Fill</button>
    </div></div>`;
}

async function tick() {
  const now = Date.now();
  for (const el of $('results').querySelectorAll('[data-i]')) {
    const e = state.items[+el.dataset.i];
    if (!e || isPassword(e)) continue;
    const code = await codeForEntry(e, now).catch(() => 'error');
    el.dataset.code = code;
    el.querySelector('.code').textContent = code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
    el.querySelector('.secs').textContent = e.type === 'hotp' ? 'counter' : secondsLeft(e.period || 30, now) + 's';
  }
}

$('results').addEventListener('click', async ev => {
  const b = ev.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const card = b.closest('[data-i]');
  const e = state.items[+card.dataset.i];
  switch (b.dataset.act) {
    case 'user': copy(e.username, 'Username copied'); break;
    case 'pass': copy(e.password, 'Password copied'); break;
    case 'code': copy(card.dataset.code || '', 'Code copied'); break;
    case 'fill': await fill(e, fillLogin, [e.username || '', e.password]); break;
    case 'fillcode': await fill(e, fillCode, [card.dataset.code || '']); break;
  }
});

/** Fill only when the tab is still on the matching site (guards against redirects and look-alike sites). */
async function fill(e, func, args) {
  const [now] = await ext.tabs.query({ active: true, currentWindow: true });
  const nowHost = hostOf(now?.url);
  if (!now || now.id !== tab.id || !(isPassword(e) ? siteMatches(hostOf(e.url), nowHost) : otpMatches(e, nowHost))) {
    toast('The page changed. Copy instead.'); return;
  }
  try {
    const [res] = await ext.scripting.executeScript({ target: { tabId: now.id }, func, args });
    if (res?.result) window.close(); else toast('No matching field found. Copy instead.');
  } catch { toast('This page cannot be filled. Copy instead.'); }
}

// Injected into the page on click only. Must be self-contained.
function fillLogin(username, password) {
  const visible = el => el && !el.disabled && !el.readOnly && el.offsetParent !== null && el.getClientRects().length > 0;
  const setVal = (el, v) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    el.focus(); setter.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const pw = [...document.querySelectorAll('input[type="password"]')].find(visible);
  const userSel = 'input[autocomplete="username"],input[type="email"],input[type="text"],input[type="tel"],input:not([type])';
  if (!pw) {
    const u = [...document.querySelectorAll(userSel)].find(visible);
    if (u && username) { setVal(u, username); return true; } // username-first sign-in step
    return false;
  }
  if (username) {
    const scope = pw.form || document;
    const users = [...scope.querySelectorAll(userSel)].filter(visible)
      .filter(el => el.compareDocumentPosition(pw) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (users.length) setVal(users[users.length - 1], username);
  }
  setVal(pw, password);
  return true;
}

function fillCode(code) {
  const visible = el => el && !el.disabled && !el.readOnly && el.offsetParent !== null;
  const el = [...document.querySelectorAll('input[autocomplete="one-time-code"]')].find(visible)
    || (document.activeElement?.tagName === 'INPUT' && visible(document.activeElement) ? document.activeElement : null)
    || [...document.querySelectorAll('input')].find(i => visible(i) && /otp|totp|code|2fa|mfa|token/i.test(`${i.name} ${i.id} ${i.placeholder}`));
  if (!el || !code) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  el.focus(); setter.call(el, code.replace(/\s/g, ''));
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

async function loadLive() {
  const sources = vault?.data.sources || [];
  if (!sources.length) return;
  $('liveStatus').textContent = 'Checking live sources…';
  const results = await Promise.allSettled(sources.map(async src => {
    if (!(await hasAccess(analyzeUrl(src.url).origins))) throw new Error('no access');
    return (await loadSource(src)).entries;
  }));
  live = results.filter(r => r.status === 'fulfilled').flatMap(r => r.value);
  const failed = results.filter(r => r.status === 'rejected').length;
  $('liveStatus').textContent = failed ? `${sources.length - failed} of ${sources.length} live sources loaded` : 'Live sources checked';
  render();
}

init();
