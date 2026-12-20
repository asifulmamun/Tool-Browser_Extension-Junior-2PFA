# Junior 2FA Local — browser extension

A lightweight 2FA (TOTP/HOTP) manager. Clicking the toolbar icon opens a full-tab
dashboard. Nothing runs in the background: the background script only reacts to the
icon click and the browser unloads it when idle, so RAM/CPU use is close to zero
until you open the dashboard.

## Quick start (build it yourself)

```sh
pnpm install          # Node.js 22.2+ and pnpm 10 required
pnpm build:chrome     # or build:edge, build:firefox, build:safari, build:all
```

Then open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**
and select `dist/chrome/`. Click the toolbar icon to open the dashboard.

## Features

- **Generator** — type, secret (with a random-secret button), account, issuer,
  counter, algorithm (SHA1/256/512), digits (6/7/8), period, domain and notes.
  Live `otpauth://` URI (paste one to fill the form), QR code with size slider and
  PNG download, and a live code preview.
- **Encrypted local vault** — entries are saved one by one in the extension's own
  storage, encrypted with your master password (PBKDF2-SHA256, 600,000 rounds →
  AES-256-GCM). Auto-lock after inactivity (default 5 minutes) and on closing the tab.
- **Sources panel (left)** — local vault, "All loaded", and any number of remote
  sources: a Google Sheets link or an https link to JSON, CSV or a list of
  `otpauth://` URIs. The type is detected automatically. Remote sources are
  read-only and are fetched only when you click them (or press Refresh).
- **Dashboard** — search by issuer, account, domain or notes (`/` to focus),
  live codes with countdown bar (TOTP) or "Next code" (HOTP), click to copy,
  QR to re-add an entry to a phone, edit/delete, and "Save to vault" for remote entries.
- **Import / export** — JSON (this extension's format, plain 2FAS backups, plain Aegis
  backups, arrays of objects or otpauth URIs), CSV/TSV (Excel and Google Sheets),
  and text files with one `otpauth://` URI per line. Export the selected source as
  JSON or as CSV (UTF-8 with BOM so Excel opens it correctly).

## Build

Requires Node.js 22.2+ and pnpm 10.

```sh
pnpm install
pnpm build:chrome     # dist/chrome/   + dist/junior-2fa-local-chrome-v<version>.zip
pnpm build:edge       # dist/edge/     + dist/junior-2fa-local-edge-v<version>.zip
pnpm build:firefox    # dist/firefox/  + dist/junior-2fa-local-firefox-v<version>.zip
pnpm build:safari     # dist/safari/   + dist/junior-2fa-local-safari-v<version>.zip
pnpm build:all        # all of the above
pnpm test             # RFC 4226/6238 vectors, QR encoder, import/export, vault crypto
pnpm css:watch        # rebuild Tailwind while editing src/
```

Tailwind CSS v4 is installed locally as a dev dependency and compiled into
`styles/tailwind.css`; no CDN is used. The extension loads no remote code.

## Load / publish

| Browser | Developer mode | Store upload |
|---|---|---|
| Chrome | `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome` | Chrome Web Store: upload `junior-2fa-local-chrome-*.zip` |
| Edge | `edge://extensions` → Developer mode → Load unpacked → `dist/edge` | Edge Add-ons: upload `junior-2fa-local-edge-*.zip` |
| Firefox | `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `dist/firefox/manifest.json` | addons.mozilla.org: upload `junior-2fa-local-firefox-*.zip` (change the gecko id in `scripts/build.mjs` first) |
| Safari | On a Mac with Xcode: `xcrun safari-web-extension-converter dist/safari --app-name "Junior 2FA Local"`, then build/run the Xcode project and enable it in Safari → Settings → Extensions | App Store Connect via that Xcode project |

## Storage and security notes

- A browser extension cannot write a JSON file anywhere it likes on your disk. The
  vault lives in the extension's local storage for your browser profile; use
  **Export JSON** to keep a file copy and **Import** to load one.
- The vault is encrypted with your master password. If you forget it, the data cannot
  be recovered, so keep an exported backup in a safe place.
- Exported JSON/CSV files and QR codes contain secrets in plain text.
- Remote sources: anyone who can open the link can read every secret in it. Prefer a
  private Google Sheet shared only with you; the extension sends your browser's Google
  sign-in when reading a Sheet, so private sheets work if you are signed in. Only
  `https://` links are accepted, and host access is requested per site when you add a
  source (and removed when you delete the last source for that site).
- The extension's only fixed permission is `storage`.

## Data format

```json
{
  "format": "2fa-vault",
  "version": 1,
  "entries": [
    { "id": "…", "type": "totp", "issuer": "GitHub", "label": "you@example.com",
      "secret": "JBSWY3DPEHPK3PXP", "algorithm": "SHA1", "digits": 6, "period": 30,
      "counter": 0, "domain": "github.com", "notes": "" }
  ]
}
```

For a Google Sheet, use a header row. Recognised column names include
`issuer`/`service`/`name`, `label`/`account`/`username`/`email`, `secret`/`key`,
`type`, `algorithm`, `digits`, `period`, `counter`, `domain`/`website`, `notes`,
or a single `uri`/`otpauth` column.

## AI / Agent docs

- [AGENTS.md](AGENTS.md) — rules, commands and links for AI coding agents ([CLAUDE.md](CLAUDE.md) imports it).
- [docs/index.md](docs/index.md) — architecture, design system, data format, build/release, analysis.
- `.claude/skills/` — task-specific guides; tasks in [docs/tasks](docs/tasks/index.md), log in [docs/log](docs/log/index.md).
- Build output (`dist/`, zips, compiled CSS) is git-ignored and never contains these files.

## License

MIT. The OTP, QR and ZIP code is written for this project. The idea and form fields
follow Stefan Sundin's 2FA QR code generator (GPL-3.0), but no code from it is used.
