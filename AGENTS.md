# AGENTS.md — Junior 2FA Pass Local Vault

Local-first 2FA (TOTP/HOTP) manager browser extension (Manifest V3). Toolbar click opens a
full-tab dashboard and a per-site popup (copy/fill password or 2FA code); nothing runs in the
background (no background script). Passwords + 2FA sections, generator + QR, encrypted local vault,
read-only remote sources (Google Sheets, JSON/CSV links), import/export.

## Stack
- Vanilla JS ES modules (no framework, no bundler) in `src/js/`
- Tailwind CSS 4.3.5 compiled locally (`@tailwindcss/cli`), never a CDN
- pnpm 10.28.0, Node >= 22.2, tests with `node:test`
- Targets: Chrome, Edge, Firefox 128+, Safari 17+ (Xcode converter)
- No backend, no database, no runtime dependencies, no remote code

## Hard rules
1. Never `git commit` / `git push`; print a commit message instead (see `.claude/skills/commit`).
2. Never start watchers or servers (`pnpm css:watch`, etc.); the user runs them.
3. Never install packages; give the exact `pnpm add -D …` command to the user.
4. Build output is never tracked by git: `dist/`, `*.zip`, `*.crx`, `*.xpi`,
   `src/styles/tailwind.css`, `node_modules/` stay in `.gitignore`.
5. Agentic files (`AGENTS.md`, `CLAUDE.md`, `docs/`, `.claude/`) never go into `dist/` builds;
   only the files listed in `scripts/build.mjs` `FILES` are shipped.
6. Security: no remote scripts, no new fixed permissions, host access only via optional
   permissions; escape all remote/imported text (`esc()` / `textContent` in `src/js/app.js`);
   never log or persist secrets outside the encrypted vault.
7. Ground changes in real code; record bugs as tasks in `docs/tasks/`.
8. **Resource use:** the extension never runs in the background. It works only while the user has
   the popup or dashboard open and is using it (opening it, viewing or copying codes, refreshing a
   source, pressing Fill).
   No timers, polling, alarms or fetches otherwise. Read and follow
   [docs/resource-policy.md](docs/resource-policy.md) for every change.

## Key commands
| Command | What |
|---|---|
| `pnpm install` | install dev deps (Tailwind) |
| `pnpm test` | run all tests (`tests/*.test.mjs`) |
| `pnpm css` | compile Tailwind once |
| `pnpm build:chrome` / `build:edge` / `build:firefox` / `build:safari` / `build:all` | build `dist/<target>/` + zip |
| `python3 scripts/make-icons.py src/icons` | regenerate icons |

Allowed for agents: `pnpm test`, `pnpm css`, `pnpm build:*` (writes only to `dist/`).

## Docs
- [docs/index.md](docs/index.md) — map of all docs
- [docs/project-analysis.md](docs/project-analysis.md) — risks and tech debt
- [docs/architecture.md](docs/architecture.md) — modules, flow, storage, permissions
- [docs/design-system.md](docs/design-system.md) — UI tokens and component classes
- [docs/data-format.md](docs/data-format.md) — entry/import/export formats
- [docs/build-release.md](docs/build-release.md) — per-browser builds and stores
- [docs/store-submission.md](docs/store-submission.md) — store policy, permissions, privacy ([PRIVACY.md](PRIVACY.md))

## Skills (`.claude/skills/`)
project-safety · frontend · design-system · unslop (third-party, CC BY 4.0) · otp-qr · vault-crypto · remote-sources ·
import-export · build-release · run-local · testing · task-log-manage · commit

## Tracking
- Tasks: [docs/tasks/index.md](docs/tasks/index.md)
- Log: [docs/log/index.md](docs/log/index.md)
