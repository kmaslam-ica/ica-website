// Admin area (/admin/): side menu, and the settings page (values, unsaved changes, one save for everything).
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // ---------- Side menu on phones ----------
  const menu = $('.adm__menu');
  const openMenu = (on) => menu.setAttribute('aria-expanded', on);
  menu.addEventListener('click', () => openMenu(menu.getAttribute('aria-expanded') !== 'true'));

  // ---------- Help switch (remembered on this device) ----------
  const sw = $('#help-switch');
  const store = (fn) => { try { return fn(); } catch { return null; } };
  const help = (on) => { sw.setAttribute('aria-checked', on); document.body.classList.toggle('show-help', on); };
  if (sw) {
    help(store(() => localStorage.getItem('admin-help')) === 'on');
    sw.addEventListener('click', () => { const on = sw.getAttribute('aria-checked') !== 'true'; help(on); store(() => localStorage.setItem('admin-help', on ? 'on' : 'off')); });
  }

  const form = $('#settings');
  if (!form) return;

  let base = JSON.parse($('#state').textContent);
  const { leads, maxNotices, maxCountdowns } = base;
  const pictures = {};   // path -> { url for the preview, base64 }
  const bar = $('#savebar'), errors = $('#errors');
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // ---------- Panels ----------
  const panels = $$('[data-panel]');
  function open(id, focus) {
    const p = panels.find((x) => x.dataset.panel === id) || panels[0];
    panels.forEach((x) => { x.hidden = x !== p; });
    $$('[data-nav]').forEach((a) => (a.dataset.nav === p.dataset.panel ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    $('span', menu).textContent = p.dataset.title;
    document.title = `${p.dataset.title} · ICA admin`;
    openMenu(false);
    if (focus) { scrollTo(0, 0); $('h2', p).focus({ preventScroll: true }); }
  }
  const fromHash = () => location.hash.slice(1);
  addEventListener('hashchange', () => open(fromHash(), true));

  // ---------- Lists: announcements, countdowns and short links ----------
  const nList = $('#notice-list'), cList = $('#count-list'), lList = $('#link-list');
  let serial = 0;
  function addItem(list, tpl, prefix, data) {
    const el = $(tpl).content.firstElementChild.cloneNode(true);
    serial += 1;
    $$('[id], [for], [aria-describedby]', el).forEach((x) => ['id', 'for', 'aria-describedby'].forEach((a) => { if (x.hasAttribute(a)) x.setAttribute(a, x.getAttribute(a).replace('ID', serial)); }));
    for (const [k, v] of Object.entries(data)) { const f = $(`[name="${prefix}.${k}"]`, el); if (f) f.value = v; }
    list.append(el);
    return el;
  }
  const addNotice = (n) => addItem(nList, '#notice-tpl', 'n', n);
  const addCount = (c) => addItem(cList, '#count-tpl', 'c', c);
  function addLink(l) {
    const el = $('#link-tpl').content.firstElementChild.cloneNode(true);
    $('[name="l.from"]', el).value = l.from.replace(/^\//, '');
    $('[name="l.to"]', el).value = l.to;
    if (l.setting) { el.dataset.setting = l.setting; $('[name="l.to"]', el).hidden = true; $('[name="l.from"]', el).readOnly = true; $('.adm__follow', el).hidden = false; $('.adm__follow span', el).textContent = l.setting.split('.').pop(); }
    $('[data-do="remove"]', el).setAttribute('aria-label', `Remove /${l.from.replace(/^\//, '') || 'new short link'}`);
    lList.append(el);
    return el;
  }
  const val = (el, name) => $(`[name="${name}"]`, el).value.replace(/\r\n/g, '\n');
  const readNotices = () => [...nList.children].map((el) => Object.fromEntries(['type', 'text', 'link', 'from', 'until'].map((k) => [k, val(el, `n.${k}`)])));
  const readCounts = () => [...cList.children].map((el) => Object.fromEntries(['title', 'date', 'time', 'goal', 'raised', 'text', 'button', 'link', 'page'].map((k) => [k, val(el, `c.${k}`)])));
  const readLinks = () => [...lList.children].map((el) => {
    const from = val(el, 'l.from').trim(), to = val(el, 'l.to');
    const l = { from: from ? '/' + from.replace(/^\/+/, '') : '', to };
    return el.dataset.setting ? { ...l, setting: el.dataset.setting } : l;
  });

  // Names, order buttons and the status label of a list
  function drawItems(list, name, max, empty, add, state) {
    const items = [...list.children];
    items.forEach((el, i) => {
      $('[data-n]', el).textContent = `${name} ${i + 1}`;
      const [text, kind] = state(i), s = $('[data-state]', el);
      s.textContent = text; s.dataset.state = kind;
      $('[data-do="up"]', el).disabled = i === 0;
      $('[data-do="down"]', el).disabled = i === items.length - 1;
      $$('[data-do]', el).forEach((b) => b.setAttribute('aria-label', `${b.textContent}: ${name.toLowerCase()} ${i + 1}`));
    });
    $(empty).hidden = items.length > 0;
    $(add).disabled = items.length >= max;
  }
  function drawCounts() {
    const counts = readCounts(), now = today();
    drawItems(cList, 'Countdown', maxCountdowns, '#count-empty', '#count-add', (i) => {
      const c = counts[i];
      if (!c.title.trim() || (!c.date && !c.goal.trim())) return ['Not finished', 'off'];
      if (!c.date) return ['Showing', 'on'];
      const days = Math.round((Date.parse(c.date) - Date.parse(now)) / 864e5);
      return days < 0 ? ['Ended', 'off'] : [days === 0 ? 'Showing, today' : `Showing, ${days} ${days === 1 ? 'day' : 'days'} left`, 'on'];
    });
  }
  function drawNotices() {
    const all = readNotices(), now = today();
    drawItems(nList, 'Announcement', maxNotices, '#notice-empty', '#notice-add', (i) => {
      const n = all[i];
      return !n.text.trim() ? ['Empty', 'off'] : n.until && now > n.until ? ['Ended', 'off'] : n.from && now < n.from ? ['Scheduled', 'wait'] : ['Showing', 'on'];
    });
    [...nList.children].forEach((el, i) => {
      const n = all[i];
      const p = $('[data-preview]', el);
      p.className = `notice adm__preview notice--${n.type}`;
      $('.notice__lead', p).textContent = leads[n.type] || '';
      $('span', p).textContent = n.text || 'Your message will look like this.';
      $('u', p).hidden = !n.link;
    });
  }

  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (!b) return;
    const el = b.closest('.adm__item, .adm__link');
    if (b.dataset.do === 'up') el.previousElementSibling.before(el);
    if (b.dataset.do === 'down') el.nextElementSibling.after(el);
    if (b.dataset.do === 'remove') { const panel = el.closest('[data-panel]'); el.remove(); $('[id$="-add"]', panel).focus(); } else if (!b.disabled) b.focus();
    refresh();
  });
  $('#notice-add').addEventListener('click', () => { const el = addNotice({ type: 'general' }); refresh(); $('[name="n.type"]', el).focus(); });
  $('#count-add').addEventListener('click', () => { const el = addCount({}); refresh(); $('[name="c.title"]', el).focus(); });
  $('#link-add').addEventListener('click', () => { const el = addLink({ from: '', to: '' }); refresh(); $('[name="l.from"]', el).focus(); });

  // ---------- Pictures: shrunk in the browser, so uploads are small and carry no location data ----------
  const imageValue = {};
  function drawImage(box) {
    const path = box.dataset.image, v = imageValue[path], img = $('img', box), note = $('[data-image-note]', box);
    img.hidden = !v; note.hidden = true;
    if (v) img.src = pictures[path]?.url || v; else img.removeAttribute('src');
    $('[data-image-label]', box).textContent = v ? 'Replace picture' : 'Choose a picture';
    $('[data-image-remove]', box).hidden = !v;
  }
  async function shrink(file) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', 0.85);
    return { url, base64: url.split(',')[1] };
  }
  $$('[data-image]').forEach((box) => {
    const path = box.dataset.image, input = $('input', box), note = $('[data-image-note]', box);
    $('img', box).addEventListener('error', () => { $('img', box).hidden = true; note.textContent = 'This picture was just saved and is still being published.'; note.hidden = false; });
    input.addEventListener('change', async () => {
      const file = input.files[0];
      input.value = '';
      if (!file) return;
      try { pictures[path] = await shrink(file); imageValue[path] = `new:${pictures[path].base64.length}:${file.name}`; drawImage(box); } catch { note.textContent = 'This file could not be opened as a picture. Please use a JPG or PNG.'; note.hidden = false; }
      refresh();
    });
    $('[data-image-remove]', box).addEventListener('click', () => { delete pictures[path]; imageValue[path] = ''; drawImage(box); refresh(); $('input', box).focus(); });
  });

  // ---------- Values ----------
  const control = (path) => form.elements[path];
  const valueOf = (path) => (path in imageValue ? imageValue[path] : control(path).value.replace(/\r\n/g, '\n'));
  function fill() {
    for (const [path, v] of Object.entries(base.values)) {
      const box = $(`[data-image="${path}"]`);
      if (box) { delete pictures[path]; imageValue[path] = v; drawImage(box); } else control(path).value = v;
    }
    nList.replaceChildren(); base.notices.forEach(addNotice);
    cList.replaceChildren(); base.countdowns.forEach(addCount);
    lList.replaceChildren(); base.links.forEach(addLink);
    refresh();
  }

  function changes() {
    const out = { values: {}, pictures: {} }, groups = {};
    const count = (g) => { groups[g] = (groups[g] || 0) + 1; };
    for (const [path, was] of Object.entries(base.values)) {
      const now = valueOf(path);
      if (now === was) continue;
      out.values[path] = { was, now };
      if (pictures[path]) out.pictures[path] = pictures[path].base64;
      const el = $(`[data-image="${path}"]`) || $(`[name="${path}"]`);
      count(el.closest('[data-panel]').dataset.panel);
    }
    const notices = readNotices(), counts = readCounts(), links = readLinks();
    if (!same(notices, base.notices)) { out.notices = { was: base.notices, now: notices }; count('announcements'); }
    if (!same(counts, base.countdowns)) { out.countdowns = { was: base.countdowns, now: counts }; count('countdowns'); }
    if (!same(links, base.links)) { out.links = { was: base.links, now: links }; count('links'); }
    return { out, groups };
  }

  function refresh() {
    drawNotices();
    drawCounts();
    const { groups } = changes();
    const ids = Object.keys(groups);
    $$('[data-nav]').forEach((a) => a.classList.toggle('is-changed', ids.includes(a.dataset.nav)));
    bar.hidden = !ids.length;
    document.body.classList.toggle('has-savebar', ids.length > 0);
    $('#save-count').textContent = 'Unsaved changes';
    $('#save-where').textContent = panels.filter((p) => ids.includes(p.dataset.panel)).map((p) => p.dataset.title).join(', ');
  }
  form.addEventListener('input', refresh);
  addEventListener('beforeunload', (e) => { if (!bar.hidden) e.preventDefault(); });

  $('#discard').addEventListener('click', () => {
    if (!confirm('Discard all unsaved changes?')) return;
    errors.hidden = true;
    fill();
  });

  // ---------- Save ----------
  function toast(text) {
    $('.adm__flash--ok')?.remove();
    const p = Object.assign(document.createElement('p'), { className: 'adm__flash adm__flash--ok', textContent: text });
    p.setAttribute('role', 'status');
    document.body.append(p);
    setTimeout(() => p.remove(), 10000);
  }
  function showErrors(list) {
    const ul = document.createElement('ul');
    list.forEach(({ group, message }) => {
      const li = document.createElement('li');
      const title = panels.find((p) => p.dataset.panel === group)?.dataset.title;
      if (title) li.append(Object.assign(document.createElement('a'), { href: `#${group}`, textContent: title }), ': ');
      li.append(message);
      ul.append(li);
    });
    errors.replaceChildren(Object.assign(document.createElement('strong'), { textContent: 'Not saved' }), ul);
    errors.hidden = false;
    if (list[0].group && list[0].group !== fromHash()) location.hash = list[0].group;
    scrollTo(0, 0);
  }
  const save = $('#save');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (bar.hidden || save.disabled) return;
    save.disabled = true; save.textContent = 'Saving…'; form.inert = true;
    let result;
    try {
      const r = await fetch('/admin/settings/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(changes().out) });
      if (!r.ok) throw new Error();
      result = await r.json();
    } catch { result = { ok: false, errors: [{ message: 'The website could not be reached, or your sign-in has ended. Your changes are still on this page. Open the admin page in a new tab to sign in again, then press Save here.' }] }; }
    save.disabled = false; save.textContent = 'Save and publish'; form.inert = false;
    if (!result.ok) return showErrors(result.errors);
    errors.hidden = true;
    // Keep showing the picture that was just sent until the new version of the site is up.
    const sent = { ...pictures };
    base = { ...base, ...result.state };
    fill();
    $$('[data-image]').forEach((box) => { const pic = sent[box.dataset.image]; if (pic && imageValue[box.dataset.image]) $('img', box).src = pic.url; });
    toast(result.message);
  });

  fill();
  open(fromHash());
})();
