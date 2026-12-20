# T-002 Scan generated QR codes with phone apps
**Goal:** Prove QR output scans in Google Authenticator, 2FAS and Aegis.
**Context:** Encoder passes a read-back test but no phone scan yet; mask penalty rule 3 is simplified.
**Steps:** scan short and long URIs (v3-v10), TOTP and HOTP, SHA256/8 digits.
**Acceptance:** every code scans and matches the dashboard code.
**Related:** `src/js/qr.js`, `tests/qr.test.mjs`
