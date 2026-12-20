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

## CSV export (`toCsv`)
Columns: `type,issuer,label,secret,algorithm,digits,period,counter,domain,notes,uri`, UTF-8 with BOM, CRLF.
