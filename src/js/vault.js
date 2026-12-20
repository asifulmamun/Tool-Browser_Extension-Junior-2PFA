// Encrypted local vault.
// v2 layout: a random 256-bit data key encrypts the payload (AES-256-GCM). The data key is stored
// twice, wrapped by a key derived from the master password and by a key derived from the recovery key
// (both PBKDF2-SHA256). v1 (payload encrypted directly with the password key) is migrated on unlock.
import { base32Encode, cleanSecret } from './base32.js';

const ext = globalThis.browser ?? globalThis.chrome;
const STORE_KEY = 'vault';
export const PBKDF2_ITERATIONS = 600000;
export const RECOVERY_ITERATIONS = 100000; // recovery key has 160 random bits, so fewer rounds suffice

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

/** Storage adapter; tests replace it with an in-memory map. */
export let storage = {
  get: async k => (await ext.storage.local.get(k))[k],
  set: async (k, v) => ext.storage.local.set({ [k]: v }),
  remove: async k => ext.storage.local.remove(k),
};
export function setStorage(s) { storage = s; }

// "Remember until the browser closes": the data key is kept in storage.session, which lives in
// memory only, is cleared when the browser closes, and is readable only by extension pages.
// No background script is needed for this.
const SESSION_KEY = 'sessionDataKey';
export let sessionStore = {
  get: async k => (ext?.storage?.session ? (await ext.storage.session.get(k))[k] : undefined),
  set: async (k, v) => ext?.storage?.session?.set({ [k]: v }),
  remove: async k => ext?.storage?.session?.remove(k),
};
export function setSessionStore(s) { sessionStore = s; }
export const sessionSupported = () => !!ext?.storage?.session;

export async function deriveKey(password, salt, iterations = PBKDF2_ITERATIONS) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function encryptBytes(key, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return { iv: b64(iv), ct: b64(ct) };
}
async function decryptBytes(key, { iv, ct }) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(ct)));
}

export async function encryptJson(key, obj) {
  return encryptBytes(key, new TextEncoder().encode(JSON.stringify(obj)));
}
export async function decryptJson(key, box) {
  return JSON.parse(new TextDecoder().decode(await decryptBytes(key, box)));
}

const importDataKey = raw => crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
const newDataKey = () => importDataKey(crypto.getRandomValues(new Uint8Array(32)));
const kdfInfo = (salt, iterations) => ({ name: 'PBKDF2', hash: 'SHA-256', iterations, salt: b64(salt) });

/** "ABCD-EFGH-…" 32 Base32 characters (160 bits). */
export function newRecoveryKey() {
  return base32Encode(crypto.getRandomValues(new Uint8Array(20))).match(/.{4}/g).join('-');
}
export const normalizeRecoveryKey = s => cleanSecret(s);

export async function vaultExists() { return !!(await storage.get(STORE_KEY)); }

/** Holds the unlocked data key and decrypted data in memory only. */
export class Vault {
  constructor(key, record, data) { this.key = key; this.record = record; this.data = data; }

  // entries[].collection: undefined = main vault, otherwise the id of a local collection.
  // sources[]: live links only (their data is never stored).
  static emptyData() { return { entries: [], collections: [], sources: [] }; }

  get hasRecovery() { return !!this.record?.recovery; }

  /** Create a vault. Returns { vault, recoveryKey }; show the key to the user once. */
  static async create(password) {
    const v = new Vault(await newDataKey(), { v: 2 }, Vault.emptyData());
    await v.wrapWithPassword(password);
    const recoveryKey = await v.wrapWithRecovery();
    await v.save();
    return { vault: v, recoveryKey };
  }

  static async unlock(password) {
    const record = await storage.get(STORE_KEY);
    if (!record) throw new Error('No vault yet');
    const kek = await deriveKey(password, unb64(record.kdf.salt), record.kdf.iterations);
    if (record.v !== 2) {
      // v1: payload encrypted directly with the password key. Migrate to v2 (no recovery key yet).
      let data;
      try { data = await decryptJson(kek, record); } catch { throw new Error('Wrong password'); }
      const v = new Vault(await newDataKey(), { v: 2 }, { ...Vault.emptyData(), ...data });
      await v.wrapWithPassword(password);
      await v.save();
      return v;
    }
    let raw;
    try { raw = await decryptBytes(kek, record.wrap); } catch { throw new Error('Wrong password'); }
    const key = await importDataKey(raw);
    return new Vault(key, record, { ...Vault.emptyData(), ...(await decryptJson(key, record)) });
  }

  /** Unlock with the recovery key and set a new master password. */
  static async recover(recoveryKey, newPassword) {
    const record = await storage.get(STORE_KEY);
    if (!record?.recovery) throw new Error('This vault has no recovery key');
    const r = record.recovery;
    const kek = await deriveKey(normalizeRecoveryKey(recoveryKey), unb64(r.kdf.salt), r.kdf.iterations);
    let raw;
    try { raw = await decryptBytes(kek, r.wrap); } catch { throw new Error('Wrong recovery key'); }
    const key = await importDataKey(raw);
    const v = new Vault(key, record, { ...Vault.emptyData(), ...(await decryptJson(key, record)) });
    await v.wrapWithPassword(newPassword);
    await v.save();
    return v;
  }

  async wrapWithPassword(password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const kek = await deriveKey(password, salt, PBKDF2_ITERATIONS);
    this.record.kdf = kdfInfo(salt, PBKDF2_ITERATIONS);
    this.record.wrap = await encryptBytes(kek, await crypto.subtle.exportKey('raw', this.key));
  }

  /** Create (or replace) the recovery key. Returns it; the caller saves the vault. */
  async wrapWithRecovery() {
    const recoveryKey = newRecoveryKey();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const kek = await deriveKey(normalizeRecoveryKey(recoveryKey), salt, RECOVERY_ITERATIONS);
    this.record.recovery = {
      kdf: kdfInfo(salt, RECOVERY_ITERATIONS),
      wrap: await encryptBytes(kek, await crypto.subtle.exportKey('raw', this.key)),
      createdAt: new Date().toISOString(),
    };
    return recoveryKey;
  }

  async save() {
    const enc = await encryptJson(this.key, this.data);
    this.record = { ...this.record, ...enc, updatedAt: new Date().toISOString() };
    await storage.set(STORE_KEY, this.record);
  }

  /** New master password; the recovery key keeps working. */
  async changePassword(newPassword) {
    await this.wrapWithPassword(newPassword);
    await this.save();
  }

  /** Replace the recovery key; the old one stops working. */
  async renewRecoveryKey() {
    const k = await this.wrapWithRecovery();
    await this.save();
    return k;
  }

  /** Keep the unlocked data key until the browser closes. */
  async remember() {
    await sessionStore.set(SESSION_KEY, b64(await crypto.subtle.exportKey('raw', this.key)));
  }

  /** Unlock from a remembered session, or return null. */
  static async fromSession() {
    const raw = await sessionStore.get(SESSION_KEY);
    const record = raw && (await storage.get(STORE_KEY));
    if (!record || record.v !== 2) return null;
    try {
      const key = await importDataKey(unb64(raw));
      return new Vault(key, record, { ...Vault.emptyData(), ...(await decryptJson(key, record)) });
    } catch {
      await Vault.forgetSession();
      return null;
    }
  }

  static async forgetSession() { await sessionStore.remove(SESSION_KEY); }
  static async isRemembered() { return !!(await sessionStore.get(SESSION_KEY)); }

  lock() { this.key = null; this.data = null; }

  static async destroy() { await storage.remove(STORE_KEY); await Vault.forgetSession(); }
}
