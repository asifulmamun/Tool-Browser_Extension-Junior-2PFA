// Encrypted local vault: PBKDF2-SHA256 (600k) -> AES-256-GCM, stored in extension storage.
const ext = globalThis.browser ?? globalThis.chrome;
const STORE_KEY = 'vault';
export const PBKDF2_ITERATIONS = 600000;

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

/** Storage adapter; tests replace it with an in-memory map. */
export let storage = {
  get: async k => (await ext.storage.local.get(k))[k],
  set: async (k, v) => ext.storage.local.set({ [k]: v }),
  remove: async k => ext.storage.local.remove(k),
};
export function setStorage(s) { storage = s; }

export async function deriveKey(password, salt, iterations = PBKDF2_ITERATIONS) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function encryptJson(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
  return { iv: b64(iv), ct: b64(ct) };
}

export async function decryptJson(key, { iv, ct }) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(ct));
  return JSON.parse(new TextDecoder().decode(pt));
}

export async function vaultExists() { return !!(await storage.get(STORE_KEY)); }

/** Holds the unlocked key and decrypted data in memory only. */
export class Vault {
  constructor(key, record, data) { this.key = key; this.record = record; this.data = data; }

  // entries[].collection: undefined = main vault, otherwise the id of a local collection.
  // sources[]: live links only (their data is never stored).
  static emptyData() { return { entries: [], collections: [], sources: [] }; }

  static async create(password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey(password, salt);
    const v = new Vault(key, { v: 1, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: PBKDF2_ITERATIONS, salt: b64(salt) } }, Vault.emptyData());
    await v.save();
    return v;
  }

  static async unlock(password) {
    const record = await storage.get(STORE_KEY);
    if (!record) throw new Error('No vault yet');
    const key = await deriveKey(password, unb64(record.kdf.salt), record.kdf.iterations);
    let data;
    try { data = await decryptJson(key, record); } catch { throw new Error('Wrong password'); }
    return new Vault(key, record, { ...Vault.emptyData(), ...data });
  }

  async save() {
    const enc = await encryptJson(this.key, this.data);
    this.record = { ...this.record, ...enc, updatedAt: new Date().toISOString() };
    await storage.set(STORE_KEY, this.record);
  }

  async changePassword(newPassword) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    this.key = await deriveKey(newPassword, salt);
    this.record = { v: 1, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: PBKDF2_ITERATIONS, salt: b64(salt) } };
    await this.save();
  }

  lock() { this.key = null; this.data = null; }

  static async destroy() { await storage.remove(STORE_KEY); }
}
