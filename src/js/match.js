// Site matching for the popup: which saved entries belong to the open tab.

/** Hostname of a URL or bare domain, lowercased, without "www.". Empty string if none. */
export function hostOf(value) {
  const v = String(value || '').trim();
  if (!v) return '';
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : 'https://' + v);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    return u.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** True when the tab's host is the saved host or one of its subdomains (never the other way). */
export function siteMatches(savedHost, tabHost) {
  if (!savedHost || !tabHost) return false;
  return tabHost === savedHost || tabHost.endsWith('.' + savedHost);
}

/** A 2FA entry belongs to a site when its domain matches, or its issuer names the site. */
export function otpMatches(entry, tabHost) {
  if (!tabHost) return false;
  const d = hostOf(entry.domain);
  if (d) return siteMatches(d, tabHost);
  const issuer = String(entry.issuer || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (issuer.length < 3) return false;
  const labels = tabHost.split('.').slice(0, -1); // drop the TLD
  return labels.some(l => l.replace(/[^a-z0-9]/g, '') === issuer);
}
