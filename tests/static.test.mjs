// Static checks for code that needs a browser to run (dashboard, background).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const read = p => readFileSync(join(src, p), 'utf8');

test('every element id used by app.js exists in dashboard.html', () => {
  const html = read('dashboard.html');
  const ids = new Set([...read('js/app.js').matchAll(/\$\('([\w-]+)'\)/g)].map(m => m[1]));
  for (const id of ids) assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
});

test('every named import in app.js is exported by its module', async () => {
  const app = read('js/app.js');
  for (const [, names, mod] of app.matchAll(/import \{([^}]+)\} from '\.\/([^']+)'/g)) {
    const m = await import(join(src, 'js', mod));
    for (const n of names.split(',').map(s => s.trim().split(/\s+as\s+/)[0]).filter(Boolean)) assert.ok(n in m, `${mod} has no export ${n}`);
  }
});

test('background does no work except opening the dashboard', () => {
  const bg = read('background.js');
  assert.ok(!/setInterval|setTimeout|alarms|onStartup|onInstalled|fetch\(/.test(bg), 'background must stay idle');
  assert.equal((bg.match(/addListener/g) || []).length, 1);
});

test('dashboard timers stop when hidden and live data is never written to storage', () => {
  const app = read('js/app.js');
  assert.ok(/document\.hidden\) \{ stopTick\(\)/.test(app), 'tick stops when the tab is hidden');
  assert.ok(!/storage\.set\([^)]*remote/.test(app), 'remote entries are not persisted');
  assert.ok(read('js/sources.js').includes("cache: 'no-store'"), 'live fetch bypasses the HTTP cache');
});

test('no inline scripts (MV3 CSP)', () => {
  const html = read('dashboard.html');
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    assert.ok(/\bsrc=/.test(m[1]) && !m[2].trim(), 'inline script found');
  }
  assert.ok(!/\son[a-z]+="/i.test(html), 'inline event handler found');
});
