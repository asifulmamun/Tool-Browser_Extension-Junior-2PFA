# T-010 Make auto-lock reliable in background tabs
**Goal:** Lock on time even when the tab is throttled.
**Context:** `setTimeout` can fire late in background tabs (Low risk).
**Steps:** also check elapsed time on `visibilitychange` and before showing codes; lock if past the limit.
**Acceptance:** returning to the tab after the limit shows the lock screen.
**Related:** `src/js/app.js` `resetLockTimer`
