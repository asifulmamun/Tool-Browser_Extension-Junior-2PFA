// Turns the package.json version (semver, may carry a pre-release such as 1.0.0-lts or 1.0.0-1)
// into what browsers accept in manifest.json: "version" is 1 to 4 dot-separated numbers.
//   1.2.3       -> { version: '1.2.3' }
//   1.2.3-4     -> { version: '1.2.3.4', name: '1.2.3-4' }
//   1.2.3-lts   -> { version: '1.2.3',   name: '1.2.3-lts' }
//   1.2.3-lts.2 -> { version: '1.2.3.2', name: '1.2.3-lts.2' }
// The 4th number is the last all-numeric dot-separated piece of the label. Anything else throws.
export function manifestVersion(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/.exec(v);
  if (!m) throw new Error(`package.json version "${v}" is not x.y.z or x.y.z-label`);
  const [, major, minor, patch, label] = m;
  const last = label?.split('.').findLast(p => /^\d+$/.test(p));
  const nums = [major, minor, patch, ...(last === undefined ? [] : [last])].map(Number);
  if (nums.some(n => n > 65535)) throw new Error(`version part over 65535 in "${v}"`);
  return { version: nums.join('.'), ...(label ? { name: v } : {}) };
}
