@AGENTS.md

## Claude-specific notes
- Resource use comes first: follow `docs/resource-policy.md` (no background work, ever).
- Load the matching skill in `.claude/skills/` before editing (e.g. `otp-qr` before touching `src/js/qr.js`).
- After any change: run `pnpm test`, add a log entry in `docs/log/`, update `docs/tasks/index.md`.
- There is no browser in most agent sandboxes; say so instead of claiming UI was verified.
