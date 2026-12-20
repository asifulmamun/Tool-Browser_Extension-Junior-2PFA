# Build and release

Commands (from `package.json`): `pnpm build:chrome | build:edge | build:firefox | build:safari | build:all`.
Each runs `pnpm css` (Tailwind -> `src/styles/tailwind.css`) then `node scripts/build.mjs <target>`.

Output per target: `dist/<target>/` (load unpacked) and `dist/junior-2fa-local-<target>-v<version>.zip` (store upload, manifest at zip root).
Version comes from `package.json` `version`.

| Target | Manifest differences (`scripts/build.mjs` `TARGETS`) |
|---|---|
| chrome, edge | `background.service_worker`, `minimum_chrome_version: 116` |
| firefox | `background.scripts`, `browser_specific_settings.gecko` (id placeholder, min 128, `data_collection_permissions`) |
| safari | `background.service_worker`, `browser_specific_settings.safari.strict_min_version: 17.0` |

Files copied: `dashboard.html`, `background.js`, `js/`, `icons/`, `styles/tailwind.css`, `LICENSE`.
Agentic files (`docs/`, `.claude/`, `AGENTS.md`) are never copied into builds.

Safari: on macOS with Xcode run `xcrun safari-web-extension-converter dist/safari --app-name "Junior 2FA Local"`, then build the generated Xcode project.

Icons: `python3 scripts/make-icons.py src/icons` regenerates the PNGs.
