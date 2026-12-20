---
name: otp-qr
description: Use when touching OTP code generation (src/js/otp.js, src/js/base32.js) or the QR encoder/renderer (src/js/qr.js).
---
# OTP and QR

## OTP (`src/js/otp.js`)
- `hotpRaw(bytes, counter, {algorithm, digits, cacheId})` per RFC 4226; TOTP = HOTP of `floor(now/1000/period)` (RFC 6238).
- Algorithms `SHA1|SHA256|SHA512` (`normalizeAlgorithm`). HMAC keys are cached by `algorithm:secret`; call `clearKeyCache()` on lock.
- `codeForEntry(entry, nowMs)`, `secondsLeft(period, nowMs)`.
- Any change must keep `tests/otp.test.mjs` (RFC vectors) green.

## Base32 (`src/js/base32.js`)
- `cleanSecret` strips spaces, dashes, `=`, uppercases. Valid = `[A-Z2-7]{8,}`.
- `randomSecret()` = 20 random bytes.

## QR (`src/js/qr.js`)
- Byte mode, level M only, versions 1-40, 8 masks with penalty scoring.
- Tables `ECC_PER_BLOCK_M`, `NUM_BLOCKS_M` are checked against ISO capacities in `tests/qr.test.mjs`.
- `drawQR(canvas, qr, pixelSize, quiet=4)` renders black on white with a 4-module quiet zone.
- Changes must pass the read-back test; also scan a code with a phone before release.
