# Design system (extracted from existing UI)

Source of truth: `src/styles/input.css` (component classes) and `src/dashboard.html` (layout).
Tailwind 4 defaults are used; there are no custom theme tokens.

## Colors (Tailwind palette)
| Role | Light | Dark |
|---|---|---|
| Page background | `bg-slate-50` | `dark:bg-slate-950` |
| Surface / card | `bg-white`, `border-slate-200` | `dark:bg-slate-900`, `dark:border-slate-800` |
| Sidebar | `bg-slate-100/60` | `dark:bg-slate-900/40` |
| Text primary / muted | `text-slate-900` / `text-slate-500` | `dark:text-slate-100` / `dark:text-slate-400` |
| Primary (brand, codes, focus) | `indigo-600` (hover `indigo-500`), codes `text-indigo-600` | codes `dark:text-indigo-400` |
| Danger / errors / expiring bar | `rose-600`, `rose-500` | same |
| Warnings (security notes) | `text-amber-700` | `dark:text-amber-400` |
| Icon brand color | `#4F46E5` (indigo-600) | — (`scripts/make-icons.py`) |

## Typography
- System sans (Tailwind default), `antialiased`.
- Headings: app title `text-lg font-bold`, view title `text-xl font-bold`.
- Labels: `.label` = `text-xs font-semibold uppercase tracking-wide`.
- OTP codes: `font-mono text-3xl font-semibold tracking-widest`; codes grouped 3+3 (6 digits) or 4+4 (8).
- Secrets/URIs: `font-mono text-xs`.

## Spacing, radius, shadow
- Cards `p-4`, sidebar `p-3`, main `p-5`, grid `gap-3`, form `space-y-4`.
- Radius: controls `rounded-lg`, cards `rounded-xl`, dialogs `rounded-2xl`, badges `rounded-full`.
- Shadow: cards `shadow-sm`, toast `shadow-lg`.

## Breakpoints / layout
- Header wraps (`flex-wrap`). Sidebar fixed `w-72`.
- Entry grid: 1 col, `md:` 2, `xl:` 3, `2xl:` 4.
- Generator: `lg:grid-cols-[1fr_340px]` (form + QR/preview column), max `max-w-5xl`.

## Components (classes in `src/styles/input.css`)
| Class | Use |
|---|---|
| `.btn` | Secondary button (bordered) |
| `.btn-primary` | Main action (indigo) |
| `.btn-danger` | Destructive action (rose) |
| `.input` | Text inputs, selects, textareas (focus ring indigo) |
| `.label` | Field label / section caption |
| `.card` | Surface for entries, forms, panels |
| `.src-item` (+ `.active`) | Sidebar source row |
| `.badge` | Small uppercase pill (type, period, source kind) |
| `.is-invalid` | Field error state (rose border + ring) |
| `dialog::backdrop` | `rgb(15 23 42 / .6)` overlay |

Other patterns: entry card (`cardHtml` in `src/js/app.js`), countdown bar (`h-1` track, `.bar` fill,
indigo -> rose in the last 5 s), toast (`#toast`, fixed bottom center, fades via opacity).

## Icons
Only the app padlock PNGs in `src/icons/` (16/32/48/128). Buttons use text, no icon font.
Remove action in sidebar uses the `✕` character.

## Dark mode
Tailwind `dark:` variant driven by `prefers-color-scheme` (Tailwind 4 default). No toggle.
