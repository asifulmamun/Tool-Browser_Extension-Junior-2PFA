# T-009 Verify private Google Sheet access
**Goal:** Confirm private sheets load when signed in, so users don't need public links.
**Context:** `credentials: 'include'` is untested; third-party cookie blocking may break it.
**Steps:** test in Chrome/Firefox signed in and out; improve the error message if needed.
**Acceptance:** documented result; clear message on failure.
**Related:** `src/js/sources.js`
