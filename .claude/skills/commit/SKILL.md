---
name: commit
description: Use when the user asks for a commit message. Produces the message only; never runs git commit or push.
---
# Commit message

Never run `git commit` or `git push`. Print:

```
<type>: <short title>     (feat|fix|docs|chore|refactor|test)

- Target: <what this change aims for>
- Done: <list of what was done>
- Stuck: <incomplete/blocked and why, or "none">
- Tests: <what was run and the result>
```
Check `git status` shows no `dist/`, zips or `node_modules/` before suggesting files to stage.
