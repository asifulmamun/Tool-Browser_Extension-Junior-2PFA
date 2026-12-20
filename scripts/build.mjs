// Usage: node scripts/build.mjs chrome [edge firefox safari]
// Writes dist/<browser>/ (load unpacked) and dist/junior-2pfa-<browser>-v<version>.zip (store upload).
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipDir } from './zip.mjs';
import { manifestVersion } from './version.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const src = join(root, 'src');
const dist = join(root, 'dist');

const VNAME = manifestVersion(pkg.version).name;

const base = {
  manifest_version: 3,
  name: 'Junior 2PFA',
  short_name: 'Junior 2PFA',
  version: manifestVersion(pkg.version).version,
  description: 'Local password and 2FA vault: encrypted storage, live TOTP/HOTP codes, site popup with copy and fill, JSON and Google Sheets sources.',
  icons: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png', 48: 'icons/icon-48.png', 128: 'icons/icon-128.png' },
  action: { default_title: 'Junior 2PFA', default_popup: 'popup.html', default_icon: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png' } },
  author: 'Al Mamun (asifulmamun)',
  homepage_url: pkg.homepage,
  // activeTab: read the open tab's address and fill it, only after the user clicks the icon.
  // scripting: inject the fill function into that tab when the user presses Fill.
  permissions: ['storage', 'activeTab', 'scripting'],
  optional_host_permissions: ['https://*/*'],
  content_security_policy: { extension_pages: "script-src 'self'; object-src 'self'" },
};

const TARGETS = {
  // version_name shows the full label (for example 1.0.0-lts) in Chrome and Edge; Firefox and Safari use version only.
  chrome: m => ({ ...m, minimum_chrome_version: '116', ...(VNAME ? { version_name: VNAME } : {}) }),
  edge: m => ({ ...m, minimum_chrome_version: '116', ...(VNAME ? { version_name: VNAME } : {}) }),
  firefox: m => ({
    ...m,
    browser_specific_settings: {
      // Change this id to your own before publishing on addons.mozilla.org.
      gecko: { id: 'junior-2pfa@example.com', strict_min_version: '128.0', data_collection_permissions: { required: ['none'] } },
    },
  }),
  safari: m => ({
    ...m,
    browser_specific_settings: { safari: { strict_min_version: '17.0' } },
  }),
};

const FILES = ['dashboard.html', 'popup.html', 'guide.html', 'js', 'icons', 'templates', 'styles/tailwind.css'];

const targets = process.argv.slice(2);
if (!targets.length || targets.some(t => !TARGETS[t])) {
  console.error(`Usage: node scripts/build.mjs <${Object.keys(TARGETS).join('|')}> ...`);
  process.exit(1);
}
if (!existsSync(join(src, 'styles/tailwind.css'))) {
  console.error('styles/tailwind.css is missing. Run "pnpm css" first (the build:* scripts do this).');
  process.exit(1);
}

for (const t of targets) {
  const out = join(dist, t);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of FILES) cpSync(join(src, f), join(out, f), { recursive: true });
  cpSync(join(root, 'LICENSE'), join(out, 'LICENSE'));
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(TARGETS[t](base), null, 2) + '\n');
  const zip = join(dist, `junior-2pfa-${t}-v${pkg.version}.zip`);
  const n = zipDir(out, zip);
  console.log(`✓ ${t}: dist/${t}/ (${n} files) and ${zip.slice(root.length + 1)}`);
  if (t === 'safari') {
    console.log('  Safari: on a Mac with Xcode run:\n  xcrun safari-web-extension-converter dist/safari --app-name "Junior 2PFA"');
  }
}
