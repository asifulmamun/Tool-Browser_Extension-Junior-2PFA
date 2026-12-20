// Sealed secrets: a TOTP/HOTP secret encrypted with a passphrase so it can sit in a shared
// Google Sheet or JSON file. Format: sealed1.<salt>.<iv>.<ciphertext> (base64url, AES-256-GCM,
// key = PBKDF2-SHA256(passphrase, salt, 200k)). The key per (passphrase, salt) is cached in memory.
import { cleanSecret, isValidBase32 } from './base32.js';

const PREFIX = 'sealed1';
export const SEAL_ITERATIONS = 200000;
const keyCache = new Map();

const b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), c => c.charCodeAt(0));

export const isSealed = s => typeof s === 'string' && /^sealed1\.[\w-]+\.[\w-]+\.[\w-]+$/.test(s.trim());
export const newSealSalt = () => b64u(crypto.getRandomValues(new Uint8Array(16)));
export function clearSealKeys() { keyCache.clear(); }

async function keyFor(passphrase, salt) {
  const id = salt + '\u0000' + passphrase;
  if (keyCache.has(id)) return keyCache.get(id);
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64u(salt), iterations: SEAL_ITERATIONS },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  keyCache.set(id, key);
  return key;
}

/** Seal any text (a password, for example). */
export async function sealText(text, passphrase, salt = newSealSalt()) {
  if (!passphrase) throw new Error('Enter a passphrase');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(passphrase, salt), new TextEncoder().encode(String(text))));
  return [PREFIX, salt, b64u(iv), b64u(ct)].join('.');
}

/** Seal one Base32 secret. Reuse one salt for a batch so the key is derived once. */
export async function sealSecret(secret, passphrase, salt = newSealSalt()) {
  const clean = cleanSecret(secret);
  if (!isValidBase32(clean)) throw new Error('Not a valid Base32 secret');
  return sealText(clean, passphrase, salt);
}

export async function unsealSecret(sealed, passphrase) {
  const [, salt, iv, ct] = sealed.trim().split('.');
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(iv) }, await keyFor(passphrase, salt), unb64u(ct));
    return new TextDecoder().decode(pt);
  } catch {
    throw new Error('Wrong passphrase for the sealed secrets');
  }
}

/** Unseal entries in place. Throws if a passphrase is needed but missing or wrong. */
export async function unsealEntries(entries, passphrase) {
  const sealed = entries.filter(e => isSealed(e.secret) || isSealed(e.password));
  if (!sealed.length) return entries;
  if (!passphrase) throw new Error('This data has sealed secrets. Enter its passphrase.');
  for (const e of sealed) {
    if (isSealed(e.secret)) e.secret = await unsealSecret(e.secret, passphrase);
    if (isSealed(e.password)) e.password = await unsealSecret(e.password, passphrase);
  }
  return entries;
}

/** Copies of entries with sealed secrets (one salt for the batch). */
export async function sealEntries(entries, passphrase) {
  const salt = newSealSalt();
  return Promise.all(entries.map(async e => (e.kind === 'password'
    ? { ...e, password: await sealText(e.password, passphrase, salt) }
    : { ...e, secret: await sealSecret(e.secret, passphrase, salt) })));
}
