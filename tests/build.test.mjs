// Runs the real build for every browser and checks each output folder and zip.
import { test } from 'node:test';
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
    assert.equal(m.name, 'Junior 2FA Local');
    assert.equal(m.version, pkg.version);
    assert.ok(m.short_name.length <= 12, 'short_name fits Chrome limit');
    assert.deepEqual(m.permissions, ['storage'], 'only fixed permission is storage');
    assert.ok(!m.host_permissions, 'no fixed host permissions');
    assert.ok(!m.action.default_popup, 'no popup: icon opens a tab');
    if (t === 'firefox') assert.deepEqual(m.background, { scripts: ['background.js'] });
    else assert.deepEqual(m.background, { service_worker: 'background.js' });
    // every file the manifest and page refer to exists
    const refs = [...Object.values(m.icons), ...Object.values(m.action.default_icon), 'background.js', 'dashboard.html', 'LICENSE'];
    const html = readFileSync(join(dir, 'dashboard.html'), 'utf8');
    for (const [, p] of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) refs.push(p);
    for (const p of readdirSync(join(dir, 'js'))) {
      for (const [, imp] of readFileSync(join(dir, 'js', p), 'utf8').matchAll(/from '\.\/([^']+)'/g)) refs.push('js/' + imp);
    }
    for (const r of refs) assert.ok(existsSync(join(dir, r)), `${t}: missing ${r}`);
    assert.ok(!/https?:\/\/[^"']+\.(js|css)/.test(html), 'no remote scripts or styles');
    // zip has the manifest at its root and nothing from docs/agent files
    const zip = await readZip(readFileSync(join(root, 'dist', `junior-2fa-local-${t}-v${pkg.version}.zip`)));
    assert.ok(zip.has('manifest.json'));
    assert.deepEqual(JSON.parse(await zip.text('manifest.json')), m);
    assert.ok(zip.names().every(n => !/^(docs|\.claude|\.github|tests|scripts|node_modules)\/|AGENTS|CLAUDE/.test(n)), `${t}: agent files leaked`);
    assert.ok(zip.has('styles/tailwind.css') && (await zip.text('styles/tailwind.css')).length > 1000);
  }
});
