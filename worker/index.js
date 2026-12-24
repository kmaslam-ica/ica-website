import FORMS from '../src/data/forms.json';
import SITE from '../src/data/site.json';
import { youtubeId } from '../src/lib/social.js';
import { upcoming } from './ics.js';
import { handleAdmin } from './admin.js';
import { videos, liveNow, instagram, renderVideos, renderLive, renderLiveBanner, renderInstagram } from './media.js';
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
  return `<div class="prayer-head"><div><h2>Prayer times</h2><p class="muted">${esc(pretty)}${hijri ? ' · ' + esc(hijri) : ''}</p></div><a class="btn ghost" href="/prayers/#month">Full month</a></div>
<table><thead><tr><th scope="col">Prayer</th><th scope="col">Adhan</th><th scope="col">Iqamah</th></tr></thead><tbody>
${rows.map((r, i) => `<tr><th scope="row">${r.name}</th><td>${esc(r.adhan)}</td><td><strong>${esc(r.iqamah || '')}</strong></td></tr>${i === 0 && sunrise ? `\n<tr class="sunrise"><th scope="row">Sunrise</th><td></td><td>${esc(sunrise)}</td></tr>` : ''}`).join('\n')}
</tbody></table>`;
}


// ---------- Forms ----------

// A 30-day timetable for /prayers/. Iqamah is the big number; adhan sits under it.
function renderMonth(days, today) {
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' });
  const md = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
  const body = days.map((day, n) => {
    const pairs = flatten(day);
    // Masjidal's date format is not documented; use it when it is ISO, otherwise count from today.
    let date = String((pairs.find(([p]) => p === 'date') || [])[1] || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const t = Date.parse(String((pairs.find(([p]) => p === 'date') || [])[1] || ''));
      date = new Date((Number.isNaN(t) ? Date.parse(`${today}T12:00:00Z`) + n * 864e5 : t + 12 * 36e5)).toISOString().slice(0, 10);
    }
    const d = new Date(`${date}T12:00:00Z`);
    let cells = PRAYERS.map((p) => { const a = fmt(pick(pairs, p, false)).replace(/ [AP]M/, ''); const i = fmt(pick(pairs, p, true)).replace(/ [AP]M/, ''); return `<td><strong>${esc(i || a)}</strong>${i && a ? `<span>${esc(a)}</span>` : ''}</td>`; }).join('');
    const fri = d.getUTCDay() === 5 ? ' class="is-fri"' : '';
    // Fridays: the Dhuhr column shows the Jumuah times instead.
    const jum = pairs.filter(([p, v]) => /jumm?ah\d/.test(p) && v && !/n\/a/i.test(String(v))).map(([, v]) => fmt(v).replace(/ [AP]M/, ''));
    if (fri && jum.length) cells = cells.split('</td>').map((c, i) => (i === 1 ? `<td><strong>${esc(jum.join(' · '))}</strong><span>Jumuah</span>` : c)).join('</td>');
    return `<tr${date === today ? ' class="is-today" aria-current="date"' : fri}><th scope="row">${wd.format(d)}<span>${md.format(d)}</span></th>${cells}</tr>`;
  }).join('\n');
  if (!body.trim()) return '';
  return `<h2>Next 30 days</h2><p class="muted">Iqamah in bold, adhan below.</p>
<div class="month-wrap"><table class="month"><thead><tr><th scope="col">Day</th>${PRAYERS.map((p) => `<th scope="col">${LABELS[p]}</th>`).join('')}</tr></thead><tbody>
${body}
</tbody></table></div>`;
}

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

// ---------- Events (Google Calendar) ----------
async function getEvents(ctx) {
  const cache = caches.default;
  const key = new Request('https://cache.internal/calendar/v2');
  let text;
  const hit = await cache.match(key);
  if (hit) text = await hit.text();
  else {
    const res = await fetch(SITE.calendar.ics, { headers: { 'User-Agent': 'ICA-Website/1.0' } });
    if (!res.ok) throw new Error(`Calendar ${res.status}`);
    text = await res.text();
    ctx.waitUntil(cache.put(key, new Response(text, { headers: { 'Cache-Control': 'max-age=3600' } })));
  }
  return upcoming(text, 60).map(enrich);
}

// Audience tags typed into event descriptions as *App-XX* (also used by the ICA app for its filters).
const TAGS = { G: 'General', M: 'Men', W: 'Women', Y: 'Youth', YB: 'Youth boys', YG: 'Youth girls', K: 'Kids (under 10)', R: 'Reverts', S: 'Seniors' };
const TAG_ORDER = ['G', 'M', 'W', 'Y', 'YB', 'YG', 'K', 'R', 'S'];
function enrich(e) {
  const raw = (e.description || '').replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&');
  const tags = [...new Set([...raw.matchAll(/\*?\bApp-([A-Z]{1,2})\b\*?/gi)].map((m) => m[1].toUpperCase()).filter((t) => TAGS[t]))];
  const text = raw.replace(/\*?\bApp-[A-Z]{1,2}\b\*?/gi, '').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const img = (e.attach || []).find((a) => /FMTTYPE=image\//i.test(a.params) || /\.(png|jpe?g|webp|gif)\b/i.test(a.params));
  const id = img && (img.value.match(/[?&]id=([\w-]{10,80})/) || img.value.match(/\/d\/([\w-]{10,80})/) || [])[1];
  return { ...e, tags: TAG_ORDER.filter((t) => tags.includes(t)), text, image: id ? `/api/evimg/${id}.jpg` : null, imageId: id || null };
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function t12(s) { let h = +s.slice(11, 13); const m = s.slice(14, 16); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${m} ${ap}`; }
function when(e) { return e.allDay ? 'All day' : `${t12(e.start)}${e.end && e.end.slice(0, 10) === e.start.slice(0, 10) ? ' – ' + t12(e.end) : ''}`; }
function dayLabel(d) { const x = new Date(`${d}T12:00:00Z`); return `${WD[x.getUTCDay()]}, ${MON[x.getUTCMonth()]} ${x.getUTCDate()}`; }
const linkify = (t) => esc(t).replace(/(https:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, '<br>');

function renderEvents(list) {
  if (!list.length) return '<p class="card">No events are scheduled in the next two months. Check back soon.</p>';
  const used = TAG_ORDER.filter((t) => list.some((e) => e.tags.includes(t)));
  let html = used.length ? `<div class="ev-filter" role="group" aria-label="Show events for"><button type="button" aria-pressed="true" data-tag="">All</button>${used.map((t) => `<button type="button" aria-pressed="false" data-tag="${t}">${esc(TAGS[t])}</button>`).join('')}</div><p class="ev-none muted" hidden>No events for this group in the next two months.</p>` : '';
  let last = '';
  const seen = new Set();
  for (const e of list.slice(0, 60)) {
    const d = e.start.slice(0, 10);
    if (d !== last) { html += `<h2 class="ev-day">${esc(dayLabel(d))}</h2>`; last = d; }
    const x = new Date(`${d}T12:00:00Z`);
    const key = e.uid || e.summary;
    const first = !seen.has(key);
    seen.add(key);
    const desc = first ? e.text : '';
    const img = first && e.image ? `<a class="ev__img" href="${e.image}"><img src="${e.image}" alt="Flyer for ${esc(e.summary || 'this event')}" loading="lazy" width="160" height="160"></a>` : '';
    const tags = e.tags.length ? `<p class="ev__tags">${e.tags.map((t) => `<span>${esc(TAGS[t])}</span>`).join('')}</p>` : '';
    html += `<article class="card ev${img ? ' ev--img' : ''}" data-tags="${e.tags.join(' ')}"><div class="date"><span>${MON[x.getUTCMonth()]}</span><b>${x.getUTCDate()}</b></div><div><h3>${esc(e.summary || 'Event')}</h3><p class="muted">${esc(when(e))}</p>${tags}${e.location ? `<p class="small"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.location)}">${esc(e.location)}</a></p>` : ''}${desc ? `<p class="small">${linkify(desc.slice(0, 400))}${desc.length > 400 ? '…' : ''}</p>` : ''}</div>${img}</article>`;
  }
  return html;
}

function renderMini(list) {
  const items = list.slice(0, 3).map((e) => { const x = new Date(`${e.start.slice(0, 10)}T12:00:00Z`); return `<li><time>${MON[x.getUTCMonth()]} ${x.getUTCDate()}<br><span class="muted small">${esc(e.allDay ? 'All day' : t12(e.start))}</span></time><span>${esc(e.summary || 'Event')}</span></li>`; }).join('');
  return `<h2>Upcoming events</h2>${items ? `<ul class="ev-mini">${items}</ul>` : '<p class="muted">No events scheduled yet.</p>'}<p class="small"><a href="/events/">All events</a></p>`;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const date = todayISO();

    if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return handleAdmin(request, env, url);
    const m = url.pathname.match(/^\/api\/forms\/([a-z-]+)\/?$/);
    if (m) return handleForm(request, env, ctx, m[1]);
    // Video thumbnails are fetched by us and cached, so visitors' browsers never contact YouTube's image servers.
    const yt = url.pathname.match(/^\/api\/yt\/([A-Za-z0-9_-]{6,20})\.jpg$/);
    if (yt) {
      const r = await fetch(`https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`, { cf: { cacheTtl: 86400, cacheEverything: true } });
      if (!r.ok) return new Response('Not found', { status: 404 });
      return new Response(r.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
    }
    // Event flyers come from Google Drive; we fetch and cache them so visitors never contact Google.
    const ei = url.pathname.match(/^\/api\/evimg\/([\w-]{10,80})\.jpg$/);
    if (ei) {
      const list = await getEvents(ctx).catch(() => []);
      if (!list.some((e) => e.imageId === ei[1])) return new Response('Not found', { status: 404 });
      // Cache only real images, so a flyer starts showing as soon as it is shared.
      const key = new Request(`https://cache.internal/evimg/${ei[1]}`);
      const hit = await caches.default.match(key);
      if (hit) return hit;
      let r, type = '';
      const tried = [];
      for (const src of [`https://drive.google.com/thumbnail?id=${ei[1]}&sz=w1200`, `https://lh3.googleusercontent.com/d/${ei[1]}=w1200`, `https://drive.usercontent.google.com/download?id=${ei[1]}&export=view`]) {
        r = await fetch(src, { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', Accept: 'image/avif,image/webp,image/png,image/jpeg,*/*' } });
        type = r.headers.get('content-type') || '';
        tried.push(`${r.status} ${type.split(';')[0]} ${new URL(r.url).host}`);
        if (r.ok && type.startsWith('image/')) break;
      }
      if (!r.ok || !type.startsWith('image/')) return new Response(`Flyer not shared publicly (${tried.join(', ')})`, { status: 404, headers: { 'cache-control': 'no-store' } });
      const out = new Response(r.body, { headers: { 'content-type': type, 'cache-control': 'public, max-age=86400' } });
      ctx.waitUntil(caches.default.put(key, out.clone()));
      return out;
    }
    if (url.pathname === '/api/events.json') {
      const list = await getEvents(ctx);
      return Response.json(list.map(({ exdates, attach, imageId, rrule, description, ...e }) => ({ ...e, image: e.image && new URL(e.image, url).href })), { headers: { 'cache-control': 'public, max-age=600', 'access-control-allow-origin': '*' } });
    }
    if (url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });

    const res = await env.ASSETS.fetch(request);
    const html = (res.headers.get('content-type') || '').includes('text/html');
    const path = url.pathname;
    if (!html || !['/', '/prayers/', '/events/', '/watch/', '/ramadan/'].includes(path)) return res;

    const rw = new HTMLRewriter();
    if ((path === '/' || path === '/prayers/') && env.MASJIDAL_SERVER_KEY) {
      try {
        const data = await fetchTimings(env, ctx, date, date);
        const days = findDays(data) || [data];
        const block = render(days[0], date);
        rw.on('section#prayer-times', { element(el) { el.setInnerContent(block, { html: true }); } });
      } catch (e) { console.error('prayer times', e); }
      if (path === '/prayers/') {
        try {
          const end = new Date(Date.parse(`${date}T12:00:00Z`) + 29 * 864e5).toISOString().slice(0, 10);
          const mdata = await fetchTimings(env, ctx, date, end);
          const html = renderMonth(findDays(mdata) || [], date);
          if (html) rw.on('section#month-times', { element(el) { el.setInnerContent(html, { html: true }); } });
        } catch (e) { console.error('month times', e); }
      }
    }
    if (path === '/' || path === '/events/') {
      try {
        const list = await getEvents(ctx);
        if (path === '/') rw.on('section#upcoming-events', { element(el) { el.setInnerContent(renderMini(list), { html: true }); } });
        else rw.on('section#events-list', { element(el) { el.setInnerContent(renderEvents(list), { html: true }); } });
      } catch (e) { console.error('events', e); }
    }
    const ch = youtubeId(SITE);
    if (ch && ['/', '/watch/', '/ramadan/'].includes(path)) {
      const [live, vids, ig] = await Promise.all([
        liveNow(ctx, ch),
        path === '/ramadan/' ? [] : videos(ctx, ch).catch((e) => { console.error('youtube', e); return []; }),
        path === '/watch/' ? instagram(ctx, SITE.instagramFeed).catch((e) => { console.error('instagram', e); return []; }) : [],
      ]);
      const on = (sel, html) => { if (html) rw.on(sel, { element(el) { el.setInnerContent(html, { html: true }); el.removeAttribute('hidden'); } }); };
      on('#live-banner', renderLiveBanner(live));
      on('#live-stream', renderLive(live));
      on('#latest-videos', renderVideos(vids, path === '/' ? 3 : 8));
      on('#insta-feed', renderInstagram(ig));
    }
    return rw.transform(new Response(res.body, res));
  },

  // Privacy policy: form submissions are kept for 2 years, then deleted.
  async scheduled(event, env, ctx) {
    if (!env.DB) return;
    const r = await env.DB.prepare("DELETE FROM submissions WHERE created_at < datetime('now', '-2 years')").run();
    console.log('retention: deleted', r.meta?.changes ?? 0, 'old submissions');
  },
};
