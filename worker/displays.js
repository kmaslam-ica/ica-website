// The masjid's TVs in the admin area: prayer times, khateebs, TVs, profiles, slides, overlays and special screens.
// The TVs have their own Worker (tv.aubreymasjid.org), so they keep running whatever happens to this website. It keeps the
// data, and it has the script of these pages, so a page always matches the data it edits. This file adds the page frame
// and passes requests on. That Worker checks the sign-in again itself.
const TV = 'https://tv.aubreymasjid.org';
const FROM = '/admin/displays/';
const SCRIPT = 'pages.js';
const DATA = ['times', 'khateebs', 'devices', 'profiles', 'slides', 'overlays', 'special', 'pictures'];

const actions = (id, more) => `<div class="actions"><button type="button" id="${id}save" class="main" disabled>Save and publish</button>${more}</div>`;
const editor = (more = '') => `<p id="status" class="status" role="status">Loading</p>${actions('', `${more}<button type="button" id="reset" disabled>Undo all my changes</button>`)}`;
const screen = (path) => `<div id="frame"><iframe src="${TV}/${path}?preview&amp;at=11:00" title="Preview of the TV" tabindex="-1"></iframe></div>`;
const HELP = '<div class="adm__switchrow"><button type="button" class="adm__switch" role="switch" aria-checked="false" id="help-switch"><span class="adm__track"></span>Show help</button></div>';
export const DISPLAY_PAGES = {
  'prayer-times': ['Prayer times', `<p class="lead">The prayer times on this website and on the masjid's TVs. The mobile app and the donation kiosks do not follow them: change those separately.</p>
<div class="split"><div class="stay"><div class="bar"><p id="times-status" class="status" role="status">Loading</p>${actions('times-', '<button type="button" id="times-undo" disabled>Undo all my changes</button>')}</div><div id="changes"></div><div id="coming"></div></div><form id="times-form"></form></div>`],
  jumuah: ['Jumuah', `<p class="lead">Who gives the khutbah on the coming Fridays, for this website and the masjid's TVs. The Jumuah times are on the <a href="/admin/prayer-times/">Prayer times</a> page.</p>
<div class="bar" id="khateebs">${editor()}</div><form id="form"></form>`],
  tvs: ['TVs', `<p class="lead">Approve a new TV, choose its profile, or take one out of use.</p>
<div id="tv-list" aria-live="polite"><p class="help">Loading</p></div>`],
  profiles: ['TV profiles', `<p class="lead">A profile says what a TV shows and when it goes quiet. Give it to one or more TVs on the <a href="/admin/tvs/">TVs</a> page.</p>
<div class="split"><div class="stay">${screen('slides')}<p id="shown" class="help"></p><div class="bar">${editor()}</div></div><form id="form"></form></div>`],
  slideshow: ['Slides', `<p class="lead">The pictures in the slides folder on Google Drive, and when each one shows. Add and remove pictures in <a href="https://drive.google.com/drive/folders/1SVW_i0FTDPvsZbw_fzHrIG_G73RxqSY0" target="_blank" rel="noopener">the folder</a>.</p>
<div class="bar">${editor()}</div><form id="form"></form>`],
  overlays: ['Overlays', `<p class="lead">Short messages beside the slides, such as the WiFi code, donations or parking directions.</p>
<div class="split"><div class="stay">${screen('slides')}<div class="bar">${editor('<button type="button" id="play">Play the rotation</button>')}</div></div><form id="form"></form></div>`],
  special: ['Special screens', `<p class="lead">What the TVs show around prayer: the countdown, the reminders and the quiet screen. Change the words, or use your own picture.</p>
<div class="split" id="special"><div class="stay">${screen('slides')}<p id="shown" class="help"></p><div class="bar">${editor()}</div></div><form id="form"></form></div>`],
};

/** The inside of one of these pages, as [title, html]. */
export function displayPage(id) {
  const [title, html] = DISPLAY_PAGES[id];
  return [title, `<link rel="stylesheet" href="/admin-displays.css">${HELP}<div class="disp" data-from="${FROM}">${html}</div><script type="module" src="${FROM}${SCRIPT}"></script>`];
}

/** Passes a request for a script or for data on to the TVs' Worker. The caller has checked the sign-in and where a save comes from. */
export async function displayData(request, env, path) {
  const name = path.slice(FROM.length);
  const data = DATA.includes(name);
  if (!data && name !== SCRIPT && name !== 'slides.json') return new Response('Not found', { status: 404 });
  const save = data && request.method === 'POST';
  const headers = data ? { 'cf-access-jwt-assertion': request.headers.get('cf-access-jwt-assertion'), origin: TV } : {};
  const res = await env.DISPLAYS.fetch(`${TV}${data ? '/admin' : ''}/${name}${data ? '' : new URL(request.url).search}`, save ? { method: 'POST', headers, body: await request.text() } : { headers });
  return new Response(res.body, { status: res.status, headers: { 'content-type': res.headers.get('content-type') || 'text/plain', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}
