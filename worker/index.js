import FORMS from '../src/data/forms.json';
import SITE from '../src/data/site.json';
import { youtubeId } from '../src/lib/social.js';
import { upcoming } from './ics.js';
import { handleAdmin } from './admin.js';
import { videos, liveNow, instagram, renderVideos, renderLive, renderLiveBanner, renderInstagram } from './media.js';
// Cloudflare Worker: serves the static Astro build and fills in live prayer times.
const TZ = 'America/Chicago';
function todayISO() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

// ICA's own prayer times, from the Worker of the masjid's TVs: { today, hijri, sunrise, notices, days: { date: [{ name, adhan, at, iqamah? }] } },
// with times in minutes since midnight. They are set in /admin/prayer-times/. The last good answer is kept for when that Worker does not answer.
async function prayerTimes(env, ctx, date) {
  const cache = caches.default;
  const key = new Request('https://cache.internal/prayer-times/v2');
  let data;
  try {
    const res = await env.DISPLAYS.fetch('https://tv.aubreymasjid.org/website.json');
    if (!res.ok) throw new Error(`Prayer times ${res.status}`);
    data = await res.json();
    ctx.waitUntil(cache.put(key, Response.json(data, { headers: { 'Cache-Control': 'max-age=604800' } })));
  } catch (e) {
    console.error('prayer times', e);
    const hit = await cache.match(key);
    if (!hit) throw e;
    data = await hit.json();
    // Only the table of days is still right on a later day.
    if (data.today !== date) data = { ...data, hijri: '', sunrise: null, notices: [], ...(data.jumuah.date < date && { jumuah: { ...data.jumuah, times: data.jumuah.times.map(({ khateeb, topic, ...t }) => t) } }) };
  }
  if (!data.days[date]) throw new Error(`No prayer times for ${date}`);
  return data;
}

const clock = (min) => `${Math.floor(min / 60) % 12 || 12}:${String(min % 60).padStart(2, '0')}`;
const fmt = (min) => (min == null ? '' : `${clock(min)} ${min < 720 ? 'AM' : 'PM'}`);

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function render({ days, hijri, sunrise }, date) {
  // On Fridays Jumuah is in place of Dhuhr, with the times of the khutbahs.
  const rows = days[date].map((p) => ({ name: p.name, adhan: fmt(p.adhan), iqamah: p.at.map(fmt).join(' · ') }));
  const pretty = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(`${date}T12:00:00Z`));
  return `<div class="prayer-head"><div><h2>Prayer times</h2><p class="muted">${esc(pretty)}${hijri ? ' · ' + esc(hijri) : ''}</p></div><a class="btn ghost" href="/prayers/#month">Full month</a></div>
<table><thead><tr><th scope="col">Prayer</th><th scope="col">Adhan</th><th scope="col">Iqamah</th></tr></thead><tbody>
${rows.map((r, i) => `<tr><th scope="row">${r.name}</th><td>${esc(r.adhan)}</td><td><strong>${esc(r.iqamah)}</strong></td></tr>${i === 0 && sunrise != null ? `\n<tr class="sunrise"><th scope="row">Sunrise</th><td></td><td>${fmt(sunrise)}</td></tr>` : ''}`).join('\n')}
</tbody></table>`;
}


// The coming Jumuah: times, and the khateebs once they are known. The home page has room for one line each.
const nth = (i) => `${['1st', '2nd', '3rd', '4th'][i]} Jumuah`;
const fridayOf = (date) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'long', day: 'numeric' }).format(new Date(`${date}T12:00:00Z`));
const renderJumuahShort = ({ times }) => times.map((t, i) => `<div><dt>${nth(i)}</dt><dd>${esc(t.khutbah)}</dd><dd class="times__sub">Prayer ${esc(t.prayer)}</dd>${t.khateeb ? `<dd class="times__sub">Khateeb: ${esc(t.khateeb)}</dd>` : ''}</div>`).join('');
const renderJumuah = ({ date, times }) => times.map((t, i) => `<li class="slot"><h3>${nth(i)}</h3><dl><div><dt>Khutbah</dt><dd>${esc(t.khutbah)}</dd></div><div><dt>Prayer</dt><dd>${esc(t.prayer)}</dd></div></dl>${t.khateeb ? `<p class="slot__khateeb"><span>Khateeb, ${fridayOf(date)}</span><strong>${esc(t.khateeb)}</strong>${t.topic ? `“${esc(t.topic)}”` : ''}</p>` : ''}</li>`).join('');

// ---------- Forms ----------

// A 30-day timetable for /prayers/. Iqamah is the big number; adhan sits under it.
function renderMonth(days, today) {
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' });
  const md = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
  const body = Object.keys(days).filter((date) => date >= today).sort().slice(0, 30).map((date) => {
    const d = new Date(`${date}T12:00:00Z`);
    // Fridays: the Dhuhr column shows the Jumuah times instead.
    const cells = days[date].map((p) => `<td><strong>${p.at.map(clock).join(' · ')}</strong><span>${p.adhan == null ? 'Jumuah' : clock(p.adhan)}</span></td>`).join('');
    const fri = d.getUTCDay() === 5 ? ' class="is-fri"' : '';
    return `<tr${date === today ? ' class="is-today" aria-current="date"' : fri}><th scope="row">${wd.format(d)}<span>${md.format(d)}</span></th>${cells}</tr>`;
  }).join('\n');
  return `<h2>Next 30 days</h2><p class="muted">Iqamah in bold, adhan below.</p>
<div class="month-wrap"><table class="month"><thead><tr><th scope="col">Day</th>${['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map((p) => `<th scope="col">${p}</th>`).join('')}</tr></thead><tbody>
${body}
</tbody></table></div>`;
}

// Coming iqamah changes, in the strip under the announcements on the home page. The TVs say the same on the same days.
// The icon is Lucide's calendar-clock (ISC licence).
const renderChanges = (notices) => `<div class="notices" role="region" aria-label="Iqamah changes"><div class="notices__group">${notices.map((n) => {
  const at = n.indexOf(': ') + 1;
  return `<div class="notice notice--schedule"><div class="container notice__in"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 14v2.2l1.6 1M16 2v4M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5M3 10h5M8 2v4"/><circle cx="16" cy="16" r="6"/></svg><p><strong class="notice__lead">${esc(n.slice(0, at))}</strong>${esc(n.slice(at))}</p></div></div>`;
}).join('')}</div></div>`;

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
    if (path === '/' || path === '/prayers/') {
      const fill = (id, html, tag = 'section') => rw.on(`${tag}#${id}`, { element(el) { el.setInnerContent(html, { html: true }); } });
      try {
        const times = await prayerTimes(env, ctx, date);
        fill('prayer-times', render(times, date));
        if (path === '/') fill('jumuah-times', renderJumuahShort(times.jumuah), 'dl'); else fill('jumuah-slots', renderJumuah(times.jumuah), 'ol');
        if (path === '/prayers/') fill('month-times', renderMonth(times.days, date));
        else if (times.notices.length) rw.on('main#main', { element(el) { el.before(renderChanges(times.notices), { html: true }); } });
      } catch (e) {
        console.error('prayer times', e);
        // The page itself holds sample times, which must never pass for real ones.
        fill('prayer-times', '<h2>Prayer times</h2><p class="note">The prayer times are not available right now. Please try again in a few minutes.</p>');
        if (path === '/') fill('jumuah-times', '<div><dt>The Jumuah times are not available right now.</dt></div>', 'dl'); else fill('jumuah-slots', '<li>The Jumuah times are not available right now.</li>', 'ol');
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
