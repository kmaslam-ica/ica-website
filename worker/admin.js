// Admin area at /admin/: form inbox and site settings.
// Sign-in is done by Cloudflare Access (Google accounts of the masjid). Every request is checked
// again here: the Access token must be valid and issued for this app, or nothing is shown.
// Settings are in admin-settings.js, the pages for the masjid's TVs in displays.js.
import FORMS from '../src/data/forms.json';
import { esc, historyBody, saveSettings, settingsBody } from './admin-settings.js';
import { DISPLAY_PAGES, displayData, displayPage } from './displays.js';

const TEAM = 'https://ica-it.cloudflareaccess.com';


// ---------- Access token check ----------
const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
let certs = null, certsAt = 0;
async function verifyAccess(request, env) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token || !env.ACCESS_AUD) return null;
  const [h, p, sig] = token.split('.');
  if (!sig) return null;
  const header = JSON.parse(new TextDecoder().decode(b64url(h)));
  const payload = JSON.parse(new TextDecoder().decode(b64url(p)));
  const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!auds.includes(env.ACCESS_AUD) || !(payload.exp * 1000 > Date.now()) || payload.iss !== TEAM) return null;
  if (!certs || Date.now() - certsAt > 3600e3) { certs = (await (await fetch(`${TEAM}/cdn-cgi/access/certs`)).json()).keys; certsAt = Date.now(); }
  const jwk = certs.find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(sig), new TextEncoder().encode(`${h}.${p}`));
  return ok && payload.email ? payload.email : null;
}

// ---------- Page shell ----------
// Groups in the side menu: [heading, [[id, name], ...]]. The ones in PAGES are their own pages, the rest are parts of Site settings.
const MENU = [
  ['Messages', [['inbox', 'Inbox']]],
  ['News', [['announcements', 'Announcements'], ['countdowns', 'Countdowns'], ['highlight', 'Highlight']]],
  ['Prayer', [['prayer-times', 'Prayer times'], ['jumuah', 'Jumuah'], ['ramadan', 'Ramadan']]],
  ['Displays', [['tvs', 'TVs'], ['profiles', 'TV profiles'], ['slideshow', 'Slides'], ['overlays', 'Overlays'], ['special', 'Special screens']]],
  ['Giving', [['zeffy', 'Zeffy links'], ['zelle', 'Zelle addresses']]],
  ['General', [['contact', 'Contact'], ['social', 'Social media'], ['links', 'Short links']]],
  ['Records', [['history', 'Change history']]],
];
const PAGES = { inbox: '/admin/', history: '/admin/history/', ...Object.fromEntries(Object.keys(DISPLAY_PAGES).map((id) => [id, `/admin/${id}/`])) };
// Lucide icons (ISC licence)
const ICONS = {
  'prayer-times': '<circle cx="12" cy="12" r="10" /> <path d="M12 6v6l4 2" />',
  tvs: '<path d="m17 2-5 5-5-5" /> <rect width="20" height="15" x="2" y="7" rx="2" />',
  slideshow: '<path d="m22 11-1.296-1.296a2.4 2.4 0 0 0-3.408 0L11 16" /> <path d="M4 8a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2" /> <circle cx="13" cy="7" r="1" fill="currentColor" /> <rect x="8" y="2" width="14" height="14" rx="2" />',
  profiles: '<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" />',
  special: '<path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3z" />',
  overlays: '<rect width="20" height="16" x="2" y="4" rx="2" /> <path d="M13 13h5v3h-5zM6 15h3" />',
  countdowns: '<line x1="10" x2="14" y1="2" y2="2" /> <line x1="12" x2="15" y1="14" y2="11" /> <circle cx="12" cy="14" r="8" />',
  social: '<circle cx="18" cy="5" r="3" /> <circle cx="6" cy="12" r="3" /> <circle cx="18" cy="19" r="3" /> <line x1="8.59" x2="15.42" y1="13.51" y2="17.49" /> <line x1="15.41" x2="8.59" y1="6.51" y2="10.49" />',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /> <path d="M3 3v5h5" /> <path d="M12 7v5l4 2" />',
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12" /> <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11" />',
  announcements: '<path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" /> <path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14" /> <path d="M8 6v8" />',
  highlight: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z" />',
  jumuah: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /> <path d="M16 3.128a4 4 0 0 1 0 7.744" /> <path d="M22 21v-2a4 4 0 0 0-3-3.87" /> <circle cx="9" cy="7" r="4" />',
  ramadan: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" />',
  contact: '<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384" />',
  zeffy: '<path d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17" /> <path d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9" /> <path d="m2 16 6 6" /> <circle cx="16" cy="9" r="2.9" /> <circle cx="6" cy="5" r="3" />',
  zelle: '<rect width="20" height="12" x="2" y="6" rx="2" /> <circle cx="12" cy="12" r="2" /> <path d="M6 12h.01M18 12h.01" />',
  links: '<path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13" /> <path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11" /> <path d="m9 15 6-6" />',
};
const THEME = "(()=>{const m=document.cookie.match(/(?:^|; )theme=(light|dark)/);const d=m?m[1]==='dark':matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('theme-dark',d)})()";

function page(title, body, email, here) {
  const menu = MENU.map(([head, items]) => `<p>${head}</p><ul>${items.map(([id, name]) => `<li><a href="${PAGES[id] || `/admin/settings/#${id}`}" data-nav="${id}"${id === here ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[id]}</svg><span>${name}</span></a></li>`).join('')}</ul>`).join('');
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · ICA admin</title><link rel="icon" href="/images/logo-mark.png"><script>${THEME}</script><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/admin.css"></head><body class="adm">
<header class="top"><div class="top__bar adm__top"><a class="brand" href="/admin/" aria-label="ICA admin, inbox"><img src="/images/logo-wide.png" alt="Islamic Center of Aubrey" width="166" height="64"></a><span class="adm__badge">Admin</span><span class="adm__who">${esc(email)}</span><a class="btn btn--quiet btn--small" href="/" target="_blank" rel="noopener">View site</a></div></header>
<div class="adm__shell"><nav class="adm__side" aria-label="Admin"><button type="button" class="adm__menu" aria-expanded="false" aria-controls="adm-menu"><span>${esc(title)}</span></button><div id="adm-menu">${menu}</div></nav>
<main class="adm__main"><h1${here ? '' : ' class="adm__sr"'}>${esc(title)}</h1>${body}</main></div><script src="/admin.js"></script></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'x-frame-options': 'DENY' } });
}

// ---------- Inbox ----------
const SHORT = { contact: 'Contact', volunteer: 'Volunteers', specialization: 'Specializations', pledge: 'Construction pledges' };
const FORM_NAMES = Object.fromEntries(Object.entries(FORMS).map(([k, f]) => [k, SHORT[k] || f.title || k]));
function when(s) { const d = new Date(s.replace(' ', 'T') + 'Z'); return d.toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }); }

async function inbox(env, url, email) {
  const form = url.searchParams.get('form') || '';
  const q = form && FORM_NAMES[form] ? env.DB.prepare('SELECT * FROM submissions WHERE form = ? ORDER BY created_at DESC LIMIT 200').bind(form) : env.DB.prepare('SELECT * FROM submissions ORDER BY created_at DESC LIMIT 200');
  const { results } = await q.all();
  const counts = (await env.DB.prepare('SELECT form, COUNT(*) n FROM submissions GROUP BY form').all()).results;
  const tabs = `<p class="adm__filter"><a href="/admin/"${form ? '' : ' aria-current="page"'}>All</a>${Object.keys(FORM_NAMES).map((k) => `<a href="/admin/?form=${k}"${form === k ? ' aria-current="page"' : ''}>${esc(FORM_NAMES[k])} <span>${counts.find((c) => c.form === k)?.n || 0}</span></a>`).join('')}</p>`;
  const rows = results.map((r) => {
    let data = {}; try { data = JSON.parse(r.data || '{}'); } catch {}
    const fields = Object.entries(data).filter(([k, v]) => v && !['name', 'email', 'phone'].includes(k)).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
    return `<details class="adm__msg"><summary><span class="adm__tag">${esc(FORM_NAMES[r.form] || r.form)}</span><strong>${esc(r.name || '(no name)')}</strong><span class="muted">${esc(when(r.created_at))}</span>${r.emailed ? '' : '<span class="adm__warn">email not sent</span>'}</summary>
<dl>${r.email ? `<dt>Email</dt><dd><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></dd>` : ''}${r.phone ? `<dt>Phone</dt><dd><a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></dd>` : ''}${fields}<dt>From</dt><dd>${esc(r.ip_country || 'unknown')}</dd></dl></details>`;
  }).join('');
  const body = `<p class="lead">Messages sent through the website's forms, newest first. They are deleted automatically after 2 years.</p>${tabs}
<p><a class="btn btn--quiet" href="/admin/export.csv${form ? `?form=${form}` : ''}">Download as spreadsheet (CSV)</a></p>
${rows || '<p class="card muted">No messages yet.</p>'}`;
  return page('Inbox', body, email, 'inbox');
}

async function exportCsv(env, url) {
  const form = url.searchParams.get('form') || '';
  const q = form && FORM_NAMES[form] ? env.DB.prepare('SELECT * FROM submissions WHERE form = ? ORDER BY created_at DESC').bind(form) : env.DB.prepare('SELECT * FROM submissions ORDER BY created_at DESC');
  const { results } = await q.all();
  const keys = new Set();
  const rows = results.map((r) => { let d = {}; try { d = JSON.parse(r.data || '{}'); } catch {} Object.keys(d).forEach((k) => keys.add(k)); return { ...r, d }; });
  const extra = [...keys].filter((k) => !['name', 'email', 'phone'].includes(k));
  // Leading = + - @ would be read as formulas by spreadsheets, so they are prefixed with '.
  const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const lines = [['Form', 'Sent (UTC)', 'Name', 'Email', 'Phone', ...extra].map(cell).join(',')];
  for (const r of rows) lines.push([FORM_NAMES[r.form] || r.form, r.created_at, r.name, r.email, r.phone, ...extra.map((k) => r.d[k])].map(cell).join(','));
  return new Response(lines.join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="ica-${form || 'all'}-messages.csv"`, 'cache-control': 'no-store' } });
}

// ---------- Router ----------
export async function handleAdmin(request, env, url) {
  // A malformed token counts as not signed in.
  const email = await verifyAccess(request, env).catch((e) => { console.error('access', e); return null; });
  if (!email) return new Response('This page is only for ICA administrators. Please open it through test.aubreymasjid.org/admin/ or www.aubreymasjid.org/admin/ and sign in with your masjid Google account.', { status: 403, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex' } });
  const path = url.pathname;
  try {
    if (path === '/admin' || path === '/admin/') return inbox(env, url, email);
    if (path === '/admin/export.csv') return exportCsv(env, url);
    if (path === '/admin/links/' || path === '/admin/links') return Response.redirect(`${url.origin}/admin/settings/#links`, 302);
    if (path === '/admin/history/' || path === '/admin/history') return page('Change history', await historyBody(env, url), email, 'history');
    const display = path.split('/')[2];
    if (Object.hasOwn(DISPLAY_PAGES, display)) return page(...displayPage(display), email, display);
    if (display === 'displays') {
      if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin) return new Response('Bad origin', { status: 403 });
      return await displayData(request, env, path);
    }
    if (path === '/admin/settings/' || path === '/admin/settings') {
      if (request.method !== 'POST') return page('Site settings', await settingsBody(env), email);
      // Only accept saves sent from our own admin page.
      if (request.headers.get('Origin') !== url.origin) return new Response('Bad origin', { status: 403 });
      const result = await saveSettings(env, email, await request.json()).catch((e) => { console.error('save', e); return { ok: false, errors: [{ message: e.message }] }; });
      return Response.json(result, { headers: { 'cache-control': 'no-store' } });
    }
  } catch (e) {
    console.error('admin', e);
    return page('Something went wrong', `<p class="card">${esc(e.message)}</p><p><a href="/admin/">Back to the inbox</a></p>`, email, 'error');
  }
  return new Response('Not found', { status: 404 });
}
