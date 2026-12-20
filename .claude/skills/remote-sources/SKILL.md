---
name: remote-sources
description: Use when changing remote sources (Google Sheets, JSON/CSV links) in src/js/sources.js or the add-source UI.
---
# Remote sources

- `analyzeUrl(url)`: https only. Sheets (`docs.google.com/spreadsheets/d/<id>` or `/d/e/<pubId>`) → CSV export URL with `gid`; origins `docs.google.com` + `*.googleusercontent.com`; `credentials: 'include'`. Other links → own origin, `credentials: 'omit'`.
- Permission must be requested synchronously in the click/submit handler (`requestAccess` before any `await`).
- Live data is parsed strictly by `parseRemote` (template formats only, see docs/data-format.md); direct CSV/Excel links are rejected in `analyzeUrl`.
- Sealed secrets: `src/js/seal.js`; `loadSource` unseals with `source.passphrase`. Apps Script bridge: `src/templates/apps-script.gs`, guide `src/guide.html`.
- Custom headers: `parseHeaders`/`headersToText`; only for `type: url` (JSON), never for Sheets; stored inside the encrypted vault.
- `loadSource(src)` fetches, rejects HTML sign-in pages, parses with `parseAny`, marks entries `readOnly` with ids `<srcId>:<i>`.
- Sources are fetched only on open/Refresh, never on a timer.
- Remote entries are read-only; HOTP counter changes are session-only; "Save to vault" copies.
- Source list is stored inside the encrypted vault (links can be sensitive).
