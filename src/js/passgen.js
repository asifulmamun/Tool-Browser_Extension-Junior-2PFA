// Random password generator (crypto RNG, no modulo bias).
const SETS = {
  lower: 'abcdefghijkmnopqrstuvwxyz',
  upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  digits: '23456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?',
};

function randomIndex(n) {
  const limit = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
}

/** Generate a password with at least one character from each chosen set. */
export function generatePassword({ length = 20, lower = true, upper = true, digits = true, symbols = true } = {}) {
  const chosen = Object.entries({ lower, upper, digits, symbols }).filter(([, on]) => on).map(([k]) => SETS[k]);
  if (!chosen.length) throw new Error('Pick at least one character type');
  length = Math.max(chosen.length, Math.min(128, length | 0));
  const all = chosen.join('');
  const out = chosen.map(set => set[randomIndex(set.length)]);
  while (out.length < length) out.push(all[randomIndex(all.length)]);
  for (let i = out.length - 1; i > 0; i--) { const j = randomIndex(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out.join('');
}
