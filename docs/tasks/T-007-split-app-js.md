# T-007 Split app.js into smaller UI modules
**Goal:** Easier maintenance of the ~600-line controller.
**Context:** Tech debt in `docs/project-analysis.md`.
**Steps:** extract list, generator, sources sidebar and dialogs into `src/js/ui/*.js` without behaviour change.
**Acceptance:** same behaviour (T-001 checklist), tests pass.
**Related:** `src/js/app.js`
