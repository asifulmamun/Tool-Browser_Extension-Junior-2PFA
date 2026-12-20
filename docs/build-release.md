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

- `.github/workflows/ci.yml`: `pnpm test` and `pnpm build:all` on pull requests and by hand only; a push to `main` runs nothing.
- `.github/workflows/release.yml`: on a pushed tag `v*` (or run by hand with a tag), checks the tag equals
  `v` + `package.json` version, runs the tests, builds all four targets and attaches `dist/*.zip` to a GitHub Release
  with generated notes.
- Bump with `npm version patch|minor|major` (updates `package.json`, commits and tags), then `git push --follow-tags`.
  The manifest version comes from `package.json`, so the zips and the stores always match the tag.
- Pre-release tags (`v1.0.0-1`, `v1.0.0-lts`, `v2.0.0-beta.2`) are published as GitHub pre-releases.
  `scripts/version.mjs` maps the semver to a numeric manifest `version` and keeps the label as `version_name`
  for Chrome and Edge (Firefox and Safari use `version` only).

