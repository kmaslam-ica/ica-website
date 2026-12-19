import FORMS from '../src/data/forms.json';
// Cloudflare Worker: serves the static Astro build and fills in live prayer times.
const TZ = 'America/Chicago';
const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const LABELS = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
const ALIASES = { dhuhr: ['dhuhr', 'zuhr', 'duhr', 'thuhr'], isha: ['isha', 'ishaa'], fajr: ['fajr'], asr: ['asr'], maghrib: ['maghrib'] };

function todayISO() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

async function fetchTimings(env, ctx, start, end) {
  const cache = caches.default;
  const key = new Request(`https://cache.internal/masjidal/${start}/${end}`);
  const hit = await cache.match(key);
  if (hit) return hit.json();
  const res = await fetch(`https://api.masjidal.com/timings?start_date=${start}&end_date=${end}`, {
    headers: { Accept: 'application/vnd.masjidal.com.v1+json', 'x-api-key': (env.MASJIDAL_SERVER_KEY || '').trim(), 'User-Agent': 'ICA-Website/1.0 (+https://www.aubreymasjid.org)' },
  });
  if (!res.ok) {
    throw new Error(`Masjidal ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  const data = await res.json();
  ctx.waitUntil(cache.put(key, new Response(JSON.stringify(data), { headers: { 'Cache-Control': 'max-age=21600', 'Content-Type': 'application/json' } })));
  return data;
}

// Flatten nested objects into [path, value] pairs so we can find fields whatever the exact shape is.
function flatten(obj, prefix = '', out = []) {
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else out.push([prefix.toLowerCase(), obj]);
  return out;
}

function findDays(data) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return null;
  for (const v of Object.values(data)) {
    const d = findDays(v);
    if (d && d.length) return d;
  }
  return null;
}

function pick(pairs, name, wantIqamah) {
  const names = ALIASES[name];
  const hits = pairs.filter(([p, v]) => v != null && v !== '' && names.some((n) => p.split('.').some((seg) => seg.includes(n))));
  const iq = (p) => /iqam|jamaa?t|jamah|congreg/.test(p);
  const found = hits.find(([p]) => (wantIqamah ? iq(p) : !iq(p)));
  return found ? String(found[1]) : '';
}

function fmt(t) {
  if (!t) return '';
  const m = String(t).match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]m)?/i);
  if (!m) return String(t);
  let h = Number(m[1]);
  const ap = m[3] ? m[3].toUpperCase() : h >= 12 ? 'PM' : 'AM';
  if (!m[3]) h = h % 12 || 12;
  return `${h}:${m[2]} ${ap}`;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function render(day, date) {
  const pairs = flatten(day);
  const rows = PRAYERS.map((p) => ({ name: LABELS[p], adhan: fmt(pick(pairs, p, false)), iqamah: fmt(pick(pairs, p, true)) }));
  // On Fridays show Jumuah in place of Dhuhr, using Masjidal's jummah times.
  const isFriday = new Date(`${date}T12:00:00Z`).getUTCDay() === 5;
  const jummah = pairs.filter(([p, v]) => /jumm?ah\d/.test(p) && v && !/n\/a/i.test(String(v))).map(([, v]) => fmt(v));
  if (isFriday && jummah.length) rows[1] = { name: 'Jumuah', adhan: '', iqamah: jummah.join(' · ') };
  const sunrise = fmt((pairs.find(([p]) => p.includes('sunrise') || p.includes('shuruq')) || [])[1]);
  const hd = String((pairs.find(([p]) => p === 'hijri_date') || [])[1] || '');
  const hm = String((pairs.find(([p]) => p === 'hijri_month') || [])[1] || '');
  const hijri = hd && hm ? hd.replace(/^(\d+),\s*(\d+)$/, `$1 ${hm} $2`) : hd || '';
  const pretty = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(`${date}T12:00:00Z`));
  return `<div class="prayer-head"><div><h2>Prayer times</h2><p class="muted">${esc(pretty)}${hijri ? ' · ' + esc(hijri) : ''}</p></div><a class="btn ghost" href="/prayers/">Monthly</a></div>
<table><thead><tr><th scope="col">Prayer</th><th scope="col">Adhan</th><th scope="col">Iqamah</th></tr></thead><tbody>
${rows.map((r) => `<tr><th scope="row">${r.name}</th><td>${esc(r.adhan)}</td><td><strong>${esc(r.iqamah || '')}</strong></td></tr>`).join('\n')}
</tbody></table>${sunrise ? `<p class="muted small">Sunrise ${esc(sunrise)}</p>` : ''}`;
}


// ---------- Forms ----------
const FROM = 'ICA Website <website@aubreymasjid.org>';

function page(title, body, status = 200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><link rel="stylesheet" href="/styles.css"></head><body><main><section class="card"><h1>${esc(title)}</h1>${body}<p><a class="btn" href="javascript:history.back()">Go back</a></p></section></main></body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

async function handleForm(request, env, ctx, id) {
  const def = FORMS[id];
  if (!def) return new Response('Not found', { status: 404 });
  if (request.method !== 'POST') return Response.redirect(new URL('/', request.url), 303);
  const fd = await request.formData();
  if ((fd.get('website') || '').toString().trim()) return Response.redirect(new URL('/thanks/', request.url), 303); // honeypot
  const data = {};
  const missing = [];
  for (const f of def.fields) {
    let v = f.type === 'checkboxes' ? fd.getAll(f.name).map(String).filter((x) => f.options.includes(x)) : (fd.get(f.name) || '').toString().trim();
    if (typeof v === 'string') v = v.slice(0, f.type === 'textarea' ? 5000 : 300);
    if (f.type === 'radio' && v && !f.options.includes(v)) v = '';
    if (f.required && (!v || (Array.isArray(v) && !v.length))) missing.push(f.label);
    data[f.name] = v;
  }
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) missing.push('a valid email');
  if (missing.length) return page('Please complete the form', `<p>Missing: ${missing.map(esc).join(', ')}.</p>`, 400);

  let rowId = null;
  if (env.DB) {
    const r = await env.DB.prepare('INSERT INTO submissions (form, name, email, phone, data, ip_country) VALUES (?, ?, ?, ?, ?, ?) RETURNING id')
      .bind(id, data.name || null, data.email || null, data.phone || null, JSON.stringify(data), request.cf?.country || null).first();
    rowId = r?.id ?? null;
  }
  if (env.EMAIL) {
    const lines = def.fields.map((f) => `${f.label}: ${Array.isArray(data[f.name]) ? data[f.name].join(', ') : data[f.name] || '-'}`);
    ctx.waitUntil((async () => {
      try {
        await env.EMAIL.send({ from: FROM, to: def.notify, replyTo: data.email || undefined, subject: `${def.subject}${data.name ? ' from ' + data.name : ''}`, text: lines.join('\n') + `\n\nSubmitted on aubreymasjid.org${rowId ? ' (entry #' + rowId + ')' : ''}.` });
        if (env.DB && rowId) await env.DB.prepare('UPDATE submissions SET emailed = 1 WHERE id = ?').bind(rowId).run();
      } catch (e) { console.error('form email failed', e); }
    })());
  }
  return Response.redirect(new URL('/thanks/', request.url), 303);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const date = todayISO();

    const m = url.pathname.match(/^\/api\/forms\/([a-z-]+)\/?$/);
    if (m) return handleForm(request, env, ctx, m[1]);
    if (url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });

    const res = await env.ASSETS.fetch(request);
    const isPrayerPage = url.pathname === '/' || url.pathname === '/prayers/';
    if (!isPrayerPage || !env.MASJIDAL_SERVER_KEY || !(res.headers.get('content-type') || '').includes('text/html')) return res;

    let html;
    try {
      const data = await fetchTimings(env, ctx, date, date);
      const days = findDays(data) || [data];
      html = render(days[0], date);
    } catch (e) {
      console.error('prayer times', e);
      return res; // fall back to the static page
    }
    return new HTMLRewriter()
      .on('section#prayer-times', { element(el) { el.setInnerContent(html, { html: true }); } })
      .transform(new Response(res.body, res));
  },
};
