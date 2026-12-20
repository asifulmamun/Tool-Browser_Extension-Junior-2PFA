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

**Light on resources.** Nothing runs until you click the toolbar icon. The background script
only opens the dashboard tab and the browser unloads it right away. Codes tick once a second
only while the tab is visible and unlocked; hidden or closed tabs use no CPU, and nothing is
fetched in the background.

**Generator.** Type (TOTP/HOTP), secret with a random-secret button, account, issuer, counter,
algorithm (SHA1/256/512), digits (6/7/8), period, domain and notes. Live `otpauth://` URI
(paste one to fill the form), QR code with size slider and PNG download, live code preview.

**Local data (encrypted, on this computer).**
- *Local vault*: your main list. New entries, imports and "Save to vault" land here.
- *Local sources*: an import can also become its own named source (named after the file).
  Use **Merge into vault** to fold it into the vault later (duplicates are dropped).
- Everything local is encrypted with your master password (PBKDF2-SHA256, 600,000 rounds,
  AES-256-GCM) and auto-locks after inactivity (default 5 minutes) or when the tab closes.

**Live sources (Add a source).**
- A Google Sheet (read through Google's CSV export) or an https link to a JSON file.
- Always fetched fresh from the sheet or link when you open it, press **Refresh**, come back
  to the tab, or reload the dashboard. Live data is never saved on this computer; edit it in
  the sheet or JSON file and the dashboard shows the change.
- They must use the template formats: the sheet's header row uses the template columns, the
  JSON uses the template's `format` and `entries` fields. Direct CSV/Excel links are not used
  as live sources; import those files instead.
- Read-only. "Save to vault" copies an entry into the local vault.

**Dashboard.** Sources list on the left (All loaded, Local vault, local sources, live sources),
search by issuer, account, domain or notes (`/` to focus), live codes with a countdown line
(TOTP) or **Next code** (HOTP), click to copy, QR to re-add an entry to a phone, edit and delete.

**Import.** Pick JSON (this format, plain 2FAS and Aegis backups, otpauth URI lists),
CSV/TSV or Excel `.xlsx`, then save into the vault or as a new local source.

**Export.** Tick any mix of the local vault, local sources and live sources; they are merged
into one JSON, CSV or Excel file without duplicates.

**Templates.** JSON, CSV and Excel templates with demo rows (TOTP, TOTP with advanced options,
HOTP), in the Import dialog and at the bottom of the sidebar. Fill one in and import it, or put
it in Google Sheets / on a server and add it as a live source.

**Open source.** MIT licensed. Issues and pull requests are welcome, see [Contributing](#contributing).

## Build

Requires Node.js 22.2+ and pnpm 10.

```sh
pnpm install
pnpm build:chrome     # dist/chrome/   + dist/junior-2fa-local-chrome-v<version>.zip
pnpm build:edge       # dist/edge/     + dist/junior-2fa-local-edge-v<version>.zip
pnpm build:firefox    # dist/firefox/  + dist/junior-2fa-local-firefox-v<version>.zip
pnpm build:safari     # dist/safari/   + dist/junior-2fa-local-safari-v<version>.zip
pnpm build:all        # all of the above
pnpm test             # 19 tests: OTP RFC vectors, QR, import/export, xlsx, vault crypto, builds for all browsers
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

## Contributing

Junior 2FA Local is open source and contributions are welcome: bug reports, ideas,
translations and pull requests.

1. Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, rules and the commit format.
2. Pick something from [docs/tasks/index.md](docs/tasks/index.md) or open an issue first for bigger changes.
3. Fork, branch, run `pnpm test` and `pnpm build:all`, then open a pull request.

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report security problems privately as
described in [SECURITY.md](SECURITY.md), not in public issues.

## AI / Agent docs

- [AGENTS.md](AGENTS.md) — rules, commands and links for AI coding agents ([CLAUDE.md](CLAUDE.md) imports it).
- [docs/index.md](docs/index.md) — architecture, design system, data format, build/release, analysis.
- `.claude/skills/` — task-specific guides; tasks in [docs/tasks](docs/tasks/index.md), log in [docs/log](docs/log/index.md).
- Build output (`dist/`, zips, compiled CSS) is git-ignored and never contains these files.

## Third-party

`.claude/skills/unslop/` is the "unslop" design skill by Damir Sokolovsky
([@heydamir](https://x.com/heydamir), https://github.com/heydamir/unslop), CC BY 4.0,
copied unchanged with its LICENSE. It is an agent design guide only and is not part of the
extension builds.

## License

[MIT](LICENSE): free to use, change and share, including in store builds, as long as the
copyright notice stays. Contributions are accepted under the same license. The OTP, QR and ZIP code is written for this project. The idea and form fields
follow Stefan Sundin's 2FA QR code generator (GPL-3.0), but no code from it is used.
