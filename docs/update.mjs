// Refreshes README.md after a change to the admin area: the option tables (taken from the help texts in
// worker/admin-settings.js) and the admin screenshots in docs/images/.
//
//   npm run build && node docs/update.mjs
//
// It runs the real admin code on this computer with sample data. Nothing is sent to GitHub or Cloudflare.
// Needs Playwright with Chromium (npm install --no-save playwright && npx playwright install chromium).
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { build } = require('esbuild');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (...p) => path.join(root, ...p);

// ---------- Sample data ----------
const site = JSON.parse(fs.readFileSync(at('src/data/site.json'), 'utf8'));
site.noticeMode = 'stack';
site.notices = [
  { type: 'schedule', text: 'Maktab is cancelled this Thursday.', link: '/events/', from: '', until: '' },
  { type: 'janazah', text: 'Brother Example Name has returned to Allah. Janazah prayer is today after Dhuhr at the masjid.', link: '', from: '', until: '' },
];
site.countdowns = [
  { title: 'Ramadan 1448 begins', date: '2027-02-08', time: '', goal: '', raised: '', text: 'Expected first day of fasting, depending on the moon sighting.', button: 'Ramadan at ICA', link: '/ramadan/', page: 'ramadan' },
];
site.highlight = { show: 'section', title: 'Become a Pillar of ICA', text: 'Monthly giving keeps our masjid running.', image: '/images/pillar-flyer.jpg', imageAlt: 'Flyer: Be a Pillar of ICA. Monthly giving from $25.', button: 'Become a Pillar', link: '/fundraiser/', from: '', until: '' };
const files = { 'src/data/site.json': JSON.stringify(site), 'src/data/links.json': fs.readFileSync(at('src/data/links.json'), 'utf8') };
const save = (date, by, title, details) => ({ sha: date, commit: { committer: { date }, message: `Admin: ${title}\n\nChanged in /admin/ by ${by}\n\nDetails: ${JSON.stringify(details)}` } });
const history = [
  save('2027-01-14T21:05:00Z', 'admin@example.org', 'Announcements', [['Announcement added', '', 'Schedule change: Maktab is cancelled this Thursday. (link: /events/)']]),
  save('2027-01-12T16:40:00Z', 'it@example.org', 'Phone, Short links', [['Contact: Phone', '(469) 555-0100', '(469) 555-0123'], ['Short link /iftar', '', '/ramadan/']]),
  save('2027-01-10T02:15:00Z', 'admin@example.org', '2nd Jumuah: khutbah', [['Jumuah: 2nd Jumuah: khutbah', '2:15 PM', '2:30 PM']]),
];
const messages = [
  { id: 2, form: 'contact', name: 'Sample Visitor', email: 'visitor@example.org', phone: '(555) 010-0100', data: JSON.stringify({ message: 'Assalamu alaikum. Is there parking on Fridays?' }), created_at: '2027-01-14 18:20:00', emailed: 1, ip_country: 'US' },
  { id: 1, form: 'volunteer', name: 'Sample Volunteer', email: 'volunteer@example.org', phone: '', data: JSON.stringify({ committee: 'Events' }), created_at: '2027-01-13 15:00:00', emailed: 1, ip_country: 'US' },
];
const DB = { prepare: (sql) => ({ bind() { return this; }, all: async () => ({ results: sql.includes('COUNT') ? [{ form: 'contact', n: 1 }, { form: 'volunteer', n: 1 }] : messages }) }) };

// ---------- The admin area with a stand-in for GitHub and for the sign-in ----------
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ica-docs-')), 'admin.mjs');
await build({ entryPoints: [at('worker/admin.js')], bundle: true, format: 'esm', outfile: out, logLevel: 'error' });
const { handleAdmin } = await import(pathToFileURL(out));
const key = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
const b64 = (x) => Buffer.from(x).toString('base64url');
const head = `${b64('{"kid":"k"}')}.${b64(JSON.stringify({ aud: 'docs', iss: 'https://ica-it.cloudflareaccess.com', exp: 4e9, email: 'admin@example.org' }))}`;
const token = `${head}.${b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key.privateKey, new TextEncoder().encode(head))))}`;
const jwk = { ...await crypto.subtle.exportKey('jwk', key.publicKey), kid: 'k' };
globalThis.fetch = async (url) => {
  if (url.includes('/certs')) return Response.json({ keys: [jwk] });
  if (url.includes('/git/ref/')) return Response.json({ object: { sha: 'x' } });
  if (url.includes('/commits?')) return Response.json(url.includes('site.json') ? history : []);
  const file = url.match(/contents\/([^?]+)/)?.[1];
  if (file) return Response.json({ content: Buffer.from(files[file]).toString('base64') });
  throw new Error(`Not available in the docs script: ${url}`);
};
const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith('/admin/')) {
    const file = at('dist', path.normalize(url.pathname));
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(fs.readFileSync(file));
    return;
  }
  const r = await handleAdmin(new Request(url, { headers: { 'cf-access-jwt-assertion': token } }), { ACCESS_AUD: 'docs', GITHUB_TOKEN: 'docs', DB }, url);
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(await r.text());
});
await new Promise((ok) => server.listen(0, ok));
const base = `http://localhost:${server.address().port}/admin/`;

// ---------- Screenshots ----------
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 760 }, deviceScaleFactor: 1.5 });
const shot = async (name) => {
  // As tall as the content, up to a sensible size
  const height = await page.evaluate(() => { const m = document.querySelector('.adm__main'); return Math.ceil(m.lastElementChild.getBoundingClientRect().bottom); });
  await page.setViewportSize({ width: 1200, height: Math.min(1150, Math.max(700, height + 40)) });
  await page.screenshot({ path: at('docs/images', `admin-${name}.png`) });
};
await page.goto(base);
await page.click('.adm__msg summary');
await shot('inbox');
await page.goto(`${base}history/`);
await shot('history');

const tables = {};
await page.goto(`${base}settings/`);
for (const id of await page.$$eval('[data-panel]', (all) => all.map((p) => p.dataset.panel))) {
  await page.setViewportSize({ width: 1200, height: 700 });
  await page.click(`[data-nav="${id}"]`);
  await page.waitForSelector(`#panel-${id}:not([hidden])`);
  await shot(id);
  const rows = await page.$$eval(`#panel-${id} ${['announcements', 'countdowns'].includes(id) ? '.adm__item:first-child ' : ''}.adm__field`, (all) => all.map((f) => [f.querySelector('label').textContent, f.querySelector('.adm__help').textContent]));
  if (rows.length) tables[id] = ['| Option | What it does and what to enter |', '|---|---|', ...rows.map((r) => `| **${r[0]}** | ${r[1].replace(/\|/g, '\\|')} |`)].join('\n');
}
await page.setViewportSize({ width: 1200, height: 760 });
await page.click('[data-nav="contact"]');
await page.fill('[name="phone"]', '(469) 555-0123');
await page.click('[data-nav="jumuah"]');
await page.fill('[name="jumuah.1.khutbah"]', '2:15 PM');
await page.click('#help-switch');
await page.waitForTimeout(300);
await page.screenshot({ path: at('docs/images/admin-save.png') });
await browser.close();
server.close();

// ---------- Option tables in the README ----------
let readme = fs.readFileSync(at('README.md'), 'utf8');
for (const [id, table] of Object.entries(tables)) {
  const mark = new RegExp(`(<!-- options:${id} -->)[\\s\\S]*?(<!-- /options -->)`);
  if (!mark.test(readme)) throw new Error(`README.md has no section for "${id}". Add <!-- options:${id} --><!-- /options --> where its table should go.`);
  readme = readme.replace(mark, (_, a, b) => `${a}\n${table}\n${b}`);
}
fs.writeFileSync(at('README.md'), readme);
console.log(`README tables: ${Object.keys(tables).join(', ')}. Screenshots: docs/images/admin-*.png`);
