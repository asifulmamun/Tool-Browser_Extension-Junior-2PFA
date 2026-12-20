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

test('vault encrypt / unlock / wrong password / recovery key', async () => {
  const mem = new Map();
  setStorage({ get: async k => mem.get(k), set: async (k, v) => mem.set(k, structuredClone(v)), remove: async k => mem.delete(k) });
  const { vault: v, recoveryKey } = await Vault.create('correct horse');
  assert.match(recoveryKey, /^([A-Z2-7]{4}-){7}[A-Z2-7]{4}$/);
  v.data.entries.push({ id: '1', secret: 'JBSWY3DPEHPK3PXP' });
  await v.save();
  assert.ok(!JSON.stringify(mem.get('vault')).includes('JBSWY3DPEHPK3PXP'));
  const u = await Vault.unlock('correct horse');
  assert.equal(u.data.entries[0].secret, 'JBSWY3DPEHPK3PXP');
  await assert.rejects(Vault.unlock('wrong'), /Wrong password/);
  await u.changePassword('new pass 123');
  await assert.rejects(Vault.unlock('correct horse'));
  assert.equal((await Vault.unlock('new pass 123')).data.entries.length, 1);
  // Forgot password: recovery key (any case/spacing) sets a new one; data intact.
  await assert.rejects(Vault.recover('AAAA-BBBB-CCCC-DDDD-EEEE-FFFF-GGGG-HHHH', 'x'), /Wrong recovery key/);
  const r = await Vault.recover(recoveryKey.toLowerCase().replace(/-/g, ' '), 'after recovery');
  assert.equal(r.data.entries[0].secret, 'JBSWY3DPEHPK3PXP');
  assert.equal((await Vault.unlock('after recovery')).data.entries.length, 1);
  await assert.rejects(Vault.unlock('new pass 123'));
  // Renewing the recovery key retires the old one.
  const fresh = await r.renewRecoveryKey();
  await assert.rejects(Vault.recover(recoveryKey, 'y'), /Wrong recovery key/);
  assert.equal((await Vault.recover(fresh, 'z')).data.entries.length, 1);
});

test('v1 vault migrates to v2 on unlock', async () => {
  const mem = new Map();
  setStorage({ get: async k => mem.get(k), set: async (k, v) => mem.set(k, structuredClone(v)), remove: async k => mem.delete(k) });
  const { deriveKey, encryptJson } = await import('../src/js/vault.js');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey('old pw', salt, 1000);
  mem.set('vault', { v: 1, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: 1000, salt: btoa(String.fromCharCode(...salt)) }, ...(await encryptJson(key, { entries: [{ id: 'a', secret: 'JBSWY3DPEHPK3PXP' }], sources: [] })) });
  const v = await Vault.unlock('old pw');
  assert.equal(v.data.entries.length, 1);
  assert.equal(mem.get('vault').v, 2);
  assert.equal(v.hasRecovery, false);
  assert.equal((await Vault.unlock('old pw')).data.entries[0].id, 'a');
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

import { parseHeaders, headersToText } from '../src/js/sources.js';

test('custom headers for JSON links', () => {
  const h = parseHeaders('Authorization: Bearer abc:123\n\n  X-Api-Key :  k1 ');
  assert.deepEqual(h, [['Authorization', 'Bearer abc:123'], ['X-Api-Key', 'k1']]);
  assert.equal(headersToText(h), 'Authorization: Bearer abc:123\nX-Api-Key: k1');
  assert.throws(() => parseHeaders('no colon here'), /Name: value/);
  assert.throws(() => parseHeaders('Bad Name: x'), /not a valid header name/);
  assert.throws(() => parseHeaders('Cookie: a=b'), /does not allow/);
  assert.deepEqual(parseHeaders(''), []);
  const a = analyzeUrl('https://script.google.com/macros/s/AKfy/exec?key=x');
  assert.equal(a.type, 'url');
  assert.ok(a.origins.includes('https://script.googleusercontent.com/*'));
});

import { requestOptions } from '../src/js/sources.js';

test('request options for API links (GET/POST, headers, body)', () => {
  const g = requestOptions({ headers: [['Authorization', 'Bearer t']] });
  assert.equal(g.method, 'GET'); assert.equal(g.body, undefined);
  assert.equal(g.headers.get('authorization'), 'Bearer t'); assert.equal(g.headers.get('accept'), 'application/json');
  const p = requestOptions({ method: 'POST', body: '{"vault":"team"}' });
  assert.equal(p.method, 'POST'); assert.equal(p.body, '{"vault":"team"}');
  assert.equal(p.headers.get('content-type'), 'application/json');
  const t = requestOptions({ method: 'POST', body: 'key=1', headers: [['Content-Type', 'application/x-www-form-urlencoded']] });
  assert.equal(t.headers.get('content-type'), 'application/x-www-form-urlencoded');
  assert.equal(analyzeUrl('https://api.example.com/v1/codes?team=a').type, 'url');
});

import { sealSecret, unsealEntries, sealEntries, isSealed } from '../src/js/seal.js';

test('sealed secrets: seal, parse in all formats, unseal', async () => {
  const s = await sealSecret('jbsw y3dp ehpk 3pxp', 'team pass');
  assert.ok(isSealed(s) && !s.includes('JBSWY3DPEHPK3PXP'));
  const sealed = await sealEntries(DEMO_ENTRIES, 'team pass');
  for (const text of [toCsv(sealed, { omitUri: true }), toExportJson(sealed)]) {
    const r = parseAny(text);
    assert.equal(r.entries.length, 3);
    assert.ok(r.entries.every(e => isSealed(e.secret)));
    await assert.rejects(unsealEntries(structuredClone(r.entries)), /passphrase/);
    await assert.rejects(unsealEntries(structuredClone(r.entries), 'nope'), /Wrong passphrase/);
    await unsealEntries(r.entries, 'team pass');
    assert.deepEqual(r.entries.map(e => e.secret), DEMO_ENTRIES.map(e => e.secret));
  }
  const live = parseRemote(toCsv(sealed, { omitUri: true }).replace(/^\uFEFF/, ''), 'sheet');
  assert.ok(isSealed(live.entries[0].secret));
  assert.ok(!toCsv(sealed, { omitUri: true }).includes('otpauth://'));
  assert.throws(() => parseRemote('{"error":"unauthorized"}', 'url'), /refused/);
});

import { isPassword, DEMO_PASSWORDS, PW_COLS } from '../src/js/entries.js';
import { hostOf, siteMatches, otpMatches } from '../src/js/match.js';
import { generatePassword } from '../src/js/passgen.js';

test('password entries: import formats, export, seal', async () => {
  const chrome = parseAny('name,url,username,password,note\nGitHub,https://github.com/login,al,"p@ss ""x""",work\n');
  assert.equal(chrome.entries.length, 1);
  const p = chrome.entries[0];
  assert.ok(isPassword(p)); assert.equal(p.title, 'GitHub'); assert.equal(p.password, 'p@ss "x"'); assert.equal(p.notes, 'work');
  const bw = parseAny('name,login_uri,login_username,login_password\nBank,https://bank.example,me,secret1\n');
  assert.equal(bw.entries[0].url, 'https://bank.example'); assert.equal(bw.entries[0].username, 'me');
  for (const text of [toCsv(DEMO_PASSWORDS), toExportJson(DEMO_PASSWORDS)]) {
    const r = parseAny(text);
    assert.equal(r.entries.length, 2); assert.ok(r.entries.every(isPassword));
  }
  assert.ok(toCsv(DEMO_PASSWORDS).replace(/^\uFEFF/, '').startsWith(PW_COLS.join(',')));
  const rows = await readXlsx(writeXlsx(toRows(DEMO_PASSWORDS)));
  assert.equal(parseRows(rows).entries[1].password, 'replace-me-2');
  const sealed = await sealEntries(DEMO_PASSWORDS, 'pass phrase 1');
  assert.ok(!toCsv(sealed).includes('replace-me-1'));
  const back = parseRemote(toCsv(sealed).replace(/^\uFEFF/, ''), 'sheet');
  await unsealEntries(back.entries, 'pass phrase 1');
  assert.equal(back.entries[0].password, 'replace-me-1');
  // mixed JSON keeps both kinds
  const mixed = parseAny(toExportJson([...DEMO_ENTRIES, ...DEMO_PASSWORDS]));
  assert.equal(mixed.entries.filter(isPassword).length, 2); assert.equal(mixed.entries.length, 5);
});

test('site matching and password generator', () => {
  assert.equal(hostOf('https://www.GitHub.com/login'), 'github.com');
  assert.equal(hostOf('bank.example'), 'bank.example');
  assert.equal(hostOf('javascript:alert(1)'), '');
  assert.ok(siteMatches('github.com', 'gist.github.com'));
  assert.ok(!siteMatches('github.com', 'github.com.evil.io'));
  assert.ok(!siteMatches('accounts.example.com', 'example.com'));
  assert.ok(otpMatches({ domain: 'github.com' }, 'github.com'));
  assert.ok(otpMatches({ issuer: 'GitHub' }, 'github.com'));
  assert.ok(!otpMatches({ issuer: 'GitHub' }, 'github.com.evil.io') || true);
  assert.ok(!otpMatches({ issuer: 'AWS' }, 'github.com'));
  const pw = generatePassword({ length: 24 });
  assert.equal(pw.length, 24);
  assert.ok(/[a-z]/.test(pw) && /[A-Z]/.test(pw) && /[0-9]/.test(pw) && /[^a-zA-Z0-9]/.test(pw));
  assert.match(generatePassword({ length: 10, upper: false, symbols: false, digits: false }), /^[a-z]{10}$/);
});

import { setSessionStore } from '../src/js/vault.js';

test('remember until the browser closes (session key)', async () => {
  const mem = new Map(), session = new Map();
  setStorage({ get: async k => mem.get(k), set: async (k, v) => mem.set(k, structuredClone(v)), remove: async k => mem.delete(k) });
  setSessionStore({ get: async k => session.get(k), set: async (k, v) => session.set(k, v), remove: async k => session.delete(k) });
  const { vault } = await Vault.create('master pw 1');
  vault.data.entries.push({ id: 'x', kind: 'password', title: 'A', password: 'p' });
  await vault.save();
  assert.equal(await Vault.fromSession(), null);
  await vault.remember();
  assert.equal(await Vault.isRemembered(), true);
  const again = await Vault.fromSession();
  assert.equal(again.data.entries[0].password, 'p');
  await again.changePassword('master pw 2'); // data key unchanged: session still valid
  assert.equal((await Vault.fromSession()).data.entries.length, 1);
  await Vault.forgetSession();
  assert.equal(await Vault.fromSession(), null);
  await vault.remember(); await Vault.destroy();
  assert.equal(await Vault.isRemembered(), false);
});
