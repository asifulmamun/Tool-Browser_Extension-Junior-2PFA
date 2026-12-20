---
name: build-release
description: Use when changing manifests, build scripts, versions or packaging for Chrome, Edge, Firefox or Safari.
---
# Build and release

- See `docs/build-release.md`. Manifest is generated in `scripts/build.mjs` (`base` + `TARGETS[target]`); there is no manifest in `src/`.
- Shipped files: `FILES` array + `LICENSE`. Never add docs or `.claude/`.
- Version: bump `package.json` `version` only.
- Zips are made by `scripts/zip.mjs` (no `zip` binary needed).
- New browser target: add to `TARGETS`, add `build:<name>` in `package.json`, document it.
- Firefox: replace the placeholder gecko id before AMO upload. Safari: Xcode converter on macOS.
- Outputs stay git-ignored.
