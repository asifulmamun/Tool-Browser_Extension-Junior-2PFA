// Runs the real build for every browser and checks each output folder and zip.
import { test } from 'node:test';
import { manifestVersion } from '../scripts/version.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readZip } from '../src/js/xlsx.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TARGETS = ['chrome', 'edge', 'firefox', 'safari'];
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

test('build:all produces a loadable folder and a store zip per browser', async () => {
  execFileSync(process.execPath, [join(root, 'scripts/build.mjs'), ...TARGETS], { cwd: root, stdio: 'pipe' });
  for (const t of TARGETS) {
    const dir = join(root, 'dist', t);
    const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
    assert.equal(m.manifest_version, 3, t);
    assert.equal(m.name, 'Junior 2PFA');
    assert.equal(m.version, manifestVersion(pkg.version).version);
    assert.ok(m.short_name.length <= 12, 'short_name fits Chrome limit');
    assert.deepEqual(m.permissions, ['storage', 'activeTab', 'scripting'], 'only storage, activeTab, scripting');
    assert.ok(!m.host_permissions, 'no fixed host permissions');
    assert.ok(!m.background, 'no background script at all');
    assert.ok(!m.content_scripts, 'no content scripts');
    assert.equal(m.action.default_popup, 'popup.html');
    // every file the manifest and pages refer to exists
    const refs = [...Object.values(m.icons), ...Object.values(m.action.default_icon), 'popup.html', 'dashboard.html', 'guide.html', 'LICENSE'];
    let html = '';
    for (const page of ['dashboard.html', 'popup.html', 'guide.html']) {
      const h = readFileSync(join(dir, page), 'utf8');
      html += h;
      for (const [, p] of h.matchAll(/(?:src|href)="([^"#:]+)"/g)) refs.push(p);
    }
    for (const p of readdirSync(join(dir, 'js'))) {
      for (const [, imp] of readFileSync(join(dir, 'js', p), 'utf8').matchAll(/from '\.\/([^']+)'/g)) refs.push('js/' + imp);
    }
    for (const r of refs) assert.ok(existsSync(join(dir, r)), `${t}: missing ${r}`);
    assert.ok(!/https?:\/\/[^"']+\.(js|css)/.test(html), 'no remote scripts or styles');
    // zip has the manifest at its root and nothing from docs/agent files
    const zip = await readZip(readFileSync(join(root, 'dist', `junior-2pfa-${t}-v${pkg.version}.zip`)));
    assert.ok(zip.has('manifest.json'));
    assert.deepEqual(JSON.parse(await zip.text('manifest.json')), m);
    assert.ok(zip.names().every(n => !/^(docs|\.claude|\.github|tests|scripts|node_modules)\/|AGENTS|CLAUDE/.test(n)), `${t}: agent files leaked`);
    assert.ok(zip.has('styles/tailwind.css') && (await zip.text('styles/tailwind.css')).length > 1000);
  }
});

test('package versions map to valid manifest versions (pre-release tags too)', () => {
  assert.deepEqual(manifestVersion('1.0.0'), { version: '1.0.0' });
  assert.deepEqual(manifestVersion('1.0.0-1'), { version: '1.0.0.1', name: '1.0.0-1' });
  assert.deepEqual(manifestVersion('1.0.0-lts'), { version: '1.0.0', name: '1.0.0-lts' });
  assert.deepEqual(manifestVersion('1.2.3'), { version: '1.2.3' });
  assert.deepEqual(manifestVersion('1.2.3-4'), { version: '1.2.3.4', name: '1.2.3-4' });
  assert.deepEqual(manifestVersion('1.2.3-lts'), { version: '1.2.3', name: '1.2.3-lts' });
  assert.deepEqual(manifestVersion('1.2.3-lts.2'), { version: '1.2.3.2', name: '1.2.3-lts.2' });
  assert.deepEqual(manifestVersion('2.0.0-beta.2'), { version: '2.0.0.2', name: '2.0.0-beta.2' });
  assert.deepEqual(manifestVersion('65535.0.0-65535'), { version: '65535.0.0.65535', name: '65535.0.0-65535' });
  for (const bad of ['v1.0.0', '1.0', '1.0.0.1', '1.0.0-', '1.0.0-lts..2', '1.0.0+build', ' 1.0.0', '65536.0.0', '1.0.0-65536']) {
    assert.throws(() => manifestVersion(bad), undefined, bad);
  }
});
