// Dashboard controller. Runs only while the dashboard tab is open; nothing runs in the background.
import { codeForEntry, secondsLeft, clearKeyCache } from './otp.js';
import { isValidBase32, randomSecret, cleanSecret } from './base32.js';
import { encodeQR, drawQR } from './qr.js';
import { parseOtpauth, buildOtpauth, parseAny, parseRows, toCsv, toRows, toExportJson, sameEntry, matches, DEMO_ENTRIES, DEMO_PASSWORDS } from './entries.js';
import { writeXlsx, readXlsx } from './xlsx.js';
import { hostOf } from './match.js';
import { generatePassword } from './passgen.js';
import { sealSecret, sealEntries, unsealEntries, clearSealKeys, isSealed as isSealedSecret } from './seal.js';
import { Vault, vaultExists, storage } from './vault.js';
import { analyzeUrl, hasAccess, requestAccess, removeAccess, loadSource, parseHeaders, headersToText, KIND_LABEL } from './sources.js';

const $ = id => document.getElementById(id);
const MAX_CARDS = 300;

const state = {
  vault: null,
  settings: { autoLockMin: 5 },
  selected: 'local',
  section: 'otp', // 'otp' | 'password'
  remote: new Map(), // sourceId -> { status, entries, kind, skipped, error }
  cards: [],
  editingId: null,
  tickTimer: null,
  lockTimer: null,
};

// ---------- helpers ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtCode = c => (c.length === 6 ? `${c.slice(0, 3)} ${c.slice(3)}` : c.length === 8 ? `${c.slice(0, 4)} ${c.slice(4)}` : c);
const show = (el, on) => { el.hidden = !on; };

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.style.opacity = '1';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.style.opacity = '0'; }, 2200);
}

function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadCanvas(canvas, name) {
  const a = Object.assign(document.createElement('a'), { href: canvas.toDataURL('image/png'), download: name });
  a.click();
}

async function copy(text, what = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(what); } catch { toast('Copy failed'); }
}

const today = () => new Date().toISOString().slice(0, 10);
const titleOf = e => (e.kind === 'password' ? e.title || hostOf(e.url) || e.username : e.issuer || e.label) || 'Untitled';
const kindOf = e => (e.kind === 'password' ? 'password' : 'otp');
const inSection = e => kindOf(e) === state.section;

// ---------- lock / unlock ----------
async function init() {
  const s = await storage.get('settings');
  if (s) state.settings = { ...state.settings, ...s };
  const remembered = await Vault.fromSession();
  if (remembered) { state.vault = remembered; state.remembered = true; showApp(); return; }
  showLock(await vaultExists());
}

function showLock(exists) {
  show($('app'), false);
  show($('lockScreen'), true);
  $('lockForm').dataset.mode = exists ? 'unlock' : 'setup';
  $('lockSubtitle').textContent = exists ? 'Enter your master password to unlock.' : 'Create a master password to encrypt your codes on this computer.';
  $('lockBtn').textContent = exists ? 'Unlock' : 'Create vault';
  show($('pw2Wrap'), !exists);
  show($('lockLinks'), exists);
  show($('lockForm'), true);
  show($('recoverForm'), false);
  $('pw2').required = !exists;
  $('pw1').autocomplete = exists ? 'current-password' : 'new-password';
  $('pw1').value = $('pw2').value = '';
  show($('lockError'), false);
  $('pw1').focus();
}

$('lockForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const setup = $('lockForm').dataset.mode === 'setup';
  const pw = $('pw1').value;
  const err = $('lockError');
  show(err, false);
  if (setup && pw !== $('pw2').value) { err.textContent = 'The passwords do not match.'; show(err, true); return; }
  $('lockBtn').disabled = true;
  $('lockBtn').textContent = setup ? 'Creating…' : 'Unlocking…';
  try {
    if (setup) {
      const { vault, recoveryKey } = await Vault.create(pw);
      state.vault = vault;
      $('pw1').value = $('pw2').value = '';
      await applyRemember();
      showApp();
      showRecoveryKey(recoveryKey);
    } else {
      state.vault = await Vault.unlock(pw);
      $('pw1').value = '';
      await applyRemember();
      showApp();
      if (!state.vault.hasRecovery) toast('No recovery key yet. Create one in Settings.');
    }
  } catch (e) {
    err.textContent = e.message;
    show(err, true);
  } finally {
    $('lockBtn').disabled = false;
    $('lockBtn').textContent = setup ? 'Create vault' : 'Unlock';
  }
});

// ---------- recovery ----------
$('btnForgot').addEventListener('click', () => {
  show($('lockForm'), false);
  show($('recoverForm'), true);
  show($('recoverError'), false);
  $('rKey').focus();
});
$('btnBackToUnlock').addEventListener('click', () => showLock(true));
$('btnStartOver').addEventListener('click', async () => {
  if (prompt('Start over deletes the local vault, local sources and saved live links on this browser. Import a backup afterwards to get your codes back. Type DELETE to confirm.') !== 'DELETE') return;
  await Vault.destroy();
  showLock(false);
  toast('Vault deleted. Create a new master password.');
});
$('recoverForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const err = $('recoverError');
  show(err, false);
  if ($('rPw1').value !== $('rPw2').value) { err.textContent = 'The passwords do not match.'; show(err, true); return; }
  $('recoverBtn').disabled = true;
  try {
    state.vault = await Vault.recover($('rKey').value, $('rPw1').value);
    await Vault.forgetSession();
    $('rKey').value = $('rPw1').value = $('rPw2').value = '';
    showApp();
    toast('Password reset. Your recovery key still works.');
  } catch (e) {
    err.textContent = e.message; show(err, true);
  } finally {
    $('recoverBtn').disabled = false;
  }
});

function showRecoveryKey(key) {
  $('recoveryKeyText').textContent = key;
  $('recoverySaved').checked = false;
  $('btnRecoveryDone').disabled = true;
  $('recoveryDialog').showModal();
}
$('recoverySaved').addEventListener('change', () => { $('btnRecoveryDone').disabled = !$('recoverySaved').checked; });
$('recoveryDialog').addEventListener('cancel', ev => { if (!$('recoverySaved').checked) ev.preventDefault(); });
$('recoveryDialog').addEventListener('close', () => { $('recoveryKeyText').textContent = ''; });
$('btnRecoveryDone').addEventListener('click', () => $('recoveryDialog').close());
$('btnCopyRecovery').addEventListener('click', () => copy($('recoveryKeyText').textContent, 'Recovery key copied'));
$('btnDownloadRecovery').addEventListener('click', () => download('junior-2fa-pass-recovery-key.txt',
  `Junior 2FA Pass Local Vault recovery key\r\nCreated: ${today()}\r\n\r\n${$('recoveryKeyText').textContent}\r\n\r\nUse it on the unlock screen under "Forgot password?".\r\n`, 'text/plain'));

function showApp() {
  show($('lockScreen'), false);
  show($('app'), true);
  state.selected = 'local';
  renderSources();
  selectSource('local');
  resetLockTimer();
}

async function applyRemember() {
  state.remembered = $('rememberMe').checked;
  if (state.remembered) await state.vault.remember(); else await Vault.forgetSession();
}

function lock() {
  if (!state.vault) return;
  // The Lock button and auto-lock always forget a remembered session.
  Vault.forgetSession();
  state.remembered = false;
  state.vault.lock();
  state.vault = null;
  state.remote.clear();
  state.cards = [];
  clearKeyCache();
  clearSealKeys();
  $('entryGrid').replaceChildren();
  $('sourceList').replaceChildren();
  clearGenerator();
  closeDialogs();
  stopTick();
  showLock(true);
}

function closeDialogs() { document.querySelectorAll('dialog[open]').forEach(d => d.close()); }

function resetLockTimer() {
  clearTimeout(state.lockTimer);
  // When remembered, the vault stays open until the browser closes or the user presses Lock.
  if (state.vault && !state.remembered) state.lockTimer = setTimeout(lock, state.settings.autoLockMin * 60000);
}
['pointerdown', 'keydown', 'wheel'].forEach(t => document.addEventListener(t, resetLockTimer, { passive: true }));
$('btnLock').addEventListener('click', lock);

// ---------- sources ----------
function sourceById(id) { return state.vault?.data.sources.find(s => s.id === id); }

function renderSources() {
  const list = $('sourceList');
  const items = [
    { id: 'all', name: 'All loaded', badge: '', count: allEntries().filter(inSection).length },
    { id: 'local', name: 'Local vault', badge: '', count: vaultEntries().filter(inSection).length },
    ...collections().map(c => ({ id: c.id, name: c.name, badge: 'Local', count: collectionEntries(c.id).filter(inSection).length, removable: true })),
    ...state.vault.data.sources.map(s => {
      const r = state.remote.get(s.id);
      const status = r?.status === 'ok' ? r.entries.filter(inSection).length : r?.status === 'error' ? '!' : r?.status === 'loading' ? '…' : '';
      return { id: s.id, name: s.name, badge: 'Live · ' + (KIND_LABEL[s.type === 'sheet' ? 'sheet' : 'json']), count: status, removable: true, editable: true };
    }),
  ];
  list.innerHTML = items.map(it => `
    <div class="group flex items-center">
      <button class="src-item ${state.selected === it.id ? 'active' : ''}" data-src="${esc(it.id)}">
        <span class="min-w-0 flex-1 truncate">${esc(it.name)}</span>
        ${it.badge ? `<span class="badge">${esc(it.badge)}</span>` : ''}
        <span class="text-xs text-neutral-500">${esc(it.count)}</span>
      </button>
      ${it.editable ? `<button class="ml-1 hidden rounded px-1.5 text-neutral-400 hover:text-neutral-900 group-hover:block dark:hover:text-neutral-100" title="Edit" data-edit="${esc(it.id)}">✎</button>` : ''}
      ${it.removable ? `<button class="ml-1 hidden rounded px-1.5 text-neutral-400 hover:text-red-600 group-hover:block" title="Remove" data-remove="${esc(it.id)}">✕</button>` : ''}
    </div>`).join('');
}

$('sourceList').addEventListener('click', ev => {
  const ed = ev.target.closest('[data-edit]');
  if (ed) { openSourceEditor(ed.dataset.edit); return; }
  const rm = ev.target.closest('[data-remove]');
  if (rm) { removeSource(rm.dataset.remove); return; }
  const b = ev.target.closest('[data-src]');
  if (b) selectSource(b.dataset.src);
});

function selectSource(id) {
  state.selected = id;
  showGenerator(false);
  const src = sourceById(id);
  if (src) refreshSource(src); // live: fetched fresh every time it is opened, never stored
  renderSources();
  renderList();
}

async function refreshSource(src) {
  const info = analyzeUrl(src.url);
  if (!(await hasAccess(info.origins))) {
    state.remote.set(src.id, { status: 'noaccess', entries: [] });
    renderList();
    return;
  }
  const prev = state.remote.get(src.id);
  state.remote.set(src.id, { ...(prev?.status === 'ok' ? prev : { entries: [] }), status: 'loading' });
  renderSources(); renderList();
  try {
    const r = await loadSource(src);
    state.remote.set(src.id, { status: 'ok', ...r });
  } catch (e) {
    state.remote.set(src.id, { status: 'error', entries: [], error: e.message || String(e) });
  }
  if (!state.vault) return;
  renderSources(); renderList();
}

$('btnMergeCollection').addEventListener('click', async () => {
  const id = state.selected;
  const col = collectionById(id);
  if (!col) return;
  let moved = 0, dup = 0;
  for (const e of collectionEntries(id)) {
    if (vaultEntries().some(x => sameEntry(x, e))) { dup++; e._drop = true; continue; }
    delete e.collection; moved++;
  }
  state.vault.data.entries = state.vault.data.entries.filter(e => !e._drop);
  state.vault.data.collections = collections().filter(c => c.id !== id);
  await state.vault.save();
  toast(`Merged ${moved} into the vault${dup ? `, ${dup} duplicate(s) dropped` : ''}`);
  renderSources(); selectSource('local');
});

$('btnRefresh').addEventListener('click', () => {
  const src = sourceById(state.selected);
  if (src) refreshSource(src);
});

$('srcUrl').addEventListener('input', () => {
  const v = $('srcUrl').value.trim();
  let hint = '';
  if (v) {
    try {
      const info = analyzeUrl(v);
      hint = info.type === 'sheet' ? 'Detected: Google Sheet. It must use the template columns.' : 'Detected: JSON / API link. Its answer must be JSON in the template format.';
      show($('srcHeadersWrap'), info.type !== 'sheet');
    } catch (e) { hint = e.message; }
  }
  $('srcHint').textContent = hint;
});

$('addSourceForm').addEventListener('submit', ev => {
  ev.preventDefault();
  let info, headers, method, body;
  try {
    info = analyzeUrl($('srcUrl').value);
    headers = info.type === 'url' ? parseHeaders($('srcHeaders').value) : [];
    method = info.type === 'url' ? $('srcMethod').value : 'GET';
    body = method === 'POST' ? $('srcBody').value.trim() : '';
  } catch (e) { toast(e.message); return; }
  // Ask for host access right inside the click, before any await, so the browser shows its prompt.
  requestAccess(info.origins).then(async granted => {
    if (!granted) { toast('Access to that site was not allowed'); return; }
    const src = { id: crypto.randomUUID(), name: $('srcName').value.trim() || info.defaultName, url: info.url, type: info.type,
      ...(headers.length ? { headers } : {}), ...(method === 'POST' ? { method } : {}), ...(body ? { body } : {}),
      ...($('srcPass').value ? { passphrase: $('srcPass').value } : {}) };
    state.vault.data.sources.push(src);
    await state.vault.save();
    $('srcUrl').value = $('srcName').value = $('srcHeaders').value = $('srcBody').value = $('srcPass').value = '';
    $('srcMethod').value = 'GET'; show($('srcBodyWrap'), false);
    $('srcHeadersWrap').open = false;
    $('srcHint').textContent = '';
    selectSource(src.id);
  }).catch(e => toast(e.message));
});

let editingSourceId = null;
function openSourceEditor(id) {
  const src = sourceById(id);
  if (!src) return;
  editingSourceId = id;
  $('eName').value = src.name;
  $('eUrl').textContent = src.url;
  show($('eHeadersWrap'), src.type !== 'sheet');
  $('eHeaders').value = headersToText(src.headers);
  $('ePass').value = src.passphrase || '';
  $('eMethod').value = src.method === 'POST' ? 'POST' : 'GET';
  $('eBody').value = src.body || '';
  show($('eBodyWrap'), $('eMethod').value === 'POST');
  show($('sourceError'), false);
  $('sourceDialog').showModal();
}
$('sourceDialog').addEventListener('close', () => { $('eHeaders').value = $('eBody').value = $('ePass').value = ''; editingSourceId = null; });
$('eMethod').addEventListener('change', () => show($('eBodyWrap'), $('eMethod').value === 'POST'));
$('srcMethod').addEventListener('change', () => show($('srcBodyWrap'), $('srcMethod').value === 'POST'));
$('sourceForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const src = sourceById(editingSourceId);
  if (!src) return;
  let headers;
  try { headers = src.type === 'sheet' ? [] : parseHeaders($('eHeaders').value); } catch (e) {
    $('sourceError').textContent = e.message; show($('sourceError'), true); return;
  }
  src.name = $('eName').value.trim() || src.name;
  if (headers.length) src.headers = headers; else delete src.headers;
  if ($('ePass').value) src.passphrase = $('ePass').value; else delete src.passphrase;
  if (src.type !== 'sheet' && $('eMethod').value === 'POST') {
    src.method = 'POST';
    const body = $('eBody').value.trim();
    if (body) src.body = body; else delete src.body;
  } else { delete src.method; delete src.body; }
  await state.vault.save();
  $('sourceDialog').close();
  renderSources();
  selectSource(src.id); // fetch again with the new headers
  toast('Source saved');
});

async function removeSource(id) {
  const col = collectionById(id);
  if (col) {
    const n = collectionEntries(id).length;
    if (!confirm(`Delete the local source "${col.name}" and its ${n} entr${n === 1 ? 'y' : 'ies'}? Merge it into the vault first if you want to keep them.`)) return;
    state.vault.data.entries = state.vault.data.entries.filter(e => e.collection !== id);
    state.vault.data.collections = collections().filter(c => c.id !== id);
    await state.vault.save();
    if (state.selected === id) state.selected = 'local';
    renderSources(); selectSource(state.selected);
    return;
  }
  const src = sourceById(id);
  if (!src || !confirm(`Remove the source "${src.name}"? Its file or sheet is not touched.`)) return;
  state.vault.data.sources = state.vault.data.sources.filter(s => s.id !== id);
  state.remote.delete(id);
  await state.vault.save();
  // Drop the host permission when no other source still needs it.
  const origins = analyzeUrl(src.url).origins;
  const stillUsed = state.vault.data.sources.some(s => analyzeUrl(s.url).origins.join() === origins.join());
  if (!stillUsed) await removeAccess(origins);
  if (state.selected === id) state.selected = 'local';
  renderSources();
  selectSource(state.selected);
}

// ---------- list ----------
const collections = () => state.vault?.data.collections || [];
const collectionById = id => collections().find(c => c.id === id);
const vaultEntries = () => (state.vault?.data.entries || []).filter(e => !e.collection);
const collectionEntries = id => (state.vault?.data.entries || []).filter(e => e.collection === id);

function allEntries() {
  const out = [...(state.vault?.data.entries || [])];
  for (const r of state.remote.values()) if (r.status === 'ok') out.push(...r.entries);
  return out;
}

function entriesForView() {
  if (state.selected === 'local') return vaultEntries();
  if (state.selected === 'all') return allEntries();
  if (collectionById(state.selected)) return collectionEntries(state.selected);
  return state.remote.get(state.selected)?.entries || [];
}

function renderList() {
  if (!state.vault) return;
  const sel = state.selected;
  const src = sourceById(sel);
  const r = state.remote.get(sel);
  const col = collectionById(sel);
  $('viewTitle').textContent = sel === 'local' ? 'Local vault' : sel === 'all' ? 'All loaded sources' : col ? col.name : src?.name || '';
  $('viewBadge').textContent = sel === 'local' || col ? 'Encrypted, on this computer' : sel === 'all' ? 'Search everywhere'
    : `Live ${KIND_LABEL[src?.type === 'sheet' ? 'sheet' : 'json']} · read-only · not stored`;
  show($('btnRefresh'), !!src);
  show($('btnMergeCollection'), !!col);

  const msg = $('viewMessage');
  msg.className = 'mb-4 text-sm';
  let text = '';
  if (src && r?.status === 'loading') text = 'Loading…';
  else if (src && r?.status === 'error') { text = r.error; msg.classList.add('text-red-600'); }
  else if (src && r?.status === 'noaccess') text = 'This browser has not allowed access to this site yet.';
  else if (src && r?.status === 'ok' && r.skipped) text = `${r.skipped} row(s) were skipped because they had no valid secret.`;
  msg.textContent = text;
  if (src && r?.status === 'noaccess') {
    const b = Object.assign(document.createElement('button'), { className: 'btn ml-2', textContent: 'Allow access' });
    b.onclick = () => requestAccess(analyzeUrl(src.url).origins).then(ok => ok && refreshSource(src));
    msg.append(b);
  }
  show(msg, !!text);

  const q = $('search').value;
  const list = entriesForView().filter(inSection).filter(e => matches(e, q))
    .sort((a, b) => titleOf(a).localeCompare(titleOf(b)) || (a.label || '').localeCompare(b.label || ''));
  $('viewCount').textContent = `${list.length} ${list.length === 1 ? 'entry' : 'entries'}`;
  const grid = $('entryGrid');
  if (!list.length) {
    grid.innerHTML = sel === 'local' && !q
      ? `<div class="card col-span-full text-sm text-neutral-500">No ${state.section === 'password' ? 'passwords' : '2FA codes'} here yet. Use <b>New entry</b>, <b>Import</b> a JSON, CSV or Excel file, or add a source on the left.</div>`
      : '';
  } else {
    grid.innerHTML = list.slice(0, MAX_CARDS).map(e => (kindOf(e) === 'password' ? passwordCardHtml(e) : cardHtml(e))).join('') +
      (list.length > MAX_CARDS ? `<p class="col-span-full text-sm text-neutral-500">Showing the first ${MAX_CARDS}. Search to narrow the list.</p>` : '');
  }
  state.cards = list.slice(0, MAX_CARDS).map(e => ({ e, el: grid.querySelector(`[data-id="${CSS.escape(e.id)}"]`), step: null }));
  state.cards.forEach(c => updateCard(c, true));
  startTick();
}

function passwordCardHtml(e) {
  const host = hostOf(e.url);
  const local = !e.readOnly;
  return `
  <div class="card flex flex-col gap-2" data-id="${esc(e.id)}">
    <div class="min-w-0">
      <p class="truncate font-medium">${esc(titleOf(e))}</p>
      <p class="truncate text-sm text-neutral-500">${esc([e.username, host].filter(Boolean).join(' · ')) || '&nbsp;'}</p>
    </div>
    <p class="pw font-mono text-lg tracking-wider text-neutral-700 dark:text-neutral-300">••••••••••</p>
    <div class="flex flex-wrap gap-2 pt-1">
      ${e.username ? '<button class="btn" data-act="copyuser">Copy username</button>' : ''}
      <button class="btn" data-act="copypass">Copy password</button>
      <button class="btn" data-act="reveal">Show</button>
      ${host ? '<button class="btn" data-act="open">Open site</button>' : ''}
      ${local ? '<button class="btn" data-act="edit">Edit</button><button class="btn" data-act="delete">Delete</button>'
              : '<button class="btn" data-act="save">Save to vault</button>'}
    </div>
  </div>`;
}

function cardHtml(e) {
  const sub = [e.issuer ? e.label : '', e.domain].filter(Boolean).join(' · ');
  const local = !e.readOnly;
  return `
  <div class="card flex flex-col gap-2" data-id="${esc(e.id)}">
    <div class="flex items-start gap-2">
      <div class="min-w-0 flex-1">
        <p class="truncate font-medium">${esc(titleOf(e))}</p>
        <p class="truncate text-sm text-neutral-500">${esc(sub) || '&nbsp;'}</p>
      </div>
      <span class="badge">${e.type === 'hotp' ? 'Counter ' + esc(e.counter || 0) : esc((e.period || 30) + 's')}</span>
    </div>
    <div class="flex items-center gap-3">
      <button class="code font-mono text-3xl font-medium tabular-nums tracking-wider text-teal-700 transition-opacity hover:opacity-70 dark:text-teal-300" data-act="copy" title="Copy code">··· ···</button>
      <span class="secs ml-auto text-sm tabular-nums text-neutral-500"></span>
    </div>
    ${e.type === 'hotp' ? '' : '<div class="h-0.5 overflow-hidden rounded bg-black/8 dark:bg-white/8"><div class="bar h-0.5 w-full origin-left bg-teal-600 transition-transform duration-1000 ease-linear dark:bg-teal-400"></div></div>'}
    <div class="flex flex-wrap gap-2 pt-1">
      <button class="btn" data-act="copy">Copy</button>
      <button class="btn" data-act="qr">QR</button>
      ${e.type === 'hotp' ? '<button class="btn" data-act="next">Next code</button>' : ''}
      ${local ? '<button class="btn" data-act="edit">Edit</button><button class="btn" data-act="delete">Delete</button>'
              : '<button class="btn" data-act="save">Save to vault</button>'}
    </div>
  </div>`;
}

async function updateCard(c, force = false) {
  if (!c.el || kindOf(c.e) === 'password') return;
  const now = Date.now();
  const e = c.e;
  if (e.type !== 'hotp') {
    const period = e.period || 30;
    const left = secondsLeft(period, now);
    c.el.querySelector('.secs').textContent = left + 's';
    const bar = c.el.querySelector('.bar');
    bar.style.transform = `scaleX(${left / period})`;
    bar.classList.toggle('!bg-red-500', left <= 5);
  }
  const step = e.type === 'hotp' ? 'c' + (e.counter || 0) : Math.floor(now / 1000 / (e.period || 30));
  if (!force && step === c.step) return;
  c.step = step;
  try {
    const code = await codeForEntry(e, now);
    c.code = code;
    c.el.querySelector('.code').textContent = fmtCode(code);
  } catch (err) {
    c.el.querySelector('.code').textContent = 'error';
    c.el.querySelector('.code').title = err.message;
  }
}

function startTick() {
  if (state.tickTimer || document.hidden || !state.vault) return;
  state.tickTimer = setInterval(() => {
    if ($('genView').hidden) state.cards.forEach(c => updateCard(c));
    else updateGenPreview();
  }, 1000);
}
function stopTick() { clearInterval(state.tickTimer); state.tickTimer = null; }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { stopTick(); return; }
  startTick();
  state.cards.forEach(c => updateCard(c, true));
  // Coming back to the tab re-fetches the open live source so edits in the sheet/JSON show up.
  const src = state.vault && sourceById(state.selected);
  if (src) refreshSource(src);
});

$('entryGrid').addEventListener('click', async ev => {
  const btn = ev.target.closest('[data-act]');
  if (!btn) return;
  const id = btn.closest('[data-id]').dataset.id;
  const c = state.cards.find(x => x.e.id === id);
  if (!c) return;
  const e = c.e;
  switch (btn.dataset.act) {
    case 'copy': if (c.code) copy(c.code, 'Code copied'); break;
    case 'qr': openQr(e); break;
    case 'next':
      e.counter = (e.counter || 0) + 1;
      if (!e.readOnly) await state.vault.save();
      else toast('Counter changed for this session only. Save to vault to keep it.');
      renderList();
      break;
    case 'edit': kindOf(e) === 'password' ? openPwEditor(e) : openGenerator(e); break;
    case 'copyuser': copy(e.username, 'Username copied'); break;
    case 'copypass': copy(e.password, 'Password copied'); break;
    case 'reveal': {
      const el = btn.closest('[data-id]').querySelector('.pw');
      const hidden = btn.textContent === 'Show';
      el.textContent = hidden ? e.password : '••••••••••';
      btn.textContent = hidden ? 'Hide' : 'Show';
      break;
    }
    case 'open': {
      const u = /^https?:\/\//i.test(e.url) ? e.url : 'https://' + hostOf(e.url);
      window.open(u, '_blank', 'noopener');
      break;
    }
    case 'delete':
      if (!confirm(`Delete "${titleOf(e)}${e.issuer && e.label ? ' (' + e.label + ')' : ''}" from the vault? This can't be undone unless you have a backup.`)) return;
      state.vault.data.entries = state.vault.data.entries.filter(x => x.id !== e.id);
      await state.vault.save();
      renderSources(); renderList();
      break;
    case 'save': {
      if (vaultEntries().some(x => sameEntry(x, e))) { toast('Already in the vault'); return; }
      const { readOnly, ...copyOf } = e;
      state.vault.data.entries.push({ ...copyOf, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
      await state.vault.save();
      renderSources();
      toast('Saved to the local vault');
      break;
    }
  }
});

let searchTimer;
$('search').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(renderList, 120); });
document.addEventListener('keydown', ev => {
  if (ev.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && state.vault) {
    ev.preventDefault(); $('search').focus();
  } else if (ev.key === 'Escape' && document.activeElement === $('search')) {
    $('search').value = ''; renderList();
  }
});

// ---------- QR dialog ----------
let qrEntry = null;
function openQr(e) {
  qrEntry = e;
  $('qrTitle').textContent = `${titleOf(e)}${e.issuer && e.label ? ' (' + e.label + ')' : ''}`;
  $('qrSecret').textContent = 'Secret: ' + e.secret;
  $('qrUri').textContent = buildOtpauth(e);
  drawQrDialog();
  $('qrDialog').showModal();
}
function drawQrDialog() { if (qrEntry) drawQR($('qrCanvas'), encodeQR(buildOtpauth(qrEntry)), +$('qrSize').value); }
$('qrSize').addEventListener('input', drawQrDialog);
$('qrClose').addEventListener('click', () => $('qrDialog').close());
$('qrDialog').addEventListener('close', () => { qrEntry = null; $('qrCanvas').width = 0; });
$('qrDownload').addEventListener('click', () => downloadCanvas($('qrCanvas'), `qr-${titleOf(qrEntry).replace(/[^\w.-]+/g, '_')}.png`));
$('qrCopyUri').addEventListener('click', () => copy(buildOtpauth(qrEntry), 'URI copied'));

// ---------- generator / editor ----------
const G = { type: $('gType'), secret: $('gSecret'), label: $('gLabel'), issuer: $('gIssuer'), counter: $('gCounter'),
  algorithm: $('gAlgo'), digits: $('gDigits'), period: $('gPeriod'), domain: $('gDomain'), notes: $('gNotes'), uri: $('gUri') };

function formEntry() {
  return {
    type: G.type.value,
    secret: cleanSecret(G.secret.value),
    label: G.label.value.trim(),
    issuer: G.issuer.value.trim(),
    counter: parseInt(G.counter.value, 10) || 0,
    algorithm: G.algorithm.value,
    digits: parseInt(G.digits.value, 10) || 6,
    period: parseInt(G.period.value, 10) || 30,
    domain: G.domain.value.trim(),
    notes: G.notes.value.trim(),
  };
}

function fillForm(e) {
  G.type.value = e.type || 'totp';
  G.secret.value = e.secret || '';
  G.label.value = e.label || '';
  G.issuer.value = e.issuer || '';
  G.counter.value = e.type === 'hotp' && e.counter ? e.counter : '';
  G.algorithm.value = e.algorithm || 'SHA1';
  G.digits.value = String(e.digits || 6);
  G.period.value = e.period && e.period !== 30 ? e.period : '';
  G.domain.value = e.domain || '';
  G.notes.value = e.notes || '';
  $('gAdvanced').open = (e.algorithm && e.algorithm !== 'SHA1') || (e.digits && e.digits !== 6) || (e.period && e.period !== 30);
}

function updateGenerator(fromUri = false) {
  const e = formEntry();
  show($('gCounterWrap'), e.type === 'hotp');
  show($('gPeriodWrap'), e.type === 'totp');
  const secretOk = isValidBase32(e.secret);
  G.secret.classList.toggle('is-invalid', !!G.secret.value && !secretOk);
  if (!fromUri) G.uri.value = buildOtpauth(e);
  G.uri.classList.remove('is-invalid');
  try { drawQR($('genQr'), encodeQR(G.uri.value || buildOtpauth(e)), +$('genSize').value); } catch { /* too long */ }
  $('genPreviewLabel').textContent = e.issuer || e.label ? (e.issuer ? `${e.issuer}${e.label ? ' (' + e.label + ')' : ''}` : e.label) : 'Issuer (account)';
  updateGenPreview();
}

async function updateGenPreview() {
  const e = formEntry();
  if (!isValidBase32(e.secret)) { $('genCode').textContent = '--- ---'; return; }
  try {
    const code = await codeForEntry(e);
    $('genCode').textContent = fmtCode(code) + (e.type === 'totp' ? `  ·  ${secondsLeft(e.period)}s` : '');
  } catch { $('genCode').textContent = 'error'; }
}

Object.values(G).filter(el => el !== G.uri).forEach(el => el.addEventListener('input', () => updateGenerator()));
G.uri.addEventListener('input', () => {
  const parsed = parseOtpauth(G.uri.value.trim());
  if (!parsed) { G.uri.classList.toggle('is-invalid', !!G.uri.value.trim()); return; }
  fillForm({ ...parsed, domain: G.domain.value, notes: G.notes.value });
  updateGenerator(true);
});
$('genSize').addEventListener('input', () => updateGenerator());
$('gRandom').addEventListener('click', () => { G.secret.value = randomSecret(); updateGenerator(); });
$('genDownload').addEventListener('click', () => downloadCanvas($('genQr'), 'qr-code.png'));
$('genReset').addEventListener('click', () => { clearGenerator(); updateGenerator(); });
$('genClose').addEventListener('click', () => { showGenerator(false); renderList(); });
$('btnNew').addEventListener('click', () => (state.section === 'password' ? openPwEditor(null) : openGenerator(null)));

function clearGenerator() {
  fillForm({});
  G.uri.value = '';
  state.editingId = null;
  show($('genError'), false);
}

function openGenerator(entry) {
  clearGenerator();
  if (entry) { fillForm(entry); state.editingId = entry.id; }
  $('genTitle').textContent = entry ? 'Edit entry' : 'New entry';
  $('genSave').textContent = entry ? 'Save changes' : 'Save to vault';
  showGenerator(true);
  updateGenerator();
  G.secret.focus();
}

function showGenerator(on) {
  show($('genView'), on);
  show($('pwView'), false);
  show($('listView'), !on);
}

// ---------- sections ----------
function setSection(section) {
  state.section = section;
  for (const b of document.querySelectorAll('[data-section]')) {
    const on = b.dataset.section === section;
    b.classList.toggle('bg-neutral-900', on); b.classList.toggle('text-white', on);
    b.classList.toggle('dark:bg-neutral-100', on); b.classList.toggle('dark:text-neutral-900', on);
    b.setAttribute('aria-selected', on);
  }
  $('search').placeholder = section === 'password' ? 'Search title, username or website' : 'Search issuer, account or domain';
  showGenerator(false);
  if (state.vault) { renderSources(); renderList(); }
}
document.querySelectorAll('[data-section]').forEach(b => b.addEventListener('click', () => setSection(b.dataset.section)));
setSection('otp');

// ---------- password editor ----------
let editingPwId = null;
function openPwEditor(entry) {
  editingPwId = entry?.id || null;
  $('pTitle').value = entry?.title || '';
  $('pUrl').value = entry?.url || '';
  $('pUser').value = entry?.username || '';
  $('pPass').value = entry?.password || '';
  $('pPass').type = 'password'; $('pShow').textContent = 'Show';
  $('pNotes').value = entry?.notes || '';
  $('pwTitleH').textContent = entry ? 'Edit password' : 'New password';
  $('pwSave').textContent = entry ? 'Save changes' : 'Save to vault';
  show($('pwError'), false);
  show($('listView'), false); show($('genView'), false); show($('pwView'), true);
  $('pTitle').focus();
}
function closePwEditor() {
  editingPwId = null;
  ['pTitle', 'pUrl', 'pUser', 'pPass', 'pNotes'].forEach(id => { $(id).value = ''; });
  show($('pwView'), false); show($('listView'), true);
}
$('pwClose').addEventListener('click', () => { closePwEditor(); renderList(); });
$('pShow').addEventListener('click', () => {
  const hidden = $('pPass').type === 'password';
  $('pPass').type = hidden ? 'text' : 'password';
  $('pShow').textContent = hidden ? 'Hide' : 'Show';
});
$('pGen').addEventListener('click', () => {
  try {
    $('pPass').value = generatePassword({ length: +$('pLen').value || 20, symbols: $('pSym').checked, digits: $('pDig').checked, upper: $('pUp').checked });
    $('pPass').type = 'text'; $('pShow').textContent = 'Hide';
  } catch (e) { toast(e.message); }
});
$('pwForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const e = { kind: 'password', title: $('pTitle').value.trim(), url: $('pUrl').value.trim(), username: $('pUser').value.trim(), password: $('pPass').value, notes: $('pNotes').value.trim() };
  const err = $('pwError');
  if (!e.password) { err.textContent = 'Enter a password or press Generate.'; show(err, true); return; }
  if (!e.title && !hostOf(e.url)) { err.textContent = 'Enter a title or a website.'; show(err, true); return; }
  const list = state.vault.data.entries;
  if (editingPwId) {
    const i = list.findIndex(x => x.id === editingPwId);
    if (i !== -1) list[i] = { ...list[i], ...e, updatedAt: new Date().toISOString() };
  } else {
    const col = collectionById(state.selected) ? state.selected : undefined;
    const scope = col ? collectionEntries(col) : vaultEntries();
    if (scope.some(x => sameEntry(x, e))) { err.textContent = 'This password is already saved here.'; show(err, true); return; }
    list.push({ ...e, id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...(col ? { collection: col } : {}) });
  }
  await state.vault.save();
  toast(editingPwId ? 'Changes saved' : 'Password saved');
  closePwEditor();
  renderSources(); renderList();
});

$('genForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const e = formEntry();
  const err = $('genError');
  const problem = !isValidBase32(e.secret) ? 'Enter a valid Base32 secret (letters A-Z and digits 2-7, at least 8 characters).'
    : !e.label && !e.issuer ? 'Enter an account/label or an issuer.' : '';
  if (problem) { err.textContent = problem; show(err, true); return; }
  show(err, false);
  const list = state.vault.data.entries;
  if (state.editingId) {
    const i = list.findIndex(x => x.id === state.editingId);
    if (i !== -1) list[i] = { ...list[i], ...e, updatedAt: new Date().toISOString() };
  } else {
    const col = collectionById(state.selected) ? state.selected : undefined;
    const scope = col ? collectionEntries(col) : vaultEntries();
    if (scope.some(x => sameEntry(x, e))) { err.textContent = 'This entry is already saved here.'; show(err, true); return; }
    list.push({ ...e, id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...(col ? { collection: col } : {}) });
  }
  await state.vault.save();
  toast(state.editingId ? 'Changes saved' : 'Saved to the local vault');
  const back = collectionById(state.selected) ? state.selected : 'local';
  clearGenerator();
  renderSources();
  selectSource(back);
});

// ---------- import / export ----------
const IMPORT_ACCEPT = {
  json: '.json,application/json',
  csv: '.csv,.tsv,.txt,text/csv,text/plain',
  xlsx: '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
$('btnImport').addEventListener('click', () => $('importDialog').showModal());

document.addEventListener('click', ev => {
  const imp = ev.target.closest('[data-import]');
  if (imp) {
    $('importFile').accept = IMPORT_ACCEPT[imp.dataset.import];
    $('importFile').click();
    return;
  }
  const tpl = ev.target.closest('[data-template]');
  if (tpl) downloadTemplate(tpl.dataset.template);
  const exp = ev.target.closest('[data-export]');
  if (exp) exportEntries(exp.dataset.export).catch(e => toast('Export failed: ' + e.message));
});

function downloadTemplate(kind) {
  const demo = (state.section === 'password' ? DEMO_PASSWORDS : DEMO_ENTRIES).map((e, i) => ({ ...e, id: 'demo-' + (i + 1) }));
  if (kind === 'json') download(`junior-2fa-pass-${state.section === 'password' ? 'passwords' : '2fa'}-template.json`, toExportJson(demo), 'application/json');
  else if (kind === 'csv') download(`junior-2fa-pass-${state.section === 'password' ? 'passwords' : '2fa'}-template.csv`, toCsv(demo), 'text/csv;charset=utf-8');
  else download(`junior-2fa-pass-${state.section === 'password' ? 'passwords' : '2fa'}-template.xlsx`, writeXlsx(toRows(demo), 'Codes'), XLSX_TYPE);
}

async function parseFile(file) {
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
  const isZip = head[0] === 0x50 && head[1] === 0x4b; // "PK": xlsx is a zip
  const parsed = isZip || /\.xlsx$/i.test(file.name) ? parseRows(await readXlsx(buf)) : parseAny(new TextDecoder().decode(buf));
  if (parsed.entries.some(e => isSealedSecret(e.secret))) {
    const pass = prompt('This file has sealed secrets. Enter its passphrase:');
    await unsealEntries(parsed.entries, pass || '');
  }
  return parsed;
}

$('importFile').addEventListener('change', async () => {
  const file = $('importFile').files[0];
  $('importFile').value = '';
  if (!file) return;
  try {
    const { entries, skipped } = await parseFile(file);
    const toNew = document.querySelector('input[name="importTarget"]:checked')?.value === 'new';
    let collection;
    if (toNew) {
      collection = crypto.randomUUID();
      const name = file.name.replace(/\.[^.]+$/, '') || 'Imported';
      state.vault.data.collections = [...collections(), { id: collection, name, createdAt: new Date().toISOString() }];
    }
    const target = toNew ? [] : vaultEntries();
    let added = 0, dup = 0;
    for (const e of entries) {
      if (target.some(x => sameEntry(x, e))) { dup++; continue; }
      const entry = { ...e, id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...(collection ? { collection } : {}) };
      state.vault.data.entries.push(entry);
      target.push(entry);
      added++;
    }
    await state.vault.save();
    $('importDialog').close();
    renderSources(); selectSource(collection || 'local');
    toast(`Imported ${added}. Skipped ${dup} duplicate(s) and ${skipped} invalid row(s).`);
  } catch (e) {
    toast('Import failed: ' + e.message);
  }
});

$('btnExport').addEventListener('click', () => {
  $('exportWhat').textContent = state.section === 'password' ? 'Passwords' : '2FA codes';
  const rows = [{ id: 'local', name: 'Local vault', count: vaultEntries().filter(inSection).length },
    ...collections().map(c => ({ id: c.id, name: c.name + ' (local)', count: collectionEntries(c.id).filter(inSection).length })),
    ...state.vault.data.sources.map(src => {
      const r = state.remote.get(src.id);
      return { id: src.id, name: src.name, count: r?.status === 'ok' ? r.entries.filter(inSection).length : null };
    })];
  const preselect = state.selected === 'all' ? rows.map(r => r.id) : [state.selected];
  $('exportSources').innerHTML = rows.map(r => `
    <label class="flex h-8 items-center gap-2 rounded-lg px-2 hover:bg-black/5 dark:hover:bg-white/5">
      <input type="checkbox" name="exportSrc" value="${esc(r.id)}" ${preselect.includes(r.id) ? 'checked' : ''}>
      <span class="min-w-0 flex-1 truncate">${esc(r.name)}</span>
      <span class="badge">${r.count === null ? 'not loaded' : esc(r.count)}</span>
    </label>`).join('');
  $('exportDialog').showModal();
});

/** Merge the ticked sources, loading live ones when needed. */
async function collectForExport() {
  const ids = [...document.querySelectorAll('input[name="exportSrc"]:checked')].map(i => i.value);
  const out = [];
  const failed = [];
  for (const id of ids) {
    let list;
    if (id === 'local') list = vaultEntries();
    else if (collectionById(id)) list = collectionEntries(id);
    else {
      const src = sourceById(id);
      if (!src) continue;
      if (state.remote.get(id)?.status !== 'ok') await refreshSource(src);
      const r = state.remote.get(id);
      if (r?.status !== 'ok') { failed.push(src.name); continue; }
      list = r.entries;
    }
    for (const e of list.filter(inSection)) {
      if (out.some(x => sameEntry(x, e))) continue;
      const { readOnly, collection, ...plain } = e;
      out.push(sourceById(id) ? { ...plain, id: crypto.randomUUID() } : plain);
    }
  }
  return { entries: out, failed, picked: ids.length };
}

$('exportSeal').addEventListener('change', () => show($('exportSealWrap'), $('exportSeal').checked));
$('btnSealTool').addEventListener('click', () => { show($('sealOutWrap'), false); $('sealDialog').showModal(); });
$('sealForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  try {
    $('sealOut').textContent = await sealSecret($('sealInput').value, $('sealPass').value);
    show($('sealOutWrap'), true);
    $('sealInput').value = '';
  } catch (e) { toast(e.message); }
});
$('sealDialog').addEventListener('close', () => { $('sealPass').value = $('sealInput').value = ''; $('sealOut').textContent = ''; });
$('btnCopySealed').addEventListener('click', () => copy($('sealOut').textContent, 'Sealed secret copied'));
$('btnAppsScript').addEventListener('click', async () => {
  const text = await (await fetch('templates/apps-script.gs')).text();
  download('junior-2fa-pass-apps-script.gs', text, 'text/plain');
});

async function exportEntries(kind) {
  const { entries, failed, picked } = await collectForExport();
  if (!picked) { toast('Tick at least one source'); return; }
  if (failed.length) toast(`Could not load: ${failed.join(', ')}`);
  if (!entries.length) { if (!failed.length) toast('Nothing to export'); return; }
  let out = entries, opts = {};
  if ($('exportSeal').checked) {
    const p1 = $('exportPass1').value;
    if (p1.length < 12 || p1 !== $('exportPass2').value) { toast('Passphrases must match and be at least 12 characters'); return; }
    out = await sealEntries(entries, p1);
    opts = { omitUri: true };
  }
  const base = `junior-2fa-pass-${state.section === 'password' ? 'passwords' : '2fa'}-${opts.omitUri ? 'sealed' : 'export'}-${today()}`;
  if (kind === 'json') download(base + '.json', toExportJson(out), 'application/json');
  else if (kind === 'csv') download(base + '.csv', toCsv(out, opts), 'text/csv;charset=utf-8');
  else download(base + '.xlsx', writeXlsx(toRows(out, opts), 'Codes'), XLSX_TYPE);
  $('exportPass1').value = $('exportPass2').value = '';
  $('exportDialog').close();
  if (!failed.length) toast(`Exported ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`);
}

// ---------- settings ----------
$('btnSettings').addEventListener('click', () => {
  $('sAutoLock').value = state.settings.autoLockMin;
  $('sNewPw').value = $('sNewPw2').value = '';
  const rc = state.vault.record.recovery;
  $('recoveryStatus').textContent = rc ? `Created ${rc.createdAt.slice(0, 10)}. A new key replaces the old one.` : 'None yet. Create one so you can reset a forgotten password.';
  show($('settingsError'), false);
  $('settingsDialog').showModal();
});
$('btnNewRecovery').addEventListener('click', async () => {
  if (state.vault.hasRecovery && !confirm('Create a new recovery key? The old key will stop working.')) return;
  const key = await state.vault.renewRecoveryKey();
  $('settingsDialog').close();
  showRecoveryKey(key);
});
$('settingsCancel').addEventListener('click', () => $('settingsDialog').close());
$('settingsForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const err = $('settingsError');
  const pw = $('sNewPw').value;
  if (pw && (pw.length < 8 || pw !== $('sNewPw2').value)) {
    err.textContent = 'New passwords must match and be at least 8 characters.'; show(err, true); return;
  }
  state.settings.autoLockMin = Math.min(240, Math.max(1, parseInt($('sAutoLock').value, 10) || 5));
  await storage.set('settings', state.settings);
  if (pw) await state.vault.changePassword(pw);
  $('settingsDialog').close();
  resetLockTimer();
  toast(pw ? 'Settings and password saved' : 'Settings saved');
});
$('btnWipe').addEventListener('click', async () => {
  if (prompt('This deletes the vault and all sources from this browser. Type DELETE to confirm.') !== 'DELETE') return;
  await Vault.destroy();
  await storage.remove('settings');
  location.reload();
});

init();
