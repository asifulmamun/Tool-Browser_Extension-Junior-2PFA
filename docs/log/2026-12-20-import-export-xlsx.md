# 2026-12-20 Import/export dialogs, Excel, templates, unslop polish

**What was done:** one Import button (dialog with JSON / CSV / Excel choice and templates) and one Export button (local vault or current list, JSON / CSV / Excel); new `src/js/xlsx.js`; `DEMO_ENTRIES` templates (also linked at the bottom of the sidebar) with steps for using them as Google Sheets / JSON sources; added the third-party unslop design skill (CC BY 4.0) to `.claude/skills/unslop/`; polish pass from it: graphite neutrals, single teal accent, sentence case, lighter weights, hairlines, transform-based countdown.
**Files changed:** `src/dashboard.html`, `src/js/app.js`, `src/js/entries.js`, `src/js/sources.js`, `src/js/xlsx.js` (new), `src/styles/input.css`, `tests/data.test.mjs`, docs, skills, README.
**Result:** `pnpm test` 12/12 pass; `pnpm build:all` OK; skills not in builds.
**Open issues:** UI still not run in a real browser (T-001); xlsx compatibility (T-011); icon color (T-012).

**Update:** open-source files added: CONTRIBUTING.md, CODE_OF_CONDUCT.md, SECURITY.md, `.github/` PR and issue templates, README Contributing section; LICENSE stays MIT (copyright: Al Mamun and contributors).

**Update 2:** Export now has a checkbox per source and merges the ticked ones (duplicates removed, unloaded live sources fetched first). Live sources accept only Google Sheets in the template columns or JSON in the template format (`parseRemote`); direct CSV/Excel links are rejected. Import panel explains private vs "Anyone with the link" sharing. Tests 13/13.

**Update 3:** imports go to the vault or a new named local source (encrypted, with "Merge into vault"); live sources re-fetch on every open/refresh/tab return and are never stored; tests now include a full build of all four browsers and static checks (ids, imports, idle background, no inline scripts). `pnpm test` runs `pnpm css` first. 19/19 pass.
