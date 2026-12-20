# T-005 Offer an encrypted backup export
**Goal:** Backups without plain-text secrets.
**Context:** JSON/CSV exports are plain text (security risk, Medium).
**Steps:** export `{format, kdf, iv, ct}` using `vault.js` helpers with a backup password; import detects and asks for it; tests.
**Acceptance:** round-trip test passes; plain export still available with warning.
**Related:** `src/js/vault.js`, `src/js/entries.js`, `src/js/app.js`
