// RFC 4648 Base32 encode/decode used for OTP secrets.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Normalize user input: drop spaces, dashes and padding, uppercase. */
export function cleanSecret(s) {
  return String(s || '').replace(/[\s\-=]/g, '').toUpperCase();
}

export function isValidBase32(s) {
  const c = cleanSecret(s);
  return c.length >= 8 && /^[A-Z2-7]+$/.test(c);
}

export function base32Decode(s) {
  const c = cleanSecret(s);
  if (!/^[A-Z2-7]*$/.test(c)) throw new Error('Secret is not valid Base32 (A-Z, 2-7)');
  const out = new Uint8Array(Math.floor((c.length * 5) / 8));
  let bits = 0, value = 0, idx = 0;
  for (const ch of c) {
    value = (value << 5) | ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out[idx++] = (value >>> (bits - 8)) & 0xff;
      bits -= 8;
    }
  }
  return out;
}

export function base32Encode(bytes) {
  let bits = 0, value = 0, out = '';
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

/** Random 160-bit secret, the RFC 4226 recommended length. */
export function randomSecret(bytes = 20) {
  return base32Encode(crypto.getRandomValues(new Uint8Array(bytes)));
}
