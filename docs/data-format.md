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

## Password entry
`{ kind: "password", id, title, url, username, password, notes }`. CSV/Excel columns: `kind, title, url, username,
password, notes` (`PW_COLS`). Imports also accept browser exports (`name,url,username,password,note`) and
Bitwarden-style `login_uri, login_username, login_password`. A row with a password and no OTP secret is a password.
JSON exports may mix both kinds. Sealing applies to `password` the same way as to `secret`.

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
- JSON/API links: any https URL, method GET or POST (`source.method`), optional POST body (`source.body`, JSON gets `Content-Type: application/json`), `Accept: application/json` by default; may carry custom headers (`source.headers = [[name, value]]`, stored in the encrypted vault, edited with ✎). Browser-controlled headers (Cookie, Host, Origin, Sec-*, …) are refused. Google Apps Script web app links (`script.google.com`) are treated as JSON links.
- Direct `.csv/.tsv/.txt/.xls(x)` links are rejected; import those files locally.
- A sheet can be private (browser signed in to Google) or shared as "Anyone with the link" (anyone with the link can read the secrets).

## Sealed secrets (`src/js/seal.js`)
`sealed1.<salt>.<iv>.<ciphertext>` (base64url). Key = PBKDF2-SHA256(passphrase, salt, 200,000) → AES-256-GCM
over the cleaned Base32 secret. Export seals a batch with one salt and leaves the `uri` column empty.
`normalizeEntry` accepts sealed values; `unsealEntries(entries, passphrase)` restores them (live sources use
`source.passphrase`, imports prompt).

## Apps Script bridge (`src/templates/apps-script.gs`)
Web app returning `{format:"2fa-vault", version:1, entries}` from tab `Codes` (joined by `id` with tab
`Details` or spreadsheet `DETAILS_SHEET_ID`) only when `key` (POST JSON body, form or query) matches the
script property `ACCESS_KEY` (set by `setupKey`). Otherwise `{"error":"unauthorized"}`.

## Excel (`src/js/xlsx.js`)
`writeXlsx(toRows(entries))` writes one sheet with the same columns as CSV (inline strings, stored zip).
`readXlsx` reads the first sheet (shared or inline strings, stored or deflated parts, sparse cells) and
`parseRows` maps it like CSV. Needs `DecompressionStream` (Chrome 80+, Firefox 113+, Safari 16.4+).

## Templates
`DEMO_ENTRIES` in `src/js/entries.js` (3 rows: TOTP, TOTP SHA256/8 digits/60 s, HOTP) is exported as
`junior-2fa-pass-template.json|csv|xlsx` from the Import dialog and the sidebar.

## CSV export (`toCsv`)
Columns: `type,issuer,label,secret,algorithm,digits,period,counter,domain,notes,uri`, UTF-8 with BOM, CRLF.
