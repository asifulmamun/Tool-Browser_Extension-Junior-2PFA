// HOTP (RFC 4226) and TOTP (RFC 6238) using WebCrypto HMAC.
import { base32Decode } from './base32.js';

const HASHES = { SHA1: 'SHA-1', SHA256: 'SHA-256', SHA512: 'SHA-512' };
const keyCache = new Map(); // "ALGO:secret" -> CryptoKey (non-extractable)

export function normalizeAlgorithm(a) {
  const k = String(a || 'SHA1').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!HASHES[k]) throw new Error('Unsupported algorithm: ' + a);
  return k;
}

async function getKey(secretBytes, algorithm, cacheId) {
  const id = cacheId ? algorithm + ':' + cacheId : null;
  if (id && keyCache.has(id)) return keyCache.get(id);
  const key = await crypto.subtle.importKey(
    'raw', secretBytes, { name: 'HMAC', hash: { name: HASHES[algorithm] } }, false, ['sign']);
  if (id) keyCache.set(id, key);
  return key;
}

export function clearKeyCache() { keyCache.clear(); }

/**
 * Compute an HOTP value.
 * @param {Uint8Array} secretBytes raw key
 * @param {number} counter 64-bit moving factor (safe integer)
 */
export async function hotpRaw(secretBytes, counter, { algorithm = 'SHA1', digits = 6, cacheId } = {}) {
  algorithm = normalizeAlgorithm(algorithm);
  const key = await getKey(secretBytes, algorithm, cacheId);
  const msg = new ArrayBuffer(8);
  const dv = new DataView(msg);
  dv.setUint32(0, Math.floor(counter / 4294967296));
  dv.setUint32(4, counter % 4294967296);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg));
  const off = mac[mac.length - 1] & 0x0f;
  const bin = ((mac[off] & 0x7f) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3];
  return String(bin % 10 ** digits).padStart(digits, '0');
}

/** Code for an entry object ({secret, type, algorithm, digits, period, counter}). */
export async function codeForEntry(entry, nowMs = Date.now()) {
  const bytes = base32Decode(entry.secret);
  const opts = { algorithm: entry.algorithm, digits: entry.digits || 6, cacheId: entry.secret };
  if (entry.type === 'hotp') return hotpRaw(bytes, entry.counter || 0, opts);
  const period = entry.period || 30;
  return hotpRaw(bytes, Math.floor(nowMs / 1000 / period), opts);
}

/** Seconds left in the current TOTP window. */
export function secondsLeft(period = 30, nowMs = Date.now()) {
  return period - (Math.floor(nowMs / 1000) % period);
}
