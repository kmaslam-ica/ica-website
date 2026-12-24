// Admin area at /admin/: form inbox and site settings.
// Sign-in is done by Cloudflare Access (Google accounts of the masjid). Every request is checked
// again here: the Access token must be valid and issued for this app, or nothing is shown.
// Settings are saved by committing src/data/site.json to GitHub, which rebuilds the site (~2 minutes).
import FORMS from '../src/data/forms.json';
import { cleanName, nameError, targetError, targetOf } from '../src/lib/links.js';

const TEAM = 'https://ica-it.cloudflareaccess.com';
const REPO = 'kmaslam-ica/ica-website';
const FILE = 'src/data/site.json';
const LINKS = 'src/data/links.json';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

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
// Confirmations go away after 10 seconds. Problems stay, so there is time to read and fix them.
const flashBox = (html) => html.startsWith('Not saved')
  ? `<div class="container"><p class="adm__flash adm__flash--bad" role="alert">${html}</p></div>`
  : `<p class="adm__flash adm__flash--ok" role="status">${html}</p>`;

// A form field with a "?" button. The help stays hidden until the button (or "Show all help") is pressed.
const field = (id, label, input, help) => `<div class="adm__field"><div class="adm__label"><label for="${id}">${esc(label)}</label><button type="button" class="adm__q" aria-expanded="false" aria-controls="${id}-help" aria-label="Help for ${esc(label)}" title="${esc(help)}">?</button></div>${input}<p class="adm__help" id="${id}-help" hidden>${esc(help)}</p></div>`;
const HELP_ALL = '<p class="adm__helpall"><button type="button" class="btn btn--quiet" data-help-all aria-pressed="false">Show all help</button></p>';

const SCRIPT = `(() => {
  const ok = document.querySelector('.adm__flash--ok');
  if (ok) setTimeout(() => ok.remove(), 10000);
  const qs = [...document.querySelectorAll('.adm__q')];
  const all = document.querySelector('[data-help-all]');
  const show = (q, on) => { q.setAttribute('aria-expanded', on); document.getElementById(q.getAttribute('aria-controls')).hidden = !on; };
  const label = () => { if (!all) return; const on = qs.every((q) => q.getAttribute('aria-expanded') === 'true'); all.setAttribute('aria-pressed', on); all.textContent = on ? 'Hide all help' : 'Show all help'; };
  qs.forEach((q) => q.addEventListener('click', () => { show(q, q.getAttribute('aria-expanded') !== 'true'); label(); }));
  if (all) all.addEventListener('click', () => { const on = all.getAttribute('aria-pressed') !== 'true'; qs.forEach((q) => show(q, on)); label(); });
  const tab = document.querySelector('.adm__tabs [aria-current]');
  if (tab) tab.parentNode.scrollLeft = tab.offsetLeft - 24;
})();`;

function page(title, body, email, flash = '') {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · ICA admin</title><link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/base.css"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/admin.css"></head><body class="adm">
<header class="adm__bar"><div class="container adm__in"><a class="adm__brand" href="/admin/">ICA website admin</a><nav><a href="/admin/">Inbox</a><a href="/admin/settings/">Site settings</a><a href="/admin/links/">Short links</a><a href="/" target="_blank" rel="noopener">View site</a></nav><span class="adm__who">${esc(email)}</span></div></header>
${flash ? flashBox(flash) : ''}<main class="container adm__main"><h1>${esc(title)}</h1>${body}</main><script>${SCRIPT}</script></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'x-frame-options': 'DENY' } });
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
  const tabs = `<p class="adm__tabs"><a href="/admin/"${form ? '' : ' aria-current="page"'}>All</a>${Object.keys(FORM_NAMES).map((k) => `<a href="/admin/?form=${k}"${form === k ? ' aria-current="page"' : ''}>${esc(FORM_NAMES[k])} <span>${counts.find((c) => c.form === k)?.n || 0}</span></a>`).join('')}</p>`;
  const rows = results.map((r) => {
    let data = {}; try { data = JSON.parse(r.data || '{}'); } catch {}
    const fields = Object.entries(data).filter(([k, v]) => v && !['name', 'email', 'phone'].includes(k)).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
    return `<details class="adm__msg"><summary><span class="adm__tag">${esc(FORM_NAMES[r.form] || r.form)}</span><strong>${esc(r.name || '(no name)')}</strong><span class="muted">${esc(when(r.created_at))}</span>${r.emailed ? '' : '<span class="adm__warn">email not sent</span>'}</summary>
<dl>${r.email ? `<dt>Email</dt><dd><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></dd>` : ''}${r.phone ? `<dt>Phone</dt><dd><a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></dd>` : ''}${fields}<dt>From</dt><dd>${esc(r.ip_country || 'unknown')}</dd></dl></details>`;
  }).join('');
  const body = `<p class="lead">Messages sent through the website's forms, newest first. They are deleted automatically after 2 years.</p>${tabs}
<p><a class="btn btn--quiet" href="/admin/export.csv${form ? `?form=${form}` : ''}">Download as spreadsheet (CSV)</a></p>
${rows || '<p class="card muted">No messages yet.</p>'}`;
  return page('Inbox', body, email);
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

// ---------- Settings ----------
// Each field: [path in site.json, label, help, kind]
const SECTIONS = [
  ['Announcement banner', 'A strip at the top of every page, for news that cannot wait.', [
    ['notice.type', 'Type', 'Sets the look of the banner. General: a soft sand strip. Urgent alert: red, and starts with "Urgent:". Use it only for safety or a sudden closure. Schedule change: yellow, for moved or cancelled prayers and classes. Janazah: a quiet dark strip that starts with "Inna lillahi wa inna ilayhi raji\'un." Celebration: purple, for Eid and good news.', 'select', { general: 'General announcement', urgent: 'Urgent alert', schedule: 'Schedule change', janazah: 'Janazah (someone has passed away)', celebration: 'Celebration (Eid, good news)' }],
    ['notice.text', 'Announcement', 'One or two short sentences, for example "Eid prayer is at 8 AM in the masjid parking lot." For a janazah, give the name (with the family\'s permission), then the time and place of the prayer. To take the banner down, empty this box and save.', 'textarea'],
    ['notice.link', 'Link (optional)', 'Adds a "Details" link after the announcement. Paste a full address starting with https://, or a page of this site such as /ramadan/. Leave it empty if there is nothing more to read.', 'url'],
    ['notice.until', 'Hide after (optional)', 'The last day the banner should show. It disappears by itself the next day. If you leave this empty, the banner stays until you remove the text.', 'date'],
  ]],
  ['Home page highlight', 'One big message on the home page, for a campaign or a special event. It can be a section on the page, a pop-up, or both.', [
    ['highlight.show', 'Show as', 'Section: a purple band under the prayer times, with a button. Pop-up: a box that opens over the home page. Each visitor sees it once, until you change the message. Use pop-ups rarely, because most people come to check prayer times. Off: nothing shows, and your text is kept for later.', 'select', { off: 'Off', section: 'Section on the page', popup: 'Pop-up', both: 'Section and pop-up' }],
    ['highlight.title', 'Title', 'A few words that say what this is about, for example "Building for Generations dinner".', 'text'],
    ['highlight.text', 'Message', 'One or two sentences: what it is, when it is, and why it matters.', 'textarea'],
    ['highlight.button', 'Button text (optional)', 'What the button says, for example "Get tickets" or "Donate now". Fill in the button link too, or leave both empty.', 'text'],
    ['highlight.link', 'Button link (optional)', 'The page the button opens. Paste a full address starting with https://, or a page of this site such as /ramadan/.', 'url'],
    ['highlight.from', 'Start showing (optional)', 'The first day it shows. Leave it empty to start right away.', 'date'],
    ['highlight.until', 'Hide after (optional)', 'The last day it shows. If you leave it empty, it stays until you switch it off.', 'date'],
  ]],
  ['Jumuah', 'Times shown on the home page and the Prayer times page.', [
    ['jumuah.0.khutbah', '1st Jumuah: khutbah', 'When the first khutbah starts. Write it the way visitors should read it, for example 1:35 PM.', 'text'],
    ['jumuah.0.salah', '1st Jumuah: prayer', 'When the first Jumuah prayer starts, after the khutbah. For example 1:50 PM.', 'text'],
    ['jumuah.1.khutbah', '2nd Jumuah: khutbah', 'When the second khutbah starts, for example 2:30 PM.', 'text'],
    ['jumuah.1.salah', '2nd Jumuah: prayer', 'When the second Jumuah prayer starts, for example 2:45 PM.', 'text'],
  ]],
  ['Ramadan', 'Shown on the Ramadan page.', [
    ['ramadan.start', 'Expected first day', 'Shown on the Ramadan page and the home page. Include the day and year, for example Monday, February 8, 2027.', 'text'],
    ['ramadan.taraweeh', 'Taraweeh time', 'A full sentence, for example "Taraweeh starts right after Isha, at about 8:15 PM." While this is empty, the page says the start time is to be confirmed.', 'textarea'],
    ['ramadan.schedule', 'Daily schedule', 'Isha and Taraweeh times, or anything else people should know about the nights. While this is empty, the page says it is to be confirmed.', 'textarea'],
    ['ramadan.eid', 'Eid-ul-Fitr', 'Where Eid prayer is, when takbeer starts and when the prayer starts. While this is empty, the page says it is to be confirmed.', 'textarea'],
    ['ramadan.zakatFitrOrgs', 'Zakat-ul-Fitr organizations', 'Names of the organizations people can give Zakat-ul-Fitr through, separated by commas. ICA does not collect it. While this is empty, the page says the list is coming.', 'textarea'],
    ['ramadan.iftarSponsor', 'Iftar sponsorship link', 'The page that opens when someone presses "Sponsor an iftar". Copy the address from Zeffy.', 'url'],
  ]],
  ['Contact', 'How people reach the masjid.', [
    ['phone', 'Phone', 'Shown at the bottom of every page and on the Contact, Donate and Services pages. On a phone, tapping it starts a call.', 'text'],
    ['email', 'Main email', 'The address visitors see at the bottom of every page and on the Contact page. Messages from the website forms still go to contact@aubreymasjid.org, even if you change this.', 'email'],
    ['social.WhatsApp', 'WhatsApp group link', 'Used by every WhatsApp button and by the short link /social-whatsapp. To get it, open the group in WhatsApp, tap its name, then "Invite via link".', 'url'],
    ['imamBooking', 'Imam booking page', 'Opens when someone presses "Book a time with the Imam". Copy the booking page link from the appointments@ Google Calendar.', 'url'],
  ]],
  ['Zeffy links', 'Where the "Give", "Register" and "Sign up" buttons go. Copy each address from Zeffy.', [
    ['zeffy.operations', 'Masjid operations', 'For everyday costs such as rent and utilities. Used on the Donate and Fundraisers pages.', 'url'],
    ['zeffy.zakat', 'Zakat', 'For annual Zakat. Used on the Donate and Ramadan pages.', 'url'],
    ['zeffy.sadaqa', 'Sadaqah', 'For general charity. Used on the Donate and Ramadan pages.', 'url'],
    ['zeffy.construction', 'Construction', 'For building our own masjid. Used on the Donate and Fundraisers pages.', 'url'],
    ['zeffy.fundraiser', 'Fall fundraiser tickets', 'Dinner tickets for the fall fundraiser, Building for Generations. Update it each year on the Zeffy event you create.', 'url'],
    ['zeffy.fallPledge', 'Fall fundraiser online giving', 'Opens from "Give online now" in the fall fundraiser section. The short link /pledge is separate: change it under Short links.', 'url'],
    ['zeffy.membership', 'Membership', 'The yearly membership sign-up. Used on the About and Donate pages.', 'url'],
    ['zeffy.newsletter', 'Newsletter', 'The email newsletter sign-up. Used at the bottom of every page and on the Donate and Watch pages.', 'url'],
    ['zeffy.maktab', 'Maktab registration', 'Opens from "Register for Maktab" on the Classes page.', 'url'],
    ['zeffy.hifdh', 'Hifdh registration', 'Opens from "Register for Hifdh" on the Classes page.', 'url'],
    ['zeffy.sponsorEducation', 'Sponsor educational programs', 'Pays for classes and financial assistance. Used on the Classes and Donate pages.', 'url'],
  ]],
  ['Zelle addresses', 'Shown on the Donate page with Copy buttons. Check each one twice: money sent to a wrong address is hard to get back.', [
    ['zelle.operations', 'Masjid operations', 'The email enrolled in Zelle for everyday masjid costs.', 'email'],
    ['zelle.zakat', 'Zakat', 'The email enrolled in Zelle for Zakat.', 'email'],
    ['zelle.sadaqa', 'Sadaqah', 'The email enrolled in Zelle for general charity.', 'email'],
    ['zelle.construction', 'Construction', 'The email enrolled in Zelle for building our masjid.', 'email'],
  ]],
];
// One page per group: /admin/settings/?group=jumuah
const slug = (t) => t.toLowerCase().replace(/[^a-z]+/g, '-');
const sectionFor = (url) => SECTIONS.find(([t]) => slug(t) === url.searchParams.get('group')) || SECTIONS[0];
const get = (o, path) => path.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
function set(o, path, v) { const ks = path.split('.'); let x = o; for (const k of ks.slice(0, -1)) { if (x[k] == null) x[k] = {}; x = x[k]; } x[ks.at(-1)] = v; }

async function github(env, method, path, body) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${path}`, { method, headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'ICA-Website-Admin', 'X-GitHub-Api-Version': '2022-11-28' }, body: body && JSON.stringify(body) });
  if (r.status === 409) throw new Error('Someone else saved a change at the same moment, so yours was not saved. Go back and try again.');
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
const fromB64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), (c) => c.charCodeAt(0)));
const toB64 = (s) => { let bin = ''; for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b); return btoa(bin); };

async function readJson(env, file) {
  const f = await github(env, 'GET', `contents/${file}?ref=main`);
  return { sha: f.sha, data: JSON.parse(fromB64(f.content)) };
}
const readSite = (env) => readJson(env, FILE);

async function settings(env, email, url, { flash, typed, saved } = {}) {
  const current = sectionFor(url);
  if (!env.GITHUB_TOKEN) return page('Site settings', '<p class="card">Saving settings is not switched on yet: the site needs a GitHub access key (GITHUB_TOKEN). Ask the IT team.</p>', email);
  // After a save, show what was saved: GitHub can briefly return the previous version.
  const data = saved || (await readSite(env)).data;
  if (typed) for (const [k] of current[2]) if (typed.has(k)) set(data, k, String(typed.get(k)));
  const tabs = `<nav class="adm__tabs adm__tabs--panel" aria-label="Settings groups">${SECTIONS.map(([t]) => `<a href="/admin/settings/?group=${slug(t)}"${t === current[0] ? ' aria-current="page"' : ''}>${esc(t)}</a>`).join('')}</nav>`;
  const html = [current].map(([title, help, fields]) => `<fieldset class="card adm__set"><legend>${esc(title)}</legend><p class="muted small">${esc(help)}</p>${HELP_ALL}${fields.map(([path, label, hint, kind, options]) => {
    const v = get(data, path) ?? '';
    const id = 'f-' + path.replace(/\./g, '-');
    const input = kind === 'select' ? `<select id="${id}" name="${path}">${Object.entries(options).map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`
      : kind === 'textarea' ? `<textarea id="${id}" name="${path}" rows="2">${esc(v)}</textarea>` : `<input id="${id}" name="${path}" type="${kind === 'url' ? 'text' : kind}" value="${esc(v)}"${kind === 'url' ? ' inputmode="url"' : ''}>`;
    return field(id, label, input, hint);
  }).join('')}</fieldset>`).join('');
  const body = `<p class="lead">Change the details below and press Save. Each group is saved on its own, and the website updates itself about 2 minutes later.</p>${tabs}<form method="post" action="/admin/settings/?group=${slug(current[0])}" class="adm__settings">${html}<p class="adm__save"><button class="btn btn--primary" type="submit">Save and publish</button></p></form>
<script>
// Ask before leaving a group with unsaved changes.
(() => { const f = document.querySelector('.adm__settings'); let dirty = ${typed ? 'true' : 'false'};
f.addEventListener('input', () => { dirty = true; }); f.addEventListener('submit', () => { dirty = false; });
addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); }); })();
</script>`;
  return page('Site settings', body, email, flash);
}

async function saveSettings(request, env, email, url) {
  if (!env.GITHUB_TOKEN) return new Response('Not configured', { status: 503 });
  const form = await request.formData();
  const { sha, data } = await readSite(env);
  const changed = [];
  const errors = [];
  for (const [path, label, , kind, options] of sectionFor(url)[2]) {
    if (!form.has(path)) continue;
    const v = String(form.get(path)).replace(/\r\n/g, '\n').trim().slice(0, 1000);
    if (kind === 'select' && !Object.hasOwn(options, v)) { errors.push(`${label}: pick one from the list`); continue; }
    if (v && kind === 'url' && !/^(https:\/\/|\/(?!\/))/.test(v)) { errors.push(`${label}: links must start with https:// or /`); continue; }
    if (v && kind === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) { errors.push(`${label}: not a date`); continue; }
    if ((get(data, path) ?? '') !== v) { set(data, path, v); changed.push(label); }
  }
  const h = data.highlight;
  if (sectionFor(url)[2].some(([path]) => path === 'highlight.show')) {
    if (h.show !== 'off' && !h.title) errors.push('Add a title, or set "Show as" to Off');
    if (!h.button !== !h.link) errors.push('Fill in both the button text and the button link, or leave both empty');
    if (h.from && h.until && h.from > h.until) errors.push('"Start showing" is later than "Hide after"');
  }
  if (errors.length) return settings(env, email, url, { flash: `Not saved. ${errors.map(esc).join(' · ')}`, typed: form });
  if (!changed.length) return settings(env, email, url, { flash: 'Nothing changed.' });
  await github(env, 'PUT', `contents/${FILE}`, {
    message: `Admin: ${changed.join(', ')}\n\nChanged in /admin/ by ${email}`,
    content: toB64(JSON.stringify(data, null, 2) + '\n'), sha, branch: 'main',
  });
  return settings(env, email, url, { flash: `Saved: ${changed.map(esc).join(', ')}. The website will show it in about 2 minutes.`, saved: data });
}

// ---------- Short links ----------
async function links(env, email, { flash, saved, typed = {} } = {}) {
  if (!env.GITHUB_TOKEN) return page('Short links', '<p class="card">Saving is not switched on yet: the site needs a GitHub access key (GITHUB_TOKEN). Ask the IT team.</p>', email);
  const [site, list] = await Promise.all([readSite(env), saved ? { data: saved } : readJson(env, LINKS)]);
  const rows = list.data.map((l) => {
    const to = targetOf(l, site.data);
    const id = 'l-' + l.from.slice(1);
    return `<form method="post" class="adm__link"><input type="hidden" name="from" value="${esc(l.from)}"><label for="${esc(id)}">${esc(l.from)}</label>${l.setting
      ? `<span class="adm__follow"><a href="${esc(to)}" target="_blank" rel="noopener">${esc(to)}</a><span class="small muted">Follows the WhatsApp link in <a href="/admin/settings/?group=contact">Site settings, Contact</a></span></span>`
      : `<input id="${esc(id)}" name="to" type="text" inputmode="url" value="${esc(to)}" required>`}<span class="adm__acts">${l.setting ? '' : '<button class="btn btn--quiet" name="do" value="change">Save</button>'}<button class="btn btn--quiet" name="do" value="remove" formnovalidate aria-label="Remove ${esc(l.from)}">Remove</button></span></form>`;
  }).join('');
  const body = `<p class="lead">Easy addresses for flyers and QR codes. For example, aubreymasjid.org/pledge opens the pledge page. Changes go live about 2 minutes after you save.</p>
<form method="post" class="card adm__add"><h2>Add a short link</h2>
${field('new-from', 'Short name', `<input id="new-from" name="from" type="text" autocapitalize="none" autocomplete="off" required value="${esc(typed.from)}">`, 'The part after the slash. For example, type iftar to create aubreymasjid.org/iftar. Use letters, numbers and dashes only.')}
${field('new-to', 'Opens', `<input id="new-to" name="to" type="text" inputmode="url" required value="${esc(typed.to)}">`, 'The page people should land on. Paste a full address starting with https://, or a page of this site such as /ramadan/.')}
<p><button class="btn btn--primary" name="do" value="add">Add and publish</button></p></form>
<h2 class="adm__h2">Current short links</h2>${rows || '<p class="card muted">No short links yet.</p>'}`;
  return page('Short links', body, email, flash);
}

async function saveLinks(request, env, email) {
  if (!env.GITHUB_TOKEN) return new Response('Not configured', { status: 503 });
  const form = await request.formData();
  const action = form.get('do');
  const from = cleanName(form.get('from') || '');
  const to = String(form.get('to') || '').trim();
  const { sha, data } = await readJson(env, LINKS);
  const at = data.findIndex((l) => l.from === from);
  const refuse = (why) => links(env, email, { flash: `Not saved. ${esc(why)}`, saved: data, typed: action === 'add' ? { from: form.get('from'), to } : {} });

  let done;
  if (action === 'add') {
    if (at >= 0) return refuse(`${from} already exists. Change it in the list below.`);
    const bad = nameError(from) || targetError(to);
    if (bad) return refuse(bad);
    data.push({ from, to });
    done = `Added ${from}`;
  } else if (at < 0) {
    return refuse(`${from} is not in the list any more.`);
  } else if (action === 'change') {
    if (data[at].setting) return refuse(`${from} follows a link in Site settings. Change it there.`);
    if (targetError(to)) return refuse(targetError(to));
    if (data[at].to === to) return links(env, email, { flash: 'Nothing changed.', saved: data });
    data[at].to = to;
    done = `Changed ${from}`;
  } else if (action === 'remove') {
    const old = data[at].to;
    data.splice(at, 1);
    done = `Removed ${from}${old ? ` (it opened ${old})` : ''}`;
  } else return new Response('Unknown action', { status: 400 });

  await github(env, 'PUT', `contents/${LINKS}`, {
    message: `Admin: ${done.replace(/ \(it opened .*/, '')}\n\nChanged in /admin/ by ${email}`,
    content: toB64(JSON.stringify(data, null, 2) + '\n'), sha, branch: 'main',
  });
  return links(env, email, { flash: `${esc(done)}. The website will update in about 2 minutes.`, saved: data });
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
    if (path === '/admin/links/' || path === '/admin/links') {
      if (request.method === 'POST') {
        if (request.headers.get('Origin') !== url.origin) return new Response('Bad origin', { status: 403 });
        return await saveLinks(request, env, email);
      }
      return await links(env, email);
    }
    if (path === '/admin/settings/' || path === '/admin/settings') {
      if (request.method === 'POST') {
        // Only accept saves sent from our own admin page.
        if (request.headers.get('Origin') !== url.origin) return new Response('Bad origin', { status: 403 });
        return await saveSettings(request, env, email, url);
      }
      return await settings(env, email, url);
    }
  } catch (e) {
    console.error('admin', e);
    return page('Something went wrong', `<p class="card">${esc(e.message)}</p><p><a href="/admin/">Back to the inbox</a></p>`, email);
  }
  return new Response('Not found', { status: 404 });
}
