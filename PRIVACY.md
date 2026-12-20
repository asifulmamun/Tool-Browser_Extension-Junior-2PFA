# Privacy policy — Junior 2FA Pass Local Vault

_Last updated: 2026-12-20_

Junior 2FA Pass Local Vault is an open-source browser extension by Al Mamun (asifulmamun).
It stores passwords and two-factor (TOTP/HOTP) secrets for you, on your own computer.

## What the extension collects
Nothing. The developer runs no server and receives no data. There is no analytics, tracking,
advertising or telemetry.

## What is stored, and where
- Your vault (passwords, 2FA secrets, notes, local sources, and the links, headers and
  passphrases of live sources you add) is stored only in this browser's extension storage,
  encrypted with your master password (PBKDF2-SHA256 + AES-256-GCM).
- The master password and the recovery key are never stored or sent anywhere.
- If you tick "Remember until the browser closes", the vault's data key is kept in the browser's
  session memory (`storage.session`) until you close the browser or press Lock. It is not written
  to disk and is not available to websites.
- Data from live sources (Google Sheet, JSON or API links you add) is fetched when you open it
  and kept in memory only; it is never written to disk.

## Network requests
The extension only contacts addresses you add yourself as live sources (for example a Google
Sheet, Google Apps Script web app or your own server), and only when you open or refresh that
source. Requests go directly from your browser to that address. Access to each site is asked for
when you add it, and removed when you remove the last source for it.

## Page access
When you click the toolbar icon, the extension reads the address of the current tab to show the
entries saved for that site. When you press **Fill**, it inserts the chosen username, password or
code into that page. It never reads page content and never runs on pages by itself.

## Your choices
You can export, import or delete all data at any time (Settings › Delete all data, or remove the
extension). Exported files contain secrets in plain text unless you choose to seal them.

## Contact
Al Mamun (asifulmamun) — https://asifulmamun.info.bd/tools?slug=junior-2fa-pass-local-vault
