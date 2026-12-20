# Resource policy (must follow)

Junior 2FA Pass Local Vault must use **no CPU, memory or network while the user is not using it**.
It runs only when the user opens the dashboard and works in it (clicks, views codes, refreshes).

## Rules
1. **No background work.** There is no background script and no content script. The toolbar icon
   opens `popup.html`, which runs only while it is open. No alarms, `onStartup`/`onInstalled` work,
   long-lived connections or keep-alive tricks. Code is injected into a page (`scripting`) only when the
   user presses Fill in the popup.
2. **Work only while the popup or dashboard is open, visible and unlocked.** The popup's code timer
   runs only on its 2FA tab and dies when the popup closes.
   - The 1-second code tick (`startTick`) runs only then; it stops when the tab is hidden, locked or closed.
   - A TOTP code is recomputed only when its time step changes, not every second.
   - Auto-lock clears keys and data from memory.
3. **Network only on a user action.** Live sources are fetched when the user opens them, presses
   Refresh, returns to the tab while one is open, or reloads. No polling, no prefetching, no
   background sync. Responses are kept in memory only.
4. **Remember without a background:** "Remember until the browser closes" keeps the data key in
   `storage.session` (memory only, cleared on browser exit, extension pages only). No background
   script or timer keeps it alive.
5. **No new permissions that enable background work** (`alarms`, `background`, `idle`, `tabs` for
   watching, content scripts, `webRequest`).
6. **Keep it light.** No frameworks, no runtime dependencies, no remote code. Render at most
   `MAX_CARDS` entries; animate only `transform`/`opacity`/colors.
7. **Prove it.** `tests/static.test.mjs` checks there is no background script, that page injection
   only happens from Fill, and that the dashboard tick stops when hidden; `tests/build.test.mjs` checks
   the manifests have no background, no content scripts and only `storage`, `activeTab`, `scripting`. Add a check there for any new timer or listener.

Any change that breaks a rule above must not be merged.
