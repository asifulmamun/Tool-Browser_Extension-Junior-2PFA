---
name: project-safety
description: Use before any change in this repo. Hard rules and a pre-change checklist for the Junior 2FA Pass Local Vault extension.
---
# Project safety

## Rules
- No `git commit`/`git push`, no installs, no watchers/servers (see AGENTS.md).
- Build output (`dist/`, zips, `src/styles/tailwind.css`, `node_modules/`) stays git-ignored.
- Ship only `scripts/build.mjs` `FILES`; never docs or `.claude/` in a build.
- Secrets: never write them to `console`, `settings`, or anything outside `Vault.save()`.
- Untrusted text (remote sources, imports): render via `esc()` or `textContent` only.
- Permissions: keep fixed permissions to `storage`; new hosts go in `optional_host_permissions`
  and are requested inside a click handler before any `await` (`src/js/sources.js` `requestAccess`).
- No remote code: MV3 forbids it; vendor any library locally with its license.

- Resource use: no background work ever (see `docs/resource-policy.md`). New timers/listeners only inside the dashboard, stopped when hidden/locked.

## Pre-change checklist
1. Read the relevant doc in `docs/` and skill.
2. Change the smallest module possible; keep pure logic out of `app.js`.
3. `pnpm test` passes; add tests for new pure logic.
4. `pnpm build:all` succeeds if manifest/build code changed.
5. Log the work in `docs/log/`, update tasks.
