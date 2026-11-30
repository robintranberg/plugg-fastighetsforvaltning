/* ==========================================================================
   Plugg – studiedashboard för Fastighetsförvaltning
   All data sparas lokalt i webbläsaren (localStorage). Inget skickas någonstans.
   ========================================================================== */
(() => {
  'use strict';

  const D = window.PLUGG_DATA;
  const KEY = 'plugg.v1';
  const SCHEMA = 1;

  /* ------------------------------------------------------------------ utils */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC_MAP[c]);
  let uidCounter = 0;
  const uid = () => Date.now().toString(36) + (uidCounter++ % 1679616).toString(36).padStart(4, '0') + Math.random().toString(36).slice(2, 6);
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const num = (v, d = 0) => { const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : d; };
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  const nf0 = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat('sv-SE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const kr = (n) => (Number.isFinite(n) ? nf0.format(Math.round(n)) : '–') + ' kr';
  const pct = (n, f = nf2) => (Number.isFinite(n) ? f.format(n) + ' %' : '–');

  /* ------------------------------------------------------------------ dates */
  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const isISO = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => toISO(new Date());
  const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
  const diffDays = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
  const addMonths = (iso, n) => {
    const d = parseISO(iso); const day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last)); return toISO(d);
  };
  const weekday = (iso) => (parseISO(iso).getDay() + 6) % 7; // 0 = måndag
  const weekStart = (iso) => addDays(iso, -weekday(iso));
  const isoWeek = (iso) => {
    const d = parseISO(iso);
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - yearStart) / 86400000 + 1) / 7);
  };
  const fmt = (iso, o) => (isISO(iso) ? new Intl.DateTimeFormat('sv-SE', o).format(parseISO(iso)) : '');
  const fmtShort = (iso) => fmt(iso, { day: 'numeric', month: 'short' });
  const fmtLong = (iso) => fmt(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const fmtMin = (m) => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h${r ? ' ' + r + ' min' : ''}` : `${r} min`; };
  const DAYS = ['Måndag', 'Tisdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lördag', 'Söndag'];
  const DAYS_SHORT = ['mån', 'tis', 'ons', 'tor', 'fre', 'lör', 'sön'];

  /* ------------------------------------------------------------------ icons */
  const ICONS = {
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    check: '<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
    note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    bookOpen: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h.01M12 19h.01M16 19h.01"/>',
    wallet: '<rect x="2" y="5" width="20" height="15" rx="2"/><path d="M2 10h20M16 15h2"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    trash: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    play: '<path d="m6 4 14 8-14 8z"/>',
    pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    skip: '<path d="m5 4 10 8-10 8zM19 5v14"/>',
    menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    pin: '<path d="M12 17v5M9 10.76V6h6v4.76l2 3.24H7z"/><path d="M8 2h8"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    columns: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/>',
    chevL: '<path d="m15 18-6-6 6-6"/>',
    chevR: '<path d="m9 18 6-6-6-6"/>',
    sparkle: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
    shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    keyboard: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>',
  };
  const icon = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

  const COLORS = ['#0f766e', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#ca8a04', '#16a34a', '#0891b2', '#dc2626', '#475569'];

  /* ------------------------------------------------------------------ state */
  function defaultState() {
    const start = today();
    return {
      schema: SCHEMA,
      settings: {
        onboarded: false,
        name: '',
        program: 'Fastighetsförvaltare',
        school: '',
        start,
        end: addMonths(start, 30),
        totalPoints: null,
        weeklyGoalHours: 10,
        theme: 'auto',
        accent: COLORS[0],
        notify: false,
        sound: true,
        pomo: { work: 25, short: 5, long: 15, longEvery: 4 },
        lastExport: null,
        calProxy: '',
      },
      calendars: [],
      events: [],
      courses: [],
      tasks: [],
      schedule: [],
      sessions: [],
      notes: [],
      cards: [],
      budget: [],
      links: [],
      quickNote: '',
      timer: { phase: 'work', running: false, endAt: 0, remaining: 25 * 60000, length: 25 * 60000, count: 0, courseId: '' },
    };
  }

  function mergeDefaults(s) {
    const d = defaultState();
    if (!s || typeof s !== 'object') return d;
    const out = { ...d, ...s };
    out.settings = { ...d.settings, ...(s.settings || {}) };
    out.settings.pomo = { ...d.settings.pomo, ...((s.settings || {}).pomo || {}) };
    out.timer = { ...d.timer, ...(s.timer || {}) };
    for (const k of ['courses', 'tasks', 'schedule', 'sessions', 'notes', 'cards', 'budget', 'links', 'calendars', 'events']) {
      if (!Array.isArray(out[k])) out[k] = [];
    }
    if (typeof out.quickNote !== 'string') out.quickNote = '';
    out.schema = SCHEMA;
    return out;
  }

  let storageOK = true;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      return mergeDefaults(raw ? JSON.parse(raw) : null);
    } catch (e) {
      storageOK = false;
      return defaultState();
    }
  }
  let state = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); storageOK = true; }
    catch (e) { if (storageOK) toast('Kunde inte spara – lagringen är full eller blockerad.'); storageOK = false; }
  }
  /** Ändra state, spara och rendera om. */
  function commit(fn, rerender = true) {
    fn(state); save();
    if (rerender) { renderView(); updateNav(); }
  }
  /** Ta en ögonblicksbild för "Ångra". */
  function withUndo(message, fn) {
    const snap = JSON.stringify(state);
    commit(fn);
    toast(message, { label: 'Ångra', run: () => { state = mergeDefaults(JSON.parse(snap)); save(); renderView(); updateNav(); } });
  }

  /* ------------------------------------------------------------------ lookups */
  const course = (id) => state.courses.find((c) => c.id === id);
  const courseName = (id) => (course(id) || {}).name || '';
  const courseColor = (id) => (course(id) || {}).color || 'var(--text-3)';
  const courseOptions = (empty = 'Ingen kurs') => [{ value: '', label: empty }, ...state.courses.map((c) => ({ value: c.id, label: c.name }))];
  const openTasks = () => state.tasks.filter((t) => t.status !== 'done');
  const dueCards = () => state.cards.filter((c) => !c.due || c.due <= today());
  const minutesOn = (iso) => state.sessions.filter((s) => s.date === iso).reduce((a, s) => a + num(s.minutes), 0);
  const minutesBetween = (a, b) => state.sessions.filter((s) => s.date >= a && s.date <= b).reduce((x, s) => x + num(s.minutes), 0);
  const earnedPoints = () => state.courses.filter((c) => c.status === 'done' && c.grade !== 'IG').reduce((a, c) => a + num(c.points), 0);
  const plannedPoints = () => state.courses.reduce((a, c) => a + num(c.points), 0);

  function streak() {
    let d = today(); let n = 0;
    if (minutesOn(d) === 0) d = addDays(d, -1);
    while (minutesOn(d) > 0) { n++; d = addDays(d, -1); }
    return n;
  }

  function dueChip(iso) {
    if (!isISO(iso)) return '';
    const d = diffDays(today(), iso);
    if (d < 0) return `<span class="due late">${-d} d sen</span>`;
    if (d === 0) return '<span class="due soon">Idag</span>';
    if (d === 1) return '<span class="due soon">Imorgon</span>';
    if (d <= 3) return `<span class="due soon">Om ${d} dagar</span>`;
    return `<span class="due ok">${d <= 14 ? 'Om ' + d + ' dagar' : fmtShort(iso)}</span>`;
  }

  /* ------------------------------------------------------------------ theme */
  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return null;
    const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function luminance([r, g, b]) {
    const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function applyTheme() {
    const root = document.documentElement;
    const t = state.settings.theme;
    if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
    const accent = hexToRgb(state.settings.accent) ? state.settings.accent : COLORS[0];
    root.style.setProperty('--accent', accent);
    const L = luminance(hexToRgb(accent));
    // välj den textfärg på accentytor som ger bäst kontrast
    const onWhite = 1.05 / (L + 0.05), onBlack = (L + 0.05) / 0.05;
    root.style.setProperty('--on-accent', onWhite >= onBlack ? '#ffffff' : '#0b0d10');
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#0e1116');
  }
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { applyTheme(); if (currentView === 'oversikt' || currentView === 'fokus') renderView(); };
    if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
  }

  /* ------------------------------------------------------------------ toast */
  function toast(msg, action) {
    let box = $('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const el = document.createElement('div'); el.className = 'toast';
    el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
    if (action) el.querySelector('button').addEventListener('click', () => { action.run(); el.remove(); });
    box.appendChild(el);
    setTimeout(() => el.remove(), action ? 6000 : 3200);
  }

  /* ------------------------------------------------------------------ modal */
  const modalStack = [];
  function openModal({ title, body, foot = '', wide = false, cls = '', onClose }) {
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.innerHTML = `<div class="modal ${wide ? 'wide' : ''} ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title || 'Dialog')}">
      ${title ? `<div class="modal-head"><h2>${esc(title)}</h2><button class="icon-btn" data-x="close" aria-label="Stäng">${icon('x')}</button></div>` : ''}
      <div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}</div>`;
    const prevFocus = document.activeElement;
    const close = () => {
      overlay.remove();
      const i = modalStack.indexOf(api); if (i >= 0) modalStack.splice(i, 1);
      if (onClose) onClose();
      if (prevFocus && prevFocus.focus && document.contains(prevFocus)) prevFocus.focus();
    };
    const api = { el: overlay, close };
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
    overlay.addEventListener('click', (e) => { if (e.target.closest('[data-x="close"],[data-x="cancel"]')) close(); });
    document.body.appendChild(overlay);
    modalStack.push(api);
    setTimeout(() => { const f = overlay.querySelector('[autofocus], .modal-body input:not([type=hidden]):not([type=checkbox]), .modal-body textarea, .modal-body select'); if (f) f.focus(); }, 30);
    return api;
  }

  function confirmModal(text, okLabel = 'Ta bort') {
    return new Promise((resolve) => {
      let done = false;
      const m = openModal({
        title: 'Är du säker?', body: `<p>${esc(text)}</p>`,
        foot: `<button class="btn" data-x="cancel">Avbryt</button><button class="btn primary" data-x="ok">${esc(okLabel)}</button>`,
        onClose: () => { if (!done) resolve(false); },
      });
      m.el.querySelector('[data-x="ok"]').addEventListener('click', () => { done = true; resolve(true); m.close(); });
    });
  }

  function fieldHTML(f, v) {
    const val = v ?? f.value ?? '';
    const id = 'f_' + f.name;
    const req = f.required ? 'required' : '';
    const hint = f.hint ? `<span class="hint">${esc(f.hint)}</span>` : '';
    let input;
    switch (f.type) {
      case 'select':
        input = `<select class="input" id="${id}" name="${f.name}">${(f.options || []).map((o) => {
          const ov = typeof o === 'object' ? o.value : o; const ol = typeof o === 'object' ? o.label : o;
          return `<option value="${esc(ov)}" ${String(ov) === String(val) ? 'selected' : ''}>${esc(ol)}</option>`;
        }).join('')}</select>`; break;
      case 'textarea':
        input = `<textarea class="input" id="${id}" name="${f.name}" rows="${f.rows || 4}" placeholder="${esc(f.placeholder || '')}">${esc(val)}</textarea>`; break;
      case 'checkbox':
        return `<label class="check ${f.full ? 'full' : ''}"><input type="checkbox" class="cbox" name="${f.name}" ${val ? 'checked' : ''}> ${esc(f.label)}</label>`;
      case 'color':
        input = `<div class="color-swatches" data-color-field="${f.name}">${COLORS.map((c) => `<button type="button" class="swatch ${c === val ? 'on' : ''}" style="background:${c}" data-c="${c}" aria-label="Färg ${c}"></button>`).join('')}</div><input type="hidden" name="${f.name}" value="${esc(val || COLORS[0])}">`; break;
      default:
        input = `<input class="input" id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(val)}" ${req} ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} ${f.step != null ? `step="${f.step}"` : ''} placeholder="${esc(f.placeholder || '')}" ${f.list ? `list="${id}_list"` : ''}>${f.list ? `<datalist id="${id}_list">${f.list.map((o) => `<option value="${esc(o)}">`).join('')}</datalist>` : ''}`;
    }
    return `<label class="field ${f.full ? 'full' : ''}" for="${id}"><span>${esc(f.label)}${f.required ? ' *' : ''}</span>${input}${hint}</label>`;
  }

  function formModal({ title, fields, values = {}, submitLabel = 'Spara', onSubmit, onDelete, wide, intro = '' }) {
    const body = `${intro}<form class="form-grid" novalidate>${fields.map((f) => fieldHTML(f, values[f.name])).join('')}</form>`;
    const m = openModal({
      title, body, wide,
      foot: `${onDelete ? `<button class="btn danger left" data-x="del">${icon('trash')} Ta bort</button>` : ''}<button class="btn" data-x="cancel">Avbryt</button><button class="btn primary" data-x="ok">${esc(submitLabel)}</button>`,
    });
    const form = m.el.querySelector('form');
    $$('[data-color-field]', form).forEach((box) => {
      box.addEventListener('click', (e) => {
        const b = e.target.closest('.swatch'); if (!b) return;
        $$('.swatch', box).forEach((s) => s.classList.toggle('on', s === b));
        form.elements[box.dataset.colorField].value = b.dataset.c;
      });
    });
    const submit = () => {
      const out = {};
      for (const f of fields) {
        const el = form.elements[f.name]; if (!el) continue;
        if (f.type === 'checkbox') out[f.name] = el.checked;
        else if (f.type === 'number') out[f.name] = el.value === '' ? null : num(el.value, null);
        else out[f.name] = String(el.value).trim();
        if (f.required && (out[f.name] === '' || out[f.name] == null)) {
          el.focus(); el.style.borderColor = 'var(--bad)'; toast(`Fyll i ”${f.label}”`); return;
        }
      }
      const res = onSubmit(out);
      if (res !== false) m.close();
    };
    m.el.querySelector('[data-x="ok"]').addEventListener('click', submit);
    form.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON') { e.preventDefault(); submit(); }
    });
    if (onDelete) m.el.querySelector('[data-x="del"]').addEventListener('click', () => { m.close(); onDelete(); });
    return m;
  }

  /* ------------------------------------------------------------------ editors */
  const TASK_TYPES = ['Uppgift', 'Inlämning', 'Tentamen', 'Seminarium', 'Grupparbete', 'Läsning', 'Redovisning', 'Övrigt'];
  const PRIOS = [{ value: 'high', label: 'Hög' }, { value: 'med', label: 'Medel' }, { value: 'low', label: 'Låg' }];
  const STATUSES = [{ value: 'todo', label: 'Att göra' }, { value: 'doing', label: 'Pågår' }, { value: 'done', label: 'Klar' }];
  const COURSE_STATUS = [{ value: 'planned', label: 'Planerad' }, { value: 'active', label: 'Pågående' }, { value: 'done', label: 'Avklarad' }];
  const GRADES = [{ value: '', label: '–' }, { value: 'IG', label: 'IG – Icke godkänd' }, { value: 'G', label: 'G – Godkänd' }, { value: 'VG', label: 'VG – Väl godkänd' }];
  const prioLabel = (p) => ({ high: 'Hög', med: 'Medel', low: 'Låg' }[p] || 'Medel');
  const prioBadge = (p) => `<span class="badge ${p === 'high' ? 'bad' : p === 'low' ? '' : 'warn'}">${prioLabel(p)}</span>`;

  function editTask(task, preset = {}) {
    const isNew = !task;
    const v = task || { title: preset.title || '', courseId: preset.courseId || '', type: 'Uppgift', due: preset.due || '', time: preset.time || '', priority: 'med', status: 'todo', notes: preset.notes || '' };
    formModal({
      title: isNew ? 'Ny uppgift' : 'Redigera uppgift',
      values: v,
      fields: [
        { name: 'title', label: 'Titel', required: true, full: true, placeholder: 't.ex. Inlämning: Driftnettokalkyl' },
        { name: 'courseId', label: 'Kurs', type: 'select', options: courseOptions() },
        { name: 'type', label: 'Typ', type: 'select', options: TASK_TYPES },
        { name: 'due', label: 'Deadline', type: 'date' },
        { name: 'time', label: 'Klockslag', type: 'time' },
        { name: 'priority', label: 'Prioritet', type: 'select', options: PRIOS },
        { name: 'status', label: 'Status', type: 'select', options: STATUSES },
        { name: 'notes', label: 'Anteckningar', type: 'textarea', full: true, rows: 3 },
      ],
      onSubmit: (o) => {
        commit((s) => {
          if (isNew) s.tasks.push({ id: uid(), created: Date.now(), ...o, doneAt: o.status === 'done' ? today() : null });
          else {
            const t = s.tasks.find((x) => x.id === task.id);
            if (t) { if (o.status === 'done' && t.status !== 'done') o.doneAt = today(); Object.assign(t, o); }
          }
        });
        toast(isNew ? 'Uppgift tillagd' : 'Uppgift sparad');
      },
      onDelete: isNew ? null : () => withUndo('Uppgift borttagen', (s) => { s.tasks = s.tasks.filter((x) => x.id !== task.id); }),
    });
  }

  function editCourse(c) {
    const isNew = !c;
    const v = c || { name: '', code: '', points: null, start: '', end: '', status: 'planned', grade: '', teacher: '', url: '', color: COLORS[state.courses.length % COLORS.length], notes: '' };
    formModal({
      title: isNew ? 'Ny kurs' : 'Redigera kurs', values: v, wide: true,
      fields: [
        { name: 'name', label: 'Kursnamn', required: true, full: true, list: D.courseSuggestions },
        { name: 'code', label: 'Kurskod', placeholder: 'valfritt' },
        { name: 'points', label: 'YH-poäng', type: 'number', min: 0, step: 0.5 },
        { name: 'start', label: 'Startdatum', type: 'date' },
        { name: 'end', label: 'Slutdatum', type: 'date' },
        { name: 'status', label: 'Status', type: 'select', options: COURSE_STATUS },
        { name: 'grade', label: 'Betyg', type: 'select', options: GRADES },
        { name: 'teacher', label: 'Lärare / kontakt' },
        { name: 'url', label: 'Länk till lärplattform', type: 'url', placeholder: 'https://' },
        { name: 'color', label: 'Färg', type: 'color', full: true },
        { name: 'notes', label: 'Anteckningar (mål, examination, litteratur …)', type: 'textarea', full: true },
      ],
      onSubmit: (o) => {
        if (o.start && o.end && o.end < o.start) { toast('Slutdatum kan inte vara före startdatum'); return false; }
        if (o.url && !/^https?:\/\//i.test(o.url)) o.url = 'https://' + o.url;
        commit((s) => {
          if (isNew) s.courses.push({ id: uid(), ...o });
          else Object.assign(s.courses.find((x) => x.id === c.id) || {}, o);
        });
        toast(isNew ? 'Kurs tillagd' : 'Kurs sparad');
      },
      onDelete: isNew ? null : () => withUndo('Kurs borttagen', (s) => {
        s.courses = s.courses.filter((x) => x.id !== c.id);
        // koppla loss uppgifter/anteckningar/pass från kursen men behåll dem
        for (const k of ['tasks', 'notes', 'sessions', 'schedule']) s[k].forEach((x) => { if (x.courseId === c.id) x.courseId = ''; });
      }),
    });
  }

  function editSlot(slot, preset = {}) {
    const isNew = !slot;
    const v = slot || { title: '', courseId: '', day: preset.day ?? weekday(today()), start: '09:00', end: '12:00', room: '', from: '', to: '' };
    formModal({
      title: isNew ? 'Nytt schemapass' : 'Redigera schemapass', values: { ...v, day: String(v.day) },
      intro: '<p class="muted small" style="margin-bottom:12px">Återkommande pass varje vecka, t.ex. lektioner. Begränsa gärna med från/till-datum.</p>',
      fields: [
        { name: 'title', label: 'Namn', required: true, full: true, placeholder: 't.ex. Föreläsning' },
        { name: 'courseId', label: 'Kurs', type: 'select', options: courseOptions() },
        { name: 'day', label: 'Veckodag', type: 'select', options: DAYS.map((d, i) => ({ value: String(i), label: d })) },
        { name: 'start', label: 'Starttid', type: 'time', required: true },
        { name: 'end', label: 'Sluttid', type: 'time', required: true },
        { name: 'room', label: 'Sal / plats / länk' },
        { name: 'from', label: 'Gäller från', type: 'date' },
        { name: 'to', label: 'Gäller till', type: 'date' },
      ],
      onSubmit: (o) => {
        if (o.end <= o.start) { toast('Sluttiden måste vara efter starttiden'); return false; }
        if (o.from && o.to && o.to < o.from) { toast('”Gäller till” kan inte vara före ”Gäller från”'); return false; }
        o.day = Number(o.day);
        commit((s) => { if (isNew) s.schedule.push({ id: uid(), ...o }); else Object.assign(s.schedule.find((x) => x.id === slot.id) || {}, o); });
      },
      onDelete: isNew ? null : () => withUndo('Schemapass borttaget', (s) => { s.schedule = s.schedule.filter((x) => x.id !== slot.id); }),
    });
  }

  function slotsFor(iso) {
    const wd = weekday(iso);
    return state.schedule
      .filter((s) => s.day === wd && (!s.from || iso >= s.from) && (!s.to || iso <= s.to))
      .sort((a, b) => a.start.localeCompare(b.start));
  }

  function logSessionModal() {
    formModal({
      title: 'Logga studietid', values: { date: today(), minutes: 60, courseId: state.timer.courseId || '' },
      fields: [
        { name: 'date', label: 'Datum', type: 'date', required: true },
        { name: 'minutes', label: 'Minuter', type: 'number', min: 1, step: 1, required: true },
        { name: 'courseId', label: 'Kurs', type: 'select', options: courseOptions() },
        { name: 'note', label: 'Vad gjorde du?', full: true, placeholder: 'valfritt' },
      ],
      onSubmit: (o) => {
        if (!(o.minutes > 0) || o.minutes > 1440) { toast('Ange minuter mellan 1 och 1440'); return false; }
        commit((s) => s.sessions.push({ id: uid(), ts: Date.now(), ...o, minutes: Math.round(o.minutes) }));
        toast('Studietid loggad');
      },
    });
  }

  function editCard(card) {
    const isNew = !card;
    const decks = [...new Set(state.cards.map((c) => c.deck).filter(Boolean))];
    formModal({
      title: isNew ? 'Nytt kort' : 'Redigera kort', values: card || { deck: decks[0] || 'Mina kort' },
      fields: [
        { name: 'front', label: 'Framsida (fråga/begrepp)', required: true, full: true },
        { name: 'back', label: 'Baksida (svar/förklaring)', type: 'textarea', required: true, full: true },
        { name: 'deck', label: 'Kortlek', full: true, list: decks, required: true },
      ],
      onSubmit: (o) => {
        commit((s) => {
          if (isNew) s.cards.push({ id: uid(), ...o, box: 1, due: today() });
          else Object.assign(s.cards.find((x) => x.id === card.id) || {}, o);
        });
        toast(isNew ? 'Kort skapat' : 'Kort sparat');
      },
      onDelete: isNew ? null : () => withUndo('Kort borttaget', (s) => { s.cards = s.cards.filter((x) => x.id !== card.id); }),
    });
  }

  function editBudget(entry, month) {
    const isNew = !entry;
    const v = entry || { type: 'ut', category: 'Mat', label: '', amount: null, month };
    formModal({
      title: isNew ? 'Ny post' : 'Redigera post', values: v,
      fields: [
        { name: 'type', label: 'Typ', type: 'select', options: [{ value: 'in', label: 'Inkomst' }, { value: 'ut', label: 'Utgift' }] },
        { name: 'month', label: 'Månad', type: 'month', required: true },
        { name: 'category', label: 'Kategori', required: true, list: [...D.budgetCategories.in, ...D.budgetCategories.ut] },
        { name: 'amount', label: 'Belopp (kr)', type: 'number', min: 0, step: 1, required: true },
        { name: 'label', label: 'Beskrivning', full: true },
      ],
      onSubmit: (o) => {
        if (!/^\d{4}-\d{2}$/.test(o.month)) { toast('Ange månad'); return false; }
        if (!(o.amount >= 0)) { toast('Ange ett belopp'); return false; }
        commit((s) => { if (isNew) s.budget.push({ id: uid(), ...o }); else Object.assign(s.budget.find((x) => x.id === entry.id) || {}, o); });
      },
      onDelete: isNew ? null : () => withUndo('Post borttagen', (s) => { s.budget = s.budget.filter((x) => x.id !== entry.id); }),
    });
  }

  function editLink(link) {
    const isNew = !link;
    formModal({
      title: isNew ? 'Ny länk' : 'Redigera länk', values: link || { cat: 'Skolan' },
      fields: [
        { name: 'title', label: 'Namn', required: true, full: true, placeholder: 't.ex. Lärplattformen' },
        { name: 'url', label: 'Adress', type: 'url', required: true, full: true, placeholder: 'https://' },
        { name: 'cat', label: 'Kategori', list: ['Skolan', 'Kurslitteratur', 'Verktyg', 'Grupparbete', 'Övrigt'] },
        { name: 'desc', label: 'Beskrivning' },
      ],
      onSubmit: (o) => {
        if (!/^https?:\/\//i.test(o.url)) o.url = 'https://' + o.url;
        commit((s) => { if (isNew) s.links.push({ id: uid(), ...o }); else Object.assign(s.links.find((x) => x.id === link.id) || {}, o); });
      },
      onDelete: isNew ? null : () => withUndo('Länk borttagen', (s) => { s.links = s.links.filter((x) => x.id !== link.id); }),
    });
  }

  /* ------------------------------------------------------------------ importerade kalendrar (.ics) */
  const CAL_REFRESH_MS = 6 * 3600000;
  const PUBLIC_TEST_ICS = 'https://calendar.google.com/calendar/ical/sv.swedish%23holiday%40group.v.calendar.google.com/public/basic.ics';
  const calById = (id) => state.calendars.find((c) => c.id === id);
  const hmD = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const linkify = (escaped) => escaped.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');

  function visibleEvents() {
    const vis = new Set(state.calendars.filter((c) => !c.hidden).map((c) => c.id));
    return state.events.filter((e) => vis.has(e.cal));
  }
  function eventsOn(iso, list) { return (list || visibleEvents()).filter((e) => e.sd <= iso && e.ed >= iso); }

  /** Schemapass + importerade händelser för en dag, sorterade på tid. */
  function agendaFor(iso, list) {
    const items = [];
    slotsFor(iso).forEach((s) => items.push({
      t: s.start, time: `${s.start}–${s.end}`, title: s.title,
      sub: [s.room, courseName(s.courseId)].filter(Boolean).join(' · '),
      color: courseColor(s.courseId), act: `data-act="edit-slot" data-id="${s.id}"`,
    }));
    const manyCals = state.calendars.filter((c) => !c.hidden).length > 1;
    eventsOn(iso, list).forEach((e) => {
      const cal = calById(e.cal) || {};
      const startsBefore = e.sd < iso, endsAfter = e.ed > iso;
      items.push({
        t: e.allDay ? '' : startsBefore ? '00:00' : e.st,
        time: e.allDay ? 'Heldag' : (!startsBefore && !endsAfter && e.st === e.et) ? e.st : `${startsBefore ? '…' : e.st}–${endsAfter ? '…' : e.et}`,
        title: e.title, sub: [e.loc, manyCals ? cal.name : ''].filter(Boolean).join(' · '),
        color: cal.color || 'var(--accent)', act: `data-act="show-event" data-id="${e.id}"`,
      });
    });
    return items.sort((a, b) => a.t.localeCompare(b.t));
  }

  function icsToRecords(parsed, calId) {
    return parsed.events.map((e) => {
      const sd = toISO(e.start);
      let ed, st = '', et = '';
      if (e.allDay) ed = toISO(new Date(e.end.getTime() - 1)); // DTEND är exklusivt för heldagar
      else {
        st = hmD(e.start); et = hmD(e.end); ed = toISO(e.end);
        if (et === '00:00' && ed > sd) ed = toISO(new Date(e.end.getTime() - 1)); // slutar vid midnatt
      }
      if (ed < sd) ed = sd;
      return { id: uid(), cal: calId, title: e.title.slice(0, 200), loc: (e.location || '').slice(0, 200), desc: (e.description || '').slice(0, 400), allDay: e.allDay, sd, st, ed, et };
    });
  }
  function parseCalendarText(text) {
    // ett år bakåt och två år framåt räcker för en utbildning och håller nere lagringen
    const from = parseISO(addDays(today(), -400)), to = parseISO(addDays(today(), 730));
    try { return window.PluggICS.parse(text, { from, to, max: 4000 }); }
    catch (e) { throw Object.assign(new Error(e.message), { kind: 'parse' }); }
  }

  function calError(e) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { short: 'Ingen internetanslutning', long: 'Du verkar vara offline. Försök igen när du har internet.' };
    switch (e && e.kind) {
      case 'cors': return { cors: true, short: 'Servern tillåter inte direkthämtning', long: 'Kalenderservern tillåter inte att webbläsare hämtar kalendern direkt. Det är vanligt, till exempel hos Google och Outlook. Lösning: ställ in en egen gratis kalenderproxy under Inställningar (tar ca 5 minuter, görs en gång). Du kan också ladda ner .ics-filen och importera den under ”Från fil”.' };
      case 'http': return { short: `Servern svarade med felkod ${e.status}`, long: `Kalenderservern svarade med felkod ${e.status}. Kontrollera att länken är rätt och att kalendern är delad/publicerad.` };
      case 'notics': return { short: 'Ingen kalender på adressen', long: 'Adressen gav inget kalenderinnehåll. Kontrollera att du kopierat iCal/ICS-länken och inte länken till själva webbsidan.' };
      case 'proxy': return { cors: true, short: 'Kalenderproxyn svarar inte', long: 'Kunde inte nå din kalenderproxy. Kontrollera adressen under Inställningar → Kalenderimport.' };
      case 'proxy-origin': return { short: 'Proxyn nekade den här sidan', long: `Kalenderproxyn tillåter inte anrop från ${location.origin}. Lägg till adressen i ALLOWED_ORIGINS i proxyskriptet.` };
      case 'proxy-upstream': return { short: 'Kalenderservern svarade med fel', long: 'Proxyn nådde inte kalendern – kalenderservern svarade med ett fel. Kontrollera att länken är rätt och att kalendern är delad/publicerad.' };
      case 'parse': return { short: 'Kunde inte läsa kalendern', long: e.message };
      default: return { short: 'Okänt fel', long: String((e && e.message) || e) };
    }
  }

  function proxyUrl(proxy, target) {
    return proxy.includes('{url}') ? proxy.replace('{url}', encodeURIComponent(target)) : proxy + (proxy.includes('?') ? '&' : '?') + 'url=' + encodeURIComponent(target);
  }
  async function fetchText(url) {
    let r;
    try { r = await fetch(url, { cache: 'no-store', credentials: 'omit' }); }
    catch (e) { throw Object.assign(new Error('Nätverksfel'), { kind: 'cors' }); }
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { kind: 'http', status: r.status });
    return r.text();
  }
  /** Hämtar en .ics: först direkt, sedan via användarens egen proxy om en sådan finns. */
  async function fetchICS(input) {
    let u = String(input || '').trim().replace(/^webcals?:\/\//i, 'https://');
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    if (location.protocol === 'https:' && /^http:\/\//i.test(u)) u = u.replace(/^http:/i, 'https:'); // blandat innehåll blockeras annars
    try { new URL(u); } catch (e) { throw Object.assign(new Error('Ogiltig adress'), { kind: 'notics' }); }
    let directErr;
    try {
      const t = await fetchText(u);
      if (/BEGIN:VCALENDAR/i.test(t.slice(0, 5000))) return { text: t, url: u };
      directErr = Object.assign(new Error('Ingen kalender'), { kind: 'notics' });
    } catch (e) { directErr = e; }
    const proxy = (state.settings.calProxy || '').trim();
    if (proxy && directErr.kind !== 'notics') {
      try {
        const t = await fetchText(proxyUrl(proxy, u));
        if (/BEGIN:VCALENDAR/i.test(t.slice(0, 5000))) return { text: t, url: u };
        throw Object.assign(new Error('Ingen kalender'), { kind: 'notics' });
      } catch (e) {
        if (e.kind === 'cors') e.kind = 'proxy';
        else if (e.kind === 'http') e.kind = e.status === 422 ? 'notics' : e.status === 403 ? 'proxy-origin' : 'proxy-upstream';
        throw e;
      }
    }
    throw directErr;
  }

  function softRender() {
    const a = document.activeElement; const view = $('#view');
    const typingInView = a && view && view.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
    if ((currentView === 'kalender' || currentView === 'oversikt') && !typingInView) renderView();
    updateNav();
  }
  /** Sparar en (ny eller ersatt) kalender. Återställer om lagringen blir full. */
  function storeCalendar({ target, name, color, url, parsed }) {
    const snap = JSON.stringify(state);
    const id = target ? target.id : uid();
    const recs = icsToRecords(parsed, id);
    state.events = state.events.filter((e) => e.cal !== id).concat(recs);
    const meta = { name, color, url: url || '', updated: Date.now(), count: recs.length, error: '', errorAt: 0 };
    if (target && calById(id)) Object.assign(calById(id), meta);
    else state.calendars.push({ id, hidden: false, ...meta });
    save();
    if (!storageOK) {
      state = mergeDefaults(JSON.parse(snap)); save();
      toast('Kalendern får inte plats i webbläsarens lagring. Prova en kortare period eller färre kalendrar.');
      return false;
    }
    softRender();
    return true;
  }
  async function refreshCalendar(cal, silent) {
    if (!cal || !cal.url) return false;
    try {
      const { text } = await fetchICS(cal.url);
      const parsed = parseCalendarText(text);
      const live = calById(cal.id); if (!live) return false;
      const ok = storeCalendar({ target: live, name: live.name, color: live.color, url: live.url, parsed });
      if (ok && !silent) toast(`”${live.name}” uppdaterad – ${parsed.events.length} händelser`);
      return ok;
    } catch (e) {
      const live = calById(cal.id);
      if (live) { live.error = calError(e).short; live.errorAt = Date.now(); save(); }
      if (!silent) toast(`Kunde inte uppdatera ”${cal.name}”: ${calError(e).short}`);
      softRender();
      return false;
    }
  }
  let calRefreshing = false;
  async function autoRefreshCalendars() {
    if (calRefreshing || navigator.onLine === false) return;
    calRefreshing = true;
    try {
      const now = Date.now();
      const due = state.calendars.filter((c) => c.url && now - (c.updated || 0) > CAL_REFRESH_MS && !(c.errorAt && now - c.errorAt < CAL_REFRESH_MS));
      for (const c of due) await refreshCalendar(c, true);
    } finally { calRefreshing = false; }
  }

  function importCalendarModal(target) {
    let mode = target ? (target.url ? 'url' : 'file') : 'url';
    let parsed = null, fetchedUrl = '';
    const m = openModal({
      title: target ? `Uppdatera ”${target.name}”` : 'Importera kalender', wide: true,
      body: `
        <div class="seg" style="margin-bottom:14px"><button type="button" data-m="url">${icon('link')} Från webbadress</button><button type="button" data-m="file">${icon('upload')} Från fil</button></div>
        <div data-pane="url">
          <label class="field" for="imp-url"><span>Kalenderns iCal-adress (.ics)</span>
            <div class="row" style="flex-wrap:nowrap"><input class="input" id="imp-url" type="url" placeholder="https://… eller webcal://…" value="${esc((target && target.url) || '')}" autocomplete="off"><button type="button" class="btn" id="imp-fetch">Hämta</button></div>
            <span class="hint">Hittas t.ex. i TimeEdit (Prenumerera), Google Kalender (Inställningar → Hemlig adress i iCal-format) eller Outlook (Publicera kalender → ICS). Kalendrar från en adress uppdateras automatiskt var 6:e timme.</span></label>
        </div>
        <div data-pane="file" hidden>
          <label class="dropzone" id="imp-drop">${icon('upload')}<b>Välj eller släpp en .ics-fil här</b><span class="muted small">Exportera schemat som iCalendar (.ics) från ditt schemasystem</span><input type="file" id="imp-file" accept=".ics,.ical,.icalendar,text/calendar" hidden></label>
        </div>
        <div class="imp-status" id="imp-status" hidden></div>
        <div class="form-grid" style="margin-top:14px">
          ${fieldHTML({ name: 'calname', label: 'Namn på kalendern', placeholder: 't.ex. Skolschema' }, target ? target.name : '')}
          ${fieldHTML({ name: 'calcolor', label: 'Färg', type: 'color' }, target ? target.color : COLORS[(state.calendars.length + 1) % COLORS.length])}
        </div>`,
      foot: `<button class="btn" data-x="cancel">Avbryt</button><button class="btn primary" data-x="ok" disabled>${target ? 'Uppdatera' : 'Importera'}</button>`,
    });
    const el = m.el, okBtn = $('[data-x="ok"]', el), status = $('#imp-status', el), nameIn = $('input[name="calname"]', el);
    const setMode = (md) => {
      mode = md;
      $$('[data-m]', el).forEach((b) => b.classList.toggle('on', b.dataset.m === md));
      $$('[data-pane]', el).forEach((p) => { p.hidden = p.dataset.pane !== md; });
    };
    setMode(mode);
    $('.seg', el).addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) setMode(b.dataset.m); });
    const show = (cls, html) => { status.hidden = false; status.className = 'imp-status ' + cls; status.innerHTML = html; };
    const accept = (text, srcName, url) => {
      try { parsed = parseCalendarText(text); } catch (e) { parsed = null; okBtn.disabled = true; show('err', esc(calError(e).long)); return; }
      fetchedUrl = url || '';
      const n = parsed.events.length;
      if (!nameIn.value.trim()) nameIn.value = prettyCalName(parsed.name) || srcName || 'Importerad kalender';
      const upcoming = parsed.events.filter((e) => e.end >= new Date()).slice(0, 3);
      if (n) {
        const a = parsed.events[0].start, z = parsed.events[n - 1].start;
        show('ok', `<b>✓ ${n} händelser hittades</b> <span class="muted">(${esc(fmtShort(toISO(a)))} ${a.getFullYear()} – ${esc(fmtShort(toISO(z)))} ${z.getFullYear()})</span>
          ${parsed.truncated ? '<br><span class="small">Mycket stor kalender – de första 4 000 händelserna tas med.</span>' : ''}
          ${upcoming.length ? `<ul style="margin:8px 0 0;padding-left:18px">${upcoming.map((e) => `<li>${esc(fmt(toISO(e.start), { weekday: 'short', day: 'numeric', month: 'short' }))}${e.allDay ? '' : ' ' + hmD(e.start)} – ${esc(e.title)}</li>`).join('')}</ul>` : ''}`);
      } else {
        show(fetchedUrl ? 'ok' : 'err', fetchedUrl ? 'Kalendern är tom just nu (inom det senaste året och kommande två år). Den kan importeras ändå och uppdateras automatiskt.' : 'Filen innehåller inga händelser inom det senaste året eller de kommande två åren.');
      }
      okBtn.disabled = !n && !fetchedUrl;
    };
    const doFetch = async () => {
      const inp = $('#imp-url', el); const url = inp.value.trim();
      if (!url) { inp.focus(); return; }
      const btn = $('#imp-fetch', el); btn.disabled = true; okBtn.disabled = true; parsed = null;
      show('', 'Hämtar kalendern …');
      try { const r = await fetchICS(url); accept(r.text, '', r.url); }
      catch (e) {
        const ce = calError(e);
        show('err', esc(ce.long) + (ce.cors ? `<div class="row" style="margin-top:10px"><button type="button" class="btn sm" data-goto-proxy>Ställ in kalenderproxy</button><button type="button" class="btn sm" data-goto-file>Importera fil i stället</button></div>` : ''));
      } finally { btn.disabled = false; }
    };
    $('#imp-fetch', el).addEventListener('click', doFetch);
    $('#imp-url', el).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doFetch(); } });
    status.addEventListener('click', (e) => {
      if (e.target.closest('[data-goto-file]')) setMode('file');
      if (e.target.closest('[data-goto-proxy]')) {
        m.close(); go('installningar');
        setTimeout(() => { const p = $('#cal-proxy'); if (p) { p.scrollIntoView({ block: 'center' }); p.focus(); } }, 60);
      }
    });
    const readFile = (f) => {
      if (!f) return;
      if (f.size > 15e6) { show('err', 'Filen är för stor (max 15 MB).'); return; }
      const r = new FileReader();
      r.onload = () => accept(String(r.result), f.name.replace(/\.[^.]+$/, ''), '');
      r.onerror = () => show('err', 'Kunde inte läsa filen.');
      r.readAsText(f);
    };
    $('#imp-file', el).addEventListener('change', (e) => readFile(e.target.files[0]));
    const drop = $('#imp-drop', el);
    ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (e) => readFile(e.dataTransfer && e.dataTransfer.files[0]));
    const cbox = $('[data-color-field]', el);
    cbox.addEventListener('click', (e) => {
      const b = e.target.closest('.swatch'); if (!b) return;
      e.preventDefault();
      $$('.swatch', cbox).forEach((s) => s.classList.toggle('on', s === b));
      $('input[name="calcolor"]', el).value = b.dataset.c;
    });
    okBtn.addEventListener('click', () => {
      if (!parsed) return;
      const name = nameIn.value.trim() || 'Importerad kalender';
      const color = $('input[name="calcolor"]', el).value;
      const live = target ? calById(target.id) : null;
      if (storeCalendar({ target: live, name, color, url: mode === 'url' ? fetchedUrl : '', parsed })) {
        m.close();
        toast(`${parsed.events.length} händelser ${live ? 'uppdaterade i' : 'importerade till'} ”${name}”`);
      }
    });
  }

  /** Snyggare standardnamn, t.ex. "TimeEdit-FFO26D-20261101" → "Schema FFO26D". */
  function prettyCalName(n) {
    const name = String(n || '').trim();
    const te = /^TimeEdit[-_ ]+(.+?)(?:[-_ ]+\d{8})?$/i.exec(name);
    return te ? `Schema ${te[1].replace(/[-_]+/g, ' ').trim()}` : name;
  }

  function editCalendar(cal) {
    if (!cal) return;
    formModal({
      title: 'Redigera kalender', values: cal,
      fields: [
        { name: 'name', label: 'Namn', required: true, full: true },
        ...(cal.url ? [{ name: 'url', label: 'iCal-adress', type: 'url', full: true, hint: 'Ändras adressen hämtas kalendern om nästa gång du uppdaterar.' }] : []),
        { name: 'color', label: 'Färg', type: 'color', full: true },
      ],
      onSubmit: (o) => {
        const urlChanged = cal.url && o.url && o.url !== cal.url;
        commit((s) => { const c = s.calendars.find((x) => x.id === cal.id); if (c) Object.assign(c, o); });
        if (urlChanged) refreshCalendar(calById(cal.id), false);
      },
      onDelete: () => withUndo('Kalender borttagen', (s) => {
        s.calendars = s.calendars.filter((x) => x.id !== cal.id);
        s.events = s.events.filter((x) => x.cal !== cal.id);
      }),
    });
  }

  function showEvent(ev) {
    if (!ev) return;
    const cal = calById(ev.cal) || {};
    const when = ev.allDay
      ? (ev.sd === ev.ed ? `${fmtLong(ev.sd)} · heldag` : `${fmtLong(ev.sd)} – ${fmtLong(ev.ed)}`)
      : (ev.sd === ev.ed ? `${fmtLong(ev.sd)} · ${ev.st === ev.et ? ev.st : ev.st + '–' + ev.et}` : `${fmtLong(ev.sd)} ${ev.st} – ${fmtLong(ev.ed)} ${ev.et}`);
    const m = openModal({
      title: ev.title,
      body: `<div class="stack">
        <div class="row">${icon('clock', 'inline')}<span>${esc(when.charAt(0).toUpperCase() + when.slice(1))}</span></div>
        ${ev.loc ? `<div class="row">${icon('building', 'inline')}<span>${linkify(esc(ev.loc))}</span></div>` : ''}
        <div class="row"><span class="dot" style="background:${esc(cal.color || 'var(--accent)')}"></span><span class="muted">${esc(cal.name || 'Kalender')}</span></div>
        ${ev.desc ? `<p style="white-space:pre-wrap;overflow-wrap:anywhere;color:var(--text-2);background:var(--bg-sunken);padding:12px;border-radius:10px">${linkify(esc(ev.desc))}</p>` : ''}
      </div>`,
      foot: `<button class="btn" data-x="mk-task">${icon('plus')} Skapa uppgift av detta</button><button class="btn primary" data-x="cancel">Stäng</button>`,
    });
    $('[data-x="mk-task"]', m.el).addEventListener('click', () => {
      m.close();
      editTask(null, { title: ev.title, due: ev.sd, time: ev.allDay ? '' : ev.st, notes: [ev.loc, ev.desc].filter(Boolean).join('\n') });
    });
  }

  function dayModal(iso) {
    const items = agendaFor(iso);
    const tasks = state.tasks.filter((t) => t.due === iso);
    const m = openModal({
      title: fmtLong(iso).charAt(0).toUpperCase() + fmtLong(iso).slice(1),
      body: `${items.length ? `<div class="list">${items.map((x) => `<div class="list-item clickable" ${x.act}><span class="dot" style="background:${esc(x.color)}"></span><div class="grow"><div class="t">${esc(x.title)}</div><div class="s">${esc(x.time)}${x.sub ? ' · ' + esc(x.sub) : ''}</div></div></div>`).join('')}</div>` : ''}
        ${tasks.length ? `<h3 style="margin:14px 0 4px">Deadlines</h3><div class="list">${tasks.map((t) => `<div class="list-item clickable ${t.status === 'done' ? 'done' : ''}" data-act="edit-task" data-id="${t.id}"><span class="dot" style="background:${esc(courseColor(t.courseId))}"></span><div class="grow"><div class="t">${esc(t.title)}</div><div class="s">${esc(t.type || 'Uppgift')}${t.time ? ' · ' + esc(t.time) : ''}${t.courseId ? ' · ' + esc(courseName(t.courseId)) : ''}</div></div></div>`).join('')}</div>` : ''}
        ${!items.length && !tasks.length ? '<div class="empty">Inget inplanerat den här dagen.</div>' : ''}`,
      foot: `<button class="btn" data-x="cancel">Stäng</button><button class="btn primary" data-x="new-task">${icon('plus')} Ny uppgift denna dag</button>`,
    });
    m.el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]');
      if (a && GLOBAL_ACTIONS[a.dataset.act]) { m.close(); GLOBAL_ACTIONS[a.dataset.act](a, e); }
      if (e.target.closest('[data-x="new-task"]')) { m.close(); editTask(null, { due: iso }); }
    });
  }

  function newNote(courseId = '') {
    const n = { id: uid(), title: '', body: '', courseId, pinned: false, updated: Date.now() };
    commit((s) => s.notes.unshift(n), false);
    activeNoteId = n.id; notePreview = false;
    go('anteckningar');
    setTimeout(() => { const t = $('#note-title'); if (t) t.focus(); }, 30);
  }

  /* ------------------------------------------------------------------ chart */
  function barChart(items, { h = 190, goal = null, unit = 'min', fmtVal = fmtMin } = {}) {
    const W = 640, padL = 40, padR = 8, padT = 12, padB = 26;
    const max0 = Math.max(unit === 'min' ? 60 : 1, goal || 0, ...items.map((i) => i.value));
    const step = unit === 'min' ? minuteStep(max0 / 3) : niceStep(max0 / 3);
    const max = Math.ceil(max0 / step) * step;
    const iw = W - padL - padR, ih = h - padT - padB;
    const band = iw / items.length;
    const bw = Math.min(30, band * 0.62);
    const y = (v) => padT + ih - (v / max) * ih;
    let g = '';
    for (let v = 0; v <= max + 1e-9; v += step) {
      g += `<line class="grid-line" x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}"/>`;
      g += `<text class="axis-label" x="${padL - 6}" y="${y(v) + 4}" text-anchor="end">${unit === 'min' ? (v >= 60 ? nf1.format(v / 60).replace(',0', '') + ' h' : v + ' m') : nf0.format(v)}</text>`;
    }
    let bars = '';
    items.forEach((it, i) => {
      const cx = padL + band * i + band / 2;
      const x = cx - bw / 2;
      const bh = (it.value / max) * ih;
      const base = padT + ih;
      if (bh > 0) {
        const r = Math.min(4, bw / 2, bh);
        const top = base - bh;
        bars += `<path class="bar ${it.dim ? 'dim' : ''}" d="M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${base} Z"/>`;
      }
      bars += `<rect class="hit" x="${padL + band * i}" y="${padT}" width="${band}" height="${ih}" data-tip="${esc(it.tip)}" data-val="${esc(fmtVal(it.value))}" data-cx="${cx}" data-cy="${base - bh}"/>`;
      if (it.label) bars += `<text class="axis-label" x="${cx}" y="${h - 8}" text-anchor="middle" ${it.strong ? 'style="font-weight:700;fill:var(--text)"' : ''}>${esc(it.label)}</text>`;
    });
    const goalLine = goal ? `<line class="goal-line" x1="${padL}" x2="${W - padR}" y1="${y(goal)}" y2="${y(goal)}"/>` : '';
    return `<div class="chart" data-w="${W}" data-h="${h}"><svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Stapeldiagram">${g}${goalLine}${bars}</svg><div class="tooltip"></div></div>`;
  }
  function minuteStep(raw) {
    const c = [10, 15, 20, 30, 60, 90, 120, 180, 240, 300, 360, 480, 600, 900, 1200, 1800, 2400, 3000, 3600, 6000];
    return c.find((x) => x >= raw) || Math.ceil(raw / 6000) * 6000;
  }
  function niceStep(raw) {
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }
  function bindCharts(root) {
    $$('.chart', root).forEach((ch) => {
      const tip = $('.tooltip', ch); const svg = $('svg', ch);
      const W = num(ch.dataset.w), H = num(ch.dataset.h);
      const show = (hit) => {
        const rect = svg.getBoundingClientRect(); const sx = rect.width / W, sy = rect.height / H;
        tip.innerHTML = `<b>${esc(hit.dataset.val)}</b>${esc(hit.dataset.tip)}`;
        tip.style.left = num(hit.dataset.cx) * sx + 'px';
        tip.style.top = (num(hit.dataset.cy) * sy - 8) + 'px';
        tip.classList.add('show');
        $$('.bar.hover', ch).forEach((b) => b.classList.remove('hover'));
        const prev = hit.previousElementSibling; if (prev && prev.classList.contains('bar')) prev.classList.add('hover');
      };
      ch.addEventListener('mouseover', (e) => { const h = e.target.closest('.hit'); if (h) show(h); });
      ch.addEventListener('mouseleave', () => { tip.classList.remove('show'); $$('.bar.hover', ch).forEach((b) => b.classList.remove('hover')); });
    });
  }
  function last14() {
    const t = today(); const out = [];
    for (let i = 13; i >= 0; i--) {
      const d = addDays(t, -i); const m = minutesOn(d);
      out.push({ value: m, label: String(parseISO(d).getDate()), tip: fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }), strong: d === t, dim: weekday(d) >= 5 && m === 0 });
    }
    return out;
  }

  /* ------------------------------------------------------------------ markdown (säker: escapas först) */
  function md(src) {
    const lines = esc(src || '').split('\n');
    const out = []; let inCode = false, code = [], list = null;
    const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
    const inline = (s) => s
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    for (const raw of lines) {
      if (raw.trim().startsWith('```')) {
        if (inCode) { out.push(`<pre><code>${code.join('\n')}</code></pre>`); code = []; inCode = false; }
        else { closeList(); inCode = true; }
        continue;
      }
      if (inCode) { code.push(raw); continue; }
      let m;
      if ((m = raw.match(/^(#{1,3})\s+(.*)/))) { closeList(); const n = m[1].length + 1; out.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
      if (/^\s*(-{3,}|\*{3,})\s*$/.test(raw)) { closeList(); out.push('<hr>'); continue; }
      if ((m = raw.match(/^\s*[-*]\s+(.*)/))) { if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
      if ((m = raw.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
      if ((m = raw.match(/^&gt;\s?(.*)/))) { closeList(); out.push(`<blockquote>${inline(m[1])}</blockquote>`); continue; }
      if (!raw.trim()) { closeList(); continue; }
      closeList(); out.push(`<p>${inline(raw)}</p>`);
    }
    if (inCode) out.push(`<pre><code>${code.join('\n')}</code></pre>`);
    closeList();
    return out.join('');
  }

  /* ------------------------------------------------------------------ timer */
  let audioCtx = null;
  const phaseLen = (p) => { const s = state.settings.pomo; return clamp(num(p === 'work' ? s.work : p === 'short' ? s.short : s.long, 1), 1, 180) * 60000; };
  const PHASE_LABEL = { work: 'Fokus', short: 'Kort paus', long: 'Lång paus' };
  function ensureAudio() {
    try { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) { /* ignorera */ }
  }
  function beep() {
    if (!state.settings.sound || !audioCtx) return;
    try {
      const t0 = audioCtx.currentTime;
      [0, 0.25, 0.5].forEach((dt, i) => {
        const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
        o.type = 'sine'; o.frequency.value = i === 2 ? 880 : 660;
        g.gain.setValueAtTime(0.0001, t0 + dt); g.gain.exponentialRampToValueAtTime(0.25, t0 + dt + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.22);
        o.connect(g).connect(audioCtx.destination); o.start(t0 + dt); o.stop(t0 + dt + 0.25);
      });
    } catch (e) { /* ignorera */ }
  }
  function notify(title, body) {
    if (!state.settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    try { new Notification(title, { body, icon: 'icons/icon.svg', tag: 'plugg-timer' }); } catch (e) { /* vissa webbläsare kräver service worker */ }
  }
  function timerStart() {
    const t = state.timer; if (t.running) return;
    ensureAudio();
    if (!(t.remaining > 0)) t.remaining = t.length = phaseLen(t.phase);
    t.endAt = Date.now() + t.remaining; t.running = true; save(); timerUI(); updateNav();
  }
  function timerPause() {
    const t = state.timer; if (!t.running) return;
    t.remaining = Math.max(0, t.endAt - Date.now()); t.running = false; save(); timerUI(); updateNav();
  }
  function timerSetPhase(p) {
    const t = state.timer; t.phase = p; t.running = false; t.length = t.remaining = phaseLen(p); save();
  }
  function timerReset() { timerSetPhase(state.timer.phase); timerUI(); updateNav(); }
  function timerComplete({ log = true, auto = true } = {}) {
    const t = state.timer;
    const endedAt = t.running ? t.endAt : Date.now();
    if (t.phase === 'work') {
      if (log) {
        const mins = Math.round(t.length / 60000);
        state.sessions.push({ id: uid(), ts: endedAt, date: toISO(new Date(endedAt)), minutes: mins, courseId: t.courseId || '', note: 'Fokuspass' });
      }
      t.count = (t.count || 0) + 1;
      const every = clamp(num(state.settings.pomo.longEvery, 4), 2, 12);
      timerSetPhase(t.count % every === 0 ? 'long' : 'short');
      if (auto) { beep(); notify('Bra jobbat! 🎉', 'Fokuspasset är klart – dags för paus.'); toast('Fokuspass klart – ta en paus!'); }
    } else {
      timerSetPhase('work');
      if (auto) { beep(); notify('Pausen är slut', 'Redo för nästa fokuspass?'); toast('Pausen är slut – redo för nästa pass?'); }
    }
    save();
    if ($('#view') && (currentView === 'fokus' || currentView === 'oversikt')) renderView(); else timerUI();
    updateNav();
  }
  function timerRemaining() { const t = state.timer; return t.running ? Math.max(0, t.endAt - Date.now()) : t.remaining; }
  const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; };
  function timerUI() {
    const t = state.timer; const rem = timerRemaining();
    const el = $('#timer-time'); if (el) el.textContent = mmss(rem);
    const bar = $('#timer-bar');
    if (bar) { const c = num(bar.dataset.c); bar.style.strokeDashoffset = String(c * (1 - (t.length ? 1 - rem / t.length : 0))); }
    const btn = $('#timer-toggle');
    if (btn) btn.innerHTML = t.running ? `${icon('pause')} Pausa` : `${icon('play')} ${rem < t.length ? 'Fortsätt' : 'Starta'}`;
    const mini = $('#mini-timer'); if (mini) mini.textContent = mmss(rem);
    document.title = t.running ? `${mmss(rem)} · ${PHASE_LABEL[t.phase]} – Plugg` : 'Plugg – Fastighetsförvaltning';
  }
  setInterval(() => {
    const t = state.timer;
    if (t.running && Date.now() >= t.endAt) timerComplete();
    else if (t.running) timerUI();
  }, 500);

  /* ------------------------------------------------------------------ router */
  const VIEWS = [
    { id: 'oversikt', label: 'Översikt', icon: 'home', group: 'Plugg', render: viewOverview },
    { id: 'kurser', label: 'Kurser', icon: 'book', group: 'Plugg', render: viewCourses },
    { id: 'uppgifter', label: 'Uppgifter', icon: 'check', group: 'Plugg', render: viewTasks },
    { id: 'kalender', label: 'Kalender & schema', icon: 'calendar', group: 'Plugg', render: viewCalendar },
    { id: 'fokus', label: 'Fokus & studietid', icon: 'timer', group: 'Plugg', render: viewFocus },
    { id: 'anteckningar', label: 'Anteckningar', icon: 'note', group: 'Lära', render: viewNotes },
    { id: 'kort', label: 'Flashcards', icon: 'layers', group: 'Lära', render: viewCards },
    { id: 'ordlista', label: 'Ordlista', icon: 'bookOpen', group: 'Lära', render: viewGlossary },
    { id: 'kalkyl', label: 'Kalkylatorer', icon: 'calc', group: 'Verktyg', render: viewCalc },
    { id: 'budget', label: 'Budget', icon: 'wallet', group: 'Verktyg', render: viewBudget },
    { id: 'resurser', label: 'Resurser & lagar', icon: 'link', group: 'Verktyg', render: viewResources },
    { id: 'installningar', label: 'Inställningar', icon: 'settings', group: 'Verktyg', render: viewSettings },
  ];
  let currentView = 'oversikt';
  const go = (id) => { if (location.hash !== '#/' + id) location.hash = '#/' + id; else route(); };
  function route() {
    const id = (location.hash.match(/^#\/([\w-]+)/) || [])[1];
    currentView = VIEWS.some((v) => v.id === id) ? id : 'oversikt';
    closeSidebar();
    renderView(true);
    updateNav();
  }

  /* ------------------------------------------------------------------ shell */
  function renderShell() {
    let groups = '';
    let lastGroup = '';
    for (const v of VIEWS) {
      if (v.group !== lastGroup) { groups += `<div class="nav-group">${v.group}</div>`; lastGroup = v.group; }
      groups += `<a href="#/${v.id}" data-view="${v.id}">${icon(v.icon)}<span>${v.label}</span><span class="badge" data-badge="${v.id}" hidden></span></a>`;
    }
    document.getElementById('app').innerHTML = `
      <aside class="sidebar" id="sidebar" aria-label="Huvudmeny">
        <div class="brand"><div class="brand-logo">${icon('building')}</div><div><div class="brand-name">Plugg</div><div class="brand-sub" id="brand-sub"></div></div></div>
        <nav class="nav">${groups}</nav>
        <div class="sidebar-foot">
          <button class="btn sm" data-act="palette">${icon('search')} Sök & kommandon <kbd>Ctrl K</kbd></button>
          <p class="muted small" style="padding:0 4px">Data sparas lokalt i din webbläsare.</p>
        </div>
      </aside>
      <div class="main">
        <header class="topbar">
          <button class="icon-btn menu-btn" data-act="menu" aria-label="Öppna meny">${icon('menu')}</button>
          <div class="title" id="top-title"></div>
          <div class="spacer"></div>
          <span class="badge accent" id="mini-timer-wrap" hidden>${icon('timer')}<span id="mini-timer"></span></span>
          <button class="search-trigger" data-act="palette" aria-label="Sök">${icon('search')}<span class="txt">Sök eller hoppa till …</span><kbd>Ctrl K</kbd></button>
          <button class="btn primary sm" data-act="quick-task" title="Ny uppgift (N)">${icon('plus')}<span class="txt">Uppgift</span></button>
        </header>
        <main class="content" id="view" tabindex="-1"></main>
      </div>`;
  }
  function updateNav() {
    $$('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === currentView));
    const v = VIEWS.find((x) => x.id === currentView);
    const tt = $('#top-title'); if (tt) tt.textContent = v ? v.label : '';
    const sub = $('#brand-sub'); if (sub) sub.textContent = state.settings.program || 'Studiedashboard';
    const t = today();
    const urgent = openTasks().filter((x) => x.due && x.due <= t).length;
    setBadge('uppgifter', urgent, urgent ? 'bad' : '');
    setBadge('kort', dueCards().length, 'accent');
    const tm = state.timer;
    setBadge('fokus', tm.running ? '●' : '', 'accent');
    const mw = $('#mini-timer-wrap'); if (mw) mw.hidden = !tm.running;
    timerUI();
  }
  function setBadge(id, val, cls) {
    const b = $(`[data-badge="${id}"]`); if (!b) return;
    b.hidden = !val; b.textContent = val; b.className = 'badge ' + (cls || '');
  }
  function openSidebar() {
    $('#sidebar').classList.add('open');
    if (!$('.scrim')) { const s = document.createElement('div'); s.className = 'scrim'; s.addEventListener('click', closeSidebar); document.body.appendChild(s); }
  }
  function closeSidebar() { const sb = $('#sidebar'); if (sb) sb.classList.remove('open'); const s = $('.scrim'); if (s) s.remove(); }

  let viewActions = {};
  function renderView(scrollTop = false) {
    const v = VIEWS.find((x) => x.id === currentView);
    const el = $('#view');
    viewActions = {};
    el.innerHTML = v.render();
    if (v.mount) v.mount(el);
    const m = MOUNTS[currentView]; if (m) m(el);
    bindCharts(el);
    if (scrollTop) window.scrollTo(0, 0);
    timerUI();
  }
  const MOUNTS = {};

  const GLOBAL_ACTIONS = {
    palette: () => openPalette(),
    menu: () => openSidebar(),
    'quick-task': () => editTask(null),
    'go': (el) => go(el.dataset.to),
    'edit-task': (el) => editTask(state.tasks.find((t) => t.id === el.dataset.id)),
    'toggle-task': (el) => {
      const id = el.dataset.id;
      commit((s) => { const t = s.tasks.find((x) => x.id === id); if (t) { const done = t.status !== 'done'; t.status = done ? 'done' : 'todo'; t.doneAt = done ? today() : null; } });
    },
    'edit-course': (el) => editCourse(course(el.dataset.id)),
    'edit-slot': (el) => editSlot(state.schedule.find((s) => s.id === el.dataset.id)),
    'show-event': (el) => showEvent(state.events.find((x) => x.id === el.dataset.id)),
    'import-cal': () => importCalendarModal(null),
    'timer-toggle': () => (state.timer.running ? timerPause() : timerStart()),
    'log-session': () => logSessionModal(),
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.closest('.overlay')) return;
    const name = el.dataset.act;
    const fn = viewActions[name] || GLOBAL_ACTIONS[name];
    if (fn) { if (el.tagName !== 'INPUT') e.preventDefault(); fn(el, e); }
  });

  /* ================================================================== VIEWS */

  /* ---------------------------------------------------------------- Översikt */
  function viewOverview() {
    const s = state.settings; const t = today();
    const hr = new Date().getHours();
    const greet = hr < 5 ? 'God natt' : hr < 10 ? 'God morgon' : hr < 17 ? 'Hej' : 'God kväll';
    const totalDays = Math.max(1, diffDays(s.start, s.end));
    const passed = clamp(diffDays(s.start, t), 0, totalDays);
    const progPct = (passed / totalDays) * 100;
    const daysLeft = Math.max(0, diffDays(t, s.end));
    const notStarted = t < s.start;
    const totalWeeks = Math.max(1, Math.ceil(totalDays / 7));
    const curWeek = clamp(Math.floor(diffDays(s.start, t) / 7) + 1, 1, totalWeeks);
    const earned = earnedPoints();
    const wkStart = weekStart(t);
    const wkMin = minutesBetween(wkStart, addDays(wkStart, 6));
    const goalMin = num(s.weeklyGoalHours, 0) * 60;
    const todayMin = minutesOn(t);
    const open = openTasks();
    const overdue = open.filter((x) => x.due && x.due < t);
    const upcoming = open.filter((x) => x.due).sort((a, b) => (a.due + (a.time || '')).localeCompare(b.due + (b.time || ''))).slice(0, 7);
    const doneThisWeek = state.tasks.filter((x) => x.status === 'done' && x.doneAt && x.doneAt >= wkStart).length;
    const slots = agendaFor(t);
    const active = state.courses.filter((c) => c.status === 'active');
    const gl = D.glossary; const word = gl[(diffDays('2024-01-01', t) % gl.length + gl.length) % gl.length];
    const quote = D.quotes[(diffDays('2024-01-01', t) % D.quotes.length + D.quotes.length) % D.quotes.length];
    const dc = dueCards().length;
    const st = streak();

    const needBackup = (state.tasks.length + state.notes.length + state.courses.length + state.sessions.length) > 5 &&
      (!s.lastExport || diffDays(s.lastExport, t) > 30);

    viewActions = {
      'export': () => exportData(),
      'start-focus': () => { timerStart(); go('fokus'); },
    };

    return `
      ${needBackup ? `<div class="card row between" style="margin-bottom:18px;border-color:color-mix(in srgb,var(--warn) 45%,transparent)">
        <div class="row">${icon('alert', 'inline')}<span><b>Dags att säkerhetskopiera.</b> <span class="muted">Din data finns bara i den här webbläsaren.</span></span></div>
        <button class="btn sm" data-act="export">${icon('download')} Exportera backup</button></div>` : ''}
      <div class="grid dash">
        <section class="card hero c-12">
          <div class="row between" style="align-items:flex-start">
            <div>
              <h1>${greet}${s.name ? ', ' + esc(s.name) : ''}! 👋</h1>
              <p class="meta">${esc(fmtLong(t))} · Vecka ${isoWeek(t)}${s.school ? ' · ' + esc(s.school) : ''}</p>
            </div>
            <button class="btn" data-act="start-focus">${icon('play')} Starta fokuspass</button>
          </div>
          <div class="hero-row">
            <div class="hero-progress">
              <div class="progress-label"><span><b>${esc(s.program || 'Utbildningen')}</b> · ${esc(fmtShort(s.start))} ${parseISO(s.start).getFullYear()} – ${esc(fmtShort(s.end))} ${parseISO(s.end).getFullYear()}</span><span>${notStarted ? 'Inte startat' : nf1.format(progPct) + ' % av tiden'}</span></div>
              <div class="progress"><span style="width:${progPct}%"></span></div>
            </div>
            <div class="stat"><span class="label">${notStarted ? 'Dagar till start' : 'Dagar kvar'}</span><span class="value">${nf0.format(notStarted ? diffDays(t, s.start) : daysLeft)}</span></div>
            <div class="stat"><span class="label">Utbildningsvecka</span><span class="value">${notStarted ? '–' : curWeek}<small>/ ${totalWeeks}</small></span></div>
            <div class="stat"><span class="label">YH-poäng klara</span><span class="value">${nf0.format(earned)}<small>${s.totalPoints ? '/ ' + nf0.format(s.totalPoints) : ''}</small></span>${!s.totalPoints ? '<span class="sub"><a href="#/installningar">Ange totalpoäng</a></span>' : ''}</div>
          </div>
        </section>

        <div class="grid g-4 c-12">
          <div class="card stat"><span class="label">Studietid idag</span><span class="value">${fmtMin(todayMin)}</span><span class="sub">${st ? `${icon('flame', 'inline')} ${st} dagar i rad` : 'Logga ett pass för att starta en svit'}</span></div>
          <div class="card stat"><span class="label">Denna vecka</span><span class="value">${fmtMin(wkMin)}</span>
            ${goalMin ? `<div class="progress thin" style="margin-top:6px" title="Veckomål"><span style="width:${clamp((wkMin / goalMin) * 100, 0, 100)}%"></span></div><span class="sub">${nf0.format(clamp((wkMin / goalMin) * 100, 0, 999))} % av målet ${s.weeklyGoalHours} h</span>` : ''}</div>
          <div class="card stat"><span class="label">Öppna uppgifter</span><span class="value">${open.length}</span><span class="sub">${overdue.length ? `<span style="color:var(--bad)">${overdue.length} försenade</span> · ` : ''}${doneThisWeek} klara denna vecka</span></div>
          <div class="card stat"><span class="label">Flashcards att repetera</span><span class="value">${dc}</span><span class="sub">${dc ? '<a href="#/kort">Repetera nu →</a>' : state.cards.length ? 'Allt repeterat 🎉' : '<a href="#/ordlista">Skapa kort från ordlistan</a>'}</span></div>
        </div>

        <section class="card c-7">
          <div class="card-head"><h2>Kommande deadlines</h2><button class="link" data-act="go" data-to="uppgifter">Alla uppgifter →</button></div>
          ${upcoming.length ? `<div class="list">${upcoming.map(taskRow).join('')}</div>` : `<div class="empty">${icon('check')}Inga deadlines inlagda.<br><button class="btn sm" style="margin-top:10px" data-act="quick-task">${icon('plus')} Lägg till uppgift</button></div>`}
        </section>

        <section class="card c-5">
          <div class="card-head"><h2>Dagens schema</h2><button class="link" data-act="go" data-to="kalender">Schema →</button></div>
          ${slots.length ? `<div class="list">${slots.map((x) => `<div class="list-item clickable" ${x.act}><span class="dot" style="background:${esc(x.color)}"></span><div class="grow"><div class="t">${esc(x.title)}</div><div class="s">${esc(x.time)}${x.sub ? ' · ' + esc(x.sub) : ''}</div></div></div>`).join('')}</div>`
            : `<div class="empty">${icon('calendar')}Inget schemalagt idag.<br><div class="row" style="justify-content:center;margin-top:10px"><button class="btn sm" data-act="import-cal">${icon('download')} Importera schema</button><button class="btn sm" data-act="go" data-to="kalender">Lägg till pass</button></div></div>`}
        </section>

        <section class="card c-7">
          <div class="card-head"><h2>Studietid senaste 14 dagarna</h2><button class="link" data-act="log-session">+ Logga tid</button></div>
          ${barChart(last14(), { goal: goalMin ? goalMin / 7 : null })}
          ${goalMin ? '<p class="muted small" style="margin-top:6px">Streckad linje = dagligt snitt för att nå veckomålet.</p>' : ''}
        </section>

        <section class="card c-5">
          <div class="card-head"><h2>Snabbanteckning</h2><span class="muted small" id="qn-status">Sparas automatiskt</span></div>
          <textarea class="input quick-note" id="quick-note" placeholder="Skriv ner något snabbt – en tanke, en fråga till läraren, en att-göra …">${esc(state.quickNote)}</textarea>
        </section>

        <section class="card c-7">
          <div class="card-head"><h2>Pågående kurser</h2><button class="link" data-act="go" data-to="kurser">Alla kurser →</button></div>
          ${active.length ? `<div class="list">${active.map((c) => {
            const ts = state.tasks.filter((x) => x.courseId === c.id); const dn = ts.filter((x) => x.status === 'done').length;
            const cp = c.start && c.end ? clamp(diffDays(c.start, t) / Math.max(1, diffDays(c.start, c.end)) * 100, 0, 100) : null;
            return `<div class="list-item clickable" data-act="edit-course" data-id="${c.id}"><span class="dot" style="background:${esc(c.color)}"></span><div class="grow"><div class="t">${esc(c.name)}</div><div class="s">${c.points ? nf0.format(c.points) + ' p · ' : ''}${dn}/${ts.length} uppgifter${c.end ? ' · slutar ' + fmtShort(c.end) : ''}</div>${cp != null ? `<div class="progress thin" style="margin-top:6px"><span style="width:${cp}%;background:${esc(c.color)}"></span></div>` : ''}</div></div>`;
          }).join('')}</div>` : `<div class="empty">${icon('book')}Inga pågående kurser.<br><button class="btn sm" style="margin-top:10px" data-act="go" data-to="kurser">Hantera kurser</button></div>`}
        </section>

        <section class="card c-5 word-of-day">
          <div class="card-head"><h2>Dagens begrepp</h2><span class="badge accent">${esc(word.cat)}</span></div>
          <h3>${esc(word.term)}</h3>
          <p style="color:var(--text-2)">${esc(word.def)}</p>
          <hr style="border:0;border-top:1px solid var(--border);margin:16px 0">
          <p class="muted small">”${esc(quote)}”</p>
        </section>
      </div>`;
  }
  MOUNTS.oversikt = (el) => {
    const qn = $('#quick-note', el); const st = $('#qn-status', el);
    const saveQ = debounce(() => { state.quickNote = qn.value; save(); st.textContent = 'Sparat ✓'; }, 400);
    qn.addEventListener('input', () => { st.textContent = 'Sparar …'; saveQ(); });
  };

  function taskRow(t) {
    return `<div class="list-item ${t.status === 'done' ? 'done' : ''}">
      <input type="checkbox" class="cbox" data-act="toggle-task" data-id="${t.id}" ${t.status === 'done' ? 'checked' : ''} aria-label="Markera klar">
      <div class="grow clickable" data-act="edit-task" data-id="${t.id}" style="cursor:pointer">
        <div class="t">${esc(t.title)}</div>
        <div class="s">${t.courseId ? `<span class="dot" style="background:${esc(courseColor(t.courseId))}"></span>${esc(courseName(t.courseId))} · ` : ''}${esc(t.type || 'Uppgift')}${t.due ? ' · ' + esc(fmtShort(t.due)) + (t.time ? ' ' + esc(t.time) : '') : ''}${t.status === 'doing' ? ' · <span class="badge info">Pågår</span>' : ''}</div>
      </div>
      ${t.priority === 'high' && t.status !== 'done' ? prioBadge('high') : ''}
      ${t.status !== 'done' ? dueChip(t.due) : ''}
    </div>`;
  }

  /* ---------------------------------------------------------------- Kurser */
  let courseFilter = 'all';
  function viewCourses() {
    const list = state.courses.filter((c) => courseFilter === 'all' || c.status === courseFilter)
      .sort((a, b) => ({ active: 0, planned: 1, done: 2 }[a.status] - { active: 0, planned: 1, done: 2 }[b.status]) || (a.start || '9').localeCompare(b.start || '9'));
    const earned = earnedPoints(), planned = plannedPoints(), total = num(state.settings.totalPoints);
    const grades = state.courses.reduce((a, c) => { if (c.grade) a[c.grade] = (a[c.grade] || 0) + 1; return a; }, {});
    viewActions = {
      'new-course': () => editCourse(null),
      'cf': (el) => { courseFilter = el.dataset.f; renderView(); },
      'suggest': () => suggestCourses(),
      'course-task': (el) => editTask(null, { courseId: el.dataset.id }),
      'course-note': (el) => newNote(el.dataset.id),
    };
    const studyMin = (id) => state.sessions.filter((s) => s.courseId === id).reduce((a, s) => a + num(s.minutes), 0);
    return `
      <div class="page-head"><div><h1>Kurser</h1><p>Håll koll på kurser, poäng och betyg.</p></div>
        <div class="page-actions">${state.courses.length < 3 ? `<button class="btn" data-act="suggest">${icon('sparkle')} Lägg till kursförslag</button>` : ''}<button class="btn primary" data-act="new-course">${icon('plus')} Ny kurs</button></div></div>
      <div class="grid g-4" style="margin-bottom:18px">
        <div class="card stat"><span class="label">Avklarade YH-poäng</span><span class="value">${nf0.format(earned)}<small>${total ? '/ ' + nf0.format(total) : ''}</small></span>${total ? `<div class="progress thin" style="margin-top:6px"><span style="width:${clamp(earned / total * 100, 0, 100)}%"></span></div>` : ''}</div>
        <div class="card stat"><span class="label">Inlagda poäng (alla kurser)</span><span class="value">${nf0.format(planned)}</span><span class="sub">${total ? (planned < total ? nf0.format(total - planned) + ' p kvar att lägga in' : 'Hela utbildningen inlagd ✓') : 'Ange totalpoäng i inställningar'}</span></div>
        <div class="card stat"><span class="label">Kurser</span><span class="value">${state.courses.length}</span><span class="sub">${state.courses.filter((c) => c.status === 'active').length} pågående · ${state.courses.filter((c) => c.status === 'done').length} avklarade</span></div>
        <div class="card stat"><span class="label">Betyg</span><span class="value">${grades.VG || 0}<small>VG</small> ${grades.G || 0}<small>G</small></span><span class="sub">${grades.IG ? `<span style="color:var(--bad)">${grades.IG} IG – planera omexamination</span>` : 'Inga underkända kurser'}</span></div>
      </div>
      <div class="row" style="margin-bottom:16px"><div class="seg">${[['all', 'Alla'], ['active', 'Pågående'], ['planned', 'Planerade'], ['done', 'Avklarade']].map(([f, l]) => `<button class="${courseFilter === f ? 'on' : ''}" data-act="cf" data-f="${f}">${l}</button>`).join('')}</div></div>
      ${list.length ? `<div class="grid g-3">${list.map((c) => {
        const ts = state.tasks.filter((x) => x.courseId === c.id); const dn = ts.filter((x) => x.status === 'done').length;
        const next = ts.filter((x) => x.status !== 'done' && x.due).sort((a, b) => a.due.localeCompare(b.due))[0];
        const st = COURSE_STATUS.find((x) => x.value === c.status) || COURSE_STATUS[0];
        return `<article class="card course-card" style="--c:${esc(c.color)}">
          <div class="top"><div><h3>${esc(c.name)}</h3><div class="muted small">${[c.code, c.teacher].filter(Boolean).map(esc).join(' · ') || '&nbsp;'}</div></div>
            <button class="icon-btn" data-act="edit-course" data-id="${c.id}" aria-label="Redigera">${icon('edit')}</button></div>
          <div class="course-meta"><span class="badge ${c.status === 'active' ? 'accent' : c.status === 'done' ? 'good' : ''}">${st.label}</span>${c.points ? `<span class="badge">${nf1.format(c.points).replace(',0', '')} YH-p</span>` : ''}${c.grade ? `<span class="badge ${c.grade === 'IG' ? 'bad' : 'good'}">${esc(c.grade)}</span>` : ''}${c.start ? `<span class="badge">${fmtShort(c.start)} – ${c.end ? fmtShort(c.end) : '?'}</span>` : ''}</div>
          <div><div class="progress-label"><span>Uppgifter</span><span>${dn}/${ts.length}</span></div><div class="progress thin"><span style="width:${ts.length ? dn / ts.length * 100 : 0}%;background:${esc(c.color)}"></span></div></div>
          ${next ? `<div class="small"><span class="muted">Nästa:</span> ${esc(next.title)} ${dueChip(next.due)}</div>` : ''}
          <div class="course-foot"><span>${icon('clock', 'inline').replace('<svg', '<svg width="13" height="13" style="vertical-align:-2px"')} ${fmtMin(studyMin(c.id))} studerat</span>
            <span class="row" style="gap:4px">${c.url ? `<a class="btn ghost sm" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${icon('link')}</a>` : ''}<button class="btn ghost sm" data-act="course-task" data-id="${c.id}" title="Ny uppgift i kursen">${icon('plus')} Uppgift</button><button class="btn ghost sm" data-act="course-note" data-id="${c.id}" title="Ny anteckning i kursen">${icon('note')}</button></span></div>
        </article>`;
      }).join('')}</div>` : `<div class="card empty">${icon('book')}${state.courses.length ? 'Inga kurser i det här filtret.' : 'Inga kurser ännu. Lägg till dina kurser från utbildningsplanen – eller börja med förslagen.'}</div>`}`;
  }
  function suggestCourses() {
    const existing = new Set(state.courses.map((c) => c.name.toLowerCase()));
    const add = D.courseSuggestions.filter((n) => !existing.has(n.toLowerCase()));
    if (!add.length) { toast('Alla förslag finns redan'); return; }
    withUndo(`${add.length} kursförslag tillagda – justera namn och poäng efter din kursplan`, (s) => {
      add.forEach((name, i) => s.courses.push({ id: uid(), name, code: '', points: null, start: '', end: '', status: 'planned', grade: '', teacher: '', url: '', color: COLORS[(s.courses.length + i) % COLORS.length], notes: '' }));
    });
  }

  /* ---------------------------------------------------------------- Uppgifter */
  let taskMode = 'list', taskCourse = '', taskQuery = '', showDone = false;
  function viewTasks() {
    const t = today(); const wkEnd = addDays(weekStart(t), 6);
    const q = taskQuery.toLowerCase();
    let tasks = state.tasks.filter((x) => (!taskCourse || x.courseId === taskCourse) && (!q || (x.title + ' ' + (x.notes || '')).toLowerCase().includes(q)));
    const sortKey = (x) => (x.due || '9999-99-99') + (x.time || '99:99') + ({ high: 0, med: 1, low: 2 }[x.priority] ?? 1);
    tasks.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
    viewActions = {
      'new-task': () => editTask(null, { courseId: taskCourse }),
      'tm': (el) => { taskMode = el.dataset.m; renderView(); },
      'show-done': () => { showDone = !showDone; renderView(); },
      'clear-done': async () => {
        const n = state.tasks.filter((x) => x.status === 'done').length; if (!n) return;
        if (await confirmModal(`Ta bort ${n} klara uppgifter?`)) withUndo(`${n} uppgifter borttagna`, (s) => { s.tasks = s.tasks.filter((x) => x.status !== 'done'); });
      },
      'ics': () => exportICS(),
    };
    const filters = `<div class="row" style="margin-bottom:16px">
      <div class="seg"><button class="${taskMode === 'list' ? 'on' : ''}" data-act="tm" data-m="list">${icon('list').replace('<svg', '<svg width="14" height="14" style="vertical-align:-2px"')} Lista</button><button class="${taskMode === 'board' ? 'on' : ''}" data-act="tm" data-m="board">${icon('columns').replace('<svg', '<svg width="14" height="14" style="vertical-align:-2px"')} Tavla</button></div>
      <select class="input" id="task-course" style="width:auto">${courseOptions('Alla kurser').map((o) => `<option value="${esc(o.value)}" ${o.value === taskCourse ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>
      <input class="input" id="task-q" placeholder="Filtrera …" value="${esc(taskQuery)}" style="width:200px">
      ${taskMode === 'list' ? `<label class="check small"><input type="checkbox" class="cbox" data-act="show-done" ${showDone ? 'checked' : ''}> Visa klara</label>` : ''}
    </div>`;
    let body;
    if (taskMode === 'board') {
      body = `<div class="kanban">${STATUSES.map((st) => {
        const col = tasks.filter((x) => (x.status || 'todo') === st.value);
        return `<div class="kcol" data-status="${st.value}"><h3>${st.label} <span class="badge">${col.length}</span></h3>${col.map((x) => `<div class="kcard" draggable="true" data-id="${x.id}" data-act="edit-task">
          <div class="t">${esc(x.title)}</div><div class="s">${x.courseId ? `<span class="dot" style="background:${esc(courseColor(x.courseId))}"></span>${esc(courseName(x.courseId))}` : ''}${x.priority === 'high' ? prioBadge('high') : ''}${x.status !== 'done' ? dueChip(x.due) : ''}</div></div>`).join('') || '<div class="muted small" style="padding:8px">Dra hit</div>'}</div>`;
      }).join('')}</div>`;
    } else {
      const open = tasks.filter((x) => x.status !== 'done');
      const groups = [
        ['Försenade', open.filter((x) => x.due && x.due < t)],
        ['Idag', open.filter((x) => x.due === t)],
        ['Resten av veckan', open.filter((x) => x.due && x.due > t && x.due <= wkEnd)],
        ['Senare', open.filter((x) => x.due && x.due > wkEnd)],
        ['Utan datum', open.filter((x) => !x.due)],
      ];
      if (showDone) groups.push(['Klara', tasks.filter((x) => x.status === 'done').sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''))]);
      const anyTasks = groups.some(([, g]) => g.length);
      body = anyTasks ? groups.filter(([, g]) => g.length).map(([title, g]) => `<section class="card" style="margin-bottom:14px"><div class="card-head"><h2>${title} <span class="badge">${g.length}</span></h2></div><div class="list">${g.map(taskRow).join('')}</div></section>`).join('')
        : `<div class="card empty">${icon('check')}${state.tasks.length ? 'Inga uppgifter matchar filtret.' : 'Inga uppgifter ännu. Tryck <kbd>N</kbd> var som helst för att lägga till en.'}</div>`;
    }
    return `<div class="page-head"><div><h1>Uppgifter</h1><p>Inlämningar, tentor och allt annat som ska göras.</p></div>
      <div class="page-actions"><button class="btn" data-act="ics" title="Exportera deadlines till din kalender">${icon('download')} Exportera till kalender (.ics)</button><button class="btn" data-act="clear-done">${icon('trash')} Rensa klara</button><button class="btn primary" data-act="new-task">${icon('plus')} Ny uppgift</button></div></div>
      ${filters}${body}`;
  }
  MOUNTS.uppgifter = (el) => {
    const sel = $('#task-course', el); if (sel) sel.addEventListener('change', () => { taskCourse = sel.value; renderView(); });
    const q = $('#task-q', el);
    if (q) q.addEventListener('input', debounce(() => { taskQuery = q.value; const pos = q.selectionStart; renderView(); const nq = $('#task-q'); nq.focus(); nq.setSelectionRange(pos, pos); }, 250));
    // drag & drop på tavlan
    let dragId = null;
    $$('.kcard', el).forEach((c) => {
      c.addEventListener('dragstart', (e) => { dragId = c.dataset.id; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragId); } catch (_) { /* IE */ } });
    });
    $$('.kcol', el).forEach((col) => {
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('drop'); });
      col.addEventListener('dragleave', () => col.classList.remove('drop'));
      col.addEventListener('drop', (e) => {
        e.preventDefault(); col.classList.remove('drop');
        const id = dragId; const st = col.dataset.status; if (!id) return;
        commit((s) => { const tk = s.tasks.find((x) => x.id === id); if (tk) { if (st === 'done' && tk.status !== 'done') tk.doneAt = today(); if (st !== 'done') tk.doneAt = null; tk.status = st; } });
      });
    });
  };

  function exportICS() {
    const tasks = state.tasks.filter((t) => t.due && t.status !== 'done');
    if (!tasks.length) { toast('Inga öppna uppgifter med deadline att exportera'); return; }
    const e = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const enc = new TextEncoder();
    // RFC 5545: rader max 75 oktetter, fortsättningsrader börjar med mellanslag
    const fold = (line) => { let out = '', cur = '', bytes = 0; for (const ch of line) { const b = enc.encode(ch).length; if (bytes + b > 74) { out += cur + '\r\n '; cur = ''; bytes = 1; } cur += ch; bytes += b; } return out + cur; };
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Plugg//Studiedashboard//SV', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Plugg – deadlines'];
    for (const t of tasks) {
      const d = t.due.replace(/-/g, '');
      lines.push('BEGIN:VEVENT', `UID:${t.id}@plugg`, `DTSTAMP:${stamp}`);
      if (t.time && /^\d{2}:\d{2}$/.test(t.time)) {
        const [hh, mm] = t.time.split(':');
        lines.push(`DTSTART:${d}T${hh}${mm}00`, 'DURATION:PT30M');
      } else {
        lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${addDays(t.due, 1).replace(/-/g, '')}`);
      }
      lines.push(`SUMMARY:${e((t.type ? t.type + ': ' : '') + t.title)}`);
      const desc = [courseName(t.courseId), t.notes].filter(Boolean).join('\n');
      if (desc) lines.push(`DESCRIPTION:${e(desc)}`);
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    download(`plugg-deadlines-${today()}.ics`, lines.map(fold).join('\r\n') + '\r\n', 'text/calendar;charset=utf-8');
    toast(`${tasks.length} deadlines exporterade`);
  }

  /* ---------------------------------------------------------------- Kalender */
  let calMonth = today().slice(0, 7);
  let weekOffset = 0;
  function viewCalendar() {
    const t = today();
    const [y, m] = calMonth.split('-').map(Number);
    const first = `${calMonth}-01`;
    const gridStart = weekStart(first);
    const lastDay = toISO(new Date(y, m, 0));
    const gridEnd = addDays(weekStart(lastDay), 6);
    const s = state.settings;
    const events = {};
    const push = (d, ev) => { (events[d] = events[d] || []).push(ev); };
    state.tasks.forEach((tk) => { if (tk.due) push(tk.due, { t: tk.time || '', label: (tk.time ? tk.time + ' ' : '') + tk.title, color: tk.courseId ? courseColor(tk.courseId) : 'var(--accent)', done: tk.status === 'done', act: `data-act="edit-task" data-id="${tk.id}"` }); });
    state.courses.forEach((c) => {
      if (c.start) push(c.start, { t: '', label: '▶ ' + c.name + ' startar', color: c.color });
      if (c.end) push(c.end, { t: '', label: '■ ' + c.name + ' slutar', color: c.color });
    });
    push(s.start, { t: '', label: '🎓 Utbildningen startar', color: 'var(--accent)' });
    push(s.end, { t: '', label: '🎓 Utbildningen slutar', color: 'var(--accent)' });
    const vis = visibleEvents();
    for (const e of vis) {
      if (e.ed < gridStart || e.sd > gridEnd) continue;
      const cal = calById(e.cal);
      let d = e.sd < gridStart ? gridStart : e.sd; let guard = 0;
      while (d <= e.ed && d <= gridEnd && guard++ < 62) {
        const timed = !e.allDay && d === e.sd;
        push(d, { t: e.allDay ? '' : d === e.sd ? e.st : '00:00', label: (timed ? e.st + ' ' : '') + e.title, color: cal ? cal.color : 'var(--accent)', act: `data-act="show-event" data-id="${e.id}"` });
        d = addDays(d, 1);
      }
    }

    let cells = '';
    for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) {
      const evs = (events[d] || []).sort((a, b) => a.t.localeCompare(b.t));
      const isMon = weekday(d) === 0;
      cells += `<div class="cal-day ${d.slice(0, 7) !== calMonth ? 'other' : ''} ${d === t ? 'today' : ''}" data-act="cal-day" data-d="${d}">
        <div class="n"><b>${parseISO(d).getDate()}</b>${isMon ? `<span class="wk">v.${isoWeek(d)}</span>` : ''}</div>
        ${evs.slice(0, 3).map((ev) => `<div class="cal-ev ${ev.done ? 'done' : ''}" style="--c:${esc(ev.color)}" title="${esc(ev.label)}" ${ev.act || ''}>${esc(ev.label)}</div>`).join('')}
        ${evs.length > 3 ? `<div class="cal-more">+${evs.length - 3} till</div>` : ''}
      </div>`;
    }

    const ws = addDays(weekStart(t), 7 * weekOffset);
    viewActions = {
      'cal-prev': () => { calMonth = addMonths(first, -1).slice(0, 7); renderView(); },
      'cal-next': () => { calMonth = addMonths(first, 1).slice(0, 7); renderView(); },
      'cal-today': () => { calMonth = t.slice(0, 7); renderView(); },
      'cal-day': (el) => dayModal(el.dataset.d),
      'new-slot': (el) => editSlot(null, { day: el.dataset.day != null ? Number(el.dataset.day) : undefined }),
      'wk-prev': () => { weekOffset--; renderView(); },
      'wk-next': () => { weekOffset++; renderView(); },
      'wk-today': () => { weekOffset = 0; renderView(); },
      'cal-toggle': (el) => commit((st) => { const c = st.calendars.find((x) => x.id === el.dataset.id); if (c) c.hidden = !c.hidden; }),
      'cal-refresh': async (el) => {
        el.disabled = true; el.classList.add('spin');
        await refreshCalendar(calById(el.dataset.id), false);
        renderView();
      },
      'cal-edit': (el) => editCalendar(calById(el.dataset.id)),
      'cal-replace': (el) => importCalendarModal(calById(el.dataset.id)),
    };
    const monthName = new Intl.DateTimeFormat('sv-SE', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
    const when = (ts) => (ts ? new Date(ts).toLocaleString('sv-SE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '–');
    const calList = state.calendars.length ? `<div class="list">${state.calendars.map((c) => `<div class="list-item">
        <span class="dot" style="background:${esc(c.color)};${c.hidden ? 'opacity:.35' : ''}"></span>
        <div class="grow"><div class="t" style="${c.hidden ? 'color:var(--text-3)' : ''}">${esc(c.name)}</div>
          <div class="s">${nf0.format(c.count || 0)} händelser · ${c.url ? 'Webbadress · uppdateras automatiskt' : 'Fil'} · senast ${esc(when(c.updated))}${c.error ? ` · <span class="badge bad" title="${esc(c.error)}">${icon('alert')} ${esc(c.error)}</span>` : ''}</div></div>
        <button class="icon-btn" data-act="cal-toggle" data-id="${c.id}" title="${c.hidden ? 'Visa' : 'Dölj'}" aria-label="${c.hidden ? 'Visa' : 'Dölj'} ${esc(c.name)}">${icon('eye')}</button>
        ${c.url ? `<button class="icon-btn" data-act="cal-refresh" data-id="${c.id}" title="Uppdatera nu" aria-label="Uppdatera ${esc(c.name)}">${icon('reset')}</button>` : `<button class="icon-btn" data-act="cal-replace" data-id="${c.id}" title="Ersätt med ny fil" aria-label="Ersätt ${esc(c.name)}">${icon('upload')}</button>`}
        <button class="icon-btn" data-act="cal-edit" data-id="${c.id}" title="Redigera" aria-label="Redigera ${esc(c.name)}">${icon('edit')}</button>
      </div>`).join('')}</div>`
      : `<div class="empty" style="padding:14px">Importera ditt schema från skolan (TimeEdit, Schoolsoft m.fl.), Google Kalender eller Outlook – så visas allt här, i veckoschemat och på översikten.</div>`;
    return `<div class="page-head"><div><h1>Kalender & schema</h1><p>Deadlines, lektioner och importerade kalendrar. Klicka på en dag för att se allt och lägga till uppgifter.</p></div>
      <div class="page-actions"><button class="btn primary" data-act="import-cal">${icon('download')} Importera kalender</button></div></div>
      <section class="card" style="margin-bottom:18px">
        <div class="card-head"><h2 style="text-transform:capitalize">${esc(monthName)}</h2>
          <div class="row"><button class="icon-btn" data-act="cal-prev" aria-label="Föregående månad">${icon('chevL')}</button><button class="btn sm" data-act="cal-today">Idag</button><button class="icon-btn" data-act="cal-next" aria-label="Nästa månad">${icon('chevR')}</button></div></div>
        <div class="cal-head">${DAYS_SHORT.map((d) => `<div>${d}</div>`).join('')}</div>
        <div class="cal-grid">${cells}</div>
      </section>
      <section class="card" style="margin-bottom:18px">
        <div class="card-head"><h2>Importerade kalendrar</h2><button class="btn sm" data-act="import-cal">${icon('plus')} Lägg till</button></div>
        ${calList}
      </section>
      <section class="card">
        <div class="card-head"><h2>Vecka ${isoWeek(ws)} <span class="muted small" style="font-weight:500">${esc(fmtShort(ws))} – ${esc(fmtShort(addDays(ws, 6)))}</span></h2>
          <div class="row"><button class="icon-btn" data-act="wk-prev" aria-label="Föregående vecka">${icon('chevL')}</button><button class="btn sm" data-act="wk-today">Denna vecka</button><button class="icon-btn" data-act="wk-next" aria-label="Nästa vecka">${icon('chevR')}</button><button class="btn primary sm" data-act="new-slot">${icon('plus')} Nytt pass</button></div></div>
        <div class="week-grid">${DAYS.map((d, i) => {
          const date = addDays(ws, i);
          return `<div class="week-col ${date === t ? 'today' : ''}"><h4>${d} <span class="muted">${parseISO(date).getDate()}/${parseISO(date).getMonth() + 1}</span></h4>
            ${agendaFor(date, vis).map((x) => `<div class="slot" style="--c:${esc(x.color)}" ${x.act}><b>${esc(x.title)}</b>${esc(x.time)}${x.sub ? '<br><span class="muted">' + esc(x.sub) + '</span>' : ''}</div>`).join('')}
            <button class="btn ghost sm" data-act="new-slot" data-day="${i}" style="margin-top:auto" aria-label="Nytt pass ${d}">${icon('plus')}</button></div>`;
        }).join('')}</div>
        <p class="muted small" style="margin-top:10px">Egna schemapass upprepas varje vecka (inom eventuella från/till-datum). Importerade händelser visas med kalenderns färg.</p>
      </section>`;
  }

  /* ---------------------------------------------------------------- Fokus */
  function viewFocus() {
    const tm = state.timer; const s = state.settings;
    const r = 120, c = 2 * Math.PI * r;
    const t = today(); const ws = weekStart(t);
    const wkMin = minutesBetween(ws, addDays(ws, 6));
    const goalMin = num(s.weeklyGoalHours) * 60;
    const total = state.sessions.reduce((a, x) => a + num(x.minutes), 0);
    const perCourse = {};
    state.sessions.forEach((x) => { const k = x.courseId || ''; perCourse[k] = (perCourse[k] || 0) + num(x.minutes); });
    const pcList = Object.entries(perCourse).sort((a, b) => b[1] - a[1]);
    const pcMax = Math.max(1, ...pcList.map((x) => x[1]));
    const recent = [...state.sessions].sort((a, b) => (b.date + b.ts).localeCompare(a.date + a.ts)).slice(0, 12);
    const weeks = [];
    for (let i = 7; i >= 0; i--) {
      const st = addDays(ws, -7 * i);
      weeks.push({ value: minutesBetween(st, addDays(st, 6)), label: 'v.' + isoWeek(st), tip: `Vecka ${isoWeek(st)} (${fmtShort(st)}–${fmtShort(addDays(st, 6))})`, strong: i === 0 });
    }
    viewActions = {
      'phase': (el) => { if (tm.running && !confirm('Timern är igång. Byta läge och nollställa?')) return; timerSetPhase(el.dataset.p); renderView(); updateNav(); },
      'timer-reset': () => { timerReset(); renderView(); },
      'timer-skip': () => { timerComplete({ log: false, auto: false }); },
      'del-session': (el) => withUndo('Pass borttaget', (st) => { st.sessions = st.sessions.filter((x) => x.id !== el.dataset.id); }),
      'notify-perm': () => requestNotify(),
    };
    return `<div class="page-head"><div><h1>Fokus & studietid</h1><p>Pomodoro-timer som loggar din studietid automatiskt.</p></div>
      <div class="page-actions"><button class="btn" data-act="log-session">${icon('plus')} Logga tid manuellt</button></div></div>
      <div class="grid dash">
        <section class="card c-5">
          <div class="timer-wrap">
            <div class="seg">${['work', 'short', 'long'].map((p) => `<button class="${tm.phase === p ? 'on' : ''}" data-act="phase" data-p="${p}">${PHASE_LABEL[p]}</button>`).join('')}</div>
            <div class="timer-ring"><svg viewBox="0 0 260 260"><circle class="track" cx="130" cy="130" r="${r}" fill="none" stroke-width="10"/><circle id="timer-bar" data-c="${c}" class="bar" cx="130" cy="130" r="${r}" fill="none" stroke-width="10" stroke-dasharray="${c}" stroke-dashoffset="${c}"/></svg>
              <div class="center"><div class="timer-time" id="timer-time">${mmss(timerRemaining())}</div><div class="timer-phase">${PHASE_LABEL[tm.phase]} · ${nf0.format(state.sessions.filter((x) => x.date === t && x.note === 'Fokuspass').length)} pass idag</div></div></div>
            <label class="field" style="width:100%;max-width:300px"><span>Jag pluggar</span><select class="input" id="timer-course">${courseOptions('Ingen särskild kurs').map((o) => `<option value="${esc(o.value)}" ${o.value === (tm.courseId || '') ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>
            <div class="row"><button class="btn primary lg" id="timer-toggle" data-act="timer-toggle"></button><button class="icon-btn" data-act="timer-reset" title="Nollställ" aria-label="Nollställ">${icon('reset')}</button><button class="icon-btn" data-act="timer-skip" title="Hoppa över" aria-label="Hoppa över">${icon('skip')}</button></div>
            <p class="muted small" style="text-align:center">Mellanslag startar/pausar. ${s.notify && 'Notification' in window && Notification.permission === 'granted' ? 'Notiser på.' : `<a href="#" data-act="notify-perm">Slå på notiser</a> så du märker när passet är slut.`}</p>
          </div>
        </section>
        <section class="card c-7">
          <div class="card-head"><h2>Senaste 14 dagarna</h2></div>
          ${barChart(last14(), { goal: goalMin ? goalMin / 7 : null })}
          <div class="grid g-3" style="margin-top:16px">
            <div class="stat"><span class="label">Denna vecka</span><span class="value">${fmtMin(wkMin)}</span>${goalMin ? `<span class="sub">Mål ${s.weeklyGoalHours} h</span>` : ''}</div>
            <div class="stat"><span class="label">Svit</span><span class="value">${streak()}<small>dagar</small></span></div>
            <div class="stat"><span class="label">Totalt</span><span class="value">${nf1.format(total / 60).replace(',0', '')}<small>h</small></span></div>
          </div>
        </section>
        <section class="card c-7"><div class="card-head"><h2>Per vecka</h2></div>${barChart(weeks, { goal: goalMin || null })}</section>
        <section class="card c-5"><div class="card-head"><h2>Tid per kurs</h2></div>
          ${pcList.length ? pcList.map(([id, m]) => `<div class="hbar"><span class="lbl"><span class="dot" style="background:${id ? esc(courseColor(id)) : 'var(--text-3)'};margin-right:6px"></span>${esc(id ? courseName(id) || 'Borttagen kurs' : 'Ingen kurs')}</span><div class="progress"><span style="width:${m / pcMax * 100}%"></span></div><span class="val">${fmtMin(m)}</span></div>`).join('') : `<div class="empty">Ingen studietid loggad ännu.</div>`}
        </section>
        <section class="card c-12"><div class="card-head"><h2>Senaste passen</h2></div>
          ${recent.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Datum</th><th>Kurs</th><th>Notering</th><th class="num">Tid</th><th></th></tr></thead><tbody>${recent.map((x) => `<tr><td>${esc(fmt(x.date, { weekday: 'short', day: 'numeric', month: 'short' }))}</td><td>${x.courseId ? `<span class="dot" style="background:${esc(courseColor(x.courseId))};margin-right:6px"></span>${esc(courseName(x.courseId))}` : '<span class="muted">–</span>'}</td><td class="muted">${esc(x.note || '')}</td><td class="num">${fmtMin(x.minutes)}</td><td class="num"><button class="icon-btn danger" data-act="del-session" data-id="${x.id}" aria-label="Ta bort">${icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Starta timern eller logga tid manuellt.</div>'}
        </section>
      </div>`;
  }
  MOUNTS.fokus = (el) => {
    const sel = $('#timer-course', el);
    sel.addEventListener('change', () => { state.timer.courseId = sel.value; save(); });
    timerUI();
  };
  async function requestNotify() {
    if (!('Notification' in window)) { toast('Din webbläsare stöder inte notiser'); return; }
    const p = await Notification.requestPermission();
    commit((s) => { s.settings.notify = p === 'granted'; });
    toast(p === 'granted' ? 'Notiser påslagna' : 'Notiser nekades i webbläsaren');
  }

  /* ---------------------------------------------------------------- Anteckningar */
  let activeNoteId = null, notePreview = false, noteQuery = '', noteCourse = '';
  function viewNotes() {
    const q = noteQuery.toLowerCase();
    const list = state.notes
      .filter((n) => (!noteCourse || n.courseId === noteCourse) && (!q || (n.title + ' ' + n.body).toLowerCase().includes(q)))
      .sort((a, b) => (b.pinned - a.pinned) || (b.updated - a.updated));
    if (!state.notes.find((n) => n.id === activeNoteId)) activeNoteId = list[0] ? list[0].id : null;
    const n = state.notes.find((x) => x.id === activeNoteId);
    viewActions = {
      'new-note': () => newNote(noteCourse),
      'open-note': (el) => { activeNoteId = el.dataset.id; renderView(); },
      'preview': () => { notePreview = !notePreview; renderView(); },
      'pin-note': () => commit((s) => { const x = s.notes.find((y) => y.id === activeNoteId); if (x) x.pinned = !x.pinned; }),
      'del-note': () => withUndo('Anteckning borttagen', (s) => { s.notes = s.notes.filter((y) => y.id !== activeNoteId); activeNoteId = null; }),
      'dl-note': () => { if (n) download(`${(n.title || 'anteckning').replace(/[\\/:*?"<>|]+/g, '_')}.md`, `# ${n.title || 'Anteckning'}\n\n${n.body}`, 'text/markdown;charset=utf-8'); },
    };
    return `<div class="page-head"><div><h1>Anteckningar</h1><p>Skriv i Markdown – rubriker med #, listor med -, **fet** och *kursiv*.</p></div>
      <div class="page-actions"><button class="btn primary" data-act="new-note">${icon('plus')} Ny anteckning</button></div></div>
      <div class="notes-layout">
        <aside class="card" style="padding:12px">
          <input class="input" id="note-q" placeholder="Sök anteckningar …" value="${esc(noteQuery)}" style="margin-bottom:8px">
          <select class="input" id="note-course" style="margin-bottom:10px">${courseOptions('Alla kurser').map((o) => `<option value="${esc(o.value)}" ${o.value === noteCourse ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>
          <div class="notes-list">${list.length ? list.map((x) => `<div class="note-item ${x.id === activeNoteId ? 'on' : ''}" data-act="open-note" data-id="${x.id}">
            <div class="t">${x.pinned ? '📌 ' : ''}${esc(x.title || 'Namnlös')}</div>
            <div class="p">${x.courseId ? esc(courseName(x.courseId)) + ' · ' : ''}${esc(new Date(x.updated).toLocaleDateString('sv-SE'))} · ${esc((x.body || '').replace(/[#*>`-]/g, '').slice(0, 60))}</div></div>`).join('') : '<div class="empty">Inga anteckningar.</div>'}</div>
        </aside>
        <section class="card note-editor">
          ${n ? `<div class="row between">
              <select class="input" id="note-c" style="width:auto">${courseOptions().map((o) => `<option value="${esc(o.value)}" ${o.value === (n.courseId || '') ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>
              <div class="row" style="gap:4px"><span class="muted small" id="note-status"></span>
                <button class="btn sm ${notePreview ? 'primary' : ''}" data-act="preview">${icon('eye')} ${notePreview ? 'Redigera' : 'Förhandsgranska'}</button>
                <button class="icon-btn" data-act="pin-note" title="${n.pinned ? 'Lossa' : 'Fäst'}" aria-label="Fäst">${icon('pin')}</button>
                <button class="icon-btn" data-act="dl-note" title="Ladda ner som .md" aria-label="Ladda ner">${icon('download')}</button>
                <button class="icon-btn danger" data-act="del-note" title="Ta bort" aria-label="Ta bort">${icon('trash')}</button></div></div>
            <input class="title-input" id="note-title" placeholder="Rubrik" value="${esc(n.title)}">
            ${notePreview ? `<div class="md">${md(n.body) || '<p class="muted">Tom anteckning.</p>'}</div>` : `<textarea class="input" id="note-body" placeholder="Börja skriva …">${esc(n.body)}</textarea>`}`
            : `<div class="empty" style="margin:auto">${icon('note')}Välj eller skapa en anteckning.</div>`}
        </section>
      </div>`;
  }
  MOUNTS.anteckningar = (el) => {
    const q = $('#note-q', el);
    q.addEventListener('input', debounce(() => { noteQuery = q.value; const pos = q.selectionStart; renderView(); const nq = $('#note-q'); nq.focus(); nq.setSelectionRange(pos, pos); }, 250));
    $('#note-course', el).addEventListener('change', (e) => { noteCourse = e.target.value; renderView(); });
    const n = state.notes.find((x) => x.id === activeNoteId); if (!n) return;
    const status = $('#note-status', el);
    const persist = debounce(() => { n.updated = Date.now(); save(); status.textContent = 'Sparat ✓'; const item = $(`.note-item[data-id="${n.id}"] .t`); if (item) item.textContent = (n.pinned ? '📌 ' : '') + (n.title || 'Namnlös'); }, 400);
    const ti = $('#note-title', el); ti.addEventListener('input', () => { n.title = ti.value; status.textContent = 'Sparar …'; persist(); });
    const bo = $('#note-body', el); if (bo) {
      bo.addEventListener('input', () => { n.body = bo.value; status.textContent = 'Sparar …'; persist(); });
      bo.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') { e.preventDefault(); const s0 = bo.selectionStart, s1 = bo.selectionEnd; bo.value = bo.value.slice(0, s0) + '  ' + bo.value.slice(s1); bo.selectionStart = bo.selectionEnd = s0 + 2; bo.dispatchEvent(new Event('input')); }
      });
    }
    $('#note-c', el).addEventListener('change', (e) => commit((s) => { const x = s.notes.find((y) => y.id === n.id); if (x) { x.courseId = e.target.value; x.updated = Date.now(); } }));
  };

  /* ---------------------------------------------------------------- Flashcards */
  const INTERVALS = { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 };
  let cardDeck = '', study = null, cardTab = 'study';
  function viewCards() {
    const decks = [...new Set(state.cards.map((c) => c.deck || 'Mina kort'))].sort();
    if (cardDeck && !decks.includes(cardDeck)) cardDeck = '';
    const inDeck = state.cards.filter((c) => !cardDeck || (c.deck || 'Mina kort') === cardDeck);
    const due = inDeck.filter((c) => !c.due || c.due <= today());
    const boxes = [1, 2, 3, 4, 5].map((b) => inDeck.filter((c) => (c.box || 1) === b).length);
    viewActions = {
      'new-card': () => editCard(null),
      'import-gloss': () => importGlossary(),
      'start-study': (el) => {
        const pool = el.dataset.all ? inDeck : due;
        if (!pool.length) return;
        const q = pool.map((c) => c.id); for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
        study = { queue: q, flipped: false, done: 0, right: 0, cram: !!el.dataset.all }; renderView();
      },
      'flip': () => flipCard(),
      'rate': (el) => rateCard(Number(el.dataset.r)),
      'end-study': () => { study = null; renderView(); },
      'ctab': (el) => { cardTab = el.dataset.t; renderView(); },
      'edit-card': (el) => editCard(state.cards.find((c) => c.id === el.dataset.id)),
      'del-deck': async () => {
        if (!cardDeck) return;
        if (await confirmModal(`Ta bort hela kortleken ”${cardDeck}” (${inDeck.length} kort)?`)) withUndo('Kortlek borttagen', (s) => { s.cards = s.cards.filter((c) => (c.deck || 'Mina kort') !== cardDeck); });
      },
    };
    const head = `<div class="page-head"><div><h1>Flashcards</h1><p>Repetera med Leitner-systemet – kort du kan visas mer sällan, kort du missar kommer tillbaka direkt.</p></div>
      <div class="page-actions"><button class="btn" data-act="import-gloss">${icon('bookOpen')} Importera ordlistan</button><button class="btn primary" data-act="new-card">${icon('plus')} Nytt kort</button></div></div>`;
    if (study) {
      const card = state.cards.find((c) => c.id === study.queue[0]);
      if (!card) {
        const res = `<section class="card flash-stage"><h2>Klart! 🎉</h2><p class="muted">Du gick igenom ${study.done} kort${study.done ? `, ${study.right} rätt på första försöket` : ''}.</p><button class="btn primary" data-act="end-study">Tillbaka</button></section>`;
        return head + res;
      }
      return head + `<section class="card flash-stage">
        <div class="row between" style="width:min(620px,100%)"><span class="muted small">${study.queue.length} kvar · Låda ${card.box || 1}${study.cram ? ' · Repetition av alla kort' : ''}</span><button class="btn ghost sm" data-act="end-study">Avsluta</button></div>
        <button class="flashcard ${study.flipped ? 'flipped' : ''}" data-act="flip" aria-label="Vänd kortet">
          <div class="inner"><div class="face front"><span class="k">${esc(card.deck || 'Mina kort')}</span><div class="q">${esc(card.front)}</div><span class="muted small">Klicka eller tryck mellanslag för att vända</span></div>
          <div class="face back"><span class="k">${esc(card.front)}</span><div class="a">${esc(card.back)}</div></div></div>
        </button>
        <div id="rate-area">${rateArea()}</div>
      </section>`;
    }
    return head + `
      <div class="row" style="margin-bottom:16px">
        <select class="input" id="deck-sel" style="width:auto"><option value="">Alla kortlekar (${state.cards.length})</option>${decks.map((d) => `<option value="${esc(d)}" ${d === cardDeck ? 'selected' : ''}>${esc(d)} (${state.cards.filter((c) => (c.deck || 'Mina kort') === d).length})</option>`).join('')}</select>
        <div class="seg"><button class="${cardTab === 'study' ? 'on' : ''}" data-act="ctab" data-t="study">Repetera</button><button class="${cardTab === 'manage' ? 'on' : ''}" data-act="ctab" data-t="manage">Hantera kort</button></div>
        ${cardDeck ? `<button class="btn ghost sm danger" data-act="del-deck">${icon('trash')} Ta bort kortleken</button>` : ''}
      </div>
      ${!state.cards.length ? `<div class="card empty">${icon('layers')}Inga kort ännu.<br>Börja med att importera ${D.glossary.length} begrepp från ordlistan, eller skapa egna kort.<br><button class="btn primary" style="margin-top:12px" data-act="import-gloss">Importera ordlistan</button></div>` :
        cardTab === 'study' ? `<div class="grid g-2">
          <section class="card"><div class="card-head"><h2>Att repetera idag</h2></div>
            <div class="stat"><span class="value">${due.length}<small>kort</small></span></div>
            <div class="row" style="margin-top:14px"><button class="btn primary" data-act="start-study" ${due.length ? '' : 'disabled'}>${icon('play')} Starta repetition</button><button class="btn" data-act="start-study" data-all="1">${icon('shuffle')} Plugga alla (${inDeck.length})</button></div></section>
          <section class="card"><div class="card-head"><h2>Lådor</h2></div>
            <div class="boxes">${boxes.map((n, i) => `<div class="b"><b>${n}</b><span>Låda ${i + 1} · ${INTERVALS[i + 1]} d</span></div>`).join('')}</div>
            <p class="muted small" style="margin-top:10px">”Kunde” flyttar kortet en låda upp. ”Kunde inte” skickar det till låda 1.</p></section>
        </div>` : `<section class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Framsida</th><th>Kortlek</th><th class="num">Låda</th><th>Nästa</th><th></th></tr></thead><tbody>
          ${inDeck.map((c) => `<tr><td><b>${esc(c.front)}</b><div class="muted small">${esc((c.back || '').slice(0, 90))}${(c.back || '').length > 90 ? '…' : ''}</div></td><td>${esc(c.deck || 'Mina kort')}</td><td class="num">${c.box || 1}</td><td>${c.due && c.due > today() ? esc(fmtShort(c.due)) : '<span class="badge accent">Idag</span>'}</td><td class="num"><button class="icon-btn" data-act="edit-card" data-id="${c.id}" aria-label="Redigera">${icon('edit')}</button></td></tr>`).join('')}
        </tbody></table></div></section>`}`;
  }
  MOUNTS.kort = (el) => { const s = $('#deck-sel', el); if (s) s.addEventListener('change', () => { cardDeck = s.value; renderView(); }); };
  function rateArea() {
    return study && study.flipped
      ? '<div class="row"><button class="btn" data-act="rate" data-r="1"><kbd>1</kbd> Kunde inte</button><button class="btn" data-act="rate" data-r="2"><kbd>2</kbd> Osäker</button><button class="btn primary" data-act="rate" data-r="3"><kbd>3</kbd> Kunde</button></div>'
      : '<div class="muted small">Tänk ut svaret innan du vänder.</div>';
  }
  function flipCard() {
    if (!study) return;
    study.flipped = !study.flipped;
    const fc = $('.flashcard'), ra = $('#rate-area');
    if (fc && ra) { fc.classList.toggle('flipped', study.flipped); ra.innerHTML = rateArea(); } else renderView();
  }
  function rateCard(r) {
    if (!study || !study.flipped) return;
    const id = study.queue[0];
    const card = state.cards.find((c) => c.id === id); if (!card) return;
    if (!study.seen) study.seen = {};
    const firstTry = !study.seen[id]; study.seen[id] = true;
    if (r === 3) {
      if (!study.cram || (card.due && card.due <= today())) { card.box = clamp((card.box || 1) + 1, 1, 5); card.due = addDays(today(), INTERVALS[card.box]); }
      study.queue.shift(); study.done++; if (firstTry) study.right++;
    } else if (r === 2) {
      if (!study.cram) card.due = addDays(today(), 1);
      study.queue.shift(); study.done++;
    } else {
      card.box = 1; card.due = today();
      study.queue.push(study.queue.shift()); // kommer tillbaka i slutet av passet
    }
    study.flipped = false; save(); renderView(); updateNav();
  }
  function importGlossary() {
    const have = new Set(state.cards.map((c) => c.front.toLowerCase()));
    const add = D.glossary.filter((g) => !have.has(g.term.toLowerCase()));
    if (!add.length) { toast('Alla begrepp finns redan som kort'); return; }
    withUndo(`${add.length} kort importerade`, (s) => { add.forEach((g) => s.cards.push({ id: uid(), front: g.term, back: g.def, deck: 'Fastighetsbegrepp – ' + g.cat, box: 1, due: today() })); });
  }

  /* ---------------------------------------------------------------- Ordlista */
  let glossQ = '', glossCat = '';
  function viewGlossary() {
    const cats = [...new Set(D.glossary.map((g) => g.cat))];
    const q = glossQ.trim().toLowerCase();
    const list = D.glossary.filter((g) => (!glossCat || g.cat === glossCat) && (!q || (g.term + ' ' + g.def).toLowerCase().includes(q))).sort((a, b) => a.term.localeCompare(b.term, 'sv'));
    const hl = (s) => { const e = esc(s); if (!q) return e; const qq = esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return e.replace(new RegExp(`(${qq})`, 'gi'), '<mark>$1</mark>'); };
    const have = new Set(state.cards.map((c) => c.front.toLowerCase()));
    viewActions = {
      'gcat': (el) => { glossCat = el.dataset.c; renderView(); },
      'g2card': (el) => {
        const g = D.glossary.find((x) => x.term === el.dataset.t); if (!g) return;
        commit((s) => s.cards.push({ id: uid(), front: g.term, back: g.def, deck: 'Fastighetsbegrepp – ' + g.cat, box: 1, due: today() }));
        toast('Kort skapat');
      },
      'import-gloss': () => importGlossary(),
    };
    return `<div class="page-head"><div><h1>Ordlista</h1><p>${D.glossary.length} centrala begrepp inom fastighetsförvaltning. Kontrollera alltid mot kurslitteraturen och aktuell lagtext.</p></div>
      <div class="page-actions"><button class="btn" data-act="import-gloss">${icon('layers')} Gör flashcards av allt</button></div></div>
      <div class="row" style="margin-bottom:16px"><input class="input" id="gloss-q" placeholder="Sök begrepp …" value="${esc(glossQ)}" style="max-width:320px">
        <div class="seg"><button class="${!glossCat ? 'on' : ''}" data-act="gcat" data-c="">Alla</button>${cats.map((c) => `<button class="${glossCat === c ? 'on' : ''}" data-act="gcat" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
      ${list.length ? `<div class="gloss-grid">${list.map((g) => `<article class="card gloss"><h3><span>${hl(g.term)}</span>${have.has(g.term.toLowerCase()) ? '<span class="badge good">Kort ✓</span>' : `<button class="btn ghost sm" data-act="g2card" data-t="${esc(g.term)}" title="Skapa flashcard">${icon('plus')} Kort</button>`}</h3><span class="badge" style="align-self:flex-start">${esc(g.cat)}</span><p>${hl(g.def)}</p></article>`).join('')}</div>` : '<div class="card empty">Inga träffar.</div>'}`;
  }
  MOUNTS.ordlista = (el) => {
    const q = $('#gloss-q', el);
    q.addEventListener('input', debounce(() => { glossQ = q.value; const pos = q.selectionStart; renderView(); const nq = $('#gloss-q'); nq.focus(); nq.setSelectionRange(pos, pos); }, 200));
  };

  /* ---------------------------------------------------------------- Kalkylatorer */
  const CALCS = [
    {
      id: 'dn', title: 'Driftnetto & direktavkastning',
      fields: [['hv', 'Hyresvärde (kr/år)', 1200000], ['vak', 'Vakansgrad (%)', 3], ['ovr', 'Övriga intäkter (kr/år)', 20000], ['drift', 'Driftkostnader (kr/år)', 280000], ['uh', 'Underhåll (kr/år)', 120000], ['skatt', 'Fastighetsskatt/-avgift (kr/år)', 45000], ['adm', 'Administration & tomträttsavgäld (kr/år)', 40000], ['varde', 'Fastighetsvärde (kr)', 14000000]],
      calc: (v) => {
        const intakt = v.hv * (1 - v.vak / 100) + v.ovr;
        const kost = v.drift + v.uh + v.skatt + v.adm;
        const dn = intakt - kost;
        return [['Intäkter', kr(intakt)], ['Kostnader', kr(kost)], ['Driftnetto', kr(dn), true], ['Direktavkastning', v.varde > 0 ? pct(dn / v.varde * 100) : '–', true]];
      },
      formula: 'Driftnetto = hyresvärde × (1 − vakans) + övriga intäkter − (drift + underhåll + fastighetsskatt + administration)\nDirektavkastning = driftnetto ÷ fastighetsvärde',
    },
    {
      id: 'av', title: 'Avkastningsvärde (förenklad)',
      fields: [['dn', 'Driftnetto (kr/år)', 700000], ['krav', 'Direktavkastningskrav (%)', 5]],
      calc: (v) => {
        const out = [['Värde', v.krav > 0 ? kr(v.dn / (v.krav / 100)) : '–', true]];
        [-1, -0.5, 0.5, 1].forEach((d) => { const k = v.krav + d; if (k > 0) out.push([`Vid ${nf2.format(k)} %`, kr(v.dn / (k / 100))]); });
        return out;
      },
      formula: 'Värde = driftnetto ÷ direktavkastningskrav  (känslighet: ±0,5 och ±1 procentenhet)',
    },
    {
      id: 'lan', title: 'Lånekalkyl',
      fields: [['p', 'Lånebelopp (kr)', 3000000], ['r', 'Ränta (% per år)', 4], ['n', 'Löptid (år)', 30], ['typ', 'Amorteringstyp', 'ann', [['ann', 'Annuitet'], ['rak', 'Rak amortering']]]],
      calc: (v) => {
        const P = v.p, r = v.r / 100 / 12, n = Math.round(v.n * 12);
        if (!(P > 0) || !(n > 0)) return [['Ange belopp och löptid', '–']];
        if (v.typ === 'rak') {
          const a = P / n; const tot = r * P * (n + 1) / 2;
          return [['Första månaden', kr(a + P * r), true], ['Varav ränta', kr(P * r)], ['Amortering/mån', kr(a)], ['Sista månaden', kr(a + a * r)], ['Total räntekostnad', kr(tot)]];
        }
        const pmt = r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n));
        return [['Månadsbetalning', kr(pmt), true], ['Varav ränta mån 1', kr(P * r)], ['Varav amortering mån 1', kr(pmt - P * r)], ['Total räntekostnad', kr(pmt * n - P)], ['Totalt att betala', kr(pmt * n)]];
      },
      formula: 'Annuitet: betalning = P × r ÷ (1 − (1 + r)^−n)   där r = månadsränta, n = antal månader\nRak: amortering = P ÷ n, ränta = r × kvarvarande skuld',
    },
    {
      id: 'fin', title: 'Belåningsgrad & räntetäckning',
      fields: [['varde', 'Fastighetsvärde (kr)', 14000000], ['lan', 'Räntebärande skulder (kr)', 8400000], ['ranta', 'Genomsnittlig ränta (%)', 4], ['dn', 'Driftnetto (kr/år)', 700000], ['adm', 'Central administration (kr/år)', 0]],
      calc: (v) => {
        const rk = v.lan * v.ranta / 100; const res = v.dn - v.adm;
        return [['Belåningsgrad (LTV)', v.varde > 0 ? pct(v.lan / v.varde * 100, nf1) : '–', true], ['Räntekostnad/år', kr(rk)], ['Räntetäckningsgrad (ICR)', rk > 0 ? nf2.format(res / rk) + ' ggr' : '–', true], ['Kassaflöde efter räntor', kr(res - rk)]];
      },
      formula: 'LTV = skulder ÷ värde   ·   ICR (förenklad) = (driftnetto − central adm.) ÷ räntekostnader',
    },
    {
      id: 'kvm', title: 'Hyra per kvadratmeter',
      fields: [['mh', 'Månadshyra (kr)', 9500], ['yta', 'Yta (kvm)', 68]],
      calc: (v) => [['Årshyra', kr(v.mh * 12)], ['Kr/kvm/år', v.yta > 0 ? kr(v.mh * 12 / v.yta) : '–', true], ['Kr/kvm/månad', v.yta > 0 ? kr(v.mh / v.yta) : '–']],
      formula: 'Kr/kvm/år = månadshyra × 12 ÷ yta',
    },
    {
      id: 'idx', title: 'Indexuppräkning (KPI)',
      fields: [['bas', 'Bashyra (kr/år)', 250000], ['k0', 'KPI basmånad', 400], ['k1', 'KPI aktuellt', 412], ['andel', 'Andel av förändringen (%)', 100]],
      calc: (v) => {
        if (!(v.k0 > 0)) return [['Ange KPI för basmånaden', '–']];
        const raw = v.bas * (v.andel / 100) * (v.k1 - v.k0) / v.k0; const till = Math.max(0, raw);
        return [['Indextillägg', kr(till)], ['Ny årshyra', kr(v.bas + till), true], ['Förändring', pct((till / (v.bas || 1)) * 100)], ...(raw < 0 ? [['Obs', 'Hyran understiger inte bashyran']] : [])];
      },
      formula: 'Tillägg = bashyra × andel × (KPI nu − KPI bas) ÷ KPI bas  (vanligt villkor: hyran understiger aldrig bashyran)\nKPI-värden finns hos SCB. Kontrollera alltid villkoren i det aktuella avtalet.',
    },
    {
      id: 'dcf', title: 'Nuvärde / kassaflödeskalkyl',
      fields: [['cf', 'Kassaflöde år 1 (kr)', 700000], ['g', 'Årlig tillväxt (%)', 2], ['r', 'Kalkylränta (%)', 7], ['n', 'Kalkylperiod (år)', 10], ['rv', 'Restvärde år n (kr)', 15000000]],
      calc: (v) => {
        const n = Math.round(v.n), r = v.r / 100, g = v.g / 100;
        if (!(n > 0) || r <= -1) return [['Ange period och ränta', '–']];
        let pv = 0; for (let t = 1; t <= n; t++) pv += v.cf * Math.pow(1 + g, t - 1) / Math.pow(1 + r, t);
        const pvr = v.rv / Math.pow(1 + r, n);
        return [['Nuvärde kassaflöden', kr(pv)], ['Nuvärde restvärde', kr(pvr)], ['Totalt nuvärde', kr(pv + pvr), true]];
      },
      formula: 'NV = Σ CF₁ × (1 + g)^(t−1) ÷ (1 + r)^t  +  restvärde ÷ (1 + r)^n',
    },
  ];
  function viewCalc() {
    return `<div class="page-head"><div><h1>Kalkylatorer</h1><p>Räkna snabbt på vanliga nyckeltal i fastighetsekonomi. Ändra värdena – resultatet uppdateras direkt.</p></div></div>
      <div class="grid g-2">${CALCS.map((c) => `<section class="card" data-calc="${c.id}"><div class="card-head"><h2>${esc(c.title)}</h2><button class="btn ghost sm" data-act="calc-reset" data-id="${c.id}">${icon('reset')} Återställ</button></div>
        <div class="form-grid">${c.fields.map(([k, l, d, opts]) => opts
          ? `<label class="field"><span>${esc(l)}</span><select class="input" data-k="${k}">${opts.map(([ov, ol]) => `<option value="${ov}" ${ov === d ? 'selected' : ''}>${esc(ol)}</option>`).join('')}</select></label>`
          : `<label class="field"><span>${esc(l)}</span><input class="input" type="number" step="any" data-k="${k}" value="${d}"></label>`).join('')}</div>
        <div class="calc-result" id="res-${c.id}"></div><div class="formula">${esc(c.formula).replace(/\n/g, '<br>')}</div></section>`).join('')}</div>`;
  }
  MOUNTS.kalkyl = (el) => {
    const run = (sec) => {
      const c = CALCS.find((x) => x.id === sec.dataset.calc); const v = {};
      $$('[data-k]', sec).forEach((i) => { v[i.dataset.k] = i.tagName === 'SELECT' ? i.value : num(i.value, 0); });
      $(`#res-${c.id}`, sec).innerHTML = c.calc(v).map(([l, val, main]) => `<div class="r ${main ? 'main' : ''}"><span>${esc(l)}</span><b>${esc(val)}</b></div>`).join('');
    };
    $$('[data-calc]', el).forEach((sec) => { sec.addEventListener('input', () => run(sec)); sec.addEventListener('change', () => run(sec)); run(sec); });
    viewActions['calc-reset'] = (b) => {
      const c = CALCS.find((x) => x.id === b.dataset.id); const sec = b.closest('[data-calc]');
      c.fields.forEach(([k, , d]) => { const i = $(`[data-k="${k}"]`, sec); if (i) i.value = d; }); run(sec);
    };
  };

  /* ---------------------------------------------------------------- Budget */
  let budgetMonth = today().slice(0, 7);
  function viewBudget() {
    const entries = state.budget.filter((b) => b.month === budgetMonth);
    const inc = entries.filter((b) => b.type === 'in').reduce((a, b) => a + num(b.amount), 0);
    const out = entries.filter((b) => b.type === 'ut').reduce((a, b) => a + num(b.amount), 0);
    const cat = {}; entries.filter((b) => b.type === 'ut').forEach((b) => { cat[b.category] = (cat[b.category] || 0) + num(b.amount); });
    const catList = Object.entries(cat).sort((a, b) => b[1] - a[1]); const cmax = Math.max(1, ...catList.map((x) => x[1]));
    const prev = addMonths(budgetMonth + '-01', -1).slice(0, 7);
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const mo = addMonths(budgetMonth + '-01', -i).slice(0, 7);
      const e = state.budget.filter((b) => b.month === mo);
      const net = e.reduce((a, b) => a + (b.type === 'in' ? 1 : -1) * num(b.amount), 0);
      months.push({ mo, net, has: e.length });
    }
    viewActions = {
      'new-b': (el) => _editBudgetPreset({ type: el.dataset.type === 'in' ? 'in' : 'ut', category: el.dataset.type === 'in' ? 'Studiemedel (bidrag)' : 'Mat', label: '', amount: null, month: budgetMonth }, budgetMonth),
      'edit-b': (el) => editBudget(state.budget.find((b) => b.id === el.dataset.id), budgetMonth),
      'copy-prev': () => {
        const src = state.budget.filter((b) => b.month === prev);
        if (!src.length) { toast('Föregående månad är tom'); return; }
        withUndo(`${src.length} poster kopierade från föregående månad`, (s) => src.forEach((b) => s.budget.push({ ...b, id: uid(), month: budgetMonth })));
      },
      'bm-prev': () => { budgetMonth = prev; renderView(); },
      'bm-next': () => { budgetMonth = addMonths(budgetMonth + '-01', 1).slice(0, 7); renderView(); },
    };
    const monthName = (mo) => new Intl.DateTimeFormat('sv-SE', { month: 'long', year: 'numeric' }).format(parseISO(mo + '-01'));
    const row = (b) => `<div class="list-item clickable" data-act="edit-b" data-id="${b.id}"><div class="grow"><div class="t">${esc(b.category)}</div><div class="s">${esc(b.label || '')}</div></div><b class="${b.type === 'in' ? 'pos' : ''}">${b.type === 'in' ? '+' : '−'}${kr(num(b.amount))}</b></div>`;
    return `<div class="page-head"><div><h1>Budget</h1><p>Koll på studieekonomin. Aktuella belopp för studiemedel finns på <a href="https://www.csn.se" target="_blank" rel="noopener noreferrer">csn.se</a>.</p></div>
      <div class="page-actions"><button class="btn" data-act="copy-prev">Kopiera förra månaden</button><button class="btn" data-act="new-b" data-type="in">${icon('plus')} Inkomst</button><button class="btn primary" data-act="new-b" data-type="ut">${icon('plus')} Utgift</button></div></div>
      <div class="row" style="margin-bottom:16px"><button class="icon-btn" data-act="bm-prev" aria-label="Föregående månad">${icon('chevL')}</button><h2 style="text-transform:capitalize;min-width:170px;text-align:center">${esc(monthName(budgetMonth))}</h2><button class="icon-btn" data-act="bm-next" aria-label="Nästa månad">${icon('chevR')}</button></div>
      <div class="grid g-3" style="margin-bottom:18px">
        <div class="card stat"><span class="label">Inkomster</span><span class="value pos">${kr(inc)}</span></div>
        <div class="card stat"><span class="label">Utgifter</span><span class="value">${kr(out)}</span></div>
        <div class="card stat"><span class="label">Kvar</span><span class="value ${inc - out < 0 ? 'neg' : 'pos'}">${kr(inc - out)}</span>${inc > 0 ? `<span class="sub">${nf0.format(clamp(out / inc * 100, 0, 999))} % av inkomsterna använt</span>` : ''}</div>
      </div>
      <div class="grid dash">
        <section class="card c-7"><div class="card-head"><h2>Poster</h2></div>
          ${entries.length ? `<div class="list">${entries.filter((b) => b.type === 'in').map(row).join('')}${entries.filter((b) => b.type === 'ut').sort((a, b) => num(b.amount) - num(a.amount)).map(row).join('')}</div>` : `<div class="empty">${icon('wallet')}Inga poster för månaden.</div>`}</section>
        <section class="card c-5"><div class="card-head"><h2>Utgifter per kategori</h2></div>
          ${catList.length ? catList.map(([c, v]) => `<div class="hbar"><span class="lbl">${esc(c)}</span><div class="progress"><span style="width:${v / cmax * 100}%"></span></div><span class="val">${kr(v)}</span></div>`).join('') : '<div class="empty">Inga utgifter.</div>'}
          <h3 style="margin:20px 0 8px">Netto senaste 6 månaderna</h3>
          <table class="tbl"><tbody>${months.map((x) => `<tr><td style="text-transform:capitalize">${esc(monthName(x.mo))}</td><td class="num ${x.net < 0 ? 'neg' : x.has ? 'pos' : 'muted'}">${x.has ? kr(x.net) : '–'}</td></tr>`).join('')}</tbody></table>
        </section>
      </div>`;
  }
  function _editBudgetPreset(preset, month) {
    formModal({
      title: preset.type === 'in' ? 'Ny inkomst' : 'Ny utgift', values: { ...preset, month: preset.month || month },
      fields: [
        { name: 'month', label: 'Månad', type: 'month', required: true },
        { name: 'category', label: 'Kategori', required: true, list: D.budgetCategories[preset.type] },
        { name: 'amount', label: 'Belopp (kr)', type: 'number', min: 0, step: 1, required: true },
        { name: 'label', label: 'Beskrivning' },
      ],
      onSubmit: (o) => {
        if (!/^\d{4}-\d{2}$/.test(o.month)) { toast('Ange månad'); return false; }
        if (!(o.amount >= 0)) { toast('Ange ett belopp'); return false; }
        commit((s) => s.budget.push({ id: uid(), type: preset.type, ...o }));
      },
    });
  }

  /* ---------------------------------------------------------------- Resurser */
  function viewResources() {
    const mine = state.links;
    const myCats = [...new Set(mine.map((l) => l.cat || 'Övrigt'))];
    const cats = [...new Set(D.links.map((l) => l.cat))];
    const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
    const inner = (l) => `<span class="ic">${esc((l.title || '?').slice(0, 2).toUpperCase())}</span><span style="min-width:0;flex:1"><span class="t">${esc(l.title)}</span><br><span class="d">${esc(l.desc || host(l.url))}</span></span>`;
    const card = (l, editable) => editable
      ? `<div class="link-card"><a class="link-main" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${inner(l)}</a><button class="icon-btn" data-act="edit-link" data-id="${l.id}" aria-label="Redigera ${esc(l.title)}">${icon('edit')}</button></div>`
      : `<a class="link-card" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${inner(l)}</a>`;
    viewActions = {
      'new-link': () => editLink(null),
      'edit-link': (el) => editLink(state.links.find((l) => l.id === el.dataset.id)),
    };
    return `<div class="page-head"><div><h1>Resurser & lagar</h1><p>Dina egna länkar, myndigheter, branschen och de lagar du kommer att använda mest.</p></div>
      <div class="page-actions"><button class="btn primary" data-act="new-link">${icon('plus')} Ny länk</button></div></div>
      <div class="section-title"><h2>Mina länkar</h2></div>
      ${mine.length ? myCats.map((c) => `<h3 class="muted" style="margin:10px 0 8px">${esc(c)}</h3><div class="link-grid">${mine.filter((l) => (l.cat || 'Övrigt') === c).map((l) => card(l, true)).join('')}</div>`).join('') : `<div class="card empty">Lägg till länkar till lärplattformen, schemat, bibliotek och grupparbeten.<br><button class="btn sm" style="margin-top:10px" data-act="new-link">${icon('plus')} Ny länk</button></div>`}
      ${cats.map((c) => `<div class="section-title"><h2>${esc(c)}</h2></div><div class="link-grid">${D.links.filter((l) => l.cat === c).map((l) => card(l, false)).join('')}</div>`).join('')}
      <div class="section-title"><h2>Lagar & förordningar</h2><span class="muted small">Länkar till lagen.nu · officiell källa: riksdagen.se</span></div>
      <div class="link-grid">${D.laws.map((l) => card({ title: l.title, url: `https://lagen.nu/${l.sfs}`, desc: 'SFS ' + l.sfs }, false)).join('')}</div>`;
  }

  /* ---------------------------------------------------------------- Inställningar */
  function viewSettings() {
    const s = state.settings;
    viewActions = {
      'theme': (el) => commit((st) => { st.settings.theme = el.dataset.t; applyTheme(); }),
      'accent': (el) => commit((st) => { st.settings.accent = el.dataset.c; applyTheme(); }),
      'export': () => exportData(),
      'import': () => $('#import-file').click(),
      'reset-all': async () => {
        if (!(await confirmModal('All data (kurser, uppgifter, anteckningar, kort, studietid, budget) raderas permanent från den här webbläsaren. Exportera en backup först om du vill spara något.', 'Radera allt'))) return;
        localStorage.removeItem(KEY); state = defaultState(); save(); applyTheme(); renderView(); updateNav(); onboarding();
      },
      'notify-perm': () => requestNotify(),
      'save-proxy': () => {
        const v = $('#cal-proxy').value.trim();
        if (v && !/^https:\/\/[^\s]+$/i.test(v) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(v)) { toast('Adressen måste börja med https://'); return; }
        commit((st) => { st.settings.calProxy = v.replace(/\/+$/, ''); st.calendars.forEach((c) => { c.errorAt = 0; }); });
        toast(v ? 'Kalenderproxy sparad' : 'Kalenderproxy borttagen');
        autoRefreshCalendars();
      },
      'test-proxy': async () => {
        const v = $('#cal-proxy').value.trim().replace(/\/+$/, ''); const out = $('#proxy-status');
        if (!v) { out.textContent = 'Ange en adress först.'; return; }
        out.textContent = 'Testar …';
        try {
          const t = await fetchText(proxyUrl(v, PUBLIC_TEST_ICS));
          out.textContent = /BEGIN:VCALENDAR/i.test(t.slice(0, 5000)) ? '✓ Proxyn fungerar' : '✗ Proxyn svarade, men inte med en kalender';
        } catch (e) {
          out.textContent = '✗ ' + (e.kind === 'http' ? (e.status === 403 ? `Proxyn nekar ${location.origin} – lägg till den i ALLOWED_ORIGINS` : `Proxyn svarade med felkod ${e.status}`) : 'Kunde inte nå proxyn');
        }
      },
      'save-profile': () => {
        const f = $('#profile-form'); const g = (n) => f.elements[n].value.trim();
        const start = g('start'), end = g('end');
        if (!isISO(start) || !isISO(end)) { toast('Ange giltiga datum'); return; }
        if (end <= start) { toast('Slutdatum måste vara efter startdatum'); return; }
        const tp = g('totalPoints');
        commit((st) => Object.assign(st.settings, {
          name: g('name'), program: g('program'), school: g('school'), start, end,
          totalPoints: tp === '' ? null : Math.max(0, num(tp)),
          weeklyGoalHours: Math.max(0, num(g('weeklyGoalHours'), 0)),
        }));
        toast('Profil sparad');
      },
      'save-pomo': () => {
        const f = $('#pomo-form'); const g = (n, d) => clamp(Math.round(num(f.elements[n].value, d)), 1, 180);
        commit((st) => {
          st.settings.pomo = { work: g('work', 25), short: g('short', 5), long: g('long', 15), longEvery: clamp(g('longEvery', 4), 2, 12) };
          st.settings.sound = f.elements.sound.checked;
          if (!st.timer.running) { st.timer.length = st.timer.remaining = phaseLen(st.timer.phase); }
        });
        toast('Timerinställningar sparade');
      },
    };
    const used = (() => { try { return new Blob([localStorage.getItem(KEY) || '']).size; } catch (e) { return 0; } })();
    return `<div class="page-head"><div><h1>Inställningar</h1><p>Profil, utseende, timer och din data.</p></div></div>
      <div class="grid g-2">
        <section class="card"><div class="card-head"><h2>Profil & utbildning</h2></div>
          <form class="form-grid" id="profile-form" onsubmit="return false">
            ${fieldHTML({ name: 'name', label: 'Ditt namn' }, s.name)}
            ${fieldHTML({ name: 'school', label: 'Skola' }, s.school)}
            ${fieldHTML({ name: 'program', label: 'Utbildning', full: true }, s.program)}
            ${fieldHTML({ name: 'start', label: 'Utbildningen startar', type: 'date' }, s.start)}
            ${fieldHTML({ name: 'end', label: 'Utbildningen slutar', type: 'date' }, s.end)}
            ${fieldHTML({ name: 'totalPoints', label: 'Totalt antal YH-poäng', type: 'number', min: 0, hint: 'Står i utbildningsplanen. 5 YH-poäng = 1 veckas heltidsstudier.' }, s.totalPoints)}
            ${fieldHTML({ name: 'weeklyGoalHours', label: 'Veckomål självstudier (timmar)', type: 'number', min: 0, step: 0.5 }, s.weeklyGoalHours)}
          </form>
          <div class="row" style="margin-top:14px"><button class="btn primary" data-act="save-profile">Spara profil</button></div>
        </section>
        <section class="card"><div class="card-head"><h2>Utseende</h2></div>
          <div class="stack">
            <div class="field"><span>Tema</span><div class="seg">${[['auto', 'monitor', 'Följ systemet'], ['light', 'sun', 'Ljust'], ['dark', 'moon', 'Mörkt']].map(([t, ic, l]) => `<button class="${s.theme === t ? 'on' : ''}" data-act="theme" data-t="${t}">${icon(ic).replace('<svg', '<svg width="14" height="14" style="vertical-align:-2px"')} ${l}</button>`).join('')}</div>
              <span class="hint">”Följ systemet” byter automatiskt mellan ljust och mörkt när ditt operativsystem gör det.</span></div>
            <div class="field"><span>Accentfärg</span><div class="color-swatches">${COLORS.map((c) => `<button class="swatch ${c === s.accent ? 'on' : ''}" style="background:${c}" data-act="accent" data-c="${c}" aria-label="Accentfärg ${c}"></button>`).join('')}<label class="swatch" style="background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red);position:relative;overflow:hidden" title="Egen färg"><input type="color" id="custom-accent" value="${esc(s.accent)}" style="opacity:0;position:absolute;inset:0;cursor:pointer"></label></div></div>
          </div>
          <div class="card-head" style="margin-top:24px"><h2>Fokustimer</h2></div>
          <form class="form-grid" id="pomo-form" onsubmit="return false">
            ${fieldHTML({ name: 'work', label: 'Fokus (min)', type: 'number', min: 1, max: 180 }, s.pomo.work)}
            ${fieldHTML({ name: 'short', label: 'Kort paus (min)', type: 'number', min: 1, max: 180 }, s.pomo.short)}
            ${fieldHTML({ name: 'long', label: 'Lång paus (min)', type: 'number', min: 1, max: 180 }, s.pomo.long)}
            ${fieldHTML({ name: 'longEvery', label: 'Lång paus efter antal pass', type: 'number', min: 2, max: 12 }, s.pomo.longEvery)}
            ${fieldHTML({ name: 'sound', label: 'Ljudsignal när passet är slut', type: 'checkbox', full: true }, s.sound)}
          </form>
          <div class="row" style="margin-top:14px"><button class="btn primary" data-act="save-pomo">Spara timer</button><button class="btn" data-act="notify-perm">Slå på notiser</button></div>
        </section>
        <section class="card"><div class="card-head"><h2>Din data</h2><span class="badge">${nf1.format(used / 1024)} kB</span></div>
          <p class="muted" style="margin-bottom:14px">Allt sparas lokalt i den här webbläsaren – inget skickas till någon server. Exportera en backup regelbundet, och använd den för att flytta data till en annan dator eller webbläsare.${s.lastExport ? ` Senaste export: ${esc(fmtShort(s.lastExport))}.` : ''}</p>
          <div class="row"><button class="btn primary" data-act="export">${icon('download')} Exportera backup (.json)</button><button class="btn" data-act="import">${icon('upload')} Importera backup</button><input type="file" id="import-file" accept=".json,application/json" hidden></div>
          <hr style="border:0;border-top:1px solid var(--border);margin:18px 0">
          <button class="btn danger" data-act="reset-all">${icon('trash')} Radera all data</button>
        </section>
        <section class="card"><div class="card-head"><h2>Kalenderimport</h2><span class="badge ${s.calProxy ? 'good' : ''}">${s.calProxy ? 'Proxy aktiv' : 'Ingen proxy'}</span></div>
          <p class="muted" style="margin-bottom:12px">De flesta kalendertjänster (t.ex. Google och Outlook) låter inte webbläsare hämta en kalender direkt från en webbadress. Med en egen, gratis kalenderproxy på Cloudflare fungerar import och automatisk uppdatering från alla adresser. Proxyn är din egen, så ingen annan ser dina kalenderlänkar.</p>
          <label class="field" for="cal-proxy"><span>Adress till din kalenderproxy</span>
            <input class="input" id="cal-proxy" type="url" placeholder="https://plugg-kalender.ditt-namn.workers.dev" value="${esc(s.calProxy)}" autocomplete="off">
            <span class="hint">Lämna tomt för att bara hämta direkt. <a href="https://github.com/robintranberg/plugg-fastighetsforvaltning#kalenderproxy" target="_blank" rel="noopener noreferrer">Så sätter du upp proxyn (ca 5 min) →</a></span></label>
          <div class="row" style="margin-top:12px"><button class="btn primary" data-act="save-proxy">Spara</button><button class="btn" data-act="test-proxy">Testa proxyn</button><span class="muted small" id="proxy-status"></span></div>
        </section>
        <section class="card"><div class="card-head"><h2>Kortkommandon</h2></div>
          <div class="kbd-list">
            <span><kbd>Ctrl</kbd> + <kbd>K</kbd> / <kbd>/</kbd></span><span>Sök & kommandon</span>
            <span><kbd>N</kbd></span><span>Ny uppgift</span>
            <span><kbd>Alt</kbd> + <kbd>1</kbd>–<kbd>9</kbd></span><span>Byt vy</span>
            <span><kbd>Mellanslag</kbd></span><span>Starta/pausa timer (Fokus) · vänd kort (Flashcards)</span>
            <span><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></span><span>Betygsätt kort</span>
            <span><kbd>Esc</kbd></span><span>Stäng dialog</span>
          </div>
          <p class="muted small" style="margin-top:16px">Plugg är öppen källkod (MIT). Ladda ner, ändra och dela fritt.</p>
        </section>
      </div>`;
  }
  MOUNTS.installningar = (el) => {
    const ca = $('#custom-accent', el);
    ca.addEventListener('change', () => commit((st) => { st.settings.accent = ca.value; applyTheme(); }));
    $('#import-file', el).addEventListener('change', (e) => { const f = e.target.files[0]; if (f) importData(f); e.target.value = ''; });
  };

  /* ------------------------------------------------------------------ import / export */
  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function exportData() {
    state.settings.lastExport = today(); save();
    download(`plugg-backup-${today()}.json`, JSON.stringify({ app: 'plugg', exported: new Date().toISOString(), data: state }, null, 2), 'application/json');
    toast('Backup exporterad');
    if (currentView === 'oversikt' || currentView === 'installningar') renderView();
  }
  function importData(file) {
    const r = new FileReader();
    r.onload = async () => {
      let obj;
      try { obj = JSON.parse(r.result); } catch (e) { toast('Filen är inte giltig JSON'); return; }
      const data = obj && obj.app === 'plugg' ? obj.data : obj;
      if (!data || typeof data !== 'object' || typeof data.settings !== 'object') { toast('Filen ser inte ut som en Plugg-backup'); return; }
      if (!(await confirmModal('Importen ersätter all nuvarande data i den här webbläsaren.', 'Importera'))) return;
      state = mergeDefaults(data); state.timer.running = false; save(); applyTheme(); renderView(); updateNav();
      toast('Backup importerad');
    };
    r.readAsText(file);
  }

  /* ------------------------------------------------------------------ command palette */
  function openPalette() {
    if ($('.palette')) return;
    const actions = [
      { kind: 'Åtgärd', label: 'Ny uppgift', icon: 'plus', run: () => editTask(null) },
      { kind: 'Åtgärd', label: 'Ny kurs', icon: 'plus', run: () => editCourse(null) },
      { kind: 'Åtgärd', label: 'Ny anteckning', icon: 'plus', run: () => newNote() },
      { kind: 'Åtgärd', label: 'Nytt flashcard', icon: 'plus', run: () => editCard(null) },
      { kind: 'Åtgärd', label: 'Logga studietid', icon: 'clock', run: () => logSessionModal() },
      { kind: 'Åtgärd', label: 'Importera kalender (.ics / webbadress)', icon: 'calendar', run: () => importCalendarModal(null) },
      { kind: 'Åtgärd', label: state.timer.running ? 'Pausa fokustimer' : 'Starta fokustimer', icon: 'timer', run: () => (state.timer.running ? timerPause() : timerStart()) },
      { kind: 'Åtgärd', label: 'Exportera backup', icon: 'download', run: () => exportData() },
      { kind: 'Åtgärd', label: 'Byt tema (system → ljust → mörkt)', icon: 'moon', run: () => commit((s) => { s.settings.theme = { auto: 'light', light: 'dark', dark: 'auto' }[s.settings.theme] || 'auto'; applyTheme(); }) },
      ...VIEWS.map((v) => ({ kind: 'Gå till', label: v.label, icon: v.icon, run: () => go(v.id) })),
    ];
    const dynamic = () => [
      ...state.courses.map((c) => ({ kind: 'Kurs', label: c.name, icon: 'book', run: () => editCourse(c) })),
      ...state.tasks.map((t) => ({ kind: t.status === 'done' ? 'Uppgift (klar)' : 'Uppgift', label: t.title, icon: 'check', run: () => editTask(t) })),
      ...state.notes.map((n) => ({ kind: 'Anteckning', label: n.title || 'Namnlös', extra: n.body, icon: 'note', run: () => { activeNoteId = n.id; notePreview = false; go('anteckningar'); } })),
      ...visibleEvents().filter((e) => e.ed >= today() && e.sd <= addDays(today(), 60)).sort((a, b) => (a.sd + a.st).localeCompare(b.sd + b.st)).slice(0, 300)
        .map((e) => ({ kind: 'Händelse', label: `${fmtShort(e.sd)}${e.allDay ? '' : ' ' + e.st} · ${e.title}`, extra: e.loc, icon: 'calendar', run: () => showEvent(e) })),
      ...D.glossary.map((g) => ({ kind: 'Begrepp', label: g.term, extra: g.def, icon: 'bookOpen', run: () => { glossQ = g.term; glossCat = ''; go('ordlista'); } })),
    ];
    const m = openModal({ body: `<input class="input" id="pal-q" placeholder="Sök kurser, uppgifter, anteckningar, begrepp eller kommandon …" autocomplete="off" autofocus><div class="palette-results" id="pal-r" role="listbox"></div><div class="palette-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> navigera</span><span><kbd>Enter</kbd> välj</span><span><kbd>Esc</kbd> stäng</span></div>`, cls: 'palette' });
    m.el.querySelector('.modal-body').style.padding = '0';
    const qEl = $('#pal-q', m.el), rEl = $('#pal-r', m.el);
    let results = [], sel = 0;
    const draw = () => {
      const q = qEl.value.trim().toLowerCase();
      const toks = q.split(/\s+/).filter(Boolean);
      const pool = q ? [...actions, ...dynamic()] : actions;
      results = pool.filter((it) => { const hay = (it.label + ' ' + it.kind + ' ' + (it.extra || '')).toLowerCase(); return toks.every((t) => hay.includes(t)); })
        .sort((a, b) => (q && a.label.toLowerCase().startsWith(q) ? -1 : 0) - (q && b.label.toLowerCase().startsWith(q) ? -1 : 0))
        .slice(0, 40);
      sel = clamp(sel, 0, Math.max(0, results.length - 1));
      rEl.innerHTML = results.length ? results.map((it, i) => `<div class="palette-item ${i === sel ? 'on' : ''}" data-i="${i}" role="option" aria-selected="${i === sel}">${icon(it.icon)}<span class="grow">${esc(it.label)}</span><span class="kind">${esc(it.kind)}</span></div>`).join('') : '<div class="empty">Inga träffar</div>';
      const on = $('.palette-item.on', rEl); if (on) on.scrollIntoView({ block: 'nearest' });
    };
    const run = (i) => { const it = results[i]; if (!it) return; m.close(); it.run(); };
    qEl.addEventListener('input', () => { sel = 0; draw(); });
    qEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(results.length - 1, sel + 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
      else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
    });
    rEl.addEventListener('click', (e) => { const it = e.target.closest('.palette-item'); if (it) run(Number(it.dataset.i)); });
    draw();
  }

  /* ------------------------------------------------------------------ keyboard */
  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    if (e.key === 'Escape' && modalStack.length) { e.preventDefault(); modalStack[modalStack.length - 1].close(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
    if (modalStack.length || typing) return;
    if (e.key === ' ' && (tag === 'button' || tag === 'a')) return; // låt knappen själv hantera mellanslag
    if (e.altKey && /^[1-9]$/.test(e.key)) { const v = VIEWS[Number(e.key) - 1]; if (v) { e.preventDefault(); go(v.id); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '/') { e.preventDefault(); openPalette(); return; }
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); editTask(null); return; }
    if (currentView === 'kort' && study) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flipCard(); return; }
      if (['1', '2', '3'].includes(e.key)) { e.preventDefault(); rateCard(Number(e.key)); return; }
    }
    if (currentView === 'fokus' && e.key === ' ') { e.preventDefault(); state.timer.running ? timerPause() : timerStart(); }
  });

  /* ------------------------------------------------------------------ onboarding */
  function onboarding() {
    const s = state.settings;
    formModal({
      title: 'Välkommen till Plugg! 🎓',
      intro: '<p class="muted" style="margin-bottom:14px">Din samlade studiedashboard. Fyll i några uppgifter om utbildningen – allt kan ändras senare under Inställningar. Ingenting lämnar din dator.</p>',
      values: { ...s, addCourses: false }, submitLabel: 'Kom igång',
      fields: [
        { name: 'name', label: 'Vad heter du?', placeholder: 'Förnamn' },
        { name: 'school', label: 'Skola', placeholder: 'valfritt' },
        { name: 'program', label: 'Utbildning', full: true },
        { name: 'start', label: 'Startdatum', type: 'date', required: true },
        { name: 'end', label: 'Slutdatum', type: 'date', required: true, hint: 'Förifyllt: 2,5 år efter start.' },
        { name: 'totalPoints', label: 'Totalt antal YH-poäng', type: 'number', min: 0, hint: 'Står i utbildningsplanen. 5 p = 1 veckas heltid.' },
        { name: 'weeklyGoalHours', label: 'Veckomål självstudier (h)', type: 'number', min: 0, step: 0.5 },
        { name: 'addCourses', label: 'Lägg till vanliga kurser inom fastighetsförvaltning som förslag', type: 'checkbox', full: true },
      ],
      onSubmit: (o) => {
        if (o.end <= o.start) { toast('Slutdatum måste vara efter startdatum'); return false; }
        const add = o.addCourses; delete o.addCourses;
        commit((st) => { Object.assign(st.settings, o, { onboarded: true, totalPoints: o.totalPoints == null ? null : Math.max(0, o.totalPoints), weeklyGoalHours: Math.max(0, num(o.weeklyGoalHours, 10)) }); });
        if (add) suggestCourses();
        toast('Klart! Tryck Ctrl+K för att söka och hoppa runt.');
      },
    });
  }

  /* ------------------------------------------------------------------ sync between tabs */
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    state = load(); applyTheme();
    // rendera inte om när användaren skriver i en anteckning i den här fliken
    const a = document.activeElement;
    if (!(a && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT'))) renderView();
    updateNav();
  });

  /* ------------------------------------------------------------------ init */
  function init() {
    // slutför ett fokuspass som tog slut medan sidan var stängd
    if (state.timer.running && Date.now() >= state.timer.endAt) timerComplete({ auto: false });
    applyTheme();
    renderShell();
    window.addEventListener('hashchange', route);
    route();
    if (!state.settings.onboarded) onboarding();
    // kalendrar från webbadress: uppdatera vid start, var 30:e minut och när nätet kommer tillbaka
    setTimeout(autoRefreshCalendars, 1500);
    setInterval(autoRefreshCalendars, 30 * 60000);
    window.addEventListener('online', autoRefreshCalendars);
    if (!storageOK) toast('Lagring är blockerad – data sparas inte mellan besök.');
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(() => { /* offline-läge är valfritt */ });
    }
  }
  init();
})();
