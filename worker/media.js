// YouTube (latest uploads via the public RSS feed, live status from the channel's /live page)
// and an optional Instagram JSON feed (for example from Behold.so). No API keys needed.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; ICA-Website/1.0)', 'Accept-Language': 'en-US,en;q=0.9' };

async function cached(ctx, id, ttl, load) {
  const cache = caches.default;
  const key = new Request(`https://cache.internal/media/${id}`);
  const hit = await cache.match(key);
  if (hit) return hit.json();
  const value = await load();
  ctx.waitUntil(cache.put(key, new Response(JSON.stringify(value), { headers: { 'Cache-Control': `max-age=${ttl}`, 'Content-Type': 'application/json' } })));
  return value;
}

const unxml = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

export function videos(ctx, channel) {
  return cached(ctx, `yt-rss-${channel}`, 1800, async () => {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channel}`, { headers: UA });
    if (!res.ok) throw new Error(`YouTube RSS ${res.status}`);
    const xml = await res.text();
    return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 9).map(([, e]) => ({
      id: (e.match(/<yt:videoId>([^<]+)/) || [])[1],
      title: unxml((e.match(/<title>([^<]*)/) || [])[1] || ''),
      published: (e.match(/<published>([^<]+)/) || [])[1] || '',
    })).filter((v) => v.id);
  });
}

// Returns { live: true, id } while the channel is streaming, otherwise { live: false }.
export function liveNow(ctx, channel) {
  return cached(ctx, `yt-live-${channel}`, 120, async () => {
    const res = await fetch(`https://www.youtube.com/channel/${channel}/live`, { headers: UA, redirect: 'follow' });
    if (!res.ok) return { live: false };
    const html = await res.text();
    const id = (html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/) || [])[1];
    const live = !!id && /"isLiveNow":true|"isLive":true/.test(html);
    return live ? { live: true, id } : { live: false };
  }).catch(() => ({ live: false }));
}

export function instagram(ctx, url) {
  if (!url) return Promise.resolve([]);
  return cached(ctx, `ig-${url.length}-${url.slice(-24)}`, 3600, async () => {
    const res = await fetch(url, { headers: UA });
    if (!res.ok) throw new Error(`Instagram feed ${res.status}`);
    const data = await res.json();
    const posts = Array.isArray(data) ? data : data.posts || data.data || [];
    return posts.slice(0, 8).map((p) => ({
      link: p.permalink || p.link || p.url,
      img: p.sizes?.medium?.mediaUrl || p.thumbnailUrl || p.thumbnail_url || p.mediaUrl || p.media_url,
      caption: (p.prunedCaption || p.caption || '').slice(0, 140),
    })).filter((p) => p.link && p.img && /^https:\/\//.test(p.link) && /^https:\/\//.test(p.img));
  });
}

const day = (iso) => (iso ? new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso)) : '');

export function renderVideos(list, n = 6) {
  if (!list.length) return '';
  return `<div class="videos">${list.slice(0, n).map((v) => `<a class="video" href="https://www.youtube.com/watch?v=${esc(v.id)}"><span class="video__thumb"><img src="https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg" alt="" width="480" height="360" loading="lazy"><span class="video__play" aria-hidden="true">▶</span></span><span class="video__title">${esc(v.title)}</span><span class="small muted">${esc(day(v.published))}</span></a>`).join('')}</div>`;
}

export function renderLive(live) {
  if (!live.live) return '';
  return `<div class="live"><p class="live__badge"><span class="live__dot"></span> Live now</p><div class="live__frame"><iframe src="https://www.youtube-nocookie.com/embed/${esc(live.id)}?autoplay=1&mute=1" title="Live stream from the Islamic Center of Aubrey" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div><p class="small"><a href="https://www.youtube.com/watch?v=${esc(live.id)}">Open on YouTube</a> · Tap the speaker icon to turn the sound on.</p></div>`;
}

export function renderLiveBanner(live) {
  if (!live.live) return '';
  return `<a class="live-banner" href="/watch/"><span class="live__dot"></span><strong>Live now from the masjid</strong><span>Watch the stream</span></a>`;
}

export function renderInstagram(posts) {
  if (!posts.length) return '';
  return `<div class="insta">${posts.map((p) => `<a href="${esc(p.link)}"><img src="${esc(p.img)}" alt="${esc(p.caption || 'Instagram post')}" loading="lazy" width="400" height="400"></a>`).join('')}</div>`;
}
