# T-003 Avoid opening duplicate dashboard tabs
**Goal:** Toolbar click focuses an existing dashboard tab reliably.
**Context:** `tabs.query` without the `tabs` permission may hide tab URLs, so a new tab opens each time.
**Steps:** test in Chrome/Firefox; consider `runtime.getContexts` (Chrome 116+) with a fallback; no new broad permission.
**Acceptance:** second click focuses the open tab in Chrome and Firefox.
**Related:** `src/js/popup.js` (`src/background.js` was removed; the popup opens the dashboard with `tabs.create`)
