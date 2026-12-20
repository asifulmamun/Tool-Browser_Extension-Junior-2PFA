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
