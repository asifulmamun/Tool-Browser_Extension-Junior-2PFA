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
- The manifest version comes from `package.json`, so the zips and the stores always match the tag.
  Zip names keep the full version: `junior-2pfa-<browser>-v<version>.zip`.

### Version tags

| Tag | package.json version | Release type | manifest `version` (`version_name` in Chrome/Edge) |
|---|---|---|---|
| `v1.0.0` | `1.0.0` | normal | `1.0.0` |
| `v1.0.1` | `1.0.1` | normal | `1.0.1` |
| `v1.0.0-1` | `1.0.0-1` | pre-release | `1.0.0.1` (`1.0.0-1`) |
| `v1.0.0-lts` | `1.0.0-lts` | pre-release | `1.0.0` (`1.0.0-lts`) |
| `v2.0.0-beta.2` | `2.0.0-beta.2` | pre-release | `2.0.0.2` (`2.0.0-beta.2`) |

`scripts/version.mjs` makes the numeric manifest `version`; the 4th number is the last numeric piece of the label.
Each number must be 65535 or less. Firefox and Safari get `version` only.

```sh
npm version patch                        # or minor / major: bumps package.json, commits and tags
npm version 1.0.0-lts                    # any exact version, for example an LTS label
npm version prerelease --preid=beta      # 1.0.1 -> 1.0.2-beta.0, then 1.0.2-beta.1 ...
git push --follow-tags                   # push the commit and its tag: this starts the release
git tag -d v1.0.1 && git push origin :refs/tags/v1.0.1   # remove a wrong tag (local and on GitHub)
```

### If the release fails

- **Test "there is no background script" fails:** an old `src/background.js` is still in the repository.
  Remove it: `git rm src/background.js`, commit, and tag again.
- **Permission or 403 error in the release step:** Settings → Actions → General → Workflow permissions →
  **Read and write permissions** → Save, then run the Release workflow by hand with the tag.
- **"Tag does not match package.json":** create tags with `npm version`, not by hand.

