import { addDays, weekStart, localToday, daysBetween, dateFull, dateNice, dayShort, dayNames, dow } from './dates.js';
import {
  DEFAULT_SETTINGS, PHASES, season, weekFor, generateWeek, applyOverrides, assess, adapt,
  sessionDone, suggestFixes, reviewWeek, isRideAct, isGymAct, hardFn, RUG, rugKey,
} from './engine.js';

// Gezichtje per rugstand, als kleine SVG (geen emoji, zodat het overal gelijk is).
function rugFace(k) {
  const mouth = { goed: 'M8 14.5q4 3.5 8 0', matig: 'M8.5 15h7', slecht: 'M8 16.5q4-3.5 8 0' }[k];
  return svgEl('svg', { viewBox: '0 0 24 24', class: 'face' },
    svgEl('circle', { cx: 12, cy: 12, r: 10 }),
    svgEl('circle', { cx: 9, cy: 10, r: 1.2, class: 'eye' }),
    svgEl('circle', { cx: 15, cy: 10, r: 1.2, class: 'eye' }),
    svgEl('path', { d: mouth }));
}
import { make, fmtHours } from './workouts.js';
import { IntervalsApi, DemoApi, ftpFromAthlete } from './api.js';
import { h, s as svgEl, num, lineChart, barChart, hash, profileChart, zoneSplit, zoneOf, ZONES } from './ui.js';

// ================================================================ opslag

const STORE = 'kbm.v1';
const DEMO_TODAY = '2027-05-18';

function freshState() {
  return {
    v: 1,
    settings: structuredClone(DEFAULT_SETTINGS),
    apiKey: '',
    demo: true,
    demoToday: DEMO_TODAY,
    level: 1,
    weekLevel: {}, // weekstart -> niveau voor die week
    reviewed: {}, // weekstart -> uitkomst terugblik
    overrides: {}, // datum -> { ride?, gym? }
    checkins: {}, // datum -> { rug, radiating, saddle, note }
    handled: {}, // 'datum|slot' -> 'verplaatst' | 'vervallen' | 'genegeerd'
    dismissed: {}, // datum -> true (advies van vandaag genegeerd)
    sync: {}, // 'kbm-datum-slot' -> { id, fp }
    log: [],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE);
    if (!raw) return freshState();
    const st = { ...freshState(), ...JSON.parse(raw) };
    st.settings = { ...DEFAULT_SETTINGS, ...st.settings, avail: { ...DEFAULT_SETTINGS.avail, ...(st.settings?.avail || {}) } };
    return st;
  } catch {
    return freshState();
  }
}

let state = loadState();
const save = () => localStorage.setItem(STORE, JSON.stringify(state));

function log(type, text, date = today()) {
  state.log.unshift({ t: new Date().toISOString(), date, type, text, demo: state.demo || undefined });
  state.log = state.log.slice(0, 400);
  save();
}

// ================================================================ plan

const today = () => (state.demo ? state.demoToday : localToday());

let cache = { key: '', weeks: [] };
function weeks() {
  const key = JSON.stringify(state.settings);
  if (cache.key !== key) cache = { key, weeks: season(state.settings) };
  return cache.weeks;
}

// Niveau per week. Voorbije weken houden het niveau dat ze hadden; alleen de
// huidige en komende weken volgen het laatste niveau.
function levelFor(week) {
  if (state.weekLevel[week.start] != null) return state.weekLevel[week.start];
  if (week.start >= weekStart(today())) return state.level;
  const before = Object.keys(state.weekLevel).filter((k) => k < week.start).sort();
  return before.length ? state.weekLevel[before[before.length - 1]] : 1;
}

function weekPlan(week) {
  return applyOverrides(generateWeek(week, state.settings, levelFor(week)), state.overrides);
}

function materialize(day) {
  return day.sessions.map((x) => ({ ...make(x.spec), slot: x.slot, changed: !!x.changed }));
}

function dayPlan(date) {
  const w = weekFor(weeks(), date);
  if (!w) return null;
  return weekPlan(w).days.find((d) => d.date === date) || null;
}

// ================================================================ data

let api = null;
let data = { athlete: null, wellness: [], acts: [], events: [], loadedAt: null, error: null, loading: false };
let actsBy = {};
let wellBy = {};

function makeApi() {
  if (state.demo) {
    return new DemoApi({
      today: state.demoToday,
      planStart: state.settings.planStart,
      planFor: (date) => {
        const day = dayPlan(date);
        if (!day) return [];
        return materialize(day).map((session) => ({ slot: session.slot, session }));
      },
    });
  }
  if (!state.apiKey) return null;
  return new IntervalsApi(state.apiKey, state.settings.athleteId);
}

async function loadData() {
  api = makeApi();
  if (!api) { data = { ...data, error: null, loadedAt: null }; render(); return; }
  data.loading = true;
  render();
  const t = today();
  const oldest = addDays(t, -120);
  const newest = addDays(t, 28);
  try {
    const [athlete, wellness, acts, events] = await Promise.all([
      api.athlete(), api.wellness(oldest, newest), api.activities(oldest, t), api.events(t, newest),
    ]);
    data = { athlete, wellness: wellness || [], acts: acts || [], events: events || [], loadedAt: new Date(), error: null, loading: false };
  } catch (e) {
    data = { ...data, error: e.message || String(e), loading: false };
  }
  actsBy = {};
  for (const a of data.acts) (actsBy[(a.start_date_local || '').slice(0, 10)] ||= []).push(a);
  wellBy = {};
  for (const w of data.wellness) wellBy[w.id] = w;
  if (!data.error) runReviews();
  render();
}

const ftp = () => ftpFromAthlete(data.athlete) || state.settings.ftp;

function latestWell(field, upto = today()) {
  for (let d = upto, i = 0; i < 30; i++, d = addDays(d, -1)) {
    const w = wellBy[d];
    if (w && w[field] != null) return { value: w[field], date: d };
  }
  return null;
}

function hrvBaseline(date) {
  const vals = [];
  for (let i = 1; i <= 14 && vals.length < 7; i++) {
    const w = wellBy[addDays(date, -i)];
    if (w?.hrv) vals.push(w.hrv);
  }
  return vals.length >= 4 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

// ================================================================ wekelijkse terugblik

function runReviews() {
  const t = today();
  const cur = weekStart(t);
  for (const w of weeks()) {
    if (w.start >= cur || state.reviewed[w.start]) continue;
    if (w.start < addDays(cur, -21)) { state.reviewed[w.start] = { skipped: true }; continue; }
    const plan = weekPlan(w);
    let plannedLoad = 0;
    let doneLoad = 0;
    const rugs = [];
    let flags = false;
    for (const day of plan.days) {
      for (const sess of materialize(day)) if (sess.kind !== 'event') plannedLoad += sess.load;
      for (const a of actsBy[day.date] || []) doneLoad += a.icu_training_load || 0;
      const c = state.checkins[day.date];
      if (c?.rug != null) rugs.push(c.rug);
      if (c?.radiating || c?.saddle) flags = true;
    }
    // Stijging van je fitheid over de hele week, niet de uitschieter van één dag.
    const ctlEnd = latestWell('ctl', w.end);
    const ctlStart = latestWell('ctl', addDays(w.start, -1));
    const rampRate = ctlEnd && ctlStart ? ctlEnd.value - ctlStart.value : null;
    const lvl = levelFor(w);
    const r = reviewWeek({ plannedLoad, doneLoad, rugs, flags, rampRate, level: lvl });
    state.reviewed[w.start] = { ...r, plannedLoad, doneLoad };
    state.weekLevel[w.start] = lvl;
    state.weekLevel[addDays(w.start, 7)] = r.newLevel;
    state.level = r.newLevel;
    const pct = r.compliance == null ? '–' : `${Math.round(r.compliance * 100)}%`;
    log('week', `Terugblik week ${w.number}: ${pct} van het plan gereden. Niveau ${num(lvl, 2)} → ${num(r.newLevel, 2)}. ${r.reasons.join('. ')}.`, w.end);
  }
  save();
}

// ================================================================ kalender bijwerken

const MARK = '#kbm';
const isMine = (e) => {
  const ext = e.external_id || '';
  if (ext.startsWith('kbm-log')) return false;
  return ext.startsWith('kbm-') || ((e.description || '').includes(MARK) && !(e.description || '').includes('#kbm-log'));
};

function eventBody(date, sess) {
  return {
    category: 'WORKOUT',
    start_date_local: `${date}T00:00:00`,
    type: sess.sport,
    name: sess.name,
    description: `${sess.text}\n\n${MARK}`,
    moving_time: sess.minutes * 60,
    external_id: `kbm-${date}-${sess.slot}`,
  };
}

async function syncRange(from, days) {
  if (!api) throw new Error('Geen koppeling met intervals.icu. Vul je API-sleutel in bij Instellingen.');
  const start = from < state.settings.planStart ? state.settings.planStart : from;
  const end = addDays(start, days - 1);
  const desired = new Map();
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const day = dayPlan(d);
    if (!day) continue;
    for (const sess of materialize(day)) {
      if (sess.kind === 'event') continue;
      desired.set(`kbm-${d}-${sess.slot}`, eventBody(d, sess));
    }
  }
  const existing = ((await api.events(start, end)) || []).filter(isMine);
  const byExt = new Map();
  for (const e of existing) {
    const ext = e.external_id || Object.keys(state.sync).find((k) => state.sync[k].id === e.id);
    if (ext) byExt.set(ext, e);
  }
  let made = 0; let changed = 0; let removed = 0;
  for (const [ext, body] of desired) {
    const fp = hash(JSON.stringify(body));
    const ex = byExt.get(ext);
    if (ex) {
      byExt.delete(ext);
      if (state.sync[ext]?.fp === fp) continue;
      await api.updateEvent(ex.id, body);
      state.sync[ext] = { id: ex.id, fp };
      changed++;
    } else {
      const e = await api.createEvent(body);
      state.sync[ext] = { id: e?.id, fp };
      made++;
    }
  }
  for (const [ext, e] of byExt) {
    await api.deleteEvent(e.id);
    delete state.sync[ext];
    removed++;
  }
  for (const e of existing) {
    if (!e.external_id && !Object.values(state.sync).some((x) => x.id === e.id) && e.start_date_local.slice(0, 10) >= start) {
      await api.deleteEvent(e.id);
      removed++;
    }
  }
  save();
  return { made, changed, removed, start, end };
}

async function noteToCalendar(date, title, text) {
  if (!api) return;
  try {
    await api.createEvent({
      category: 'NOTE', start_date_local: `${date}T00:00:00`, name: title,
      description: `${text}\n\n#kbm-log`, external_id: `kbm-log-${Date.now()}`,
    });
  } catch { /* een notitie is een extraatje; de aanpassing zelf is al gelukt */ }
}

// Wijziging doorvoeren: plan aanpassen, logboek, kalender.
async function change(date, ov, logText, { noteTitle = 'Coach: plan aangepast' } = {}) {
  state.overrides[date] = { ...(state.overrides[date] || {}), ...ov };
  save();
  log('aanpassing', logText, date);
  render();
  if (!api || date < today()) return;
  try {
    await syncRange(date, 1);
    await noteToCalendar(date, noteTitle, logText);
    toast('Aangepast en in je kalender gezet');
  } catch (e) {
    toast(`Aangepast in de app, maar de kalender lukte niet: ${e.message}`, true);
  }
}

// ================================================================ interface

let tab = 'vandaag';
let viewWeek = null;
let openDay = null;

const $main = document.getElementById('main');
const $nav = document.getElementById('nav');

function toast(text, bad = false) {
  const el = h('div', { class: `toast${bad ? ' bad' : ''}` }, text);
  document.body.append(el);
  setTimeout(() => el.remove(), bad ? 6000 : 3000);
}

function render() {
  for (const b of $nav.querySelectorAll('button')) b.classList.toggle('on', b.dataset.tab === tab);
  $main.replaceChildren(...[banner(), VIEWS[tab]()].flat().filter(Boolean));
  window.scrollTo(0, 0);
}

function banner() {
  const items = [];
  if (state.demo) items.push(h('div', { class: 'banner demo' }, `Demo: verzonnen data, vandaag is ${dateFull(state.demoToday)}. Koppel intervals.icu bij Instellingen.`));
  if (data.loading) items.push(h('div', { class: 'banner' }, 'Gegevens ophalen…'));
  if (data.error) items.push(h('div', { class: 'banner bad' }, `Ophalen mislukt: ${data.error}`));
  if (!state.demo && !state.apiKey) items.push(h('div', { class: 'banner' }, 'Nog niet gekoppeld. Vul je API-sleutel in bij Instellingen.'));
  return items;
}

function card(title, ...kids) {
  return h('section', { class: 'card' }, title ? h('h2', {}, title) : null, ...kids);
}

function chip(text, cls = '') { return h('span', { class: `chip ${cls}` }, text); }

function statusOf(date, sess) {
  const t = today();
  const done = sessionDone({ slot: sess.slot, spec: sess.spec || { fn: sess.key } }, actsBy[date] || []);
  if (done) return ['gedaan', 'ok'];
  if (date < t) return ['gemist', 'bad'];
  if (date === t) return ['vandaag', 'now'];
  return ['gepland', ''];
}

function workoutDetail(sess) {
  const f = ftp();
  const kids = [];
  if (sess.blocks) {
    kids.push(h('div', { class: 'profile-wrap' }, profileChart(sess.blocks, { ftp: f })));
    // Verdeling over de zones als een gekleurde balk.
    const split = zoneSplit(sess.blocks);
    const tot = Object.values(split).reduce((a, b) => a + b, 0);
    kids.push(h('div', { class: 'zbar', 'aria-label': 'Tijd per zone' },
      ZONES.filter((z) => split[z.id]).map((z) => h('span', { class: `zb z${z.id}`, style: `flex:${split[z.id]}`, title: `${z.name}: ${Math.round(split[z.id])} min` }))));
    kids.push(h('div', { class: 'zlegend' }, ZONES.filter((z) => split[z.id]).map((z) => h('span', {},
      h('i', { class: `zdot z${z.id}` }), `Z${z.id} ${z.name} `, h('b', {}, `${Math.round((split[z.id] / tot) * 100)}%`)))));
    if (sess.notes?.length) kids.push(h('div', { class: 'note' }, h('span', { class: 'note-i', 'aria-hidden': 'true' }, 'i'), h('div', {}, sess.notes.join(' '))));
    for (const b of sess.blocks) {
      const steps = b.steps.map((st) => {
        const mid = st.from != null ? (st.from + st.to) / 2 : st.p;
        const z = zoneOf(mid);
        const p = st.from != null ? `${st.from}→${st.to}%` : `${st.p}%`;
        const w = st.from != null ? `${Math.round((st.from * f) / 100)}–${Math.round((st.to * f) / 100)} W` : `${Math.round((st.p * f) / 100)} W`;
        const m = st.m < 1 ? `${Math.round(st.m * 60)}s` : `${num(st.m, st.m % 1 ? 1 : 0)}'`;
        return h('div', { class: 'step' },
          h('span', { class: `zpill z${z.id}` }, `Z${z.id}`),
          h('span', { class: 'step-m' }, m),
          h('span', { class: 'step-p' }, p),
          h('span', { class: 'step-w' }, w));
      });
      kids.push(h('div', { class: `block${b.n > 1 ? ' rep' : ''}` },
        h('div', { class: 'block-t' }, h('span', {}, b.title), b.n > 1 ? h('span', { class: 'rep-n' }, `${b.n}×`) : null),
        h('div', { class: 'steps' }, steps)));
    }
  } else {
    kids.push(h('pre', { class: 'text' }, sess.text));
  }
  return h('div', { class: 'detail' }, kids);
}

const KIND_ICON = { quality: '⚡', test: '◎', long: '⛰', easy: '〰', gym: '◆', mat: '◇', event: '★' };
const KIND_NAME = { quality: 'Kwaliteit', test: 'Test', long: 'Lange rit', easy: 'Rustig', gym: 'Kracht', mat: 'Core', event: 'De tocht' };

function sessionRow(date, sess, { detail = false } = {}) {
  const [st, cls] = statusOf(date, sess);
  const meta = sess.kind === 'event'
    ? [h('span', { class: 'meta' }, 'Kitzbühel · 216 km · 4.600 hm')]
    : [h('span', { class: 'meta' }, fmtHours(sess.minutes)), h('span', { class: 'meta' }, `TSS ${sess.load}`), sess.sport === 'Ride' ? h('span', { class: 'meta' }, sess.indoor ? 'binnen' : 'buiten') : null];
  return h('div', { class: `sess k-${sess.kind}` },
    h('div', { class: 'sess-top' },
      h('span', { class: 'kicon', 'aria-hidden': 'true' }, KIND_ICON[sess.kind] || '•'),
      h('div', { class: 'sess-main' },
        h('div', { class: 'sess-kind' }, KIND_NAME[sess.kind] || '', sess.changed ? ' · aangepast' : ''),
        h('div', { class: 'sess-name' }, sess.name),
        h('div', { class: 'metas' }, meta)),
      chip(st, cls)),
    !detail && sess.blocks ? h('div', { class: 'profile-wrap small' }, profileChart(sess.blocks, { mini: true })) : null,
    detail ? workoutDetail(sess) : null);
}

// ---------------------------------------------------------------- Vandaag

function viewToday() {
  const t = today();
  const s = state.settings;
  const out = [];
  const toEvent = daysBetween(t, s.eventDate);
  const w = weekFor(weeks(), t);
  out.push(hero(t, toEvent, w));

  // Check-in
  const c = state.checkins[t] || {};
  const cur = rugKey(c.rug);
  const rugBtns = h('div', { class: 'rug3' }, Object.entries(RUG).map(([k, r]) => h('button', {
    class: `rugb rug-${k}${cur === k ? ' on' : ''}`, 'aria-pressed': cur === k ? 'true' : 'false',
    onclick: () => { state.checkins[t] = { ...c, rug: r.value }; save(); log('check-in', `Rug ${r.label.toLowerCase()}`, t); render(); },
  }, h('span', { class: 'rug-face', 'aria-hidden': 'true' }, rugFace(k)), h('span', { class: 'rug-l' }, r.label), h('span', { class: 'rug-h' }, r.hint))));
  const flag = (key, label) => h('label', { class: 'check' }, h('input', {
    type: 'checkbox', checked: !!c[key],
    onchange: (e) => { state.checkins[t] = { ...c, [key]: e.target.checked }; save(); if (e.target.checked) log('rode vlag', label, t); render(); },
  }), label);
  out.push(card('Hoe is je rug vandaag?',
    rugBtns,
    flag('radiating', 'Uitstraling of krachtverlies in been of voet'),
    flag('saddle', 'Doof gevoel in het zadelgebied')));

  // Cijfers
  const wl = wellBy[t] || {};
  const ctl = latestWell('ctl'); const atl = latestWell('atl');
  const tsb = ctl && atl ? ctl.value - atl.value : null;
  const hrv = wl.hrv ?? null;
  const base = hrvBaseline(t);
  const sleepH = wl.sleepSecs ? wl.sleepSecs / 3600 : null;
  out.push(h('div', { class: 'tiles' },
    tile('Vorm', tsb == null ? '–' : num(tsb), tsb == null ? 'geen data' : tsb < -20 ? 'vermoeid' : tsb > 5 ? 'fris' : 'in balans', tsb != null && tsb < -20 ? 'warn' : ''),
    tile('HRV', hrv ?? '–', base ? `gem. ${Math.round(base)}` : 'geen basislijn', hrv && base && hrv < base * 0.85 ? 'warn' : ''),
    tile('Slaap', sleepH == null ? '–' : `${num(sleepH, 1)} u`, 'vannacht', sleepH != null && sleepH < 6 ? 'warn' : ''),
    tile('Rug', cur ? RUG[cur].label : '–', cur == null ? 'nog invullen' : cur === 'slecht' ? 'rust' : cur === 'matig' ? 'oppassen' : 'trainen', c.rug >= 4 ? 'warn' : '')));

  // Advies
  const day = dayPlan(t);
  const verdict = assess({ rug: c.rug ?? null, radiating: c.radiating, saddle: c.saddle, hrv, hrvBase: base, sleepH, tsb });
  const proposal = day && !state.overrides[t] && !state.dismissed[t] ? adapt(day, verdict, c.rug) : null;
  const adv = h('section', { class: `card advice lv-${verdict.level}` },
    h('h2', {}, verdict.title),
    verdict.reasons.length ? h('p', {}, verdict.reasons.join(' · ')) : h('p', { class: 'muted' }, c.rug == null ? 'Geef aan hoe je rug is voor het beste advies.' : 'Alles in orde.'));
  if (verdict.level === 'stop') {
    adv.append(h('p', { class: 'strong' }, verdict.reasons[0] === 'Doof gevoel in het zadelgebied'
      ? 'Dit kan een spoedgeval zijn. Ga direct naar de spoedeisende hulp.'
      : 'Stop met trainen en bel je behandelaar of de pijnpoli.'));
  }
  if (proposal) {
    const before = day ? materialize(day) : [];
    const lines = [];
    for (const slot of ['ride', 'gym']) {
      if (!(slot in proposal)) continue;
      const old = before.find((x) => x.slot === slot);
      const neu = proposal[slot] ? make(proposal[slot]) : null;
      lines.push(h('li', {}, old ? old.name : '–', ' → ', h('b', {}, neu ? neu.name : 'overslaan')));
    }
    adv.append(h('ul', { class: 'proposal' }, lines),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => applyProposal(t, proposal, before) }, 'Pas toe'),
        h('button', { class: 'btn', onclick: () => { state.dismissed[t] = true; save(); log('advies', `Advies genegeerd: ${verdict.reasons.join(', ')}`, t); render(); } }, 'Toch zoals gepland')));
  } else if (state.overrides[t]) {
    adv.append(h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => undoDay(t) }, 'Terug naar het plan')));
  }
  out.push(adv);

  // Training van vandaag
  if (day) {
    const sess = materialize(day);
    out.push(card('Vandaag', sess.length ? sess.map((x) => sessionRow(t, x, { detail: true })) : h('p', { class: 'muted' }, 'Rustdag. Wandelen of de mat mag altijd.'),
      day.skipped?.length ? h('p', { class: 'muted small' }, `Overgeslagen: ${day.skipped.map((x) => make(x.spec).name).join(', ')}`) : null));
    const tomorrow = dayPlan(addDays(t, 1));
    if (tomorrow) {
      const ts = materialize(tomorrow);
      out.push(card('Morgen', ts.length ? ts.map((x) => sessionRow(addDays(t, 1), x)) : h('p', { class: 'muted' }, 'Rustdag')));
    }
  } else if (t < state.settings.planStart) {
    out.push(card('Voor de start', h('p', {}, `Het plan begint ${dateFull(state.settings.planStart)}. Tot die tijd: rustig fietsen en twee keer per week de gym of de mat.`)));
  }

  out.push(card('Rode vlaggen',
    h('p', { class: 'small' }, 'Komt de uitstraling of het krachtverlies in je been of voet terug: stop en bel je behandelaar. Een doof gevoel in het zadelgebied: direct naar de spoedeisende hulp.')));
  return out;
}

// Kop met aftellen, bergsilhouet en een balk door het seizoen.
function hero(t, toEvent, w) {
  const s = state.settings;
  const all = weeks();
  const mountain = svgEl('svg', { viewBox: '0 0 400 90', class: 'hero-mtn', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
    svgEl('path', { class: 'mtn-back', d: 'M0,90 L0,62 L40,48 L70,56 L110,30 L140,44 L175,22 L205,38 L240,18 L262,30 L300,12 L330,34 L360,26 L400,44 L400,90 Z' }),
    svgEl('path', { class: 'mtn-front', d: 'M0,90 L0,74 L50,64 L90,72 L130,52 L160,60 L200,40 L230,54 L270,46 L305,24 L322,32 L345,50 L380,58 L400,54 L400,90 Z' }),
    svgEl('path', { class: 'mtn-snow', d: 'M296,29 L305,24 L314,28 L309,31 L303,29 Z' }));
  const bar = h('div', { class: 'season' });
  if (all.length) {
    for (const p of Object.keys(PHASES)) {
      const n = all.filter((x) => x.phase === p).length;
      if (n) bar.append(h('span', { class: `seg ph-${p}`, style: `flex:${n}` }));
    }
    const first = all[0].start; const last = all[all.length - 1].end;
    const frac = Math.min(1, Math.max(0, daysBetween(first, t) / Math.max(1, daysBetween(first, last))));
    bar.append(h('span', { class: 'season-mark', style: `left:${(frac * 100).toFixed(1)}%` }));
  }
  return h('header', { class: 'hero' }, mountain,
    h('div', { class: 'hero-in' },
      h('div', { class: 'hero-kicker' }, s.eventName || 'Kitzbüheler Radmarathon'),
      h('div', { class: 'hero-row' },
        h('div', { class: 'hero-big' }, toEvent >= 0 ? `${toEvent}` : '✓'),
        h('div', { class: 'hero-side' },
          h('div', { class: 'hero-t' }, toEvent >= 0 ? 'dagen te gaan' : 'gereden!'),
          h('div', { class: 'hero-sub' }, '216 km · 4.600 hm · finish op de Horn'))),
      w ? h('div', { class: 'hero-chips' },
        h('span', { class: `pchip ph-${w.phase}` }, PHASES[w.phase].name),
        h('span', { class: 'pchip ghost' }, `week ${w.number}`),
        w.recovery ? h('span', { class: 'pchip ghost' }, 'herstelweek') : null,
        h('span', { class: 'pchip ghost' }, w.kids ? 'kidsweek' : 'vrije week'))
        : h('div', { class: 'hero-sub' }, t < s.planStart ? `Het plan start ${dateFull(s.planStart)}` : ''),
      bar));
}

function tile(label, value, sub, cls = '') {
  return h('div', { class: `tile ${cls}` }, h('div', { class: 'tile-l' }, label), h('div', { class: 'tile-v' }, String(value)), h('div', { class: 'tile-s' }, sub));
}

async function applyProposal(date, proposal, before) {
  const parts = [];
  for (const slot of ['ride', 'gym']) {
    if (!(slot in proposal)) continue;
    const old = before.find((x) => x.slot === slot);
    const neu = proposal[slot] ? make(proposal[slot]).name : 'overgeslagen';
    parts.push(`${old ? old.name : '–'} → ${neu}`);
  }
  const ov = {};
  if ('ride' in proposal) ov.ride = proposal.ride;
  if ('gym' in proposal) ov.gym = proposal.gym;
  await change(date, ov, `${parts.join('; ')}. Reden: ${proposal.reason}.`);
}

async function undoDay(date) {
  delete state.overrides[date];
  delete state.dismissed[date];
  save();
  log('aanpassing', 'Terug naar het oorspronkelijke plan', date);
  render();
  if (api && date >= today()) {
    try { await syncRange(date, 1); toast('Terug naar het plan, ook in je kalender'); } catch (e) { toast(`Kalender lukte niet: ${e.message}`, true); }
  }
}

// ---------------------------------------------------------------- Week

function viewWeekTab() {
  const all = weeks();
  if (!all.length) return card('Week', h('p', {}, 'Geen plan: controleer de datums bij Instellingen.'));
  const t = today();
  if (!viewWeek) viewWeek = (weekFor(all, t) || (t < all[0].start ? all[0] : all[all.length - 1])).start;
  const w = all.find((x) => x.start === viewWeek) || all[0];
  const plan = weekPlan(w);
  const out = [];
  const i = all.indexOf(w);
  out.push(h('div', { class: 'weeknav' },
    h('button', { class: 'btn', disabled: i === 0, onclick: () => { viewWeek = all[i - 1].start; openDay = null; render(); } }, '‹'),
    h('div', { class: 'center' }, h('div', { class: 'strong' }, `Week ${w.number} · ${PHASES[w.phase].name}`),
      h('div', { class: 'muted small' }, `${dateNice(w.start)} – ${dateNice(w.end)} · ${w.kids ? 'kidsweek (binnen)' : 'vrije week'}${w.recovery ? ' · herstelweek' : ''}`)),
    h('button', { class: 'btn', disabled: i === all.length - 1, onclick: () => { viewWeek = all[i + 1].start; openDay = null; render(); } }, '›')));

  let pm = 0; let pl = 0; let dm = 0; let dl = 0;
  for (const day of plan.days) {
    for (const x of materialize(day)) if (x.kind !== 'event') { pm += x.minutes; pl += x.load; }
    for (const a of actsBy[day.date] || []) { dm += (a.moving_time || 0) / 60; dl += a.icu_training_load || 0; }
  }
  out.push(h('div', { class: 'tiles' },
    tile('Gepland', fmtHours(pm), `belasting ${pl}`),
    tile('Gedaan', fmtHours(Math.round(dm)), `belasting ${Math.round(dl)}`),
    tile('Niveau', num(levelFor(w), 2), 'past zich wekelijks aan')));

  if (w.start <= t && t <= w.end) {
    const fixes = suggestFixes(plan.days, actsBy, t, state.handled);
    for (const f of fixes) out.push(fixCard(f));
  }

  const list = h('div', { class: 'days' });
  for (const day of plan.days) {
    const sess = materialize(day);
    const isOpen = openDay === day.date;
    const el = h('div', { class: `day${day.date === t ? ' today' : ''}` },
      h('button', { class: 'day-h', onclick: () => { openDay = isOpen ? null : day.date; render(); } },
        h('span', { class: 'day-d' }, dayShort(day.date), h('small', {}, dateNice(day.date))),
        h('span', { class: 'day-s' }, sess.length ? sess.map((x) => {
          const [st, cls] = statusOf(day.date, x);
          return h('span', { class: 'day-item' }, chip(st === 'gepland' || st === 'vandaag' ? (x.hard ? 'zwaar' : x.kind === 'gym' || x.kind === 'mat' ? 'gym' : 'rustig') : st, st === 'gepland' || st === 'vandaag' ? (x.hard ? 'hard' : '') : cls), x.name);
        }) : h('span', { class: 'muted' }, day.skipped?.length ? 'overgeslagen' : 'rust')),
        h('span', { class: 'day-prof' }, (() => { const r = sess.find((x) => x.blocks); return r ? profileChart(r.blocks, { mini: true }) : null; })())),
      isOpen ? dayPanel(day, sess) : null);
    list.append(el);
  }
  out.push(list);

  out.push(card('Kalender',
    h('p', { class: 'small muted' }, 'Zet de komende 14 dagen in je intervals.icu-kalender. Van daaruit gaan ze naar MyWhoosh en je Garmin. Alleen trainingen die deze app zelf heeft gemaakt worden aangepast of verwijderd.'),
    h('button', { class: 'btn primary', disabled: !api, onclick: syncButton }, 'Zet 14 dagen in de kalender')));
  return out;
}

async function syncButton(e) {
  e.target.disabled = true;
  try {
    const r = await syncRange(today(), 14);
    const text = `Kalender bijgewerkt (${dateNice(r.start)} – ${dateNice(r.end)}): ${r.made} nieuw, ${r.changed} gewijzigd, ${r.removed} verwijderd.`;
    log('kalender', text);
    toast(text);
  } catch (err) {
    toast(err.message, true);
  }
  render();
}

function fixCard(f) {
  const s = make(f.session.spec);
  const title = f.type === 'move' ? `Gemist: ${s.name}` : `Gemist: ${s.name}`;
  const body = f.type === 'move'
    ? `Voorstel: verplaatsen naar ${dateFull(f.to)}. ${f.reason}`
    : `Voorstel: laten vallen. ${f.reason}`;
  return h('section', { class: 'card fix' }, h('h2', {}, title), h('p', {}, body),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', onclick: () => applyFix(f) }, f.type === 'move' ? 'Verplaats' : 'Prima'),
      h('button', { class: 'btn', onclick: () => { state.handled[f.id] = 'genegeerd'; save(); log('gemist', `${s.name} (${dateFull(f.from)}) genegeerd`, f.from); render(); } }, 'Negeer')));
}

async function applyFix(f) {
  const s = make(f.session.spec);
  state.handled[f.id] = f.type === 'move' ? 'verplaatst' : 'vervallen';
  if (f.type === 'move') {
    state.overrides[f.from] = { ...(state.overrides[f.from] || {}), ride: null };
    await change(f.to, { ride: f.spec }, `Gemist op ${dateFull(f.from)}: ${s.name} verplaatst naar ${dateFull(f.to)}. ${f.reason}`, { noteTitle: 'Coach: training verplaatst' });
  } else {
    save();
    log('gemist', `${s.name} (${dateFull(f.from)}) vervalt. ${f.reason}`, f.from);
    render();
  }
}

function dayPanel(day, sess) {
  const t = today();
  const panel = h('div', { class: 'day-p' });
  for (const x of sess) panel.append(sessionRow(day.date, x, { detail: true }));
  if (day.date < t) return panel;
  const ride = day.sessions.find((x) => x.slot === 'ride');
  const gym = day.sessions.find((x) => x.slot === 'gym');
  const btns = h('div', { class: 'row wrap' });
  if (ride && ride.spec.fn !== 'event') {
    btns.append(
      h('button', { class: 'btn', onclick: () => change(day.date, { ride: null }, `${make(ride.spec).name} overgeslagen (geen tijd)`) }, 'Rit overslaan'),
      h('button', { class: 'btn', onclick: () => shorten(day.date, ride.spec) }, 'Minder tijd'),
      h('button', { class: 'btn', onclick: () => change(day.date, { ride: { ...ride.spec, indoor: !ride.spec.indoor } }, `${make(ride.spec).name}: ${ride.spec.indoor ? 'buiten' : 'binnen'} in plaats van ${ride.spec.indoor ? 'binnen' : 'buiten'}`) }, ride.spec.indoor ? 'Toch buiten' : 'Toch binnen'),
      hardFn(ride.spec.fn, ride.spec.phase)
        ? h('button', { class: 'btn', onclick: () => change(day.date, { ride: { ...ride.spec, fn: 'z2', min: Math.min(ride.spec.min || 60, 75) } }, `${make(ride.spec).name} → rustige Z2 (op eigen verzoek)`) }, 'Maak rustig')
        : null,
      moveMenu(day, ride));
  }
  if (gym) btns.append(h('button', { class: 'btn', onclick: () => change(day.date, { gym: null }, `${make(gym.spec).name} overgeslagen`) }, 'Gym overslaan'));
  if (state.overrides[day.date]) btns.append(h('button', { class: 'btn', onclick: () => undoDay(day.date) }, 'Terug naar het plan'));
  panel.append(btns);
  return panel;
}

function shorten(date, spec) {
  const cur = spec.min || 60;
  const val = prompt(`Hoeveel minuten heb je? (nu ${cur})`, String(Math.max(30, cur - 30)));
  const min = parseInt(val, 10);
  if (!min || min < 20) return;
  change(date, { ride: { ...spec, min } }, `${make(spec).name} ingekort naar ${min} minuten`);
}

function moveMenu(day, ride) {
  const t = today();
  const w = weekFor(weeks(), day.date);
  const plan = weekPlan(w);
  const opts = plan.days.filter((d) => d.date >= t && d.date !== day.date && !d.sessions.some((x) => x.slot === 'ride'));
  if (!opts.length) return null;
  const sel = h('select', { class: 'btn', onchange: (e) => {
    const to = e.target.value;
    if (!to) return;
    const target = plan.days.find((d) => d.date === to);
    const isHard = hardFn(ride.spec.fn, ride.spec.phase);
    const neighbors = [addDays(to, -1), addDays(to, 1)].filter((d) => d !== day.date).some((d) => {
      const x = plan.days.find((y) => y.date === d);
      return x?.sessions.some((s2) => s2.slot === 'ride' && hardFn(s2.spec.fn, s2.spec.phase));
    });
    if (isHard && neighbors && !confirm('Dan heb je twee zware dagen achter elkaar. Toch verplaatsen?')) { render(); return; }
    state.overrides[day.date] = { ...(state.overrides[day.date] || {}), ride: null };
    const name = make(ride.spec).name;
    change(to, { ride: { ...ride.spec, indoor: target.indoor } }, `${name} verplaatst van ${dateFull(day.date)} naar ${dateFull(to)}`, { noteTitle: 'Coach: training verplaatst' })
      .then(() => api && day.date >= t && syncRange(day.date, 1).catch(() => {}));
  } }, h('option', { value: '' }, 'Verplaats naar…'), opts.map((d) => h('option', { value: d.date }, dateFull(d.date))));
  return sel;
}

// ---------------------------------------------------------------- Plan

function viewPlan() {
  const all = weeks();
  const t = today();
  const out = [];
  const s = state.settings;
  out.push(card(`Naar ${s.eventName}`,
    h('p', {}, `${all.length} weken, van ${dateFull(s.planStart)} tot ${dateFull(s.eventDate)}.`),
    h('div', { class: 'phasebar' }, Object.keys(PHASES).map((p) => {
      const n = all.filter((w) => w.phase === p).length;
      return n ? h('div', { class: `ph ph-${p}`, style: `flex:${n}` }, PHASES[p].name) : null;
    })),
    h('dl', { class: 'phases' }, Object.entries(PHASES).map(([k, v]) => [h('dt', {}, v.name), h('dd', {}, v.goal)]))));
  const list = h('div', { class: 'weeks' });
  for (const w of all) {
    let min = 0;
    for (const day of weekPlan(w).days) for (const x of materialize(day)) if (x.kind !== 'event') min += x.minutes;
    const cur = w.start <= t && t <= w.end;
    list.append(h('button', { class: `wk ph-${w.phase}-b${cur ? ' cur' : ''}${w.end < t ? ' past' : ''}`, onclick: () => { viewWeek = w.start; openDay = null; tab = 'week'; render(); } },
      h('span', { class: 'wk-n' }, String(w.number)),
      h('span', { class: 'wk-d' }, dateNice(w.start)),
      h('span', { class: 'wk-p' }, PHASES[w.phase].name, w.recovery ? ' · herstel' : ''),
      h('span', { class: 'wk-k' }, w.kids ? 'kids' : 'vrij'),
      h('span', { class: 'wk-h' }, fmtHours(min))));
  }
  out.push(card('Alle weken', h('p', { class: 'muted small' }, 'Tik op een week om hem te openen.'), list));
  return out;
}

// ---------------------------------------------------------------- Voortgang

function viewProgress() {
  const t = today();
  const out = [];
  const days = [...Array(90)].map((_, i) => addDays(t, i - 89));
  const lab = days.map((d) => (d.endsWith('-01') || d.endsWith('-15') ? dateNice(d) : ''));
  const ctl = days.map((d) => wellBy[d]?.ctl ?? null);
  const atl = days.map((d) => wellBy[d]?.atl ?? null);
  const tsb = days.map((d, i) => (ctl[i] != null && atl[i] != null ? ctl[i] - atl[i] : null));
  out.push(card('Fitheid en vermoeidheid (90 dagen)',
    lineChart([{ name: 'fitheid', color: '#3b9cff', values: ctl, width: 2.5 }, { name: 'vermoeidheid', color: '#ff4d8d', values: atl, width: 1.5 }, { name: 'vorm', color: '#f5c542', values: tsb, width: 1.5 }], { labels: lab, zeroLine: true })));

  const all = weeks();
  const wk = all.filter((w) => w.start <= t).slice(-12);
  const items = wk.map((w) => {
    let plan = 0; let done = 0;
    for (const day of weekPlan(w).days) {
      for (const x of materialize(day)) if (x.kind !== 'event') plan += x.minutes;
      for (const a of actsBy[day.date] || []) done += (a.moving_time || 0) / 60;
    }
    return { label: `w${w.number}`, plan: plan / 60, done: done / 60 };
  });
  if (items.length) out.push(card('Uren per week', barChart(items, { unit: 'u' })));

  const f = ftp();
  const wt = latestWell('weight');
  const weight = wt?.value || state.settings.weight;
  out.push(h('div', { class: 'tiles' },
    tile('FTP', `${f} W`, ftpFromAthlete(data.athlete) ? 'uit intervals.icu' : 'uit instellingen'),
    tile('Gewicht', `${num(weight, 1)} kg`, wt ? dateNice(wt.date) : 'uit instellingen'),
    tile('W/kg', num(f / weight, 2), 'Horn: hoe hoger hoe beter')));

  const wts = days.map((d) => wellBy[d]?.weight ?? null);
  if (wts.some((x) => x != null)) out.push(card('Gewicht', lineChart([{ name: 'kg', color: '#2fd27a', values: wts }], { labels: lab })));

  const rugDays = [...Array(42)].map((_, i) => addDays(weekStart(t), i - 35));
  const rug = rugDays.map((d) => state.checkins[d]?.rug ?? null);
  const counts = { goed: 0, matig: 0, slecht: 0 };
  rug.forEach((x) => { const k = rugKey(x); if (k) counts[k]++; });
  out.push(card('Je rug (6 weken)', rug.some((x) => x != null)
    ? [h('div', { class: 'rugcal' },
      dayNames.map((dn) => h('span', { class: 'rugcal-h' }, dn.slice(0, 2))),
      rugDays.map((d, i) => { const k = rugKey(rug[i]); return h('span', { class: `rugcell${k ? ` rug-${k}` : ''}${d === t ? ' now' : ''}`, title: `${dateFull(d)}: ${k ? RUG[k].label : 'niet ingevuld'}` }); })),
    h('div', { class: 'legend' }, Object.entries(RUG).map(([k, r]) => h('span', {}, h('i', { class: `rug-${k}` }), `${r.label} `, h('b', {}, String(counts[k])))))]
    : h('p', { class: 'muted' }, 'Geef elke dag op Vandaag aan hoe je rug is.')));

  const reviews = all.filter((w) => state.reviewed[w.start] && !state.reviewed[w.start].skipped).slice(-8).reverse();
  out.push(card('Terugblik per week', reviews.length ? h('ul', { class: 'loglist' }, reviews.map((w) => {
    const r = state.reviewed[w.start];
    return h('li', {}, h('b', {}, `Week ${w.number}: `), `${r.compliance == null ? '–' : `${Math.round(r.compliance * 100)}%`} gereden, niveau → ${num(r.newLevel, 2)}. `, h('span', { class: 'muted' }, r.reasons.join('. ')));
  })) : h('p', { class: 'muted' }, 'Na de eerste week verschijnt hier de terugblik.')));
  return out;
}

// ---------------------------------------------------------------- Logboek

function viewLog() {
  const out = [];
  out.push(card('Logboek',
    h('p', { class: 'small muted' }, 'Alles wat de app besluit of wat jij aanpast, met de reden. Aanpassingen staan ook als notitie in je intervals.icu-kalender.'),
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn', onclick: exportData }, 'Exporteer alles (JSON)'),
      h('label', { class: 'btn' }, 'Importeer', h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: importData })))));
  const entries = state.log.filter((e) => !!e.demo === !!state.demo);
  out.push(card(null, entries.length ? h('ul', { class: 'loglist' }, entries.map((e) => h('li', {},
    h('div', { class: 'muted small' }, `${dateFull(e.date)} · ${e.type}`), h('div', {}, e.text)))) : h('p', { class: 'muted' }, 'Nog niets gebeurd.')));
  return out;
}

function exportData() {
  const { apiKey, ...rest } = state;
  const blob = new Blob([JSON.stringify(rest, null, 2)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `kitzbuhel-coach-${localToday()}.json` });
  document.body.append(a); a.click(); a.remove();
}

function importData(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  file.text().then((txt) => {
    const obj = JSON.parse(txt);
    if (!confirm('Je huidige gegevens in deze app worden vervangen. Doorgaan?')) return;
    state = { ...freshState(), ...obj, apiKey: state.apiKey };
    save(); cache.key = ''; log('systeem', 'Gegevens geïmporteerd'); loadData();
  }).catch((err) => toast(`Importeren mislukt: ${err.message}`, true));
}

// ---------------------------------------------------------------- Instellingen

function viewSettings() {
  const s = state.settings;
  const out = [];
  const field = (label, input, hint) => h('label', { class: 'field' }, h('span', {}, label), input, hint ? h('small', { class: 'muted' }, hint) : null);
  const keyIn = h('input', { type: 'password', value: state.apiKey, autocomplete: 'off', placeholder: 'API-sleutel' });
  const athIn = h('input', { value: s.athleteId, inputmode: 'text' });
  out.push(card('Koppeling met intervals.icu',
    field('API-sleutel', keyIn, 'intervals.icu → Settings → Developer Settings. Blijft alleen op dit apparaat.'),
    field('Athlete-id', athIn, '0 = het account van de sleutel'),
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn primary', onclick: () => {
        state.apiKey = keyIn.value.trim(); state.settings.athleteId = athIn.value.trim() || '0';
        state.demo = !state.apiKey; save(); log('systeem', state.demo ? 'Demo-modus' : 'Gekoppeld met intervals.icu'); loadData(); toast('Opgeslagen');
      } }, 'Opslaan en koppelen'),
      h('button', { class: 'btn', onclick: () => { state.demo = !state.demo; save(); loadData(); } }, state.demo ? 'Demo uit' : 'Demo aan'))));

  const inp = (key, type = 'text') => h('input', { type, value: String(s[key] ?? ''), onchange: (e) => { s[key] = type === 'number' ? Number(e.target.value) : e.target.value; changed(); } });
  const changed = () => { save(); cache.key = ''; log('instellingen', 'Instellingen gewijzigd'); render(); };
  out.push(card('Doel',
    field('Naam', inp('eventName')),
    field('Datum van de tocht', inp('eventDate', 'date'), 'De datum voor 2027 is nog niet bekend; zet hem goed zodra hij er is.'),
    field('Start van het plan', inp('planStart', 'date')),
    field('FTP (als intervals.icu er geen heeft)', inp('ftp', 'number')),
    field('Gewicht in kg (als intervals.icu er geen heeft)', inp('weight', 'number'))));

  const kidsSel = h('select', { onchange: (e) => { s.kidsMode = e.target.value; changed(); } },
    [['alternate', 'Om de week'], ['always', 'Altijd kidsweek'], ['never', 'Nooit']].map(([v, l]) => h('option', { value: v, selected: s.kidsMode === v }, l)));
  const grid = (type, label) => h('div', { class: 'availrow' }, h('div', { class: 'small strong' }, label),
    h('div', { class: 'avail' }, dayNames.map((dn, i) => h('label', {}, h('small', {}, dn), h('input', {
      type: 'number', min: 0, step: 15, value: String(s.avail[type][i]), inputmode: 'numeric',
      onchange: (e) => { s.avail[type][i] = Math.max(0, Number(e.target.value) || 0); changed(); },
    })))));
  out.push(card('Week en tijd',
    field('Kidsweken', kidsSel),
    field('Een maandag waarop een kidsweek begint', inp('kidsAnchor', 'date')),
    grid('kids', 'Kidsweek: minuten per dag (binnen)'),
    grid('free', 'Vrije week: minuten per dag'),
    h('div', { class: 'field' }, h('span', {}, 'Gymdagen'), h('div', { class: 'row wrap' }, dayNames.map((dn, i) => h('label', { class: 'check' }, h('input', {
      type: 'checkbox', checked: s.gymDays.includes(i),
      onchange: (e) => { s.gymDays = e.target.checked ? [...s.gymDays, i].sort() : s.gymDays.filter((x) => x !== i); changed(); },
    }), dn))))));

  if (state.demo) {
    out.push(card('Demo', field('Doe alsof het vandaag is', h('input', { type: 'date', value: state.demoToday, onchange: (e) => { state.demoToday = e.target.value; save(); loadData(); } }))));
  }

  out.push(card('Rugregels van de coach',
    h('ul', { class: 'small' },
      h('li', {}, 'Nooit twee zware dagen achter elkaar.'),
      h('li', {}, 'Rug matig: geen intervallen, alleen rustige Z2. De gym wordt de mat.'),
      h('li', {}, 'Rug slecht: geen rit, hooguit de mat.'),
      h('li', {}, 'HRV 15% onder je gemiddelde, kort geslapen of erg vermoeid: rustiger aan. Twee van die signalen: herstel.'),
      h('li', {}, 'Uitstraling, krachtverlies of een doof gevoel in het zadelgebied: niet trainen en hulp zoeken.'),
      h('li', {}, 'Gym nooit op de dag vóór een zware training of een lange rit.'),
      h('li', {}, 'Klimmen zittend op een licht verzet, neutrale onderrug.'),
      h('li', {}, 'Elke week: reed je minder dan gepland of was je rug onrustig, dan wordt de volgende week lichter. Ging alles goed, dan iets zwaarder.'))));

  out.push(card('Opnieuw beginnen',
    h('p', { class: 'small muted' }, 'Wist alle aanpassingen, check-ins en het logboek op dit apparaat. Je kalender in intervals.icu blijft staan.'),
    h('button', { class: 'btn danger', onclick: () => {
      if (!confirm('Alles in deze app wissen? Dit kan niet ongedaan worden gemaakt.')) return;
      const key = state.apiKey; state = freshState(); state.apiKey = key; state.demo = !key; save(); cache.key = ''; loadData();
    } }, 'Alles wissen')));
  out.push(h('p', { class: 'muted small center' }, data.loadedAt ? `Bijgewerkt ${data.loadedAt.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}` : ''));
  return out;
}

const VIEWS = { vandaag: viewToday, week: viewWeekTab, plan: viewPlan, voortgang: viewProgress, logboek: viewLog, instellingen: viewSettings };

$nav.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  tab = b.dataset.tab;
  if (tab === 'week') openDay = null;
  render();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && data.loadedAt && Date.now() - data.loadedAt > 10 * 60e3) loadData();
});

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// Voor de tests en om te debuggen.
window.kbm = { get state() { return state; }, weeks, weekPlan, dayPlan, materialize, syncRange, loadData };

loadData();
