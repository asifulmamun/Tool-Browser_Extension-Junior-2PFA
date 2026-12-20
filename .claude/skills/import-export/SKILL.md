---
name: import-export
description: Use when adding import formats, changing export files, otpauth parsing/building or search (src/js/entries.js).
---
# Import / export

- Spec: `docs/data-format.md`.
- `normalizeEntry` is the single place that maps any object/URI to an entry; add aliases there via `pick(...)`.
- `parseAny(text)` detects JSON / otpauth lines / CSV and returns `{kind, entries, skipped}`.
- `buildOtpauth` follows Google's Key URI format; advanced params only when not default.
- Exports: `toExportJson` (format `2fa-vault` v1), `toCsv` (BOM + CRLF). Always warn the user before a plain-text export.
- Excel: `src/js/xlsx.js` (`writeXlsx`, `readXlsx`) + `toRows` / `parseRows`; same columns as CSV.
- Templates come from `DEMO_ENTRIES`; keep them valid for all three formats (tested).
- Export dialog: checkboxes per source (`exportSrc`), merged by `collectForExport` in app.js, unloaded live sources fetched first.
- Dedupe with `sameEntry` (secret + issuer + label).
- Add a case to `tests/data.test.mjs` for every new format.
