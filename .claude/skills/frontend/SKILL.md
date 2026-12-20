---
name: frontend
description: Use when changing the dashboard UI (src/dashboard.html, src/js/app.js): views, dialogs, events, rendering.
---
# Frontend conventions

- Pages: `src/dashboard.html` (main, sections `state.section` = otp|password, password editor `#pwView`) and `src/popup.html` (`js/popup.js`, per-site copy/fill).
- Dashboard: Views toggle with the `hidden` attribute via `show(el, on)`.
  Sections: `#lockScreen`, `#app` (header, `aside` sources, `#listView`, `#genView`), dialogs `#qrDialog`, `#settingsDialog`, `#toast`.
- Elements are looked up by id with `$('id')`; every id used in `app.js` must exist in the HTML.
- State lives in the single `state` object in `app.js`. Vault data: `state.vault.data.{entries,sources}`; remote: `state.remote` Map.
- Rendering: `renderSources()`, `renderList()` (cards from `cardHtml()`), always through `esc()`.
- Events: delegation on `#entryGrid` with `data-act` (`copy|qr|next|edit|delete|save`) and on `#sourceList` with `data-src` / `data-remove`.
- Timers: only `state.tickTimer` (1 s, stops when hidden/locked) and `state.lockTimer`. Don't add background work; follow `docs/resource-policy.md`.
- After a vault change: `await state.vault.save()` then re-render.
- Modules: import pure logic from `otp.js`, `qr.js`, `entries.js`, `vault.js`, `sources.js`; keep DOM code in `app.js`.
- Don't: inline scripts (CSP `script-src 'self'`), `innerHTML` with unescaped data, new frameworks.
