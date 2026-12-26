// The masjid's TVs in the admin area: prayer times, TVs and slideshow messages.
// The TVs have their own Worker (tv.aubreymasjid.org), so they keep running whatever happens to this website. It keeps the
// data, and it has the scripts of these pages, so a page always matches the data it edits. This file adds the page frame
// and passes requests on. That Worker checks the sign-in again itself.
const TV = 'https://tv.aubreymasjid.org';
const FROM = '/admin/displays/';
const SCRIPTS = ['prayers.js', 'tvs.js', 'admin.js'];
const DATA = ['times', 'devices', 'overlays'];

const bar = (id, more = '') => `<div class="actions"><button type="button" id="${id}save" class="main" disabled>Save to the TVs</button>${more}</div>`;
export const DISPLAY_PAGES = {
  'prayer-times': ['Prayer times', `<p class="lead">The iqamah times on the masjid's TVs. The website, the mobile app and the donation kiosks do not follow these times yet: keep changing them where you do now.</p>
<div class="split"><div class="stay"><div class="bar"><p id="times-status" class="status" role="status">Loading</p>${bar('times-', '<button type="button" id="times-undo" disabled>Undo all my changes</button>')}</div><div id="changes"></div><div id="coming"></div></div><form id="times-form"></form></div>`, 'prayers.js'],
  tvs: ['TVs', `<p class="lead">Approve a new TV, choose what each one shows, or take one out of use.</p>
<div id="tv-list" aria-live="polite"><p class="help">Loading</p></div>`, 'tvs.js'],
  slideshow: ['Slideshow', `<p class="lead">The messages between the flyers. The flyers themselves are the pictures in the slides folder on Google Drive.</p>
<div class="split"><div class="stay"><div id="frame"><iframe src="${TV}/slides?preview&amp;at=11:00" title="Preview of the slideshow screen" tabindex="-1"></iframe></div><p id="status" class="status" role="status"></p>${bar('', '<button type="button" id="play">Play the rotation</button><button type="button" id="reset">Undo all my changes</button>')}</div><form id="form"></form></div>`, 'admin.js'],
};

/** The inside of one of these pages, as [title, html]. */
export function displayPage(id) {
  const [title, html, script] = DISPLAY_PAGES[id];
  return [title, `<link rel="stylesheet" href="/admin-displays.css"><div class="disp" data-from="${FROM}">${html}</div><script type="module" src="${FROM}${script}"></script>`];
}

/** Passes a request for a script or for data on to the TVs' Worker. The caller has checked the sign-in and where a save comes from. */
export async function displayData(request, env, path) {
  const name = path.slice(FROM.length);
  const data = DATA.includes(name);
  if (!data && !SCRIPTS.includes(name) && name !== 'screens.json') return new Response('Not found', { status: 404 });
  const save = data && request.method === 'POST';
  const headers = data ? { 'cf-access-jwt-assertion': request.headers.get('cf-access-jwt-assertion'), origin: TV } : {};
  const res = await env.DISPLAYS.fetch(`${TV}${data ? '/admin' : ''}/${name}`, save ? { method: 'POST', headers, body: await request.text() } : { headers });
  return new Response(res.body, { status: res.status, headers: { 'content-type': res.headers.get('content-type') || 'text/plain', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}
