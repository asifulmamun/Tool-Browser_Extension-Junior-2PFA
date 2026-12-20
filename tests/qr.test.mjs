// Structural checks for the QR encoder: tables, RS math, format bits, and a
// read-back that unmasks the matrix and checks every Reed-Solomon block.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeQR, dataCodewords, alignmentPositions, rsDivisor, rsRemainder, formatBits, rawDataModules } from '../src/js/qr.js';

test('data capacity table matches ISO 18004 level M', () => {
  const M = [16,28,44,64,86,108,124,154,182,216,254,290,334,365,415,453,507,563,627,669,714,782,860,914,1000,1062,1128,1193,1267,1373,1455,1541,1631,1725,1812,1914,1992,2102,2216,2334];
  M.forEach((c, i) => assert.equal(dataCodewords(i + 1), c, 'version ' + (i + 1)));
});

test('alignment pattern positions', () => {
  assert.deepEqual(alignmentPositions(2), [6, 18]);
  assert.deepEqual(alignmentPositions(7), [6, 22, 38]);
  assert.deepEqual(alignmentPositions(15), [6, 26, 48, 70]);
  assert.deepEqual(alignmentPositions(32), [6, 34, 60, 86, 112, 138]);
  assert.deepEqual(alignmentPositions(36), [6, 24, 50, 76, 102, 128, 154]);
  assert.deepEqual(alignmentPositions(40), [6, 30, 58, 86, 114, 142, 170]);
});

test('Reed-Solomon matches the HELLO WORLD 1-Q example', () => {
  const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236];
  assert.deepEqual(rsRemainder(data, rsDivisor(13)), [168, 72, 22, 82, 217, 54, 156, 0, 46, 15, 180, 122, 16]);
});

test('format info bits (level M)', () => {
  // Known values from the spec table for ECC level M, masks 0..7.
  const known = ['101010000010010', '101000100100101', '101111001111100', '101101101001011',
    '100010111111001', '100000011001110', '100111110010111', '100101010100000'];
  known.forEach((b, mask) => assert.equal(formatBits(mask).toString(2).padStart(15, '0'), b));
});

// Independent read-back: walk the matrix, unmask, rebuild codewords, de-interleave,
// verify RS remainders are zero and the payload decodes to the input text.
function readBack(qr) {
  const { size, modules, isFunction: fn, version: ver, mask } = qr;
  // Read format bits from the top-left copy and check mask.
  let f = 0;
  const g = (x, y) => (modules[y][x] ? 1 : 0);
  for (let i = 0; i <= 5; i++) f |= g(8, i) << i;
  f |= g(8, 7) << 6; f |= g(8, 8) << 7; f |= g(7, 8) << 8;
  for (let i = 9; i < 15; i++) f |= g(14 - i, 8) << i;
  assert.equal(f, formatBits(mask));
  const masks = [(x,y)=>(x+y)%2===0,(x,y)=>y%2===0,(x)=>x%3===0,(x,y)=>(x+y)%3===0,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2===0,(x,y)=>(x*y)%2+(x*y)%3===0,(x,y)=>((x*y)%2+(x*y)%3)%2===0,(x,y)=>((x+y)%2+(x*y)%3)%2===0];
  const bits = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
      if (!fn[y][x]) bits.push(modules[y][x] !== masks[mask](x, y) ? 1 : 0);
    }
  }
  const raw = Math.floor(rawDataModules(ver) / 8);
  assert.equal(bits.length, rawDataModules(ver));
  const cw = [];
  for (let i = 0; i < raw * 8; i += 8) cw.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  const totalEcc = raw - dataCodewords(ver);
  const NB = [-1,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49][ver];
  const eccLen = totalEcc / NB;
  const shortLen = Math.floor(raw / NB), numShort = NB - (raw % NB);
  const blocks = Array.from({ length: NB }, (_, j) => ({ d: [], e: [], dlen: shortLen - eccLen + (j < numShort ? 0 : 1) }));
  let k = 0;
  const maxD = shortLen - eccLen + 1;
  for (let i = 0; i < maxD; i++) for (const b of blocks) if (i < b.dlen) b.d.push(cw[k++]);
  for (let i = 0; i < eccLen; i++) for (const b of blocks) b.e.push(cw[k++]);
  const div = rsDivisor(eccLen);
  for (const b of blocks) assert.deepEqual(rsRemainder(b.d, div), b.e);
  const data = blocks.flatMap(b => b.d);
  const db = data.flatMap(x => [7,6,5,4,3,2,1,0].map(i => (x >> i) & 1));
  const rd = (p, n) => db.slice(p, p + n).reduce((a, b) => (a << 1) | b, 0);
  assert.equal(rd(0, 4), 4);
  const ccb = ver <= 9 ? 8 : 16, len = rd(4, ccb);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = rd(4 + ccb + i * 8, 8);
  return new TextDecoder().decode(out);
}

test('encode + read back across many lengths/versions', () => {
  const base = 'otpauth://totp/GitHub:al%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=GitHub&algorithm=SHA1&digits=6&period=30';
  for (const len of [1, 5, 14, 30, 60, 100, 154, 200, 300, 500, 900, 1500, 2300]) {
    const t = (base.repeat(30)).slice(0, len);
    const qr = encodeQR(t);
    assert.equal(qr.size, qr.version * 4 + 17);
    assert.equal(readBack(qr), t, 'len ' + len);
  }
  assert.equal(readBack(encodeQR('ইউনিকোড ✓')), 'ইউনিকোড ✓');
});
