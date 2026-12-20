# Build and release

Commands (from `package.json`): `pnpm build:chrome | build:edge | build:firefox | build:safari | build:all`.
Each runs `pnpm css` (Tailwind -> `src/styles/tailwind.css`) then `node scripts/build.mjs <target>`.

Output per target: `dist/<target>/` (load unpacked) and `dist/junior-2pfa-<target>-v<version>.zip` (store upload, manifest at zip root).
Version comes from `package.json` `version`.

| Target | Manifest differences (`scripts/build.mjs` `TARGETS`) |
|---|---|
| chrome, edge | `minimum_chrome_version: 116` |
| firefox | `browser_specific_settings.gecko` (id placeholder, min 128, `data_collection_permissions`) |
| safari | `browser_specific_settings.safari.strict_min_version: 17.0` |

All targets: no background, `action.default_popup: popup.html`, permissions `storage, activeTab, scripting`.

Files copied: `dashboard.html`, `popup.html`, `guide.html`, `js/`, `icons/`, `templates/`, `styles/tailwind.css`, `LICENSE`.
Agentic files (`docs/`, `.claude/`, `AGENTS.md`) are never copied into builds.

Safari: on macOS with Xcode run `xcrun safari-web-extension-converter dist/safari --app-name "Junior 2PFA"`, then build the generated Xcode project.

Icons: `python3 scripts/make-icons.py src/icons` regenerates the PNGs.

## GitHub releases

- `.github/workflows/ci.yml`: `pnpm test` and `pnpm build:all` on every push to `main` and every pull request.
- `.github/workflows/release.yml`: on a pushed tag `v*` (or run by hand with a tag), checks the tag equals
  `v` + `package.json` version, runs the tests, builds all four targets and attaches `dist/*.zip` to a GitHub Release
  with generated notes.
- Bump with `npm version patch|minor|major` (updates `package.json`, commits and tags), then `git push --follow-tags`.
  The manifest version comes from `package.json`, so the zips and the stores always match the tag.

