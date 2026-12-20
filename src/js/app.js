// Dashboard controller. Runs only while the dashboard tab is open; nothing runs in the background.
import { codeForEntry, secondsLeft, clearKeyCache } from './otp.js';
import { isValidBase32, randomSecret, cleanSecret } from './base32.js';
import { encodeQR, drawQR } from './qr.js';
import { parseOtpauth, buildOtpauth, parseAny, toCsv, toExportJson, sameEntry, matches } from './entries.js';
import { Vault, vaultExists, storage } from './vault.js';
import { analyzeUrl, hasAccess, requestAccess, removeAccess, loadSource, KIND_LABEL } from './sources.js';

const $ = id => document.getElementById(id);
const MAX_CARDS = 300;

const state = {
  vault: null,
  settings: { autoLockMin: 5 },
  selected: 'local',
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

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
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
const titleOf = e => e.issuer || e.label || 'Untitled';

// ---------- lock / unlock ----------
async function init() {
  const s = await storage.get('settings');
  if (s) state.settings = { ...state.settings, ...s };
  showLock(await vaultExists());
}

function showLock(exists) {
  show($('app'), false);
  show($('lockScreen'), true);
  $('lockForm').dataset.mode = exists ? 'unlock' : 'setup';
  $('lockSubtitle').textContent = exists ? 'Enter your master password to unlock.' : 'Create a master password to encrypt your codes on this computer.';
  $('lockBtn').textContent = exists ? 'Unlock' : 'Create vault';
  show($('pw2Wrap'), !exists);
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
    state.vault = setup ? await Vault.create(pw) : await Vault.unlock(pw);
    $('pw1').value = $('pw2').value = '';
    showApp();
  } catch (e) {
    err.textContent = e.message;
    show(err, true);
  } finally {
    $('lockBtn').disabled = false;
    $('lockBtn').textContent = setup ? 'Create vault' : 'Unlock';
  }
});

function showApp() {
  show($('lockScreen'), false);
  show($('app'), true);
  state.selected = 'local';
  renderSources();
  selectSource('local');
  resetLockTimer();
}

function lock() {
  if (!state.vault) return;
  state.vault.lock();
  state.vault = null;
  state.remote.clear();
  state.cards = [];
  clearKeyCache();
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
  if (state.vault) state.lockTimer = setTimeout(lock, state.settings.autoLockMin * 60000);
}
['pointerdown', 'keydown', 'wheel'].forEach(t => document.addEventListener(t, resetLockTimer, { passive: true }));
$('btnLock').addEventListener('click', lock);

// ---------- sources ----------
function sourceById(id) { return state.vault?.data.sources.find(s => s.id === id); }

function renderSources() {
  const list = $('sourceList');
  const items = [
    { id: 'all', name: 'All loaded', badge: '', count: allEntries().length },
    { id: 'local', name: 'Local vault', badge: 'Encrypted', count: state.vault.data.entries.length },
    ...state.vault.data.sources.map(s => {
      const r = state.remote.get(s.id);
      const status = r?.status === 'ok' ? r.entries.length : r?.status === 'error' ? '!' : r?.status === 'loading' ? '…' : '';
      return { id: s.id, name: s.name, badge: KIND_LABEL[r?.kind || s.type] || 'Link', count: status, remote: true };
    }),
  ];
  list.innerHTML = items.map(it => `
    <div class="group flex items-center">
      <button class="src-item ${state.selected === it.id ? 'active' : ''}" data-src="${esc(it.id)}">
        <span class="min-w-0 flex-1 truncate">${esc(it.name)}</span>
        ${it.badge ? `<span class="badge">${esc(it.badge)}</span>` : ''}
        <span class="text-xs text-slate-500">${esc(it.count)}</span>
      </button>
      ${it.remote ? `<button class="ml-1 hidden rounded px-1.5 text-slate-400 hover:text-rose-600 group-hover:block" title="Remove source" data-remove="${esc(it.id)}">✕</button>` : ''}
    </div>`).join('');
}

$('sourceList').addEventListener('click', ev => {
  const rm = ev.target.closest('[data-remove]');
  if (rm) { removeSource(rm.dataset.remove); return; }
  const b = ev.target.closest('[data-src]');
  if (b) selectSource(b.dataset.src);
});

function selectSource(id) {
  state.selected = id;
  showGenerator(false);
  const src = sourceById(id);
  if (src && !state.remote.has(id)) refreshSource(src); // fetched only when the user opens it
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
  state.remote.set(src.id, { status: 'loading', entries: [] });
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
      hint = info.type === 'sheet' ? 'Detected: Google Sheet (read as CSV).' : 'Detected: link to JSON, CSV or otpauth list.';
    } catch (e) { hint = e.message; }
  }
  $('srcHint').textContent = hint;
});

$('addSourceForm').addEventListener('submit', ev => {
  ev.preventDefault();
  let info;
  try { info = analyzeUrl($('srcUrl').value); } catch (e) { toast(e.message); return; }
  // Ask for host access right inside the click, before any await, so the browser shows its prompt.
  requestAccess(info.origins).then(async granted => {
    if (!granted) { toast('Access to that site was not allowed'); return; }
    const src = { id: crypto.randomUUID(), name: $('srcName').value.trim() || info.defaultName, url: info.url, type: info.type };
    state.vault.data.sources.push(src);
    await state.vault.save();
    $('srcUrl').value = $('srcName').value = '';
    $('srcHint').textContent = '';
    selectSource(src.id);
  }).catch(e => toast(e.message));
});

async function removeSource(id) {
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
function allEntries() {
  const out = [...(state.vault?.data.entries || [])];
  for (const r of state.remote.values()) if (r.status === 'ok') out.push(...r.entries);
  return out;
}

function entriesForView() {
  if (state.selected === 'local') return state.vault.data.entries;
  if (state.selected === 'all') return allEntries();
  return state.remote.get(state.selected)?.entries || [];
}

function renderList() {
  if (!state.vault) return;
  const sel = state.selected;
  const src = sourceById(sel);
  const r = state.remote.get(sel);
  $('viewTitle').textContent = sel === 'local' ? 'Local vault' : sel === 'all' ? 'All loaded sources' : src?.name || '';
  $('viewBadge').textContent = sel === 'local' ? 'Encrypted' : sel === 'all' ? 'Search everywhere' : (KIND_LABEL[r?.kind || src?.type] || 'Link') + ' · read-only';
  show($('btnRefresh'), !!src);

  const msg = $('viewMessage');
  msg.className = 'mb-4 text-sm';
  let text = '';
  if (src && r?.status === 'loading') text = 'Loading…';
  else if (src && r?.status === 'error') { text = r.error; msg.classList.add('text-rose-600'); }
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
  const list = entriesForView().filter(e => matches(e, q))
    .sort((a, b) => titleOf(a).localeCompare(titleOf(b)) || (a.label || '').localeCompare(b.label || ''));
  $('viewCount').textContent = `${list.length} ${list.length === 1 ? 'entry' : 'entries'}`;
  const grid = $('entryGrid');
  if (!list.length) {
    grid.innerHTML = sel === 'local' && !q
      ? `<div class="card col-span-full text-sm text-slate-500">Your vault is empty. Use <b>+ New / Generator</b>, <b>Import</b> a JSON/CSV file, or add a source on the left.</div>`
      : '';
  } else {
    grid.innerHTML = list.slice(0, MAX_CARDS).map(cardHtml).join('') +
      (list.length > MAX_CARDS ? `<p class="col-span-full text-sm text-slate-500">Showing the first ${MAX_CARDS}. Search to narrow the list.</p>` : '');
  }
  state.cards = list.slice(0, MAX_CARDS).map(e => ({ e, el: grid.querySelector(`[data-id="${CSS.escape(e.id)}"]`), step: null }));
  state.cards.forEach(c => updateCard(c, true));
  startTick();
}

function cardHtml(e) {
  const sub = [e.issuer ? e.label : '', e.domain].filter(Boolean).join(' · ');
  const local = !e.readOnly;
  return `
  <div class="card flex flex-col gap-2" data-id="${esc(e.id)}">
    <div class="flex items-start gap-2">
      <div class="min-w-0 flex-1">
        <p class="truncate font-semibold">${esc(titleOf(e))}</p>
        <p class="truncate text-sm text-slate-500">${esc(sub) || '&nbsp;'}</p>
      </div>
      <span class="badge">${e.type === 'hotp' ? 'HOTP #' + esc(e.counter || 0) : esc((e.period || 30) + 's')}</span>
    </div>
    <div class="flex items-center gap-3">
      <button class="code font-mono text-3xl font-semibold tracking-widest text-indigo-600 hover:opacity-80 dark:text-indigo-400" data-act="copy" title="Click to copy">··· ···</button>
      <span class="secs ml-auto text-sm tabular-nums text-slate-500"></span>
    </div>
    ${e.type === 'hotp' ? '' : '<div class="h-1 overflow-hidden rounded bg-slate-200 dark:bg-slate-800"><div class="bar h-1 bg-indigo-500 transition-[width] duration-1000 ease-linear"></div></div>'}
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
  if (!c.el) return;
  const now = Date.now();
  const e = c.e;
  if (e.type !== 'hotp') {
    const period = e.period || 30;
    const left = secondsLeft(period, now);
    c.el.querySelector('.secs').textContent = left + 's';
    const bar = c.el.querySelector('.bar');
    bar.style.width = (left / period) * 100 + '%';
    bar.classList.toggle('bg-rose-500', left <= 5);
    bar.classList.toggle('bg-indigo-500', left > 5);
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
document.addEventListener('visibilitychange', () => (document.hidden ? stopTick() : (startTick(), state.cards.forEach(c => updateCard(c, true)))));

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
    case 'edit': openGenerator(e); break;
    case 'delete':
      if (!confirm(`Delete "${titleOf(e)}${e.issuer && e.label ? ' (' + e.label + ')' : ''}" from the vault? This can't be undone unless you have a backup.`)) return;
      state.vault.data.entries = state.vault.data.entries.filter(x => x.id !== e.id);
      await state.vault.save();
      renderSources(); renderList();
      break;
    case 'save': {
      if (state.vault.data.entries.some(x => sameEntry(x, e))) { toast('Already in the vault'); return; }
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
$('btnNew').addEventListener('click', () => openGenerator(null));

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
  show($('listView'), !on);
}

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
    if (list.some(x => sameEntry(x, e))) { err.textContent = 'This entry is already in the vault.'; show(err, true); return; }
    list.push({ ...e, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
  }
  await state.vault.save();
  toast(state.editingId ? 'Changes saved' : 'Saved to the local vault');
  clearGenerator();
  state.selected = 'local';
  renderSources();
  selectSource('local');
});

// ---------- import / export ----------
$('btnImport').addEventListener('click', () => $('importFile').click());
$('importFile').addEventListener('change', async () => {
  const file = $('importFile').files[0];
  $('importFile').value = '';
  if (!file) return;
  try {
    const { entries, skipped } = parseAny(await file.text());
    let added = 0, dup = 0;
    for (const e of entries) {
      if (state.vault.data.entries.some(x => sameEntry(x, e))) { dup++; continue; }
      state.vault.data.entries.push({ ...e, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
      added++;
    }
    await state.vault.save();
    renderSources(); selectSource('local');
    toast(`Imported ${added}. Skipped ${dup} duplicate(s) and ${skipped} invalid row(s).`);
  } catch (e) {
    toast('Import failed: ' + e.message);
  }
});

function exportEntries(kind) {
  const entries = entriesForView();
  if (!entries.length) { toast('Nothing to export here'); return; }
  if (!confirm(`This file will contain ${entries.length} secret(s) in plain text. Anyone who gets the file can make your codes. Continue?`)) return;
  const base = `2fa-${state.selected === 'local' ? 'vault' : 'export'}-${today()}`;
  if (kind === 'json') download(base + '.json', toExportJson(entries), 'application/json');
  else download(base + '.csv', toCsv(entries), 'text/csv;charset=utf-8');
}
$('btnExportJson').addEventListener('click', () => exportEntries('json'));
$('btnExportCsv').addEventListener('click', () => exportEntries('csv'));

// ---------- settings ----------
$('btnSettings').addEventListener('click', () => {
  $('sAutoLock').value = state.settings.autoLockMin;
  $('sNewPw').value = $('sNewPw2').value = '';
  show($('settingsError'), false);
  $('settingsDialog').showModal();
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
