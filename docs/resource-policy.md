# Resource policy (must follow)

Junior 2FA Local must use **no CPU, memory or network while the user is not using it**.
It runs only when the user opens the dashboard and works in it (clicks, views codes, refreshes).

## Rules
1. **No background work.** `src/background.js` only listens for the toolbar click and opens the
   dashboard tab. No timers, alarms, `onStartup`/`onInstalled` work, fetches, content scripts,
   long-lived connections or keep-alive tricks. Never add `"persistent": true` or a popup that runs code.
2. **Work only while the dashboard is open, visible and unlocked.**
   - The 1-second code tick (`startTick`) runs only then; it stops when the tab is hidden, locked or closed.
   - A TOTP code is recomputed only when its time step changes, not every second.
   - Auto-lock clears keys and data from memory.
3. **Network only on a user action.** Live sources are fetched when the user opens them, presses
   Refresh, returns to the tab while one is open, or reloads. No polling, no prefetching, no
   background sync. Responses are kept in memory only.
4. **No new permissions that enable background work** (`alarms`, `background`, `idle`, `tabs` for
   watching, content scripts, `webRequest`).
5. **Keep it light.** No frameworks, no runtime dependencies, no remote code. Render at most
   `MAX_CARDS` entries; animate only `transform`/`opacity`/colors.
6. **Prove it.** `tests/static.test.mjs` checks the background stays idle and the tick stops when
   hidden. Add a check there for any new timer or listener.

Any change that breaks a rule above must not be merged.
