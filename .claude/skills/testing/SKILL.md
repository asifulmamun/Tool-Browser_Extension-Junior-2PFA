---
name: testing
description: Use when running or writing tests.
---
# Testing

- Run: `pnpm test` (= `node --test tests/*.test.mjs`). No lint/type-check is configured.
- Suites: `tests/otp.test.mjs` (RFC 4226/6238 vectors, base32), `tests/qr.test.mjs` (tables, RS, format bits, read-back), `tests/data.test.mjs` (otpauth, imports, Sheets URLs, vault crypto).
- Style: `import { test } from 'node:test'`, `node:assert/strict`, import modules from `../src/js/`.
- Pure modules must not touch the DOM so they stay testable in Node (WebCrypto is global in Node 22).
- UI (`app.js`) has no automated tests; verify manually in a browser and say so in the log.
