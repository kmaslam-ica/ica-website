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

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const date = todayISO();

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
