# T-006 Add lint and CI
**Goal:** Catch errors automatically.
**Context:** No ESLint/Prettier config or CI workflow exists.
**Steps:** user runs `pnpm add -D eslint @eslint/js globals`; add `eslint.config.js`, `pnpm lint`; add a CI workflow running `pnpm install --frozen-lockfile && pnpm test && pnpm build:all`.
**Acceptance:** `pnpm lint` and CI pass.
**Related:** `package.json`
