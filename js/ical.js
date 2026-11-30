/* ==========================================================================
   Kalenderläsare för iCalendar (.ics, RFC 5545).
   Klarar: radvikning, escapade tecken, heldag/flerdagar, UTC, TZID (IANA och
   vanliga Windows-namn), DURATION, STATUS:CANCELLED, RRULE (DAILY, WEEKLY,
   MONTHLY, YEARLY med INTERVAL, COUNT, UNTIL, BYDAY, BYMONTHDAY, BYMONTH),
   EXDATE och RECURRENCE-ID (ändrade enskilda tillfällen).
   Återkommande händelser expanderas inom ett tidsfönster.
   ========================================================================== */
(function (root) {
  'use strict';

  const DAY = 86400000;
  const WD = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 0 };
  // Vanliga Windows-tidszoner (Outlook/Exchange) → IANA
  const WIN_TZ = {
    'W. Europe Standard Time': 'Europe/Stockholm',
    'Central Europe Standard Time': 'Europe/Budapest',
    'Central European Standard Time': 'Europe/Warsaw',
    'Romance Standard Time': 'Europe/Paris',
    'GMT Standard Time': 'Europe/London',
    'Greenwich Standard Time': 'Atlantic/Reykjavik',
    'FLE Standard Time': 'Europe/Helsinki',
    'E. Europe Standard Time': 'Europe/Chisinau',
    'Russian Standard Time': 'Europe/Moscow',
    'Eastern Standard Time': 'America/New_York',
    'Central Standard Time': 'America/Chicago',
    'Pacific Standard Time': 'America/Los_Angeles',
    'UTC': 'UTC',
    'Coordinated Universal Time': 'UTC',
  };

  /* ---------------------------------------------------------------- tolkning */
  function unfold(text) {
    return String(text || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '');
  }

  function splitUnquoted(s, sep) {
    const out = []; let cur = '', q = false;
    for (const c of s) {
      if (c === '"') q = !q;
      if (c === sep && !q) { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur);
    return out;
  }

  function parseLine(line) {
    let q = false, i = 0;
    for (; i < line.length; i++) {
      const c = line[i];
      if (c === '"') q = !q;
      else if (c === ':' && !q) break;
    }
    if (i >= line.length) return null;
    const parts = splitUnquoted(line.slice(0, i), ';');
    const params = {};
    for (const p of parts.slice(1)) {
      const eq = p.indexOf('=');
      if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, '');
    }
    return { name: parts[0].toUpperCase(), params, value: line.slice(i + 1) };
  }

  function unescapeText(s) {
    return String(s || '').replace(/\\([\\;,nN])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
  }

  /* ---------------------------------------------------------------- tid */
  const fmtCache = {};
  function normTz(tz) {
    if (!tz) return null;
    const t = String(tz).trim().replace(/^\/+/, '');
    if (WIN_TZ[t]) return WIN_TZ[t];
    try { new Intl.DateTimeFormat('en-US', { timeZone: t }); return t; } catch (e) { return null; }
  }
  function tzOffset(tz, utcMs) {
    let f = fmtCache[tz];
    if (!f) {
      f = fmtCache[tz] = new Intl.DateTimeFormat('en-US', {
        timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
      });
    }
    const p = {};
    for (const x of f.formatToParts(new Date(utcMs))) p[x.type] = x.value;
    const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    return asUTC - Math.floor(utcMs / 1000) * 1000;
  }
  /** Väggklocka i en tidszon → absolut tidpunkt. */
  function zonedToDate(y, mo, d, h, mi, s, tz) {
    const guess = Date.UTC(y, mo - 1, d, h, mi, s);
    const off = tzOffset(tz, guess);
    let t = guess - off;
    const off2 = tzOffset(tz, t);
    if (off2 !== off) t = guess - off2;
    return new Date(t);
  }

  /** Returnerar { allDay, date } där date är en lokal Date, eller null. */
  function parseDate(value, params) {
    const v = String(value || '').trim();
    let m = /^(\d{4})(\d{2})(\d{2})$/.exec(v);
    if (m || (params && params.VALUE === 'DATE')) {
      m = m || /^(\d{4})(\d{2})(\d{2})/.exec(v);
      if (!m) return null;
      return { allDay: true, date: new Date(+m[1], +m[2] - 1, +m[3]) };
    }
    m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/i.exec(v);
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3], h = +m[4], mi = +m[5], s = +(m[6] || 0);
    if (m[7]) return { allDay: false, date: new Date(Date.UTC(y, mo - 1, d, h, mi, s)) };
    const tz = params && params.TZID ? normTz(params.TZID) : null;
    if (tz) return { allDay: false, date: zonedToDate(y, mo, d, h, mi, s, tz) };
    return { allDay: false, date: new Date(y, mo - 1, d, h, mi, s) }; // flytande tid = lokal tid
  }

  function parseDuration(v) {
    const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(String(v || '').trim());
    if (!m) return null;
    const ms = ((+m[2] || 0) * 7 * DAY) + ((+m[3] || 0) * DAY) + ((+m[4] || 0) * 3600000) + ((+m[5] || 0) * 60000) + ((+m[6] || 0) * 1000);
    return { ms: m[1] === '-' ? -ms : ms, days: (+m[2] || 0) * 7 + (+m[3] || 0) };
  }

  const localDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDaysD = (d, n) => { const x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; };
  const dayDiff = (a, b) => Math.round((localDay(b) - localDay(a)) / DAY);
  const occKey = (d, allDay) => (allDay ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` : String(d.getTime()));

  /* ---------------------------------------------------------------- RRULE */
  function parseRRule(v) {
    const r = {};
    for (const part of String(v || '').split(';')) {
      const [k, val] = part.split('=');
      if (k && val != null) r[k.toUpperCase()] = val.toUpperCase();
    }
    if (!r.FREQ) return null;
    const out = { freq: r.FREQ, interval: Math.max(1, parseInt(r.INTERVAL, 10) || 1) };
    if (r.COUNT) out.count = parseInt(r.COUNT, 10);
    if (r.UNTIL) {
      const u = parseDate(r.UNTIL, {});
      if (u) out.until = u.allDay ? new Date(u.date.getFullYear(), u.date.getMonth(), u.date.getDate(), 23, 59, 59, 999) : u.date;
    }
    if (r.BYDAY) {
      out.byday = r.BYDAY.split(',').map((x) => {
        const mm = /^([+-]?\d{1,2})?(MO|TU|WE|TH|FR|SA|SU)$/.exec(x.trim());
        return mm ? { n: mm[1] ? parseInt(mm[1], 10) : 0, wd: WD[mm[2]] } : null;
      }).filter(Boolean);
    }
    if (r.BYMONTHDAY) out.bymonthday = r.BYMONTHDAY.split(',').map((x) => parseInt(x, 10)).filter((x) => x && Math.abs(x) <= 31);
    if (r.BYMONTH) out.bymonth = r.BYMONTH.split(',').map((x) => parseInt(x, 10)).filter((x) => x >= 1 && x <= 12);
    return out;
  }

  /** Alla datum i en månad som matchar BYDAY (med eventuell ordning, t.ex. 1MO, -1FR). */
  function monthByDay(y, m, byday) {
    const last = new Date(y, m + 1, 0).getDate();
    const out = [];
    for (const b of byday) {
      const days = [];
      for (let d = 1; d <= last; d++) if (new Date(y, m, d).getDay() === b.wd) days.push(d);
      if (!b.n) out.push(...days);
      else {
        const idx = b.n > 0 ? b.n - 1 : days.length + b.n;
        if (days[idx]) out.push(days[idx]);
      }
    }
    return out;
  }

  /** Generera förekomster (lokala Date) för en händelse med RRULE. */
  function expandRule(start, allDay, rule, from, to, max) {
    const H = start.getHours(), Mi = start.getMinutes(), S = start.getSeconds();
    const mk = (y, m, d) => (allDay ? new Date(y, m, d) : new Date(y, m, d, H, Mi, S));
    const out = [];
    let produced = 0;
    const stopAt = rule.until && rule.until < to ? rule.until : to;
    const plainDays = rule.byday ? rule.byday.filter((b) => !b.n).map((b) => b.wd) : null;
    const inMonth = (d) => !rule.bymonth || rule.bymonth.includes(d.getMonth() + 1);

    for (let k = 0; k < 5000; k++) {
      let cands = [];
      if (rule.freq === 'DAILY') {
        const d = addDaysD(start, k * rule.interval);
        cands = [mk(d.getFullYear(), d.getMonth(), d.getDate())];
        if (plainDays && plainDays.length) cands = cands.filter((c) => plainDays.includes(c.getDay()));
      } else if (rule.freq === 'WEEKLY') {
        const monday = addDaysD(localDay(start), -((start.getDay() + 6) % 7) + k * 7 * rule.interval);
        const wds = plainDays && plainDays.length ? plainDays : [start.getDay()];
        cands = wds.map((wd) => addDaysD(monday, (wd + 6) % 7)).map((d) => mk(d.getFullYear(), d.getMonth(), d.getDate()));
      } else if (rule.freq === 'MONTHLY') {
        const base = new Date(start.getFullYear(), start.getMonth() + k * rule.interval, 1);
        const y = base.getFullYear(), m = base.getMonth();
        const last = new Date(y, m + 1, 0).getDate();
        let days;
        if (rule.bymonthday) days = rule.bymonthday.map((x) => (x > 0 ? x : last + 1 + x)).filter((x) => x >= 1 && x <= last);
        else if (rule.byday && rule.byday.length) days = monthByDay(y, m, rule.byday);
        else days = start.getDate() <= last ? [start.getDate()] : [];
        cands = days.map((d) => mk(y, m, d));
      } else if (rule.freq === 'YEARLY') {
        const y = start.getFullYear() + k * rule.interval;
        const months = rule.bymonth || [start.getMonth() + 1];
        for (const mo of months) {
          const last = new Date(y, mo, 0).getDate();
          const days = rule.bymonthday ? rule.bymonthday.map((x) => (x > 0 ? x : last + 1 + x)) : rule.byday && rule.byday.length ? monthByDay(y, mo - 1, rule.byday) : [start.getDate()];
          days.filter((d) => d >= 1 && d <= last).forEach((d) => cands.push(mk(y, mo - 1, d)));
        }
      } else {
        return { list: [{ date: start }], unsupported: true };
      }
      cands = cands.filter(inMonth).sort((a, b) => a - b);
      // första perioden: inget före startdatum. Om perioden helt saknar träffar fortsätter vi.
      let periodStartedAfter = false;
      for (const c of cands) {
        if (c < start) continue;
        if (c > stopAt) { periodStartedAfter = true; break; }
        produced++;
        if (rule.count && produced > rule.count) return { list: out };
        if (c >= from) out.push({ date: c });
        if (out.length >= max) return { list: out, truncated: true };
      }
      if (periodStartedAfter) break;
      if (rule.count && produced >= rule.count) break;
      // säkerhetsstopp: periodens början ligger efter fönstret
      if (cands.length === 0) {
        const probe = rule.freq === 'YEARLY' ? new Date(start.getFullYear() + k * rule.interval, 0, 1)
          : rule.freq === 'MONTHLY' ? new Date(start.getFullYear(), start.getMonth() + k * rule.interval, 1)
          : addDaysD(start, k * rule.interval * (rule.freq === 'WEEKLY' ? 7 : 1));
        if (probe > stopAt) break;
      }
    }
    return { list: out };
  }

  /* ---------------------------------------------------------------- huvudfunktion */
  /**
   * parse(text, { from, to, max }) →
   *   { name, events: [{ uid, title, location, description, allDay, start: Date, end: Date }], skipped, truncated, unsupported }
   * from/to begränsar vilka förekomster som tas med (Date).
   */
  function parse(text, opts) {
    const o = opts || {};
    const from = o.from || new Date(1900, 0, 1);
    const to = o.to || new Date(2200, 0, 1);
    const max = o.max || 5000;
    const lines = unfold(text).split('\n');
    if (!lines.some((l) => /^BEGIN:VCALENDAR/i.test(l.trim()))) throw new Error('Filen är ingen iCalendar-fil (BEGIN:VCALENDAR saknas).');

    let name = '';
    const raw = [];
    const stack = [];
    let cur = null;
    for (const lineRaw of lines) {
      const line = lineRaw.trimEnd();
      if (!line) continue;
      const p = parseLine(line);
      if (!p) continue;
      if (p.name === 'BEGIN') {
        stack.push(p.value.toUpperCase());
        if (p.value.toUpperCase() === 'VEVENT' && stack.length >= 2) cur = { props: {} };
        continue;
      }
      if (p.name === 'END') {
        const what = stack.pop();
        if (what === 'VEVENT' && cur) { raw.push(cur); cur = null; }
        continue;
      }
      const top = stack[stack.length - 1];
      if (top === 'VCALENDAR' && p.name === 'X-WR-CALNAME') name = unescapeText(p.value).trim();
      if (top === 'VEVENT' && cur) {
        if (p.name === 'EXDATE') (cur.props.EXDATE = cur.props.EXDATE || []).push(p);
        else if (!cur.props[p.name]) cur.props[p.name] = p;
      }
    }

    let skipped = 0, truncated = false, unsupported = 0;
    const events = [];
    // RECURRENCE-ID: ändrade tillfällen ersätter grundserien
    const overrides = {};
    for (const r of raw) {
      const rid = r.props['RECURRENCE-ID'];
      const uid = r.props.UID ? r.props.UID.value : '';
      if (rid && uid) {
        const d = parseDate(rid.value, rid.params);
        if (d) (overrides[uid] = overrides[uid] || new Set()).add(occKey(d.date, d.allDay));
      }
    }

    for (const r of raw) {
      const P = r.props;
      const status = P.STATUS ? P.STATUS.value.trim().toUpperCase() : '';
      const ds = P.DTSTART ? parseDate(P.DTSTART.value, P.DTSTART.params) : null;
      if (!ds || status === 'CANCELLED') { skipped++; continue; }
      const uid = P.UID ? P.UID.value.trim() : '';
      const title = P.SUMMARY ? unescapeText(P.SUMMARY.value).trim() : '';
      const location = P.LOCATION ? unescapeText(P.LOCATION.value).trim() : '';
      const description = P.DESCRIPTION ? unescapeText(P.DESCRIPTION.value).trim() : '';

      // varaktighet
      let durMs = 0, durDays = ds.allDay ? 1 : 0;
      if (P.DTEND) {
        const de = parseDate(P.DTEND.value, P.DTEND.params);
        if (de) {
          if (ds.allDay) durDays = Math.max(1, dayDiff(ds.date, de.date));
          else durMs = Math.max(0, de.date - ds.date);
        }
      } else if (P.DURATION) {
        const du = parseDuration(P.DURATION.value);
        if (du) { if (ds.allDay) durDays = Math.max(1, du.days || 1); else durMs = Math.max(0, du.ms); }
      }
      const endOf = (start) => (ds.allDay ? addDaysD(start, durDays) : new Date(start.getTime() + durMs));
      const base = { uid, title: title || '(utan titel)', location, description, allDay: ds.allDay };

      const rule = P.RRULE && !P['RECURRENCE-ID'] ? parseRRule(P.RRULE.value) : null;
      if (!rule) {
        const end = endOf(ds.date);
        if (end >= from && ds.date <= to) events.push({ ...base, start: ds.date, end });
        continue;
      }
      const ex = new Set();
      for (const e of P.EXDATE || []) {
        for (const v of e.value.split(',')) { const d = parseDate(v, e.params); if (d) ex.add(occKey(d.date, d.allDay)); }
      }
      const ov = overrides[uid];
      // ta med förekomster som pågår när fönstret börjar
      const res = expandRule(ds.date, ds.allDay, rule, ds.allDay ? addDaysD(from, -durDays) : new Date(from.getTime() - durMs), to, max);
      if (res.truncated) truncated = true;
      if (res.unsupported) unsupported++;
      for (const occ of res.list) {
        const k = occKey(occ.date, ds.allDay);
        if (ex.has(k) || (ov && ov.has(k))) continue;
        events.push({ ...base, start: occ.date, end: endOf(occ.date) });
      }
      if (events.length >= max) { truncated = true; break; }
    }
    events.sort((a, b) => a.start - b.start);
    if (events.length > max) { events.length = max; truncated = true; }
    return { name, events, skipped, truncated, unsupported };
  }

  root.PluggICS = { parse, _internal: { unfold, parseLine, parseDate, parseDuration, parseRRule, zonedToDate, normTz } };
})(typeof window !== 'undefined' ? window : globalThis);
