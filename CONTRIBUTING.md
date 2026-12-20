# Contributing to Junior 2FA Pass Local Vault

Thanks for helping. Bug reports, ideas and pull requests are all welcome.

## Ground rules
- Be kind and constructive (see [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)).
- Security problems go to [SECURITY.md](SECURITY.md), not a public issue.
- By opening a pull request you agree your contribution is licensed under the MIT license in [LICENSE](LICENSE).

## Set up
```sh
pnpm install
pnpm test
pnpm build:chrome     # then load dist/chrome/ unpacked in chrome://extensions
```
Node.js 22.2+ and pnpm 10 are required. See [README.md](README.md) for all build targets.

## Making a change
1. Fork the repo and create a branch: `feat/short-name` or `fix/short-name`.
2. Keep pure logic in `src/js/*.js` modules without DOM access, and add a test in `tests/` for it.
3. UI changes use the existing classes in `src/styles/input.css` ([docs/design-system.md](docs/design-system.md)).
4. Run `pnpm test` and `pnpm build:all` before you push.
5. Never commit build output: `dist/`, `*.zip`, `src/styles/tailwind.css` and `node_modules/` are git-ignored.
6. Open a pull request describing what changed, why, and how you tested it (which browsers).

## Project rules that protect users
- No background work: the extension runs only while the popup or dashboard is open and in use.
- Fill only on a user click, and only when the saved website matches the open site.
  See [docs/resource-policy.md](docs/resource-policy.md); pull requests that add background
  timers, polling or fetches are not accepted.
- No remote code, CDNs or analytics. Everything ships inside the extension.
- No new fixed permissions. Site access stays optional and is asked for per site.
- Secrets never leave the encrypted vault except when the user exports them.
- Escape all imported or remote text before rendering.

## Commit messages
```
<type>: <short title>     (feat|fix|docs|chore|refactor|test)

- Target: ...
- Done: ...
- Stuck: ...
- Tests: ...
```

## Good first tasks
Open tasks with context are listed in [docs/tasks/index.md](docs/tasks/index.md).
