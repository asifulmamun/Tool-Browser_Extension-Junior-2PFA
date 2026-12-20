# Release only from version tags: cleanup

**What was done:** removed the leftover `src/background.js`; `scripts/version.mjs` now throws on parts over 65535
and on anything that is not `x.y.z` or `x.y.z-label`; more mapping tests; tag table, commands and failure notes in
`docs/build-release.md`; fixed a Windows-only import path error in `tests/static.test.mjs`.

**Files changed:** `src/background.js` (deleted), `scripts/version.mjs`, `tests/build.test.mjs`,
`tests/static.test.mjs`, `docs/build-release.md`, `docs/tasks/T-003-background-duplicate-tab.md`.

**Result:** `node --test tests/*.test.mjs`: 27/27 pass; `node scripts/build.mjs` built all four targets.
A `1.0.0-lts` build gave Chrome/Edge `version` 1.0.0 with `version_name` 1.0.0-lts; Firefox/Safari `version` only.

**Open issues:** `pnpm test` / `pnpm build:all` fail on this machine because `node_modules` links point to the old
folder name; run `pnpm install`. The CSS was not recompiled; the existing `src/styles/tailwind.css` was used.
