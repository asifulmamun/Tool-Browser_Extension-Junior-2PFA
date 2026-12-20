# Project analysis

_Last updated: 2026-12-20_

## Stack summary
| Area | Choice | Source |
|---|---|---|
| Type | Browser extension, Manifest V3 | `scripts/build.mjs` (manifest is generated) |
| Language | Vanilla JavaScript ES modules, no framework, no bundler | `src/js/*.js` |
| Styling | Tailwind CSS 4.3.5 via `@tailwindcss/cli` (local, no CDN) | `package.json`, `src/styles/input.css` |
| Package manager | pnpm 10.28.0 | `package.json` `packageManager` |
| Runtime for tooling | Node.js >= 22.2 (uses `zlib.crc32`) | `package.json` `engines`, `scripts/zip.mjs` |
| Tests | `node:test` + `node:assert` | `tests/*.test.mjs` |
| Crypto | WebCrypto (HMAC, PBKDF2, AES-GCM) | `src/js/otp.js`, `src/js/vault.js` |
| Targets | Chrome, Edge, Firefox (128+), Safari (17+, via Xcode converter) | `scripts/build.mjs` `TARGETS` |

There is no backend, database or server. All data stays in the browser profile.

## Architecture overview
See [architecture.md](architecture.md). In short: the toolbar popup (`popup.html`) handles per-site copy/fill;
`dashboard.html` + `js/app.js` do everything while that tab is open; pure logic lives in small
modules (`otp`, `base32`, `qr`, `entries`, `vault`, `sources`) that also run under Node for tests.

## Strengths
- No runtime dependencies and no remote code; only fixed permission is `storage`.
- Pure modules are testable in Node; RFC 4226/6238 vectors and a QR read-back are covered.
- Vault is encrypted at rest (PBKDF2-SHA256 600k -> AES-256-GCM) with auto-lock.
- Host permissions are optional and requested per site (`src/js/sources.js`).
- Reproducible, dependency-free zip writer (`scripts/zip.mjs`) works on any OS.

## Problems and tech debt
- `src/js/app.js` (~600 lines) mixes rendering, state and events; no component split.
- No lint/format config (no ESLint/Prettier) and no CI workflow.
- No browser/E2E tests: dashboard UI has never been run in a real browser by the tooling.
- QR output has not been scanned with a phone; the penalty rule 3 in `src/js/qr.js` is simplified (affects only mask choice, not correctness).
- Firefox add-on id is a placeholder (`junior-2fa-pass-local-vault@example.com` in `scripts/build.mjs`).
- Safari build is untested and needs Xcode on macOS.
- Private Google Sheets rely on `credentials: 'include'`; untested, may fail with third-party cookie blocking.

## Missing tests
- DOM/UI behaviour of `src/js/app.js` (lock/unlock, generator, list, dialogs).
- `scripts/build.mjs` output (manifest per target) and `scripts/zip.mjs` round-trip.
- `src/js/sources.js` `loadSource` (fetch, sign-in page detection).

## Security risks
| Severity | Risk | Where |
|---|---|---|
| High (by design, user-facing) | Remote sources expose secrets to anyone with the link; a public Sheet leaks every secret. Mitigated by warnings and https-only. | `src/js/sources.js`, `src/dashboard.html` (add-source form) |
| Medium | Plain-text exports (JSON/CSV) and QR codes contain secrets; only a `confirm()` warns. No encrypted export option. | `src/js/app.js` `exportEntries`, `openQr` |
| Medium | Copied codes stay in the clipboard; nothing clears them. | `src/js/app.js` `copy` |
| Low | Sheets are fetched with browser cookies (`credentials: 'include'`), so a malicious sheet link could read data the user's Google session can see, limited to the exported CSV of that sheet. | `src/js/sources.js` `analyzeUrl` |
| Low | Auto-lock uses `setTimeout`; background tabs are throttled so locking can be late. | `src/js/app.js` `resetLockTimer` |
| Medium | Fill injects into the active tab; guarded by user click, exact host/subdomain match re-checked at fill time, no fill on mismatch. Iframes and multi-step logins are not filled. | `src/js/popup.js` |
| Medium | "Remember until the browser closes" keeps the data key in `storage.session`; anyone using the unlocked browser can open the vault until it closes or Lock is pressed. Off by default. | `src/js/vault.js` |
| Low | Recovery key gives full access; it is shown once and must be stored safely by the user. Recovery uses PBKDF2 100k (key has 160 random bits). | `src/js/vault.js` |
| Low | No unlock attempt throttling (offline brute force is bounded by PBKDF2 cost anyway). | `src/js/vault.js` `Vault.unlock` |
| Low | Settings (`autoLockMin`) stored unencrypted. Not sensitive. | `src/js/app.js` settings handlers |
| Info | Remote data is untrusted; rendering escapes it with `esc()` and uses `textContent`. Keep this when editing. | `src/js/app.js` `cardHtml`, `renderSources` |

No secrets, debug flags or exposed endpoints exist in the repo.
