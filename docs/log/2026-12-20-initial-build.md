# 2026-12-20 Initial build of 2FA Vault

**What was done:** wrote the extension (OTP, QR encoder, encrypted vault, remote sources, import/export, dashboard UI), pnpm + local Tailwind, per-browser build script and zip writer, icons, tests.
**Files changed:** whole repo (new).
**Result:** 10 tests pass; clean `pnpm install --frozen-lockfile` + `pnpm build:all` verified.
**Open issues:** not run in a real browser; QR not phone-scanned (T-001, T-002).
