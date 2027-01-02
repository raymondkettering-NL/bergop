// Een training korter, langer, rustiger of feller maken, of ruilen.
// Wat de schermen delen (je plan, je gegevens, tekenen en opslaan), staat in app.js.
import { addDays, dayLong } from './dates.js';
import { mins } from './dayplan.js';
import { RUN_MINS, generateWeek, hardFn, hiitFor, isRunFn, lengthRange, midGoals, runForm, runSpec, sessionDone, suggestRunMin, turned, weekEnough, weekFor } from './engine.js';
import { gateUrl } from './gate.js';
import { fits, rouvyList, sortOf } from './rouvy.js';
import { h, hash } from './ui.js';
import { fmtHours, isSwapped, make, swapSpec } from './workouts.js';
import {
  actsBy, adjustedLvl, calOn, cap, change, dayPlan, handRide, hasLink, inj, inside, levelFor, rugOn, runGoal, showName, state, today, trainsFor,
  weekPlan, weeks, withMin,
} from './app.js';
import { span } from './view-course.js';
import { TRAINER_APPS, modal } from './view-settings.js';
import { busyDay, busySheet } from './view-time.js';
import { freshToday, undoDay } from './view-today.js';

const hurtNow = () => (rugOn(today())?.value ?? 0) >= 4;
const rideOf = (day) => day?.sessions.find((x) => x.slot === 'ride');
const easyWeek = (w) => !!w && (w.recovery || ['taper', 'race'].includes(w.phase));
function lengthOf(day) {
  const { spec } = rideOf(day); const s = state.settings;
  // Loop je ernaast voor een loop als tussendoel, dan telt die afstand.
  const km = runGoal() ? Number(s.eventKm) : midGoals(s).find((m) => m.sport === 'Run' && m.date >= day.date)?.km;
  const calm = hurtNow() || easyWeek(weekFor(weeks(), day.date)) || (day.date === today() && !freshToday);
  return lengthRange(spec, { km: Number(km) || 42.2, calm });
}
function lengthBtn(day) {
  if (!canRun(day) || isSwapped(rideOf(day).spec)) return null;
  const r = lengthOf(day);
  return r ? h('button', { class: 'btn', onclick: () => lengthSheet(day, r) }, r.max > r.len ? 'Korter of langer' : 'Korter') : null;
}
// Is je week nog genoeg als deze training min minuten duurt? Wat je gemist hebt telt niet mee.
function weekLine(day, min) {
  const w = weekFor(weeks(), day.date);
  if (!w || w.phase === 'race' || w.mid || w.after) return '';
  if (easyWeek(w)) return 'Dit is een rustige week, korter mag dus altijd.';
  const sum = (days, of) => days.reduce((n, d) => { const x = rideOf(d); return n + (x && x.spec.fn !== 'event' ? of(d, x) : 0); }, 0);
  const planned = sum(generateWeek(w, state.settings, levelFor(w)).days, (d, x) => make(x.spec).minutes);
  const now = sum(weekPlan(w).days, (d, x) => (d.date === day.date ? min : d.date < today() && !rideDone(d.date, x.spec) ? 0 : make(x.spec).minutes));
  return { meer: 'Je doet deze week meer dan gepland. Prima, als het goed voelt.', genoeg: 'Je week blijft goed op schema.',
    kort: 'Je week wordt wat kort. Eén kortere week kan geen kwaad, volgende week pak je het weer op.' }[weekEnough(planned, now)];
}
function lengthSheet(day, r) {
  const { spec } = rideOf(day); const old = make(spec);
  let min = Math.min(r.max, Math.max(r.min, spec.min));
  const time = h('b', { class: 'step-v', 'aria-live': 'polite' });
  const say = h('p', { class: 'step-s', role: 'status' });
  const step = (n) => () => { min = Math.min(r.max, Math.max(r.min, min + n)); draw(); };
  const less = h('button', { type: 'button', class: 'btn', onclick: step(-10) }, 'Korter');
  const more = h('button', { type: 'button', class: 'btn', onclick: step(10) }, 'Langer');
  const draw = () => {
    time.textContent = fmtHours(min); less.disabled = min <= r.min; more.disabled = min >= r.max;
    say.textContent = [weekLine(day, min), min <= r.min ? 'Dit is het minimum: korter doet deze training te weinig.' : min >= r.max && r.max > r.len ? 'Langer is nu niet verstandig.' : ''].filter(Boolean).join(' ');
  };
  draw();
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'len-t' },
    h('h2', { id: 'len-t', tabindex: '-1' }, r.max > r.len ? 'Korter of langer?' : 'Korter?'),
    h('p', { class: 'muted' }, `${showName(old.name)}. Gepland: ${fmtHours(r.len)}.`),
    h('div', { class: 'stepper' }, less, time, more), say,
    h('form', { method: 'dialog', class: 'row' },
      h('button', { class: 'btn', value: 'nee' }, 'Niets veranderen'), h('button', { class: 'btn primary', value: 'ja' }, 'Pas aan')));
  d.addEventListener('close', () => {
    d.remove();
    if (d.returnValue !== 'ja' || min === spec.min) return;
    // Weer de geplande duur, en verder niets veranderd: dan volgt deze dag gewoon het plan.
    const was = rideOf(generateWeek(weekFor(weeks(), day.date), state.settings, levelFor(weekFor(weeks(), day.date))).days.find((x) => x.date === day.date));
    if (min === r.len && was?.spec.fn === spec.fn && was.spec.min === min && !('gym' in (state.overrides[day.date] || {}))) { undoDay(day.date); return; }
    const { more: _m, was: _w, len: _l, ...rest } = spec;
    change(day.date, { ride: { ...rest, min, ...(min === r.len ? {} : { len: r.len }) } }, `${make({ ...rest, min }).name}: ${min < spec.min ? 'korter' : 'langer'} gemaakt, ${fmtHours(min)} in plaats van ${fmtHours(spec.min)}`);
  }, { once: true });
  d.addEventListener('click', (e) => { if (e.target === d) d.close('nee'); });
  document.body.append(d); modal(d); d.querySelector('h2').focus();
}
// Op de fiets: van zwaar naar rustig, en van een rustige rit naar een HIIT van 35 minuten.
function effortBtn(day) {
  if (!canRun(day)) return null;
  const { spec } = rideOf(day);
  if (isRunFn(spec.fn)) return null;
  if (spec.fn === 'long') return null; // die is al rustig; korter kan met "Korter of langer"
  if (hardFn(spec.fn, spec.phase)) return calmSpec(day, spec) ? h('button', { class: 'btn', onclick: () => calmRide(day, spec) }, 'Maak rustig') : null;
  if (spec.fn !== 'z2' || isSwapped(spec) || hurtNow() || (day.date === today() && !freshToday)) return null;
  return h('button', { class: 'btn', onclick: () => hiitSheet(day, spec) }, 'Maak er korte felle blokken van');
}
// Korter en rustiger zitten achter één knop zodra er meer te kiezen valt. Kan er maar één ding, dan is dat de knop.
function easierBtns(day) {
  const { spec } = rideOf(day); const t = day.date; const run = isRunFn(spec.fn);
  const hard = hardFn(spec.fn, spec.phase);
  const ov = t === today() ? busyDay(t, day) : shortSpec(t, spec) ? { ride: shortSpec(t, spec) } : null;
  const calm = !hard ? null : run ? () => change(t, { ride: runSpec(spec, Math.min(spec.min || 45, 45)) }, `${make(spec).name} → rustige loop (op eigen verzoek)`) : canRun(day) && calmSpec(day, spec) ? () => calmRide(day, spec) : null;
  const r = canRun(day) && !isSwapped(spec) ? lengthOf(day) : null;
  if (!ov?.ride || !(hard || ['long', 'runlong'].includes(spec.fn)))
    return [lengthBtn(day), run && calm ? h('button', { class: 'btn', onclick: calm }, 'Maak rustig') : effortBtn(day)].filter(Boolean);
  const name = isSwapped(spec) ? 'Kort of rustig' : calm ? 'Korter of rustiger' : r?.max > r?.len ? 'Korter of langer' : 'Korter';
  return [h('button', { type: 'button', class: 'btn', onclick: () => busySheet(t, day, ov, null, { title: `${name}?`, more: [
    calm ? ['Alleen rustiger', run ? 'Rustig lopen, zonder tempo.' : `Op praattempo, zonder zware blokken. Duurt ${fmtHours(make(calmSpec(day, spec)).minutes)}.`, calm] : null,
    r ? ['Zelf de duur kiezen', r.max > r.len ? 'Per 10 minuten korter of langer.' : 'Per 10 minuten korter.', () => lengthSheet(day, r)] : null].filter(Boolean) }) }, name)];
}
// Een lange rit blijft even lang en verliest alleen zijn zware stuk. Zit dat er niet in, dan valt er niets rustiger te maken.
function calmSpec(day, spec) {
  const { v: _v, from, more: _m, was: _w, len: _l, ...rest } = spec;
  if (spec.fn === 'long') return make(spec).name === make({ ...rest, phase: 'basis' }).name ? null : { ...rest, phase: 'basis' };
  // Een HIIT is kort: rustig mag de rit weer zo lang zijn als hij was, of als je die dag tijd hebt.
  const min = from || (spec.fn === 'hiit' ? Math.min(75, Math.max(30, day.avail || 45)) : Math.min(75, Math.max(30, Math.floor(make(spec).minutes / 5) * 5))); // nooit langer dan wat er stond
  return { ...rest, fn: 'z2', min };
}
function calmRide(day, spec) {
  const neu = calmSpec(day, spec);
  change(day.date, { ride: neu }, `${make(spec).name} wordt ${make(neu).name}, op eigen verzoek`);
}
function hiitSheet(day, spec) {
  const w = weekFor(weeks(), day.date); const old = make(spec);
  const neu = { ...hiitFor(turned(w, day.date), parseInt(hash(day.date), 36) % 3), min: 35, lvl: adjustedLvl('hiit', spec.lvl ?? 1), phase: spec.phase, indoor: true, from: spec.min };
  const hard = (x) => x && (hardFn(x.spec.fn, x.spec.phase) || x.spec.fn === 'long');
  const near = [-1, 1].map((n) => addDays(day.date, n)).filter((d) => hard(rideOf(dayPlan(d))));
  const heavy = weekPlan(w).days.filter((d) => d.date !== day.date && hard(rideOf(d))).length;
  const why = [
    easyWeek(w) ? (w.recovery ? 'Dit is een rustige week. Juist nu word je sterker van rustig rijden.' : 'Dit is een rustige week, zodat je fris aan de start komt.') : null,
    ...near.map((d) => `${d < today() ? 'Gisteren stond er al' : `${cap(dayLong(d))} staat er al`} een zware of lange training. Een rustige dag ertussen laat je sterker worden.`),
    !near.length && heavy >= 3 ? 'Je hebt deze week al drie zware of lange trainingen. Rustig rijden levert dan meer op.' : null,
  ].filter(Boolean);
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'hiit-t' },
    h('h2', { id: 'hiit-t', tabindex: '-1' }, why.length ? 'Liever rustig deze dag' : 'Kort en fel in plaats van rustig?'),
    h('p', { class: 'muted' }, `${withMin(old)} wordt ${withMin(make(neu))}${inside() ? ', op de trainer' : ''}.`),
    why.length ? why.map((x) => h('p', {}, x)) : h('p', {}, 'Kan prima: je hebt er genoeg rust omheen.'),
    h('form', { method: 'dialog', class: 'row' },
      ...((a, b) => (why.length ? [b, a] : [a, b]))(h('button', { class: `btn${why.length ? ' primary' : ''}`, value: 'nee' }, 'Laat rustig'),
        h('button', { class: `btn${why.length ? '' : ' primary'}`, value: 'ja' }, why.length ? 'Toch korte felle blokken' : 'Maak er korte felle blokken van'))));
  d.addEventListener('close', () => { d.remove(); if (d.returnValue === 'ja') change(day.date, { ride: neu }, `${old.name} wordt ${make(neu).name}, op eigen verzoek`); }, { once: true });
  d.addEventListener('click', (e) => { if (e.target === d) d.close('nee'); });
  document.body.append(d); modal(d); d.querySelector('h2').focus();
}

// Hardlopen in plaats van fietsen: kies 30, 45 of 60 minuten, dan pas verandert er iets.
const rideDone = (date, spec) => sessionDone({ slot: 'ride', spec }, actsBy[date] || []) || handRide(date);
function canRun(day) {
  const ride = day.sessions.find((x) => x.slot === 'ride');
  return !!ride && ride.spec.fn !== 'event' && day.date >= today() && !rideDone(day.date, ride.spec);
}
function runBtn(day) {
  const ride = day.sessions.find((x) => x.slot === 'ride');
  return h('button', { class: 'btn', onclick: () => runSheet(day.date, ride.spec) }, 'Liever lopen');
}
// Wisselen van sport: een rit wordt een loop, een loop een rustige rit.
function swapBtns(day) {
  const { spec } = day.sessions.find((x) => x.slot === 'ride');
  const run = isRunFn(spec.fn);
  const swapped = !runGoal() && state.overrides[day.date]?.ride; // dan staat er "Terug naar het plan"
  return [
    rouvyBtn(day),
    !run ? runBtn(day) : null,
    run && !swapped ? h('button', { class: 'btn', onclick: () => bikeInstead(day, spec) }, 'Liever fietsen') : null,
  ].filter(Boolean);
}
// Ruilen voor een workout uit ROUVY: als vaste app of als extra naast een andere, en alleen als je bent ingelogd.
const hasRouvy = () => inside() && (state.settings.trainerApp === 'rouvy' || !!state.settings.rouvyToo);
const canRouvy = () => hasRouvy() && !state.demo && hasLink() && !!gateUrl();
// Geen ruilknop: zeg dan waarom, anders ga je hem zoeken.
const NO_SWAP = { mix: 'Deze rit hoort bij de aanloop naar je test', prik: 'Deze rit hoort bij de aanloop naar je test', ramptry: 'Dit is de oefenrit voor je test', ramptest: 'Dit is je test',
  horntest: 'Dit is een test', openers: 'Deze rit maakt je benen wakker voor wat komt', long: 'Je lange rit bouwt rustig op naar je doel' };
function rouvyWhy(day) {
  const { spec } = rideOf(day); const why = canRouvy() && canRun(day) && NO_SWAP[spec.fn]; if (!why) return null;
  // Eerst wat wel kan: de training zelf rijd je gewoon in ROUVY.
  const own = !spec.indoor ? '' : calOn() ? 'Deze training kun je gewoon in ROUVY rijden. Hij staat daar op de dag zelf bij Workouts, in de tegel van intervals.icu, als ROUVY bij je kalender mag. ' : 'Deze training kun je gewoon in ROUVY rijden. ';
  return h('p', { class: 'hint' }, `${own}${own ? 'Ruil hem alleen niet voor een standaardworkout van ROUVY' : 'Ruil deze rit liever niet voor een standaardworkout van ROUVY'}: ${why.charAt(0).toLowerCase()}${why.slice(1)}.`);
}
function rouvyBtn(day) {
  const { spec } = rideOf(day);
  if (!canRouvy() || !sortOf(spec)) return null;
  return h('button', { class: 'btn', onclick: () => rouvySheet(day, spec) }, isSwapped(spec) ? 'Andere ROUVY-rit' : 'Ruil voor ROUVY');
}
const ROUVY_FAIL = { leeg: 'Er staat nog geen lijst met ROUVY-ritten klaar.', blocked: 'Dit account heeft geen toegang tot de lijst.', down: 'De lijst ophalen lukte niet. Probeer het straks nog eens.' };
async function rouvySheet(day, spec) {
  const old = make(spec);
  const was = isSwapped(spec) ? spec.ext.was : { sort: sortOf(spec), min: old.minutes, load: old.load };
  let pick = null;
  const list = h('div', { class: 'picks', role: 'status' }, h('p', { class: 'muted' }, 'Ritten ophalen…'));
  const yes = h('button', { class: 'btn primary', value: 'ja', disabled: true }, 'Ruil');
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'rouvy-t' },
    h('h2', { id: 'rouvy-t', tabindex: '-1' }, 'Ruilen voor een ROUVY-rit?'),
    h('p', { class: 'muted' }, `In plaats van ${withMin(old)}, belasting ${old.load}. Je start hem zelf in ROUVY${state.settings.trainerApp !== 'rouvy' && TRAINER_APPS[state.settings.trainerApp] ? `, niet in ${TRAINER_APPS[state.settings.trainerApp]}` : ''}.`),
    list,
    h('form', { method: 'dialog', class: 'row' }, h('button', { class: 'btn', value: 'nee' }, 'Niets veranderen'), yes));
  d.addEventListener('close', () => {
    d.remove();
    if (d.returnValue !== 'ja' || !pick) return;
    const neu = { ...swapSpec(spec, pick, was), ...(spec.wasLong ? { wasLong: true, out: spec.out } : {}) };
    change(day.date, { ride: neu }, `${showName(old.name)} wordt ${make(neu).name}, op eigen verzoek`, { noteTitle: 'Coach: geruild voor ROUVY' });
  });
  d.addEventListener('click', (e) => { if (e.target === d) d.close('nee'); });
  document.body.append(d); modal(d); d.querySelector('h2').focus();
  const got = await rouvyList(state.apiToken);
  if (!d.isConnected) return;
  const rides = got.error ? [] : fits(got.list.filter((x) => x.name !== spec.ext?.name || !isSwapped(spec)), was);
  if (!rides.length) { list.replaceChildren(h('p', {}, ROUVY_FAIL[got.error] || 'Er staat geen rit in de lijst die hier goed bij past.')); return; }
  [pick] = rides; yes.disabled = false;
  list.removeAttribute('role');
  list.replaceChildren(h('fieldset', {}, h('legend', { class: 'sr' }, 'Kies een rit'), rides.map((x, i) => h('label', { class: 'rpick' },
    h('input', { type: 'radio', name: 'rouvy', checked: !i, onchange: () => { pick = x; } }),
    h('span', {}, h('b', {}, x.name), h('small', {}, `${fmtHours(x.min)}${x.tss ? `, belasting ${x.tss}` : ''}`))))));
}
function runSheet(date, spec) {
  const old = make(spec);
  const best = suggestRunMin(old.minutes);
  let min = best;
  const notes = [];
  if (old.kind === 'long' || old.kind === 'quality' || old.kind === 'test') {
    notes.push(`${old.kind === 'long' ? 'Dit is je lange rit' : old.kind === 'test' ? 'Dit is een test' : 'Dit is een zwaardere training'}, een belangrijke training voor je tocht. Lopen houdt je conditie op peil, maar vervangt hem niet helemaal. Kan het op een rustige dag, dan is dat beter.`);
  }
  if (inj()) notes.push(`Je hebt een blessure ingevuld (${inj()}). Lopen geeft meer klappen dan fietsen: loop alleen als het zonder pijn gaat.`);
  const seg = h('div', { class: 'seg3', role: 'radiogroup', 'aria-label': 'Hoe lang' });
  const draw = () => seg.replaceChildren(...RUN_MINS.map((m) => h('button', {
    class: `segb${min === m ? ' on' : ''}`, type: 'button', role: 'radio', 'aria-checked': min === m ? 'true' : 'false',
    onclick: () => { min = m; draw(); seg.querySelector('.on').focus(); },
  }, h('span', { class: 'segl' }, fmtHours(m)))));
  draw();
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'run-t' },
    h('h2', { id: 'run-t', tabindex: '-1' }, 'Hardlopen in plaats van fietsen?'),
    h('p', { class: 'muted' }, `In plaats van ${withMin(old)}. Rustig, op praattempo. Advies: ${best} minuten.`),
    seg,
    notes.map((n) => h('p', { class: 'small' }, n)),
    h('form', { method: 'dialog', class: 'row' },
      h('button', { class: 'btn', value: 'nee' }, 'Niets veranderen'),
      h('button', { class: 'btn primary', value: 'ja' }, 'Ruil')));
  d.addEventListener('close', () => {
    d.remove();
    if (d.returnValue !== 'ja') return;
    const neu = runSpec(spec, min, runForm('run', state.settings, turned(weekFor(weeks(), date), date), 1));
    change(date, { ride: neu }, `${old.name} wordt ${make(neu).name}, op eigen verzoek`, { noteTitle: 'Coach: hardlopen in plaats van fietsen' });
  });
  d.addEventListener('click', (e) => { if (e.target === d) d.close('nee'); });
  document.body.append(d);
  modal(d);
  d.querySelector('h2').focus();
}
// Een vaste loop toch weer op de fiets: de rustige rit die er anders had gestaan.
function bikeInstead(day, spec) {
  const w = weekFor(weeks(), day.date);
  // Bij een loopdoel: iets langer fietsen dan je zou lopen, want fietsen belast minder.
  if (runGoal()) { bikeSheet(day, spec); return; }
  const was = generateWeek(w, { ...state.settings, runOn: false, noCross: true }, levelFor(w)).days.find((x) => x.date === day.date)?.sessions.find((x) => x.slot === 'ride');
  const neu = was && !hardFn(was.spec.fn, was.spec.phase) ? was.spec : { lvl: spec.lvl, phase: spec.phase, fn: 'z2', min: 45, indoor: day.indoor };
  if (hardFn(spec.fn, spec.phase) && !confirm(`${showName(make(spec).name)} is een belangrijke training voor ${trainsFor('Run', day.date)}. Fietsen houdt je conditie op peil, maar je benen wennen er niet mee aan lopen. Toch ruilen?`)) return;
  change(day.date, { ride: neu }, `${make(spec).name} wordt ${make(neu).name}, op eigen verzoek`);
}
// Fietsen in plaats van lopen: de tegenhanger van runSheet, met een duur die bij de loop past.
function bikeSheet(day, spec) {
  const old = make(spec);
  const goal = old.minutes * 1.25;
  const mins = goal <= 50 ? [30, 45, 60] : goal <= 100 ? [60, 75, 90] : [90, 120, 150];
  const most = Math.max(Number(day.avail) || 0, old.minutes); const fits = mins.filter((m) => !(most > 0) || m <= most); // binnen de tijd die je die dag hebt, als dat kan
  const best = (fits.length ? fits : mins).reduce((a, b) => (Math.abs(b - goal) < Math.abs(a - goal) ? b : a));
  let min = best;
  const seg = h('div', { class: 'seg3', role: 'radiogroup', 'aria-label': 'Hoe lang' });
  const draw = () => seg.replaceChildren(...mins.map((m) => h('button', {
    class: `segb${min === m ? ' on' : ''}`, type: 'button', role: 'radio', 'aria-checked': min === m ? 'true' : 'false',
    onclick: () => { min = m; draw(); seg.querySelector('.on').focus(); },
  }, h('span', { class: 'segl' }, fmtHours(m)))));
  draw();
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'bike-t' },
    h('h2', { id: 'bike-t', tabindex: '-1' }, 'Fietsen in plaats van hardlopen?'),
    h('p', { class: 'muted' }, `In plaats van ${withMin(old)}. Rustig, op praattempo. Advies: ${best} minuten${best > old.minutes + 4 ? ', iets langer dan je loop, want fietsen belast minder' : ''}.`),
    seg,
    hardFn(spec.fn, spec.phase) ? h('p', { class: 'small' }, `Dit is een belangrijke training voor ${trainsFor('Run', day.date)}. Fietsen houdt je conditie op peil, maar je benen wennen er niet mee aan lopen. Kan het op een rustige dag, dan is dat beter.`) : null,
    h('form', { method: 'dialog', class: 'row' },
      h('button', { class: 'btn', value: 'nee' }, 'Niets veranderen'),
      h('button', { class: 'btn primary', value: 'ja' }, 'Ruil')));
  d.addEventListener('close', () => {
    d.remove();
    if (d.returnValue !== 'ja') return;
    const neu = { lvl: spec.lvl, phase: spec.phase, fn: 'z2', min, indoor: day.indoor };
    change(day.date, { ride: neu }, `${old.name} wordt ${make(neu).name}, op eigen verzoek`, { noteTitle: 'Coach: fietsen in plaats van hardlopen' });
  });
  d.addEventListener('click', (e) => { if (e.target === d) d.close('nee'); });
  document.body.append(d);
  modal(d);
  d.querySelector('h2').focus();
}

// Weinig tijd: de app kiest wat in een half uur het meeste oplevert voor deze dag.
// Een zware dag of een lange rit wordt een HIIT die bij de fase past; een rustige dag, of een dag in een herstelweek,
// blijft rustig, maar korter. Altijd binnen, op de trainer.
function shortSpec(date, spec) {
  const w = weekFor(weeks(), date); const calm = w?.recovery || w?.phase === 'taper'; // in een rustige week geen HIIT in ruil
  const kind = make(spec).kind;
  if (['runtempo', 'runint', 'runmp', 'runlong'].includes(spec.fn)) return make(spec).minutes > 35 ? { fn: 'runtempo', min: 35, lvl: adjustedLvl('runtempo', spec.lvl ?? 1), phase: spec.phase, indoor: false } : null;
  if (isRunFn(spec.fn)) return spec.fn !== 'runopen' && spec.fn !== 'runtest' && (spec.min || 0) > 30 ? { ...spec, fn: 'run', min: 30 } : null;
  if (['hiit', 'recovery', 'ramptest', 'ramptry', 'mix', 'prik', 'horntest', 'openers'].includes(spec.fn)) return null;
  if (!calm && (kind === 'quality' || kind === 'long')) {
    const k = (parseInt(hash(date), 36) % 3);
    const lvl = adjustedLvl('hiit', spec.lvl ?? w?.lvl ?? 1);
    return { ...hiitFor(turned(w || { phase: 'basis', number: 1 }, date), k), min: 35, lvl, phase: spec.phase, indoor: true };
  }
  return { ...spec, fn: 'z2', min: 30, indoor: true };
}

// Even kort, maar rustig: voor wie geen zin heeft in fel.
const calmShort = (spec) => (spec?.fn === 'hiit' ? { fn: 'z2', min: 30, lvl: spec.lvl, phase: spec.phase, indoor: true } : spec?.fn === 'runtempo' ? { fn: 'run', min: 30, lvl: spec.lvl, phase: spec.phase, indoor: false } : null);

export { calmShort, canRouvy, canRun, easierBtns, easyWeek, hurtNow, rideDone, rideOf, rouvyWhy, shortSpec, swapBtns };
