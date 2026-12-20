---
name: vault-crypto
description: Use when changing how data is stored or encrypted (src/js/vault.js) or the lock/unlock flow.
---
# Vault and crypto

- Storage key `vault`: `{v, kdf{name,hash,iterations,salt}, iv, ct, updatedAt}`; plaintext payload `{entries[], sources[]}`.
- KDF: PBKDF2-SHA256, `PBKDF2_ITERATIONS = 600000`, 16-byte salt; cipher AES-256-GCM, 12-byte IV fresh per save.
- Keys are non-extractable; the key and data live only in the dashboard tab (`Vault` instance).
- `Vault.create`, `Vault.unlock` (throws `Wrong password`), `save`, `changePassword` (new salt), `lock`, `destroy`.
- Tests swap storage with `setStorage()`; see `tests/data.test.mjs`.
- Changing the format: bump `v`, keep reading old records, add a migration test.
- Never store secrets in `settings` or any other key.
