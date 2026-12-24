// Short links such as /pledge, managed in /admin/links/ and stored in src/data/links.json.
// Shared by the build (writes them into _redirects) and the Worker's admin page (checks new ones).

// First part of addresses the website itself uses. A short link there would hide the real page.
const RESERVED = ['about', 'admin', 'api', 'contact', 'donate', 'education', 'events', 'files', 'fonts', 'fundraiser', 'get-involved', 'images', 'img', 'prayers', 'privacy', 'ramadan', 'services', 'terms', 'terms_messaging', 'thanks', 'watch', '_astro', '_redirects', 'index.html', 'favicon.svg', 'admin.css', 'admin.js', 'base.css', 'styles.css', 'tokens.css', '404.html'];

// "Pledge", "/pledge/" and "www.aubreymasjid.org/pledge" all become "/pledge".
export function cleanName(v) {
  const s = String(v).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^(www\.|test\.)?aubreymasjid\.org/, '').replace(/^\/+|\/+$/g, '');
  return s ? '/' + s : '';
}

export function nameError(from) {
  if (!/^\/[a-z0-9][a-z0-9._-]{0,60}$/.test(from)) return 'The short name can only have letters, numbers and dashes, for example /iftar';
  if (RESERVED.includes(from.slice(1))) return `${from} is a page or folder of the website, so it cannot be a short link`;
  return '';
}

export function targetError(to) {
  if (/[\s<>"]/.test(to) || !/^(https:\/\/[^/]|\/(?!\/))/.test(to) || !URL.canParse(to, 'https://www.aubreymasjid.org')) return 'The destination must be a full address starting with https://, or a page of this site starting with /';
  return '';
}

// A link either has its own destination or follows a value in site settings.
export function targetOf(link, site) {
  return link.setting ? link.setting.split('.').reduce((o, k) => o?.[k], site) || '' : link.to || '';
}

// 302, so a destination can change later without browsers remembering the old one.
export function redirectLines(links, site) {
  const out = [];
  for (const l of links) {
    const to = targetOf(l, site);
    if (nameError(l.from) || targetError(to)) { console.warn('Short link skipped:', l.from); continue; }
    out.push(`${l.from} ${to} 302`);
    if (!l.from.includes('.')) out.push(`${l.from}/ ${to} 302`);
  }
  return out;
}
