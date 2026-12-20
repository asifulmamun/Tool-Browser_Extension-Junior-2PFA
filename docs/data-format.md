# Data format

## Entry (vault and JSON export) — `src/js/entries.js`
| Field | Type | Default | Notes |
|---|---|---|---|
| `id` | string | random UUID | vault only; remote entries get `<sourceId>:<index>` |
| `type` | `"totp"` \| `"hotp"` | `totp` | |
| `issuer` | string | `""` | |
| `label` | string | `""` | account name |
| `secret` | Base32 string | required | cleaned: uppercase, no spaces/dashes/padding, >= 8 chars |
| `algorithm` | `SHA1` \| `SHA256` \| `SHA512` | `SHA1` | |
| `digits` | 6-10 | 6 | UI offers 6/7/8 |
| `period` | seconds | 30 | TOTP |
| `counter` | integer | 0 | HOTP |
| `domain`, `notes` | string | `""` | for search; not part of otpauth |

Export wrapper: `{ "format": "2fa-vault", "version": 1, "exportedAt": ISO, "entries": [...] }` (`toExportJson`).

## Accepted imports (`parseAny`)
- This format, a plain array, or a single object.
- 2FAS plain backup (`services[]` with `otp{}`), Aegis plain backup (`db.entries[]` with `info{}`). Encrypted Aegis backups are rejected with a message.
- Objects with a `uri`/`otpauth`/`url` field holding an `otpauth://` URI.
- CSV/TSV/semicolon with a header row (aliases below) or a column of otpauth URIs.
- Text with one `otpauth://` URI per line.

Header aliases (case/space/underscore-insensitive): issuer `issuer|service|provider|name`;
label `label|account|username|user|email|login`; secret `secret|secretkey|key|seed|totpsecret|totp`;
type `tokentype|type|otptype|kind`; algorithm `algorithm|algo|hash`; digits `digits|length`;
period `period|interval|step`; domain `domain|website|site|url`; notes `notes|note|comment`.

## Live sources (`parseRemote`)
Stricter than imports, so a shared sheet or file always matches the templates:
- Google Sheet: read through Google's CSV export; the header row must use the template columns
  (`type, issuer, label, secret, algorithm, digits, period, counter, domain, notes, uri`), at least `secret` or `uri`.
- JSON link: must be `{ "format": "2fa-vault", "entries": [...] }` (Export or the JSON template).
- Direct `.csv/.tsv/.txt/.xls(x)` links are rejected; import those files locally.
- A sheet can be private (browser signed in to Google) or shared as "Anyone with the link" (anyone with the link can read the secrets).

## Excel (`src/js/xlsx.js`)
`writeXlsx(toRows(entries))` writes one sheet with the same columns as CSV (inline strings, stored zip).
`readXlsx` reads the first sheet (shared or inline strings, stored or deflated parts, sparse cells) and
`parseRows` maps it like CSV. Needs `DecompressionStream` (Chrome 80+, Firefox 113+, Safari 16.4+).

## Templates
`DEMO_ENTRIES` in `src/js/entries.js` (3 rows: TOTP, TOTP SHA256/8 digits/60 s, HOTP) is exported as
`junior-2fa-template.json|csv|xlsx` from the Import dialog and the sidebar.

## CSV export (`toCsv`)
Columns: `type,issuer,label,secret,algorithm,digits,period,counter,domain,notes,uri`, UTF-8 with BOM, CRLF.
