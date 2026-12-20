# T-001 Smoke-test the dashboard in a real browser
**Goal:** Confirm the UI works end to end in Chrome, Edge and Firefox.
**Context:** Built and unit-tested in a sandbox without a browser (`docs/project-analysis.md`).
**Steps:** load `dist/<target>` unpacked; create vault; add/edit/delete entries; generator; import/export; lock/auto-lock; add a JSON source.
**Acceptance:** no console errors; all flows work in 3 browsers; results logged.
**Related:** `src/js/app.js`, `src/dashboard.html`
