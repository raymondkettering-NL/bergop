import { injuryKinds, racePace, earlyRestAt, pickDays, noPlus, plusOf, longRunMin, ownStart, insideRide, otherWay, longFrom, runEaseFrom, longGrown, reach, longNeed, longOk, lvlCap, easeAfter } from '../js/engine.js';
import { bestStart, setGold, goldRides, goldStart, kmStep, rideStep, rideTier, rodeShare, furthest, lengthRange, timeAdvice, weekEnough, volumeFrom, DEFAULT_SETTINGS, injuryWord, goodFor, goalScale, season, generateWeek, leadExtra, applyOverrides, assess, adapt, suggestFixes, planSkip, reviewWeek, hardFn, sessionDone, suggestRunMin, midGoals, midPlace, fitFrom, goalReady, startLevel, terrain, goalLand, hardFns, setTurn } from '../js/engine.js';
import { merge } from '../js/samen.js';
import { phoneOf } from '../js/install.js';
import { make, HIIT, GOLD_HIIT, renderBlocks, setRideContext, fmtHours, RUN_FORMS, plainName, goldName, calName, paceText } from '../js/workouts.js';
import { niceTicks, lineChart, barChart, profileChart } from '../js/ui.js';
import { MAT, GYM, GYM_TEXT, exerciseSheet } from '../js/exercises.js';
import { addDays, dow, weekStart, localToday, easter, freeDay, freeFor } from '../js/dates.js';
import { EVENTS } from '../js/events.js';
import { noAddress, drawMountain } from '../js/mountain.js';
import { feestOn } from '../js/feest.js';
import { timeTalk, roughly, plainReason, lookBack, missedLine, flowLine, onSchedule, easeLine, afterHeavy, greeting, proudLine, plainWeek, versus, scoreWord, sleptWell } from '../js/coach.js';
import * as coachModule from '../js/coach.js';
import { COURSES, courseFor } from '../js/courses.js';
import { lastClimb, plain, dayLine } from '../js/landing.js';
import { hasSign, goalSign, nameLines } from '../js/signs.js';
import { dayPlan as eventPlan, limitLevels, minutesAt, profile, altAt, gains, calibrate, food, hornShare, climbTable, climbTime, LEVELS, lastWeight, pickWeight } from '../js/dayplan.js';
import { analyzeRide, nextAdj, readiness, beatDrop, worn, lessRested, ftpKnown, heavyFeel, lateBlocks, charge, chargeBand, swapAdj, beatOn, warmTest, effortOf, EFFORTS, progress } from '../js/analysis.js';
import { signalOf, speaks, questions, corrected, noteDay, ownLimits, proof, widen, longBlocks, judgeBlocks, blockLine } from '../js/check.js';
import { challengeFor, authorizeUrl, finishLogin, redirectUri, SCOPE } from '../js/oauth.js';

import { VERSION, versionLabel, checkVersion, NEWS, newsLog, newsDue } from '../js/version.js';
import { GATE_URL, isBlocked, askGate } from '../js/gate.js';
import poort from '../worker/poort-worker.js';
import { cleanList, fits, sortOf } from '../js/rouvy.js';
import { isSwapped, swapSpec } from '../js/workouts.js';
import { LANE, mine, runs, report, step } from './banen.js';

// Alle tests naast elkaar: test/snel.html. Eén test nalopen: ?alleen=drukke week. Welke app-start erbij hoort, zoekt banen.js uit.
Error.stackTraceLimit = 60;
addEventListener('error', (e) => { if (window.testResult) return; window.testResult = { pass: 0, fail: 1, results: [`✗ gestopt bij app-start ${appNo}: ${e.message}\n${e.error?.stack?.slice(0, 300)}`], skipped: [], times: [] }; report(window.testResult); }); // anders lijkt hij te hangen
// Een doel over 36 weken. Eerder stond hier 2091: dan rekent de app bij elke start 65 jaar aan weken uit.
const GOAL = addDays(weekStart(localToday()), 251); const GOAL2 = addDays(GOAL, 7);
let appNo = 0; const times = []; let touched = false; const missing = () => { if (touched) throw new Error('mist een app-start: banen.js zag het verband niet'); };
const SKIP = new Proxy(function none() {}, { get: (_, k) => { touched = true; return k === 'then' ? undefined : k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* it() {} : SKIP; }, apply: () => { touched = true; return SKIP; } });
async function inTurn(fn) {
  const n = ++appNo; if (!await mine(new Error().stack)) return SKIP; // een andere baan doet dit blok
  const t0 = performance.now(); try { return await fn(); } finally { times.push([n, Math.round(performance.now() - t0)]); window.testAt = n; step(n); }
}
const inApp = (opts) => inTurn(() => inAppNow(opts));

const swText = await (await fetch('../sw.js', { cache: 'no-store' })).text();
// Klopt een controlegetal niet, dan komt geen enkele telefoon meer bij: draai tools/stamp.sh.
const wrongSums = (await Promise.all([...swText.matchAll(/^ {2}'([^']+)': '([0-9a-f]*)'/gm)].map(async ([, f, sum]) => {
  const bytes = await (await fetch(`../${f}?vers=${Date.now()}`, { cache: 'no-store' })).arrayBuffer();
  const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
  return hex === sum ? null : f;
}))).filter(Boolean);
const APP_FILES = ['app', 'view-today', 'view-week', 'view-change', 'view-time', 'view-plan', 'view-course', 'view-progress', 'view-settings', 'wizard'].map((f) => `js/${f}.js`); // de schermen samen
const appAll = (await Promise.all(APP_FILES.map(async (f) => (await fetch(`../${f}`, { cache: 'no-store' })).text()))).join('\n');
const imported = [...appAll.matchAll(/from '\.\/([\w-]+\.js)'/g)].map((m) => `js/${m[1]}`);
const moduleTexts = await Promise.all([...swText.matchAll(/^ {2}'(js\/[\w-]+\.js)'/gm)].map(async ([, f]) => [f, await (await fetch(`../${f}`, { cache: 'no-store' })).text()]));
const indexText = await (await fetch('../index.html', { cache: 'no-store' })).text();
// De echte app in een frame: terug van een mislukte login, en daarna herladen. De opslag gaat daarna terug.
async function afterFailedLogin() {
  const keep = [localStorage, sessionStorage].map((s) => ({ ...s }));
  const back = () => [localStorage, sessionStorage].forEach((s, i) => { s.clear(); for (const [k, v] of Object.entries(keep[i])) s.setItem(k, v); });
  localStorage.clear(); sessionStorage.clear();
  localStorage.setItem('bergop.news', '999'); localStorage.setItem('kbm.v1', JSON.stringify({ settings: { eventName: 'Test', eventShort: 'Test', eventDate: '2027-09-05', eventKm: 200, eventHm: 3000 } }));
  sessionStorage.setItem('bergop.landed', '1');
  const f = document.createElement('iframe'); f.src = '../index.html?error=access_denied';
  const loaded = () => new Promise((r) => { f.onload = async () => { for (let i = 0; i < 500 && !(f.contentWindow?.kbm && f.contentDocument.querySelector('main, .landing')?.textContent); i++) await new Promise((q) => { setTimeout(q, 10); }); setTimeout(r, 30); }; });
  const doc = () => f.contentDocument;
  let p = loaded(); document.body.append(f); await p;
  const first = `${doc().querySelector('.link-msg.bad') ? 'melding' : 'geen melding'}${doc().getElementById('splash') ? ' met' : ' zonder'} openingsscherm`;
  p = loaded(); f.contentWindow.location.reload(); await p;
  const reload = doc().getElementById('splash') ? 'openingsscherm' : 'geen openingsscherm';
  f.remove(); back();
  return { first, reload };
}
const loginError = await inTurn(afterFailedLogin);

// Het openingsscherm in de echte app: bij openen, herladen en terugkomen van de achtergrond.
async function openings() {
  const keep = [localStorage, sessionStorage].map((s) => ({ ...s }));
  localStorage.clear(); sessionStorage.clear();
  localStorage.setItem('bergop.news', '999'); localStorage.setItem('kbm.v1', JSON.stringify({ wizardDone: true, settings: { eventName: 'Test', eventShort: 'Test', eventDate: GOAL, eventKm: 200, eventHm: 3000 } }));
  const f = document.createElement('iframe');
  const wait = (go) => new Promise((r) => { f.onload = () => setTimeout(r, 200); go(); });
  const seen = () => !!f.contentDocument.getElementById('splash');
  const res = {};
  await wait(() => { f.src = '../index.html'; document.body.append(f); }); res.open = seen();
  await wait(() => { f.src = '../index.html?weer'; }); res.again = seen();
  await wait(() => f.contentWindow.location.reload()); res.reload = seen();
  await wait(() => { f.src = '../index.html?p#terug'; }); res.privacy = seen();
  const back = (min) => { // weg, en na zoveel minuten terug
    const d = f.contentDocument; let now = 'hidden';
    Object.defineProperty(d, 'visibilityState', { configurable: true, get: () => now });
    d.dispatchEvent(new Event('visibilitychange'));
    localStorage.setItem('bergop.splashAt', String(Number(localStorage.getItem('bergop.splashAt')) - min * 60e3));
    now = 'visible'; d.dispatchEvent(new Event('visibilitychange'));
    return seen();
  };
  res.back20 = back(20); res.back61 = back(61);
  f.remove(); [localStorage, sessionStorage].forEach((s, i) => { s.clear(); for (const [k, v] of Object.entries(keep[i])) s.setItem(k, v); });
  return res;
}
const splashes = await inTurn(openings);

// Vandaag laat de stappen pas zien als je ze opent, en wat je kunt veranderen zit achter "Vandaag anders".
const byText = (doc, re, root = '') => [...doc().querySelectorAll(`${root} button`)].find((b) => re.test(b.textContent));
const openSteps = (doc) => { if (!doc().querySelector('.roadbook')) byText(doc, /^Bekijk de (stappen|oefeningen|rit)$/, '.hero-acts')?.click(); };
const openOther = (doc) => byText(doc, /^Vandaag anders$/, '.hero-acts')?.click();

// Uitloggen en wissen in de echte app, met een nagebootst intervals.icu.
async function inAppNow({ settings = {}, updatedAt = 1000, cloudSeen = true, notes, fail = false, extra = {}, pick = 'Verder met dit plan', token = 'nep', gate = null, acts = [], well = [], act }) {
  const keep = [localStorage, sessionStorage].map((s) => ({ ...s }));
  localStorage.clear(); sessionStorage.clear();
  const goal = { eventName: 'Test', eventShort: 'Test', eventDate: GOAL, eventKm: 200, eventHm: 3000, autoSync: false, holidays: false, ...settings };
  localStorage.setItem('bergop.news', '999'); localStorage.setItem('kbm.v1', JSON.stringify({ wizardDone: true, updatedAt, cloudSeen, turn: { n: 1, from: '2026-12-30' }, settings: goal, ...extra }));
  sessionStorage.setItem('bergop.splashSkip', '1');
  const f = document.createElement('iframe'); f.src = '../index.html';
  const loaded = () => new Promise((r) => { f.onload = async () => { for (let i = 0; i < 500 && !(f.contentWindow?.kbm && f.contentDocument.querySelector('main, .landing')?.textContent); i++) await new Promise((q) => { setTimeout(q, 10); }); setTimeout(r, 30); }; });
  let p = loaded(); document.body.append(f); await p;
  const w = f.contentWindow; const calls = [];
  // Alle banen in één tabblad delen één terug-geschiedenis: terug in de ene baan sprong in een andere terug. Daarom elk een eigen.
  if (LANE != null) { const past = [null]; Object.defineProperties(w.history, { state: { get: () => past.at(-1) }, pushState: { value: (s) => { past.push(s); } }, back: { value: () => { setTimeout(() => { if (past.length > 1) past.pop(); w.dispatchEvent(new w.PopStateEvent('popstate', { state: past.at(-1) })); }); } } }); }
  const events = [{ id: 1, category: 'WORKOUT', external_id: 'kbm-x-ride', description: '#kbm', start_date_local: '2090-01-01T00:00:00' }, { id: 2, category: 'WORKOUT', name: 'Van mij', description: 'zelf', start_date_local: '2090-01-01T00:00:00' }];
  w.fetch = async (u, o = {}) => {
    const url = String(u); const m = o.method || 'GET';
    if (gate && (url.startsWith(G) || url.includes('disconnect'))) return gate(url, o);
    if (!url.includes('intervals.icu')) return new Response('kbm-0');
    if (m !== 'GET') calls.push([m, url.split('/').pop(), o.body ? JSON.parse(o.body) : null]);
    if (fail && m !== 'GET') return new Response('stuk', { status: 500 });
    if (m === 'PUT') { const i = notes.findIndex((x) => String(x.id) === url.split('/').pop()); if (i >= 0) notes[i] = { ...notes[i], ...JSON.parse(o.body) }; } // net als het echte account
    const json = m !== 'GET' ? {} : /oldest=2000-01-01/.test(url) ? notes : /\/events/.test(url) ? events : /activities/.test(url) ? acts : /wellness/.test(url) ? well : { id: 'i1', name: 'T' };
    return new Response(JSON.stringify(json), { headers: { 'content-type': 'application/json' } });
  };
  w.confirm = () => true;
  if (!DRAWS) closeAnyway(w);
  sessionStorage.setItem('kbm.cloudtest', '1');
  if (gate) sessionStorage.setItem('bergop.gatetest', G);
  w.kbm.state.apiToken = token;
  let busy = true; let asked = false;
  const load = w.kbm.loadData().finally(() => { busy = false; });
  for (let i = 0; busy && i < 100; i++) { // staat er al een plan, dan vraagt de app wat je wilt
    await new Promise((r) => { setTimeout(r, 20); });
    const b = [...f.contentDocument.querySelectorAll('dialog.sheet button')].find((x) => x.textContent === pick);
    if (b && !asked) { asked = true; b.click(); }
  }
  await load;
  const click = async (label, away) => {
    f.contentDocument.querySelector('[data-tab=instellingen]').click();
    f.contentDocument.querySelector(`[data-set=${label === 'Alles wissen' ? 'wipe' : 'link'}]`).click();
    p = away ? loaded() : new Promise((r) => { setTimeout(r, 400); });
    [...f.contentDocument.querySelectorAll('button')].find((b) => b.textContent === label).click(); await p;
  };
  const res = await act({ click, w, doc: () => f.contentDocument, calls, asked, loaded });
  const junk = (f.contentDocument?.body?.innerText || '').match(/.{0,30}(\[object |\bundefined\b|\bNaN\b).{0,20}/); // een stuk scherm dat als tekst werd neergezet
  f.remove();
  [localStorage, sessionStorage].forEach((s, i) => { s.clear(); for (const [k, v] of Object.entries(keep[i])) s.setItem(k, v); });
  if (junk) throw new Error(`rommel op het scherm: ${junk[0]}`); // pas na het opruimen
  return res;
}
const note = (st, id = 9) => ({ id, category: 'NOTE', external_id: 'kbm-state', description: `x\n\n${JSON.stringify(st)}` });
const plan = { updatedAt: 1000, settings: { eventDate: GOAL, eventShort: 'Test' } };
const after = ({ doc, calls }) => ({ calls: [...calls], landing: !!doc().querySelector('.landing'), full: /20\d\d, [\d.]+ km/.test(doc().querySelector('.landing')?.textContent || ''), left: localStorage.getItem('kbm.v1') });
// Staat het browservenster niet in beeld, dan tekent Chrome niets en komt 'close' van een venster nooit aan. Dan geven we hem zelf door.
const DRAWS = await Promise.race([new Promise((r) => { requestAnimationFrame(() => r(true)); }), new Promise((r) => { setTimeout(() => r(false), 1000); })]);
function closeAnyway(w) {
  const P = w.HTMLDialogElement.prototype; const { showModal } = P;
  P.showModal = function open() {
    showModal.call(this); let told = false; this.addEventListener('close', () => { told = true; }, { once: true });
    const look = setInterval(() => { if (told || !w.Event) return clearInterval(look); /* het proefscherm is al weg */ if (!this.open) { clearInterval(look); this.dispatchEvent(new w.Event('close')); } return null; }, 20);
  };
}
const y1 = addDays(localToday(), -7); const orderBase = { gymMode: 'none', holidays: false, mids: [] };
const orderRes = {
  old: await inApp({ settings: { ...orderBase, planStart: y1 }, extra: { turn: null }, act: async ({ w }) => { w.kbm.state.turn = null; await w.kbm.loadData(); return w.kbm.state.turn; } }),
  again: await inApp({ settings: { ...orderBase, planStart: y1 }, extra: { turn: null }, act: async ({ w }) => { w.kbm.state.turn = null; await w.kbm.loadData(); return w.kbm.state.turn; } }),
  loose: await inApp({ token: '', settings: { ...orderBase, planStart: y1 }, extra: { turn: null }, act: ({ w }) => w.kbm.state.turn }),
  ahead: await inApp({ settings: { ...orderBase, planStart: addDays(localToday(), 7) }, extra: { turn: null }, act: ({ w }) => w.kbm.state.turn }),
  other: await inApp({ settings: { ...orderBase, planStart: y1 }, extra: { turn: null }, notes: [note({ ...plan, updatedAt: 5000, turn: { n: 77, from: '2026-12-30' } })], act: ({ w }) => w.kbm.state.turn }),
};
// Een ander apparaat zette een andere training met dezelfde titel in de kalender.
const swapRes = await inApp({ notes: [], settings: { ...orderBase, planStart: weekStart(localToday()) }, extra: { overrides: { [localToday()]: { ride: { fn: 'z2', min: 50, lvl: 1, phase: 'basis', indoor: true } } } }, act: async ({ w, calls }) => {
  const t = localToday(); const mine = () => calls.filter(([, , b]) => b?.external_id === `kbm-${t}-ride`); await w.kbm.syncRange(t, 1); const b = mine().pop()[2]; const r = {}; const orig = w.fetch;
  w.kbm.state.sync[`kbm-${t}-ride`].id = 5; const cal = (description) => { w.fetch = (u, o = {}) => (/\/events\?/.test(String(u)) && (o.method || 'GET') === 'GET' ? Promise.resolve(new Response(JSON.stringify([{ ...b, id: 5, description }]), { headers: { 'content-type': 'application/json' } })) : orig(u, o)); };
  calls.length = 0; cal(b.description); await w.kbm.syncRange(t, 1); r.same = mine().length; cal(b.description.replace(/#kbm-naam:.*/, "#kbm-naam:Sweet spot 3x10'")); await w.kbm.syncRange(t, 1); r.other = mine().length; return r;
} });
const nameRun = (gold) => inApp({ token: '', settings: { ...orderBase, planStart: weekStart(localToday()) }, extra: { ...(gold ? { gold } : {}), overrides: { [localToday()]: { ride: { fn: 'ramptry', min: 45, lvl: 1, phase: 'basis', indoor: true } } } }, act: ({ doc }) => doc().querySelector('.lens')?.textContent || '' });
const nameRes = [await nameRun(''), await nameRun('2026-01-07')];
// Twee gemiste ritten samen in één vak, en met goud de gewone naam onder de gouden. Op maandag en dinsdag is er nog geen twee keer iets gemist.
const weekRun = (gold) => { const m = weekStart(localToday()); const z2 = { fn: 'z2', min: 45, lvl: 1, phase: 'basis', indoor: true }; return inApp({ settings: { ...orderBase, planStart: m }, extra: { ...(gold ? { gold: '2026-01-07' } : {}), overrides: { [m]: { ride: z2 }, [addDays(m, 1)]: { ride: z2 }, [localToday()]: { ride: { ...z2, fn: 'ramptry' } } } }, act: async ({ doc }) => {
  const wait = () => new Promise((r) => { setTimeout(r, 100); }); doc().querySelector('nav [data-tab=week]').click(); await wait(); doc().querySelector('.day-h[aria-expanded=true]')?.click(); await wait(); const n = (q) => doc().querySelectorAll(q).length;
  return { rows: n('.fix-l > div'), cards: n('.fix'), yellow: n('.fix .primary'), sum: doc().querySelector('.wk-sum-t').textContent, small: [...doc().querySelectorAll('.day.today .dn')].map((x) => [...x.children].map((y) => y.textContent.replace(/\u00ad/g, '')).join('|')).join() };
} }); };
const weekRes = [await weekRun(false), await weekRun(true)];
const titleRun = (extra) => inApp({ settings: { gymMode: 'gym', gymDays: [0, 2], name: 'Tom' }, extra, act: async ({ w, calls, doc }) => { const hi = doc().querySelector('.hero-hi b')?.className; calls.length = 0; await w.kbm.syncRange(w.kbm.weeks()[0].start, 21); return { sent: calls.map((c) => c[2]).filter((b) => b?.category === 'WORKOUT'), hi }; } });
const titleRes = await titleRun({}); const titleGold = await titleRun({ gold: '2026-01-07' });
const appLogout = await inApp({ notes: [note(plan)], act: async (x) => { await x.click('Uitloggen', true); return after(x); } });
const appWipe = await inApp({ notes: [note(plan), note(plan, 10)], act: async (x) => { await x.click('Alles wissen', true); return after(x); } });
const appWipeFail = await inApp({ notes: [note(plan)], fail: true, act: async (x) => { await x.click('Alles wissen'); return { ...after(x), toast: x.doc().querySelector('.toast.bad')?.textContent }; } });
const goalNow = ({ w }) => [w.kbm.state.settings.eventDate, !!w.kbm.state.apiToken].join();
const appOther = await inApp({ notes: [note({ wipedAt: 2000 })], act: goalNow });
const appNewer = await inApp({ notes: [note({ wipedAt: 500 })], act: goalNow });
const bare = (st) => ({ ...note(st), external_id: null });
const appBare = await inApp({ notes: [bare({ wipedAt: 2000 })], act: goalNow });
const planB = { ...plan, settings: { eventDate: GOAL2, eventShort: 'Oud' } };
// Twee apparaten open: wat je op het ene wijzigt, neemt het andere over zonder herladen.
const liveNotes = [note({ ...plan, settings: { ...plan.settings, eventDate: GOAL } })];
const liveRes = await inApp({ notes: liveNotes, act: async ({ w, doc, calls }) => {
  const S = () => w.kbm.state; const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }); const RD = w.Date; let ahead = 0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + ahead); } static now() { return RD.now() + ahead; } }; // elke keer een minuut verder
  await wait(3000); const other = (name, at) => { ahead += 60e3; liveNotes[0] = note({ ...JSON.parse(JSON.stringify(S())), updatedAt: at, settings: { ...S().settings, eventShort: name } }); };
  const r = {}; const base = Date.now() + 1e6; calls.length = 0;
  other('Eerste', base); r.took = await w.kbm.lookForPlan(); r.name = S().settings.eventShort; r.seen = doc().body.textContent.includes('Eerste'); r.toast = /Bijgewerkt met je andere apparaat/.test(doc().body.textContent); r.token = S().apiToken;
  await wait(2800); r.stamp = S().updatedAt === base; r.pushed = calls.length; // geen heen en weer
  other('Tijdens', base + 1); const i = doc().createElement('input'); doc().body.append(i); i.focus(); r.typing = await w.kbm.lookForPlan(); r.typed = S().settings.eventShort; i.remove();
  const d = doc().createElement('dialog'); doc().body.append(d); d.showModal(); ahead += 60e3; r.dialog = await w.kbm.lookForPlan(); d.close(); d.remove();
  ahead += 60e3; r.after = await w.kbm.lookForPlan(); r.then = S().settings.eventShort;
  other('Ouder', base - 5); r.old = await w.kbm.lookForPlan(); r.kept = S().settings.eventShort;
  await wait(2800); other('Zelfde', base + 2); r.soon = [await w.kbm.lookForPlan(), await w.kbm.lookForPlan()].join(); return r;
} });
// Allebei iets gewijzigd: hier getikt voordat de app keek wat er op het andere apparaat veranderde.
const bothNotes = [note({ ...plan, settings: { ...plan.settings, callName: 'Oud' } })];
const bothRes = await inApp({ notes: bothNotes, act: async ({ w, calls }) => {
  const S = () => w.kbm.state; const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }); const read = () => { const d = bothNotes[0].description; return JSON.parse(d.slice(d.indexOf('{'))); };
  await wait(3000); const seen = read(); const r = { base: !!S().cloudBase, clean: !JSON.stringify(seen).includes('cloudBase') };
  const other = (change) => { const x = read(); bothNotes[0] = note({ ...x, updatedAt: x.updatedAt + 1, settings: { ...x.settings, ...change } }); }; // de klok van het andere apparaat loopt achter
  const tap = async () => { const b = [...w.document.querySelectorAll('#nav [data-tab]')].find((x) => x.dataset.tab === 'instellingen'); b.click(); w.document.querySelector('[data-set=name]').click(); const i = w.document.querySelector('main input[type=text]'); return i; };
  other({ planNote: 'daar' }); const i = await tap(); i.value = 'Nieuw'; i.dispatchEvent(new w.Event('change')); calls.length = 0; await wait(3600);
  const after = read().settings; r.cloud = [after.callName, after.planNote].join(); r.here = [S().settings.callName, S().settings.planNote].join(); r.pushes = calls.filter((c) => c[0] === 'PUT').length;
  calls.length = 0; await wait(3000); r.quiet = calls.length;
  // Precies tegelijk geschreven: het andere apparaat had onze naam nog niet gezien.
  const x = read(); const was = S().cloudWas; bothNotes[0] = note({ ...was, seen: was.updatedAt, updatedAt: x.updatedAt + 5, settings: { ...was.settings, planNote: 'tegelijk' } }); w.document.activeElement?.blur?.();
  const RD = w.Date; w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + 60e3); } static now() { return RD.now() + 60e3; } };
  await w.kbm.lookForPlan(true); r.race = [S().settings.callName, S().settings.planNote].join(); await wait(3200); const y = read().settings; r.raceCloud = [y.callName, y.planNote].join();
  // Op het andere apparaat gewist, en hier tik je nog iets aan.
  bothNotes[0] = note({ wipedAt: RD.now() + 90e3 }); const k = await tap(); k.value = 'Te laat'; k.dispatchEvent(new w.Event('change')); await wait(3600); r.wiped = [/op een ander apparaat gewist/.test(w.document.body.textContent), S().settings.eventDate || 'leeg', /Te laat/.test(bothNotes[0].description)].join(); return r;
} });
const appFresh = await inApp({ cloudSeen: false, notes: [note(planB)], pick: 'Nieuw plan maken', act: (x) => ({ ...after(x), asked: x.asked, goal: goalNow(x), wizard: !!x.doc().querySelector('#wizard') }) });
const appKeep = await inApp({ cloudSeen: false, notes: [note(planB)], act: (x) => ({ asked: x.asked, goal: goalNow(x), calls: x.calls.length }) });
const appClean = await inApp({ cloudSeen: false, notes: [note({ wipedAt: 2000 })], act: (x) => ({ asked: x.asked, goal: goalNow(x) }) });
const appStale = await inApp({ extra: { wipedAt: 3000 }, notes: [note({ ...planB, updatedAt: 9000 })], act: goalNow });
const appWiped = await inApp({ updatedAt: 9000, extra: { wipedAt: 100 }, notes: [note({ wipedAt: 2000 })], act: goalNow });
const appTab = await inApp({ notes: [note(plan)], act: async (x) => { const p = x.loaded(); localStorage.removeItem('kbm.v1'); await p; return after(x); } });
const appButtons = await inApp({ notes: [note(plan)], act: async (x) => { x.doc().querySelector('[data-tab=instellingen]').click(); x.doc().querySelector('[data-set=link]').click(); await new Promise((r) => { setTimeout(r, 300); }); return [...x.doc().querySelectorAll('button')].map((b) => b.textContent).filter((b) => /Uitloggen|Ander account|Annuleren|Alles wissen/.test(b)).join(); } });
// Trainen met een andere app: Bergop plant niets, ruimt zijn eigen trainingen op en is het dashboard.
const otherRes = await inApp({ settings: { planBy: 'other', otherApp: 'JOIN', autoSync: true, planStart: '2091-01-01', eventDate: '2091-09-05' }, notes: [], act: async ({ doc, w, calls, click }) => {
  await new Promise((r) => { setTimeout(r, 300); });
  const go = (t) => { doc().querySelector(`#nav [data-tab=${t}]`).click(); return doc().querySelector('#main').textContent; };
  const r = { calendar: calls.filter(([, , b]) => !b || b.category === 'WORKOUT').map(([m, id]) => `${m} ${id}`),
    planned: w.kbm.weeks().flatMap((x) => w.kbm.weekPlan(x).days).flatMap((d) => d.sessions.map((x) => x.spec.fn)),
    today: go('vandaag'), week: go('week'), progress: go('voortgang'), planTab: doc().querySelector('#nav [data-tab=plan]').hidden };
  go('instellingen'); r.menu = [...doc().querySelectorAll('[data-set]')].map((x) => x.dataset.set);
  // De hele wizard door: welke stappen horen erbij, en terug naar Bergop geeft het schema terug.
  const steps = async () => { const out = []; for (;;) { const d = doc().querySelector('#wizard'); if (!d) return out; out.push(d.querySelector('h2').textContent); d.querySelector('.wiz-nav .primary').click(); await new Promise((x) => { setTimeout(x, 20); }); } };
  const open = () => { go('instellingen'); [...doc().querySelectorAll('.set-row')].find((x) => /vragen opnieuw/.test(x.textContent)).click(); };
  open(); r.steps = await steps();
  go('instellingen'); doc().querySelector('[data-set=planner]').click(); r.page = doc().querySelector('.set-body').textContent;
  doc().querySelector('.who').click(); r.back = w.kbm.weekPlan(w.kbm.weeks()[0]).days.flatMap((d) => d.sessions).length;
  r.planBack = !doc().querySelector('#nav [data-tab=plan]').hidden; open(); r.steps2 = await steps();
  return r;
} });

// Met Oud en Nieuw is de kop donkerblauw: elke tekst daarin moet leesbaar blijven, ook het advies en de vakjes.
const oudNieuw = (d) => {
  const box = d.createElement('div'); box.innerHTML = '<header class="hero feest-nieuw"><div class="fields brief"><span class="f3 f3-b"><b class="f3-v">Goed</b></span></div><div class="hero-mtn"><div class="lens lens-adv"><section class="advice lv-rood"><h2>Herstel gaat voor</h2><p class="hint">Je sliep kort.</p><ul class="swap"><li><b>Herstelrit</b></li></ul><div class="row"><button class="btn">Houd het plan</button></div></section></div></div></header>';
  d.querySelector('#main').append(box); const css = (e) => d.defaultView.getComputedStyle(e); const rgb = (c) => c.match(/[\d.]+/g).map(Number);
  const lum = (c) => c.slice(0, 3).map((x) => { const v = x / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const back = (e) => { for (let x = e; x; x = x.parentElement) { const c = rgb(css(x).backgroundColor); if (c.length < 4 || c[3] > 0.9) return c; } return [255, 255, 255]; };
  const out = [...box.querySelectorAll('b, h2, p, button')].map((e) => { const [a, b] = [lum(rgb(css(e).color)), lum(back(e))]; return [e.textContent, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)]; });
  box.remove(); return out;
};
// Een rit via Strava komt leeg binnen: geen 0 minuten, wel uitleg.
const extRes = await inApp({ settings: { planBy: 'other', otherApp: 'JOIN', planStart: '2091-01-01', eventDate: '2091-09-05', eventSport: 'Ride' }, notes: [], acts: [
  { id: 's1', start_date_local: `${localToday()}T08:00:00`, source: 'STRAVA', _note: 'STRAVA activities are not available via the API' },
  { id: 'g1', start_date_local: `${addDays(localToday(), -1)}T08:00:00`, source: 'GARMIN_CONNECT', type: 'Ride', name: 'Rondje', moving_time: 3600, distance: 30000 }], act: async ({ doc }) => {
  await new Promise((r) => { setTimeout(r, 300); });
  const go = (t) => { doc().querySelector(`#nav [data-tab=${t}]`).click(); return [...doc().querySelectorAll('#main .act')].map((x) => x.textContent); };
  return { today: go('vandaag'), week: go('week'), progress: go('voortgang'), miss: (go('week'), doc().querySelector('.act-miss')?.textContent), oudNieuw: oudNieuw(doc()) };
} });
// Dezelfde lege rit bij het schema van Bergop zelf: dan vraagt hij of het je training was, en zegt hij niet dat je hem miste.
const strayDays = [...Array(23)].map((_, n) => n);
const strayRes = await inApp({ settings: { planStart: addDays(localToday(), -21), eventDate: addDays(localToday(), 200), eventSport: 'Ride', holidays: false, kidsMode: 'never', avail: { free: [60, 60, 60, 60, 60, 90, 90], kids: [60, 60, 60, 60, 60, 90, 90] } }, notes: [], acts: strayDays.map((n) => (
  { id: `s${n}`, start_date_local: `${addDays(localToday(), -n)}T08:00:00`, source: 'STRAVA', _note: 'STRAVA activities are not available via the API' })), act: async ({ doc }) => {
  await new Promise((r) => { setTimeout(r, 300); });
  const go = (t) => { doc().querySelector(`#nav [data-tab=${t}]`).click(); return doc().querySelector('#main').textContent; };
  const week = go('week'); const today = go('vandaag'); const btn = [...doc().querySelectorAll('#main button')].find((b) => b.textContent === 'Dit was mijn training');
  const had = !!btn; btn?.click(); const after = go('vandaag'); const progress = go('voortgang');
  const back = () => { go('week'); doc().querySelector('.weeknav button').click(); return doc().querySelector('#main').textContent; };
  const last = back(); doc().querySelector('.tick-all')?.click(); const ticked = back(); const later = go('voortgang'); back(); doc().querySelector('.weeknav button').click(); const old = doc().querySelector('#main').textContent;
  return { week, today, had, after, progress, last, ticked, later, old };
} });
// Horloge en trainerapp koppelen: elke keuze in de lijst.
const connRes = await inApp({ notes: [], act: async ({ doc, w }) => {
  doc().querySelector('#nav [data-tab=instellingen]').click(); doc().querySelector('[data-set=link]').click();
  const sel = () => doc().querySelector('.conn select'); const pick = (k) => { sel().value = k; sel().dispatchEvent(new w.Event('change')); return doc().querySelector('.conn'); };
  const r = { keys: [...sel().options].map((o) => o.value).filter(Boolean) };
  for (const k of r.keys) { const c = pick(k); r[k] = { steps: c.querySelectorAll('.conn-steps li').length, href: c.querySelector('a')?.href, text: c.textContent }; }
  w.kbm.state.settings.planBy = 'other'; r.other = pick('garmin').textContent;
  return r;
} });
// De lange rit langer maken en terug, vanuit de week.
const longRes = await inApp({ settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 83), kidsMode: 'never', avail: { free: [0, 60, 0, 60, 0, 0, 120], kids: [0, 60, 0, 60, 0, 0, 90] } }, notes: [], act: async ({ doc, w }) => {
  const wait = () => new Promise((r) => { setTimeout(r, 50); });
  const all = w.kbm.weeks(); const find = () => all.flatMap((x) => w.kbm.weekPlan(x).days).find((d) => d.date > localToday() && d.sessions.some((x) => x.spec.more || x.spec.was));
  const at = find().date; const spec = () => ({ ...w.kbm.dayPlan(at).sessions.find((x) => x.slot === 'ride').spec });
  doc().querySelector('#nav [data-tab=week]').click();
  for (let i = 0; i < 20 && !doc().querySelector('.longer'); i++) {
    for (const b of [...doc().querySelectorAll('.day-h')]) { if (doc().querySelector('.longer')) break; [...doc().querySelectorAll('.day-h')][[...doc().querySelectorAll('.day-h')].findIndex((x) => x.textContent === b.textContent)]?.click(); }
    if (!doc().querySelector('.longer')) doc().querySelector('.weeknav .btn:last-child').click();
  }
  const box = () => doc().querySelector('.longer'); const r = { start: spec(), offer: box().textContent };
  box().querySelector('button').click(); await wait(); r.longer = spec(); r.undo = box().textContent;
  box().querySelector('button').click(); await wait(); r.back = spec();
  const toWeek = () => { doc().querySelector('#nav [data-tab=week]').click(); for (let i = all.findIndex((x) => x.start <= at && at <= x.end); i > 0; i--) doc().querySelector('.weeknav .btn:last-child').click(); }; // het menu opent altijd deze week
  // Zonder tussendoel is het één doel.
  const mids = w.kbm.state.settings.mids; w.kbm.state.settings.mids = [];
  doc().querySelector('#nav [data-tab=plan]').click(); toWeek();
  for (let i = 0; i < 7 && !box(); i++) doc().querySelectorAll('.day-h')[i].click();
  r.one = box()?.textContent || 'geen aanbod'; w.kbm.state.settings.mids = mids;
  w.kbm.state.settings.injury = { on: true, kind: 'knie' }; w.kbm.state.checkins[localToday()] = { rug: 8 };
  doc().querySelector('#nav [data-tab=plan]').click(); toWeek();
  for (const b of [...doc().querySelectorAll('.day-h')].keys()) doc().querySelectorAll('.day-h')[b].click();
  r.hurt = !!box(); return r;
} });
// Een rustige rit langer, weer terug, naar HIIT en weer rustig, vanuit de week.
const planRes = await inApp({ settings: { planStart: addDays(weekStart(localToday()), -21), eventDate: addDays(weekStart(localToday()), 90), eventKm: 160, eventHm: 2000, mids: [] }, notes: [], act: async ({ doc, w }) => {
  const r = {}; const tab = (k) => doc().querySelector(`#nav [data-tab=${k}]`).click(); tab('plan');
  const all = (q) => [...doc().querySelectorAll(q)]; const cls = (x) => x.getAttribute('class').match(/\bw\d/)[0];
  const n = w.kbm.weeks().filter((x) => x.phase !== 'na').length;
  r.weeks = w.kbm.weeks().length; r.rows = all('.wk').length; r.cur = all('.wk.cur').length; r.bars = [...all('.all-weeks > details .wk-b i'), ...all('.phases .wk-b i')].slice(0, n).map(cls); r.mtn = all('.plan-mtn .mtn-w').map(cls);
  r.phases = all('.phase h3').length; r.labels = all('.wk').map((x) => x.getAttribute('aria-label'));
  all('.wk.cur')[0].click(); r.opened = !!doc().querySelector('.weeknav'); tab('voortgang'); r.progress = doc().querySelector('#main').textContent; return r;
} });
// De dag van je tocht: geen "0 dagen" en geen vragen meer.
const bigDay = await inApp({ settings: { planStart: addDays(weekStart(localToday()), -70), eventDate: localToday(), eventKm: 160, eventHm: 2000, mids: [] }, notes: [], act: async ({ doc }) => {
  doc().querySelector('#nav [data-tab=vandaag]').click();
  return { count: doc().querySelector('.hero-count').textContent, goal: !!doc().querySelector('.hero-mtn.is-goal'), text: doc().querySelector('#main').textContent };
} });
// Een MTB-rit de dag voor je plan begint, en een op een rustdag.
const mtb = { id: 'm1', type: 'MountainBikeRide', name: 'Rondje bos', start_date_local: `${localToday()}T10:00:00`, moving_time: 5520, distance: 28300, total_elevation_gain: 240, icu_training_load: 70 };
// Een storing waarbij een webpagina terugkomt in plaats van gegevens.
const broken = await inApp({ notes: [], settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 111), mids: [] }, acts: '<html>storing</html>', act: async ({ doc }) => ({ text: doc().querySelector('.banner.bad')?.textContent || '', hero: !!doc().querySelector('.hero') }) });
// Kracht of oefeningen gedaan, op elke dag van een half jaar: nooit code in beeld.
const everyDay = await inApp({ notes: [], settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 111), eventKm: 160, eventHm: 2000, mids: [{ name: 'Halverwege', date: addDays(weekStart(localToday()), 55), km: 120 }] }, act: async ({ doc, w }) => {
  const st = w.kbm.state; st.demo = true; const bad = []; const tab = (k) => doc().querySelector(`#nav [data-tab=${k}]`).click();
  for (let i = -3; i < 130; i++) {
    st.demoToday = addDays(localToday(), i); st.ticked = { [st.demoToday]: true }; tab('week'); tab('vandaag');
    const text = doc().querySelector('#main').textContent; const m = text.match(/undefined|NaN|\[object|Infinity|\$\{|(?<!goede)morgen[^.]*\. .*Nog 1 dag/i);
    if (m) bad.push(`${st.demoToday}: ${text.slice(Math.max(0, m.index - 40), m.index + 60)}`);
  }
  return bad;
} });
// De dag voor je tocht, de dagen erna, en een ander schema: de coach weet waar je staat.
const coachOn = (n) => inApp({ settings: { planStart: addDays(weekStart(localToday()), -70), eventDate: addDays(localToday(), n), eventKm: 160, eventHm: 2000, mids: [], planBy: n === 1 ? 'other' : 'bergop', otherApp: 'JOIN' }, notes: [], act: async ({ doc }) => {
  doc().querySelector('#nav [data-tab=vandaag]').click(); return doc().querySelector('.coach').textContent;
} });
const coachEve = await coachOn(1); const coachAfter = await coachOn(-2); const coachLater = await coachOn(-40);
// Je tocht is vandaag en gereden: de coach viert het, en alleen een ritje naar de start telt nog niet.
const rode = (x) => inApp({ settings: { planStart: addDays(weekStart(localToday()), -70), eventDate: localToday(), eventKm: 160, eventHm: 2000, mids: [] }, notes: [], acts: [{ ...mtb, ...x }], act: async ({ doc }) => {
  doc().querySelector('#nav [data-tab=vandaag]').click(); const r = { count: doc().querySelector('.hero-count').textContent, coach: doc().querySelector('.coach').textContent };
  doc().querySelector('#nav [data-tab=instellingen]').click(); return r;
} });
const rodeAll = await rode({ type: 'Ride', moving_time: 25000, distance: 160000 }); const rodeStart = await rode({ type: 'Ride', moving_time: 600, distance: 3000 });
const didAt = (planStart, avail, x = {}) => inApp({ settings: { planStart, eventDate: addDays(weekStart(localToday()), 111), eventKm: 160, eventHm: 2000, mids: [], ...(avail ? { avail: { free: avail, kids: avail }, gymDays: [], gym: 'none' } : {}) }, notes: [], acts: [{ ...mtb, ...x }], act: async ({ doc }) => {
  doc().querySelector('#nav [data-tab=vandaag]').click(); const q = (x) => doc().querySelector(x);
  const out = { did: q('.lens.did')?.textContent || '', coach: q('.coach')?.textContent || '', bands: doc().querySelectorAll('.lens').length, above: !!doc().querySelector('.hero-did + .hero-mtn'), first: !!doc().querySelector('.hero-count + .coach'), day: q('.lens-day')?.textContent || '', colour: q('.eff')?.className || '' };
  q('#nav [data-tab=week]').click(); return { ...out, week: q('.day.today')?.textContent || '' };
} });
const didEarly = await didAt(addDays(weekStart(localToday()), 7));
const didHr = await didAt(weekStart(localToday()), Array(7).fill(0), { average_heartrate: 122, lthr: 160 });
const didShort = await didAt(addDays(weekStart(localToday()), 7), null, { moving_time: 600 });
const didEbike = await didAt(weekStart(localToday()), Array(7).fill(90), { type: 'EBikeRide', name: 'E-bike' });
// Zes lange ritten in vier weken: op de fiets bepalen ze je niveau, op de e-bike niet.
const levelOf = (type) => inApp({ settings: { planStart: addDays(weekStart(localToday()), -7), eventDate: addDays(weekStart(localToday()), 111), eventKm: 160, eventHm: 2000, mids: [] }, notes: [],
  acts: [2, 6, 10, 14, 18, 22].map((n) => ({ ...mtb, id: `n${n}`, type, start_date_local: `${addDays(localToday(), -n)}T10:00:00`, moving_time: 10800, distance: 80000 })),
  act: async ({ w }) => { await new Promise((r) => { setTimeout(r, 600); }); const s = w.kbm.state.settings; return { ride: (s.fit || []).slice(-1)[0]?.ride || 0, far: s.rode?.real || 0 }; } });
const levelBike = await levelOf('Ride'); const levelEbike = await levelOf('EBikeRide');
const didRest = await didAt(weekStart(localToday()), [0, 0, 0, 0, 0, 0, 0]);
// Feestdagen vrij: de vraag, de dag zelf in Week, en een extra rit met Pasen die je met één tik toevoegt.
const nextEaster = [0, 1].map((i) => easter(Number(localToday().slice(0, 4)) + i)).find((d) => d > addDays(localToday(), 14));
const holi = await inApp({ settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(nextEaster), 111), eventKm: 216, eventHm: 4400, mids: [], holidays: true, kidsMode: 'never', avail: { free: [60, 60, 60, 60, 60, 75, 150], kids: [60, 60, 60, 60, 60, 75, 150] } }, notes: [], act: async ({ doc, w }) => {
  const r = {}; doc().querySelector('#nav [data-tab=week]').click();
  const row = () => [...doc().querySelectorAll('.day')].find((x) => /vrij, eerste paasdag/.test(x.textContent));
  for (let i = 0; i < 60 && !row(); i++) doc().querySelector('[aria-label="Week vooruit"]').click();
  r.row = row()?.textContent; if (!row()) return r;
  row().querySelector('.day-h').click(); r.panel = row().textContent;
  byText(doc, /^Extra rit toevoegen$/, '.day-p').click(); await new Promise((f) => setTimeout(f, 50));
  r.spec = w.kbm.state.overrides[nextEaster]?.ride; r.after = !!row(); r.undo = !!byText(doc, /^Terug naar het plan$/, '.day-p');
  // De vraag: alleen als er de komende twee weken een training op een feestdag staat.
  const s = w.kbm.state.settings; s.holidays = null; w.kbm.state.overrides = {}; doc().querySelector('#nav [data-tab=plan]').click(); doc().querySelector('#nav [data-tab=vandaag]').click();
  r.due = [...Array(15).keys()].some((i) => freeDay(addDays(localToday(), i))); r.ask = !!byText(doc, /^Ja, houd ze vrij$/);
  if (r.ask) { byText(doc, /^Ja, houd ze vrij$/).click(); r.on = s.holidays; r.gone = !byText(doc, /^Ja, houd ze vrij$/); }
  return r;
} });
// Voor je startdag klapt de berg al open naar je eerste rit, ook als je rug opspeelt.
const leadHero = await inApp({ settings: { planStart: addDays(weekStart(localToday()), 7), eventDate: addDays(weekStart(localToday()), 252), eventKm: 216, eventHm: 4400, mids: [], injury: { on: true, kind: 'rug' } }, extra: { checkins: { [localToday()]: { rug: 8 } } }, notes: [], act: async ({ doc }) => {
  const r = { lens: doc().querySelector('.lens')?.textContent || '', shape: !!doc().querySelector('.mtn-lens'), advice: !!doc().querySelector('.advice') };
  byText(doc, /^Bekijk je eerste week$/, '.hero-acts')?.click(); r.week = doc().querySelector('#main').textContent.slice(0, 1500); return r;
} });
// De coach over je tijd: ja zeggen, nee zeggen, en twee magere weken.
const talkRun = (settings, extra, act) => inApp({ settings: { planStart: addDays(weekStart(localToday()), -28), eventDate: addDays(weekStart(localToday()), 223), eventKm: 216, eventHm: 4400, kidsMode: 'never', mids: [], avail: { free: [0, 45, 0, 45, 0, 0, 90], kids: [0, 45, 0, 45, 0, 0, 45] }, ...settings }, extra, notes: [], act: async ({ doc, w }) => {
  const card = () => doc().querySelector('.talk')?.textContent || '';
  const press = async (re) => { [...doc().querySelectorAll('.talk button')].find((b) => re.test(b.textContent))?.click(); await new Promise((r) => { setTimeout(r, 60); }); };
  return act({ card, press, st: w.kbm.state });
} });
const goodWeeks = { reviewed: Object.fromEntries([7, 14, 21, 28].map((n) => [addDays(weekStart(localToday()), -n), { compliance: 1, reasons: [], newLevel: 1 }])) };
const yesRes = await talkRun({}, goodWeeks, async ({ card, press, st }) => { const first = card(); await press(/Ja/); return { first, sun: st.settings.avail.free[6], after: card() }; });
const noRes = await talkRun({}, goodWeeks, async ({ card, press, st }) => { const first = card(); await press(/Dit is wat lukt/); return { first, sun: st.settings.avail.free[6], after: card() }; });
const newRes = await talkRun({ planStart: weekStart(localToday()) }, {}, async ({ card }) => card());
const twoAgo = [7, 14].map((n) => [addDays(weekStart(localToday()), -n), { compliance: 0.4, reasons: [], newLevel: 0.85 }]);
const lessRes = await talkRun({ planStart: addDays(weekStart(localToday()), -14), avail: { free: [0, 60, 0, 60, 0, 0, 120], kids: [0, 45, 0, 45, 0, 0, 45] } }, { reviewed: Object.fromEntries(twoAgo) }, async ({ card, press, st }) => { const first = card(); await press(/Maak het korter/); return { first, free: st.settings.avail.free.join(), after: card() }; });
// Kracht zelf afvinken, terugdraaien, en een training die later alsnog binnenkomt. Halve uurtjes, dus geen zware dag: dan staat er elke dag kracht, op welke dag je ook test.
const tickRes = await inApp({ settings: { planStart: addDays(weekStart(localToday()), -7), eventDate: addDays(weekStart(localToday()), 223), kidsMode: 'never', mids: [], gymMode: 'gym', gymDays: [0, 1, 2, 3, 4, 5, 6], avail: { free: Array(7).fill(30), kids: Array(7).fill(30) } }, extra: { overrides: { [localToday()]: { ride: { fn: 'z2', min: 45, lvl: 1, phase: 'basis', indoor: false }, gym: { fn: 'gym' } } } }, notes: [], act: async ({ doc, w }) => {
  openSteps(doc); const box = () => [...doc().querySelectorAll('.tick')].pop(); const wait = () => new Promise((r) => { setTimeout(r, 60); });
  const press = async () => { box().querySelector('button').click(); await wait(); };
  const chips = () => [...doc().querySelectorAll('.lens .chip')].map((x) => x.textContent).join();
  const r = { gym: w.kbm.dayPlan(localToday())?.sessions.some((x) => x.slot === 'gym'), start: box()?.textContent || '' };
  if (!box()) return r;
  await press(); r.done = chips(); r.saved = JSON.stringify(JSON.parse(localStorage.getItem('kbm.v1')).ticked); r.own = box().textContent;
  await press(); r.undone = chips(); r.again = box().textContent;
  const first = () => doc().querySelector('.tick'); first().querySelector('button').click(); await wait(); r.ride = chips(); r.rideSaved = Object.keys(JSON.parse(localStorage.getItem('kbm.v1')).tickedRide).join();
  const off = [...doc().querySelectorAll('#main button')].filter((x) => x.textContent === 'Toch niet gedaan'); r.offs = off.length; off[0]?.click(); await wait(); r.rideOff = chips(); return r;
} });
const tiredGym = await inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -7), eventDate: addDays(weekStart(localToday()), 223), kidsMode: 'never', mids: [], gymMode: 'gym', gymDays: [] }, extra: { overrides: { [localToday()]: { ride: null, gym: { fn: 'gym' } } } }, notes: [], act: async ({ doc }) => {
  const wait = () => new Promise((r) => { setTimeout(r, 80); }); const btn = (re) => [...doc().querySelectorAll('#main button')].find((b) => re.test(b.textContent)); const r = {};
  btn(/^Slecht/)?.click(); await wait(); r.before = doc().querySelector('#main').textContent;
  btn(/^Houd het plan$/)?.click(); await wait();
  btn(/^Gedaan$/)?.click(); await wait(); r.after = doc().querySelector('#main').textContent; r.undo = !!btn(/^Toch niet gedaan$/);
  btn(/^Toch niet gedaan$/)?.click(); await wait(); r.back = !!btn(/^Gedaan$/); return r;
} });
const tiredRide = await inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -7), eventDate: addDays(weekStart(localToday()), 223), kidsMode: 'never', mids: [], gymMode: 'none' }, extra: { overrides: { [localToday()]: { ride: { fn: 'sweetspot', min: 70, lvl: 1, phase: 'opbouw', indoor: true } } } }, notes: [], act: async ({ doc }) => {
  const wait = () => new Promise((r) => { setTimeout(r, 80); }); const btn = (re) => [...doc().querySelectorAll('#main button')].find((b) => re.test(b.textContent));
  btn(/^Slecht/)?.click(); await wait(); const r = { row: doc().querySelector('.next-row .nx')?.textContent || '' }; btn(/^Rustiger, \d/)?.click(); await wait(); r.after = doc().querySelector('#main').textContent; return r;
} });
const hurtActs = (rug) => inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -7), eventDate: addDays(weekStart(localToday()), 223), kidsMode: 'never', mids: [], gymMode: 'none', injury: { on: true, kind: 'rug' }, injuryAsked: true }, extra: { checkins: { [localToday()]: { rug } }, overrides: { [localToday()]: { ride: { fn: 'sweetspot', min: 70, lvl: 1, phase: 'opbouw', indoor: true } } } }, notes: [], act: async ({ doc }) => [...doc().querySelectorAll('.advice .btn')].map((b) => `${b.textContent}${b.classList.contains('primary') ? '*' : ''}`).join() });
const hurtMid = await hurtActs(5); const hurtFine = await hurtActs(2);
const lockBusy = await inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -28), eventDate: addDays(weekStart(localToday()), 202), kidsMode: 'never', mids: [], holidays: false, gymMode: 'none', avail: { free: [75, 75, 75, 75, 75, 90, 180], kids: [30, 30, 30, 30, 30, 45, 60] } }, notes: [], act: async ({ doc, w }) => {
  const wait = () => new Promise((r) => { setTimeout(r, 80); }); const t = localToday();
  const now = () => JSON.stringify(w.kbm.dayPlan(t).sessions.map((x) => [x.spec.fn, x.spec.min]));
  const btn = (re) => [...doc().querySelectorAll('#main button')].find((b) => re.test(b.textContent)); const r = { had: w.kbm.dayPlan(t).sessions.length };
  btn(/^Gedaan$/)?.click(); await wait(); r.a = now(); doc().querySelector('#nav [data-tab=week]').click(); await wait();
  btn(/^Drukke week/)?.click(); await wait(); r.b = now(); btn(/^Gewone week/)?.click(); await wait(); r.c = now(); return r;
} });
const pastHours = await inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -28), eventDate: addDays(weekStart(localToday()), 202), kidsMode: 'never', mids: [], holidays: false, avail: { free: [0, 60, 0, 60, 0, 75, 150], kids: [0, 45, 0, 45, 0, 45, 60] } }, notes: [], act: async ({ doc, w }) => {
  const wait = () => new Promise((r) => { setTimeout(r, 80); }); const cur = weekStart(localToday());
  const mins = (from, to) => JSON.stringify(w.kbm.weeks().filter((x) => x.start >= from && x.start < to).map((x) => w.kbm.weekPlan(x).days.map((d) => d.sessions.map((y) => [y.spec.fn, y.spec.min]))));
  const r = { past: mins('2000', cur), next: mins(addDays(cur, 7), '2100'), n: w.kbm.weeks().filter((x) => x.start < cur).length };
  doc().querySelector('#nav [data-tab=instellingen]').click(); await wait(); doc().querySelector('[data-set=week]').click(); await wait();
  [...doc().querySelectorAll('#main button')].find((b) => b.matches('.day-pick .daychip') && /^wo/.test(b.textContent)).click(); await wait();
  return { ...r, past2: mins('2000', cur), next2: mins(addDays(cur, 7), '2100') };
} });
const planOpen = [];
for (const avail of [[0, 45, 0, 45, 0, 0, 90], [0, 90, 60, 90, 0, 150, 210]]) {
  const start = addDays(weekStart(localToday()), -28);
  const acts = [2, 6, 9, 13, 16, 20, 23, 27].map((n) => ({ ...mtb, id: `p${n}`, type: 'Ride', start_date_local: `${addDays(localToday(), -n)}T10:00:00`, moving_time: (n === 6 ? 190 : 90) * 60, distance: 40000 }));
  planOpen.push(await inApp({ settings: { planStart: start, grow: start, rideNow: 135, eventDate: addDays(start, 146), eventKm: 240, kidsMode: 'never', mids: [], avail: { free: avail, kids: avail } }, notes: [], acts, act: async ({ doc }) => {
    doc().querySelector('#nav [data-tab=plan]').click(); await new Promise((r) => { setTimeout(r, 60); }); return { text: doc().querySelector('main').textContent };
  } }));
}
const lenRes = await inApp({ settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 139), kidsMode: 'never', mids: [] }, notes: [], act: async ({ doc, w }) => {
  const wait = () => new Promise((r) => { setTimeout(r, 60); });
  const wk = w.kbm.weeks().find((x) => x.number > 1 && !x.recovery && w.kbm.weekPlan(x).days.some((d) => d.sessions.some((y) => y.spec.fn === 'z2')));
  const at = w.kbm.weekPlan(wk).days.find((d) => d.sessions.some((y) => y.spec.fn === 'z2')); const i = at.d;
  const spec = () => w.kbm.dayPlan(at.date).sessions.find((x) => x.slot === 'ride').spec;
  const show = () => { doc().querySelector('#nav [data-tab=plan]').click(); doc().querySelector('#nav [data-tab=week]').click();
    for (let n = 0; n < 9 && !new RegExp(`Week ${wk.number},`).test(doc().querySelector('.weeknav').textContent); n++) doc().querySelector('.weeknav .btn:last-child').click(); doc().querySelectorAll('.day-h')[i].click(); };
  const btn = (re) => [...doc().querySelectorAll('.day-p .btn')].find((b) => re.test(b.textContent));
  const sheet = async (re) => { [...doc().querySelectorAll('dialog.sheet button')].find((b) => re.test(b.textContent)).click(); await wait(); // In een verborgen venster komt 'close' pas bij het volgende beeld: dan geven we hem zelf.
    for (const d of doc().querySelectorAll('dialog.sheet:not([open])')) d.dispatchEvent(new w.Event('close')); await wait(); };
  const r = { start: spec().min }; show();
  btn(/Korter of langer/).click(); await sheet(/^Langer$/); r.say = doc().querySelector('.step-s').textContent; await sheet(/Pas aan/); r.after = spec().min;
  show(); btn(/Korter of langer/).click(); await sheet(/^Korter$/); await sheet(/Pas aan/); r.back = spec().min; r.cleared = !w.kbm.state.overrides[at.date];
  show(); btn(/Maak er korte felle/).click(); await sheet(/Toch korte felle|Maak er korte felle/); r.hiit = spec().fn;
  show(); btn(/Maak rustig/).click(); await wait(); r.calm = `${spec().fn} ${spec().min}`;
  w.kbm.state.settings.injury = { on: true, kind: 'knie' }; w.kbm.state.checkins[localToday()] = { rug: 8 };
  show(); r.hurt = [btn(/^Korter/), btn(/HIIT/)].filter(Boolean).map((b) => b.textContent).join();
  return r;
} });
// Een halve marathon van een half jaar terug: de app kijkt verder terug en gebruikt hem.
const ranRes = await inApp({ settings: { eventSport: 'Run', eventKm: 42.2, eventHm: '', planStart: addDays(weekStart(localToday()), 7), ran: { km: 0, at: '2020-01-01' } }, notes: [], act: async ({ doc, w }) => {
  const day = (n) => addDays(localToday(), -n); const old = w.fetch; let asked = 0;
  const act = (n, m, km) => ({ id: `r${n}`, start_date_local: `${day(n)}T09:00:00`, type: 'Run', moving_time: m * 60, distance: km * 1000 });
  const json = (x) => new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } });
  w.kbm.state.settings.ran = null;
  w.fetch = async (u, o) => { if (!/\/activities/.test(u)) return old(u, o); const back = new RegExp(`newest=${day(121)}`).test(u); if (back) asked += 1; return json(back ? [act(180, 125, 21.3)] : [2, 5, 9, 12, 16].map((n) => act(n, 40, 7))); };
  const wait = () => new Promise((r) => { setTimeout(r, 200); });
  await w.kbm.loadData(); await wait(); await w.kbm.loadData(); await wait();
  doc().querySelector('#nav [data-tab=plan]').click();
  return { km: w.kbm.state.settings.ran?.km, asked, text: doc().querySelector('#main').textContent.slice(0, 900) };
} });
// Wat je al kunt: zelfde plan, met een halve marathon van drie weken terug in intervals.icu.
const fitRes = await inApp({ settings: { eventSport: 'Run', eventKm: 42.2, eventHm: '', planStart: addDays(weekStart(localToday()), 7) }, notes: [], act: async ({ doc, w }) => {
  const st = () => w.kbm.state; const day = (n) => addDays(localToday(), -n); const old = w.fetch;
  const acts = [[2, 40], [6, 40], [10, 40], [14, 40], [21, 120]].map(([n, m]) => ({ id: `a${n}`, start_date_local: `${day(n)}T09:00:00`, type: 'Run', moving_time: m * 60, icu_training_load: m }));
  const json = (x) => new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } });
  w.fetch = async (u, o) => (/\/activities/.test(u) ? json(acts) : /\/wellness/.test(u) ? json([{ id: day(1), ctl: 90, atl: 80 }]) : old(u, o));
  await w.kbm.loadData();
  const r = { fit: st().settings.fit.length, run: st().settings.fit[0]?.run, level: st().level };
  st().level = 1; r.first = w.kbm.weekPlan(w.kbm.weeks()[0]).days.flatMap((d) => d.sessions).find((x) => x.spec.fn === 'runlong')?.spec.min;
  doc().querySelector('#nav [data-tab=plan]').click(); r.plan = doc().querySelector('#main').textContent;
  await w.kbm.loadData(); r.again = st().settings.fit.length;
  st().settings.injury = { on: true, kind: 'knie' }; st().checkins[localToday()] = { rug: 8 };
  await w.kbm.loadData(); r.hurt = st().settings.fit.slice(-1)[0].run;
  return r;
} });

// De berg op het voorblad: twee tussendoelen, en acht dicht op elkaar met lange namen.
const heroOf = async (mids) => inApp({ settings: { planStart: '2091-01-01', eventDate: '2091-09-05', mids }, notes: [], act: async ({ doc }) => {
  const box = (r) => { const n = (k) => Number(r.getAttribute(k)); return { x: n('x'), y: n('y'), w: n('width'), h: n('height') }; };
  const b = [...doc().querySelectorAll('.mtn-sign rect')].map(box); let overlap = 0;
  b.forEach((p, i) => b.slice(i + 1).forEach((q) => { if (p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h) overlap++; }));
  doc().querySelector('.hero-count').click(); // je doelen staan achter het aftellen
  return { tab: doc().querySelector('#main').dataset.tab, days: doc().querySelector('.mtn-days')?.textContent || '', info: [...doc().querySelectorAll('.mtn-info')].map((x) => x.textContent).join(' ').replace(/\u2060/g, ''), names: [...doc().querySelectorAll('.mtn-sign')].map((x) => [...x.querySelectorAll('text')].map((y) => y.textContent).join(' ').replace(/\u2060/g, '')), top: [...doc().querySelectorAll('.mtn-label')].map((x) => x.textContent).join(' '), stops: doc().querySelectorAll('.mtn-stop').length, shown: b.length, overlap, outside: b.filter((p) => p.x < 0 || p.y < 0 || p.x + p.w > 360).length, rows: [...doc().querySelectorAll('.goal')].map((x) => [...x.children].map((y) => y.textContent).join(' ')).join(' | ') };
} });
const hero2 = await heroOf([{ name: 'Amstel Gold Race toerversie', date: '2091-04-17', km: 240 }, { name: 'Eiberrun', date: '2091-06-06', km: 21.1, sport: 'Run' }]);
const hero8 = await heroOf([3, 4, 5, 6].flatMap((m) => [5, 20].map((d) => ({ name: 'Zonnebloemstraatse Heuvellandtocht', date: `2091-0${m}-${String(d).padStart(2, '0')}`, km: 125 }))));
const heroDone = await heroOf([{ name: 'Eiberrun', date: '2020-06-06', km: 21.1, sport: 'Run' }, { name: 'Eiberrun', date: '2091-09-26', km: 21.1, sport: 'Run' }]);
const heroRes = { ...hero8, last: heroDone.rows, lastTab: heroDone.tab, few: hero2.names, top: hero2.top, days: hero2.days, info: hero2.info, rows: hero2.rows };
// Van een API-sleutel (tot versie 75) naar inloggen: de sleutel verdwijnt, het plan blijft.
const moveKey = (extra, remote) => inApp({ token: '', updatedAt: 5000, extra: { apiKey: 'oudesleutel', athleteName: 'T', overrides: { '2090-01-01': { why: 'ik' } }, sync: { 'kbm-x-ride': { id: 1, fp: 'f' } }, ...extra }, notes: [note(remote)], act: async ({ doc, w, calls }) => {
  const st = () => w.kbm.state; const main = doc().querySelector('main').textContent;
  const before = { landing: !!doc().querySelector('.landing'), goal: st().settings.eventDate, login: /Log één keer in/.test(main), stored: localStorage.getItem('kbm.v1').includes('oudesleutel') };
  await w.kbm.linkWith('nieuw'); await new Promise((r) => { setTimeout(r, 400); });
  return { before, after: { goal: st().settings.eventDate, own: !!st().overrides['2090-01-01'], sync: st().sync['kbm-x-ride']?.id, token: st().apiToken, gone: 'keyGone' in st(), asked: !!doc().querySelector('dialog[open]'), login: /Log één keer in/.test(doc().querySelector('main').textContent) }, wiped: calls.some((c) => c[0] === 'DELETE') };
} });
const keyKnown = await moveKey({ athleteIcu: 'i1' }, planB);
const keyOld = await moveKey({ wizardDone: false }, planB);
const keyNewer = await moveKey({ athleteIcu: 'i1' }, { ...planB, updatedAt: 9000 });
const keyOther = await moveKey({ athleteIcu: 'i2', athleteName: 'Ander' }, planB);
// Instellen: elk onderwerp opent en gaat terug naar het menu; tussendoelen tonen hun kilometers.
// Zelf gezegd dat je slecht sliep: dan staat rustiger vooraan. En op een rustdag klopt het antwoord ook.
const feltBad = (ride) => inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -7), eventDate: addDays(weekStart(localToday()), 223), kidsMode: 'never', mids: [], gymMode: 'none' }, extra: { overrides: { [localToday()]: { ride } }, checkins: { [localToday()]: { sleep: 'slecht' } } }, notes: [], act: async ({ doc }) => {
  doc().querySelector('[data-tab=vandaag]').click();
  return { first: doc().querySelector('main .btn.primary')?.textContent || '', coach: doc().querySelector('.coach')?.textContent || '' };
} });
// Al getraind vandaag, en er staat nog een zware rit: dan telt dat mee. Een kort rustig ritje vinkt die rit niet af.
const already = (acts) => inApp({ settings: { planStart: addDays(weekStart(localToday()), -7), eventDate: addDays(weekStart(localToday()), 223), kidsMode: 'never', mids: [], gymMode: 'none', holidays: false }, extra: { overrides: { [localToday()]: { ride: { fn: 'sweetspot', min: 60, lvl: 1, phase: 'basis', indoor: true }, gym: null, frozen: true } } }, notes: [], acts: acts.map((a, i) => ({ id: `m${i}`, start_date_local: `${localToday()}T07:30:00`, name: 'Ochtend', ...a })), well: [{ id: localToday(), ctl: 50, atl: 50, sleepSecs: 27000, sleepScore: 82, restingHR: 50 }], act: async ({ doc, w }) => {
  const rest = (n = 80) => new Promise((r) => { setTimeout(r, n); }); const q = (s) => doc().querySelector(s); const btn = (re) => [...doc().querySelectorAll('button')].find((b) => re.test(b.textContent.trim()));
  q('[data-tab=vandaag]').click(); await rest(); const st = w.kbm.state; const T = localToday();
  const o = { coach: q('.coach')?.textContent || '', btns: [...doc().querySelectorAll('.hero .advice .btn')].map((b) => b.textContent).join('|'), done: !!q('.hero-mtn .chip.ok'), brief: !!q('.hero > .fields.brief'), once: doc().querySelectorAll('.fields').length, sync: !!q('.hero-sync'), date: q('.hero-now h1')?.textContent || '' };
  if (btn(/^Dit was mijn training$/)) { btn(/^Dit was mijn training$/).click(); await rest(); o.mine = !!q('.hero-mtn .chip.ok'); }
  else if (btn(/^Rustiger/)) { btn(/^Rustiger/).click(); await rest(); o.fn = st.overrides[T]?.ride?.fn; o.open = !q('.hero-mtn .chip.ok'); }
  else if (btn(/^Vandaag anders$/)) { btn(/^Vandaag anders$/).click(); await rest(); btn(/^Kracht erbij$/)?.click(); await rest(); o.gym = st.overrides[T]?.gym?.fn; }
  return o;
} });
const alRun = await already([{ type: 'Run', moving_time: 3600, icu_training_load: 85 }]); const alGym = await already([{ type: 'WeightTraining', moving_time: 2700, icu_training_load: 25 }]);
const alRide = await already([{ type: 'Ride', moving_time: 1800, icu_training_load: 20, distance: 12000 }]); const alNone = await already([]);
const badRide = await feltBad({ fn: 'sweetspot', min: 70, lvl: 1, phase: 'opbouw', indoor: true });
const badRest = await feltBad(null);
// Een loper met weinig tijd hoort het als de lange loop voor zijn afstand kort blijft. En in Week kun je per ongeluk niets overslaan.
const shortRun = (min, ago = 35) => inApp({ token: '', settings: { eventName: 'Marathon', eventSport: 'Run', eventKm: 42.2, eventHm: '', runBase: 'weekly', planStart: addDays(weekStart(localToday()), -ago), eventDate: addDays(weekStart(localToday()), 174), kidsMode: 'never', mids: [], avail: { free: [0, min, 0, min, 0, 0, min * 2], kids: [0, min, 0, min, 0, 0, min * 2] } }, notes: [], act: async ({ doc }) => {
  doc().querySelector('[data-tab=plan]').click(); const reach = doc().querySelector('.reach')?.textContent || ''; const slider = doc().querySelector('.plan-mtn .mtn-slide'); const peek = () => doc().querySelector('.peek')?.textContent || ''; const p0 = peek(); slider.value = Number(slider.value) + 3; slider.dispatchEvent(new Event('input')); const p1 = peek(); const rows7 = doc().querySelectorAll('.peek li').length; const pickBar = () => doc().querySelector('.plan-mtn .mtn'); const rayWas = doc().querySelector('.plan-mtn .mtn-lens-l').getAttribute('d'); const box7 = pickBar().getBoundingClientRect(); pickBar().dispatchEvent(new (doc().defaultView.MouseEvent)('click', { bubbles: true, clientX: box7.right - box7.width * 0.08, clientY: box7.top + box7.height / 2 })); const synced = `Week ${Number(slider.value) + 1}`; const p2 = peek(); const ray = doc().querySelector('.plan-mtn .mtn-lens-l').getAttribute('d') !== rayWas; const flag = doc().querySelectorAll('.peek-goal .peek-flag').length; const goalKm = doc().querySelector('.peek-goal .peek-m')?.textContent || '';
  doc().querySelector('[data-tab=voortgang]').click(); const way = !!doc().querySelector('.pg-way .mtn-todo');
  doc().querySelector('[data-tab=week]').click(); const slope = doc().querySelectorAll('.wk-slope .wk-todo path').length; const order = [...doc().querySelectorAll('main > .days, main > .busy')].map((x) => x.className.split(' ').pop()).join(); return { p2, synced, ray, flag, goalKm, p0, p1, rows7, slope, order, wide: doc().defaultView.innerWidth >= 1000, way, reach, x: doc().querySelectorAll('.day-x').length, arrows: doc().querySelectorAll('.day-h .day-c').length };
} });
// Vorige week alleen de donderdag gedaan: in de klim kleurt dan alleen die dag, niet de dinsdag die je oversloeg.
const missed = await inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -35), eventDate: addDays(weekStart(localToday()), 174), kidsMode: 'never', mids: [], gymMode: 'none', holidays: false, avail: { free: [0, 60, 0, 60, 0, 0, 120], kids: [0, 60, 0, 60, 0, 0, 120] } }, extra: { tickedRide: { [addDays(weekStart(localToday()), -4)]: true } }, notes: [], act: async ({ doc }) => {
  doc().querySelector('[data-tab=week]').click(); doc().querySelector('[aria-label="Week terug"]').click(); const svg = doc().querySelector('.wk-slope');
  return { at: [...svg.querySelectorAll('clipPath rect')].map((r) => Math.round((Number(r.getAttribute('x')) / svg.viewBox.baseVal.width) * 7)), me: Math.round((parseFloat(svg.querySelector('.mtn-me').getAttribute('transform').slice(10)) / svg.viewBox.baseVal.width) * 7) };
} });
const runLittle = await shortRun(30); const runEnough = await shortRun(90); const runFresh = await shortRun(30, 7);
const appMenu = await inApp({ settings: { mids: [{ name: 'Halve', date: addDays(GOAL, -100), km: 21.1, sport: 'Run' }] }, notes: [], act: async ({ doc, w }) => {
  const rest = (ms = 60) => new Promise((r) => { setTimeout(r, ms); });
  const q = (s) => doc().querySelector(s);
  q('[data-tab=instellingen]').click();
  const keys = [...doc().querySelectorAll('[data-set]')].map((b) => b.dataset.set); const bad = [];
  const sum = q('[data-set=mids]').textContent; let stops = '';
  for (const k of keys) {
    const title = q(`[data-set=${k}] .set-t`).textContent;
    q(`[data-set=${k}]`).click(); await rest();
    if (q('.set-head h2')?.textContent !== title || !q('.set-body').children.length) bad.push(k);
    if (k === 'mids') stops = [...doc().querySelectorAll('.mid-item')].map((x) => `${x.querySelector('.mid-name').textContent} ${x.querySelector('.mid-km').textContent}`).join();
    q('.set-back').click(); for (let i = 0; i < 20 && !q('[data-set]'); i++) await rest();
    if (!q('[data-set]')) bad.push(`${k} terug`);
  }
  q('[data-set=goal]').click(); await rest(); w.history.back(); await rest(300);
  const swipe = !!q('[data-set]'); const on = () => q('#main').dataset.tab;
  q('[data-tab=week]').click(); await rest(); q('[data-tab=voortgang]').click(); await rest(); const went = [on()];
  for (let i = 0; i < 2; i++) { w.history.back(); await rest(300); went.push(on()); }
  return { n: keys.length, bad: bad.join(), sum, stops, swipe, went: went.join() };
} });
const appPick = await inApp({ notes: [note(plan)], act: async ({ doc }) => {
  const rest = () => new Promise((r) => { setTimeout(r, 200); });
  const pick = async (sel, re) => { const s = doc().querySelector(sel); s.value = [...s.options].find((o) => re.test(o.text)).value; s.dispatchEvent(new Event('change', { bubbles: true })); await rest(); };
  const n = (q) => doc().querySelectorAll(q).length;
  doc().querySelector('[data-tab=instellingen]').click(); doc().querySelector('[data-set=goal]').click(); await rest();
  const seen = [n('.pick-goal select')];
  await pick('.pick-goal select', /Amstel/); seen.push(n('.pick-goal .pick-route'));
  await pick('.pick-goal .pick-route', /240/); seen.push(n('.pick-goal select'), n('.pick-done.pick-goal'));
  doc().querySelector('.pick-done.pick-goal button').click(); await rest(); seen.push(n('.pick-goal .pick-route'));
  return seen;
} });
// De schakelaar van je blessure: uit, terug aan, en de vraag na vijf goede dagen.
const injSwitch = async (days, rug = 2) => inApp({ settings: { planStart: weekStart(localToday()), injury: { on: true, kind: 'knie' }, injuryAsked: true }, notes: [], extra: { checkins: { [addDays(localToday(), -days)]: { rug } } }, act: async ({ w, doc }) => {
  await w.kbm.loadData(); doc().querySelectorAll('dialog[open]').forEach((d) => d.close());
  const q = (s) => doc().querySelector(s); const inj = () => w.kbm.state.settings.injury; const r = { ask: q('.inj-ask p')?.textContent || '', sw: q('.rug .switch')?.getAttribute('aria-checked') };
  [...doc().querySelectorAll('.inj-ask button')].find((b) => b.textContent === 'Nog niet')?.click(); r.later = `${!!q('.inj-ask')} ${inj().on}`;
  q('.rug .switch').click(); r.off = `${inj().on} ${q('.rug .switch')?.getAttribute('aria-checked')} ${!!q('[aria-label="Hoe is je knie"]')}`; r.text = q('.rug.off')?.textContent || '';
  q('.rug .switch').click(); r.on = `${inj().on} ${q('.rug .switch')?.getAttribute('aria-checked')} ${q('[aria-label="Hoe is je knie"] .on')?.textContent}`;
  inj().on = false; inj().offAt = addDays(localToday(), -1); await w.kbm.loadData(); r.next = !!q('.inj-head');
  return r;
} });
const injRes = { five: await injSwitch(5), four: await injSwitch(4), bad: await injSwitch(9, 5) };
const rugOf = ({ w }) => w.kbm.state.settings.injury.on;
const oldRug = await inApp({ cloudSeen: false, notes: [note({ ...plan, settings: { ...plan.settings, injury: { on: true, kind: 'rug' } } })], act: rugOf });
const keptRug = await inApp({ cloudSeen: false, notes: [note({ ...plan, checkins: { '2026-12-01': { rug: 5 } }, settings: { ...plan.settings, injury: { on: true, kind: 'rug' } } })], act: rugOf });
// Halverwege de wizard: nog geen plan en niets bewaard in je account. Pas na Klaar.
let setupTurn; let setupAsks = '';
const setupRes = await inApp({ notes: [], settings: { gymMode: 'none', gymDays: [], gymOpen: true, powerOpen: true }, extra: { setup: { step: 0 } }, act: async ({ doc, w, calls }) => {
  const tick = (ms = 60) => new Promise((r) => { setTimeout(r, ms); });
  const btn = (re, root) => [...(root || doc()).querySelectorAll('button')].find((b) => re.test(b.textContent));
  const wz = () => doc().getElementById('wizard');
  const card = () => Number(/Maak je plan af/.test(doc().querySelector('main').textContent));
  w.kbm.state.updatedAt = Date.now();
  const asks = [];
  const out = `dicht:${card()}/${calls.length}`;
  btn(/^Maak je plan af/).click(); await tick();
  btn(/^Hardlopen/, wz()).click(); await tick();
  const run = w.kbm.state.settings; const sport = run.eventName || run.eventDate ? 'blijft staan' : run.eventSport;
  btn(/^Fietsen/, wz()).click(); await tick();
  const back = w.kbm.state.settings.eventName;
  for (let i = 0; i < 12 && wz(); i++) {
    // 'Hoe fit ben je nu?' wil eerst een antwoord
    if (/Hoe fit/.test(wz().querySelector('h2').textContent)) { btn(/^2 tot 6 uur/, wz()).click(); await tick(); btn(/^2 tot 3/, wz()).click(); await tick(); }
    if (/Je spullen/.test(wz().querySelector('h2').textContent)) {
      btn(/^Volgende/, wz()).click(); await tick(); asks.push(wz().querySelector('.miss-t')?.textContent);
      btn(/^Nee$/, wz().querySelector('[aria-labelledby=tr-q]')).click(); await tick(); asks.push(w.kbm.state.settings.trainer);
      btn(/^Volgende/, wz()).click(); await tick(); asks.push(wz().querySelector('.miss-t')?.textContent);
      btn(/^Ja$/, wz().querySelector('[aria-labelledby=pm-q]')).click(); await tick(); asks.push(w.kbm.state.settings.outdoorPower);
    }
    if (/kracht/i.test(wz().querySelector('h2').textContent)) {
      asks.push(wz().querySelectorAll('[aria-labelledby=gym-q] [aria-checked=true]').length); btn(/^Volgende/, wz()).click(); await tick(); asks.push(wz().querySelector('.miss-t')?.textContent);
      btn(/^Thuis$/, wz()).click(); await tick(); asks.push(w.kbm.state.settings.gymMode);
      btn(/^Volgende/, wz()).click(); await tick(); asks.push(/minstens één dag/.test(wz().querySelector('.miss-t')?.textContent)); wz().querySelectorAll('.wiz-body .daychip')[1].click(); await tick();
    }
    w.kbm.state.turn = null; btn(/^(Volgende|Naar mijn plan)$/, wz()).click(); await tick();
  }
  setupTurn = w.kbm.state.turn; setupAsks = asks.join('|');
  return `${out} sport:${sport}, terug:${back} open:${card()}/${Number(!w.kbm.state.setup)}`;
} });

// De widget in een nagebootste Scriptable: inloggen, terugkomen, gegevens ophalen.
const widgetText = await (await fetch('../widget/bergop-widget.js', { cache: 'no-store' })).text();
async function runWidget({ store = {}, query = {}, inWidget = false, family = 'medium', reply = () => ({ json: [] }), choose = 0, param = null, opts, gate = '' } = {}) {
  const seen = { texts: [], alerts: [], opened: [], calls: [], url: null };
  const bag = () => new Proxy(function f() {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 1 : k in t ? t[k] : bag()), set: (t, k, v) => { t[k] = v; return true; }, apply: () => bag(), construct: () => bag() });
  const stack = () => ({ addStack: stack, addText: (s) => { seen.texts.push(s); return bag(); }, addSpacer() {}, addImage: bag, layoutVertically() {}, centerAlignContent() {}, bottomAlignContent() {}, setPadding() {}, presentMedium: async () => {} });
  const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
  const g = {
    Keychain: { contains: (k) => k in store, get: (k) => store[k], set: (k, v) => { store[k] = v; }, remove: (k) => { delete store[k]; } },
    config: { runsInWidget: inWidget, runsInApp: !inWidget, widgetFamily: inWidget ? family : undefined },
    args: { queryParameters: query, widgetParameter: param },
    UUID: { string: () => crypto.randomUUID().toUpperCase() },
    Data: { fromString: (s) => ({ toBase64String: () => b64(new TextEncoder().encode(s)) }), fromBytes: (a) => ({ toBase64String: () => b64(a) }), fromBase64String: (s) => { seen.logo = s; return {}; } }, Image: { fromData: (x) => x },
    Alert: class { addAction() {} addCancelAction() {} async present() { seen.alerts.push(`${this.title}: ${this.message}`); return choose; } },
    Safari: { open: (u) => { seen.opened.push(u); } },
    Request: class { constructor(u) { this.url = u; } async loadJSON() { seen.calls.push(this); const r = reply(this.url, this); this.response = { statusCode: r.status || 200 }; return r.json; } },
    ListWidget: class { constructor() { Object.assign(this, stack()); } },
    Script: { name: () => 'Bergop é', setWidget: (w) => { seen.url = w.url; }, complete() {} },
    URLScheme: { forRunningScript: () => 'scriptable:///run/Bergop' },
    Device: { screenSize: () => ({ width: 390, height: 844 }) },
    Color: Object.assign(function Color() {}, { white: () => ({}), dynamic: () => ({}) }), Size: function Size() {}, Rect: function Rect() {}, Point: function Point() {}, Path: bag(), Font: bag(), DrawContext: bag(),
  };
  const mod = {};
  new Function('module', ...Object.keys(g), widgetText.replace(/const GATE = '.*';/, `const GATE = '${gate}';`))(mod, ...Object.values(g));
  await mod.exports(opts);
  return { ...seen, store };
}
const wLogin = await runWidget({ store: { 'bergop.intervals.key': 'oud' } });
const wUrl = new URL(wLogin.opened[0] || 'https://x/');
const wPending = JSON.parse(wLogin.store['bergop.intervals.login'] || '{}');
const wChallenge = await challengeFor(wPending.verifier || '');
const wState = wUrl.searchParams.get('state') || '';
const { backUrl } = await import('../widget/login.js');
const wBack = backUrl(`?code=c%2B1&state=${encodeURIComponent(wState)}`);
const wPlan = [{ updatedAt: 1, settings: { eventDate: '2090-01-01', summitName: 'Oud' } }, { updatedAt: 2, settings: { eventDate: '2091-01-01', summitName: 'Horn' } }];
const wReply = (u) => (/oauth\/token/.test(u) ? { json: { access_token: 'tok' } } : /oldest=2000-01-01/.test(u) ? { json: wPlan.map((x) => ({ description: `Tekst\n\n${JSON.stringify(x)}` })) } : { json: [] });
const wDone = await runWidget({ store: { ...wLogin.store }, query: { code: 'c+1', state: wState }, reply: wReply });
const wOther = await runWidget({ store: { ...wLogin.store }, query: { code: 'c', state: 'anders' }, reply: wReply });
const wNone = await runWidget({ inWidget: true, store: { 'bergop.intervals.key': 'oud' } });
const wRevoked = await runWidget({ inWidget: true, store: { 'bergop.intervals.token': 't' }, reply: () => ({ status: 401, json: { error: 'x' } }) });
const wDown = await runWidget({ inWidget: true, store: { 'bergop.intervals.token': 't', 'bergop.goal': '{"date":"2091-01-01","name":"de Horn"}' }, reply: () => { throw new Error('offline'); } });
const wIn = { inWidget: true, store: { 'bergop.intervals.token': 't' }, reply: wReply };
const wTap = [await runWidget(wIn), await runWidget({ ...wIn, param: ' Mijn Bergop ' }), await runWidget({ ...wIn, param: 'Bergop', family: 'accessoryRectangular' }), await runWidget({ inWidget: true, param: 'app' }), await runWidget({ ...wIn, param: 'Web ' })].map((w) => w.url);
const wIn1 = await runWidget(wIn);
const wOld = { eventDate: '2091-05-05', countdownTo: 'de Vaste' };
const wFixed = [
  await runWidget({ inWidget: true, opts: wOld }), await runWidget({ ...wIn, opts: wOld, reply: () => ({ json: [] }) }),
  await runWidget({ inWidget: true, opts: wOld, store: { 'bergop.intervals.token': 't', 'bergop.goal': '{"date":"2091-01-01","name":"de Horn"}' }, reply: () => ({ status: 401, json: { error: 'x' } }) }),
  await runWidget({ ...wIn, reply: (u) => (/oldest=2000-01-01/.test(u) ? { json: [{ wipedAt: 5 }, { updatedAt: 9, settings: { eventDate: '2090-01-01' } }].map((x) => ({ description: JSON.stringify(x) })) } : { json: [] }) }),
];
// De inlogpoort, met een nagebootst Cloudflare en intervals.icu.
const G = 'https://poort.test';
const wGate = (block) => (u, r) => (!u.startsWith(G) ? (/athlete\/0$/.test(u) ? { json: { id: 'i7', name: 'Merijn' } } : wReply(u)) : block ? { status: 403, json: { blocked: true } } : { json: /token/.test(u) ? { access_token: 'tok' } : { ok: JSON.parse(r.body).id === 'i7' } });
const wTok = { 'bergop.intervals.token': 't' };
const wG = {
  login: await runWidget({ gate: G, store: { ...wLogin.store }, query: { code: 'c', state: wState }, reply: wGate(false) }),
  loginNo: await runWidget({ gate: G, store: { ...wLogin.store }, query: { code: 'c', state: wState }, reply: wGate(true) }),
  no: await runWidget({ gate: G, inWidget: true, store: { ...wTok }, reply: wGate(true) }),
  down: await runWidget({ gate: G, inWidget: true, store: { ...wTok }, reply: (u, r) => { if (u.startsWith(G)) throw new Error('weg'); return wGate(false)(u, r); } }),
};
// De dag op de widget: rustdag, training, gedaan, en iets buiten je schema.
const wDay = async (events, acts, family = 'medium') => (await runWidget({ inWidget: true, family, store: { 'bergop.intervals.token': 't' }, reply: (u) => (/oldest=2000-01-01/.test(u) ? wReply(u) : { json: /activities/.test(u) ? acts : /\/events/.test(u) ? events : {} }) })).texts.join('|');
const wEv = (n, name, type = 'Ride') => ({ category: 'WORKOUT', type, name, moving_time: 3000, start_date_local: `${addDays(localToday(), n)}T09:00:00`, description: '- 10m 50%\n- 30m 70%\n#kbm' });
const wMix = wEv(2, "Mixrit 50' (binnen)"); const wZ2 = wEv(0, "Z2 duur 50'"); const wMtb = { ...mtb, average_heartrate: 122, lthr: 160 };
const wCal = { ...wEv(0, "Fietsen 50 min"), description: `${wZ2.description}\n#kbm-naam:Z2 duur 50'` };
const wGold = (title) => ({ ...wEv(0, title), description: `${wZ2.description}\n#kbm-naam:Parcoursverkenning (binnen)` });
const wLook = { gold: await wDay([wGold('Parcoursverkenning')], []), goldNot: await wDay([wGold('Fietsen 50 min')], []), cal: await wDay([wCal], []), rest: await wDay([wMix], []), extra: await wDay([wMix], [wMtb]), extraSmall: await wDay([wMix], [wMtb], 'small'), plan: await wDay([wZ2], []), done: await wDay([wZ2], [wMtb]),
  short: await wDay([wZ2], [{ ...wMtb, moving_time: 600 }]), ebike: await wDay([wZ2], [{ ...wMtb, type: 'EBikeRide' }]), both: await wDay([wZ2], [wMtb, { ...wMtb, id: 'm2', type: 'Run', name: 'Lunchloop', moving_time: 1900 }]),
  gym: await wDay([wEv(0, 'Gym: krachtrondje', 'WeightTraining')], [wMtb]), gymDone: await wDay([wEv(0, 'Gym: krachtrondje', 'WeightTraining'), wMix], [{ id: 'g', type: 'WeightTraining', moving_time: 1740 }]), lock: await wDay([wMix], [wMtb], 'accessoryRectangular'), large: await wDay([wMix], [wMtb], 'large'), empty: await wDay([], [{ type: 'Ride' }]) };
// Gymdag, na je training, zonder internet en de dag van je doel.
const wStep = { gym: wEv(0, 'Gym: krachtrondje', 'WeightTraining') };
const wGoalDay = (settings, extra = {}) => ({ json: [{ description: JSON.stringify({ updatedAt: 9, settings, ...extra }) }] });
const wGoal = { eventDate: '2091-01-01', summitName: 'Horn' };
const wDay2 = async ({ events = [], acts = [], family = 'medium', settings = wGoal, extra, store = {}, down = false }) => {
  const w = await runWidget({ inWidget: true, family, store: { 'bergop.intervals.token': 't', ...store }, reply: (u) => {
    if (down) throw new Error('offline');
    return /oldest=2000-01-01/.test(u) ? wGoalDay(settings, extra) : { json: /activities/.test(u) ? acts : /\/events/.test(u) ? events : {} };
  } });
  return { text: w.texts.join('|'), store: w.store };
};
const wRace = { eventDate: localToday(), eventName: 'Radmarathon', summitName: 'Horn', eventKm: 216, eventHm: 4400 };
const wNew = { gym: await wDay2({ events: [wStep.gym, wMix] }), gymSmall: await wDay2({ events: [wStep.gym, wMix], family: 'small' }),
  both: await wDay2({ events: [wZ2, wStep.gym, wMix] }), rode: await wDay2({ events: [wZ2, wStep.gym, wMix], acts: [wMtb] }),
  ticked: await wDay2({ events: [wZ2, wStep.gym, wMix], acts: [wMtb], extra: { ticked: { [localToday()]: true } } }),
  own: await wDay2({ events: [wZ2, wMix], extra: { tickedRide: { [localToday()]: true } } }), open: await wDay2({ events: [wZ2, wMix] }),
  small: await wDay2({ events: [wZ2, wMix], acts: [wMtb], family: 'small' }), race: await wDay2({ settings: wRace }), raceSmall: await wDay2({ settings: wRace, family: 'small' }),
  raceLock: await wDay2({ settings: wRace, family: 'accessoryRectangular' }), raced: await wDay2({ settings: wRace, events: [wZ2], acts: [wMtb] }),
  mid: await wDay2({ settings: { ...wGoal, mids: [{ name: 'Heuvelrit', date: localToday(), km: 150, hm: 1500 }] } }) };
const wKeep = wNew.both.store['bergop.last']; const wAged = (ms) => ({ 'bergop.last': JSON.stringify({ ...JSON.parse(wKeep), at: Date.now() - ms }) });
wNew.off = await wDay2({ down: true, store: { ...wNew.both.store } });
wNew.old = await wDay2({ down: true, store: wAged(8 * 864e5) });
wNew.offRode = await wDay2({ down: true, store: { 'bergop.last': JSON.stringify({ ...JSON.parse(wNew.rode.store['bergop.last']), at: Date.now() - 864e5 }) } });
wG.later = await runWidget({ gate: G, inWidget: true, store: { ...wG.no.store }, reply: wGate(true) });
async function gateApp(answer) {
  const seen = [];
  const gate = (u, o) => { if (!u.startsWith(G)) { seen.push(o.method); return new Response('{}'); } seen.push(JSON.parse(o.body)); return answer(); };
  return inApp({ notes: [], gate, act: async ({ doc }) => {
    await new Promise((r) => { setTimeout(r, 300); });
    const info = /houdt bij wie/.test(doc().body.textContent);
    return { seen, info, text: doc().body.textContent, stored: localStorage.getItem('kbm.v1') };
  } });
}
// Alles wissen langs de poort: gelukt, en bij een storing waarbij je ervan afziet.
const wipeGate = async (up) => {
  const seen = [];
  const gate = (u, o) => { if (u.startsWith(G)) seen.push(JSON.parse(o.body)); return new Response('{}', { status: up || u.endsWith('/check') ? 200 : 500 }); };
  return inApp({ notes: [note(plan)], gate, act: async (x) => {
    let asks = 0; x.w.confirm = () => { asks += 1; return up || asks === 1; };
    await x.click('Alles wissen', up);
    return { ...after(x), seen, asks, button: [...x.doc().querySelectorAll('button')].some((b) => b.textContent === 'Alles wissen' && !b.disabled) };
  } });
};
const appLeave = await wipeGate(true); const appLeaveNo = await wipeGate(false);
const gApp = {
  ok: await gateApp(() => new Response('{"ok":true}')), no: await gateApp(() => new Response('{"blocked":true}', { status: 403 })),
  down: await gateApp(() => { throw new TypeError('Failed to fetch'); }), odd: await gateApp(() => new Response('<h1>403</h1>', { status: 403 })),
};
// Geblokkeerd met "wis": de app maakt het account leeg, meldt dat en gaat dicht. Bij een storing blijft alles klaar voor de volgende keer.
const emptyGate = (fail) => { const seen = []; return inApp({ notes: [note(plan)], fail, gate: (u, o) => { seen.push(u.startsWith(G) ? u.slice(G.length) : 'intrekken'); return u.endsWith('/check') ? new Response('{"blocked":true,"wis":true}', { status: 403 }) : new Response('{"ok":true}'); }, act: async ({ doc, calls }) => {
  for (let i = 0; i < 200 && !/Geen toegang/.test(doc().body.textContent); i++) await new Promise((r) => { setTimeout(r, 25); });
  return { seen, calls: calls.map(([m, id, b]) => ({ m, id, b })), text: doc().body.innerText, stored: localStorage.getItem('kbm.v1') };
} }); };
const emptied = await emptyGate(false); const emptiedNo = await emptyGate(true);
// De Worker zelf.
async function runPoort() {
  const kv = new Map(); const out = []; const r = {}; let athlete = { id: 'i7', name: 'Merijn' };
  const env = { CLIENT_SECRET: 'geheim', LIJST: { get: async (k) => kv.get(k) ?? null, put: async (k, v, o) => { kv.set(k, v); if (o) r.ttl = o.expirationTtl; }, delete: async (k) => { kv.delete(k); } } };
  const call = async (path, body, { origin = 'https://bergop.cc', e = env, method = 'POST' } = {}) => {
    const res = await poort.fetch({ method, url: G + path, headers: new Headers(origin ? { 'X-O': origin } : {}), json: async () => JSON.parse(JSON.stringify(body)) }, e);
    return { status: res.status, body: await res.json().catch(() => null), cors: res.headers.get('Access-Control-Allow-Origin') };
  };
  const get = Headers.prototype.get; Headers.prototype.get = function g(k) { return get.call(this, k === 'Origin' ? 'X-O' : k); }; // Origin mag je in een browser niet zelf zetten
  const real = window.fetch;
  window.fetch = async (u, o) => { out.push([String(u), o]); return new Response(JSON.stringify({ access_token: 'tok', athlete })); };
  try {
    const body = { code: 'c', code_verifier: 'v', redirect_uri: 'https://bergop.cc/' };
    r.app = await call('/check', { id: 'i7', name: ' Mer\nijn ' }); r.kvApp = JSON.parse(kv.get('gebruiker:i7'));
    r.login = await call('/token', body); r.sent = new URLSearchParams(out[0][1].body);
    await call('/check', { id: 'i7', name: 'Iemand anders' }); r.kv = JSON.parse(kv.get('gebruiker:i7'));
    r.badBack = await call('/token', { ...body, redirect_uri: 'https://elders.nl/' });
    r.badId = await call('/check', { id: 'blok:i7' }); r.foreign = await call('/check', { id: 'i7' }, { origin: 'https://elders.nl' });
    r.widget = await call('/check', { id: 'i7' }, { origin: '' }); r.noKv = await call('/check', { id: 'i7' }, { e: {} });
    r.options = await call('/check', null, { method: 'OPTIONS' });
    kv.set('blok', 'i80\ni8 Tom\n'); athlete = { id: 'i8', name: 'X' }; out.length = 0;
    r.blockedLogin = await call('/token', body); r.revoked = out.some(([u, o]) => /disconnect-app/.test(u) && o.method === 'DELETE');
    r.blockedCheck = await call('/check', { id: 'i8', name: 'X' }); r.noted = kv.has('gebruiker:i8');
    kv.delete('blok'); r.back = await call('/check', { id: 'i8', name: 'X' });
    // Alles wissen: de Worker vraagt intervals.icu wie het is; een meegestuurd nummer telt niet.
    const real2 = window.fetch; let who = { id: 'i8' }; out.length = 0;
    window.fetch = async (u, o) => { out.push([String(u), o]); return who ? new Response(JSON.stringify(who)) : new Response('{}', { status: 401 }); };
    kv.set('blok', 'i8');
    r.wis = await call('/wis', { token: 'mijn', id: 'i7' }); r.wisLeft = [...kv.keys()].sort().join(); r.wisAuth = out[0][1].headers.Authorization; r.wisBlocked = await call('/check', { id: 'i8', name: 'X' });
    // Blokkeren met "wis": nog één keer inloggen, leegmaken, en dan het vinkje.
    const lijst = 'i8 Wissink\r\nTom 2 i9  Wis\r\n'; kv.set('blok', lijst); kv.set('gebruiker:i9', '{}'); who = { id: 'i9' }; const login9 = () => { window.fetch = async (u, o) => { out.push([String(u), o]); return new Response(JSON.stringify(/oauth\/token/.test(u) ? { access_token: 'tok9', athlete: { id: 'i9', name: 'Y' } } : who)); }; return call('/token', body); };
    out.length = 0; r.w9 = { check: await call('/check', { id: 'i9' }), login: await login9() }; r.w9.kept = !out.some(([u]) => /disconnect/.test(u)); r.w9.done = await call('/gewist', { token: 'tok9', id: 'i7' }); r.w9.mark = kv.get('gewist:i9'); r.w9.name = kv.has('gebruiker:i9');
    r.w9.after = await call('/check', { id: 'i9' }); r.w9.again = await login9(); r.w9.twice = await call('/gewist', { token: 'tok9' }); who = { id: 'i8' }; r.w9.plain = await call('/gewist', { token: 'x' }); r.w9.same = kv.get('blok') === lijst; who = { id: 'i7' }; r.w9.free = await call('/gewist', { token: 'x' }); r.w9.i7 = kv.has('gewist:i7') || kv.has('gewist:i8'); kv.set('blok', 'i8'); r.w9.back = (await call('/check', { id: 'i9' })).status; r.w9.tidy = !kv.has('gewist:i9'); kv.delete('gebruiker:i9');
    window.fetch = async (u, o) => { out.push([String(u), o]); return who ? new Response(JSON.stringify(who)) : new Response('{}', { status: 401 }); };
    who = null; r.wisBad = await call('/wis', { token: 'nep' }); r.wisNone = await call('/wis', { id: 'i7' }); r.wisStill = kv.has('gebruiker:i7');
    { const chk = async (id) => (await call('/check', { id })).body.goud; const g = r.gold = { today: new Date().toISOString().slice(0, 10) }; g.none = await chk('i5'); kv.set('goud', 'gebruiker:i5\ni8, i55 Tom'); g.first = await chk('i5'); g.place = []; kv.set('goud', '<nummer>\nTom 2 i55\n\ni5, i8'); for (const id of ['i55', 'i5']) g.place.push((await call('/check', { id })).body.plek); kv.set('goud', 'gebruiker:i5\ni8, i55 Tom'); g.kv = JSON.parse(kv.get('gebruiker:i5')).goud; g.part = await chk('i55'); g.no = await chk('i6');
      kv.set('gebruiker:i5', JSON.stringify({ naam: 'A', eerst: '2026-11-01', laatst: '2026-11-02', bron: 'app', goud: '2026-11-02' })); g.old = await chk('i5'); g.blocked = await chk('i8'); kv.set('goud', 'i55'); g.off = await chk('i5'); g.offKv = JSON.parse(kv.get('gebruiker:i5')).goud; g.same = kv.get('goud'); for (const k of ['goud', 'gebruiker:i5', 'gebruiker:i55', 'gebruiker:i6']) kv.delete(k); }
    // De ROUVY-lijst: niet zonder inlog, niet voor een geblokkeerd account, en netjes leeg als hij er nog niet staat.
    r.listNo = [await call('/ritten', {}), await call('/ritten', { token: 'nep' })];
    who = { id: 'i8' }; r.listBlocked = await call('/ritten', { token: 'x' }); who = { id: 'i7' }; r.listEmpty = await call('/ritten', { token: 'x' });
    kv.set('ritten:rouvy', '[{"naam":"A"}]'); r.list = await call('/ritten', { token: 'x' }); kv.set('ritten:rouvy', '[{'); r.listBad = await call('/ritten', { token: 'x' });
    window.fetch = real2;
  } finally { window.fetch = real; Headers.prototype.get = get; }
  return r;
}
const wk = await runPoort();
const goldRun = (answer, had) => inApp({ notes: [note(plan)], extra: had ? { gold: had } : {}, gate: () => answer(), act: async ({ w, doc, calls }) => {
  const read = () => JSON.parse(w.localStorage.getItem('kbm.v1')); for (let i = 0; i < 200 && read().gold === had && i * 10 < 900; i++) await new Promise((r) => { setTimeout(r, 10); });
  [...doc().querySelectorAll('nav button')].find((b) => /Instellen/.test(b.textContent)).click(); await new Promise((r) => { setTimeout(r, 60); }); const acc = [...doc().querySelectorAll('main button, main summary')].find((b) => /Gekoppeld/.test(b.textContent)); acc?.click(); await new Promise((r) => { setTimeout(r, 60); });
  return { gold: read().gold, text: doc().body.textContent.slice(doc().body.textContent.search(/Goud staat aan|$/)), sent: JSON.stringify(calls) };
} });
const goldApp = { on: await goldRun(() => new Response('{"ok":true,"goud":"2026-01-07"}')), off: await goldRun(() => new Response('{"ok":true}'), '2026-01-07'), down: await goldRun(() => new Response('x', { status: 500 }), '2026-01-07') };
// Ruilen voor ROUVY in de echte app, van knop tot kalender en weer terug.
const rouvyRun = async (trainerApp, answer, more = {}) => {
  const asked = []; const d0 = new Date(); const pad = (n) => String(n).padStart(2, '0');
  const now = `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}`;
  return inApp({ notes: [], settings: { trainerApp, planStart: now, ...more }, extra: { overrides: { [now]: { ride: { fn: 'sweetspot', min: 60, lvl: 1, phase: 'opbouw', indoor: true } } } },
    gate: (u, o) => { if (u.endsWith('/ritten')) { asked.push(JSON.parse(o.body)); return answer(); } return new Response('{"ok":true}'); },
    act: async ({ doc, w, calls }) => {
      const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
      const btn = (l) => [...doc().querySelectorAll('button')].find((b) => b.textContent === l);
      const ride = () => w.kbm.state.overrides[now]?.ride;
      openOther(doc); const r = { asked, btn: !!btn('Ruil voor ROUVY') };
      if (!r.btn) return r;
      btn('Ruil voor ROUVY').click(); for (let i = 0; i < 60 && /ophalen…/.test(doc().querySelector('dialog.sheet').textContent); i++) await wait(50);
      r.sheet = doc().querySelector('dialog.sheet').textContent; r.picks = [...doc().querySelectorAll('.rpick b')].map((x) => x.textContent); r.off = btn('Ruil').disabled;
      if (r.off) return r;
      w.kbm.state.settings.autoSync = true; const sent = () => calls.filter(([, , b]) => b?.category === 'WORKOUT' && /-ride$/.test(b.external_id)).pop()?.[2];
      btn('Ruil').click(); for (let i = 0; i < 100 && !(ride()?.ext && sent()); i++) await wait(50); // eerst de ruil zelf, dan pas de kalender
      r.spec = ride(); r.text = doc().querySelector('#main').textContent; r.link = doc().querySelector('a[href*="riders.rouvy"]')?.href;
      openOther(doc); r.buttons = [...doc().querySelectorAll('.other-sheet button')].map((b) => b.textContent); r.under = !!doc().querySelector('.other-sheet .stack'); doc().querySelector('.other-sheet')?.close();
      doc().querySelector('#nav [data-tab=week]').click(); await wait(200);
      const open = async (fn) => { w.kbm.state.overrides[now] = { ride: { fn, min: 50, lvl: 1, phase: 'basis', indoor: true } }; w.kbm.render(); doc().querySelector('#nav [data-tab=vandaag]').click(); await wait(200);
        for (const d of doc().querySelectorAll('dialog')) d.remove(); openOther(doc); const a = doc().querySelector('.other-sheet'); const text = a?.textContent || ''; a?.remove(); return { before: !!a, text }; };
      r.mix = await open('mix'); r.z2 = await open('z2');
      r.event = sent(); r.calls = calls.map(([m, id, b]) => `${m} ${id} ${b?.external_id || ''}`);
      return r;
    } });
};
// De lange rit van vandaag naar binnen, van de knop bij "Vandaag anders" tot in de kalender, en weer terug.
const insideRun = await (async () => {
  const now = localToday(); const long = { fn: 'long', min: 200, lvl: 1, phase: 'opbouw', indoor: false };
  return inApp({ notes: [], settings: { planStart: addDays(weekStart(now), -14), eventDate: addDays(weekStart(now), 200), mids: [], gymMode: 'none', trainer: true }, extra: { overrides: { [now]: { ride: long } } },
    act: async ({ doc, w, calls }) => {
      const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }); const all = () => [...doc().querySelectorAll('.other-sheet button')];
      const find = (re) => all().find((b) => re.test(b.textContent)); const menu = () => all().map((b) => b.textContent).join(' | ');
      openOther(doc); const r = { menu: menu(), btn: find(/^Kan niet buiten/)?.textContent || '' }; if (!r.btn) return r;
      w.kbm.state.settings.autoSync = true; const sent = () => calls.filter(([, , b]) => b?.category === 'WORKOUT' && /-ride$/.test(b.external_id)).pop()?.[2];
      find(/^Kan niet buiten/).click(); for (let i = 0; i < 60 && !sent(); i++) await wait(50);
      r.spec = { ...w.kbm.state.overrides[now]?.ride }; r.sent = sent(); r.weeks = [...(w.kbm.state.settings.insideWeeks || [])];
      openOther(doc); r.menu2 = menu(); r.out = !!find(/^Toch buiten$/); r.back = !!find(/^Terug naar het plan$/); find(/^Terug naar het plan$/)?.click(); await wait(200);
      r.after = (w.kbm.state.settings.insideWeeks || []).length;
      // Vorige week ook al binnen: dan zegt de coach er iets over.
      const st = w.kbm.state; st.overrides[addDays(now, -7)] = { ride: { ...r.spec } }; st.overrides[now] = { ride: long };
      doc().querySelector('#nav [data-tab=week]').click(); doc().querySelector('#nav [data-tab=vandaag]').click(); await wait(100);
      openOther(doc); find(/^Kan niet buiten/)?.click(); await wait(100); r.twice = !!w.kbm.state.overrides[now]?.ride?.again;
      return r;
    } });
})();
// Cadans van de stappen op je scherm tot in de kalender: ook als de warming-up voor MyWhoosh in trapjes gaat.
const cadRun = await (async () => {
  const d0 = new Date(); const pad = (n) => String(n).padStart(2, '0'); const now = `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}`; const r = {};
  for (const app of ['mywhoosh', 'rouvy', 'zwift']) r[app] = await inApp({ notes: [], settings: { planStart: now, trainerApp: app, ftp: 200 }, extra: { overrides: { [now]: { ride: { fn: 'mix', both: true, min: 50, indoor: true } } } },
    act: async ({ doc, w, calls }) => { openSteps(doc); const row = [...doc().querySelectorAll('.sched tbody tr')].find((x) => /30\s*s/.test(x.textContent));
      await w.kbm.syncRange(now, 1); return { row: [...(row?.querySelectorAll('.bx') || [])].map((x) => x.textContent).join('|'), text: calls.filter(([, , b]) => b?.category === 'WORKOUT' && /-ride$/.test(b.external_id)).pop()?.[2]?.description || '' }; } });
  return r;
})();
// De eenvoudige horlogeversie, van de knop bij de loop tot in de kalender.
const watchRun = await (async () => {
  const d0 = new Date(); const pad = (n) => String(n).padStart(2, '0'); const now = `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}`;
  return inApp({ notes: [], settings: { planStart: now }, extra: { overrides: { [now]: { ride: { fn: 'run', form: 'paal', min: 45, lvl: 1, phase: 'basis', indoor: false } } } },
    act: async ({ doc, w, calls }) => {
      const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }); const btn = (l) => [...doc().querySelectorAll('button')].find((b) => b.textContent === l);
      const sent = () => calls.filter(([, , b]) => b?.category === 'WORKOUT' && /-ride$/.test(b.external_id)).pop()?.[2]?.description || '';
      openSteps(doc); const r = { text: doc().querySelector('#main').textContent, btn: !!btn('Stuur een eenvoudige versie') }; if (!r.btn) return r;
      await w.kbm.syncRange(now, 1); r.full = sent();
      w.kbm.state.settings.autoSync = false; btn('Stuur een eenvoudige versie').click(); await wait(100); r.on = w.kbm.state.settings.runSimple; r.back = !!btn('Toch alle stapjes');
      await w.kbm.syncRange(now, 1); r.simple = sent();
      btn('Toch alle stapjes').click(); await wait(100); r.off = w.kbm.state.settings.runSimple;
      return r;
    } });
})();
const rouvyJson = JSON.stringify({ ritten: [{ naam: 'Proefrit', soort: 'sweetspot', min: 62, tss: 58, id: 12 }, { naam: 'Te lang', soort: 'sweetspot', min: 120 }, { naam: 'Rustige rit', soort: 'rustig', min: 60 }, { naam: '<b>x</b>', soort: 'onzin', min: 60 }] });
const rv = { ok: await rouvyRun('rouvy', () => new Response(rouvyJson)), other: await rouvyRun('zwift', () => new Response(rouvyJson)), too: await rouvyRun('mywhoosh', () => new Response(rouvyJson), { rouvyToo: true }), none: await rouvyRun('rouvy', () => new Response('{}', { status: 404 })) };
// De ene regel in Scriptable: zet het laadscript neer, maar overschrijft nooit een ander script.
const workoutsText = await (await fetch('../js/workouts.js', { cache: 'no-store' })).text();
const landingText = await (await fetch('../js/landing.js', { cache: 'no-store' })).text();
const startText = await (await fetch('../widget/start.js', { cache: 'no-store' })).text();
const loaderFile = await (await fetch('../widget/bergop-loader.js', { cache: 'no-store' })).text();
const appText = appAll;
const appLine = appText.match(/WIDGET_LINE = "(.*)";/)[1];
async function runLine(content) {
  const file = '/x/iCloud~dk~simonbs~Scriptable/Documents/Bergop.js'; const disk = { [file]: content }; let ran = 0;
  const fm = { readString: (p) => disk[p], writeString: (p, t2) => { disk[p] = t2; } };
  const g = { module: { filename: file }, FileManager: { iCloud: () => fm, local: () => { throw new Error('verkeerde map'); } },
    ranIt: () => { ran++; },
    Request: class { constructor(u) { this.u = u; } async loadString() { return /start\.js$/.test(this.u) ? startText : /loader\.js$/.test(this.u) ? loaderFile : 'module.exports = async () => window.lineRan();'; } } };
  window.lineRan = g.ranIt;
  await new Function(...Object.keys(g), `return (async () => { ${appLine} })()`)(...Object.values(g));
  return [disk[file] === loaderFile, ran];
}
const line = [await runLine(`// Variables used by Scriptable.\n// icon-color: gray;\n${appLine}\n`), await runLine(`const eigen = 1;\n${appLine}`)].join(' ');
const answer = (body, okay = true) => async () => ({ ok: okay, text: async () => body });
const versions = [
  await checkVersion(answer(`const VERSION = 'kbm-${VERSION}';`)), await checkVersion(answer("'kbm-999'")),
  await checkVersion(answer('', false)), await checkVersion(async () => { throw new TypeError('Failed to fetch'); }),
].join();
const out = document.getElementById('out');
let pass = 0; let fail = 0; const skipped = [];
const results = [];
function t(name, fn) { if (!runs(name)) { skipped.push(name); return; }
  touched = false; try { try { fn(); } finally { missing(); } pass++; results.push(`✓ ${name}`); } catch (e) { fail++; results.push(`✗ ${name}\n    ${e.message}`); }
}
const eq = (a, b, msg = '') => { if (a !== b) throw new Error(`${msg} verwacht ${JSON.stringify(b)}, kreeg ${JSON.stringify(a)}`); };
const ok = (c, msg) => { if (!c) throw new Error(msg); };

const zonderExtra = (s) => season(s).map((w) => ({ ...w, plus: 0, quiet: 0 })); // het schema zonder extra's: daar gelden je uren altijd
const S = structuredClone(DEFAULT_SETTINGS);
S.kidsMode = 'alternate'; // de tests rekenen met drukke weken om de week
const W = season(S);
const plans = W.map((w) => generateWeek(w, S, 1));
const allDays = plans.flatMap((p) => p.days);
const isHardDay = (day) => day.sessions.some((x) => x.slot === 'ride' && hardFn(x.spec.fn, x.spec.phase));

t('Al getraind vandaag: de coach laat je kiezen, een kort ritje vinkt je zware rit niet af', () => {
  eq(alRun.btns, 'Rustiger, 40 min|Houd het plan', JSON.stringify(alRun)); ok(/Je liep vanochtend al 1u\. Kies wat er nog bij past\./.test(alRun.coach), alRun.coach); eq(alRun.fn, 'z2'); ok(alRun.open, 'de loop van vanochtend vinkt de rustige rit niet af');
  ok(/Je deed vanochtend al 45 min kracht/.test(alGym.coach), alGym.coach); eq(alRide.btns, ''); ok(!alRide.done, 'half uur rustig'); ok(alRide.mine, 'zelf gezegd: mijn training');
  eq(alNone.btns, ''); eq(alNone.gym, 'gym'); ok(alNone.brief && alNone.sync && alNone.date, JSON.stringify(alNone)); eq(alNone.once, 1);
});
t('Een kort en rustig ritje is iets extra\'s, en de widget rekent hetzelfde', () => {
  const spec = { fn: 'sweetspot', min: 60, phase: 'basis' }; const ride = (m, l, x = {}) => ({ type: 'Ride', moving_time: m * 60, icu_training_load: l, start_date_local: '2026-12-30T07:00:00', ...x });
  const wd = new Function(`${widgetText.match(/^const isRideAct[\s\S]*?^const isTrainRide.*$/m)[0]}\n${widgetText.match(/^function extraAct[\s\S]*?^}/m)[0]}\nreturn extraAct;`)();
  for (const [a, want] of [[ride(30, 20), true], [ride(30, 35), false], [ride(50, 32), false], [ride(50, 20), true], [ride(65, 30), true], [ride(30, 0), false], [ride(30, 20, { start_date_local: '2026-12-20T07:00:00' }), false], [ride(30, 20, { role: 'mine' }), false], [ride(60, 60, { role: 'extra' }), true]]) {
    eq(sessionDone({ slot: 'ride', spec }, [a]), !want, JSON.stringify(a)); eq(wd(a, { min: 60, load: 60, raw: 'Sweetspot' }), want, `widget ${JSON.stringify(a)}`);
  }
  ok(sessionDone({ slot: 'ride', spec: { fn: 'z2', min: 60 } }, [ride(30, 20)]), 'een rustige rit blijft gewoon afgevinkt');
  const run = (m, l, x = {}) => ({ type: 'Run', moving_time: m * 60, icu_training_load: l, start_date_local: '2026-12-30T07:00:00', ...x });
  for (const [fn, min, raw, a, want] of [['runlong', 100, 'Lange duurloop 100 min', run(20, 20), true], ['runlong', 100, 'Lange duurloop 100 min', run(55, 55), false], ['runint', 60, 'Intervallen 5 x 3', run(15, 15), true], ['runint', 60, 'Intervallen 5 x 3', run(40, 45), false], ['runint', 60, 'Intervallen 5 x 3', run(30, 45), false], ['run', 60, 'Hardlopen 60', run(15, 15), false], ['runlong', 100, 'Lange duurloop 100 min', run(20, 20, { role: 'mine' }), false]]) {
    eq(sessionDone({ slot: 'ride', spec: { fn, min } }, [a]), !want, `${fn} ${JSON.stringify(a)}`); eq(wd(a, { run: true, min, load: min, raw }), want, `widget ${raw} ${JSON.stringify(a)}`);
  }
});
t('35 weken van 4 januari tot de tocht', () => {
  eq(W.length, 35);
  eq(W[0].start, '2027-01-04');
  eq(W[34].start, '2027-08-30');
});

t('fases: 15 basis, 10 opbouw, 8 specifiek, 1 taper, 1 eventweek', () => {
  const c = {};
  for (const w of W) c[w.phase] = (c[w.phase] || 0) + 1;
  eq(JSON.stringify(c), JSON.stringify({ basis: 15, opbouw: 10, specifiek: 8, taper: 1, race: 1 }));
});

t('kidsweken wisselen om de week', () => {
  ok(W[0].kids && !W[1].kids && W[2].kids, 'patroon klopt niet');
});

t('nooit twee zware dagen achter elkaar (ook over het weekend heen)', () => {
  for (let i = 1; i < allDays.length; i++) {
    if (isHardDay(allDays[i]) && isHardDay(allDays[i - 1]) && allDays[i].sessions.every((x) => x.spec.fn !== 'event')) {
      throw new Error(`${allDays[i - 1].date} en ${allDays[i].date}`);
    }
  }
});

t('gym nooit op de dag vóór een zware training', () => {
  for (let i = 0; i < allDays.length; i++) {
    const d = allDays[i];
    if (!d.sessions.some((x) => x.spec.fn === 'gym')) continue;
    if (allDays[i + 1]) ok(!isHardDay(allDays[i + 1]), `gym op dag vóór zware dag ${d.date}`);
  }
});

t('twee keer gym in een normale week', () => {
  for (const p of plans.filter((x) => !x.week.recovery && !x.week.mid && !x.week.past?.big && ['basis', 'opbouw', 'specifiek'].includes(x.week.phase))) { // net na een zware tocht is het de eerste dagen matwerk
    const n = p.days.filter((d) => d.sessions.some((x) => x.spec.fn === 'gym')).length;
    eq(n, p.days.some((d) => d.oneGym) ? 1 : 2, `week ${p.week.number}:`); // in de zwaarste weken één keer
  }
});

t('herstelweken hebben geen intervallen', () => {
  for (const p of plans.filter((x) => x.week.recovery)) {
    for (const d of p.days) for (const x of d.sessions) ok(!['tempo', 'sweetspot', 'threshold', 'vo2', 'climb', 'ramptest'].includes(x.spec.fn), `${d.date} ${x.spec.fn}`);
  }
});

t('FTP-test: extra in een lange fase, na een herstelweek en niet vlak voor een tussendoel', () => {
  const at = (n, extra = {}) => season({ ...DEFAULT_SETTINGS, eventName: 'Test', eventShort: 'Test', eventDate: addDays('2026-12-28', n * 7 - 1), planStart: '2026-12-28', kidsMode: 'never', busyWeeks: {}, mids: [], ...extra });
  const nrs = (weeks) => weeks.filter((w) => w.ftpTest).map((w) => w.number).join();
  const mids = [{ name: 'A', date: '2027-04-17', km: 240, sport: 'Ride' }, { name: 'E', date: '2027-06-06', km: 10, sport: 'Run' }];
  eq(nrs(at(36, { mids })), '2,9,19,26', '36 weken met tussendoelen');
  eq(nrs(at(20)), '2,9', 'kort plan: na de rustweek');
  for (let n = 4; n <= 80; n++) for (const m of [[], mids]) {
    const weeks = at(n, { mids: m }); const tests = weeks.filter((w) => w.ftpTest);
    tests.forEach((w, i) => {
      ok(!w.recovery && !w.mid && !w.past?.big, `${n} weken: test in week ${w.number}`);
      const first = !!w.tryFrom || weeks.find((x) => x.phase === w.phase && !x.recovery && !x.mid && !x.past?.big) === w || !!weeks[w.idx - 2]?.past?.big; // tryFrom: een week later, na de oefenrit; na een zware tocht ook een week later
      if (!first) ok(weeks[w.idx - 1].recovery && !(w.toMid <= 2), `${n} weken: extra test in week ${w.number}`);
      if (i && !m.length) ok(w.idx - tests[i - 1].idx <= 12 /* twee tests binnen vier weken worden er één */, `${n} weken: te lang voor week ${w.number}`);
      if (i && !first) ok(w.idx - tests[i - 1].idx >= 4, `${n} weken: te kort voor week ${w.number}`);
    });
  }
});

t('FTP-test in de eerste gewone week van basis, opbouw en specifiek, niet direct na een groot tussendoel', () => {
  for (const ph of ['basis', 'opbouw', 'specifiek']) {
    if (ph === 'specifiek') { // direct na een rustweek, rond het begin van de laatste fase
      const t = plans.filter((x) => x.week.ftpTest).pop(); ok(plans[t.week.idx - 1].week.recovery, 'fris'); ok(Math.abs(t.week.idx - plans.find((x) => x.week.phase === ph).week.idx) <= 3, `week ${t.week.number}`); ok(t.days.some((d) => d.sessions.some((x) => x.spec.fn === 'ramptest')), ph); continue;
    }
    const p = plans.filter((x) => x.week.phase === ph && !x.week.recovery && !x.week.mid && !x.week.past?.big)[1]; // de eerste na een oefenrit, en in de opbouw niet vlak na de tocht
    ok(p.days.some((d) => d.sessions.some((x) => x.spec.fn === 'ramptest')), ph);
  }
});

t('Aanloop naar de FTP-test: eerst een oefenrit, en een korte rit vlak voor de test', () => {
  const mk = (n, extra = {}) => ({ ...DEFAULT_SETTINGS, eventName: 'Test', eventShort: 'Test', eventDate: addDays('2026-12-28', n * 7 - 1), planStart: '2026-12-28', kidsMode: 'never', busyWeeks: {}, mids: [], ...extra });
  const week = (s, i) => generateWeek(season(s)[i], s, 1).days; const fns = (days) => days.map((d) => d.sessions.find((x) => x.slot === 'ride')?.spec.fn || '');
  const s = mk(36);
  ok(fns(week(s, 0)).includes('ramptry') && !fns(week(s, 0)).includes('ramptest'), 'week 1 is oefenen'); ok(fns(week(s, 1)).includes('ramptest'), 'week 2 is de test');
  // Nooit twee oefenritten, en altijd voor de eerste test. Tussen twee tests minstens vier weken.
  for (let n = 4; n <= 80; n++) {
    const w = season(mk(n)); const tries = w.filter((x) => x.ftpTry); const tests = w.filter((x) => x.ftpTest);
    if (n >= 6) eq(tries.length, 1, `${n} weken:`); ok(tries.length <= 1);
    if (tries.length) ok(tests[0].idx > tries[0].idx && tests[0].idx - tries[0].idx <= 4, `${n} weken: test volgt niet`);
    if (tries.length) tests.forEach((x, i) => ok(!i || x.idx - tests[i - 1].idx >= 4, `${n} weken: tests te dicht op elkaar`));
  }
  // De korte rit komt in plaats van een rustige rit, op een andere dag dan een zware, en alleen in een testweek.
  let short = 0;
  for (const av of [[0, 60, 0, 60, 0, 75, 150], [60, 60, 60, 60, 60, 60, 120], [0, 60, 60, 0, 90, 0, 180]]) {
    const x = mk(36, { avail: { free: av, kids: av } });
    season(x).filter((w) => ['basis', 'opbouw', 'specifiek'].includes(w.phase)).forEach((w) => {
      const f = fns(generateWeek(w, x, 1).days); const o = f.indexOf('openers'); if (o < 0 || (w.recovery && w.phase === 'specifiek')) return; // in de laatste fase heeft ook de rustweek een korte prikkel
      short++; ok(w.ftpTest, 'alleen in een testweek'); const at = f.indexOf('ramptest'); ok(at - o === 1 || (at - o === 2 && !f[o + 1]), f.join());
    });
  }
  const same = mk(36, { avail: { free: [60, 60, 60, 60, 60, 60, 120], kids: [60, 60, 60, 60, 60, 60, 120] } });
  season(same).filter((w) => w.ftpTest).forEach((w) => ok(fns(generateWeek(w, same, 1).days)[0] !== 'ramptest', `week ${w.number}: test op maandag, na de lange rit`));
  ok(short >= 2, `korte rit komt voor: ${short}`);
  // Al bezig: niets verschuift. Reed je al voluit: geen oefenrit en geen test erachteraan.
  const old = season(mk(36, { planStart: '2026-12-21' })); ok(old[0].ftpTest && !old.some((w) => w.ftpTry), 'lopend plan blijft');
  const known = season(mk(36, { noTest: { '2026-12-28': true } })); ok(!known[0].ftpTry && !known[1].ftpTest && known.some((w) => w.ftpTest), 'al bekend');
  // De oefenrit blijft onder je FTP, telt niet als zwaar, en de test heeft een warming-up met versnellingen.
  const top = Math.max(...make({ fn: 'ramptry' }).blocks.flatMap((b) => b.steps.map((x) => x.p || x.to))); ok(top < 100, `${top}%`);
  ok(!make({ fn: 'ramptry' }).hard && !hardFn('ramptry')); ok(/30s 95%/.test(make({ fn: 'ramptest' }).text));
  ok(make({ fn: 'ramptry' }).minutes <= 45, 'past op een korte dag');
});

t('Feestdagen: op de goede dagen, en de berg blijft verder hetzelfde', () => {
  for (const d of ['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2028-04-16', '2029-04-01', '2030-04-21', '2038-04-25']) eq(easter(Number(d.slice(0, 4))), d);
  const on = (y) => { const list = []; for (let d = `${y}-01-01`; d < `${y + 1}-01-01`; d = addDays(d, 1)) { const f = feestOn(d); if (f) { ok(f.groet, d); list.push(`${d.slice(5)} ${f.kind}`); } } return list.join(', '); };
  eq(on(2027), '01-01 nieuw, 03-26 pasen, 03-27 pasen, 03-28 pasen, 03-29 pasen, 12-24 kerst, 12-25 kerst, 12-26 kerst, 12-31 nieuw');
  const s = { ...DEFAULT_SETTINGS, eventName: 'Test', eventShort: 'Test', eventDate: '2027-09-05', planStart: '2026-12-28' }; const plan = season(s);
  const parts = (feest) => { const { svg } = drawMountain({ t: '2027-03-28', plan, s, feest }); const extra = svg.querySelectorAll('.fst-snow, .fst-egg').length; svg.querySelectorAll('.fst-snow, .fst-egg').forEach((x) => x.remove()); return [extra, svg.outerHTML]; };
  const plain = parts(null); eq(plain[0], 0); for (const k of ['kerst', 'pasen', 'nieuw']) eq(parts(k)[1], plain[1], k); ok(parts('kerst')[0] === 1 && parts('pasen')[0] >= 4 && parts('nieuw')[0] === 0);
});

t('Na twee weken waar bijna niets van kwam: geen zware training, en korter lopen is minder hard lopen', () => {
  const mk = (extra = {}) => ({ ...DEFAULT_SETTINGS, eventName: 'Test', eventShort: 'Test', eventDate: '2027-09-05', planStart: '2026-12-28', kidsMode: 'never', busyWeeks: {}, mids: [], avail: { free: [0, 60, 0, 60, 0, 75, 120], kids: [0, 60, 0, 60, 0, 75, 90] }, ...extra });
  const HARD = ['hiit', 'tempo', 'sweetspot', 'threshold', 'vo2', 'climb', 'ramptest', 'horntest', 'runtempo', 'runint', 'runmp', 'runtest', 'runstrides'];
  for (const s of [mk(), mk({ eventSport: 'Run', eventKm: 21.1, eventHm: 0, runBase: 'weekly' })]) for (const w of season(s).filter((x) => x.phase !== 'race' && x.phase !== 'taper' && !x.mid)) {
    const fns = generateWeek({ ...w, calm: true }, s, 0.75).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride').map((x) => x.spec.fn);
    ok(fns.length > 0 && !fns.some((f) => HARD.includes(f)), `${w.start}: ${fns.join()}`);
  }
  const fast = (min) => make({ fn: 'runint', min, lvl: 1, form: 'kort' }).blocks.reduce((n, b) => n + b.steps.reduce((m, x) => m + (x.p > 100 ? x.m : 0), 0) * (b.n || 1), 0);
  ok(fast(40) < fast(55), `${fast(40)} en ${fast(55)}`);
});
t('Een extra rit met Pasen blijft binnen je uren per week', () => {
  const s = { ...DEFAULT_SETTINGS, eventName: 'Test', eventShort: 'Test', eventDate: '2027-05-30', eventKm: 200, planStart: '2026-12-28', kidsMode: 'never', busyWeeks: {}, mids: [], holidays: true, avail: { free: [0, 45, 0, 45, 0, 0, 90], kids: [0, 45, 0, 45, 0, 0, 90] } };
  for (const w of season(s)) { const p = generateWeek(w, s, 1); const rode = p.days.flatMap((d) => d.sessions).reduce((n, x) => n + (x.slot === 'ride' ? x.spec.min || 0 : 0), 0);
    for (const d of p.days) if (d.extra) ok(d.extra.min <= Math.max(60, 180 - rode), `${d.date}: ${d.extra.min}`); }
});
t('Terugblik: niets van het plan maar wel genoeg uren heet niet "het meeste is gelukt"', () => {
  ok(/anders dan gepland/.test(plainWeek({ compliance: 0.7 }, { missed: 1, hours: 0.7, none: true }))); ok(!/het meeste/i.test(plainWeek({ compliance: 0.9 }, { missed: 1, none: true })));
});
t('Feestdagen: welke dagen vrij zijn', () => {
  const names = (list) => list.map((d) => freeDay(d)?.name || '-').join(', ');
  eq(names(['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']), '-, eerste kerstdag, tweede kerstdag, oudjaarsdag, nieuwjaarsdag, de dag na nieuwjaar, -');
  eq(names(['2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29', '2027-04-27', '2027-05-05', '2027-05-06', '2027-05-07', '2027-05-15', '2027-05-16', '2027-05-17']), 'Goede Vrijdag, -, eerste paasdag, tweede paasdag, Koningsdag, -, Hemelvaartsdag, de dag na Hemelvaart, -, eerste pinksterdag, tweede pinksterdag');
  eq(names(['2025-04-26', '2025-04-27']), 'Koningsdag, -', 'op zondag een dag eerder');
  eq(['2027-03-28', '2027-03-29', '2027-05-16', '2027-05-17', '2027-05-06', '2026-12-31'].map((d) => freeDay(d).extra).join(), 'true,true,true,true,false,false');
});
t('Feestdagen vrij: niets op die dagen, en de belangrijkste training schuift op', () => {
  const mk = (extra = {}) => ({ ...DEFAULT_SETTINGS, eventName: 'Test', eventShort: 'Test', eventDate: '2027-09-05', planStart: '2026-12-28', kidsMode: 'never', busyWeeks: {}, mids: [], holidays: true, avail: { free: [0, 60, 0, 60, 0, 75, 120], kids: [0, 60, 0, 60, 0, 75, 90] }, ...extra });
  const wk = (s, date) => generateWeek(season(s).find((w) => w.start === weekStart(date)), s, 1);
  const show = (p) => p.days.map((d) => d.sessions.map((x) => x.spec.fn).join('+') || '-').join(' ');
  // Oud en nieuw in de aanloop: eerst de mixrit, dan de oefenrit op zondag in plaats van de lange rit.
  const first = wk(mk(), '2026-12-31'); eq(show(first), 'gym mix gym - - - ramptry'); ok(first.days[1].sessions[0].spec.both && first.days[6].sessions[0].spec.min <= 60);
  ok(/ramptest/.test(show(wk(mk(), '2027-01-09'))), 'de test blijft staan'); eq(leadExtra(mk())?.days.some((d) => freeDay(d.date)) || false, false, 'geen vraag om te rijden op een feestdag');
  // Pasen: de lange rit wordt een extra rit naar keuze, op zaterdag hooguit de tijd van die dag.
  const pasen = wk(mk(), '2027-03-28'); eq(pasen.days[6].sessions.length, 0); eq(pasen.days[6].extra.fn, 'long'); ok(Math.abs(pasen.days[6].extra.min - wk(mk({ holidays: false }), '2027-03-28').days[6].sessions[0].spec.min) <= 30, 'ongeveer even lang als zonder feestdag');
  ok(pasen.days[5].sessions.every((x) => x.spec.min == null || x.spec.min <= 75), JSON.stringify(pasen.days[5].sessions)); const maandag = wk(mk(), '2027-03-29').days[0]; eq(maandag.sessions.length, 0, 'ook geen kracht'); ok(maandag.extra.min <= 60 && maandag.extra.fn === 'z2');
  // Overslaan van een extra rit maakt andere ritten niet langer.
  const days = applyOverrides(pasen, { '2027-03-28': { ride: pasen.days[6].extra } }).days; eq(days[6].sessions.length, 1); eq(Object.keys(planSkip(days, '2027-03-28', '2027-03-22').changes).join(), '2027-03-28');
  // Voor elke instelling: een feestdag blijft leeg, een tocht niet, en zonder vrije dagen verandert er niets.
  for (const x of [{}, { runOn: true }, { gymMode: 'mix', matDays: [4] }, { eventSport: 'Run', eventKm: 42.2, eventHm: 0 }, { eventSport: 'Run', eventKm: 10, eventHm: 0, bikeMode: 'none' }, { kidsMode: 'always' }, { mids: [{ name: 'Paastocht', date: '2027-03-29', km: 120 }, { name: 'Loop', date: '2027-05-06', km: 10, sport: 'Run' }] }, { extraDays: { '2027-01-02': 45 } }, { avail: { free: [60, 60, 60, 60, 60, 60, 60], kids: [60, 60, 60, 60, 60, 60, 60] } }, { avail: { free: [0, 0, 0, 0, 0, 0, 150], kids: [0, 0, 0, 0, 0, 0, 90] } }]) {
    const s = mk(x); const off = { ...s, holidays: null }; const never = { ...s, holidays: false }; const name = JSON.stringify(x);
    for (const w of season(s)) {
      const p = generateWeek(w, s, 1); eq(JSON.stringify(generateWeek(w, off, 1)), JSON.stringify(generateWeek(w, never, 1)));
      for (const d of p.days) { if (freeDay(d.date)) ok(d.sessions.every((y) => y.spec.fn === 'event'), `${name} ${d.date}`); if (freeDay(d.date) && d.extra) ok(d.extra.min >= 20 && d.extra.fn, `${name} ${d.date}`); }
      if (!p.days.some((d) => d.free)) eq(JSON.stringify(p), JSON.stringify(generateWeek(w, off, 1)), `${name} ${w.start}`);
    }
    for (const g of s.mids) ok(wk(s, g.date).days.some((d) => d.date === g.date && d.sessions.some((y) => y.spec.fn === 'event')), `${name}: ${g.name} blijft staan`);
  }
});
t('Aanloop past bij je dagen, en vraagt hooguit twee dagen extra', () => {
  const mk = (av, extra = {}) => ({ ...DEFAULT_SETTINGS, eventName: 'Test', eventShort: 'Test', eventDate: '2027-09-05', planStart: '2026-12-28', kidsMode: 'never', busyWeeks: {}, mids: [], avail: { free: av, kids: av }, ...extra });
  const fns = (s, i) => generateWeek(season(s)[i], s, 1).days.map((d) => d.sessions.find((x) => x.slot === 'ride')?.spec.fn || '-').join(' ');
  const four = mk([0, 60, 0, 60, 0, 75, 150]);
  eq(fns(four, 0), '- mix - prik - ramptry long'); eq(fns(four, 1), '- z2 - openers - ramptest long'); eq(leadExtra(four), null);
  const three = mk([0, 60, 0, 60, 0, 0, 150]);
  eq(fns(three, 0), '- mix - ramptry - - long'); eq(fns(three, 1), '- openers - ramptest - - long'); eq(leadExtra(three), null);
  ok(generateWeek(season(three)[0], three, 1).days[1].sessions.find((x) => x.slot === 'ride').spec.both, 'samen in één rit');
  // Alle combinaties van dagen: nooit meer dan twee, alleen als het iets oplevert, en daarna is er niets meer te vragen of zijn de twee op.
  let asked = 0; const bare = [];
  for (let m = 1; m < 128; m++) {
    const av = [...Array(7)].map((_, d) => (m >> d & 1 ? (d === 6 ? 120 : 60) : 0)); const s = mk(av); const n = av.filter(Boolean).length;
    const x = leadExtra(s); const name = av.join();
    if (!x) { ok(n >= 3, `${name}: te weinig dagen, en geen vraag`); continue; }
    asked++; ok(x.days.length <= 2, name); eq(x.start, '2026-12-28');
    x.days.forEach((d) => { ok(d.options.includes(d.date), name); d.options.forEach((o) => ok(!av[(new Date(`${o}T12:00`).getDay() + 6) % 7], `${name}: ${o} had al tijd`)); });
    const s2 = { ...s, extraDays: Object.fromEntries(x.days.map((d) => [d.date, 45])) };
    if (n >= 2) { ok(/ramptry/.test(fns(s2, 0)) && /mix/.test(fns(s2, 0)), `${name}: ${fns(s2, 0)}`); ok(/ramptest/.test(fns(s2, 1)), `${name}: ${fns(s2, 1)}`); if (!/openers/.test(fns(s2, 1))) bare.push(name); eq(leadExtra(s2), null, name); }
    else ok(/ramptry/.test(fns(s2, 0)) && /ramptest/.test(fns(s2, 1)), name);
    // De lange rit blijft op je eigen dag, en na de aanloop is alles weer gewoon.
    const long = (q, i) => fns(q, i).split(' ').indexOf('long'); [0, 1].forEach((i) => ok(av[long(s2, i)], `${name}: lange rit op een extra dag`));
    eq(fns(s2, 2), fns(s, 2), name);
  }
  ok(asked > 20, `gevraagd: ${asked}`); ok(bare.length <= 1, `zonder rit voor de test: ${bare.join(' | ')}`); // alleen maandag en dinsdag
  ok(leadExtra(mk([0, 0, 0, 0, 0, 0, 150])).days.every((d) => !['2026-12-28', '2027-01-04'].includes(d.date)), 'niet op maandag na de lange rit');
  // Vaste loopdagen: de test blijft op dezelfde dag, en een loop ervoor telt als losmaken.
  const runner = mk([0, 60, 0, 60, 0, 75, 150], { runOn: true, runDays: [3], runMin: 30 }); eq(fns(runner, 1), '- z2 - run - ramptest long'); eq(leadExtra(runner), null);
  // Een dag die te kort is, mag langer. Voorbij is voorbij. Bij een loopdoel of een al bekende FTP geen vraag.
  const short = leadExtra(mk([0, 30, 0, 60, 0, 0, 150])); ok(short.days.every((d) => d.date === '2026-12-29' || d.date === '2027-01-05'), JSON.stringify(short));
  ok((leadExtra(mk([0, 0, 0, 60, 0, 0, 150]), '2027-01-04')?.days || []).every((d) => d.date >= '2027-01-04'));
  eq(leadExtra(mk([0, 0, 0, 60, 0, 0, 150], { noTest: { '2026-12-28': true } })), null); eq(leadExtra(mk([0, 0, 0, 60, 0, 0, 150], { eventSport: 'Run', eventKm: 42.2 })), null);
  // De nieuwe ritten zijn licht, en zo lang als gepland.
  for (const min of [40, 45, 50, 60]) for (const spec of [{ fn: 'mix' }, { fn: 'mix', both: true }, { fn: 'prik' }]) { const w = make({ ...spec, min }); eq(w.minutes, min, spec.fn); ok(!w.hard && !hardFn(spec.fn)); }
});

t('lange rit in vrije specifieke weken groeit naar 6 uur', () => {
  const longs = plans.filter((p) => p.week.phase === 'specifiek' && !p.week.kids && !p.week.recovery && !p.week.ftpTest) // in een testweek komt er niets extra bij
    .map((p) => p.days.flatMap((d) => d.sessions).find((x) => x.spec.fn === 'long').spec).map((x) => x.more || x.min);
  ok(longs.length >= 3, 'te weinig vrije weken');
  for (let i = 1; i < longs.length; i++) ok(longs[i] >= longs[i - 1], `geen groei: ${longs}`);
  ok(Math.max(...longs) >= 330, `als het kan: ${longs}`);
  ok(Math.max(...longs) <= 360, `te lang: ${longs}`);
});

t('kidsweek: alles binnen, lange rit maximaal 2 uur', () => {
  for (const p of plans.filter((x) => x.week.kids && !x.week.mid && x.week.phase !== 'race')) {
    for (const d of p.days) for (const x of d.sessions) if (x.slot === 'ride') {
      ok(x.spec.indoor, `${d.date} buiten`);
      if (x.spec.fn === 'long') ok(x.spec.min <= 120, `${d.date} ${x.spec.min}`);
    }
  }
});

t('elke workout is uit te werken, met tijd en belasting', () => {
  for (const d of allDays) for (const x of d.sessions) {
    const w = make(x.spec);
    ok(w.minutes > 0 && Number.isFinite(w.load), `${d.date} ${x.spec.fn}`);
    ok(w.text && !w.text.includes('NaN') && !w.text.includes('undefined'), `${d.date} ${x.spec.fn} tekst`);
    if (x.spec.min && w.kind !== 'test' && x.slot === 'ride' && x.spec.fn !== 'openers' && x.spec.fn !== 'recovery' && x.spec.fn !== 'hiit') {
      ok(Math.abs(w.minutes - x.spec.min) <= 12, `${d.date} ${x.spec.fn}: ${w.minutes} vs ${x.spec.min}`);
    }
  }
});

t('eventweek: tocht op zondag, openers ervoor', () => {
  const p = plans[plans.length - 1];
  const sun = p.days.find((d) => d.date === S.eventDate);
  ok(sun.sessions.some((x) => x.spec.fn === 'event'), 'geen tocht');
  ok(p.days.some((d) => d.sessions.some((x) => x.spec.fn === 'openers')), 'geen openers');
});

t('weekuren redelijk: 2 tot 7,5 uur, zomerweken met lange rit tot 8,5 uur', () => {
  for (const p of plans) {
    if (p.week.phase === 'race' || p.week.mid) continue;
    const rides = p.days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride');
    const min = rides.reduce((a, x) => a + make(x.spec).minutes, 0);
    const long = rides.find((x) => x.spec.fn === 'long');
    const max = long && long.spec.min > 240 ? 8.5 * 60 : 7.5 * 60;
    ok(min >= 120 && min <= max, `week ${p.week.number}: ${min} min`);
  }
});

t('zomerweek met lange rit: maar één intervaltraining', () => {
  for (const p of plans) {
    const rides = p.days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride');
    const long = rides.find((x) => x.spec.fn === 'long');
    if (!long || long.spec.min <= 240) continue;
    const q = rides.filter((x) => ['tempo', 'sweetspot', 'threshold', 'vo2', 'climb', 'ramptest'].includes(x.spec.fn));
    ok(q.length <= (p.week.ftpTest ? 2 : 1), `week ${p.week.number}: ${q.length}`); // naast een test hoort één korte training
  }
});

t('tekstformaat voor intervals.icu', () => {
  const w = make({ fn: 'sweetspot', min: 75, lvl: 1, phase: 'opbouw', indoor: true });
  ok(/^\dx$/m.test(w.text), 'geen herhaling');
  ok(/^- 11m 88% 85rpm$/m.test(w.text), w.text);
  ok(/^- 10m ramp 50-68% 85rpm$/m.test(w.text), 'geen ramp');
});

t('hartslag: buiten zonder vermogensmeter', () => {
  setRideContext({ outdoorPower: false, lthr: 160 });
  const w = make({ fn: 'z2', min: 90 });
  ok(w.onHr, 'niet op hartslag');
  ok(/^- 75m 69-83% LTHR$/m.test(w.text), w.text);
  ok(!/^- .* \d+%$/m.test(w.text), 'nog vermogensstappen');
  ok(w.notes.some((n) => n.includes('staat in hartslag')), 'uitleg ontbreekt');
  const binnen = make({ fn: 'z2', min: 90, indoor: true });
  ok(!binnen.onHr && /^- 75m 65% 85rpm$/m.test(binnen.text), 'binnen hoort in vermogen');
  ok(!make({ fn: 'ramptest', min: 40 }).onHr, 'test hoort binnen');
});

t('hartslag als back-up in elke rit', () => {
  setRideContext({ outdoorPower: true, lthr: 160 });
  const ss = make({ fn: 'sweetspot', min: 75, lvl: 1 });
  ok(!ss.onHr && /^- 11m 88%$/m.test(ss.text), 'met vermogensmeter hoort het in watts');
  const note = ss.notes.find((n) => n.startsWith('Hartslag als back-up'));
  ok(note && note.includes('Sweet spot: 84-94% van je drempelhartslag (134-150 slagen)'), note);
  const hiit = make({ fn: 'hiit', v: '3030', lvl: 1, min: 35, indoor: true });
  ok(hiit.notes.some((n) => n.includes('op gevoel')), 'korte blokken horen op gevoel');
  for (const fn of ['z2', 'long', 'tempo', 'threshold', 'vo2', 'climb', 'openers', 'recovery']) {
    ok(make({ fn, min: 90, lvl: 1, phase: 'opbouw', indoor: true }).notes.some((n) => n.startsWith('Hartslag als back-up')), `${fn} mist back-up`);
  }
  setRideContext({ outdoorPower: false, lthr: null });
});

t('advies: rugscore', () => {
  eq(assess({ rug: 2 }).level, 'groen');
  eq(assess({ rug: 4 }).level, 'oranje');
  eq(assess({ rug: 6 }).level, 'rood');
});

t('advies: HRV, slaap en vorm', () => {
  eq(assess({ hrv: 45, hrvBase: 55 }).level, 'oranje');
  eq(assess({ hrv: 45, hrvBase: 55, sleepH: 5 }).level, 'rood');
  eq(assess({ tsb: -25 }).level, 'oranje');
  eq(assess({ tsb: -35 }).level, 'rood');
  eq(assess({ hrv: 52, hrvBase: 55, sleepH: 7, tsb: -10 }).level, 'groen');
});

const qDay = { date: '2027-04-06', sessions: [
  { slot: 'ride', spec: { fn: 'sweetspot', min: 90, lvl: 1, phase: 'opbouw', indoor: true } },
  { slot: 'gym', spec: { fn: 'gym', phase: 'opbouw' } },
] };

t('aanpassen: oranje maakt een zware rit rustig en de gym wordt de mat', () => {
  const a = adapt(qDay, assess({ rug: 4 }), 4);
  eq(a.ride.fn, 'z2'); ok(a.ride.min <= 75, 'te lang'); eq(a.gym.fn, 'mat');
});

t('aanpassen: rugscore 7 betekent geen rit', () => {
  const a = adapt(qDay, assess({ rug: 7 }), 7);
  eq(a.ride, null); eq(a.gym.fn, 'mat');
});

t('aanpassen: vermoeid (rood zonder rug) wordt een herstelrit', () => {
  const a = adapt(qDay, assess({ tsb: -35 }), 2);
  eq(a.ride.fn, 'recovery');
});

t('een rit via Strava: geen 0 minuten, maar uitleg', () => {
  const { miss, oudNieuw: _, ...tabs } = extRes; eq(miss, '1 training via extern telt hier niet mee.'); for (const [k, list] of Object.entries(tabs)) { const x = list.filter((y) => /via extern/.test(y)); eq(x.length, 1, k); ok(/^Rit via extern.*Bergop mag deze niet lezen\..*MyWhoosh/.test(x[0]) && !/0 min/.test(x[0]), x[0]); }
  ok(extRes.progress.some((x) => /^Rondje/.test(x) && !/extern/.test(x)), extRes.progress.join('|'));
});
t('met Oud en Nieuw blijft elke tekst boven de berg leesbaar', () => {
  eq(extRes.oudNieuw.length, 5); for (const [text, c] of extRes.oudNieuw) ok(c >= 4.5, `${text}: ${c.toFixed(1)}`);
});
t('een rit via Strava bij het eigen schema: vragen, niet gemist noemen', () => {
  const r = strayRes; ok(/Rit via extern/.test(r.today) && /Rit via extern/.test(r.week), 'staat er niet');
  ok(!/niet gedaan|Niet gelukt/.test(r.week), 'Week noemt hem gemist'); ok(!/niet gelukt/i.test(r.today), 'Vandaag noemt hem gemist');
  ok(/via extern tel(t|len) hier niet mee/.test(r.week) && /via extern tel(t|len) hier niet mee/.test(r.progress), 'het totaal zegt niet wat ontbreekt');
  if (r.had) ok(!/Rit via extern/.test(r.after), 'na afvinken blijft hij staan');
});
t('ritten via Strava: de terugblik zegt dat ze via extern kwamen, en kijkt opnieuw na afvinken', () => {
  const r = strayRes; const lastWeek = (x) => x.slice(x.indexOf('Per week')).split(/Week \d+: /)[1];
  ok(/kwamen via extern binnen\. Vink ze af in Week/.test(lastWeek(r.progress)), lastWeek(r.progress)); ok(!/Er kwam iets tussen|zonder plan/.test(r.progress), r.progress.slice(r.progress.indexOf("Per week")).slice(0, 700));
  ok(/gedaan\?/.test(r.last) && !/gedaan\?/.test(r.ticked), 'afvinken werkt niet'); ok(!/Vink ze af in Week/.test(lastWeek(r.later)), lastWeek(r.later));
  ok(!/niet gedaan/.test(r.old), 'langer terug staat er toch "niet gedaan"');
});
const mostRes = await inApp({ settings: { planStart: addDays(localToday(), -21), eventDate: addDays(localToday(), 200), eventSport: 'Ride', holidays: false, kidsMode: 'never', avail: { free: [60, 60, 60, 60, 60, 90, 90], kids: [60, 60, 60, 60, 60, 90, 90] } }, notes: [], acts: strayDays.map((n) => addDays(localToday(), -n)).filter((d) => ![1, 3].includes(dow(d))).map((d) => (
  { id: `m${d}`, start_date_local: `${d}T08:00:00`, source: 'STRAVA', _note: 'STRAVA activities are not available via the API' })), act: async ({ doc, w }) => {
  await new Promise((r) => { setTimeout(r, 300); }); doc().querySelector('#nav [data-tab=voortgang]').click();
  return { level: w.kbm.state.level, reviewed: w.kbm.state.reviewed, text: doc().querySelector('#main').textContent };
} });
t('kwam het meeste via Strava en miste je iets, dan oordeelt de coach niet en blijft je niveau gelijk', () => {
  ok(mostRes.level === 1, `niveau ${mostRes.level} ${JSON.stringify(mostRes.reviewed)}`); ok(!/Er kwam iets tussen/.test(mostRes.text), 'noemt het een gemiste week');
});
// Een afgevinkte lange rit via Strava telt mee voor je langste rit en in je totalen, zonder je niveau op te krikken.
const ownSun = addDays(localToday(), -(dow(localToday()) + 1));
const ownTickRes = await inApp({ settings: { planStart: addDays(localToday(), -28), grow: addDays(localToday(), -28), eventDate: addDays(localToday(), 200), eventSport: 'Ride', kidsMode: 'never', avail: { free: [0, 60, 0, 60, 0, 0, 180], kids: [0, 60, 0, 60, 0, 0, 180] } }, notes: [], acts: [
  { id: 's1', start_date_local: `${ownSun}T08:00:00`, source: 'STRAVA', _note: 'STRAVA activities are not available via the API' },
  { id: 'r1', start_date_local: `${addDays(ownSun, -8)}T08:00:00`, type: 'Ride', moving_time: 2400, distance: 18000, icu_training_load: 25 }], act: async ({ doc, w }) => {
  const S = w.kbm.state; const best = () => S.settings.fit?.at(-1)?.rideBest || 0; const go = async (k) => { doc().querySelector(`#nav [data-tab=${k}]`).click(); await new Promise((r) => { setTimeout(r, 150); }); return doc().querySelector('#main').textContent; };
  const plan = w.kbm.materialize(w.kbm.dayPlan(ownSun)).find((x) => x.slot === 'ride').minutes; const before = best(); const log = S.log.map((x) => x.text).join(' ');
  await go('week'); if (!doc().querySelector('main').textContent.includes('gedaan?')) { doc().querySelector('.weeknav button').click(); await new Promise((r) => { setTimeout(r, 150); }); }
  const row = [...doc().querySelectorAll('.day')].find((x) => x.textContent.includes('gedaan?')); row.querySelector('.day-h').click(); await new Promise((r) => { setTimeout(r, 150); });
  [...doc().querySelectorAll('.day button')].find((b) => b.textContent === 'Ja, gedaan').click(); await new Promise((r) => { setTimeout(r, 150); });
  return { plan, before, log, after: best(), level: S.level, total: await go('voortgang') };
} });
t('een afgevinkte lange rit via extern telt mee voor je langste rit en je totalen', () => {
  ok(ownTickRes.plan >= 60, `lange rit van ${ownTickRes.plan}`); ok(ownTickRes.before < 60, `vooraf ${ownTickRes.before}`); ok(Math.abs(ownTickRes.after - ownTickRes.plan) <= 5, `${ownTickRes.after} in plaats van ${ownTickRes.plan}`);
  ok(/die Bergop kon lezen/.test(ownTickRes.log), ownTickRes.log); ok(/2\s*ritten/.test(ownTickRes.total), 'telt niet mee in het totaal'); ok(/Wat je zelf afvinkte telt mee/.test(ownTickRes.total), 'geen uitleg'); ok(ownTickRes.level <= 1, `niveau ${ownTickRes.level}`);
});
const goneRes = await inApp({ settings: { planStart: addDays(localToday(), -90), eventDate: addDays(localToday(), -1), eventSport: 'Ride' }, notes: [], acts: [
  { id: 'r1', start_date_local: `${addDays(localToday(), -9)}T08:00:00`, type: 'Ride', moving_time: 3600, distance: 25000, icu_training_load: 45 }], act: async ({ doc, w }) => {
  const see = async (k) => { doc().querySelector(`#nav [data-tab=${k}]`).click(); await new Promise((r) => { setTimeout(r, 150); }); return doc().querySelector('#main').textContent; };
  const today = await see('vandaag'); const plan = await see('plan'); await see('week'); const week = doc().querySelector('#main .goal-day')?.textContent || ''; await see('vandaag'); // alleen de tocht zelf: een gemiste training eerder in die week mag wel zo heten
  [...doc().querySelectorAll('button')].find((b) => b.textContent === 'Ja, gelukt')?.click(); await new Promise((r) => { setTimeout(r, 200); });
  return { today, plan, week, after: await see('vandaag'), ticked: !!w.kbm.state.tickedRide[addDays(localToday(), -1)] };
} });
t('de dag na je hoofddoel zonder rit: geweest, een vraag, en pas na "Ja, gelukt" gereden', () => {
  const r = goneRes; ok(/geweest/.test(r.today) && /geweest/.test(r.plan), 'zegt niet geweest'); ok(!/✓[^a-z]*gereden/.test(r.today + r.plan), 'zegt al gereden');
  ok(/Is je tocht gisteren gelukt\?/.test(r.today), 'geen vraag'); ok(r.week && !/niet gedaan/.test(r.week), `Week noemt hem niet gedaan: ${r.week}`); ok(r.ticked && /gereden/.test(r.after), 'na het antwoord klopt het niet');
});
const keptRes = await inApp({ settings: { planStart: addDays(localToday(), -dow(localToday())), eventDate: addDays(localToday(), 200), eventSport: 'Ride', kidsMode: 'never', avail: { free: [60, 60, 0, 60, 0, 0, 120], kids: [60, 60, 0, 60, 0, 0, 120] } }, notes: [], acts: [
  { id: 'r1', start_date_local: `${addDays(localToday(), -9)}T08:00:00`, type: 'Ride', moving_time: 3600, distance: 25000, icu_training_load: 45 }], act: async ({ w }) => {
  const S = w.kbm.state; const d = Object.keys(S.asPlanned).filter((x) => x > localToday()).sort()[0]; if (!d) return null;
  const D = w.Date; const off = new D(`${d}T12:00:00`) - D.now(); w.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } };
  for (const x of w.kbm.weeks()) S.reviewed[x.start] = { skipped: true }; // geen terugblik: het gaat hier alleen om de bijsturing
  const lvl = () => w.kbm.dayPlan(d).sessions.find((x) => x.spec.fn === S.asPlanned[d].fn)?.spec.lvl; const was = lvl(); const min = S.asPlanned[d].lvl;
  S.adj = { ...S.adj, [S.asPlanned[d].fn]: min > 0 ? -3 : 3 }; await w.kbm.loadData(); return { d, was, min, now: lvl() };
} });
t('wat je zware training de coach leert, verandert de training van vandaag niet meer', () => { if (keptRes) ok(keptRes.was === keptRes.min && keptRes.now === keptRes.was, JSON.stringify(keptRes)); });
t('wijzig je iets op een ander apparaat, dan neemt een open app dat over', () => {
  const r = liveRes; eq(r.took, true); eq(r.name, 'Eerste'); ok(r.seen, 'niet in beeld'); ok(r.toast, 'geen melding'); eq(r.token, 'nep', 'je blijft ingelogd');
});
t('wijzig je op twee apparaten tegelijk iets, dan blijven beide wijzigingen staan, ook als een klok achterloopt', () => {
  const r = bothRes; ok(r.base && r.clean, 'onthoudt niet wat er stond, of stuurt dat mee'); eq(r.cloud, 'Nieuw,daar'); eq(r.here, 'Nieuw,daar'); eq(r.pushes, 1); eq(r.quiet, 0, 'blijft schrijven'); eq(r.race, 'Nieuw,tegelijk'); eq(r.raceCloud, 'Nieuw,tegelijk'); ok(/^true,.*,false$/.test(r.wiped), `na wissen: ${r.wiped}`);
});
t('samenvoegen: per instelling en per dag, een doel blijft één geheel, weggehaald blijft weg', () => {
  const b = { updatedAt: 1, settings: { eventName: 'A', eventDate: '1', ftp: 200, avail: { free: [1], kids: [1] }, mids: [1] }, overrides: { x: { ride: 1 }, y: { ride: 1 } }, log: [{ t: '1', text: 'oud' }] };
  const c = (f) => { const x = structuredClone(b); f(x); return x; };
  const m = c((x) => { x.settings.ftp = 210; x.settings.eventDate = '2'; x.settings.avail.kids = [2]; delete x.overrides.x; x.log.unshift({ t: '3', text: 'hier' }); });
  const o = c((x) => { x.settings.eventName = 'B'; x.settings.avail.free = [3]; x.overrides.y = { ride: 2 }; x.overrides.z = { gym: 1 }; x.log.unshift({ t: '2', text: 'daar' }); });
  const r = merge(b, m, o, false); eq(r.settings.ftp, 210); eq([r.settings.eventName, r.settings.eventDate].join(), 'B,1', 'twee halve doelen'); eq(merge(b, m, o, true).settings.eventDate, '2');
  eq(JSON.stringify(r.settings.avail), '{"free":[3],"kids":[2]}'); eq(JSON.stringify(r.overrides), '{"y":{"ride":2},"z":{"gym":1}}'); eq(r.log.map((x) => x.text).join(), 'hier,daar,oud'); eq(merge(b, m, b, false).settings.ftp, 210);
  eq(JSON.stringify(merge(b, c((x) => { x.overrides.y = { ride: 5 }; }), c((x) => { x.overrides.y = { ride: 1, tick: 1 }; }), true).overrides.y), '{"ride":5}', 'een dag gemengd');
  const g = (n) => c((x) => { x.settings.mids = [{ name: n, date: n }]; }); b.settings.mids = []; eq(merge(b, g('1'), g('2'), true).settings.mids.length, 2, 'een tussendoel kwijt');
  b.settings.mids = [{ name: 'X', date: '1' }]; const v = (date) => c((x) => { x.settings.mids = [{ name: 'X', date }]; }); eq(JSON.stringify(merge(b, v('2'), v('3'), true).settings.mids), '[{"name":"X","date":"2"}]', 'een verplaatst tussendoel dubbel');
});
t('drie ritten per week: om de week een rustige rit, en een beginner nooit twee zware', () => {
  for (const rideBase of ['starter', 'regular', 'strong']) for (const kidsMode of ['never', 'even']) {
    const s = { kidsStart: '2027-01-04', busyFrom: '2027-01-04', ...DEFAULT_SETTINGS, eventSport: 'Ride', eventDate: '2027-05-29', planStart: '2027-01-04', grow: '2027-01-04', eventKm: 150, eventHm: 1000, rideBase, gymMode: 'none', gymDays: [], matDays: [], kidsMode, holidays: false, mids: [], longFit: true, avail: { free: [0, 45, 0, 45, 0, 0, 150], kids: [0, 45, 0, 45, 0, 0, 150] } };
    let row = 0; let most = 0;
    for (const w of season(s)) { const n = generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride' && !['z2', 'recovery', 'long', 'openers', 'mix', 'prik', 'event'].includes(x.spec.fn)).length; if (n >= 2) { row++; most = Math.max(most, row); if (rideBase === 'starter') ok(false, `beginner, ${w.start}`); } else if (!w.recovery) row = 0; }
    ok(most <= 1, `${rideBase}: ${most} weken achter elkaar zonder rustige rit`);
  }
});
t('overnemen van een ander apparaat stuurt niets terug, zodat ze elkaar niet blijven bijwerken', () => { ok(liveRes.stamp, 'het tijdstip schoof op'); eq(liveRes.pushed, 0); });
t('niet overnemen terwijl je typt of een venster open hebt, wel daarna, en nooit een oudere stand', () => {
  const r = liveRes; eq([r.typing, r.typed, r.dialog].join(), 'false,Eerste,false'); eq([r.after, r.then].join(), 'true,Tijdens'); eq([r.old, r.kept].join(), 'false,Tijdens'); eq(r.soon, 'true,false', 'niet twee keer vlak na elkaar');
});
t('een kortere tussentocht kunnen laat je lange rit niet stilstaan als je einddoel verder is', () => {
  const s = { eventKm: 240, fit: [{ from: '2027-01-04', ride: 210 }] };
  eq(goalReady(s, { start: '2027-02-08', toMid: 4, toMidKm: 120 }), false); eq(goalReady({ ...s, eventKm: 120 }, { start: '2027-02-08', toMid: 4, toMidKm: 120 }), true);
});
t('Regelmaat telt een rit via Strava mee, één per dag', () => {
  const day = (n, x) => ({ start_date_local: `${addDays('2027-03-01', -n)}T08:00:00`, ...x }); const hid = { source: 'STRAVA' }; const ride = { type: 'Ride', moving_time: 3600 };
  const p = progress({ t: '2027-03-01', acts: [day(1, hid), day(1, ride), day(3, hid), day(3, hid), day(5, ride)] });
  ok(/^3 ritten en lopen in vier weken/.test(p.lines.find((x) => x.name === 'Regelmaat').text), JSON.stringify(p.lines));
});
t('Ieder een eigen volgorde: andere vormen, dezelfde dagen, tijden en soorten', () => {
  const s = { ...DEFAULT_SETTINGS, eventDate: '2027-09-05', eventKm: 216, eventHm: 4400, planStart: '2026-12-28', outdoorPower: true, mids: [], holidays: false }; const ws = season(s); const all = (n) => { setTurn(n); const r = ws.map((w) => generateWeek(w, s, 1)); setTurn(0); return r; };
  const flat = (p, key) => p.flatMap((x) => x.days.flatMap((d) => d.sessions.map((y) => key(y, d)))); const same = (y, d) => [d.date, y.slot, y.spec.fn, y.spec.min, y.spec.lvl, y.spec.indoor].join();
  const shape = (y) => [y.spec.form, y.spec.v].join(); const base = all(0); const load = (p) => flat(p, (y) => make(y.spec).load || 0).reduce((a, b) => a + b, 0);
  for (const n of [1, 2, 3, 4, 5, 123456]) { const p = all(n); eq(flat(p, same).join('|'), flat(base, same).join('|'), `indeling bij ${n}`); ok(Math.abs(load(p) / load(base) - 1) < 0.03, `belasting bij ${n}: ${load(p)} tegen ${load(base)}`); }
  const [a, b] = [flat(all(1), shape), flat(all(2), shape)]; ok(a.filter((x, i) => x !== b[i]).length > 20, 'te vaak gelijk');
  setTurn(5, '2026-12-30'); const w = { ...ws[2], start: '2026-12-28', end: '2027-01-03' }; const now = generateWeek(w, s, 1); setTurn(0); const was = generateWeek(w, s, 1);
  now.days.forEach((d, i) => { if (d.date < '2026-12-30') eq(JSON.stringify(d), JSON.stringify(was.days[i]), 'wat geweest is, blijft'); });
});
t('Widget leest de echte naam bij een gewone titel', () => { eq(JSON.stringify(wLook.cal).replaceAll(wCal.name, ''), JSON.stringify(wLook.plan)); ok(!JSON.stringify(wLook.cal).includes('Fietsen 50')); });
t('Eigen volgorde: gaat in op de dag na je update, op elk apparaat gelijk', () => {
  const tom = addDays(localToday(), 1); eq(orderRes.old.from, tom); eq(JSON.stringify(orderRes.again), JSON.stringify(orderRes.old)); ok(orderRes.loose.n > 0 && orderRes.loose.from === tom); eq(orderRes.ahead.from, localToday()); eq(JSON.stringify(orderRes.other), '{"n":77,"from":"2026-12-30"}');
});
t('Kalender: dezelfde titel met een andere training wordt toch bijgewerkt', () => eq([swapRes.same, swapRes.other].join(), '0,1'));
t('Eigen volgorde: een nieuw plan heeft hem meteen na de wizard', () => { String(setupRes); ok(setupTurn?.n > 0, JSON.stringify(setupTurn)); eq(setupTurn.from, localToday()); });
t('Nieuw in Bergop: gewone titel alleen als je kalender aanstaat', () => { const heads = (o) => newsLog(o).find(([v]) => v === 119)[1].map(([x]) => x).join(); ok(/Gewone titel/.test(heads({}))); ok(!/Gewone titel/.test(heads({ cal: false }))); });
// Het trainingsvak heeft eigen kleuren, los van de donkere stand. De kleine grijze regel moet in elke stand leesbaar zijn.
const lensRatios = await (async () => {
  const css = await (await fetch('../css/app.css', { cache: 'no-store' })).text(); const out = {}; const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const lum = (...paints) => { for (const p of paints) { pen.fillStyle = p; pen.fillRect(0, 0, 1, 1); } return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).map((x) => { const v = x / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0); };
  for (const dark of [false, true]) {
    const f = document.createElement('iframe'); f.style.cssText = 'width:402px;height:300px;position:absolute;left:-999px'; document.body.append(f); const d = f.contentDocument;
    const style = d.createElement('style'); style.textContent = css.replaceAll('(prefers-color-scheme: dark)', dark ? '(min-width: 1px)' : '(max-width: 1px)').replaceAll('(prefers-color-scheme: light)', dark ? '(max-width: 1px)' : '(min-width: 1px)'); d.head.append(style);
    for (const feest of ['', 'feest-nieuw', 'feest-kerst', 'feest-pasen']) for (const did of ['', 'did']) {
      d.body.innerHTML = `<header class="hero ${feest}"><div class="hero-mtn"><div class="lens ${did}"><div class="lens-h"><h2>Rit</h2></div><p class="lens-s">Binnen</p></div></div></header>`;
      const see = (q) => d.defaultView.getComputedStyle(d.querySelector(q)); const bg = see('.lens').backgroundColor; const [a, b] = [lum('#fff', bg), lum('#fff', bg, see('.lens-s').color)];
      out[`${dark ? 'donker' : 'licht'} ${feest} ${did}`] = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    }
    f.remove();
  }
  return out;
})();
t('Trainingsvak: de grijze regel is leesbaar in licht, donker, na een training en op feestdagen', () => { eq(Object.keys(lensRatios).length, 16); for (const [k, v] of Object.entries(lensRatios)) ok(v >= 4.5, `${k}: ${v.toFixed(2)}`); });
t('Mixrit: vier versies, even lang en even zwaar', () => {
  for (const both of [false, true]) for (const min of [40, 50, 60]) { const l = [0, 1, 2, 3].map((v) => make({ fn: 'mix', min, v, both, indoor: true })); eq(new Set(l.map((x) => `${x.minutes} ${x.load}`)).size, 1, l.map((x) => x.load).join()); eq(new Set(l.map((x) => x.text)).size, 4); }
});
t('Gewone titel in de kalender, de echte naam in de omschrijving', () => {
  eq(calName('Ride', 50), 'Fietsen 50 min'); eq(calName('Run', 40), 'Hardlopen 40 min'); eq(calName('Ride', 165), 'Fietsen 2u45');
  const rides = titleRes.sent.filter((b) => ['Ride', 'Run'].includes(b.type)); ok(rides.length > 3, 'niets verstuurd');
  for (const b of rides) { ok(/^(Fietsen|Hardlopen) \d/.test(b.name), b.name); ok(/\n#kbm-naam:\S/.test(b.description), b.description); ok(!/bergop/i.test(b.name + b.description), 'geen Bergop'); }
  ok(titleRes.sent.filter((b) => b.type === 'WeightTraining').every((b) => /^Gym/.test(b.name)), 'gym houdt zijn naam');
  eq(titleRes.hi, '', 'gewone naam');
});
t('Goud: naam in goud en de naam van de training in de kalender', () => {
  eq(titleGold.hi, 'gold-name'); eq(calName('Ride', 60, "Cadansladder 60' (binnen)"), "Cadansladder 60'");
  const rides = titleGold.sent.filter((b) => ['Ride', 'Run'].includes(b.type)); ok(rides.length > 3, 'niets verstuurd');
  for (const b of rides) { eq(b.name, b.description.match(/^#kbm-naam:(.+)$/m)[1].replace(' (binnen)', '')); ok(!/^Fietsen|binnen\)|bergop/i.test(b.name), b.name); }
});
t('nieuw in Bergop: één keer, kort, en alleen voor wie al een plan heeft', () => {
  ok(newsDue(null, true) && newsDue(String(NEWS - 1), true)); ok(!newsDue(String(NEWS), true) && !newsDue(null, false)); ok(NEWS <= Number(VERSION), 'nieuws loopt voor');
  const newsPoints = (o) => newsLog(o).find(([v]) => v === 101)[1]; const txt = (o) => newsPoints(o).flat().join(' ');
  for (const o of [{}, { rouvy: true }, { other: true }, { linked: false }, { other: true, linked: false }, { hurt: true }]) { const p = newsPoints(o); ok(p.length && newsLog(o).every(([, x]) => x.length <= 4), txt(o)); }
  const seen = (o, s) => newsLog(o, s).map(([v, p]) => `${v}:${p.length}`).join();
  eq(seen({ hurt: true }, null), '125:1,124:1,123:1,122:2,121:1,120:1,119:3,118:1,117:2,116:1,115:3,114:2,113:1,112:2,111:2,110:3,109:3,108:1,107:3,101:3', 'niets gezien'); eq(seen({ hurt: true, run: true }, '101'), '125:1,123:1,122:2,121:2,120:1,119:3,118:1,116:1,115:3,114:2,113:1,112:2,111:2,110:3,109:3,107:3', 'vorige gezien'); eq(seen({}, '107'), '125:1,124:1,123:1,122:2,121:1,120:1,119:3,118:1,117:2,116:1,115:3,114:2,113:1,112:2,111:2,110:3,109:3,108:1', 'fietsdoel'); eq(seen({ gym: true }, '108'), '125:1,124:1,123:1,122:2,121:1,120:1,119:3,118:1,117:2,116:1,115:3,114:2,113:1,112:2,111:2,110:3,109:4', 'met kracht'); ok(/lange loop/.test(JSON.stringify(newsLog({ gym: true, run: true }, '108'))), 'loper'); eq(seen({ other: true }, '108'), '116:2', 'andere app'); eq(seen({ run: true }, '101'), '125:1,123:1,122:2,121:2,120:1,119:3,118:1,116:1,115:3,114:2,113:1,112:2,111:2,110:3,109:3,107:2', 'geen blessure'); eq(seen({ other: true }, '101') + seen({}, String(NEWS)), '116:2125:1,124:1,123:1,122:2,121:1,120:1,119:3,118:1,117:2,116:1,115:3,114:2,113:1');
  ok(/ROUVY/.test(txt({ rouvy: true })) && !/ROUVY/.test(txt())); ok(!/Vandaag anders|berg/.test(txt({ other: true })), 'andere app'); ok(!/Slaap, herstel/.test(txt({ linked: false })), 'zonder metingen');
  for (const re of [/korter of langer/, /rustig/, /HIIT/, /hardlopen/, /drukke dag/, /blessure/]) ok(re.test(newsPoints()[2][1]), String(re)); ok(/fietsen in plaats van lopen/.test(newsPoints({ run: true })[2][1]));
});
t('aanpassen: bij rood kun je overslaan of kort en rustig', () => {
  const pain = assess({ rug: 7 }); const low = assess({ tsb: -35 }); const p = { ride: null, gym: { fn: 'mat' } }; const o = otherWay(qDay, low, p, 2); eq(otherWay(qDay, pain, adapt(qDay, pain, 7), 7), null, 'blessure slecht: geen rit');
  eq([o.ride.fn, o.ride.min, o.ride.indoor, o.gym.fn].join(), 'recovery,30,true,mat'); ok(make(o.ride).minutes <= 30, 'te lang');
  eq(adapt({ ...qDay, sessions: [{ slot: 'ride', spec: o.ride }] }, low, 2), null, 'gekozen blijft staan');
  const tired = assess({ tsb: -35 }); const q = adapt(qDay, tired, 2); eq(otherWay(qDay, tired, q, 2).ride, null, 'andersom: overslaan');
  eq(adapt({ ...qDay, sessions: [{ slot: 'ride', spec: q.ride }] }, tired, 2), null, 'niet nog een keer');
  const run = { date: qDay.date, sessions: [{ slot: 'ride', spec: { fn: 'runlong', min: 80, phase: 'basis' } }] };
  eq(otherWay(run, tired, adapt(run, tired, 2), 2).ride.fn, 'run'); eq(otherWay(run, low, adapt(run, low, 4), 4).ride.fn, 'recovery', 'gevoelig: niet lopen'); eq(otherWay(run, pain, adapt(run, pain, 7), 7), null, 'pijn: ook niet fietsen');
  const stop = { level: 'stop', title: 'Stop', reasons: [] }; eq(otherWay(qDay, stop, adapt(qDay, stop, 2), 2), null, 'stop is stop');
});
t('aanpassen: groen verandert niets, stop schrapt alles', () => {
  eq(adapt(qDay, assess({ rug: 1 }), 1), null);
  const a = adapt(qDay, { level: 'stop', title: 'Stop', reasons: [] }, 2);
  eq(a.ride, null); eq(a.gym, null);
});

t('overrides: overslaan en vervangen', () => {
  const p = plans[10];
  const d = p.days.find((x) => x.sessions.some((y) => y.slot === 'ride'));
  const r = applyOverrides(p, { [d.date]: { ride: null } });
  const nd = r.days.find((x) => x.date === d.date);
  ok(!nd.sessions.some((x) => x.slot === 'ride'), 'rit niet weg');
  eq(nd.skipped.length, 1);
});

t('gemiste zware training wordt verplaatst zonder twee zware dagen', () => {
  const p = plans.find((x) => x.week.phase === 'opbouw' && !x.week.kids && !x.week.recovery);
  const q = p.days.find((d) => d.sessions.some((x) => x.slot === 'ride' && ['sweetspot', 'threshold', 'vo2', 'ramptest'].includes(x.spec.fn)));
  const today = addDays(q.date, 1);
  const fixes = suggestFixes(p.days, {}, today, {});
  const f = fixes.find((x) => x.from === q.date);
  ok(f, 'geen voorstel');
  if (f.type === 'move') {
    const ti = p.days.findIndex((d) => d.date === f.to);
    const nb = [p.days[ti - 1], p.days[ti + 1]].filter(Boolean).filter((d) => d.date >= today);
    ok(!nb.some((d) => isHardDay(d)), `naast zware dag: ${f.to}`);
  }
});

t('gemiste rustige rit hoeft niet ingehaald', () => {
  const days = [{ date: '2027-03-01', avail: 60, indoor: true, sessions: [{ slot: 'ride', spec: { fn: 'z2', min: 60, phase: 'basis' } }] }];
  const f = suggestFixes(days, {}, '2027-03-02', {});
  eq(f[0].type, 'drop');
});

t('terugblik: weinig gereden of onrustige rug maakt de week lichter', () => {
  eq(reviewWeek({ plannedLoad: 300, doneLoad: 150, level: 1 }).newLevel, 0.85);
  eq(reviewWeek({ plannedLoad: 300, doneLoad: 230, level: 1 }).newLevel, 0.95);
  eq(reviewWeek({ plannedLoad: 300, doneLoad: 300, rugs: [5, 6, 5], level: 1 }).newLevel, 0.85);
  eq(reviewWeek({ plannedLoad: 300, doneLoad: 360, rugs: [2, 2], level: 1 }).newLevel, 1.05);
  eq(reviewWeek({ plannedLoad: 300, doneLoad: 300, rampRate: 9, level: 1 }).newLevel, 0.9);
  eq(reviewWeek({ plannedLoad: 300, doneLoad: 50, level: 0.8 }).newLevel, 0.75);
});

t('tussendoel: tocht op zijn dag, openers ervoor, erna geen vaste herstelweek', () => {
  const mi = W.findIndex((w) => w.mid);
  ok(mi >= 0, 'geen week met tussendoel');
  const days = plans[mi].days;
  const M = S.mids[0];
  const ev = days.find((d) => d.date === M.date);
  const e = ev.sessions.find((x) => x.spec.fn === 'event');
  ok(e && e.spec.km === M.km, 'tocht staat niet op de dag');
  eq(make(e.spec).minutes, 360, '150 km duurt');
  ok(days.some((d) => d.date < M.date && d.sessions.some((x) => x.spec.fn === 'openers')), 'geen openers');
  ok(!W[mi + 1].recovery, 'week erna is herstelweek');
  eq(days.find((d) => d.date === addDays(M.date, 1)).sessions.find((x) => x.slot === 'ride')?.spec.fn, 'recovery', 'dag erna is actief herstel');
});
// Rust na een tussendoel: één dag, tenzij je lichaam om meer vraagt.
const restPlan = { ...structuredClone(DEFAULT_SETTINGS), planStart: '2026-12-28', grow: '2026-12-28', rideNow: 120, gymFix: '2026-12-28', eventDate: '2027-09-05', eventKm: 216, eventHm: 4400, kidsMode: 'never', busyWeeks: {}, holidays: true, gymMode: 'gym', gymDays: [2], avail: { free: [60, 0, 60, 0, 60, 0, 180], kids: [45, 0, 45, 0, 45, 0, 45] },
  mids: [{ name: 'Groot', date: '2027-04-17', km: 240, hm: 2600 }, { name: 'Loopje', date: '2027-06-06', km: 10, sport: 'Run' }] };
const restRun = { ...restPlan, eventSport: 'Run', eventKm: 42.2, eventHm: '', eventDate: '2027-06-06', runBase: 'weekly', mids: [{ name: 'Rit', date: '2027-03-14', km: 80, sport: 'Ride' }] };
const fnsOf = (w, s) => generateWeek(w, s, 1).days.map((d) => d.sessions.map((x) => x.spec.fn).join('+'));
t('Rust: nooit twee herstelweken achter elkaar, en geen vaste herstelweek na een tussendoel of naast Pasen', () => {
  for (const base of [restPlan, restRun]) for (const [km, sport] of [[0], [10, 'Run'], [21.1, 'Run'], [80, 'Ride'], [240, 'Ride']]) for (let i = 4; i < 20; i++) for (const d of [5, 6]) {
    const ws = season({ ...base, mids: km ? [{ name: 'M', date: addDays('2026-12-28', i * 7 + d), km, sport }] : [] });
    ws.forEach((w, k) => { ok(!(w.recovery && ws[k + 1]?.recovery), `${base.eventKm} ${km} week ${i}: twee op rij vanaf ${w.start}`); ok(!(w.mid && ws[k + 1]?.recovery), `${km} week ${i}: herstel na het doel`); });
    if (!km) ok(!ws.some((w) => w.recovery && ['2027-03-15', '2027-03-29'].includes(w.start)), 'herstelweek naast Pasen');
  }
});
t('Rust: een week met veel feestdagen wordt niet ook nog een herstelweek', () => {
  for (const base of [restPlan, restRun]) for (let i = 0; i < 6; i++) { // het ritme begint steeds een week later
    const s = { ...base, mids: [], planStart: addDays('2027-01-04', i * 7) };
    for (const w of season(s)) if (w.recovery && !w.after && !w.longer) { let n = 0; for (let d = 0; d < 7; d++) n += freeDay(addDays(w.start, d)) ? 1 : 0; ok(n < 2, `${w.start}: ${n} feestdagen en herstel`); }
  }
});
t('Fietser met een looptussendoel: de lange loop blijft binnen de tijd van die dag als je dat koos', () => {
  const grid = [0, 60, 0, 60, 0, 75, 180]; const top = (longFit) => { const s = { ...restPlan, longFit, holidays: false, avail: { free: grid, kids: grid }, mids: [{ name: 'M', date: '2027-06-06', km: 21.1, sport: 'Run' }] };
    return Math.max(...season(s).filter((w) => w.toCross).flatMap((w) => generateWeek(w, s, 1).days.flatMap((d) => d.sessions.filter((x) => x.spec.fn === 'runlong').map((x) => x.spec.min - d.avail))), -99); };
  { const small = [0, 45, 0, 45, 0, 0, 90]; const s = { ...restPlan, longFit: true, holidays: false, avail: { free: small, kids: small }, mids: [{ name: 'M', date: '2027-06-06', km: 21.1, sport: 'Run' }] };
    for (const w of season(s).filter((x) => x.toCross)) for (const d of generateWeek(w, s, 1).days) for (const x of d.sessions) if (/^run/.test(x.spec.fn)) ok(x.spec.min <= d.avail, `${w.start}: ${x.spec.min} op een dag van ${d.avail}`); }
  ok(top(true) <= 0, String(top(true))); ok(top(false) > 0, `zonder die keuze mag het wel: ${top(false)}`);
});
t('Rust: 10 km lopen ruilt met de lange rit, en de maandag erna is actief herstel', () => {
  const ws = season(restPlan); const w = ws.find((x) => x.midGoal?.name === 'Loopje'); const f = fnsOf(w, restPlan);
  eq(f[6], 'event'); ok(!f.join().includes('long'), f.join()); ok(!w.recovery && ws[w.idx + 2].recovery, 'de vaste herstelweek schuift een week op'); ok(/sweetspot|threshold|climb|vo2|hiit/.test(f.join()), `gewone week: ${f}`);
  const nx = ws[w.idx + 1]; const g = fnsOf(nx, restPlan); ok(!nx.recovery); eq(g[0], 'recovery'); eq(g[6], 'long'); ok(/sweetspot|threshold|climb|vo2|hiit/.test(g.slice(1).join()), `daarna weer verder: ${g}`);
});
t('Rust: bij een loper komt een korte rit in de plaats van de lange loop', () => {
  const ws = season(restRun); const w = ws.find((x) => x.mid); const f = fnsOf(w, restRun);
  eq(f[6], 'event'); ok(!f.join().includes('runlong'), f.join()); const g = fnsOf(ws[w.idx + 1], restRun); ok(!ws[w.idx + 1].recovery); eq(g[0], 'recovery'); eq(g[6], 'runlong');
});
t('Rust: een korte wedstrijd in je eigen sport ruilt ook, een lange niet', () => {
  const at = (base, km, sport) => { const s = { ...base, mids: [{ name: 'Kort', date: '2027-03-14', km, sport }] }; const ws = season(s); const w = ws.find((x) => x.mid); return { w, f: fnsOf(w, s), next: fnsOf(ws[w.idx + 1], s), spec: generateWeek(w, s, 1).days[6].sessions[0].spec }; };
  const ride = at(restPlan, 80, 'Ride'); ok(ride.w.swap); eq(ride.f[6], 'event'); ok(!ride.f.join().includes('long') && !ride.spec.cross, ride.f.join()); ok(/threshold|sweetspot|tempo|hiit/.test(ride.f.join()), `gewone training blijft: ${ride.f}`); eq(ride.next[6], 'long');
  const run = at(restRun, 10, 'Run'); ok(run.w.swap); eq(run.f[6], 'event'); ok(!run.f.join().includes('runlong') && !run.spec.cross, run.f.join()); eq(run.next[6], 'runlong');
  for (const x of [at(restPlan, 150, 'Ride'), at(restPlan, 21.1, 'Run'), at(restRun, 21.1, 'Run')]) ok(!x.w.swap, 'langer: rustige week');
});
t('Rust: een tussendoel op maandag of doordeweeks laat de week niet leeg en de zondag ervoor vrij', () => {
  const grid = [0, 60, 60, 60, 0, 90, 180]; const isEv = (x) => x === 'event';
  for (const base of [restPlan, restRun]) for (const [date, km, sport] of [['2027-05-24', 150, 'Ride'], ['2027-05-26', 21.1, 'Run'], ['2027-05-24', 10, 'Run'], ['2027-05-26', 80, 'Ride']]) {
    const s = { ...base, holidays: false, avail: { free: grid, kids: grid }, mids: [{ name: 'M', date, km, sport }] }; const ws = season(s); const w = ws.find((x) => x.mid); const f = fnsOf(w, s); const ev = f.findIndex((x) => /event/.test(x || ''));
    ok(f.slice(ev + 2).some(Boolean), `${date} ${km}: na de rustige dag ga je verder: ${f}`);
    if (ev === 0) ok(!fnsOf(ws[w.idx - 1], s)[6], `${date} ${km}: zondag ervoor vrij`);
    if (w.swap && ev === 2) ok(/long/.test(f.join()), `doordeweeks ruilt niet met je lange training: ${f}`);
  }
});
t('Rust: ook met een langere rust nooit twee herstelweken op rij', () => {
  for (const [date, km, sport] of [['2027-01-24', 80, 'Ride'], ['2027-03-21', 10, 'Run'], ['2027-05-09', 10, 'Run'], ['2027-08-15', 10, 'Run']]) {
    const s = { ...restPlan, mids: [{ name: 'M', date, km, sport }], restWeeks: [addDays(date, 1)] }; const ws = season(s);
    ok(!ws.some((w, i) => w.recovery && ws[i + 1]?.recovery), date);
  }
});
t('Rust: ook voor een zwaar tussendoel in de andere sport geen herstelweek vlak ervoor', () => {
  for (const [base, km, sport] of [[restPlan, 21.1, 'Run'], [restRun, 150, 'Ride']]) for (let x = 27; x < 200; x += 7) {
    const s = { ...base, mids: [{ name: 'M', date: addDays('2027-01-04', x), km, sport }] }; const ws = season(s); const w = ws.find((y) => y.mid); if (!w || w.swap || w.after) continue;
    ok(!ws[w.idx - 1]?.recovery, `${sport} ${w.start}`); ok(!ws.some((y, i) => y.recovery && ws[i + 1]?.recovery), `op rij ${w.start}`);
  }
});
t('Loper met een fietstocht: de lange rit blijft binnen de tijd van die dag als je dat koos', () => {
  const grid = [0, 60, 0, 60, 0, 75, 165]; const s = { ...restRun, longFit: true, holidays: false, avail: { free: grid, kids: grid }, mids: [{ name: 'M', date: '2027-04-17', km: 150, sport: 'Ride' }] };
  const list = season(s).filter((w) => w.toCross).map((w) => [w, generateWeek(w, s, 1).days.find((d) => d.sessions.some((x) => x.spec.fn === 'long'))]).filter(([, d]) => d);
  ok(list.length >= 4, `ritten ${list.length}`); const min = (d) => d.sessions.find((x) => x.spec.fn === 'long').spec.min;
  for (const [w, d] of list) ok(min(d) <= grid[d.d] && (!w.recovery || min(d) < grid[d.d]), `${w.start}: ${min(d)}`);
});
t('Rust: vraagt je lichaam om meer, dan wordt de week erna herstel en de week daarna niet', () => {
  const s = { ...restPlan, restWeeks: ['2027-04-19', '2027-06-07'] }; const ws = season(s); const at = (d) => ws.find((w) => w.start === d);
  for (const d of s.restWeeks) { ok(at(d).recovery && at(d).longer, d); ok(!ws[at(d).idx + 1].recovery, `na ${d}`); }
  ok(!season({ ...restPlan, restWeeks: ['2027-05-31'] }).some((w) => w.longer), 'alleen na een tussendoel');
});
t('Matoefeningen in de week van een tussendoel staan op je eigen krachtdag', () => {
  const mats = (s) => { const w = season(s).find((x) => x.midGoal?.name === 'Groot'); return generateWeek(w, s, 1).days.filter((d) => d.sessions.some((x) => x.slot === 'gym')).map((d) => d.d).join(); };
  eq(mats(restPlan), '2'); eq(mats({ ...restPlan, gymDays: [1, 4] }), '1', 'niet de dag ervoor'); eq(mats({ ...restPlan, gymDays: [] }), '', 'niets gekozen'); eq(mats({ ...restPlan, gymMode: 'none' }), '');
});
t('Een drukke week met korte dagen: de lange training past in je tijd', () => {
  for (const s of [restPlan, restRun, { ...restPlan, avail: { ...restPlan.avail, kids: [30, 0, 30, 0, 0, 60, 0] } }, { ...restRun, avail: { ...restRun.avail, kids: [0, 45, 0, 45, 0, 0, 0] } }]) for (const w of season(s).filter((x) => x.start >= '2027-01-11' && !x.mid && x.phase !== 'race')) {
    const b = { ...s, busyWeeks: { [w.start]: true } }; const wk = season(b)[w.idx];
    for (const d of generateWeek(wk, b, 1).days) for (const x of d.sessions) if (/^(long|runlong)$/.test(x.spec.fn)) ok(x.spec.min <= Math.max(30, d.avail), `${s.eventKm} ${w.start}: ${x.spec.min} op ${d.avail}`);
  }
});
t('Lopen: de lange loop in de afbouw is korter dan je langste, ook met korte dagen', () => {
  for (const free of [[45, 0, 45, 0, 45, 0, 45], [45, 0, 45, 0, 45, 0, 60], [0, 60, 0, 60, 0, 0, 60], [60, 0, 60, 0, 60, 0, 180]]) for (const longFit of [true, false]) {
    const s = { ...restRun, mids: [], longFit, avail: { free, kids: free } }; const ws = season(s);
    const l = ws.map((w) => generateWeek(w, s, 1).days.flatMap((d) => d.sessions).find((x) => x.spec.fn === 'runlong')?.spec.min || 0); const i = ws.findIndex((w) => w.phase === 'taper');
    ok(l[i] >= 30 && l[i] <= Math.max(...l.slice(0, i)) * 0.7, `${free} ${longFit}: ${l}`);
  }
});
// Slechte nacht op een dag die al rustig is: het advies en de vraag staan in één blok.
const nightEasy = await inApp({ settings: { planStart: addDays(weekStart(localToday()), -7), eventDate: addDays(weekStart(localToday()), 223), kidsMode: 'never', mids: [{ name: 'Rondje', date: addDays(localToday(), -1), km: 120 }], gymMode: 'none', avail: { free: Array(7).fill(60), kids: Array(7).fill(60) } }, extra: { days: { [localToday()]: { l: 'oranje', s: ['slaap'], shown: true } } }, notes: [], well: [{ id: localToday(), sleepSecs: 27000, sleepScore: 45 }], act: async ({ doc }) => {
  doc().querySelector('[data-tab=vandaag]').click(); const line = [...doc().querySelectorAll('.ask-line')];
  return { adv: doc().querySelectorAll('.advice.keep').length, n: line.length, text: line[0]?.textContent, btns: line[0]?.querySelectorAll('button').length, all: doc().querySelector('main').textContent };
} });
t('Slecht geslapen en al een rustige training: één regel boven je training, geen apart advies', () => {
  const x = nightEasy; eq([x.adv, x.n, x.btns].join(), '0,1,0', x.all.slice(0, 600));
  eq(x.text, 'Je slaapscore is 45'); ok(!/Rustiger aan vandaag|Je sliep slecht|sliep goed|Klopt het|Hoe sliep je/.test(x.all), x.all.slice(0, 600));
});
// Alleen korte slaapuren, zonder score: ook dat is gemeten, dus geen vraag hoe je sliep.
const nightShort = await inApp({ settings: { planStart: addDays(weekStart(localToday()), -7), eventDate: addDays(weekStart(localToday()), 223), kidsMode: 'never', mids: [], gymMode: 'none', holidays: false }, extra: { overrides: { [localToday()]: { ride: { fn: 'sweetspot', min: 60, lvl: 1, phase: 'basis', indoor: true }, frozen: true } } }, notes: [], well: [{ id: localToday(), sleepSecs: 16560 }], act: async ({ doc }) => {
  doc().querySelector('[data-tab=vandaag]').click(); return { btns: [...doc().querySelectorAll('.advice button')].map((b) => b.textContent).join('|'), all: doc().querySelector('main').textContent };
} });
t('Kort geslapen volgens je horloge: wel de keuzes, geen vraag hoe je sliep', () => {
  eq(nightShort.btns, 'Rustiger, 40 min|Houd het plan', nightShort.all.slice(0, 700)); ok(!/Hoe sliep je|Klopt het|sliep goed/i.test(nightShort.all), nightShort.all.slice(0, 700));
});
// Mild advies bij een stevige training: alleen de keuzes, geen vraag of de meting klopt.
const nightMild = await inApp({ settings: { planStart: addDays(weekStart(localToday()), -7), eventDate: addDays(weekStart(localToday()), 223), kidsMode: 'never', mids: [], gymMode: 'none', holidays: false }, extra: { overrides: { [localToday()]: { ride: { fn: 'sweetspot', min: 60, lvl: 1, phase: 'basis', indoor: true }, frozen: true } }, days: { [localToday()]: { l: 'oranje', s: ['slaap'], shown: true } } }, notes: [], well: [{ id: localToday(), sleepSecs: 27000, sleepScore: 45 }], act: async ({ doc }) => {
  doc().querySelector('[data-tab=vandaag]').click(); const open = { btns: [...doc().querySelectorAll('.advice button')].map((b) => b.textContent + (b.classList.contains('primary') ? '*' : '')).join('|'), all: doc().querySelector('main').textContent };
  [...doc().querySelectorAll('.advice button')].find((b) => b.textContent === 'Houd het plan')?.click(); return { open, kept: doc().querySelector('main').textContent, adv: doc().querySelectorAll('.advice .row button').length };
} });
t('De lange training groeit zonder grote sprong, en na een zware tocht rust tot woensdag', () => {
  const free = [0, 60, 0, 60, 0, 75, 165]; const more = [0, 60, 60, 60, 0, 90, 240]; const short = [0, 45, 0, 45, 0, 0, 90];
  const s0 = { ...restPlan, holidays: false, mids: [{ name: 'A', date: '2027-04-17', km: 240 }] };
  for (const s of [{ ...s0, avail: { free, kids: free } }, { ...s0, avail: { free: more, kids: more } }, { ...restRun, avail: { free: short, kids: short } }]) {
    const run = s.eventSport === 'Run'; let top = 0;
    for (const w of season(s)) {
      const days = generateWeek(w, s, 1).days; const longs = days.flatMap((d) => d.sessions).filter((x) => ['long', 'runlong'].includes(x.spec.fn)).map((x) => x.spec.min);
      if (top && w.start >= '2027-01-04' && !w.after) for (const m of longs) ok(m <= top + (w.past?.big ? 0 : run ? 20 : 30), `${w.start}: ${m} na hooguit ${top}`);
      if (w.past?.big && !run) for (const d of days.slice(0, 2)) for (const x of d.sessions) ok(!['tempo', 'sweetspot', 'threshold', 'vo2', 'hiit', 'over', 'climb'].includes(x.spec.fn), `${w.start} dag ${d.d}: ${x.spec.fn}`);
      top = Math.max(top, ...longs);
    }
  }
});
const byKeys = await inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -7), eventDate: addDays(weekStart(localToday()), 223), kidsMode: 'never', mids: [], gymMode: 'none', holidays: false }, act: async ({ doc: page, w }) => {
  const doc = page(); const wait = () => new Promise((r) => { setTimeout(r, 150); }); const pick = () => [...doc.querySelectorAll('.day select')].find((x) => /^Verplaats/.test(x.getAttribute('aria-label') || '')); const n = () => Object.keys(w.kbm.state.overrides).length;
  doc.querySelector('[data-tab=week]').click(); await wait(); doc.querySelector('[aria-label="Week vooruit"]')?.click(); await wait();
  for (let i = 0; i < 7 && !pick(); i++) { const b = doc.querySelectorAll('.day .day-h')[i]; if (!b) break; if (b.getAttribute('aria-expanded') !== 'true') { b.click(); await wait(); } }
  const s = pick(); if (!s) return { none: doc.querySelector('main').innerHTML.slice(0, 300) };
  const was = n(); const step = (i) => { s.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); s.selectedIndex = i; s.dispatchEvent(new w.Event('change', { bubbles: true })); };
  step(1); step(Math.min(2, s.options.length - 1)); await wait(); const still = n() === was; const btns = [...s.parentNode.querySelectorAll('.pick-go')].map((x) => x.textContent).join();
  s.parentNode.querySelector('.pick-go')?.click(); await wait(); return { still, btns, done: n() > was || !!doc.querySelector('dialog[open]') };
} });
t('Een fietser op weg naar een loop begint met een halfuur en loopt vlak voor een halve het langst', () => {
  const grid = [0, 60, 0, 60, 0, 90, 180]; const s = { ...restPlan, holidays: false, longFit: true, gymMode: 'none', gymDays: [], rideNow: 120, eventDate: '2027-06-27', eventKm: 177, eventHm: 5000, avail: { free: grid, kids: grid }, mids: [{ name: 'H', date: '2027-03-07', km: 21.1, sport: 'Run' }] };
  const all = season(s); const mins = (w) => generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride' && x.spec.fn !== 'event');
  const runs = all.filter((w) => w.toCross).map((w) => Math.max(0, ...mins(w).filter((x) => /^run/.test(x.spec.fn)).map((x) => x.spec.min)));
  eq(runs[0], 30); let top = 0; for (const n of runs) { ok(!top || n <= top + 15, runs.join()); top = Math.max(top, n); }
  ok(top >= 90, runs.join()); eq(runs[runs.length - 2], top, runs.join());
  const sum = (w) => mins(w).reduce((n, x) => n + x.spec.min, 0); const at = all.findIndex((w) => w.mid);
  ok(sum(all[at + 1]) <= Math.max(...all.slice(0, at).map(sum)) * 1.12, 'de week erna springt niet omhoog');
});
t('Rond een lange zondag, een eerste snelle training en de weken na een halve blijft de opbouw rustig', () => {
  const hard = ['tempo', 'sweetspot', 'threshold', 'vo2', 'hiit', 'over', 'climb'];
  const ride = { ...restPlan, holidays: false, longFit: true, gymMode: 'none', gymDays: [], rideBase: 'strong', rideNow: 180, planStart: '2027-03-15', grow: '2027-03-15', eventDate: '2027-09-05', eventKm: 216, eventHm: 4400, kidsMode: 'alternate', kidsAnchor: '2027-03-22', avail: { free: [60, 90, 60, 90, 0, 120, 300], kids: [60, 60, 60, 60, 0, 60, 60] }, mids: [] };
  const weeksOf = season(ride).map((w) => generateWeek(w, ride, 1).days); let long = 0;
  weeksOf.forEach((d, i) => { if (!i || !weeksOf[i - 1][6].sessions.some((x) => x.spec.fn === 'long' && x.spec.min >= 150)) return; long++; ok(!d[0].sessions.some((x) => hard.includes(x.spec.fn)), `week ${i + 1}: zware maandag na een lange zondag`); });
  ok(long > 3, 'er zijn lange zondagen');
  const fresh = { ...restPlan, holidays: false, longFit: true, gymMode: 'none', gymDays: [], eventSport: 'Run', eventKm: 42.2, eventHm: '', runBase: 'new', planStart: '2027-01-04', eventDate: '2027-07-04', avail: { free: [0, 60, 45, 60, 0, 45, 150], kids: [0, 60, 45, 60, 0, 45, 150] }, mids: [] };
  let most = 0; for (const w of season(fresh)) { const q = generateWeek(w, fresh, 1).days.flatMap((d) => d.sessions).filter((x) => /^run/.test(x.spec.fn) && x.spec.fn !== 'runlong').map((x) => x.spec.min || 0); const top = Math.max(0, ...q); if (most && top) ok(top <= Math.max(30, most) + 15, `week ${w.number}: ${top} na ${most}`); most = Math.max(most, top); }
  const run = { ...fresh, runBase: 'weekly', eventDate: '2027-10-17', planStart: '2027-05-03', mids: [{ name: 'H', date: '2027-08-28', km: 21.1, sport: 'Run' }] };
  const all = season(run); const lr = all.map((w) => Math.max(0, ...generateWeek(w, run, 1).days.flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'runlong').map((x) => x.spec.min))); const at = all.findIndex((w) => w.mid);
  ok(at > 0 && lr[at + 2] <= Math.max(...lr.slice(0, at)), `twee weken na de halve: ${lr.slice(at - 3, at + 4).join()}`);
});
t('Na een zware loop alleen rustig, herstel in de drukke week, en een beginner één zware training per week', () => {
  const free = [0, 60, 0, 60, 0, 60, 180]; const kids = [0, 45, 0, 45, 0, 0, 75]; const base = { ...restPlan, holidays: false, longFit: true, gymMode: 'none', gymDays: [], mids: [] };
  const hardOn = (w, s) => generateWeek(w, s, 1).days.filter((d) => d.sessions.some((x) => ['tempo', 'sweetspot', 'threshold', 'vo2', 'hiit', 'over', 'climb', 'runtempo', 'runint', 'runmp', 'runtest'].includes(x.spec.fn))).map((d) => d.d);
  const run = { ...base, eventSport: 'Run', eventKm: 42.2, eventHm: '', eventDate: '2027-06-06', runBase: 'weekly', avail: { free, kids }, mids: [{ name: 'H', date: '2027-03-07', km: 21.1, sport: 'Run' }] };
  const after = season(run).find((w) => w.past?.big); ok(after); eq(hardOn(after, run).join(), '', 'week na de halve marathon');
  const alt = { ...base, kidsMode: 'alternate', kidsAnchor: '2027-01-04', planStart: '2027-01-04', grow: '2027-01-04', eventDate: '2027-06-12', eventKm: 150, eventHm: 1500, avail: { free: [0, 60, 0, 75, 0, 60, 180], kids: [0, 60, 0, 60, 0, 0, 90] } };
  const rest = season(alt).filter((w) => w.recovery && !w.after); ok(rest.length > 2); ok(rest.every((w) => w.kids), rest.map((w) => `${w.start}${w.kids ? '' : ' vrij'}`).join());
  const best = Math.max(...season({ ...alt, kidsMode: 'never' }).flatMap((w) => generateWeek(w, { ...alt, kidsMode: 'never' }, 1).days).flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'long').map((x) => x.spec.min)); eq(best, 180, 'de lange rit groeit tot de tijd van die dag');
  const fresh = { ...base, rideBase: 'starter', rideNow: 45, eventKm: 80, eventHm: 500, eventDate: '2027-03-06', planStart: '2027-01-04', grow: '2027-01-04', avail: { free: [0, 60, 0, 60, 0, 0, 120], kids: [0, 45, 0, 45, 0, 0, 60] } };
  for (const w of season(fresh)) ok(hardOn(w, fresh).length <= 1, `${w.start}: ${hardOn(w, fresh)}`);
});
t('Op weg naar een loop groeit de langste loop hooguit een kwartier per keer', () => {
  const free = [0, 60, 60, 60, 0, 120, 210];
  for (const km of [15.1, 21.1, 42.2]) {
    const s = { ...restPlan, holidays: false, avail: { free, kids: free }, mids: [{ name: 'L', date: '2027-05-16', km, sport: 'Run' }] }; let top = 0; let n = 0;
    for (const w of season(s)) if (w.toCross) {
      const best = Math.max(0, ...generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => /^run/.test(x.spec.fn)).map((x) => x.spec.min));
      if (top) { ok(best <= top + 15, `${km} km, ${w.start}: ${best} na ${top}`); n++; } top = Math.max(top, best);
    }
    ok(n > 3, `${km}: ${n} weken`);
  }
});
t('Met de pijltjes door de lijst met dagen: pas verplaatsen als je op de knop drukt', () => eq([byKeys.still, byKeys.btns, byKeys.done].join(), 'true,Verplaats,true', JSON.stringify(byKeys)));
t('Na een slechte nacht alleen de keuzes, en "Houd het plan" laat je training staan', () => {
  const { open, kept, adv } = nightMild; eq(open.btns, 'Rustiger, 40 min*|Houd het plan'); ok(/Je sliep slecht\. Kies wat vandaag past\./.test(open.all), open.all.slice(0, 700));
  ok(!/Je sliep (slecht[^.]|onrustig)|Kies je voor rustiger|Vandaag anders|Bekijk de stappen|alcohol/i.test(open.all), open.all.slice(0, 700));
  eq(adv, 0, kept.slice(0, 700)); ok(/60 min|59 min|Stevige blokken1u/.test(kept) && !/Klopt het|sliep goed/.test(open.all + kept), kept.slice(0, 700));
});
t('Ritme: drie weken opbouwen, één lichter, en nooit meer dan vier gewone weken op rij', () => {
  const easy = (w, s) => { const a = s.avail.free; const n = a.reduce((x, y) => x + y, 0); return w.recovery || (w.mid && !w.swap) || w.after || ['taper', 'race'].includes(w.phase) || a.reduce((x, v, d) => x + (freeFor(s, addDays(w.start, d)) ? v : 0), 0) >= n / 3; };
  for (const sport of ['Ride', 'Run']) for (let n = 8; n <= 40; n += 4) for (const holidays of [true, false]) for (const mid of [null, [10, 'Run'], [80, 'Ride'], [150, 'Ride']]) for (let m = 3; m < n - 1; m += 5) {
    const mids = mid ? [{ name: 'Tussen', date: addDays('2027-01-04', m * 7 + 6), km: mid[0], sport: mid[1] }] : [];
    const s = { ...restPlan, holidays, planStart: '2027-01-04', eventSport: sport, eventKm: sport === 'Run' ? 42.2 : 216, eventDate: addDays('2027-01-04', n * 7 - 1), mids };
    let run = 0; let prev = null; const ws = season(s);
    for (const w of ws) { run = easy(w, s) ? 0 : run + 1; ok(run <= 4, `${sport} ${n} weken, ${JSON.stringify(mids)}: week ${w.number}`); ok(!(prev?.recovery && w.recovery), `twee herstelweken, week ${w.number}`); prev = w; }
    if (n >= 24 && !mid && !holidays) { // drie op één is de gewone maat: hooguit twee stukken wijken af, als het aantal weken niet uitkomt
      const runs = ws.filter((w) => !['taper', 'race'].includes(w.phase)).map((w) => (w.recovery ? 'H' : '-')).join('').split('H').map((x) => x.length);
      ok(runs.filter((x) => x !== 3).length <= 2 && Math.min(...runs) >= 2, runs.join());
    }
  }
});
t('Kracht: koos je niets, dan staat hij nooit voor een zware dag en valt hij niet weg', () => {
  for (const free of [[60, 0, 60, 0, 60, 0, 180], [60, 60, 60, 60, 60, 0, 180], [0, 60, 0, 0, 0, 0, 180]]) {
    const s = { ...restPlan, mids: [], holidays: false, gymMode: 'gym', gymDays: [0, 2], gymPicked: false, gymFix: '2020-01-06', avail: { free, kids: free } };
    for (const w of season(s).filter((x) => x.start >= '2027-01-04' && !['taper', 'race'].includes(x.phase))) {
      const { days } = generateWeek(w, s, 1); const on = days.filter((d) => d.sessions.some((x) => x.slot === 'gym'));
      eq(on.length, days.some((d) => d.oneGym) ? 1 : 2, `week ${w.number}, ${free}`); // in de zwaarste weken één keer
      for (const d of on) if (d.sessions.some((x) => x.spec.fn === 'gym')) ok(!days[d.d + 1]?.sessions.some((x) => /^(long|threshold|vo2|sweetspot|climb|tempo|ramptest|horntest)$/.test(x.spec.fn)), `week ${w.number}, dag ${d.d}, ${free}`);
    }
  }
});
const gymAuto = await inApp({ token: '', notes: [], settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 251), kidsMode: 'never', mids: [], holidays: false, gymMode: 'gym', gymDays: [0, 2], avail: { free: [60, 60, 60, 60, 60, 0, 180], kids: [60, 60, 60, 60, 60, 0, 180] } }, act: async ({ doc, w }) => {
  const wait = () => new Promise((r) => { setTimeout(r, 80); }); const s = () => w.kbm.state.settings; const r = { fix: s().gymFix, picked: !!s().gymPicked };
  doc().querySelector('[data-tab=instellingen]').click(); await wait(); [...doc().querySelectorAll('main button')].find((b) => /^Kracht/.test(b.textContent.trim())).click(); await wait();
  const on = () => [...doc().querySelectorAll('.daychips button')].flatMap((b, i) => (b.classList.contains('on') ? [i] : [])); r.on = on(); r.text = doc().querySelector('main').textContent;
  const free = [0, 1, 2, 3, 4].find((i) => !r.on.includes(i)); doc().querySelectorAll('.daychips button')[free].click(); await wait();
  r.want = [...r.on, free].sort((a, b) => a - b).join(); r.days = [...s().gymDays].sort((a, b) => a - b).join(); r.after = !!s().gymPicked && !!s().gymFix; r.text2 = doc().querySelector('main').textContent; return r;
} });
t('Kracht: Bergop zoekt de dagen tot je er zelf een aantikt, dan staan ze vast', () => {
  eq([gymAuto.fix || '', gymAuto.picked].join(), ',false'); ok(gymAuto.on.length === 2, gymAuto.on.join()); ok(/Bergop zoekt nu elke week de beste dagen/.test(gymAuto.text), gymAuto.text);
  eq(gymAuto.days, gymAuto.want); ok(gymAuto.after); ok(/Jij kiest, elke dag mag/.test(gymAuto.text2), gymAuto.text2);
});
t('Horn-test: in een drukke week alleen als hij in je tijd past', () => {
  const s = { ...restPlan, mids: [], kidsMode: 'never' }; const w = season(s).find((x) => x.hornTest); const has = (kids) => { const b = { ...s, avail: { ...s.avail, kids }, busyWeeks: { [w.start]: true } }; return generateWeek({ ...season(b)[w.idx], hornTest: true }, b, 1).days.some((d) => d.sessions.some((x) => x.spec.fn === 'horntest')); };
  eq(has([45, 0, 45, 0, 45, 0, 60]), false); eq(has([90, 0, 90, 0, 90, 0, 90]), true);
});
// In de echte app: gisteren was je tussendoel.
const afterMid = (extra, acts = []) => inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -70), eventDate: addDays(weekStart(localToday()), 160), kidsMode: 'never', gymMode: 'none', mids: [{ name: 'Rondje', date: addDays(localToday(), -1), km: 120 }], ...(extra.settings || {}) }, extra: { checkins: extra.checkins || {} }, notes: [], acts, act: async ({ doc, w }) => {
  await w.kbm.loadData?.(); const was = (w.kbm.state.settings.restWeeks || []).length;
  doc().querySelector('[data-tab=vandaag]').click(); const bad = [...doc().querySelectorAll('.slept .segb')].find((b) => /Slecht/.test(b.textContent)); bad?.click();
  const now = w.kbm.state.settings.restWeeks || []; const wk = w.kbm.weeks().find((x) => x.start === now[0]);
  doc().querySelector('[data-tab=week]').click(); if (wk && wk.start > localToday()) doc().querySelector('[aria-label="Week vooruit"]').click();
  return { was, now: now.length, longer: !!wk?.longer, text: doc().querySelector('.week-rest')?.textContent || '' };
} });
const midCalm = await afterMid({}); const midHurt = await afterMid({ settings: { injury: { on: true, kind: 'rug' } }, checkins: { [localToday()]: { rug: 5 } } });
t('Na een tussendoel: één slechte nacht verandert je week niet, een blessure die opspeelt wel', () => {
  eq([midCalm.was, midCalm.now].join(), '0,0'); eq(midCalm.text, ''); eq(midHurt.now, 1); ok(midHurt.longer); ok(/Je rug speelt op, dus deze week is rustiger/.test(midHurt.text), midHurt.text);
});

t('tussendoel: lange ritten groeien ernaartoe, meer bij 240 km', () => {
  const longOf = (set) => {
    const ws = season(set); const mi = ws.findIndex((w) => w.mid);
    return Math.max(...ws.slice(mi - 4, mi).flatMap((w) => generateWeek(w, set, 1).days).flatMap((d) => d.sessions.filter((x) => x.spec.fn === 'long').map((x) => x.spec.more || x.spec.min)));
  };
  const a = longOf(S); const b = longOf({ ...S, mids: [{ ...S.mids[0], km: 240 }] });
  ok(a >= 180, `lange rit voor 150 km te kort: ${a}`);
  ok(b > a, `240 km geeft geen langere rit: ${a} vs ${b}`);
});

t('HIIT: elke variant en elk niveau duurt 25 tot 45 minuten', () => {
  for (const v of Object.keys(HIIT)) for (let lvl = 0; lvl <= 3; lvl++) {
    const w = make({ fn: 'hiit', v, lvl, min: 35, indoor: true });
    ok(w.minutes >= 25 && w.minutes <= 45, `${v} niveau ${lvl}: ${w.minutes} min`);
    ok(w.kind === 'quality' && w.load > 0, `${v} geen kwaliteit`);
  }
});

const varied = { ...S, eventDate: '2027-09-05', eventKm: 216, eventHm: 4400, planStart: '2026-12-28', mids: [{ name: 'Heuvels', date: '2027-04-17', km: 240, hm: 2600 }] };
const variedWeeks = season(varied).map((w) => ({ w, rides: generateWeek(w, varied, 1).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride') }));
t('Vormen: even lang en even zwaar als het vlakke blok, zonder kapotte stappen', () => {
  setRideContext({ outdoorPower: true });
  const sets = { z2: ['golf', 'snel', 'trap', 'zon', 'peper'], tempo: ['op', 'prik'], sweetspot: ['op', 'prik', 'kracht'], threshold: ['op'], climb: ['op', 'kracht'], long: ['snel'] };
  for (const [fn, forms] of Object.entries(sets)) for (const form of forms) for (const min of [30, 45, 60, 75, 95, 120]) for (let lvl = 0; lvl <= 3; lvl++) {
    const a = make({ fn, min, lvl, indoor: true, phase: 'opbouw', land: 'berg' }); const b = make({ fn, form, min, lvl, indoor: true, phase: 'opbouw', land: 'berg' });
    eq(b.minutes, a.minutes, `${fn} ${form} ${min}`); ok(Math.abs(b.load - a.load) <= Math.max(2, a.load * 0.05), `${fn} ${form} ${min}: ${b.load} tegen ${a.load}`);
    ok(b.blocks.every((x) => x.steps.every((s) => s.m > 0 && (s.p > 0 || s.from > 0))) && !/undefined|NaN/.test(b.text), b.text);
    if (fn === 'z2') ok(!b.hard && b.blocks.every((x) => x.steps.every((s) => (s.p || s.to) <= 76)), `${form} blijft rustig`);
  }
  setRideContext({ outdoorPower: false });
  ok(/^Z2 duur/.test(make({ fn: 'z2', form: 'golf', min: 60 }).name), 'buiten op hartslag geen golven');
  for (const part of [1, 2, 3]) for (const min of [45, 60, 90]) { const x = make({ fn: 'threshold', form: 'heuvel', part, min, indoor: true }); ok(Math.abs(x.minutes - min) <= 1, `${part} ${min}: ${x.minutes}`); ok(x.name.startsWith('Heuvelronde')); }
});
t('Cadans: één vast getal per stap, ook in woorden, en niet zwaar trappen met een knie of rug', () => {
  const x = make({ fn: 'climb', form: 'kracht', land: 'berg', min: 75, lvl: 2, indoor: true });
  ok(/^- \d+m 87% 65rpm$/m.test(x.text), x.text); ok(!/\d-\d+rpm/.test(x.text), 'geen bandbreedte'); ok(/Cadans als richtlijn\. Klimblok: rond 65 en 85/.test(x.text), x.text);
  ok(/LTHR 80rpm$/m.test(make({ fn: 'climb', min: 75, lvl: 1 }).text), 'ook op hartslag');
  setRideContext({ soft: true }); const y = make({ fn: 'climb', form: 'kracht', land: 'berg', min: 75, lvl: 2, indoor: true }); setRideContext({ soft: false });
  ok(!/ (5|6|7)\drpm/.test(y.text) && !/zwaar/.test(y.name), y.text);
  for (const { rides } of variedWeeks) ok(rides.filter((r) => r.spec.form === 'kracht').length <= 1, 'zwaar trappen hooguit één keer per week');
});
t('Cadans: elke stap van elke fietstraining heeft er een, en binnen gaat hij mee naar je trainingsapp', () => {
  const specs = [...['z2', 'recovery', 'tempo', 'sweetspot', 'threshold', 'vo2', 'climb', 'long', 'openers', 'mix', 'prik', 'ramptry', 'ramptest'].flatMap((fn) => [0, 3].map((lvl) => ({ fn, lvl }))),
    ...Object.keys(HIIT).map((v) => ({ fn: 'hiit', v, lvl: 1 })), { fn: 'mix', both: true }, { fn: 'threshold', form: 'heuvel', part: 2 }, ...['gewoon', 'berg', 'heuvel', 'vlak'].map((land) => ({ fn: 'long', phase: 'specifiek', land, lvl: 2, min: 240 }))];
  for (const s of specs) { const x = make({ min: 60, indoor: true, ...s }); const lines = x.text.split('\n').filter((l) => /^- /.test(l));
    ok(x.blocks.every((b) => b.steps.every((q) => q.c >= 60 && q.c <= 100)), x.name); ok(lines.length && lines.every((l) => / \d+rpm$/.test(l)), x.text);
    ok(/Cadans als richtlijn/.test(x.text) && /Zet ERG aan/.test(x.text) && !/undefined|null|NaN/.test(x.text), x.text); }
  ok(/^- 30s 100% 100rpm$/m.test(make({ fn: 'mix', both: true, min: 50, indoor: true }).text));
  const horn = make({ fn: 'horntest', min: 85 }); ok(/^- 60m 80%$/m.test(horn.text) && !/Zet ERG aan/.test(horn.text) && /lichtste verzet\. Vaak trap je daar 55 tot 70/.test(horn.text), horn.text);
  const out = make({ fn: 'z2', min: 60 }); ok(!/rpm|ERG/.test(out.text) && out.blocks[0].steps[0].c === 85, out.text);
});
t('Cadans: naast je watts bij de stappen, zonder percentage, en in wat MyWhoosh, ROUVY en Zwift krijgen', () => {
  for (const [app, { row, text }] of Object.entries(cadRun)) { const lines = text.split('\n').filter((l) => /^- /.test(l));
    ok(/^Zwaar: 200\sW30 s\|100\srpm$/.test(row), `${app}: ${row}`); ok(lines.length > 5 && lines.every((l) => / \d+rpm$/.test(l)), text); eq(/ramp/.test(text), app === 'zwift', app); }
});
t('Afwisseling: de Heuvelronde groeit naar de tocht, en rustige ritten zijn niet steeds hetzelfde', () => {
  eq(variedWeeks.filter(({ w }) => w.hill).map(({ w }) => w.hill).join(), '1,2,3');
  eq(variedWeeks.flatMap(({ rides }) => rides).filter((x) => x.spec.form === 'heuvel').map((x) => x.spec.part).join(), '1,2,3');
  ok(variedWeeks.filter(({ w }) => w.hill).every(({ w }) => w.toMid >= 2 && !w.recovery), 'niet in de laatste week');
  ok(variedWeeks.some(({ rides }) => rides.some((x) => x.spec.form === 'kracht')), 'klimblokken voor de bergen');
  for (const { w, rides } of variedWeeks) { const z = rides.filter((x) => x.spec.fn === 'z2').map((x) => x.spec.form || ''); ok(z.every((f, i) => !i || f !== z[i - 1]), `week ${w.number}: ${z}`); }
  ok(new Set(variedWeeks.flatMap(({ rides }) => rides).filter((x) => x.spec.fn === 'z2').map((x) => x.spec.form)).size >= 5);
});

const goldWeeks = (since, s = varied, place = 1) => { setGold(since, place); const out = season(s).map((w) => ({ w, rides: generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride') })); setGold(''); return out; };
const stepsOf = (x) => renderBlocks(x.blocks.slice(1, -1).map((b) => ({ n: b.n, steps: b.steps })), x.onHr, !x.indoor); const callOf = (x) => x.name.replace(' (binnen)', '').replace(/[ ,]*\d.*$/, '');
const noTest = (list) => list.flatMap(({ rides }) => rides).filter((x) => !['ramptest', 'ramptry', 'horntest', 'event'].includes(x.spec.fn));
t('Goud: een gouden rit is nergens gelijk aan een gewone, en ook niet aan die van een ander met goud', () => {
  const kinds = [varied, { ...varied, mids: [], outdoorPower: true }, { ...varied, mids: [], eventKm: 150, eventHm: 300, ready: [{ from: '2027-01-01', ok: true }] }, { ...varied, eventHm: 1800, trainer: false, ready: [{ from: '2027-01-01', ok: true }] }];
  for (const s of kinds) {
    setRideContext({ outdoorPower: !!s.outdoorPower, noTrainer: s.trainer === false }); const steps = new Set(); const names = new Set(); const sum = (list, k) => list.filter(({ w }) => !w.recovery) /* een rustweek is met goud minder diep, en helemaal rustig */.flatMap(({ rides }) => rides).reduce((n, x) => n + Number(make(x.spec)[k]), 0);
    for (let turn = 0; turn <= 8; turn++) { setTurn(turn * 7919, '2026-12-28'); for (const x of noTest(goldWeeks('', s)).map((y) => make(y.spec))) { steps.add(stepsOf(x)); names.add(callOf(x)); } }
    const base = goldWeeks('', s); const seen = new Map();
    for (const place of [1, 2, 3]) {
      const all = goldWeeks('2026-12-20', s, place);
      for (const y of noTest(all)) { const x = make(y.spec); eq(y.spec.gold, place); ok(!steps.has(stepsOf(x)), `zelfde stappen: ${x.name}\n${stepsOf(x)}`); ok(!names.has(callOf(x)), `zelfde naam: ${x.name}`);
        ok(!/undefined|NaN|bergop/i.test(x.text + x.name) && x.blocks.every((b) => b.steps.every((q) => q.m > 0)), x.text); ok((seen.get(stepsOf(x)) ?? place) === place, `ook bij een ander: ${x.name}`); seen.set(stepsOf(x), place); }
      ok(sum(base, 'hard') - sum(all, 'hard') >= 0 && sum(base, 'hard') - sum(all, 'hard') <= 1, 'even vaak zwaar, of één keer minder: nooit twee keer rond je drempel in een week'); for (const [k, most] of [['minutes', 0.01], ['load', 0.05]]) ok(Math.abs(sum(all, k) - sum(base, k)) <= sum(base, k) * most, `${k}: ${sum(all, k)} tegen ${sum(base, k)}`);
    }
  }
  setTurn(0); setRideContext({ outdoorPower: false, noTrainer: false });
});
t('Goud: alleen wie het heeft, vanaf de maandag erna, en rustige weken blijven rustig', () => {
  ok(variedWeeks.every(({ rides }) => rides.every((x) => !x.spec.gold)), 'zonder goud niets'); eq(goldStart('2026-12-30'), '2027-01-04');
  const tryOut = (since) => { setGold(since, 1); try { return goldRides({ start: '2026-12-28' }, [{ sessions: [{ slot: 'ride', spec: { fn: 'ramptry', min: 45, indoor: true } }, { slot: 'ride', spec: { fn: 'z2', min: 45 } }] }], {})[0].sessions; } finally { setGold(''); } };
  const [early, calm] = tryOut('2026-12-30'); const [usual] = tryOut(''); ok(/^Parcoursverkenning/.test(make(early.spec).name) && !calm.spec.gold, 'de oefenrit heeft zijn naam al voor de eerste gouden week');
  ok(/^Oefenrit/.test(make(usual.spec).name)); eq(make(early.spec).text, make(usual.spec).text, 'dezelfde training'); eq(plainName(make(early.spec).name), 'Oefenrit voor je test'); eq(goldStart('2027-01-04'), '2027-01-11', 'een week die al loopt blijft staan'); eq(goldStart(null), ''); for (const x of [true, 'gisteren', '2026-13-45', '2026-02-31', '2026-12-3']) eq(goldStart(x), '', `geen echte dag: ${x}`);
  const g = goldWeeks('2027-02-10'); const old = (x) => x.rides.map((y) => { if (y.spec.fn !== 'ramptry') return y; const { gold, ...spec } = y.spec; return { ...y, spec }; }); // alleen de naam van de oefenrit gaat meteen in
  eq(JSON.stringify(g.filter(({ w }) => w.start < '2027-02-15').map(old)), JSON.stringify(variedWeeks.filter(({ w }) => w.start < '2027-02-15').map((x) => x.rides)), 'voor die maandag gelijk');
  const all = goldWeeks('2026-12-30'); const found = new Set(all.flatMap((x) => x.rides).map((x) => callOf(make(x.spec))));
  eq([...new Set(all.flatMap((x) => x.rides).filter((x) => x.spec.gold).map((x) => make(x.spec).name).filter((n) => !goldName(n) || plainName(n) === n))].join(', '), '', 'elke gouden naam heeft een gewone naam'); eq(plainName('De HEL-lingen'), 'Heuvelronde'); ok(all.flatMap((x) => x.rides).filter((x) => x.spec.gold && x.spec.fn === 'long').every((x) => /^Blokje om/.test(make(x.spec).name) === (make(x.spec).minutes < 60)), 'onder een uur is het geen grote ronde');
  for (const n of ['Hagelbui', 'Drempelkus', 'Dokkeren', 'Opstap', 'De HEL-lingen', 'Cadansladder', 'Grote ronde']) ok(found.has(n), `${n} niet in ${[...found]}`); ok(['Haarspelden', 'Demarrage'].some((n) => found.has(n)), 'een klimvorm'); ok(['Harmonica', 'Pieken', 'Eindspurt', 'Finale'].some((n) => found.has(n)), 'nog een andere drempelvorm');
  all.forEach(({ w, rides }, i) => { const kinds = (list) => list.map((x) => (['sweetspot', 'threshold', 'climb', 'hiit', 'tempo'].includes(x.spec.fn) ? 'zwaar' : x.spec.fn)).filter((k) => k !== 'z2') /* met goud soms een los rustig ritje minder */.join(); eq(kinds(rides), kinds(variedWeeks[i].rides), `evenveel zwaar in week ${w.number}`); if (w.recovery) ok(rides.every((x) => ['z2', 'recovery', 'long', 'openers', 'event'].includes(x.spec.fn)), `rustweek ${w.number}`);
    const z = rides.filter((x) => x.spec.fn === 'z2').map((x) => make(x.spec)); ok(z.every((x, k) => !x.hard && (!k || callOf(x) !== callOf(z[k - 1]))), `twee keer dezelfde in week ${w.number}`); });
  ok(all.flatMap((x) => x.rides).filter((x) => x.spec.fn === 'z2').every((x) => make(x.spec).blocks.every((b) => b.steps.every((q) => (q.p || q.to) <= 76))), 'rustig blijft rustig');
  const film = (min, indoor) => /fietsvideo/.test(make({ fn: 'long', min, indoor, film: true, gold: 1 }).text); ok(film(75, true) && !film(75, false) && !film(45, true), 'videotip alleen bij lang binnen'); { const n = all.flatMap((x) => x.rides).filter((x) => x.spec.fn === 'long'); ok(n.some((x) => x.spec.film) && n.some((x) => !x.spec.film), 'af en toe'); }
  const [day] = goldRides({ start: '2027-01-04', phase: 'basis' }, [{ sessions: [{ slot: 'ride', spec: { fn: 'z2', min: 60, gold: 2 } }] }], varied); eq(day.sessions[0].spec.gold, undefined, 'goud weg: weer gewoon');
});
t('Generale repetitie: ruim langer dan ervoor als je tijd dat toelaat, ook na een zware tocht eerder in het jaar', () => {
  const f = [0, 60, 0, 60, 0, 60, 180]; const s0 = { ...DEFAULT_SETTINGS, planStart: '2026-12-28', grow: '2026-12-28', rideNow: 120, holidays: false, kidsMode: 'never', gymMode: 'none', avail: { free: f, kids: f }, mids: [], fit: [{ from: '2026-12-28', ride: 120, long: 120, week: 260, step: 15, ease: [] }] };
  const kitz = { ...s0, eventDate: '2027-09-05', eventKm: 216, eventHm: 4400 }; const amstel = { ...s0, eventDate: '2027-04-17', eventKm: 240, eventHm: 2700 };
  for (const s of [kitz, amstel, { ...kitz, mids: [{ name: 'A', date: '2027-04-17', km: 240, hm: 2600 }] }]) {
    const ws = zonderExtra(s); const rides = ws.map((w) => generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride' && x.spec.fn !== 'event')); const long = rides.map((r) => r.find((x) => x.spec.fn === 'long')?.spec.min || 0);
    const d = ws.findIndex((w) => w.dress); ok(long[d] === 300, `repetitie ${long[d]}`); ok(rides[d].some((x) => ['climb', 'threshold', 'hiit'].includes(x.spec.fn)), 'met één stevige training'); ok(long[d + 1] <= 195, `week erna ${long[d + 1]}`); ok(ws[d - 1].recovery, 'fris eraan beginnen');
    rides.forEach((r, i) => ok(r.reduce((n, x) => n + x.spec.min, 0) <= 360, `week ${i + 1} past in je uren`));
  }
});
t('Bergen: de klimblokken in de lange rit lopen op, en na een lang fietsweekend vlak voor je doel bouw je af', () => {
  const f = [0, 60, 0, 60, 0, 60, 180]; const s = { ...DEFAULT_SETTINGS, planStart: '2026-12-28', grow: '2026-12-28', rideNow: 120, holidays: false, kidsMode: 'never', gymMode: 'none', avail: { free: f, kids: f }, mids: [], fit: [{ from: '2026-12-28', ride: 120, long: 120, week: 260, step: 15, ease: [] }], eventDate: '2027-09-05', eventKm: 216, eventHm: 4400 };
  const longs = (x) => season(x).map((w) => ({ w, l: generateWeek(w, x, 1).days.flatMap((d) => d.sessions).find((y) => y.spec.fn === 'long')?.spec }));
  const all = longs(s); const climb = all.filter(({ w, l }) => l?.climbs && !w.eased).map(({ l }) => l.climbs[0] * l.climbs[1]); ok(climb.length >= 7 && climb.every((m, i) => !i || m >= climb[i - 1]), climb.join()); eq(climb[climb.length - 1], 105);
  for (const { l } of all) if (l?.climbs) for (const gold of [0, 1, 2, 3]) eq(make({ ...l, gold }).minutes, l.min, 'even lang');
  ok(all.every(({ l }) => (l?.min || 0) - (l?.plus || 0) <= 300), 'nooit langer dan de repetitie');
  for (const date of ['2027-08-01', '2027-08-08', '2027-08-15']) {
    const x = { ...s, mids: [{ name: 'Weekend', date, km: 140, hm: 1500 }] }; const a = longs(x); const n = a.length; const at = a.findIndex(({ w }) => w.mid); ok(a[at].w.start <= date && !a.some(({ w }) => w.dress), 'het weekend is de repetitie');
    for (let i = at + 1; i < n - 1; i++) ok((a[i].l?.min || 0) <= (n - 1 - i <= 2 ? 195 : 240), `${date} week ${i + 1}: ${a[i].l?.min}`);
  }
});
t('Laatste punten van de coaches: langere klimmen in de heuvelrit, kort en fel in de afbouw, en een tweede stevige loop voor een korte wedstrijd', () => {
  const f = [0, 60, 0, 60, 0, 60, 180]; const mk = (x) => ({ ...DEFAULT_SETTINGS, planStart: '2026-12-28', holidays: false, kidsMode: 'never', mids: [], avail: { free: f, kids: f }, ...x });
  const fit = { grow: '2026-12-28', rideNow: 120, rideBase: 'regular', fit: [{ from: '2026-12-28', ride: 120, long: 120, week: 260, step: 15 }] };
  const specs = (s) => season(s).map((w) => ({ w, r: generateWeek(w, s, 1).days.flatMap((d) => d.sessions.filter((x) => x.slot === 'ride').map((x) => ({ ...x.spec, d: d.d }))) }));
  const hill = specs(mk({ ...fit, eventDate: '2027-04-17', eventKm: 240, eventHm: 2700 }));
  const steady = hill.flatMap(({ r }) => r).filter((x) => x.steady); ok(steady.some((x) => x.lvl >= 1) && steady.every((x) => { const m = make(x); return m.minutes === x.min && m.blocks.some((b) => b.title === 'Langere klimmen') === (x.lvl >= 1); }), `langere klimmen zodra het zware deel een uur is, en de tijd klopt: ${steady.map((x) => x.lvl)}`);
  ok(hill.some(({ w, r }) => w.phase === 'taper' && r.some((x) => x.fn === 'hiit')), 'kort en fel in de afbouw');
  const run = [0, 60, 0, 60, 0, 60, 120]; const ten = specs(mk({ eventSport: 'Run', runBase: 'weekly', eventDate: '2027-03-21', eventKm: 10, eventHm: 0, avail: { free: run, kids: run } }));
  const two = ten.filter(({ r }) => r.some((x) => x.fn === 'runint') && r.some((x) => x.fn === 'runtempo')); eq(two.length, 2, 'twee weken met twee stevige lopen'); ok(make({ ...two[1].r.find((x) => x.fn === 'runint'), gold: 1, form: 'vast' }).blocks.find((b) => b.n > 1).n >= make({ ...two[0].r.find((x) => x.fn === 'runint'), gold: 1, form: 'vast' }).blocks.find((b) => b.n > 1).n, 'met goud groeien de intervallen');
  const days = two[0].r.filter((x) => ['runint', 'runtempo'].includes(x.fn)).map((x) => x.d); ok(Math.abs(days[0] - days[1]) >= 2, 'met een rustige dag ertussen');
});
t('Goud: steile bultjes groeien naar de generale repetitie, en wedstrijdtempo bij lopen is altijd gelijkmatig', () => {
  for (const place of [1, 2, 3]) for (const hm of [1500, 2700]) {
    const free = [0, 60, 0, 60, 0, 60, 180]; const s = { ...DEFAULT_SETTINGS, planStart: '2026-12-28', holidays: false, kidsMode: 'never', mids: [], eventDate: '2027-04-17', eventKm: hm > 2000 ? 240 : 150, eventHm: hm, avail: { free, kids: free }, grow: '2026-12-28', rideNow: 120, rideBase: 'regular', fit: [{ from: '2026-12-28', ride: 120, long: 120, week: 260, step: 15 }] };
    const rides = goldWeeks('2026-12-24', s, place).flatMap(({ rides }) => rides).filter((x) => x.spec.bumps); const n = rides.map((x) => x.spec.bumps.n); const top = rides.findIndex((x) => x.spec.dress);
    ok(rides.length >= 5 && top > 2 && Math.max(...n) === n[top] && n[0] < n[top], `plek ${place}, ${hm} hoogtemeters: ${n}`);
    for (const x of rides) { const m = make(x.spec); eq(m.minutes, x.spec.min, m.name); eq(m.blocks.filter((b) => /^(Extra s|S)teile bultjes/.test(b.title)).reduce((k, b) => k + b.n, 0), x.spec.bumps.n, m.name); }
  }
  for (const gold of [1, 2, 3]) for (const rp of [84, 94, 98]) for (const lvl of [0, 1, 2, 3]) { const b = make({ fn: 'runmp', min: 60, lvl, rp, gold }).blocks.find((x) => x.title === 'Wedstrijdtempo'); eq(b.steps.filter((x) => x.p >= 80).length, 1, `één tempo: ${rp} ${lvl}`); }
});
t('Voor een 10 km of halve marathon groeit de langste loop hooguit een tiende per keer, en na je langste loop staan er geen gewichten', () => {
  const free = [0, 60, 0, 60, 0, 60, 120]; const base = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', holidays: false, kidsMode: 'never', mids: [], eventSport: 'Run', eventHm: 0, runBase: 'weekly', eventName: 'Loop', eventShort: 'L', avail: { free, kids: free } };
  for (const gold of ['', '2026-12-29']) for (const [km, date, top] of [[10, '2027-03-28', 80], [21.1, '2027-04-18', 110], [42.2, '2027-04-18', gold ? 150 : 160]]) {
    const s = { ...base, eventKm: km, eventDate: date }; setGold(gold, 1); let weeks; try { weeks = season(s).map((w) => ({ w, days: generateWeek(w, s, 1).days })); } finally { setGold(''); }
    const m = weeks.map(({ days }) => days.flatMap((d) => d.sessions).find((x) => x.spec.fn === 'runlong')?.spec.min || 0); const best = Math.max(...m); ok(best >= top, `${km}: ${m}`);
    if (km < 30) { let far = 50; for (const x of m) { ok(x <= far * 1.1 + 5, `${km}: ${far} naar ${x}`); far = Math.max(far, x); } }
    if (km > 15) eq(weeks.find(({ w }) => w.idx === w.total - 3).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'gym' && x.spec.fn === 'gym').length, 0, `${km}: geen gewichten`);
  }
});
t('Goud: klimblokken groeien elke keer, de rit na de generale repetitie is duidelijk korter, en wedstrijdtempo staat in lange stukken', () => {
  const free = [0, 60, 0, 60, 0, 60, 180]; const base = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', holidays: false, kidsMode: 'never', mids: [], avail: { free, kids: free } };
  const ride = { ...base, grow: '2027-01-04', rideNow: 120, rideBase: 'regular', fit: [{ from: '2027-01-04', ride: 120, long: 120, week: 260, step: 15, ease: [] }] };
  const look = (s, gold) => { setGold(gold, 1); try { return season(s).map((w) => ({ w, list: generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride').map((x) => x.spec) })); } finally { setGold(''); } };
  const berg = { ...ride, eventKm: 216, eventHm: 4400, eventDate: '2027-09-12', eventName: 'Bergtocht', eventShort: 'B' }; /* zonder oefenrit op de Horn: daarna is een week bewust lichter */ const all = look(berg, '2026-12-29');
  const three = all.find(({ w }) => w.dress).list.find((x) => x.climbs); eq(three.climbs.join(), '3,45', 'drie lange klimmen in de repetitie'); eq(make(three).minutes, three.min);
  const blocks = all.flatMap(({ w, list }) => (w.eased || w.phase === 'taper' || list.some((x) => x.duo) ? [] : list.filter((x) => x.climbs).map((x) => x.climbs[0] * x.climbs[1]))); /* alle klimtijd samen; de week met het stevige weekend telt niet mee */ ok(blocks.length >= 8 && blocks.every((m, i) => !i || m >= blocks[i - 1]) && blocks[blocks.length - 1] >= 135, `${blocks}`);
  const quality = all.filter(({ w }) => w.phase === 'specifiek' && !w.recovery).map(({ list }) => list.filter((x) => !['long', 'z2'].includes(x.fn)).map((x) => make(x).name).join()); ok(quality.every((x, i) => !i || x !== quality[i - 1]), `${quality}`);
  for (const [km, hm, date, most] of [[216, 4400, '2027-09-12', 205], [240, 2700, '2027-04-24', 195]]) {
    const s = { ...ride, eventKm: km, eventHm: hm, eventDate: date }; const last = (g) => look(s, g).filter(({ w }) => w.eased && w.phase === 'specifiek').map(({ list }) => list.find((x) => x.fn === 'long').min);
    const g = last('2026-12-29'); ok(g.length && g.every((m) => m >= 180 && m <= most), `${km}: ${g}`); ok(last('').every((m) => m <= 195), 'zonder goud verandert er niets');
    for (const { list } of look(s, '2026-12-29')) ok(list.filter((x) => x.fn !== 'event').reduce((n, x) => n + make(x).minutes - plusOf(x), 0) <= 360, 'binnen je uren');
  }
  for (const [km, cuts] of [[42.2, '24,24'], [21.1, '20,15']]) {
    const s = { ...base, eventSport: 'Run', eventHm: 0, runBase: 'weekly', eventDate: '2027-04-18', eventKm: km, avail: { free: [0, 60, 0, 60, 0, 60, 120], kids: [0, 60, 0, 60, 0, 60, 120] } };
    const got = look(s, '2026-12-29').flatMap(({ list }) => list).filter((x) => x.cuts); eq(got.length, 1); eq(got[0].cuts.join(), cuts); const m = make(got[0]); eq(m.minutes, got[0].min, m.name); eq(m.blocks.find((b) => b.title === 'Wedstrijdtempo').steps.filter((x) => x.p >= 80).map((x) => x.m).join(), cuts);
  }
});
t('Goud: Vliegende start begint elk blok fel, en met een blessure niet', () => {
  for (const gold of [1, 2, 3]) for (let lvl = 0; lvl <= 3; lvl++) {
    const spec = { fn: 'hiit', v: 'start', gold, lvl, min: 45, indoor: true }; const m = make(spec); const b = m.blocks.find((x) => x.title === 'Vliegende start');
    ok(b && b.steps[0].m <= 0.5 && b.steps[0].p >= 125 && b.steps[1].m >= 3 && b.steps[1].p < 110 && b.steps[2].p >= 60, m.name); ok(m.hard && m.minutes <= 48, `${m.minutes}`);
    for (const c of ['hurt', 'soft']) { setRideContext({ [c]: true }); try { const h = make(spec); ok(/^Vier om twee/.test(h.name) && !h.blocks.some((x) => x.title === 'Vliegende start'), h.name); } finally { setRideContext({ [c]: false }); } }
  }
});
t('Goud: Vliegende start staat ook echt in het schema voor een bergtocht', () => {
  const free = [0, 60, 0, 60, 0, 60, 180]; const s = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', holidays: false, kidsMode: 'never', mids: [], avail: { free, kids: free }, grow: '2027-01-04', rideNow: 120, rideBase: 'regular', fit: [{ from: '2027-01-04', ride: 120, long: 120, week: 260, step: 15, ease: [] }], eventKm: 216, eventHm: 4400, eventDate: '2027-09-12' };
  const all = (gold) => { setGold(gold, 1); try { return season(s).flatMap((w) => generateWeek(w, s, 1).days.flatMap((d) => d.sessions).map((x) => x.spec?.v)); } finally { setGold(''); } };
  ok(all('2026-12-29').includes('start')); ok(!all('').includes('start'), 'alleen in goud');
});
t('Goud: in de winter om de week korte sprintjes aan het eind van je lange rit, even lang en niet met een blessure', () => {
  const free = [0, 60, 0, 60, 0, 60, 180]; const s = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', holidays: false, kidsMode: 'never', mids: [], avail: { free, kids: free }, grow: '2027-01-04', rideNow: 120, rideBase: 'regular', fit: [{ from: '2027-01-04', ride: 120, long: 120, week: 260, step: 15, ease: [] }], eventKm: 216, eventHm: 4400, eventDate: '2027-09-12' };
  const find = (gold) => { setGold(gold, 1); try { return season(s).flatMap((w) => generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.spec.sprints).map((x) => ({ w, spec: x.spec }))); } finally { setGold(''); } };
  const got = find('2026-12-29'); ok(got.length >= 3 && got.every(({ w }) => w.phase === 'basis' && !w.recovery), `${got.map(({ w }) => w.number)}`); eq(find('').length, 0, 'alleen in goud');
  for (const { spec } of got) for (const gold of [1, 2, 3]) {
    const m = make({ ...spec, gold }); eq(m.minutes, spec.min, m.name); ok(!m.hard && m.blocks.some((b) => b.title === 'Korte sprintjes'), 'blijft een rustige rit');
    setRideContext({ hurt: true }); try { const h = make({ ...spec, gold }); ok(!h.blocks.some((b) => b.title === 'Korte sprintjes') && !/sprint/.test(h.name)); eq(h.minutes, spec.min); } finally { setRideContext({ hurt: false }); }
  }
});
t('Goud: in de zwaarste weken één keer kracht, en één stevig weekend voor een heel lange tocht', () => {
  const free = [0, 60, 0, 60, 0, 60, 180]; const base = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', holidays: false, kidsMode: 'never', mids: [], avail: { free, kids: free }, grow: '2027-01-04', rideNow: 120, rideBase: 'regular', fit: [{ from: '2027-01-04', ride: 120, long: 120, week: 260, step: 15, ease: [] }] };
  const look = (s, gold) => { setGold(gold, 1); try { return season(s).map((w) => ({ w, days: generateWeek(w, s, 1).days })); } finally { setGold(''); } };
  const gyms = (x) => x.days.filter((d) => d.sessions.some((y) => y.slot === 'gym' && y.spec.fn === 'gym')).length; const late = (x, n) => x.w.phase === 'specifiek' && !x.w.recovery && x.w.total - 1 - x.w.idx <= n;
  for (const [km, hm, date, duos] of [[150, 1500, '2027-04-24', 1], [240, 2700, '2027-04-24', 1], [216, 4400, '2027-09-12', 1]]) for (const own of [{}, { gymPicked: true, gymDays: [0, 4], gymFix: '2027-01-04' }]) {
    const s = { ...base, ...own, eventKm: km, eventHm: hm, eventDate: date }; const all = look(s, '2026-12-29'); const heavy = all.filter((x) => late(x, 6)); const mats = (x) => x.days.filter((d) => d.sessions.some((y) => y.slot === 'gym' && y.spec.fn === 'mat')).length; const light = (x) => x.w.dress || x.days.some((d) => d.sessions.some((y) => y.spec.duo));
    ok(heavy.length >= 3 && heavy.some(light) && heavy.every((x) => gyms(x) === (light(x) ? 0 : 1) && (!light(x) || mats(x) >= 1)), `${km}: ${heavy.map(gyms)} en ${heavy.map(mats)}`);
    ok(look(s, '').filter((x) => late(x, 6)).every((x) => gyms(x) === (own.gymPicked ? 2 : 1) && x.days.some((d) => (own.gymPicked ? d.tipGym : d.oneGym))), 'zonder goud: ook één keer, maar je eigen krachtdagen blijven staan, met een tip'); ok(all.slice(0, 6).filter((x) => !x.w.recovery).every((x) => gyms(x) === 2), 'in het begin gewoon twee keer');
    if (hm > 4000) {
      const top = all.filter((x) => late(x, 5)).flatMap((x) => x.days.flatMap((d) => d.sessions)).filter((y) => y.spec.climbs).map((y) => y.spec); ok(top.some((x) => x.climbs[0] === 3 && x.climbs[1] >= 40) && top.every((x) => make(x).minutes === x.min), 'drie lange klimmen, en de tijd klopt');
    }
    const two = all.filter((x) => x.days[5].sessions.some((y) => y.spec.duo)); eq(two.length, duos, `${km}: stevig weekend`);
    for (const x of two) { ok(late(x, 6)); const rides = x.days.flatMap((d) => d.sessions).filter((y) => y.slot === 'ride').map((y) => make(y.spec)); eq(rides.filter((r) => r.hard).length, 2); ok(rides.reduce((n, r) => n + r.minutes, 0) - (x.w.plus || 0) - (x.w.quiet || 0) <= 360, 'binnen je uren'); }
  }
});
t('Goud: twee keer een veel langere rit in de lange maanden voor de bergen, en een lichtere derde week voor lopers', () => {
  const look = (s) => { setGold('2026-12-28', 1); try { return season(s).map((w) => ({ w, rides: generateWeek(w, s, 1).days.flatMap((d) => d.sessions.map((y) => ({ d: d.d, ...y.spec, slot: y.slot }))) })); } finally { setGold(''); } };
  const own = { ...DEFAULT_SETTINGS, planStart: '2026-12-28', holidays: false, kidsMode: 'never', mids: [] };
  const free = [0, 60, 0, 60, 0, 60, 180]; const bike = look({ ...own, avail: { free, kids: free }, grow: '2026-12-28', rideNow: 120, rideBase: 'regular', fit: [{ from: '2026-12-28', ride: 120, long: 120, week: 260, step: 15, ease: [] }], eventKm: 216, eventHm: 4400, eventDate: '2027-09-05' });
  const long = (x) => x.rides.find((y) => y.fn === 'long')?.min || 0; const far = bike.filter((x) => x.w.idx >= 12 && x.w.phase !== 'specifiek' && bike[x.w.idx + 1]?.w.recovery).slice(0, 2);
  eq(far.length, 2); ok(long(far[0]) >= 240 && long(far[1]) >= 260, far.map(long).join()); ok(far.every((x) => x.rides.filter((y) => y.slot === 'ride').reduce((n, y) => n + make(y).minutes, 0) <= 360), 'binnen je uren');
  const rest = bike.filter((x) => x.w.recovery && x.w.idx > 6); ok(rest.length >= 6 && rest.every((x) => { const was = long(bike[x.w.idx - 1]) - (bike[x.w.idx - 1].w.plus || 0); return long(x) >= Math.min(165, was * 0.63) && long(x) <= was * 0.7 && !make(x.rides.find((y) => y.fn === 'long')).hard; }), 'een rustweek is rustig, met ongeveer een derde minder: ' + rest.map(long));
  const top = bike.filter((x) => x.w.plus && !x.w.dress).map(long); ok(top.filter((x) => x >= 280).length >= 5 && Math.max(...top) >= 300, 'vaker rond de vijf uur: ' + top);
  const f = [0, 60, 0, 60, 0, 60, 120]; const run = (km, date) => look({ ...own, eventSport: 'Run', runBase: 'weekly', eventHm: 0, eventKm: km, eventDate: date, avail: { free: f, kids: f } });
  const mar = run(42.2, '2027-04-11'); ok(!mar[6].w.recovery && !mar[6].w.plus && !mar[7].w.plus && mar[5].w.plus && mar[8].w.recovery && mar.slice(8).every((x) => !x.w.plus), 'de derde en vierde zware week en de weken rond je langste lopen hebben geen extra loop'); ok(!mar[11].rides.some((y) => y.fn === 'gym'), 'geen gewichten in de week van je langste loop'); { const l = (x) => x.rides.find((y) => y.fn === 'runlong').min; ok(l(mar[7]) - l(mar[6]) <= 10, 'en de lange loop groeit dan maar een klein stapje'); } eq(mar[6].rides.filter((y) => y.fn === 'gym').length, 1);
  for (const x of mar.filter((y) => y.w.plus)) { const on = x.rides.filter((y) => String(y.fn).startsWith('run')).map((y) => y.d); ok(!on.some((d) => on.includes(d + 1) && on.includes(d + 2)), `week ${x.w.idx + 1}: geen drie dagen achter elkaar lopen`); }
  const ten = run(10, '2027-03-21'); const end = ten[ten.length - 3]; eq(end.rides.filter((y) => y.fn === 'gym').length, 0); ok(end.rides.some((y) => y.fn === 'mat'));
});
t('Goud: klimblokken van twee keer 20 minuten, een blok dat oploopt, en een kortere tempoloop na de langste loop', () => {
  for (const gold of [1, 2, 3]) {
    const top = make({ fn: 'climb', land: 'berg', form: 'haarspeld', min: 60, lvl: 3, top: true, indoor: true, gold }); eq(top.minutes, 60, `twee keer 20 past in een uur, plek ${gold}`); ok(top.name.includes("2x20'"), top.name);
    const up = make({ fn: 'climb', land: 'berg', form: 'vals', min: 60, lvl: 2, indoor: true, gold }); const p = up.blocks.find((b) => b.n > 1).steps.slice(0, -1).map((x) => x.p); ok(p.length >= 4 && p.every((x, i) => !i || x > p[i - 1]), `het blok loopt op: ${p}`);
  }
  const free = [0, 60, 0, 60, 0, 60, 180]; const s = { ...DEFAULT_SETTINGS, planStart: '2026-12-28', holidays: false, kidsMode: 'never', mids: [], eventSport: 'Run', runBase: 'weekly', eventDate: '2027-04-11', eventKm: 42.2, eventHm: 0, avail: { free, kids: free } };
  const runs = season(s).flatMap((w) => generateWeek(w, s, 1).days.flatMap((d) => d.sessions)).filter((x) => String(x.spec?.fn).startsWith('run'));
  eq(runs.filter((x) => x.spec.fresh).length, 1, 'één kortere tempoloop na de langste loop'); ok(runs.every((x) => make(x.spec).blocks.every((b) => b.steps.every((y) => y.hr))), 'elke stap van een loop heeft een hartslag');
});
t('Lopen: wedstrijdtempo en intervallen groeien, en de test komt na een rustweek', () => {
  const f = [0, 60, 0, 60, 0, 60, 120]; for (const [km, date] of [[10, '2027-03-21'], [21.1, '2027-04-11'], [42.2, '2027-04-11']]) {
    const s = { ...DEFAULT_SETTINGS, eventSport: 'Run', eventHm: 0, runBase: 'weekly', planStart: '2026-12-28', eventDate: date, eventKm: km, holidays: false, kidsMode: 'never', avail: { free: f, kids: f }, mids: [] }; const ws = season(s); const all = ws.map((w) => generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride').map((x) => x.spec));
    const work = all.flatMap((r, i) => (ws[i].phase === 'specifiek' ? r.filter((x) => x.fn === 'runmp' && x.min >= 60 && !x.fresh).map((x) => Math.max(...make(x).blocks.flatMap((b) => b.steps).filter((q) => q.p >= 80).map((q) => q.m))) : [])); ok(work.length >= 2 && work.every((m, i) => !i || m >= work[i - 1]) && work[work.length - 1] > work[0], `${km}: ${work}`);
    const tests = ws.filter((w) => w.ftpTest).map((w) => w.idx); ok(km === 10 ? tests.join() === '0' /* een kort plan: één test, en meer tijd om te trainen */ : tests.length === 2 && tests[1] - tests[0] >= 4 && ws[tests[1] - 1].recovery, `${km}: ${tests}`);
    ok(all.some((r, i) => ws[i].phase === 'specifiek' && r.some((x) => x.fn === 'runint')), 'ook in de laatste fase snelheid');
  }
});
t('Goud: elke vorm past in je tijd, klopt in de stappen en heeft een gewone naam', () => {
  setRideContext({ outdoorPower: true });
  const forms = { tempo: ['duw', 'schakel', 'katoen'], sweetspot: ['stap', 'boost', 'stoot', 'dokker', 'vlucht', 'vals'], threshold: ['overonder', 'piramide', 'spurt', 'finale'], climb: ['haarspeld', 'aanval', 'vals'], z2: ['ladder', 'eb', 'wissel', 'vonken'], long: [''], openers: [''], recovery: [''] }; forms.long = ['', 'kop', 'golf'];
  for (const [fn, list] of Object.entries(forms)) for (const form of list) for (const gold of [1, 2, 3]) for (const land of fn === 'climb' || fn === 'long' ? ['berg', 'heuvel', 'vlak', undefined] : [undefined]) for (const min of [45, 55, 60, 75, 90, 120, 240]) for (let lvl = 0; lvl <= 3; lvl++) for (const phase of ['basis', 'specifiek']) {
    const spec = { fn, min, lvl, indoor: true, phase, land }; const x = make({ ...spec, form, gold }); const was = make(spec); const say = `${x.name} ${min} ${lvl}`;
    ok(x.minutes <= min && x.minutes >= Math.min(min, was.minutes) - 6, `${say}: ${x.minutes}`); ok(Math.abs(x.load - was.load) <= Math.max(3, was.load * 0.22), `${say}${say}: ${x.load} tegen ${was.load}`); eq(x.hard, was.hard, say); eq(x.kind, was.kind, say);
    ok(x.blocks.every((b) => b.steps.every((q) => q.m > 0 && (q.p > 0 || q.from > 0))) && !/undefined|NaN/.test(x.text + x.name), x.text); if (fn !== 'long') ok(plainName(x.name) !== x.name, x.name);
  }
  for (const gold of [1, 2, 3]) for (const form of ['acht', 'drie']) for (const min of [45, 60, 90]) { const x = make({ fn: 'vo2', form, gold, min, lvl: 2, indoor: true }); ok(x.minutes <= min && !/undefined|NaN/.test(x.text), `${x.name}: ${x.minutes}`); }
  for (const v of Object.keys(GOLD_HIIT)) for (const gold of [1, 2, 3]) for (let lvl = 0; lvl <= 3; lvl++) { const x = make({ fn: 'hiit', v, gold, lvl, min: 35, indoor: true }); ok(x.minutes >= 25 && x.minutes <= 48 && !/undefined|NaN/.test(x.text), `${x.name}: ${x.minutes}`); eq(plainName(x.name), v === 'drie' ? 'Korte zware blokken' : 'Korte felle blokken'); }
  setRideContext({ soft: true }); for (const [fn, form] of [['climb', 'haarspeld'], ['sweetspot', 'dokker'], ['z2', 'wissel'], ['long', ''], ['threshold', 'heuvel']]) ok(!/ (6|7)\drpm/.test(make({ fn, form, gold: 1, min: 75, lvl: 2, indoor: true }).text), `knie of rug: niet zwaar trappen (${fn})`); setRideContext({ soft: false, outdoorPower: false });
  const m = (lvl, min = 35, indoor = true) => make({ fn: 'hiit', v: '3015', gold: 1, lvl, min, indoor });
  eq([0, 1, 2, 3].map((l) => m(l).name.replace(' (binnen)', '')).join(), 'Hagelbui 2x8,Hagelbui 2x10,Hagelbui 2x13,Hagelbui 3x9'); ok(m(3, 50).name.startsWith('Hagelbui 3x13') && m(3, 50).minutes <= 52, m(3, 50).name);
  ok(/^- 30s 118% 95rpm\n- 15s 55% \d+rpm$/m.test(m(3, 50).text) && /3m 55%/.test(m(3, 50).text), m(3, 50).text); ok(m(1, 35, false).name.startsWith('Grote longen'), 'buiten niet elke 15 seconden wisselen'); ok(make({ fn: 'hiit', v: 'tank', gold: 1, lvl: 1, min: 35, indoor: false }).name.startsWith('Grote longen'), 'tank leeg ook alleen binnen');
  const test = (gold) => make({ fn: 'ramptest', min: 45, ...(gold ? { gold } : {}) }); eq(stepsOf(test(1)), stepsOf(test()), 'de test meet voor iedereen hetzelfde'); eq(plainName(test(1).name), 'Test van je niveau');
});
t('Goud: vaste zware trainingen komen steeds terug, en nooit twee dezelfde korte in één week', () => {
  const hard = goldWeeks('2026-12-20', { ...varied, mids: [] }).map(({ w, rides }) => ({ w, x: rides.map((y) => y.spec).filter((y) => ['hiit', 'climb', 'threshold'].includes(y.fn)) })); const all = hard.flatMap(({ x }) => x);
  const share = (fn, is) => { const l = all.filter((y) => y.fn === fn); return l.length < 3 || l.filter(is).length / l.length >= 0.3; };
  ok(share('hiit', (y) => y.v === '3015') && share('climb', (y) => y.form === 'haarspeld') && share('threshold', (y) => y.form === 'overonder'), all.map((y) => `${y.fn} ${y.v || y.form}`).join());
  const few = goldWeeks('2026-12-20', { ...varied, mids: [], kidsMode: 'never', avail: { free: [0, 60, 0, 60, 0, 0, 120], kids: [0, 60, 0, 60, 0, 0, 120] } }).flatMap(({ rides }) => rides).map((x) => callOf(make(x.spec)));
  ok(few.filter((x) => ['Haarspelden', 'Demarrage', 'Vals plat'].includes(x)).length >= 2, 'lange klimblokken komen terug');
  for (const n of ['Hagelbui', 'Drempelkus', 'Harmonica']) ok(few.filter((x) => x === n).length >= 2, `${n} komt terug, ook met drie ritten per week: ${few.filter((x) => x === n).length}`);
  for (const kids of [false, true]) for (const place of [1, 2, 3]) for (const { w, rides } of goldWeeks('2026-12-20', { ...varied, mids: [], ...(kids ? { kidsMode: 'always' } : {}) }, place)) { const v = rides.filter((y) => y.spec.fn === 'hiit').map((y) => y.spec.v); eq(new Set(v).size, v.length, `week ${w.number}: ${v}`); }
});
t('Goud: met jouw tussendoelen blijft Hagelbui terugkomen, wisselt de lange rit, en heeft een korte dag ook werk', () => {
  const short = (free, extra = {}) => ({ ...varied, kidsMode: 'never', avail: { free, kids: free }, ...extra }); const names = (s2, place = 1) => goldWeeks('2026-12-20', s2, place).map(({ w, rides }) => ({ w, n: rides.map((x) => make(x.spec)) }));
  const three = names(short([0, 60, 0, 60, 0, 0, 150])); const hail = three.filter(({ n }) => n.some((x) => /^Hagelbui/.test(x.name))); ok(hail.length >= 3, `Hagelbui: ${hail.map(({ w }) => w.number)}`);
  const longs = three.filter(({ w }) => ['basis', 'opbouw'].includes(w.phase)).map(({ n }) => n.find((x) => /^Grote ronde/.test(x.name))).filter(Boolean).map((x) => x.notes.slice(0, 2).join(' ')); ok(longs.every((x, i) => !i || x !== longs[i - 1]), 'nooit twee keer achter elkaar dezelfde lange rit');
  const free = [0, 35, 0, 35, 0, 0, 120]; for (const place of [1, 2, 3]) { const all = names(short(free, { mids: [] }), place); const hards = all.map(({ w, n }) => ({ w, x: n.filter((y) => y.hard && y.minutes < 60) }));
    ok(hards.every(({ x }) => x.length <= 1 && x.every((y) => y.minutes <= 35)), 'hooguit één, en hij past'); const was = goldWeeks('', short(free, { mids: [] })); const long = (rides) => Math.max(0, ...rides.filter((x) => x.spec.fn === 'long').map((x) => x.spec.min)); goldWeeks('2026-12-20', short(free, { mids: [] }), place).forEach(({ w, rides }, i, all2) => { const less = long(was[i].rides) - long(rides); ok(less <= 5 || (less <= 40 && long(rides) >= 145 && rides.some((x) => make(x.spec).hard && x.spec.fn !== 'long')), `de lange rit wordt hooguit iets korter, en alleen voor een stevige training: week ${w.number}`); ok(less <= 5 || !i || long(was[i - 1].rides) - long(all2[i - 1].rides) <= 5, 'nooit twee weken achter elkaar'); }); ok(hards.some(({ w, x }) => w.phase === 'opbouw' && x.length) && hards.some(({ w, x }) => w.phase === 'specifiek' && x.length), 'ook in opbouw en specifiek stevig werk'); ok(hards.every(({ w, x }) => !w.recovery || !x.length), 'niet in een rustweek'); ok(new Set(hards.flatMap(({ x }) => x).map(callOf)).size >= 3, hards.map(({ w, x }) => `${w.number} ${x.map((y) => y.name)}`).join()); }
});
t('Goud: een testweek schuift de beurten niet op', () => {
  const s = { ...varied, mids: [], kidsMode: 'never' }; const hards = (s2) => goldWeeks('2026-12-20', s2).filter(({ w }) => w.phase === 'opbouw' && !w.recovery && !w.ftpTest && !w.hornTest).map(({ rides }) => rides.map((x) => x.spec).find((x) => hardFn(x.fn, 'opbouw') && x.fn !== 'long')).map((x) => `${x.fn} ${x.form || x.v}`);
  const wk = season(s).filter((w) => w.phase === 'opbouw' && !w.recovery); ok(wk.some((w) => w.ftpTest) && wk.some((w) => w.hornTest), 'er zijn testweken');
  eq(wk.filter((w) => !w.ftpTest && !w.hornTest).map((w) => w.clean.length).join(), wk.filter((w) => !w.ftpTest && !w.hornTest).map((w, i) => i).join());
  eq(hards(s).slice(0, 3).join(), 'threshold overonder,sweetspot boost,threshold piramide');
});
t('Goud: ook in 30 tot 39 minuten een stevige training die echt past', () => {
  setRideContext({ outdoorPower: true }); const seen = new Set();
  for (const fn of ['tempo', 'sweetspot', 'threshold', 'climb', 'vo2']) for (const gold of [1, 2, 3]) for (const min of [30, 35, 38]) { const x = make({ fn, gold, min, lvl: 1, indoor: true }); eq(x.minutes, min, x.name); ok(x.hard && x.load >= 25 && plainName(x.name) !== x.name && !/undefined|NaN/.test(x.text), `${x.name} ${x.load}`); seen.add(callOf(x)); }
  eq([...seen].sort().join(), 'Kermiskoers,Kort en krachtig,Muurke'); setRideContext({ outdoorPower: false });
});
t('Goud: de Worker zet de datum vast, en Alles wissen haalt het weg', () => {
  const g = wk.gold; eq(g.none, undefined); eq(g.first, g.today); eq(g.place.join(), '1,2', 'plek in de lijst'); eq(g.kv, g.today); eq(g.part, g.today); eq(g.old, '2026-11-02'); eq(g.no, undefined); eq(g.blocked, undefined, 'geblokkeerd'); eq(g.off, undefined, 'van de lijst'); eq(g.offKv, undefined); eq(g.same, 'i55', 'de Worker schrijft niet in de lijst');
});
t('Goud: de app onthoudt het op dit apparaat, toont het bij je account en gaat terug als het weg is', () => {
  eq(goldApp.on.gold, '2026-01-07'); ok(/Goud staat aan\. Er staan gouden trainingen/.test(goldApp.on.text), goldApp.on.text.slice(0, 200)); ok(!/2026-01-07/.test(goldApp.on.sent), 'niet mee in de opslag in je account');
  eq(goldApp.off.gold, undefined); ok(!/Goud staat aan/.test(goldApp.off.text)); eq(goldApp.down.gold, '2026-01-07', 'geen antwoord: blijft staan');
  ok(!/goud/i.test(JSON.stringify([{}, { gold: true }, { run: true, gold: true }].map((o) => newsLog(o)))), 'niets over goud in het nieuws');
});
t('HIIT: kidsweken hebben HIIT, en niet elke week dezelfde', () => {
  const kids = plans.filter((p) => p.week.kids && !p.week.recovery && !p.week.mid && p.week.phase === 'opbouw');
  const vs = kids.flatMap((p) => p.days.flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'hiit').map((x) => x.spec.v));
  ok(vs.length >= kids.length, `te weinig HIIT: ${vs.length}`);
  ok(new Set(vs).size >= 3, `weinig variatie: ${vs}`);
});

t('advies: rusthartslag 5 hoger zonder HRV is oranje', () => {
  eq(assess({ rhr: 58, rhrBase: 52 }).level, 'oranje');
  eq(assess({ rhr: 55, rhrBase: 52 }).level, 'groen');
  eq(assess({ hrv: 60, hrvBase: 60, rhr: 60, rhrBase: 52 }).level, 'groen');
});

t('analyse: hartslag bepaalt te licht, goed of te zwaar', () => {
  const q = { kind: 'quality', load: 60, minutes: 60 };
  eq(analyzeRide({ average_heartrate: 120, lthr: 160 }, q).verdict, 'licht');
  eq(analyzeRide({ average_heartrate: 140, lthr: 160 }, q).verdict, 'goed');
  eq(analyzeRide({ average_heartrate: 158, lthr: 160 }, q).verdict, 'zwaar');
  eq(analyzeRide({ average_heartrate: 145, lthr: 160 }, { kind: 'easy', load: 40, minutes: 60 }).verdict, 'zwaar');
  eq(analyzeRide({}, q).verdict, null);
  eq(analyzeRide({ average_heartrate: 155, lthr: 160 }, null).verdict, 'vrij');
  const hist = [{ average_heartrate: 140, icu_weighted_avg_watts: 200 }, { average_heartrate: 140, icu_weighted_avg_watts: 202 }];
  eq(analyzeRide({ average_heartrate: 140, lthr: 160, icu_weighted_avg_watts: 215 }, q, hist).verdict, 'licht');
});

t('analyse: bijsturen blijft tussen -2 en 2', () => {
  eq(nextAdj(0, 'licht'), 0.5);
  eq(nextAdj(0, 'zwaar'), -1);
  eq(nextAdj(1.8, 'licht'), 2);
  eq(nextAdj(-1.5, 'zwaar'), -2);
});

t('eigen tocht: afstand en top uit de instellingen, lange rit schaalt mee', () => {
  const s2 = { ...S, eventShort: 'Ventoux', eventKm: 120, eventHm: 2200, summitName: 'Ventoux', summitAlt: 1910, mids: [] };
  const all2 = season(s2);
  const last = generateWeek(all2[all2.length - 1], s2);
  const ev = last.days.flatMap((d) => d.sessions).find((x) => x.spec.fn === 'event');
  ok(ev && ev.spec.km === 120 && ev.spec.hm === 2200, 'tocht neemt afstand niet over');
  ok(make(ev.spec).text.includes('de Ventoux'), 'top niet in de tekst');
  const longest = Math.max(...all2.map((w) => generateWeek(w, s2)).flatMap((p) => p.days.flatMap((d) => d.sessions)).filter((x) => x.spec.fn === 'long' || x.spec.fn === 'longTempo').map((x) => make(x.spec).minutes));
  ok(longest <= 240, `langste rit ${longest} min is te lang voor 120 km`);
});

t('meerdere tussendoelen: elk een eigen week, lange rit naar de juiste tocht', () => {
  const s2 = { ...S, mids: [{ name: 'Amstel Gold Race', date: '2027-04-17', km: 150 }, { name: 'Limburgs Mooiste', date: '2027-06-12', km: 200 }, { name: 'Kapot' }] };
  const ws = season(s2);
  const m = ws.filter((w) => w.mid);
  eq(m.length, 2, 'aantal weken met tussendoel');
  eq(m[1].midGoal.name, 'Limburgs Mooiste');
  const i = ws.indexOf(m[1]);
  eq(ws[i - 1].toMidKm, 200, 'lange rit groeit naar de tweede tocht');
  const p = generateWeek(m[1], s2, 1);
  ok(p.days.find((d) => d.date === '2027-06-12').sessions.some((x) => x.spec.fn === 'event' && x.spec.km === 200), 'tweede tocht staat niet op zijn dag');
});

t('blessure: soort kiezen, uit = geen regels', () => {
  eq(injuryWord(S), null, 'standaard geen blessure');
  eq(injuryWord({ injury: { on: true, kind: 'knie' } }), 'knie');
  eq(injuryWord({ injury: { on: true, kind: 'anders', name: 'Hamstring' } }), 'hamstring');
  eq(injuryWord({ injury: { on: false, kind: 'rug' } }), null);
  ok(assess({ rug: 8, label: 'knie' }).reasons.includes('Knie slecht'), 'blessurenaam niet in de reden');
});

t('belasting schaalt mee met het doel: kleiner doel, minder uren', () => {
  eq(goalScale(S), 1, 'Kitzbühel');
  const small = { ...S, eventKm: 100, eventHm: 1000, mids: [] };
  ok(goalScale(small) < 0.85 && goalScale(small) >= 0.65, `schaal ${goalScale(small)}`);
  const mins = (set) => season(set).map((w) => generateWeek(w, set, 1)).flatMap((p) => p.days.flatMap((d) => d.sessions)).filter((x) => x.slot === 'ride').reduce((a, x) => a + make(x.spec).minutes, 0);
  const a = mins({ ...S, mids: [] }); const b = mins(small);
  ok(b < a * 0.9, `kleiner doel geeft niet minder uren: ${a} vs ${b}`);
});

t('drukke weken: standaard uit, per week om te zetten', () => {
  eq(DEFAULT_SETTINGS.kidsMode, 'never');
  const a = season({ ...DEFAULT_SETTINGS });
  ok(a.every((w) => !w.kids), 'standaard geen drukke weken');
  const wk = a[5].start;
  const b = season({ ...DEFAULT_SETTINGS, busyWeeks: { [wk]: true } });
  ok(b[5].kids && b.filter((w) => w.kids).length === 1, 'week niet omgezet');
  const c = season({ ...S, busyWeeks: { [S.kidsAnchor]: false } });
  ok(!c[0].kids, 'drukke week in het ritme niet vrij te maken');
});

// Een vaste week om overslaan op te testen: wo kwaliteit, za Z2, zo lange rit.
const skipWeek = (rides, avail = [0, 60, 90, 60, 0, 120, 240]) => ['2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11', '2027-03-12', '2027-03-13', '2027-03-14']
  .map((date, d) => ({ date, d, avail: avail[d], indoor: d < 5, sessions: rides[d] ? [{ slot: 'ride', spec: rides[d] }] : [] }));

t('overslaan: een dag waarop je al trainde blijft zoals hij is', () => {
  const days = skipWeek({ 0: { fn: 'z2', min: 60 }, 2: { fn: 'sweetspot', lvl: 1 }, 4: { fn: 'z2', min: 60 }, 6: { fn: 'long', phase: 'opbouw', min: 210 } }, [90, 0, 90, 0, 60, 0, 240]);
  eq(planSkip(days, '2027-03-10', '2027-03-08').changes['2027-03-08']?.ride.fn, 'sweetspot', 'vrij: dan mag hij naar vandaag');
  const p = planSkip(days, '2027-03-10', '2027-03-08', (d) => d === '2027-03-08');
  ok(!('2027-03-08' in p.changes), 'vandaag is al gedaan');
});
t('duur: een lange rit van 45 minuten duurt ook 45 minuten, en de Horn-test telt voor zijn hele duur', () => {
  eq(make({ fn: 'long', min: 45, phase: 'taper' }).minutes, 45); eq(make({ fn: 'long', min: 60, phase: 'opbouw' }).minutes, 60);
  eq(make({ fn: 'horntest', min: 85 }).minutes, 85);
});
t('overslaan: kwaliteit schuift naar een dag zonder zware buren', () => {
  const days = skipWeek({ 1: { fn: 'z2', min: 60 }, 2: { fn: 'sweetspot', lvl: 1 }, 3: { fn: 'z2', min: 60 }, 5: { fn: 'z2', min: 90 }, 6: { fn: 'long', phase: 'opbouw', min: 210 } });
  const p = planSkip(days, '2027-03-10', '2027-03-08');
  eq(p.changes['2027-03-10'].ride, null, 'wo eruit');
  const move = p.steps.find((s) => s.type === 'move');
  ok(move, 'niet verplaatst');
  ok(move.date !== '2027-03-13', 'zaterdag naast de lange rit van zondag');
  eq(p.changes[move.date].ride.fn, 'sweetspot');
});

t('overslaan: een Z2 op zaterdag gaat deels naar de lange rit', () => {
  const days = skipWeek({ 2: { fn: 'sweetspot', lvl: 1 }, 5: { fn: 'z2', min: 90 }, 6: { fn: 'long', phase: 'basis', min: 180 } });
  const p = planSkip(days, '2027-03-13', '2027-03-08');
  const longer = p.steps.find((s) => s.type === 'longer');
  ok(longer && longer.date === '2027-03-14', 'zondag niet verlengd');
  ok(longer.add <= 30 && longer.add >= 10, `+${longer.add}`);
  ok(p.changes['2027-03-14'].ride.min <= 240, 'over de beschikbare tijd');
});

t('overslaan: geen ruimte, dan wordt de week lichter', () => {
  const days = skipWeek({ 2: { fn: 'sweetspot', lvl: 1 } }, [0, 0, 60, 0, 0, 0, 0]);
  const p = planSkip(days, '2027-03-10', '2027-03-08');
  eq(p.steps[1].type, 'none');
  eq(Object.keys(p.changes).length, 1);
});

t('overslaan over de week heen: de lange rit van zondag gaat naar de volgende week', () => {
  const a = skipWeek({ 2: { fn: 'sweetspot', lvl: 1 }, 6: { fn: 'long', phase: 'opbouw', min: 210 } });
  const b = skipWeek({ 1: { fn: 'z2', min: 60 }, 3: { fn: 'sweetspot', lvl: 1 }, 5: { fn: 'z2', min: 90 } })
    .map((x) => ({ ...x, date: addDays(x.date, 7) }));
  const p = planSkip([...a, ...b], '2027-03-14', '2027-03-14'); // op zondag zelf overgeslagen
  const move = p.steps.find((s) => s.type === 'move');
  ok(move && move.date > '2027-03-14' && move.date <= '2027-03-20', `geen plek in de volgende week: ${JSON.stringify(p.steps.map((s) => s.type))}`);
  ok(move.date !== '2027-03-17' && move.date !== '2027-03-19', 'naast de sweetspot van donderdag');
});

t('vastgelegde dagen tellen niet als aanpassing', () => {
  const w = season(S)[3];
  const plan = generateWeek(w, S, 1);
  const d0 = plan.days[0];
  const spec = d0.sessions.find((x) => x.slot === 'ride')?.spec || null;
  const after = applyOverrides(plan, { [d0.date]: { ride: spec, gym: null, frozen: true } });
  ok(after.days[0].sessions.every((x) => !x.changed), 'gemarkeerd als aangepast');
});

// ---------------------------------------------------------------- inloggen (async)
const at = async (name, fn) => { if (!runs(name)) { skipped.push(name); return; }
  touched = false; try { try { await fn(); } finally { missing(); } pass++; results.push(`✓ ${name}`); } catch (e) { fail++; results.push(`✗ ${name}\n    ${e.message}`); }
};
const memStore = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; };
const fakeLoc = (search) => ({ origin: 'https://x.example', pathname: '/bergop/index.html', search, hash: '' });

await at('inloggen: PKCE-challenge is SHA-256 in base64url', async () => {
  eq(await challengeFor('abc'), 'ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0');
});

await at('inloggen: terugkeeradres zonder index.html', async () => {
  eq(redirectUri(fakeLoc('')), 'https://x.example/bergop/');
});

await at('inloggen: autorisatie-adres met PKCE en scopes', async () => {
  const store = memStore();
  const u = new URL(await authorizeUrl({ id: 'test-app', redirect: 'https://x.example/bergop/', store }));
  eq(u.origin + u.pathname, 'https://intervals.icu/oauth/authorize');
  eq(u.searchParams.get('client_id'), 'test-app');
  eq(u.searchParams.get('code_challenge_method'), 'S256');
  eq(u.searchParams.get('scope'), SCOPE);
  const saved = JSON.parse(store.getItem('kbm.oauth'));
  eq(u.searchParams.get('state'), saved.state);
  eq(u.searchParams.get('code_challenge'), await challengeFor(saved.verifier));
});

await at('inloggen: code omruilen voor token', async () => {
  const store = memStore();
  store.setItem('kbm.oauth', JSON.stringify({ state: 'st1', verifier: 'ver1' }));
  let sent = null;
  const fetchFn = async (url, opt) => { sent = { url, body: new URLSearchParams(opt.body) }; return { ok: true, json: async () => ({ access_token: 'tok', athlete: { id: 'i1', name: 'Test' } }) }; };
  const r = await finishLogin({ loc: fakeLoc('?code=c1&state=st1'), store, fetchFn, clean: false, gate: '' });
  eq(r.token, 'tok');
  eq(sent.url, 'https://intervals.icu/api/oauth/token');
  eq(sent.body.get('code'), 'c1');
  eq(sent.body.get('code_verifier'), 'ver1');
  eq(sent.body.get('redirect_uri'), 'https://x.example/bergop/');
  eq(store.getItem('kbm.oauth'), null, 'verifier opgeruimd');
});

await at('inloggen: verkeerde state of geweigerd geeft een fout, geen token', async () => {
  const store = memStore();
  store.setItem('kbm.oauth', JSON.stringify({ state: 'st1', verifier: 'v' }));
  const never = async () => { throw new Error('mag niet aanroepen'); };
  eq((await finishLogin({ loc: fakeLoc('?code=c&state=anders'), store, fetchFn: never, clean: false })).error, 'state');
  eq((await finishLogin({ loc: fakeLoc('?error=access_denied'), store, fetchFn: never, clean: false })).error, 'denied');
  eq(await finishLogin({ loc: fakeLoc(''), store, fetchFn: never, clean: false }), null);
});

await at('poort: inloggen gaat erlangs, geblokkeerd en storing geven elk een eigen melding', async () => {
  const run = async (answer) => { const store = memStore(); store.setItem('kbm.oauth', JSON.stringify({ state: 's', verifier: 'v' })); return finishLogin({ loc: fakeLoc('?code=c&state=s'), store, fetchFn: answer, clean: false, gate: G }); };
  let url = null;
  eq((await run(async (u, o) => { url = u; eq(JSON.parse(o.body).code_verifier, 'v'); return new Response('{"access_token":"tok","athlete":{"id":"i7"}}'); })).token, 'tok'); eq(url, `${G}/token`);
  eq((await run(async () => new Response('{"blocked":true}', { status: 403 }))).error, 'blocked');
  const last = await run(async () => new Response('{"wis":true,"access_token":"tok","athlete":{"id":"i7"}}')); eq([last.error, last.wipe, last.token].join(), 'blocked,tok,');
  eq((await run(async () => { throw new TypeError('weg'); })).error, 'gate'); eq((await run(async () => new Response('x', { status: 500 }))).error, 'gate');
  eq((await run(async () => new Response('{}', { status: 502 }))).error, 'token');
  eq(await isBlocked('i7', 'M', { gate: G, fetchFn: async () => new Response('nee', { status: 403 }) }), false, 'alleen een duidelijk nee telt');
  const ask = (fetchFn) => askGate('i7', 'M', { gate: G, fetchFn });
  eq([await ask(async () => new Response('{"ok":true}')), await ask(async () => new Response('{"blocked":true}', { status: 403 })), await ask(async () => new Response('x', { status: 500 })), await ask(async () => { throw new TypeError('weg'); })].join(), 'ok,blocked,down,down');
  const gold = async (goud) => { let got = 'niets'; await askGate('i7', 'M', { gate: G, fetchFn: async () => new Response(JSON.stringify({ ok: true, goud, plek: 2 })), onGold: (d, at) => { got = `${d} ${at}`; } }); return got; };
  eq([await gold('2026-12-30'), await gold('2026-13-45'), await gold('2026-02-31'), await gold(undefined)].join(), '2026-12-30 2,null 2,null 2,null 2', 'een dag die niet bestaat, is geen goud');
});

t('poort: de app meldt zich, werkt door bij storing en gaat dicht na een blokkade', () => {
  for (const k of ['ok', 'down', 'odd']) { const a = gApp[k]; eq(JSON.stringify(a.seen), '[{"id":"i1","name":"T"}]', k); ok(!a.info && /"apiToken":"nep"/.test(a.stored), k); }
  const n = gApp.no; ok(/Geen toegang/.test(n.text) && n.seen.includes('DELETE') && n.stored === null, JSON.stringify(n.seen));
});

t('poort: de widget gaat mee en blijft dicht na een blokkade', () => {
  eq(wG.login.store['bergop.intervals.token'], 'tok'); ok(wG.login.calls.every((c) => !/oauth\/token/.test(c.url)) && wG.login.store['bergop.checked'], 'via de poort');
  ok(!('bergop.intervals.token' in wG.loginNo.store) && /geen toegang/.test(wG.loginNo.alerts[0]), wG.loginNo.alerts.join());
  for (const w of [wG.no, wG.later]) ok(w.texts.some((x) => /geen toegang/.test(x)) && !('bergop.intervals.token' in w.store), w.texts.join('|'));
  eq(wG.later.calls.length, 0); ok(!wG.down.texts.some((x) => /geen toegang/.test(x)) && 'bergop.intervals.token' in wG.down.store, 'storing');
});

t('poort: de Worker houdt bij wie er is, en houdt geblokkeerde accounts tegen', () => {
  eq(wk.app.status, 200); eq(wk.kvApp.naam, 'Mer ijn'); eq(wk.kvApp.bron, 'app'); eq(wk.ttl, 31536000);
  eq(wk.login.body.access_token, 'tok'); eq(wk.sent.get('client_secret'), 'geheim'); eq(wk.sent.get('code_verifier'), 'v'); ok(!JSON.stringify(wk.login.body).includes('geheim'), 'geheim blijft binnen');
  eq(wk.kv.naam, 'Merijn', 'naam van intervals.icu wint'); eq(wk.kv.bron, 'inlog'); ok(!JSON.stringify(wk.kv).includes('tok'), 'toegang niet bewaard');
  eq([wk.badBack, wk.badId, wk.foreign, wk.widget, wk.noKv, wk.options].map((x) => x.status).join(), '400,400,403,200,500,204'); eq(wk.foreign.cors, 'https://bergop.cc');
  ok(wk.blockedLogin.status === 403 && wk.blockedLogin.body.blocked && !wk.blockedLogin.body.access_token && wk.revoked, 'inloggen'); ok(wk.blockedCheck.body.blocked && !wk.noted, 'openen'); eq(wk.back.status, 200);
});

t('poort: met "wis" maakt de app het account leeg, zet het vinkje en gaat dicht', () => {
  const e = emptied; eq(e.seen.join(), '/check,/gewist,intrekken'); ok(/Geen toegang/.test(e.text) && /zijn uit je intervals\.icu-account gehaald/.test(e.text), e.text); eq(e.stored, null, 'apparaat leeg');
  const gone = e.calls.filter((c) => c.m === 'DELETE').map((c) => c.id); ok(gone.includes('1') && !gone.includes('2'), `alleen van Bergop: ${gone}`); ok(e.calls.some((c) => c.m === 'PUT' && /"wipedAt":\d/.test(c.b.description)), 'plan leeg');
  ok(!e.calls.some((c) => c.m === 'POST' && c.b?.category === 'WORKOUT'), 'niets teruggezet');
  const n = emptiedNo; eq(n.seen.join(), '/check', 'geen vinkje bij een storing'); ok(/Geen toegang/.test(n.text) && /nog een keer opent/.test(n.text), n.text); ok(/"apiToken":"nep"/.test(n.stored), 'de volgende keer opnieuw');
});
t('poort: de Worker laat "wis" nog één keer binnen, en daarna niet meer', () => {
  const x = wk.w9; ok(x.check.status === 403 && x.check.body.wis && x.check.body.blocked); ok(x.login.status === 200 && x.login.body.wis && x.login.body.access_token === 'tok9' && x.kept);
  eq(x.done.status, 200); ok(/^\d{4}-\d\d-\d\d$/.test(x.mark), x.mark); ok(!x.name, 'naam van de lijst');
  ok(x.after.status === 403 && !x.after.body.wis); ok(x.again.status === 403 && !x.again.body.access_token); eq([x.twice, x.plain, x.free].map((y) => y.status).join(), '409,409,409'); ok(x.same, 'de Worker schrijft niet in de lijst'); ok(!x.i7, 'niemand zonder wis krijgt een vinkje'); ok(x.back === 200 && x.tidy, 'weer welkom');
});
t('poort: Alles wissen haalt je van de lijst, en alleen jezelf', () => {
  eq([wk.wis, wk.wisBad, wk.wisNone].map((x) => x.status).join(), '200,401,400'); eq(wk.wisLeft, 'blok,gebruiker:i7'); eq(wk.wisAuth, 'Bearer mijn'); ok(wk.wisStill, 'een ander blijft staan'); ok(wk.wisBlocked.status === 403 && wk.wisBlocked.body.blocked, 'geblokkeerd blijft geblokkeerd');
  eq(appLeave.seen.filter((x) => x.token).map((x) => x.token).join(), 'nep'); ok(appLeave.landing, 'gewist');
  ok(!appLeaveNo.landing && /"apiToken":"nep"/.test(appLeaveNo.left) && !appLeaveNo.calls.length && appLeaveNo.asks === 2 && appLeaveNo.button, 'bij een storing kun je nog terug');
});

t('ROUVY: de lijst komt alleen na inloggen, en een foute regel houdt de rest niet tegen', () => {
  eq([...wk.listNo, wk.listBlocked, wk.listEmpty, wk.list, wk.listBad].map((x) => x.status).join(), '400,401,403,404,200,500'); ok(wk.listBlocked.body.blocked); eq(wk.list.body.ritten[0].naam, 'A');
  const l = cleanList([{ naam: ' A\nB ', soort: 'kort', min: '30', tss: 'x' }, null, { naam: 'C', soort: 'kort' }, { naam: 'D', soort: '?', min: 30 }]);
  eq(JSON.stringify(l), '[{"name":"A B","sort":"kort","min":30,"tss":null,"id":null}]'); eq(cleanList({}).length, 0);
  ok(!/riders\.rouvy\.com\/workouts\/\d/.test(poort.toString()), 'geen ritten in de code');
});
t('ROUVY: voorstellen lijken op je training, en testen en lange ritten ruil je niet', () => {
  const l = [['ver', 'kort', 45], ['goed', 'drempel', 60, 60], ['zwaar', 'drempel', 60, 120], ['heuvel', 'heuvels', 62], ['anders', 'rustig', 60]].map(([name, sort, min, tss = null]) => ({ name, sort, min, tss }));
  eq(fits(l, { sort: 'heuvels', min: 60, load: 60 }).map((x) => x.name).join(), 'heuvel,goed'); eq(fits(l, { sort: 'drempel', min: 60, load: 60 })[0].name, 'goed');
  eq(sortOf({ fn: 'threshold', form: 'heuvel' }), 'heuvels'); for (const fn of ['long', 'ramptest', 'ramptry', 'mix', 'prik', 'event', 'run', 'openers']) eq(sortOf({ fn }), null, fn);
});
t('ROUVY: een geruilde rit telt mee, en wordt weer een gewone rit zodra je hem verandert', () => {
  for (const fn of ['hiit', 'tempo', 'sweetspot', 'threshold', 'vo2', 'climb', 'z2', 'recovery']) {
    const old = make({ fn, min: 60, lvl: 1, phase: 'opbouw' }); const spec = swapSpec({ fn, min: 60, phase: 'opbouw' }, { name: 'X', min: 50, tss: 44 }, {}); const x = make(spec);
    eq([x.name, x.minutes, x.load, x.kind, x.hard, x.blocks].join(), ['X (ROUVY)', 50, 44, old.kind, old.hard, ''].join(), fn);
    ok(make({ ...spec, ext: { ...spec.ext, tss: undefined } }).load > 10, 'geschatte belasting'); ok(!/^-/m.test(x.text), 'geen blokken');
    for (const c of [{ min: 45 }, { lvl: 2 }, { indoor: false }, { fn: fn === 'z2' ? 'tempo' : 'z2' }]) ok(!isSwapped({ ...spec, ...c }) && make({ ...spec, ...c }).blocks, JSON.stringify(c));
  }
});
// Het vak van deze week klapt open tot je training; zonder zoom blijft de berg zoals hij was.
t('berg: het vak van deze week klapt open', () => {
  const s = { ...DEFAULT_SETTINGS, planStart: '2026-12-28', eventDate: '2027-09-05' }; const plan = season(s).map((w) => ({ ...w, min: 300 }));
  const at = (t, zoom) => drawMountain({ t, plan, s, zoom }); const q = (m, c) => m.svg.querySelectorAll(c).length;
  for (const d of ['2026-12-28', '2027-03-28', '2027-09-05']) { const m = at(d, true); ok(m.zoomed, d); eq([q(m, '.mtn-now'), q(m, '.mtn-lens')].join(), '1,1', d); }
  const before = at('2026-12-20', true); ok(!before.zoomed && !q(before, '.mtn-lens'), 'voor de start');
  const lead = at('2026-12-20', '2026-12-29'); ok(lead.zoomed && q(lead, '.mtn-lens') === 1, 'voor de start: naar je eerste rit');
  const flat = at('2027-03-28', false); eq(flat.svg.getAttribute('viewBox'), '0 0 360 194'); eq(q(flat, '.mtn-now'), 0);
});
t('Vandaag voor de start: de berg toont je eerste rit', () => {
  ok(leadHero.shape && /dag \d+ [a-z]+ Je eerste (rit|loop)/.test(leadHero.lens), leadHero.lens); ok(!leadHero.advice, 'geen advies zonder keuze'); ok(/Week 1/.test(leadHero.week), leadHero.week);
});
t('Feestdagen: overal waar "vrij" staat, staat ook welke dag', () => {
  eq((appText.match(/[Vv]rij, `/g) || []).length, 0);
});
t('Feestdagen in de app: vrij in je week, een extra rit met één tik, en één keer de vraag', () => {
  ok(/vrij, eerste paasdag/.test(holi.row), JSON.stringify(holi)); ok(/Er hoeft niets/.test(holi.panel) && /Extra rit toevoegen/.test(holi.panel), holi.panel);
  ok(holi.spec?.min >= 45, JSON.stringify(holi.spec)); ok(!holi.after && holi.undo, 'staat in je week en kan weer terug'); eq(holi.ask, holi.due, 'de vraag'); if (holi.ask) ok(holi.on === true && holi.gone);
});
t('Plan: elke week op de berg en als balk in dezelfde kleur, per fase, en je klimmeters als klim', () => {
  const m = planRes; eq(m.rows, m.weeks, 'elke week een rij'); eq(m.cur, 1); eq(m.bars.join(), m.mtn.join(), 'balk en berg hebben dezelfde kleur');
  ok(m.phases >= 2 && m.labels.every((x) => /^Week \d+, .*\d/.test(x)), m.labels[0]); ok(m.opened, 'tik opent de week');
  ok(!/Bewaar een kopie/.test(m.progress), 'de kopie staat bij Instellen');
});
t('Dag van je tocht: "Vandaag" in plaats van 0 dagen, het vak kleurt geel, en geen vraag over je gewicht', () => {
  ok(/^Vandaag/.test(bigDay.count), bigDay.count); ok(bigDay.goal, 'geel vak'); ok(!/Klopt je gewicht|Rustiger aan vandaag/.test(bigDay.text), bigDay.text.slice(0, 300));
});
t('Elke soort rit en loop telt als training, een e-bike, wandelen en zwemmen niet', () => {
  const z2 = { slot: 'ride', spec: { fn: 'z2' } };
  for (const type of ['Ride', 'GravelRide', 'MountainBikeRide', 'Cyclocross', 'TrackRide', 'VirtualRide', 'Run', 'TrailRun', 'VirtualRun']) ok(sessionDone(z2, [{ type }]), type);
  for (const type of ['EBikeRide', 'EMountainBikeRide', 'Velomobile', 'Walk', 'Hike', 'Swim', 'Rowing', 'Other']) ok(!sessionDone(z2, [{ type }]), type);
});
t('Een ritje korter dan 20 minuten vinkt niets af, een korte loop en een kort geplande rit wel', () => {
  const at = (min, type, m) => sessionDone({ slot: 'ride', spec: { fn: 'z2', min } }, [{ type, moving_time: m * 60 }]);
  ok(!at(60, 'Ride', 19)); ok(at(60, 'Ride', 20)); ok(at(20, 'Ride', 18), 'kort gepland'); ok(at(20, 'Run', 18), 'korte loop');
  ok(!didShort.did, JSON.stringify(didShort)); ok(!/Lekker gedaan/.test(didShort.coach), didShort.coach);
  ok(/E-bike.*gedaan/.test(didEbike.did) && didEbike.bands === 2, JSON.stringify(didEbike));
});
t('Een e-bike telt niet mee voor je niveau, een gewone fiets wel', () => {
  ok(levelBike.ride > 100 && levelBike.far === 80, JSON.stringify(levelBike)); ok(!levelEbike.ride && !levelEbike.far, JSON.stringify(levelEbike));
});
t('Een storing met een webpagina in plaats van gegevens: een melding, een knop, en je plan blijft staan', () => {
  ok(/storing/.test(broken.text) && /Probeer opnieuw/.test(broken.text) && broken.hero, JSON.stringify(broken));
});
t('Vandaag en Week kloppen op elke dag van een heel plan', () => eq(everyDay.join('\n'), ''));
t('De coach weet dat je tocht morgen is, net geweest is, of al lang voorbij', () => {
  ok(/Morgen is je grote dag/.test(coachEve), coachEve); ok(/grote dag is geweest|Herstellen hoort/.test(coachAfter), coachAfter); ok(/nieuw doel/.test(coachLater), coachLater);
});
t('Je tocht gereden: de coach viert het, een ritje naar de start telt niet als je tocht', () => {
  ok(/^✓/.test(rodeAll.count) && /Wat een dag/.test(rodeAll.coach), JSON.stringify(rodeAll)); ok(/^Vandaag/.test(rodeStart.count) && !/Wat een dag/.test(rodeStart.coach), JSON.stringify(rodeStart));
});
t('Soort rit op hartslag: zelfde grenzen als je plan, en geen hartslag is geen soort', () => {
  const e = (hr, x = {}) => effortOf({ type: 'Ride', lthr: 160, average_heartrate: hr, ...x });
  eq([e(100), e(125), e(133), e(140), e(155)].join(), 'herstel,duur,duur,tempo,hard');
  eq([e(null), effortOf({ type: 'Ride', average_heartrate: 130 })].join(), ','); eq(effortOf({ type: 'Ride', athlete_max_hr: 180, average_heartrate: 125 }), 'duur');
  const z = { icu_hr_zones: [109, 133, 151, 168, 185] }; const by = (secs, hr = 130, x = {}) => e(hr, { ...z, icu_hr_zone_times: secs, ...x });
  eq(by([600, 4200, 300, 200, 0]), 'duur', 'een paar klimmetjes maken het nog geen harde rit'); eq(by([600, 1500, 600, 900, 300]), 'hard', 'rustig gemiddelde, maar veel hard gereden');
  eq(by([300, 1500, 2400, 60, 0]), 'tempo'); eq(by([5000, 300, 0, 0, 0], 100), 'herstel'); eq(by([0, 0, 0, 0, 0], 155), 'hard', 'lege zones: dan het gemiddelde');
  eq(e(136, { type: 'Run' }), 'duur', 'bij hardlopen ligt je hartslag hoger'); eq(e(136), 'tempo');
});
t('Een rit buiten je schema staat op Vandaag als gedaan, ook voor je plan begint', () => {
  ok(/Rondje bos.*1u32.*28,3 km, 240 hm.*gedaan/.test(didEarly.did), JSON.stringify(didEarly)); ok(/begint je klim/.test(didEarly.coach), didEarly.coach); ok(didEarly.above && didRest.above, 'boven de berg'); ok(!didEarly.first && !didRest.first && !didShort.first, 'de coach staat altijd onder de berg'); ok(/^[A-Z][a-z]+dag \d+ [a-z]{3}/.test(didEarly.day) && !didRest.day, `de dag van je eerste training valt op: ${didEarly.day}`); ok(!didEarly.colour, 'zonder hartslag geen soort');
  ok(/Rustig, 28,3 km/.test(didHr.did) && /z2/.test(didHr.colour) && /gedaan, Rustig/.test(didHr.week), JSON.stringify(didHr));
  ok(/Rondje bos.*gedaan/.test(didRest.did), JSON.stringify(didRest)); ok(/Rondje bos.*gedaan/.test(didRest.week) && !/rust/.test(didRest.week), didRest.week);
});
t('ROUVY: van knop tot kalender', () => {
  const x = rv.ok; eq(JSON.stringify(x.asked), '[{"token":"nep"}]'); eq(x.picks.join(), 'Proefrit', x.sheet); eq(x.spec?.ext?.name, 'Proefrit', `${JSON.stringify(x.spec)} ${x.calls.join(', ')}`); ok(/Proefrit/.test(x.text), x.text.slice(0, 300)); eq(x.link, 'https://riders.rouvy.com/workouts/12');
  ok(x.event, `niet in de kalender: ${x.calls.join(', ')}`); eq([x.event.name, x.event.indoor, x.event.icu_training_load, x.event.moving_time].join(), 'Proefrit (ROUVY),true,58,3720'); ok(/#kbm-rouvy/.test(x.event.description) && !/^-/m.test(x.event.description), x.event.description);
  ok(x.buttons.includes('Andere ROUVY-rit') && !x.buttons.some((b) => /^Korter/.test(b)), x.buttons.join('|'));
  ok(x.under && x.mix.before && x.z2.before, 'knoppen voor de tabel'); ok(/aanloop naar je test/.test(x.mix.text) && !/Ruil voor/.test(x.mix.text), x.mix.text); ok(/Ruil voor ROUVY/.test(x.z2.text) && !/ruil je niet/.test(x.z2.text), x.z2.text);
  ok(rv.too.btn && /niet in MyWhoosh/.test(rv.too.sheet) && /Proefrit/.test(rv.too.event?.name), `ROUVY als extra: ${rv.too.sheet}`); eq(typeof rv.too.event.indoor, 'boolean', 'ook als extra ziet ROUVY je binnenritten'); ok(!('indoor' in (rv.other.event || {})), 'zonder ROUVY geen vinkje'); ok(!/niet in/.test(x.sheet), x.sheet);
  ok(!rv.other.btn && !rv.other.asked.length, 'alleen met ROUVY'); ok(rv.none.off && /nog geen lijst/.test(rv.none.sheet), rv.none.sheet);
});

t('poort: app, widget en beveiligingsregel noemen hetzelfde adres', () => {
  eq(widgetText.match(/const GATE = '(.*)';/)[1], GATE_URL); ok(!GATE_URL || (/^https:\/\/[^/]+$/.test(GATE_URL) && indexText.includes(`https://intervals.icu ${GATE_URL};`)), GATE_URL);
});

t('Horn-test: twee keer bij Kitzbühel, in gewone weken, ruim voor de tocht', () => {
  const hw = W.filter((w) => w.hornTest);
  eq(hw.length, 2, 'aantal');
  for (const w of hw) {
    ok(['opbouw', 'specifiek'].includes(w.phase), `fase ${w.phase}`);
    ok(!w.recovery && !w.mid && !w.ftpTest && !w.kids, `week ${w.number} is geen gewone week`);
    ok(W.length - 1 - w.idx >= 4, `week ${w.number} te dicht bij de tocht`);
  }
  for (let i = 1; i < hw.length; i++) ok(hw[i].idx - hw[i - 1].idx >= 3, 'minstens 3 weken ertussen');
  const sess = plans.flatMap((p) => p.days.flatMap((d) => d.sessions)).filter((x) => x.spec.fn === 'horntest');
  eq(sess.length, 2, 'trainingen');
  const m = make(sess[0].spec);
  eq(m.kind, 'test'); ok(m.indoor, 'binnen'); ok(hardFn('horntest'), 'telt als zware dag');
});

t('Horn-test: schuift om tussendoelen heen en verdwijnt bij een ander doel', () => {
  const s2 = structuredClone(S);
  const base = W.filter((w) => w.hornTest);
  s2.mids = base.map((w) => ({ name: 'Test', date: addDays(w.start, 5), km: 150 }));
  const ws = season(s2).filter((w) => w.hornTest);
  ok(ws.length >= 2, `nog ${ws.length} tests`);
  for (const w of ws) ok(!w.mid && !(w.toMid && w.toMid <= 1), `week ${w.number} ligt tegen een tussendoel`);
  const s3 = { ...structuredClone(S), eventName: 'Marmotte Granfondo Alpes', eventShort: 'Marmotte' };
  eq(season(s3).filter((w) => w.hornTest).length, 0, 'geen Horn-test bij de Marmotte');
});

t('elke import krijgt in de bewaarde versie een eigen adres', () => {
  // sw.js herkent alleen from './naam.js'. Een import in een andere vorm zou de app dubbel laden.
  for (const [f, text] of moduleTexts) {
    const all = [...text.matchAll(/^\s*(?:import\b|\} from\b).*?['"]([^'"]+)['"];?/gm)].map((m) => m[1]);
    ok(all.every((x) => /^\.\/[\w-]+\.js$/.test(x)) && !/\bfrom\s*"|\bimport\s*\(/.test(text), f);
  }
  const links = [...indexText.matchAll(/(?:href|src)="([^":]+\.(?:js|css))"/g)].map((m) => m[1]);
  ok(links.length > 10 && links.every((x) => /^(js|css)\/[\w-]+\.(js|css)$/.test(x)), links.join());
});
t('elke oefening heeft een tekening, en elke matoefening een video', () => {
  const el = exerciseSheet(true); const all = make({ fn: 'gym' }).text;
  eq(el.querySelectorAll('svg.fig').length, MAT.length + GYM.length); eq(el.querySelectorAll('a.vid').length, MAT.length);
  for (const x of [...MAT, ...GYM]) ok(all.includes(`• ${x.name}`), x.name);
  for (const x of MAT) { ok(/^[\w-]{11}$/.test(x.video), x.name); ok(make({ fn: 'mat' }).text.includes(x.cue), x.name); }
});
t('Kracht en core: geen = niets, thuis = alleen de mat', () => {
  const slots = (mode) => { const s2 = { ...structuredClone(S), gymMode: mode }; return season(s2).map((w) => generateWeek(w, s2, 1)).flatMap((p) => p.days.flatMap((d) => d.sessions)).filter((x) => x.slot === 'gym'); };
  eq(slots('none').length, 0, 'geen');
  const mat = slots('mat');
  ok(mat.length > 0, 'thuis heeft matdagen');
  ok(mat.every((x) => x.spec.fn === 'mat'), 'thuis alleen mat');
  ok(slots('gym').some((x) => x.spec.fn === 'gym'), 'sportschool heeft gym');
});

t('Kracht en core: beide = sportschool en thuis door elkaar', () => {
  const s2 = { ...structuredClone(S), gymMode: 'mix', gymDays: [0], matDays: [3] };
  const w = season(s2).find((x) => x.phase === 'opbouw' && !x.recovery && !x.mid);
  const fns = generateWeek(w, s2, 1).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'gym').map((x) => x.spec.fn).sort();
  eq(fns.join(','), 'gym,mat', 'een gym en een mat');
});

t('Hardlopen: standaard uit, en dan verandert er niets', () => {
  ok(!DEFAULT_SETTINGS.runOn, 'moet uit staan');
  ok(!allDays.some((d) => d.sessions.some((x) => x.spec.fn === 'run')), 'geen loop zonder instelling');
});

t('Hardlopen: vervangt alleen rustige ritten, nooit in taper, eventweek of week van een tussendoel', () => {
  for (const runDays of [[0], [3], [6], [1, 3, 5], [0, 1, 2, 3, 4, 5, 6]]) {
    const s2 = { ...structuredClone(S), runOn: true, runDays, runMin: 45 };
    let n = 0;
    zonderExtra(s2).forEach((w, i) => {
      const p = generateWeek(w, s2, 1);
      const rides = (pl) => pl.days.flatMap((d) => d.sessions.filter((x) => x.slot === 'ride').map((x) => ({ d: d.d, fn: x.spec.fn, min: x.spec.plus ? x.spec.min - x.spec.plus : x.spec.min, more: x.spec.more })));
      const now = rides(p); const old = rides(plans[i]);
      const runs = now.filter((x) => x.fn === 'run');
      n += runs.length;
      ok(runs.length <= runDays.length, `week ${w.number}: te veel loops`);
      if (w.mid || ['taper', 'race'].includes(w.phase)) eq(runs.length, 0, `week ${w.number}`);
      for (const o of old) if (!['z2', 'recovery'].includes(o.fn) && !(o.fn === 'openers' && (w.ftpTest || w.recovery)) && !(['mix', 'prik'].includes(o.fn) && w.ftpTry)) ok(now.some((x) => x.d === o.d && x.fn === o.fn && (x.min === o.min || (x.fn === 'long' && Math.max(x.more || 0, x.min + 14) >= o.min))), `week ${w.number}: ${o.fn} weg`); // binnen je uren mag de lange rit korter
      for (const r of runs) ok(r.min <= (w.recovery ? 30 : 45), 'te lang');
      for (const d of p.days) ok(d.sessions.filter((x) => x.slot === 'ride').length <= 1, 'twee op een dag');
    });
    ok(n > 0, `geen loops bij ${runDays}`);
  }
});

t('Hardlopen: 30 tot 90 minuten, in hartslag, als Run in de kalender', () => {
  for (const min of [30, 45, 60, 90]) {
    const w = make({ fn: 'run', min });
    eq(w.minutes, min); eq(w.sport, 'Run');
    ok(/% LTHR/.test(w.text) && !/ramp/.test(w.text), 'niet in hartslag');
    eq(w.blocks.reduce((a, b) => a + b.steps[0].m, 0), w.minutes);
  }
  eq(suggestRunMin(35), 30); eq(suggestRunMin(60), 45); eq(suggestRunMin(240), 45);
});

t('Hardlopen: wanneer is het gedaan', () => {
  const run = [{ type: 'Run' }]; const ride = [{ type: 'VirtualRide' }];
  const at = (fn, acts) => sessionDone({ slot: 'ride', spec: { fn } }, acts);
  ok(at('run', run) && at('run', ride) && at('z2', run), 'loop of rustige rit');
  ok(!at('sweetspot', run) && !at('long', run) && !at('hiit', run) && !at('event', run), 'zware rit telt niet');
});

t('Hardlopen: bij oranje kort, bij een zeurende blessure of rood niet', () => {
  const day = { sessions: [{ slot: 'ride', spec: { fn: 'run', min: 45 } }] };
  const v = (level) => ({ level, title: '', reasons: ['x'] });
  eq(adapt(day, v('oranje'), null).ride.min, 30);
  eq(adapt(day, v('oranje'), 5).ride.fn, 'z2', 'blessure zeurt: op de fiets');
  eq(adapt(day, v('rood'), null).ride, null);
  eq(adapt(day, v('groen'), null), null);
});

t('Hardlopen: een gemiste loop hoef je niet in te halen', () => {
  const days = [{ date: '2027-02-01', avail: 60, sessions: [{ slot: 'ride', spec: { fn: 'run', min: 30 } }] }];
  const f = suggestFixes(days, {}, '2027-02-02');
  eq(f[0].type, 'drop'); ok(/loop/.test(f[0].reason), f[0].reason);
});

const runGoal = (km, extra = {}) => ({ ...structuredClone(DEFAULT_SETTINGS), eventName: 'Enschede Marathon', eventShort: 'Enschede', eventSport: 'Run', eventDate: '2027-04-11', eventKm: km, eventHm: '', planStart: '2026-12-28', mids: [], ...extra });

t('fietsen bij een loopdoel: niet, op vaste dagen, of de app kiest', () => {
  const plans = (s2) => season(s2).map((w) => generateWeek(w, s2));
  const ridesOf = (p) => p.days.flatMap((d) => d.sessions.filter((x) => x.slot === 'ride').map((x) => ({ d: d.d, ...x.spec })));
  const isRun = (x) => /^run/.test(x.fn) || x.sport === 'Run';
  for (const km of [10, 21.1, 42.2]) for (const kidsMode of ['never', 'always']) {
    const base = runGoal(km, { kidsMode });
    eq(JSON.stringify(plans({ ...base, bikeMode: undefined })), JSON.stringify(plans(base)), 'zonder keuze blijft het plan gelijk');
    for (const p of plans({ ...base, bikeMode: 'none' })) ok(ridesOf(p).every(isRun), `week ${p.week.number}: toch een rit`);
    for (const bikeDays of [[2], [1, 3], [5, 6], [0, 1, 2, 3, 4, 5, 6]]) {
      for (const p of plans({ ...base, bikeMode: 'days', bikeDays })) {
        if (p.week.phase === 'race') continue;
        const r = ridesOf(p); const usable = p.days.filter((x) => x.avail >= 30).length;
        ok(r.filter((x) => !isRun(x)).every((x) => bikeDays.includes(x.d)), `week ${p.week.number}: rit op een andere dag`);
        ok(r.filter(isRun).length >= Math.min(2, usable), `week ${p.week.number}: te weinig lopen`);
        ok(r.some((x) => x.fn === 'runlong'), `week ${p.week.number}: geen lange duurloop`);
        eq(new Set(r.map((x) => x.d)).size, r.length, 'twee trainingen op een dag');
      }
    }
  }
  const ride = { ...runGoal(42.2), bikeMode: 'none', mids: [{ name: 'Tocht', date: '2027-03-21', km: 100 }] };
  ok(plans(ride).some((p) => p.week.toCross && ridesOf(p).some((x) => x.fn === 'long')), 'fietstocht als tussendoel houdt zijn rit');
});
const runPlans = (s2) => zonderExtra(s2).map((w) => generateWeek(w, s2, 1));
const slotRides = (p) => p.days.flatMap((d) => d.sessions.filter((x) => x.slot === 'ride').map((x) => ({ d: d.d, ...x.spec })));

const RUN_SETS = { run: ['zon', 'paal'], runtempo: ['trap', 'af'], runint: ['ladder', 'kort', 'heuvel'], runlong: ['slot'] };
t('Nooit een looptest en wedstrijdtempo in je lange loop in dezelfde week, en je eerste wedstrijdtempo is kort', () => {
  for (const km of [21.1, 42.2]) for (const n of [12, 16, 20, 24]) for (const gold of [0, 1]) {
    setGold(gold ? '2027-01-04' : '', 1); const s = runGoal(km, { runBase: 'weekly', planStart: '2027-01-04', eventDate: addDays('2027-01-04', n * 7 - 1), holidays: false, mids: [] });
    const all = season(s).map((w) => ({ w, l: generateWeek(w, s, 1).days.flatMap((d) => d.sessions) })); setGold('', 1);
    for (const { w, l } of all) ok(!(l.some((x) => x.spec.fn === 'runtest') && l.some((x) => x.spec.fn === 'runlong' && x.spec.mp)), `${km} km, ${n} weken, week ${w.number}`);
    const first = all.flatMap(({ l }) => l).find((x) => x.spec.fn === 'runmp'); if (km > 40 && first) ok(/3x10'/.test(make(first.spec).name), `${n} weken, goud ${gold}: ${make(first.spec).name}`);
  }
});
t('Na de lange klimtest springt je lange rit niet, ook niet met extra minuten', () => {
  const s = { ...restPlan, eventName: 'Kitzbüheler Radmarathon', eventDate: '2027-09-05', eventSport: 'Ride', eventKm: 216, eventHm: 4400, planStart: '2026-12-21', grow: '2026-12-21', holidays: false, gymMode: 'gym', gymDays: [0, 2], rideBase: 'regular', avail: { free: [0, 60, 0, 60, 0, 60, 180], kids: [0, 60, 0, 60, 0, 60, 180] }, mids: [{ name: 'Tocht', date: '2027-04-17', km: 240, hm: 2600, sport: 'Ride' }],
    fit: [{ from: '2026-12-21', ride: 150, long: 180, rideBest: 180, week: 400, sport: 400, rideWeek: 300, steady: 8, rideSteady: 8, step: 15, ease: [] }, { from: '2027-02-15', ride: 150, long: 210, rideBest: 210, week: 150, sport: 150, rideWeek: 100, steady: 8, rideSteady: 8, step: 0, ease: [0.6, 0.75, 0.9] }] };
  setGold('2027-01-04', 1); const ws = season(s); const long = (w) => generateWeek(w, s, 1).days.flatMap((d) => d.sessions).find((x) => x.spec.fn === 'long')?.spec.min || 0; const after = ws.filter((w) => ws[w.idx - 1]?.hornTest && !w.recovery).map((w) => [long(ws[w.idx - 1]), long(w)]); setGold('', 1);
  ok(after.length && after.every(([a, b]) => b - a <= 45), JSON.stringify(after));
});
t('Beginner op weg naar de halve: loop je zondag voor het eerst op wedstrijdtempo, dan is de tempoloop korter', () => {
  for (const n of [22, 23, 24, 25, 26, 28]) { const s = runGoal(21.1, { runBase: 'new', runNow: 0, planStart: '2027-01-04', grow: '2027-01-04', eventDate: addDays('2027-01-04', n * 7 - 1), holidays: false, avail: { free: [0, 60, 0, 60, 0, 0, 120], kids: [0, 60, 0, 60, 0, 0, 120] }, fit: [{ from: '2027-01-04', run: 0, runWeek: 0, ride: 0, long: 0, week: 0, step: 10, ease: [] }] });
    const both = season(s).map((w) => generateWeek(w, s, 1).days.flatMap((d) => d.sessions)).find((l) => l.some((x) => x.spec.fn === 'runlong' && x.spec.mp) && l.some((x) => x.spec.fn === 'runtempo'));
    if (both) { const m = make(both.find((x) => x.spec.fn === 'runtempo').spec); const hard = m.blocks.reduce((k, b) => k + (b.n || 1) * b.steps.reduce((a, q) => a + (q.p >= 90 ? q.m : 0), 0), 0); ok(hard <= 21, `${n} weken: ${m.name}`); } }
});
t('Een hoger niveau geeft nooit duidelijk minder werk, en elke training past in je tijd', () => {
  const work = (m) => m.blocks.reduce((n, b) => n + (b.n || 1) * b.steps.reduce((k, q) => k + (q.p >= 79 ? q.m : 0), 0), 0);
  for (const gold of [0, 1, 2, 3]) for (const [fn, land, form] of [['sweetspot'], ['tempo'], ['climb', 'berg'], ['climb', 'heuvel'], ['climb', 'vlak'], ['threshold', '', gold ? 'overonder' : ''], ['vo2']]) for (const min of [45, 60, 75, 90]) {
    let most = 0; for (let lvl = 0; lvl <= 3; lvl++) { const m = make({ fn, min, lvl, indoor: true, ...(land ? { land } : {}), ...(form ? { form } : {}), ...(gold ? { gold } : {}) }); const w = work(m); ok(w >= most * 0.9, `${m.name} ${min} min, niveau ${lvl}, goud ${gold}: ${w} na ${most}`); ok(m.minutes <= min + 1, `${m.name}: ${m.minutes} van ${min}`); most = Math.max(most, w); }
  }
});
t('Looptest: geen hartslagplafond, en rustig lopen heeft een ruime ondergrens', () => {
  const x = make({ fn: 'runtest', min: 60 }); eq(x.minutes, 50); eq(make({ fn: 'runtest', min: 45 }).minutes, 45); ok(/^- 30m 90-115% LTHR$/m.test(x.text) && /niet naar je hartslag/.test(x.text) && !x.simple, x.text);
  ok(/^- 30m 65-85% LTHR$/m.test(make({ fn: 'run', min: 40 }).text), make({ fn: 'run', min: 40 }).text); ok(/op wedstrijdtempo/.test(make({ fn: 'runmp', min: 60, rp: 84 }).simple));
});
t('Goud: ook elke loop is eigen, even lang en ongeveer even zwaar', () => {
  const forms = { run: ['babbel', 'opneer', 'kwik', 'stoom'], runtempo: ['over', 'snipper', 'wig'], runint: ['vast', 'dertig', 'trapaf', 'geit'], runlong: ['', 'slot'], runmp: [''], runstrides: [''], runopen: [''] }; const mine = new Map(); const normal = new Set();
  for (const [fn, list] of Object.entries({ ...RUN_SETS, runmp: [], runstrides: [], runopen: [] })) for (const form of ['', ...list]) for (const min of [30, 45, 60, 75, 90]) for (let lvl = 0; lvl <= 3; lvl++) normal.add(stepsOf(make({ fn, form, min, lvl })));
  for (const [fn, list] of Object.entries(forms)) for (const form of list) for (const min of [30, 45, 60, 75, 90]) for (let lvl = 0; lvl <= 3; lvl++) for (const gold of [1, 2, 3]) {
    const a = make({ fn, min, lvl }); const b = make({ fn, form, min, lvl, gold }); const at = `${b.name} ${min} ${lvl} plek ${gold}`;
    eq(b.minutes, a.minutes, at); eq(b.hard, a.hard, at); eq(b.kind, a.kind, at); ok(Math.abs(b.load - a.load) <= Math.max(3, a.load * 0.13), `${at}: ${b.load} tegen ${a.load}`);
    ok(b.blocks.every((x) => x.steps.every((s) => s.m > 0 && s.p > 0)) && !/undefined|NaN|\.\d{3}/.test(b.text + b.name + (b.simple || '')), `${at} ${b.text}`); ok(!normal.has(stepsOf(b)), `zelfde stappen: ${at}`);
    const k = `${fn} ${stepsOf(b)}`; ok((mine.get(k) ?? gold) === gold, `ook bij een ander: ${at}`); mine.set(k, gold); if (fn === 'run') ok(/^Hardlopen/.test(b.name) && b.blocks.every((x) => x.steps.every((s) => s.p <= 76 || s.m < 1)), 'rustig blijft rustig');
  }
  setRideContext({ hurt: true }); eq(make({ fn: 'runint', form: 'geit', gold: 1, min: 45, lvl: 1 }).name, make({ fn: 'runint', min: 45, lvl: 1 }).name, 'blessure: de gewone loop'); setRideContext({ hurt: false });
  eq(make({ fn: 'run', walk: true, gold: 1, min: 30 }).name, "Lopen en wandelen 30'", 'wie nog wandelt, wandelt'); eq(make({ fn: 'runtest', gold: 1 }).name, "Drempeltest 30'");
});
t('Goud: een loper krijgt gouden looptrainingen, even veel en even zwaar', () => {
  const s = runGoal(42.2, { runBase: 'weekly' }); const base = goldWeeks('', s); const sum = (l, k) => l.flatMap(({ rides }) => rides).reduce((n, x) => n + Number(make(x.spec)[k]), 0);
  for (const place of [1, 2, 3]) { const all = goldWeeks('2026-01-01', s, place); const runs = all.flatMap(({ rides }) => rides).filter((x) => /^run/.test(x.spec.fn) && x.spec.fn !== 'runtest'); ok(runs.length > 20 && runs.every((x) => x.spec.gold === place || x.spec.same), `${runs.length} loopjes`);
    const rides = all.filter(({ w }) => !w.recovery).flatMap(({ rides }) => rides).filter((x) => x.spec.fn === 'z2').map((x) => x.spec.form); ok(rides.length < 4 || new Set(rides).size >= 2, `rustige ritten: ${rides}`); eq(new Set(runs.filter((x) => x.spec.gold && x.spec.fn === 'run' && x.spec.form).map((x) => x.spec.form)).size, 4);
    ok(new Set(runs.map((x) => x.spec.form).filter(Boolean)).size >= 7, [...new Set(runs.map((x) => x.spec.form))].join()); eq(sum(all, 'hard'), sum(base, 'hard')); ok(Math.abs(sum(all, 'minutes') - sum(base, 'minutes')) <= sum(base, 'minutes') * 0.06 /* met goud zijn de weken rond je langste lopen iets korter, en is de vierde zware week op rij lichter */, `even lang: ${sum(all, 'minutes')} tegen ${sum(base, 'minutes')}`); ok(Math.abs(sum(all, 'load') - sum(base, 'load')) <= sum(base, 'load') * 0.075 /* de zwaarste weken voor een marathon hebben met goud geen extra loop */, `${sum(all, 'load')} tegen ${sum(base, 'load')}`); }
});
t('Goud is nooit minder dan gewoon: evenveel stevige minuten en een lange training die niet korter is', () => {
  const heavy = (l) => l.reduce((n, x) => n + make(x.spec).blocks.reduce((m, b) => m + (b.n || 1) * b.steps.reduce((k, q) => k + (q.p >= 90 ? q.m : 0), 0), 0), 0);
  const plain = (l) => l.filter((x) => x.spec.fn !== 'event'); const long = (l) => Math.max(0, ...l.filter((x) => ['long', 'runlong'].includes(x.spec.fn)).map((x) => x.spec.min)); const day = { planStart: '2027-01-04' };
  const fit = [{ from: '2027-01-04', run: 0, runWeek: 0, ride: 0, long: 0, week: 0, step: 10, ease: [] }]; const fresh = { ...day, eventDate: '2027-06-20', runBase: 'new', runNow: 0, grow: '2027-01-04', fit };
  const runs = [[10, fresh], [21.1, fresh], [10, { ...day, eventDate: '2027-06-20', runBase: 'weekly' }], [21.1, { ...day, eventDate: '2027-06-20', runBase: 'weekly' }], [42.2, { ...day, eventDate: '2027-10-10', runBase: 'weekly' }]];
  for (const [km, x] of runs) { const s = runGoal(km, x); const base = goldWeeks('', s);
    for (const place of [1, 2, 3]) goldWeeks('2026-12-28', s, place).forEach(({ w, rides }, i) => {
      if (w.recovery || !['basis', 'opbouw', 'specifiek'].includes(w.phase)) return; const at = `${km} km, plek ${place}, week ${w.number}`; const usual = plain(base[i].rides); const gold = plain(rides);
      ok(heavy(gold) >= heavy(usual) * 0.85 - 1, `${at}: ${heavy(gold)} tegen ${heavy(usual)} stevige minuten`); ok(long(gold) >= long(usual) - (km > 30 ? 20 : 10) /* een marathonloper heeft met goud een lichtere derde week */, `${at}: lange loop ${long(gold)} tegen ${long(usual)}`);
    }); }
});
t('Loopvormen: even lang en ongeveer even zwaar, met uitleg in woorden', () => {
  for (const [fn, forms] of Object.entries(RUN_SETS)) for (const form of forms) for (const min of [30, 40, 45, 50, 60, 75, 90]) for (let lvl = 0; lvl <= 3; lvl++) {
    const a = make({ fn, min, lvl }); const b = make({ fn, form, min, lvl }); const at = `${fn} ${form} ${min} ${lvl}`;
    eq(b.minutes, a.minutes, at); ok(b.load <= a.load * 1.06 + 1 && b.load >= a.load * 0.8 - 1, `${at}: ${b.load} tegen ${a.load}`);
    ok(b.blocks.every((x) => x.steps.every((s) => s.m > 0 && s.p > 0)) && !/undefined|NaN|\.\d{3}/.test(b.text + b.name + (b.simple || '')), `${at} ${b.text}`);
    if (fn !== 'runlong' && b.name !== a.name) ok(/Zo loop je hem: /.test(b.text), b.text);
    if (fn === 'run') ok(!b.hard && /^Hardlopen/.test(b.name), 'de widget herkent een rustige loop aan zijn naam');
  }
  eq(Object.keys(RUN_FORMS).sort().join(), 'paal,zon');
  eq(make({ fn: 'runint', form: 'ladder', min: 60, lvl: 3 }).name, 'Intervallen ladder 1-2-3-3-3-3-2-1');
  eq(make({ fn: 'runtempo', form: 'af', min: 45, lvl: 1 }).name, "Tempoloop aflopend 10-8-6");
});
t('Loopvormen: bij een blessure of een korte loop blijft het de gewone training', () => {
  setRideContext({ hurt: true });
  for (const [fn, forms] of Object.entries(RUN_SETS)) for (const form of forms) eq(make({ fn, form, min: 60, lvl: 1 }).name, make({ fn, min: 60, lvl: 1 }).name);
  setRideContext({ hurt: false });
  eq(make({ fn: 'run', form: 'paal', min: 25 }).name, "Hardlopen 25'");
  ok(!/slot/.test(make({ fn: 'runlong', form: 'slot', min: 90, mp: 20 }).name), 'niet samen met wedstrijdtempo');
});
t('Eenvoudige horlogeversie: drie stappen, even lang, en de wissels in woorden', () => {
  const mins = (x) => [...x.matchAll(/^- (?:(\d+)m)?(?:(\d+)s)? /gm)].reduce((n, k) => n + Number(k[1] || 0) + Number(k[2] || 0) / 60, 0);
  for (const [fn, forms] of Object.entries({ ...RUN_SETS, runint: [...RUN_SETS.runint, ''], runstrides: [''] })) for (const form of forms) {
    const x = make({ fn, form, min: 60, lvl: 1 }); if (fn === 'runlong') { eq(x.simple, null); continue; }
    eq((x.simple.match(/^- /gm) || []).length, 3, `${fn} ${form}`); ok(!/^\d+x$/m.test(x.simple), 'geen herhaling'); eq(Math.round(mins(x.simple)), x.minutes, `${fn} ${form}`);
    ok(/Zo loop je hem: /.test(x.simple) && /één blok/.test(x.simple), x.simple);
  }
  eq(make({ fn: 'run', min: 45 }).simple ?? null, null, 'een gewone loop heeft het niet nodig');
});
t('Loopvormen in het schema: wel bij een loper, niet bij een beginner, en niet twee keer achter elkaar', () => {
  const runs = (extra) => season(runGoal(42.2, extra)).map((w) => ({ w, x: generateWeek(w, runGoal(42.2, extra), 1).days.flatMap((d) => d.sessions).filter((y) => /^run/.test(y.spec.fn)).map((y) => y.spec) }));
  const all = runs({ runBase: 'weekly' }); const seen = new Set(all.flatMap(({ x }) => x).map((s) => s.form).filter(Boolean));
  for (const k of ['zon', 'paal', 'slot']) ok(seen.has(k), `${k} komt voor: ${[...seen]}`);
  ok(['trap', 'af', 'ladder', 'kort', 'heuvel'].filter((k) => seen.has(k)).length >= 2, `zware vormen: ${[...seen]}`);
  for (const { w, x } of all) if (w.recovery || ['taper', 'race'].includes(w.phase)) ok(x.every((s) => !s.form), `week ${w.number} blijft gewoon`);
  const easy = all.flatMap(({ x }) => x).filter((s) => s.fn === 'run').map((s) => s.form || ''); ok(easy.every((s, i) => !i || !s || s !== easy[i - 1]), easy.join());
  ok(runs({ runBase: 'new' }).filter(({ w }) => w.idx < 8).every(({ x }) => x.every((s) => !s.form)), 'eerst wennen');
  const bike = { ...varied, runOn: true, runDays: [2], runMin: 40 };
  ok(season(bike).every((w) => generateWeek(w, bike, 1).days.every((d) => d.sessions.every((s) => s.spec.fn !== 'run' || !s.spec.form))), 'een fietser van wie we niet weten of die loopt, loopt gewoon rustig');
});

t('Eenvoudige horlogeversie: één tik, en weer terug', () => {
  const x = watchRun; ok(x.btn, x.text); ok(/^8x$/m.test(x.full) && /20s/.test(x.full), x.full); eq(x.on, true); ok(x.back);
  ok(!/^8x$/m.test(x.simple) && (x.simple.match(/^- /gm) || []).length === 3 && /8 keer/.test(x.simple), x.simple); eq(x.off, false);
});
t('Goud: marathon in kleinere stappen, een late test voor de bergen en een lichter slot in de allerlangste heuvelrit', () => {
  const day = (list) => ({ free: list, kids: list }); const base = { ...DEFAULT_SETTINGS, planStart: '2026-12-28', mids: [], holidays: false, kidsMode: 'never' };
  const bike = { ...base, avail: day([0, 60, 0, 60, 0, 60, 180]), grow: '2026-12-28', rideNow: 120, rideBase: 'regular', fit: [{ from: '2026-12-28', ride: 120, long: 120, week: 260, step: 15, ease: [] }] };
  const of = (s) => season(s).map((w) => ({ w, x: generateWeek(w, s, 1).days.flatMap((d) => d.sessions.map((y) => y.spec)) }));
  try {
    setGold('2026-12-28', 1);
    const run = of({ ...base, eventSport: 'Run', runBase: 'weekly', eventHm: 0, eventKm: 42.2, eventDate: '2027-04-11', avail: day([0, 60, 0, 60, 0, 60, 120]) });
    let top = 0; for (const { w, x } of run) { const m = x.find((y) => y.fn === 'runlong')?.min || 0; if (w.idx > 3 && m > top) ok(m <= top * 1.145, `week ${w.number}: ${top} naar ${m}`); top = Math.max(top, m); }
    eq(top, 150);
    const berg = of({ ...bike, eventName: 'Bergtocht', eventShort: 'B', eventKm: 216, eventHm: 4400, eventDate: '2027-09-05' }); const horn = of({ ...bike, eventKm: 216, eventHm: 4400, eventDate: '2027-09-05' }); ok(horn.some(({ w }) => w.hornTest) && !horn.some(({ w }) => w.climbNext), 'met een Horn-test geen extra FTP-test'); const last = berg.filter(({ w }) => w.ftpTest).pop().w;
    ok(berg.length - 1 - last.idx >= 5 && berg.length - 1 - last.idx <= 8 && berg[last.idx - 1].w.recovery, `test in week ${last.number}`);
    ok(berg[last.idx + 1].x.some((y) => y.duo && y.fn === 'climb' && make(y).minutes === 60), 'de stevige klimtraining schuift dan naar het weekend erna');
    const heuvel = of({ ...bike, eventKm: 240, eventHm: 2700, eventDate: '2027-04-17' }); const dress = make(heuvel.find(({ w }) => w.dress).x.find((y) => y.fn === 'long'));
    ok(dress.blocks.some((b) => b.steps[0].m === 12 && b.steps[0].p === 78), 'slot rustiger');
    ok(heuvel.find(({ w }) => w.ftpTest && w.phase === 'specifiek').x.some((y) => y.fn === 'vo2'), 'naast de test korte blokken boven je grens');
  } finally { setGold(''); }
});

t('Extra: iets meer dan je uren bij een heel lange tocht of een marathon, en altijd over te slaan', () => {
  const f = [0, 60, 0, 60, 0, 60, 180]; const r = [0, 60, 0, 60, 0, 60, 120]; const base = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', holidays: false, kidsMode: 'never', mids: [] };
  const bike = { ...base, avail: { free: f, kids: f }, grow: '2027-01-04', rideNow: 120, rideBase: 'regular', fit: [{ from: '2027-01-04', ride: 120, long: 120, week: 260, step: 15, ease: [] }] };
  const amstel = { ...bike, eventKm: 240, eventHm: 2700, eventDate: '2027-04-24' }; const berg = { ...bike, eventKm: 216, eventHm: 4400, eventDate: '2027-09-12' };
  const run = (km, x = {}) => ({ ...base, avail: { free: r, kids: r }, eventSport: 'Run', eventHm: 0, runBase: 'weekly', eventKm: km, eventDate: '2027-04-18', ...x });
  const look = (s, level = 1) => season(s).map((w) => ({ w, full: generateWeek(w, s, level), base: generateWeek({ ...w, plus: 0, quiet: 0 }, s, level) })); const sum = (p) => slotRides(p).filter((x) => x.fn !== 'event').reduce((n, x) => n + x.min, 0);
  for (const gold of ['', '2026-12-29']) for (const s of [amstel, berg, run(42.2)]) {
    setGold(gold, 1); try {
      const all = look(s); const got = all.filter(({ w }) => w.plus); const room = s.avail.free.reduce((a, b) => a + b, 0); if (s.eventSport === 'Run') ok(got.length >= (gold ? 3 : 5) && got.length <= 7, `loop erbij: ${got.length}`); else ok(gold ? got.length >= 4 && got.length <= 7 : got.length >= 4 && got.length <= (s === amstel ? 6 : 4), `${s.eventKm}: ${got.length}`);
      const easy = all.filter(({ w }) => w.quiet); ok((s.eventSport === 'Run' ? !easy.length && got.every(({ w }) => w.plus <= (all[w.idx - 1]?.w.recovery ? 30 : 40)) : easy.length >= 4) && easy.every(({ w }) => (w.plus || 0) + w.quiet <= 120 && w.total - 1 - w.idx <= 16 && !w.recovery), `rustige minuten: ${easy.map(({ w }) => w.quiet)}`);
      if (s.eventSport !== 'Run') ok(Math.max(...easy.map(({ w }) => w.quiet)) >= 60 && easy[0].w.quiet <= 30 && easy[0].w.quiet >= 15, `groeit: ${easy.map(({ w }) => w.quiet)}`);
      if (s.eventSport === 'Run') ok(got.every((y) => y.full.days.flatMap((d) => d.sessions).filter((z) => z.slot === 'gym' && z.spec.fn === 'gym').length <= 1), 'met een extra loop hooguit één keer kracht'); else ok(got.filter((y) => y.w.dress).every((y) => slotRides(y.full).every((z) => !(z.part > 2))), 'de week van je langste rit is doordeweeks wat lichter');
      for (const { w, full, base: b } of all) {
        ok(sum(b) <= room, `week ${w.number} blijft binnen je uren`); eq(sum(full) - sum(b), (w.plus || 0) + (w.quiet || 0), `week ${w.number}`);
        const calm = slotRides(full).filter((y) => y.plus && !y.steady && y.fn !== 'long'); eq(calm.reduce((n, y) => n + plusOf(y), 0), w.quiet || 0, `rustig, week ${w.number}`);
        for (const y of calm) { ok(['z2', 'run'].includes(y.fn) && y.min <= s.avail.free[y.d], `binnen de tijd van je dag: week ${w.number} ${y.min}`); eq(make(y).minutes, y.min, 'even lang als hij zegt'); eq(noPlus(y)?.min || 0, slotRides(b).find((z) => z.d === y.d)?.min || 0, 'overslaan geeft je gewone week'); }
        ok(slotRides(full).filter((y) => y.fn !== 'event').length <= (s.eventSport === 'Run' ? 5 : 4), `niet te vaak: week ${w.number}`); if (!w.plus) continue;
        ok(!w.recovery && !w.mid && !['taper', 'race'].includes(w.phase), `week ${w.number}`); const x = slotRides(full).filter((y) => y.plus && (y.steady || y.fn === 'long')); eq(x.length, 1); eq(plusOf(x[0]), w.plus); eq(make(x[0]).minutes, x[0].min, 'even lang als hij zegt');
        if (s.eventSport === 'Run') { eq(noPlus(x[0]), null, 'de hele loop vervalt'); eq(slotRides(b).some((y) => y.d === x[0].d), false, 'op een vrije dag'); ok(slotRides(b).find((y) => y.fn === 'runlong').d !== (x[0].d + 6) % 7, 'niet de dag na je lange loop'); }
        else { const { d, ...spec } = x[0]; const was = slotRides(b).find((y) => y.fn === 'long'); eq(noPlus(spec).min, was.min, 'overslaan geeft de gewone lengte'); ok(spec.min <= 360); if (w.dress) ok(got.every((y) => slotRides(y.full).find((z) => z.fn === 'long').min <= spec.min), 'de repetitie is de langste'); }
      }
      ok(look(s, 0.85).every(({ full }) => !slotRides(full).some((x) => x.plus)), 'niet als het even minder gaat'); const hurt = { ...s, injury: { on: true, kind: 'knie' } }; ok(look(hurt).every(({ full }) => !slotRides(full).some((x) => x.plus)), 'niet met een blessure');
    } finally { setGold(''); }
  }
  for (const s of [{ ...bike, eventKm: 150, eventHm: 1500, eventDate: '2027-04-24' }, run(10), run(21.1), { ...amstel, longFit: true }, { ...amstel, noExtra: true }, { ...run(42.2), noExtra: true }, { ...amstel, kidsMode: 'always' }]) ok(season(s).every((w) => !w.plus && !w.quiet), `${s.eventKm} niet`);
  // Een slechte nacht: het extra deel vervalt, en een extra loop helemaal.
  const day = (spec) => ({ sessions: [{ slot: 'ride', spec }] }); const tired = { level: 'oranje', title: '', reasons: ['slecht geslapen'] }; const red = { level: 'rood', title: '', reasons: ['slecht geslapen'] };
  eq(adapt(day({ fn: 'run', min: 35, plus: 35 }), tired).ride, null); eq(otherWay(day({ fn: 'run', min: 35, plus: 35 }), red, adapt(day({ fn: 'run', min: 35, plus: 35 }), red)), null); const l = adapt(day({ fn: 'long', min: 240, plus: 30, phase: 'specifiek' }), tired).ride; eq(l.min, 125); ok(!l.plus);
  // Zelf een andere lengte gekozen: dan is het geen extra meer.
  eq([plusOf({ fn: 'long', min: 300, plus: 30 }), plusOf({ fn: 'long', min: 300, plus: 30, len: 280 }), plusOf({ fn: 'z2', min: 120, plus: 30 }), plusOf({ fn: 'long', min: 300 })].join(), '30,0,0,0');
});
t('Marathon: lopen eerst, fietsen tweede', () => {
  for (const km of [42.2, 21.1, 10]) for (const kidsMode of ['never', 'always']) {
    for (const p of runPlans(runGoal(km, { kidsMode }))) {
      const s = slotRides(p); const runs = s.filter((x) => /^run/.test(x.fn)); const bikes = s.filter((x) => ['z2', 'recovery'].includes(x.fn));
      if (p.week.phase === 'race') { eq(s.filter((x) => x.fn === 'event').length, 1); eq(s.find((x) => x.fn === 'event').sport, 'Run'); continue; }
      ok(runs.length === 3 && bikes.length === 1, `week ${p.week.number}: ${s.map((x) => x.fn)}`);
      eq(runs.length + bikes.length, s.length, 'onbekende training');
      eq(runs.filter((x) => x.fn === 'runlong').length, 1, 'lange duurloop');
    }
  }
});

t('Marathon: lange duurloop groeit rustig en piekt drie weken ervoor', () => {
  for (const [km, cap] of [[42.2, 165], [21.1, 110], [10, 85]]) for (const planStart of ['2026-08-03', '2026-12-28', '2027-02-08']) {
    const s2 = runGoal(km, { planStart }); const ps = runPlans(s2).filter((p) => p.week.phase !== 'race');
    const L = ps.map((p) => slotRides(p).find((x) => x.fn === 'runlong').min);
    const peak = L.length - 3; // L zonder eventweek: taper, week ervoor, piek
    ok(Math.max(...L) <= cap, 'te lang'); eq(L[peak], Math.max(...L), `piek ${km} ${planStart} ${L}`);
    ok(L[peak + 1] < L[peak] && L[peak + 2] < L[peak + 1], `aflopen ${L}`);
    let best = L[0];
    for (let i = 1; i <= peak; i++) { ok(L[i] - best <= 25, `sprong ${L}`); best = Math.max(best, L[i]); }
  }
  eq(Math.max(...runPlans(runGoal(42.2)).flatMap((p) => slotRides(p)).filter((x) => x.fn === 'runlong').map((x) => x.min)), 160);
});

t('Conditie: wat je al kunt, uit je activiteiten', () => {
  const D = '2026-12-23'; const a = (date, min, sport = 'Run') => ({ date, sport, min });
  const easy = ['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-20'].map((d) => a(d, 40));
  eq(JSON.stringify(fitFrom([], D)), '{"run":0,"ride":0}');
  eq(fitFrom([...easy, a('2026-12-06', 120)], D).run, 100, 'recent en regelmatig');
  eq(fitFrom([...easy, a('2026-10-10', 120)], D).run, 85, 'langer geleden');
  eq(fitFrom([a('2026-12-06', 120)], D).run, 70, 'één losse loop');
  eq(fitFrom([a('2026-10-10', 120)], D).run, 0, 'al weken niets');
  eq(fitFrom([...easy, a('2026-12-06', 300, 'Ride')], D).ride, 180, 'ritten apart');
  eq([startLevel(0, 300), startLevel(20, 300), startLevel(45, 300), startLevel(90, 300)].join(), '1,1,1.05,1.15');
});

t('Conditie: al goed zijn maakt geen enkele week langer, wel gerichter, en blijft binnen je uren', () => {
  const cases = [...[42.2, 21.1, 10].flatMap((km) => ['2027-01-17', '2027-04-11'].map((eventDate) => runGoal(km, { eventDate }))),
    ...[100, 216].map((eventKm) => ({ ...S, mids: [], eventKm })), { ...S, eventKm: 100, mids: [{ name: 'Tocht', date: '2027-05-23', km: 100 }] }];
  const mins = (p) => slotRides(p).filter((x) => x.fn !== 'event').map((x) => x.min || 0);
  for (const base of cases) for (const kidsMode of ['never', 'always']) for (const level of [1, 1.15]) {
    const s1 = { ...base, kidsMode }; const s2 = { ...s1, fit: [{ from: s1.planStart, run: 150, ride: 400 }] };
    const a = zonderExtra(s1).map((w) => generateWeek(w, s1, level)); const b = zonderExtra(s2).map((w) => generateWeek(w, s2, level));
    let harder = 0;
    b.forEach((p, i) => {
      const sum = (x) => mins(x).reduce((n, m) => n + m, 0); const name = `${base.eventKm} week ${p.week.number}`;
      ok(goalReady(s2, p.week), 'klaar voor het doel');
      if (!p.week.toMid && !p.week.mid) ok(Math.max(0, ...mins(p)) <= Math.max(0, ...mins(a[i])), `${name}: langer`);
      if (p.week.phase === 'race' || p.week.mid) return;
      const room = p.days.reduce((n, d) => n + d.avail, 0);
      ok(sum(p) <= room, `${name}: ${sum(p)} van ${room}`);
      for (const x of slotRides(p)) if (x.fn === 'long' || x.fn === 'runlong') ok(x.min <= Math.max(60, p.days[x.d].avail), `${name}: lange training ${x.min}`);
      harder += slotRides(p).some((x, k) => x.lvl > (slotRides(a[i])[k]?.lvl ?? 9)) ? 1 : 0;
      for (const x of slotRides(p)) ok(make(x).minutes > 0, x.fn);
    });
    ok(harder > 0, 'intervallen zwaarder');
  }
});

t('Net iets meer sport geeft nooit kortere lange ritten, en goud nooit een kortere rit vlak voor je tocht', () => {
  const f = [0, 60, 0, 60, 0, 60, 180]; const plan = (km, hm, date, sport) => ({ ...DEFAULT_SETTINGS, eventKm: km, eventHm: hm, eventDate: date, planStart: '2027-01-04', grow: '2027-01-04', holidays: false, kidsMode: 'never', mids: [], avail: { free: f, kids: f }, fit: [{ from: '2027-01-04', ride: 150, long: 180, rideBest: 180, week: sport, sport, rideWeek: 300, steady: 8, rideSteady: 8, step: 15, ease: [] }] });
  const far = (s) => season(s).map((w) => slotRides(generateWeek(w, s, 1)).find((x) => x.fn === 'long')?.min || 0);
  for (const date of ['2027-04-25', '2027-06-20']) { const a = far(plan(216, 4400, date, 359)); const b = far(plan(216, 4400, date, 360)); ok(b.every((m, i) => m >= a[i] - 5), `${date}: ${a} tegen ${b}`); }
  for (const [km, hm] of [[240, 2600], [150, 1500], [216, 4400]]) for (const date of ['2027-02-28', '2027-05-02']) {
    const s = plan(km, hm, date, 330); const plainRide = far(s).at(-3); setGold('2026-12-29', 1); try { ok(far(s).at(-3) >= plainRide, `${km} km, ${date}: goud ${far(s).at(-3)} tegen ${plainRide}`); } finally { setGold(''); }
  }
});
t('Beste start: alleen een seintje als je later begint, en fitter zijn schuift de datum op', () => {
  const s = (x) => ({ ...DEFAULT_SETTINGS, eventKm: 240, eventHm: 2600, eventDate: '2027-04-17', planStart: '2027-01-04', mids: [], ...x }); const fit = (x) => ({ grow: '2027-01-04', fit: [{ from: '2027-01-04', step: 15, ease: [], ...x }] });
  const kitz = bestStart(s({ eventKm: 216, eventHm: 4400, eventDate: '2027-09-05' })); eq([kitz.date, kitz.weeks, kitz.late].join(), '2027-03-22,24,false');
  const plainStart = bestStart(s({})); ok(plainStart.late && !plainStart.data, JSON.stringify(plainStart));
  const strong = bestStart(s(fit({ ride: 200, week: 480, sport: 480, rideWeek: 480, rideSteady: 8 }))); const able = bestStart(s(fit({ ride: 330, week: 480, sport: 480, rideWeek: 480, rideSteady: 8 }))); const light = bestStart(s(fit({ ride: 40, week: 60, sport: 60, rideWeek: 60 })));
  ok(strong.data && light.date < plainStart.date && plainStart.date < strong.date && strong.date < able.date && !able.late, [light, plainStart, strong, able].map((x) => x.date).join());
  const run = (km, runBase) => bestStart(s({ eventSport: 'Run', eventKm: km, eventHm: 0, runBase })).weeks; eq([run(10, 'weekly'), run(10, 'new'), run(21.1, 'weekly'), run(42.2, 'weekly'), run(42.2, 'new')].join(), '16,22,17,24,40');
  eq(bestStart(s({ eventKm: 40 })), null); eq(bestStart(s({ eventDate: '' })), null);
});
t('Een kort fietsplan begint met de test en houdt je langste rit dicht bij je tocht', () => {
  const f = [0, 60, 0, 60, 0, 60, 180]; const s = (date) => ({ ...DEFAULT_SETTINGS, eventKm: 150, eventHm: 1500, eventDate: date, planStart: '2027-01-04', grow: '2027-01-04', holidays: false, kidsMode: 'never', mids: [], avail: { free: f, kids: f }, fit: [{ from: '2027-01-04', ride: 150, long: 180, rideBest: 180, week: 330, sport: 330, rideWeek: 300, steady: 8, rideSteady: 8, step: 15, ease: [] }] });
  for (const date of ['2027-02-21', '2027-02-28']) { const ws = season(s(date)); ok(ws[0].ftpTest && !ws.some((w) => w.ftpTry), date); }
  const ws = season(s('2027-02-07')); eq(ws.find((w) => w.dress)?.idx, ws.length - 3, 'vijf weken: de generale is twee weken voor je tocht');
});
t('Uren: geen enkele week gaat over je opgegeven tijd, met een langere rit voor als het kan', () => {
  const goals = [{ ...S }, { ...S, mids: [] }, { ...S, mids: [], runOn: true, runDays: [3] }, { ...S, mids: [{ name: 'Halve', date: '2027-05-23', km: 21.1, sport: 'Run' }] }, runGoal(42.2), runGoal(21.1), runGoal(42.2, { mids: [{ name: 'Tocht', date: '2027-03-21', km: 100 }] })];
  let more = 0;
  for (const g of goals) for (const kidsMode of ['never', 'always']) for (const free of [[0, 60, 0, 60, 0, 75, 150], [60, 60, 60, 60, 60, 60, 120], [0, 0, 60, 0, 0, 0, 90]]) for (const level of [0.75, 1, 1.15]) {
    const s2 = { ...g, kidsMode, avail: { ...g.avail, free } };
    for (const w of zonderExtra(s2)) {
      if (w.phase === 'race' || w.mid || w.after) continue;
      const p = generateWeek(w, s2, level); const r = slotRides(p); const room = p.days.reduce((n, d) => n + d.avail, 0);
      const extra = r.filter((x) => p.days[x.d].avail < 30).reduce((n, x) => n + x.min, 0);
      const sum = r.reduce((n, x) => n + (x.min || 0), 0);
      ok(sum <= room + extra, `${g.eventShort} week ${w.number} (${w.phase}): ${sum} van ${room}`);
      ok(r.every((x) => x.min > 0 && x.min % 5 === 0), `${w.number}: ${r.map((x) => x.fn + x.min)}`);
      for (const x of r) if (x.more) { more++; ok(x.more >= x.min + 15 && x.more <= x.min + 90 && x.more <= 360, `${x.min} ${x.more}`); }
    }
  }
  ok(more > 0, 'langer aangeboden');
});

t('Uren: zonder koppeling past je eerste week bij hoeveel je nu sport', () => {
  const base = { ...S, mids: [], grow: '2026-01-01', fit: [], gymMode: 'none', avail: { free: [0, 90, 60, 90, 0, 150, 210], kids: [0, 75, 60, 75, 0, 90, 120] } };
  for (const [rideBase, rideNow, most] of [['starter', 45, 200], ['regular', 90, 330]]) {
    const s2 = { ...base, rideBase, rideNow }; const mins = season(s2).filter((w) => ['basis', 'opbouw', 'specifiek'].includes(w.phase)).map((w) => ({ w, min: slotRides(generateWeek(w, s2, 1)).reduce((n, x) => n + (x.min || 0), 0) }));
    ok(mins[0].min <= most, `${rideBase}: week 1 is ${mins[0].min}`);
    let top = mins[0].min;
    for (const { w, min } of mins) { if (w.recovery) { ok(min < top, `${rideBase} herstelweek ${w.number}: ${min} na ${top}`); continue; } ok(min <= top + 90, `${rideBase} week ${w.number}: van ${top} naar ${min}`); top = Math.max(top, min); }
  }
});

t('Uren: de lange rit langer maken en weer terug', () => {
  ok(/Heb je meer tijd.*maak er dan \d.* van\./.test(longRes.offer), longRes.offer); ok(/maak er dan \d.* van\./.test(longRes.one), longRes.one); ok(longRes.longer.min > longRes.start.min && longRes.longer.min === longRes.start.more, 'langer');
  ok(/Terug naar/.test(longRes.undo), longRes.undo); eq([longRes.back.min, longRes.back.more].join(), [longRes.start.min, longRes.start.more].join()); eq(longRes.hurt, false, 'niet bij een blessure');
});

t('Koppelen: per dienst de juiste stappen en de pagina bij intervals.icu', () => {
  eq(connRes.keys.length, 10); ok(connRes.keys.every((k) => k === 'strava' || (connRes[k].steps >= 3 && connRes[k].href === 'https://intervals.icu/settings/connections')), JSON.stringify(connRes));
  ok(/gezondheid.*Geplande/.test(connRes.garmin.text) && !/gezondheid/.test(connRes.wahoo.text) && !connRes.strava.href && /Liever niet/.test(connRes.strava.text), 'stappen');
  ok(/nog geen ritten/.test(connRes.garmin.text), 'melding'); ok(!/Geplande/.test(connRes.other), 'andere app: geen trainingen versturen');
});

t('Conditie: kun je de afstand nog niet, dan blijft het schema gelijk', () => {
  for (const base of [runGoal(42.2), { ...S, mids: [] }]) {
    const s2 = { ...base, fit: [{ from: base.planStart, run: 100, ride: 200 }] };
    eq(JSON.stringify(runPlans(s2).map(slotRides)), JSON.stringify(runPlans(base).map(slotRides)));
  }
});

t('Conditie: weekvolume, gewone duur en regelmaat', () => {
  const D = '2026-12-23'; const run = (n, min) => Array.from({ length: n }, (_, i) => ({ date: addDays(D, -i * 2), sport: 'Run', min }));
  const v = volumeFrom([...run(12, 60), { date: D, sport: 'Ride', min: 10 }], D);
  eq([v.runWeek, v.runTyp, v.rideTyp].join(), '180,60,0'); ok(v.week > v.runWeek, `${v.week}`); eq(v.steady, 3, 'regelmaat');
  eq(volumeFrom([...run(8, 45), { date: D, sport: 'Run', min: 180 }], D).runTyp, 45, 'één lange loop telt niet dubbel');
  eq(JSON.stringify(volumeFrom(run(3, 60), D)), '{"runWeek":0,"rideWeek":0,"week":0,"runTyp":0,"rideTyp":0,"steady":1,"rideSteady":0}', 'te weinig om iets te zeggen');
});

t('Conditie: dezelfde acht uur is per persoon anders', () => {
  const eight = { free: [0, 75, 0, 75, 0, 120, 210], kids: [0, 60, 0, 75, 0, 60, 120] };
  for (const bikeMode of ['none', 'auto']) {
    const base = runGoal(42.2, { avail: eight, bikeMode });
    const week = (fit) => runPlans({ ...base, fit: fit ? [{ from: base.planStart, ride: 0, rideTyp: 0, ...fit }] : [] });
    const sum = (p) => slotRides(p).filter((x) => x.fn !== 'event').reduce((n, x) => n + (x.min || 0), 0);
    const low = week({ run: 40, runWeek: 50, week: 50, runTyp: 30 }); const mid = week(null); const high = week({ run: 100, runWeek: 260, week: 260, runTyp: 65, steady: 8 });
    ok(sum(low[0]) < sum(mid[0]) && sum(mid[0]) < sum(high[0]), `${bikeMode} week 1: ${[low, mid, high].map((x) => sum(x[0]))}`);
    ok(sum(high[0]) <= 260 * 1.3, `${bikeMode}: ${sum(high[0])}`);
    for (const ps of [low, mid, high]) {
      const L = ps.map((p) => slotRides(p).find((x) => x.fn === 'runlong')?.min || 0);
      ok([160, 165].includes(Math.max(...L)), `de lange duurloop haalt zijn piek: ${L}`); // in een kort plan soms vijf minuten minder, om gelijkmatiger te groeien
      for (const p of ps) {
        const room = p.days.reduce((n, d) => n + d.avail, 0); ok(sum(p) <= room, `${sum(p)} van ${room}`);
        for (const x of slotRides(p)) if (x.fn !== 'event') ok(x.min >= 20 && make(x).minutes > 0, `${x.fn} ${x.min}`);
      }
    }
  }
  // Zonder fietsen blijft de vierde dag niet meer leeg.
  const four = runPlans(runGoal(42.2, { avail: eight, bikeMode: 'none' })).filter((p) => p.week.phase === 'specifiek' && !p.week.recovery);
  ok(four.length && four.every((p) => slotRides(p).length === 4), four.map((p) => slotRides(p).length).join());
});

t('Conditie: al een halve marathon gelopen', () => {
  const long = (extra) => runPlans(runGoal(42.2, extra)).map((p) => slotRides(p).find((x) => x.fn === 'runlong')?.min || 0);
  const fit = (runWeek) => [{ from: '2026-12-28', run: 40, ride: 0, runWeek, week: runWeek }];
  eq(long({ runBase: 'weekly' })[0], 60); eq([5, 10, 15, 21, 30].map((runKm) => long({ runBase: 'weekly', runKm })[0]).join(), '40,60,75,90,105', 'zelf gekozen');
  for (const runKm of [15, 21, 30]) ok([160, 165].includes(Math.max(...long({ runBase: 'weekly', runKm }))), 'de piek blijft gelijk');
  eq(long({ runBase: 'some', runKm: 21 })[0], 60, 'af en toe: hooguit een uur'); eq(long({ runBase: 'new', runKm: 21 })[0], long({ runBase: 'new' })[0], 'loopt nu niet');
  const met = (min, x) => long({ fit: fit(min), ran: { km: 21.3 }, ...x })[0];
  eq(met(100, { runBase: 'some' }), 60, 'ooit een halve, maar nu hooguit 47 min: niet meteen anderhalf uur'); eq(long({ runBase: 'some', ran: { km: 21.3 }, fit: [{ ...fit(100)[0], run: 80, runBest: 95 }] })[0], 90, 'gegevens gaan voor een oud antwoord'); eq(met(100, { runBase: 'some', runOwn: true }) < 60, true, 'zelf lager gezet');
  eq(met(40, { runBase: 'weekly' }), 60); eq(met(40, { runBase: 'weekly', runOwn: true }), 90, 'zelf hoger gezet');
  eq([4, 5, 9.4, 9.8, 14.9, 20.9, 25, 42.2].map(kmStep).join(), '0,5,5,10,15,21,21,30', 'uit je activiteiten');
  eq(long({ runBase: 'weekly', runKm: 10, ran: { km: 21.3 }, fit: fit(100) })[0], 60, 'je eigen keuze gaat voor');
  eq(long({ runBase: 'some', ran: { km: 21.3 }, fit: fit(100) })[0], 60, 'je langste loop van nu gaat voor');
  const grow = long({ runBase: 'weekly', ran: { km: 21.3 }, fit: [{ ...fit(100)[0], runBest: 45 }] }).filter((m) => m > 0);
  ok(grow[0] <= 57 && grow.every((m, i) => m <= 45 + 12 * (i + 1) + 5), `nooit een sprong: ${grow}`); ok(Math.max(...grow) >= 155, `en de piek blijft haalbaar: ${grow}`);
  eq(long({ runBase: 'weekly', ran: { km: 21.3 } })[0], 90, 'ingevuld uit je activiteiten'); eq(long({ ran: { km: 21.3 } })[0], 60, 'nu niet bekend'); eq(long({ runBase: 'weekly', runKm: 21, fit: fit(40) })[0], 60, 'uit vorm');
  eq(long({ runBase: 'weekly', ran: { km: 12 }, fit: fit(100) })[0], 60);
  eq(ranRes.km, 21.3, 'verder terug gevonden'); ok(/21,3 km/.test(ranRes.text), ranRes.text); ok(!/langste loop komt[^:]*: [3-9]u/.test(ranRes.text), 'een lange rit is geen lange loop'); eq(ranRes.asked, 1, 'één keer per maand');
});

t('Conditie: je verste tocht telt mee', () => {
  // Zelfde doel en uren: wie vorig jaar 150 km reed, begint met langere ritten dan wie 65 km reed.
  const longs = (km, week = 240) => { const s = { ...S, mids: [], eventKm: 150, fit: [{ from: S.planStart, run: 0, ride: 90, week }], rode: km ? { km } : null };
    return season(s).filter((w) => w.phase !== 'race' && !w.after).map((w) => slotRides(generateWeek(w, s, 1)).find((x) => x.fn === 'long')?.min || 0); };
  const sum = (a) => a.reduce((n, x) => n + x, 0); const none = longs(0); const d65 = longs(65); const d150 = longs(150);
  eq(d65.join(), none.join(), '65 km op 150: gewoon opbouwen'); ok(sum(d150) > sum(d65), `${sum(d150)} ${sum(d65)}`);
  d150.forEach((m, i) => ok(m >= d65[i], `week ${i + 1}`)); eq(Math.max(...d150), Math.max(...d65), 'de langste rit blijft gelijk');
  eq(longs(150, 0).join(), longs(0, 0).join(), 'nu niets bekend: telt niet');
  // Drie jaar terug, met minder gewicht voor oudere jaren.
  const D = '2026-12-23'; const f = (...a) => { const r = furthest(a.map(([n, km]) => ({ date: addDays(D, -n), km })), D); return `${r.km} ${r.real} ${r.years}`; };
  eq(f(), '0 0 0'); eq(f([100, 65], [500, 150]), '112.5 150 1', 'vorig jaar: driekwart'); eq(f([900, 150]), '75 150 1', 'twee jaar terug: de helft');
  eq(f([100, 100], [900, 160]), '100 100 2', 'recent gaat voor'); eq(f([250, 150], [615, 150], [980, 150]), '150 150 3', 'elk jaar'); eq(f([1200, 200]), '0 0 0', 'te lang geleden');
  const share = (o, km = 216) => Math.round(rodeShare({ ...S, fit: [{ from: S.planStart, ride: 90, rideWeek: 240, week: 240 }], ...o }, {}, km) * 100);
  eq(share({ rode: { km: 150, years: 1 } }), 69); eq(share({ rode: { km: 150, years: 3 } }), 83, 'elk jaar telt zwaarder'); eq(share({ rode: { km: 75, years: 1 } }), 35);
  eq(share({ rode: { km: 75 }, rideKm: 200 }), 93, 'je eigen keuze gaat voor'); eq(share({ rode: { km: 150 }, fit: [{ from: S.planStart, ride: 60, rideWeek: 80, week: 300 }] }), 0, 'fietst nu weinig');
  eq(share({ fit: [], rideKm: 150 }), 69, 'zonder gegevens zelf ingevuld');
  eq([40, 65, 96, 143, 150, 260].map(rideStep).join(), '0,50,100,150,150,250');
});

// Meegroeien: je lange rit volgt wat je echt deed.
const growS = (x) => ({ ...DEFAULT_SETTINGS, eventName: 'T', eventShort: 'T', eventDate: '2027-04-17', eventKm: 240, eventHm: 2715, planStart: '2026-12-28', mids: [], holidays: false, grow: '2026-12-28', avail: { kids: [0, 60, 0, 60, 0, 60, 90], free: [0, 60, 0, 60, 0, 75, 150] }, ...x });
const growFit = (x) => [{ from: '2026-12-28', run: 0, ride: 45, rideWeek: 70, week: 70, rideSteady: 3, long: 45, step: 30, ease: [], ...x }];
const growLongs = (s) => season(s).filter((w) => ['basis', 'opbouw', 'specifiek'].includes(w.phase)).map((w) => ({ w, m: generateWeek(w, s, 1).days.flatMap((d) => d.sessions).find((x) => x.spec.fn === 'long')?.spec.min || 0 }));
t('Meegroeien: een kwartier per week, om de week een halfuur, en nooit meer', () => {
  const build = (s) => growLongs(s).filter(({ w }) => !w.recovery).map((x) => x.m);
  const own = build(growS({ rideBase: 'starter', rideNow: 45 })); eq(own.join(), '60,75,90,105,120,135,150,165,180,195,210', 'zonder ritten in je account geen oprek');
  const real = build(growS({ fit: growFit() })); eq(real[0], 60); ok(Math.max(...real) >= 260 && Math.max(...real) <= 285, real.join()); real.slice(1).forEach((m, i) => ok(m - real[i] <= 30, `${real[i]} naar ${m}`));
  eq(longGrown(growS({ grow: '' }), season(growS({}))[0]), Infinity, 'een lopend schema blijft zoals het was');
  // De uren die je opgaf zijn het maximum, hoe goed het ook gaat.
  for (const x of [{ fit: growFit() }, { fit: growFit({ ride: 200, rideWeek: 480, rideSteady: 8, long: 300 }) }, { rideBase: 'strong', rideNow: 240 }]) {
    const s = growS({ gymMode: 'none', kidsMode: 'never', ...x });
    for (const { w } of growLongs(s)) { const n = generateWeek({ ...w, plus: 0, quiet: 0 }, s, 1).days.flatMap((d) => d.sessions).reduce((sum, q) => sum + (q.spec.min || 0), 0); ok(n <= 360, `week ${w.number}: ${n} minuten bij 360 opgegeven`); }
  }
  // Een pauze: eerst lager, dan weer op.
  const back = growLongs(growS({ fit: growFit({ from: '2027-01-11', ride: 160, rideWeek: 240, long: 180, step: 0, ease: [0.75, 0.9] }) })).filter(({ w }) => w.start >= '2027-01-11' && !w.recovery).map((x) => x.m);
  ok(back[0] <= 135 && back[1] > back[0], back.join());
  eq([easeAfter(9).length, easeAfter(12).length, easeAfter(30).length].join(), '0,2,3');
});
t('Meegroeien: wat je activiteiten zeggen over je langste rit en een pauze', () => {
  const T = '2027-02-01'; const a = (n, min, sport = 'Ride') => ({ date: addDays(T, -n), sport, min }); const far = (l, o) => JSON.stringify(longFrom(l, T, o));
  const wk = (list) => [...Array(8).keys()].flatMap((w) => [a(w * 7 + 1, list[w] || 90), a(w * 7 + 4, 60)]);
  eq(far(wk([120, 120])), '{"long":120,"step":30,"ease":[]}'); eq(far(wk([150, 120])), '{"long":150,"step":15,"ease":[]}', 'net een halfuur erbij: nu een gewone stap');
  eq(far(wk([120, 120]), { good: false }), '{"long":120,"step":0,"ease":[]}', 'zwaar of moe: niet groeien');
  eq(far(wk([120, 120]), { planned: 150 }), '{"long":150,"step":15,"ease":[]}', 'de rit van deze week telt vast mee');
  eq(far([]), '{"long":0,"step":30,"ease":[]}', 'niets bekend');
  eq(far([a(16, 150), a(20, 60), a(24, 90)]), '{"long":150,"step":0,"ease":[0.75,0.9]}', 'nog in de pauze');
  eq(JSON.parse(far([a(2, 45), a(16, 150), a(20, 60)])).ease.join(), '0.9', 'net terug');
  eq(JSON.parse(far([a(2, 40, 'Run'), a(6, 40, 'Run'), a(12, 40, 'Run'), a(16, 150)])).ease.length, 0, 'doorgesport met lopen is geen pauze');
});
t('Net terug na een pauze: eerst een of twee rustige weken, ook als je wel bleef fietsen, en een test schuift op', () => {
  const T = '2027-03-01'; const ran = (...n) => runEaseFrom(n.map((k) => addDays(T, -k)), T).join();
  eq(ran(1, 4, 8), '', 'gewoon gelopen'); eq(ran(12, 15), '0.75,0.9', 'twaalf dagen niet'); eq(ran(24, 27), '0.6,0.65,0.8', 'ruim drie weken niet'); eq(ran(2, 26), '0.65,0.8', 'een week terug'); eq(ran(), '', 'nooit gelopen');
  const f = [0, 60, 0, 60, 0, 60, 180]; const base = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', grow: '2027-01-04', holidays: false, kidsMode: 'never', mids: [], gold: '2027-01-04', avail: { free: f, kids: f } };
  const look = (s) => season(s).map((w) => ({ w, x: generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((y) => y.slot === 'ride') }));
  const HARD = /runtempo|runint|runmp|runstrides|runtest|hiit|vo2|threshold|sweetspot|climb|ramptest|horn|^test|ftp/; const hard = (l) => l.x.filter((y) => HARD.test(y.spec.fn)).length;
  for (const run of [true, false]) {
    const s0 = { ...base, ...(run ? { eventSport: 'Run', eventDate: '2027-06-27', eventKm: 21.1, eventHm: '', runBase: 'weekly', ran: { km: 21.3 } } : { eventSport: 'Ride', eventDate: '2027-06-27', eventKm: 150, eventHm: 1500, rideNow: 150, rideBase: 'regular' }) };
    const one = { from: '2027-01-04', run: 70, runBest: 80, runWeek: 150, runTyp: 45, ride: 150, long: 150, week: 300, step: 15, ease: [] };
    const plain = { ...s0, fit: [one] }; const was = look(plain); const at = was.find((l) => l.w.idx > 3 && l.w.ftpTest).w; // de rustige week valt precies in de testweek
    const s = { ...s0, fit: [one, { ...one, from: at.start, step: 0, ...(run ? { runEase: [0.75, 0.9] } : { ease: [0.75, 0.9] }) }] }; const now = look(s); const k = at.idx;
    ok(hard(was[k]) > 0 && hard(now[k]) === 0, `${run}: week ${k} ${JSON.stringify(now[k].x.map((y) => y.spec.fn))}`); ok(now[k].w.back && !now[k].w.ftpTest && !now[k + 1].w.back, 'alleen de eerste week');
    ok(now.slice(k + 1, k + 5).some((l) => l.w.ftpTest), 'de test schuift op'); ok(hard(now[k + 1]) > 0, 'daarna weer gewoon');
    const top = (l) => Math.max(...l.x.map((y) => y.spec.min || 0)); ok(top(now[k]) < top(was[k]), `${top(now[k])} niet korter dan ${top(was[k])}`);
    const kinds = (list) => list.slice(0, k).map((l) => l.x.map((y) => y.spec.fn).join(' ')).join(' | '); eq(kinds(now), kinds(was), 'ervoor verandert er geen training');
  }
  // Drie weken of langer niet gelopen, midden in de laatste fase voor een marathon: eerst lopen en wandelen, geen tempo in de lange loop.
  const one = { from: '2027-01-04', run: 100, runBest: 120, runWeek: 200, runTyp: 45, ride: 60, long: 60, week: 260, step: 15, ease: [] };
  const m0 = { ...base, eventSport: 'Run', eventDate: '2027-06-27', eventKm: 42.2, eventHm: '', runBase: 'weekly', ran: { km: 21.3 }, avail: { free: [0, 60, 0, 60, 0, 60, 120], kids: [0, 60, 0, 60, 0, 60, 120] } };
  const at = season({ ...m0, fit: [one] }).findIndex((w, i, l) => w.phase === 'specifiek' && !w.recovery && !l[i + 1].recovery);
  const s = { ...m0, fit: [one, { ...one, from: season({ ...m0, fit: [one] })[at].start, runEase: [0.6, 0.65, 0.8] }] }; const now = look(s).slice(at, at + 3); const runs = (l) => l.x.filter((y) => /^run/.test(y.spec.fn)); const long = now.map((l) => l.x.find((y) => y.spec.fn === 'runlong').spec);
  ok(runs(now[0]).length > 1 && runs(now[0]).every((y) => y.spec.walk && y.spec.min <= 60), JSON.stringify(runs(now[0]))); ok(runs(now[1]).every((y) => !y.spec.walk) && !hard(now[1]) && now[1].w.back, 'tweede week: gewoon lopen, nog rustig');
  ok(long[0].min <= 60 && long[1].min <= 80 && long[2].min <= 100 && long[0].min <= long[1].min, long.map((x) => x.min).join()); ok(!long[0].mp && !long[1].mp, 'nog geen tempo in de lange loop');
});
t('Meegroeien: zwaarte, herstel van je niveau, sporturen en een krap doel', () => {
  const s = growS({ fit: growFit({ rideWeek: 240, sport: 240 }) }); const w = season(s)[0];
  eq([lvlCap(s, w, []), lvlCap(s, w, [], 4), lvlCap(s, w, [{ lvl: 1, ok: true }]), lvlCap(s, w, [{ lvl: 2, ok: false }]), lvlCap({ ...s, grow: '' }, w, [])].join(), '1,3,2,1,3');
  const up = (x) => reviewWeek({ plannedLoad: 300, doneLoad: 300, level: 0.75, ...x }).newLevel;
  eq(up(), 0.75, 'vaste opbouw: zoals het was'); eq(up({ back: true }), 0.85); eq(up({ back: true, level: 0.95 }), 1); eq(up({ back: true, level: 1.05 }), 1.05); eq(up({ back: true, doneLoad: 200 }), 0.75);
  // Lopen en gym tellen mee, maar ervaren op de fiets word je er niet van.
  const at = (x, o) => rideTier(growS({ fit: growFit({ rideWeek: 60, ...x }), ...o }), {});
  eq([at({ sport: 60 }), at({ sport: 300 }), at({ sport: 400, rideSteady: 2 }), at({ sport: 400, rideSteady: 7 }), at({ sport: 300 }, { grow: '' })].join(), 'starter,regular,regular,strong,starter');
  const tight = reach(growS({ rideBase: 'starter', rideNow: 45 })); ok(!tight.ok && tight.best === 210 && tight.km >= 150 && tight.km < 240, JSON.stringify(tight));
  ok(reach(growS({ fit: growFit() })).ok); eq(reach(growS({ grow: '' })), null); eq(reach(growS({ eventSport: 'Run', eventKm: 42.2 })), null);
});
// De wizard met een koppeling: ingevuld uit je ritten, of de knop voor oude ritten.
const fitStep = (acts) => inApp({ notes: [], acts, extra: { setup: { step: 2 } }, settings: { grow: '2020-01-06' }, act: async ({ doc, w }) => {
  const tick = () => new Promise((r) => { setTimeout(r, 120); }); await tick();
  if (!doc().getElementById('wizard')) { [...doc().querySelectorAll('button')].find((b) => /^Maak je plan af/.test(b.textContent)).click(); await tick(); }
  const z = () => doc().getElementById('wizard'); const go = () => [...z().querySelectorAll('.wiz-nav button')].pop();
  const title = z().querySelector('h2').textContent; const text = z().querySelector('.wiz-body').textContent; const link = z().querySelector('.old-rides a')?.href; const on = z().querySelectorAll('.wiz-body [aria-checked=true]').length;
  go().click(); await tick(); return { title, text, link, on, next: z().querySelector('h2').textContent, toast: !!z().querySelector('.toast, .miss-t'), fit: w.kbm.state.settings.fit?.slice(-1)[0] };
} });
const act = (n, min, type = 'Ride') => ({ id: `f${n}${type}`, type, start_date_local: `${addDays(localToday(), -n)}T10:00:00`, moving_time: min * 60, distance: min * 400 });
const fitFull = await fitStep([...Array(10).keys()].flatMap((i) => [act(i * 7 + 1, 150), act(i * 7 + 3, 60), act(i * 7 + 4, 45, 'WeightTraining'), act(i * 7 + 5, 200, 'Walk')]));
const fitEmpty = await fitStep([act(2, 60)]);
t('wizard: gekoppeld staat je conditie er al, en met te weinig ritten helpt Bergop ze ophalen', () => {
  eq(fitFull.title, 'Hoe fit ben je nu?'); ok(/Sporten per week, nu4u15/.test(fitFull.text), fitFull.text); ok(/2u30/.test(fitFull.text)); eq(fitFull.fit.sport, 255, 'gym telt mee, wandelen niet'); eq(fitFull.next, 'Je week'); ok(!fitFull.link);
  ok(/Haal je oude ritten op/.test(fitEmpty.text) && /intervals\.icu\/settings\/connections/.test(fitEmpty.link), fitEmpty.link); eq(fitEmpty.next, 'Hoe fit ben je nu?', 'eerst antwoorden'); ok(fitEmpty.toast, 'met uitleg');
});

t('Conditie: niveau als fietser', () => {
  const at = (o, x) => rideTier({ ...S, fit: o ? [{ from: S.planStart, ...o }] : [], ...x }, {});
  eq([at({ rideWeek: 90 }), at({ rideWeek: 240 }), at({ rideWeek: 400, rideSteady: 3 }), at({ rideWeek: 400, rideSteady: 7 }), at(null)].join(), 'starter,regular,regular,strong,');
  eq(at(null, { rideBase: 'strong' }), 'strong', 'zelf ingevuld'); eq(at({ rideWeek: 90 }, { rideBase: 'strong' }), 'starter', 'gegevens nemen het over'); eq(at({ rideWeek: 90 }, { rideBase: 'strong', rideOwn: true }), 'strong', 'zelf aangepast');
  const eight = { free: [0, 75, 0, 75, 0, 120, 210], kids: [0, 60, 0, 75, 0, 60, 120] };
  const plan = (rideBase) => { const s = { ...S, avail: eight, kidsMode: 'never', mids: [], eventKm: 150, rideBase }; return zonderExtra(s).filter((w) => w.phase !== 'race' && !w.after).map((w) => slotRides(generateWeek(w, s, 1))); };
  const long = (p) => p.map((r) => r.find((x) => x.fn === 'long')?.min || 0); const hard = (p) => p.reduce((n, r) => n + r.filter((x) => hardFn(x.fn)).length, 0);
  const [n, lo, mid, hi] = [null, 'starter', 'regular', 'strong'].map(plan);
  eq(JSON.stringify(n), JSON.stringify(mid), 'zonder antwoord blijft het schema gelijk'); eq(long(lo)[0], 90);
  long(mid).forEach((m, i) => ok(long(lo)[i] <= m && m <= long(hi)[i], `week ${i + 1}: ${long(lo)[i]} ${m} ${long(hi)[i]}`));
  eq(Math.max(...long(lo)), Math.max(...long(hi)), 'iedereen haalt dezelfde langste rit'); ok(hard(lo) < hard(mid), `${hard(lo)} ${hard(mid)}`);
});

t('Korter en langer: binnen de grenzen van je doel', () => {
  const r = (fn, min, o, more) => { const x = lengthRange({ fn, min, ...more }, o); return x ? `${x.min}-${x.max}` : 'niet'; };
  eq(r('run', 60), '30-90'); eq(r('run', 60, { calm: true }), '30-60', 'rustige week: niet langer');
  eq(r('runlong', 120), '100-150'); eq(r('runlong', 160), '130-165', 'nooit boven 2u45'); eq(r('runlong', 60, { km: 10 }), '50-75');
  eq(r('runtempo', 60), '40-60', 'zwaar wordt niet langer'); eq(r('runtempo', 40), 'niet'); eq(r('hiit', 35), 'niet'); eq(r('ramptest', 60), 'niet'); eq(r('event', 0), 'niet');
  eq(r('z2', 60), '30-120'); eq(r('long', 180), '145-270'); eq(r('sweetspot', 75), '45-75');
  eq(r('run', 80, {}, { len: 60 }), '30-90', 'grenzen blijven bij het plan'); eq(make({ fn: 'run', min: 90 }).minutes, 90);
  eq([weekEnough(300, 340), weekEnough(300, 240), weekEnough(300, 200)].join(), 'meer,genoeg,kort');
});

t('Past je tijd bij je doel', () => {
  const a = (free, o = {}) => timeAdvice({ ...DEFAULT_SETTINGS, planStart: '2026-12-28', eventDate: '2027-09-05', eventKm: 216, eventHm: 4400, kidsMode: 'never', mids: [], avail: { free, kids: free }, ...o });
  const three = [0, 45, 0, 45, 0, 0, 90]; const eight = [0, 75, 0, 75, 0, 120, 210];
  const x = a(three); eq(x.status, 'short'); eq(`${x.add.type} ${x.add.day} ${x.add.more}`, 'free 6 90'); ok(x.add.after > x.avg + 60, 'het schema wordt er echt langer van');
  eq(a(eight).status, 'enough'); eq(a(three, { eventKm: 75, eventHm: 500 }).status, 'enough', 'voor een korte tocht is 3 uur genoeg');
  eq(a(three, { eventSport: 'Run', eventKm: 42.2, eventHm: '' }).status, 'short'); eq(a(three, { eventSport: 'Run', eventKm: 10, eventHm: '' }).status, 'enough');
  eq(a(three, { eventKm: 75, eventHm: 500 }).add, undefined); eq(timeAdvice({ ...DEFAULT_SETTINGS, eventDate: '' }), null);
});
t('De coach begint zelf over je tijd', () => {
  eq(newRes, '', 'de eerste weken geen oordeel over je tijd'); ok(/anderhalf uur extra op zondag/.test(yesRes.first), yesRes.first); eq(yesRes.sun, 180); eq(yesRes.after, '', 'na ja stil');
  ok(noRes.first); eq(noRes.sun, 90, 'nee verandert niets'); eq(noRes.after, '', 'na nee stil');
  ok(/passender/.test(lessRes.first), lessRes.first); eq(lessRes.free, '0,45,0,45,0,0,90'); eq(lessRes.after, '', 'niet meteen om meer tijd vragen');
});
t('Bordjes op het profiel lezen niet als een adres', () => {
  for (const x of ['5 km', '10 km', '42,2 km']) { ok(!/(^|[^\u2060])\d/.test(noAddress(x)), x); eq(noAddress(x).replace(/\u2060/g, ''), x); }
});
t('Kracht zelf afvinken als achtervang', () => {
  eq(tickRes.gym, true, 'er staat vandaag kracht'); ok(/Gedaan$/.test(tickRes.start), tickRes.start);
  eq(tickRes.done, 'gedaan'); eq(tickRes.saved, `{"${localToday()}":true}`); ok(/Zelf afgevinkt/.test(tickRes.own), tickRes.own);
  eq(tickRes.undone, ''); ok(/Gedaan$/.test(tickRes.again));
  eq(tickRes.ride, 'gedaan', 'ook je rit of loop'); eq(tickRes.rideSaved, localToday()); eq(tickRes.rideOff, ''); eq(tickRes.offs, 1, 'één knop om terug te draaien');
});
t('Korter, langer en HIIT in de app', () => {
  eq(lenRes.start, lenRes.back, 'terug naar het plan'); eq(lenRes.after, lenRes.start + 10); ok(/op schema|meer dan gepland/.test(lenRes.say), lenRes.say); eq(lenRes.cleared, true, 'geen aanpassing over');
  eq(lenRes.hiit, 'hiit'); eq(lenRes.calm, `z2 ${lenRes.start}`, 'weer even lang'); eq(lenRes.hurt, 'Korter', 'met een blessure niet langer en geen HIIT');
});

t('Conditie: de app leest je activiteiten en begint daar', () => {
  eq(fitRes.fit, 1, 'één stand'); eq(fitRes.run, 100); eq(fitRes.first, 60, 'niet langer'); ok(/Voor je doel is meer nodig/.test(fitRes.plan), fitRes.plan.slice(0, 200));
  eq(fitRes.again, 1, 'nog eens laden verandert niets'); ok(fitRes.level > 1, 'niveau'); eq(fitRes.hurt, 0, 'blessure speelt op');
});

t('Marathon: nooit twee zware lopen achter elkaar', () => {
  for (const free of [[0, 60, 0, 60, 0, 75, 150], [60, 60, 60, 60, 60, 60, 120], [45, 0, 45, 0, 45, 90, 0], [0, 0, 60, 0, 0, 0, 90]]) {
    const s2 = runGoal(42.2); s2.avail = { ...s2.avail, free };
    const ds = runPlans(s2).flatMap((p) => p.days);
    for (let i = 1; i < ds.length; i++) ok(!(isHardDay(ds[i]) && isHardDay(ds[i - 1])), `${ds[i].date}`);
  }
});

t('Marathon: elke training is uit te werken, in hartslag en met de juiste duur', () => {
  for (const km of [42.2, 21.1, 10]) for (const p of runPlans(runGoal(km))) for (const x of slotRides(p)) {
    const w = make(x);
    ok(w.minutes > 0 && !/NaN|undefined/.test(w.text + w.name), `${x.fn}: ${w.name}`);
    if (!/^run/.test(x.fn)) continue;
    eq(w.sport, 'Run'); ok(/% LTHR/.test(w.text), 'geen hartslag');
    if (!['runtest', 'runopen'].includes(x.fn)) ok(Math.abs(w.minutes - x.min) <= 1, `${x.fn} ${w.minutes} ipv ${x.min}`);
    ok(w.blocks.every((b) => b.steps.every((st) => st.m > 0)), 'leeg blok');
  }
});

t('Tussendoelen: fietsen en hardlopen tellen allebei mee', () => {
  const mids = [{ name: 'Halve', date: '2027-02-21', km: 21.1, sport: 'Run' }, { name: 'Fietstocht', date: '2027-03-21', km: 100 }];
  for (const s2 of [runGoal(42.2, { mids }), { ...S, mids }]) {
    const main = s2.eventSport === 'Run' ? 'Run' : 'Ride';
    eq(midGoals(s2).map((g) => `${g.name} ${g.cross}`).join(), `Halve ${main !== 'Run'},Fietstocht ${main !== 'Ride'}`);
    const ev = runPlans(s2).filter((p) => p.week.mid).map((p) => make(slotRides(p).find((x) => x.fn === 'event')).sport);
    eq(ev.join(), 'Run,Ride');
  }
});

t('Fietsdoel met een halve marathon: lopen groeit, nooit twee zware dagen achter elkaar', () => {
  for (const kidsMode of ['never', 'always']) for (const km of [10, 21.1, 42.2]) for (const runOn of [false, true]) {
    const s2 = { ...S, kidsMode, runOn, runDays: [1], mids: [{ name: 'Loop', date: '2027-05-23', km, sport: 'Run' }] };
    const ps = runPlans(s2); const pre = ps.filter((p) => p.week.toCross);
    eq(pre.length, 8);
    const longest = pre.map((p) => Math.max(0, ...slotRides(p).filter((x) => /^run/.test(x.fn)).map((x) => x.min)));
    ok(longest.every((m) => m >= 30 && m <= 120), `${km} ${kidsMode} ${longest}`);
    if (km === 21.1 && kidsMode === 'never') ok(Math.max(...longest) >= 75 && longest[7] < Math.max(...longest), `groei ${longest}`);
    // Naar een halve of hele gaat de lange loop hooguit twee keer voor, vier en twee weken ervoor.
    const without = pre.filter((p) => !slotRides(p).some((x) => x.fn === 'long')); ok(without.every((p) => km > 15 && [2, 4].includes(p.week.toCross) && slotRides(p).some((x) => x.fn === 'runlong' && x.min > 60)), 'lange rit blijft');
    for (const p of pre) for (const d of p.days) ok(d.sessions.filter((x) => x.slot === 'ride').length <= 1, `dubbel ${d.date}`);
    const ds = ps.flatMap((p) => p.days);
    for (let i = 1; i < ds.length; i++) ok(!(isHardDay(ds[i]) && isHardDay(ds[i - 1])) || ps.some((p) => p.week.mid && p.days.includes(ds[i])), `${ds[i].date}`);
    for (const p of ps) for (const x of slotRides(p)) ok(make(x).minutes > 0, x.fn);
  }
});

t('Fietsdoel met een loop erna: alleen rustige loopjes vooraf, zware fietstrainingen blijven', () => {
  const base = { ...S, mids: [] };
  for (const kidsMode of ['never', 'always']) for (const date of ['2027-09-18', '2027-10-10']) {
    const a = runPlans({ ...base, kidsMode }); const s2 = { ...base, kidsMode, mids: [{ name: 'Halve', date, km: 21.1, sport: 'Run' }] };
    const b = runPlans(s2); const heavy = (p) => slotRides(p).filter((x) => !/^(run|z2|recovery)/.test(x.fn)).map((x) => `${x.d}${x.fn}${x.fn === 'long' ? '' : x.min}`).join();
    const longOf = (p) => slotRides(p).find((x) => x.fn === 'long') || { min: 0 };
    a.forEach((p, i) => { eq(heavy(b[i]), heavy(p), `week ${p.week.number}`); ok(longOf(b[i]).min >= longOf(p).min - 60, 'lange rit te kort'); });
    const pre = b.filter((p) => p.week.crossEasy); ok(pre.length >= 2, 'aanloop');
    for (const p of pre) { const r = slotRides(p).filter((x) => /^run/.test(x.fn)); ok(r.length && r.every((x) => x.fn === 'run' && x.min <= 60), `${p.week.number} ${r.map((x) => x.fn + x.min)}`); }
    ok(slotRides(b[b.length - 1]).some((x) => x.fn === 'event' && x.sport === 'Run'), 'halve staat erin');
  }
});

t('Loopdoel met een fietstocht: één rit per week groeit, lopen blijft', () => {
  const ps = runPlans(runGoal(42.2, { mids: [{ name: 'Tocht', date: '2027-03-21', km: 100 }] }));
  const pre = ps.filter((p) => p.week.toCross); eq(pre.length, 6);
  for (const p of pre) { const r = slotRides(p); eq(r.filter((x) => x.fn === 'long').length, 1); ok(r.some((x) => x.fn === 'runlong') && r.filter((x) => /^run/.test(x.fn)).length >= 2, r.map((x) => x.fn).join()); }
});

t('Lijst met tochten en lopen: op datum, compleet, en elke loop geeft een schema', () => {
  EVENTS.forEach((e, i) => {
    ok(!i || EVENTS[i - 1].date <= e.date, `volgorde ${e.name}`);
    ok(/^2027-\d\d-\d\d$/.test(e.date) && e.short && typeof e.confirmed === 'boolean' && e.routes.length && e.routes.every((r) => r.km > 0 && 'hm' in r), e.name);
  });
  eq(new Set(EVENTS.map((e) => e.name)).size, EVENTS.length);
  const runs = EVENTS.filter((e) => e.sport === 'Run'); ok(runs.length >= 9, 'lopen');
  for (const e of runs) for (const r of e.routes) {
    const ps = runPlans(runGoal(r.km, { eventName: e.name, eventShort: e.short, eventDate: e.date }));
    ok(ps.length && slotRides(ps[ps.length - 1]).some((x) => x.fn === 'event' && x.sport === 'Run'), `${e.name} ${r.km}`);
    for (const x of ps.flatMap(slotRides)) ok(make(x).minutes > 0, x.fn);
  }
});

t('Enschede als einddoel, Amstel zes dagen later: plan loopt door met herstel', () => {
  const amstel = { name: 'Amstel Gold Race toerversie', date: '2027-04-17', km: 100 };
  const s2 = runGoal(42.2, { mids: [amstel] }); const ps = runPlans(s2); const plain = runPlans(runGoal(42.2));
  eq(ps.length, plain.length + 1); eq(midPlace(s2, amstel.date), 'na');
  const wk = ps[ps.length - 1]; eq(wk.week.phase, 'na');
  eq(slotRides(wk).filter((x) => x.fn !== 'event').every((x) => x.fn === 'recovery' && x.min <= 40), true);
  const ev = wk.days.find((d) => d.date === amstel.date).sessions[0].spec;
  ok(ev.fn === 'event' && make(ev).sport === 'Ride' && /herstellen/.test(make(ev).text), 'Amstel');
  eq(ps[ps.length - 2].week.phase, 'race');
  // De marathon zelf blijft hetzelfde opgebouwd: de lange duurloop verandert niet.
  const L = (x) => x.map((p) => slotRides(p).find((y) => y.fn === 'runlong')?.min || 0).join();
  eq(L(ps.slice(0, -1)), L(plain));
  // Andersom: Amstel als einddoel, Enschede zes dagen ervoor.
  const rev = { ...S, eventName: amstel.name, eventShort: 'Amstel', eventDate: amstel.date, eventKm: 100, mids: [{ name: 'Enschede Marathon', date: '2027-04-11', km: 21.1, sport: 'Run' }] };
  ok(runPlans(rev).some((p) => p.days.some((d) => d.date === '2027-04-11' && d.sessions.some((x) => x.spec.fn === 'event'))), 'Enschede staat erin');
  // Verder weg: weer rustig opbouwen; meer dan 8 weken telt niet mee.
  const far = runPlans(runGoal(42.2, { mids: [{ name: 'Tocht', date: '2027-05-22', km: 150 }] }));
  eq(far.length, plain.length + 6); ok(far.flatMap(slotRides).every((x) => make(x).minutes > 0), 'trainingen');
  ok(!far.filter((p) => p.week.after === 1).flatMap(slotRides).some((x) => /^run/.test(x.fn)), 'niet lopen na de marathon');
  eq(season(runGoal(42.2, { mids: [{ name: 'Laat', date: '2027-09-05', km: 216 }] })).length, plain.length);
});

t('Marathon: gedaan, advies en overslaan', () => {
  const at = (spec, acts) => sessionDone({ slot: 'ride', spec }, acts);
  ok(at({ fn: 'runlong' }, [{ type: 'Run' }]) && !at({ fn: 'runlong' }, [{ type: 'Ride' }]), 'lange duurloop');
  ok(at({ fn: 'event', sport: 'Run' }, [{ type: 'Run' }]) && !at({ fn: 'event', sport: 'Run' }, [{ type: 'Ride' }]), 'wedstrijd');
  const v = (level) => ({ level, title: '', reasons: ['x'] });
  const day = (fn, min) => ({ sessions: [{ slot: 'ride', spec: { fn, min } }] });
  eq(adapt(day('runlong', 150), v('oranje'), null).ride.fn, 'run'); eq(adapt(day('runint', 50), v('oranje'), 5).ride.fn, 'z2');
  eq(adapt(day('runtempo', 50), v('rood'), null).ride, null);
  const p = runPlans(runGoal(42.2))[1]; const q = p.days.find((d) => d.sessions.some((x) => ['runint', 'runtempo', 'runmp'].includes(x.spec.fn)));
  const plan = planSkip(p.days, q.date, p.days[0].date);
  ok(plan && plan.changes[q.date].ride === null, 'overslaan');
});

t('versie: controlegetallen in sw.js kloppen en alle modules staan erin', () => {
  eq(wrongSums.join(), '');
  eq(imported.filter((f) => !swText.includes(`'${f}': '`)).join(), '');
});

t('versie: gelijk in app en sw.js, en een oude kopie wordt herkend', () => {
  eq(swText.match(/kbm-(\d+)/)?.[1], VERSION); eq(versions, 'ok,nieuw,kopie,kopie');
  eq(['ok', 'nieuw', 'kopie'].map((v) => versionLabel(v)).join('|'), `Versie ${VERSION}|Versie ${VERSION} (lokale kopie)|Versie ${VERSION} (lokale kopie)`);
});

t('laden: elk script staat vooraf klaar en in de bewaarde versie', () => {
  const pre = [...indexText.matchAll(/modulepreload" href="([^"]+)"/g)].map((m) => m[1]).sort();
  const shell = [...swText.matchAll(/'(js\/[a-z-]+\.js)'/g)].map((m) => m[1]).sort();
  eq(pre.join(), shell.join());
});

t('openingsscherm: elke keer bij openen, na de achtergrond pas na een uur, niet bij herladen', () => {
  eq(JSON.stringify(splashes), JSON.stringify({ open: true, again: true, reload: false, privacy: false, back20: false, back61: true }));
});
t('openingsscherm: na een mislukte login komt het niet alsnog over de melding heen', () => {
  eq(loginError.first, 'melding zonder openingsscherm'); eq(loginError.reload, 'geen openingsscherm');
});

t('widget: na middernacht staat er geen "Morgen" van gisteren', () => {
  const part = widgetText.slice(widgetText.indexOf('const DAYS'), widgetText.indexOf('const lower ='));
  const at = (h, m) => { const now = new Date(2026, 11, 28, h, m).getTime(); const D = class extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } };
    return new Function('Date', `${part}; return [whenNice('2026-12-29'), nextLook(), todayWord()];`)(D); };
  const show = ([x, d, y]) => `${y}, ${x} ${d.getDate()} ${d.getHours()}:${d.getMinutes()}`;
  eq(show(at(9, 0)), 'Vandaag, Morgen 28 9:30'); eq(show(at(18, 0)), 'Ma 28 dec, di 29 dec 28 18:30'); eq(show(at(23, 45)), 'Ma 28 dec, di 29 dec 29 0:1');
});
t('widget: inloggen met PKCE en dezelfde rechten als de app', () => {
  eq(wUrl.origin + wUrl.pathname, 'https://intervals.icu/oauth/authorize');
  eq(wUrl.searchParams.get('redirect_uri'), 'https://bergop.cc/widget/'); eq(wUrl.searchParams.get('scope'), SCOPE);
  eq(wUrl.searchParams.get('code_challenge'), wChallenge); eq(wState, wPending.state);
  ok(wPending.verifier.length >= 43 && !wLogin.opened[0].includes(wPending.verifier), 'het geheime deel blijft in Scriptable');
});

t('widget: terugkeerpagina start het juiste script', () => {
  eq(wBack, `scriptable:///run/${encodeURIComponent('Bergop é')}?code=c%2B1&state=${encodeURIComponent(wState)}`);
  eq(backUrl('?code=x&state=los'), null); eq(backUrl(''), null);
});

t('widget: na inloggen toegang bewaard, sleutel weg, tocht uit het nieuwste plan', () => {
  eq(wDone.store['bergop.intervals.token'], 'tok'); ok(!('bergop.intervals.key' in wDone.store), 'oude sleutel weg');
  ok(wDone.calls[0].body.includes(`code_verifier=${wPending.verifier}`) && wDone.calls[0].body.includes('code=c%2B1'), 'omruilen');
  eq(wDone.calls[1].headers.Authorization, 'Bearer tok'); ok(wDone.texts.some((x) => /dagen tot de Horn/.test(x)), wDone.texts.join('|'));
  ok(!('bergop.intervals.token' in wOther.store) && /verlopen/.test(wOther.alerts[0]), 'verkeerde state geweigerd');
});

t('widget: zonder inlog of met ingetrokken toegang vraagt hij om inloggen, zonder internet niet', () => {
  for (const w of [wNone, wRevoked]) { ok(w.texts.some((x) => /in te loggen/.test(x)), w.texts.join('|')); eq(w.url, 'scriptable:///run/Bergop'); }
  eq(wNone.calls.length, 0);
  ok(wDown.texts.includes('intervals.icu is niet bereikbaar.') && wDown.texts.some((x) => /de Horn/.test(x)), wDown.texts.join('|')); eq(wDown.url, 'https://bergop.cc/');
});

t('widget: één regel plakken zet het laadscript neer, een ander script blijft staan', () => { eq(line, 'true,1 false,1'); });

t('widget: telt alleen af naar het doel uit je plan, niet naar een oude vaste datum of gewist plan', () => {
  for (const w of wFixed) ok(!w.texts.some((x) => /dagen tot/.test(x)), w.texts.join('|'));
});

t('tocht kiezen: daarna gaan de lijsten dicht, en Wijzig opent ze weer', () => {
  eq(appPick.join(), '1,1,0,1,1');
});

t('widget: zelfde opbouw als Vandaag, met wat je gedaan hebt en de dag van je volgende training', () => {
  ok(/Rustdag.*\|[A-Z][a-z] \d+ [a-z]+\|Gevarieerde rit\|50 min/.test(wLook.rest), wLook.rest);
  ok(/Rondje bos\|1u32\|Rustig, 28,3 km, 240 hm\|gedaan\|[A-Z][a-z] \d+ [a-z]+\|Gevarieerde rit/.test(wLook.extra) && !/Rustdag/.test(wLook.extra), wLook.extra);
  ok(/Rondje bos/.test(wLook.extraSmall) && /Gevarieerde rit/.test(wLook.extraSmall), wLook.extraSmall);
  ok(/(Vandaag|[A-Z][a-z] \d+ [a-z]+)\|Rustige rit\|50 min\|Buiten/.test(wLook.plan) && !/gedaan/.test(wLook.plan), wLook.plan); ok(/Rustige rit\|1u32\|28,3 km, 240 hm\|gedaan/.test(wLook.done) && !/Rondje/.test(wLook.done), wLook.done);
  ok(!/gedaan/.test(wLook.short), 'kort ritje telt niet'); ok(/Rondje bos.*gedaan\|Rustige rit\|50 min/.test(wLook.ebike), wLook.ebike); ok(/Lunchloop.*gedaan\|Rustige rit\|gedaan/.test(wLook.both), wLook.both);
  ok(/Rondje bos.*gedaan\|Krachttraining\|50 min/.test(wLook.gym), wLook.gym); ok(/Rondje bos\|1u32, gedaan/.test(wLook.lock), wLook.lock); ok(/Krachttraining\|29 min\|gedaan/.test(wLook.gymDone), wLook.gymDone); ok(/Gevarieerde rit/.test(wLook.large), wLook.large);
  ok(/^iVBOR/.test(wIn1.logo) && !wIn1.texts.includes('B') && wIn1.texts.includes('ergop'), 'het logo staat in de kop');
  const T = Object.fromEntries(Object.entries(wNew).map(([k, v]) => [k, v.text]));
  ok(/Krachttraining\|50 min\|(Vandaag|[A-Z][a-z] \d+ [a-z]+)\|[A-Z][a-z] \d+ [a-z]+\|Gevarieerde rit/.test(T.gym), T.gym); ok(/Krachttraining\|(Vandaag|[A-Z][a-z] \d+ [a-z]+), 50 min.*Gevarieerde rit/.test(T.gymSmall), T.gymSmall);
  ok(/(Vandaag|[A-Z][a-z] \d+ [a-z]+)\|Rustige rit\|50 min\|Buiten, en gym/.test(T.both), T.both); ok(/Rustige rit\|1u32\|28,3 km, 240 hm\|gedaan\|(Vandaag|[A-Z][a-z] \d+ [a-z]+)\|Krachttraining/.test(T.rode) && /Gevarieerde rit/.test(T.rode), T.rode);
  ok(/gedaan\|[A-Z][a-z] \d+ [a-z]+\|Gevarieerde rit/.test(T.ticked) && !/Gym/.test(T.ticked), T.ticked); ok(/gedaan/.test(T.own) && !/gedaan/.test(T.open), `zelf afgevinkte rit: ${T.own} / ${T.open}`); ok(/Rustige rit\|1u32\|gedaan\|.*Gevarieerde rit/.test(T.small), T.small);
  ok(/Radmarathon\|216\|km\|4\.400\|hm/.test(T.race) && !/Rustdag/.test(T.race), T.race); ok(/216\|km\|4\.400\|hm/.test(T.raceSmall), T.raceSmall);
  ok(/Radmarathon\|216 km, 4\.400 hm/.test(T.raceLock), T.raceLock); ok(/Radmarathon\|1u32\|gedaan\|28\|km\|240\|hm/.test(T.raced) && !/216/.test(T.raced), T.raced); ok(/Heuvelrit\|150\|km\|1\.500\|hm/.test(T.mid), T.mid);
  ok(/Stand van \d+:\d\d\|[^|]+\|Rustige rit\|50 min/.test(T.off), T.off); ok(/intervals\.icu is niet bereikbaar/.test(T.old), T.old);
  ok(/Stand van gisteren\|[^|]+\|Rustige rit/.test(T.offRode) && !/gedaan/.test(T.offRode), T.offRode);
  const wFree = new Function(`${widgetText.match(/const parseYmd = .*/)[0]}\n${widgetText.match(/const FIXED = [\s\S]*?\n}\n/)[0]}return holiday;`)();
  for (let d = '2026-01-01'; d < '2032-01-01'; d = addDays(d, 1)) if (wFree(d) !== (freeDay(d)?.name || '')) ok(false, `${d}: ${wFree(d)}`);
  ok(!('bergop.last' in wG.no.store), 'zonder toegang blijft er niets staan');
  for (const [k, v] of Object.entries(T)) ok(!/undefined|NaN|null/.test(v), `${k}: ${v}`);
  for (const [k, v] of Object.entries(wLook)) ok(!/undefined|NaN|null|vorm|rust-hs/.test(v), `${k}: ${v}`);
});
t('widget: altijd dezelfde zwarte lijst, licht of donker', () => ok(!/Color\.dynamic/.test(widgetText) && /paper: new Color\('#1e1e1e'\)/.test(widgetText), 'kleuren wisselen mee'));
t('widget: de soort rit rekent precies zoals de app', () => {
  ok(widgetText.includes(effortOf.toString()), 'effortOf'); eq(JSON.stringify(new Function(`${widgetText.match(/const EFFORTS = .*;/)[0]} return EFFORTS;`)()), JSON.stringify(EFFORTS));
});
t('widget: tikken opent de browser, of met een Parameter een opdracht', () => {
  eq(wTap.join(' '), 'https://bergop.cc/ shortcuts://run-shortcut?name=Mijn%20Bergop shortcuts://run-shortcut?name=Bergop scriptable:///run/Bergop https://bergop.cc/');
});

t('uitloggen: apparaat leeg, landingspagina, plan in het account onaangeroerd', () => {
  // Hooguit de laatste wijziging wordt nog bewaard: het hele plan, zonder inlog.
  ok(appLogout.calls.every((c) => c[0] === 'PUT' && c[1] === '9' && c[2].description.includes(GOAL) && !c[2].description.includes('nep')), JSON.stringify(appLogout.calls));
  ok(appLogout.landing, 'landing'); ok(appLogout.full, 'de voorpagina is helemaal opgebouwd, met datum en afstand'); ok(![GOAL, 'nep'].some((x) => (appLogout.left || '').includes(x)), 'niets bewaard');
});

t('wissen: alleen eigen trainingen weg, notitie wordt markering, uitgelogd', () => {
  eq(appWipe.calls.map((c) => `${c[0]} ${c[1]}`).join(), 'DELETE 1,PUT 9,DELETE 10');
  ok(/"wipedAt":\d+/.test(appWipe.calls[1][2].description) && !appWipe.calls[1][2].description.includes(GOAL), 'markering');
  ok(appWipe.landing && ![GOAL, 'nep'].some((x) => (appWipe.left || '').includes(x)), 'leeg');
  ok(!appWipeFail.landing && /nep/.test(appWipeFail.left) && /lukte niet/.test(appWipeFail.toast), 'bij een storing blijft alles staan');
});

t('wissen: ander apparaat zet het oude plan niet terug, maar houdt een nieuwer plan', () => {
  eq(appOther, ',true'); eq(appNewer, `${GOAL},true`);
});

t('beginscherm: herkent telefoon en tablet, niet de computer', () => {
  eq(phoneOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), 'ios');
  eq(phoneOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), 'ios');
  eq(phoneOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), null);
  eq(phoneOf('Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5), 'android');
  eq(phoneOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10), null);
});

t('wissen: markering herkend zonder kenmerk, en een later bewaard oud plan telt niet meer', () => {
  eq(appBare, ',true'); eq(appWiped, ',true'); eq(appStale, `${GOAL},true`);
});

t('inloggen met een bestaand plan: jij kiest tussen verdergaan en een nieuw plan', () => {
  ok(appKeep.asked, 'gevraagd'); eq(appKeep.goal, `${GOAL2},true`);
  ok(appFresh.asked && appFresh.wizard, 'wizard open'); eq(appFresh.goal, `${GOAL},true`);
  eq(appFresh.calls.slice(0, 2).map((c) => `${c[0]} ${c[1]}`).join(), 'DELETE 1,PUT 9'); ok(/"wipedAt":\d/.test(appFresh.calls[1][2].description), 'markering');
  ok(!appClean.asked, 'na wissen niets te vragen'); eq(appClean.goal, `${GOAL},true`);
});

t('van sleutel naar inloggen: sleutel gewist, plan en kalender blijven, zonder vraag', () => {
  for (const x of [keyKnown, keyOld]) {
    eq(JSON.stringify(x.before), `{"landing":false,"goal":"${GOAL}","login":true,"stored":false}`);
    eq(JSON.stringify(x.after), `{"goal":"${GOAL}","own":true,"sync":1,"token":"nieuw","gone":false,"asked":false,"login":false}`);
    ok(!x.wiped, 'niets gewist');
  }
  eq(keyNewer.after.goal, GOAL2, 'een nieuwer plan van een ander apparaat wint');
  ok(!keyOther.after.own, 'een ander account neemt niets over');
});
// De dag van je tocht na een korte nacht: geen streng advies, wel een geruststelling. Ben je echt vermoeid, dan blijft dat advies staan.
const goalNight = (tired) => inApp({ settings: { planStart: addDays(weekStart(localToday()), -70), eventName: 'Test', eventShort: 'Test', eventDate: localToday(), eventKm: 100, kidsMode: 'never', gymMode: 'none', mids: [] },
  well: Array.from({ length: 60 }, (_, i) => ({ id: addDays(localToday(), -i), ctl: 50, atl: tired ? 95 : 45, restingHR: 50, hrv: i ? 65 : 40, sleepSecs: (i ? 7.5 : 4.5) * 3600, sleepScore: i ? 80 : 40 })),
  act: async ({ doc }) => { doc().querySelector('[data-tab=vandaag]').click(); return doc().querySelector('main').textContent; } });
const goalNights = [await goalNight(false), await goalNight(true)];
t('Dag van je tocht na een korte nacht: geruststellen, en alleen bij echte vermoeidheid streng', () => {
  const [short, tired] = goalNights; ok(/Eén nacht maakt weinig uit/.test(short) && !/Herstel gaat voor/.test(short), short.slice(0, 500)); ok(!/Slecht geslapen\?.*Rustiger/.test(short), short.slice(0, 500)); ok(/Herstel gaat voor/.test(tired), tired.slice(0, 500));
});
const peakRead = await inApp({ token: '', settings: { planStart: weekStart(localToday()), eventName: 'Test', eventShort: 'Test', eventDate: addDays(weekStart(localToday()), 139), eventKm: 200, mids: [{ name: 'Amstel Gold Race toerversie', date: addDays(weekStart(localToday()), 75), km: 240 }], kidsMode: 'never', gymMode: 'none' }, act: async ({ doc: page, w }) => {
  const doc = page(); const svg = doc.querySelector('.hero .mtn'); const slide = doc.querySelector('.mtn-slide'); const says = () => [...doc.querySelectorAll('.hero .mtn-info')].map((x) => x.textContent.replace(/\u2060/g, '')).join(' | ');
  const go = (i) => { slide.value = i; slide.dispatchEvent(new w.Event('input')); return says(); }; const home = says();
  const r = { home, now: go(0), mid: go(10), midAt: [...doc.querySelectorAll('.mtn-sign.at')].length, last: go(19), at: doc.querySelectorAll('.mtn-w.at').length, aria: slide.getAttribute('aria-valuetext'), max: slide.max };
  slide.dispatchEvent(new w.Event('blur')); await new Promise((d) => { setTimeout(d, 60); }); r.back = says(); r.reading = svg.classList.contains('reading'); return r;
} });
t('berg: ga je over een week, dan vertelt het gele bord erover, en daarna staat je einddoel er weer', () => {
  ok(/^Nog \d+ dag/.test(peakRead.home), peakRead.home); ok(/^Deze week \| /.test(peakRead.now), peakRead.now); ok(/ t\/m .* \| Amstel, 240 km/.test(peakRead.mid), peakRead.mid); eq(peakRead.midAt, 1);
  ok(/ \| Test, 200 km/.test(peakRead.last), peakRead.last); eq(peakRead.at, 1); ok(/Test, 200 km/.test(peakRead.aria), peakRead.aria); eq(peakRead.max, '19'); eq(peakRead.back, peakRead.home); eq(peakRead.reading, false);
});
t('berg: elk tussendoel staat er met kilometers, bordjes raken elkaar niet, einddoel ook met km', () => {
  eq(heroRes.few.join(' | '), 'Amstel 240 km | Eiberrun 21,1 km'); eq(heroRes.top, ''); ok(/Test, 5 sep$/.test(heroRes.info), heroRes.info); ok(/^Nog \d+ dagen$/.test(heroRes.days.replace(/\u2060/g, '')), heroRes.days);
  eq(heroRes.stops, 8); eq(heroRes.shown, 2, 'veel tussendoelen op een telefoon: een bordje voor de eerstvolgende twee, de rest is een stip'); eq(heroRes.overlap, 0); eq(heroRes.outside, 0);
  eq(heroRes.rows, 'Volgend doel Amstel 17 apr 240 km | Einddoel Test 5 sep 200 km');
  eq(`${heroRes.last}${heroRes.lastTab}`, 'plan', 'tussendoel geweest: alleen het einddoel, dus meteen naar Plan');
});
t('andere app: niets gepland, alleen eigen trainingen gaan uit de kalender', () => {
  eq(otherRes.planned.join(), 'event'); eq(otherRes.calendar.join(), 'DELETE 1');
});
t('andere app: schermen tonen wat je deed, zonder schema of oordeel', () => {
  ok(otherRes.today.includes('Vandaag nog niets binnen'), otherRes.today); ok(!/Rustdag|Morgen|herstelweek|basis|Je plan/.test(otherRes.today), otherRes.today);
  ok(otherRes.week.includes('Deze week'), otherRes.week); ok(!/Gepland|Je plan/.test(otherRes.week), otherRes.week);
  ok(otherRes.progress.includes('Je laatste trainingen'), otherRes.progress); ok(!/Terugblik|gepland/.test(otherRes.progress), otherRes.progress);
  ok(otherRes.planTab, 'tabblad Plan weg'); eq(otherRes.menu.join(), 'planner,goal,mids,feest,body,injury,name,link,backup,wipe');
});
t('andere app: keuze in de wizard, en terug naar Bergop geeft het schema terug', () => {
  eq(otherRes.steps.join('|'), 'Je doel|Wie maakt je trainingen?|Nog iets?|FTP en gewicht|Je dashboard staat klaar');
  ok(/JOIN.*TrainingPeaks.*TrainerRoad.*Dit kan dan niet/s.test(otherRes.page), otherRes.page);
  ok(otherRes.back > 3, `${otherRes.back} trainingen`); ok(otherRes.planBack, 'tabblad Plan terug');
  eq(otherRes.steps2.join('|'), 'Je doel|Wie maakt je trainingen?|Hoe fit ben je nu?|Je week|Je spullen en kracht|Nog iets?|FTP en gewicht|Dit is je weg naar de Horn');
});
t('Instellen is een menu: elk onderwerp opent, terug en terugvegen brengen je naar het menu', () => {
  eq(appMenu.bad, ''); eq(appMenu.n, 17); ok(appMenu.swipe, 'terugvegen'); eq(appMenu.went, 'voortgang,week,instellingen');
  ok(/Halve 21,1 km/.test(appMenu.sum), appMenu.sum); eq(appMenu.stops, 'Halve 21,1km,Test 200km');
});
t('uitloggen: ook een ander tabblad vergeet alles, en er is geen Ander account met Annuleren meer', () => {
  ok(appTab.landing && ![GOAL, 'nep'].some((x) => (appTab.left || '').includes(x)), 'tabblad leeg'); eq(appButtons, 'Uitloggen');
});

t('beginnende loper: eerst alleen rustig, geen test in de eerste acht weken, en zonder antwoord blijft alles gelijk', () => {
  const s = (runBase) => ({ ...structuredClone(DEFAULT_SETTINGS), eventName: 'Halve', eventShort: 'Halve', eventSport: 'Run', eventDate: '2027-09-05', eventKm: 21.1, eventHm: '', planStart: '2027-01-04', mids: [], runBase });
  const plan = (rb) => season(s(rb)).map((w) => generateWeek(w, s(rb), 1).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride').map((x) => x.spec));
  const nieuw = plan('new'); const fns = (weeks) => weeks.flat().map((x) => x.fn);
  ok(!fns(nieuw.slice(0, 8)).some((f) => ['runtest', 'runtempo', 'runint', 'runmp'].includes(f)), fns(nieuw.slice(0, 8)).join());
  const eerste = nieuw[0].find((x) => x.fn === 'runlong'); ok(eerste.min <= 30 && eerste.walk, JSON.stringify(eerste));
  ok(/wandelen/.test(make(eerste).text), 'wandelen'); eq(make(eerste).minutes, eerste.min);
  ok(fns(plan('weekly').slice(0, 4)).includes('runtest'), 'wekelijks begint met de test');
  eq(JSON.stringify(plan(null)), JSON.stringify(plan('weekly')));
});
t('het beeld van de dag: onderaan de laatste klim, zonder tijd of aanname', () => {
  for (const c of COURSES) eq(lastClimb(c), c.short === 'Kitzbühel' ? 'onderaan de Kitzbüheler Horn' : 'onderaan de Cauberg', `${c.short} ${c.km}`);
  ok(!/watt per kilo|Geschat met jouw|l-basis/.test(landingText), 'geen aanname op de startpagina');
});

t('coach: duur en reden in gewone woorden, zonder precieze cijfers', () => {
  eq([15, 30, 45, 60, 75, 90, 105, 150, 225].map(roughly).join('|'), "een kwartiertje|een halfuurtje|drie kwartier|een uur|ruim een uur|anderhalf uur|ruim anderhalf uur|zo'n 2,5 uur|zo'n 4 uur");
  for (const c of [{ hrv: 40, hrvBase: 60 }, { rhr: 60, rhrBase: 50 }, { sleepH: 4.8 }, { tsb: -35 }, { tsb: -25 }, { rug: 5 }, { rug: 8, label: 'knie' }]) {
    for (const r of assess(c).reasons) { ok(!/\d|HRV/.test(plainReason(r)), plainReason(r)); ok(plainReason(r) !== r, r); }
  }
  eq(plainReason('Knie slecht'), 'Je knie doet pijn');
});

t('wizard: het plan verschijnt en bewaart pas na Klaar, en elke sport houdt zijn eigen doel', () => { eq(setupRes, 'dicht:1/0 sport:Run, terug:Test open:0/1'); });
t('blessure: met de schakelaar uit en weer aan, en na vijf goede dagen de vraag', () => {
  const { five, four, bad } = injRes;
  eq(five.ask, 'Je knie is al 5 dagen goed. Kan de blessure uit?'); eq(four.ask + bad.ask, '');
  for (const x of [five, four, bad]) { eq(x.sw, 'true'); eq(x.off, 'false false false'); ok(/Je knie.*Uit\./.test(x.text), x.text); ok(/^true true (Goed|Matig)/.test(x.on), x.on); eq(x.next, false, 'de dag erna weg'); }
  eq(five.later, 'false true', 'nog niet');
  eq([goodFor('2026-12-01', null, '2026-12-05'), goodFor('2026-12-01', null, '2026-12-06'), goodFor('2026-12-01', '2026-12-06', '2026-12-19'), goodFor('2026-12-01', '2026-12-06', '2026-12-20')].join(), 'false,true,false,true');
});
t('blessure: oude standaard "rug" gaat uit, een echt ingevulde blijft', () => { eq(oldRug, false); eq(keptRug, true); });

// ---------------------------------------------------------------- dagplan
const goodDay = { ftp: 285, kg: 75 };
t('dagplan: elk parcours klopt met de lijst, en de punten staan op volgorde', () => {
  for (const c of COURSES) {
    const P = profile(c); const L = P[P.length - 1][0];
    ok(Math.abs(L - c.km) < 6, `${c.short} ${c.km}: ${L}`);
    ok(EVENTS.find((e) => e.short === c.short).routes.some((r) => r.km === c.km), `${c.km} in de lijst`);
    c.pts.forEach((p, i) => { ok(p[2] <= L && (!p[3] || (p[3] > p[2] && p[3] <= L)), p[1]); if (i) ok(p[2] >= c.pts[i - 1][2], `volgorde ${p[1]}`); if (p[0] === 'k') ok(altAt(P, p[3]) - altAt(P, p[2]) >= 20, `${c.km} ${p[1]} gaat omhoog`); });
  }
  eq(EVENTS.find((e) => e.short === 'Amstel').routes.filter((r) => courseFor('Amstel', r.km)).length, 6); ok(!courseFor('Marmotte', 177), 'andere tocht: geen dagplan');
});
t('dagplan: tijden lopen op, met een marge, en langer stoppen of later starten schuift alles op', () => {
  for (const c of COURSES) {
    const p = eventPlan(c, goodDay);
    ok(p.total.early < p.total.mid && p.total.mid < p.total.late, `${c.km} marge`);
    const w = p.points.filter((x) => !x.top); w.forEach((x, i) => { if (i) ok(x.mid >= w[i - 1].mid, `${c.km} ${x.name}`); });
    ok(p.points[p.points.length - 1].mid <= p.end.mid + 1, 'finish');
  }
  const c = courseFor('Amstel', 150); const a = eventPlan(c, goodDay); const b = eventPlan(c, { ...goodDay, stop: 10, start: '8:00' });
  eq(Math.round(b.end.mid - a.end.mid), 60 + 3 * 2); eq(Math.round(b.points[0].mid - a.points[0].mid), 60, 'de eerste klim ligt voor de eerste stop');
});
t('tochtkaart: waar je ook staat op het parcours, de tijd loopt op en klopt met je dagplan', () => {
  for (const c of COURSES) { const end = profile(c).at(-1)[0]; const kms = [...Array(Math.floor(end))].map((_, i) => i); const m = minutesAt(c, goodDay, kms); ok(m.every((x, i) => Number.isFinite(x) && (!i || x >= m[i - 1])), `${c.km} loopt op`); }
  const c = courseFor('Amstel', 150); const p = eventPlan(c, goodDay).points.filter((x) => !x.about); const m = minutesAt(c, goodDay, p.map((x) => x.km));
  p.forEach((x, i) => { if (i) ok(Math.abs((x.mid - p[0].mid) - (m[i] - m[0])) < 1, `${x.name} ${x.mid - p[0].mid} ${m[i] - m[0]}`); });
});
t('dagplan: Kitzbühel past bij de uitslag van 2026, en de limieten kleuren mee', () => {
  const c = courseFor('Kitzbühel', 216); const run = (w, kg = 78) => eventPlan(c, { ftp: w * kg, kg });
  ok(run(3.8).total.mid > 540 && run(3.8).total.mid < 600, `${run(3.8).total.mid}`); ok(run(3).total.mid > 620 && run(3).total.mid < 700, `${run(3).total.mid}`);
  eq(run(3.8).state, 'ruim'); eq(run(3).state, 'krap'); eq(run(2.4).state, 'laat');
  eq(run(3).points.filter((x) => x.limit).length, 9); ok(gains(c, { ftp: 187, kg: 78 }).length >= 2, 'wat scheelt het');
  eq(eventPlan(courseFor('Amstel', 100), goodDay).state, null, 'Amstel heeft geen limieten');
});
t('dagplan: elke klim heeft lengte, helling, steilste stuk en klimtijd, ook per niveau', () => {
  for (const c of COURSES) {
    for (const p of eventPlan(c, goodDay).points.filter((x) => x.kind === 'k')) ok(p.len > 0 && p.max >= Math.round(p.grade) && p.max <= 22 && p.mins > 0.5, `${c.km} ${p.name} ${p.grade} ${p.max} ${p.mins}`);
    for (const x of climbTable(c, goodDay)) { eq(x.times.length, LEVELS.length + 1); for (let i = 2; i < x.times.length; i++) ok(x.times[i] < x.times[i - 1], `${c.km} ${x.name}: meer W/kg is sneller`); }
  }
  const K = courseFor('Kitzbühel', 216); const g = (stop) => eventPlan(K, { ...goodDay, stop }).points.find((p) => p.name === 'Gerlospass').mins;
  eq(Math.round(g(15) * 10), Math.round(g(0) * 10), 'de stop bij Gerlos telt niet mee in de klimtijd');
  const horn = climbTable(K, goodDay).find((x) => x.name === 'Voet van de Horn'); ok(horn.times[0] > 45 && horn.times[0] < 75, `${horn.times[0]}`);
  eq(climbTime(4.35), '4 min'); eq(climbTime(9.99), '10 min'); eq(climbTime(63.4), '63 min');
});
t('dagplan: bijstellen pas vanaf drie eigen buitenritten, en begrensd', () => {
  const r = (type, h, km = 90) => ({ type, distance: km * 1000, moving_time: h * 3600, total_elevation_gain: 600, icu_average_watts: 180 });
  eq(calibrate([r('Ride', 3), r('Ride', 3), r('VirtualRide', 3)], { ftp: 250, kg: 75 }).factor, 1);
  const slow = calibrate([r('Ride', 5), r('Ride', 5), r('Ride', 5)], { ftp: 250, kg: 75 }); eq(slow.n, 3); eq(slow.factor, 1.12);
  ok(food(660, 200).now < food(660, 20).now, 'eten bouwt op'); eq(hornShare(null, goodDay), null);
});

t('gewicht: het nieuwste telt, op dezelfde dag de meting, en een oude meting krijgt een melding', () => {
  const today = '2026-12-23'; const p = (x) => pickWeight({ today, ...x });
  eq(lastWeight([{ id: '2026-10-01', weight: 80 }, { id: '2026-11-01', weight: 79 }, { id: '2026-12-01' }, { id: '2027-01-01', weight: 70 }], today).value, 79);
  eq(lastWeight([], today), null); eq(p({}), null);
  const recent = { value: 77, date: '2026-12-01' }; const old = { value: 79, date: '2026-10-01' };
  eq(p({ known: recent, own: 90, ownAt: today }).value, 90, 'later zelf ingevuld'); eq(p({ known: recent, own: 90, ownAt: '2026-11-30' }).value, 77, 'later gemeten');
  const same = p({ known: { value: 77, date: today }, own: 90, ownAt: today }); eq(same.value, 77, 'zelfde dag: de meting'); ok(!same.own && !same.old);
  eq(p({ known: old }).value, 79); ok(p({ known: old }).old, 'met melding');
  eq(p({ known: old, own: 75, ownAt: '2026-12-20' }).value, 75); ok(p({ known: old, own: 75, ownAt: '2026-12-20' }).own);
  eq(p({ known: old, own: 75, ownAt: '2026-09-01' }).value, 79); eq(p({ known: old, own: 75 }).value, 79, 'zonder datum gaat de meting voor');
  eq(p({ own: 75 }).value, 75);
  ok(p({ known: { value: 78, date: '2026-11-23' } }).old, 'precies 30 dagen is oud'); ok(!p({ known: { value: 78, date: '2026-11-24' } }).old);
});

// ---------------------------------------------------------------- stem van de coach
t('coach: een compliment klopt altijd met het oordeel, en er staat hooguit één uitroepteken', () => {
  for (let i = 0; i < 6; i++) {
    const pick = (a) => a[i % a.length]; const all = [];
    for (const kind of ['quality', 'long', 'easy']) for (const verdict of ['goed', 'licht', 'zwaar']) for (const next of ['', 'drempeltraining']) {
      const x = lookBack({ when: 'gisteren', kind, verdict, next, pick }); all.push(`${x.head} ${x.text}`);
      if (verdict === 'zwaar') ok(!/!/.test(x.head) && !/Lekker/.test(x.head), x.head);
    }
    ok(!/Rustig gebleven/.test(lookBack({ when: 'gisteren', kind: 'easy', verdict: 'goed', pick }).text), 'zonder hartslag niets over rustig');
    all.push(missedLine(true, pick).text, missedLine(false, pick).text, flowLine(pick));
    for (const s of all) ok((s.match(/!/g) || []).length <= 1 && !/undefined|\bnull\b/.test(s), s);
    for (const lv of ['oranje', 'rood']) for (const pain of [null, 'knie']) { const s = easeLine(lv, pain, pick); ok(!/!/.test(s), s); if (pain) ok(/knie/.test(s) && !/verdiend|sterker/.test(s), s); }
  }
  const tired = lookBack({ when: 'gisteren', kind: 'easy', verdict: 'zwaar', reasons: ['Hartslag gemiddeld 121, netjes rustig.', '7% minder watt per hartslag dan de vorige keren. Moe.'], pick: (a) => a[0] });
  ok(/minder watt/.test(tired.small) && /doorgezet/.test(tired.head), 'het cijfer past bij de zin');
  eq(lookBack({ when: 'gisteren', verdict: 'vrij', pick: (a) => a[0] }), null);
});
t('coach: op schema alleen als alle geplande ritten gedaan zijn', () => {
  const d = (planned, done, skipped = false) => ({ planned, done, skipped });
  ok(onSchedule([d(true, true), d(false, false), d(true, true)])); ok(!onSchedule([d(true, true), d(true, false), d(true, true)]));
  ok(!onSchedule([d(true, true)]), 'één rit is te weinig'); ok(!onSchedule([d(true, true), d(true, true), d(false, false, true)]), 'zelf overgeslagen'); ok(!onSchedule([]));
});

t('slecht geslapen, krappe loop en rustige week', () => {
  ok(/^Rustiger, \d+ min$/.test(badRide.first), badRide.first); ok(/Slecht geslapen/.test(badRest.coach) && !/knallen|gas erop/.test(badRest.coach), badRest.coach);
  ok(runLittle.way, 'zonder koppeling staat je eigen berg op Voortgang'); ok(/Zo kom je nog verder/.test(runLittle.reach), runLittle.reach); eq(runFresh.reach, '', 'de eerste weken geen oordeel'); eq(runEnough.reach, ''); eq(runLittle.x, 0); ok(runLittle.arrows > 0);
  ok(/herstelweek/.test(plainWeek({ compliance: 1.3, reasons: ['Je deed 130% van het plan in een herstelweek'] })));
  ok(/om te lopen/.test(timeTalk({ kind: 'short', goal: 'X', run: true, span: '3 uur', extra: 'een uur', day: 'dinsdag', free: '', phase: 'opbouw' }).head));
});
t('coach: begroet op de tijd van de dag, prijst alleen wat echt gedaan is', () => {
  eq(greeting(8, 'Ketje'), 'Goedemorgen, Ketje'); eq(greeting(14), 'Goedemiddag'); eq(greeting(20), 'Goedenavond'); eq(greeting(2), 'Hallo');
  const pick = (a) => a[0]; const wk = (planned, done, missed = 0) => ({ planned, done, missed });
  eq(proudLine({ week: wk(4, 3), pick }), 'Nog één rit te gaan deze week.'); eq(proudLine({ week: wk(4, 4), pick }), 'Alle ritten van deze week zijn binnen.');
  eq(proudLine({ week: wk(4, 3, 1), pick }), '', 'een gemiste rit: week is niet rond'); eq(proudLine({ week: wk(3, 0), pick }), ''); eq(proudLine({ week: null, streak: 1, climbs: 1.9, goal: 'X', pick }), '');
  ok(/drie weken op rij/.test(proudLine({ streak: 3, pick }))); ok(/al twee keer/.test(proudLine({ climbs: 2.9, goal: 'Amstel', pick })));
  for (const c of [null, 0.3, 0.7, 1, 1.3]) ok(!/%|te weinig|mislukt/.test(plainWeek({ compliance: c })));
});
t("elke coachzin die een scherm gebruikt, is daar ook geïmporteerd", () => {
  for (const [f, src] of moduleTexts.filter(([x]) => APP_FILES.includes(x))) {
    const imp = (src.match(/import \{([^}]*)\} from '\.\/coach\.js'/)?.[1] || '').split(',').map((x) => x.trim());
    for (const name of Object.keys(coachModule)) if (new RegExp(`[^.\\w]${name}\\(`).test(src) && !new RegExp(`function ${name}\\(`).test(src)) ok(imp.includes(name), `${f}: ${name} wordt gebruikt maar niet geïmporteerd`);
  }
});
t('tijdslimieten: je watt per kilo en de grenzen spreken de uitkomst nooit tegen', () => {
  const c = courseFor('Kitzbühel', 216); let was = 0; const rank = { laat: 0, krap: 1, ruim: 2 }; const got = new Set();
  for (const kg of [60, 75, 90]) { was = 0; for (let f = 2 * kg; f <= 4 * kg; f += 7) {
    const x = limitLevels(c, { ftp: f, kg }); const at = `${kg} kg, ${f} W`; got.add(x.state);
    ok(x.state === 'laat' ? x.now < x.just : x.state === 'krap' ? x.now >= x.just && x.now < x.room : x.now >= x.room, `${at}: ${JSON.stringify([x.state, x.now, x.just, x.room])}`);
    ok(Math.abs(x.now - f / kg) <= 0.0501, `${at}: ${x.now}`); ok(rank[x.state] >= was, at); was = rank[x.state]; eq(!!x.first, x.state === 'laat', at);
  } }
  eq(got.size, 3);
});
t('goud zonder geldige datum verandert niets', () => { for (const x of ['', null, '0', 'ja', '2026-13-40']) eq(goldStart(x), ''); eq(goldStart('2026-12-30'), '2027-01-04'); });
t('korte marathon: je langste loop is drie weken vooraf en groeit zonder grote sprong', () => {
  for (const n of [6, 7, 8, 9, 10, 12]) for (const runBase of ['some', 'weekly']) {
    const s = { ...DEFAULT_SETTINGS, eventSport: 'Run', eventName: 'M', eventShort: 'M', eventKm: 42.2, eventHm: 0, eventDate: addDays('2027-01-04', n * 7 - 1), planStart: '2027-01-04', grow: '2027-01-04', holidays: false, kidsMode: 'never', gymMode: 'none', mids: [], runBase, avail: { free: [0, 60, 0, 60, 0, 60, 90], kids: [0, 60, 0, 60, 0, 60, 90] } };
    const long = season(s).map((w) => Math.max(0, ...generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'runlong').map((x) => x.spec.min)));
    const top = Math.max(...long); ok(long.lastIndexOf(top) <= n - 3, `${n} weken, ${runBase}: ${long}`);
    let best = long[0]; for (const m of long.slice(1)) { ok(m <= best + 25, `${n} weken, ${runBase}: ${long}`); best = Math.max(best, m); }
  }
});
t('voorpagina: elke tocht en loop heeft een eigen bordje, met de afstand die je kiest', () => {
  eq(EVENTS.filter((e) => !hasSign(e)).map((e) => e.name).join(), '');
  const amstel = EVENTS.find((e) => e.short === 'Amstel'); const x = goalSign(amstel, 0, {});
  ok(/Cauberg/.test(x.el.textContent) && /17 apr/.test(x.el.textContent) && /240\skm/.test(x.el.textContent), x.el.textContent);
  x.setKm(150); ok(/150\skm/.test(x.el.textContent), 'gekozen afstand');
  const plain2 = goalSign({ ...amstel, short: 'Nieuw', name: 'Nieuwe tocht', finish: 'Ergens' }, 0, {}); ok(/Nieuwe tocht/.test(plain2.el.textContent) && /Ergens/.test(plain2.el.textContent), 'zonder eigen bordje');
});
t('bordje van een eigen doel: de naam staat er één keer op, over hooguit drie regels', () => {
  const s = goalSign({ name: 'Eiberrun', own: 'Hardlopen', date: '2091-06-06', routes: [{ km: 10 }] }, 0, {}).el; eq([...s.querySelectorAll('.sg-top, .sg-big')].map((x) => x.textContent).join('|'), 'Hardlopen|Eiberrun');
  const l = nameLines('Ronde om het Veluwemeer met de buurtvereniging'); ok(l.length === 3 && l.join(' ') === 'Ronde om het Veluwemeer met de buurtvereniging', l.join('|'));
  ok(nameLines('x '.repeat(80)).join(' ').length <= 60, 'heel lang wordt afgekapt'); eq(nameLines('Eiberrun').join('|'), 'Eiberrun');
});
t('voorpagina: trainingen in gewone woorden, zonder dubbele tijden', () => {
  const p = (name) => plain({ name });
  eq(p("Sweet spot 3x10' (binnen)"), "Stevige blokken"); eq(p("Z2 duur 45'"), 'Rustige rit'); eq(p('Lange rit 2u30'), 'Lange rit');
  eq(p('Lange rit 3u met tempo'), 'Lange rit met tempo'); eq(p('HIIT Tabata 3x8'), 'Korte felle blokken'); eq(p('FTP-test (ramp)'), 'Test van je niveau');
});
t('voorpagina: per dag wat er staat, rustdag en de tocht zelf', () => {
  const plan = [{ start: '2027-01-04', number: 1, days: [{ date: '2027-01-04', sessions: [] }, { date: '2027-01-05', sessions: [{ slot: 'gym', spec: { fn: 'gym' } }, { slot: 'ride', spec: { fn: 'z2', min: 45, indoor: true } }] }] }];
  eq(dayLine(plan, '2027-01-04').name, 'Rustdag'); eq(dayLine(plan, '2027-01-05').name, 'Rustige rit'); eq(dayLine(plan, '2027-01-05').week.number, 1);
});
t('herstel: verschil met gisteren in woorden, alleen als beide dagen bekend zijn', () => {
  eq(versus(57, 59), '2 lager dan gisteren'); eq(versus(3.2, 0.9), '2 hoger dan gisteren'); eq(versus(57, 57), 'gelijk aan gisteren');
  eq(versus(372, 337, { minutes: true }), '35 min langer dan gisteren'); eq(versus(372, 440, { minutes: true }), '1u08 korter dan gisteren');
  eq(versus(57, null), ''); eq(versus(null, 57), '');
});
t('coach: na een zware training een gevolg voor vandaag, dat klopt met wat er staat', () => {
  ok(/niet op pad/.test(afterHeavy({}))); ok(/blijft rustig/.test(afterHeavy({ kind: 'easy' }))); ok(/zwaars/.test(afterHeavy({ kind: 'quality' })));
  ok(!/blijft rustig/.test(afterHeavy({ kind: 'long' }))); eq(afterHeavy({ kind: 'easy', eased: true }), '');
});
t('grafieken: ronde stappen, vier datums en een beschrijving om voor te lezen', () => {
  eq(niceTicks(0, 48).join(), '0,20,40,60'); eq(niceTicks(-22, 48).join(), '-40,-20,0,20,40,60'); eq(niceTicks(76.2, 77.4, 0.5).join(), '76,76.5,77,77.5'); eq(niceTicks(0, 1).join(), '0,1');
  for (const [a, b] of [[0, 3], [61, 118], [0.4, 9.7], [77, 77.9]]) { const x = niceTicks(a, b); ok(x[0] <= a && x[x.length - 1] >= b && x.length <= 7 && new Set(x).size === x.length, x.join()); }
  const labels = [...Array(90)].map((_, i) => `d${i}`);
  const el = lineChart([{ name: 'kg', color: '#000', values: labels.map((_, i) => 80 - i / 45) }], { labels, dec: 1, name: 'Gewicht' });
  const text = [...el.querySelectorAll('.axis')].map((x) => x.textContent); eq(text.filter((x) => /^d/.test(x)).join(), 'd0,d30,d59,d89');
  ok(/^Gewicht: kg 78,0, gedaald van 80,0 op d0\.$/.test(el.querySelector('svg').getAttribute('aria-label')), el.querySelector('svg').getAttribute('aria-label'));
  ok(/3,0 uur van 5,0 uur gepland/.test(barChart([{ label: 'w1', plan: 5, done: 3 }], { unit: 'u', name: 'Uren per week' }).querySelector('svg').getAttribute('aria-label')));
});
t('duur in de app: één schrijfwijze, namen voor de kalender blijven gelijk', () => {
  eq([30, 60, 90, 225].map(fmtHours).join(), '30 min,1u,1u30,3u45');
  eq(make({ fn: 'z2', min: 45, indoor: true }).name, "Z2 duur 45' (binnen)");
});

// Twaalf weken rustige ritten op di, do en za; f past de laatste n ritten aan.
const T0 = '2027-07-01';
const rideAt = (d, x = {}) => ({ type: 'Ride', start_date_local: `${addDays(T0, -d)}T09:00:00`, moving_time: 3600, average_heartrate: 130, icu_weighted_avg_watts: 160, icu_ftp: 240, ...x });
const block = (weeks = 12, edit = () => ({})) => [...Array(weeks).keys()].flatMap((w) => [1, 3, 5].map((d) => w * 7 + d)).map((d, i) => rideAt(d, { ...(d % 7 === 5 ? { moving_time: 10800, decoupling: 4 } : {}), ...edit(d, i) }));
const nights = (now, was) => [...Array(35).keys()].map((d) => ({ id: addDays(T0, -d), ...(d < 7 ? now : was) }));
t('hardere blok: alleen wie bijna elke week trainde en het bijhoudt', () => {
  const r = (acts, x = {}) => readiness({ acts, today: T0, ...x });
  eq(r(block()).ok, true); eq(r(block(9)).ok, true); eq(r(block(8)).why, 'weken'); eq(r([]).why, 'weken');
  eq(r(block(), { pain: true }).why, 'blessure'); eq(r(block(), { tired: true }).why, 'herstel');
  eq(r(block(12, (d) => (d < 14 ? { feel: 4 } : {}))).why, 'gevoel');
  eq(r(block(12, (d) => (d < 28 ? { average_heartrate: 142 } : {}))).why, 'hart');
  eq(r(block(12, (d) => (d < 28 ? { average_heartrate: 125 } : {}))).ok, true);
  eq(r(block(12, (d) => (d % 7 === 5 ? { decoupling: 11 } : {}))).why, 'lang');
  // Eén rit zegt niets, warmte ook niet, en binnen telt apart van buiten.
  eq(r(block(12, (d) => (d === 1 ? { average_heartrate: 160 } : {}))).ok, true);
  eq(r(block(12, (d) => (d < 28 ? { average_heartrate: 142, average_temp: 31 } : {}))).ok, true);
  eq(r(block(12, (d) => (d < 28 ? { average_heartrate: 142, type: 'VirtualRide' } : {}))).ok, true);
  // Zonder hartslag of vermogen telt alleen of je het volhield.
  const bare = r(block(12, () => ({ average_heartrate: null, icu_weighted_avg_watts: null, decoupling: null }))); eq(bare.ok, true); eq(bare.body, false);
  const runs = block(12, (d) => ({ type: 'Run', average_speed: 3, ...(d < 28 ? { average_heartrate: 142 } : {}) })); eq(r(runs, { run: true }).why, 'hart'); eq(r(runs).why, 'weken');
});
t('hardere blok: hart werkt drie trainingen op rij harder, dan rustiger', () => {
  const drop = (n) => beatDrop(block(12, (d, i) => (i < n ? { average_heartrate: 142 } : {})), T0);
  eq(drop(0), null); eq(drop(2), null); ok(drop(3) > 0.05, drop(3)); eq(drop(7), null, 'daarna is het je nieuwe gewoon');
  eq(assess({ beat: 0.08 }).level, 'oranje'); ok(/^Je hart/.test(plainReason(assess({ beat: 0.08 }).reasons[0])));
  eq(assess({ beat: null }).level, 'groen');
});
t('Herstelweek eerder: alleen als je minder goed herstelt dan je zelf gewend bent, op twee van de drie metingen', () => {
  const is = (now, was, acts = []) => lessRested(nights(now, was), acts, T0).join();
  eq(is({ hrv: 50, sleepSecs: 6 * 3600 }, { hrv: 60, sleepSecs: 7 * 3600 }), 'hart,slaap'); eq(is({ hrv: 50 }, { hrv: 60 }), 'hart', 'één meting is niet genoeg voor twee');
  eq(is({ hrv: 60, sleepSecs: 5.4 * 3600, sleepScore: 48 }, { hrv: 60, sleepSecs: 5.5 * 3600, sleepScore: 50 }), '', 'altijd al slecht slapen telt niet'); eq(is({ restingHR: 55, sleepScore: 60 }, { restingHR: 50, sleepScore: 75 }), 'hart,slaap');
  const calm = weekStart(addDays(T0, -15)); const list = [...Array(35).keys()].map((i) => { const id = addDays(T0, -i); const easy = id >= calm && id < addDays(calm, 7); return { id, hrv: easy ? 75 : 55, sleepSecs: (easy ? 9 : 7) * 3600 }; }).map((w, i) => (i < 7 ? { ...w, hrv: 53, sleepSecs: 6.8 * 3600 } : w));
  eq(lessRested(list, [], T0, false, [calm]).join(), '', 'je herstelweek telt niet mee in wat gewoon is'); ok(lessRested(list, [], T0).includes('hart'), 'zonder die regel leek een gewone week slecht');
  eq(is({}, {}), ''); eq(lessRested([], [], T0).join(), ''); eq(is({ hrv: 50 }, { hrv: 60 }, block(12, (d) => (d < 14 ? { feel: 4 } : {}))), 'hart,training');
});
t('Herstelweek eerder: één week naar voren, nooit twee op rij, nooit meer dan vier zware weken, en wat geweest is blijft staan', () => {
  const run = { ...restPlan, eventSport: 'Run', eventKm: 42.2, eventHm: '', eventDate: '2027-09-05', runBase: 'weekly', mids: [] }; let moved = 0;
  for (const s of [restPlan, { ...restPlan, mids: [] }, { ...restPlan, holidays: false, mids: [] }, run]) {
    const was = season(s);
    for (const w of was) for (const t0 of [addDays(w.start, -1), w.start]) {
      const to = earlyRestAt(s, t0); if (!to) continue; moved++; eq(to.w, w.start);
      const now = season({ ...s, earlyRest: [to] }); const at = (k) => now[w.idx + k];
      ok(was[w.idx + 1].recovery && at(0).recovery && at(0).early === true && !at(1).recovery && !at(-1).recovery, `${w.start} schuift één week`);
      eq(now.slice(0, w.idx).map((x) => Number(x.recovery)).join(''), was.slice(0, w.idx).map((x) => Number(x.recovery)).join(''), `${w.start}: de weken ervoor blijven`);
      let n = 0; now.forEach((x, i) => { ok(!(x.recovery && now[i + 1]?.recovery), `twee op rij ${x.start}`); n = x.recovery || x.mid || x.past || !['basis', 'opbouw', 'specifiek'].includes(x.phase) || x.start < '2027-01-11' ? 0 : n + 1; ok(n <= 4 || s.holidays, `${n} zware weken bij ${x.start}, geschoven ${w.start}`); });
      ok(now.filter((x) => x.dress).length <= 1 && !now.some((x) => x.dress && x.recovery), 'generale repetitie'); eq(earlyRestAt({ ...s, earlyRest: [to] }, t0), null, 'niet nog eens'); eq(earlyRestAt({ ...s, earlySkip: w.start }, t0), null, 'je hield je plan');
      for (const x of now) { const d = generateWeek(x, { ...s, earlyRest: [to] }, 1).days.flatMap((y) => y.sessions); ok(d.length, x.start); if (x.early === true) ok(!d.some((y) => y.slot === 'ride' && !/long/.test(y.spec.fn) && make(y.spec).hard), `rustig in ${x.start}`); }
      eq(earlyRestAt(s, addDays(w.start, 2)), null, 'woensdag niet meer');
    }
  }
  ok(moved >= 20, `genoeg gevallen: ${moved}`);
});
t('Goud: voor de bergen in de lange basis elke paar weken een tweede stevige training, binnen je uren en nooit twee dagen achter elkaar', () => {
  const f = [0, 60, 0, 60, 0, 60, 180]; const s = { ...DEFAULT_SETTINGS, planStart: '2026-12-28', holidays: false, kidsMode: 'never', mids: [], avail: { free: f, kids: f }, grow: '2026-12-28', rideNow: 120, rideBase: 'regular', fit: [{ from: '2026-12-28', ride: 120, long: 120, week: 260, step: 15, ease: [] }], eventKm: 216, eventHm: 4400, eventDate: '2027-09-05' };
  const look = (x, level = 1) => season(x).filter((w) => w.phase === 'basis').map((w) => ({ w, r: generateWeek(w, x, level).days.flatMap((d) => d.sessions.filter((y) => y.slot === 'ride').map((y) => ({ d: d.d, ...make(y.spec) }))) }));
  const two = (list) => list.filter(({ r }) => r.filter((y) => y.hard).length === 2);
  for (const place of [1, 2, 3]) { setGold('2026-12-28', place); try {
    const list = two(look(s)); eq(list.map(({ w }) => w.number).join(), '6,10,14', `plek ${place}`);
    for (const { w, r } of list) { const d = r.filter((y) => y.hard).map((y) => y.d); ok(d[1] - d[0] >= 2 && d[1] < 5, d.join()); ok(r.reduce((n, y) => n + y.minutes, 0) <= 360, `week ${w.number} past`); }
    eq(two(look(s, 0.95)).length, 0, 'gaat het even minder, dan niet'); eq(two(look({ ...s, eventHm: 1000 })).length, 0, 'alleen voor de bergen'); eq(two(look({ ...s, injury: { on: true, kind: 'rug' } })).length, 0, 'niet met een blessure');
  } finally { setGold(''); } }
  eq(two(look(s)).length, 0, 'zonder goud blijft het zoals het was');
});
t('herstel over een week: HRV, anders rusthartslag, en slaap', () => {
  eq(worn(nights({ hrv: 50 }, { hrv: 60 }), T0), true); eq(worn(nights({ hrv: 58 }, { hrv: 60 }), T0), false);
  eq(worn(nights({ restingHR: 56 }, { restingHR: 50 }), T0), true); eq(worn(nights({ hrv: 60, restingHR: 56 }, { hrv: 60, restingHR: 50 }), T0), false);
  eq(worn(nights({ sleepSecs: 5.5 * 3600 }, {}), T0), true); eq(worn([], T0), false);
});
t('meer watt per hartslag is geen "fitter" als het zwaar voelde of je moe bent', () => {
  const q = { kind: 'quality', load: 60, minutes: 60 }; const hist = [1, 2, 3].map(() => ({ average_heartrate: 140, icu_weighted_avg_watts: 200 }));
  const a = { average_heartrate: 140, lthr: 160, icu_weighted_avg_watts: 215 };
  eq(analyzeRide(a, q, hist).verdict, 'licht'); eq(analyzeRide({ ...a, feel: 5 }, q, hist).verdict, 'goed'); eq(analyzeRide(a, q, hist, { tired: true }).verdict, 'goed');
});
t('FTP-test vervalt alleen als een lange, verse inspanning je FTP bevestigt', () => {
  const k = (x, d = 10) => ftpKnown([rideAt(d, { icu_pm_ftp: 242, icu_pm_ftp_secs: 1200, ...x })], T0, 240);
  eq(k({}), true); eq(k({}, 40), false); eq(k({ icu_pm_ftp_secs: 200 }), false); eq(k({ icu_pm_ftp: 265 }), false); eq(k({ icu_pm_ftp: 215 }), false); eq(ftpKnown([], T0, 240), false);
  const s = { ...DEFAULT_SETTINGS }; const all = season(s); const tests = all.filter((w) => w.ftpTest).map((w) => w.start);
  eq(season({ ...s, noTest: { [tests[1]]: true } }).filter((w) => w.ftpTest).map((w) => w.start).join(), tests.filter((_, i) => i !== 1).join());
});
t('hardere blok in het schema: korte harde intervallen, om de drie weken een klimblok', () => {
  const s = { ...DEFAULT_SETTINGS }; const hardS = { ...s, ready: [{ from: s.planStart, ok: true, why: null }] };
  const fns = (x, ph) => season(x).filter((w) => w.phase === ph && !w.recovery && !w.mid && !w.ftpTest && !w.hornTest).map((w) => generateWeek(w, x).days.flatMap((d) => d.sessions).map((y) => y.spec.fn).filter((f) => ['vo2', 'hiit', 'climb', 'sweetspot', 'threshold', 'tempo'].includes(f)));
  for (const ph of ['basis', 'opbouw']) eq(JSON.stringify(fns(hardS, ph)), JSON.stringify(fns(s, ph)), ph);
  const spec = fns(hardS, 'specifiek'); ok(spec.some((x) => x.includes('vo2')), JSON.stringify(spec)); ok(!spec.flat().includes('sweetspot')); ok(!fns(s, 'specifiek').flat().includes('vo2'));
  eq(JSON.stringify(fns({ ...s, ready: [{ from: s.planStart, ok: false, why: 'weken' }] }, 'specifiek')), JSON.stringify(fns(s, 'specifiek')));
  for (const kidsMode of ['always', 'alternate']) for (const p of season({ ...hardS, kidsMode })) for (const d of generateWeek(p, { ...hardS, kidsMode }).days) for (const x of d.sessions) ok(make(x.spec).minutes >= 0);
});
t('lange rit in de laatste weken: klimwerk aan het eind, even lang als eerst', () => {
  for (const min of [150, 180, 240, 330, 360]) for (const lvl of [0, 1, 2, 3]) {
    const r = make({ fn: 'long', phase: 'specifiek', min, lvl }); eq(r.minutes, min, `${min}/${lvl}`);
    const i = r.blocks.findIndex((b) => /Tempo/.test(b.title)); eq(i, r.blocks.length - 2); ok(r.blocks[i - 1].steps[0].m >= 30);
  }
});

// ---- schema naar je doel, slaap en de blokken aan het eind
const landS = (km, hm, x = {}) => ({ ...DEFAULT_SETTINGS, eventName: 'Test', eventShort: 'Test', eventKm: km, eventHm: hm, kidsMode: 'never', ...x });
const okS = (s) => ({ ...s, ready: [{ from: s.planStart, ok: true, why: null }] });
const spec1 = (s, w) => generateWeek(w, s).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride').map((x) => x.spec);
t('soort tocht uit hoogtemeters per kilometer', () => {
  eq(terrain(216, 4400), 'berg'); eq(terrain(240, 2715), 'heuvel'); eq(terrain(100, 300), 'vlak'); eq(terrain(100, ''), null); eq(terrain(0, 500), null);
  eq(goalLand({ eventSport: 'Run', eventKm: 42.2, eventHm: 900 }), null);
});
t('laatste weken naar je doel: bergen om de week klimmen, heuvels om de drie weken', () => {
  const climbs = (s) => season(s).filter((w) => w.phase === 'specifiek' && !w.recovery && !w.mid).map((w) => hardFns(w, goalLand(s)).some((x) => x.fn === 'climb'));
  eq(climbs(okS(landS(200, 4000, { mids: [] }))).slice(0, 6).join(), 'false,true,false,true,false,true');
  eq(climbs(okS(landS(200, 2200, { mids: [] }))).slice(0, 6).join(), 'false,false,true,false,false,true');
  // Zonder hoogtemeters geen soort: alles blijft algemeen.
  for (const w of season(landS(200, null))) for (const x of spec1(landS(200, null), w)) ok(!x.land || w.toMid, JSON.stringify(x));
  // Vlak: nergens een klimblok dat klimmen heet, ook niet zonder het hardere blok.
  const f = landS(150, 400, { mids: [] });
  for (const s of [f, okS(f)]) for (const w of season(s).filter((x) => x.phase === 'specifiek')) for (const x of spec1(s, w)) ok(!/klim/i.test(make(x).name), make(x).name);
});
t('op weg naar een tussentocht lijkt de zware training daarop, even vaak', () => {
  const mk = (hm, km = 150) => landS(216, 4400, { mids: [{ name: 'Eigen tocht', date: '2027-04-17', km, ...(hm ? { hm } : {}) }] });
  const Q = ['hiit', 'climb', 'sweetspot', 'threshold', 'tempo', 'vo2'];
  const get = (s) => season(s).filter((w) => w.toMid && !w.recovery && !w.ftpTest && !w.hornTest && !w.mid).map((w) => spec1(s, w).filter((x) => Q.includes(x.fn)));
  const none = get(mk(0)); const hill = get(mk(1900)); const berg = get(mk(3000)); const flat = get(mk(500));
  ok(none.length >= 4); for (const l of [hill, berg, flat]) eq(l.map((x) => x.length).join(), none.map((x) => x.length).join(), 'geen extra zware training');
  ok(!none.flat().some((x) => x.land)); ok(hill.flat().filter((x) => x.fn === 'hiit').length >= none.flat().filter((x) => x.fn === 'hiit').length, 'minstens zoveel korte klimmetjes');
  ok(berg.flat().some((x) => x.land === 'berg')); ok(flat.flat().some((x) => x.land === 'vlak'));
  // Een bekende tocht zonder hoogtemeters in je plan: opgezocht.
  eq(midGoals({ ...DEFAULT_SETTINGS, mids: [{ name: 'Amstel Gold Race toerversie', date: '2027-04-17', km: 240 }] })[0].hm, 2715);
  // Valt hij in de laatste weken, dan gaat je einddoel voor.
  const late = landS(216, 4400, { mids: [{ name: 'Vlak', date: '2027-07-25', km: 150, hm: 300 }] });
  for (const w of season(late).filter((x) => x.phase === 'specifiek')) for (const x of spec1(late, w)) ok(x.land !== 'vlak');
});
t('klimblokken groeien naar een halfuur en passen in je tijd', () => {
  const c = (min, lvl, land = 'berg') => make({ fn: 'climb', min, lvl, land, phase: 'specifiek' });
  eq([0, 1, 2, 3].map((l) => c(60, l).name.match(/x(\d+)/)[1]).join(), '15,15,17,17', 'in een uur twee blokken van 15, later 17'); eq([0, 1, 2, 3].map((l) => c(90, l).name.match(/x(\d+)/)[1]).join(), '15,25,25,25', 'met anderhalf uur langere blokken'); eq(c(45, 3).name.includes("2x12'"), true, 'in drie kwartier twee blokken van 12');
  for (const land of ['berg', 'vlak', undefined]) for (const min of [45, 60, 75, 90, 120, 150]) for (const lvl of [0, 1, 2, 3]) { const m = c(min, lvl, land).minutes; ok(m <= min + 5, `${land} ${min}/${lvl}: ${m}`); }
});
t('lange rit lijkt aan het eind op je doel en blijft even lang', () => {
  for (const land of ['berg', 'heuvel', 'vlak']) for (const min of [150, 240, 360]) for (const lvl of [0, 1, 2, 3]) {
    const r = make({ fn: 'long', phase: 'specifiek', min, lvl, land }); const old = make({ fn: 'long', phase: 'specifiek', min, lvl });
    eq(r.minutes, min, `${land} ${min}/${lvl}`); ok(r.blocks[1].steps[0].m >= 30); ok(Math.abs(r.load / old.load - 1) < 0.08, `${land} ${lvl}: belasting ${r.load} tegen ${old.load}`);
  }
  eq(plain(make({ fn: 'long', phase: 'specifiek', min: 180, land: 'berg', dress: true })), 'Lange rit met lange klimblokken, generale repetitie'); eq(plain(make({ fn: 'long', min: 120, dress: true })), 'Lange rit, generale repetitie');
});
t('generale repetitie: één lange rit, 3 of 4 weken voor je doel', () => {
  for (const kidsMode of ['never', 'always', 'alternate']) {
    const s = landS(216, 4400, { mids: [], kidsMode }); const all = season(s); const d = all.filter((w) => w.dress); eq(d.length, 1, kidsMode);
    ok([3, 4].includes(all.length - 1 - d[0].idx)); ok(!d[0].recovery); eq(spec1(s, d[0]).filter((x) => x.dress).length, 1);
    if (kidsMode === 'alternate') ok(!d[0].kids);
  }
  eq(season(landS(216, 4400, { mids: [{ name: 'X', date: '2027-08-08', km: 150 }] })).filter((w) => w.dress).length, 0, 'een tocht kort ervoor is je generale');
  eq(season({ ...DEFAULT_SETTINGS, eventSport: 'Run', eventKm: 42.2 }).filter((w) => w.dress).length, 0);
});
t('een nacht telt als één signaal: score, anders wat je zelf zegt', () => {
  const a = (x) => assess(x); eq(a({ sleepH: 5, sleepScore: 40 }).reasons.length, 1); eq(a({ sleepH: 8, sleepScore: 55 }).level, 'oranje'); eq(a({ sleepH: 8, sleepScore: 60 }).level, 'groen');
  eq(a({ sleepH: 8, sleepFelt: 'slecht' }).level, 'oranje'); eq(a({ sleepFelt: 'slecht' }).level, 'oranje'); eq(a({ sleepH: 8, sleepScore: 85, sleepFelt: 'slecht' }).level, 'groen', 'de score gaat voor');
  eq(a({ sleepH: 8, sleepFelt: 'matig' }).level, 'groen'); eq(a({ sleepH: 6.2, sleepFelt: 'matig' }).level, 'oranje'); eq(a({ sleepH: 8, sleepFelt: 'matig', rhr: 54, rhrBase: 50 }).level, 'oranje');
  eq(a({ sleepH: 8, sleepFelt: 'matig', rhr: 56, rhrBase: 50 }).reasons.length, 1); eq(a({}).level, 'groen', 'niets bekend is geen slecht nieuws');
  for (const x of [{ sleepScore: 40 }, { sleepFelt: 'slecht' }, { sleepH: 6.2, sleepFelt: 'matig' }]) ok(/^Je sliep/.test(plainReason(a(x).reasons[0])));
  eq(sleptWell({ hours: 8 }), false); eq(sleptWell({ hours: 8, score: 82 }), true); eq(sleptWell({ hours: 8, score: 70 }), false); eq(sleptWell({ hours: 5, felt: 'goed' }), false); eq(sleptWell({ felt: 'goed' }), true);
  eq([95, 82, 60, 59].map(scoreWord).join(), 'uitstekend,goed,redelijk,slecht');
  eq(worn(nights({ sleepScore: 50, sleepSecs: 7 * 3600 }, {}), T0), true); eq(worn(nights({ sleepScore: 75 }, {}), T0), false);
  const felt = (n) => Object.fromEntries([...Array(n)].map((_, i) => [addDays(T0, -i), 'slecht'])); eq(worn([], T0, felt(4)), true); eq(worn([], T0, felt(3)), false);
});
t('zwaar gevoel telt bij rustige trainingen, zone 2 gaat voor op de hele rit', () => {
  const base = { moving_time: 3600, average_heartrate: 130, icu_weighted_avg_watts: 150, icu_ftp: 240 };
  eq(heavyFeel({ ...base, icu_rpe: 8 }), true); eq(heavyFeel({ ...base, icu_rpe: 5 }), false); eq(heavyFeel({ ...base, icu_weighted_avg_watts: 215, icu_rpe: 8 }), false, 'intervallen horen zwaar te zijn');
  const easy = { kind: 'easy', load: 40, minutes: 60 }; eq(analyzeRide({ ...base, lthr: 165, icu_rpe: 8 }, easy).verdict, 'zwaar'); eq(analyzeRide({ ...base, lthr: 165 }, easy).verdict, 'goed');
  const z = (d) => ({ icu_power_hr_z2: d < 28 ? 1 : 1.2, icu_power_hr_z2_mins: 40 }); eq(readiness({ acts: block(12, z), today: T0 }).why, 'hart');
  eq(readiness({ acts: block(12, (d) => (d < 28 ? z(d) : {})), today: T0 }).ok, true, 'zone 2 nooit met de hele rit vergelijken');
});
t('blokken aan het eind van de lange rit', () => {
  const iv = (list) => [{ type: 'WORK', start_time: 0, moving_time: 900, average_watts: 120 }, ...list.map(([w, hr], i) => ({ type: 'WORK', start_time: 9000 + i * 1800, moving_time: 1200, average_watts: w, average_heartrate: hr }))];
  ok(/even sterk/.test(lateBlocks(iv([[200, 150], [198, 153]])))); ok(/10% minder hard/.test(lateBlocks(iv([[200, 150], [180, 153]])))); ok(/hart moest/.test(lateBlocks(iv([[200, 140], [200, 155]]))));
  eq(lateBlocks([]), null); eq(lateBlocks(iv([[200, 150]])), null); eq(lateBlocks(iv([[null, 150], [null, 150]])), null, 'zonder vermogen niets te zeggen');
});


t('Body Battery: laag telt alleen op een nacht met slaapuren', () => {
  const S = 7 * 3600; const list = (v, sleep = S, was = 80, n = 28) => [{ id: T0, BodyBatteryMax: v, sleepSecs: sleep }, ...[...Array(n)].map((_, i) => ({ id: addDays(T0, -i - 1), BodyBatteryMax: was, sleepSecs: S }))];
  // Je eigen bandbreedte: slecht is je zwakste één op de vijf nachten, goed vanaf je middelste nacht.
  const nights = (vals, now = 70) => [{ id: T0, BodyBatteryMax: now, sleepSecs: S }, ...vals.map((v, i) => ({ id: addDays(T0, -i - 1), BodyBatteryMax: v, sleepSecs: S }))];
  const mix = [40, 50, 55, 60, 65, 70, 72, 76, 78, 80, 85, 88, 90, 92, 95]; const b = chargeBand(nights(mix), T0);
  eq([b.n, b.lo, b.normal, b.hi].join(), '15,59,76,76'); const at = (v) => charge(nights(mix, v), T0);
  eq(at(58).low, true); eq(at(59).low, false); eq(at(75).good, false); eq(at(76).good, true);
  // Heel gelijkmatig: pas slecht vanaf 10 punten onder normaal. Een laag normaal: onder 50 blijft slecht, en net erboven is niet goed.
  eq(charge(list(85, S, 95), T0).low, true); eq(charge(list(86, S, 95), T0).low, false); eq(charge(list(95, S, 95), T0).good, true);
  eq(charge(list(49, S, 45), T0).low, true); eq(charge(list(50, S, 45), T0).low, false); eq(charge(list(59, S, 45), T0).good, false); eq(charge(list(60, S, 45), T0).good, true);
  // Alleen de laatste zes weken tellen.
  eq(chargeBand(list(80, S, 80, 60), T0).n, 42); eq(chargeBand(list(80, S, 80, 13), T0).lo, undefined);
  eq(charge(list(20, null), T0), null, 'geen slaapuren: horloge niet om'); eq(charge(list(null), T0), null); eq(charge([], T0), null);
  // Nachten zonder slaap tellen ook niet mee voor je normaal, en de eerste veertien nachten oordeelt de app niet.
  eq(charge([...list(50), ...[...Array(28)].map((_, i) => ({ id: addDays(T0, -i - 1), BodyBatteryMax: 20 }))], T0).normal, 80);
  eq(charge(list(20, S, 80, 13), T0), null, 'eerst veertien nachten meten'); ok(charge(list(20, S, 80, 14), T0).low);
  const low = { value: 40, low: true }; const a = (x) => assess({ sleepH: 8, ...x });
  eq(a({ charge: low }).level, 'oranje'); eq(plainReason(a({ charge: low }).reasons[0]), 'Je sliep slecht'); eq(a({ charge: { value: 80, low: false } }).level, 'groen');
  eq(a({ charge: low, sleepH: 5 }).reasons.length, 1, 'kort en laag is één signaal'); eq(a({ charge: low, sleepFelt: 'goed' }).level, 'groen', 'je eigen gevoel gaat voor'); eq(a({ charge: low, sleepFelt: 'matig' }).level, 'groen'); eq(a({ charge: low, sleepScore: 85 }).level, 'groen', 'de slaapscore gaat voor');
  const wk = (k) => [...list(80), ...[]].map((w) => ({ ...w, BodyBatteryMax: w.id > addDays(T0, -k) ? 40 : 80 })); eq(worn(wk(4), T0), true); eq(worn(wk(3), T0), false);
  eq(worn(wk(4), T0, { [T0]: 'goed' }), false, 'jouw antwoord telt boven de batterij');
});

t('Klopt de meting: elke reden van de coach hoort bij een meting, en bij de juiste vraag', () => {
  const day = (c) => { const d = {}; noteDay(d, T0, assess(c)); return d[T0]; }; const q = (c) => questions(day(c)).join();
  const sig = (c) => day(c).s.join();
  eq(sig({ hrv: 40, hrvBase: 60 }), 'hrv'); eq(sig({ rhr: 60, rhrBase: 50 }), 'rust'); eq(sig({ beat: 0.08 }), 'hart'); eq(sig({ sleepH: 5 }), 'slaap');
  eq(sig({ sleepH: 8, sleepScore: 40 }), 'slaap'); eq(sig({ sleepH: 8, charge: { value: 40, low: true } }), 'batterij'); eq(sig({ tsb: -35 }), 'vorm');
  eq(sig({ rug: 7 }), 'zelf'); eq(sig({ sleepFelt: 'slecht' }), 'zelf');
  eq(q({ sleepH: 5 }), 'slaap'); eq(q({ sleepH: 8, charge: { value: 40, low: true } }), 'slaap'); eq(q({ rhr: 60, rhrBase: 50 }), '', 'geen vraag naar de oorzaak');
  eq(q({ sleepH: 5, hrv: 40, hrvBase: 60 }), 'slaap'); eq(q({ tsb: -25 }), ''); eq(q({ rug: 7 }), ''); eq(questions(undefined).length, 0);
});

t('Klopt de meting: sliep je goed, dan telt de slaapmeting vandaag niet mee en de rest wel', () => {
  const lvl = (c, q) => assess(corrected(c, q)).level;
  for (const c of [{ sleepH: 5 }, { sleepH: 8, sleepScore: 40 }, { sleepH: 8, charge: { value: 40, low: true } }]) { eq(lvl(c, {}), 'oranje'); eq(lvl(c, { slaap: 'ja' }), 'oranje'); eq(lvl(c, { slaap: 'nee' }), 'groen'); }
  eq(lvl({ sleepH: 5, tsb: -25 }, { slaap: 'nee' }), 'oranje'); eq(lvl({ rhr: 60, rhrBase: 50 }, { slaap: 'nee' }), 'oranje', 'goed geslapen maakt je hartslag niet lager');
  const d = {}; noteDay(d, T0, assess({ sleepH: 5 })); d[T0].q = { slaap: 'nee' }; eq(noteDay(d, T0, assess({ sleepH: 5 })), false); eq(noteDay(d, T0, assess({ sleepH: 5, tsb: -25 })), true); eq(d[T0].q.slaap, 'nee', 'je antwoord blijft staan');
});

t('Eigen grenzen: berekend uit hoeveel jouw waarden schommelen', () => {
  const well = (rh, hv, n = 30) => [...Array(n)].map((_, i) => ({ id: addDays(T0, -i - 1), restingHR: rh(i), hrv: hv(i) }));
  const even = ownLimits(well(() => 50, () => 60), T0); eq([even.rust, even.hrv].join(), '4,0.1', 'heel gelijkmatig: de kleinste grens');
  const wild = ownLimits(well((i) => 50 + (i % 5) * 3, (i) => 60 - (i % 5) * 5), T0); eq(wild.rust, 6); ok(wild.hrv > 0.15 && wild.hrv <= 0.25);
  eq(ownLimits(well((i) => 50 + (i % 5) * 9, () => 60), T0).rust, 8, 'nooit ruimer dan 8'); eq(ownLimits(well(() => 50, () => 60, 13), T0).rust, 5, 'te weinig dagen: de vuistregel'); eq(ownLimits([], T0).hrv, 0.15);
  eq(ownLimits([], T0, { rust: true, hrv: true, batterij: true }).rust, 7);
  const c = { rhr: 56, rhrBase: 50 }; eq(assess(c).level, 'oranje'); eq(assess({ ...c, limits: { rust: 7 } }).level, 'groen'); eq(assess({ rhr: 54, rhrBase: 50, limits: { rust: 4 } }).level, 'oranje');
  eq(assess({ hrv: 50, hrvBase: 60, limits: { hrv: 0.2 } }).level, 'groen'); eq(assess({ hrv: 50, hrvBase: 60 }).level, 'oranje');
});

t('Eigen grenzen: pas een voorstel na acht dagen waarop de meting meestal te vroeg waarschuwde', () => {
  const at = (i) => addDays(T0, -i); const make8 = (n, moe) => { const d = {}; const r = {}; for (let i = 0; i < n; i++) { d[at(i)] = { l: 'oranje', s: ['rust'] }; r[at(i)] = i < moe ? 'moe' : 'normaal'; } return [d, r]; };
  eq(widen(...make8(7, 0)), null); eq(widen(...make8(8, 3)).key, 'rust'); eq(widen(...make8(8, 4)), null, 'de helft klopte: niets veranderen');
  eq(widen(...make8(8, 0), { rust: true }), null, 'hooguit één stap'); eq(widen(...make8(8, 0), {}, { rust: at(3) }), null, 'na je besluit opnieuw tellen');
  const [d, r] = make8(8, 0); d[at(0)].q = { oorzaak: 'alcohol' }; d[at(1)].s = ['rust', 'slaap']; eq(proof(d, r, 'rust').n, 6);
  eq(proof({ [T0]: { l: 'oranje', s: ['batterij'], q: { slaap: 'nee' } } }, {}, 'batterij').early, 1, 'jouw antwoord telt ook zonder rit');
});

t('Lange blokken: watts tegenover hartslag, vergeleken met je eigen eerdere blokken', () => {
  const iv = (secs, w, hr, start = 0) => ({ type: 'WORK', moving_time: secs, average_watts: w, average_heartrate: hr, start_time: start });
  eq(JSON.stringify(longBlocks([iv(600, 200, 150, 900), iv(300, 260, 165), iv(600, 201, 148, 100), { ...iv(600, 120, 110), type: 'RECOVERY' }, iv(600, 200, null)])), '[[600,201,148],[600,200,150]]');
  const st = (now, extra = {}) => ({ n: { d: T0, b: now, ...extra }, ...Object.fromEntries([7, 14, 21].map((i) => [i, { d: addDays(T0, -i), b: [[600, 200, 150], [600, 200, 150]] }])) });
  const j = (now, heavy, extra) => judgeBlocks('n', st(now, extra), heavy);
  eq(j([[600, 200, 150]]).q, 'normaal'); eq(j([[600, 200, 160]]).q, 'moe'); eq(j([[600, 200, 160]]).norm, 150); eq(j([[600, 200, 142]]).q, 'fit'); eq(j([[600, 200, 142]], true).q, 'moe', 'lage hartslag en zwaar: ook moe');
  eq(j([[600, 205, 151], [600, 180, 151]]).q, 'moe', 'je watts zakten weg'); eq(j([[600, 205, 151], [600, 180, 138]]).q, 'normaal', 'een lichter blok aan het eind is geen vermoeidheid'); eq(j([[600, 206, 154]]).q, 'normaal', 'iets meer watt telt mee');
  eq(j([[600, 240, 160]]), null, 'andere watts: niet te vergelijken'); eq(j([[2400, 200, 160]]), null, 'veel langer blok'); eq(j([[600, 200, 160]], false, { in: true }), null, 'binnen niet met buiten'); eq(j([[600, 200, 160]], false, { hot: true }), null, 'warmte'); eq(j([]), null); eq(judgeBlocks('x', {}), null);
  const two = st([[600, 200, 160]]); delete two[21]; eq(judgeBlocks('n', two), null, 'pas vanaf drie eerdere ritten');
  eq(blockLine(j([[600, 200, 160]])), 'Lange blokken: 200 watt bij hartslag 160. Normaal is dat 150: je was vermoeid.'); ok(/fitter/.test(blockLine(j([[600, 200, 142]])))); ok(/normaal voor jou/.test(blockLine(j([[600, 200, 150]])))); ok(/laatste blok ging 12% minder hard/.test(blockLine(j([[600, 205, 151], [600, 180, 151]]))));
  // Het oordeel stuurt de volgende training.
  const plan = { kind: 'quality', load: 60, minutes: 70 }; const a = { average_heartrate: 140, lthr: 160 };
  eq(analyzeRide(a, plan, [], { blocks: j([[600, 200, 160]]) }).verdict, 'zwaar'); eq(analyzeRide(a, plan, [], { blocks: j([[600, 200, 150]]) }).verdict, 'goed'); eq(analyzeRide(a, plan, [], { blocks: j([[600, 200, 142]]) }).verdict, 'licht');
  eq(swapAdj(0.2, 'goed', 'zwaar'), -1); eq(swapAdj(-1, 'zwaar', 'goed'), 0.2); eq(swapAdj(-2, 'goed', 'zwaar'), -2);
  ok(/vermoeid/.test(lookBack({ when: 'gisteren', kind: 'quality', verdict: 'zwaar', reasons: ['Hartslag gemiddeld 140, 88% van je drempel. Precies waar hij moet zitten.', blockLine(j([[600, 200, 160]]))], pick: (l) => l[0] }).small));
});

t('Rustige rit en de proef in de warming-up: uit je eigen ritten, voor elke gebruiker anders', () => {
  const ride = (i, w, hr, x = {}) => ({ id: `r${i}`, type: 'VirtualRide', start_date_local: `${addDays(T0, -i)}T10:00:00`, moving_time: 3600, icu_weighted_avg_watts: w, average_heartrate: hr, icu_ftp: 220, ...x });
  const old = [7, 14, 21].map((i) => ride(i, 143, 120));
  eq(beatOn(ride(0, 143, 121), old), 'normaal'); eq(beatOn(ride(0, 143, 130), old), 'moe'); eq(beatOn(ride(0, 143, 130), old.slice(1)), null); eq(beatOn(ride(0, 200, 150), old), null, 'geen rustige rit'); eq(beatOn(ride(0, 143, 130, { type: 'Ride' }), old), null);
  eq(JSON.stringify(warmTest(old, T0, 220, true)), '{"watts":145,"hr":122,"max":128}'); eq(warmTest(old, T0, 220, false), null, 'binnen telt niet voor buiten'); eq(warmTest(old.slice(1), T0, 220, true), null); eq(warmTest(old, T0, null, true), null);
  const other = [7, 14, 21].map((i) => ride(i, 200, 135, { icu_ftp: 300 })); eq(warmTest(other, T0, 300, true).watts, 195); eq(warmTest(other, T0, 300, true).hr, 132);
});
t('Niet elke dag een opmerking: lichte waarschuwingen alleen als het ertoe doet, en hooguit om de drie dagen', () => {
  const lvl = (c) => assess(c); const short = lvl({ sleepH: 5 }); const at = (i) => addDays(T0, -i);
  eq(speaks({}, T0, lvl({ sleepH: 8 }), true), false); eq(speaks({}, T0, short, true), true); eq(speaks({}, T0, short, false), false, 'rustige dag: niets te veranderen');
  for (const i of [1, 2, 3]) eq(speaks({ [at(i)]: { shown: true } }, T0, short, true), false); eq(speaks({ [at(4)]: { shown: true } }, T0, short, true), true); eq(speaks({ [at(1)]: { l: 'oranje' } }, T0, short, true), true, 'gisteren gezwegen telt niet');
  eq(speaks({ [T0]: { shown: true }, [at(1)]: { shown: true } }, T0, short, false), true, 'wat er vandaag staat, blijft staan');
  // Pijn, wat je zelf zegt en meerdere signalen: altijd.
  for (const c of [{ rug: 5 }, { sleepFelt: 'slecht' }, { sleepH: 5, tsb: -25 }, { tsb: -35 }]) eq(speaks({ [at(1)]: { shown: true } }, T0, lvl(c), false), true);
  // Slaap je elke nacht te kort, dan hoor je het hooguit één op de vier dagen.
  const d = {}; let n = 0; for (let i = 27; i >= 0; i--) { noteDay(d, at(i), short); if (speaks(d, at(i), short, true)) { d[at(i)].shown = true; n++; } } eq(n, 7);
});

t('versie 109: rustig begin met lopen, generale repetitie buiten vrije weekenden, en nooit over je tijd heen', () => {
  const base = { ...structuredClone(DEFAULT_SETTINGS), eventName: 'Halve', eventShort: 'Halve', eventSport: 'Run', eventDate: '2027-09-05', eventKm: 21.1, eventHm: '', planStart: '2027-01-04', mids: [] };
  // Lopen en wandelen staat echt in de stappen, ook op je horloge.
  const s = { ...base, runBase: 'new' }; const w0 = season(s)[0];
  const runs = generateWeek(w0, s, 1).days.flatMap((d) => d.sessions).filter((x) => ['run', 'runlong'].includes(x.spec.fn)); ok(runs.length);
  for (const x of runs) { ok(x.spec.walk, x.spec.fn); const m = make(x.spec); ok(m.blocks.some((b) => b.n >= 2 && b.steps.map((q) => q.m).join() === '2,1'), m.name); ok(/wandelen/.test(m.text)); }
  for (let min = 20; min <= 60; min++) eq(make({ fn: 'run', min, walk: true }).minutes, min);
  // Je lange duurloop maakt geen sprongen, hoe weinig je nu ook loopt.
  for (const runKm of [5, 9]) for (const eventKm of [10, 21.1, 42.2]) {
    const q = { ...base, eventKm, runBase: 'some', runKm }; let best = 0;
    for (const w of season(q)) { const l = generateWeek(w, q, 1).days.flatMap((d) => d.sessions).find((x) => x.spec.fn === 'runlong')?.spec.min; if (!l) continue; if (best) ok(l - best <= 15, `${eventKm} km, week ${w.idx}: ${best} naar ${l}`); best = Math.max(best, l); }
  }
  // De generale repetitie valt niet in een weekend met een vrije feestdag als het anders kan.
  const a = { ...structuredClone(DEFAULT_SETTINGS), eventDate: '2027-04-17', eventKm: 240, eventHm: 2715, planStart: '2026-12-28', mids: [], holidays: true };
  const d = season(a).find((w) => w.dress); ok(d && !freeDay(addDays(d.start, 5)) && !freeDay(addDays(d.start, 6)), d?.start);
  // Blokken worden naar beneden afgerond.
  for (const fn of ['sweetspot', 'threshold']) for (let min = 60; min <= 120; min++) ok(make({ fn, min, lvl: 1 }).minutes <= min, `${fn} ${min}`);
  // Een tussendoel zonder naam telt nog niet mee.
  eq(midGoals({ ...a, mids: [{ draft: true, name: '', date: '2027-02-21', km: 150 }] }).length, 0); eq(midGoals({ ...a, mids: [{ name: '', date: '2027-02-21', km: 150 }] }).length, 1);
});

t('Na "gedaan" stelt de coach voor vandaag niets lichters meer voor', () => {
  ok(/Rustiger/.test(tiredGym.before), 'slecht geslapen: eerst mag het lichter'); ok(!/Kies je voor rustiger|minderen/.test(tiredGym.after), tiredGym.after.slice(0, 500));
  ok(tiredGym.undo && tiredGym.back, 'en je kunt het op Vandaag terugdraaien');
});
t('Wie nog niet elke week loopt: de lange loop is de langste, en alleen rustig', () => {
  for (const runBase of ['new', 'some']) for (const free of [[0, 45, 0, 45, 0, 0, 90], [0, 90, 60, 90, 0, 150, 210]]) {
    const ps = runPlans(runGoal(42.2, { runBase, runKm: 10, bikeMode: 'none', avail: { free, kids: free } })).slice(0, 4);
    for (const p of ps) {
      const runs = slotRides(p); const long = runs.find((x) => x.fn === 'runlong')?.min || 0; const rest = runs.filter((x) => x.fn !== 'runlong');
      ok(rest.every((x) => x.min < long && x.fn === 'run' || x.fn === 'runstrides'), `${runBase} week ${p.week.number}: ${runs.map((x) => x.fn + x.min)}`); ok(runs.length <= 3, 'hooguit drie keer');
    }
  }
});
t('Blessure matig: "Rustiger" is de gele knop en staat vooraan', () => { eq(hurtMid, 'Rustiger*,Houd het plan'); eq(hurtFine, '', 'gaat het goed, dan geen advies'); });
const noAns = await inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -21), eventDate: addDays(weekStart(localToday()), 209), kidsMode: 'never', mids: [], gymMode: 'none', holidays: false }, notes: [], act: async ({ doc, w }) => {
  const wait = () => new Promise((r2) => { setTimeout(r2, 80); }); const D = w.Date; const off = (3 - (new Date().getDay() + 6) % 7) * 864e5; // altijd donderdag: dan is er iets gemist
  w.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } };
  doc().querySelector('[data-tab=week]').click(); await wait();
  const no = [...doc().querySelectorAll('.card.fix button')].find((b) => b.textContent === 'Nee'); if (!no) return null; no.click(); await wait();
  return Object.keys(JSON.parse(w.localStorage.getItem('kbm.v1')).notDone || {}).length;
} });
t('Gemist zonder koppeling: na "Nee" vraagt de coach het niet nog eens', () => { eq(noAns, 1); });
t('Na "Rustiger" zegt de coach niet dat je plan blijft staan', () => { ok(/Rustige rit/.test(tiredRide.after), tiredRide.after.slice(0, 400)); ok(!/plan blijft staan/.test(tiredRide.after)); });
t('Een afgevinkte training verandert niet als je de week druk maakt', () => { eq(lockBusy.b, lockBusy.a); eq(lockBusy.c, lockBusy.a); });
t('Andere uren veranderen je voorbije weken niet, je komende wel', () => { eq(pastHours.n, 4); eq(pastHours.past2, pastHours.past); ok(pastHours.next2 !== pastHours.next); });
t('Veel doen in een herstelweek maakt je schema niet zwaarder', () => {
  eq(reviewWeek({ plannedLoad: 100, doneLoad: 170, rest: true }).newLevel, 1); ok(reviewWeek({ plannedLoad: 100, doneLoad: 170 }).newLevel > 1);
});
t('Na een lange zondag is maandag nooit zwaar', () => {
  for (const free of [[60, 0, 60, 0, 0, 75, 150], [60, 60, 60, 60, 60, 90, 180], [90, 0, 90, 0, 60, 0, 240]]) {
    const s = { ...DEFAULT_SETTINGS, eventSport: 'Ride', eventDate: '2027-06-06', eventKm: 200, planStart: '2027-01-04', gymMode: 'none', mids: [], holidays: false, avail: { free, kids: free } };
    let before = null;
    for (const w of season(s)) {
      const days = generateWeek(w, s).days; const mon = days[0].sessions.find((x) => x.slot === 'ride')?.spec;
      if (before && hardFn(before.spec.fn, before.phase) && mon && !w.ftpTest && !w.ftpTry) ok(!hardFn(mon.fn, w.phase), `week ${w.number}: ${before.spec.fn} op zondag, ${mon.fn} op maandag`);
      const sun = days[6].sessions.find((x) => x.slot === 'ride')?.spec; before = sun ? { spec: sun, phase: w.phase } : null;
    }
  }
});
t('Rustiger is nooit langer dan wat er stond', () => {
  for (const min of [45, 60, 70, 90, 120]) for (const fn of ['sweetspot', 'threshold', 'vo2']) {
    const day = { sessions: [{ slot: 'ride', spec: { fn, min, lvl: 1, phase: 'opbouw', indoor: true } }] };
    const out = adapt(day, { level: 'oranje', reasons: ['Slecht geslapen'] }, null); if (!out?.ride) continue;
    const a = make(day.sessions[0].spec).minutes; const b = make(out.ride).minutes;
    ok(b < a, `${fn} ${min}: ${a} wordt ${b}`);
  }
});
t('Begin je net met fietsen: vier weken lang hooguit drie ritten, en de lange is de langste', () => {
  const s = { ...DEFAULT_SETTINGS, eventSport: 'Ride', eventDate: '2027-09-05', eventKm: 150, planStart: '2027-01-04', grow: '2020-01-06', rideBase: 'starter', rideNow: 45, gymMode: 'none', mids: [], avail: { free: [60, 60, 60, 60, 60, 90, 180], kids: [60, 60, 60, 60, 60, 90, 180] } };
  for (const w of season(s).slice(0, 4)) {
    const rides = generateWeek(w, s).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride').map((x) => x.spec);
    const long = rides.find((x) => x.fn === 'long')?.min || 0;
    ok(rides.length <= 3, `week ${w.number}: ${rides.length} ritten`); ok(rides.every((x) => x.min <= long), `week ${w.number}: ${rides.map((x) => x.fn + x.min)}`);
  }
});
t('Een compliment past bij wat je deed', () => {
  const w = (x) => plainWeek({ compliance: 1 }, x);
  ok(/Sterke week/.test(w({ hours: 1 }))); ok(/anders dan gepland/.test(w({ hours: 1, missed: 3 }))); ok(/meeste is gelukt/.test(w({ hours: 0.86 }))); ok(/iets tussen/.test(w({ hours: 0.4, missed: 3 })));
});
t('Plan opent ook als je je langste rit zelf koos, met weinig en met veel uren', () => {
  for (const x of planOpen) { ok(/Alle weken/.test(x.text), x.text.slice(0, 200)); ok(/Je langste rit van de laatste weken duurde 3u10/.test(x.text), x.text.slice(0, 400)); ok(!/Je koos zelf/.test(x.text) && /Daar begint je schema|bouwt je schema daarop verder/.test(x.text), 'na drie weken tellen je ritten'); }
  ok(!/wordt stap voor stap langer/.test(planOpen[0].text), 'geen groei beloven die niet past'); ok(!/undefined|NaN/.test(planOpen.map((x) => x.text).join()), 'geen losse eindjes');
});
t('Goud: de gouden naam staat ook in de app en de widget, met de gewone naam erbij, en voor een ander niet', () => {
  eq(goldName('Hagelbui 2 x 10'), 'Hagelbui'); eq(goldName('Hardlopen: twee keer op stoom'), 'Twee keer op stoom'); for (const x of ['Sweet spot 3 x 10 min', 'Hardlopen', 'Lange rit']) eq(goldName(x), '');
  ok(/^Oefenrit voor je test/.test(nameRes[0]) && !/Parcours/.test(nameRes[0]), nameRes[0]); ok(/^Parcoursverkenning/.test(nameRes[1]) && /Oefenrit voor je test, binnen/.test(nameRes[1]), nameRes[1]);
  ok(/Parcoursverkenning/.test(wLook.gold) && /Oefenrit voor je test, binnen/.test(wLook.gold), wLook.gold); ok(!/Parcours/.test(wLook.goldNot) && /Oefenrit voor je test/.test(wLook.goldNot), wLook.goldNot);
});
t('Week: gemiste ritten in één vak met één gele knop, wat nog komt heet "nog", en goud toont de gewone naam klein', () => {
  for (const r of weekRes) { ok(/, nog \d+ training/.test(r.sum), r.sum); if (localToday() > addDays(weekStart(localToday()), 1)) { eq(r.cards, 1); ok(r.rows >= 2, `${r.rows} ritten`); eq(r.yellow, 1); } }
  eq(weekRes[0].small, 'Oefenrit voor je test'); eq(weekRes[1].small, 'Parcoursverkenning|Oefenrit voor je test');
});
t('gewone woorden: app en widget gebruiken dezelfde namen, en de vakterm blijft in de kalender', () => {
  for (const naam of ['PLAIN', 'GOLD_PLAIN']) { const lijst = (s) => s.match(new RegExp(`const ${naam} = \\[[\\s\\S]*?\\n\\];`))?.[0]; ok(lijst(workoutsText) && lijst(workoutsText) === lijst(widgetText), `${naam} in widget wijkt af`); }
  eq(plainName('Sweet spot met peper 2 x 15 min'), 'Stevige blokken'); eq(plainName('Drempeltest'), 'Test van je niveau'); eq(plainName('Drempel 3 x 8 min'), 'Zware blokken'); eq(plainName('Lange rit met tempo'), 'Lange rit met tempo');
  ok(/^Sweet spot/.test(make({ fn: 'sweetspot', min: 75, lvl: 1 }).name), 'vakterm in de kalender');
});

t('twee tussendoelen in dezelfde week staan er allebei in', () => {
  for (const x of [{}, { eventSport: 'Run', eventKm: 21.1, eventDate: '2027-06-06', mids2: true }]) {
    const { mids2, ...own } = x;
    const s = { ...structuredClone(DEFAULT_SETTINGS), planStart: '2026-12-28', eventDate: '2027-09-05', ...own, mids: [{ name: 'Halve', date: '2027-03-29', km: 21.1, sport: 'Run' }, { name: 'Ronde', date: '2027-04-03', km: 150 }] };
    const w = season(s).find((y) => y.start === '2027-03-29'); const days = generateWeek(w, s, 1).days;
    const ev = days.filter((d) => d.sessions.some((y) => y.spec.fn === 'event'));
    eq(ev.map((d) => d.date).join(), '2027-03-29,2027-04-03', JSON.stringify(own)); ev.forEach((d) => eq(d.sessions.filter((y) => y.slot === 'ride').length, 1));
    ok(!days.some((d) => d.sessions.some((y) => y.slot === 'ride' && y.spec.fn !== 'event' && hardFn(y.spec.fn, y.spec.phase) && ev.some((e) => Math.abs(e.d - d.d) === 1))), 'geen zware dag naast een tocht');
  }
});
t('feestdagen: geen twee krachtdagen achter elkaar', () => {
  const s = { ...structuredClone(DEFAULT_SETTINGS), planStart: '2026-11-30', eventDate: '2027-09-05', holidays: true, gymMode: 'gym', gymDays: [0, 4] };
  const w = season(s).find((y) => y.start === '2026-12-28'); const g = generateWeek(w, s, 1).days.filter((d) => d.sessions.some((y) => y.spec.fn === 'gym')).map((d) => d.d);
  ok(g.length >= 1 && !g.some((d) => g.includes(d + 1)), g.join());
});
t('veertig minuten is geen drie kwartier', () => { eq(roughly(40), 'veertig minuten'); eq(roughly(45), 'drie kwartier'); });
t('paasweek: na een lange zondag geen zware of lange maandag, en geen kracht voor een lange training', () => {
  for (const own of [{}, { eventSport: 'Run', eventKm: 42.2, eventDate: '2027-04-11' }, { eventDate: '2027-06-27', eventKm: 177, avail: { free: [60, 60, 0, 60, 60, 0, 180], kids: [45, 45, 0, 45, 45, 0, 60] } }]) {
    const s = { ...structuredClone(DEFAULT_SETTINGS), planStart: '2026-11-30', eventDate: '2027-04-17', eventKm: 240, holidays: true, gymMode: 'gym', gymDays: [0, 4], avail: { free: [60, 45, 0, 45, 0, 0, 120], kids: [45, 45, 0, 45, 0, 0, 60] }, ...own };
    const days = season(s).flatMap((w) => generateWeek(w, s, 1).days);
    const long = (d) => d?.sessions.some((y) => ['long', 'runlong'].includes(y.spec.fn)); const hard = (d) => d?.sessions.some((y) => y.slot === 'ride' && hardFn(y.spec.fn, y.spec.phase));
    days.forEach((d, i) => {
      const n = days[i + 1];
      if (long(d) && hard(d)) ok(!hard(n) && !n?.sessions.some((y) => y.spec.fn === (own.eventSport ? 'runlong' : 'long')), `${d.date} lang, ${n?.date} weer`);
      if (d.sessions.some((y) => y.spec.fn === 'gym') && d.d !== 6) ok(!long(n), `kracht op ${d.date} voor lang`);
    });
  }
});
t('wizard: trainer en kracht kies je zelf, niets staat al aan', () => { String(setupRes); eq(setupAsks, 'Kies ja of nee|false|Kies ja of nee|true|0|Tik er één aan. Geen kracht? Kies dan Geen|mat|true'); });
t('geen trainer: alles buiten, FTP-test alleen met een vermogensmeter, en zonder antwoord verandert er niets', () => {
  const base = { ...structuredClone(DEFAULT_SETTINGS), planStart: '2026-12-28', eventDate: '2027-09-05' };
  const all = (x) => { const s = { ...base, ...x }; return season(s).flatMap((w) => generateWeek(w, s, 1).days); };
  eq(JSON.stringify(all({ trainer: null })), JSON.stringify(all({ trainer: true })));
  for (const x of [{}, { outdoorPower: true }, { kidsMode: 'always' }]) {
    const rides = all({ trainer: false, ...x }).flatMap((d) => d.sessions).filter((y) => y.slot === 'ride');
    ok(rides.length > 60 && !rides.some((y) => y.spec.indoor), 'alles buiten'); ok(!rides.some((y) => y.spec.fn === 'horntest')); eq(rides.some((y) => y.spec.fn === 'ramptest'), !!x.outdoorPower, 'FTP-test alleen met een vermogensmeter');
    ok(rides.some((y) => hardFn(y.spec.fn, y.spec.phase)), 'wel intervallen');
  }
  const run = { eventSport: 'Run', eventKm: 42.2, eventDate: '2027-04-11' };
  ok(all({ ...run, trainer: false }).some((d) => d.sessions.some((y) => y.spec.fn === 'runtest')), 'de looptest blijft');
});
t('geen trainer: ook een ingekorte rit is buiten, met uitleg die klopt', () => {
  setRideContext({ noTrainer: true, outdoorPower: false }); const w = make({ fn: 'hiit', v: '3030', min: 35, lvl: 1, phase: 'basis', indoor: true });
  setRideContext({ outdoorPower: true }); const p = make({ fn: 'ramptest', min: 60, indoor: false }); ok(!p.indoor && /vermogensmeter/.test(p.text) && !/LTHR/.test(p.text) && !/LTHR/.test(make({ fn: 'sweetspot', min: 60, lvl: 1, phase: 'opbouw' }).text), 'met meter op watt');
  setRideContext({ noTrainer: false, outdoorPower: false }); const b = make({ fn: 'hiit', v: '3030', min: 35, lvl: 1, phase: 'basis', indoor: true });
  ok(!w.indoor && !/binnen/.test(w.name) && /op gevoel/.test(w.text), w.text); ok(b.indoor && /binnen/.test(b.name));
});
t('oordeel over een training: alleen "precies" als de hartslag echt in het bereik ligt', () => {
  const say = (hr) => analyzeRide({ average_heartrate: hr, lthr: 160 }, { kind: 'quality', load: 60, minutes: 60 }).reasons.join(' ');
  ok(/Precies waar/.test(say(140)), say(140)); ok(/Dicht bij/.test(say(132)) && !/Precies/.test(say(132)), say(132));
});
t('Kracht op zondag niet vlak voor een zware maandag', () => {
  const free = [90, 90, 0, 60, 0, 150, 90];
  for (const extra of [{}, { eventSport: 'Run', eventKm: 42.2, eventHm: 0 }]) for (const gymDays of [[1, 5], [6], [0, 2]]) {
    const s = { ...DEFAULT_SETTINGS, planStart: '2026-11-30', eventDate: '2027-04-17', eventKm: 240, eventHm: 2715, mids: [], gymMode: 'gym', gymDays, avail: { free, kids: free }, ...extra };
    const days = season(s).flatMap((w) => generateWeek(w, s, 1).days);
    days.forEach((d, i) => { const n = days[i + 1]?.sessions.find((x) => x.slot === 'ride'); if (d.sessions.some((x) => x.slot === 'gym' && x.spec.fn === 'gym')) ok(!n || !hardFn(n.spec.fn, n.spec.phase), `${d.date}: kracht voor ${n?.spec.fn}`); });
  }
});

t('Overslaan: de week erna blijft binnen je uren', () => {
  const day = (date, avail, fn, min) => ({ date, avail, sessions: fn ? [{ slot: 'ride', spec: { fn, min, phase: 'opbouw' } }] : [] });
  // De lange rit leende al tijd van maandag: er is die week nog maar 10 minuten over.
  const days = [day('2027-01-09', 180, 'long', 180), day('2027-01-10', 60, null), day('2027-01-11', 60, 'z2', 30), day('2027-01-13', 60, 'z2', 30), day('2027-01-15', 60, 'long', 110)];
  const { changes } = planSkip(days, '2027-01-09', '2027-01-08', () => false);
  const sum = days.filter((d) => d.date >= '2027-01-11').reduce((n, d) => n + (d.date in changes ? changes[d.date].ride?.min || 0 : d.sessions[0]?.spec.min || 0), 0);
  ok(sum <= 180, `${sum} minuten bij 180 opgegeven`);
});

t('Weinig uren: de lange rit maakt geen grote sprong', () => {
  for (const rideNow of [45, 75, 135]) for (const [eventKm, eventHm, eventDate] of [[240, 2715, '2027-04-17'], [175, 5000, '2027-06-26']]) {
    const s = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', grow: '2020-01-06', rideBase: rideNow < 60 ? 'starter' : 'regular', rideNow, eventDate, eventKm, eventHm, mids: [], gymMode: 'none', holidays: true, avail: { free: [0, 45, 0, 45, 0, 0, 90], kids: [0, 45, 0, 45, 0, 0, 45] } };
    let best = rideNow; for (const w of season(s)) for (const d of generateWeek(w, s, 1).days) for (const x of d.sessions) if (x.spec.fn === 'long') { ok(x.spec.min <= best + 30, `week ${w.number}: ${best} naar ${x.spec.min}`); best = Math.max(best, x.spec.min); }
    ok(best >= 120, `langste ${best}`);
  }
});

t('De lange rit groeit in kleine stappen, met de langste als generale repetitie, en een loper gaat na een rustige week gewoon verder', () => {
  const mk = (free, x = {}) => ({ ...DEFAULT_SETTINGS, planStart: '2026-12-28', eventDate: '2027-09-05', eventKm: 216, eventHm: 4400, kidsMode: 'never', holidays: false, gymMode: 'none', mids: [], avail: { free, kids: free }, ...x });
  const longs = (s, fn = 'long') => zonderExtra(s).map((w) => ({ w, m: generateWeek(w, s, 1).days.flatMap((d) => d.sessions).find((y) => y.spec.fn === fn)?.spec.min || 0 }));
  const amstel = { mids: [{ name: 'T', date: '2027-04-17', km: 240, hm: 2600 }] };
  for (const s of [mk([0, 60, 0, 60, 0, 0, 150], amstel), mk([0, 60, 60, 60, 0, 60, 180]), mk([0, 60, 0, 60, 0, 0, 120], { eventKm: 120, eventHm: 1000 })]) {
    const all = longs(s); let best = 0;
    for (const { w, m } of all) { if (w.recovery || w.mid || !['basis', 'opbouw'].includes(w.phase) || w.past?.big) continue; if (best) ok(m <= best + 30, `week ${w.number}: ${best} naar ${m}`); best = Math.max(best, m); }
    const last = all.filter(({ w }) => w.phase === 'specifiek' && !w.recovery); const dress = last.find(({ w }) => w.dress);
    ok(last.filter(({ w }) => w.idx > dress.w.idx).every(({ m }) => m < dress.m), 'na de generale repetitie korter');
    for (const { w } of all) { const room = s.avail.free.reduce((a, b) => a + b, 0); const sum = generateWeek({ ...w, plus: 0, quiet: 0 }, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.spec.fn !== 'event').reduce((a, x) => a + (x.spec.min || 0), 0); ok(sum <= room, `week ${w.number}: ${sum} van ${room}`); }
  }
  const race = longs(mk([0, 60, 0, 60, 0, 0, 150], amstel)); const at = race.findIndex(({ w }) => w.mid); ok(race[at + 1].m <= 120, `zondag na de tocht: ${race[at + 1].m}`);
  const run = mk([0, 60, 0, 60, 0, 75, 150], { eventSport: 'Run', eventDate: '2027-04-11', eventKm: 42.2, eventHm: 0, runBase: 'weekly' });
  let far = 0; let was = 0; for (const { w, m } of longs(run, 'runlong')) { if (w.recovery || ['taper', 'race'].includes(w.phase)) continue; if (far) ok(m <= far + (was < far ? 20 : 15), `loop week ${w.number}: ${far} naar ${m}`); far = Math.max(far, m); was = m; } // na een kortere zondag mag de stap iets groter
  // Zelf gekozen dat hij binnen je tijd blijft: dan verandert er niets.
  ok(longs(mk([0, 60, 0, 60, 0, 0, 150], { longFit: true })).every(({ m }) => m <= 150));
});

t('Binnen: een lange rit wordt hooguit zo lang als je binnen wilt', () => {
  const s = { ...DEFAULT_SETTINGS }; const long = { fn: 'long', min: 200, lvl: 1, phase: 'opbouw', indoor: false };
  const a = insideRide(long, s); eq([a.fn, a.min, a.indoor, a.out, a.wasLong].join(), 'sweetspot,90,true,200,true'); eq(make(a).minutes, 90);
  eq(insideRide({ ...long, phase: 'basis' }, s).fn, 'tempo'); eq(insideRide(long, s, { calm: true }).fn, 'z2');
  eq(insideRide(long, { ...s, indoorMax: 60 }).min, 60); eq(insideRide(long, { ...s, indoorMax: 0 }).min, 200); eq(insideRide({ ...long, min: 80 }, s).fn, 'long');
  const z = insideRide({ ...long, fn: 'z2', min: 150 }, s); eq([z.fn, z.min, z.out, !!z.wasLong].join(), 'z2,90,150,false');
  ok(/lange rit/.test(make(a).notes[0]), 'zegt waarom');
});

t('Binnen: geen binnenrit langer dan anderhalf uur of je eigen grens, behalve een test', () => {
  const s = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', eventDate: '2027-06-26', mids: [], kidsMode: 'alternate', avail: { free: [0, 120, 0, 120, 0, 75, 200], kids: [0, 120, 0, 90, 0, 60, 120] } };
  const rides = (x) => season(x).flatMap((w) => generateWeek(w, x, 1).days.flatMap((d) => d.sessions)).filter((y) => y.slot === 'ride' && y.spec.indoor && !['ramptest', 'ramptry', 'horntest'].includes(y.spec.fn));
  ok(rides({ ...s, indoorMax: 0 }).some((y) => y.spec.min > 90), 'geen grens'); ok(rides(s).every((y) => !(y.spec.min > 90)), 'zonder keuze anderhalf uur'); ok(rides({ ...s, indoorMax: 60 }).every((y) => !(y.spec.min > 60)), 'een uur');
  const out = (x) => JSON.stringify(season(x).flatMap((w) => generateWeek(w, x, 1).days.flatMap((d) => d.sessions)).filter((y) => y.slot === 'ride' && !y.spec.indoor)); eq(out({ ...s, indoorMax: 0 }), out(s), 'buiten blijft gelijk');
});

t('Binnen: na een geruilde lange rit springt de volgende niet', () => {
  for (const avail of [[0, 60, 0, 60, 0, 75, 300], [0, 45, 0, 45, 0, 0, 180]]) {
    const s = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', grow: '2020-01-06', rideBase: 'regular', rideNow: 90, eventDate: '2027-06-26', eventKm: 175, eventHm: 2000, mids: [], gymMode: 'none', avail: { free: avail, kids: avail } };
    const plain = season(s).filter((w) => !w.recovery).slice(1, 4).map((w) => w.start);
    for (const skip of [plain.slice(0, 1), plain.slice(0, 2), plain]) {
      const x = { ...s, insideWeeks: skip }; let best = 90;
      for (const w of season(x)) for (const d of generateWeek(w, x, 1).days) for (const y of d.sessions) if (y.spec.fn === 'long' && !skip.includes(w.start)) { ok(y.spec.min <= best + 30, `${skip.length} geruild, week ${w.number}: ${best} naar ${y.spec.min}`); best = Math.max(best, y.spec.min); }
    }
  }
});

t('Binnen: van knop tot kalender en weer terug', () => {
  const x = insideRun; ok(x.btn, x.menu); ok(/^Kan niet buiten\? 1,5 uur binnen(, wel steviger)?$/.test(x.btn.replace(/\u00a0/g, ' ')), x.btn); // steviger hangt af van wat er verder in de week staat
  eq([x.spec?.min, x.spec?.indoor, x.spec?.out, x.spec?.wasLong].join(), '90,true,200,true');
  eq(x.weeks.length, 1); ok(x.sent?.moving_time <= 90 * 60, `kalender: ${JSON.stringify(x.sent)?.slice(0, 200)}`); ok(!x.out, 'geen losse knop Toch buiten'); ok(x.back, x.menu2); eq(x.after, 0); eq(x.twice, true);
});

t('Een geplande lange rit telt hooguit een halfuur boven wat je echt reed, en je eigen antwoord drie weken', () => {
  const T = '2027-02-01'; eq(longFrom([{ date: '2027-01-29', sport: 'Ride', min: 60 }], T, { planned: 195 }).long, 90);
  const s = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', grow: '2020-01-06', rideBase: 'regular', rideNow: 165, eventDate: '2027-06-26', eventKm: 175, eventHm: 2000, mids: [] };
  const at = (from) => { const x = { ...s, fit: [{ from, ride: 50, long: 60, step: 15, ease: [] }] }; return longGrown(x, season(x).find((w) => w.start === from)); };
  eq(at('2027-01-18') > 160, true); eq(at('2027-02-01'), 75);
  const own = (from) => ownStart({ ...s, fit: [{ from, ride: 50, long: 60, step: 15, ease: [] }] }); eq([own('2027-01-04'), own('2027-02-01')].join(), 'true,false');
});

t('Lopen: na een herstelweek geen sprong in de lange loop', () => {
  const s = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', eventSport: 'Run', eventDate: '2027-05-30', eventKm: 42.2, eventHm: '', mids: [], runBase: 'weekly', fit: [{ from: '2027-01-04', run: 40, runWeek: 45, runTyp: 45, runBest: 45, week: 200 }] };
  let last = 45; for (const w of season(s).filter((x) => !x.recovery && ['basis', 'opbouw'].includes(x.phase))) { const m = longRunMin(w, s); ok(m <= last + 15, `week ${w.number}: ${last} naar ${m}`); last = Math.max(last, m); }
});

const anyway = await (async () => {
  const start = addDays(weekStart(localToday()), -28); const i = (new Date(`${localToday()}T12:00:00`).getDay() + 6) % 7; const free = [60, 60, 60, 60, 60, 60, 60]; free[i] = 0;
  return inApp({ settings: { planStart: start, eventDate: addDays(start, 146), feest: false, gymMode: 'none', kidsMode: 'never', mids: [], avail: { free, kids: free } }, notes: [], act: async ({ doc, w, calls }) => {
    const wait = (n) => new Promise((r) => { setTimeout(r, n); }); const btn = (re, at) => byText(doc, re, at);
    const r = { menu: doc().querySelector('.hero-acts')?.textContent || '' }; btn(/^Toch trainen$/, '.hero-acts')?.click(); await wait(80);
    const sheet = () => { const d = doc().querySelector('dialog[open]'); return [...d.querySelectorAll('[aria-checked=true]')].map((b) => b.textContent).concat([...d.querySelectorAll('.seg3, .stepper')].filter((x) => !x.hidden).length, d.querySelector('.step-v').textContent).join(); };
    const until = async (f) => { for (let k = 0; k < 60 && !f(); k++) await wait(50); }; // wacht tot het gebeurd is: het sluiten van een venster duurt niet altijd even lang
    const day0 = localToday(); const ov = w.kbm.state.overrides; r.kinds = [sheet()];
    for (const k of ['Lopen', 'Gym']) {
      btn(new RegExp(`^${k}$`), 'dialog').click(); r.kinds.push(sheet()); btn(/^Zet in mijn schema$/, 'dialog').click(); await until(() => !doc().querySelector('dialog') && w.kbm.dayPlan(day0).sessions.length); await wait(80);
      r[k] = w.kbm.dayPlan(day0).sessions.map((y) => [y.slot, y.spec.fn, y.spec.min || ''].join(' ')).join(); r[`${k}Hero`] = doc().querySelector('.hero')?.textContent || '';
      delete ov[day0]; await w.kbm.loadData().catch(() => {}); doc().querySelector('#nav [data-tab=vandaag]').click(); await wait(80); await until(() => btn(/^Toch trainen$/, '.hero-acts')); btn(/^Toch trainen$/, '.hero-acts')?.click(); await until(() => doc().querySelector('dialog[open]'));
    }
    r.sheet = doc().querySelector('dialog[open]')?.textContent || ''; btn(/^Zet in mijn schema$/, 'dialog')?.click();

    const now = () => w.kbm.dayPlan(localToday()); for (let k = 0; k < 40 && !now().sessions.length; k++) await wait(100);
    const x = now(); r.ride = x.sessions.find((y) => y.slot === 'ride')?.spec || null; r.after = doc().querySelector('.hero-acts')?.textContent || ''; await wait(150); r.sent = calls.filter(([, , b]) => b?.category === 'WORKOUT').length; return r;
  } });
})();
// Krachtdag: ook fietsen, als rustige rit erbij of door de volgende rit van de week naar vandaag te halen.
const besideGym = await (async () => {
  const t = localToday(); const start = addDays(weekStart(t), -7); const i = dow(t); const free = [0, 0, 0, 0, 0, 0, 0]; if (i < 6) free[i + 1] = 60; free[(i + 3) % 7] = 60; free[i] = 0;
  return inApp({ settings: { planStart: start, eventDate: addDays(start, 146), feest: false, holidays: false, gymMode: 'gym', gymDays: [i], gymFix: start, kidsMode: 'never', mids: [], avail: { free, kids: free } }, notes: [], act: async ({ doc, w }) => {
    const wait = (n) => new Promise((r) => { setTimeout(r, n); }); const until = async (f) => { for (let k = 0; k < 60 && !f(); k++) await wait(50); };
    const plan = (d = t) => w.kbm.dayPlan(d).sessions.map((x) => `${x.slot} ${x.spec.fn} ${x.spec.min || ''}`.trim()).sort().join(); const r = { last: i === 6, before: plan(), first: doc().querySelector('.hero')?.textContent };
    const open = async () => { byText(doc, /^Vandaag anders$/)?.click(); await until(() => doc().querySelector('dialog[open]')); return doc().querySelector('dialog[open]')?.textContent || ''; };
    const keep = byText(doc, /^Laat staan$/); if (keep) { keep.click(); await until(() => byText(doc, /^Vandaag anders$/)); } // is morgen zwaar, dan komt eerst de tip over je kracht
    r.menu = await open(); byText(doc, /^Training doen$/, 'dialog')?.click(); await until(() => /Wat wil je doen/.test(doc().querySelector('dialog[open]')?.textContent || '')); r.sheet = doc().querySelector('dialog[open]')?.textContent || '';
    byText(doc, /^Zet in mijn schema$/, 'dialog')?.click(); await until(() => /ride/.test(plan())); await wait(80); r.after = plan(); r.hero = doc().querySelector('.hero')?.textContent || '';
    delete w.kbm.state.overrides[t]; w.kbm.render(); await wait(50);
    if (!r.last) { const from = addDays(t, 1); r.was = plan(from); r.menu2 = await open(); byText(doc, /^Rit van .* naar vandaag/, 'dialog')?.click(); await wait(150); byText(doc, /^Verplaats$/, 'dialog')?.click(); await until(() => /ride/.test(plan())); r.pulled = plan(); r.left = plan(from); }
    delete w.kbm.state.overrides[t]; w.kbm.render(); await wait(50); await open(); byText(doc, /^Kracht overslaan$/, 'dialog')?.click(); await until(() => !plan()); await wait(100);
    r.skipped = plan(); r.rest = doc().querySelector('.hero')?.textContent || ''; await open(); byText(doc, /^Terug naar het plan$/, 'dialog')?.click(); await until(() => plan()); r.back = plan(); r.hurt = !!w.kbm.state.settings.injury?.on;
    return r;
  } });
})();
t('Krachtdag: een rustige rit erbij, en je kracht blijft staan', () => {
  const x = besideGym; eq(x.before, 'gym gym'); ok(/Training doen/.test(x.menu), `${x.menu} | ${x.first}`); ok(!/Gym/.test(x.sheet) && /Lopen/.test(x.sheet), x.sheet); ok(/^gym gym,ride (z2|recovery) \d+$/.test(x.after), x.after); ok(/Ook vandaag: Kracht/.test(x.hero), x.hero);
});
t('Krachtdag: kracht overslaan met één tik, en weer terug', () => {
  const x = besideGym; ok(/anders\?Kracht overslaan/.test(x.menu), x.menu); eq(x.skipped, ''); ok(/Overgeslagen: Kracht/.test(x.rest), x.rest); eq(x.back, 'gym gym'); eq(x.hurt, false, 'geen blessure');
});
t('Krachtdag: de volgende rit van de week naar vandaag halen', () => {
  const x = besideGym; if (x.last) return; ok(/^ride /.test(x.was) && /Rit van \w+ naar vandaag/.test(x.menu2), `${x.was} ${x.menu2}`); eq(x.pulled, `gym gym,${x.was}`); eq(x.left, '', 'daar staat hij niet meer');
});
const weekBack = await (async () => {
  const start = addDays(weekStart(localToday()), -28); const mon = addDays(start, 35); const free = [60, 60, 60, 60, 60, 60, 120];
  return inApp({ settings: { planStart: start, eventDate: addDays(start, 146), feest: false, holidays: false, gymMode: 'none', kidsMode: 'never', mids: [], busyWeeks: { [mon]: true }, avail: { free, kids: [30, 0, 30, 0, 30, 0, 45] } }, extra: { overrides: { [mon]: { ride: { fn: 'recovery', min: 30, lvl: 0, phase: 'opbouw' } } } }, notes: [], act: async ({ doc, w }) => {
    const wait = (n) => new Promise((r) => { setTimeout(r, n); }); const wk = () => w.kbm.weeks().find((x) => x.start === mon);
    doc().querySelector('#nav [data-tab=week]').click(); await wait(80); doc().querySelector('[aria-label="Week vooruit"]')?.click(); await wait(80);
    const r = { was: wk().kids }; const box = doc().defaultView.frameElement; const size = box.style.width; r.both = []; for (const px of ['390px', '1280px']) { box.style.width = px; await wait(60); doc().querySelector('#nav [data-tab=plan]').click(); await wait(60); doc().querySelector('#nav [data-tab=week]').click(); await wait(80); doc().querySelector('[aria-label="Week vooruit"]')?.click(); await wait(80); r.both.push(!!byText(doc, /^Hele week terug/)); } box.style.width = size; byText(doc, /^Hele week terug/)?.click(); await wait(80); r.text = doc().querySelector('dialog[open]')?.textContent || '';
    byText(doc, /^Terug naar het plan$/, 'dialog')?.click(); for (let k = 0; k < 40 && wk().kids; k++) await wait(100);
    r.now = wk().kids; r.left = Object.values(w.kbm.state.overrides).filter((x) => !x.frozen).length; return r;
  } });
})();
// Een extra rit van vandaag, afgevinkt: die blijft staan als de rest van de week teruggaat. En een vinkje verhuist niet mee.
const keepDone = await (async () => {
  const t = localToday(); const start = addDays(weekStart(t), -28); const free = [60, 60, 60, 60, 60, 60, 120]; free[dow(t)] = 0; free[dow(addDays(t, -1))] = 0;
  return inApp({ token: '', settings: { planStart: start, eventDate: addDays(start, 146), feest: false, holidays: false, gymMode: 'none', kidsMode: 'never', mids: [], avail: { free, kids: free } }, notes: [], act: async ({ doc, w }) => {
    const wait = (n) => new Promise((r) => { setTimeout(r, n); }); const st = w.kbm.state; const r = {}; const till = async (f) => { for (let k = 0; k < 40 && !f(); k++) await wait(100); };
    st.overrides[t] = { ride: { fn: 'z2', min: 40, lvl: 0, phase: 'opbouw', extra: true } }; st.tickedRide = { [t]: true };
    const other = w.kbm.weekPlan(w.kbm.weeks().find((x) => x.start === weekStart(t))).days.find((d) => d.date > t && d.sessions.length);
    if (other) st.overrides[other.date] = { ride: { fn: 'recovery', min: 30, lvl: 0, phase: 'opbouw' } };
    doc().querySelector('#nav [data-tab=week]').click(); await wait(80);
    const btn = byText(doc, /^Hele week terug/); r.other = !!other; r.btn = !!btn;
    if (btn) { btn.click(); await wait(80); r.text = doc().querySelector('dialog[open]')?.textContent || ''; byText(doc, /^Terug naar het plan$/, 'dialog')?.click(); await till(() => !st.overrides[other.date]); r.gone = !st.overrides[other.date]; }
    r.ride = st.overrides[t]?.ride?.min; r.tick = !!st.tickedRide[t]; r.week = doc().querySelector('.day.today')?.textContent || '';
    // Een voorbije vrije dag: zelf erbij zetten.
    const y = addDays(t, -1); if (weekStart(y) !== weekStart(t)) { doc().querySelector('[aria-label="Week terug"]').click(); await wait(80); }
    const row = [...doc().querySelectorAll('.day')][dow(y)]; row.querySelector('button.day-h')?.click(); await wait(80); byText(doc, /^Toch getraind$/)?.click(); await wait(80);
    byText(doc, /^Zet erbij$/, 'dialog')?.click(); await till(() => st.tickedRide[y]); r.late = [st.overrides[y]?.ride?.min, !!st.tickedRide[y]].join();
    return r;
  } });
})();
t('Hele week terug: wat je vandaag al deed blijft staan, met zijn vinkje', () => {
  eq(keepDone.btn, keepDone.other, 'alleen een knop als er nog iets terug kan'); if (keepDone.other) { ok(keepDone.gone, 'de rest gaat terug'); ok(/Wat je vandaag al deed, blijft staan/.test(keepDone.text), keepDone.text); }
  eq([keepDone.ride, keepDone.tick].join(), '40,true'); ok(/gedaan/.test(keepDone.week), keepDone.week);
});
t('Voorbije vrije dag zonder koppeling: je zet er zelf een rit bij', () => eq(keepDone.late, '60,true'));
t('Hele week terug naar het plan: ook een drukke week wordt weer gewoon', () => {
  eq([weekBack.was, weekBack.now, weekBack.left].join(), 'true,false,0'); eq(weekBack.both.join(), 'true,true', 'de knop staat er op telefoon en laptop'); ok(/gewone week/.test(weekBack.text), weekBack.text);
});

t('Een korter tussendoel houdt de weg naar een verder einddoel niet tegen', () => {
  const s = (km) => ({ ...structuredClone(DEFAULT_SETTINGS), planStart: '2026-11-30', eventDate: '2027-04-17', eventKm: 240, eventHm: 2700, mids: km ? [{ name: 'Tussen', date: '2027-04-03', km, hm: 1500 }] : [] });
  const top = (x) => Math.max(...zonderExtra(x).filter((w) => !w.mid && !w.after).flatMap((w) => generateWeek(w, x, 1).days).flatMap((d) => d.sessions).filter((y) => y.spec.fn === 'long').map((y) => y.spec.min));
  const none = top(s(0)); for (const km of [80, 160]) ok(top(s(km)) >= none - 30, `${km} km: ${top(s(km))} in plaats van ${none}`);
});

t('Rustdag: Toch trainen laat je kiezen uit fietsen, lopen en gym', () => {
  eq(anyway.kinds.join(' | ').replace(/Binnen|Buiten/g, 'waar'), 'Fietsen,waar,3,40 min | Lopen,waar,2,30 min | Gym,waar,1,40 min'); eq(anyway.Lopen, 'ride run 30'); eq(anyway.Gym, 'gym gym '); ok(/Krachttraining/.test(anyway.GymHero), anyway.GymHero); ok(!/verplaats je kracht|sla je kracht/.test(anyway.GymHero), 'zelf gekozen: geen tip om hem te verplaatsen');
});
t('Rustdag: Toch trainen zet een rustige rit in je schema', () => {
  ok(/Toch trainen/.test(anyway.menu), anyway.menu); ok(!/Vandaag anders/.test(anyway.menu), 'geen venster met een keuze'); ok(/eigen route/.test(anyway.sheet), anyway.sheet);
  eq([anyway.ride?.fn, anyway.ride?.min, anyway.ride?.extra].join(), 'z2,40,true'); ok(!/Toch trainen/.test(anyway.after), anyway.after); eq(anyway.sent, 0, 'kalender uit: niets sturen');
});

t('Drukke week: de eerste vier weken korter, niet feller', () => {
  const s = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', kidsMode: 'always', eventDate: '2027-06-26', mids: [], noTest: {} }; const fns = (w) => generateWeek(w, s, 1).days.flatMap((d) => d.sessions).map((x) => x.spec.fn);
  const ws = season(s); ok(ws.slice(0, 4).every((w) => !fns(w).includes('hiit')), 'niet feller'); ok(ws.slice(4).some((w) => fns(w).includes('hiit')), 'later wel');
});

t('Beginner: de eerste week heeft nog geen zware training, daarna wel', () => {
  const s = { ...DEFAULT_SETTINGS, trainer: false, planStart: '2027-01-04', grow: '2020-01-06', rideBase: 'starter', rideNow: 45, eventDate: '2027-04-17', eventKm: 100, eventHm: 1000, mids: [], gymMode: 'none', holidays: true };
  const hardIn = (w) => generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => ['tempo', 'sweetspot', 'threshold', 'hiit', 'climb', 'berg'].includes(x.spec.fn)).length;
  const ws = season(s); eq(hardIn(ws[0]), 0); ok(ws.slice(1, 4).some((w) => hardIn(w) > 0), 'later wel');
  ok(generateWeek(ws[0], s, 1).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride').length >= 2, 'wel ritten');
});

t('Overslaan: kracht komt niet vlak voor de ingehaalde training', () => {
  const s = { ...DEFAULT_SETTINGS, planStart: '2026-11-30', eventDate: '2027-04-17', eventKm: 240, eventHm: 2715, mids: [], gymMode: 'gym', holidays: true }; const days = season(s).flatMap((w) => generateWeek(w, s, 1).days); let n = 0;
  for (const d of days) {
    const x = d.sessions.find((y) => y.slot === 'ride'); if (!x || x.spec.fn === 'event' || !hardFn(x.spec.fn, x.spec.phase)) continue;
    const { changes, steps } = planSkip(days, d.date, d.date); const mv = steps.find((y) => y.type === 'move'); if (!mv) continue; n++;
    const eve = applyOverrides({ days }, changes).days.find((y) => y.date === addDays(mv.date, -1)); ok(!eve?.sessions.some((y) => y.slot === 'gym' && y.spec.fn === 'gym'), `${d.date} naar ${mv.date}`);
  }
  ok(n > 5, `${n} keer verplaatst`);
});

t('Terugblik: veel andere sport maakt je schema niet zwaarder', () => {
  const x = { plannedLoad: 100, doneLoad: 130 };
  eq(reviewWeek(x).newLevel, 1.05); const r = reviewWeek({ ...x, other: true }); eq(r.newLevel, 1); ok(/andere sport/.test(r.reasons.join()));
});

// ---------------------------------------------------------------- eigen dagen, eigen weekend (28 dec 2026)
const ownBase = { ...structuredClone(DEFAULT_SETTINGS), planStart: '2026-12-28', eventDate: '2027-09-05', eventKm: 216, eventHm: 4400, mids: [], gymMode: 'none', kidsMode: 'never', grow: '2020-01-06' };
const days3 = [0, 60, 0, 60, 0, 0, 180];
const daysOn = (s) => season(s).map((w) => ({ w, d: generateWeek(w, s, 1).days }));
t('Nooit meer trainingsdagen dan je opgaf, ook niet met vaste loopdagen', () => {
  for (const runDays of [[3], [2], [0, 2, 4], [6]]) for (const x of daysOn({ ...ownBase, avail: { free: days3, kids: days3 }, runOn: true, runDays, runMin: 40 }).filter((y) => !y.w.mid && y.w.phase !== 'race')) {
    const on = x.d.filter((d) => d.sessions.length).map((d) => d.d); ok(on.length <= 3 && on.every((d) => days3[d]), `week ${x.w.number}, loop ${runDays}: ${on}`);
  }
});
t('Kracht staat precies op de dagen die je koos, ook voor een zware training', () => {
  for (const gymDays of [[1, 5], [0, 2], [6]]) {
    const s = { ...ownBase, gymMode: 'gym', gymDays, gymFix: '2020-01-06', gymPicked: true };
    for (const x of daysOn(s).filter((y) => !['taper', 'race'].includes(y.w.phase) && !y.w.mid)) {
      const want = gymDays.filter((d) => !x.d[d].free); eq(x.d.filter((d) => d.sessions.some((q) => q.slot === 'gym')).map((d) => d.d).join(), want.join(), `week ${x.w.number}`);
    }
  }
  eq(daysOn({ ...ownBase, gymMode: 'gym', gymDays: [], gymFix: '2020-01-06' }).flatMap((x) => x.d).filter((d) => d.sessions.some((q) => q.slot === 'gym') && !d.sessions.some((q) => q.spec.fn === 'event')).length, 0, 'niets gekozen, geen kracht');
});
t('De lange rit blijft binnen je tijd als je dat wilt', () => {
  const top = (x) => Math.max(...daysOn({ ...ownBase, avail: { free: days3, kids: days3 }, ...x }).filter((y) => y.w.phase !== 'race').flatMap((y) => y.d).flatMap((d) => d.sessions).filter((q) => q.spec.fn === 'long').map((q) => q.spec.min));
  ok(top({ longFit: true }) <= 180, String(top({ longFit: true }))); ok(top({}) > 180, String(top({})));
});
t('De coach stuurt een loper met een zware loop niet op de fiets', async () => {
  const src = appAll; const bike = src.indexOf("'Vandaag op de fiets: conditie zonder klappen op je benen.'"); ok(bike > 0);
  ok(/ride\.sport !== 'Run'[^\n]*\{\s*$/.test(src.slice(src.lastIndexOf('} else if', bike), src.lastIndexOf('\n', bike))), 'alleen bij een rit');
});
t('De groet staat bij de datum, en niet voor de zin van de coach', async () => {
  const src = appAll;
  ok(/class: 'hero-hi' \}, greeting\(clockHour\(\)\), callName\(\)/.test(src), 'groet bovenaan'); ok(!/class: 'coach' \}, callName\(\)/.test(src), 'niet meer voor de coach');
});
t('Na een zware tocht of loop geen gewichten voor woensdag, behalve op dagen die je zelf koos', () => {
  const grid = [0, 60, 0, 60, 0, 90, 180]; const base = { ...restPlan, holidays: false, longFit: true, gymMode: 'gym', rideNow: 120, eventDate: '2027-06-27', eventKm: 177, eventHm: 5000, avail: { free: grid, kids: grid }, mids: [{ name: 'H', date: '2027-03-07', km: 21.1, sport: 'Run' }] };
  const gym = (s) => { const w = season(s).find((x) => x.past?.big); ok(w); return generateWeek(w, s, 1).days.filter((d) => d.sessions.some((x) => x.spec.fn === 'gym')).map((d) => d.d); };
  const auto = gym({ ...base, gymDays: [0, 2] }); ok(auto.every((d) => d >= 2), `zelf geplaatst: ${auto}`);
  ok(gym({ ...base, gymDays: [1, 3] }).includes(1), 'andere dagen dan de standaard zijn ook je eigen keuze');
  ok(gym({ ...base, gymDays: [1, 4], gymPicked: true, gymFix: '2020-01-06' }).includes(1), 'zelf gekozen blijft staan');
});
t('Wie de afstand al reed, krijgt geen waarschuwing over het doel', () => {
  const s = { ...ownBase, eventKm: 240, eventHm: 2700, avail: { free: days3, kids: days3 } };
  // Klimmen telt mee in hoe lang je langste rit fijn is, tot hooguit vierenhalf uur.
  eq(Math.round(longNeed(100, 500)), 120); eq(Math.round(longNeed(100, 0)), 120); ok(longNeed(177, 5000) > longNeed(177, 800)); eq(longNeed(177, 5000), 270); eq(longNeed(240, 3300), 270); eq(longNeed(312, 0), 270);
  // Komt je langste rit tot drieënhalf uur, dan is dat voor 240 km kort, behalve als je die afstand al reed. Een paar minuten tekort telt niet.
  ok(longOk(240, 270)); ok(!longOk(225, 270)); s.longFit = true; s.avail = { free: days3.map((n) => Math.min(n, 210)), kids: days3 };
  ok(!reach(s).ok, String(reach(s).best)); ok(reach({ ...s, rode: { km: 240, real: 240, date: '2026-04-18' } }).ok);
});
const wkEnd = await inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), 0), eventDate: addDays(weekStart(localToday()), 251), eventKm: 216, eventHm: 4400, mids: [], kidsMode: 'never', gymMode: 'none', avail: { free: [0, 60, 0, 60, 0, 75, 165], kids: [0, 60, 0, 60, 0, 60, 90] } }, act: async ({ doc: page, w }) => { const doc = page();
  const tick = () => new Promise((r) => setTimeout(r, 120)); const get = () => w.kbm; const out = {};
  doc.querySelector('[data-tab=instellingen]').click(); await tick(); doc.querySelector('[data-set=week]').click(); await tick();
  const box = () => doc.querySelector('.day-pick'); const chip = async (i) => { box().querySelectorAll('.daychip')[i].click(); await tick(); }; out.both = box()?.textContent || '';
  await chip(5); out.one = box().textContent; const lens = () => get().weekPlan(get().weeks()[2]).days.filter((d) => d.sessions.some((x) => x.slot === 'ride')).map((d) => (new Date(`${d.date}T12:00`).getDay() + 6) % 7);
  const flip = async () => { [...box().querySelectorAll('.linkbtn')].find((b) => /^Altijd op /.test(b.textContent)).click(); await tick(); };
  out.oneDays = lens(); out.onePick = [...box().querySelectorAll('.we-chips .on')].map((b) => b.textContent).join(); out.oneField = box().querySelector('.day-times').textContent; await flip(); out.satDays = lens(); await flip(); await chip(6); out.bothPick = box().querySelector('.we-chips .on').textContent;
  // Vier dagen kunnen, drie keer willen.
  [...box().querySelectorAll('.per-seg button')].find((b) => /^1/.test(b.textContent)).click(); await tick(); out.three = lens(); out.threeText = box().textContent; await chip(5); out.oneOne = lens(); out.oneText = box().textContent; await chip(6); out.bothOne = lens(); [...box().querySelectorAll('.per-seg button')].pop().click(); await tick();
  // In Week met één tik ruilen en terug.
  doc.querySelector('[data-tab=week]').click(); await tick();
  const long = () => { const d = get().weekPlan(get().weeks().find((x) => x.start > localToday())).days; return [5, 6].map((i) => d[i].sessions.find((x) => x.slot === 'ride')?.spec.fn || '-').join(); };
  doc.querySelector('[aria-label="Week vooruit"]').click(); await tick(); out.before = long();
  const row = (re) => [...doc.querySelectorAll('.day-h')].find((x) => re.test(x.textContent)); row(/^zo/).click(); await tick();
  [...doc.querySelectorAll('.day-p button')].find((x) => /^Liever zaterdag/.test(x.textContent))?.click(); await tick(); out.swapped = long();
  if (!doc.querySelector('.day-p')) row(/^za/).click(); await tick(); [...doc.querySelectorAll('.day-p button')].find((x) => /^Terug naar het plan/.test(x.textContent))?.click(); await tick(); out.back = long();
  return out;
} });
t('Je weekend: één dag of allebei, met uitleg', () => {
  ok(/Je lange rit komt op zondag, want daar heb je de meeste tijd. Op zaterdag komt meestal een kortere/.test(wkEnd.both), wkEnd.both);
  eq([wkEnd.onePick, wkEnd.bothPick].join(), 'Zaterdag of zondag,Beide dagen'); ok(/Beide dagenGeen/.test(wkEnd.one), 'geen weekend is een eigen keuze'); ok(/Zaterdag of zondag/.test(wkEnd.oneField) && /Altijd op zaterdag/.test(wkEnd.one), wkEnd.one);
  ok(/doordeweeks trainen\?.*Je weekend komt erbij: zaterdag en zondag/.test(wkEnd.threeText) && /Je weekend komt erbij: één dag/.test(wkEnd.oneText), wkEnd.oneText); eq([wkEnd.oneOne.length, wkEnd.oneOne.includes(6), wkEnd.bothOne.join()].join('|'), `2|true|${wkEnd.three}`, 'één keer doordeweeks blijft één keer');
  eq(wkEnd.three.length, 3); ok(wkEnd.three.includes(5) && wkEnd.three.includes(6), `beide dagen gekozen, dan blijft dat zo: ${wkEnd.three}`); ok(/is reserve/.test(wkEnd.threeText), wkEnd.threeText);
  eq(wkEnd.swapped, wkEnd.before.split(',').reverse().join(), 'in één tik geruild'); ok(/,long$/.test(wkEnd.before) && wkEnd.back === wkEnd.before, `${wkEnd.before} ${wkEnd.back}`);
  ok(/Mag langer duren dan 2u45Zo wordt je langste rit \du/.test(wkEnd.one), `hoeveel langer staat erbij: ${wkEnd.one}`);
  ok(/Je lange rit komt op zondag\./.test(wkEnd.one), wkEnd.one); ok(!wkEnd.oneDays.includes(5) && wkEnd.oneDays.includes(6), String(wkEnd.oneDays)); ok(wkEnd.satDays.includes(5) && !wkEnd.satDays.includes(6), String(wkEnd.satDays));
});
t('Een beginner begint rustig, ook in een korte week', () => {
  for (const planStart of ['2026-12-28', '2027-01-04']) for (const trainer of [false, true]) {
    const s = { ...ownBase, planStart, eventDate: '2027-04-17', holidays: true, rideBase: 'starter', rideNow: 45, trainer, grow: '2020-01-06', avail: { free: [0, 45, 0, 45, 0, 0, 90], kids: [0, 45, 0, 45, 0, 0, 45] } };
    const fns = generateWeek(season(s)[0], s, 1).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride').map((x) => x.spec.fn);
    ok(!fns.some((x) => ['tempo', 'sweetspot', 'threshold', 'vo2', 'hiit', 'climb'].includes(x)), `${planStart} ${trainer}: ${fns}`);
  }
});
t('De andere weekenddag blijft korter dan je lange rit', () => {
  for (const m of [120, 240]) for (const w of daysOn({ ...ownBase, avail: { free: [60, 0, 60, 0, 0, m, m], kids: [60, 0, 60, 0, 0, m, m] } })) {
    const [a, b] = [5, 6].map((i) => w.d[i].sessions.find((x) => x.slot === 'ride')?.spec);
    if (a?.fn === 'z2' && b?.fn === 'long') ok(a.min < b.min || b.min <= 45, `${m} week ${w.w.number}: ${a.min} ${b.min}`);
  }
});
t('Een loper met veel tijd en een heel weekend loopt ook op zaterdag', () => {
  const s = { ...ownBase, eventSport: 'Run', eventKm: 42.2, eventHm: '', runBase: 'weekly', bikeMode: 'none', holidays: false, avail: { free: [0, 90, 60, 90, 0, 150, 210], kids: [0, 90, 60, 90, 0, 150, 210] } };
  const list = daysOn(s).filter((x) => ['opbouw', 'specifiek'].includes(x.w.phase) && !x.w.recovery && !x.w.mid);
  ok(list.length > 3 && list.every((x) => x.d[5].sessions.some((q) => q.slot === 'ride')), String(list.map((x) => x.d.map((d) => d.sessions.filter((q) => q.slot === 'ride').length).join(''))));
});
t('Is je tocht op maandag, dan is de zondag ervoor vrij', () => {
  for (const eventSport of ['Run', 'Ride']) { const s = { ...ownBase, eventSport, eventDate: '2027-03-29', eventKm: 21.1, eventHm: '', holidays: false, avail: { free: days3, kids: days3 } };
    const d = daysOn(s).flatMap((x) => x.d).find((x) => x.date === '2027-03-28'); ok(!d.sessions.some((x) => x.slot === 'ride'), eventSport); }
});
t('Advies over je doel: alleen wat gemeten of berekend is', () => {
  const say = (x) => coachModule.goalAdvice(x).join(' ');
  ok(/2,4 watt per kilo.*tijd per klim/.test(say({ wkg: 2.4, map: true, long: '2u15' }))); ok(/langste in je schema is 2u15/.test(say({ long: '2u15' }))); ok(!/watt/.test(say({ long: '2u15' }))); ok(/lange duurlopen/.test(say({ run: true })));
  for (const wkg of [null, 1.5, 4]) ok(!/afvallen|te ver|te snel|goed mee|vlot|past|kun je/i.test(say({ wkg, map: true, long: '3u' })), say({ wkg }));
});
const wkgSet = { planStart: addDays(weekStart(localToday()), -14), eventDate: addDays(weekStart(localToday()), 180), eventName: 'Eigen bergtocht', eventKm: 150, eventHm: 3000, mids: [], kidsMode: 'never', gymMode: 'none', trainer: true, holidays: false, ftp: 250, weight: 80, avail: { free: [0, 60, 0, 60, 0, 75, 165], kids: [0, 60, 0, 60, 0, 60, 90] } };
const wkgDay = season({ ...DEFAULT_SETTINGS, ...wkgSet }).filter((w) => w.ftpTest).flatMap((w) => generateWeek(w, { ...DEFAULT_SETTINGS, ...wkgSet }, 1).days).find((d) => d.date < localToday() && d.sessions.some((x) => x.spec.fn === 'ramptest'))?.date;
const wkgApp = (extra) => inApp({ token: '', settings: wkgSet, extra, act: async ({ doc: page }) => {
  const tick = () => new Promise((r) => setTimeout(r, 120)); const doc = page(); const out = { text: doc.querySelector('[aria-labelledby=best-t]')?.textContent || '' };
  [...doc.querySelectorAll('[aria-labelledby=best-t] button')].pop()?.click(); await tick(); out.after = !!doc.querySelector('[aria-labelledby=best-t]'); return out;
} });
const wkgDone = wkgDay && await wkgApp({ linkLater: localToday(), tickedRide: { [wkgDay]: true } }); const wkgNot = await wkgApp({ linkLater: localToday() });
t('Na 2 tot 3 weken komt één keer het advies, met je test liefst eerst', () => {
  ok(wkgDay, 'er was een test'); ok(/3,1 watt per kilo/.test(wkgDone.text), wkgDone.text); ok(!wkgDone.after, 'na Duidelijk weg'); eq(wkgNot.text, '');
});

const demoLeft = await inApp({ token: '', settings: { fit: [{ from: '2026-12-28', ride: 50, week: 105, rideWeek: 105 }], ready: [{ from: '2027-01-04', ok: false, why: 'weken' }] }, cloudSeen: false, act: async ({ w }) => ({ fit: w.kbm.state.settings.fit.length, acts: w.kbm.data.acts.length }) });
t('De demo telt niet mee in je eigen plan', () => {
  eq(demoLeft.fit, 0); eq(demoLeft.acts, 0);
  const app = appAll; for (const fn of ['function dropExample', 'function stopDemo', 'function startFromLanding']) ok(/dropDemoData\(\)/.test(app.slice(app.indexOf(fn), app.indexOf(fn) + 900)), fn);
});

// Een blessure mag een schema nooit zwaarder maken.
const soreRuns = async (pain) => {
  const t = localToday(); const at = weekStart(t); const acts = []; for (let i = 1; i < 40; i += 3) acts.push({ id: `r${i}`, type: 'Run', name: 'Loop', start_date_local: `${addDays(t, -i)}T09:00:00`, moving_time: (i % 2 ? 45 : 60) * 60, icu_training_load: 40, distance: 8000 });
  return inApp({ notes: [], acts, settings: { eventSport: 'Run', eventKm: 42.2, eventDate: addDays(at, 100), planStart: addDays(at, -28), grow: '2020-01-06', runBase: 'weekly', injury: { on: true, kind: 'knie', name: '' }, avail: { free: [60, 60, 0, 60, 0, 75, 150], kids: [45, 45, 0, 45, 0, 45, 60] } },
    extra: { checkins: { [t]: { rug: pain } } },
    act: ({ w }) => { const all = w.kbm.weeks(); const next = all.filter((x) => x.start > t && x.phase !== 'race').slice(0, 5); return { fit: (w.kbm.state.settings.fit || []).slice(-1)[0], mins: next.map((x) => w.kbm.weekPlan(x).days.flatMap((d) => d.sessions).filter((y) => y.slot === 'ride').reduce((n, y) => n + (y.spec.min || 0), 0)) }; } });
};
const soreNo = await soreRuns(0); const soreYes = await soreRuns(7);
t('Een blessure die opspeelt maakt je loopschema nooit zwaarder', () => {
  ok(soreYes.fit.runBest > 0 && soreYes.fit.runTyp > 0, JSON.stringify(soreYes.fit)); eq(soreYes.fit.run, 0, 'telt niet als bewijs dat je de afstand aankunt');
  soreYes.mins.forEach((m, i) => ok(m <= soreNo.mins[i], `week ${i}: ${soreNo.mins} zonder, ${soreYes.mins} met blessure`));
});
const tickEased = await inApp({ token: '', notes: [], settings: { planStart: addDays(weekStart(localToday()), -28), avail: { free: Array(7).fill(75), kids: Array(7).fill(45) } }, act: async ({ w, doc }) => {
  const t = localToday(); const st = w.kbm.state; const ride = w.kbm.dayPlan(t).sessions.find((x) => x.slot === 'ride').spec; const eased = { ride: { ...ride, fn: 'z2', min: 50 }, why: 'rustiger' };
  st.overrides[t] = eased; const wait = () => new Promise((r) => { setTimeout(r, 120); });
  const go = async (n) => { doc().querySelector(`[data-tab=${n}]`).click(); await wait(); }; await go('week'); await go('vandaag');
  const tick = () => [...doc().querySelectorAll('main button')].find((b) => /^Gedaan/.test(b.textContent.trim())); if (!tick()) return { none: doc().querySelector('main').textContent.slice(0, 300) }; tick().click(); await wait();
  return { frozen: st.overrides[t]?.frozen, min: st.overrides[t]?.ride?.min, was: st.overrides[t]?.was?.why };
} });
t('Afvinken legt ook een aangepaste training vast', () => { ok(tickEased.frozen, JSON.stringify(tickEased)); eq(tickEased.min, 50); eq(tickEased.was, 'rustiger'); });
const moreTimeRes = await inApp({ token: '', notes: [], extra: { setup: { step: 7 } }, settings: { gymMode: 'none', longFit: true, grow: '2020-01-06', rideBase: 'starter', eventName: 'Amstel Gold Race toerversie', eventDate: addDays(weekStart(localToday()), 180), eventKm: 240, avail: { free: [0, 45, 0, 45, 0, 0, 90], kids: [0, 45, 0, 45, 0, 0, 45] } }, act: async ({ w, doc }) => {
  const wait = (ms = 150) => new Promise((r) => { setTimeout(r, ms); }); [...doc().querySelectorAll('button')].find((b) => /^Maak je plan af/.test(b.textContent))?.click(); await wait(400);
  const wz = () => doc().getElementById('wizard'); const btn = (re) => [...wz().querySelectorAll('.wiz-body button')].find((b) => re.test(b.textContent)); for (let i = 0; i < 8 && !btn(/^(Ja, voeg toe|(Een|Anderhalf) uur extra)/); i++) {
    for (let k = 0; k < 5; k++) { const g = [...wz().querySelectorAll('.wiz-body [role=radiogroup]')].find((x) => !x.closest('details') && !x.querySelector('[aria-checked=true]')); if (!g) break; g.querySelector('button').click(); await wait(60); }
    [...wz().querySelectorAll('.wiz-nav button')].pop().click(); await wait(); }
  const a = wz()?.textContent || ''; const old = w.kbm.state.settings.avail.free[6]; btn(/^(Ja, voeg toe|(Een|Anderhalf) uur extra)/)?.click(); await wait(300); const neu = w.kbm.state.settings.avail.free[6]; const b = wz()?.textContent || ''; btn(/^Toch niet/)?.click(); await wait(300);
  return { a, b, old, neu, back: w.kbm.state.settings.avail.free[6] };
} });
t('Slot van de wizard: je groei, en een uur erbij geeft echt die langste rit', () => {
  const said = /wordt dat ([\du]+), en dan sta je sterker/.exec(moreTimeRes.a)?.[1]; ok(said, moreTimeRes.a.slice(-400)); ok(/Zo groeit je lange rit/.test(moreTimeRes.a)); ok(/Mooi dat je hiervoor gaat!240 km is een flinke uitdaging/.test(moreTimeRes.a) && /Liever een kortere afstand/.test(moreTimeRes.a), 'eerst waardering, dan de keuze'); ok(moreTimeRes.neu > moreTimeRes.old); ok(moreTimeRes.b.includes(`naar ${said}`), `${said}: ${moreTimeRes.b.slice(-400)}`);
  eq(moreTimeRes.back, moreTimeRes.old); ok(!/te ver|te weinig|flinke stap|kun je goed/.test(moreTimeRes.a));
});

t('Vaker kunnen dan je wilt: twee doordeweekse dagen en één weekenddag, met rust ertussen', () => {
  const p = (can, n) => pickDays(can, n).join();
  eq(p([0, 60, 60, 60, 0, 120, 90], 3), '1,3,5'); eq(p([60, 60, 60, 60, 60, 120, 120], 3), '1,3,6'); eq(p([60, 60, 60, 60, 60, 0, 0], 3), '0,2,4');
  eq(p([0, 0, 60, 0, 0, 90, 120], 3), '2,5,6', 'te weinig doordeweekse dagen'); eq(p([0, 60, 0, 0, 0, 0, 90], 3), '1,6'); eq(p([60, 60, 60, 60, 60, 60, 60], null), '0,1,2,3,4,5,6');
  for (let n = 2; n < 7; n++) eq(pickDays([60, 60, 60, 60, 60, 120, 120], n).length, n);
  for (let n = 2; n < 7; n++) { const x = pickDays([60, 60, 60, 60, 60, 120, 120], n, true); ok(x.length === n && x.includes(5) && x.includes(6), `beide weekenddagen, ${n} keer: ${x}`); }
});
t('Drukke week met eigen dagen: hooguit twee zwaar naast de lange rit, en maandag liever niet', () => {
  const s = { ...ownBase, busyOwn: true, planStart: '2027-01-04', eventDate: '2027-09-05', kidsMode: 'always', holidays: false, avail: { free: [0, 60, 0, 60, 0, 0, 150], kids: [45, 45, 0, 45, 0, 0, 90] } }; let hiit = 0;
  for (const { w, d } of daysOn(s).filter((x) => !x.w.mid && !x.w.after && x.w.phase !== 'race')) {
    const hard = d.flatMap((x, i) => x.sessions.filter((q) => q.slot === 'ride' && q.spec.fn !== 'long' && hardFn(q.spec.fn, q.spec.phase)).map(() => i));
    ok(hard.length <= 2 && !hard.includes(0), `week ${w.number}: ${hard}`); if (hard.length === 2) hiit++; ok(d[0].sessions.some((q) => q.slot === 'ride') || w.recovery, `week ${w.number}: maandag doet mee`);
  }
  ok(hiit > 2, 'twee keer kort en fel');
});
const busyDaysRes = await inApp({ token: '', settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 251), mids: [], kidsMode: 'alternate', kidsAnchor: weekStart(localToday()), gymMode: 'none', avail: { free: [0, 60, 0, 60, 0, 0, 150], kids: [0, 45, 0, 45, 0, 0, 90] } }, act: async ({ doc: page, w }) => {
  const doc = page(); const tick = () => new Promise((r) => { setTimeout(r, 120); }); doc.querySelector('[data-tab=instellingen]').click(); await tick(); doc.querySelector('[data-set=week]').click(); await tick();
  const busy = () => doc.querySelector('.busy-pick'); const kids = () => w.kbm.state.settings.avail.kids.join(); const free = () => w.kbm.state.settings.avail.free.join(); const r = { free: free() };
  busy().querySelectorAll('.daychip')[0].click(); await tick(); r.mon = kids(); r.same = free();
  doc.querySelectorAll('.day-pick:not(.busy-pick) .daychip')[2].click(); await tick(); r.keep = kids(); r.now = free();
  busy().querySelectorAll('.daychip')[6].click(); await tick(); r.both = kids(); busy().querySelectorAll('.daychip')[5].click(); await tick(); r.one = kids();
  [...busy().querySelectorAll('button')].find((b) => /^Volg weer/.test(b.textContent)).click(); await tick(); r.back = kids(); r.own = w.kbm.state.settings.busyOwn; return r;
} });
t('Drukke week: eigen dagen, los van je gewone week', () => {
  eq(busyDaysRes.mon, '45,45,0,45,0,0,90'); eq(busyDaysRes.same, busyDaysRes.free, 'je gewone week blijft gelijk'); eq(busyDaysRes.now, '0,60,60,60,0,0,150'); eq(busyDaysRes.keep, busyDaysRes.mon, 'en je drukke week ook');
  eq(busyDaysRes.both, '45,45,0,45,0,60,90'); eq(busyDaysRes.one, busyDaysRes.mon); eq([busyDaysRes.back, busyDaysRes.own].join(), '0,45,45,45,0,0,90,false');
});
const doneRes = await inApp({ settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 251), mids: [], kidsMode: 'never', gymMode: 'none', injury: { on: true, kind: 'rug' }, injuryAsked: true }, extra: { overrides: { [localToday()]: { ride: null, gym: { fn: 'gym', lvl: 0, phase: 'basis' } } } }, notes: [], acts: [{ id: 'g', type: 'WeightTraining', moving_time: 1740, start_date_local: `${localToday()}T09:00:00` }], act: async ({ doc }) => {
  const wait = (n) => new Promise((r) => { setTimeout(r, n); }); const time = (q) => doc().querySelector(q)?.textContent.replace(/\s+/g, ' ').match(/(\d+) min/)?.[1];
  const r = { hero: time('.hero .lens-h'), after: doc().querySelector('.hero')?.nextElementSibling?.className, acts: doc().querySelector('.hero-acts')?.textContent || '' }; doc().querySelector('#nav [data-tab=week]').click(); await wait(120); r.week = time('.day.today .dmin'); r.tiles = doc().querySelector('.wk-sum')?.textContent || ''; return r;
} });
t('Training gedaan: je echte tijd op Vandaag en in Week, en morgen er direct onder', () => {
  eq([doneRes.hero, doneRes.week].join(), '29,29'); eq(doneRes.after, 'next-row'); ok(/Je plan.*Normaal/.test(doneRes.tiles) && !/Niveau|Zwaarte/.test(doneRes.tiles), doneRes.tiles); ok(!/Bekijk de/.test(doneRes.acts), `klaar, dus geen oefeningen meer: ${doneRes.acts}`);
});

const soreRes = {}; for (const v of [2, 5, 8]) soreRes[v] = await inApp({ token: '', settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 251), eventKm: 216, eventHm: 4400, mids: [], injury: { on: true, kind: 'knie' }, injuryAsked: true }, extra: { checkins: { [localToday()]: { rug: v } } }, act: async ({ doc }) => {
  doc().querySelector('[data-tab=week]').click(); await new Promise((r) => setTimeout(r, 150)); return doc().querySelector('.week-sore')?.textContent || '';
} });
t('Je blessure in Week zegt hetzelfde als je zelf aangaf', () => {
  eq(soreRes[2], '', 'goed'); ok(/is gevoelig/.test(soreRes[5]), `matig: ${soreRes[5]}`); ok(/doet pijn/.test(soreRes[8]), `slecht: ${soreRes[8]}`);
});
t('Klimblokken passen altijd in de rit, hoe kort hij ook is', () => {
  for (let min = 30; min <= 300; min += 5) for (const k of [1, 2, 3]) for (const m of [15, 20, 25, 35, 50]) {
    const r = make({ fn: 'long', min, lvl: 2, phase: 'opbouw', climbs: [k, m] }); ok(r.blocks.every((b) => b.steps.every((x) => x.m > 0)), `${min} min, ${k}x${m}`); eq(r.minutes, min);
  }
});
t('Een drukke week geeft een loper echt lucht', () => {
  const s = { ...ownBase, eventSport: 'Run', eventKm: 42.2, eventHm: '', eventDate: '2027-05-30', bikeMode: 'none', runBase: 'regular', holidays: false, avail: { free: [60, 60, 0, 60, 60, 0, 165], kids: [60, 60, 0, 60, 60, 0, 90] } };
  const sum = (w) => generateWeek(w, s, 1).days.flatMap((d) => d.sessions).reduce((a, x) => a + make(x.spec).minutes, 0);
  let n = 0; for (const w of season(s).filter((x) => x.idx > 3 && !x.recovery && !x.mid && !x.after && ['basis', 'opbouw', 'specifiek'].includes(x.phase))) { const a = sum(w); const b = sum({ ...w, kids: true }); ok(b <= a * 0.85, `week ${w.idx}: ${a} naar ${b}`); n += 1; } ok(n > 5, String(n));
});

// Een plan dat al drie weken loopt: andere dagen gelden vanaf nu, wat je deed blijft staan.
const running = await inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -21), eventDate: addDays(weekStart(localToday()), 230), eventKm: 216, eventHm: 4400, mids: [], kidsMode: 'never', gymMode: 'none', holidays: false, avail: { free: [0, 60, 60, 60, 0, 90, 120], kids: [0, 60, 60, 60, 0, 60, 60] } }, act: async ({ doc: page, w }) => {
  const doc = page(); const wait = (ms = 150) => new Promise((r) => setTimeout(r, ms)); const k = w.kbm; const nowWeek = weekStart(localToday());
  const rides = (start) => k.weekPlan(k.weeks().find((x) => x.start === start)).days.filter((d) => d.sessions.some((x) => x.slot === 'ride')); const day = (d) => (new Date(`${d.date}T12:00`).getDay() + 6) % 7;
  const past = rides(addDays(nowWeek, -7)).find((d) => day(d) === 2)?.date; doc.querySelector('[data-tab=week]').click(); await wait(); doc.querySelector('[aria-label="Week terug"]').click(); await wait();
  [...doc.querySelectorAll('.day-h')].find((x) => /^wo/.test(x.textContent)).click(); await wait(); [...doc.querySelectorAll('.day-p button')].find((x) => /^Gedaan/.test(x.textContent))?.click(); await wait();
  const ticked = !!k.state.tickedRide?.[past]; const was = JSON.stringify(rides(addDays(nowWeek, -7)).find((d) => d.date === past)?.sessions.find((x) => x.slot === 'ride').spec.fn);
  doc.querySelector('[data-tab=instellingen]').click(); await wait(); doc.querySelector('[data-set=week]').click(); await wait();
  [...doc.querySelectorAll('.per-seg button')].find((x) => /^1/.test(x.textContent)).click(); await wait(300);
  const kept = JSON.stringify(rides(addDays(nowWeek, -7)).find((d) => d.date === past)?.sessions.find((x) => x.slot === 'ride').spec.fn);
  return { past, ticked, was, kept, still: !!k.state.tickedRide?.[past], next: [1, 2, 4].map((n) => rides(addDays(nowWeek, 7 * n)).map(day).join('')), start: k.state.settings.planStart, day: k.state.settings.eventDate };
} });
t('Andere dagen kiezen terwijl je plan al loopt', () => {
  ok(running.past && running.ticked, JSON.stringify(running)); eq(running.kept, running.was, 'gedaan blijft staan'); ok(running.still, 'vinkje'); eq(running.next.join(), '256,256,256', 'beide weekenddagen blijven staan');
  eq(running.start, addDays(weekStart(localToday()), -21), 'je plan begint niet opnieuw');
});

const gymTipRes = await inApp({ token: '', settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 251), eventKm: 216, eventHm: 4400, mids: [], kidsMode: 'never', holidays: false, gymMode: 'gym', gymDays: [5], gymFix: '2020-01-06', gymPicked: true, avail: { free: [0, 60, 0, 60, 0, 0, 180], kids: [0, 60, 0, 60, 0, 0, 90] } }, act: async ({ doc: page, w }) => {
  const doc = page(); const wait = (ms = 200) => new Promise((r) => setTimeout(r, ms)); const k = w.kbm; const wk = () => k.weekPlan(k.weeks()[1]).days; const gyms = () => wk().filter((d) => d.sessions.some((x) => x.slot === 'gym')).map((d) => dow(d.date)).join();
  doc.querySelector('[data-tab=week]').click(); await wait(); doc.querySelector('[aria-label="Week vooruit"]').click(); await wait(); [...doc.querySelectorAll('.day-h')].find((x) => /^za/.test(x.textContent)).click(); await wait();
  const out = { before: gyms(), text: doc.querySelector('.gym-tip')?.textContent || '' }; out.opts = [...(doc.querySelectorAll('.gym-tip option') || [])].slice(1).map((o) => dow(o.value)).join();
  const b = (re) => [...doc.querySelectorAll('.gym-tip button')].find((x) => re.test(x.textContent)); const go = b(/^Naar /); out.best = go?.textContent; go?.click(); await wait(300); out.moved = gyms();
  doc.querySelector('[aria-label="Week vooruit"]').click(); await wait(); [...doc.querySelectorAll('.day-h')].find((x) => /^za/.test(x.textContent)).click(); await wait(); const had = !!b(/^Laat staan/); b(/^Laat staan/)?.click(); await wait(300); out.quiet = had && !doc.querySelector('.gym-tip'); return out;
} });
t('Kracht voor een zware dag: hij blijft staan, met een tip om te verplaatsen of over te slaan', () => {
  eq(gymTipRes.before, '5'); ok(/De dag erna staat je lange rit klaar. Tip: verplaats je kracht, dan begin je met frisse benen/.test(gymTipRes.text), gymTipRes.text); ok(/Sla over/.test(gymTipRes.text)); ok(!/[56]/.test(gymTipRes.opts), `nooit naar de lange rit zelf: ${gymTipRes.opts}`); ok(gymTipRes.best && !/[56]/.test(gymTipRes.moved), JSON.stringify(gymTipRes)); ok(gymTipRes.quiet, 'Laat staan haalt de tip weg');
});

t('Gym gaat met precies één stap met een tijd naar je kalender, anders kun je hem niet starten', () => {
  const steps = GYM_TEXT.split('\n').filter((x) => x.startsWith('- ')); eq(steps.join(), '- Twee rondes langs de apparaten 30m');
  for (const x of [...GYM, ...MAT]) ok(GYM_TEXT.includes(`• ${x.name}`), x.name); eq(make({ fn: 'gym' }).text, GYM_TEXT);
});

t('Een drukke week maakt voor een fietser geen enkele rustige rit langer', () => {
  for (const kids of [[45, 45, 0, 45, 0, 60, 90], [60, 60, 0, 60, 0, 60, 165]]) {
    const s = { ...ownBase, holidays: false, kidsMode: 'never', avail: { free: [60, 60, 0, 60, 0, 60, 165], kids } };
    const min = (w) => generateWeek(w, s, 1).days.map((d) => d.sessions.filter((x) => x.slot === 'ride' && ['z2', 'recovery', 'long'].includes(x.spec.fn)).reduce((a, x) => a + make(x.spec).minutes, 0));
    for (const w of season(s).filter((x) => !x.mid && !x.after && x.phase !== 'race')) { const a = min(w); const b = min({ ...w, kids: true }); for (let i = 0; i < 7; i++) if (a[i]) ok(b[i] <= a[i], `week ${w.idx} dag ${i}: ${a[i]} naar ${b[i]}`); }
  }
});
const dayText = async (settings) => inApp({ token: '', settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 160), mids: [], kidsMode: 'never', gymMode: 'none', holidays: false, ...settings }, act: async ({ doc: page }) => {
  const doc = page(); const wait = () => new Promise((r) => setTimeout(r, 200)); doc.querySelector('[data-tab=instellingen]').click(); for (let i = 0; i < 25 && !doc.querySelector('[data-set=week]'); i++) await wait(); doc.querySelector('[data-set=week]').click(); for (let i = 0; i < 25 && !doc.querySelector('.day-pick'); i++) await wait(); return doc.querySelector('.day-pick').textContent;
} });
const allRun = await dayText({ eventSport: 'Run', eventKm: 42.2, eventHm: '', bikeMode: 'none', runBase: 'weekly', avail: { free: [60, 60, 0, 60, 60, 90, 90], kids: [45, 45, 0, 45, 45, 45, 45] } });
const nextDays = await dayText({ eventKm: 160, eventHm: 2000, spare: [0, 0, 0, 60, 0, 0, 0], perWeek: 4, avail: { free: [60, 60, 0, 0, 60, 0, 120], kids: [45, 45, 0, 0, 45, 0, 60] } });
t('De tekst bij je dagen belooft niet meer dan je schema doet', () => {
  ok(/Bergop plant hooguit [34] lopen per week/.test(allRun), allRun); ok(/meestal alleen (zater|zon)dag|blijft meestal vrij|komt meestal een kortere/.test(allRun), allRun);
  ok(/Je traint op/.test(nextDays) && !/rust tussen/.test(nextDays), nextDays);
});
const adviceNoLink = await inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -21), eventDate: addDays(weekStart(localToday()), 200), eventKm: 160, eventHm: 2000, mids: [], holidays: false, gymMode: 'none' }, act: async ({ doc }) => { await new Promise((r) => setTimeout(r, 200)); return doc().querySelector('#main').textContent; } });
t('Het advies na drie weken komt ook als je niet gekoppeld bent', () => ok(/Zo werk je naar/.test(adviceNoLink), adviceNoLink.slice(0, 600)));
t('Meer gemist dan gedaan heet niet "het meeste is gelukt"', () => { ok(!/meeste/.test(plainWeek({ compliance: 0.74 }, { missed: 3, hours: 0.74, most: true }))); ok(/meeste/.test(plainWeek({ compliance: 0.88 }, { missed: 1, hours: 0.88 }))); });

const tickStill = await inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -7), eventDate: addDays(weekStart(localToday()), 223), eventKm: 160, eventHm: 2000, kidsMode: 'never', mids: [], holidays: false, gymMode: 'gym', gymDays: [], gymFix: '2020-01-06' }, extra: { overrides: { [localToday()]: { ride: { fn: 'z2', min: 60 }, gym: null } } }, act: async ({ doc: page }) => {
  const doc = page(); const wait = () => new Promise((r) => setTimeout(r, 300)); await wait(); const top = () => Math.round(doc.querySelector('.hero-mtn').getBoundingClientRect().top); const a = top();
  [...doc.querySelectorAll('.hero-acts button')].find((b) => /^Gedaan$/.test(b.textContent)).click(); await wait(); const m = doc.querySelector('.hero-mtn'); const c = doc.querySelector('.hero .coach');
  return { a, b: top(), done: m.classList.contains('is-done'), after: !!(m.compareDocumentPosition(c) & 4) };
} });
t('Afvinken: de berg blijft op zijn plek en het compliment staat eronder', () => { ok(tickStill.done, JSON.stringify(tickStill)); eq(tickStill.b, tickStill.a); ok(tickStill.after); });

t('Een loper kiest zelf of de lange loop langer mag dan de tijd van die dag', () => {
  const free = [0, 60, 0, 60, 0, 90, 0]; const base = { ...structuredClone(DEFAULT_SETTINGS), eventName: 'Test', eventShort: 'Test', eventSport: 'Run', eventKm: 42.2, eventHm: 0, eventDate: '2027-06-20', planStart: '2026-12-28', runBase: 'weekly', bikeMode: 'none', kidsMode: 'never', busyWeeks: {}, mids: [], holidays: false, avail: { free, kids: free } };
  const top = (x) => { const s = { ...base, ...x }; return Math.max(...season(s).flatMap((w) => generateWeek(w, s, 1).days).flatMap((d) => d.sessions).filter((y) => y.spec.fn === 'runlong').map((y) => y.spec.min)); };
  ok(top({ longFit: true }) <= 90, String(top({ longFit: true }))); ok(top({}) > 90, `bestaande plannen blijven groeien: ${top({})}`);
});
t('Je langste loop van nu bepaalt het begin, een oud plan houdt zijn drie jaar', () => {
  const first = (x) => runPlans(runGoal(42.2, { runBase: 'weekly', ...x })).map((p) => slotRides(p).find((y) => y.fn === 'runlong')?.min || 0)[0];
  eq(first({ ran: { km: 21.3, real: 21.3 } }), 90); eq(first({ ran: { km: 21.3, real: 21.3 }, ranNow: { km: 10.2, real: 10.2 } }), 60);
  eq(first({ ran: { km: 21.3, real: 21.3 }, ranNow: { km: 10.2, real: 10.2 }, runKm: 15 }), 75, 'je eigen keuze gaat voor');
});
const vijf = await inApp({ token: '', notes: [], settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 251), kidsMode: 'never', mids: [], holidays: false, gymMode: 'gym', gymDays: [2], gymPicked: true, gymFix: '2020-01-06', avail: { free: [0, 60, 0, 60, 0, 90, 150], kids: [0, 60, 0, 60, 0, 90, 150] } }, act: async ({ doc }) => {
  const rest = () => new Promise((r) => { setTimeout(r, 150); }); const q = (s) => doc().querySelector(s); const o = { arrow: !!q('.hero-count svg') };
  q('#nav [data-tab=week]').click(); await rest();
  for (const n of [...doc().querySelectorAll('.day-h')].keys()) { if (q('.detail > .steps')) break; doc().querySelectorAll('.day-h')[n].click(); await rest(); }
  o.shut = q('.detail > .steps') && !q('.detail > .steps').open; o.table = !!q('.steps .sched'); o.loose = !!q('.detail > .sched');
  q('#nav [data-tab=instellingen]').click(); await rest(); o.sum = q('[data-set=gym]').textContent;
  q('[data-set=gym]').click(); await rest(); o.gym = q('.set-body').textContent; q('.set-back').click(); await rest(); await rest();
  q('[data-set=week]').click(); await rest(); o.week = q('.set-body').textContent; return o;
} });
t('Pijltje bij je tochtkaart, stappen ingeklapt in Week en kracht op een eigen regel', () => {
  ok(vijf.arrow, 'pijltje'); ok(vijf.shut && vijf.table && !vijf.loose, JSON.stringify([vijf.shut, vijf.table, vijf.loose]));
  ok(/Gym, 1 keer per week/.test(vijf.sum), vijf.sum); ok(/Gymdagen/.test(vijf.gym) && /boven op je uren bij Week en tijd/.test(vijf.gym), vijf.gym);
  ok(!/Gymdagen/.test(vijf.week) && /Kracht\+ .{3,9} per weekKomt boven op deze uren/.test(vijf.week), 'bij je uren blijft alleen staan dat het extra is');
});
t('Een herstelweek van een loper is nooit langer dan de gewone week ervoor, ook met weinig uren', () => {
  for (const free of [[0, 60, 0, 0, 0, 90, 0], [0, 60, 0, 60, 0, 90, 0], [0, 45, 0, 45, 0, 60, 60], [60, 60, 60, 60, 0, 120, 90]]) for (const runBase of ['weekly', 'some', 'new']) for (const eventKm of [21.1, 42.2]) {
    const s = { ...structuredClone(DEFAULT_SETTINGS), eventName: 'Test', eventShort: 'Test', eventSport: 'Run', eventKm, eventHm: 0, eventDate: '2027-06-20', planStart: '2026-12-28', runBase, bikeMode: 'none', kidsMode: 'never', busyWeeks: {}, mids: [], holidays: false, avail: { free, kids: free } };
    let last = 0; for (const w of season(s).filter((x) => ['basis', 'opbouw', 'specifiek'].includes(x.phase))) {
      const m = generateWeek(w, s, 1).days.flatMap((d) => d.sessions).find((x) => x.spec.fn === 'runlong')?.spec.min || 0;
      if (w.recovery) ok(!last || m < last, `${free} ${runBase} ${eventKm} week ${w.number}: ${m} na ${last}`); else last = m;
    }
  }
});

t('Feestdagen: een dag die je uitvinkt, is weer een gewone trainingsdag', () => {
  const s = { ...ownBase, planStart: '2026-12-28', eventDate: '2027-09-05', kidsMode: 'never', holidays: true, gymMode: 'none', avail: { free: [60, 60, 0, 60, 0, 0, 150], kids: [60, 60, 0, 60, 0, 0, 90] } };
  const day = (x, date) => season(x).filter((w) => w.start <= date).slice(-1).flatMap((w) => generateWeek(w, x, 1).days).find((d) => d.date === date);
  const own = { ...s, holidayTrain: ['oudjaarsdag', 'tweede paasdag'] };
  ok(day(s, '2026-12-31').free && !day(s, '2026-12-31').sessions.length, 'eerst vrij'); ok(!day(own, '2026-12-31').free && day(own, '2026-12-31').sessions.length, 'nu training');
  ok(!day(own, '2027-03-29').free && !day(own, '2027-03-29').extra, 'geen extra rit meer nodig'); ok(day(own, '2027-03-28').free, 'eerste paasdag blijft vrij');
  eq(freeFor({ holidays: false }, '2026-12-31'), null); eq(freeFor(own, '2027-12-31'), null, 'elk jaar');
});
const holiPick = await inApp({ token: '', settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 251), mids: [], kidsMode: 'never', gymMode: 'none', holidays: true }, act: async ({ doc: page, w }) => {
  const doc = page(); const wait = () => new Promise((r) => { setTimeout(r, 150); }); doc.querySelector('[data-tab=instellingen]').click(); await wait(); const row = () => doc.querySelector('[data-set=feest]').textContent; doc.querySelector('[data-set=feest]').click(); await wait();
  const box = (re) => [...doc.querySelectorAll('.holi-list label')].find((x) => re.test(x.textContent)).querySelector('input'); const r = { n: doc.querySelectorAll('.holi-list input:checked').length };
  box(/^Koningsdag/).click(); await wait(); r.train = w.kbm.state.settings.holidayTrain.join(); r.left = doc.querySelectorAll('.holi-list input:checked').length; r.says = box(/^Koningsdag/).closest('label').textContent;
  doc.querySelector('[data-tab=vandaag]').click(); await wait(); doc.querySelector('[data-tab=instellingen]').click(); await wait(); if (!doc.querySelector('[data-set=feest]')) { doc.querySelector('.set-back, .back')?.click(); await wait(); } r.sum = doc.querySelector('[data-set=feest]') ? row() : '';
  return r;
} });
t('Instellen, Feestdagen: elke dag los te kiezen', () => { eq([holiPick.n, holiPick.train, holiPick.left].join(), '13,Koningsdag,12'); ok(/(training|geen training in je schema)$/.test(holiPick.says), holiPick.says); ok(/behalve 1 dag/.test(holiPick.sum), `samenvatting: ${holiPick.sum}`); });
// Je dagen aanpassen op dag `day` (0 is maandag), om `hour` uur. free: je dagen ervoor. Elke tik zet die dag aan of uit.
const lateChange = (hour, free, { day = 0, chip = day === 6 ? 5 : day, taps = 1, busy = false, pick = null, own = null, first = null } = {}) => inApp({ token: '', settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 251), mids: [], kidsMode: 'never', gymMode: 'none', holidays: false, avail: { free, kids: [60, 60, 0, 0, 0, 0, 90] } }, act: async ({ doc: page, w }) => {
  const doc = page(); const wait = () => new Promise((r) => { setTimeout(r, 120); }); const D = w.Date; const t0 = addDays(weekStart(localToday()), day); const [y, m, d] = t0.split('-').map(Number); const off = new Date(y, m - 1, d, hour).getTime() - Date.now();
  w.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } };
  const st = () => w.kbm.state; const tab = async (x) => { doc.querySelector(`[data-tab=${x}]`).click(); await wait(); }; st().overrides = {}; st().late = null; if (own) st().overrides[t0] = { ride: own };
  const plan = (i) => w.kbm.weekPlan(w.kbm.weeks()[i]).days.map((x) => x.sessions.map((y2) => `${y2.spec.fn}${y2.spec.min}`).join('+')); await tab('week'); const r = { before: plan(0), nextWas: plan(1), thirdWas: plan(2) };
  if (busy) { [...doc.querySelectorAll('button')].find((b) => /^Drukke week/.test(b.textContent)).click(); await wait(); }
  else { await tab('instellingen'); doc.querySelector('[data-set=week]').click(); await wait(); if (first != null) { doc.querySelectorAll('.day-pick .daychip')[first].click(); await wait(); } for (let i = 0; i < taps; i++) { doc.querySelectorAll('.day-pick .daychip')[chip].click(); await wait(); } }
  const dlg = doc.querySelector('.late-line'); r.ask = dlg?.textContent || ''; r.asks = doc.querySelectorAll('.late-line').length; r.pops = doc.querySelectorAll('dialog.sheet').length;
  if (pick) { [...dlg.querySelectorAll('button')].find((b) => b.textContent === pick).click(); r.focus = doc.activeElement?.tagName; w.kbm.render(); r.stays = doc.activeElement?.tagName; await wait(); r.gone = !doc.querySelector('.late-line'); }
  r.after = plan(0); r.next = plan(1); r.third = plan(2); r.late = (st().settings.lateDays || []).join() === t0; await tab('vandaag'); r.any = [...doc.querySelectorAll('button')].some((b) => /Toch trainen/.test(b.textContent)); return r;
} });
const noMon = [0, 60, 0, 60, 0, 0, 150]; const withMon = [60, 60, 0, 60, 0, 0, 150]; const noTue = [60, 0, 0, 60, 0, 0, 150];
const lateEve = await lateChange(20, noMon);
const lateMorn = await lateChange(9, noMon);
const lateTue = await lateChange(9, noTue, { day: 1 });
const lateTueEve = await lateChange(20, noTue, { day: 1 });
const lateTwice = await lateChange(20, withMon, { day: 1, taps: 2 });
const lateBusy = await lateChange(20, noMon, { busy: true });
const lateYes = await lateChange(20, noMon, { pick: 'Ook vandaag' });
const lateOff = await lateChange(9, withMon);
const lateOffYes = await lateChange(9, withMon, { pick: 'Ook vandaag' });
const lateSun = await lateChange(9, noMon, { day: 6 });
const lateOwn = await lateChange(20, noTue, { day: 1, own: { fn: 'z2', min: 40, lvl: 1, phase: 'basis' } });
t('Je dagen aangepast na 12 uur: vandaag komt er niets ongevraagd bij, volgende week wel', () => {
  for (const x of [lateEve, lateMorn, lateTueEve]) { eq(x.after.join('|'), x.before.join('|'), 'deze week blijft zoals hij was'); ok(/^Je wijziging geldt vanaf morgen\. Vandaag kan er nog .* bij\.Ook vandaag$/.test(x.ask) && !x.pops && x.late && x.any, JSON.stringify(x)); }
  ok(lateEve.next[0], `volgende week maandag: ${lateEve.next.join('|')}`); ok(lateTue.after[1] && !lateTue.ask, `dinsdag voor 12 uur telt vandaag mee: ${lateTue.after.join('|')}`);
});
t('Je dagen aangepast na 12 uur: kies je ook vandaag, dan geldt het meteen', () => {
  ok(lateYes.after[0] && !lateYes.late && lateYes.gone && lateYes.focus === 'H2' && lateYes.stays === 'H2', JSON.stringify(lateYes));
});
t('Je dagen aangepast na 12 uur: wat er al stond of wat je zelf koos, blijft', () => {
  ok(lateTwice.before[1] && !lateTwice.ask, 'uit en weer aan, dus geen regel meer'); eq(lateTwice.after.join('|'), lateTwice.before.join('|'), 'uit en weer aan: de training van vandaag blijft');
});
t('Na 12 uur een drukke week: vandaag komt er niets bij', () => {
  eq(lateBusy.after[0], '', `drukke week: ${lateBusy.after.join('|')}`); ok(lateBusy.after[1], 'dinsdag wel');
});
t('Je dagen aangepast na 12 uur: je eigen keuze van vandaag blijft', () => {
  eq(lateOwn.after[1], 'z240', 'wat je vandaag zelf koos, blijft staan'); ok(!lateOwn.ask, lateOwn.ask);
});
t('Op maandag vraagt Bergop het de hele dag, ook als je training van vandaag vervalt', () => {
  ok(/geldt vanaf morgen\. Vandaag blijft zoals het was/.test(lateOff.ask), lateOff.ask); eq(lateOff.after[0], lateOff.before[0], 'vandaag blijft'); eq(lateOff.next[0], '', 'volgende week niet meer');
});
t('Op maandag: ook vandaag haalt je training weg', () => {
  eq(lateOffYes.after[0], '', 'ook vandaag: weg'); ok(lateOffYes.gone, 'de regel is weg');
});
const sunMon = await lateChange(9, noMon, { day: 6, chip: 0 });
const sunYes = await lateChange(9, noMon, { day: 6, chip: 0, pick: 'Toch morgen al' });
const sunFri = await lateChange(9, noMon, { day: 6, chip: 4 });
const sunBack = await lateChange(9, noMon, { day: 6, chip: 0, taps: 2 });
const sunBoth = await lateChange(9, noMon, { day: 6, first: 4, chip: 0 });
t('Op zondag twee keer wijzigen: wat al inging, blijft', () => { ok(sunBoth.next[4] && !sunBoth.next[0] && sunBoth.third[0] && sunBoth.asks === 1, JSON.stringify(sunBoth)); });
const sunTwice = await lateChange(9, noMon, { day: 6, chip: 0, taps: 3 });
t('Op zondag vraagt Bergop of je nieuwe week morgen al ingaat', () => {
  ok(/^Je week met extra trainingsdag begint ma\s.* De komende week blijft zoals hij was\.Toch morgen al$/.test(sunMon.ask) && sunMon.asks === 1 && !sunMon.pops, sunMon.ask);
  eq(sunMon.next.join('|'), sunMon.nextWas.join('|'), 'de komende week blijft zoals hij was'); eq(sunMon.after.join('|'), sunMon.before.join('|'), 'deze week blijft'); ok(sunMon.third[0] && !sunMon.thirdWas[0], `de week erna wel: ${sunMon.third.join('|')}`);
});
const sunFree = await inApp({ token: '', settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 251), mids: [], kidsMode: 'never', gymMode: 'none', holidays: true, holidayTrain: [], avail: { free: withMon, kids: [60, 60, 0, 0, 0, 0, 90] } }, act: async ({ doc: page, w }) => {
  const doc = page(); const wait = () => new Promise((r) => { setTimeout(r, 120); }); const D = w.Date; const off = new Date(2027, 2, 28, 9).getTime() - Date.now(); // eerste paasdag; morgen is tweede paasdag
  w.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } };
  const mon = () => w.kbm.weeks().flatMap((x) => w.kbm.weekPlan(x).days).find((x) => x.date === '2027-03-29').sessions.length; const go = async (k) => { doc.querySelector('[data-tab=instellingen]').click(); await wait(); doc.querySelector('.set-back')?.click(); await wait(); doc.querySelector(`[data-set=${k}]`).click(); await wait(); };
  doc.querySelector('[data-tab=week]').click(); await wait(); const r = { was: mon() }; await go('feest'); [...doc.querySelectorAll('.holi-list label')].find((x) => /^Tweede paasdag/.test(x.textContent)).querySelector('input').click(); await wait();
  r.now = mon(); r.held = !!w.kbm.state.settings.weekWas; r.says = [...doc.querySelectorAll('.holi-list label')].find((x) => /^Tweede paasdag/.test(x.textContent)).textContent; return r;
} });
t('Op zondag een feestdag uitvinken: morgen geldt dat meteen', () => { eq([sunFree.was, sunFree.now, sunFree.held].join(), '0,1,false', JSON.stringify(sunFree)); ok(/ training$/.test(sunFree.says), sunFree.says); });
const sunLess = await lateChange(9, withMon, { day: 6, chip: 0 });
t('Voortgang: de coach zegt alleen wat gemeten is, en vergelijkt vier weken met ervoor', () => {
  const T = '2026-12-29'; const a = (n, min, w, hr = 130) => ({ type: 'Ride', start_date_local: `${addDays(T, -n)}T10:00:00`, moving_time: min * 60, icu_weighted_avg_watts: w, average_heartrate: hr });
  const f = (acts, well = {}) => { const p = progress({ acts, well, t: T, lthr: 160, hours: (m) => `${m}m` }); return `${p.head} ${p.lines.map((x) => `${x.way}:${x.name}:${x.text}`).join(' ')}`; };
  eq(f([]).trim(), 'Je bent begonnen.');
  eq(f([a(2, 60, 150)]), 'Je bent begonnen. flat:Regelmaat:1 rit in vier weken.');
  const up = f([a(1, 90, 165), a(5, 60, 165), a(9, 60, 165), a(12, 60, 165), a(35, 60, 150), a(40, 60, 150), a(45, 60, 150)], { [T]: { ctl: 45 }, [addDays(T, -28)]: { ctl: 38 } });
  ok(/^Je gaat vooruit\..*van 38 naar 45.*10% meer watt.*90m, eerder was dat 60m.*4 ritten in vier weken, in de vier weken ervoor 3/.test(up), up);
  ok(/rest:Herstel:/.test(f([], { [T]: { ctl: 50, atl: 80 } })) && !/Herstel/.test(f([], { [T]: { ctl: 50, atl: 60 } })), 'veel gedaan: dan zegt de coach dat ook');
  ok(/^Het ging even rustiger.*van 45 naar 38/.test(f([], { [T]: { ctl: 38 }, [addDays(T, -28)]: { ctl: 45 } })));
});
t('Voortgang: een e-bikerit telt niet als langste rit', () => {
  const T = '2026-12-29'; const a = (type, n, min) => ({ type, start_date_local: `${addDays(T, -n)}T10:00:00`, moving_time: min * 60 });
  const names = (l) => progress({ acts: l, t: T }).lines.map((x) => x.name).join(); const old = a('Ride', 40, 90);
  ok(!/Langste rit/.test(names([a('EBikeRide', 2, 240), old])) && /Langste rit/.test(names([a('Ride', 2, 240), old])));
});
t('een fietsdag van een half uur blijft elke gewone week een rit, en de lange rit past in de dag', () => {
  const s = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', eventDate: '2027-09-05', eventKm: 100, kidsMode: 'never', gymMode: 'none', holidays: false, mids: [], longFit: true, avail: { free: [30, 0, 60, 0, 30, 0, 120], kids: [30, 0, 60, 0, 30, 0, 120] } };
  for (const w of season(s).filter((x) => ['basis', 'opbouw', 'specifiek'].includes(x.phase) && !x.ftpTest && !x.ftpTry && !x.hornTest)) {
    const d = generateWeek(w, s, 1).days.map((x) => x.sessions.filter((y) => y.slot === 'ride').reduce((n, y) => n + make(y.spec).minutes, 0));
    ok(d[0] > 0 && d[4] > 0, `week ${w.number}: ${d.join()}`); ok(d.every((m, i) => m <= Math.max(s.avail.free[i], 0) + 5), `past: ${d.join()}`);
  }
  eq(make({ fn: 'long', min: 30, phase: 'basis' }).minutes, 30);
});
t('de week van je tocht past in je dagen: op een dag van een half uur ook een half uur losrijden', () => {
  const grid = [30, 0, 30, 0, 30, 0, 0]; const s = { ...DEFAULT_SETTINGS, planStart: '2026-12-28', eventDate: '2027-04-17', eventKm: 240, kidsMode: 'never', gymMode: 'none', holidays: false, longFit: true, mids: [{ name: 'Rondje', date: '2027-02-21', km: 120, sport: 'Ride' }], avail: { free: grid, kids: grid } };
  let seen = 0;
  for (const w of season(s)) for (const d of generateWeek(w, s, 1).days) for (const x of d.sessions) if (x.slot === 'ride' && x.spec.fn !== 'event') { if (x.spec.fn === 'openers') seen++; ok(make(x.spec).minutes <= 30, `${d.date} ${x.spec.fn} ${make(x.spec).minutes}`); }
  ok(seen >= 2, `openers ${seen}`); eq(make({ fn: 'openers', min: 40 }).minutes, 40); eq(make({ fn: 'openers', min: 30 }).minutes, 30);
});
t('Voortgang: na een stille maand zegt de coach niet dat je conditie goed vastzit', () => {
  const T = '2026-12-29'; const a = (n) => ({ type: 'Ride', start_date_local: `${addDays(T, -n)}T10:00:00`, moving_time: 3600 });
  eq(progress({ acts: [a(3), ...[30, 34, 38, 42, 46, 50].map(a)], t: T }).head, 'Het ging even rustiger.');
  eq(progress({ acts: [...[3, 7, 11, 15, 19].map(a), ...[30, 34, 38, 42, 46, 50].map(a)], t: T }).head, 'Je houdt je conditie goed vast.');
});
t('een drukke week is voor een loper nooit langer dan dezelfde week zonder drukte', () => {
  for (const [km, runBase] of [[10, 'new'], [21.1, 'sometimes'], [42.2, 'weekly']]) for (const grid of [[30, 30, 30, 30, 30, 0, 0], [0, 60, 0, 60, 0, 0, 90]]) {
    const s = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', eventSport: 'Run', eventDate: '2027-05-30', eventKm: km, runBase, gymMode: 'none', holidays: false, longFit: true, kidsMode: 'never', mids: [], avail: { free: grid, kids: grid } };
    const sum = (w, o) => generateWeek({ ...w, kids: o }, { ...s, kidsMode: 'pick' }, 1).days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride' && x.spec.fn !== 'event').reduce((n, x) => n + make(x.spec).minutes, 0);
    for (const w of season(s)) ok(sum(w, true) <= sum(w, false), `${km} ${runBase} week ${w.number}: ${sum(w, true)} tegen ${sum(w, false)}`);
  }
});
t('Voortgang: daalt je fitheid, dan heet dat niet "goed vast"', () => {
  const T = '2026-12-29'; const a = (n) => ({ type: 'Ride', start_date_local: `${addDays(T, -n)}T10:00:00`, moving_time: 2400 }); const well = { [T]: { ctl: 45, atl: 45 }, [addDays(T, -28)]: { ctl: 55, atl: 55 } };
  const p = progress({ acts: [...[2, 5, 9, 12, 16, 20, 24].map(a), ...[30, 36, 42, 48].map(a)], well, t: T }); ok(p.lines.some((x) => x.name === 'Fitheid' && x.way === 'down'), JSON.stringify(p)); eq(p.head, 'Je pakt het weer op.');
});
const setBack = await inApp({ token: '', settings: { planStart: weekStart(localToday()), eventDate: addDays(weekStart(localToday()), 251), mids: [] }, act: async ({ doc: page, w }) => {
  // Een andere baan in hetzelfde tabblad kan de focus afpakken. Daarom houdt de test zelf bij wat de app het laatst focus gaf.
  let last = null; const real = w.HTMLElement.prototype.focus; w.HTMLElement.prototype.focus = function focus(...a) { last = this; return real.apply(this, a); };
  const doc = page(); const go = async (s) => { doc.querySelector(s).click(); await new Promise((r) => { setTimeout(r, 200); }); };
  await go('[data-tab=instellingen]'); await go('[data-set=feest]'); await go('[data-tab=vandaag]'); await go('[data-tab=instellingen]'); await go('[data-set=week]'); await go('.set-back');
  for (let i = 0; i < 30 && last?.dataset.set !== 'week'; i++) await new Promise((r) => { setTimeout(r, 100); }); // draait alles tegelijk, dan duurt het soms iets langer
  return { menu: !!doc.querySelector('[data-set=week]'), focus: last?.isConnected ? last.dataset.set : 'weg' };
} });
t('Instellen: terug brengt je naar het menu, ook als je eerder via de onderbalk wegging', () => { eq(JSON.stringify(setBack), '{"menu":true,"focus":"week"}'); });
t('Voortgang: zonder trainingen en met fitheid nul ben je begonnen', () => {
  const T = '2026-12-29'; const well = { [T]: { ctl: 0, atl: 0 }, [addDays(T, -28)]: { ctl: 0, atl: 0 } }; const p = progress({ acts: [], well, t: T });
  eq(p.head, 'Je bent begonnen.'); eq(p.lines.length, 0);
});
t('Voortgang: vanaf nul ben je begonnen, en erg vermoeid hoort in de kop', () => {
  const T = '2026-12-29'; const week = [1, 3, 5].map((n) => ({ type: 'Ride', moving_time: 3600, start_date_local: `${addDays(T, -n)}T10:00:00` }));
  eq(progress({ acts: week, well: { [T]: { ctl: 6, atl: 9 }, [addDays(T, -28)]: { ctl: 0, atl: 0 } }, t: T }).head, 'Je bent begonnen.');
  eq(progress({ acts: [], well: { [T]: { ctl: 50, atl: 90 }, [addDays(T, -28)]: { ctl: 40, atl: 40 } }, t: T }).head, 'Er zit vooruitgang in, en nu eerst herstellen.');
});
t('Kracht blijft staan in een week zonder tijd om te trainen', () => {
  for (const eventSport of ['Ride', 'Run']) {
    const s = { ...DEFAULT_SETTINGS, planStart: '2026-11-30', eventDate: '2027-04-17', eventSport, mids: [], gymMode: 'gym', gymDays: [1], gymFix: '2020-01-06', avail: { free: [0, 0, 0, 0, 0, 0, 0], kids: [0, 0, 0, 0, 0, 0, 0] } };
    const w = season(s).find((x) => x.phase !== 'race' && !x.recovery && !x.mid && x.idx > 3); eq(generateWeek(w, s, 1).days.flatMap((d) => d.sessions.map((x) => `${d.d} ${x.spec.fn}`)).join(), '1 gym', eventSport);
  }
});
const boundPlan = await inApp({ settings: { planStart: addDays(weekStart(localToday()), -28), eventDate: addDays(weekStart(localToday()), 111), eventSport: 'Ride', eventKm: 240, mids: [], kidsMode: 'never', holidays: false, feest: false, grow: '2020-01-06', longFit: true, avail: { free: [0, 60, 0, 60, 0, 75, 165], kids: [0, 60, 0, 60, 0, 75, 165] } }, notes: [], act: async ({ doc, w }) => {
  const wait = () => new Promise((r) => { setTimeout(r, 200); }); doc().querySelector('[data-tab=plan]').click(); await wait(); const said = doc().querySelector('.reach')?.textContent || '';
  [...doc().querySelectorAll('.reach button')].find((b) => b.textContent === 'Lange rit mag langer')?.click(); await wait(); return { said, fit: w.kbm.state.settings.longFit };
} });
t('Plan: houdt je tijd de lange rit klein, dan zegt Bergop dat, met de knop die helpt', () => {
  ok(boundPlan.said.includes('Met de tijd die je nu hebt'), boundPlan.said); ok(!/koppeling|sneller/.test(boundPlan.said), boundPlan.said); eq(boundPlan.fit, false);
});
t('Tijden onder de grafiek raken elkaar niet, bij elke duur', () => {
  for (let m = 20; m <= 300; m += 5) { const g = profileChart([{ steps: [{ m, p: 60 }] }], { ftp: 230 }); const x = [...g.querySelectorAll('.axis')].map((n) => Number(n.getAttribute('x'))); ok(x.length >= 2 && x.at(-1) - x.at(-2) >= 46, `${m} min: ${x.join()}`); }
});
const tickOld = await inApp({ token: '', settings: { planStart: addDays(weekStart(localToday()), -28), eventDate: addDays(weekStart(localToday()), 223), mids: [], kidsMode: 'never', gymMode: 'gym', gymDays: [0], gymFix: '2020-01-06', holidays: false, feest: false, avail: { free: [60, 60, 60, 60, 60, 60, 120], kids: [60, 60, 60, 60, 60, 60, 120] } }, act: async ({ doc: page, w }) => {
  const doc = page(); const D = w.Date; const [y, m, d] = addDays(weekStart(localToday()), 2).split('-').map(Number); const off = new Date(y, m - 1, d, 10).getTime() - Date.now();
  w.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } };
  const wait = () => new Promise((r) => { setTimeout(r, 200); }); w.kbm.state.overrides = {}; doc.querySelector('[data-tab=week]').click(); await wait();
  for (let i = 0; i < 2; i++) { doc.querySelector('[aria-label="Week terug"]').click(); await wait(); }
  doc.querySelector('.tick-all').click(); await wait(); const start = addDays(weekStart(localToday()), -14); const st = w.kbm.state;
  return w.kbm.weekPlan(w.kbm.weeks().find((x) => x.start === start)).days.flatMap((x) => x.sessions.filter((z) => !(z.slot === 'gym' ? st.ticked : st.tickedRide)?.[x.date]).map((z) => `${x.date} ${z.slot}`)).join();
} });
t('Een week in één keer afvinken: ook de ritten van ruim twee weken terug', () => { eq(tickOld, ''); });
t('Op zondag een dag eraf: de regel zegt dat het een dag minder is', () => { ok(/^Je week met een trainingsdag minder begint/.test(sunLess.ask), sunLess.ask); });
t('Op zondag: morgen al', () => { ok(sunYes.next[0], `morgen al: ${sunYes.next.join('|')}`); });
t('Op zondag: vaker tikken geeft één regel, en terugdraaien haalt hem weg', () => {
  eq(sunTwice.asks, 1); eq(sunBack.asks, 0); eq(sunBack.third.join('|'), sunBack.thirdWas.join('|')); eq(sunTwice.next.join('|'), sunTwice.nextWas.join('|'), 'nog meer tikken verandert de komende week niet');
});
t('Op zondag: verandert je maandag niet, dan geen vraag', () => {
  ok(!sunFri.ask || sunFri.next[0] === sunFri.nextWas[0], 'verandert maandag niet, dan geen vraag');
});
t('Op zondag blijft je rit van vandaag staan', () => {
  eq(lateSun.after[6], lateSun.before[6], 'je rit van vandaag blijft'); ok(lateSun.before[6], 'er stond een rit');
});

// Een pauze stopt nooit netjes op zondag: van elke lengte, met terugkomen op elke dag van de week.
t('Rustige terugkeer: het tellen begint pas als je echt terug bent, op welke dag dat ook is', () => {
  for (const gap of [12, 20, 24, 45, 70, 110]) for (let d = 0; d < 7; d++) {
    const back = addDays('2027-05-10', d); const before = [1, 3, 5, 8, 10].map((k) => addDays(back, -gap - k + 1)); const full = gap >= 21 ? '0.6,0.65,0.8' : '0.75,0.9'; const name = `${gap} dagen, terug op dag ${d}`;
    for (let k = 1; gap - k >= 10; k += 3) eq(runEaseFrom(before, addDays(back, -k)).length > 1, true, `${name}: nog weg`);
    eq(runEaseFrom([...before, back], back).join(), full, `${name}: na de eerste loop`);
    const week = [0, 2, 4, 6].map((k) => addDays(back, k)); const two = week.filter((x) => weekStart(x) === '2027-05-10').length > 1; // twee keer gelopen: dan was dat je eerste rustige week
    const sun = '2027-05-16'; const seen = [...before, ...week.filter((x) => x <= sun)]; eq(runEaseFrom(seen, sun).join(), two ? full.split(',').slice(1).join() : full, `${name}: de maandag erna`);
    eq(runEaseFrom([...before, ...[0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28].map((k) => addDays(back, k))], addDays(back, 28)).join(), '', `${name}: vier weken later weer gewoon`);
  }
  const rides = (list) => list.map((date) => ({ date, sport: 'Ride', min: 120 })); const T = '2027-05-13';
  eq(longFrom(rides([addDays(T, -14), addDays(T, -17)]), T).ease.join(), '0.75,0.9'); eq(longFrom(rides([addDays(T, -14), addDays(T, -17)]), T, { also: [addDays(T, -8), addDays(T, -4)] }).ease.join(), '', 'reed je via extern, dan is het geen pauze');
  ok(longFrom(rides([addDays(T, -70), addDays(T, -73)]), T).long === 120, 'na tien weken weet hij nog wat je reed');
});
t('Rustige terugkeer: een test komt niet naast een andere test, niet vlak voor je doel en niet terug als hij niet nodig is', () => {
  const f = [0, 60, 0, 60, 0, 60, 240]; const base = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', grow: '2027-01-04', holidays: false, kidsMode: 'never', mids: [], avail: { free: f, kids: f } }; const one = { from: '2027-01-04', ride: 150, long: 180, week: 400, step: 15, ease: [] };
  const plain = { ...base, fit: [one] }; const list = season(plain); const isTest = (w) => !!(w.ftpTest || w.ftpTry || w.hornTest); let moved = 0;
  for (const w of list.filter((x) => x.idx > 2 && isTest(x))) {
    const s = { ...plain, fit: [one, { ...one, from: w.start, step: 0, ease: [0.6, 0.75, 0.9] }] }; const now = season(s); ok(!isTest(now[w.idx]), `week ${w.idx} is rustig`);
    for (const x of now) { ok([x.ftpTest, x.ftpTry, x.hornTest].filter(Boolean).length < 2, `twee tests in week ${x.idx}`); if (isTest(x) && !isTest(list[x.idx])) { moved++; ok(!x.dress && !x.recovery && x.total - 1 - x.idx >= 4, `test in week ${x.idx} van ${x.total}`); if (x.ftpTest) ok(!season({ ...s, noTest: { [x.start]: true } })[x.idx].ftpTest, 'niet nodig is niet nodig'); } }
  }
  ok(moved > 0, 'er schoof iets op');
});
const longs = (s) => season(s).map((w) => ({ w, long: Math.max(0, ...generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'long').map((x) => x.spec.min)) }));
t('Geen sprong in je lange rit als er onderweg een langere tocht staat dan je hoofddoel', () => {
  const f = [0, 60, 0, 60, 0, 0, 150]; const s = { ...DEFAULT_SETTINGS, eventKm: 80, eventHm: 300, eventDate: '2027-08-29', planStart: '2027-02-01', grow: '2027-01-04', rideBase: 'strong', holidays: false, kidsMode: 'never', avail: { free: f, kids: f }, mids: [{ name: 'Tocht', date: '2027-05-16', km: 120, sport: 'Ride' }],
    fit: [{ from: '2027-02-01', ride: 153, long: 180, rideBest: 180, week: 420, sport: 420, rideWeek: 420, steady: 8, rideSteady: 8, step: 15, ease: [] }] };
  let top = 0; for (const { w, long } of longs(s)) { if (w.mid) { top = Math.max(top, 240); continue; } if (top && long) ok(long <= top + 45, `week ${w.idx}: van ${top} naar ${long}`); top = Math.max(top, long); }
});
t('Je generale repetitie is met de extra minuten hooguit een uur langer dan je langste rit tot dan toe', () => {
  const f = [0, 75, 0, 60, 0, 0, 120]; const s = { ...DEFAULT_SETTINGS, eventKm: 200, eventHm: 600, eventDate: '2027-08-08', planStart: '2027-03-22', grow: '2027-03-22', rideBase: 'strong', rideNow: 180, holidays: true, kidsMode: 'never', avail: { free: f, kids: f }, mids: [{ name: 'Tocht', date: '2027-05-09', km: 120, sport: 'Ride' }] };
  let top = 0; for (const { w, long } of longs(s)) { if (w.dress) ok(long <= top + 60, `van ${top} naar ${long}`); if (!w.mid) top = Math.max(top, long); }
});
t('Terug na een pauze: ook een herstelweek telt als rustige week', () => {
  const f = [0, 60, 0, 60, 0, 75, 180]; const s = { ...DEFAULT_SETTINGS, eventKm: 150, eventHm: 1500, eventDate: '2027-07-11', planStart: '2027-01-04', grow: '2027-01-04', holidays: false, kidsMode: 'never', mids: [], avail: { free: f, kids: f } }; const one = { from: '2027-01-04', ride: 150, long: 180, week: 400, step: 15, ease: [] };
  const rest = season({ ...s, fit: [one] }).find((w) => w.recovery && w.start >= '2027-02-01'); const now = season({ ...s, fit: [one, { ...one, from: rest.start, step: 0, ease: [0.75, 0.9] }] });
  ok(!now[rest.idx + 1].back, 'de week erna is weer gewoon');
});
t('De Horn-test komt nooit in de week van je generale repetitie', () => {
  let seen = 0; for (const start of ['2027-07-19', '2027-07-05', '2027-06-21', '2027-05-31']) for (const kids of [[0, 45, 45, 0, 60, 60, 45], [0, 60, 45, 0, 90, 60, 120]]) {
    const s = { ...DEFAULT_SETTINGS, eventName: 'Kitzbüheler Radmarathon', eventShort: 'Kitzbühel', eventKm: 216, eventHm: 4400, eventDate: '2027-10-10', planStart: start, rideBase: 'starter', rideNow: 45, holidays: true, kidsMode: 'alternate', kidsAnchor: start, mids: [{ name: 'Tocht', date: '2027-08-22', km: 120, sport: 'Ride' }], avail: { free: [0, 60, 45, 0, 90, 60, 120], kids } };
    for (const w of season(s)) { if (w.hornTest) seen++; ok(!(w.hornTest && w.dress), `${start}, week ${w.idx}`); }
  }
  ok(seen > 0, 'er zijn testen');
});
t('Lopen in een drukke week: niet zwaar op maandag na een lange zondag, en niet twee lange lopen in één weekend', () => {
  const run = (o) => ({ ...DEFAULT_SETTINGS, eventSport: 'Run', eventKm: 10, eventHm: 0, mids: [], holidays: false, kidsMode: 'alternate', ...o });
  const a = run({ eventDate: '2027-04-04', planStart: '2027-01-11', kidsAnchor: '2027-01-11', runBase: 'weekly', avail: { free: [75, 60, 90, 60, 0, 90, 120], kids: [60, 60, 45, 60, 0, 60, 45] } }); let sun = false;
  for (const w of season(a)) { const d = generateWeek(w, a, 1).days; ok(!(sun && d[0].sessions.some((x) => ['runint', 'runtempo', 'runmp'].includes(x.spec.fn))), `week ${w.idx}: zware maandag`); sun = d[6].sessions.some((x) => x.spec.fn === 'runlong'); }
  const b = run({ eventDate: '2027-10-03', planStart: '2027-02-22', kidsAnchor: '2027-02-22', runBase: 'new', avail: { free: [90, 60, 60, 75, 0, 120, 180], kids: [60, 60, 60, 60, 0, 60, 45] } });
  for (const w of season(b)) ok(generateWeek(w, b, 1).days.flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'runlong').length < 2, `week ${w.idx}: twee lange lopen`);
});
t('Na een loopstop: na de weken met lopen en wandelen groeit je lange loop rustig, en de test wacht', () => {
  const f = [0, 60, 0, 60, 0, 60, 180]; const one = { from: '2027-01-04', run: 100, runBest: 120, runWeek: 240, runTyp: 50, ride: 0, week: 240, long: 0, step: 15, ease: [], runEase: [] };
  for (const [km, date] of [[42.2, '2027-10-17'], [21.1, '2027-08-15'], [10, '2027-08-15']]) for (let k = 2; k < 14; k++) {
    const from = addDays('2027-01-04', 7 * k); const s = { ...DEFAULT_SETTINGS, eventSport: 'Run', eventKm: km, eventHm: 0, eventDate: date, planStart: '2027-01-04', grow: '2027-01-04', runBase: 'weekly', holidays: false, kidsMode: 'never', mids: [], avail: { free: f, kids: f }, fit: [one, { ...one, from, runEase: [0.6, 0.65, 0.8], ease: [] }] };
    const all = season(s); const at = all.findIndex((w) => w.walk); if (at < 0) continue; let top = 0;
    all.slice(at, at + 5).forEach((w, i) => { const m = Math.max(0, ...generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'runlong').map((x) => x.spec.min)); if (i) ok(m <= top + 15, `${km} km, ${from}, week ${i}: van ${top} naar ${m}`); top = Math.max(top, m); if (i < 3) ok(!w.ftpTest && !w.ftpTry, `${km} km, ${from}: test in week ${i}`); });
  }
});
t('Na drie korte weken springt je lange rit niet in één keer terug naar je langste', () => {
  const f = [0, 60, 0, 60, 0, 60, 180]; const fit = [{ from: '2026-12-21', ride: 150, long: 180, rideBest: 180, week: 400, sport: 400, rideWeek: 300, steady: 8, rideSteady: 8, step: 15, ease: [] }];
  for (const [km, hm] of [[240, 2600], [150, 1500]]) for (const gold of [0, 1]) {
    setGold(gold ? '2027-01-04' : '', 1);
    try {
      const s = { ...DEFAULT_SETTINGS, eventName: 'Tocht', eventShort: 'Tocht', eventKm: km, eventHm: hm, eventDate: '2027-04-17', planStart: '2026-12-21', grow: '2026-12-21', rideBase: 'regular', holidays: false, kidsMode: 'never', busyWeeks: { '2027-03-01': true, '2027-03-15': true }, mids: [], avail: { free: f, kids: [0, 45, 0, 45, 0, 45, 90] }, fit };
      const longs = season(s).map((w) => Math.max(0, ...generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'long').map((x) => x.spec.min)));
      const best = Math.max(...longs.slice(0, 10)); ok(longs[13] <= Math.max(Math.max(...longs.slice(10, 13)) + 90, best * 0.95), `${km} km, goud ${gold}: ${longs.slice(9, 14).join(', ')}`);
    } finally { setGold('', 1); }
  }
});
t('Beginnende loper: het lopen duurt steeds langer, en geen test zolang je nog wandelt', () => {
  const f = [0, 60, 0, 60, 0, 0, 90]; const s = { ...DEFAULT_SETTINGS, eventSport: 'Run', eventName: 'Loop', eventShort: 'Loop', eventKm: 10, eventHm: 0, eventDate: '2027-06-27', planStart: '2027-01-04', grow: '2027-01-04', runBase: 'new', holidays: false, kidsMode: 'never', mids: [], avail: { free: f, kids: f }, fit: [] };
  let was = 0; for (const w of season(s)) for (const x of generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((y) => y.slot === 'ride')) {
    if (w.idx < 12) ok(!['runint', 'runtempo', 'runtest', 'runmp'].includes(x.spec.fn), `week ${w.idx}: ${x.spec.fn}`); else ok(!x.spec.walk || (w.idx < 20 && x.spec.walk === 15), `week ${w.idx}: nog wandelen`); // daarna nog even een wandelminuut per kwartier
    if (x.spec.fn === 'runtempo' && w.idx < 14) ok(make(x.spec).blocks.flatMap((b) => Array(b.n || 1).fill(b.steps).flat()).filter((q) => q.p > 90).reduce((n, q) => n + q.m, 0) <= 20, `week ${w.idx}: te veel tempowerk`);
    if (x.spec.fn === 'runlong' && w.idx < 12) { ok(x.spec.walk >= was, `week ${w.idx}: ${was} naar ${x.spec.walk}`); was = x.spec.walk; }
  }
  eq(was, 12); for (const walk of [2, 3, 5, 8, 12]) for (let min = 20; min <= 60; min++) eq(make({ fn: 'run', min, walk }).minutes, min, `${walk}, ${min}`);
});
t('Beginnende loper: ook als je loopjes binnenkomen blijft de opbouw rustig', () => {
  const f = [0, 60, 0, 60, 0, 60, 120]; const one = { from: '2027-01-04', run: 0, runBest: 0, runWeek: 0, runTyp: 0, ride: 0, week: 0, long: 0, step: 15, ease: [], runEase: [] };
  for (const [km, date] of [[10, '2027-06-27'], [21.1, '2027-07-04']]) {
    const s = { ...DEFAULT_SETTINGS, eventSport: 'Run', eventName: 'Loop', eventShort: 'Loop', eventKm: km, eventHm: 0, eventDate: date, planStart: '2027-01-04', grow: '2027-01-04', runBase: 'new', holidays: false, kidsMode: 'never', mids: [], avail: { free: f, kids: f }, fit: [one, { ...one, from: '2027-02-15', run: 55, runBest: 60, runWeek: 120, runTyp: 35 }] };
    for (const w of season(s).filter((x) => x.idx < 16)) for (const x of generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((y) => y.slot === 'ride')) {
      ok(!['runtest', 'runint'].includes(x.spec.fn) && !(w.idx < 12 && ['runtempo', 'runmp'].includes(x.spec.fn)), `${km} km, week ${w.idx}: ${x.spec.fn}`);
      if (w.idx < 12 && /^run/.test(x.spec.fn)) ok(x.spec.walk, `${km} km, week ${w.idx}: ${x.spec.fn} zonder wandelen`);
    }
  }
  for (const min of [60, 80, 95, 110, 125, 140, 160, 200]) for (const climbs of [[2, 45], [3, 30], [2, 20], [4, 25]]) for (const gold of [1, 2, 3]) { const w = make({ fn: 'long', min, climbs, gold, land: 'berg', phase: 'specifiek', lvl: 2 }); ok(w.blocks.every((b) => b.steps.every((q) => q.m > 0)) && Math.abs(w.minutes - min) < 1, `goud, ${min} min met ${climbs}: ${w.minutes}`); }
  for (const walk of [2, 3, 5, 8, 12]) for (let min = 30; min <= 60; min++) eq(make({ fn: 'runstrides', min, walk }).minutes, min, `${walk}, ${min}`);
});
t('Drukke week: geen generale repetitie, niet vaker kracht, en daarna geen heel lange rit meer', () => {
  const f = [0, 60, 0, 60, 0, 60, 180]; const k = [0, 45, 0, 45, 0, 45, 90]; const s = { ...DEFAULT_SETTINGS, eventKm: 216, eventHm: 4400, eventDate: '2027-09-05', planStart: '2026-12-21', grow: '2026-12-21', holidays: false, kidsMode: 'never', mids: [{ name: 'Tocht', date: '2027-04-17', km: 150, hm: 1500, sport: 'Ride' }], avail: { free: f, kids: k } };
  for (const m of [['2027-08-09'], ['2027-08-02', '2027-08-09']]) for (const { w, long } of longs({ ...s, busyWeeks: Object.fromEntries(m.map((x) => [x, true])) })) { ok(!(w.dress && w.kids), `generale in ${w.start}`); if (w.total - 1 - w.idx <= 2) ok(long <= 210, `${w.start}: ${long}`); }
  const run = { ...s, eventSport: 'Run', eventKm: 10, eventHm: 0, eventDate: '2027-06-06', mids: [], avail: { free: [0, 60, 0, 60, 0, 0, 90], kids: [0, 45, 0, 45, 0, 0, 60] } }; const gyms = (x, w) => generateWeek(w, x, 1).days.flatMap((d) => d.sessions).filter((y) => y.slot === 'gym').length;
  for (const base of [run, s]) for (const w of season(base)) { const x = { ...base, busyWeeks: { [w.start]: true } }; const b = season(x)[w.idx]; const plain = { ...b, kids: false }; if (w.start >= '2027-01-04' && b.kids) ok(gyms(x, b) <= gyms(x, plain), `${base.eventKm} km, ${w.start}: ${gyms(x, b)} keer kracht tegen ${gyms(x, plain)}`); }
});
t('Begon je schema vlak voor nieuwjaar, dan zakt je lange rit na de eerste rustweek niet terug', () => {
  const f = [0, 60, 0, 60, 0, 60, 165];
  for (const planStart of ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']) { const s = { ...DEFAULT_SETTINGS, eventKm: 150, eventHm: 1500, eventDate: '2027-04-17', planStart, grow: planStart, holidays: false, kidsMode: 'never', mids: [], avail: { free: f, kids: f } };
    let top = 0; for (const { w, long } of longs(s)) if (!w.recovery && ['opbouw', 'specifiek'].includes(w.phase) && !w.eased) { ok(long >= top - 20 && (!top || long <= top + 45), `${planStart}, ${w.start}: van ${top} naar ${long}`); top = Math.max(top, long); } }
});
t('Een latere week druk maken verandert de week waar je in zit niet', () => {
  const s = { ...DEFAULT_SETTINGS, planStart: '2027-01-04', holidays: false, kidsMode: 'never', mids: [] }; let kept = 0;
  for (const w of season(s).filter((x) => x.recovery && x.start > '2027-01-10')) {
    const busy = { ...s, busyWeeks: { [addDays(w.start, 7)]: true } }; const other = season(busy)[w.idx]; if (other.recovery) continue; kept++;
    const now = season({ ...busy, restFix: { [w.start]: true } }); ok(now[w.idx].recovery, `week ${w.idx} blijft herstel`); ok(!now[w.idx + 1].recovery && !now[w.idx - 1].recovery, 'niet twee op rij');
  }
  ok(kept > 0, 'zonder dit slot schoof hij wel');
});
// De echte app, dag voor dag, met een verzette klok: twee weken niets, en dan terug op een woensdag.
const pauseRun = await (async () => {
  const acts = []; const put = (d) => acts.push({ id: `p${d}`, type: 'Run', start_date_local: `${d}T08:00:00`, moving_time: 3000, elapsed_time: 3000, distance: 8000 });
  for (let d = '2027-02-01'; d < '2027-03-29'; d = addDays(d, 2)) put(d); const free = [0, 60, 0, 60, 0, 60, 120];
  return inApp({ acts, notes: [], extra: { overrides: {} }, settings: { eventSport: 'Run', eventDate: '2027-07-11', eventKm: 21.1, eventHm: 0, planStart: '2027-01-04', grow: '2027-01-04', gymMode: 'none', kidsMode: 'never', mids: [], runBase: 'weekly', avail: { free, kids: free }, fit: [{ from: '2027-01-04', run: 50, runBest: 60, runWeek: 180, runTyp: 50, ride: 0, week: 180, long: 0, step: 15, ease: [], runEase: [] }] }, act: async ({ w }) => {
    const Real = w.Date; let now = 0; const Fake = class extends Real { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }; w.Date = Fake; const r = {};
    const at = async (d) => { now = Real.parse(`${d}T18:00:00Z`); await w.kbm.loadData(); const m = weekStart(d); const wk = (x) => w.kbm.weeks().find((y) => y.start === x); r[d] = { now: !!wk(m).back, next: !!wk(addDays(m, 7)).back, walk: !!wk(addDays(m, 7)).walk, fits: w.kbm.state.settings.fit.length }; };
    for (const d of ['2027-03-28', '2027-04-05', '2027-04-08', '2027-04-12', '2027-04-19', '2027-04-26']) await at(d);
    put('2027-04-28'); await at('2027-04-28'); put('2027-04-30'); await at('2027-04-30'); await at('2027-05-02'); for (const d of ['2027-05-04', '2027-05-06', '2027-05-08', '2027-05-09']) put(d); await at('2027-05-09'); for (const d of ['2027-05-11', '2027-05-13', '2027-05-15']) put(d); await at('2027-05-16');
    w.Date = Real; return r;
  } });
})();
t('Rustige terugkeer in de app: zolang je weg bent blijft de week rustig, en daarna loopt het af', () => {
  const x = pauseRun; const say = JSON.stringify(x); ok(!x['2027-03-28'].now && !x['2027-03-28'].next, say);
  ok(x['2027-04-12'].now, `na twee weken: ${say}`); ok(x['2027-04-26'].now && x['2027-04-26'].next, `nog steeds weg: ${say}`); ok(x['2027-04-28'].now, `net terug: ${say}`);
  ok(x['2027-05-02'].next && !x['2027-05-02'].walk, `de tweede week rustig, zonder wandelen: ${say}`); ok(!x['2027-05-16'].next, `en dan weer gewoon: ${say}`);
});
// Verplaatsen en terugzetten: je training staat er daarna één keer, vanaf welke dag je hem ook terugzet.
const moveBack = await (async () => {
  const start = addDays(weekStart(localToday()), -28); const mon = addDays(start, 35); const free = [60, 0, 60, 0, 60, 0, 120];
  return inApp({ settings: { planStart: start, eventDate: addDays(start, 146), feest: false, holidays: false, gymMode: 'none', kidsMode: 'never', mids: [], avail: { free, kids: free } }, notes: [], act: async ({ doc, w }) => {
    const wait = (n) => new Promise((r) => { setTimeout(r, n); }); const plan = () => w.kbm.weekPlan(w.kbm.weeks().find((x) => x.start === mon)).days.map((d) => d.sessions.filter((y) => y.slot === 'ride').map((y) => `${y.spec.fn}${y.spec.min || ''}`).join('+')).join('|');
    doc().querySelector('#nav [data-tab=week]').click(); await wait(80); doc().querySelector('[aria-label="Week vooruit"]')?.click(); await wait(80); const r = { was: plan() };
    for (const from of ['bron', 'doel']) {
      const src = w.kbm.dayPlan(mon).sessions.find((y) => y.slot === 'ride').spec; const to = addDays(mon, 1);
      w.kbm.state.overrides[mon] = { ride: null, moved: to }; w.kbm.state.overrides[to] = { ride: { ...src } }; w.kbm.render(); await wait(60); r[`${from}Weg`] = plan();
      const row = doc().querySelectorAll('.day')[from === 'bron' ? 0 : 1]; const h = row.querySelector('button.day-h') || row; if (h.getAttribute('aria-expanded') !== 'true') h.click(); await wait(80);
      if (!byText(doc, /^Terug naar het plan$/)) { byText(doc, /^Deze dag anders$/)?.click(); await wait(80); }
      byText(doc, /^Terug naar het plan$/)?.click(); await wait(150); doc().querySelector('dialog[open]')?.close(); r[from] = plan(); w.kbm.state.overrides = {}; w.kbm.render(); await wait(40);
    }
    return r;
  } });
})();
t('Verplaatst en weer terug: je training staat er één keer', () => { const x = moveBack; ok(x.bronWeg !== x.was, JSON.stringify(x)); eq(x.bron, x.was, 'vanaf de oude dag'); eq(x.doel, x.was, 'vanaf de nieuwe dag'); });

t('Doeltijd en loopblessures: tempo per km alleen bij je wedstrijdtempo, en loopblessures vooraan bij een loopdoel', () => {
  const s = { ...DEFAULT_SETTINGS, eventSport: 'Run', eventKm: 21.1, goalMin: 120 };
  eq(paceText(racePace(s)), '5:41'); eq(paceText(359.7), '6:00');
  eq(racePace({ ...s, eventSport: 'Ride' }), null); eq(racePace({ ...s, goalMin: null }), null); eq(racePace({ ...s, goalMin: 10 }), null); eq(racePace({ ...s, eventKm: '' }), null);
  eq(injuryKinds(s).slice(0, 5).join(), 'kuit,achillespees,scheenbeen,voet,rug'); eq(injuryKinds(DEFAULT_SETTINGS)[0], 'rug'); eq(injuryKinds(s).length, injuryKinds(DEFAULT_SETTINGS).length); eq(injuryKinds(s).pop(), 'anders');
  const list = [{ fn: 'runmp', min: 50, rp: 92 }, { fn: 'runlong', min: 100, mp: 30, rp: 92 }]; const calm = [{ fn: 'run', min: 40 }, { fn: 'runint', min: 45 }, { fn: 'runtempo', min: 45 }, { fn: 'runlong', min: 80 }];
  const before = [...list, ...calm].map((x) => make(x).text);
  try {
    setRideContext({ pace: racePace(s), race: '2:00 op 21,1 km' });
    for (const x of list) ok(make(x).text.includes('5:41 per km'), x.fn);
    for (const x of calm) ok(!/per km/.test(make(x).text), x.fn);
  } finally { setRideContext({ pace: null, race: '' }); }
  eq([...list, ...calm].map((x) => make(x).text).join(), before.join(), 'zonder doeltijd blijft de tekst gelijk');
  const plan = (x) => JSON.stringify(season({ ...s, planStart: '2027-01-04', eventDate: '2027-05-30', ...x }).map((w) => generateWeek(w, { ...s, ...x })));
  eq(plan({ goalMin: 75 }), plan({ goalMin: null }), 'je schema wordt niet zwaarder van een doeltijd');
});
t('Goud is na een pauze en vlak voor een korte wedstrijd niet zwaarder dan gewoon', () => {
  const pause = (first, from) => [first, { ...first, from, ease: [0.4, 0.6, 0.7, 1], runEase: [0.4, 0.6, 0.7, 1] }];
  const plan = (free, x) => ({ ...DEFAULT_SETTINGS, planStart: '2026-12-21', grow: '2026-12-21', holidays: false, feest: false, kidsMode: 'never', gymMode: 'none', mids: [], avail: { free, kids: free }, ...x });
  const bike = (x, from) => plan([0, 60, 0, 60, 0, 60, 240], { rideNow: 150, rideBase: 'regular', fit: pause({ from: '2026-12-21', ride: 150, long: 150, week: 330, step: 20, ease: [] }, from), ...x });
  const run = (from) => { const first = { from: '2026-12-21', run: 60, runWeek: 130, ride: 0, long: 60, week: 130, step: 10, ease: [] }; return plan([0, 60, 0, 60, 0, 0, 90], { eventSport: 'Run', eventKm: 10, eventHm: 0, eventDate: '2027-06-06', runBase: 'weekly', runNow: 60, fit: from ? pause(first, from) : [first] }); };
  const all = (s, place) => { setGold(place ? '2026-12-28' : '', place || 1); return season(s).map((w) => ({ w, x: generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((y) => y.slot === 'ride') })); };
  const hard = (y) => make(y.spec).blocks.reduce((n, b) => n + (b.n || 1) * b.steps.reduce((m, q) => m + (q.p >= 100 ? q.m : 0), 0), 0);
  const long = (l) => l.x.find((y) => y.spec.fn === 'long')?.spec.min;
  try {
    for (const s of [bike({ eventKm: 216, eventHm: 4400, eventDate: '2027-09-05' }, '2027-07-05'), bike({ eventKm: 240, eventHm: 2500, eventDate: '2027-04-17' }, '2027-02-22')]) {
      const plain = all(s, 0); ok(plain.some((l) => l.w.soften), 'er is een pauze');
      for (const place of [1, 2, 3]) all(s, place).forEach((l, i) => { if (l.w.recovery && (l.w.back || plain[i - 1]?.w.back || plain[i - 1]?.w.soften)) eq(long(l), long(plain[i]), `rustweek ${i}, plek ${place}`); });
    }
    for (const s of [run(), run('2027-04-26')]) {
      const plain = all(s, 0);
      for (const place of [1, 2, 3]) all(s, place).forEach((l, i) => { const a = l.x.find((y) => y.spec.fn === 'runint'); if (!a || l.w.phase !== 'specifiek' || (l.w.hardIdx !== 5 && !l.w.easing)) return; const b = plain[i].x.find((y) => y.spec.fn === 'runint'); if (b) ok(hard(a) <= hard(b) + 1.5, `week ${i}, plek ${place}: ${hard(a)} tegen ${hard(b)}`); });
    }
  } finally { setGold('', 1); }
});
t('Kies een week in je berg op Plan en je ziet welke trainingen je dan doet', () => {
  ok(/deze week/.test(runEnough.p0), runEnough.p0); ok(runEnough.p1 !== runEnough.p0 && !/deze week/.test(runEnough.p1), runEnough.p1); ok(runEnough.rows7 >= 2, 'de trainingen van die week'); ok(runEnough.p2 !== runEnough.p1 && runEnough.p2.startsWith(runEnough.synced), `de schuif loopt mee met je tik: ${runEnough.synced} bij ${runEnough.p2}`); ok(runEnough.ray, 'de lijnen wijzen naar de nieuwe week'); if (runEnough.flag) ok(/km/.test(runEnough.goalKm), runEnough.goalKm);
});
t('Week tekent de klim van je week, met je dagen boven de keuze voor een drukke week', () => {
  eq(runEnough.slope, 7, 'elke dag een stuk van de klim'); eq(runEnough.order, runEnough.wide ? 'busy,days' : 'days,busy', 'op een telefoon eerst je dagen, op een laptop eerst de keuze');
  eq(missed.at.join(), '3', 'alleen de donderdag kleurt'); eq(missed.me, 4, 'je ruit staat aan het eind van donderdag');
});

out.textContent = `${pass} geslaagd, ${fail} mislukt\n\n${results.join('\n')}`;
document.title = fail ? `✗ ${fail} mislukt` : `✓ ${pass} geslaagd`;
window.testResult = { pass, fail, results, skipped, times, apps: appNo }; report(window.testResult);

