# T-004 Clear copied codes from the clipboard
**Goal:** Reduce exposure of copied codes/URIs.
**Context:** `copy()` leaves values in the clipboard (security risk, Medium).
**Steps:** after ~30 s, overwrite the clipboard if the dashboard still has focus; document limits.
**Acceptance:** copied code is replaced after the timeout in Chrome/Firefox.
**Related:** `src/js/app.js` `copy`
