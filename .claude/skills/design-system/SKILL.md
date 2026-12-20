---
name: design-system
description: Use when adding or restyling UI. Build only with existing Tailwind classes and the component classes in src/styles/input.css.
---
# Design system

Read `docs/design-system.md` first. For a redesign or polish pass, follow `.claude/skills/unslop/SKILL.md`.
- Buttons: `.btn`, `.btn-primary` (one per area), `.btn-danger` (destructive only).
- Fields: `.input` + `.label`; errors `.is-invalid` + rose text `text-sm text-rose-600`.
- Surfaces: `.card`; pills `.badge`; sidebar rows `.src-item`/`.active`.
- Colors: neutral (graphite) chrome, teal accent used rarely, red danger, amber security warnings. Always add the `dark:` pair.
- New component class → add it under `@layer components` in `src/styles/input.css`, then `pnpm css`.
- Classes built in JS strings must appear literally in `src/js` (Tailwind scans `@source "../js"`).
- Don't add fonts, icon libraries or CDN CSS.
