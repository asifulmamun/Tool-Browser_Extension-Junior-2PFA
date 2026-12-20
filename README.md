<p align="center"><img src="docs/assets/logo.png" alt="Junior 2PFA logo" width="300"></p>

# Junior 2PFA — password and 2FA vault extension

By **Al Mamun (asifulmamun)** · [asifulmamun.info.bd](https://asifulmamun.info.bd/tools?slug=junior-2pfa) · open source (MIT)

A lightweight, local-first **password and 2FA (TOTP/HOTP) vault**. Two sections, one
encrypted vault: **Passwords** and **2FA codes**. Click the toolbar icon on any website to
unlock with your master password and copy or fill that site's password or 2FA code; open the
full-tab dashboard to manage everything. There is no background script, so it uses no
memory or CPU until you open it.

## Screenshots

<!--
Add real screenshots to docs/screenshots/ with these names, then remove this comment line and the closing one:

| Dashboard (2FA codes) | Site popup with Fill |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Popup](docs/screenshots/popup.png) |
| **Password editor and generator** | **Live sources: Google Sheet and JSON with headers** |
| ![Passwords](docs/screenshots/passwords.png) | ![Sources](docs/screenshots/sources.png) |
-->

A 1-minute feature video is linked from the project page:
<https://asifulmamun.info.bd/tools?slug=junior-2pfa>.

## Quick start (build it yourself)

```sh
pnpm install          # Node.js 22.2+ and pnpm 10 required
pnpm build:chrome     # or build:edge, build:firefox, build:safari, build:all
```

Then open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**
and select `dist/chrome/`. Click the toolbar icon, then **Dashboard** to set up your vault.

## Features

**Light on resources** ([policy](docs/resource-policy.md)). There is no background script and
no content script. Code runs only while the popup or the dashboard is open; codes tick once a
second only while visible and unlocked, and nothing is fetched in the background.

**Light and dark theme.** A theme button on the dashboard, popup and guide switches between
Auto (follows your system), Light and Dark. The choice is remembered for all pages.

**Toolbar popup (per site).** Click the icon on a login page, enter the master password, and
pick **Password** or **2FA code**. Entries saved for that site are listed: copy the username,
password or code, or press **Fill** to put it into the page. Fill works only when the saved
website matches the open site (protection against look-alike sites); otherwise copy and paste.
Search finds any other entry. On each click it looks in the local vault, local sources and
your live sources (Google Sheet, JSON/API), fetching the live ones right then.
Tick **Remember until the browser closes** to skip the master password in the popup and the
dashboard until you quit the browser or press Lock; without it, the password is asked every time.
Nothing is injected into websites and nothing pops up by itself; the extension runs only when
you click its icon or open the dashboard.

**Passwords section.** Title, website (used for site matching), username, password, notes.
Built-in generator (length, symbols, digits, capitals). Copy, show/hide, open site, edit,
delete. Imports Chrome/Edge/Firefox and Bitwarden-style CSV (`name,url,username,password,note`)
as well as the templates. Same local vault, local sources, live sources, sealing, import and
export as 2FA codes.

**2FA generator.** Type (TOTP/HOTP), secret with a random-secret button, account, issuer, counter,
algorithm (SHA1/256/512), digits (6/7/8), period, domain and notes. Live `otpauth://` URI
(paste one to fill the form), QR code with size slider and PNG download, live code preview.

**Local data (encrypted, on this computer).**
- *Local vault*: your main list. New entries, imports and "Save to vault" land here.
- *Local sources*: an import can also become its own named source (named after the file).
  Use **Merge into vault** to fold it into the vault later (duplicates are dropped).
- Everything local is encrypted with your master password (PBKDF2-SHA256, 600,000 rounds,
  AES-256-GCM) and auto-locks after inactivity (default 5 minutes) or when the tab closes.
- Forgot the master password? A recovery key, given once when the vault is created, lets you
  set a new one. "Start over" on the unlock screen empties the vault if you have no key.

**Live sources (Add a source).**
- A Google Sheet (read through Google's CSV export) or an https link to a JSON file.
- Always fetched fresh from the sheet or link when you open it, press **Refresh**, come back
  to the tab, or reload the dashboard. Live data is never saved on this computer; edit it in
  the sheet or JSON file and the dashboard shows the change.
- They must use the template formats: the sheet's header row uses the template columns, the
  JSON uses the template's `format` and `entries` fields. Direct CSV/Excel links are not used
  as live sources; import those files instead.
- JSON links can be any https URL or API endpoint (no `.json` ending needed), called with
  **GET or POST**, optional **custom headers** (for example `Authorization: Bearer …`) and, for
  POST, a request body. The answer must be JSON in the template format. Add them when adding the source or later with the
  edit (✎) button; they are stored encrypted in the vault.
- Read-only. "Save to vault" copies an entry into the local vault.
- **Sealed secrets:** Export can seal every secret with a passphrase (AES-256-GCM, PBKDF2), and
  "Seal a secret" seals one at a time. A sealed sheet or JSON shows no usable secret; give the
  passphrase when adding the source (or importing the file) and the codes work as usual.
- **Private Google Sheet (recommended):** keep the sheet unshared, add the bundled Apps Script
  (`src/templates/apps-script.gs`, also under "Download Apps Script"), and call it with a secret
  access key. See [Private Google Sheet setup](#private-google-sheet-setup).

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

## Permissions

| Permission | Why |
|---|---|
| `storage` | Keep the encrypted vault and settings in the browser. |
| `activeTab` | After you click the icon, read the current tab's address to show its saved entries, and allow filling it. |
| `scripting` | When you press **Fill**, insert the chosen username, password or code into that tab. Never automatic. |
| Optional host access | Asked per site when you add a live source; used only when you open or refresh it. |

Privacy: [PRIVACY.md](PRIVACY.md) (nothing is collected). Store checklist:
[docs/store-submission.md](docs/store-submission.md).

## Build

Requires Node.js 22.2+ and pnpm 10.

```sh
pnpm install
pnpm build:chrome     # dist/chrome/   + dist/junior-2pfa-chrome-v<version>.zip
pnpm build:edge       # dist/edge/     + dist/junior-2pfa-edge-v<version>.zip
pnpm build:firefox    # dist/firefox/  + dist/junior-2pfa-firefox-v<version>.zip
pnpm build:safari     # dist/safari/   + dist/junior-2pfa-safari-v<version>.zip
pnpm build:all        # all of the above
pnpm test             # 19 tests: OTP RFC vectors, QR, import/export, xlsx, vault crypto, builds for all browsers
pnpm css:watch        # rebuild Tailwind while editing src/
```

Tailwind CSS v4 is installed locally as a dev dependency and compiled into
`styles/tailwind.css`; no CDN is used. The extension loads no remote code.

## Releases (download zips)

Every version has ready-made zips for Chrome, Edge, Firefox and Safari on the
[GitHub Releases](../../releases) page. They are built by GitHub Actions; build output is never committed.

| Workflow | Runs when | What it does |
|---|---|---|
| `.github/workflows/ci.yml` | every pull request, or by hand (Actions → CI → Run workflow) | `pnpm test` and `pnpm build:all` |
| `.github/workflows/release.yml` | a tag `v*` is pushed (or run by hand with a tag) | checks the tag matches `package.json`, tests, builds, attaches the four zips to a GitHub Release |

### First release (maintainers)

1. Put the source in a new, empty GitHub repository:

   ```bash
   git init -b main
   git add .
   git commit -m "feat: initial release of Junior 2PFA"
   git remote add origin https://github.com/<your-username>/junior-2pfa.git
   git push -u origin main
   ```

   Pushing to `main` runs nothing. Builds and releases happen only for version tags.

2. Tag the version that is already in `package.json` (1.0.0):

   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```

3. When the **Release** workflow finishes, the **Releases** page has
   `junior-2pfa-chrome-v1.0.0.zip`, `-edge-`, `-firefox-` and `-safari-`, with install steps.

### About version tags

A tag is a name such as `v1.0.1` fixed to one commit. Pushing a tag that starts with `v` is the only thing
that builds and publishes a release; pushing commits to `main` does not. The tag must be `v` + the
`version` in `package.json`, and each version is released once.

| Tag | package.json version | Release type | manifest `version` (`version_name` in Chrome/Edge) |
|---|---|---|---|
| `v1.0.0` | `1.0.0` | normal | `1.0.0` |
| `v1.0.1` | `1.0.1` | normal | `1.0.1` |
| `v1.0.0-1` | `1.0.0-1` | pre-release | `1.0.0.1` (`1.0.0-1`) |
| `v1.0.0-lts` | `1.0.0-lts` | pre-release | `1.0.0` (`1.0.0-lts`) |
| `v2.0.0-beta.2` | `2.0.0-beta.2` | pre-release | `2.0.0.2` (`2.0.0-beta.2`) |

Browsers accept only numbers in a manifest version, so `scripts/version.mjs` turns a label like `-lts`
into a plain number version and keeps the full label as `version_name` for Chrome and Edge. A tag with a
`-` is published on GitHub as a pre-release. Useful commands:

```bash
git tag                                  # list tags
npm version patch                        # 1.0.0 -> 1.0.1, commit + tag v1.0.1
npm version 1.0.0-lts                    # any exact version, for example an LTS label
npm version prerelease --preid=beta      # 1.0.1 -> 1.0.2-beta.0, then 1.0.2-beta.1 ...
git push --follow-tags                   # push the commit and its tag: this starts the release
git tag -d v1.0.1 && git push origin :refs/tags/v1.0.1   # remove a wrong tag (local and on GitHub)
```

### Every later version

```bash
npm version patch        # or minor / major: updates package.json, commits and creates the tag
git push --follow-tags   # GitHub Actions builds and publishes the release
```

Commit all changes first: `npm version` stops on a dirty working tree. The manifest version comes from
`package.json`, so the zips and the stores always match the tag.

### If the release fails

- **Test "there is no background script" fails:** an old `src/background.js` is still in the repository
  from an earlier version. Remove it: `git rm src/background.js`, commit, and tag again.

- **Permission or 403 error in the release step:** Settings → Actions → General → Workflow permissions →
  **Read and write permissions** → Save. Then Actions → Release → **Run workflow**, enter the tag (for example `v1.0.0`).
- **"Tag does not match package.json":** the tag and the version differ. Create tags with `npm version`, not by hand.

## Load / publish

| Browser | Developer mode | Store upload |
|---|---|---|
| Chrome | `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome` | Chrome Web Store: upload `junior-2pfa-chrome-*.zip` |
| Edge | `edge://extensions` → Developer mode → Load unpacked → `dist/edge` | Edge Add-ons: upload `junior-2pfa-edge-*.zip` |
| Firefox | `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `dist/firefox/manifest.json` | addons.mozilla.org: upload `junior-2pfa-firefox-*.zip` (change the gecko id in `scripts/build.mjs` first) |
| Safari | On a Mac with Xcode: `xcrun safari-web-extension-converter dist/safari --app-name "Junior 2PFA"`, then build/run the Xcode project and enable it in Safari → Settings → Extensions | App Store Connect via that Xcode project |

## Storage and security notes

- A browser extension cannot write a JSON file anywhere it likes on your disk. The
  vault lives in the extension's local storage for your browser profile; use
  **Export JSON** to keep a file copy and **Import** to load one.
- The vault is encrypted with your master password. When you create it you get a
  **recovery key** (shown once; Copy or Download .txt). If you forget the password, use
  "Forgot password?" on the unlock screen with that key to set a new one. Settings can make a
  new recovery key (the old one stops working). Without the key, "Start over" empties the vault
  so you can import a backup; live Google Sheet/JSON data is not affected, only their links need
  adding again.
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

## Private Google Sheet setup

The sheet is never shared. A small Apps Script in it answers only when the request carries your
access key, and the secrets inside are sealed with your passphrase. The same steps, with pictures,
are in the extension: **Import › Use it as a live source › Open the setup guide** (`guide.html`).

1. **Seal and export:** Export › tick sources › *Seal secrets with a passphrase* › CSV.
2. **Sheet:** Google Drive › New › File upload › open with Google Sheets. Rename the tab to `Codes`.
   Sharing stays *Restricted*. Split mode: add an `id` column, move `issuer, label, domain, notes`
   into a tab `Details` with the same ids (or another spreadsheet: script property `DETAILS_SHEET_ID`).
3. **Script:** Extensions › Apps Script › paste `junior-2pfa-apps-script.gs` › Save.
4. **Access key:** run `setupKey`, authorize, copy the key from the Execution log. Run again to rotate.
5. **Deploy:** Deploy › New deployment › Web app › Execute as *Me* › Who has access *Anyone* ›
   copy the `/exec` URL. Without the key it only returns `{"error":"unauthorized"}`.
6. **Add source:** paste the URL, enter the passphrase, Request options › POST, body
   `{"key": "<access key>"}`.
7. **Use:** open the source; edit the sheet and press Refresh to see changes.

## Contributing

Junior 2PFA is open source and contributions are welcome: bug reports, ideas,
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

## Author

Developed and maintained by **Al Mamun (asifulmamun)** — https://asifulmamun.info.bd/tools?slug=junior-2pfa

Junior 2PFA is open source under the MIT license. You are welcome to use, fork and
contribute; please keep the copyright notice and credit.

## Third-party

`.claude/skills/unslop/` is the "unslop" design skill by Damir Sokolovsky
([@heydamir](https://x.com/heydamir), https://github.com/heydamir/unslop), CC BY 4.0,
copied unchanged with its LICENSE. It is an agent design guide only and is not part of the
extension builds.

## License

[MIT](LICENSE): free to use, change and share, including in store builds, as long as the
copyright notice stays. Contributions are accepted under the same license. The OTP, QR and ZIP code is written for this project. The idea and form fields
follow Stefan Sundin's 2FA QR code generator (GPL-3.0), but no code from it is used.
