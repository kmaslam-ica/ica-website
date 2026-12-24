// Site settings in /admin/settings/: one page with every group, saved together.
// A save is one commit to GitHub (site.json, links.json and any new picture), so the site is built once.
// The page itself is drawn here; public/admin.js fills in the values, tracks changes and sends them.
import { cleanName, nameError, targetError, targetOf } from '../src/lib/links.js';
import { socialError } from '../src/lib/social.js';
import { NOTICES } from '../src/lib/notices.js';

const REPO = 'kmaslam-ica/ica-website';
const SITE = 'src/data/site.json';
const LINKS = 'src/data/links.json';
const MAX_NOTICES = 6;
const MAX_COUNTDOWNS = 3;

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- What can be changed ----------
// Each group: [id, title, intro, fields]. Each field: [path in site.json, label, help, kind, options]
const SECTIONS = [
  ['highlight', 'Home page highlight', 'One big message on the home page, for a campaign or a special event. It can be a section on the page, a pop-up, or both.', [
    ['highlight.show', 'Show as', 'Section: a purple band under the prayer times, with a button. Pop-up: a box that opens over the home page. Each visitor sees it once, until you change the message. Use pop-ups rarely, because most people come to check prayer times. Off: nothing shows, and your text is kept for later.', 'select', { off: 'Off', section: 'Section on the page', popup: 'Pop-up', both: 'Section and pop-up' }],
    ['highlight.title', 'Title', 'A few words that say what this is about, for example "Building for Generations dinner".', 'text'],
    ['highlight.text', 'Message', 'One or two sentences: what it is, when it is, and why it matters.', 'textarea'],
    ['highlight.image', 'Picture (optional)', 'A flyer or photo from your computer or phone. In the section it sits beside the text, and in the pop-up it sits under the title. The whole picture is shown, so tall flyers work too. JPG or PNG.', 'image'],
    ['highlight.imageAlt', 'Picture description', 'One sentence that says what the picture shows, including any date or time written on it. It is read aloud to people who cannot see the picture. Needed when there is a picture.', 'text'],
    ['highlight.button', 'Button text (optional)', 'What the button says, for example "Get tickets" or "Donate now". Fill in the button link too, or leave both empty.', 'text'],
    ['highlight.link', 'Button link (optional)', 'The page the button opens. Paste a full address starting with https://, or a page of this site such as /ramadan/.', 'url'],
    ['highlight.from', 'Start showing (optional)', 'The first day it shows. Leave it empty to start right away.', 'date'],
    ['highlight.until', 'Hide after (optional)', 'The last day it shows. If you leave it empty, it stays until you switch it off.', 'date'],
  ]],
  ['jumuah', 'Jumuah', 'Times shown on the home page and the Prayer times page.', [
    ['jumuah.0.khutbah', '1st Jumuah: khutbah', 'When the first khutbah starts. Write it the way visitors should read it, for example 1:35 PM.', 'text'],
    ['jumuah.0.salah', '1st Jumuah: prayer', 'When the first Jumuah prayer starts, after the khutbah. For example 1:50 PM.', 'text'],
    ['jumuah.1.khutbah', '2nd Jumuah: khutbah', 'When the second khutbah starts, for example 2:30 PM.', 'text'],
    ['jumuah.1.salah', '2nd Jumuah: prayer', 'When the second Jumuah prayer starts, for example 2:45 PM.', 'text'],
  ]],
  ['ramadan', 'Ramadan', 'Shown on the Ramadan page.', [
    ['ramadan.start', 'Expected first day', 'Shown on the Ramadan page and the home page. Include the day and year, for example Monday, February 8, 2027.', 'text'],
    ['ramadan.taraweeh', 'Taraweeh time', 'A full sentence, for example "Taraweeh starts right after Isha, at about 8:15 PM." While this is empty, the page says the start time is to be confirmed.', 'textarea'],
    ['ramadan.schedule', 'Daily schedule', 'Isha and Taraweeh times, or anything else people should know about the nights. While this is empty, the page says it is to be confirmed.', 'textarea'],
    ['ramadan.eid', 'Eid-ul-Fitr', 'Where Eid prayer is, when takbeer starts and when the prayer starts. While this is empty, the page says it is to be confirmed.', 'textarea'],
    ['ramadan.zakatFitrOrgs', 'Zakat-ul-Fitr organizations', 'Names of the organizations people can give Zakat-ul-Fitr through, separated by commas. ICA does not collect it. While this is empty, the page says the list is coming.', 'textarea'],
    ['ramadan.iftarSponsor', 'Iftar sponsorship link', 'The page that opens when someone presses "Sponsor an iftar". Copy the address from Zeffy.', 'url'],
  ]],
  ['contact', 'Contact', 'How people reach the masjid.', [
    ['phone', 'Phone', 'Shown at the bottom of every page and on the Contact, Donate and Services pages. On a phone, tapping it starts a call.', 'text'],
    ['email', 'Main email', 'The address visitors see at the bottom of every page and on the Contact page. Messages from the website forms still go to contact@aubreymasjid.org, even if you change this.', 'email'],
    ['imamBooking', 'Imam booking page', 'Opens when someone presses "Book a time with the Imam". Copy the booking page link from the appointments@ Google Calendar.', 'url'],
  ]],
  ['social', 'Social media', 'Paste an address to show that network at the bottom of every page and on the Contact and Watch pages. Empty ones stay hidden everywhere.', [
    ['social.WhatsApp', 'WhatsApp group', 'Used by every WhatsApp button and by the short link /social-whatsapp. To get it, open the group in WhatsApp, tap its name, then "Invite via link".', 'url'],
    ['social.YouTube', 'YouTube channel', 'Also decides which channel the live stream and latest videos come from, and where /social-youtube goes. It must contain the channel code, like https://www.youtube.com/channel/UC... To find the code, sign in to YouTube and open youtube.com/account_advanced.', 'url'],
    ['social.Instagram', 'Instagram', 'The address of your profile, for example https://www.instagram.com/islamiccenterofaubrey/.', 'url'],
    ['social.Facebook', 'Facebook', 'The address of your page, for example https://www.facebook.com/islamiccenterofaubrey/.', 'url'],
    ['social.X', 'X (Twitter)', 'The address of your profile, for example https://x.com/yourname.', 'url'],
    ['social.TikTok', 'TikTok', 'The address of your profile, for example https://www.tiktok.com/@yourname.', 'url'],
    ['social.Telegram', 'Telegram', 'The address of your channel or group, for example https://t.me/yourname.', 'url'],
    ['social.LinkedIn', 'LinkedIn', 'The address of your page, for example https://www.linkedin.com/company/yourname/.', 'url'],
  ]],
  ['zeffy', 'Zeffy links', 'Where the "Give", "Register" and "Sign up" buttons go. Copy each address from Zeffy.', [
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
  ['zelle', 'Zelle addresses', 'Shown on the Donate page with Copy buttons. Check each one twice: money sent to a wrong address is hard to get back.', [
    ['zelle.operations', 'Masjid operations', 'The email enrolled in Zelle for everyday masjid costs.', 'email'],
    ['zelle.zakat', 'Zakat', 'The email enrolled in Zelle for Zakat.', 'email'],
    ['zelle.sadaqa', 'Sadaqah', 'The email enrolled in Zelle for general charity.', 'email'],
    ['zelle.construction', 'Construction', 'The email enrolled in Zelle for building our masjid.', 'email'],
  ]],
];
const FIELDS = new Map(SECTIONS.flatMap(([group, , , fields]) => fields.map(([path, label, , kind, options]) => [path, { group, label, kind, options }])));
const groupName = (id) => SECTIONS.find(([g]) => g === id)?.[1] || 'Announcements';
FIELDS.set('noticeMode', { group: 'announcements', label: 'When there is more than one', kind: 'select', options: { stack: 'All at once', rotate: 'One at a time' } });

const get = (o, path) => path.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
function set(o, path, v) { const ks = path.split('.'); let x = o; for (const k of ks.slice(0, -1)) { if (x[k] == null) x[k] = {}; x = x[k]; } x[ks.at(-1)] = v; }

// ---------- GitHub ----------
const BUSY = 'Someone else saved a change at the same moment, so yours was not saved. Press Save again.';
// Fine-grained keys expire. GitHub says when in every answer, so the settings page can warn in time.
let keyExpires = null;
async function github(env, method, path, body) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${path}`, { method, headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'ICA-Website-Admin', 'X-GitHub-Api-Version': '2022-11-28' }, body: body && JSON.stringify(body) });
  const exp = r.headers.get('github-authentication-token-expiration');
  if (exp) keyExpires = Date.parse(exp.replace(' UTC', 'Z').replace(' ', 'T').replace(/ ([+-]\d{4})$/, '$1')) || null;
  if (r.status === 401) throw new Error("The website's GitHub key no longer works. It has probably expired. Nothing was saved. The IT team can replace it: see \"GitHub key\" in the README.");
  if (r.status === 409 || (method === 'PATCH' && r.status === 422)) throw new Error(BUSY);
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
const fromB64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), (c) => c.charCodeAt(0)));

async function readAll(env) {
  const head = (await github(env, 'GET', 'git/ref/heads/main')).object.sha;
  const [site, links] = await Promise.all([SITE, LINKS].map(async (f) => JSON.parse(fromB64((await github(env, 'GET', `contents/${f}?ref=${head}`)).content))));
  return { head, site, links };
}

// Puts all files into a single commit on main. files: [{ path, text }] or [{ path, base64 }]
async function commit(env, head, files, message) {
  const base = await github(env, 'GET', `git/commits/${head}`);
  const tree = await Promise.all(files.map(async (f) => {
    const entry = { path: f.path, mode: '100644', type: 'blob' };
    if (f.text != null) return { ...entry, content: f.text };
    return { ...entry, sha: (await github(env, 'POST', 'git/blobs', { content: f.base64, encoding: 'base64' })).sha };
  }));
  const newTree = await github(env, 'POST', 'git/trees', { base_tree: base.tree.sha, tree });
  const made = await github(env, 'POST', 'git/commits', { message, tree: newTree.sha, parents: [head] });
  // Refused by GitHub if someone else saved in between, so nobody's change is overwritten.
  await github(env, 'PATCH', 'git/refs/heads/main', { sha: made.sha, force: false });
}

// What the page works with: plain values by path, plus the two lists.
const state = ({ site, links }) => ({
  values: Object.fromEntries([...FIELDS.keys()].map((p) => [p, String(get(site, p) ?? '')])),
  notices: site.notices || [],
  countdowns: site.countdowns || [],
  links: links.map((l) => (l.setting ? { from: l.from, to: targetOf(l, site), setting: l.setting } : { from: l.from, to: l.to })),
});

// ---------- Page ----------
const input = (id, name, kind, options) => {
  const at = `id="${id}" name="${name}" aria-describedby="${id}-help"`;
  if (kind === 'select') return `<select ${at}>${Object.entries(options).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select>`;
  if (kind === 'textarea') return `<textarea ${at} rows="2"></textarea>`;
  if (kind === 'image') return `<div class="adm__pic" data-image="${name}"><img alt="" hidden><p class="small muted" data-image-note hidden></p><div class="adm__picacts"><label class="btn btn--quiet btn--small" for="${id}" data-image-label>Choose a picture</label><input type="file" id="${id}" accept="image/*" aria-describedby="${id}-help"><button type="button" class="btn btn--quiet btn--small" data-image-remove hidden>Remove</button></div></div>`;
  return `<input ${at} type="${['url', 'number'].includes(kind) ? 'text' : kind}"${kind === 'url' ? ' inputmode="url"' : kind === 'number' ? ' inputmode="numeric"' : ''}>`;
};
const row = (id, label, control, help) => `<div class="adm__field"><label for="${id}">${esc(label)}</label><div class="adm__control">${control}<p class="adm__help" id="${id}-help">${esc(help)}</p></div></div>`;
const panel = (id, title, intro, body) => `<section class="adm__panel" id="panel-${id}" data-panel="${id}" data-title="${esc(title)}" hidden><h2 tabindex="-1">${esc(title)}</h2><p class="adm__intro">${esc(intro)}</p>${body}</section>`;

const NOTICE_FIELDS = [
  ['type', 'Type', 'Sets the look. Urgent alert is red, always comes first and never rotates away: use it only for safety or a sudden closure. Janazah is a quiet dark strip.', 'select', Object.fromEntries(Object.entries(NOTICES).map(([k, n]) => [k, n.name]))],
  ['text', 'Message', 'One or two short sentences, for example "Eid prayer is at 8 AM in the masjid parking lot." For a janazah, give the name (with the family\'s permission), then the time and place of the prayer.', 'textarea'],
  ['link', 'Link (optional)', 'Adds a "Details" link after the message. Paste a full address starting with https://, or a page of this site such as /ramadan/.', 'url'],
  ['from', 'Start showing (optional)', 'The first day it shows. Leave it empty to start right away.', 'date'],
  ['until', 'Hide after (optional)', 'The last day it shows. If you leave it empty, it stays until you remove it.', 'date'],
];
const noticesPanel = () => panel('announcements', 'Announcements', 'A strip at the top of every page, for news that cannot wait. Up to 6 at a time.', `
<fieldset class="adm__mode"><legend>When there is more than one</legend>
<label><input type="radio" name="noticeMode" value="stack"><span><strong>Show all at once</strong><small>Stacked, one under the other</small></span></label>
<label><input type="radio" name="noticeMode" value="rotate"><span><strong>Rotate</strong><small>One at a time, changing every 7 seconds</small></span></label></fieldset>
<p class="adm__help">Visitors can pause a rotating announcement or step through them. Urgent alerts stay at the top either way.</p>
<div id="notice-list"></div><p class="adm__empty" id="notice-empty" hidden>No announcements. The strip is hidden on the website.</p>
<p><button type="button" class="btn btn--quiet" id="notice-add">Add an announcement</button></p>
<template id="notice-tpl"><article class="adm__item"><header><strong data-n></strong><span class="adm__state" data-state></span><span class="adm__acts"><button type="button" data-do="up">Move up</button><button type="button" data-do="down">Move down</button><button type="button" data-do="remove">Remove</button></span></header>
<div class="notice adm__preview" data-preview><div class="notice__in"><p><strong class="notice__lead"></strong> <span></span> <u>Details</u></p></div></div>
${NOTICE_FIELDS.map(([k, label, help, kind, options]) => row(`n-ID-${k}`, label, input(`n-ID-${k}`, `n.${k}`, kind, options), help)).join('')}</article></template>`);

const COUNT_PAGES = { '': 'Home page only', ramadan: 'Home and Ramadan pages', fundraiser: 'Home and Fundraisers pages' };
const COUNT_FIELDS = [
  ['title', 'Title', 'What people are waiting for, for example "Ramadan 1448 begins" or "Building for Generations dinner".', 'text'],
  ['date', 'Date', 'The day it happens, or the last day of a fundraiser. The website counts down to it, says "Today" on the day itself, and removes the countdown by itself the next day. Leave it empty for a fundraiser without an end date.', 'date'],
  ['time', 'Time (optional)', 'Add it to count hours and minutes too. Without a time, only days are counted. Texas time.', 'time'],
  ['goal', 'Fundraising goal in dollars (optional)', 'Shows a progress bar. Whole dollars, for example 250000. Leave it empty if this is not a fundraiser.', 'number'],
  ['raised', 'Raised so far in dollars', 'Shown next to the goal. It does not update by itself: copy the total from Zeffy whenever you want to refresh it, and add gifts made another way, such as Zelle.', 'number'],
  ['text', 'Short note (optional)', 'One sentence, for example "Expected first day, depending on the moon sighting."', 'textarea'],
  ['button', 'Button text (optional)', 'What the button says, for example "Give now". Fill in the button link too, or leave both empty.', 'text'],
  ['link', 'Button link (optional)', 'The page the button opens. Paste a full address starting with https://, or a page of this site such as /ramadan/.', 'url'],
  ['page', 'Show on', 'Every countdown is on the home page, under the prayer times. It can also be at the top of the Ramadan page or the Fundraisers page.', 'select', COUNT_PAGES],
];
const countdownsPanel = () => panel('countdowns', 'Countdowns', 'Count down to a day such as the start of Ramadan, show progress to a fundraising goal, or both together. Up to 3 at a time.', `
<div id="count-list"></div><p class="adm__empty" id="count-empty" hidden>No countdowns. Nothing is shown on the website.</p>
<p><button type="button" class="btn btn--quiet" id="count-add">Add a countdown</button></p>
<template id="count-tpl"><article class="adm__item"><header><strong data-n></strong><span class="adm__state" data-state></span><span class="adm__acts"><button type="button" data-do="up">Move up</button><button type="button" data-do="down">Move down</button><button type="button" data-do="remove">Remove</button></span></header>
${COUNT_FIELDS.map(([k, label, help, kind, options]) => row(`c-ID-${k}`, label, input(`c-ID-${k}`, `c.${k}`, kind, options), help)).join('')}</article></template>`);

const linksPanel = () => panel('links', 'Short links', 'Easy addresses for flyers and QR codes. For example, aubreymasjid.org/pledge opens the pledge page.', `
<div class="adm__linkhead" aria-hidden="true"><span>Short name</span><span>Opens</span></div>
<div id="link-list"></div><p><button type="button" class="btn btn--quiet" id="link-add">Add a short link</button></p>
<p class="adm__help">The short name is the part after the slash, with letters, numbers and dashes only: iftar makes aubreymasjid.org/iftar. It opens a full address starting with https://, or a page of this site such as /ramadan/.</p>
<template id="link-tpl"><div class="adm__link"><span class="adm__slash"><span aria-hidden="true">/</span><input type="text" name="l.from" aria-label="Short name" autocapitalize="none" autocomplete="off" spellcheck="false"></span><input type="text" name="l.to" aria-label="Opens" inputmode="url"><span class="adm__follow small muted" hidden>Follows the <span></span> link under <a href="#social">Social media</a></span><span class="adm__acts"><button type="button" data-do="remove">Remove</button></span></div></template>`);

const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');

export async function settingsBody(env) {
  if (!env.GITHUB_TOKEN) return '<p class="card">Saving settings is not switched on yet: the site needs a GitHub access key (GITHUB_TOKEN). Ask the IT team.</p>';
  const panels = SECTIONS.map(([id, title, intro, fields]) => panel(id, title, intro, `<div class="adm__rows">${fields.map(([path, label, help, kind, options]) => { const f = 'f-' + path.replace(/\./g, '-'); return row(f, label, input(f, path, kind, options), help); }).join('')}</div>`));
  const data = await readAll(env);
  const days = keyExpires ? Math.floor((keyExpires - Date.now()) / 864e5) : 999;
  const warn = days <= 30 ? `<p class="adm__flash adm__keywarn">The website's GitHub key expires on ${new Date(keyExpires).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'long', day: 'numeric' })}. After that, saving here stops working. The IT team can replace it: see "GitHub key" in the README.</p>` : '';
  return `${warn}<div class="adm__switchrow"><button type="button" class="adm__switch" role="switch" aria-checked="false" id="help-switch"><span class="adm__track"></span>Show help</button></div>
<div class="adm__flash adm__flash--bad" role="alert" id="errors" hidden></div>
<form id="settings" novalidate autocomplete="off">${noticesPanel()}${countdownsPanel()}${panels.join('')}${linksPanel()}</form>
<div class="adm__savebar" id="savebar" hidden><p role="status"><strong id="save-count"></strong><span id="save-where"></span></p><button type="button" class="btn btn--quiet" id="discard">Discard</button><button type="submit" form="settings" class="btn btn--primary" id="save">Save and publish</button></div>
<script type="application/json" id="state">${json({ ...state(data), leads: Object.fromEntries(Object.entries(NOTICES).map(([k, n]) => [k, n.lead])), maxNotices: MAX_NOTICES, maxCountdowns: MAX_COUNTDOWNS })}</script>`;
}

// ---------- Change history ----------
// Every save is a commit whose message says who made it and holds the old and new values, so the
// history is kept by GitHub and cannot be edited from the admin area.
const MARK = 'Details: ';
const sayNotice = (n) => `${NOTICES[n.type]?.name || n.type}: ${n.text}${n.link ? ` (link: ${n.link})` : ''}${n.from ? ` (from ${n.from})` : ''}${n.until ? ` (until ${n.until})` : ''}`;
const sayCount = (c) => `${c.title}${c.date ? `, ${c.date}${c.time ? ` ${c.time}` : ''}` : ''}${c.goal ? `, $${c.raised || 0} of $${c.goal}` : ''}${c.text ? `. ${c.text}` : ''}${c.link ? ` (${c.button}: ${c.link})` : ''} (${COUNT_PAGES[c.page]})`;
function listChanges(name, was, now, say) {
  const a = was.map(say), b = now.map(say);
  if (a.length === b.length) {
    if (same([...a].sort(), [...b].sort())) return [[`${name} order`, a.join('\n'), b.join('\n')]];
    return a.flatMap((x, i) => (x === b[i] ? [] : [[`${name} ${i + 1}`, x, b[i]]]));
  }
  return [...a.filter((x) => !b.includes(x)).map((x) => [`${name} removed`, x, '']), ...b.filter((x) => !a.includes(x)).map((x) => [`${name} added`, '', x])];
}
function linkChanges(was, now, site) {
  const to = (l) => (l ? targetOf(l, site) : '');
  const names = [...new Set([...was, ...now].map((l) => l.from))];
  return names.map((n) => [`Short link ${n}`, to(was.find((l) => l.from === n)), to(now.find((l) => l.from === n))]).filter(([, a, b]) => a !== b);
}

const PAGE = 40;
export async function historyBody(env, url) {
  if (!env.GITHUB_TOKEN) return '<p class="card">History is not available yet: the site needs a GitHub access key (GITHUB_TOKEN). Ask the IT team.</p>';
  const until = url.searchParams.get('until') || '';
  const q = `sha=main&per_page=${PAGE + 1}${/^[\dTZ:.-]+$/.test(until) ? `&until=${until}` : ''}`;
  const found = (await Promise.all([SITE, LINKS].map((f) => github(env, 'GET', `commits?${q}&path=${f}`)))).flat();
  const all = [...new Map(found.map((c) => [c.sha, c])).values()].sort((a, b) => b.commit.committer.date.localeCompare(a.commit.committer.date));
  const show = (v) => (v ? esc(v) : '<em>empty</em>');
  const items = all.slice(0, PAGE).map(({ commit: { message, committer } }) => {
    const [title] = message.split('\n');
    const by = title.startsWith('Admin: ') && message.match(/^Changed in \/admin\/ by (\S+)$/m)?.[1];
    let details = [];
    try { details = JSON.parse(message.split('\n').find((l) => l.startsWith(MARK)).slice(MARK.length)); } catch { /* saved before values were recorded */ }
    const rows = by ? details.map(([label, was, now]) => `<div class="adm__change"><dt>${esc(label)}</dt><dd><del>${show(was)}</del><span class="adm__sr"> changed to </span><ins>${show(now)}</ins></dd></div>`).join('') : '';
    const when = new Date(committer.date).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    return `<li class="adm__entry"><header><strong>${by ? esc(by) : 'Website developer'}</strong><time datetime="${esc(committer.date)}">${esc(when)}</time></header>${rows ? `<dl>${rows}</dl>` : `<p>${esc(by ? title.slice(7) : title)}</p>`}</li>`;
  }).join('');
  const next = all.length > PAGE ? new Date(Date.parse(all[PAGE].commit.committer.date)).toISOString().slice(0, 19) + 'Z' : '';
  return `<p class="lead">Who changed what in Site settings and Short links, newest first. Times are Texas time. Old values are crossed out.</p>
<ol class="adm__history">${items || '<li class="adm__empty">No changes yet.</li>'}</ol>${next ? `<p><a class="btn btn--quiet" href="/admin/history/?until=${next}">Older changes</a></p>` : ''}`;
}

// ---------- Save ----------
const clean = (v) => String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, 1000);
const badUrl = (v) => v && !/^(https:\/\/|\/(?!\/))/.test(v);
const badDate = (v) => v && !/^\d{4}-\d{2}-\d{2}$/.test(v);
const sayValue = (f, v) => (f.kind === 'select' ? f.options[v] || v : v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Pictures are shrunk to JPEG in the browser before they are sent. Anything else is refused.
async function pictureFile(base64) {
  let bytes;
  try { bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)); } catch { return null; }
  if (bytes.length > 4e6 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join('');
  return { url: `/images/uploads/${hash}.jpg`, path: `public/images/uploads/${hash}.jpg`, base64 };
}

// body: { values: { path: { was, now } }, notices?: { was, now }, countdowns?: { was, now }, links?: { was, now }, pictures?: { path: base64 } }
// "was" is what the admin saw. If it no longer matches, another admin changed it since, and nothing is saved.
export async function saveSettings(env, email, body) {
  if (!env.GITHUB_TOKEN) return { ok: false, errors: [{ message: 'Saving is not switched on yet.' }] };
  const { head, site, links } = await readAll(env);
  const before = state({ site, links });
  const errors = [], changed = [], files = [], details = [];
  const note = (label) => changed.push(label.replace(' (optional)', ''));
  const bad = (group, message) => errors.push({ group, message });
  const moved = (group, label) => bad(group, `${label} was changed by someone else while this page was open. Copy your text, reload the page and try again.`);

  for (const [path, { was, now }] of Object.entries(body.values || {})) {
    const f = FIELDS.get(path);
    if (!f) continue;
    if (was !== before.values[path]) { moved(f.group, f.label); continue; }
    let v = clean(now);
    if (f.kind === 'image' && v) {
      const pic = await pictureFile(String(body.pictures?.[path] || ''));
      if (!pic) { bad(f.group, `${f.label}: the picture could not be used. Try a JPG or PNG`); continue; }
      files.push({ path: pic.path, base64: pic.base64 });
      v = pic.url;
    }
    if (f.kind === 'select' && !Object.hasOwn(f.options, v)) { bad(f.group, `${f.label}: pick one from the list`); continue; }
    if (f.kind === 'url' && badUrl(v)) { bad(f.group, `${f.label}: links must start with https:// or /`); continue; }
    if (v && path.startsWith('social.') && socialError(path.slice(7), v)) { bad(f.group, `${f.label}: ${socialError(path.slice(7), v)}`); continue; }
    if (f.kind === 'date' && badDate(v)) { bad(f.group, `${f.label}: not a date`); continue; }
    if (v !== before.values[path]) { set(site, path, v); note(f.label); details.push([`${groupName(f.group)}: ${f.label.replace(' (optional)', '')}`, sayValue(f, before.values[path]), sayValue(f, v)]); }
  }

  if (body.notices) {
    if (!same(body.notices.was, before.notices)) moved('announcements', 'The list of announcements');
    else {
      const list = (Array.isArray(body.notices.now) ? body.notices.now : []).map((n) => ({ type: clean(n.type), text: clean(n.text), link: clean(n.link), from: clean(n.from), until: clean(n.until) }));
      if (list.length > MAX_NOTICES) bad('announcements', `Keep it to ${MAX_NOTICES} announcements at most`);
      list.forEach((n, i) => {
        const at = `Announcement ${i + 1}`;
        if (!Object.hasOwn(NOTICES, n.type)) bad('announcements', `${at}: pick a type from the list`);
        if (!n.text) bad('announcements', `${at} has no message. Write one, or remove it`);
        if (badUrl(n.link)) bad('announcements', `${at}: links must start with https:// or /`);
        if (badDate(n.from) || badDate(n.until)) bad('announcements', `${at}: not a date`);
        else if (n.from && n.until && n.from > n.until) bad('announcements', `${at}: "Start showing" is later than "Hide after"`);
      });
      if (!same(list, before.notices)) { details.push(...listChanges('Announcement', before.notices, list, sayNotice)); site.notices = list; changed.push('Announcements'); }
    }
  }

  if (body.countdowns) {
    if (!same(body.countdowns.was, before.countdowns)) moved('countdowns', 'The list of countdowns');
    else {
      const money = (v) => clean(v).replace(/[$,\s]/g, '').replace(/\.\d*$/, '').replace(/^0+(?=\d)/, '');
      const list = (Array.isArray(body.countdowns.now) ? body.countdowns.now : []).map((c) => ({ title: clean(c.title), date: clean(c.date), time: clean(c.time), goal: money(c.goal), raised: money(c.raised), text: clean(c.text), button: clean(c.button), link: clean(c.link), page: clean(c.page) }));
      if (list.length > MAX_COUNTDOWNS) bad('countdowns', `Keep it to ${MAX_COUNTDOWNS} countdowns at most`);
      list.forEach((c, i) => {
        const at = `Countdown ${i + 1}`;
        const number = (v) => !v || /^\d{1,9}$/.test(v);
        if (!c.title) bad('countdowns', `${at}: add a title`);
        if (!c.date && !c.goal) bad('countdowns', `${at}: add a date, a fundraising goal, or both`);
        if (badDate(c.date)) bad('countdowns', `${at}: not a date`);
        if (c.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(c.time)) bad('countdowns', `${at}: not a time`);
        if (c.time && !c.date) bad('countdowns', `${at}: add a date to go with the time`);
        if (!number(c.goal) || !number(c.raised) || c.goal === '0') bad('countdowns', `${at}: write amounts as whole dollars, for example 250000`);
        else if (c.raised && !c.goal) bad('countdowns', `${at}: add the goal to go with the amount raised`);
        if (!c.button !== !c.link) bad('countdowns', `${at}: fill in both the button text and the button link, or leave both empty`);
        if (badUrl(c.link)) bad('countdowns', `${at}: links must start with https:// or /`);
        if (!Object.hasOwn(COUNT_PAGES, c.page)) bad('countdowns', `${at}: pick where to show it from the list`);
      });
      if (!same(list, before.countdowns)) { details.push(...listChanges('Countdown', before.countdowns, list, sayCount)); site.countdowns = list; changed.push('Countdowns'); }
    }
  }

  let newLinks = null;
  if (body.links) {
    if (!same(body.links.was, before.links)) moved('links', 'The list of short links');
    else {
      const used = new Set();
      const list = (Array.isArray(body.links.now) ? body.links.now : []).map((l) => {
        const from = cleanName(l.from || ''), to = clean(l.to);
        const old = links.find((o) => o.from === from);
        if (used.has(from)) bad('links', `${from} is in the list twice`);
        used.add(from);
        // A link that follows a setting keeps following it.
        if (old?.setting) return old;
        if (old?.to === to) return old;
        const why = nameError(from) || targetError(to);
        if (why) bad('links', `${from || 'New short link'}: ${why}`);
        return { from, to };
      });
      if (!same(list, links)) { newLinks = list; changed.push('Short links'); }
    }
  }

  const h = site.highlight;
  if (Object.keys(body.values || {}).some((p) => p.startsWith('highlight.'))) {
    if (h.show !== 'off' && !h.title) bad('highlight', 'Add a title, or set "Show as" to Off');
    if (!h.button !== !h.link) bad('highlight', 'Fill in both the button text and the button link, or leave both empty');
    if (h.image && !h.imageAlt) bad('highlight', 'Describe the picture in "Picture description"');
    if (h.from && h.until && h.from > h.until) bad('highlight', '"Start showing" is later than "Hide after"');
  }
  if (errors.length) return { ok: false, errors };
  if (!changed.length) return { ok: true, message: 'Nothing changed.', state: before };

  if (newLinks) details.push(...linkChanges(links, newLinks, site));
  const text = (v) => JSON.stringify(v, null, 2) + '\n';
  if (changed.some((c) => c !== 'Short links')) files.push({ path: SITE, text: text(site) });
  if (newLinks) files.push({ path: LINKS, text: text(newLinks) });
  await commit(env, head, files, `Admin: ${changed.join(', ')}\n\nChanged in /admin/ by ${email}\n\n${MARK}${JSON.stringify(details)}`);
  return { ok: true, message: `Saved: ${changed.join(', ')}. The website will show it in about 2 minutes.`, state: state({ site, links: newLinks || links }) };
}
