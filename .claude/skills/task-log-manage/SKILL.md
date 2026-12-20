---
name: task-log-manage
description: Use when creating/updating tasks or writing a work log entry in docs/tasks or docs/log.
---
# Tasks and logs

- Tasks: `docs/tasks/T-XXX-slug.md` (Goal, Context, Steps, Acceptance criteria, Related files) + a row in `docs/tasks/index.md` (ID, title, status todo/doing/done, priority, link). IDs increase; never reuse.
- Logs: `docs/log/YYYY-MM-DD-slug.md` (What was done, Files changed, Result, Open issues) + a row in `docs/log/index.md`, newest first.
- Archive: when more than 20 done tasks (or logs), move the oldest to `docs/tasks/archive/` (`docs/log/archive/`) with an `index.md` there, and link it from the main index.
- Every bug or risk found becomes a task; don't fix it silently.
