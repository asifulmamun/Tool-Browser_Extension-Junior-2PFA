# 2026-12-20 Agentic setup

**What was done:** analyzed the repo; added AGENTS.md, CLAUDE.md, docs (analysis, architecture, design system, data format, build/release), 12 skills in `.claude/skills/`, tasks T-001..T-010, this log; added an AI section to README; widened `.gitignore` so build output (dist, zips, crx/xpi, compiled CSS, Safari Xcode folder) is never tracked.
**Files changed:** `AGENTS.md`, `CLAUDE.md`, `.gitignore`, `README.md` (new section only), `docs/**`, `.claude/skills/**`. No application code changed.
**Result:** `pnpm test` 10/10 pass; `pnpm build:all` output unchanged (agentic files not shipped).
**Open issues:** see `docs/tasks/index.md` (browser smoke test and phone QR scan first).

**Update (same day):** extension renamed to "Junior 2FA Pass Local Vault" (manifest name, short name "Junior Vault", page title, zip names `junior-2fa-pass-local-vault-<target>-v<version>.zip`, Firefox id). The JSON export format id stays `2fa-vault` so existing backups keep importing.
