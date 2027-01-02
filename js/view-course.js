// De tochtkaart: hoe laat je waar bent, je tempo en wat je eet.
// Wat de schermen delen (je plan, je gegevens, tekenen en opslaan), staat in app.js.
import { roughly } from './coach.js';
import { courseFor } from './courses.js';
import { dateNice, dayLong, daysBetween } from './dates.js';
import { LEVELS, altAt, calibrate, climbTable, climbTime, clock, dayPlan as eventPlan, food, gains, hornShare, mins, minutesAt, profile as courseProfile } from './dayplan.js';
import { midGoals } from './engine.js';
import { follow } from './mountain.js';
import { h, num, s as svgEl, zoneOf } from './ui.js';
import { fmtHours, hrBand } from './workouts.js';
import {
  FEEL, cap, card, data, easyFeel, feelText, ftp, hasLink, kmText, lthr, render, roving, runGoal, save, setTab, state, tab, timeSecs, toast, today,
  unit, weightNow,
} from './app.js';
import { modal, sField, setSetPage, settingsChanged } from './view-settings.js';
import { climbs, mainGoal, meter, midShort, openLink } from './view-today.js';

let refreshDay = null; // de open tochtkaart, die rekent dan meteen opnieuw

// ---------------------------------------------------------------- Tochtkaart
// Voor tochten waarvan Bergop het parcours kent (js/courses.js): hoe laat je waar bent, of je de
// tijdslimieten haalt, je tempo en wat je eet. Eigen keuzes (start en stops) staan in settings.day.

const dayWeight = () => weightNow()?.value || null;
const toBody = () => { setTab('instellingen'); setSetPage('body'); render(); scrollTo(0, 0);
  // De pagina is lang: spring naar wat er nog mist, anders naar gewicht.
  const want = ftp() ? 'Gewicht in kg' : 'FTP in watt';
  [...document.querySelectorAll('main .field')].find((x) => x.textContent.includes(want))?.scrollIntoView({ block: 'center' });
};
// Lang geen meting uit intervals.icu: houden of een nieuw gewicht invullen. Allebei tellen ze als vandaag
// ingevuld, dus de melding is dan weg tot er weer een nieuwe meting komt.
const keepWeight = (w) => { state.settings.weight = w.value; state.settings.weightAt = today(); settingsChanged(); toast(`Je gewicht blijft ${num(w.value, 1)} kg`); };
const oldWeightNote = () => {
  const w = weightNow();
  if (!w?.old) return null;
  return h('div', { class: 'day-v warn' }, h('b', {}, 'Klopt je gewicht nog?'), `Je laatste meting in intervals.icu is ${num(w.value, 1)} kg, van ${dateNice(w.date)}.`,
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn', onclick: () => keepWeight(w) }, `${num(w.value, 1)} kg houden`),
      h('button', { type: 'button', class: 'btn', onclick: toBody }, 'Nieuw gewicht')));
};
function dayGoals(t) {
  const s = state.settings;
  const short = (name) => (/^amstel gold race/i.test(name || '') ? 'Amstel' : midShort(name));
  const main = !runGoal() && s.eventDate ? [{ name: s.eventName, short: mainGoal().short, date: s.eventDate, km: s.eventKm }] : [];
  const mids = midGoals(s).filter((g) => g.sport === 'Ride').map((g) => ({ ...g, short: short(g.name) }));
  return [...mids, ...main].filter((g) => g.date >= t).map((g) => ({ ...g, course: courseFor(g.short, g.km) }))
    .filter((g) => g.course).sort((a, b) => (a.date < b.date ? -1 : 1));
}
// Zonder FTP rekent de tochtkaart met het niveau dat je zelf koos. Je FTP zelf blijft leeg tot je hem weet.
const DAY_LEVELS = [[2, 'Rustig', 'Vooral uitrijden en genieten'], [2.5, 'Gemiddeld', 'Je klimt in een gelijkmatig tempo'], [3, 'Vlot', 'Je haalt bergop vaker in dan je wordt ingehaald'], [3.5, 'Snel', 'Je rijdt voorin mee']];
// intervals.icu schat je FTP zelf uit je ritten. Voor de tochtkaart is dat goed genoeg als je geen eigen FTP invulde.
const icuGuess = () => { let at = ''; let v = null; for (const w of data.wellness) { const e = (w.sportInfo || []).find((x) => x.type === 'Ride')?.eftp; if (e > 60 && w.id > at) { at = w.id; v = Math.round(e); } } return v; };
const dayFtp = () => ftp() || icuGuess() || (state.settings.dayLvl && dayWeight() ? Math.round(state.settings.dayLvl * dayWeight()) : null);
function dayOpts(course) {
  const own = state.settings.day?.[course.short] || {};
  const f = dayFtp(); const kg = dayWeight();
  const cal = calibrate(data.acts, { ftp: f, kg });
  const last = course.short === 'Kitzbühel' ? Object.keys(state.hornTimes || {}).sort().pop() : null;
  const chosen = !!(course.lastStart && own.start && mins(own.start) >= mins(course.start) && mins(own.start) <= mins(course.lastStart));
  const o = { ftp: f, kg, factor: cal.factor, stop: own.stop ?? course.stop, start: chosen ? own.start : course.start };
  if (last) o.finalShare = hornShare(timeSecs(state.hornTimes[last]), { ftp: f, kg });
  // startKnown: pas met een gekozen (of vaste) start weet je hoe laat je ergens bent. Anders: hoe lang onderweg.
  return { o, cal, horn: !!last, startKnown: chosen || !course.lastStart };
}
const span = (p) => `${clock(Math.floor(p.early / 5) * 5)}–${clock(Math.ceil(p.late / 5) * 5)}`;
const minWord = (n) => `${n} ${n === 1 ? 'minuut' : 'minuten'}`;

function dayVerdict(plan) {
  if (!plan.state) return null;
  const p = plan.tight; const left = Math.round(p.left);
  if (plan.state === 'ruim') return ['ok', 'Je haalt alle tijdslimieten', `Het krapst is het bij ${p.name}: daar heb je ongeveer ${minWord(left)} over, ${Math.floor(p.leftLate) >= 1 ? `op een mindere dag ${Math.floor(p.leftLate)}` : 'op een mindere dag haal je het net'}.`];
  if (plan.state === 'krap') return ['warn', 'Het wordt krap', `Bij ${p.name} heb je ongeveer ${minWord(left)} over. Op een mindere dag ben je daar te laat.`];
  const first = plan.points.find((x) => x.state === 'laat');
  return ['bad', 'Nog te laat voor de tijdslimieten', `Met je FTP van nu ben je bij ${first.name} ongeveer ${minWord(Math.max(1, Math.round(-first.left)))} te laat.`];
}

function dayCard(g, t) {
  const c = g.course;
  const n = daysBetween(t, g.date);
  const title = `Tochtkaart ${g.short}, ${kmText(g.km)} km`;
  if (!dayFtp() || !dayWeight()) {
    return card(title, h('p', {}, `Zie hoe lang je onderweg bent, met je tempo en de klimmen. ${ftp() || icuGuess() ? 'Daarvoor is alleen je gewicht nog nodig.' : 'Je FTP hoef je niet te weten.'}`),
      h('button', { type: 'button', class: 'btn', onclick: () => openCourse(g) }, 'Maak je tochtkaart'));
  }
  const { o } = dayOpts(c);
  const plan = eventPlan(c, o);
  const v = dayVerdict(plan);
  return h('section', { class: 'sec daycard' }, h('h2', {}, title),
    v ? h('p', { class: `day-v ${v[0]}` }, h('b', {}, v[1]), v[2]) : null,
    h('p', { class: v ? 'hint' : '' }, `Je bent ${roughly(plan.total.mid)} onderweg, met je stops erbij. ${n > 21 ? ftp() ? 'Dit beweegt mee met je FTP en je gewicht.' : 'Vul je je FTP in, dan klopt dit nog beter.' : ''}`),
    n ? oldWeightNote() : null, // op de dag zelf vraagt de app niets meer
    h('button', { class: 'btn', onclick: () => dayDialog(g) }, 'Bekijk je tochtkaart'));
}

// Vanaf je doel op Vandaag. Zonder FTP of gewicht valt er niets te rekenen: dan eerst invullen.
// Een klein venster met één vraag: eerst wat het betekent, dan pas doen.
// stay: niets doen is het advies, dan is dat de gele knop.
function askSheet(title, text, yes, fn, no = 'Niets veranderen', stay = false) {
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'as-t' }, h('h2', { id: 'as-t', tabindex: '-1' }, title), h('p', {}, text),
    h('form', { method: 'dialog', class: 'row' }, ...((a, b) => (stay ? [b, a] : [a, b]))(h('button', { class: `btn${stay ? ' primary' : ''}`, value: 'nee' }, no), h('button', { class: `btn${stay ? '' : ' primary'}`, value: 'ja' }, yes)))); // geel staat altijd rechts
  d.addEventListener('close', () => { d.remove(); if (d.returnValue === 'ja') fn(); });
  d.addEventListener('click', (e) => { if (e.target === d) d.close('nee'); });
  document.body.append(d); modal(d); d.querySelector('h2').focus();
}
function openCourse(g) {
  if (dayFtp() && dayWeight()) { dayDialog(g); return; }
  guessSheet(g);
}
// Wat nog mist, vul je in het venster zelf in. Daarna gaat je tochtkaart meteen open.
function guessSheet(g) {
  const s = state.settings; const needKg = !dayWeight(); const needF = !ftp() && !icuGuess(); let lvl = s.dayLvl || null;
  const kg = h('input', { type: 'number', inputmode: 'decimal', min: 35, max: 200, step: 'any', placeholder: 'Bijvoorbeeld 80' });
  const watt = h('input', { type: 'number', inputmode: 'numeric', min: 60, max: 600, placeholder: 'Mag leeg blijven' });
  const say = h('p', { class: 'miss-t', role: 'alert', hidden: true }); const sayKg = h('p', { class: 'miss-t', role: 'alert', hidden: true });
  const opts = DAY_LEVELS.map(([v, name, text]) => h('button', { type: 'button', class: `who${lvl === v ? ' on' : ''}`, role: 'radio', 'aria-checked': String(lvl === v),
    onclick: () => { lvl = v; opts.forEach((b, i) => { const on = DAY_LEVELS[i][0] === v; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); roving(d); } },
  h('b', { class: 'who-t' }, name), h('span', { class: 'who-s' }, text)));
  const d = h('dialog', { class: 'sheet guess', 'aria-labelledby': 'gs-t' }, h('h2', { id: 'gs-t', tabindex: '-1' }, `Tochtkaart ${g.short}`),
    h('p', {}, 'Hier zie je straks hoe lang je onderweg bent, met je tempo, de klimmen en wat je eet.'),
    hasLink() || state.demo ? null : h('p', { class: 'hint' }, 'Je gewicht en FTP kan Bergop ook uit intervals.icu halen. ', h('button', { type: 'button', class: 'linkbtn', onclick: () => { d.close(); openLink(); } }, 'Koppel intervals.icu')),
    hasLink() && !state.demo && data.loadedAt ? h('p', { class: 'hint' }, `${needKg && needF ? 'Je gewicht en FTP staan' : needKg ? 'Je gewicht staat' : 'Je FTP staat'} niet in intervals.icu. Vul het hier een keer in.`) : null,
    needKg ? sField('Je gewicht in kg', kg, 'Ongeveer is goed genoeg.') : null, needKg ? sayKg : null,
    needF ? h('div', { class: 'field' }, h('span', { id: 'lvl-q' }, 'Hoe rijd je bergop?'), h('div', { class: 'whos', role: 'radiogroup', 'aria-labelledby': 'lvl-q' }, opts)) : null,
    needF ? sField('Of je FTP in watt, als je die weet', watt) : null, say,
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, 'Later'), h('button', { type: 'button', class: 'btn primary', onclick: () => {
      const k = Number(kg.value); const w = Number(watt.value);
      const noKg = needKg && !(k >= 35 && k <= 200);
      sayKg.textContent = noKg ? 'Vul je gewicht in kilo\'s in.' : ''; sayKg.hidden = !noKg; if (noKg) { say.hidden = true; kg.focus(); return; }
      const bad = needF && watt.value && !(w >= 60 && w <= 600) ? 'Kijk je FTP nog even na.' : needF && !lvl && !w ? 'Kies hoe je bergop rijdt.' : '';
      say.textContent = bad; say.hidden = !bad; if (bad) { (watt.value ? watt : opts[0])?.focus(); return; }
      if (needKg) { s.weight = k; s.weightAt = today(); }
      if (needF && w) s.ftp = w; else if (needF) s.dayLvl = lvl;
      d.close(); settingsChanged(); dayDialog(g);
    } }, 'Maak je tochtkaart')));
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d); modal(d); roving(d); d.querySelector('h2').focus();
}

// Het hoogteprofiel van de route, met de klimmen in kleur.
// strip: alleen het silhouet met de klimmen in geel, als beeld op de knop naar je tochtkaart.
function courseChart(c, strip = false) {
  const P = courseProfile(c); const W = 340; const H = strip ? 56 : 104; const base = strip ? 56 : 88;
  const L = P[P.length - 1][0]; const hi = Math.max(...P.map((p) => p[1])); const lo = Math.min(...P.map((p) => p[1]));
  const x = (km) => (km / L) * W; const y = (m) => base - 8 - ((m - lo) / Math.max(1, hi - lo)) * (base - 22);
  const area = (list) => `M${x(list[0][0]).toFixed(1)} ${base}${list.map((p) => `L${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join('')}L${x(list[list.length - 1][0]).toFixed(1)} ${base}Z`;
  const climbs = c.pts.map((p) => [p[2], p[4]?.climb || (p[0] === 'k' ? p[3] : null)]).filter((p) => p[1]);
  const step = L > 150 ? 50 : 25; const marks = []; if (strip) return svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'course strip', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
    svgEl('path', { class: 'course-a', d: area(P) }), ...climbs.map(([a, b]) => svgEl('path', { class: 'course-k', d: area([[a, altAt(P, a)], ...P.filter((p) => p[0] > a && p[0] < b), [b, altAt(P, b)]]) })));
  for (let k = step; k < L - step / 3; k += step) marks.push(k);
  return svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'course', role: 'img', 'aria-label': `Hoogteprofiel: ${kmText(c.km)} km en ${kmText(c.hm)} hoogtemeters, ${climbs.length} klimmen, hoogste punt ${Math.round(hi)} meter.` },
    svgEl('path', { class: 'course-a', d: area(P) }),
    ...climbs.map(([a, b]) => svgEl('path', { class: 'course-k', d: area([[a, altAt(P, a)], ...P.filter((p) => p[0] > a && p[0] < b), [b, altAt(P, b)]]) })),
    ...marks.map((k) => svgEl('text', { class: 'axis', x: x(k), y: H - 3, 'text-anchor': 'middle' }, `${k} km`)));
}

// Het parcours waar je met je vinger overheen gaat: waar je bent, hoe laat, hoe hoog, en hoeveel je dan gegeten hebt.
function rideMap(c, o, eat, startKnown) {
  const P = courseProfile(c); const L = P[P.length - 1][0]; const big = innerWidth >= 1000; const W = big ? 760 : 362; const H = big ? 176 : 158; const base = H - 20;
  const hi = Math.max(...P.map((p) => p[1])); const lo = Math.min(...P.map((p) => p[1])); const x = (km) => (km / L) * W; const y = (m) => base - 10 - ((m - lo) / Math.max(1, hi - lo)) * (base - 30);
  const kms = [...Array(Math.floor(L * 2) + 1)].map((_, i) => i / 2); if (kms[kms.length - 1] < L) kms.push(L); const mins0 = minutesAt(c, o, kms); // elke halve kilometer
  const list = c.pts.map(([kind, name, km, top, q = {}]) => ({ kind, name: name === 'Voet van de Horn' ? 'Kitzbüheler Horn' : name, km, end: q.climb || (kind === 'k' ? top : null) })); const climbs = list.filter((p) => p.end);
  const part = (a, b) => { const q = [[a, altAt(P, a)], ...P.filter((p) => p[0] > a && p[0] < b), [b, altAt(P, b)]]; return `M${x(a).toFixed(1)} ${base}${q.map((p) => `L${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join('')}L${x(b).toFixed(1)} ${base}Z`; };
  const bars = climbs.map((p) => svgEl('path', { class: 'course-k', d: part(p.km, p.end) }));
  const stem = svgEl('line', { class: 'rm-stem', y2: base }); const me = svgEl('path', { class: 'mtn-me', d: 'M0 -9L9 0L0 9L-9 0Z' }); const step = L > 150 ? 50 : 25; const marks = []; for (let k = step; k < L - step / 3; k += step) marks.push(k);
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'course ride-c', role: 'img', 'aria-label': `Hoogteprofiel: ${kmText(c.km)} km en ${kmText(c.hm)} hoogtemeters, ${climbs.length} klimmen, hoogste punt ${Math.round(hi)} meter.` },
    svgEl('path', { class: 'course-a', d: part(0, L) }), ...bars, ...marks.map((k) => svgEl('text', { class: 'axis', x: x(k), y: H - 3, 'text-anchor': 'middle' }, `${k} km`)), stem, me);
  const where = h('b', {}); const what = h('span', {}); const vals = [0, 1, 2].map(() => h('b', { class: 'f3-v' }));
  const about = (km) => {
    const up = climbs.find((p) => km >= p.km && km <= p.end); if (up) { const rest = Math.round((up.end - km) * 10) / 10; const grade = (altAt(P, up.end) - altAt(P, up.km)) / (up.end - up.km) / 10; return `${up.name}, ${rest ? `nog ${num(rest, 1)} km klimmen` : 'boven'}, gemiddeld ${num(grade, 1)}%`; }
    const post = list.find((p) => p.kind === 'p' && Math.abs(p.km - km) <= 0.5); if (post) return `${post.name}, eten en drinken`;
    const next = climbs.find((p) => p.km > km); return next ? `Over ${num(Math.round((next.km - km) * 10) / 10, 1)} km: ${next.name}` : L - km < 0.3 ? 'Je bent er!' : `Nog ${num(Math.round((L - km) * 10) / 10, 1)} km tot de finish`;
  };
  const facts = (i) => { const km = kms[i]; const m = Math.round(mins0[i] / 5) * 5; const gram = Math.round((((eat.goal[0] + eat.goal[1]) / 2) * mins0[i]) / 60 / 10) * 10; return [startKnown ? clock(Math.round((mins(o.start) + mins0[i]) / 5) * 5) : fmtHours(m), `${Math.round(altAt(P, km))} m`, `${gram} gram`]; };
  const read = (i) => {
    if (i < 0) return; rideAt = i; const km = kms[i]; const px = x(km); const py = y(altAt(P, km)); // laat je los, dan blijft hij staan
    where.textContent = `Km ${Math.round(km)}`; what.textContent = about(km); facts(i).forEach((v, k) => { vals[k].replaceChildren(...[unit(v)].flat()); });
    me.setAttribute('transform', `translate(${Math.min(W - 9, Math.max(9, px)).toFixed(1)} ${py.toFixed(1)})`); for (const k of ['x1', 'x2']) stem.setAttribute(k, px); stem.setAttribute('y1', py);
    climbs.forEach((p, k) => bars[k].classList.toggle('at', km >= p.km && km <= p.end));
  };
  // Begin op de zwaarste klim: daar wil je het eerst weten hoe laat je er bent.
  const most = climbs.reduce((a, p) => (!a || altAt(P, p.end) - altAt(P, p.km) > altAt(P, a.end) - altAt(P, a.km) ? p : a), null);
  const from = rideAt != null && rideAt < kms.length ? rideAt : most ? Math.round(most.km * 2) : 0;
  const slide = follow(svg, { read, count: kms.length, now: from, name: 'Loop over het parcours', say: (i) => `Kilometer ${Math.round(kms[i])}, ${about(kms[i])}, ${facts(i).join(', ')}`,
    index: (cx) => { const r = svg.getBoundingClientRect(); return Math.min(kms.length - 1, Math.max(0, Math.round((((cx - r.left) / r.width) * L) * 2))); } });
  read(from);
  return h('div', { class: 'ride-map' }, h('p', { class: 'hint' }, matchMedia('(hover: hover)').matches ? 'Beweeg over het parcours.' : 'Sleep over het parcours.'), h('p', { class: 'rm-say' }, where, what), svg, slide,
    h('div', { class: 'fields' }, [startKnown ? 'Hoe laat' : 'Onderweg', 'Hoogte', 'Koolhydraten'].map((l, i) => h('div', { class: 'f3' }, h('span', { class: 'f3-l' }, l), vals[i]))));
}
let rideAt = null;
function dayDialog(g) {
  const c = g.course; const t = today(); rideAt = null;
  const d = h('dialog', { class: 'sheet daysheet', 'aria-labelledby': 'day-t' });
  const keep = (x) => {
    state.settings.day = { ...state.settings.day, [c.short]: { ...state.settings.day?.[c.short], ...x } };
    save(); fill();
  };
  const row = (p, from) => {
    const since = (m) => fmtHours(Math.max(0, Math.round((m - from) / 5) * 5));
    const small = p.len ? `${num(p.len, 1)} km, ${num(p.grade, 1)}%, max ${p.max}%` : p.kind === 'p' ? 'verzorging' : '';
    return h('tr', { class: `${p.len || p.top ? 'is-climb ' : p.kind === 'p' ? 'is-food ' : ''}dk-${p.kind}${p.state ? ` st-${p.state}` : ''}` },
      h('th', { scope: 'row' }, p.top ? `Top ${p.name}` : p.name, small ? h('small', {}, small) : null, p.len ? h('small', {}, `klimtijd ${climbTime(p.mins)}`) : null),
      h('td', { class: 'num' }, `${p.about ? '± ' : ''}${Math.round(p.km)}`),
      h('td', { class: 'num day-me' }, from == null ? span(p) : since(p.mid)),
      c.buses ? h('td', { class: 'num' }, p.limit ? clock(p.limit) : '') : null);
  };
  // Alles, of alleen de klimmen of de verzorging: dat scheelt zoeken in een lange lijst.
  let show = 'all';
  const showSeg = () => h('div', { class: 'seg3', role: 'radiogroup', 'aria-label': 'Welke punten' }, [['all', 'Alles'], ['climb', 'Klimmen'], ['food', 'Verzorging']].map(([v, l]) => h('button', {
    type: 'button', class: `segb${show === v ? ' on' : ''}`, role: 'radio', 'aria-checked': String(show === v),
    onclick: (e) => { show = v; d.querySelector('#day-points').className = `day-tab only-${v}`; for (const b of e.currentTarget.parentElement.children) { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); } },
  }, h('span', { class: 'segl' }, l))));
  const fill = () => {
    const { o, cal, horn, startKnown } = dayOpts(c);
    const plan = eventPlan(c, o); const v = dayVerdict(plan);
    const help = plan.state && plan.state !== 'ruim' ? gains(c, o) : [];
    const eat = food(plan.total.mid, daysBetween(t, g.date));
    const L = lthr();
    const watts = state.settings.outdoorPower || ftp() || icuGuess(); // zonder vermogensmeter zegt een getal in watt je niets
    const pace = (label, share) => {
      if (!watts) return h('li', { class: 'by-feel' }, h('span', {}, label), h('b', {}, feelText(zoneOf(share * 100).id === 2 ? easyFeel(share * 100) : FEEL[zoneOf(share * 100).id])));
      const [lo, hi] = hrBand(share * 100);
      return h('li', {}, h('span', {}, label), h('b', {}, unit(`${Math.round((o.ftp * share * 0.96) / 5) * 5} tot ${Math.round((o.ftp * share * 1.04) / 5) * 5} W`)),
        L ? h('small', {}, `hartslag ${Math.round((lo * L) / 100)} tot ${Math.round((hi * L) / 100)}`) : null);
    };
    const starts = [];
    if (c.lastStart) for (let m = mins(c.start); m <= mins(c.lastStart); m += 30) starts.push(clock(m));
    const focus = document.activeElement?.id;
    d.replaceChildren(h('div', {},
      h('div', { class: 'day-head' }, h('h2', { id: 'day-t', tabindex: '-1' }, `${g.short}, ${kmText(g.km)} km`),
        h('button', { type: 'button', class: 'day-close', 'aria-label': 'Tochtkaart sluiten', onclick: () => d.close() },
          svgEl('svg', { viewBox: '0 0 24 24', width: 22, height: 22, 'aria-hidden': 'true' }, svgEl('path', { d: 'M6 6l12 12M18 6L6 18', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round' })))),
      h('p', { class: 'day-when' }, `${cap(dayLong(g.date))} ${dateNice(g.date)}${startKnown ? `, start ${o.start}` : ''}`),
      startKnown ? h('p', { class: 'day-fin' }, 'Finish rond ', h('b', {}, clock(Math.round(plan.end.mid / 5) * 5)), h('small', {}, `tussen ${span(plan.end).replace('–', ' en ')}`))
        : h('p', { class: 'day-fin' }, 'Onderweg ', h('b', {}, roughly(plan.total.mid)), h('small', {}, starts.length ? 'Kies je starttijd, dan zie je hoe laat je waar bent.' : '')),
      h('div', { class: 'two day-set' },
        starts.length ? h('label', { class: 'field' }, h('span', {}, 'Je start om'), h('select', { id: 'day-start', onchange: (e) => keep({ start: e.target.value || null }) }, h('option', { value: '', selected: !startKnown }, 'Kies tijd'), starts.map((x) => h('option', { value: x, selected: startKnown && x === o.start }, x)))) : null,
        plan.posts ? h('label', { class: 'field' }, h('span', {}, 'Stop per post'), h('select', { id: 'day-stop', onchange: (e) => keep({ stop: Number(e.target.value) }) }, [0, 3, 5, 8, 10, 15].map((x) => h('option', { value: String(x), selected: x === o.stop }, x ? `${x} minuten` : 'niet stoppen')))) : null),
      rideMap(c, o, eat, startKnown),
      ftp() ? null : icuGuess() ? h('p', { class: 'hint' }, 'Gerekend met de FTP die intervals.icu uit je ritten schat.') : h('p', { class: 'hint' }, `Geschat op hoe je bergop rijdt: ${(DAY_LEVELS.find(([x]) => x === state.settings.dayLvl)?.[1] || '').toLowerCase()}. Met je FTP klopt het beter. `, h('button', { type: 'button', class: 'linkbtn', onclick: () => { state.settings.dayLvl = null; d.close(); guessSheet(g); } }, 'Pas aan')),
      v ? h('p', { class: `day-v ${v[0]}` }, h('b', {}, v[1]), v[2]) : null,
      help.length ? h('div', { class: 'day-help' }, h('p', {}, `Dit scheelt daar het meest:`), h('ul', {}, help.map((x) => h('li', {}, `${x.what}: ongeveer ${minWord(x.min)}`)))) : null,
      h('h3', {}, 'Tempo'),
      h('ul', { class: 'day-pace' }, pace('Vlak', plan.share.flat), pace('Klimmen', plan.share.climb), plan.share.final ? pace('De Horn', plan.share.final) : null),
      h('p', { class: 'hint' }, `Gemiddelden voor de hele dag: begin rustig op het vlakke, bergop mag je in het begin iets harder. ${horn ? 'Het tempo voor de Horn komt uit je laatste Horn-test.' : ''}`),
      h('h3', {}, 'Eten en drinken'),
      h('p', { class: 'eat' }, 'Op de dag zelf: ', h('b', {}, `${eat.goal[0]} tot ${eat.goal[1]} gram`), ` koolhydraten per uur, vanaf het eerste halfuur. Dat is samen zo'n ${[...new Set(eat.total.map((x) => (Math.round(x / 50) * 50).toLocaleString('nl-NL')))].join(' tot ')} gram.`),
      eat.now < eat.goal[1] && daysBetween(t, g.date) > 14 ? h('p', { class: 'eat' }, 'Begin op je lange ritten met ongeveer ', h('b', {}, `${eat.now} gram`), ` per uur en bouw dat rustig op. Zo went je maag eraan.`) : null,
      h('p', { class: 'eat' }, 'Drink ongeveer ', h('b', {}, 'een halve liter'), ' per uur, meer als het warm is. Let ook op je dorst.'),
      h('h3', {}, 'Punten op de route'),
      h('p', { class: 'hint' }, `Bij een klim zie je ${startKnown ? 'hoe laat je onderaan bent' : 'hoe lang je onderweg bent als je onderaan staat'}${plan.points.some((p) => p.top) ? ' (bij "Top" hoe laat je boven bent)' : ''}, de lengte, de gemiddelde helling, de steilste 100 meter en je klimtijd in minuten${plan.points.some((p) => p.about) ? '. Een km met ± is ongeveer' : ''}.`),
      showSeg(),
      h('table', { class: `day-tab only-${show}`, id: 'day-points' },
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Punt'), h('th', { scope: 'col', class: 'num' }, 'Km'), h('th', { scope: 'col', class: 'num' }, startKnown ? 'Jij' : 'Onderweg'), c.buses ? h('th', { scope: 'col', class: 'num' }, 'Limiet') : null)),
        h('tbody', {}, plan.points.map((p) => row(p, startKnown ? null : mins(o.start))))),
      h('details', { class: 'more' }, h('summary', {}, 'Klimtijden per niveau'), h('table', { class: 'day-tab day-lv' },
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'W/kg'), h('th', { scope: 'col', class: 'num' }, `Jij (${num(o.ftp / o.kg, 1)})`), LEVELS.map((w) => h('th', { scope: 'col', class: 'num' }, String(w).replace('.', ','))))),
        h('tbody', {}, climbTable(c, o).map((x) => h('tr', {}, h('th', { scope: 'row' }, x.name === 'Voet van de Horn' ? 'De Horn' : x.name), x.times.map((m, i) => h('td', { class: `num${i ? '' : ' day-me'}` }, climbTime(m))))))),
      h('p', { class: 'hint' }, `Zo snel klim je in het tempo van de hele tocht, bij jouw gewicht. Rijd je één klim voluit, dan ben je sneller. Max is de steilste 100 meter; een kort stukje kan nog steiler zijn${plan.points.some((p) => p.name === 'Keutenberg') ? ', op de Keutenberg even 22%' : ''}.`)),
      c.buses ? [h('h3', {}, 'Als het niet gaat'), h('p', {}, 'Bij elke post kun je in een bus stappen. Vaste bussen terug naar Kitzbühel:'), h('ul', {}, c.buses.map((x) => h('li', {}, x)))] : null,
      h('p', { class: 'hint' }, `${c.src} Het is een berekening zonder wind, ${cal.n >= 3 ? `bijgesteld op ${cal.n} van je eigen lange ritten` : 'nog niet bijgesteld op jouw lange ritten: dat gebeurt vanzelf vanaf drie buitenritten van twee uur'}.`),
      h('form', { method: 'dialog', class: 'row day-btns' },
        h('button', { type: 'button', class: 'btn', onclick: () => print() }, 'Afdrukken'),
        h('button', { class: 'btn primary' }, 'Sluiten'))));
    if (focus) d.querySelector(`#${CSS.escape(focus)}`)?.focus();
  };
  fill(); refreshDay = fill;
  d.addEventListener('close', () => { refreshDay = null; d.remove(); render(); });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d);
  modal(d);
  d.querySelector('h2').focus();
}

export { askSheet, courseChart, dayCard, dayDialog, dayFtp, dayGoals, dayOpts, dayWeight, minWord, openCourse, refreshDay, span, toBody };
