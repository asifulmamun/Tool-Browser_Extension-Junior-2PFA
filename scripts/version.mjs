// Turns the package.json version (semver, may carry a pre-release such as 1.0.0-lts or 1.0.0-1)
// into what browsers accept in manifest.json: "version" is 1 to 4 dot-separated numbers.
//   1.2.3       -> { version: '1.2.3' }
//   1.2.3-4     -> { version: '1.2.3.4', name: '1.2.3-4' }
//   1.2.3-lts   -> { version: '1.2.3',   name: '1.2.3-lts' }
//   1.2.3-lts.2 -> { version: '1.2.3.2', name: '1.2.3-lts.2' }
export function manifestVersion(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(String(v).trim());
  if (!m) throw new Error(`package.json version "${v}" is not semver (x.y.z or x.y.z-label)`);
  const nums = [m[1], m[2], m[3]].map(Number);
  if (nums.some(n => n > 65535)) throw new Error(`version part over 65535 in "${v}"`);
  if (!m[4]) return { version: nums.join('.') };
  const last = m[4].split('.').reverse().find(p => /^\d+$/.test(p));
  const fourth = last !== undefined ? Math.min(Number(last), 65535) : null;
  return { version: fourth !== null ? [...nums, fourth].join('.') : nums.join('.'), name: m[0] };
}
