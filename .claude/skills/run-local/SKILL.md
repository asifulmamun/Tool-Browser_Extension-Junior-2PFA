---
name: run-local
description: Use when the user wants to try the extension locally or work on styles with live rebuilds.
---
# Run locally

There is no dev server. The user does these steps; agents don't start watchers.
1. `pnpm install`
2. `pnpm build:chrome` (or edge/firefox)
3. Chrome `chrome://extensions` / Edge `edge://extensions` → Developer mode → Load unpacked → `dist/chrome`.
   Firefox: `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `dist/firefox/manifest.json`.
4. Click the toolbar icon → popup (unlock, site entries); **Dashboard** opens the full tab.
5. Editing styles: user runs `pnpm css:watch`, then rebuilds and clicks Reload on the extensions page.
No env variables or secrets are needed.
