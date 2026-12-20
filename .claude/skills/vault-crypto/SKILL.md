---
name: vault-crypto
description: Use when changing how data is stored or encrypted (src/js/vault.js) or the lock/unlock flow.
---
# Vault and crypto

- Storage key `vault` (v2): `{v:2, kdf, wrap, recovery:{kdf, wrap, createdAt}, iv, ct, updatedAt}`. A random 256-bit data key encrypts the payload `{entries[], collections[], sources[]}`; `wrap` = data key encrypted with the password key, `recovery.wrap` = with the recovery-key key (PBKDF2 100k). v1 records (payload encrypted with the password key) migrate on unlock.
- Recovery key: 20 random bytes, Base32 in 8 groups of 4; normalized with `cleanSecret`. `Vault.recover(key, newPw)`, `renewRecoveryKey()`.
- KDF: PBKDF2-SHA256, `PBKDF2_ITERATIONS = 600000`, 16-byte salt; cipher AES-256-GCM, 12-byte IV fresh per save.
- Keys are non-extractable; the key and data live only in the dashboard tab (`Vault` instance).
- `Vault.create` → `{vault, recoveryKey}`, `Vault.unlock` (throws `Wrong password`), `save`, `changePassword` (re-wraps the data key; recovery keeps working), `lock`, `destroy`.
- Remember: `vault.remember()` stores the raw data key (base64) in `storage.session` (`sessionStore`), `Vault.fromSession()`, `Vault.forgetSession()`; Lock, auto-lock, recovery and destroy forget it.
- Tests swap storage with `setStorage()`; see `tests/data.test.mjs`.
- Changing the format: bump `v`, keep reading old records, add a migration test.
- Never store secrets in `settings` or any other key.
