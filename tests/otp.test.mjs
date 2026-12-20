import { hotpRaw } from '../src/js/otp.js';
import { base32Encode, base32Decode } from '../src/js/base32.js';
import assert from 'node:assert/strict';
const enc = s => new TextEncoder().encode(s);
// RFC 4226 appendix D
const h = ['755224','287082','359152','969429','338314','254676','287922','162583','399871','520489'];
for (let i = 0; i < 10; i++) assert.equal(await hotpRaw(enc('12345678901234567890'), i), h[i]);
// RFC 6238 appendix B
const keys = { SHA1: '12345678901234567890', SHA256: '12345678901234567890123456789012',
  SHA512: '1234567890123456789012345678901234567890123456789012345678901234' };
const v = [[59,'94287082','46119246','90693936'],[1111111109,'07081804','68084774','25091201'],
 [1111111111,'14050471','67062674','99943326'],[1234567890,'89005924','91819424','93441116'],
 [2000000000,'69279037','90698825','38618901'],[20000000000,'65353130','77737706','47863826']];
let n = 0;
for (const [t, ...codes] of v) ['SHA1','SHA256','SHA512'].forEach(async (a, i) => {
  assert.equal(await hotpRaw(enc(keys[a]), Math.floor(t / 30), { algorithm: a, digits: 8 }), codes[i]); n++;
});
await new Promise(r => setTimeout(r, 200));
assert.equal(n, 18);
// Base32 round trip + known vector "foobar" -> MZXW6YTBOI
assert.equal(base32Encode(enc('foobar')), 'MZXW6YTBOI');
assert.deepEqual([...base32Decode('mzxw 6ytb-oi======')], [...enc('foobar')]);
console.log('OTP: RFC 4226 (10) + RFC 6238 (18) vectors pass, base32 ok');
