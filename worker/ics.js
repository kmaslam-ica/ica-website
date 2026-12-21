// Minimal iCalendar parser for a public Google Calendar feed.
// Returns upcoming event occurrences as { start, end, allDay, summary, location, description, url }
// where start/end are "YYYY-MM-DDTHH:MM" wall-clock strings in the masjid's time zone.
const TZ = 'America/Chicago';

function unfold(text) {
  return text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
}

function unescape(v) {
  return v.replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
}

function wall(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

// Parse a DTSTART/DTEND value into a wall-clock string in TZ.
function parseDate(params, value) {
  const allDay = /VALUE=DATE(?!-)/.test(params) || /^\d{8}$/.test(value);
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h = '00', mi = '00', , z] = m;
  if (allDay) return { s: `${y}-${mo}-${d}T00:00`, allDay: true };
  if (z) return { s: wall(new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi))), allDay: false };
  // TZID=... or floating: Google's public feeds use the calendar's zone (America/Chicago here), so treat as wall time.
  const tz = (params.match(/TZID=([^;:]+)/) || [])[1];
  if (tz && tz !== TZ) {
    // Convert from another zone: find the UTC instant whose wall time in tz equals the value.
    const guess = Date.UTC(+y, +mo - 1, +d, +h, +mi);
    const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const parts = Object.fromEntries(fmt.formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
    const asUTC = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
    return { s: wall(new Date(guess - (asUTC - guess))), allDay: false };
  }
  return { s: `${y}-${mo}-${d}T${h}:${mi}`, allDay: false };
}

// Wall-clock arithmetic helpers (treat wall strings as UTC for date math only).
const toMs = (s) => Date.parse(`${s}:00Z`);
const fromMs = (ms) => new Date(ms).toISOString().slice(0, 16);
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function expand(ev, from, to) {
  const out = [];
  const dur = ev.end ? toMs(ev.end) - toMs(ev.start) : 0;
  const push = (s) => { if (!ev.exdates.has(s.slice(0, 10)) && toMs(s) + dur >= toMs(from) && toMs(s) <= toMs(to)) out.push({ ...ev, start: s, end: ev.end ? fromMs(toMs(s) + dur) : null }); };
  if (!ev.rrule) { push(ev.start); return out; }
  const r = Object.fromEntries(ev.rrule.split(';').map((kv) => kv.split('=')));
  const interval = +(r.INTERVAL || 1);
  const until = r.UNTIL ? parseDate(r.UNTIL.length === 8 ? 'VALUE=DATE' : '', r.UNTIL).s : null;
  const count = r.COUNT ? +r.COUNT : Infinity;
  const limit = until && toMs(until) < toMs(to) ? until : to;
  let n = 0;
  const startMs = toMs(ev.start);
  const day = 864e5;
  if (r.FREQ === 'DAILY') {
    for (let t = startMs; t <= toMs(limit) && n < count; t += interval * day, n++) push(fromMs(t));
  } else if (r.FREQ === 'WEEKLY') {
    const by = r.BYDAY ? r.BYDAY.split(',').map((d) => DAYS.indexOf(d.slice(-2))) : [new Date(startMs).getUTCDay()];
    const timeOfDay = startMs % day;
    const weekStart = startMs - timeOfDay - new Date(startMs).getUTCDay() * day;
    for (let w = weekStart; w <= toMs(limit) && n < count; w += interval * 7 * day) {
      for (const dow of [...by].sort((a, b) => a - b)) {
        const tt = w + dow * day + timeOfDay;
        if (tt < startMs || tt > toMs(limit) || n >= count) continue;
        push(fromMs(tt)); n++;
      }
    }
  } else if (r.FREQ === 'MONTHLY' && !r.BYDAY) {
    const d0 = new Date(startMs);
    for (let i = 0; n < count; i += interval, n++) {
      const t = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + i, d0.getUTCDate(), d0.getUTCHours(), d0.getUTCMinutes());
      if (t > toMs(limit)) break;
      push(fromMs(t));
    }
  } else if (r.FREQ === 'YEARLY') {
    const d0 = new Date(startMs);
    for (let i = 0; n < count; i += interval, n++) {
      const t = Date.UTC(d0.getUTCFullYear() + i, d0.getUTCMonth(), d0.getUTCDate(), d0.getUTCHours(), d0.getUTCMinutes());
      if (t > toMs(limit)) break;
      push(fromMs(t));
    }
  } else {
    push(ev.start); // unsupported rule: show the first occurrence only
  }
  return out;
}

export function upcoming(text, days = 60, now = new Date()) {
  const lines = unfold(text).split('\n');
  const events = [];
  const overrides = new Map(); // UID|RECURRENCE-ID date -> true (moved/cancelled instances)
  let cur = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = { exdates: new Set() }; continue; }
    if (line === 'END:VEVENT') { if (cur && cur.start && cur.status !== 'CANCELLED') events.push(cur); else if (cur && cur.recurrenceId) events.push(cur); cur = null; continue; }
    if (!cur) continue;
    const i = line.indexOf(':');
    if (i < 0) continue;
    const head = line.slice(0, i), value = line.slice(i + 1);
    const [name, ...rest] = head.split(';');
    const params = rest.join(';');
    switch (name) {
      case 'DTSTART': { const d = parseDate(params, value); if (d) { cur.start = d.s; cur.allDay = d.allDay; } break; }
      case 'DTEND': { const d = parseDate(params, value); if (d) cur.end = d.s; break; }
      case 'RRULE': cur.rrule = value; break;
      case 'EXDATE': value.split(',').forEach((v) => { const d = parseDate(params, v); if (d) cur.exdates.add(d.s.slice(0, 10)); }); break;
      case 'RECURRENCE-ID': { const d = parseDate(params, value); if (d) cur.recurrenceId = d.s.slice(0, 10); break; }
      case 'UID': cur.uid = value; break;
      case 'STATUS': cur.status = value; break;
      case 'SUMMARY': cur.summary = unescape(value); break;
      case 'LOCATION': cur.location = unescape(value); break;
      case 'DESCRIPTION': cur.description = unescape(value); break;
      case 'URL': cur.url = value; break;
      case 'ATTACH': (cur.attach ||= []).push({ params, value }); break;
    }
  }
  // An edited single instance may lose its attachment and description: fall back to the series' own.
  const masters = new Map(events.filter((e) => !e.recurrenceId && e.uid).map((e) => [e.uid, e]));
  for (const e of events) {
    const m = e.recurrenceId && masters.get(e.uid);
    if (m) { if (!e.attach) e.attach = m.attach; if (!e.description) e.description = m.description; }
  }
  // Instances that were edited or cancelled on their own replace the series occurrence on that date.
  for (const e of events) if (e.recurrenceId && e.uid) overrides.set(`${e.uid}|${e.recurrenceId}`, true);
  const from = wall(now);
  const to = fromMs(toMs(from) + days * 864e5);
  const out = [];
  for (const e of events) {
    if (e.recurrenceId) { if (e.status !== 'CANCELLED' && e.start) out.push(...expand({ ...e, rrule: null }, from, to)); continue; }
    for (const o of expand(e, from, to)) if (!overrides.has(`${e.uid}|${o.start.slice(0, 10)}`)) out.push(o);
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}
