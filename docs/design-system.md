# Design system (extracted from existing UI)

Source of truth: `src/styles/input.css` (component classes) and `src/dashboard.html` (layout).
Tailwind 4 defaults are used; there are no custom theme tokens.

Direction (unslop polish pass, see `.claude/skills/unslop/`): exact, quiet, trustworthy.
Graphite neutrals for all chrome, one teal accent, the live codes are the one bright element.

## Colors (Tailwind palette)
| Role | Light | Dark |
|---|---|---|
| Page background | `bg-neutral-50` | `dark:bg-neutral-950` |
| Surface / card | `bg-white`, hairline `border-black/8` | `dark:bg-neutral-900`, `dark:border-white/8` |
| Sidebar | `bg-neutral-100/60` | `dark:bg-neutral-900/40` |
| Text primary / muted | `text-neutral-900` / `text-neutral-500` | `dark:text-neutral-100` / `dark:text-neutral-400` |
| Primary button | `bg-neutral-900` + white text | `dark:bg-neutral-100` + dark text |
| Accent (codes, links, focus, countdown) | `teal-700` text, `teal-600` fills | `dark:text-teal-300`, `teal-400` fills |
| Danger / errors / expiring bar | `red-600`, `red-500` | same |
| Warnings (security notes) | `text-amber-700` | `dark:text-amber-400` |
| Icon brand color | `#4F46E5` (indigo, `scripts/make-icons.py`; not yet aligned with teal) | — |

## Typography
- System sans (Tailwind default), `antialiased`. Weights 400/500, 600 only for headings.
- Sentence case everywhere; no uppercase tracked labels.
- Headings: app title `text-lg font-semibold`, view title `text-xl font-semibold`.
- Labels: `.label` = `text-xs font-medium` muted.
- OTP codes: `font-mono text-3xl font-medium tabular-nums tracking-wider`, grouped 3+3 or 4+4.
- Meta (period, counter): `.badge` = mono 11px muted, tabular.

## Spacing, radius, shadow
- 4px grid. Buttons `h-8`, sidebar rows `h-9`. Cards `p-4`, sidebar `p-3`, main `p-5`, grid `gap-3`.
- Radius: controls `rounded-lg`, cards `rounded-xl`, dialogs `rounded-2xl`.
- Shadow: none on cards (hairlines give depth); dialogs `shadow-xl`.

## Breakpoints / layout
- Header wraps (`flex-wrap`). Sidebar fixed `w-72`, templates links pinned to its bottom.
- Entry grid: 1 col, `md:` 2, `xl:` 3, `2xl:` 4.
- Generator: `lg:grid-cols-[1fr_340px]`, max `max-w-5xl`.

## Components (classes in `src/styles/input.css`)
| Class | Use |
|---|---|
| `.btn` | Secondary button (hairline, raised surface) |
| `.btn-primary` | One main action per area (neutral fill) |
| `.btn-danger` | Destructive action |
| `.input` / `.label` | Fields and their labels (teal focus ring) |
| `.card` | Surfaces |
| `.src-item` (+ `.active`) | Sidebar source row; active = white surface + hairline ring |
| `.badge` | Mono meta text |
| `.link` | Inline text action (teal) |
| `.choice` / `.choice-sub` | Format picker tiles in Import/Export dialogs |
| `.dlg` | Dialog shell |
| `.is-invalid` | Field error state |

Other patterns: entry card (`cardHtml` in `src/js/app.js`), countdown line (`h-0.5`, `.bar` scaled with
`transform: scaleX`, red in the last 5 s), toast (`#toast`).

## Motion
Only named transitions (`transition-colors`, `transition-transform`, `transition-opacity`); no width
animation, no pulsing.

## Icons
App padlock PNGs in `src/icons/`. Buttons are text only. Sidebar remove uses `✕`.

## Dark mode
Tailwind `dark:` is bound to `<html data-theme="dark">` (`@custom-variant` in `src/styles/input.css`). `src/js/theme.js` (classic script in `<head>`, no flash) sets it from the user's choice: Auto (follows the system), Light or Dark. Any button with `data-theme-toggle` cycles the mode; the choice is kept in the extension origin's `localStorage` and shared by all pages.

## Footer
Credit goes on separate lines, never one long line: "Developed by", the name as the link, the handle, then "Open source · MIT License" in a lighter tone. Templates and the guide link sit above it in their own group.
