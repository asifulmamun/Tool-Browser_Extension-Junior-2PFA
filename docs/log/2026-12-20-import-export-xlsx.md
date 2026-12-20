# 2026-12-20 Import/export dialogs, Excel, templates, unslop polish

**What was done:** one Import button (dialog with JSON / CSV / Excel choice and templates) and one Export button (local vault or current list, JSON / CSV / Excel); new `src/js/xlsx.js`; `DEMO_ENTRIES` templates (also linked at the bottom of the sidebar) with steps for using them as Google Sheets / JSON sources; added the third-party unslop design skill (CC BY 4.0) to `.claude/skills/unslop/`; polish pass from it: graphite neutrals, single teal accent, sentence case, lighter weights, hairlines, transform-based countdown.
**Files changed:** `src/dashboard.html`, `src/js/app.js`, `src/js/entries.js`, `src/js/sources.js`, `src/js/xlsx.js` (new), `src/styles/input.css`, `tests/data.test.mjs`, docs, skills, README.
**Result:** `pnpm test` 12/12 pass; `pnpm build:all` OK; skills not in builds.
**Open issues:** UI still not run in a real browser (T-001); xlsx compatibility (T-011); icon color (T-012).

**Update:** open-source files added: CONTRIBUTING.md, CODE_OF_CONDUCT.md, SECURITY.md, `.github/` PR and issue templates, README Contributing section; LICENSE stays MIT (copyright: Al Mamun and contributors).

**Update 2:** Export now has a checkbox per source and merges the ticked ones (duplicates removed, unloaded live sources fetched first). Live sources accept only Google Sheets in the template columns or JSON in the template format (`parseRemote`); direct CSV/Excel links are rejected. Import panel explains private vs "Anyone with the link" sharing. Tests 13/13.

**Update 3:** imports go to the vault or a new named local source (encrypted, with "Merge into vault"); live sources re-fetch on every open/refresh/tab return and are never stored; tests now include a full build of all four browsers and static checks (ids, imports, idle background, no inline scripts). `pnpm test` runs `pnpm css` first. 19/19 pass.

**Update 4:** recovery key (vault v2 with a wrapped data key; v1 migrates on unlock), "Forgot password?" reset flow, "Start over" on the unlock screen, Settings "Create new recovery key". 20/20 tests.

**Update 5:** custom headers for JSON live sources (add form + ✎ edit dialog), Apps Script links allowed, resource policy doc. 21/21 tests.

**Update 6:** JSON/API sources can use GET or POST with an optional body (`requestOptions`). 22/22 tests.

**Update 7:** sealed secrets (export option, Seal a secret tool, source passphrase, sealed import), Apps Script bridge with access key and split tabs, setup guide page with drawn step pictures, author credit (Al Mamun, asifulmamun) in manifest, UI, README, LICENSE. 23/23 tests.

**Update 8:** renamed to Junior 2FA Pass Local Vault (slug junior-2fa-pass-local-vault); Passwords section (model, editor, generator, import/export/templates/sealing); toolbar popup with per-site copy/fill (activeTab + scripting, host match guard); background script removed; PRIVACY.md and store checklist; CSS no longer minified for store review. 25/25 tests.

**Update 9:** "Remember until the browser closes" (data key in storage.session, no background), popup and dashboard skip the password when remembered, Lock forgets; popup checks live sources on every click (parallel). 26/26 tests.

**Update 10:** theme switch (Auto / Light / Dark) on dashboard, popup and guide via `js/theme.js`; dashboard sidebar footer and guide footer redesigned with the credit on separate lines.

**Update 11:** GitHub Actions: `ci.yml` (tests + builds on push/PR) and `release.yml` (tag `v*` → GitHub Release with the four browser zips; tag must match package.json). Fixed the dashboard toast class typo (`-translate-x-1/2`).

**Update 12:** renamed to **Junior 2PFA** (slug `junior-2pfa`, zips `junior-2pfa-<browser>-v<version>.zip`, credit URL `https://asifulmamun.info.bd/tools?slug=junior-2pfa`). New logo from the author in `docs/assets/` (source + README size); `scripts/make-icons.py` now cuts the padlock mark from it onto a white rounded tile (Pillow). README shows the logo and has a Screenshots section waiting for real screenshots in `docs/screenshots/`.

**Update 13:** README "Releases" section now walks through the first GitHub release, later versions with `npm version`, and the two common release errors.

**Update 14:** CI no longer runs on pushes to `main` (pull requests and manual runs only); releases only from `v*` tags. Pre-release tags supported (`scripts/version.mjs`, `version_name`, GitHub pre-release flag); new test for the version mapping (27 tests). README explains tags and the leftover `src/background.js` failure.
