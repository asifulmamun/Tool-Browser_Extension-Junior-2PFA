import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOtpauth, buildOtpauth, parseAny, toCsv, toExportJson, matches } from '../src/js/entries.js';
import { analyzeUrl } from '../src/js/sources.js';
import { Vault, setStorage } from '../src/js/vault.js';

test('otpauth round trip', () => {
  const e = parseOtpauth('otpauth://totp/GitHub:al%40x.com?secret=jbsw%20y3dpehpk3pxp&issuer=GitHub&digits=8&period=60&algorithm=SHA256');
  assert.equal(e.issuer, 'GitHub'); assert.equal(e.label, 'al@x.com'); assert.equal(e.secret, 'JBSWY3DPEHPK3PXP');
  assert.equal(e.digits, 8); assert.equal(e.period, 60); assert.equal(e.algorithm, 'SHA256');
  const back = parseOtpauth(buildOtpauth(e));
  assert.deepEqual(back, e);
  const h = parseOtpauth('otpauth://hotp/Acme?secret=JBSWY3DPEHPK3PXP&counter=7');
  assert.equal(h.type, 'hotp'); assert.equal(h.counter, 7); assert.equal(h.issuer, '');
  assert.equal(parseOtpauth('otpauth://totp/x?secret=1111'), null);
});

test('import formats', () => {
  const own = parseAny(toExportJson([{ id: 'a', type: 'totp', issuer: 'A', label: 'u', secret: 'JBSWY3DPEHPK3PXP', algorithm: 'SHA1', digits: 6, period: 30, counter: 0, domain: 'a.com', notes: '' }]));
  assert.equal(own.entries.length, 1); assert.equal(own.entries[0].domain, 'a.com');
  const twofas = parseAny(JSON.stringify({ services: [{ name: 'Google', secret: 'JBSWY3DPEHPK3PXP', otp: { account: 'me@gmail.com', digits: 6, period: 30, algorithm: 'SHA1', tokenType: 'TOTP' } }] }));
  assert.equal(twofas.entries[0].issuer, 'Google'); assert.equal(twofas.entries[0].label, 'me@gmail.com');
  const aegis = parseAny(JSON.stringify({ db: { entries: [{ type: 'hotp', name: 'bob', issuer: 'Corp', info: { secret: 'JBSWY3DPEHPK3PXP', algo: 'SHA1', digits: 6, counter: 3 } }] } }));
  assert.equal(aegis.entries[0].type, 'hotp'); assert.equal(aegis.entries[0].counter, 3);
  const csv = parseAny('Issuer,Account,Secret,Website\nGitHub,al,"JBSW Y3DP EHPK 3PXP",github.com\nBad,x,!!!,\n');
  assert.equal(csv.kind, 'csv'); assert.equal(csv.entries.length, 1); assert.equal(csv.skipped, 1);
  assert.equal(csv.entries[0].domain, 'github.com');
  const lines = parseAny('otpauth://totp/A:b?secret=JBSWY3DPEHPK3PXP&issuer=A\notpauth://totp/C?secret=JBSWY3DPEHPK3PXP');
  assert.equal(lines.entries.length, 2);
  const rt = parseAny(toCsv(csv.entries));
  assert.equal(rt.entries[0].secret, 'JBSWY3DPEHPK3PXP');
  assert.ok(matches(csv.entries[0], 'git hub.com'));
});

test('google sheet link detection', () => {
  const s = analyzeUrl('https://docs.google.com/spreadsheets/d/1AbC-xyz_9/edit#gid=123');
  assert.equal(s.type, 'sheet');
  assert.equal(s.fetchUrl, 'https://docs.google.com/spreadsheets/d/1AbC-xyz_9/export?format=csv&gid=123');
  const p = analyzeUrl('https://docs.google.com/spreadsheets/d/e/2PACX-1v/pubhtml');
  assert.equal(p.fetchUrl, 'https://docs.google.com/spreadsheets/d/e/2PACX-1v/pub?output=csv');
  assert.equal(analyzeUrl('https://example.com/codes.json').type, 'url');
  assert.throws(() => analyzeUrl('http://example.com/a.json'));
});

test('vault encrypt / unlock / wrong password', async () => {
  const mem = new Map();
  setStorage({ get: async k => mem.get(k), set: async (k, v) => mem.set(k, structuredClone(v)), remove: async k => mem.delete(k) });
  const v = await Vault.create('correct horse');
  v.data.entries.push({ id: '1', secret: 'JBSWY3DPEHPK3PXP' });
  await v.save();
  assert.ok(!JSON.stringify(mem.get('vault')).includes('JBSWY3DPEHPK3PXP'));
  const u = await Vault.unlock('correct horse');
  assert.equal(u.data.entries[0].secret, 'JBSWY3DPEHPK3PXP');
  await assert.rejects(Vault.unlock('wrong'), /Wrong password/);
  await u.changePassword('new pass 123');
  await assert.rejects(Vault.unlock('correct horse'));
  assert.equal((await Vault.unlock('new pass 123')).data.entries.length, 1);
});

import { writeXlsx, readXlsx } from '../src/js/xlsx.js';
import { toRows, parseRows, DEMO_ENTRIES } from '../src/js/entries.js';
import { deflateRawSync } from 'node:zlib';

test('xlsx round trip and demo templates', async () => {
  const bytes = writeXlsx(toRows(DEMO_ENTRIES));
  const rows = await readXlsx(bytes);
  assert.equal(rows[0][0], 'type');
  const r = parseRows(rows);
  assert.equal(r.entries.length, 3); assert.equal(r.skipped, 0);
  assert.equal(r.entries[1].digits, 8); assert.equal(r.entries[2].type, 'hotp');
  assert.equal(r.entries[0].domain, 'example.com');
  // demo templates parse in every format
  assert.equal(parseAny(toCsv(DEMO_ENTRIES)).entries.length, 3);
  assert.equal(parseAny(toExportJson(DEMO_ENTRIES)).entries.length, 3);
});

test('xlsx reader handles shared strings and deflated parts (Excel-style)', async () => {
  // Build a tiny deflated xlsx like Excel would (shared strings, sparse cells).
  const files = {
    'xl/workbook.xml': '<workbook xmlns:r="r"><sheets><sheet name="A" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Type="ws" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/sharedStrings.xml': '<sst><si><t>Issuer</t></si><si><t>Secret</t></si><si><r><t>Git</t></r><r><t>Hub &amp; Co</t></r></si><si><t>JBSWY3DPEHPK3PXP</t></si></sst>',
    'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="C2" t="s"><v>3</v></c></row></sheetData></worksheet>',
  };
  const parts = [], central = [];
  let off = 0;
  for (const [n, t] of Object.entries(files)) {
    const name = Buffer.from(n), data = Buffer.from(t), comp = deflateRawSync(data);
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(8, 8); l.writeUInt32LE(comp.length, 18); l.writeUInt32LE(data.length, 22); l.writeUInt16LE(name.length, 26);
    parts.push(l, name, comp);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
    central.push(c, name);
    off += 30 + name.length + comp.length;
  }
  const cd = Buffer.concat(central), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(4, 8); e.writeUInt16LE(4, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  const rows = await readXlsx(Buffer.concat([...parts, cd, e]));
  assert.deepEqual(rows, [['Issuer', '', 'Secret'], ['GitHub & Co', '', 'JBSWY3DPEHPK3PXP']]);
  assert.equal(parseRows(rows).entries[0].issuer, 'GitHub & Co');
});

import { parseRemote } from '../src/js/entries.js';

test('live sources accept only the template formats', () => {
  const json = parseRemote(toExportJson(DEMO_ENTRIES), 'url');
  assert.equal(json.entries.length, 3);
  assert.throws(() => parseRemote(JSON.stringify([{ secret: 'JBSWY3DPEHPK3PXP' }]), 'url'), /template format/);
  assert.throws(() => parseRemote('issuer,secret\nA,JBSWY3DPEHPK3PXP', 'url'), /not JSON/);
  const sheet = parseRemote(toCsv(DEMO_ENTRIES).replace(/^\uFEFF/, ''), 'sheet');
  assert.equal(sheet.entries.length, 3); assert.equal(sheet.kind, 'sheet');
  assert.throws(() => parseRemote('Name,Code\nA,B', 'sheet'), /template columns/);
  assert.throws(() => analyzeUrl('https://example.com/codes.csv'), /Google Sheets/);
});
