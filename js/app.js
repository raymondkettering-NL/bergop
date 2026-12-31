import { addDays, weekStart, localToday, daysBetween, dateFull, dateNice, dayShort, dayLong, dayNames, dow, freeDay } from './dates.js';
import {
  pickDays,
  DEFAULT_SETTINGS, PHASES, earlyRestAt, setTurn, setGold, goldRides, goldStart, turned, season, weekFor, generateWeek, applyOverrides, assess, adapt, otherWay,
  sessionDone, isExtraAct, didEnough, suggestFixes, planSkip, reviewWeek, isRideAct, isTrainRide, isShortRide, isEbike, isGymAct, isHiddenAct, isRunAct, isRunGoal, bestStart, isRunFn, phaseGoal, RUN_MINS, runSpec, runForm, suggestRunMin, longRunMin, leadExtra, LEAD_MIN, fitFrom, longFrom, runEaseFrom, backEase, reach, longNeed, longOk, lvlCap, growsAt, volumeFrom, fitAt, goalReady, readyAt, hardBlock, startLevel, hardFn, RUG, rugKey, goodFor, MAIN_KM, MAIN_HM, hiitFor, timeAdvice, RUN_KMS, RIDE_KMS, kmStep, rideStep, rideTier, furthest, lengthRange, weekEnough, midGoals, midPlace, injuryWord, injuryKinds, racePace, terrain, goalLand, knownHm,
  insideRide, indoorLimit, isLongFn, ownStart, noPlus, plusOf,
} from './engine.js';
import { make, fmtHours, HIIT, setRideContext, hrBand, isSwapped, swapSpec, plainName, calName, paceText } from './workouts.js';
import { courseFor } from './courses.js';
import { merge } from './samen.js';
import { dayPlan as eventPlan, minutesAt, profile as courseProfile, altAt, gains, calibrate, hornShare, food, mins, clock, climbTable, climbTime, LEVELS, lastWeight, pickWeight } from './dayplan.js';
import { roughly, plainReason, lookBack, missedLine, flowLine, onSchedule, easeLine, freshLine, scoreWord, sleptWell, afterHeavy, restLine, greeting, proudLine, plainAna, plainWeek, versus, timeTalk, goalAdvice } from './coach.js';
import { exerciseSheet } from './exercises.js';
import { IntervalsApi, DemoApi, ftpFromAthlete, lthrFromAthlete, runLthrFromAthlete } from './api.js';
import { startLogin, finishLogin } from './oauth.js';
import { gateUrl, askGate, leaveGate, tellWiped } from './gate.js';
import { sortOf, fits, rouvyList } from './rouvy.js';
import { EVENTS } from './events.js';
import { h, s as svgEl, num, lineChart, barChart, weekChart, hash, profileChart, zoneSplit, zoneOf, stepZone, ZONES } from './ui.js';
import { analyzeRide, effortOf, EFFORTS, nextAdj, VERDICT_TEXT, readiness, beatDrop, worn, lessRested, charge, chargeBand, lateBlocks, power, ftpKnown, swapAdj, beatOn, warmTest, heavyFeel, progress } from './analysis.js';
import { questions, corrected, noteDay, speaks, ownLimits, LIMITS, widen, longBlocks, judgeBlocks } from './check.js';
import { showLanding, splash, splashSeen } from './landing.js';
import { VERSION, VERSION_NOTE, versionLabel, checkVersion, NEWS, newsLog, newsDue } from './version.js';
import { wordmark } from './brand.js';
import { installBar } from './install.js';
import { goalInfo, drawMountain, follow } from './mountain.js';
import { feestOn, corner, cheer } from './feest.js';
import { board } from './signs.js';

// ================================================================ opslag

const STORE = 'kbm.v1';
// Een nieuwe gebruiker begint de eerstvolgende maandag (of vandaag, als het maandag is).
const nextMonday = (t = localToday()) => (dow(t) === 0 ? t : addDays(weekStart(t), 7));
function freshSettings() {
  const s = structuredClone(DEFAULT_SETTINGS);
  // Een nieuwe gebruiker begint leeg: geen doel, geen tussendoelen, geen blessure. De wizard vraagt het.
  Object.assign(s, { eventName: '', eventShort: '', eventDate: '', eventKm: '', eventHm: '', summitName: '', summitAlt: '', mids: [] });
  s.planStart = nextMonday();
  s.kidsAnchor = s.planStart;
  return s;
}
const hasGoal = () => !!state.settings.eventDate;
// Voorbeeld om rond te kijken zonder eigen doel: standaard de Maratona dles Dolomites, met de
// Amstel als tussendoel. Vanaf de landingspagina: de tocht die je daar koos.
function useExample(evPick, rPick) {
  const s = state.settings;
  const ex = evPick || EVENTS.find((e) => e.short === 'Maratona');
  const r = rPick || ex.routes[0];
  const mid = ex.sport === 'Run' ? null : EVENTS.find((e) => e.short === 'Amstel');
  Object.assign(s, { eventName: ex.name, eventShort: ex.short, eventSport: ex.sport || 'Ride', eventDate: ex.date, eventKm: r.km, eventHm: r.hm ?? '', summitName: r.summit?.name ?? ex.summit?.name ?? '', summitAlt: r.summit?.alt ?? ex.summit?.alt ?? null, example: true, ...(ex.sport === 'Run' ? { bikeMode: 'none' } : {}) });
  s.mids = mid && mid !== ex && mid.date <= addDays(ex.date, -42) && mid.date >= addDays(s.planStart, 42) ? [{ name: mid.name, date: mid.date, km: mid.routes[2]?.km || mid.routes[0].km }] : []; // de hoogtemeters zoekt engine.js zelf op
  state.demo = true;
  state.demoToday = demoTrain(s, demoDay(s));
  settingsChanged();
  loadData();
}
// De demo speelt zich af zo'n 19 weken na de start, maar altijd vóór de tocht.
function demoDay(s) {
  const d = addDays(s.planStart, 134);
  if (!s.eventDate) return d;
  if (d <= addDays(s.eventDate, -10)) return d;
  return addDays(s.planStart, Math.max(0, Math.floor(daysBetween(s.planStart, s.eventDate) / 2)));
}

// De demo opent op een dag met een stevige training: dan zie je meteen waar het om gaat.
function demoTrain(s, from) {
  try {
    const list = season(s);
    for (let i = 0; i < 14; i++) {
      const d = addDays(from, i); if (s.eventDate && d > addDays(s.eventDate, -10)) break;
      const w = list.find((x) => x.start <= d && d <= addDays(x.start, 6)); if (!w || w.recovery || w.mid) continue;
      if (generateWeek(w, s, 1).days.some((x) => x.date === d && x.sessions.some((y) => y.slot === 'ride' && hardFn(y.spec.fn, y.spec.phase) && !isLongFn(y.spec.fn) && y.spec.fn !== 'event'))) return d;
    }
  } catch { /* dan de gewone dag */ }
  return from;
}

function freshState() {
  const settings = freshSettings();
  return {
    v: 1,
    settings,
    apiToken: '', // van "Inloggen met intervals.icu"
    demo: false, // zonder koppeling en zonder doel: nog geen demo; die start met een voorbeelddoel
    demoToday: demoDay(settings),
    level: 1,
    weekLevel: {}, // weekstart -> niveau voor die week
    reviewed: {}, // weekstart -> uitkomst terugblik
    overrides: {}, // datum -> { ride?, gym? }
    checkins: {}, // datum -> { rug, note }
    ticked: {}, // datum -> true: kracht zelf afgevinkt, omdat er geen training binnenkwam
    notDone: {}, // 'datum slot' -> true: zelf gezegd dat het niet lukte
    tickedRide: {}, // datum -> true: rit of loop zelf afgevinkt
    asPlanned: {}, // datum -> { fn, base, lvl }: hoe zwaar je zware training was toen de dag begon
    actRole: {}, // activiteit-id -> 'mine' (dit was mijn training) of 'extra' (dat deed je ernaast)
    handled: {}, // 'datum|slot' -> 'verplaatst' | 'vervallen' | 'genegeerd'
    dismissed: {}, // datum -> true (advies van vandaag genegeerd)
    days: {}, // datum -> wat de coach 's ochtends zag en wat jij antwoordde (zie check.js)
    blocks: {}, // activiteit-id -> je lange blokken: watts en hartslag
    limits: {}, // meting -> true: waarschuwt bij jou een stap later
    limitAsked: {}, // meting -> datum waarop je daarover besliste
    analysis: {}, // activiteit-id -> { date, fam, name, verdict, reasons }
    adj: {}, // soort training -> bijsturing in niveaus (-2 tot 2), uit de analyse
    sync: {}, // 'kbm-datum-slot' -> { id, fp }
    hornTimes: {}, // datum -> klimtijd van de Horn-test, zoals '52:30'
    log: [],
    turn: null, // { n, from }: je eigen volgorde van trainingen, en vanaf welke dag (zie setOrder)
  };
}

// Kitzbühel stond eerst op 4.600 hm en de top van de Horn (1.996 m). Volgens de organisator
// (echtsteil.at) is het 4.400 hm met de finish bij het Alpenhaus op 1.670 m. Alleen de oude
// standaardwaarden worden bijgewerkt; wie zelf iets anders invulde, houdt dat.
function fixKitz(s) {
  if (s?.eventShort === 'Kitzbühel' && Number(s.eventHm) === 4600 && Number(s.summitAlt) === 1996) {
    s.eventHm = 4400; s.summitAlt = 1670;
  }
  // Oude standaardwaarden voor FTP en gewicht (van de maker) weghalen: dan komen ze uit intervals.icu.
  if (s && hash(`${s.ftp}|${s.weight}`) === '11mi6k0') { s.ftp = null; s.weight = null; }
  return s;
}

// "Rug" stond ooit standaard aan. Wie daar nooit iets mee deed, heeft gewoon geen blessure.
function fixInjury(st) {
  const s = st.settings;
  if (injuryWord(s) === 'rug' && !s.injuryAsked && !Object.values(st.checkins || {}).some((c) => c?.rug != null)) {
    s.injury = { kind: 'rug', name: '', ...(s.injury || {}), on: false };
  }
  return st;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE);
    if (!raw) return freshState();
    const st = { ...freshState(), ...JSON.parse(raw) };
    // Oude opslag had één tussendoel in losse velden: zet dat om naar de lijst.
    const old = st.settings || {};
    if (!Array.isArray(old.mids) && 'midDate' in old) old.mids = old.midDate ? [{ name: old.midName, date: old.midDate, km: old.midKm }] : [];
    delete old.midName; delete old.midDate; delete old.midKm;
    // Tot versie 75 kon je ook met een API-sleutel koppelen. Die gaat weg; je plan blijft staan, en na
    // één keer inloggen gaat alles verder waar het was.
    if (st.apiKey && !st.apiToken) st.keyGone = true;
    delete st.apiKey;
    st.settings = { ...DEFAULT_SETTINGS, ...old, avail: { ...DEFAULT_SETTINGS.avail, ...(st.settings?.avail || {}) } };
    fixKitz(st.settings);
    return fixInjury(st);
  } catch {
    return freshState();
  }
}

let state = loadState();
let signedOut = false; // na uitloggen of wissen schrijft een nog lopend verzoek niets meer terug
const store = () => { if (!signedOut) localStorage.setItem(STORE, JSON.stringify(state)); };
let ownSums = false; // wat Bergop zelf uitrekent, is geen wijziging van jou: dan niet naar je andere apparaten
const save = () => {
  if (ownSums) return store();
  if (!state.demo) state.updatedAt = Math.max(Date.now(), (state.updatedAt || 0) + 1); // loopt een klok achter, dan is jouw wijziging toch de nieuwste
  store();
  schedulePush();
};
if (state.keyGone) store(); // de oude sleutel ook echt uit de opslag

// ---------------------------------------------------------------- tussen apparaten
// Je instellingen en voortgang staan ook in je eigen intervals.icu-account, als notitie op
// 1 januari 2000. Zo heb je ze op je telefoon en je laptop, per account, zonder eigen server.
// Alleen inloggen doe je per apparaat. Elk apparaat onthoudt wat het het laatst in je account zag (cloudBase). Zo ziet
// het zonder klok of er iets nieuws staat. Veranderde je op twee apparaten iets, dan blijven beide wijzigingen staan.
const CLOUD_DATE = '2000-01-01';
const CLOUD_EXT = 'kbm-state';
const LOCAL_ONLY = ['keyGone', 'apiToken', 'demo', 'demoToday', 'cloudSeen', 'cloudId', 'cloudBase', 'cloudWas', 'seen', 'lastSync', 'gold'];
let pushTimer = null;
let pushing = null; // het bewaren dat nu bezig is: wissen wacht daarop
// Ook aan de inhoud te herkennen, voor het geval intervals.icu het external_id weglaat.
const isStateNote = (e) => e.external_id === CLOUD_EXT || (e.category === 'NOTE' && /"settings":\{|"wipedAt":\d/.test(e.description || ''));
// Lokaal testen raakt je echte bewaarde stand niet, tenzij een test het bewust aanzet.
const hasLink = () => !!state.apiToken;
const cloudOff = () => ['localhost', '127.0.0.1'].includes(location.hostname) && !sessionStorage.getItem('kbm.cloudtest');

function cloudPayload() {
  const out = {};
  for (const [k, v] of Object.entries(state)) if (!LOCAL_ONLY.includes(k)) out[k] = v;
  out.log = (state.log || []).filter((x) => !x.demo).slice(0, 150);
  return out;
}

// Een apparaat schrijft pas nadat het één keer heeft opgehaald: zo overschrijft een nieuw
// apparaat (met de wizard nog op standaardwaarden) nooit je echte instellingen.
// Een voorbeelddoel uit de demo, of een app zonder doel, wordt nooit bewaard of overgenomen.
const realPlan = (s) => !!s?.eventDate && !s.example;
function schedulePush() {
  if (signedOut || state.setup || cloudOff() || state.demo || !hasLink() || !state.cloudSeen || !realPlan(state.settings)) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(pushState, 2500);
}

function pushState() {
  pushing = doPush().finally(() => { pushing = null; });
  return pushing;
}
async function doPush() {
  pushTimer = null;
  const may = () => !(signedOut || state.setup || cloudOff() || state.demo || !api || !state.cloudSeen || !realPlan(state.settings));
  if (!may()) return;
  // Eerst kijken of een ander apparaat intussen iets bewaarde. Vul je net iets in, dan wacht het samenvoegen even.
  const sig = planSig();
  const got = await pullState(may, true);
  if (got === 'wacht') { schedulePush(); return; }
  if (got === 'gewist') { showPulled(got); return; }
  if (got === null || !may()) return; // niet te lezen: dan ook niets overschrijven
  if (got) { if (planSig() !== sig) showPulled(got); if (!dirty()) return; }
  const sent = { ...cloudPayload(), seen: state.cloudBase?.updatedAt || 0 }; // zo ziet een ander apparaat of zijn laatste wijziging erin zit
  const body = {
    category: 'NOTE', start_date_local: `${CLOUD_DATE}T00:00:00`, external_id: CLOUD_EXT,
    name: 'Bergop: instellingen (niet weghalen)',
    description: `Hier bewaart de app je instellingen, zodat je ze op al je apparaten hebt.\n\n${JSON.stringify(sent)}`,
  };
  const kept = () => { state.cloudWas = state.cloudBase; state.cloudBase = JSON.parse(JSON.stringify(sent)); store(); };
  try {
    if (state.cloudId) {
      try { await api.updateEvent(state.cloudId, body); kept(); return; } catch (e) { if (e.status !== 404) throw e; }
    }
    const made = await api.createEvent(body);
    state.cloudId = made?.id || null; kept();
  } catch { /* de volgende keer dat de app kijkt, probeert hij het opnieuw */ }
}

// Staat hier iets wat nog niet in je account staat?
const dirty = () => !state.cloudBase || (state.updatedAt || 0) !== (state.cloudBase.updatedAt || 0);
// Haalt de bewaarde stand op. Geeft true als daar iets nieuws in stond en dat is overgenomen of samengevoegd.
// fits: mag het nog? Begon je tijdens het ophalen iets te wijzigen, dan niet.
// forPush: de aanroeper schrijft zelf; null betekent dan dat de notitie niet te lezen was.
async function pullState(fits = () => true, forPush = false) {
  if (cloudOff() || state.demo || !api) return false;
  // Staan er meer, dan telt de nieuwste met een echt plan.
  let found = [];
  try {
    found = ((await api.events(CLOUD_DATE, CLOUD_DATE)) || [])
      .filter(isStateNote)
      .map((e) => {
        const desc = e.description || '';
        try { return { id: e.id, st: JSON.parse(desc.slice(desc.indexOf('{'))) }; } catch { return { id: e.id, st: null }; }
      });
  } catch { return forPush ? null : false; }
  if (!fits()) return false;
  // Elk plan onthoudt wanneer er voor het laatst gewist is (wipedAt). Een plan van vóór de laatste
  // keer wissen telt nooit meer mee, ook niet als een ander apparaat daarna nog iets bewaarde.
  const wipedAt = Math.max(0, ...found.map((x) => x.st?.wipedAt || 0));
  const best = found.filter((x) => realPlan(x.st?.settings) && (x.st.wipedAt || 0) >= wipedAt).sort((a, b) => (b.st.updatedAt || 0) - (a.st.updatedAt || 0))[0];
  state.cloudId = (best || found[0])?.id || null;
  const remote = best?.st || null;
  const first = !state.cloudSeen;
  // Elke wijziging krijgt een hoger getal dan wat het apparaat het laatst zag. Gelijk of lager is dus niets nieuws (of een
  // antwoord dat nog even achterloopt).
  const news = !!remote && !!state.cloudBase && (remote.updatedAt || 0) > (state.cloudBase.updatedAt || 0);
  if (forPush && !first && (news || wipedAt > (state.wipedAt || 0)) && editing() && document.visibilityState === 'visible') return 'wacht';
  // Net ingelogd en er staat al een plan: jij kiest. Tot je kiest wordt er niets bewaard of overgenomen.
  if (first && remote && !(await askFoundPlan(remote))) return 'nieuw';
  if (signedOut) return false;
  state.cloudSeen = true;
  // Op een ander apparaat gewist: dan ook hier opnieuw beginnen. Een stand van vóór versie 67
  // weet niet wanneer er gewist is; daar beslist de laatste wijziging.
  const wipedLater = !first && wipedAt > (state.wipedAt ?? state.updatedAt ?? 0);
  if (!remote && wipedLater) {
    const { cloudId } = state;
    dropExample();
    Object.assign(state, { cloudSeen: true, cloudId, wipedAt });
    store();
    return 'gewist';
  }
  const base = state.cloudBase; const later = () => { if (!forPush) schedulePush(); };
  if (remote && base && !first && !wipedLater && (state.wipedAt || 0) <= wipedAt) {
    if (!news) { if (dirty()) later(); return false; } // niets nieuws
    // Schreven twee apparaten op hetzelfde moment, dan mist hun stand onze laatste wijziging: vergelijk dan met die ervoor.
    const missed = !!state.cloudWas && remote.seen === state.cloudWas.updatedAt && remote.seen < base.updatedAt;
    if (dirty() || missed) { // hier én daar iets veranderd
      const mine = cloudPayload(); const both = merge(missed ? state.cloudWas : base, mine, remote, (state.updatedAt || 0) >= (remote.updatedAt || 0));
      takeOver(both, remote, wipedAt);
      state.updatedAt = Math.max(Date.now(), (remote.updatedAt || 0) + 1, (mine.updatedAt || 0) + 1);
      store(); later();
      return true;
    }
    takeOver(remote, remote, wipedAt); store();
    return true;
  }
  const mineNewer = (state.wipedAt || 0) > wipedAt || (remote?.updatedAt || 0) <= (state.updatedAt || 0);
  if (!remote || (!first && !wipedLater && mineNewer)) {
    state.wipedAt = Math.max(state.wipedAt || 0, wipedAt);
    state.cloudBase = remote;
    store();
    if (!remote || (state.updatedAt || 0) > (remote.updatedAt || 0) || (state.wipedAt || 0) > (remote.wipedAt || 0)) later();
    return false;
  }
  takeOver(remote, remote, wipedAt); store();
  return true;
}
function takeOver(from, remote, wipedAt) {
  const keep = Object.fromEntries(LOCAL_ONLY.map((k) => [k, state[k]]));
  const next = { ...freshState(), ...JSON.parse(JSON.stringify(from)), ...keep, cloudBase: remote, cloudWas: state.cloudBase };
  next.settings = { ...DEFAULT_SETTINGS, ...(next.settings || {}), avail: { ...DEFAULT_SETTINGS.avail, ...(next.settings?.avail || {}) } };
  fixKitz(next.settings);
  // Werkte je twee apparaten op een andere dag bij, dan geldt de eerste dag.
  if (state.turn && next.turn?.n === state.turn.n && state.turn.from < next.turn.from) next.turn.from = state.turn.from;
  next.wipedAt = wipedAt;
  state = fixInjury(next);
  cache.key = '';
}

// Wijzigde je iets op een ander apparaat? Dan neemt een app die openstaat dat over: meteen als je terugkomt, en anders
// elke halve minuut. Raak je de app een kwartier niet aan, dan eens per vijf minuten. Nooit terwijl je iets invult of
// een venster open hebt: dan komt het erna.
let planAt = 0; let touchedAt = Date.now();
const editing = () => !!wiz || !!document.querySelector('dialog[open]') || !!document.activeElement?.matches?.('input:not([type=checkbox], [type=radio]), textarea, select');
const midEdit = () => editing() || !!pushTimer || !!pushing;
const planSig = () => { const p = cloudPayload(); delete p.updatedAt; return JSON.stringify(p); };
async function lookForPlan(force = false) {
  const idle = Date.now() - touchedAt > 15 * 60e3;
  if (document.visibilityState !== 'visible' || Date.now() - planAt < (force ? 5e3 : idle ? 295e3 : 25e3)) return false;
  const from = api; const fits = () => from && from === api && !cloudOff() && !state.demo && !state.setup && state.cloudSeen && data.loadedAt && !data.loading && !syncBusy && !leaving && !signedOut && !midEdit();
  if (!fits()) return false;
  planAt = Date.now();
  const before = planSig(); const mine = planOf();
  const got = await pullState(fits);
  if (got !== 'gewist' && (got !== true || planSig() === before)) return false;
  showPulled(got, mine);
  return true;
}
const planOf = () => JSON.stringify([state.settings, state.overrides]);
function showPulled(got, mine = '') {
  if (got === 'gewist') { toast('Je plan is op een ander apparaat gewist. Kies een nieuw doel.'); loadData(); return; }
  for (const a of data.acts) a.role = state.actRole?.[a.id];
  ownSums = true; try { render(); } finally { ownSums = false; } // anders blijven twee open apparaten elkaar bijwerken
  if (planOf() !== mine) toast('Bijgewerkt met je andere apparaat');
}
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { const away = Date.now() - touchedAt > 15 * 60e3; touchedAt = Date.now(); if (away) lookForPlan(true); }, { passive: true });
addEventListener('focus', () => { touchedAt = Date.now(); lookForPlan(true); });
setInterval(() => lookForPlan(), 30e3);

function log(type, text, date = today()) {
  state.log.unshift({ t: new Date().toISOString(), date, type, text, demo: state.demo || undefined });
  state.log = state.log.slice(0, 400);
  save();
}

// ================================================================ plan

const today = () => (state.demo ? state.demoToday : localToday());

let cache = { key: '', weeks: [] };
// Je eigen volgorde, één keer gekozen. Uit je intervals.icu-account, dus op al je apparaten gelijk; zonder koppeling uit
// het toeval. Had je al een plan, dan gaat hij morgen in: wat je al reed en wat er vandaag staat, verandert niet.
function setOrder(fresh = false, inWizard = false) {
  const s = state.settings; if (state.turn || state.demo || signedOut || (!inWizard && (wiz || state.setup)) || !hasGoal() || s.example) return;
  const id = state.athleteIcu || data.athlete?.id; if (hasLink() && !id) return;
  state.turn = { n: id ? parseInt(hash(String(id)), 36) || 1 : 1 + Math.floor(Math.random() * 1e6), from: fresh || s.planStart > today() ? today() : addDays(today(), 1) };
  cache.key = ''; if (id && !inWizard) save(); else store(); // zonder koppeling telt dit niet als wijziging van jou, anders wint het straks van je plan in je account
}
function weeks() {
  setTurn(state.demo ? 0 : state.turn?.n, state.turn?.from); setGold(state.demo ? '' : state.gold, state.goldAt);
  // Een lange rit die je binnen deed, telt niet als stap: de volgende lange rit springt dan niet te ver.
  const inside = Object.keys(state.overrides || {}).filter((d) => state.overrides[d]?.ride?.wasLong).map(weekStart).sort();
  if (inside.join() !== (state.settings.insideWeeks || []).join()) state.settings.insideWeeks = inside;
  const key = JSON.stringify(state.settings);
  if (cache.key !== key) cache = { key, weeks: season(state.settings) };
  return cache.weeks;
}

// Niveau per week. Voorbije weken houden het niveau dat ze hadden; alleen de
// huidige en komende weken volgen het laatste niveau.
function levelFor(week) {
  if (state.demo) return 1; // de demo laat een gewone week zien
  if (state.weekLevel[week.start] != null) return state.weekLevel[week.start];
  if (week.start >= weekStart(today())) return state.level;
  const before = Object.keys(state.weekLevel).filter((k) => k < week.start).sort();
  return before.length ? state.weekLevel[before[before.length - 1]] : 1;
}

// Traint iemand met een andere app (JOIN, TrainingPeaks, TrainerRoad), dan plant Bergop niets:
// alleen de dag van een doel blijft in het schema staan. Al het andere volgt daaruit.
const otherPlan = () => state.settings.planBy === 'other';
const planApp = () => String(state.settings.otherApp || '').trim() || 'je andere app';

// Kwam er twee weken op rij bijna niets van? Dan eerst een week zonder zware training. Vlak voor je doel blijft het schema staan.
const quiet = (w) => w.phase !== 'race' && w.phase !== 'taper' && [7, 14].every((n) => { const r = state.reviewed[addDays(w.start, -n)]; return r && !r.skipped && r.compliance != null && r.compliance < 0.6; });
const basePlan = (week) => { const p = applyOverrides(generateWeek(quiet(week) ? { ...week, calm: true } : week, state.settings, levelFor(week)), state.overrides); goldRides(week, p.days, state.settings); return p; };
function weekPlan(week) {
  if (otherPlan()) {
    const p = generateWeek(week, state.settings, 1);
    return { ...p, days: p.days.map((d) => ({ ...d, skipped: [], sessions: d.sessions.filter((x) => x.spec.fn === 'event') })) };
  }
  const plan = basePlan(week);
  // De analyse stuurt komende kwaliteitstrainingen bij: zwaarder of lichter per soort.
  const t = today();
  for (const day of plan.days) {
    // Een extra rit op een vrije feestdag die er niet van kwam, heb je niet gemist.
    if (day.free && day.date < t) day.sessions = day.sessions.filter((x) => x.spec.fn === 'event' || sessionDone(x, actsBy[day.date] || []));
    // Een extra loop ook niet.
    if (day.date < t && (hasLink() || state.demo) && !strayOn(day.date)) day.sessions = day.sessions.filter((x) => x.slot !== 'ride' || !plusOf(x.spec) || plusOf(x.spec) < x.spec.min || rideDone(day.date, x.spec));
    day.sessions = day.sessions.map((x) => {
      if (!QUALITY_FNS.has(x.spec.fn) || x.changed) return x;
      const was = x.spec.lvl ?? 1;
      // Vandaag en eerder: zoals hij in je kalender stond. Wat je rit de coach leert, geldt pas voor de volgende.
      const kept = day.date <= t && !state.demo ? state.asPlanned?.[day.date] : null;
      if (kept && kept.fn === x.spec.fn && kept.base === was) return { ...x, spec: { ...x.spec, lvl: kept.lvl }, adj: kept.lvl > was ? 'zwaarder' : kept.lvl < was ? 'lichter' : null };
      if (day.date < t) return x;
      const lvl = Math.min(adjustedLvl(x.spec.fn, x.spec.lvl), capFor(x.spec.fn, week));
      return { ...x, spec: { ...x.spec, lvl }, adj: lvl > was ? 'zwaarder' : lvl < was ? 'lichter' : null };
    });
  }
  return plan;
}

// Bewaar hoe zwaar de komende zware trainingen staan, vóór de coach naar je nieuwe ritten kijkt. Een dag die al begon, blijft staan.
function keepPlanned() {
  if (state.demo || otherPlan() || !hasGoal() || !state.settings.planStart) return;
  const t = today(); const old = state.asPlanned || {}; const next = {};
  for (const d of Object.keys(old)) if (d <= t && d >= addDays(t, -42)) next[d] = old[d];
  for (const w of weeks().filter((x) => x.end >= t && x.start <= addDays(t, 13))) {
    const base = basePlan(w).days; const now = weekPlan(w).days;
    now.forEach((day, i) => { if (day.date < t || (day.date === t && next[t])) return;
      const x = day.sessions.find((y) => QUALITY_FNS.has(y.spec.fn) && !y.changed); const b = x && base[i].sessions.find((y) => y.spec.fn === x.spec.fn);
      if (b) next[day.date] = { fn: x.spec.fn, base: b.spec.lvl ?? 1, lvl: x.spec.lvl ?? 1 }; });
  }
  state.asPlanned = next;
}

const runGoal = () => isRunGoal(state.settings);
// Waar een lange training in deze sport voor is: je einddoel, of een tussendoel in de andere sport.
const trainsFor = (sport, date) => ((sport === 'Run') === runGoal() ? null
  : midGoals(state.settings).find((m) => m.sport === sport && m.date >= date)?.name) || mainGoal().short;
const kmText = (km) => Number(km).toLocaleString('nl-NL');
const QUALITY_FNS = new Set(['hiit', 'tempo', 'sweetspot', 'threshold', 'vo2', 'climb', 'runtempo', 'runint', 'runmp']);
// Groeit je schema met je mee, dan is een zware training hooguit één stap zwaarder dan wat je al goed deed. Alleen als
// er ritten binnenkomen: anders weet Bergop niet wat je deed.
function capFor(fam, week) {
  const s = state.settings;
  if (state.demo || !hasLink() || !data.acts.length || runGoal() || !growsAt(s, week)) return 3;
  const done = Object.values(state.analysis).filter((x) => x.fam === fam && x.lvl != null && x.date >= addDays(today(), -70)).map((x) => ({ lvl: x.lvl, ok: x.verdict !== 'zwaar' }));
  const from = weekStart(s.planStart) > today() ? weekStart(s.planStart) : weekStart(today());
  return lvlCap(s, week, done, Math.round(daysBetween(from, week.start) / 7));
}
function adjustedLvl(fam, lvl = 1) {
  const adj = (state.demo ? demoMem : state).adj?.[fam] || 0;
  return Math.max(0, Math.min(3, Math.round((lvl ?? 1) + adj)));
}

function materialize(day) {
  return day.sessions.map((x) => ({ ...make(x.spec), slot: x.slot, changed: !!x.changed, adj: x.adj || null, plus: plusOf(x.spec) }));
}
// ---- extra's: iets meer dan je uren, met een eigen kleur en altijd over te slaan (pickPlus in js/engine.js)
const plusWeeks = () => (hasGoal() && !otherPlan() && !state.settings.injury?.on ? weeks().filter((w) => (w.plus || w.quiet) && w.end >= today()) : []); // alleen wat nog komt
const plusChip = (x) => (x.plus ? chip(x.plus >= x.minutes ? 'Extra' : `${x.plus} min extra`, 'plus') : null);
function skipPlus(day) {
  const { spec } = day.sessions.find((x) => x.slot === 'ride'); const rest = noPlus(spec);
  return change(day.date, { ride: rest }, rest ? `Extra overgeslagen: ${isRunFn(spec.fn) ? 'loop' : 'rit'} van ${fmtHours(rest.min)} in plaats van ${fmtHours(spec.min)}` : `Extra ${isRunFn(spec.fn) ? 'loop' : 'rit'} overgeslagen`);
}
const canPlus = (day) => { const ride = day.sessions.find((x) => x.slot === 'ride'); return !!ride && !!plusOf(ride.spec) && day.date >= today() && !rideDone(day.date, ride.spec); };
const plusBtn = (day, cls = 'btn') => (canPlus(day) ? h('button', { type: 'button', class: cls, onclick: () => skipPlus(day) }, 'Extra overslaan') : null);
function plusBlock(day) {
  if (!canPlus(day)) return null;
  const { spec } = day.sessions.find((x) => x.slot === 'ride'); const rest = noPlus(spec);
  return h('div', { class: 'longer plus' }, h('p', {}, h('b', {}, rest ? `Extra: ${spec.plus} min.` : `Extra ${isRunFn(spec.fn) ? 'loop' : 'rit'}.`), rest ? ` ${spec.fn === 'long' ? 'Zo lang' : 'Iets meer rustige tijd'} is het beste voor ${mainGoal().short}. Komt het niet uit, dan doe je ${fmtHours(rest.min)}.` : ` Vaker rustig ${isRunFn(spec.fn) ? 'lopen' : 'fietsen'} is het beste voor ${mainGoal().short}. Komt het niet uit, dan laat je hem weg.`), plusBtn(day));
}
const extraWeeks = (n) => ['', 'één week', 'twee weken', 'drie weken', 'vier weken', 'vijf weken', 'zes weken', 'zeven weken', 'acht weken', 'negen weken', 'tien weken', 'elf weken', 'twaalf weken'][n] || `${n} weken`;
// Eén regel in een lijst: links wat het is, rechts hoeveel, eronder hooguit één korte zin. De lange uitleg zit achter het knopje.
const fact = (name, value, short, more) => {
  const rest = [more].flat().filter(Boolean); const top = [h('span', { class: 'f-n' }, name), h('b', { class: 'f-v' }, value), short ? h('small', { class: 'f-s' }, short) : null];
  return rest.length ? h('details', { class: 'fact' }, h('summary', {}, top, infoIcon()), h('div', { class: 'f-m' }, rest.map((x) => (typeof x === 'string' ? h('p', {}, x) : x)))) : h('div', { class: 'fact' }, h('div', { class: 'f-row' }, top));
};
// Bij je uren: vooraf zeggen dat er soms meer staat dan je opgaf, en hoe je dat uitzet.
function plusHint() {
  const s = state.settings; const flip = (v, text) => h('button', { type: 'button', class: 'linkbtn', onclick: () => { s.noExtra = v; settingsChanged(); } }, text);
  if (s.noExtra) return season({ ...s, noExtra: false }).some((w) => w.plus || w.quiet) ? fact(chip('Extra', 'plus'), 'staat uit', 'Je schema blijft binnen je uren.', [`Voor ${runGoal() ? 'een marathon' : 'zo\'n lange tocht'} is iets meer tijd in de laatste maanden beter.`, flip(false, 'Zet extra\'s aan')]) : null;
  const list = plusWeeks(); if (!list.length) return null;
  const top = r5(Math.max(...list.map((w) => (w.plus || 0) + (w.quiet || 0))));
  return fact(chip('Extra', 'plus'), `tot ${fmtHours(top)} per week`, `In ${extraWeeks(list.length)}. Overslaan mag.`, [
    runGoal() ? 'Dat zijn rustige minuten, soms op een dag die je niet koos. Dat is het beste voor je marathon.' : `Je lange rit wordt langer, en soms komt er rustige tijd bij op een andere dag. Dat is het beste voor een tocht van ${kmText(s.eventKm)} km.`, flip(true, 'Liever geen extra\'s')]);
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
  if (!hasLink()) return null;
  return new IntervalsApi(state.apiToken);
}

// De pagina gaat weg (herladen, inloggen): verzoeken die daardoor afbreken zijn geen fout.
let leaving = false;
window.addEventListener('pagehide', () => { leaving = true; });
window.addEventListener('pageshow', (e) => {
  leaving = false;
  if (!e.persisted) return;
  // Met de terugknop terug van intervals.icu: de pagina staat er nog zoals hij was.
  linkMsg = null; render(); renderWizard();
  if (data.loading) loadData();
});

async function loadData() {
  api = makeApi();
  if (!api) { data = { ...data, error: null, loadedAt: null }; setOrder(); restNow(); render(); return; }
  data.loading = true;
  render();
  // Eerst de bewaarde stand: misschien heb je op een ander apparaat iets veranderd.
  const pulled = await pullState();
  if (signedOut) return;
  if (pulled === 'nieuw') {
    // Net je plan gemaakt en toen pas ingelogd: dan is dát het nieuwe plan. Anders loopt de wizard (door).
    if (planFirst) toast('Je nieuwe plan staat in je account'); else if (!wiz) openWizard();
  } else if (pulled) {
    if (planFirst) tab = 'vandaag';
    api = makeApi();
    delete state.setup; // je plan uit je account is al af
    if (wiz) closeWizard();
    toast(pulled === 'gewist' ? 'Je plan is op een ander apparaat gewist. Kies een nieuw doel.' : 'Je plan is opgehaald uit je intervals.icu-account');
  }
  const t = today();
  const oldest = addDays(t, -120);
  const newest = addDays(t, 28);
  try {
    const [athlete, wellness, acts, events] = await Promise.all([
      api.athlete(), api.wellness(oldest, newest), api.activities(oldest, t), api.events(t, newest),
    ]);
    if (signedOut) return;
    // Bij een storing komt er soms een gewone webpagina terug in plaats van gegevens.
    if ([wellness, acts, events].some((x) => x && !Array.isArray(x)) || typeof athlete === 'string') throw new Error('intervals.icu gaf 502');
    data = { athlete, wellness: wellness || [], acts: acts || [], events: events || [], loadedAt: new Date(), error: null, loading: false };
    if (data.athlete?.name && !state.demo && state.athleteName !== data.athlete.name) { state.athleteName = data.athlete.name; save(); }
    setOrder();
  } catch (e) {
    if (leaving || signedOut) return;
    data = { ...data, error: e.message || String(e), loading: false };
  }
  actsBy = {};
  for (const a of data.acts) { if (state.actRole?.[a.id]) a.role = state.actRole[a.id]; (actsBy[(a.start_date_local || '').slice(0, 10)] ||= []).push(a); }
  wellBy = {};
  for (const w of data.wellness) wellBy[w.id] = w;
  if (!data.error) {
    const before = planSig(); ownSums = true;
    try { keepPlanned(); runAnalysis(); runReviews(); const was = JSON.stringify(state.settings); if ([updateRest(), updateEarly(), updateFit(), updateReady()].some(Boolean)) keepPast(was, false); keepPlanned(); } finally { ownSums = false; }
    if (planSig() !== before) save(); else store();
    autoSync();
  }
  render();
  if (!data.error) { checkGate(); lookNow(); lookFurther(); if (fewActs()) checkConns(); checkLate(); checkBlocks(); }
}

// Verder terug dan de vier maanden die de app altijd leest: je langste loop en je verste rit van het afgelopen
// jaar. Nog weinig gevonden: elke dag opnieuw, want een nieuw gekoppeld horloge vult zich later.
// Voor een loper telt wat je de laatste zes weken liep. Loopt je plan al, dan blijft die stand staan: anders zou je
// eigen training het begin van je schema steeds verschuiven.
function lookNow() {
  const s = state.settings; const t = today();
  if (state.demo || !data.loadedAt || data.error || !data.acts.length || !(state.setup || t < s.planStart)) return;
  const now = furthest(data.acts.filter((a) => isRunAct(a) && a.start_date_local?.slice(0, 10) > addDays(t, -42)).map((a) => ({ date: a.start_date_local.slice(0, 10), km: (a.distance || 0) / 1000 })), t);
  if (JSON.stringify(now) === JSON.stringify(s.ranNow)) return;
  s.ranNow = now; if (s.runKm && kmStep(now.real) >= s.runKm) s.runKm = null;
  cache.key = ''; save(); render();
}
async function lookFurther() {
  const s = state.settings; const t = today();
  const got = runGoal() ? s.ran : s.rode; const enough = got?.km >= (runGoal() ? 20 : (Number(s.eventKm) || MAIN_KM) * 0.66);
  // Kwamen er intussen oude ritten binnen, dan meteen opnieuw. Ver genoeg gevonden: eens per maand. Anders elke week, en zolang er niets is elke dag.
  if (state.demo || !api || !hasGoal() || otherPlan() || (got?.at && !(got.seen < 20 && data.acts.length >= got.seen + FEW) && daysBetween(got.at, t) < (enough && got.from <= addDays(t, -700) ? 30 : 1))) return; // zolang er geen twee jaar staat, kunnen er nog oude ritten bijkomen
  const from = api;
  try {
    // Drie jaar, per jaar opgehaald: drie kleine vragen zijn beter dan één grote.
    const older = [];
    for (const [a, b] of [[-365, -121], [-730, -366], [-1095, -731]]) {
      older.push(...((await from.activities(addDays(t, a), addDays(t, b))) || []));
      // Geen opslag meer: net uitgelogd in een ander tabblad. Dan niets terugschrijven.
      if (from !== api || leaving || signedOut || state.settings !== s || !localStorage.getItem(STORE)) return;
    }
    const far = (is) => ({ ...furthest([...older, ...data.acts].filter(is).map((a) => ({ date: (a.start_date_local || '').slice(0, 10), km: (a.distance || 0) / 1000 })), t), at: t, seen: data.acts.length });
    // Vanaf wanneer er iets staat, en hoeveel er via Strava komt: daarvan mag Bergop niets zien.
    const all = [...older, ...data.acts]; const seen = { from: all.filter((a) => a.distance > 0).map((a) => (a.start_date_local || '').slice(0, 10)).filter(Boolean).sort()[0] || null, strava: all.filter((a) => /strava/i.test(a.source || '') && !(a.distance > 0)).length };
    const ran = kmStep(s.ran?.real); const rode = rideStep(s.rode?.real);
    s.ran = { ...far(isRunAct), ...seen }; s.rode = { ...far((a) => isRideAct(a) && !isEbike(a)), ...seen }; // met een motor zegt een rit niets over wat je zelf kunt
    // Vulde je je langste loop of rit in toen er nog geen gegevens waren, dan nemen die het nu over. Koos je
    // verder dan wat er staat, dan blijft jouw antwoord: een nieuw gekoppeld horloge kent niet alles.
    if (!ran && s.runKm && kmStep(s.ran.real) >= s.runKm) s.runKm = null;
    if (!rode && s.rideKm && rideStep(s.rode.real) >= s.rideKm) s.rideKm = null;
    cache.key = ''; save(); render();
    autoSync();
  } catch { /* een volgende keer weer */ }
}

const ftp = () => ftpFromAthlete(data.athlete) || state.settings.ftp;
const lthr = () => lthrFromAthlete(data.athlete);
// Workouts weten zo of ze buiten in hartslag moeten, en met welke drempelhartslag.
const inside = () => state.settings.trainer !== false; // zonder fietstrainer is alles buiten
const rideCtx = () => setRideContext({ words: !ftp(), outdoorPower: !!state.settings.outdoorPower, noTrainer: !inside(), lthr: lthr(), pace: racePace(state.settings), race: raceWords(), back: inj() === 'rug', soft: ['rug', 'knie'].includes(inj()), hurt: !!inj() });

// Het gewicht waarmee de app rekent (zie pickWeight in dayplan.js).
const pickedWeight = () => pickWeight({
  known: lastWeight(data.wellness, today()),
  own: Number(state.settings.weight) || null, ownAt: state.settings.weightAt, today: today(),
});
// Elke keer dat je gewicht in beeld komt of meerekent, kijkt de app of intervals.icu een latere meting heeft.
const weightNow = () => { checkWeight(); return pickedWeight(); };
const wtCheck = { at: 0, busy: false, bad: false };
let refreshDay = null; // de open tochtkaart, die rekent dan meteen opnieuw
const wtCheckText = () => {
  const at = Math.max(wtCheck.at, Number(data.loadedAt) || 0);
  if (state.demo || !at) return '';
  const time = new Date(at).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
  return wtCheck.bad ? `Controleren bij intervals.icu lukte niet (${time}).` : `Gecontroleerd bij intervals.icu om ${time}.`;
};
const NIGHT = ['sleepSecs', 'sleepScore', 'BodyBatteryMax', 'hrv', 'restingHR'];
async function checkWeight() {
  if (state.demo || !api || !data.loadedAt || data.loading || wtCheck.busy || leaving || signedOut) return;
  // Net gekeken? Dan is het antwoord nog vers. Dit voorkomt ook dat opnieuw tekenen steeds weer een vraag stuurt.
  if (Date.now() - Math.max(wtCheck.at, Number(data.loadedAt)) < 20e3) return;
  wtCheck.busy = true;
  const from = api; const t = today(); const oldest = addDays(t, -30);
  const before = JSON.stringify(pickedWeight()); let night = false;
  try {
    const rows = await from.wellness(oldest, t);
    if (from !== api || leaving || signedOut) return;
    const got = Object.fromEntries((rows || []).map((x) => [x.id, x]));
    for (const w of data.wellness) if (w.id >= oldest && w.id <= t) w.weight = got[w.id]?.weight ?? null;
    // De nacht komt vaak later binnen dan jij de app opent: neem slaap en herstel van vandaag meteen mee.
    const now = got[t]; const mine = wellBy[t];
    if (now && (!mine || NIGHT.some((k) => (now[k] ?? null) !== (mine[k] ?? null)))) { night = true; if (mine) for (const k of NIGHT) mine[k] = now[k] ?? null; }
    for (const x of rows || []) if (!wellBy[x.id]) { data.wellness.push(x); wellBy[x.id] = x; }
    wtCheck.bad = false;
  } catch { wtCheck.bad = true; } finally { wtCheck.busy = false; wtCheck.at = Date.now(); }
  const line = document.querySelectorAll('.wt-check'); for (const el of line) el.textContent = wtCheckText();
  const now = pickedWeight(); const same = JSON.stringify(now) === before;
  if (same && !night) return;
  if (!same && now && !now.own) toast(`Nieuw gewicht uit intervals.icu: ${num(now.value, 1)} kg`);
  refreshDay?.();
  // Niet opnieuw tekenen terwijl je iets intypt: dan raak je kwijt wat er staat.
  if (!document.activeElement?.matches('input, textarea, select')) render();
}

function latestWell(field, upto = today()) {
  for (let d = upto, i = 0; i < 30; i++, d = addDays(d, -1)) {
    const w = wellBy[d];
    if (w && w[field] != null) return { value: w[field], date: d };
  }
  return null;
}

function baseline(date, key) {
  const vals = [];
  for (let i = 1; i <= 14 && vals.length < 7; i++) {
    const w = wellBy[addDays(date, -i)];
    if (w?.[key]) vals.push(w[key]);
  }
  return vals.length >= 4 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}
const hrvBaseline = (date) => baseline(date, 'hrv');
const rhrBaseline = (date) => baseline(date, 'restingHR');

// De rugstand geldt tot je hem verandert: de laatste stand op of vóór deze dag.
// De blessure uit de instellingen: het woord ("rug", "knie"), of null als het veld uit staat.
// In de demo is er altijd een voorbeeldblessure, zodat je kunt zien wat de coach ermee doet.
const demoRug = () => state.demo && !injuryWord(state.settings);
const inj = () => injuryWord(state.settings) || (state.demo ? 'rug' : null);
const Inj = () => { const w = inj(); return w ? w[0].toUpperCase() + w.slice(1) : ''; };

function rugOn(date) {
  if (!inj()) return null; // veld uit: geen blessureregels
  let best = null;
  for (const [d, c] of Object.entries(checkins())) {
    if (c?.rug == null || d > date) continue;
    if (!best || d > best.since) best = { since: d, value: c.rug };
  }
  return best;
}

// ================================================================ analyse per rit

// In de demo blijven analyse en bijsturing in het geheugen, zodat je echte gegevens schoon blijven.
const demoMem = { analysis: {}, adj: {}, checkins: {} };
// Hoe het met je blessure gaat. In de demo een verzonnen verloop, dat nooit bij je eigen gegevens komt.
const checkins = () => {
  if (!state.demo) return state.checkins;
  const t = today(); const ago = (n) => addDays(t, -n);
  return { [ago(60)]: { rug: RUG.goed.value }, [ago(27)]: { rug: RUG.matig.value }, [ago(23)]: { rug: RUG.goed.value }, ...demoMem.checkins };
};
const anaStore = () => (state.demo ? demoMem : state);

// Hoe je zelf zegt dat je sliep, per datum.
const feltNights = () => Object.fromEntries(Object.entries(checkins()).filter(([, c]) => c?.sleep).map(([d, c]) => [d, c.sleep]));

function runAnalysis() {
  const t = today();
  const st = anaStore();
  const key = (a) => a.start_date_local || '';
  const rides = data.acts.filter((a) => isTrainRide(a) || isRunAct(a)).sort((a, b) => key(a).localeCompare(key(b)));
  let changed = false;
  for (const a of rides) {
    if (st.analysis[a.id]?.v === 2) continue;
    const date = key(a).slice(0, 10);
    if (!date || date > t) continue;
    const day = dayPlan(date);
    // Een geplande loop is geen maatstaf voor een rit, en andersom: dan telt hij als vrij.
    const sport = isRunAct(a) ? 'Run' : 'Ride';
    const planned = day ? materialize(day).find((x) => x.sport === sport && x.kind !== 'event' && !isExtraAct(a, x.spec)) || null : null;
    if (sport === 'Run' && !planned && !runGoal()) continue; // losse loopjes bij een fietsdoel
    const fam = planned?.spec.fn || 'vrij';
    const history = rides.filter((b) => key(b) < key(a) && b.type === a.type && st.analysis[b.id]?.fam === fam).slice(-5);
    const r = analyzeRide(a, planned, history, { tired: worn(data.wellness, date, feltNights()) });
    st.analysis[a.id] = { v: 2, date, fam, name: planned ? planned.name : (a.name || (sport === 'Run' ? 'Loop' : 'Rit')), verdict: r.verdict, reasons: r.reasons, ...(planned && QUALITY_FNS.has(fam) ? { lvl: planned.spec.lvl ?? 1 } : {}),
      ...(sport === 'Ride' && planned && date >= addDays(t, -21) ? { p: { kind: planned.kind, load: planned.load, minutes: planned.minutes } } : {}), // wat er stond, voor als de blokken later komen
      ...(sport === 'Ride' && planned?.key === 'long' && planned.blocks.some((b) => b.steps.some((q) => q.p > 70)) && power(a) && date >= addDays(t, -21) ? { late: true } : {}) };
    if (planned && r.verdict && QUALITY_FNS.has(fam) && date >= addDays(t, -21)) {
      const before = st.adj[fam] || 0;
      st.adj[fam] = nextAdj(before, r.verdict);
      if (!state.demo && Math.round(st.adj[fam]) !== Math.round(before)) {
        log('analyse', `${planned.name}: ${VERDICT_TEXT[r.verdict].toLowerCase()}. Volgende ${FAM_NAME[fam] || fam} wordt ${st.adj[fam] > before ? 'zwaarder' : 'lichter'}.`, date);
      }
    }
    changed = true;
  }
  if (!state.demo && judgeRides()) changed = true;
  if (changed && !state.demo) save();
}

// Watts tegenover hartslag: was je echt moe? Eerst je lange blokken, anders de hele rustige rit. Drie weken lang
// opnieuw bekijken, want blokken en vergelijkbare ritten komen soms later binnen.
function judgeRides() {
  const t = today(); let changed = false;
  for (const a of data.acts.filter(isRideAct)) {
    const x = state.analysis[a.id];
    if (!x || x.beat || x.date < addDays(t, -21) || (api?.blocks && hasBlocks(a) && !state.blocks[a.id])) continue; // eerst de blokken ophalen
    const tired = worn(data.wellness, x.date, feltNights());
    const blocks = judgeBlocks(a.id, state.blocks, heavyFeel(a) || tired);
    const beat = blocks?.q || beatOn(a, data.acts);
    if (!beat) continue;
    x.beat = beat; changed = true;
    const planned = x.p; delete x.p;
    if (!blocks || !planned || !x.verdict) continue;
    const r = analyzeRide(a, planned, [], { tired, blocks });
    if (QUALITY_FNS.has(x.fam) && r.verdict !== x.verdict) {
      const before = state.adj[x.fam] || 0;
      state.adj[x.fam] = swapAdj(before, x.verdict, r.verdict);
      if (Math.round(state.adj[x.fam]) !== Math.round(before)) log('analyse', `${x.name}: ${r.reasons.find((l) => l.startsWith('Lange blokken'))} Volgende ${FAM_NAME[x.fam] || x.fam} wordt ${state.adj[x.fam] > before ? 'zwaarder' : 'lichter'}.`, x.date);
    }
    x.verdict = r.verdict; x.reasons = r.reasons;
  }
  return changed;
}

const hasBlocks = (a) => a.moving_time >= 1800 && !!power(a) && !!a.average_heartrate;
// De lange blokken van je ritten ophalen, acht ritten per keer. Eén keer per rit; na een paar keer openen is hij bij.
async function checkBlocks() {
  if (state.demo || !api?.blocks) return;
  const from = api; const own = state; const t = today();
  const todo = data.acts.filter((a) => isRideAct(a) && !own.blocks[a.id] && hasBlocks(a) && (a.start_date_local || '').slice(0, 10) >= addDays(t, -84))
    .sort((a, b) => (a.start_date_local < b.start_date_local ? 1 : -1)).slice(0, 8);
  if (!todo.length) return;
  const got = await Promise.all(todo.map((a) => from.blocks(a.id).then((x) => longBlocks(x?.icu_intervals || []), (e) => (e.status === 404 ? [] : null))));
  if (from !== api || leaving || signedOut || state !== own) return;
  todo.forEach((a, i) => {
    if (got[i]) own.blocks[a.id] = { d: a.start_date_local.slice(0, 10), b: got[i], ...(/virtual/i.test(a.type) ? { in: true } : {}), ...(a.average_temp >= 28 ? { hot: true } : {}) };
  });
  for (const [id, x] of Object.entries(own.blocks)) if (x.d < addDays(t, -120)) delete own.blocks[id];
  judgeRides(); save(); render();
}

// Lange ritten met zwaar werk aan het eind: hield je dat vast? De blokken haalt de app er apart bij, één keer per rit.
async function checkLate() {
  if (state.demo || !api?.blocks) return;
  const from = api; const own = state;
  const todo = Object.entries(state.analysis).filter(([, x]) => x.late).sort((a, b) => (a[1].date < b[1].date ? 1 : -1)).slice(0, 2);
  let changed = false;
  for (const [id, x] of todo) {
    try {
      const got = await from.blocks(id);
      if (from !== api || leaving || signedOut || state !== own) return;
      const line = lateBlocks(got?.icu_intervals || []);
      delete x.late; changed = true;
      if (line) x.reasons = [...x.reasons, line];
    } catch { /* een volgende keer weer */ }
  }
  if (changed) { save(); render(); }
}

const FAM_PLAIN = { hiit: 'Korte felle blokken', tempo: 'Vlotte blokken', sweetspot: 'Stevige blokken', threshold: 'Zware blokken', vo2: 'Korte zware blokken', climb: 'Klimblokken' };
const FAM_NAME = { hiit: 'HIIT', tempo: 'tempotraining', sweetspot: 'sweet spot', threshold: 'drempeltraining', vo2: 'VO2max-training', climb: 'klimtraining', runtempo: 'tempoloop', runint: 'intervaltraining', runmp: 'loop op wedstrijdtempo' };
const analysisOf = (date) => Object.values(anaStore().analysis).filter((x) => x.date === date);

// ================================================================ automatisch bijwerken

// Bij elke keer openen zet de app de komende 14 dagen in je intervals.icu-kalender.
// Alleen wat veranderd is wordt verstuurd. intervals.icu zet het door naar je trainerapp.
let lastAutoSync = 0;
let syncBusy = false;
let syncTimer = 0;
// Na een wijziging bij Instellen: even wachten tot je klaar bent, dan in één keer bijwerken.
function syncLater(ms = 4000) {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    if (wiz || syncBusy) return syncLater();
    lastAutoSync = 0; autoSync();
  }, ms);
}
async function autoSync() {
  // Met een andere app ruimt dit alleen op wat Bergop eerder klaarzette, ook als bijwerken uit staat.
  if (state.demo || state.setup || !api || (state.settings.autoSync === false && !otherPlan()) || !realPlan(state.settings)) return;
  if (syncBusy) return syncLater();
  if (Date.now() - lastAutoSync < 5 * 60e3) return;
  lastAutoSync = Date.now();
  syncBusy = true;
  try {
    const r = await syncRange(today(), 14);
    state.lastSync = { at: new Date().toISOString(), ...r };
    if (r.made || r.changed || r.removed) save(); else store();
    if (r.made || r.changed || r.removed) render();
  } catch (e) {
    state.lastSync = { at: new Date().toISOString(), error: e.message };
    store();
  } finally { syncBusy = false; }
}

// Fietscomputer: herkend uit je ritten in intervals.icu (device_name), of zelf gekozen.
const HEADS = [
  ['garmin', 'Garmin', /garmin|\bedge\b|fenix|forerunner|vivoactive|venu|epix/i],
  ['wahoo', 'Wahoo', /wahoo|elemnt/i],
  ['karoo', 'Hammerhead Karoo', /hammerhead|karoo/i],
];
function detectedHead() {
  const count = {};
  for (const a of data.acts) {
    const hd = HEADS.find(([, , re]) => re.test(a.device_name || ''));
    if (hd) count[hd[0]] = (count[hd[0]] || 0) + 1;
  }
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}
const headUnit = () => { const h0 = state.settings.headUnit; return h0 && h0 !== 'auto' ? h0 : detectedHead(); };
const headName = () => HEADS.find(([k]) => k === headUnit())?.[1] || 'fietscomputer';

// MyWhoosh, Rouvy en Wahoo nemen oplopende blokken (ramps) niet goed over. Daarom maken we
// er voor MyWhoosh en Rouvy (binnen) en voor een Wahoo (altijd) drie trapjes van.
function stepRamps(text) {
  return text.replace(/^- (\d+)m ramp (\d+)-(\d+)%( \d+rpm)?$/gm, (_, m, a, b, c = '') => {
    const secs = Math.round((Number(m) * 60) / 3);
    const d = `${Math.floor(secs / 60)}m${secs % 60 ? `${secs % 60}s` : ''}`;
    const p = [0, 1, 2].map((i) => Math.round(Number(a) + ((Number(b) - Number(a)) * (i + 0.5)) / 3));
    return p.map((x) => `- ${d} ${x}%${c}`).join('\n');
  });
}

// ================================================================ wekelijkse terugblik

function runReviews() {
  const t = today();
  const cur = weekStart(t);
  for (const w of weeks()) {
    if (w.start >= cur || state.reviewed[w.start]) continue;
    if (otherPlan() || w.start < addDays(cur, -21)) { state.reviewed[w.start] = { skipped: true }; continue; }
    const plan = weekPlan(w);
    let plannedLoad = 0; let blindLoad = 0;
    let doneLoad = 0; let handLoad = 0;
    const rugs = [];
    for (const day of plan.days) {
      if (strayOn(day.date)) blindLoad += materialize(day).reduce((n, x) => n + (x.slot === 'ride' && x.kind !== 'event' ? x.load : 0), 0);
      for (const sess of materialize(day)) if (sess.kind !== 'event' && (sess.slot === 'gym' ? statusOf(day.date, sess)[0] === 'gedaan' : !strayOn(day.date))) plannedLoad += sess.plus && sess.plus < sess.minutes ? make(noPlus(sess.spec)).load : sess.load; /* zonder het extra stuk */ // kracht die je oversloeg, heb je niet gemist
      for (const a of actsBy[day.date] || []) doneLoad += a.icu_training_load || 0;
      const own = handSess(day)?.load || 0; doneLoad += own; handLoad += own;
      const r = demoRug() ? null : rugOn(day.date);
      if (r) rugs.push(r.value);
    }
    // Stijging van je fitheid over de hele week, niet de uitschieter van één dag.
    const ctlEnd = latestWell('ctl', w.end);
    const ctlStart = latestWell('ctl', addDays(w.start, -1));
    const rampRate = ctlEnd && ctlStart ? ctlEnd.value - ctlStart.value : null;
    const lvl = levelFor(w);
    if (blindLoad >= plannedLoad) plannedLoad = 0; // de helft of meer kwam via extern binnen: dan weet de coach te weinig voor een oordeel
    const r = reviewWeek({ plannedLoad, doneLoad, rugs, rampRate, level: lvl, label: inj() || 'rug', back: growsAt(state.settings, w), rest: !!w.recovery, other: runGoal() && ranLess(plan) });
    if (handLoad * 2 >= doneLoad && handLoad) r.newLevel = Math.min(r.newLevel, Math.max(lvl, 1)); // vooral vinkjes: geen meting, dus niet zwaarder dan je plan
    state.reviewed[w.start] = { ...r, plannedLoad, doneLoad };
    state.weekLevel[w.start] = lvl;
    state.weekLevel[addDays(w.start, 7)] = r.newLevel;
    state.level = r.newLevel;
    const pct = r.compliance == null ? '–' : `${Math.round(r.compliance * 100)}%`;
    log('week', `Terugblik week ${w.number}: ${pct} van het plan gedaan. Niveau ${num(lvl, 2)} → ${num(r.newLevel, 2)}. ${r.reasons.join('. ')}.`, w.end);
  }
  save();
}

// Na een tussendoel is één rustige dag genoeg. Vraagt je lichaam om meer, dan wordt de week erna een herstelweek: je blessure
// speelt op, de dag zelf voelde zwaar, of je slaapt slecht. Tot en met donderdag kijkt Bergop opnieuw, daarna blijft de week zo.
function needsRest(g, t) {
  if ((rugOn(t)?.value ?? 0) >= 4) return 'injury';
  if ((actsBy[g.date] || []).some((a) => (isRunAct(a) || isTrainRide(a)) && heavyFeel(a))) return 'heavy';
  const felt = feltNights(); let bad = 0;
  for (let d = addDays(g.date, 1); d <= t; d = addDays(d, 1)) if (felt[d] ? felt[d] === 'slecht' : wellBy[d]?.sleepScore > 0 && wellBy[d].sleepScore < 60) bad++;
  return bad >= 2 || worn(data.wellness, t, felt) ? 'sleep' : '';
}
function updateRest() {
  const s = state.settings; if (state.demo || otherPlan() || !hasGoal() || !s.planStart || s.example) return false;
  const t = today(); const mids = midGoals(s); const after = (g) => addDays(weekStart(g.date), 7);
  const had = s.restWeeks || []; let list = had.filter((w) => mids.some((g) => after(g) === w));
  const g = mids.filter((x) => x.date < t && t <= addDays(after(x), 3)).pop();
  if (g) {
    const w = after(g); const nx = weekFor(weeks(), w); const can = nx && !nx.mid && !nx.after && !['race', 'taper'].includes(nx.phase); // anders is die week al anders
    const why = can ? needsRest(g, t) : ''; const on = list.includes(w);
    if (why && why !== s.restWhy?.[w]) s.restWhy = { [w]: why };
    if (!!why !== on) {
      list = why ? [...list, w] : list.filter((x) => x !== w);
      log('week', why ? `Week na ${midShort(g.name)} wordt rustiger: ${{ injury: `je ${inj()} speelt op`, heavy: 'de dag zelf voelde zwaar', sleep: 'je slaapt slecht' }[why]}.` : `Week na ${midShort(g.name)} is weer een gewone week.`);
    }
  }
  if (list.join() === had.join()) return false;
  s.restWeeks = list; cache.key = ''; return true;
}
// Komt je herstelweek een week eerder? Alleen op zondag of maandag, voor de week die dan begint, en alleen als de week erna al
// je herstelweek was. Zo nooit later en nooit twee op rij. Koos je zelf je plan, dan blijft dat zo.
const EARLY = { hart: 'je hart', slaap: 'je slaap', training: 'je trainingen' };
const listNl = (x) => x.join(', ').replace(/, ([^,]*)$/, ' en $1');
function updateEarly() {
  const s = state.settings; const t = today();
  if (state.demo || otherPlan() || !hasGoal() || !s.planStart || s.example || !data.loadedAt || data.error || (weekStart(t) === t && trained(t))) return false;
  const to = earlyRestAt(s, t); if (!to) return false;
  const why = lessRested(data.wellness, data.acts, t, runGoal(), weeks().filter((w) => w.recovery && w.end < t).map((w) => w.start)); if (why.length < 2) return false;
  s.earlyRest = [...(s.earlyRest || []).slice(-20), { ...to, why }]; cache.key = ''; log('week', `Je herstelweek komt een week eerder: ${listNl(why.map((k) => EARLY[k]))} laten zien dat je minder goed herstelt dan je gewend bent.`);
  return true;
}
const earlyWhy = (w) => (w?.early === true ? (state.settings.earlyRest || []).find((x) => x.w === w.start)?.why || [] : null);
// Verander je een latere week of je instellingen, dan blijft een herstelweek waar je al in zit een herstelweek, en een gewone week gewoon.
function pinRest(was) {
  if (!was) return; const old = JSON.parse(was); const s = state.settings; const t = today();
  if (!old.planStart || old.planStart !== s.planStart || old.eventDate !== s.eventDate || old.eventSport !== s.eventSport || !hasGoal() || otherPlan()) return;
  const now = season(s); const fix = {};
  for (const w of season(old)) {
    if (w.start > t) break;
    const x = now.find((y) => y.start === w.start);
    if (x && w.start >= '2027-01-04' && w.early !== true && !w.longer && !w.mid && !x.mid && x.phase === w.phase && !!x.recovery !== !!w.recovery) fix[w.start] = !!w.recovery;
  }
  if (Object.keys(fix).length) { s.restFix = { ...s.restFix, ...fix }; cache.key = ''; }
}
function keepRhythm(w) { // toch het gewone plan
  const s = state.settings; s.earlyRest = s.earlyRest.filter((x) => x.w !== w.start); s.earlySkip = w.start;
  settingsChanged(); toast('Je houdt je plan. Je herstelweek komt volgende week'); jumpTo('.weeknav');
}
// Zei je net iets over je slaap, dan past de week zich meteen aan. Wat al voorbij is, blijft staan.
function restNow() { const was = JSON.stringify(state.settings); if (updateRest()) { keepPast(was, false); save(); } }

// Je langste rit van de laatste zes weken, en of er een stap bij mag (zie longFrom). De lange rit die deze week nog
// komt, telt vast mee: anders zakken de weken erna tot je hem reed.
const FIT_TOO = /ski|swim|row|kayak|skate|elliptical/i; // houdt je conditie op peil, ook als je niet fietst of loopt
function longNow(acts, hurt, first = false, monday = undefined) {
  const t = today(); const w = weekFor(weeks(), t); const s = state.settings;
  const day = w && w.start >= s.grow ? weekPlan(w).days.find((d) => d.date >= t && d.sessions.some((x) => x.spec.fn === 'long')) : null;
  const planned = !first && day && !sessionDone(day.sessions.find((x) => x.spec.fn === 'long'), actsBy[day.date] || []) ? day.sessions.find((x) => x.spec.fn === 'long').spec.min : 0;
  const last = Object.values(state.analysis).filter((x) => x.fam === 'long' && x.date <= t).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const ctl = latestWell('ctl'); const atl = latestWell('atl');
  const tired = worn(data.wellness, t, feltNights()) || !!(ctl && atl && ctl.value - atl.value < -30);
  // Alleen lopen telt: wie door een blessure een tijd fietste, begint met lopen weer rustig. Een training via extern kan een loop zijn.
  const stray = Object.keys(actsBy).filter((d) => d <= t && strayOn(d));
  // Zo lang geleden dat je activiteiten niet zo ver teruggaan? Dan weet je schema nog dat je het deed.
  const since = (days, key) => { const f = [...(s.fit || [])].reverse().find((x) => x[key] > 0 && !days.some((d) => d <= x.from)); return f ? [...days, addDays(f.from, -7)] : days; };
  const ran = since([...acts.filter((a) => a.sport === 'Run' && a.min >= 10).map((a) => a.date), ...stray], 'runBest');
  const runEase = runGoal() ? runEaseFrom(ran, t, monday) : [];
  const other = data.acts.filter((a) => FIT_TOO.test(a.type || '') && (a.moving_time || a.elapsed_time || 0) >= 1200).map((a) => (a.start_date_local || '').slice(0, 10));
  const did = acts.filter((a) => a.min >= 20).map((a) => a.date);
  return { runEase, ...longFrom(acts, t, { also: since([...did, ...stray, ...other], runGoal() ? 'runBest' : 'rideBest'), monday, planned, good: !hurt && !tired && !(last && last.verdict === 'zwaar' && last.date >= addDays(t, -13)) }) };
}
// Wat je al kunt telt mee: kun je de afstand al, dan blijft de lange training binnen je uren en
// worden de intervallen zwaarder. Lopende weken blijven staan; een nieuwe stand geldt vanaf maandag.
// Met een blessure die opspeelt niet, en in de demo ook niet.
const tickedActs = (t) => Object.keys(state.tickedRide || {}).filter((d) => d <= t && daysBetween(d, t) <= 120 && handRide(d)).map((d) => {
  const x = materialize(dayPlan(d) || { sessions: [] }).find((y) => y.slot === 'ride'); return x?.minutes ? { date: d, sport: x.sport === 'Run' ? 'Run' : 'Ride', min: x.minutes } : null; }).filter(Boolean);
function updateFit() {
  const s = state.settings;
  if (state.demo || otherPlan() || !hasGoal() || !s.planStart || s.example || !data.loadedAt) return false;
  const t = today(); const cur = weekStart(t); const start = weekStart(s.planStart);
  const hurt = (rugOn(t)?.value ?? 0) >= 4;
  const acts = data.acts.filter((a) => isRunAct(a) || (isRideAct(a) && !isEbike(a)))
    .map((a) => ({ date: (a.start_date_local || '').slice(0, 10), sport: isRunAct(a) ? 'Run' : 'Ride', min: (a.moving_time || 0) / 60 })).concat(tickedActs(t));
  // Speelt je blessure op, dan maakt wat je kunt je schema niet zwaarder. Wat je gewend bent telt wel: dat houdt je trainingen juist kort.
  const now = { ...fitFrom(acts, t), ...volumeFrom(acts, t), ...(hurt ? { run: 0, ride: 0, steady: 0, rideSteady: 0 } : {}) };
  // Komen je activiteiten voor het eerst binnen, dan past de lopende week zich ook meteen aan.
  const first1 = start < cur && !(s.fit || []).some((x) => x.from >= start);
  // Net terug na een pauze, of er nog middenin, en staat deze week nog zwaar? Dan wordt de rest van deze week ook rustig.
  // Trainde je deze week al en staat er een test in, dan blijft de week zoals hij is.
  let soon = false;
  if (s.grow && s.grow <= cur && start < cur && !first1 && cur >= '2027-01-04') {
    const w = weekFor(weeks(), cur); const e = longNow(acts, hurt, false, cur); const want = Math.min(e.ease[0] ?? 1, e.runEase[0] ?? 1);
    soon = !!w && !w.mid && ['basis', 'opbouw', 'specifiek', 'taper'].includes(w.phase) && want <= 0.75 && want < backEase(s, w, runGoal())
      && !((w.ftpTest || w.ftpTry || w.hornTest) && acts.some((a) => a.date >= cur && a.date <= t));
  }
  const from = start >= cur ? start : first1 || soon ? cur : addDays(cur, 7);
  const top6 = (sport) => r5(Math.max(0, ...acts.filter((a) => a.sport === sport && a.date <= t && daysBetween(a.date, t) < 42).map((a) => a.min)));
  Object.assign(now, { runBest: top6('Run'), rideBest: top6('Ride') });
  if (s.grow) {
    // Alles wat je aan sport doet, ook gym en zwemmen. Wandelen en de e-bike niet.
    const all = data.acts.filter((a) => isRunAct(a) || (isRideAct(a) ? !isEbike(a) : !/walk|hike|ebike|emountain/i.test(a.type || '')))
      .map((a) => ({ date: (a.start_date_local || '').slice(0, 10), min: (a.moving_time || a.elapsed_time || 0) / 60 })).concat(tickedActs(t));
    Object.assign(now, longNow(acts, hurt, first1, from), { sport: volumeFrom(all, t).week });
  }
  const old = (s.fit || []).filter((x) => x.from < from && x.from >= start);
  const last = (s.fit || []).filter((x) => x.from >= start).slice(-1)[0] || { run: 0, ride: 0 };
  // Wat de vorige stand voor die week zou zeggen. Duurt je pauze voort, dan begint het tellen elke week opnieuw.
  const left = (list) => (list || []).slice(last.from && last.from < from ? daysBetween(last.from, from) / 7 : 0);
  let changed = false;
  if (soon || Math.abs(now.run - last.run) >= 10 || Math.abs(now.ride - last.ride) >= 10
    || Math.abs(now.runWeek - (last.runWeek || 0)) >= 20 || Math.abs(now.week - (last.week || 0)) >= 40
    || Math.abs(now.steady - (last.steady || 0)) >= 2 && now.runWeek >= 180
    || Math.abs(now.rideWeek - (last.rideWeek || 0)) >= 40 || Math.abs(now.rideSteady - (last.rideSteady || 0)) >= 2 && now.rideWeek >= 360
    || (s.grow && (Math.abs(now.sport - (last.sport || 0)) >= 40 || Math.abs(now.long - (last.long || 0)) >= 5 || now.step !== last.step || String(now.ease) !== String(left(last.ease)) || String(now.runEase || '') !== String(left(last.runEase))))
    || Math.abs(now.runBest - (last.runBest || 0)) >= 10 || Math.abs(now.runTyp - (last.runTyp || 0)) >= 10 || Math.abs(now.rideTyp - (last.rideTyp || 0)) >= 10) {
    const was = soon ? JSON.stringify(s) : null;
    s.fit = [...old, { from, ...now }].slice(-30);
    changed = true;
    cache.key = '';
    if (soon) { keepPast(was, false); updateFit(); return true; } // wat voorbij is blijft staan, en daarna de stand voor volgende week
    const seen = Object.keys(actsBy).some((d) => d <= t && daysBetween(d, t) < 42 && strayOn(d)) ? ' die Bergop kon lezen' : ''; // er kwam ook iets via extern binnen
    // Eén regel per dag: vink je iets af en weer uit, dan telt alleen de laatste. Na je doel is er geen schema meer om te noemen.
    const best = /ngste (rit|loop).* duurde/; state.log = state.log.filter((x) => !(x.type === 'week' && x.date === t && best.test(x.text)));
    if (!state.setup && from <= (weeks().at(-1)?.end || from)) log('week', `${[now.runBest ? `je langste loop${seen} duurde ${fmtHours(now.runBest)}` : '', now.rideBest ? `je langste rit${seen} duurde ${fmtHours(now.rideBest)}` : ''].filter(Boolean).join(' en ').replace(/^j/, 'J') || 'Je bouwt rustig op'}. ${!runGoal() && s.grow && ownStart(s) ? 'Je koos zelf een langste rit, dus daar begint je schema.' : `Je schema houdt daar vanaf ${dateNice(from)} rekening mee.`}`);
  }
  // Voor de eerste week: het beginniveau uit je fitheid.
  const first = weeks()[0];
  if (first && start >= cur && !hurt) {
    const train = weeks().slice(0, 4).filter((w) => !w.recovery && !w.mid && !['race', 'taper'].includes(w.phase));
    const load = train.reduce((n, w) => n + generateWeek(w, s, 1).days.flatMap((d) => d.sessions).reduce((m, x) => m + make(x.spec).load, 0), 0) / (train.length || 1);
    const lvl = Math.max(state.level, startLevel(latestWell('ctl')?.value, load));
    if (lvl !== state.level) { state.level = lvl; changed = true; }
  }
  return changed;
}
// Kan je lichaam het hardere blok aan (zie readiness)? Elke keer opnieuw bekeken, geldig vanaf maandag: een lopende
// week blijft staan. En een FTP-test vervalt als een rit van de laatste weken je FTP al bevestigt.
function updateReady() {
  const s = state.settings;
  if (state.demo || otherPlan() || !hasGoal() || !s.planStart || s.example || !data.loadedAt) return false;
  const t = today(); const cur = weekStart(t); const start = weekStart(s.planStart);
  const from = start > cur ? start : addDays(cur, 7);
  const ctl = latestWell('ctl'); const atl = latestWell('atl');
  const r = readiness({ acts: data.acts, today: t, run: runGoal(), pain: (rugOn(t)?.value ?? 0) >= 4,
    tired: worn(data.wellness, t, feltNights()) || !!(ctl && atl && ctl.value - atl.value < -30) });
  const kept = (s.ready || []).filter((x) => x.from < from && x.from >= start);
  const last = kept[kept.length - 1]; const now = (s.ready || []).find((x) => x.from === from);
  const same = (x) => !!x && x.ok === r.ok && (x.why || null) === r.why;
  let changed = false;
  if (now ? !same(now) : !same(last)) {
    s.ready = same(last) ? kept : [...kept, { from, ok: r.ok, why: r.why }].slice(-30);
    changed = true; cache.key = '';
    const w = weekFor(weeks(), from);
    if (w?.phase === 'specifiek' && !!last?.ok !== r.ok && !!now?.ok !== r.ok) log('week', `${readyLine()} Dit geldt vanaf ${dateNice(from)}.`);
  }
  const test = weeks().find((w) => w.start === from && (w.ftpTest || w.ftpTry));
  if (test && !runGoal() && ftpKnown(data.acts, t, ftp())) {
    s.noTest = { ...s.noTest, [from]: true };
    changed = true; cache.key = '';
    log('week', 'Je reed kort geleden al voluit, en dat klopt met je FTP. De FTP-test is dus niet nodig.');
  }
  return changed;
}
const READY_WHY = {
  weken: 'Train je de komende tijd regelmatig door, dan komen er in de laatste weken hardere intervallen bij.',
  blessure: 'Eerst je blessure. Daarna kijken we weer naar hardere intervallen.',
  herstel: 'Je lichaam herstelt nog, dus je intervallen blijven zoals ze zijn. Volgende week kijken we opnieuw.',
  gevoel: 'Je trainingen voelden zwaar, dus je intervallen blijven zoals ze zijn. Volgende week kijken we opnieuw.',
  hart: 'Je hart werkt nu wat harder dan normaal, dus je intervallen blijven zoals ze zijn. Volgende week kijken we opnieuw.',
  lang: 'Je lange ritten maken je nu sterker. Gaan die makkelijker, dan komen er hardere intervallen bij.',
};
// Wat de check zegt, bij Plan. Leeg zolang er niets bekeken is, of als de laatste weken al voorbij zijn.
function readyLine() {
  const r = readyAt(state.settings, {});
  if (!r || otherPlan() || !weeks().some((w) => w.phase === 'specifiek' && w.end >= today())) return '';
  if (r.ok) return 'Je traint regelmatig en je lichaam kan het aan. In de laatste weken voor je doel worden je intervallen daarom korter en harder.';
  return r.why === 'lang' && runGoal() ? READY_WHY.lang.replace('lange ritten', 'lange duurlopen') : READY_WHY[r.why] || '';
}
// Waarom je zware trainingen eruitzien zoals ze eruitzien, bij Plan. Alleen voor wat nog komt.
const LAND_TEXT = {
  berg: ['lange klimblokken', 'is een bergtocht'], heuvel: ['korte, felle klimmetjes', 'heeft veel heuvels'], vlak: ['lang stevig doorrijden', 'is vrij vlak'],
};
function landLine() {
  const s = state.settings; const t = today();
  if (runGoal() || otherPlan() || s.example && !state.demo) return '';
  const out = []; const all = weeks();
  const w = all.find((x) => x.end >= t && x.toMid && ['basis', 'opbouw'].includes(x.phase) && terrain(x.toMidKm, x.toMidHm));
  const goal = w && all.slice(w.idx).find((x) => x.mid)?.midGoal;
  if (goal) out.push(`Op weg naar ${midShort(goal.name)} oefen je ${LAND_TEXT[terrain(goal.km, goal.hm)][0]}.`);
  if (all.some((x) => x.phase === 'specifiek' && x.end >= t)) {
    const land = LAND_TEXT[goalLand(s)];
    // Bij weinig uren zitten er geen korte klimmetjes in: beloof dan alleen de blokken die er wel staan.
    const short = goalLand(s) !== 'heuvel' || all.filter((x) => x.phase === 'specifiek').flatMap((x) => weekPlan(x).days).flatMap((d) => d.sessions).some((x) => (x.spec.fn === 'long' && make(x.spec).blocks.some((b) => b.steps.some((q) => q.p > 70))) || x.spec.form === 'heuvel');
    out.push(land ? `${mainGoal().short} ${land[1]}, dus in de laatste weken oefen je ${short ? land[0] : 'klimblokken'}.` : 'Vul bij je doel de hoogtemeters in, dan lijken je zware trainingen in de laatste weken op je tocht.');
  }
  return out.join(' ');
}
// Je tijd en je vrije dagen, bij Plan.
function timeLine() {
  const s = state.settings; const of = (k) => s.avail[k].reduce((n, m) => n + (Number(m) || 0), 0);
  return `Je hebt ${fmtHours(of(s.kidsMode === 'always' ? 'kids' : 'free'))} per week om te ${runGoal() ? 'trainen' : 'fietsen'}. Dat is het maximum${plusWeeks().length ? `, op ${extraWeeks(plusWeeks().length)} met iets extra na` : ''}${s.kidsMode === 'alternate' ? `, en in een drukke week ${fmtHours(of('kids'))}` : ''}. Je begint met wat nu bij je past.${noGym(s) ? '' : ' Kracht komt erbij.'}${s.holidays ? ' Op feestdagen ben je vrij.' : ''}`;
}
const r15 = (m) => Math.round((m || 0) / 15) * 15; const r5 = (m) => Math.round((m || 0) / 5) * 5;
// Waar je begint, bij Plan. Leeg als er niets bekend is.
function fitLine() {
  const f = fitAt(state.settings, {}); const min = runGoal() ? f?.run : f?.ride; // net terug na een pauze zegt je gemiddelde per week weinig
  if (!min) return '';
  const s = state.settings; const run = runGoal(); const sport = !run && s.grow && f.sport;
  const per = r5(run ? f.runWeek : sport || f.week); const best = r5(run ? f.runBest || f.run / 0.85 : f.rideBest || f.long || f.ride / 0.85);
  const x = run || !s.grow ? null : reach(s, today()); const room = !x || x.best > best + 10;
  const backs = weeks().filter((w) => w.back && w.end >= today()); const at0 = backs.findIndex((w) => daysBetween(today(), w.start) <= 21);
  const rest = at0 < 0 ? null : backs.filter((w, i) => i >= at0 && w.idx - backs[at0].idx <= i - at0 + 1).pop(); // net terug na een pauze: tot de laatste rustige week, ook als er een herstelweek tussen zit
  const can = `${ranLine() ? `${ranLine()} ` : ''}Je langste ${run ? 'loop' : 'rit'} van de laatste weken duurde ${fmtHours(best)}${per && !rest ? `, en je ${run ? 'loopt' : sport ? 'sport' : 'traint'} nu zo'n ${fmtHours(per)} per week` : ''}. ${!run && s.grow && ownStart(s) ? `Je koos zelf ${NOW_MINS.some(([m]) => m === s.rideNow) ? `${NOW_MINS.find(([m]) => m === s.rideNow)[1].toLowerCase()} uur` : fmtHours(s.rideNow)} als langste rit, dus daar begint je schema.` : rest ? `Je komt terug na een pauze: tot en met ${dateNice(rest.end)} is alles rustig, en daarna bouw je verder.` : f.from > today() ? `Vanaf ${dateNice(f.from)} bouwt je schema daarop verder.` : 'Daar begint je schema.'}`;
  return goalReady(s, {}) ? `${can} Dat is genoeg voor je doel. Je lange training blijft daarom binnen je tijd, en je intervallen zijn een stap zwaarder.`
    : room ? `${can} Voor je doel is meer nodig, dus je lange ${run ? 'loop' : 'rit'} wordt stap voor stap langer.` : `${can} Binnen je uren past een lange rit van ${fmtHours(x.best)}. Heb je in het weekend meer tijd, dan kan hij verder groeien.`;
}

// ================================================================ kalender bijwerken

const MARK = '#kbm';
const EXT_MARK = '#kbm-rouvy'; // geruild voor een rit uit ROUVY: zonder blokken in de kalender
const isMine = (e) => {
  const ext = e.external_id || '';
  if (ext.startsWith('kbm-log')) return false;
  return ext.startsWith('kbm-') || ((e.description || '').includes(MARK) && !(e.description || '').includes('#kbm-log'));
};

// Kracht en een rit uit ROUVY houden hun eigen naam: die moet je kunnen terugvinden. De echte naam staat er voor de widget bij.
const plainTitle = (sess) => ['Ride', 'Run'].includes(sess.sport) && !sess.ext;
// De coachregel en het statuslabel zijn voor de widget: zo ziet hij dat de coach iets aanpaste, en waarom.
function eventBody(date, sess) {
  const why = sess.changed ? state.overrides[date]?.why : sess.plus ? (sess.plus < sess.minutes ? `Deze ${sess.sport === 'Run' ? 'loop' : 'rit'} is ${sess.plus} min langer dan in je uren past. Overslaan mag.` : `Een ${sess.sport === 'Run' ? 'loop' : 'rit'} extra. Overslaan mag.`) : sess.adj ? `Op basis van je laatste activiteiten iets ${sess.adj}.` : '';
  const st = sess.changed ? ' #kbm-st:aangepast' : sess.plus ? ' #kbm-st:extra' : sess.adj ? ` #kbm-st:${sess.adj}` : '';
  const plain = state.settings.runSimple && sess.simple ? sess.simple : sess.text;
  return {
    category: 'WORKOUT',
    start_date_local: `${date}T00:00:00`,
    type: sess.sport,
    name: plainTitle(sess) ? calName(sess.sport, sess.minutes, hasGold() ? sess.name : '') : sess.name,
    description: `${(['mywhoosh', 'rouvy'].includes(state.settings.trainerApp) && sess.indoor) || headUnit() === 'wahoo' ? stepRamps(plain) : plain}${why ? `\n\nCoach: ${why}` : ''}\n\n${MARK}${st}${sess.ext ? ` ${EXT_MARK}` : ''}${plainTitle(sess) ? `\n#kbm-naam:${sess.name}` : ''}`,
    moving_time: sess.minutes * 60,
    external_id: `kbm-${date}-${sess.slot}`,
    // ROUVY haalt alleen trainingen op die als binnen zijn aangevinkt.
    ...((state.settings.trainerApp === 'rouvy' || state.settings.rouvyToo) && sess.sport === 'Ride' ? { indoor: !!sess.indoor } : {}),
    ...(sess.ext ? { icu_training_load: sess.load } : {}),
  };
}

async function syncRange(from, days) {
  rideCtx();
  if (!api) throw new Error('Geen koppeling met intervals.icu. Log in bij Instellen.');
  const start = !otherPlan() && from < state.settings.planStart ? state.settings.planStart : from;
  const end = addDays(start, (otherPlan() ? 60 : days) - 1);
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
    let ex = byExt.get(ext);
    // Geruild voor ROUVY, of juist terug: opnieuw aanmaken, zodat er geen blokken of belasting van de vorige achterblijven.
    const swapped = (x) => (x.description || '').includes(EXT_MARK);
    const real = (x) => (x.description || '').match(/^#kbm-naam:(.+)$/m)?.[1].trim(); // de titel is vaak gelijk, de training niet
    if (ex && swapped(ex) !== swapped(body)) { await api.deleteEvent(ex.id); byExt.delete(ext); delete state.sync[ext]; ex = null; }
    if (ex) {
      byExt.delete(ext);
      // Ook naar de kalender zelf kijken: een ander apparaat kan er iets anders in gezet hebben.
      if (state.sync[ext]?.fp === fp && ex.name === body.name && ex.type === body.type && real(ex) === real(body)) continue;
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
// Staat de kalender uit, dan schrijft Bergop er ook na een wijziging niets in. Bij Week kun je hem dan zelf bijwerken.
const calOn = () => !!api && state.settings.autoSync !== false;
async function change(date, ov, logText, { noteTitle = 'Coach: plan aangepast' } = {}) {
  // De reden gaat mee de kalender in (regel "Coach: ..."), zodat ook de widget hem kan tonen.
  const why = logText.length > 140 ? `${logText.slice(0, 137)}…` : logText;
  // Verander je je training nadat je vandaag al iets deed, dan vinkt dat de nieuwe training niet meteen af.
  const old = ov.ride && date === today() ? rideOf(dayPlan(date)) : null;
  if (old && !rideDone(date, old.spec)) setRole((actsBy[date] || []).filter((a) => isRunAct(a) || isRideAct(a)), 'extra');
  const { frozen, tick, was, ...had } = state.overrides[date] || {};
  state.overrides[date] = { ...had, ...ov, why };
  dropTick(date, ['ride', 'gym'].filter((x) => x in ov));
  save();
  log('aanpassing', logText, date);
  render();
  if (api && !calOn() && date >= today()) toast('Aangepast in je schema');
  if (!calOn() || date < today()) return;
  try {
    await syncRange(date, 1);
    await noteToCalendar(date, noteTitle, logText);
    toast('Aangepast en in je kalender gezet');
  } catch (e) {
    toast(`Aangepast in de app, maar de kalender lukte niet: ${e.message}`, true);
  }
}

// ================================================================ interface

let tab = 'vandaag'; let shownTab = null; let firstTab = null; let here = history.state; // here: waar je nu bent in de geschiedenis van de browser
let viewWeek = null;
let openDay = null;

const $main = document.getElementById('main');
const $nav = document.getElementById('nav');
document.querySelector('.skip')?.addEventListener('click', () => ($nav.querySelector('button.on') || $nav.querySelector('button')).focus());

addEventListener('click', () => { for (const x of document.querySelectorAll('.toast')) if (Date.now() - x.dataset.at > 400) x.remove(); }, true); // na een volgende tik klopt hij vaak niet meer
function toast(text, bad = false) {
  // In de demo gaat er niets naar je echte kalender: zeg dat dan ook.
  if (state.demo) text = text.replace(/(, ook in je kalender| en in je kalender gezet)/, ' (demo: je echte kalender blijft zoals hij is)');
  // role=status/alert: een schermlezer leest de melding voor.
  const el = h('div', { class: `toast${bad ? ' bad' : ''}`, role: bad ? 'alert' : 'status', 'data-at': Date.now() }, text);
  for (const x of document.querySelectorAll('.toast')) if (x.textContent === text) x.remove(); // niet stapelen
  (document.querySelector('dialog[open]') || document.body).append(el); // achter een open venster zou je hem niet zien
  setTimeout(() => el.remove(), bad ? 6000 : 3000);
}

// Opnieuw tekenen zonder dat je je plek kwijtraakt: alleen bij een ander tabblad naar boven.
// Het veld waar je op stond krijgt de focus terug (zelfde volgorde = zelfde veld).
const FOCUSABLE = 'input, select, textarea, button, a[href], summary, [role="slider"]';
let renderedTab = null; // het tabblad (en bij Instellen het onderwerp) dat er nu staat
const touch = () => matchMedia('(pointer: coarse)').matches;
const HEAD_TAGS = 'h1, h2, h3';
const focusHead = (x) => { if (x) { x.tabIndex = -1; x.focus({ preventScroll: true }); } };
// Zelfde knop: zelfde soort en zelfde naam. Op volgnummer alleen kom je op een andere knop uit zodra er een bij komt of verdwijnt.
const nameOf = (x) => `${x.tagName} ${x.getAttribute('aria-label') || x.labels?.[0]?.textContent || x.textContent}`.slice(0, 120);
function keepPlace(root, build, same = true) {
  const all = [...root.querySelectorAll(FOCUSABLE)];
  const idx = all.indexOf(document.activeElement);
  const open = [...root.querySelectorAll('details')].map((d) => d.open);
  const was = document.activeElement; const onHead = root.contains(was) && /^H[1-3]$/.test(was.tagName) ? was.textContent : null; // stond je op een kop, dan blijf je daar
  const names = idx >= 0 ? all.map(nameOf) : []; const name = names[idx] || ''; const above = idx >= 0 ? [...root.querySelectorAll(HEAD_TAGS)].filter((x) => x.compareDocumentPosition(was) & Node.DOCUMENT_POSITION_FOLLOWING).pop()?.textContent : '';
  build();
  if (!same) return;
  const heads = [...root.querySelectorAll(HEAD_TAGS)]; const top = onHead && heads.find((x) => x.textContent === onHead); focusHead(top);
  [...root.querySelectorAll('details')].forEach((d, i) => { if (open[i]) d.open = true; });
  if (idx < 0) return;
  const now = [...root.querySelectorAll(FOCUSABLE)]; const twin = now.map((x, i) => [x, Math.abs(i - idx)]).filter(([x]) => nameOf(x) === name).sort((a, b) => a[1] - b[1])[0]?.[0];
  // Heet hij nu anders (Aan wordt Uit, Bekijk wordt Verberg) op dezelfde plek, dan is het dezelfde. Is hij weg, dan de kop erboven.
  const next = now[idx]; const renamed = next?.tagName === was.tagName && (was.matches('input, select, textarea') || (!names.includes(nameOf(next)) && (!idx || nameOf(now[idx - 1]) === names[idx - 1])));
  if (twin?.disabled) return focusHead(heads[0]); // de eerste of laatste week: verder kan niet, dus naar de titel
  const el = twin || (renamed ? next : null);
  const day = !el && root.querySelector('.day-h[aria-expanded=true]'); if (day) return day.focus({ preventScroll: true }); // in Week: de dag die openstaat
  if (!el) return focusHead(heads.find((x) => x.textContent === above) || heads[0]);
  // Op een iPhone klapt een keuzelijst open zodra hij de focus krijgt. Daar dus niet doen.
  if (el && !(el.tagName === 'SELECT' && touch())) el.focus({ preventScroll: true });
}

// Staat de tekst op je telefoon veel groter, dan komen groet en datum onder het logo en groeien ze mee.
function bigText() {
  const w = (adj) => { const el = h('span', { 'aria-hidden': 'true' }, 'mmmmmmmm'); el.style.cssText = `position:absolute;visibility:hidden;font:16px sans-serif;${adj ? '-webkit-text-size-adjust:100%;text-size-adjust:100%' : ''}`; document.body.append(el); const n = el.offsetWidth; el.remove(); return n; };
  document.body.classList.toggle('big-text', w(false) > w(true) * 1.25);
}
function render() {
  bigText();
  ownGym();
  asDrawn = JSON.stringify(state.settings);
  rideCtx();
  if (otherPlan() && tab === 'plan') tab = 'vandaag';
  $nav.querySelector('[data-tab=plan]').hidden = otherPlan(); // er is geen eigen schema om te tonen
  // De lange titel uit index.html is voor Google en wie de site voor het eerst ziet;
  // wie een eigen plan heeft, ziet gewoon "Bergop" in het tabblad.
  if (hasLink() || (state.wizardDone && hasGoal() && !state.settings.example)) document.title = 'Bergop';
  // Elk scherm staat in de geschiedenis van de browser: met "terug" ga je naar het vorige scherm, en niet uit Bergop.
  firstTab ||= shownTab = tab; if (shownTab !== tab) { shownTab = tab; pushHere({ tab }); }
  $main.dataset.tab = tab; if (!$nav.querySelector('.brand')) $nav.prepend(wordmark({ under: true })); // zichtbaar in de laptopindeling
  for (const b of $nav.querySelectorAll('button')) {
    b.classList.toggle('on', b.dataset.tab === tab);
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  const at = tab === 'instellingen' ? `${tab}/${setPage || ''}` : tab;
  const same = renderedTab === at;
  const y = window.scrollY; const inside = $main.contains(document.activeElement);
  keepPlace($main, () => $main.replaceChildren(...[banner(), (tab === 'instellingen' || (hasGoal() && (!state.setup || state.demo)) ? VIEWS[tab]() : state.setup && hasGoal() ? notDone() : noGoal())].flat().filter(Boolean)), same);
  if (!$main.querySelector('h1')) $main.prepend(h('h1', { class: 'sr' }, $nav.querySelector(`[data-tab=${tab}]`)?.textContent.trim() || 'Bergop'));
  fitHero(); if (tab === 'vandaag') onceHint($main);
  window.scrollTo(0, same ? y : 0);
  renderedTab = at;
  roving($main);
  // Bracht een knop je naar een ander scherm, dan begin je daar: bij de dag die openstaat, en anders bovenaan.
  if (!same && inside && document.activeElement === document.body) { const day = $main.querySelector('.day-h[aria-expanded=true]'); if (day) day.focus({ preventScroll: true }); else focusHead($main.querySelector(HEAD_TAGS)); }
  if (wiz) renderWizard(); // de wizard toont dezelfde instellingen: houd hem bij
}

// Keuzeknoppen (role=radiogroup): één tabstop per groep, pijltjes om te kiezen.
function roving(root) {
  for (const g of root.querySelectorAll('[role="radiogroup"]')) {
    const btns = [...g.querySelectorAll('[role="radio"], button')];
    const on = btns.find((b) => b.getAttribute('aria-checked') === 'true') || btns[0];
    for (const b of btns) b.tabIndex = b === on ? 0 : -1;
  }
}
document.addEventListener('keydown', (e) => {
  const g = e.target.closest?.('[role="radiogroup"]');
  if (!g || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
  const btns = [...g.querySelectorAll('[role="radio"], button')];
  const i = btns.indexOf(e.target.closest('button'));
  if (i < 0) return;
  e.preventDefault();
  const next = btns[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length];
  if (g.closest('.slept')) { next.focus(); return; } // hier sluit een keuze de vraag: eerst kijken, dan kiezen met enter of spatie
  next.click();
  // Na het opnieuw tekenen staat de focus op dezelfde plek; zet hem op de gekozen knop.
  const again = [...(document.activeElement?.closest('[role="radiogroup"]') || g).querySelectorAll('[role="radio"], button')];
  (again[btns.indexOf(next)] || next).focus();
});

// Technische fouten in gewone taal, met wat je eraan kunt doen.
function errorText(msg = '') {
  if (/\b40[13]\b/.test(msg)) return 'intervals.icu geeft de app geen toegang meer. Log opnieuw in.';
  if (/\b404\b/.test(msg)) return 'intervals.icu vindt je account niet. Log opnieuw in.';
  if (/\b429\b/.test(msg)) return 'intervals.icu krijgt even te veel verzoeken. Probeer het over een minuut opnieuw.';
  if (/\b5\d\d\b/.test(msg)) return 'intervals.icu heeft even een storing. Je plan staat er nog; probeer het later opnieuw.';
  if (/fetch|network|Load failed|NetworkError/i.test(msg)) return 'Geen verbinding met intervals.icu. Controleer je internet; je plan staat er nog.';
  return `Ophalen bij intervals.icu lukte niet (${msg}).`;
}

// Uit de demo. Kwam je via het voorbeeld (de landingspagina): alles terug naar af en
// opnieuw naar het begin, waar je je eigen berg kiest. Had je al een eigen doel: alleen de demo uit.
// Alles van het voorbeeld weg (doel, aanpassingen, logboek); de koppeling blijft. Daarna haalt
// pullState je eigen plan op uit intervals.icu, als dat er is.
// De verzonnen ritten van de demo tellen nooit mee voor je eigen plan.
function dropDemoData() {
  data = { athlete: null, wellness: [], acts: [], events: [], loadedAt: null, error: null, loading: false };
  actsBy = {}; wellBy = {};
}
function dropExample() {
  dropDemoData();
  const { apiToken, athleteName, athleteIcu } = state;
  state = { ...freshState(), apiToken, athleteName, athleteIcu };
  store(); cache.key = '';
}

// Terug naar de landingspagina, zonder nog een keer het openingsscherm.
function toLanding() {
  try { sessionStorage.removeItem('bergop.landed'); } catch { /* privémodus */ }
  splashSeen(true); leaving = true;
  location.href = location.pathname;
}

// Dit apparaat vergeet alles: inlog, plan en instellingen. Daarna sta je weer op de landingspagina.
function clearDevice() {
  signedOut = true;
  clearTimeout(pushTimer);
  try {
    localStorage.removeItem(STORE);
    for (const k of ['bergop.landed', 'kbm.wizStep']) sessionStorage.removeItem(k);
  } catch { /* privémodus */ }
}
function forgetDevice() { clearDevice(); toLanding(); }

// De inlogpoort: hoogstens één keer per uur vragen of dit account nog mag. Is de poort er even niet,
// dan verandert er niets en probeert de app het na een minuut opnieuw, zodat je toch op de lijst komt.
let gateAt = 0;
async function checkGate() {
  const id = data.athlete?.id || state.athleteIcu;
  if (!gateUrl() || state.demo || !hasLink() || !id || Date.now() - gateAt < 3600e3) return;
  gateAt = Date.now();
  let gold; let place = 1; const says = await askGate(id, data.athlete?.name || state.athleteName || '', { onGold: (since, at) => { gold = since; place = at; } });
  if (says === 'down') gateAt = Date.now() - 3540e3; // niet aangemeld: over een minuut mag het weer
  if (gold !== undefined && !signedOut && (gold !== (state.gold || null) || (gold && place !== (state.goldAt || 1)))) takeGold(gold, place);
  if (!['blocked', 'wis'].includes(says) || signedOut) return;
  if (says === 'wis') { await emptyAccount(state.apiToken); return; }
  if (pushTimer) { clearTimeout(pushTimer); await pushState(); } // je plan blijft in je eigen account
  const real = new IntervalsApi(state.apiToken);
  clearDevice();
  await real.disconnect().catch(() => {});
  noAccess('Je bent uitgelogd. Je plan en je trainingen staan nog in je eigen intervals.icu-account.');
}
const hasGold = () => !!state.gold && !state.demo;
// Goud gekregen of kwijt: je schema en je kalender gaan mee. De datum komt van de poort, dus op al je apparaten gelijk.
function takeGold(since, place) {
  if (since) { state.gold = since; state.goldAt = place; } else { delete state.gold; delete state.goldAt; }
  store(); if (!data.loadedAt || state.setup || wiz) return; // het laden zelf zet straks alles klaar
  render(); lastAutoSync = 0; autoSync();
}
// Alles van de app gaat van het scherm. Loopt het openingsscherm nog, dan blijft dat er rustig overheen staan.
function onlyThis(...kids) { document.body.replaceChildren(...[document.getElementById('splash'), h('main', { class: 'no-access' }, ...kids)].filter(Boolean)); }
function noAccess(text) {
  onlyThis(h('h1', {}, 'Geen toegang'), h('p', { role: 'alert' }, LOGIN_FAIL.blocked), h('p', { class: 'muted' }, text),
    h('button', { class: 'btn', onclick: toLanding }, 'Naar het begin'));
}
// Geblokkeerd met "wis" in de lijst van de poort: haal het plan en de geplande trainingen uit het intervals.icu-account,
// maak dit apparaat leeg en trek de toegang in. Lukt dat niet helemaal, dan blijft "wis" staan en gebeurt het de volgende keer.
async function emptyAccount(token) {
  signedOut = true; loggingIn = true; clearTimeout(pushTimer); api = null; // niets schrijft meer iets terug, en geen herladen halverwege
  onlyThis(h('p', { class: 'muted', role: 'status' }, 'Een moment…'));
  for (let i = 0; syncBusy && i < 100; i++) await new Promise((r) => { setTimeout(r, 100); });
  try { if (!cloudOff()) await wipeCloud(token); } catch {
    noAccess('Je plan van Bergop uit je intervals.icu-account halen lukte nu niet helemaal. Dat gebeurt als je Bergop nog een keer opent.');
    return;
  }
  await tellWiped(token);
  clearDevice();
  await new IntervalsApi(token).disconnect().catch(() => {});
  noAccess('Je plan en de geplande trainingen van Bergop zijn uit je intervals.icu-account gehaald. Je ritten en andere gegevens staan er nog.');
}

// Uitloggen: je plan blijft in je intervals.icu-account en komt terug als je weer inlogt.
async function logout() {
  if (pushTimer) { clearTimeout(pushTimer); await pushState(); } // laatste wijziging eerst bewaren
  forgetDevice();
}

// Haalt weg wat Bergop in je intervals.icu-account heeft gezet: de geplande trainingen vanaf
// vandaag en je plan. Er blijft één notitie met het moment van wissen, voor je andere apparaten.
async function wipeCloud(token = state.apiToken) {
  clearTimeout(pushTimer);
  await pushing; // anders zet een bewaaractie die nog loopt het oude plan terug
  const real = new IntervalsApi(token);
  const drop = async (e) => { try { await real.deleteEvent(e.id); } catch (err) { if (err.status !== 404) throw err; } };
  const t = localToday();
  for (const e of ((await real.events(t, addDays(t, 400))) || []).filter(isMine)) await drop(e);
  const [keep, ...rest] = ((await real.events(CLOUD_DATE, CLOUD_DATE)) || []).filter(isStateNote);
  const wipedAt = Date.now();
  const mark = {
    category: 'NOTE', start_date_local: `${CLOUD_DATE}T00:00:00`, external_id: CLOUD_EXT, name: 'Bergop: gewist',
    description: `Je plan in Bergop is gewist. Deze notitie laat dat aan je andere apparaten weten.\n\n${JSON.stringify({ wipedAt })}`,
  };
  const made = keep ? await real.updateEvent(keep.id, mark) : await real.createEvent(mark);
  for (const e of rest) await drop(e);
  return { wipedAt, cloudId: keep?.id || made?.id || null };
}

// Alles wissen: ook van de lijst bij de inlogpoort. Lukt het in intervals.icu niet, dan blijft ook hier alles staan.
// Geeft false als je er zelf van afziet.
async function wipeAll() {
  if (hasLink() && gateUrl()) {
    gateAt = Date.now(); // de app meldt je onderweg niet opnieuw aan
    if (!await leaveGate(state.apiToken) && !confirm('Je van de gebruikerslijst halen lukte nu niet. Toch alles wissen? Je gaat dan vanzelf van de lijst als je Bergop een jaar niet gebruikt.')) return false;
  }
  if (hasLink() && !cloudOff()) {
    api = null; // een kalendersynchronisatie die nog loopt, zet niets meer terug
    await wipeCloud();
  }
  forgetDevice();
  return true;
}

// Na het inloggen staat er al een plan in je account. Geeft true als je daarmee verdergaat, en
// false als je een nieuw plan maakt; het oude is dan gewist.
function askFoundPlan(remote) {
  const s = remote.settings;
  return new Promise((done) => {
    const msg = h('p', { class: 'link-msg bad', role: 'alert', hidden: true });
    const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'found-t' });
    const close = (v) => { d.close(); d.remove(); done(v); };
    const fresh = h('button', { class: 'btn', onclick: async () => {
      msg.hidden = true; fresh.disabled = true; keep.disabled = true; fresh.textContent = 'Oude plan wissen…';
      try {
        const { wipedAt, cloudId } = await wipeCloud();
        Object.assign(state, { wipedAt, cloudId, cloudSeen: true, sync: {} });
        save(); close(false);
      } catch (err) {
        fresh.disabled = false; keep.disabled = false; fresh.textContent = 'Nieuw plan maken';
        msg.textContent = `Het oude plan wissen lukte niet. ${errorText(err.message)}`; msg.hidden = false;
      }
    } }, 'Nieuw plan maken');
    const keep = h('button', { class: 'btn primary', onclick: () => close(true) }, 'Verder met dit plan');
    d.append(h('h2', { id: 'found-t' }, 'Je hebt al een plan'),
      h('p', {}, `In je intervals.icu-account staat een plan voor ${s.eventName || s.eventShort || 'je doel'} op ${dateFull(s.eventDate)} ${s.eventDate.slice(0, 4)}.`),
      h('p', { class: 'muted small' }, 'Maak je een nieuw plan, dan wist de app het oude: je instellingen, check-ins en de geplande trainingen van Bergop vanaf vandaag. Je activiteiten blijven staan. Dit kan niet ongedaan worden gemaakt.'),
      msg, h('div', { class: 'stack' }, keep, fresh));
    d.addEventListener('cancel', (e) => e.preventDefault()); // eerst kiezen
    document.body.append(d); modal(d);
  });
}

// Uitgelogd of gewist in een ander tabblad: dit tabblad mag de oude stand niet terugschrijven.
addEventListener('storage', (e) => {
  if (signedOut || (e.key !== STORE && e.key !== null) || localStorage.getItem(STORE)) return;
  signedOut = true; clearTimeout(pushTimer); toLanding();
});

function stopDemo() {
  if (state.settings.example || !hasGoal()) {
    const s = state.settings; const ev = state.demoPick && EVENTS.find((x) => x.name === s.eventName); const r = ev?.routes.find((x) => x.km === Number(s.eventKm)) || ev?.routes[0];
    dropExample();
    if (!hasLink()) { if (ev) startFromLanding(ev, r); else toLanding(); return; } // je doel van de voorpagina gaat mee naar de wizard
    tab = 'vandaag'; openWizard(); loadData(); return; // je eigen plan gevonden: de wizard gaat vanzelf dicht
  }
  state.demo = false; dropDemoData(); save(); cache.key = ''; tab = 'vandaag'; render(); loadData();
}

// Zie je een bewaarde kopie in plaats van de nieuwste versie, dan staat dat bovenaan.
let versionState = 'ok';
async function lookVersion() {
  let v = await checkVersion();
  // Een nieuwe versie haalt de app meestal zelf op en dan herlaadt hij: pas melden als dat uitblijft.
  if (v === 'nieuw') { await new Promise((r) => setTimeout(r, 12000)); v = await checkVersion(); }
  // Al bijgewerkt en herladen, en toch nog de oude: dan helpt alleen sluiten en opnieuw openen.
  try { if (v === 'nieuw' && sessionStorage.getItem('bergop.updated') === VERSION && !(await caches.keys()).includes(`kbm-${VERSION}`)) v = 'klaar'; } catch { /* privémodus */ }
  if (v === versionState) return;
  versionState = v;
  showVersionNote(); render();
}
// Haalt de nieuwe versie op en herlaadt pas als die binnen is: verversen alleen toont anders de bewaarde versie.
async function updateNow(ev) {
  const btn = ev?.currentTarget;
  if (btn) { btn.disabled = true; btn.textContent = 'Bezig…'; }
  let ready = !('serviceWorker' in navigator);
  try {
    const before = await caches.keys();
    const reg = await navigator.serviceWorker.getRegistration();
    await reg?.update();
    const sw = reg?.installing || reg?.waiting;
    if (sw) {
      await new Promise((done) => {
        const look = () => { if (['activated', 'redundant'].includes(sw.state)) done(); };
        sw.addEventListener('statechange', look); look(); setTimeout(done, 20000);
      });
    }
    // Gelukt als er een andere bewaarde versie staat, of als er niets bewaard was.
    // Is hij na twintig seconden nog bezig, dan zou herladen de oude versie geven.
    const now = (await caches.keys()).filter((k) => k.startsWith('kbm-'));
    if (!sw || ['activated', 'redundant'].includes(sw.state)) ready ||= !now.length || now.some((k) => !before.includes(k)) || !now.includes(`kbm-${VERSION}`);
  } catch { /* geen verbinding of nog niet alles binnen */ }
  if (!ready) {
    // Vlak na een publicatie staan nog niet alle bestanden klaar; herladen geeft dan de oude versie.
    if (btn) { btn.disabled = false; btn.textContent = 'Bijwerken'; }
    toast('De nieuwe versie staat nog niet helemaal klaar. Probeer het over tien minuten opnieuw.', true);
    return;
  }
  try { sessionStorage.setItem('bergop.updated', VERSION); } catch { /* privémodus */ }
  leaving = true;
  location.reload();
}
function showVersionNote() {
  const el = document.getElementById('l-version');
  if (!el) return;
  document.getElementById('l-vnr').textContent = versionLabel(versionState);
  el.replaceChildren(VERSION_NOTE[versionState] || '', versionState === 'nieuw' ? h('button', { class: 'linkbtn', onclick: updateNow }, 'Bijwerken') : '');
  el.hidden = !VERSION_NOTE[versionState];
}

const KEY_GONE = 'Koppelen met een sleutel kan niet meer. Log één keer in met intervals.icu, dan gaat je plan verder waar je was.';
function banner() {
  const items = [];
  if (versionState === 'nieuw') {
    items.push(h('div', { class: 'banner demo-bar', role: 'status' }, h('p', {}, VERSION_NOTE.nieuw),
      h('button', { class: 'btn', onclick: updateNow }, 'Bijwerken')));
  } else if (VERSION_NOTE[versionState]) items.push(h('p', { class: 'banner', role: 'status' }, VERSION_NOTE[versionState]));
  if (state.demo) {
    items.push(h('div', { class: 'banner demo demo-bar' },
      h('p', {}, `Demo met verzonnen ritten. Het is ${dayLong(state.demoToday)} ${dateNice(state.demoToday)}.`),
      h('div', { class: 'row wrap' },
        !otherPlan() && tab === 'vandaag' ? h('button', { class: 'btn', 'aria-pressed': String(!!demoMem.badDay), onclick: () => { demoMem.badDay = !demoMem.badDay; render(); jumpTo('.hero'); } }, demoMem.badDay ? 'Toon een goede dag' : 'Toon een slechte dag') : null,
        h('button', { class: `btn${['vandaag', 'instellingen'].includes(tab) ? '' : ' primary'}`, onclick: stopDemo }, 'Start je eigen plan')))); // op Vandaag is de gele knop die van je training
  } else if (state.settings.example && hasGoal()) items.push(h('p', { class: 'banner demo' }, 'Je kijkt naar een voorbeelddoel. Kies je eigen tocht bij Instellen, onder Doel.'));
  if (data.loading && !(tab === 'vandaag' && data.loadedAt)) items.push(h('p', { class: 'banner', role: 'status' }, 'Gegevens ophalen…')); // ververs je op Vandaag, dan draait het rondje al
  if (data.error) items.push(h('div', { class: 'banner bad' }, h('p', { role: 'alert' }, errorText(data.error)),
    /\b40[134]\b/.test(data.error) ? h('button', { type: 'button', class: 'btn', onclick: login }, 'Opnieuw inloggen')
      : h('button', { type: 'button', class: 'btn', disabled: data.loading, onclick: () => loadData() }, data.loading ? 'Bezig met ophalen' : 'Probeer opnieuw')));
  if (!state.demo && state.keyGone) {
    if (setPage !== 'link' || tab !== 'instellingen') {
      items.push(h('div', { class: 'banner demo-bar', role: 'status' }, h('p', {}, KEY_GONE),
        h('button', { class: 'btn primary', onclick: login }, 'Inloggen')));
    }
  }
  return items;
}

// Nog geen doel: dan is er geen plan. Kies je tocht, of kijk eerst rond met een voorbeeld.
// Het plan verschijnt pas als je de wizard met "Naar mijn plan" afrondt. Tot dan blijven je keuzes bewaard
// (state.setup = { step }) en gaat er niets naar je kalender of je account.
function notDone() {
  const all = weeks();
  return card('Maak je plan af', all.length ? h('div', { class: 'plan-mtn' }, mountain(today(), all, false, true).svg) : null,
    h('p', {}, `Je keuzes zijn bewaard, ook je doel: ${state.settings.eventName || 'je eigen doel'}. Loop de laatste stappen door en tik op "Naar mijn plan", dan staat het hier.`),
    h('button', { class: 'btn primary', onclick: openWizard }, 'Maak je plan af'));
}
function noGoal() {
  return card('Kies eerst je doel',
    h('p', {}, 'Je schema rekent terug vanaf je tocht of loop. Kies je doel, dan staat je plan klaar.'),
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn primary', onclick: () => startSetup(0) }, 'Doel kiezen'),
      h('button', { class: 'btn', onclick: () => useExample() }, 'Bekijk een voorbeeld')));
}

function card(title, ...kids) {
  return h('section', { class: 'sec' }, title ? h('h2', {}, title) : null, ...kids);
}

function chip(text, cls = '') { return h('span', { class: `chip ${cls}` }, text); }

// Kracht telt als er een training binnenkomt (Garmin, via intervals.icu). Komt die niet, dan vink je hem zelf af.
// Komt hij later alsnog, dan telt alleen die training, dus nooit dubbel.
const byHand = (date) => !!state.ticked?.[date] && !(actsBy[date] || []).some(isGymAct);
const handRide = (date) => !!state.tickedRide?.[date] && !(actsBy[date] || []).some((a) => isTrainRide(a) || isRunAct(a));
// Kwam er een rit via Strava binnen, dan is er wel iets gedaan, maar Bergop weet niet wat. Dan vragen, en niet zeggen dat je training gemist is.
const strayOn = (date) => { const acts = actsBy[date] || []; return otherPlan() || handRide(date) || acts.some((a) => !isHiddenAct(a) && (isTrainRide(a) || isRunAct(a))) ? null : acts.find(isHiddenAct) || null; };
const extName = (a) => `${isRunAct(a) ? 'Loop' : !a.type && (runGoal() || runsOn((a.start_date_local || '').slice(0, 10))) ? 'Training' : 'Rit'} via extern`;
const runsOn = (date) => { const x = date ? rideOf(dayPlan(date)) : null; return !!x && (isRunFn(x.spec.fn) || (x.spec.fn === 'event' && materialize(dayPlan(date)).some((y) => y.kind === 'event' && y.sport === 'Run'))); };
const extCame = (a) => `Er kwam een ${/^Rit/.test(extName(a)) ? 'rit' : 'training'} binnen die Bergop niet mag lezen.`;
const didGoal = () => { const d = state.settings.eventDate; const x = dayPlan(d)?.sessions.find((y) => y.spec.fn === 'event' && !y.spec.mid); return !!x && rideDone(d, x.spec); };
const goalWord = (run) => (run ? 'loop' : 'tocht');
const strayText = (n) => `${n === 1 ? '1 training via extern telt' : `${n} trainingen via extern tellen`} hier niet mee.`;
const handSess = (day) => {
  const own = materialize(day).filter((x) => (x.slot === 'gym' ? byHand(day.date) : handRide(day.date)));
  return own.length ? { minutes: own.reduce((n, x) => n + x.minutes, 0), load: own.reduce((n, x) => n + x.load, 0) } : null;
};
function setTick(date, slot, on) {
  const key = slot === 'gym' ? 'ticked' : 'tickedRide';
  state[key] = { ...state[key] }; if (on) state[key][date] = true; else delete state[key][date]; if (on && tab === 'week') weekTick = Date.now();
  // Wat je afvinkte, ligt vast: een drukke week of andere uren veranderen het niet meer.
  const day = dayPlan(date); const ov = state.overrides[date];
  if (on && day && !ov?.frozen && !(slot === 'ride' && rideOf(day)?.spec.fn === 'event')) { const of = (s) => day.sessions.find((x) => x.slot === s)?.spec || null; state.overrides[date] = { ...ov, ride: of('ride'), gym: of('gym'), frozen: true, tick: true, ...(ov ? { was: ov } : {}) }; }
  else if (!on && (ov?.tick || ((ov?.ride?.extra || ov?.gym?.extra) && date < today())) && !state.ticked?.[date] && !state.tickedRide?.[date]) {
    if (ov.was && !((ov.was.ride?.extra || ov.was.gym?.extra) && date < today())) state.overrides[date] = ov.was; else delete state.overrides[date]; // weer zoals voor het vinkje
  }
  cache.key = ''; redoReviews(date);
  if (slot !== 'gym' && data.loadedAt && !data.error) { const was = JSON.stringify(state.settings); if (updateFit()) keepPast(was, false); } // wat je afvinkt, telt mee voor je volgende lange training
  save(); render();
}
// Vink je iets af in een week die al beoordeeld is, dan kijkt de coach opnieuw naar die week en wat erna kwam.
function redoReviews(date) {
  const ws = weekStart(date); if (state.demo || otherPlan() || !data.loadedAt || data.error || !state.reviewed[ws] || state.reviewed[ws].skipped) return;
  for (const k of Object.keys(state.reviewed)) if (k >= ws && !state.reviewed[k].skipped) { const w = weeks().find((x) => x.start === k); delete state.reviewed[k]; if (w) state.log = state.log.filter((x) => !(x.type === 'week' && x.date === w.end)); }
  runReviews();
}
// Een vinkje hoort bij een training, niet bij een dag: komt er iets anders te staan, dan gaat het vinkje weg.
function dropTick(date, slots) {
  for (const x of slots) { const key = x === 'gym' ? 'ticked' : 'tickedRide'; if (state[key]?.[date]) { state[key] = { ...state[key] }; delete state[key][date]; } }
}
function tickBox(date, sess) {
  const t = today();
  const gym = sess.slot === 'gym'; const own = gym ? byHand(date) : handRide(date);
  if (date > t || date < addDays(t, -13) || (!own && statusOf(date, sess)[0] === 'gedaan')) return null;
  const set = (on) => setTick(date, sess.slot, on);
  if (own) return h('p', { class: 'hint tick' }, 'Zelf afgevinkt. ', date === t && !gym && tab === 'vandaag' ? null : h('button', { type: 'button', class: 'linkbtn', onclick: () => set(false) }, 'Toch niet gedaan'));
  const no = `${date} ${sess.slot}`; const past = date < t && !hasLink();
  const setNo = (on) => { state.notDone ||= {}; if (on) state.notDone[no] = true; else delete state.notDone[no]; save(); render(); };
  if (past && state.notDone?.[no]) return h('p', { class: 'hint tick' }, 'Niet gedaan. Dat kan gebeuren, je hoeft niets in te halen. ', h('button', { type: 'button', class: 'linkbtn', onclick: () => setNo(false) }, 'Toch gedaan?'));
  if (past) return h('div', { class: 'tick row wrap' },
    h('button', { type: 'button', class: 'btn', onclick: () => { set(true); } }, 'Gedaan'),
    h('button', { type: 'button', class: 'btn', onclick: () => setNo(true) }, 'Niet gelukt'));
  // Een dag die voorbij is: zeg welke training je afvinkt.
  if (date < t) return h('div', { class: 'tick' }, h('p', { class: 'hint' }, !gym && strayOn(date) ? `${extCame(strayOn(date))} Was dat je ${sess.kind === 'event' ? goalWord(sess.sport === 'Run') : 'training'}? Vink hem dan af.` : sess.kind === 'event' ? `Is je ${goalWord(sess.sport === 'Run')} gelukt?` : `${showName(sess.name)} toch gedaan?`),
    h('button', { type: 'button', class: 'btn', onclick: () => { set(true); } }, sess.kind === 'event' && !strayOn(date) ? 'Ja, gelukt' : 'Ja, gedaan'));
  return h('div', { class: 'tick' },
    h('p', { class: 'hint' }, hasLink() ? 'Neem je hem op met je horloge, dan vinkt Bergop hem vanzelf af. Horloge niet gebruikt?' : 'Klaar? Vink hem af.'),
    h('button', { type: 'button', class: 'btn', onclick: () => { set(true); } }, 'Gedaan'));
}

// Deed je je kracht op een andere dag van dezelfde week, dan telt die voor de eerste gymdag die nog openstaat.
function gymElsewhere(date) {
  const w = weekFor(weeks(), date); if (!w || date >= today()) return false;
  const days = weekPlan(w).days; const did = (d) => (actsBy[d.date] || []).some(isGymAct); const plan = (d) => d.sessions.some((x) => x.slot === 'gym');
  const spare = days.filter((d) => did(d) && !plan(d)).length;
  return days.filter((d) => plan(d) && !did(d) && !byHand(d.date)).slice(0, spare).some((d) => d.date === date);
}
// Je liep op een dag met een rustige rit: dat telt, maar dan heet het ook een loop.
const ranInstead = (date, x) => x.slot === 'ride' && x.sport === 'Ride' && x.kind !== 'event' && !handRide(date) && sessionDone({ slot: 'ride', spec: x.spec || {} }, actsBy[date] || []) && !(actsBy[date] || []).some((a) => isTrainRide(a, x.spec?.min)) && (actsBy[date] || []).some(isRunAct);
function statusOf(date, sess) {
  const t = today();
  const done = sessionDone({ slot: sess.slot, spec: sess.spec || { fn: sess.key } }, actsBy[date] || []) || (sess.slot === 'gym' ? byHand(date) || gymElsewhere(date) : handRide(date));
  if (done) return ['gedaan', 'ok'];
  // Zonder koppeling weet Bergop niet of je hem deed: dan vragen, en niet zeggen dat je hem miste.
  if (date < t && sess.slot === 'gym') return ['extra', '']; // kracht mag altijd, en telt nooit als gemist
  if (date < t && strayOn(date)) return [date >= addDays(t, -13) ? 'gedaan?' : 'onbekend', '']; // langer terug kun je hem niet meer afvinken, maar gemist is hij niet
  if (date < t && sess.kind === 'event' && hasLink() && !state.notDone?.[`${date} ${sess.slot}`]) return [date >= addDays(t, -13) ? 'gedaan?' : 'onbekend', '']; // een doel sla je niet zomaar over: eerst vragen
  if (date < t) return hasLink() || state.demo || state.notDone?.[`${date} ${sess.slot}`] ? ['niet gedaan', ''] : date < addDays(t, -13) ? ['gepland', ''] : ['gedaan?', '']; // langer terug kun je hem niet meer afvinken
  if (date === t) return ['vandaag', 'now'];
  return ['gepland', ''];
}

const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
const KIND_NAME = { quality: 'Zwaardere training', test: 'Test', long: 'Lange rit', easy: 'Rustig', run: 'Lopen', gym: 'Kracht', mat: 'Buik, rug en billen', event: 'De tocht' };

// Namen dragen hun duur en "(binnen)" mee voor de kalender. In de app staat dat er al naast.
const rawName = (name) => name.replace(/ \(binnen\)/g, '').replace(/ 1x(\d+)'/, ' $1 min').replace(/(\d+)x(\d+)'/, '$1 x $2 min').replace(/ (\d+'|\d+u\d*)(?=[ ,]|$)/, '');

const RUN_SETS = /^(.*?) (\d+ x \d.*|\d+(-\d+)+.*)$/; // "Tempoloop 3 x 10 min": de blokken staan klein erbij
const showName = (name) => { const n = plainName(rawName(name)); return n.match(RUN_SETS)?.[1] || n; };
// De vakterm, klein erbij, als die anders is dan de gewone naam.
const termOf = (name) => { const raw = rawName(name); return raw === showName(name) || /^(Gym: |Hardlopen$)/.test(raw) ? '' : raw; };
const runTerm = (x) => (x.sport === 'Run' ? rawName(x.name).match(RUN_SETS)?.[2] || '' : ''); // in de lijst alleen bij lopen; de vakterm van een rit staat in de geopende dag
const withMin = (x) => `${showName(x.name)}, ${fmtHours(x.minutes)}`;

function minutesLabel(m) {
  const s = Math.round(m * 60);
  return m > 60 ? fmtHours(Math.round(m)) : s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min` : `${num(m, m % 1 ? 1 : 0)} min`;
}

function rouvyDetail({ ext, notes }) {
  return h('div', { class: 'text' }, notes.map((n) => h('p', {}, n)),
    ext.tss ? null : h('p', { class: 'muted' }, 'De belasting is geschat: die van deze workout is nog niet bekend.'),
    ext.id ? h('a', { class: 'btn', href: `https://riders.rouvy.com/workouts/${Number(ext.id)}`, target: '_blank', rel: 'noopener noreferrer' }, 'Open in ROUVY') : null);
}
// Eerst waar het om gaat. Is de uitleg lang, dan staan de tips erachter, één per regel.
function noteText(notes, known = true) {
  // In de kalender staan de zones, want die toont je horloge. In de app staat het in gewone woorden.
  const list = (notes || []).filter(Boolean).filter((n) => known || !/^Hartslag als back-up|^Je buitenfiets meet geen/.test(n)).map((n) => n.replace('Cadans als richtlijn.', 'Zo vaak trap je de pedalen ongeveer rond per minuut, per soort blok.').replace(/\b([Bb])lijf in Z2;/, '$1lijf op praattempo;').replace(/\b([Bb])lijf in Z2\b/, '$1lijf op praattempo'));
  const hr = list.findIndex((n) => /^Hartslag als back-up/.test(n)); const ZW = { 'Duur Z2': 'Rustig', 'Sweet spot': 'Stevig', Drempel: 'Zwaar', Tempo: 'Vlot', VO2max: 'Heel zwaar' };
  // Ook bij je trapritme de woorden uit de tabel.
  list.forEach((n, i) => { if (/^Zo vaak trap je/.test(n)) list[i] = n.replace(/(Duur Z2|Sweet spot|Drempel|Tempo|VO2max|Ramp)(?=[:,])/g, (x) => ZW[x] || STEP_PLAIN[x]); });
  if (hr >= 0 && !hasLink() && !state.demo && !lthr()) list.splice(hr, 1); // zonder je drempel zegt een percentage niets
  const pulse = hr < 0 || !list[hr] || !/^Hartslag als back-up/.test(list[hr]) ? null : h('details', { class: 'more tips' }, h('summary', {}, 'Rijd je op hartslag?'),
    h('p', { class: 'note' }, list.splice(hr, 1)[0].replace(/^Hartslag als back-up\. */, '').replace(/(Duur Z2|Sweet spot|Drempel|Tempo|VO2max):/g, (_, n) => `${ZW[n]}:`)));
  if (!list.length) return pulse;
  if (list.length < 3 || list.join(' ').length < 220) return [h('p', { class: 'note' }, list.join(' ')), pulse];
  return [h('p', { class: 'note' }, list[0]),
    h('details', { class: 'more tips' }, h('summary', {}, 'Tips bij deze training'), h('ul', {}, list.slice(1).map((n) => h('li', {}, n)))), pulse];
}
// Hoe elke zone voelt, voor wie zijn getallen nog niet kent.
const FEEL = { 1: 'Heel licht, je benen draaien los', 2: 'Rustig, je kunt blijven praten', 3: 'Vlot, praten in korte zinnen', 4: 'Stevig, een paar woorden lukken nog', 5: 'Zwaar, praten gaat niet meer', 6: 'Heel zwaar, een paar minuten vol te houden', 7: 'Voluit, maar kort' };
const STEP_PLAIN = { 'Duur Z2': 'Rustig rijden', 'Sweet spot': 'Stevig blok', Drempel: 'Zwaar blok', VO2max: 'Kort zwaar blok', Tempo: 'Vlot blok', Ramp: 'Oplopend' };
// Binnen de rustige zone zit verschil: anders staat er vier keer dezelfde zin.
const easyFeel = (p) => (p < 63 ? 'Licht, praten kost geen moeite' : p >= 69 ? 'Rustig, maar je merkt dat je werkt' : FEEL[2]);
const RUN_FEEL = { ...FEEL, 1: 'Heel rustig, wandelen of dribbelen', 2: 'Rustig lopen, je kunt blijven praten' };
// Groot hoe het voelt, en klein eronder waar je dat aan merkt.
const feelText = (text) => { const i = text.indexOf(', '); return i < 0 ? text : [text.slice(0, i), h('span', { class: 'sr' }, ', '), h('small', {}, text.slice(i + 2))]; };
// Het getal wit, de eenheid klein en grijs.
const unit = (text) => { const m = String(text).match(/^(.*\d)(\s\D+)$/); return m ? [m[1], h('span', { class: 'u' }, m[2])] : text; };
// De uitgewerkte training: profiel, zoneverdeling en het schema per blok.
// acts: de knoppen bij deze training. Ze staan na de uitleg en voor de tabel, zodat je er niet voor hoeft te scrollen.
// bare: op Vandaag staan naam, duur en profiel al in je berg.
function workoutDetail(sess, acts = null, bare = false, flat = false) {
  const isRun = sess.sport === 'Run';
  const f = isRun ? null : ftp();
  const L = isRun ? runLthrFromAthlete(data.athlete) : lthr();
  const hr = !!sess.onHr;
  if (sess.ext) return [rouvyDetail(sess), acts];
  if (!sess.blocks) return sess.key === 'gym' || sess.key === 'mat' ? [acts, exerciseSheet(sess.key === 'gym', bare)] : [h('p', { class: 'text' }, sess.text), acts];
  const split = zoneSplit(sess.blocks, isRun);
  const tot = Object.values(split).reduce((a, b) => a + b, 0);
  const used = ZONES.filter((z) => split[z.id]);
  const rows = []; const feel = hr ? !L : !f; // geen FTP of drempel bekend: dan op gevoel, zonder lege kolom
  // Links in één balk wat je doet en hoe lang, met de kleur van de zone; rechts je cadans. Staat rechts al je hartslag, dan staat rpm onder de tijd.
  const rpm = !isRun && (feel || !hr); const cols = 1 + (hr && !feel ? 1 : 0) + (rpm ? 1 : 0);
  const cad = (st) => (rpm ? h('td', { class: 'num bx rpm' }, st.c ? unit(`${st.c} rpm`) : 'Vrij') : null);
  for (const b of sess.blocks) {
    rows.push(h('tr', { class: 'bt' }, h('th', { colspan: cols, scope: 'rowgroup' }, isRun && b.title === 'Tempo' ? 'Tempoblok' : STEP_PLAIN[b.title] || b.title, b.n > 1 ? h('span', { class: 'rep' }, `${b.n} keer`) : null)));
    for (const st of b.steps) {
      const mid = st.from != null ? (st.from + st.to) / 2 : st.p;
      const z = stepZone({ ...st, title: b.title }, isRun);
      const [lo, hi] = st.hr || hrBand(mid);
      rows.push(h('tr', { class: b.n > 1 ? 'in-rep' : '' },
        h('td', { class: 'bx todo' }, h('div', { class: `go z${z.id}` }, feel || hr ? null : h('span', { class: 'sr' }, `${z.name}: `),
          feel || hr ? h('span', { class: 'what feel' }, feelText(isRun && st.say === 'heel rustig' ? 'Rustig, praten kost geen moeite' : isRun && st.say === 'iets vlotter' ? 'Vlot, maar praten gaat nog' : isRun && sess.kind === 'test' && mid >= 100 ? 'Zwaar, zo hard als je gelijkmatig volhoudt' : isRun && st.m < 0.7 && mid > 95 ? 'Vlot, maar geen sprint' : isRun && mid > 88 && mid <= 100 ? 'Zwaar, korte zinnen lukken nog' : !isRun && z.id === 2 ? easyFeel(mid) : (isRun ? RUN_FEEL : FEEL)[z.id]), isRun && b.title === 'Wedstrijdtempo' && st.p >= 80 && racePace(state.settings) ? h('small', { class: 'km' }, unit(`${paceText(racePace(state.settings))} per km`)) : null)
            : h('span', { class: 'what' }, unit(st.from != null ? `${Math.round((st.from * f) / 100)} tot ${Math.round((st.to * f) / 100)}\u00a0W` : `${Math.round((st.p * f) / 100)}\u00a0W`)),
          h('span', { class: 'long' }, unit(minutesLabel(st.m)), st.c && !rpm ? h('small', { class: 'cad' }, unit(`${st.c} rpm`)) : null))),
        hr && !feel ? h('td', { class: 'num w bx' }, L ? `${Math.round((lo * L) / 100)} tot ${Math.round((hi * L) / 100)}` : '') : null,
        cad(st)));
    }
  }
  // Naar beneden afgerond, en wat overblijft gaat naar de grootste resten: samen precies 100.
  const part = used.map((z) => [z.id, (split[z.id] / tot) * 100]); const pct = Object.fromEntries(part.map(([k, v]) => [k, Math.floor(v)]));
  part.sort((a, b) => b[1] % 1 - a[1] % 1).slice(0, 100 - Object.values(pct).reduce((a, b) => a + b, 0)).forEach(([k]) => { pct[k]++; });
  // In Week staan de stappen achter één regel; op Vandaag vroeg je er zelf al om, en bij een oude training klapte je hem al open.
  const said = [noteText(sess.notes, hr ? !!L : true)].flat().filter(Boolean); const folds = said.filter((x) => x.tagName === 'DETAILS'); // eerst de stappen, dan de tips
  const tips = folds.length < 2 ? folds : [h('details', { class: 'more' }, h('summary', {}, 'Meer over deze training'), folds.flatMap((x) => { const [head, ...rest] = [...x.childNodes]; return [h('p', { class: 'fold-h' }, h('b', {}, head.textContent)), ...rest]; }))]; // alle uitleg achter één regel
  const wide = !bare && !flat && innerWidth >= 1180; // op een laptop staan de stappen open onder de tekening, daar is de ruimte
  const steps = (table) => (bare || flat ? table : h('details', { class: 'more steps', open: wide }, h('summary', {}, wide ? 'De stappen' : 'Bekijk de stappen'), table));
  const plan = steps(h('table', { class: `sched${feel || hr ? ' by-feel' : ''}` },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, feel || hr ? 'Zo voelt het' : 'Vermogen'), hr && !feel ? h('th', { scope: 'col', class: 'w' }, 'Hartslag') : null, rpm ? h('th', { scope: 'col', class: 'rpm' }, 'Cadans') : null)),
      h('tbody', {}, rows)));
  return h('div', { class: 'detail' },
    h('figure', { class: 'profile-fig' }, bare ? null : profileChart(sess.blocks, { ftp: f, run: isRun }),
      h('div', { class: 'zbar', role: 'img', 'aria-label': 'Tijd per zone' },
        used.map((z) => h('span', { class: `zb z${z.id}`, style: `flex:${split[z.id]}` }))),
      h('figcaption', { class: 'zlegend' }, used.map((z) => h('span', {},
        h('i', { class: `swatch z${z.id}` }), `${z.name} `, h('b', {}, `${pct[z.id]}%`)))), wide ? plan : null),
    said.filter((x) => !folds.includes(x)),
    bare || flat ? acts : null,
    wide ? null : plan, tips,
    feel && !state.demo ? h('p', { class: 'hint' }, hr ? 'Koppel je horloge, dan staan je eigen hartslagen erbij.' : [h('button', { type: 'button', class: 'linkbtn', onclick: toBody }, 'Vul je FTP in'), `, dan staan je eigen watts erbij.${inside() || state.settings.outdoorPower ? ' Weet je hem niet, dan volgt hij uit je eerste test.' : ''}`]) : null,
    bare || flat ? null : acts,
    sess.simple && hasLink() && !state.demo ? watchSteps() : null);
}
// Bergop hoort niet terug of je horloge de stapjes goed toont. Doet hij dat niet, dan kies je hier de eenvoudige versie.
function watchSteps() {
  const s = state.settings; const on = !!s.runSimple;
  return h('p', { class: 'hint watch' }, on ? 'Je horloge krijgt je lopen nu als één blok, met de uitleg in woorden. ' : 'Toont je horloge deze stapjes niet goed? ',
    h('button', { type: 'button', class: 'linkbtn', onclick: () => { s.runSimple = !on; settingsChanged(); lastAutoSync = 0; autoSync(); toast(on ? 'Je lopen krijgen weer alle stapjes' : 'Je lopen gaan voortaan als één blok naar je horloge'); } },
      on ? 'Toch alle stapjes' : 'Stuur een eenvoudige versie'));
}

// lone: de regel erboven noemt de training al, met de duur en of hij gedaan is.
// Een klimtraining is een mooi moment voor een bekende klim. Alleen klimmen die in die app ook echt staan.
const PEAKS = {
  berg: { zwift: 'Alpe du Zwift of Ven-Top', rouvy: 'Alpe d\'Huez, de Mont Ventoux of de Stelvio', mywhoosh: 'Jebel Hafeet' },
  heuvel: { zwift: 'de Cauberg of de Muur van Hoei, als die daar open is' },
};
const APP_ORDER = ['mywhoosh', 'zwift', 'rouvy'];
function climbTip(date, x) {
  const land = goalLand(state.settings);
  if (x?.spec?.fn !== 'climb' || !PEAKS[land] || date < today() || hurtNow() || otherPlan() || statusOf(date, x)[0] === 'gedaan') return null;
  const s = state.settings; const mine = APP_ORDER.filter((k) => s.trainerApp === k || (k === 'rouvy' && s.rouvyToo));
  const names = !x.spec.indoor ? [] : mine.filter((k) => PEAKS[land][k]).map((k) => `${PEAKS[land][k]} in ${TRAINER_APPS[k]}`);
  return h('p', { class: 'hint climb-tip' }, h('b', {}, `Mooi moment voor een echte ${land === 'berg' ? 'berg' : 'klim'}. `),
    names.length ? `Zoals ${names.join(', of ')}. ` : x.spec.indoor ? 'Kies er een in je trainerapp die op je tocht lijkt. ' : 'Weet je er een in de buurt, rijd dan daarheen. ',
    'Klim in een tempo dat je lang volhoudt, in plaats van de blokken. Liever de training zelf? Ook goed.');
}
// Eén keer, in de laatste maanden voor een bergtocht: een weekend in de bergen.
function trekCard(t) {
  const s = state.settings; const n = s.eventDate ? daysBetween(t, s.eventDate) : 0;
  if (state.demo || state.setup || otherPlan() || !hasGoal() || s.example || goalLand(s) !== 'berg' || hurtNow() || n < 35 || n > 112 || state.timeTalk?.trek === s.eventDate) return null;
  if (midGoals(s).some((g) => Math.abs(daysBetween(t, g.date)) <= 3)) return null; // rond een tussendoel gaat het daarover
  return h('section', { class: 'talk', 'aria-labelledby': 'trek-t' }, h('h2', { id: 'trek-t' }, 'Een fietsweekend in de bergen?'),
    h('p', {}, 'Je leert er lang klimmen en lang dalen, en dat oefen je thuis bijna niet. Plan er een, uiterlijk een maand voor je tocht. Kan het niet, dan is je schema ook genoeg.'),
    h('div', { class: 'row wrap' }, h('button', { type: 'button', class: 'btn', onclick: () => { said('trek', s.eventDate); save(); render(); } }, 'Leuk idee, begrepen')));
}
function sessionRow(date, sess, { detail = false, acts = null, bare = false, lone = false } = {}) {
  const [st, cls] = statusOf(date, sess);
  const ran = ranInstead(date, sess);
  const where = sess.sport === 'Ride' && sess.kind !== 'event' && !ran ? (sess.indoor ? 'binnen' : 'buiten') : null;
  const isRun = sess.sport === 'Run';
  const label = [ran ? 'Lopen' : sess.spec?.mid ? 'Tussendoel' : isRun && sess.kind === 'long' ? 'Lange duurloop' : isRun && sess.kind === 'event' ? 'De wedstrijd' : sess.kind === 'quality' && !sess.hard ? 'Afwisselende training' : KIND_NAME[sess.kind]].filter((x) => !(lone && x === showName(sess.name)));
  const kind = cap([...label, where].filter(Boolean).join(', ')) + (sess.changed ? (sess.spec?.extra ? ' (extra)' : ' (aangepast)') : '');
  const dur = shownMin(date, sess);
  const tick = bare && date === today() && !hasLink() ? null : tickBox(date, sess); // zonder koppeling staat die knop al onder je berg
  const full = detail && sess.kind !== 'event' && date >= today() ? workoutDetail(sess, acts, bare) : null;
  const inside1 = tick && innerWidth >= 1180 && full?.querySelector?.('.profile-fig') && !bare ? (full.append(tick), true) : false; // op een laptop staan alle knoppen bij elkaar, naast de tekening
  return h('article', { class: `sess k-${sess.kind}${detail ? ' big' : ''}` },
    bare ? h('header', { class: 'sess-load' }, h('h3', {}, sess.sport === 'Ride' || sess.sport === 'Run' ? [showName(sess.name), sess.minutes ? `, ${fmtHours(sess.minutes)}` : ''] : 'De oefeningen'), h('p', {}, `belasting ${sess.load}`, infoBtn('load'))) : h('header', { class: 'sess-head' },
      h('div', { class: 'sess-main' },
        h('p', { class: 'sess-kind' }, kind, sess.plus && !lone ? [' ', plusChip(sess)] : null, !lone && st !== 'gepland' && st !== 'vandaag' ? [' ', chip(st, cls)] : null),
        lone ? null : h('h3', { class: 'sess-name' }, ran ? `Loop in plaats van ${showName(sess.name).toLowerCase()}` : showName(sess.name)),
        termOf(sess.name) && (hasLink() || state.demo) && state.settings.autoSync !== false ? h('p', { class: 'sess-term' }, `In je kalender: ${termOf(sess.name)}`) : null),
      sess.kind === 'event'
        ? h('p', { class: 'sess-dur' }, h('b', {}, kmText(sess.spec?.km || mainGoal().km)), ' km')
        : h('p', { class: 'sess-dur' }, lone ? null : dur < 60 ? [h('b', {}, String(dur)), ' min'] : h('b', {}, fmtHours(dur)),
          dur !== sess.minutes ? h('small', {}, `gepland ${fmtHours(sess.minutes)}`) : h('small', {}, `belasting ${sess.load}`, detail ? infoBtn('load') : null))),
    date < today() ? tick : null, // terugkijken: afvinken staat bovenaan, voor alle stappen
    !detail && sess.blocks ? h('div', { class: 'mini' }, profileChart(sess.blocks, { mini: true, run: sess.sport === 'Run' })) : null,
    !detail ? null : sess.kind === 'event' && st === 'gedaan' ? acts
      : sess.kind === 'event' && date < today() ? [h('p', { class: 'text' }, `Dit was je ${sess.spec.mid || sess.spec.cross || sess.spec.after ? 'tussendoel' : 'doel'}.${st === 'onbekend' ? ` Bergop kon niet zien of je hem ${sess.sport === 'Run' ? 'liep' : 'reed'}.` : ''}`), acts] : date < today() && sess.kind !== 'event' ? h('details', { class: 'more' }, h('summary', {}, 'Wat er gepland stond'), workoutDetail(sess, acts, bare, true)) : full || workoutDetail(sess, acts, bare), // je tocht is gereden: dan geen tips meer voor onderweg
    date < today() || inside1 ? null : tick,
    detail ? climbTip(date, sess) : null,
    detail && sess.spec?.fn === 'horntest' && date >= today() && timeOn(date) > 0 && timeOn(date) < sess.minutes ? h('p', { class: 'hint' }, `Deze test duurt ${fmtHours(sess.minutes)}, iets langer dan je tijd op deze dag. De rest van de week is korter.`) : null,
    detail && sess.spec?.fn === 'horntest' ? hornTimeField(date) : null);
}

// Klimtijd van de Horn-test: minuten en seconden, zoals 52:30. Leeg maken mag.
const parseTime = (v) => { const m = /^(\d{1,3})[:.,](\d{2})$/.exec(String(v).trim()); return m && Number(m[2]) < 60 ? `${Number(m[1])}:${m[2]}` : null; };
const timeSecs = (t) => { const [m, s] = t.split(':').map(Number); return m * 60 + s; };
function hornTimeField(date) {
  const cur = state.hornTimes?.[date] || '';
  return h('label', { class: 'field horn-time' },
    h('span', {}, 'Je klimtijd, van voet tot top'),
    h('input', {
      type: 'text', inputmode: 'numeric', placeholder: 'bijvoorbeeld 52:30', value: cur,
      onchange: (e) => {
        const v = e.target.value.trim();
        state.hornTimes ||= {};
        if (!v) delete state.hornTimes[date];
        else {
          const t = parseTime(v);
          if (!t) { toast('Vul de tijd in als minuten en seconden, zoals 52:30.', true); return; }
          state.hornTimes[date] = t;
        }
        save(); render();
        if (v) toast('Klimtijd bewaard. Je ziet hem bij Voortgang.');
      },
    }),
    h('small', { class: 'muted' }, 'Minuten en seconden. Bij Voortgang zie je je tijden naast elkaar.'));
}

// ---------------------------------------------------------------- Vandaag

// Hoe streng een advies is: groen < oranje < rood < stop.
const SEV = { groen: 0, oranje: 1, rood: 2, stop: 3 };
// Een eerdere "Houd het plan" geldt alleen voor een advies dat even streng of milder is.
const dismissedLevel = (t) => {
  const d = state.dismissed[t];
  if (!d) return null;
  return d === true ? 'oranje' : d.level;
};

// De eerste rit of loop van je plan (kracht en matoefeningen tellen hier niet).
function firstTraining() {
  for (const w of weeks().slice(0, 3)) for (const day of weekPlan(w).days) {
    const sess = materialize(day).find((x) => x.slot === 'ride');
    if (sess) return { date: day.date, sess, week: w };
  }
  return null;
}
const openLink = () => { tab = 'instellingen'; setPage = 'link'; render(); scrollTo(0, 0); focusHead($main.querySelector('.set-head h2')); };
// Nog niet gekoppeld: wat het je oplevert, in gewone taal, met de knop erbij.
function linkCard() {
  if (state.keyGone) return null; // die ziet bovenaan al dat hij opnieuw moet inloggen
  return h('section', { class: 'sec link-card' }, h('h2', {}, otherPlan() ? 'Haal je ritten en lopen binnen' : 'Zet je training op je horloge'),
    h('p', {}, otherPlan() ? 'Dat gaat via intervals.icu, een gratis dienst die je Garmin of Wahoo met Bergop verbindt. Daarna let de coach ook op je slaap en herstel.' : 'Gratis, via intervals.icu. Je plan werkt ook zonder.'),
    h('div', { class: 'row wrap' }, h('button', { type: 'button', class: otherPlan() ? 'btn primary' : 'btn', onclick: openLink }, 'Koppel intervals.icu'),
      otherPlan() ? null : h('button', { type: 'button', class: 'linkbtn', onclick: () => { state.linkLater = today(); save(); render(); toast('Prima. Koppelen kan altijd bij Instellen.'); } }, 'Niet nu')));
}

// Op de andere tabbladen volstaat één zin: de uitleg staat al op Vandaag.
const linkLine = (title, text) => card(title, h('p', {}, text), h('button', { type: 'button', class: 'btn', onclick: openLink }, 'Koppel intervals.icu'));

function viewToday() {
  const t = today();
  const out = [];

  const rug = rugOn(t);
  const cur = rugKey(rug?.value);
  const day = dayPlan(t);
  const wl = wellBy[t] || {};
  const ctl = latestWell('ctl'); const atl = latestWell('atl');
  const tsb = ctl && atl ? ctl.value - atl.value : null;
  const hrv = wl.hrv ?? null;
  const base = hrvBaseline(t);
  const sleepH = state.demo && demoMem.badDay ? 4.8 : wl.sleepSecs ? wl.sleepSecs / 3600 : null;
  const sleepScore = state.demo && demoMem.badDay ? 48 : wl.sleepScore || null;
  const sleepFelt = sleepScore == null ? checkins()[t]?.sleep || null : null; // de score van je horloge gaat voor
  const limits = ownLimits(data.wellness, t, state.limits); // wat bij jou opvallend is
  const charged = sleepScore == null ? charge(data.wellness, t, limits.batterij) : null; // hoe opgeladen je wakker werd; je eigen antwoord gaat voor
  const rhr = wl.restingHR ?? wellBy[addDays(t, -1)]?.restingHR ?? null;
  const rhrBase = rhrBaseline(t);
  // In het hardere blok kijkt de coach voor een zware training ook of je hart niet harder werkt dan normaal.
  const wk = weekFor(weeks(), t); const main = day?.sessions.find((x) => x.slot === 'ride')?.spec.fn;
  const beat = !state.demo && !otherPlan() && wk && hardBlock(state.settings, wk) && QUALITY_FNS.has(main) ? beatDrop(data.acts, t, runGoal()) : null;
  // Eerst wat de metingen zeggen. Dat onthoudt de app tot je training; daarna klopt je vorm niet meer met die van vanochtend.
  const seen = { rug: rug?.value ?? null, label: inj(), hrv, hrvBase: base, rhr, rhrBase, sleepH, sleepScore, sleepFelt: charged?.low ? null : sleepFelt, charge: charged, tsb, beat, limits };
  const raw = assess(seen);
  const known = tsb != null || hrv != null || rhr || sleepH != null || sleepScore != null;
  if (!state.demo && data.loadedAt && !data.loading && !data.error && known && !trained(t) && noteDay(state.days, t, raw)) save();
  // Dan wat jij erover zegt.
  const said = state.demo ? {} : state.days[t]?.q || {};
  const real = assess(corrected(seen, said));
  // En niet elke dag een opmerking: het balkje bij je cijfers kleurt wel, maar de coach zwijgt als het er niet toe doet.
  const rec = state.days[t];
  const matters = otherPlan() || (!!day && 'ride' in (adapt(day, raw, rug?.value) || {}));
  const speak = state.demo || speaks(state.days, t, raw, matters && !trained(t));
  if (speak && !state.demo && rec && !rec.shown) { rec.shown = true; save(); }
  // Je training is klaar of je tocht is vandaag: dan heeft een lichte waarschuwing geen zin meer. Streng advies blijft staan,
  // behalve op de dag van je tocht als het alleen om je nacht gaat: wie zenuwachtig slaapt, rijdt gewoon.
  const list0 = day ? materialize(day) : [];
  const goalDay = list0.some((x) => x.kind === 'event');
  const settled = (goalDay && real.level === 'rood' && real.reasons.every((x) => /geslapen|HRV/.test(x))) || real.level === 'oranje' && (finished(t) || list0.some((x) => x.kind === 'event') || (!!day && !otherPlan() && !list0.length)); // op een rustdag valt er niets te minderen
  const said0 = speak && !settled ? real : { level: 'groen', title: '', reasons: [] };
  // Een streng advies en je blessure gaan voor. Anders telt wat je vandaag al deed.
  const busy = ['rood', 'stop'].includes(said0.level) || rug?.value >= 4 ? null : busyToday(t, day);
  const verdict = busy ? { level: 'oranje', title: '', reasons: [busy], busy } : said0;
  freshToday = real.level === 'groen';
  const strict = verdict.level === 'rood' || verdict.level === 'stop';
  restToday = strict ? t : '';

  // Voorstel op basis van de dag zoals hij nu is (met eerdere aanpassingen).
  // Wordt je rug slechter, dan komt er gewoon een nieuw, strenger voorstel.
  const dl = dismissedLevel(t);
  const declined = busy ? !!state.dismissed[t]?.busy : dl != null && SEV[dl] >= SEV[verdict.level] && verdict.level !== 'groen';
  // Wat je al gedaan hebt, kan niet meer lichter: dan gaat het advies alleen over wat er nog staat.
  const todo = day ? { ...day, sessions: day.sessions.filter((x) => statusOf(t, x)[0] !== 'gedaan') } : null;
  const proposal = todo?.sessions.length && !declined && !otherPlan() ? softer(todo, verdict, rug?.value) : null;

  const rugSec = inj() ? rugSection(t, rug, cur, { compact: cur === 'goed' }) : null;
  const rugOff = !rugSec && !state.demo && state.settings.injury?.offAt === t ? injuryOffRow() : null; // vandaag uitgezet: dan kun je hem hier nog terugzetten
  // Eén lichte waarschuwing voor een zware rit: dan kun je het in je warming-up zelf nagaan.
  const hardRide = day ? materialize(day).find((x) => x.slot === 'ride' && x.sport === 'Ride' && x.kind === 'quality' && x.hard) : null;
  const test = !state.demo && verdict.level === 'oranje' && !(rug?.value >= 4) && hardRide && !trained(t) ? warmTest(data.acts, t, ftp(), hardRide.spec.indoor) : null;
  const adv = otherPlan() ? otherAdvice(verdict) : adviceSection(t, day, verdict, proposal, { declined, strict, test, other: todo?.sessions.length ? otherWay(todo, verdict, proposal, rug?.value) : null });
  // Is je slaap gemeten en was die slecht, dan vraagt Bergop niets: je kiest zelf tussen rustiger en je plan.
  const measured = questions(state.days[t]).includes('slaap');
  const sleepNote = busy || goalDay || state.demo || !speak || !measured || said.slaap || trained(t) || (declined && !strict) || (state.overrides[t] && !state.overrides[t].frozen) ? null : nightLine({ sleepH, sleepScore, charged });

  // Voor de start: niet wachten tot het begint, maar je eerste rit al laten zien.
  if (day?.extra && real.level !== 'groen') day.extra = null; // op een slechte dag geen extra rit
  const lead = !day && !otherPlan() && t < state.settings.planStart ? firstTraining() : null;
  const pend = strict ? proposal : null; // bij een lichte waarschuwing blijft je plan gewoon staan
  adviceNow = pend || (proposal && rug?.value >= 4) ? { t, verdict, pain: rug?.value } : null; // Week zegt hetzelfde als Vandaag
  const list = day && !otherPlan() ? materialize(day) : [];
  const first = list.find((x) => x.slot === 'ride') || list[0];
  const open = !!list.length && !pend && !stepsOver(t, list) && stepsShown(t, !!first.ext); // bij een streng advies kies je eerst; daarna horen de stappen bij je keuze
  const roadbook = otherPlan() ? otherToday(t, day, verdict.level !== 'groen')
    : open ? h('section', { class: 'roadbook', id: 'stappen' }, h('h2', { class: 'sr' }, 'Je training van vandaag'), list.map((x) => sessionRow(t, x, { detail: true, bare: x === first })))
    : null;

  // Cijfers, zoals de velden op je fietscomputer. Nog niets te meten: dan geen streepjes, maar hoe je ze krijgt.
  const nothing = tsb == null && hrv == null && !rhr && sleepH == null && sleepScore == null;
  const wy = wellBy[addDays(t, -1)] || {};
  const fields = !hasLink() && !state.demo ? linkCard() : nothing && !data.loading && !data.error ? card('Je herstel',
    h('p', {}, hasLink() ? 'Er kwamen nog geen cijfers binnen. Geeft je horloge je slaap en hartslag door aan intervals.icu, dan zie je hier hoe je ervoor staat.' : 'Nog geen cijfers. Zodra je horloge gekoppeld is, zie je hier je vorm, je herstel en je slaap, en let de coach daarop.'),
    h('button', { type: 'button', class: 'btn', onclick: openLink }, hasLink() ? 'Bekijk je koppeling' : 'Koppel intervals.icu')) : h('section', { class: 'fields', 'aria-label': 'Herstel' },
    meter({ label: 'Slaap', key: 'sleep', ...(said.slaap === 'nee' ? { word: 'Goed', sub: 'zeg je zelf' } : sleepWords({ sleepH, sleepScore, sleepFelt, charged })),
      ...sleepBar({ said: said.slaap, sleepH, sleepScore, sleepFelt, charged, wy }) }),
    hrv || !rhr
      ? meter({ label: 'Herstel', key: 'hrv', word: hrv == null ? '–' : !base ? 'Gemeten' : hrv < base * (1 - limits.hrv) ? 'Minder' : hrv >= base ? 'Goed' : 'Normaal', sub: hrv == null ? 'niet gemeten' : `HRV ${Math.round(hrv)}`,
        now: hrv, prev: wy.hrv ?? null, lo: base * 0.6, hi: base * 1.4, low: base * (1 - limits.hrv), mid: base })
      : meter({ label: 'Herstel', key: 'rhr', word: !rhrBase ? 'Gemeten' : rhr >= rhrBase + limits.rust ? 'Minder' : rhr <= rhrBase ? 'Goed' : 'Normaal', sub: `rustpols ${Math.round(rhr)}${wl.restingHR ? '' : ', gisteren'}`,
        now: rhr, prev: wl.restingHR ? wy.restingHR ?? null : null, ...(rhrBase ? { lo: rhrBase - 12, hi: rhrBase + 12, high: rhrBase + limits.rust, mid: rhrBase } : {}) }),
    meter({ label: 'Vorm', key: 'form', word: formWord(tsb), sub: tsb == null ? 'geen data' : `${tsb > 0.5 ? '+' : ''}${num(tsb)}`,
      now: tsb, prev: ctl?.date === t && wy.ctl != null && wy.atl != null ? wy.ctl - wy.atl : null, lo: -40, hi: 20, low: -20 }));
  // Komen rusthartslag en slaap niet binnen, zeg dan waar je dat aanzet: daar stuurt de coach op.
  const recent = data.wellness.filter((x) => x.id <= t && x.id > addDays(t, -14));
  if (api && !state.demo && recent.length && !recent.some((x) => x.restingHR || x.sleepSecs || x.hrv)) {
    fields.append(h('p', { class: 'hint well-tip' },
      'Je rusthartslag en slaap komen niet binnen. Je Garmin meet ze wel: zet op intervals.icu bij je Garmin-koppeling het ophalen van wellness-gegevens aan. Daarna stuurt de coach ook op je herstel. ',
      h('a', { href: CONNECT_URL, target: '_blank', rel: 'noopener' }, 'Instellingen openen')));
  }

  let tomorrow = null;
  if (day && !otherPlan()) {
    const tm = dayPlan(addDays(t, 1));
    if (tm) {
      const ts = materialize(tm);
      tomorrow = h('button', { type: 'button', class: 'next-row', onclick: () => { viewWeek = weekStart(tm.date); openDay = tm.date; tab = 'week'; render(); jumpTo('.day:has([aria-expanded=true])'); } },
        h('span', {}, 'Morgen'), h('span', { class: 'nx' }, h('b', {}, ts.length ? ts.map((x) => (x.kind === 'event' ? showName(x.name) : withMin(x))).join(' en ') : tm.free ? `Vrij, ${tm.free.name}` : 'Rustdag'),
        verdict.level !== 'groen' && ts.length ? h('small', {}, 'Morgen kijken we opnieuw hoe je ervoor staat.') : null));
    }
  }

  const slept = sleptWell({ hours: sleepH, score: sleepScore, felt: sleepFelt || (charged?.good ? 'goed' : null) });
  const sleepQ = !busy && sleepScore == null && !lead && !finished(t) && !state.demo && !data.loading && !measured ? sleepSection(t, sleepFelt, charged) : null;
  const late = !hasLink() && !state.demo; // nog niet gekoppeld: eerst je training, dan pas de koppeling
  const light = proposal && !strict; // een lichte waarschuwing: je keuze staat direct onder de coach
  const night = light && !!adv?.classList.contains('night'); // alleen je nacht: dan alleen de keuzes
  // Blessure melden zit bij "Vandaag anders"; zonder eigen training staat die knop er los.
  const hurtBtn = rugSec || state.demo ? null : injuryBtn();
  const sleepUp = sleepQ && !pend && first?.slot === 'ride' && first.kind !== 'event' && !sleepQ.classList.contains('done') ? sleepQ : null; // het advies hangt ervan af, dus eerst de vraag
  // Je cijfers staan kort boven je training, op de laptop naast de datum, met je nacht op één regel. Zo hoef je er niet voor te scrollen.
  const up = !late && !nothing && fields.classList.contains('fields') && !fields.querySelector('.well-tip');
  const noteUp = up && !pend && !light ? sleepNote : null;
  const nightOnly = !!noteUp && verdict.level === 'oranje' && !!adv?.classList.contains('keep'); // je training is al rustig: dan is die ene regel genoeg
  let facts = null;
  if (up) { fields.classList.add('brief'); facts = [fields, noteUp ? h('p', { class: 'hint ask-line' }, noteUp) : null]; }
  const tip = pend || light || real.level !== 'groen' || !day ? null : gymTip(day); // staat er een tip, dan is dat de enige vraag
  const rough = said.slaap !== 'nee' && sleepWords({ sleepH, sleepScore, sleepFelt, charged }).word === 'Slecht';
  out.push(hero(t, { facts, rough, night, sleepUp, day, lead, verdict, hrv, base, slept, proposal: pend, swap: pend ? [adv] : null, pain: inj() && rug?.value >= 4 ? inj() : null, choice: light ? adv : tip,
    acts: night ? null : lead ? leadActs(lead) : todayActs(t, day, { open, asked: !!proposal || !!tip, tip: !!tip, wait: !!pend, extra: hurtBtn }) }));
  // Zit je training erop, dan staat morgen er direct onder.
  const next = tomorrow && !lead && day.sessions.length && materialize(day).every((x) => statusOf(t, x)[0] === 'gedaan') ? tomorrow : null; if (next) { out.push(next); tomorrow = null; }
  // De laatste week voor een tocht staat je tochtkaart bovenaan.
  const near = dayGoals(t).find((g) => daysBetween(t, g.date) <= 7);
  const mapNow = near || (otherPlan() && !hasLink() && !state.demo ? dayGoals(t)[0] : null); // met een andere app is dit wat zonder koppeling al werkt
  const mapCard = mapNow && !near ? dayCard(mapNow, t) : null;
  if (near && !(near.date === t && goalDay && finished(t))) out.push(dayCard(near, t)); // gereden is gereden: dan geen vooruitblik meer
  // Een blessure die opspeelt en een streng advies gaan voor alles. Daarna de stappen, als je ze opent, en hoe het met je gaat.
  const calm = cur === 'goed' || !rugSec;
  const holi = holidayCard(t);
  const linkFirst = late && !state.keyGone && (otherPlan() || !state.linkLater || daysBetween(state.linkLater, t) >= 28);
  const talk = real.level !== 'groen' || holi ? null : linkFirst ? goalCard(t) : leadCard(t) || goalCard(t) || timeCard(t) || trekCard(t); // op een mindere dag begint de coach hier niet over
  // Eén verzoek tegelijk: eerst koppelen, dan je tijd, dan het beginscherm.
  const inst = !state.demo && state.wizardDone && !linkFirst && !talk && !holi ? installBar() : null; // pas als er een plan is
  const wideDay = innerWidth >= 1000; // laptop: eerst de linkerkolom, dan de rechter, ook met het toetsenbord
  const top = linkFirst && otherPlan() ? fields : null; // met een andere app doet Bergop zonder koppeling bijna niets
  out.push(top, holi, calm ? null : rugSec, light || pend || nightOnly ? null : adv, open || pend || real.level !== 'groen' ? null : climbTip(t, first), !late && !up && !wideDay && fields.classList.contains('fields') ? fields : null, roadbook, !late && !up && wideDay && fields.classList.contains('fields') ? fields : null, sleepUp ? null : sleepQ, late || up || fields.classList.contains('fields') ? null : fields, calm ? rugSec || rugOff : null, tomorrow, linkFirst && !top ? fields : null, (day && !otherPlan()) || rugOff ? null : hurtBtn);
  out.push(mapCard, talk);
  out.push(limitAsk(t, limits));
  out.push(inst);
  out.push(signature());
  return out.filter(Boolean);
}

// De stappen van je training: dicht op een telefoon, open op een groot scherm. Een rit uit ROUVY staat altijd open:
// daar zit de knop om hem te starten. Jouw keuze geldt die dag.
let stepsPick = { t: '', on: false };
const stepsShown = (t, ext) => (stepsPick.t === t ? stepsPick.on : ext || matchMedia('(min-width: 1000px)').matches);

// Zit alles erop, dan heb je de stappen of oefeningen niet meer nodig; in Week vind je ze terug. Na een Horn-test vul je er je klimtijd nog in.
const stepsOver = (t, list) => !!list.length && list.every((x) => statusOf(t, x)[0] === 'gedaan' && x.kind !== 'event' && x.spec?.fn !== 'horntest');
// Je slaap in één woord, met het getal eronder.
function sleepWords({ sleepH, sleepScore, sleepFelt, charged }) {
  const time = sleepH == null ? null : fmtHours(Math.round(sleepH * 60));
  const word = sleepScore != null ? cap(scoreWord(sleepScore)) : sleepFelt ? cap(sleepFelt) : charged ? (charged.low ? 'Minder' : charged.good ? 'Goed' : 'Redelijk') : null;
  const sub = sleepScore != null ? `score ${Math.round(sleepScore)}` : sleepFelt ? null : charged ? `batterij ${Math.round(charged.value)}` : null;
  if (!word) return { word: time ?? '–', sub: time ? 'vannacht' : 'nog niet binnen' };
  return { word, sub: [time, sub].filter(Boolean).join(', ') || 'zeg je zelf' };
}

// Het balkje bij je slaap laat zien waar het woord op rust: je score, je batterij, of anders je uren. Spreken je uren je eigen
// antwoord tegen, dan blijft het balkje weg.
function sleepBar({ said, sleepH, sleepScore, sleepFelt, charged, wy }) {
  const hours = { now: sleepH == null ? null : sleepH * 60, prev: wy.sleepSecs ? wy.sleepSecs / 60 : null, lo: 240, hi: 600, low: 360, minutes: true };
  if (said === 'nee') return { ...hours, prev: null, ...(sleepH < 6 ? { now: null } : {}) };
  if (sleepScore != null) return { bad: sleepScore < 60, now: sleepScore, prev: wy.sleepScore || null, lo: 20, hi: 100, low: 60 };
  if (sleepFelt) { const bad = sleepFelt === 'slecht'; return { ...hours, bad, ...(bad !== (sleepH < 6) ? { now: null } : {}) }; }
  if (charged) return { bad: charged.low, now: charged.value, prev: null, lo: Math.min(20, charged.edge - 30), hi: 100, low: charged.edge };
  return hours;
}

// Je training van vandaag, onder het vak van deze week in je berg: naam, duur en profiel.
// Gereden of gelopen buiten je schema om: ook dat is gedaan. De rit die bij je training van vandaag hoort, staat al in het vak.
function besides(t, day) {
  const acts = (actsBy[t] || []).filter((a) => (isRideAct(a) && !isShortRide(a)) || isRunAct(a)).sort((a, b) => (b.moving_time || 0) - (a.moving_time || 0));
  const main = day ? materialize(day).find((x) => x.slot === 'ride') : null;
  if (!main || !rideDone(t, main.spec)) return acts;
  const own = acts.find((a) => a.role === 'mine') || acts.find((a) => !isExtraAct(a, main.spec) && (main.sport === 'Run' ? isRunAct(a) : main.kind === 'event' ? isRideAct(a) : isTrainRide(a))) || acts.find((a) => isTrainRide(a) || isRunAct(a));
  return acts.filter((a) => a !== own);
}
// Zeg je dat dit je training was, of verander je je training nadat je al iets deed, dan onthoudt Bergop dat bij die activiteit.
function setRole(acts, role) {
  for (const a of acts) { a.role = role; state.actRole = { ...state.actRole, [a.id]: role }; if (role === 'mine') delete state.analysis[a.id]; }
  state.actRole = Object.fromEntries(Object.entries(state.actRole).slice(-60));
}
function mineBtn(date, day) {
  const x = day ? rideOf(day) : null; if (!x || otherPlan() || state.demo || rideDone(date, x.spec)) return null; const goal = x.spec.fn === 'event';
  // Een rit via Strava kan Bergop niet zelf herkennen. Voor een dag die voorbij is, staat de vraag al bij de training.
  if (date === today() && strayOn(date)) return h('button', { type: 'button', class: 'linkbtn', onclick: () => { setTick(date, 'ride', true); toast('Afgevinkt'); } }, goal ? `Dit was mijn ${goalWord(materialize(day).find((y) => y.slot === 'ride')?.sport === 'Run')}` : 'Dit was mijn training');
  if (goal) return null;
  const run = isRunFn(x.spec.fn); const a = (actsBy[date] || []).find((y) => (run ? isRunAct(y) : isTrainRide(y)) && isExtraAct(y, x.spec)); if (!a) return null;
  return h('button', { type: 'button', class: 'linkbtn', onclick: () => { setRole([a], 'mine'); runAnalysis(); cache.key = ''; save(); render(); toast('Afgevinkt'); } }, 'Dit was mijn training');
}
// Deed je vandaag al iets stevigs en staat er nog een zware of lange training, dan vraagt de coach wat er nog bij past.
// Kracht die gewoon in je schema stond, telt niet: daar is al rekening mee gehouden.
function busyToday(t, day) {
  const x = day ? rideOf(day) : null;
  if (!x || state.demo || otherPlan() || x.spec.fn === 'event' || !(hardFn(x.spec.fn, x.spec.phase) || isLongFn(x.spec.fn)) || rideDone(t, x.spec)) return null;
  const gym = day.sessions.find((y) => y.slot === 'gym'); const planned = !!gym && !gym.spec.extra;
  const acts = (actsBy[t] || []).filter((a) => (isRideAct(a) && !isShortRide(a)) || isRunAct(a) || (isGymAct(a) && !planned)).map((a) => ({ ...a, heavy: heavyFeel(a) }));
  if (gym?.spec.extra && byHand(t)) acts.push({ type: 'WeightTraining', moving_time: make(gym.spec).minutes * 60 });
  const min = didEnough(acts); if (!min) return null;
  const when = acts.every((a) => a.start_date_local && a.start_date_local.slice(11, 13) < '12') ? 'vanochtend' : 'vandaag'; const all = (f) => acts.every(f);
  return all(isRunAct) ? `Je liep ${when} al ${fmtHours(min)}` : all(isRideAct) ? `Je fietste ${when} al ${fmtHours(min)}` : all(isGymAct) ? `Je deed ${when} al ${fmtHours(min)} kracht` : `Je trainde ${when} al ${fmtHours(min)}`;
}
// Klaar voor vandaag: je training uit het plan zit erop, of je ging op een dag zonder training.
function doneFor(t, day) {
  const ride = day ? materialize(day).find((x) => x.slot === 'ride') : null;
  return ride ? rideDone(t, ride.spec) : besides(t, day).length > 0;
}
// Kreeg je rit de gewone titel uit de kalender, dan staat hier de training zelf.
const ownName = (a) => (/^(Fietsen|Hardlopen) \d/.test(a.name || '') && state.analysis[a.id]?.name ? showName(state.analysis[a.id].name) : a.name);
const actName = (a) => ownName(a) || (isRunAct(a) ? 'Loop' : /mountain/i.test(a.type) ? 'MTB-rit' : 'Rit');
function didRow(a) {
  if (isHiddenAct(a)) return h('div', { class: 'lens did' }, actRow(a), mineBtn(today(), dayPlan(today())));
  const run = isRunAct(a); const hm = Math.round(a.total_elevation_gain || 0);
  const eff = EFFORTS[effortOf(a)];
  const facts = [eff?.[0], a.distance ? `${num(a.distance / 1000, 1)} km` : null, !run && hm ? `${hm.toLocaleString('nl-NL')} hm` : null].filter(Boolean).join(', ');
  return h('div', { class: 'lens did' },
    h('div', { class: 'lens-h' }, h('h2', {}, actName(a)), h('b', {}, fmtHours(Math.round((a.moving_time || 0) / 60)))),
    h('p', { class: 'lens-s' }, eff ? h('i', { class: `eff z${eff[1]}` }) : null, facts, ' ', chip('gedaan', 'ok')));
}
// Wat er vandaag op je plan staat. first: het is nog niet zover, dit is je eerste training.
function lens(t, day, asked, first = false, tired = false) {
  const list = materialize(day);
  const main = list.find((x) => x.slot === 'ride') || list[0];
  const to = movedTo(day.date); const gone = day.skipped?.length ? day.skipped.map((x) => showName(make(x.spec).name)).join(', ') : '';
  const skipped = gone ? h('p', { class: 'lens-s' }, to && state.overrides[to] ? `${gone} verplaatst naar ${dateFull(to)}` : `Overgeslagen: ${gone}`) : null;
  if (!main) return h('div', { class: 'lens' }, h('div', { class: 'lens-h none' }, h('h2', {}, day.free ? 'Vrij' : skipped ? 'Vandaag rust' : 'Rustdag')),
    day.free ? h('p', { class: 'lens-s' }, tired || !(canExtra(day) || isEve(day.date) || (day.date === today() && strayOn(day.date))) ? `${cap(day.free.name)}.` : `${cap(day.free.name)}. ${extraText(day).replace(' Meer hoeft vandaag niet.', '')}`) : null, skipped); // ben je erg moe, dan geen uitnodiging om toch te gaan
  const done = (x) => (statusOf(t, x)[0] === 'gedaan' ? [' ', chip('gedaan', 'ok')] : null);
  const term = first ? '' : (termOf(main.name).match(/\d+ x \d[^,]*/) || [''])[0];
  const about = [term || null, first ? `je eerste ${main.sport === 'Run' ? 'loop' : 'rit'}` : null, asked ? 'gepland' : null, main.sport === 'Ride' && main.kind !== 'event' ? (main.indoor ? 'binnen' : 'buiten') : null, main.changed ? (main.spec?.extra ? 'extra' : 'aangepast') : null].filter(Boolean).join(', ');
  return h('div', { class: 'lens' },
    h('div', { class: 'lens-h' }, h('h2', {}, showName(main.name)),
      h('b', {}, main.kind === 'event' ? `${kmText(main.spec?.km || mainGoal().km)} km` : fmtHours(shownMin(t, main)))),
    about || main.plus || done(main) ? h('p', { class: `lens-s${main.plus ? ' has-plus' : ''}` }, first ? h('b', { class: 'lens-day' }, cap(`${dayLong(t)} ${dateNice(t)}`)) : null, first ? ' ' : null, cap(about), main.plus ? [' ', plusChip(main)] : null, done(main), first || asked ? null : plusBtn(day, 'linkbtn')) : null,
    main.blocks && main.kind !== 'event' ? profileChart(main.blocks, { run: main.sport === 'Run', tall: innerWidth < 500 ? (innerHeight <= 740 ? 60 : 78) : 112, snug: true }) : null,
    list.filter((x) => x !== main).map((x) => h('p', { class: 'lens-more' }, first ? 'Ook die dag: ' : 'Ook vandaag: ', h('b', {}, withMin({ ...x, minutes: shownMin(t, x) })), done(x))), skipped);
}

// Een vrije feestdag. Met Pasen en Pinksteren staat er een rit klaar voor als je zin hebt; die komt pas in je
// schema en je kalender als je hem toevoegt.
const extraName = (day) => { const x = make(day.extra); return `${showName(x.name)}, ${fmtHours(x.minutes)}`; };
// Morgen je tocht of loop: dan is vandaag om uit te rusten.
const isEve = (date) => !!dayPlan(addDays(date, 1))?.sessions.some((x) => x.spec.fn === 'event');
const canExtra = (day) => !!day.extra && !isEve(day.date) && day.date >= today() && !day.sessions.some((x) => x.slot === 'ride') && !(actsBy[day.date] || []).some((a) => isTrainRide(a) || isRunAct(a));
function extraText(day) {
  if (day.date === today() && strayOn(day.date)) return `Er kwam al een ${/^Rit/.test(extName(strayOn(day.date))) ? 'rit' : 'training'} binnen. Meer hoeft vandaag niet.`;
  if (canExtra(day)) return `Er hoeft niets. Heb je zin, dan is dit een mooie: ${extraName(day)}.`;
  if (isEve(day.date)) return 'Morgen is het zover. Rust vandaag lekker uit en eet goed.';
  return 'Er hoeft niets. Ga je toch, dan is dat mooi meegenomen.';
}
function extraBtn(day, cls = 'btn') {
  if (!canExtra(day)) return null;
  const run = isRunFn(day.extra.fn);
  return h('button', { type: 'button', class: cls, onclick: () => change(day.date, { ride: day.extra }, `Extra ${run ? 'loop' : 'rit'} op ${day.free.name}: ${extraName(day)}`, { noteTitle: `Coach: extra ${run ? 'loop' : 'rit'}` }) }, run ? 'Extra loop toevoegen' : 'Extra rit toevoegen');
}

const leadActs = (lead) => h('div', { class: 'row hero-acts' },
  h('button', { type: 'button', class: 'btn primary', onclick: () => { viewWeek = lead.week.start; openDay = lead.date; tab = 'week'; render(); } }, 'Bekijk je eerste week'));

// Niets gepland, en toch zin: jij kiest fietsen, lopen of gym, in een lengte die bij morgen past. Een eigen route mag ook.
const canAnyway = (t, day) => !!day && !day.sessions.length && !canExtra(day) && !isEve(t) && !hurtNow() && !otherPlan() && t >= state.settings.planStart
  && !(actsBy[t] || []).some((a) => isTrainRide(a) || isRunAct(a));
// Op een krachtdag ook fietsen of lopen: een rustige training erbij, of je volgende training van deze week naar vandaag.
const canBeside = (t, day) => !!day?.sessions.length && !rideOf(day) && !day.free && t >= today() && !isEve(t) && !hurtNow() && !otherPlan()
  && !(actsBy[t] || []).some((a) => isTrainRide(a) || isRunAct(a));
const besideBtn = (t, day, cls = 'btn') => (canBeside(t, day) ? h('button', { type: 'button', class: cls, onclick: () => anywaySheet(t) }, 'Training doen') : null);
function pullBtn(t, day) {
  if (!canBeside(t, day) || shut(t)) return null;
  const next = weekPlan(weekFor(weeks(), t)).days.find((d) => d.date > t && rideOf(d)); const ride = rideOf(next);
  if (!ride || ride.spec.fn === 'event' || (day.indoor && ride.spec.min > indoorLimit(state.settings))) return null;
  const what = isRunFn(ride.spec.fn) ? 'Loop' : 'Rit';
  return h('button', { type: 'button', class: 'btn', onclick: () => moveRide(next, ride, t) }, `${what} van ${dayLong(next.date).toLowerCase()} naar vandaag`);
}
// Zonder koppeling weet Bergop niet wat je op een vrije dag deed. Dan zet je het er zelf bij, tot twee weken terug.
const canLate = (d, day) => !!day && !day.sessions.length && !hasLink() && !state.demo && !otherPlan() && d < today() && d >= addDays(today(), -13) && d >= state.settings.planStart;
function anywaySheet(t) {
  const late = t < today();
  const now = t === today() || late; const fresh = !now || late || freshToday; // over een andere dag weten we nog niet hoe je ervoor staat
  const day = dayPlan(t); const w = weekFor(weeks(), t);
  const next = rideOf(dayPlan(addDays(t, 1))); const big = !!next && (hardFn(next.spec.fn, next.spec.phase) || isLongFn(next.spec.fn) || next.spec.fn === 'event');
  const beside = !late && day.sessions.length > 0; // er staat al kracht
  let what = runGoal() ? 'run' : 'ride'; let indoor = !late && !!day.indoor; let min = 0; const gym = { fn: 'gym', lvl: 0, phase: w?.phase, extra: true };
  const limits = () => { // [minstens, hooguit, voorstel, stap]
    const run = what === 'run'; const top = late ? (run ? 180 : 360) : run ? (fresh && !big ? 45 : 30) : !fresh ? 40 : big || beside || easyWeek(w) ? 60 : 90;
    return [run || late || !fresh ? 20 : 30, !run && indoor ? Math.min(top, indoorLimit(state.settings)) : top, !fresh ? 20 : run ? 30 : late ? 60 : 40, late && !run ? 20 : 10];
  };
  const pick = (label, opts, set) => h('div', { class: `seg3${opts.length === 2 ? ' seg2' : ''}`, role: 'radiogroup', 'aria-label': label }, opts.map(([v, l]) => h('button', { type: 'button', class: 'segb', role: 'radio', 'data-v': String(v), onclick: () => { set(v); draw(); } }, h('span', { class: 'segl' }, l))));
  const sport = pick('Wat wil je doen?', [['ride', 'Fietsen'], ['run', 'Lopen'], beside ? null : ['gym', 'Gym']].filter(Boolean), (v) => { if (v !== what) { what = v; min = limits()[2]; } });
  const place = late || !inside() ? null : pick('Waar rijd je?', [[false, 'Buiten'], [true, 'Binnen']], (v) => { indoor = v; });
  const show = (seg, cur) => [...seg.children].forEach((b) => { const on = b.dataset.v === String(cur); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  const time = h('b', { class: 'step-v', 'aria-live': 'polite' });
  const less = h('button', { type: 'button', class: 'btn', onclick: () => { min -= limits()[3]; draw(); } }, 'Korter');
  const more = h('button', { type: 'button', class: 'btn', onclick: () => { min += limits()[3]; draw(); } }, 'Langer');
  const stepper = h('div', { class: 'stepper' }, less, time, more); const talk = h('p', {}); const hint = h('p', { class: 'hint' });
  const draw = () => {
    const [least, most] = limits(); min = Math.max(least, Math.min(most, min)); const noTime = what === 'gym'; const thing = what === 'run' ? 'loop' : 'rit';
    show(sport, what); if (place) { show(place, indoor); place.hidden = what !== 'ride'; }
    time.textContent = fmtHours(min); less.disabled = min <= least; more.disabled = min >= most; stepper.hidden = noTime;
    talk.textContent = late ? (noTime ? 'Mooi, dan telt je kracht mee.' : `Mooi, dan telt die ${thing} mee. Hoelang was je ongeveer onderweg?`)
      : !fresh ? (noTime ? 'Rust helpt je vandaag het meest. Ga je toch, houd het dan licht.' : 'Rust helpt je vandaag het meest. Wil je toch even weg, houd het dan kort en rustig.')
        : noTime ? (big ? 'Leuk! Houd het licht, dan heb je de dag erna frisse benen voor je training.' : `Leuk! Een rondje langs de apparaten en wat matoefeningen, samen ongeveer ${fmtHours(make(gym).minutes)}.`)
          : big ? 'Leuk! Houd het rustig, dan ben je de dag erna fris voor je training.' : beside ? 'Leuk! Houd het rustig, dan gaat het prima samen met je kracht.' : 'Leuk! Houd het rustig, dan word je er alleen maar beter van.';
    hint.hidden = late || noTime; hint.textContent = hasLink() || state.demo ? 'Liever je eigen route? Ga gewoon, Bergop telt hem vanzelf mee.' : `Liever je eigen route? Zet de ${thing} hier in je schema en vink hem straks af.`;
  };
  min = limits()[2]; draw();
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'any-t' },
    h('h2', { id: 'any-t', tabindex: '-1' }, late ? 'Wat heb je gedaan?' : 'Wat wil je doen?'), sport, place, talk, stepper, hint,
    h('form', { method: 'dialog', class: 'row' },
      h('button', { class: 'btn', value: 'nee' }, late ? 'Niets toevoegen' : 'Niets inplannen'), h('button', { class: 'btn primary', value: 'ja' }, late ? 'Zet erbij' : 'Zet in mijn schema')));
  d.addEventListener('close', () => {
    d.remove(); if (d.returnValue !== 'ja') return;
    const slot = what === 'gym' ? 'gym' : 'ride'; const run = what === 'run'; const thing = run ? 'loop' : 'rit';
    if (slot === 'gym') change(t, { gym }, late ? 'Zelf erbij gezet: krachttraining' : 'Toch krachttraining op een rustdag');
    else change(t, { ride: { fn: run ? 'run' : fresh ? 'z2' : 'recovery', min, lvl: 0, phase: w?.phase, indoor: !run && indoor, extra: true } }, late ? `Zelf erbij gezet: een ${thing} van ${fmtHours(min)}` : `${beside ? `Rustige ${thing} erbij` : `Toch een rustige ${thing} op een rustdag`}, ${fmtHours(min)}`);
    if (late) { setTick(t, slot, true); toast('Goed gedaan, hij staat erin.'); }
  }, { once: true });
  d.addEventListener('click', (e) => { if (e.target === d) d.close('nee'); });
  document.body.append(d); modal(d); d.querySelector('h2').focus();
}

// Het strenge advies van vandaag, zolang je nog niet koos.
let adviceNow = null;
// Het advies voor een dag. Rustiger is nooit langer dan de training die er stond.
function softer(day, verdict, pain) {
  const p = adapt(day, verdict, pain); const was = day.sessions.find((x) => x.slot === 'ride'); if (!p?.ride || !was) return p;
  const max = Math.max(20, Math.floor(make(was.spec).minutes / 5) * 5);
  return p.ride.min > max ? { ...p, ride: { ...p.ride, min: max } } : p;
}
// Opnieuw berekend uit de dag zoals hij nu is: na "Drukke week" is het advies ook korter.
function adviceToday() {
  const day = adviceNow?.t === today() ? dayPlan(adviceNow.t) : null; if (!day) return null;
  return softer({ ...day, sessions: day.sessions.filter((x) => statusOf(day.date, x)[0] !== 'gedaan') }, adviceNow.verdict, adviceNow.pain);
}
const adviceFor = (day, x) => {
  const plan = adviceNow?.t === day.date && !state.overrides[day.date] && dismissedLevel(day.date) == null ? adviceToday() : null;
  if (!plan || !(x.slot in plan)) return '';
  const to = plan[x.slot]; const text = to ? withMin(make(to)) : x.slot === 'gym' ? 'sla over' : 'rust'; return `advies: ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
};
// Twee knoppen onder de coach. Vraagt hij je iets, dan staan ze er stiller bij.
function todayActs(t, day, { open, asked, extra, wait = false, tip = false }) {
  if (!day || otherPlan()) return null;
  const list = materialize(day); const main = list.find((x) => x.slot === 'ride') || list[0];
  const what = !main ? '' : main.ext ? 'de rit' : main.kind === 'event' ? 'je dag' : main.sport === 'Ride' || main.sport === 'Run' ? 'de stappen' : 'de oefeningen';
  const done = list.every((x) => statusOf(t, x)[0] === 'gedaan');
  const ticked = main && !state.demo && ((main.slot === 'gym' ? byHand(t) : handRide(t)) || (hasLink() && statusOf(t, main)[0] === 'gedaan'));
  const cls = asked || ticked ? 'linkbtn' : 'btn'; // al afgevinkt: dan is er hooguit nog één ding te doen
  const tick = (!hasLink() || main?.slot === 'gym') && !state.demo && main && !done && statusOf(t, main)[0] !== 'gedaan' ? h('button', { type: 'button', class: cls, onclick: () => { stepsPick = { t, on: false }; setTick(t, main.slot, true); scrollTo(0, 0); document.querySelector('.hero-acts button')?.focus({ preventScroll: true }); } }, 'Gedaan') : null;
  const more = !tick && (!hasLink() || (main && statusOf(t, main)[0] === 'gedaan')) && !state.demo ? list.find((x) => x !== main && statusOf(t, x)[0] !== 'gedaan') : null;
  const also = more ? h('button', { type: 'button', class: asked ? cls : 'btn primary', onclick: () => { setTick(t, more.slot, true); } }, `${more.kind === 'gym' ? 'Kracht' : 'Oefeningen'} ook gedaan`) : null;
  const mine = main && (main.slot === 'gym' ? byHand(t) : handRide(t)) ? h('button', { type: 'button', class: cls, onclick: () => setTick(t, main.slot, false) }, 'Toch niet gedaan') : null;
  const other = changes(t, day, extra);
  const plus = asked || main ? null : extraBtn(day, 'btn primary') || (canAnyway(t, day) ? h('button', { type: 'button', class: 'btn', onclick: () => anywaySheet(t) }, 'Toch trainen') : null);
  const both = !asked && done && main ? besideBtn(t, day) : null; // je kracht zit erop en je wilt ook nog fietsen
  const none = !main && other.length === 1 && other[0] === extra; // op een vrije dag of rustdag doet een blessure er niet toe: dan geen knop
  return h('div', { class: `row hero-acts${asked ? ' quiet' : ''}${ticked && !asked ? ' ticked' : ''}` },
    ticked ? also : null, plus, main && !wait && !stepsOver(t, list) ? h('button', { type: 'button', class: `${cls}${asked || ticked || done || open || also ? '' : ' primary'}`, 'aria-expanded': String(open), onclick: () => {
      stepsPick = { t, on: !open }; render(); if (!open) jumpTo('.roadbook');
    } }, `${open ? 'Verberg' : 'Bekijk'} ${what}`) : null, ticked ? null : also, tick || mine, both,
    other.length && !none && !(done && list.length) && !tip ? h('button', { type: 'button', class: cls, onclick: () => otherSheet(t, extra) }, 'Vandaag anders') : null);
}
// Alles wat je vandaag kunt veranderen, bij elkaar.
// Eerst wat je het vaakst nodig hebt; de rest zit onder 'Meer keuzes'.
// Kracht erbij op een dag met een rit of loop. Hij gaat ook naar je kalender.
function gymPlus(t, day) {
  if (!rideOf(day) || day.sessions.some((x) => x.slot === 'gym') || rideOf(day).spec.fn === 'event' || isEve(t) || hurtNow() || (actsBy[t] || []).some(isGymAct)) return null;
  return h('button', { type: 'button', class: 'btn', onclick: () => change(t, { gym: { fn: 'gym', lvl: 0, phase: weekFor(weeks(), t)?.phase, extra: true } }, 'Kracht erbij gezet') }, 'Kracht erbij');
}
// Kracht of matoefeningen vandaag niet doen. Zonder vraag vooraf: met 'Terug naar het plan' staat hij er weer.
function gymOff(t, day) {
  const gym = day.sessions.find((x) => x.slot === 'gym'); const own = gym && materialize(day).find((x) => x.slot === 'gym');
  if (!own || statusOf(t, own)[0] === 'gedaan') return [];
  const name = make(gym.spec).name;
  return [h('button', { type: 'button', class: 'btn', onclick: () => change(t, { gym: null }, `${name} overgeslagen`) }, gym.spec.fn === 'gym' ? 'Kracht overslaan' : 'Oefeningen overslaan'), moveGym(day, gym, { label: `${gym.spec.fn === 'gym' ? 'Kracht' : 'Oefeningen'} naar andere dag…` })];
}
function changes(t, day, extra) {
  const ride = canRun(day); const own = day.sessions.find((x) => x.slot === 'ride');
  const main = own && own.spec.fn !== 'event' && !rideDone(t, own.spec) ? own : null;
  const [easy, ...feller] = ride ? easierBtns(day) : []; const swaps = ride ? swapBtns(day) : [];
  const [gymSkip, gymMove] = gymOff(t, day); const lone = !own; // alleen kracht vandaag: dan staat overslaan vooraan
  const first = [
    lone ? [gymSkip, gymMove] : null, plusBtn(day), ride ? longerBlock(day) : null, ride ? insideBtn(day) : null, easy, gymPlus(t, day), besideBtn(t, day), pullBtn(t, day),
    main ? [h('button', { type: 'button', class: 'btn', onclick: () => skipAhead(t) }, isRunFn(main.spec.fn) ? 'Loop overslaan' : 'Rit overslaan'), moveMenu(day, main)] : null, lone ? null : gymSkip, extra,
  ].flat().filter(Boolean);
  const rest = [state.overrides[t] && !state.overrides[t].frozen ? h('button', { type: 'button', class: 'btn', onclick: () => undoDay(t) }, 'Terug naar het plan') : null, feller, swaps, lone ? null : gymMove,
    day.sessions.length ? shortOption(t, day) : null, ride ? rouvyWhy(day) : null,
  ].flat().filter(Boolean);
  return first.length < 2 || rest.length < 2 ? [...first, ...rest] : [...first, h('details', { class: 'more' }, h('summary', {}, 'Meer keuzes'), h('div', { class: 'stack' }, rest))];
}
function otherSheet(t, extra) {
  const d = h('dialog', { class: 'sheet other-sheet', 'aria-labelledby': 'other-t' },
    h('h2', { id: 'other-t', tabindex: '-1' }, 'Wat wil je vandaag anders?'),
    h('div', { class: 'stack' }, changes(t, dayPlan(t), extra),
      h('button', { type: 'button', class: 'linkbtn' }, 'Niets veranderen')));
  d.querySelector('.stack').addEventListener('change', (e) => { if (e.target.dataset.keys) return; d.close(); d.remove(); }, true); // met de pijltjes loop je nog door de lijst
  // Eerst dit venster dicht, dan pas wat de knop doet: die opent vaak zelf een venster.
  d.querySelector('.stack').addEventListener('click', (e) => { if (e.target.closest('button')) { d.close(); d.remove(); } }, true);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d); modal(d); d.querySelector('h2').focus();
}

// ---- trainen met een andere app: Bergop laat zien wat je deed, niet wat je moet doen.

function actRow(a, { day = false } = {}) {
  if (isHiddenAct(a)) { // geen "0 min": dat lijkt op een fout
    const what = extName(a).split(' ')[0]; const d = (a.start_date_local || '').slice(0, 10);
    return h('details', { class: 'act act-ext' },
      h('summary', {}, h('span', { class: 'act-n' }, `${what} via extern`), h('span', { class: 'act-f' }, `${day && d ? `${cap(dayShort(d))} ${dateNice(d)}. ` : ''}Bergop mag deze niet lezen.`)),
      h('p', { class: 'act-f' }, `Strava geeft hem niet door, dus de uren tellen niet mee. ${what === 'Rit' ? 'Met MyWhoosh, je horloge of je fietscomputer' : 'Met je horloge'}, gekoppeld aan intervals.icu, lukt het wel.`));
  }
  const run = isRunAct(a); const ride = isRideAct(a);
  const hm = Math.round(a.total_elevation_gain || 0);
  const load = Math.round(a.icu_training_load || 0);
  const facts = [
    day ? cap(`${dayShort(a.start_date_local.slice(0, 10))} ${dateNice(a.start_date_local.slice(0, 10))}`) : null,
    (run || ride) && a.distance ? `${num(a.distance / 1000, 1)} km` : null,
    ride && hm ? `${hm.toLocaleString('nl-NL')} hm` : null,
    a.average_heartrate ? `hartslag ${Math.round(a.average_heartrate)}` : null,
    load ? `belasting ${load}` : null,
  ].filter(Boolean);
  return h('div', { class: 'act' },
    h('p', { class: 'act-n' }, ownName(a) || (run ? 'Loop' : ride ? 'Rit' : 'Training')),
    h('p', { class: 'act-t' }, fmtHours(Math.round((a.moving_time || 0) / 60))),
    facts.length ? h('p', { class: 'act-f' }, facts.join(', ')) : null);
}

function otherAdvice(verdict) {
  if (verdict.level === 'groen') return null;
  return h('section', { class: `advice lv-${verdict.level}` },
    h('h2', {}, verdict.title), h('p', {}, `${verdict.reasons.map(plainReason).join('. ')}.`),
    h('p', { class: 'effect' }, (actsBy[today()] || []).some((a) => isHiddenAct(a) || isTrainRide(a) || isRunAct(a)) ? 'Je was vandaag al bezig. Neem de rest van de dag rust.' : verdict.level === 'oranje'
      ? `Staat er in ${planApp()} iets zwaars, kies dan een lichtere training.`
      : `Kijk of je training in ${planApp()} lichter kan, of sla hem vandaag over.`));
}

function otherToday(t, day, calm = false) { // calm: de coach vraagt om rust, dan hoeft er niets binnen te komen
  const goals = day ? materialize(day) : [];
  const acts = actsBy[t] || [];
  if (!goals.length && !acts.length && ((!hasLink() && !state.demo) || calm)) return null; // eerst koppelen, dat staat erboven
  return h('section', { class: 'roadbook other' },
    goals.map((x) => sessionRow(t, x, { detail: true })),
    goals.length ? null : h('div', { class: 'other-top' },
      h('h2', {}, acts.length ? 'Vandaag gedaan' : 'Vandaag nog niets binnen'),
      acts.length ? null : h('p', {}, api || state.demo
        ? 'Zodra je klaar bent en je activiteit in intervals.icu staat, zie je hem hier.'
        : 'Koppel intervals.icu, dan zie je hier wat je gedaan hebt.')),
    acts.map((a) => actRow(a)));
}

// Eén kalenderweek (maandag t/m zondag), los van een schema.
function weekDone(start) {
  const sum = { min: 0, load: 0, km: 0, hm: 0 };
  for (let i = 0; i < 7; i++) {
    for (const a of actsBy[addDays(start, i)] || []) {
      sum.min += (a.moving_time || 0) / 60; sum.load += a.icu_training_load || 0;
      if (isRideAct(a) || isRunAct(a)) sum.km += (a.distance || 0) / 1000;
      if (isRideAct(a)) sum.hm += a.total_elevation_gain || 0;
    }
  }
  return sum;
}

// Je doelen op een rij, met hoe lang het nog duurt. Dat werkt ook zonder koppeling.
function aheadCard(t) {
  const s = state.settings; const list = [...midGoals(s), { name: s.eventName, date: s.eventDate, km: s.eventKm }].filter((g) => g.date && g.date >= t).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!list.length) return null;
  const far = (d) => { const n = daysBetween(t, d); return n === 0 ? 'vandaag' : n === 1 ? 'morgen' : n < 14 ? `over ${n} dagen` : `over ${Math.round(n / 7)} weken`; };
  return card('Hier werk je naartoe', h('ul', { class: 'ahead' }, list.map((g) => h('li', {}, h('b', {}, g.name), h('span', {}, `${cap(dayShort(g.date))} ${dateNice(g.date)}, ${far(g.date)}${g.km ? `, ${kmText(g.km)} km` : ''}`)))));
}
function viewWeekOther() {
  if (!hasLink() && !state.demo && !data.acts.length) return [aheadCard(today()), state.keyGone ? card('Week', h('p', {}, 'Log opnieuw in, dan zie je hier je ritten en lopen.')) : linkLine('Week', `Je trainingen staan in ${planApp()}. Na het koppelen zie je hier per week je uren en je kilometers, naast die van de week ervoor.`)].filter(Boolean);
  const t = today(); const cur = weekStart(t);
  const first = addDays(weekStart(addDays(t, -120)), 7); // zover gaan de opgehaalde activiteiten terug
  const start = !viewWeek || viewWeek > cur ? cur : viewWeek < first ? first : viewWeek;
  const go = (k) => { viewWeek = addDays(start, k * 7); render(); };
  const sum = weekDone(start); const before = weekDone(addDays(start, -7));
  const s = state.settings;
  const goals = [...midGoals(s), { name: s.eventName, date: s.eventDate, km: s.eventKm }];
  const days = [...Array(7)].map((_, i) => addDays(start, i));
  const hid = days.flatMap((d) => actsBy[d] || []).filter(isHiddenAct).length; // die ontbreken in het weektotaal
  return [
    h('div', { class: 'weeknav' },
      h('button', { class: 'btn', 'aria-label': 'Week terug', disabled: start <= first, onclick: () => go(-1) }, chevron('M15 5l-7 7 7 7')),
      h('div', { class: 'center' },
        h('h1', { class: 'strong' }, start === cur ? 'Deze week' : start === addDays(cur, -7) ? 'Vorige week' : `Week van ${dateNice(start)}`),
        h('div', { class: 'muted small' }, `${dateNice(start)} tot ${dateNice(addDays(start, 6))}`)),
      h('button', { class: 'btn', 'aria-label': 'Week vooruit', disabled: start >= cur, onclick: () => go(1) }, chevron('M9 5l7 7-7 7'))),
    h('section', { class: 'fields' },
      tile('Getraind', fmtHours(Math.round(sum.min)), start > first ? `week ervoor ${fmtHours(Math.round(before.min))}` : ''),
      tile('Afstand', `${Math.round(sum.km)} km`, start > first ? `week ervoor ${Math.round(before.km)} km` : ''),
      tile(['Belasting', infoBtn('load')], String(Math.round(sum.load)), start > first ? `week ervoor ${Math.round(before.load)}` : '')),
    hid ? h('p', { class: 'small muted act-miss' }, strayText(hid)) : null,
    h('div', { class: 'days' }, days.map((d) => {
      const acts = actsBy[d] || []; const goal = goals.filter((g) => g.name && g.date === d);
      return h('div', { class: `day${d === t ? ' today' : ''}` }, h('div', { class: 'day-h still' },
        h('span', { class: 'day-d' }, dayShort(d), h('small', {}, dateNice(d))),
        h('div', { class: 'day-s' },
          goal.map((g) => h('p', { class: 'act-goal' }, `${g.name}${g.km ? `, ${kmText(g.km)} km` : ''}`)),
          acts.map((a) => actRow(a)),
          acts.length || goal.length ? null : h('span', { class: 'muted' }, d > t ? '–' : d === t ? 'nog niets' : 'niets gedaan'))));
    })),
    start < cur ? null : h('p', { class: 'small muted cal-auto' }, `Wat je nog gaat doen, zie je in ${planApp()}.`),
  ];
}

// Rustige afzender onderaan het voorblad, als een stempel in een topboek.
function signature() {
  return h('footer', { class: 'sig' },
    svgEl('svg', { viewBox: '0 0 24 12', width: 24, height: 12, 'aria-hidden': 'true' },
      svgEl('path', { d: 'M1 11 L8 3 L12 7 L16 1 L23 11', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })),
    h('p', {}, 'Gemaakt door Ketje, samen met Claude'),
    h('button', { type: 'button', class: 'sig-v', 'aria-label': `${versionLabel(versionState)}. Bekijk wat er nieuw is`, onclick: () => newsSheet() }, versionLabel(versionState)));
}

// Nieuw in Bergop: komt één keer vanzelf, en daarna als je onderaan op de versie tikt.
const NEWS_KEY = 'bergop.news';
function newsSeen() { try { localStorage.setItem(NEWS_KEY, String(NEWS)); } catch { /* privémodus */ } }
// seen: wat je al zag. Tik je zelf op de versie, dan zie je alles.
function newsSheet(seen = 0, auto = false) {
  const log = newsLog({ freeLong: !state.settings.longFit, other: otherPlan(), ext: data.acts.some(isHiddenAct), linked: hasLink() || state.demo, cal: state.settings.autoSync !== false, rouvy: canRouvy(), run: runGoal(), gym: !noGym(state.settings) && state.settings.gymMode !== 'mat', plus: plusWeeks().length > 0, hurt: !!inj() && !state.demo, advice: adviceFits() }, seen);
  if (!log.length) return newsSeen(); // niets wat jou aangaat
  const lead = (auto && log.find(([v]) => v === NEWS)) || log[0]; const rest = log.filter((x) => x !== lead); // komt het vanzelf, dan het grote nieuws eerst
  const list = (points) => h('ul', {}, points.map(([head, text]) => h('li', {}, h('b', {}, head), h('span', {}, text))));
  const d = h('dialog', { class: 'sheet news-sheet', 'aria-labelledby': 'news-t' },
    h('div', { class: 'news-top' }, h('h2', { id: 'news-t', tabindex: '-1' }, 'Nieuw in Bergop'), h('form', { method: 'dialog' }, h('button', { class: 'linkbtn' }, 'Sluit'))),
    list(lead[1]), rest.length ? h('details', { class: 'more' }, h('summary', {}, lead === log[0] ? 'Eerder nieuw' : 'Meer nieuws'), list(rest.flatMap(([, points]) => points))) : null,
    h('form', { method: 'dialog' }, h('button', { class: 'btn primary' }, 'Aan de slag')));
  d.addEventListener('close', () => { newsSeen(); d.remove(); });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d); modal(d); d.querySelector('h2').focus();
}
// Alleen als je rustig op Vandaag staat; anders de volgende keer dat je de app opent.
function newsOnce(own) {
  let seen = null;
  try { seen = localStorage.getItem(NEWS_KEY); } catch { return; /* privémodus: dan zou het elke keer komen */ }
  if (!own) return newsSeen();
  if (newsDue(seen, own) && !leaving && !signedOut && !state.demo && tab === 'vandaag' && !document.querySelector('dialog[open], .landing')) newsSheet(seen, true);
}

function rugSection(t, rug, cur, { compact }) {
  const setRug = (k) => {
    if (cur === k) return;
    const store = state.demo ? demoMem.checkins : state.checkins;
    store[t] = { ...(store[t] || {}), rug: RUG[k].value };
    save(); log(inj(), `${Inj()} ${RUG[k].label.toLowerCase()}`, t); render();
    if (compact) jumpTo('.rug'); // de blessure en het advies staan nu boven je training
  };
  const since = cur ? (rug.since === t ? 'vandaag' : `sinds ${dateFull(rug.since)}`) : null;
  return h('section', { class: `sec rug${compact ? ' compact' : ''}` },
    injuryHead(inj(), true),
    h('div', { class: 'seg3', role: 'radiogroup', 'aria-label': `Hoe is je ${inj()}` }, Object.entries(RUG).map(([k, r]) => h('button', {
      class: `segb rug-${k}${cur === k ? ' on' : ''}`, role: 'radio', 'aria-label': `${r.label}: ${r.hint}`, 'aria-checked': cur === k ? 'true' : 'false', onclick: () => setRug(k),
    }, h('span', { class: 'segl' }, r.label), compact ? null : h('span', { class: 'segh' }, r.hint)))),
    h('p', { class: 'hint' }, cur
      ? `${RUG[cur].label} ${since}. Blijft staan tot je het aanpast.`
      : `Kies hoe je ${inj()} is. Dat blijft staan tot je het aanpast. Is het over? Zet dan de schakelaar hierboven uit.`),
    state.demo && compact ? h('p', { class: 'hint' }, 'Voorbeeld: tik op Matig of Slecht en zie wat de coach voorstelt.') : null,
    cur === 'goed' && !state.demo && goodFor(rug.since, state.settings.injury?.keep, t) ? h('div', { class: 'inj-ask', role: 'group', 'aria-labelledby': 'inj-ask' },
      h('p', { id: 'inj-ask' }, `Je ${inj()} is al ${daysBetween(rug.since, t)} dagen goed. Kan de blessure uit?`),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', onclick: () => setInjury(false) }, 'Ja, zet uit'),
        h('button', { type: 'button', class: 'btn', onclick: () => { state.settings.injury = { ...state.settings.injury, keep: t }; settingsChanged(); jumpTo('.rug'); } }, 'Nog niet'))) : null);
}
// De kop met de schakelaar. In de demo is de blessure een voorbeeld: dan geen schakelaar.
function injuryHead(word, on) {
  return h('div', { class: 'inj-head' }, h('h2', {}, `Je ${word}`),
    state.demo ? null : h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': `De coach let op je ${word}`, onclick: () => setInjury(!on) }));
}
function injuryOffRow() {
  const word = injuryWord({ injury: { ...state.settings.injury, on: true } });
  return h('section', { class: 'sec rug compact off' }, injuryHead(word, false), h('p', { class: 'hint' }, 'Uit. De coach houdt er geen rekening meer mee. Later weer last? Zet hem aan bij Instellen, onder Blessure.'));
}
// Geeft je horloge geen slaapscore en geen Body Battery, dan vraagt de app het zelf: één tik, elke ochtend opnieuw. Niet invullen mag.
const SLEPT = { goed: ['Goed', 'uitgerust wakker'], matig: ['Matig', 'onrustig'], slecht: ['Slecht', 'gebroken'] };
let sleepOpen = false;
function sleepSection(t, cur, charged = null) {
  const set = (k) => {
    sleepOpen = false;
    if (cur !== k) {
      state.checkins[t] = { ...(state.checkins[t] || {}), sleep: k };
      // Alleen de laatste twee maanden bewaren; je blessure blijft staan.
      for (const [d, c] of Object.entries(state.checkins)) if (c?.sleep && daysBetween(d, t) > 60) { delete c.sleep; if (!Object.keys(c).length) delete state.checkins[d]; }
      delete state.dismissed[t]; // nieuw nieuws: dan mag de coach opnieuw iets voorstellen
      save(); log('slaap', `${SLEPT[k][0]} geslapen`, t); restNow();
    }
    render();
    document.querySelector('.slept button')?.focus({ preventScroll: true });
  };
  if (charged && !cur) return null; // je batterij staat al bij je cijfers, daar hoeft geen vraag bij
  if (cur && !sleepOpen) {
    const line = `Slaap: ${SLEPT[cur][0].toLowerCase()}.`; // de coach zegt hierboven al hoe je sliep
    return h('section', { class: 'sec slept done' }, cur === 'slecht' ? null : h('p', {}, line), // slecht: dat zegt de coach al
      h('button', { type: 'button', class: 'linkbtn', 'aria-label': 'Wijzig hoe je sliep', onclick: () => { sleepOpen = true; render(); (document.querySelector('.slept .on') || document.querySelector('.slept .segb'))?.focus({ preventScroll: true }); } }, cur === 'slecht' ? 'Wijzig hoe je sliep' : 'Wijzig'));
  }
  return h('section', { class: 'sec rug compact slept' },
    h('h2', { id: 'slept-q' }, 'Hoe heb je geslapen?'),
    h('div', { class: 'seg3', role: 'radiogroup', 'aria-labelledby': 'slept-q' }, Object.entries(SLEPT).map(([k, [l, hint]]) => h('button', {
      type: 'button', class: `segb rug-${k}${cur === k ? ' on' : ''}`, role: 'radio', 'aria-label': `${l}: ${hint}`, 'aria-checked': cur === k ? 'true' : 'false', onclick: () => set(k),
    }, h('span', { class: 'segl' }, l), h('span', { class: 'segh' }, hint)))),
    h('button', { type: 'button', class: 'linkbtn', onclick: () => infoDialog('slept') }, 'Hoe kies ik?'));
}
// Geblesseerd geraakt terwijl je plan al loopt: direct vanaf Vandaag doorgeven.
function injuryBtn() {
  return h('section', { class: 'sec inj-new' },
    h('button', { type: 'button', class: 'btn', onclick: injurySheet }, 'Ik heb een blessure'));
}
function setInjury(on) {
  const s = state.settings; const word = injuryWord({ injury: { ...s.injury, on: true } });
  s.injury = { ...s.injury, on, offAt: on ? null : today() }; s.injuryAsked = true;
  delete state.dismissed[today()]; // andere situatie: dan mag de coach opnieuw iets voorstellen
  log('instellingen', `${cap(word)}: blessure ${on ? 'aan' : 'uit'}`, today()); settingsChanged();
  toast(on ? `De coach let weer op je ${word}` : 'Uit. De coach houdt er geen rekening meer mee');
  document.querySelector('.rug .switch')?.focus({ preventScroll: true });
}
function injurySheet() {
  const old = state.settings.injury || {};
  let kind = (state.settings.injuryAsked && old.kind) || ''; let level = '';
  const name = h('input', { type: 'text', value: old.name || '', placeholder: 'Bijvoorbeeld hamstring' });
  const nameF = h('label', { class: 'field' }, h('span', {}, 'Hoe noem je het?'), name);
  nameF.hidden = kind !== 'anders';
  const sel = h('select', { onchange: (e) => { kind = e.target.value; nameF.hidden = kind !== 'anders'; draw(); } },
    h('option', { value: '', selected: !kind, disabled: true }, 'Kies je blessure'), injuryKinds(state.settings).map((k) => h('option', { value: k, selected: kind === k }, k === 'anders' ? 'Iets anders' : cap(k))));
  const seg = h('div', { class: 'seg3 seg2', role: 'radiogroup', 'aria-label': 'Hoe erg is het vandaag' });
  const what = h('p', { class: 'small' });
  const send = h('button', { class: 'btn primary', value: 'ja' }, 'Geef door');
  const draw = () => {
    send.disabled = !kind || !level; what.hidden = !level;
    seg.replaceChildren(...['matig', 'slecht'].map((k) => h('button', {
      class: `segb rug-${k}${level === k ? ' on' : ''}`, type: 'button', role: 'radio', 'aria-checked': level === k ? 'true' : 'false',
      onclick: () => { level = k; draw(); seg.querySelector('.on').focus(); },
    }, h('span', { class: 'segl' }, RUG[k].label), h('span', { class: 'segh' }, RUG[k].hint))));
    what.textContent = otherPlan() ? `Bergop past je training in ${planApp()} niet aan. ${level === 'slecht' ? 'Sla hem vandaag liever over.' : 'Kies daar vandaag iets rustigs.'}` : level === 'slecht' ? 'De coach stelt voor om vandaag niet te fietsen of te lopen, hooguit matoefeningen.' : 'De coach stelt voor om het vandaag rustig te houden: geen intervallen en niet lopen.';
  };
  draw();
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'inj-t' },
    h('h2', { id: 'inj-t', tabindex: '-1' }, 'Waar heb je last van?'),
    h('label', { class: 'field' }, h('span', {}, 'Welke blessure'), sel), nameF,
    h('div', { class: 'field' }, h('span', {}, 'Hoe erg is het vandaag?'), seg), what,
    h('p', { class: 'muted small' }, 'Vanaf nu vraagt de app op Vandaag hoe het gaat. Bergop is geen arts of fysiotherapeut. Bij pijn die blijft of erger wordt: laat het nakijken.'),
    h('form', { method: 'dialog', class: 'row' },
      h('button', { class: 'btn', value: 'nee' }, 'Annuleren'),
      send));
  d.addEventListener('close', () => {
    d.remove();
    if (d.returnValue !== 'ja' || !kind || !level) return;
    const t = today();
    state.settings.injury = { ...old, on: true, kind, name: name.value.trim() }; state.settings.injuryAsked = true;
    state.checkins[t] = { ...(state.checkins[t] || {}), rug: RUG[level].value };
    delete state.dismissed[t]; // nieuw nieuws: ook na "Houd het plan" komt er weer een voorstel
    log(inj(), `${Inj()} ${RUG[level].label.toLowerCase()}`, t); settingsChanged();
  });
  d.addEventListener('click', (e) => { if (e.target === d) d.close('nee'); });
  document.body.append(d);
  modal(d);
  d.querySelector('h2').focus();
}

// Heb je vandaag al getraind, dan kloppen je metingen van vanochtend niet meer.
const trained = (t) => (actsBy[t] || []).some((a) => isTrainRide(a) || isRunAct(a) || isGymAct(a));
// Is je training van vandaag klaar? Alleen kracht gedaan en staat er nog een rit, dan nog niet.
const finished = (t) => {
  const day = otherPlan() ? null : dayPlan(t); const ride = day ? materialize(day).find((x) => x.slot === 'ride') : null;
  return ride ? rideDone(t, ride.spec) : trained(t) || byHand(t);
};

// Wat je horloge van je nacht mat, als ene korte regel onder je cijfers.
const nightLine = ({ sleepH, sleepScore, charged }) => (sleepH != null && sleepH < 6 ? `Je sliep ${fmtHours(Math.round(sleepH * 60))}`
  : sleepScore != null ? `Je slaapscore is ${Math.round(sleepScore)}`
    : charged ? `Batterij tot ${Math.round(charged.value)}, normaal ${Math.round(charged.normal)}` : null);
// De proef in je warming-up, met je eigen getallen.
const testText = (x) => `Rijd na een paar rustige minuten 10 minuten op ${x.watts} watt. Normaal is je hartslag dan rond ${x.hr}. Komt hij boven ${x.max}, rijd dan rustig uit. Anders doe je je blokken.`;

// Waarschuwt een meting bij jou vaak te vroeg? Dan stelt de coach een ruimere grens voor.
const rideBeats = () => { const out = {}; for (const x of Object.values(state.analysis)) if (x.beat) out[x.date] = out[x.date] === 'moe' ? 'moe' : x.beat; return out; };
function limitAsk(t, limits) {
  if (state.demo || !hasLink()) return null;
  const w = widen(state.days, rideBeats(), state.limits, state.limitAsked);
  if (!w) return null;
  const L = LIMITS[w.key]; const now = limits[w.key];
  const answer = (yes) => {
    state.limitAsked[w.key] = t; if (yes) state.limits[w.key] = true;
    log('advies', yes ? `${L.name} waarschuwt voortaan ${L.text(now + L.add)}` : `${L.name}: grens blijft gelijk`, t); render();
  };
  return h('section', { class: 'advice' }, h('h2', {}, `${L.name} waarschuwt vaak te vroeg`),
    h('p', {}, `Bij ${w.early} van de ${w.n} waarschuwingen bleek je niet moe. Zal ik voortaan pas waarschuwen ${L.text(now + L.add)}? Nu is dat ${L.text(now)}.`),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', onclick: () => answer(true) }, 'Ja, doe dat'), h('button', { type: 'button', class: 'btn', onclick: () => answer(false) }, 'Laat zo')));
}
function limitCard(t) {
  const keys = Object.keys(LIMITS).filter((k) => state.limits[k]);
  if (state.demo || !keys.length) return null;
  const now = ownLimits(data.wellness, t, state.limits);
  return card('Je eigen grenzen', ...keys.map((k) => h('p', {}, `${LIMITS[k].name} waarschuwt ${LIMITS[k].text(now[k])}. `,
    h('button', { type: 'button', class: 'linkbtn', onclick: () => { delete state.limits[k]; state.limitAsked[k] = t; log('advies', `${LIMITS[k].name}: terug naar de gewone grens`, t); render(); } }, 'Terugzetten'))));
}

function adviceSection(t, day, verdict, proposal, { declined, strict, test = null, other = null }) {
  const ov = state.overrides[t];
  const reasons = verdict.reasons.length ? h('p', { class: 'hint' }, `${verdict.reasons.map(plainReason).join('. ')}.`) : null;

  if (proposal) {
    const before = day ? materialize(day) : [];
    const lines = [];
    for (const slot of ['ride', 'gym']) {
      if (!(slot in proposal)) continue;
      const old = before.find((x) => x.slot === slot);
      const neu = proposal[slot] ? make(proposal[slot]) : null;
      lines.push(h('li', {},
        h('span', { class: 'swap-old' }, h('span', { class: 'sr' }, 'In plaats van '), h('s', {}, old ? withMin(old) : '–')),
        h('b', {}, neu ? showName(neu.name) : slot === 'ride' ? 'Rustdag' : 'Geen gym'), neu ? h('span', { class: 'swap-t' }, h('span', { class: 'sr' }, ', '), fmtHours(neu.minutes)) : null,
        neu?.blocks ? h('span', { class: 'swap-prof' }, profileChart(neu.blocks, innerWidth >= 1000 ? { run: neu.sport === 'Run', tall: 100 } : { mini: true, run: neu.sport === 'Run' })) : null));
    }
    const toBike = proposal.ride && !isRunFn(proposal.ride.fn) && before.some((x) => x.slot === 'ride' && x.sport === 'Run');
    const softer = ['ride', 'gym'].filter((x) => x in proposal).map((x) => (proposal[x] ? `${withMin(make(proposal[x]))}${x === 'ride' && toBike ? ', in plaats van lopen' : ''}` : x === 'ride' ? 'een rustdag' : 'geen gym'));
    // Niet alleen waarom, ook wat de wijziging voor je doet.
    const effects = [];
    for (const slot of ['ride', 'gym']) {
      if (!(slot in proposal)) continue;
      const old = before.find((x) => x.slot === slot);
      const neu = proposal[slot] ? make(proposal[slot]) : null;
      if (slot === 'ride' && !neu) effects.push('Van een dag rust word je niet minder fit.');
      else if (slot === 'gym' && !neu) effects.push(inj() ? `Geen gym vandaag, zodat je ${inj()} rust krijgt.` : 'Geen gym vandaag.');
      else if (slot === 'gym' && neu && proposal.ride !== null) effects.push(`Rustig bewegen in plaats van belasten: dat helpt je ${inj() || 'lijf'} nu meer.`);
    }
    const soft = verdict.reasons.map(plainReason).filter((x) => !(inj() && x === `${Inj()} is gevoelig`) && !(inj() && [`Je ${inj()} is gevoelig`, `Je ${inj()} doet pijn`].includes(x))); // dat zegt de coach er al boven
    // Overslaan of kort en rustig: wat de coach aanraadt staat vooraan, de andere keuze ernaast.
    const way = (p) => { const x = p.ride ? make(p.ride) : null; const mat = 'gym' in p ? p.gym : before.find((y) => y.slot === 'gym'); if (!x && mat) return `Doe alleen de ${(mat.fn || mat.kind) === 'gym' ? 'kracht' : 'matoefeningen'}`; return x ? `Doe de ${showName(x.name).toLowerCase()}` : 'Neem een rustdag'; };
    if (other?.ride && inj()) effects.push('Ga je toch even, houd het dan heel licht en stop als het pijn doet.');
    const decline = () => { state.dismissed[t] = { level: verdict.level, ...(verdict.busy ? { busy: true } : {}) }; save(); log('advies', `Advies niet toegepast: ${verdict.reasons.join(', ')}`, t); render(); document.querySelector('.hero-acts button')?.focus({ preventScroll: true }); };
    const tryIt = () => { state.dismissed[t] = { level: verdict.level, test: true }; save(); log('advies', `Eerst de proef in de warming-up: ${testText(test)}`, t); render(); };
    // Een slechte nacht: dan zeggen de knoppen genoeg. Speelt je blessure mee, dan legt de coach het wel uit.
    const night = !strict && !!(proposal.ride || proposal.gym) && (!!verdict.busy || verdict.reasons.some((x) => /geslapen|Body Battery/.test(x)) && verdict.reasons.every((x) => /geslapen|Body Battery|^HRV|artslag|ermoeid/.test(x)));
    if (strict && strayOn(t) && before.some((x) => x.slot === 'ride')) effects.unshift('Was dit al je training? Vink hem dan eerst af.');
    const lighter = proposal.ride || proposal.gym;
    return h('section', { class: `advice lv-${verdict.level}${night ? ' night' : ''}` },
      h('h2', { class: strict ? '' : 'sr' }, strict ? verdict.title : 'Liever rustiger vandaag?'),
      strict ? [reasons, h('ul', { class: 'swap' }, lines)]
        : night ? null : h('p', { class: 'effect' }, inj() && rugOn(t)?.value >= 4 ? h('span', { class: 'why-s' }, `Je ${inj()} ${rugOn(t).value >= 6 ? 'doet pijn' : 'is gevoelig'}. `) : null, `${soft.length ? `${soft.join('. ')}. ` : ''}Rustiger kan zo: ${'gym' in proposal && !('ride' in proposal) && before.some((x) => x.slot === 'ride') ? `je ${before.find((x) => x.slot === 'ride').sport === 'Run' ? 'loop' : 'rit'} blijft, en in plaats van kracht doe je ` : ''}${softer.map((x) => x[0].toLowerCase() + x.slice(1)).join(' en ')}.`),
      test && !night ? h('p', { class: 'effect' }, h('b', {}, 'Of doe eerst de proef. '), testText(test)) : null,
      strict ? h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', onclick: () => applyProposal(t, proposal, before) }, other || proposal.ride === null ? way(proposal) : 'Rustiger'),
        other ? h('button', { class: 'btn', onclick: () => applyProposal(t, other, before) }, way(other)) : null,
        h('button', { class: 'btn', onclick: decline }, 'Houd het plan'), effects.length ? h('p', { class: 'effect after' }, effects.join(' ')) : null) // je keuze eerst, zodat de knoppen in beeld staan
        : h('div', { class: 'row wrap' }, // je plan is de standaard; niets kiezen is hetzelfde
          ...((keep, easy) => (verdict.busy || checkins()[t]?.sleep === 'slecht' || rugOn(t)?.value >= 4 || verdict.reasons.some((x) => /^(Kort|Onrustig|Slecht) geslapen/.test(x)) ? [easy('btn primary'), 'gym' in proposal && !('ride' in proposal) && proposal.gym && !before.some((x) => x.slot === 'ride') ? h('button', { class: 'btn', onclick: () => applyProposal(t, { gym: null }, before) }, 'Overslaan') : null, keep('btn')] : [keep('btn primary'), test ? h('button', { class: 'btn', onclick: tryIt }, 'Doe de proef') : null, easy('btn')]))( // een slechte nacht, volgens jou of je horloge, of je blessure opspeelt, dan staat rustiger vooraan
            (c) => h('button', { class: c, onclick: decline }, 'Houd het plan'), (c) => h('button', { class: c, onclick: () => applyProposal(t, proposal, before) }, night ? `Rustiger, ${fmtHours(make(lighter).minutes)}` : 'Rustiger'))));
  }

  if (declined && !strict && !state.dismissed[t]?.test) {
    return h('section', { class: 'sec slept done' }, h('p', {}, 'Je houdt vandaag je plan aan.'),
      h('button', { type: 'button', class: 'linkbtn', onclick: () => { delete state.dismissed[t]; save(); render(); } }, 'Wijzig'));
  }
  if (declined) {
    return h('section', { class: `advice lv-${verdict.level}` },
      h('h2', {}, state.dismissed[t]?.test ? 'Eerst de proef, dan je blokken' : 'Je houdt vandaag het plan aan'), reasons,
      state.dismissed[t]?.test && test ? h('p', {}, testText(test)) : null,
      h('div', { class: 'row' }, h('button', { class: 'linkbtn', onclick: () => { delete state.dismissed[t]; save(); log('advies', 'Toch het advies bekijken', t); render(); } }, 'Toch aanpassen')));
  }

  // Zelf aangepast: dat staat bij je training, en terug kan bij "Vandaag anders".
  if (ov && verdict.level === 'groen') return null;
  if (ov) return null; // al aangepast: de coach zegt het boven je training

  // Zonder training valt er niets te kiezen; dat je rust nodig hebt, zegt de coach al. Moet je stoppen, dan staat het er wel.
  if (verdict.level !== 'groen' && (day || verdict.level === 'stop')) {
    return h('section', { class: `advice keep lv-${verdict.level}` }, h('h2', { class: day && !materialize(day).length && verdict.level !== 'stop' ? 'sr' : '' }, verdict.title), reasons,
      day && materialize(day).some((x) => x.slot === 'ride' && x.kind !== 'event') ? h('p', { class: 'effect' }, 'Je training is al rustig en kan zo blijven. Voelt het onderweg niet goed, stop dan.') : null);
  }
  return null;
}

function field3(label, value, sub, warn, key) {
  return h('div', { class: `f3${warn ? ' warn' : ''}` }, h('span', { class: 'f3-l' }, label, key ? infoBtn(key) : null), h('b', { class: 'f3-v' }, Array.isArray(value) ? value : String(value)), h('span', { class: 'f3-s' }, sub));
}

// Hoe het met je gaat in één woord, met een balkje: de dichte stip is vandaag, de open stip gisteren, het streepje je gemiddelde.
// Het oranje deel is waar de coach het rustiger aan wil doen: onder low, of vanaf high. Tik voor uitleg.
function meter({ label, key, word, sub, now, prev, lo, hi, low = null, high = null, mid = null, minutes = false, bad = false }) {
  const known = now != null && Number.isFinite(lo) && hi > lo;
  const warn = bad || (now != null && ((low && now < low) || (high && now >= high)));
  const W = 80; const x = (v) => 5 + Math.min(1, Math.max(0, (v - lo) / (hi - lo))) * (W - 10);
  const bar = known ? svgEl('svg', { viewBox: `0 0 ${W} 14`, class: 'meter', 'aria-hidden': 'true' },
    svgEl('rect', { class: 'm-ok', x: 0, y: 5, width: W, height: 4, rx: 2 }),
    low ? svgEl('rect', { class: 'm-warn', x: 0, y: 5, width: x(low), height: 4, rx: 2 }) : null,
    high ? svgEl('rect', { class: 'm-warn', x: x(high), y: 5, width: W - x(high), height: 4, rx: 2 }) : null,
    mid ? svgEl('line', { class: 'm-mid', x1: x(mid), y1: 1, x2: x(mid), y2: 13 }) : null,
    prev != null ? svgEl('circle', { class: 'm-prev', cx: x(prev), cy: 7, r: 3.2 }) : null,
    svgEl('circle', { class: `m-now${warn ? ' warn' : ''}`, cx: x(now), cy: 7, r: 4.6 })) : null;
  const diff = versus(now, prev, { minutes });
  return h('button', { type: 'button', class: `f3 f3-b${warn ? ' warn' : ''}`, title: `Uitleg: ${INFO[key][0]}`, onclick: () => infoDialog(key, now == null ? '' : `Vandaag: ${sub}.${diff ? ` Dat is ${diff}.` : ''}`) },
    h('span', { class: 'f3-l' }, label), h('b', { class: 'f3-v' }, word), bar, h('span', { class: 'f3-s' }, sub));
}

// ---------------------------------------------------------------- de berg
// Het seizoen als klim: links het dal in januari, rechts de top van je tocht op de
// dag van de tocht. Wat je al gereden hebt is de gele lijn, de stip ben jij.

// Tekening en rekenwerk staan in mountain.js; de landingspagina gebruikt dezelfde berg.
const mainGoal = () => goalInfo(state.settings);
// Trainingsuren per week, zonder je tochten zelf. Met een andere trainingsapp zijn die niet bekend.
const weekMin = (w) => weekPlan(w).days.flatMap((d) => materialize(d)).reduce((n, x) => n + (x.kind !== 'event' ? x.minutes || 0 : 0), 0);
const mountain = (t, plan, zoom = false, trim = !!zoom, big = false, info = null, tell = null, pano = innerWidth >= 1000, pick = null) => drawMountain({ pick, pano, info, tell, zoom, trim, big: big && innerWidth >= 1000, t, plan: otherPlan() ? plan : plan.map((w) => ({ ...w, min: weekMin(w) })), s: state.settings, maps: dayGoals(t), openCourse, midShort, feest: feest(t)?.kind });
const feest = (t) => (state.settings.feest === false ? null : feestOn(t));

// Hoogtemeters uit je ritten.
function climbed(from, to) {
  let m = 0;
  for (const a of data.acts) {
    const d = (a.start_date_local || '').slice(0, 10);
    if (d >= from && d <= to && isRideAct(a)) m += a.total_elevation_gain || 0;
  }
  return Math.round(m);
}

// Hoe laat het is, voor de begroeting en de coach. In de demo altijd ochtend: daar is de dag verzonnen.
const clockHour = () => (state.demo ? 9 : new Date().getHours());
// Hoe de coach je noemt: wat je zelf invulde, anders je voornaam uit intervals.icu.
const callName = () => (state.settings.callName || (state.demo ? '' : (state.athleteName || '').trim().split(/\s+/)[0]) || '').slice(0, 20);

// De feiten waar de coach je om prijst: je week, weken op rij en hoeveel je klom.
function proud(t, onTrack, pick) {
  const all = weeks(); const w = weekFor(all, t);
  const rides = w ? weekPlan(w).days.map((d) => ({ date: d.date, ride: materialize(dayPlan(d.date) || d).find((x) => x.slot === 'ride') })).filter((x) => x.ride) : [];
  const done = rides.filter((x) => x.date <= t && rideDone(x.date, x.ride.spec));
  const sports = new Set(rides.map((x) => x.ride.sport));
  let streak = 0;
  for (const x of all.filter((y) => y.end < t).reverse()) {
    const r = state.reviewed[x.start]; if (!r || r.skipped || !(r.compliance >= 0.85) || weekFacts(x).missed > 1) break; streak += 1;
  }
  const g = mainGoal();
  return proudLine({ pick, onTrack, streak, goal: g.short, climbs: g.hm && !runGoal() ? climbed(addDays(t, -83), t) / g.hm : 0,
    word: sports.size > 1 ? ['rit of loop', 'ritten en lopen'] : sports.has('Run') ? ['loop', 'lopen'] : ['rit', 'ritten'],
    week: w ? { planned: rides.length, done: done.length, missed: rides.filter((x) => x.date < t && !done.includes(x)).length } : null });
}

// De coach praat: één zin die zegt waar het vandaag om gaat.
const pickFor = (t) => (arr) => arr[parseInt(hash(t), 36) % arr.length];
// Is vandaag echt lichter gemaakt? Alleen verplaatst of langer telt niet als 'goed gekozen'.
function easedDay(t, day) {
  const w = weekFor(weeks(), t); if (!day || !w || !state.overrides[t] || state.overrides[t].frozen) return false;
  const load = (d) => (d?.sessions || []).reduce((n, x) => n + (make(x.spec).load || 0), 0);
  return load(day) < load(generateWeek(w, state.settings, levelFor(w)).days.find((d) => d.date === t));
}
function coachLine(t, { day, verdict, hrv, base, slept, proposal, pain, night, rough }) {
  if (night) return verdict.busy ? `${verdict.busy}. Kies wat er nog bij past.` : 'Je sliep slecht. Kies wat vandaag past.';
  const s = state.settings;
  const sess = day ? materialize(day) : [];
  const ride = sess.find((x) => x.slot === 'ride');
  const pick = pickFor(t);
  const doneToday = doneFor(t, day);
  const nextMid = midGoals(s).find((g) => g.date > t);
  const toMid = nextMid ? daysBetween(t, nextMid.date) : -1;
  const goodTxt = freshLine(!!(hrv && base && hrv >= base), !!slept);
  const early = !day && t < s.planStart;
  if (ride && !doneToday && strayOn(t) && (ride.kind === 'event' || (verdict.level === 'groen' && !pain))) return `Was dit je ${ride.kind === 'event' ? goalWord(ride.sport === 'Run') : 'training'}? Vink hem dan af.`;
  const next = dayPlan(addDays(t, 1)); const tm = next ? materialize(next).find((x) => x.slot === 'ride') : null;
  const tmHard = tm?.hard && (tm.kind === 'quality' || tm.kind === 'test');
  const recovery = !!weekFor(weeks(), t)?.recovery;
  const early2 = daysBetween(weekStart(t), t) < 2 && !!earlyWhy(weekFor(weeks(), t)); // de eerste twee dagen van een herstelweek die eerder kwam
  const yesterdayHard = data.acts.some((a) => (isRideAct(a) || isRunAct(a)) && (a.start_date_local || '').slice(0, 10) === addDays(t, -1) && (a.icu_training_load || 0) >= 70);
  let line;
  if (ride?.kind === 'event' && doneToday) {
    line = `Wat een dag! Je hebt hem ${ride.sport === 'Run' ? 'gelopen' : 'gereden'}. Eet goed, rust uit en geniet ervan.`;
  } else if (ride?.kind === 'event' && ride.sport === 'Run') {
    line = ride.spec.after ? `Vandaag ${showName(ride.name)}. Je herstelt nog van ${mainGoal().short}: loop hem rustig uit, voor je plezier.`
      : ride.spec.mid ? `Vandaag de ${showName(ride.name)}. ${kmText(ride.spec.km)} km: rustig starten, en in de tweede helft kijken wat er nog in zit.`
      : `Vandaag is de dag. Alles wat je gedaan hebt, zit in je benen. ${kmText(ride.spec.km)} km: begin langzamer dan je wilt.`;
  } else if (ride?.kind === 'event') {
    line = ride.spec.after ? `Vandaag ${showName(ride.name)}. Je herstelt nog van ${mainGoal().short}: rustig rijden, elk uur eten en drinken, en genieten.`
      : ride.spec.mid
      ? (/amstel/i.test(ride.name) ? `Vandaag de ${showName(ride.name)}. ${ride.spec.km} km door Limburg: rustig starten, elk uur eten, en geniet van de Cauberg.` : `Vandaag de ${showName(ride.name)}. ${ride.spec.km} km: rustig starten, elk uur eten en drinken, en genieten.`)
      : `Vandaag is de dag. Alles wat je gedaan hebt, zit in je benen. ${cap(mainGoal().toWhat)} wacht.`;
  } else if (doneToday) {
    const f = early ? s.planStart : null; // zelfde dag als "Het plan start" bovenaan
    const from = f ? (daysBetween(t, f) === 1 ? 'Morgen' : daysBetween(t, f) < 7 ? cap(dayLong(f)) : cap(dateFull(f))) : '';
    line = f ? `Lekker gedaan. Die neem je mee: ${from.toLowerCase()} begint je klim.` : pick([otherPlan() || tm || (next && materialize(next).length) ? 'Lekker gedaan. Dat is weer een stap omhoog.' : 'Lekker gedaan. Morgen rust, en die heb je verdiend.', 'Goed gewerkt. Eet wat en drink genoeg.', `Mooi, die is binnen. Zo kom je ${mainGoal().top ? `op de ${mainGoal().top}` : `naar ${mainGoal().short}`}.`]);
  } else if (verdict.level !== 'groen') {
    line = !pain && verdict.level === 'oranje' && easedDay(t, day) ? pick([tm || (next && materialize(next).length) ? 'Goed gekozen. Vandaag rustig aan, dan kun je er morgen weer tegenaan.' : 'Goed gekozen. Vandaag rustig aan, en morgen ook lekker rust.', 'Rustig aan vandaag. Zo herstel je, en ook dat hoort bij trainen.']) : otherPlan() && !pain ? 'Luister vandaag goed naar je lichaam.' : !pain && verdict.level === 'oranje' && checkins()[t]?.sleep === 'slecht' ? (!rideOf(day) && day?.sessions.length && !day.sessions.some((x) => x.spec.fn === 'gym') ? 'Slecht geslapen? Dan is één ronde oefeningen genoeg, en overslaan mag ook.' : 'Doe het vandaag gerust wat rustiger. Ook herstellen hoort bij trainen.') : easeLine(verdict.level, pain, pick); // wat er niet goed is, staat met de cijfers in het advies eronder
  } else if (!ride && tm?.kind === 'event') {
    line = `Morgen ${tm.spec.mid ? showName(tm.name) : 'is je grote dag'}. Leg je spullen klaar, eet goed en ga op tijd naar bed.`;
  } else if (!ride && s.eventDate && t > s.eventDate && daysBetween(s.eventDate, t) <= 14) {
    line = pick(['Je grote dag is geweest. Geniet na en laat je benen herstellen.', 'Herstellen hoort er nu bij. Wandelen mag, en slaap lekker uit.']);
  } else if (!ride && !day && s.eventDate && t > s.eventDate) {
    line = 'Je plan zit erop. Zin in iets nieuws? Kies bij Instellen een nieuw doel.';
  } else if (otherPlan()) {
    line = goodTxt + pick([`Kijk in ${planApp()} wat er vandaag staat.`, `${cap(planApp())} heeft je training, Bergop houdt je klim bij.`]);
  } else if (early) {
    const from = (!otherPlan() && firstTraining()?.date) || s.planStart;
    line = `${daysBetween(t, from) < 7 ? cap(dayLong(from)) : cap(dateFull(from))} ${otherPlan() ? 'begint je klim' : 'is je eerste training'}. Tot die tijd: lekker bewegen en goed slapen.`;
  } else if (ride && clockHour() >= 21) {
    line = pick(['Als het er vandaag niet meer van komt, geeft dat niks. Slaap lekker, morgen is er weer een dag.', 'Vandaag overslaan kan best, één training maakt je seizoen niet.']);
  } else if (early2) {
    line = 'Je herstelt iets minder goed dan anders, dus deze week is rustig. Liever je gewone plan? Dat kan bij Week.';
  } else if (!ride && !otherPlan() && checkins()[t]?.sleep === 'slecht' && !(sess.length && sess.every((x) => statusOf(t, x)[0] === 'gedaan'))) {
    line = `Slecht geslapen? Dan komt het goed uit dat je vandaag niet hoeft te ${runGoal() ? 'lopen' : 'fietsen'}. Morgen kijken we opnieuw.`;
  } else if (!ride && day?.free) {
    line = pick(['Vandaag vrij. Je conditie loopt niet weg.', 'Een vrije dag, die heb je verdiend.']);
  } else if (!ride && sess.length && sess.every((x) => statusOf(t, x)[0] === 'gedaan')) {
    line = pick([sess.some((x) => x.kind === 'gym') ? 'Goed gedaan, je kracht staat erin. De rest van de dag is voor jou.' : 'Goed gedaan, je oefeningen zitten erop. De rest van de dag is voor jou.', `Klaar voor vandaag. Daar heb je straks ${runGoal() ? 'in de laatste kilometers' : 'bergop'} plezier van.`]);
  } else if (!ride && tmHard && !sess.some((x) => x.kind === 'gym')) {
    line = api && state.level < 0.98 ? 'Vandaag rustig aan, dan pakken we het morgen weer op. Minder mag altijd.'
      : pick(['Vandaag opladen, want morgen staat er een stevige training.', 'Morgen mag het harder. Vandaag dus lekker rustig aan.']);
  } else if (!ride && tm?.kind === 'long' && !sess.some((x) => x.kind === 'gym')) {
    line = `Vandaag opladen voor morgen: ${tm.sport === 'Run' ? 'een lange duurloop' : 'een lange rit'}. Eet goed en ga op tijd naar bed.`;
  } else if (!ride && sess.some((x) => x.kind === 'gym' || x.kind === 'mat')) {
    line = restLine({ gym: sess.some((x) => x.kind === 'gym'), run: runGoal(), pick });
  } else if (!ride) {
    line = pick([Object.keys(actsBy).filter((d) => d < t && d >= addDays(t, -3)).length > 1 ? 'Je lichaam verwerkt nu wat je de laatste dagen gedaan hebt.' : 'Vandaag rust. Die hoort net zo goed bij je plan.', 'Vandaag een wandeling, wat matoefeningen, en vroeg naar bed.']);
  } else if (rough && !ride.hard && !['quality', 'test', 'long', 'event'].includes(ride.kind)) {
    line = `Slecht geslapen? Deze ${ride.sport === 'Run' ? 'loop' : 'rit'} is rustig genoeg. Ga op je gevoel af.`;
  } else if (checkins()[t]?.sleep === 'matig' && ['quality', 'test', 'long'].includes(ride.kind)) {
    line = ride.kind === 'long' ? 'Matig geslapen. Begin rustig en neem onderweg de tijd.' : 'Matig geslapen. Begin rustig en kijk hoe het voelt.';
  } else if (ride.sport === 'Run' && ride.kind === 'test') {
    line = goodTxt + 'Vandaag de drempeltest: een halfuur zo hard als je gelijkmatig volhoudt. Daarna weet je waar je staat.';
  } else if (ride.sport === 'Run' && ride.kind === 'quality' && !yesterdayHard) {
    line = goodTxt + pick(['Vandaag mag het harder. Laat zien wat je in je hebt.', 'Stevig vandaag. Begin beheerst, dan heb je aan het eind nog over.']);
  } else if (ride.sport === 'Run' && ride.kind === 'long') {
    line = goodTxt + pick([`Lange duurloop, ${roughly(ride.minutes)}. Loop hem langzaam, zo werk je naar ${trainsFor('Run', t)}.`, `${cap(roughly(ride.minutes))} lopen vandaag. Rustig beginnen en genieten.`]);
  } else if (runGoal() && ride.sport !== 'Run' && ride.kind !== 'long') {
    line = goodTxt + pick(['Vandaag op de fiets: conditie zonder klappen op je benen.', `${cap(roughly(ride.minutes))} rustig fietsen. Je benen herstellen en je blijft toch bezig.`]);
  } else if (ride.spec.fn === 'ramptry') {
    line = goodTxt + 'Vandaag oefen je voor de test. Rustig opbouwen en op tijd stoppen, voluit gaan komt later.';
  } else if (ride.spec.fn === 'mix') {
    line = goodTxt + 'Vandaag van elk tempo een stukje. Rijd op gevoel, het hoeft nergens zwaar te worden.';
  } else if (ride.spec.fn === 'prik') {
    line = goodTxt + 'Vandaag korte prikkels: even snel, en meteen weer rustig. Je houdt energie over.';
  } else if (ride.spec.fn === 'openers') {
    line = goodTxt + 'Vandaag kort en fris: je benen wakker maken, zonder moe te worden.';
  } else if (ride.kind === 'test') {
    line = goodTxt + (ride.spec.fn === 'ramptest' ? 'Vandaag je test: elke minuut iets zwaarder, tot het niet meer gaat. Daarna weet je waar je staat.' : 'Vandaag je klimtest. Kies een tempo dat je tot boven volhoudt.');
  } else if (ride.kind === 'quality' && yesterdayHard) {
    line = `Gisteren deed je al veel. Voelen je benen nog zwaar, schuif deze training dan een dag op bij "Vandaag anders".`;
  } else if (ride.kind === 'quality') {
    line = goodTxt + pick(['Vandaag een stevige training. Begin beheerst, dan houd je iets over voor het eind.', 'Vandaag mag het hard. Begin beheerst, dan houd je het tot het eind vol.', `Vandaag mag je diep gaan. ${cap(mainGoal().toWhat)} komt weer een stukje dichterbij.`]);
  } else if (ride.kind === 'long') {
    line = goodTxt + pick([`Lange rit, ${roughly(ride.minutes)} in het zadel. Vergeet niet te eten, zo werk je naar ${trainsFor('Ride', t)}.`, `${cap(roughly(ride.minutes))} op de fiets vandaag. Begin rustig en neem genoeg te eten mee.`]);
  } else if (ride.kind === 'run' || ride.sport === 'Run') {
    line = goodTxt + (tm?.kind === 'event' ? `Kort losmaken voor morgen: ${roughly(ride.minutes)}, met een paar versnellingen.` : pick([`Loopschoenen aan: ${roughly(ride.minutes)} op praattempo.`, `${cap(roughly(ride.minutes))} hardlopen. Rustig houden, dan zijn je benen morgen weer fris.`]));
  } else {
    line = goodTxt + pick(recovery ? ['Herstelweek: rustig rijden, volgende week gaan we weer verder.', 'Lekker losrijden. Deze week is er om bij te komen.']
      : [`Rustige rit, op praattempo. Van deze kilometers heb je plezier op weg naar ${mainGoal().toWhat}.`, 'Rustig aan vandaag. Geniet ervan.', `Lekker rustig rijden vandaag. Ook dit brengt je dichter bij ${mainGoal().toWhat}.`]);
  }
  if (rough && !doneToday && ride?.kind === 'event' && verdict.level === 'groen') line += ' Slecht geslapen? Eén nacht maakt weinig uit.';
  if (toMid > (ride ? 0 : 1) && toMid <= 21 && ride?.kind !== 'event' && (innerWidth >= 500 || line.length < 95)) line += ` Nog ${toMid} ${toMid === 1 ? 'dag' : 'dagen'} tot de ${midShort(nextMid.name)}.`;
  return line;
}

// Korte naam van het tussendoel voor labels: "Amstel Gold Race" wordt "Amstel".
// Korte naam van een doel: uit de lijst met tochten als hij daar in staat, anders de
// eerste twee woorden zonder toevoegingen als "Challenge" of "toerversie".
// Je vorm in een woord: fitheid min vermoeidheid. Een getal onder nul leest als slecht, en dat is het meestal niet.
const formWord = (v) => (v == null ? '–' : v < -20 ? 'Vermoeid' : v > 5 ? 'Fris' : 'In balans');
const FILLER = /^(challenge|cyclo|toerversie|toertocht|rundfahrt|radmarathon|granfondo|gran|fondo|toer|tour|de|het|een|van|voor|om|rond|rondom|door|langs|naar|met|in|op|en|wielertoeristen)$/i;
function midShort(name) {
  const n = (name || '').trim();
  if (!n) return 'Tussendoel';
  const known = EVENTS.find((ev) => ev.name.toLowerCase() === n.toLowerCase());
  if (known) return known.short;
  const words = n.split(/\s+/);
  const kept = words.filter((w, i) => i === 0 || !FILLER.test(w));
  return kept.slice(0, 2).join(' ');
}

// Het logo: de berg van het app-icoon.
const jumpTo = (sel) => document.querySelector(`main ${sel}`)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

// Bovenaan Voortgang: wat je in twaalf weken al gedaan hebt. Nog niets gedaan: dan geen kaart vol nullen.
// Wat je deed sinds een dag: ritten, lopen en workouts, ook wat je zelf afvinkte.
function doneSince(from, t) {
  const list = data.acts.filter((a) => { const d = (a.start_date_local || '').slice(0, 10); return d >= from && d <= t && (isRideAct(a) || isRunAct(a)); });
  const gym = new Set([...data.acts.filter(isGymAct).map((a) => (a.start_date_local || '').slice(0, 10)), ...Object.keys(state.ticked || {}).filter(byHand)].filter((d) => d >= from && d <= t)).size;
  const own = state.demo ? [] : tickedActs(t).filter((x) => x.date >= from);
  return { list, gym, own, total: list.length + gym + own.length };
}
function recentCard(t) {
  const from = addDays(t, -83);
  const { list, gym, own } = doneSince(from, t); // kracht telt mee zodra die binnenkomt of je hem zelf afvinkt
  if (!list.length && !gym && !own.length) return null;
  const runs = list.filter(isRunAct).length + own.filter((x) => x.sport === 'Run').length; const rides = list.length + own.length - runs;
  const kinds = [[rides, 'rit', 'ritten'], [runs, 'loop', 'lopen']]; if (runGoal()) kinds.reverse(); kinds.push([gym, 'workout', 'workouts']);
  const min = Math.round(list.reduce((n, a) => n + (a.moving_time || 0), 0) / 60 + own.reduce((n, x) => n + x.min, 0));
  const km = Math.round(list.reduce((n, a) => n + (a.distance || 0), 0) / 1000);
  const hm = climbed(from, t); // alleen op de fiets, net als bij je klimmeters hieronder
  const kmOf = (is) => Math.round(list.filter(is).reduce((n, a) => n + (a.distance || 0), 0) / 1000); const [ran, rode] = [kmOf(isRunAct), kmOf((a) => !isRunAct(a))]; // lopen en fietsen apart: samen zeggen die kilometers niets
  const far = !km && runGoal() ? Math.max(0, ...own.filter((x) => x.sport === 'Run').map((x) => x.min)) : 0; // zonder koppeling: je langste loop in tijd
  const box = [list.length || own.length ? ['Onderweg', fmtHours(min)] : null, far ? ['Langste loop', fmtHours(far)] : null, ...(ran && rode ? [['Gelopen', `${kmText(ran)} km`], ['Gefietst', `${kmText(rode)} km`]].sort((a) => (runGoal() === (a[0] === 'Gelopen') ? -1 : 1)) : [km ? ['Afstand', `${kmText(km)} km`] : null]), hm && !runGoal() ? ['Geklommen', `${hm.toLocaleString('nl-NL')} m`] : null].filter(Boolean);
  return h('section', { class: 'sec recent' }, h('h2', {}, 'Dit heb jij al gedaan'), h('p', { class: 'muted small' }, 'In de laatste twaalf weken.'),
    h('div', { class: 'fields done-all' }, h('div', { class: 'f3 kinds' }, kinds.filter(([n]) => n).map(([n, one, more]) => h('span', {}, h('b', { class: 'f3-v' }, String(n)), h('span', { class: 'f3-l' }, n === 1 ? one : more)))), box.map(([k, v]) => tile(k, unit(v)))),
    own.length && km ? h('p', { class: 'muted small act-miss' }, 'Wat je zelf afvinkte telt mee, behalve in de afstand en hoogtemeters.') : null);
}

// Wat je klom, getekend als klim: één keer je tocht is één berg. Wat je nog niet deed, blijft grijs.
const CLIMB = [[0, 0], [0.3, 0.12], [0.55, 0.4], [0.78, 0.62], [1, 1]];
function climbs(times, label) {
  const n = Math.min(4, Math.max(1, Math.ceil(times - 0.005))); const W = 340; const H = 88; const w = W / n; const tops = [0.86, 0.78, 0.92]; // één keten: elke top is één keer je tocht
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'climbs', role: 'img', 'aria-label': label });
  for (let k = 0; k < n; k++) {
    const part = Math.min(1, Math.max(0, times - k)); const end = k === n - 1; const up = end ? 1 : 0.76; const foot = k ? 0.4 : 0; const top = end ? 1 : tops[k];
    const X = (f) => (k * w + f * up * w).toFixed(1); const Y = (f) => (H - 4 - (foot + f * (top - foot)) * (H - 8)).toFixed(1);
    if (!end) svg.append(svgEl('path', { class: part >= 0.995 ? 'w2' : 'todo', d: `M${X(1)} ${H}V${Y(1)}L${((k + 0.88) * w).toFixed(1)} ${(H - 4 - 0.52 * (H - 8)).toFixed(1)}L${((k + 1) * w).toFixed(1)} ${(H - 4 - 0.4 * (H - 8)).toFixed(1)}V${H}Z` }));
    CLIMB.slice(1).forEach(([x1, y1], i) => {
      const [x0, y0] = CLIMB[i]; const box = (a, ya, b, yb, c) => svg.append(svgEl('path', { class: c, d: `M${X(a)} ${H}V${Y(ya)}L${X(b)} ${Y(yb)}V${H}Z` }));
      box(x0, y0, x1, y1, 'todo');
      if (part <= y0) return;
      const f = Math.min(1, (part - y0) / (y1 - y0)); box(x0, y0, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, `w${i + 2}`);
    });
  }
  return svg;
}

// Op vijf minuten, maar onder het uur precies: dan staat er bij één rit hetzelfde als bij die rit zelf.
const near5 = (m) => (m < 60 ? Math.round(m) : r5(m));
// Bij Voortgang: hoeveel je deze maand klom (of liep), naast wat je doel vraagt.
function monthCard(t) {
  const g = mainGoal();
  if (runGoal()) {
    // De kilometers staan al bovenaan. Hier zie je waar het bij een loopdoel om gaat: je langste loop per week.
    const items = [...Array(8)].map((_, i) => { const d = addDays(weekStart(t), (i - 7) * 7); const runs = [...Array(7)].flatMap((_, k) => actsBy[addDays(d, k)] || []).filter(isRunAct);
      return { label: i === 7 ? 'nu' : dateNice(d), done: Math.round(Math.max(0, ...runs.map((a) => (a.distance || 0) / 1000)) * 10) / 10 }; });
    return items.filter((x) => x.done).length > 1 ? card('Je langste loop per week', barChart(items, { unit: ' km', planned: false, name: 'Langste loop per week', goal: Number(g.km) || null }), g.km ? h('p', { class: 'hint' }, `De stippellijn is je doel: ${kmText(g.km)} km.`) : null) : null;
  }
  const m = progressCard(t) ? null : monthClimb(t); return m && card('Je beklimmingen', m); // anders staat het al in beeld bij wat de coach ziet
}
// Je beklimmingen van deze maand, getekend als de berg van je doel: het eerste beeld op Voortgang.
function monthClimb(t) {
  const g = mainGoal(); const hm = climbed(`${t.slice(0, 8)}01`, t); const pct = g.hm ? Math.round((hm / g.hm) * 100) : 0;
  if (!hm) return null;
  return h('div', { class: 'pg-climb' }, h('p', { class: 'climb-n' }, `${hm.toLocaleString('nl-NL')} m`, h('small', {}, 'geklommen deze maand')),
    g.hm ? climbs(hm / g.hm, `${pct} procent van de hoogtemeters van ${g.short}`) : null,
    g.hm ? h('p', { class: 'hint' }, pct >= 100 ? `Dat is ${num(hm / g.hm, 1)} keer ${g.short}. Knap.` : `${pct}% van de ${g.hm.toLocaleString('nl-NL')} hoogtemeters van ${g.short}.`) : null);
}

// Het klimbord van je doel, zoals je het op de voorpagina koos.
function goalBoardArt() {
  const s = state.settings; const km = Number(s.eventKm); if (!hasGoal() || !km) return null;
  const ev = EVENTS.find((x) => x.name === s.eventName);
  return board({ ...(ev || { own: runGoal() ? 'Je loop' : 'Je tocht', name: s.eventName || mainGoal().short }), date: s.eventDate, routes: [{ km }] });
}
// De berg die je al beklom: wat achter je ligt in kleur, de rest nog bleek. Voor wie nog geen klimmeters heeft, en voor lopers.
function journey(t, wide = false) { // wide: over de volle breedte, op een laptop
  const s = state.settings; const all = weeks(); const w = weekFor(all, t);
  if (otherPlan() || !w || t > s.eventDate) return null;
  const n = doneSince(all[0].start, t).total;
  const { svg } = mountain(t, all, false, true, false, null, null, wide && innerWidth >= 1000); svg.querySelectorAll('.mtn-hrs').forEach((x) => x.remove()); const box = svg.viewBox.baseVal; // in kleur tot en met deze week
  const x = 16 + Math.min(1, daysBetween(all[0].start, addDays(w.start, 7)) / Math.max(1, daysBetween(all[0].start, s.eventDate))) * (box.width - 42); svg.querySelector('.mtn-ahead').before(svgEl('rect', { class: 'mtn-todo', x, y: box.y, width: Math.max(0, box.width - x), height: 172 - box.y }));
  const left = daysBetween(t, s.eventDate); const total = weekCount(all);
  return h('div', { class: 'pg-climb pg-way' }, h('p', { class: 'climb-n' }, n ? `${n} ${n === 1 ? 'training' : 'trainingen'}` : `Week ${w.number}`, h('small', {}, n ? 'gedaan' : `van ${total}`)),
    h('div', { class: 'plan-mtn' }, svg),
    h('p', { class: 'hint' }, left ? `${n ? `Week ${w.number} van ${total}. ` : ''}Nog ${left} ${left === 1 ? 'dag' : 'dagen'} tot ${mainGoal().toWhat}.` : 'Vandaag is je grote dag.'));
}

// Vink je iets af, dan rijdt je ruit een stukje omhoog over de berg, met de zwarte lijn erachteraan. Eén keer, binnen een seconde.
const CHEER = 950; let cheerAt = 0;
function rideUp(m) {
  const ago = Date.now() - cheerAt; if (ago > CHEER + 900 || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const to = m.frac; const from = Math.max(0, to - 0.12); const p = () => Math.min(1, (Date.now() - cheerAt) / CHEER);
  const put = () => { const x = p(); m.place(from + (to - from) * (1 - (1 - x) ** 3)); return x < 1; };
  const step = () => { if (put()) requestAnimationFrame(step); };
  const me = m.svg.querySelector('.mtn-me'); m.place(to); const g = cheer(); g.setAttribute('transform', me.getAttribute('transform')); g.style.setProperty('--ago', `${-ago}ms`); me.before(g);
  put(); requestAnimationFrame(step); setTimeout(() => m.place(to), CHEER + 60); // staat de app op de achtergrond, dan komt de ruit toch op zijn plek
  return true;
}
let drawnAt = 0; let openedAt = 0;
// Wat het gele bord vertelt als je over een week in je berg gaat: welke week, hoeveel uur, en wat voor week of welk doel.
function tellWeek(w) {
  const s = state.settings; const t = today(); const end = addDays(w.start, 6); const inWeek = (d) => d >= w.start && d <= end;
  const goal = inWeek(s.eventDate) ? { name: goalInfo(s).short, km: s.eventKm } : midGoals(s).filter((m) => inWeek(m.date)).map((m) => ({ name: midShort(m.name), km: m.km }))[0];
  const min = Math.round((w.min || 0) / 5) * 5; const hours = min ? fmtHours(min) : '';
  const day = Number(w.start.slice(8)); const same = w.start.slice(0, 7) === end.slice(0, 7);
  return [inWeek(t) ? 'Deze week' : `${same ? day : dateNice(w.start)} t/m ${dateNice(end)}`,
    ...(goal ? [`${goal.name}${goal.km ? `, ${kmText(goal.km)} km` : ''}`, hours && `${hours} training`] : [hours && `${hours} training`, otherPlan() ? '' : w.recovery ? 'Lichte week' : weekPlan(w).days.some((d) => d.free) ? 'Met feestdagen' : PHASES[w.phase]?.name])];
}
// Net getraind? Haal het nu op, in plaats van te wachten tot Bergop vanzelf kijkt. Bergop kan intervals.icu niet zelf laten synchroniseren.
// Draai je je tablet of verandert het venster van breedte, dan past de berg zijn bordjes daarop aan.
let wideAt = innerWidth; let wideTimer = 0;
addEventListener('resize', () => {
  clearTimeout(wideTimer);
  wideTimer = setTimeout(() => {
    if (wiz && document.getElementById('wizard')?.classList.contains('split') !== wideWiz()) { wideAt = innerWidth; renderWizard(); return; }
    if (innerWidth === wideAt || !['vandaag', 'plan', 'voortgang'].includes($main.dataset.tab) || !$main.querySelector('.mtn') || document.querySelector('dialog[open]') || document.activeElement?.matches('input, select, textarea')) return;
    wideAt = innerWidth; render();
  }, 250);
});
// Je tijd op een dag, in minuten.
const timeOn = (date) => { const w = weekFor(weeks(), date); return w ? Number(state.settings.avail?.[w.kids ? 'kids' : 'free']?.[(new Date(`${date}T12:00`).getDay() + 6) % 7]) || 0 : 0; };
async function syncNow() {
  if (data.loading) return;
  const had = new Set(data.acts.map((a) => a.id));
  await loadData();
  if (data.error || !data.loadedAt) return; // dan staat de melding al bovenaan
  const fresh = data.acts.filter((a) => !had.has(a.id));
  toast(fresh.length === 1 ? `Binnen: ${fresh[0].name || 'je training'}` : fresh.length ? `${fresh.length} trainingen binnen` : 'Bijgewerkt. Geen nieuwe training bij intervals.icu.');
  document.querySelector('.hero-sync')?.focus({ preventScroll: true });
}
// Wat er op het gele bord van je einddoel staat: hoe lang nog, welk doel en wanneer, en hoe ver.
function goalBoard(left) {
  const s = state.settings; const g = mainGoal();
  return [left, `${g.short}, ${dateNice(s.eventDate)}`]; // twee regels die je in één oogopslag leest; kilometers en hoogtemeters staan bij Plan
}

function hero(t, ctx) {
  const s = state.settings;
  const all = weeks();
  const w = weekFor(all, t);
  const toEvent = daysBetween(t, s.eventDate);
  // Op het voorblad: het eerstvolgende tussendoel en je einddoel. Is je einddoel het eerstvolgende,
  // dan alleen dat. De andere tussendoelen staan met hun kilometers op de berg.
  const next = midGoals(s).find((x) => x.date >= t && (x.date < s.eventDate || toEvent < 0));
  const where = otherPlan() ? `Je traint met ${planApp()}` : w
    ? ''
    : t < s.planStart ? `Het plan start ${dateFull(s.planStart)}` : '';
  const inPlan = !!ctx.day && !otherPlan(); // dan klapt het vak van deze week open tot je training

  const run = runGoal();
  const g = mainGoal();

  // Eén smalle regel per doel over de volle breedte: welk doel, naam, wanneer, kilometers.
  // Kent Bergop het parcours, dan opent de regel je tochtkaart.
  const maps = dayGoals(t);
  const goal = ({ name, short, date, km, sport, main }) => {
    const map = maps.find((x) => x.date === date && Number(x.km) === Number(km));
    const n = daysBetween(t, date); const past = n < 0;
    const note = past ? (sport === 'Run' ? 'gelopen' : 'gereden') : n === 0 ? 'vandaag' : n === 1 ? 'morgen' : dateNice(date);
    const parts = [h('span', { class: 'goal-d' }, main ? 'Einddoel' : 'Volgend doel'), h('b', { class: 'goal-n' }, short),
      h('span', { class: 'goal-w' }, note),
      km ? h('span', { class: 'goal-k' }, h('b', {}, kmText(km)), ' km') : null];
    const cls = `goal${past ? ' past' : ''}${main ? ' main' : ''}`;
    return map ? h('li', {}, h('button', { type: 'button', class: `${cls} goal-b`, title: `Open je tochtkaart: ${name}`, onclick: () => openCourse(map) }, parts))
      : h('li', { class: cls, title: name }, parts);
  };
  const goals = [next && { ...next, short: midShort(next.name) }, { name: s.eventName || g.short, short: g.short, date: s.eventDate, km: g.km, sport: s.eventSport, main: true }]
    .filter(Boolean).sort((x, y) => (x.date < y.date ? -1 : 1));

  // Eén doel met een tochtkaart: die opent meteen. Anders eerst je doelen.
  const gone = toEvent === 0 && !!ctx.day && materialize(ctx.day).some((x) => x.kind === 'event' && !x.spec.mid && rideDone(t, x.spec));
  const count = toEvent >= 0 && !gone
    ? toEvent === 0 ? [h('b', {}, 'Vandaag'), h('span', {}, g.toWhat)] : [h('b', {}, String(toEvent)), h('span', {}, toEvent === 1 ? `dag tot ${g.toWhat}` : `dagen tot ${g.toWhat}`)]
    : [h('b', {}, '✓'), h('span', {}, `${g.short} ${!gone && !didGoal() ? 'geweest' : run ? 'gelopen' : 'gereden'}`)];
  // Je einddoel staat op een geel bord boven de finish. Dat bord is ook de knop naar je doelen.
  const left = toEvent < 0 || gone ? `✓ ${count[1].textContent.split(' ').pop()}` : toEvent === 0 ? 'Vandaag' : `Nog ${toEvent} ${toEvent === 1 ? 'dag' : 'dagen'}`;
  const zoomTo = inPlan || ctx.lead?.date; const m = all.length ? mountain(t, all, zoomTo, !!zoomTo, false, goalBoard(left), tellWeek) : null;
  const only = goals.length === 1 && maps.find((x) => x.date === s.eventDate);
  const plain = goals.length === 1 && !only && !otherPlan(); // één doel zonder tochtkaart: een venster met één regel voegt niets toe
  const showGoals = only ? () => openCourse(only) : plain ? () => { tab = 'plan'; render(); $main.querySelector(HEAD_TAGS)?.focus(); } : () => goalsSheet(goals.map(goal), maps.length);

  // Je route tekent zich één keer per dag tot waar je nu bent, en nog eens als je training binnen is.
  let joy = false;
  if (m) {
    const fin = inPlan ? materialize(ctx.day).filter((x) => statusOf(t, x)[0] === 'gedaan').length : 0;
    const key = `${t}${fin ? ` gedaan${fin}` : ''}${besides(t, ctx.day).length ? ` ook${besides(t, ctx.day).length}` : ''}`; const was = localStorage.getItem('bergop.drawn') || '';
    if (was !== key) {
      const before = Number(/ gedaan(\d+)/.exec(was)?.[1] || 0);
      if (!was.startsWith(t)) openedAt = drawnAt = Date.now(); else if (fin > before) cheerAt = Date.now(); else if (fin === before) drawnAt = Date.now(); // een vinkje weghalen is geen feestje
      localStorage.setItem('bergop.drawn', key);
    }
    joy = rideUp(m);
    const el = m.svg.querySelector('.mtn-done'); const ago = Date.now() - drawnAt;
    // Tekent de app tussendoor opnieuw, dan loopt de lijn door waar hij was.
    if (ago < 1600) { el.setAttribute('pathLength', '1'); el.classList.add('draw'); el.style.animationDelay = `-${ago}ms`; }
    // De eerste keer op een dag bouwt de berg zich op, week voor week naar de finish.
    const since = Date.now() - openedAt; if (since < 1600) { m.svg.classList.add('opens'); m.svg.style.setProperty('--ago', `${-since}ms`); }
  }

  // Het vak van vandaag kleurt mee: groen als je training klaar is, geel op de dag van je tocht.
  const todays = inPlan ? materialize(ctx.day) : []; const lead = todays.find((x) => x.slot === 'ride') || todays[0];
  const did = otherPlan() || !m ? [] : [...besides(t, ctx.day).filter((a) => !isHiddenAct(a)), strayOn(t)].filter(Boolean);
  const mood = !lead ? '' : lead.kind === 'event' ? ' is-goal' : statusOf(t, lead)[0] === 'gedaan' ? ' is-done' : '';
  const fst = feest(t);
  // Het woord van de coach staat altijd onder de berg: vink je iets af, dan blijft alles op zijn plek.
  const top = doneFor(t, ctx.day);
  // Staat het advies van de coach al in je berg, dan zegt hij het niet nog eens.
  const say = ctx.swap && inPlan && !top ? null : h('p', { class: 'coach' }, coachLine(t, ctx)); // de groet staat bovenaan, bij de datum
  const countBtn = h('button', { type: 'button', class: `hero-count${m ? ' on-mtn' : ''}`, 'aria-label': m ? `${left}, ${g.short}, ${dateNice(s.eventDate)}. ${only ? 'Open je tochtkaart' : plain ? 'Bekijk je plan' : 'Bekijk je doelen'}` : null, title: only ? 'Open je tochtkaart' : plain ? 'Bekijk je plan' : 'Bekijk je doelen', onclick: showGoals }, count, chevron('M9 5l7 7-7 7'));
  if (m?.card) { const c = m.card; const pc = (n) => `${((n / c.W) * 100).toFixed(2)}%`; Object.assign(countBtn.style, { width: pc(c.w), aspectRatio: `${c.w} / ${c.h}`, marginLeft: pc(c.x), marginTop: pc(c.y) }); }
  const side = m && innerWidth >= 1000; // laptop: het woord van de coach en de knoppen staan naast je training, in het opengeklapte vak
  const note = ctx.swap || ctx.choice ? null : lastRideNote(t, ctx);
  const after = [ctx.sleepUp, !top && ctx.sleepUp && ctx.verdict.level === 'groen' && !ctx.choice ? null : say, // eerst hoe je sliep, dan pas wat de coach ervan vindt
    ctx.choice, ...(ctx.facts && !top ? [ctx.acts, note] : [note, ctx.acts])]; // vraagt de coach iets, dan blijft het daarbij
  const box = !m ? null : inPlan && ctx.swap ? h('div', { class: 'lens lens-adv' }, ctx.swap) : inPlan ? lens(t, ctx.day, !!ctx.proposal, false, ctx.verdict.level !== 'groen') : ctx.lead ? lens(ctx.lead.date, dayPlan(ctx.lead.date), false, true) : null;
  // Wat de coach over je training zegt, staat bij je training. Niet als hij eerst naar je slaap vraagt, en op een lage telefoon gaan de knoppen voor.
  if (box && !side && say && !ctx.sleepUp && innerHeight >= 500 && !(innerWidth < 500 && innerHeight <= 700)) { after.splice(after.indexOf(say), 1); box.append(say); if (note && (top || !box.querySelector('.profile'))) { after.splice(after.indexOf(note), 1); box.append(note); } }
  if (box && side && say && !ctx.sleepUp && !ctx.swap && !box.querySelector('.profile')) { after.splice(after.indexOf(say), 1); box.append(say); } // laptop, een rustdag of alleen kracht: het woord van de coach vult het vak
  // Telefoon op zijn kant: vraagt de coach iets, dan staan zijn keuzes naast de berg in plaats van eronder.
  const aside = box && ctx.swap && inPlan && !side && innerHeight < 500; if (aside) after.unshift(h('div', { class: 'hero-aside' }, box));
  return h('header', { class: `hero${fst ? ` feest-${fst.kind}` : ''}${joy ? ' joy' : ''}`, style: joy ? `--ago:${cheerAt - Date.now()}ms` : null },
    fst && !(fst.kind === 'nieuw' && m) ? corner(fst.kind) : null, // vuurwerk hoort in de lucht boven de berg
    h('p', { class: 'hero-brand' }, wordmark({ under: true })),
    m ? null : countBtn,
    h('div', { class: 'hero-now' }, h('div', { class: 'hero-who' }, h('p', { class: 'hero-hi' }, greeting(clockHour()), callName() ? [', ', h('b', hasGold() ? { class: 'gold-name' } : {}, callName())] : null), h('h1', { class: 'hero-day' }, cap(`${dayLong(t)} ${dateNice(t)}`))),
    api && !state.demo ? h('button', { type: 'button', class: `hero-sync${data.loading ? ' busy' : ''}`, 'aria-busy': String(!!data.loading), 'aria-label': 'Haal je laatste trainingen op', title: 'Haal je laatste trainingen op', onclick: syncNow }, svgEl('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, svgEl('path', { d: 'M20 11a8 8 0 1 0-2.3 6.2M20 5v6h-6' }))) : null),
    where ? h('p', { class: 'hero-where' }, where) : null,
    fst ? h('p', { class: 'feest-groet' }, fst.groet) : null,
    ctx.facts,
    // Wat je buiten je schema deed, staat boven de berg; in de berg staat je plan.
    did.length ? h('div', { class: 'hero-did' }, did.map(didRow), strayOn(t) ? null : mineBtn(t, ctx.day)) : null,
    m ? h('div', { class: `hero-mtn${mood}` }, fst?.kind === 'nieuw' ? corner('nieuw') : null, countBtn, m.svg, m.slide, side ? h('div', { class: `hero-open${box ? '' : ' solo'}` }, box, h('div', { class: 'hero-side' }, after)) : aside ? null : box) : null,
    // Voor de start sta je nog in het dal: dat zijn geen meters die je al geklommen hebt.
    m && !ctx.lead && t < s.planStart && (g.alt || m.hours) ? h('p', { class: 'hero-alt' }, [g.alt ? `Je klim begint op ${m.alt.toLocaleString('nl-NL')} m en eindigt op ${g.alt.toLocaleString('nl-NL')} m.` : '', m.hours ? 'De cijfers zijn je trainingsuren per week.' : ''].filter(Boolean).join(' ')) : null,
    ...(side ? [] : after));
}
// Je doelen onder elkaar; kent Bergop het parcours, dan opent de regel je tochtkaart.
function goalsSheet(rows, maps) {
  const d = h('dialog', { class: 'sheet goals-sheet', 'aria-labelledby': 'goals-t' },
    h('h2', { id: 'goals-t', tabindex: '-1' }, rows.length > 1 ? 'Je doelen' : 'Je doel'),
    h('ul', { class: 'goals' }, rows),
    maps ? h('p', { class: 'goal-tip' }, 'Tik op je doel voor je tochtkaart: tijden, klimmen en eten.') : null,
    h('form', { method: 'dialog' }, h('button', { class: 'btn' }, 'Sluit')));
  d.querySelector('.goals').addEventListener('click', (e) => { if (e.target.closest('button')) { d.close(); d.remove(); } }, true);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d); modal(d); d.querySelector('h2').focus();
}

function tile(label, value, sub, cls = '', key = null) {
  return field3(label, value, sub, cls === 'warn', key);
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

// Een ingehaalde training terug: de gemiste dag wordt weer gemist, zodat je hem opnieuw kunt inhalen.
function unFix(ov) {
  const f = ov?.fix; if (!f) return; delete state.handled[f.id];
  const from = { ...state.overrides[f.from] }; delete from.ride; if (f.ride !== undefined) from.ride = f.ride;
  if ('ride' in from || 'gym' in from) state.overrides[f.from] = from; else delete state.overrides[f.from];
}
// Welke dagen horen bij elkaar: geruild, verplaatst, of opgevangen na overslaan. Wat je al deed, blijft staan.
function pairsOf(date) { // ook wat daar weer bij hoort: kracht naar woensdag en de rit naar donderdag gaan samen terug
  const seen = new Set([date]); for (const d of seen) for (const x of nextTo(d)) seen.add(x);
  seen.delete(date); return [...seen];
}
function nextTo(date) {
  const all = state.overrides; const out = new Set(); const ov = all[date] || {}; const ok = (d) => d && d !== date && all[d] && !all[d].frozen && !didIt(d);
  if (ok(ov.swap) && all[ov.swap].swap === date) out.add(ov.swap);
  for (const to of [ov.moved, ov.gymMoved]) if (ok(to)) out.add(to);
  for (const [d, x] of Object.entries(all)) if (ok(d) && (x.moved === date || x.gymMoved === date || (x.skipFrom === date && ov.skipFrom === date))) out.add(d);
  return [...out];
}
async function undoDay(date) {
  const pairs = pairsOf(date);
  for (const d of [date, ...pairs]) { const ov = state.overrides[d]; delete state.overrides[d]; unFix(ov); delete state.dismissed[d]; }
  delete state.dismissed[date];
  dropTick(date, ['ride', 'gym']);
  save();
  log('aanpassing', 'Terug naar het oorspronkelijke plan', date);
  render();
  if (calOn() && date >= today()) {
    try { for (const d of [date, ...pairs]) if (d >= today()) await syncRange(d, 1); toast('Terug naar het plan, ook in je kalender'); } catch (e) { toast(`Kalender lukte niet: ${e.message}`, true); }
  }
}

// Vooruit een training overslaan. Eerst laat de coach zien wat hij met de rest van de week doet;
// pas na "Overslaan" verandert er iets, ook in je kalender.
function skipSteps(steps) {
  const nm = (spec) => showName(make(spec).name);
  return steps.map((st) => {
    const d = `${dayLong(st.date || today())} ${dateNice(st.date || today())}`;
    if (st.type === 'skip') return [d, `${nm(st.spec)} vervalt.`];
    if (st.type === 'gym') return [d, `${nm(st.spec)} schuift mee naar ${dayLong(st.to)}, zodat je fris aan je zware training begint.`];
    if (st.type === 'move') return [d, `${nm(st.spec)} schuift hierheen${st.replaced ? `, in plaats van ${nm(st.replaced)}` : ''}${st.shorter ? ', iets korter omdat je die dag minder tijd hebt' : ''}.`];
    if (st.type === 'longer') return [d, `${nm({ ...st.spec, min: st.spec.min - st.add })} wordt ${st.add} minuten langer.`];
    return ['', st.key
      ? 'Er is geen goede dag om deze training in te halen. Dat hoeft ook niet: de week wordt iets lichter.'
      : 'De week wordt iets lichter. Je hoeft niets in te halen.'];
  });
}

// Een dag waar de coach niets meer naartoe schuift: je trainde al, of je koos vandaag zelf voor iets anders of voor rust.
function shut(date) {
  const t = today(); if (date !== t) return false;
  const ov = state.overrides[t];
  return doneFor(t, dayPlan(t)) || restToday === t || !!(ov && !ov.frozen && 'ride' in ov);
}
function skipAhead(date) {
  const w = weekFor(weeks(), date);
  const all = weeks();
  const next = w && all[all.indexOf(w) + 1];
  const plan = w && planSkip([...weekPlan(w).days, ...(next ? weekPlan(next).days : [])], date, today(), shut, !!state.settings.gymFix && weekStart(date) >= state.settings.gymFix, w.recovery || !!w.calm);
  if (!plan) return;
  const lines = skipSteps([...plan.steps].sort((a, b) => (a.date || '9').localeCompare(b.date || '9')));
  const name = showName(make(plan.steps[0].spec).name);
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'skip-t' },
    h('h2', { id: 'skip-t', tabindex: '-1' }, `${name} overslaan?`),
    h('p', { class: 'muted' }, 'Weet je het zeker? Zo vangt de coach het op:'),
    h('ul', { class: 'skip-list' }, lines.map(([when, what]) => h('li', {}, when ? h('span', { class: 'strong' }, when) : null, h('span', {}, what)))),
    h('form', { method: 'dialog', class: 'row' },
      h('button', { class: 'btn', value: 'nee' }, 'Niets veranderen'),
      h('button', { class: 'btn danger', value: 'ja' }, 'Overslaan')));
  d.addEventListener('close', async () => {
    d.remove();
    if (d.returnValue !== 'ja') return;
    const summary = lines.map(([when, what]) => (when ? `${when}: ${what}` : what)).join(' ');
    for (const [dt, ov] of Object.entries(plan.changes)) {
      const why = dt === date ? `${name} overgeslagen.` : `${name} overgeslagen op ${dayLong(date)}; de coach vangt het hier op.`;
      state.overrides[dt] = { ...(state.overrides[dt] || {}), ...ov, why, skipFrom: date };
    }
    save();
    log('aanpassing', `Vooruit overgeslagen. ${summary}`, date);
    render();
    if (!calOn()) return;
    const dates = Object.keys(plan.changes).sort();
    try {
      await syncRange(dates[0], daysBetween(dates[0], dates[dates.length - 1]) + 1);
      toast('Overgeslagen, ook in je kalender');
    } catch (e) { toast(`Kalender lukte niet: ${e.message}`, true); }
  });
  d.addEventListener('click', (e) => { if (e.target === d) d.close('nee'); });
  document.body.append(d);
  modal(d);
  d.querySelector('h2').focus();
}

// Alle aanpassingen van vandaag en later in deze week terugdraaien, ook een overgeslagen
// training die naar een andere dag schoof. Voorbije dagen blijven zoals ze waren.
// Wat je vandaag al deed, blijft ook staan, met de dag waar die training vandaan kwam.
const didIt = (d) => d <= today() && (!!state.ticked?.[d] || !!state.tickedRide?.[d] || !!actsBy[d]?.length);
const movedTo = (d) => state.overrides[d]?.moved || state.overrides[d]?.gymMoved; // rit en kracht kunnen elk naar een andere dag
const keepDay = (d) => didIt(d) || [state.overrides[d]?.moved, state.overrides[d]?.gymMoved].some((x) => x && didIt(x));
function resetWeek(w, dates) {
  askSheet('Hele week terug naar het plan?', `Alle aanpassingen in week ${w.number} vanaf vandaag gaan weg. Je krijgt weer het plan zoals de coach het maakte${state.settings.busyWeeks?.[w.start] == null ? '' : `, ook als ${w.kids ? 'gewone' : 'drukke'} week`}.${w.start <= today() && didIt(today()) ? ' Wat je vandaag al deed, blijft staan.' : ''}`, 'Terug naar het plan', () => doResetWeek(w, dates));
}
async function doResetWeek(w, dates) {
  // Een overgeslagen training kan in de volgende week zijn opgevangen: die dagen gaan mee terug.
  const set = new Set(dates);
  for (const [d, ov] of Object.entries(state.overrides)) if (d >= today() && ov.skipFrom && set.has(ov.skipFrom)) set.add(d);
  // Zette je de week zelf op druk of gewoon, dan gaat dat ook terug. Dan veranderen alle dagen vanaf vandaag.
  if (state.settings.busyWeeks?.[w.start] != null) {
    const now = dayPlan(today()); const of = (s) => now?.sessions.find((x) => x.slot === s)?.spec || null;
    if (didIt(today()) && now && !state.overrides[today()]) state.overrides[today()] = { ride: of('ride'), gym: of('gym'), frozen: true };
    state.settings.busyWeeks = { ...state.settings.busyWeeks }; delete state.settings.busyWeeks[w.start]; cache.key = '';
    for (let i = 0; i < 7; i++) if (addDays(w.start, i) >= today()) set.add(addDays(w.start, i));
  }
  dates = [...set].sort();
  for (const d of dates) if (!state.overrides[d]?.frozen && !keepDay(d)) { const ov = state.overrides[d]; delete state.overrides[d]; delete state.dismissed[d]; unFix(ov); }
  save();
  log('aanpassing', `Week ${w.number} terug naar het plan`);
  render();
  if (!calOn()) return;
  try {
    await syncRange(dates[0], daysBetween(dates[0], dates[dates.length - 1]) + 1);
    toast('Je week volgt weer het plan, ook in je kalender');
  } catch (e) { toast(`Kalender lukte niet: ${e.message}`, true); }
}

// ---------------------------------------------------------------- Week

const levelWord = (l) => (l > 1.02 ? 'Zwaarder' : l < 0.98 ? 'Lichter' : 'Normaal');
// Gepland en gedaan in uren, hetzelfde als bovenaan die week.
function weekHours(w) {
  let pm = 0; let dm = 0;
  for (const day of weekPlan(w).days) {
    for (const x of materialize(day)) if (x.kind !== 'event') pm += x.minutes;
    for (const a of actsBy[day.date] || []) dm += (a.moving_time || 0) / 60;
    dm += handSess(day)?.minutes || 0;
  }
  return `${fmtHours(r5(dm))} gedaan, ${fmtHours(r5(pm))} gepland`;
}
// Hoe een week ging: uren gedaan tegenover gepland, en hoeveel ritten of lopen niet doorgingen.
function weekFacts(w) {
  let pm = 0; let dm = 0; let missed = 0; let did = 0; let blind = 0; let open = false;
  for (const day of weekPlan(w).days) {
    const stray = strayOn(day.date); if (stray) { blind += 1; open ||= day.date >= addDays(today(), -13); }
    for (const x of materialize(day)) { if (stray && x.slot === 'ride') continue; if (x.kind !== 'event') pm += x.minutes - (day.date < today() && x.plus < x.minutes ? x.plus : 0); if (day.date < today() && x.kind !== 'event') { if (statusOf(day.date, x)[0] === 'gedaan') did += 1; else if (x.slot === 'ride' && !rideDone(day.date, x.spec)) missed += 1; } }
    for (const a of actsBy[day.date] || []) dm += (a.moving_time || 0) / 60;
    dm += handSess(day)?.minutes || 0;
  }
  return { blind, open, missed, most: missed > did, hours: pm ? dm / pm : null, none: missed > 0 && !did };
}
// Speelt je blessure op, dan zegt Week dat je schema er nog gewoon staat, maar niet vanzelf doorgaat.
const painLine = (t) => { const v = inj() ? rugOn(t)?.value ?? 0 : 0; return rugKey(v) !== 'goed' ? `Je ${inj()} ${rugKey(v) === 'slecht' ? 'doet pijn' : 'is gevoelig'}. Bergop kijkt elke dag opnieuw of je training doorgaat.` : ''; };
function viewWeekTab() {
  if (otherPlan()) return viewWeekOther();
  const all = weeks();
  if (!all.length) return card('Week', h('p', {}, 'Geen plan: controleer de datums bij Instellingen.'));
  const t = today();
  if (!viewWeek) viewWeek = (weekFor(all, t) || (t < all[0].start ? all[0] : all[all.length - 1])).start;
  const w = all.find((x) => x.start === viewWeek) || all[0];
  const plan = weekPlan(w);
  const out = [];
  const i = all.indexOf(w);
  out.push(w.start <= addDays(today(), 1) ? lateLine() : null, h('div', { class: 'weeknav' },
    h('button', { class: 'btn', 'aria-label': 'Week terug', disabled: i === 0, onclick: () => { viewWeek = all[i - 1].start; openDay = null; render(); } }, chevron('M15 5l-7 7 7 7')),
    h('div', { class: 'center' }, h('h1', { class: 'strong' }, `Week ${w.number}, ${w.recovery && w.phase !== 'na' ? 'herstel' : PHASES[w.phase].name.toLowerCase()}`),
      h('div', { class: 'muted small' }, `${dateNice(w.start)} tot ${dateNice(w.end)}.${w.mid ? ' Met een tussendoel.' : w.kids ? (runGoal() || !inside() ? ' Drukke week.' : ' Drukke week, binnen.') : ''}`)),
    h('button', { class: 'btn', 'aria-label': 'Week vooruit', disabled: i === all.length - 1, onclick: () => { viewWeek = all[i + 1].start; openDay = null; render(); } }, chevron('M9 5l7 7-7 7'))));
  const soort = w.phase !== 'race' && w.after !== 1 && w.end >= today() ? [busyToggle(w), busyLess(w)] : []; // onder je dagen: die wil je eerst zien
  const changedDays = plan.days.filter((d) => d.date >= today() && state.overrides[d.date] && !state.overrides[d.date].frozen && !keepDay(d.date));
  if (changedDays.length) {
    out.push(h('div', { class: 'reset-week' },
      h('p', { class: 'small muted' }, 'Deze week is anders dan je plan.'),
      h('button', { class: 'btn', onclick: () => resetWeek(w, changedDays.map((d) => d.date)) }, 'Hele week terug naar het plan')));
  }

  const share = plan.days.map((d) => { const l = materialize(d).filter((x) => x.kind !== 'event'); const all7 = l.reduce((n, x) => n + x.minutes, 0); return all7 ? l.filter((x) => statusOf(d.date, x)[0] === 'gedaan' || (x.slot === 'gym' ? byHand(d.date) : handRide(d.date))).reduce((n, x) => n + x.minutes, 0) / all7 : 0; }); // per dag: welk deel gedaan is
  let pm = 0; let pl = 0; let dm = 0; let dl = 0; let gym = 0; let left = 0; let open = 0; let plus = 0; // plus: gedaan op een dag waarop niets uit je schema gedaan is; left: wat er deze week nog open staat; gym: minuten kracht en matoefeningen, die staan niet in je fietsuren
  for (const day of plan.days) {
    for (const x of materialize(day)) if (x.kind !== 'event') { pm += x.minutes; pl += x.load; if (x.slot === 'gym') gym += x.minutes; if (w.start <= t && day.date >= t && statusOf(day.date, x)[0] !== 'gedaan') { left += x.minutes; open++; } }
    for (const a of actsBy[day.date] || []) { dm += (a.moving_time || 0) / 60; dl += a.icu_training_load || 0; }
    const own = handSess(day); if (own) { dm += own.minutes; dl += own.load; }
    if (!own && !materialize(day).some((x) => statusOf(day.date, x)[0] === 'gedaan')) plus += (actsBy[day.date] || []).reduce((n, a) => n + (a.moving_time || 0) / 60, 0);
  }
  // Eén regel zegt hoe je week ervoor staat; daaronder klein wat erin zit, en rechts hoe zwaar je plan staat.
  const now = w.start <= t && t <= w.end; const calm = levelFor(w) <= 1.02 ? null : now && restToday === t ? 'vandaag gaat herstel voor' : now && painLine(t) ? `voor je ${inj()}`
    : w.recovery ? 'herstelweek' : (w.mid && !w.swap) || ['race', 'taper'].includes(w.phase) ? 'fris aan de start' : null;
  const race = plan.days.flatMap((d) => materialize(d)).filter((x) => x.kind === 'event').map((x) => (x.sport === 'Run' ? 'je loop' : 'je tocht'));
  const kinds = [['gym', 'kracht'], ['mat', 'matoefeningen']].filter(([k]) => plan.days.some((d) => materialize(d).some((x) => x.kind === k))).map(([, n]) => n).join(' en ');
  const B = (m) => h('b', {}, fmtHours(near5(m))); const todo = now && open ? `, ${dm ? 'nog ' : ''}${open} ${open === 1 ? 'training' : 'trainingen'}` : '';
  const sum = r5(pm) < 5 ? (dm ? [B(dm), ' gedaan'] : race.length ? cap(listNl([...new Set(race)])) : 'Rust') : !r5(dm) ? [B(pm), w.end < t ? ' stond gepland' : ' gepland', todo] : r5(dm) > r5(pm) ? [B(dm), ` gedaan, ${fmtHours(r5(pm))} was gepland`, todo] : [B(dm), ` van ${fmtHours(r5(pm))} gedaan`, todo];
  const small = [r5(pm) >= 5 && race.length ? `Plus ${listNl([...new Set(race)])}.` : '', gym ? `Met ${fmtHours(r5(gym))} ${kinds}${w.end >= t && w.start >= '2027-01-04' && !w.mid && !w.longer && oneGymText(w) === ONE_GYM ? ', dat is genoeg' : ''}.` : '', r5(plus) >= 5 ? (r5(plus) >= r5(dm) ? 'Wat je deed, was buiten je schema.' : `Je deed ${fmtHours(r5(plus))} buiten je schema.`) : ''].filter(Boolean).join(' ');
  out.push(h('section', { class: 'wk-sum' }, h('div', { class: 'wk-sum-top' }, h('p', { class: 'wk-sum-t' }, sum), innerWidth >= 1000 ? soort[0] : null),
    r5(pm) >= 5 ? weekSlope(w, plan.days.map((d) => materialize(d).reduce((n, x) => n + (x.kind === 'event' ? 0 : x.minutes), 0)), share) : null,
    h('div', { class: 'wk-sum-f' }, h('span', { class: 'muted small' }, small),
      h('button', { type: 'button', class: 'wk-lvl', onclick: () => infoDialog('level') }, h('span', { class: 'muted' }, 'Je plan: '), h('b', {}, calm ? 'Rustig aan' : levelWord(levelFor(w))), calm ? h('span', { class: 'muted' }, `, ${calm}`) : null, chevron('M9 5l7 7-7 7')))));

  const hid = plan.days.filter((d) => strayOn(d.date)).length; if (hid) out.push(h('p', { class: 'small muted act-miss' }, strayText(hid)));
  if (w.start <= t && t <= w.end) {
    const fixes = suggestFixes(plan.days.map((d) => (handRide(d.date) || strayOn(d.date) ? { ...d, sessions: d.sessions.filter((x) => x.slot !== 'ride') } : d)), actsBy, t, state.handled, shut);
    for (const f of fixes) out.push(fixCard(f));
  }

  const sore = w.start <= t && t <= w.end ? painLine(t) : ''; if (sore) out.push(h('p', { class: 'small muted week-sore' }, sore));
  if (w.longer && w.end >= t) out.push(h('p', { class: 'small muted week-rest' }, `${{ injury: `Je ${inj() || 'blessure'} speelt op`, heavy: `${all[i - 1].midGoal.name} was zwaar`, sleep: `Je slaapt slecht sinds ${all[i - 1].midGoal.name}` }[state.settings.restWhy?.[w.start]] || `Je herstelt nog van ${all[i - 1].midGoal.name}`}, dus deze week is rustiger. Daarna ga je weer verder.`));
  const nx = all[i + 1];
  if (earlyWhy(w) && w.end >= t) out.push(h('div', { class: 'reset-week early-rest' }, h('p', { class: 'small muted' }, `Je herstelweek komt een week eerder. Je herstelt nu minder goed dan je gewend bent: dat zie je aan ${listNl(earlyWhy(w).map((k) => EARLY[k])) || 'je metingen'}.`), t <= addDays(w.start, 1) ? h('button', { type: 'button', class: 'btn', onclick: () => keepRhythm(w) }, 'Houd het plan') : null)); // later in de week krijg je anders twee rustige weken achter elkaar
  if (w.mid && !w.after && w.end >= t && w.start >= '2027-01-04') out.push(h('p', { class: 'small muted week-rest' }, midLine(w)));
  // Op een laptop is er ruimte: daar staat vandaag open, of in een andere week je eerste training. Klap je hem dicht, dan blijft hij dicht.
  const wideOpen = innerWidth < 1180 ? null : (plan.days.find((d) => d.date === t && materialize(d).length) || plan.days.find((d) => d.date > t && materialize(d).length) || plan.days.find((d) => materialize(d).length))?.date;
  const why = w.end >= t && w.start >= '2027-01-04' && !w.mid && !w.longer ? (w.past?.big && all[i - 1]?.midGoal ? afterText(w, all, i) : w.back ? `Je komt terug na een pauze, dus deze week is alles rustig${w.walk ? ' en wissel je lopen en wandelen af' : ''}.${nx?.back || nx?.recovery ? ' Volgende week blijft het nog rustig.' : w.phase === 'taper' ? '' : ' Volgende week pak je je gewone trainingen weer op.'}` : longLoop(w) ? `Deze week gaat je lange loop voor${crossName(w)}. Volgende week rijd je weer lang.` : oneGymText(w)) : '';
  const add = w.end >= t ? plan.days.flatMap((d) => materialize(d)).reduce((n, x) => n + (x.plus || 0), 0) : 0; // iets meer dan je uren
  if (add) out.push(h('p', { class: 'small muted week-rest' }, chip(`Extra ${add < 60 ? `${add} min` : fmtHours(add)}`, 'plus'), ' Al meegeteld, overslaan mag.'));
  if (why && why !== ONE_GYM) out.push(h('p', { class: 'small muted week-rest' }, why)); // dat één keer kracht genoeg is, staat al bij je uren
  const list = h('div', { class: 'days' });
  for (const day of plan.days) {
    const sess = materialize(day);
    const isOpen = (openDay ?? wideOpen) === day.date; // ook wat je buiten je schema deed, met kracht op een andere dag
    const stray = strayOn(day.date);
    const did = [...besides(day.date, day).filter((a) => !isHiddenAct(a)), ...(day.sessions.some((x) => x.slot === 'gym') ? [] : (actsBy[day.date] || []).filter(isGymAct))];
    const blank = !sess.length && !did.length && !stray && !canLate(day.date, day) && (day.date < t || (!(day.free && canExtra(day)) && !canAnyway(day.date, day) && !day.skipped?.length && !state.overrides[day.date])); // rust: niets om te openen
    const el = h('div', { class: `day${day.date === t ? ' today' : ''}${sess.some((x) => x.kind === 'event') ? ' goal-day' : ''}${!sess.length && !did.length && !stray ? ' free' : ''}` },
      h('h2', { class: 'day-hh' }, h(blank ? 'div' : 'button', blank ? { class: 'day-h still' } : { class: `day-h${sess.length === 1 && sess[0].kind !== 'event' ? ' one' : sess.length > 1 && !sess.some((x) => x.kind === 'event') ? ' multi' : ''}`, 'aria-expanded': isOpen ? 'true' : 'false', onclick: () => { openDay = isOpen ? '' : day.date; render(); const row = isOpen ? null : document.querySelector('main .day:has([aria-expanded=true])'); if (row && row.getBoundingClientRect().bottom > innerHeight - 90) jumpTo('.day:has([aria-expanded=true])'); } },
        h('span', { class: 'day-d' }, dayShort(day.date), h('small', {}, dateNice(day.date))),
        h('span', { class: 'day-s' }, sess.length ? sess.map((x) => {
          const [st0, cls] = statusOf(day.date, x); const real = realMin(day.date, x);
          const st = st0 === 'gedaan' && x.slot === 'gym' && !real && !byHand(day.date) ? 'op een andere dag gedaan' : st0;
          return h('span', { class: 'day-item' }, h('span', { class: 'dn' }, ranInstead(day.date, x) ? [h('span', { class: 'tn' }, 'Loop'), h('small', {}, `in plaats van ${showName(x.name).toLowerCase()}`)] : h('span', { class: 'tn' }, showName(x.name).replace(/(edstrijd)(tempo)/, '$1\u00ad$2')), x.plus ? h('small', { class: 'pl' }, plusChip(x)) : adviceFor(day, x) || runTerm(x) || gymMoved(day, x) ? h('small', {}, adviceFor(day, x) || runTerm(x) || gymMoved(day, x)) : x.kind === 'gym' && gymTip(day) ? h('small', {}, gymTip(day).querySelector('.primary') ? 'tip: liever een andere dag' : 'tip: houd het licht') : null), x.minutes && st !== 'op een andere dag gedaan' ? h('span', { class: 'dmin' }, x.kind === 'event' && x.spec.km ? `${kmText(x.spec.km)} km` : fmtHours(shownMin(day.date, x))) : null, st === 'op een andere dag gedaan' || ['gedaan', 'niet gedaan', 'gedaan?', 'onbekend'].includes(st) ? h('span', { class: `dst ${cls}` }, st) : null);
        }) : h('span', { class: 'muted' }, day.skipped?.length ? (((to) => (to.length ? `verplaatst naar ${to.map(dateNice).join(' en ')}` : 'overgeslagen'))([...new Set([state.overrides[day.date]?.moved, state.overrides[day.date]?.gymMoved])].filter((x) => x && state.overrides[x]))) : day.free ? `vrij, ${day.free.name}` : did.length || stray ? '' : 'rust'),
          stray ? h('span', { class: 'day-item' }, h('span', { class: 'dn' }, extName(stray)), day.date === t && mineBtn(t, day) ? h('span', { class: 'dst' }, 'gedaan?') : null) : null,
          did.map((a) => h('span', { class: 'day-item' }, h('span', { class: 'dn' }, actName(a)), h('span', { class: 'dmin' }, fmtHours(Math.round((a.moving_time || 0) / 60))), h('span', { class: 'dst ok' }, ['gedaan', EFFORTS[effortOf(a)]?.[0].replace(/^[HT]/, (c) => c.toLowerCase())].filter(Boolean).join(', '))))),
        h('span', { class: 'day-prof' }, (() => { const r = sess.find((x) => x.blocks); return r ? profileChart(r.blocks, { mini: true, run: r.sport === 'Run' }) : null; })()), !blank ? h('span', { class: `day-c${isOpen ? ' up' : ''}`, 'aria-hidden': 'true' }, chevron('M5 9l7 7 7-7')) : null)),
      isOpen ? dayPanel(day, sess) : null);
    list.append(el);
  }
  out.push(...(innerWidth >= 1000 ? [soort[1], list] : [list, ...soort])); // op een laptop staat de keuze boven je klim: onder je dagen, met een open training ertussen, vind je hem niet terug
  const loose = plan.days.flatMap((d) => materialize(d).filter((x) => statusOf(d.date, x)[0] === 'gedaan?' && (!hasLink() || strayOn(d.date))).map((x) => [d.date, x.slot]));
  if (loose.length > 1) out.push(h('button', { type: 'button', class: 'btn tick-all', onclick: () => { // Met een koppeling alleen waar een vraagteken staat.
    if (hasLink()) { for (const [d, k] of loose) setTick(d, k, true); toast('Goed gedaan, alles staat erin.'); return; }
    // Ook ritten van langer dan twee weken terug, als de week daarvoor net te lang geleden begon: "alles" is dan ook alles.
    const extra = plan.days.flatMap((d) => (d.date < t ? materialize(d) : []).filter((x) => ['extra', 'gepland'].includes(statusOf(d.date, x)[0]) && !state.notDone?.[`${d.date} ${x.slot}`]).map((x) => [d.date, x.slot])); for (const [d, k] of [...loose, ...extra]) setTick(d, k, true); toast('Goed gedaan, alles staat erin.'); } }, hasLink() ? 'Alles via extern gedaan? Vink het in één keer af' : 'Alles gedaan? Vink het in één keer af'));

  // De kalender gaat vanzelf mee. Een knop is er alleen als dat uit staat of niet lukte.
  if (api && !state.demo && !state.setup && !data.error && w.end >= t && w.start <= addDays(t, 14)) {
    const off = state.settings.autoSync === false;
    const failed = !off && state.lastSync?.error;
    out.push(off || failed ? card('Kalender',
      h('p', { class: 'small muted' }, off ? 'Zet hier de komende 14 dagen in je intervals.icu-kalender. Wil je dat het voortaan vanzelf gaat? Dat kies je bij Instellen, Horloge en kalender.' : `Je intervals.icu-kalender bijwerken lukte niet: ${state.lastSync.error}`),
      h('button', { class: 'btn', onclick: syncButton }, off ? 'Zet 14 dagen in de kalender' : 'Probeer opnieuw'))
      : h('p', { class: 'small muted cal-auto' }, 'Je intervals.icu-kalender gaat vanzelf mee: altijd de komende 14 dagen.'));
  }
  return out;
}

async function syncButton(e) {
  e.target.disabled = true;
  try {
    const r = await syncRange(today(), 14);
    state.lastSync = { at: new Date().toISOString(), ...r }; save();
    const text = `Kalender bijgewerkt (${dateNice(r.start)} tot ${dateNice(r.end)}): ${r.made} nieuw, ${r.changed} gewijzigd, ${r.removed} verwijderd.`;
    log('kalender', text);
    toast(text);
  } catch (err) {
    toast(err.message, true);
  }
  render();
}

function fixCard(f) {
  const s = make(f.session.spec);
  const known = hasLink() || state.demo;
  const title = known ? `Niet gelukt: ${showName(s.name)}` : `Heb je deze gedaan? ${showName(s.name)}, ${dayLong(f.from)}`;
  const gone = f.type === 'move' ? rideOf(dayPlan(f.to)) : null; // wat er die dag nu staat
  const drop = () => { state.handled[f.id] = 'genegeerd'; save(); log('gemist', `${s.name} (${dateFull(f.from)}) blijft staan`, f.from); render(); };
  const body = f.type === 'move'
    ? `${known ? 'Je kunt hem inhalen' : 'Niet gedaan? Je kunt hem inhalen'} op ${dateFull(f.to)}. ${f.reason}${gone ? ` ${showName(make(gone.spec).name)} vervalt dan.` : ''}`
    : `${known ? '' : 'Niet gedaan? Geeft niks. '}${f.reason}`;
  return h('section', { class: 'card fix' }, h('h2', {}, title), h('p', {}, body),
    h('div', { class: 'row' },
      known ? null : h('button', { class: 'btn primary', onclick: () => { setTick(f.from, 'ride', true); toast('Goed gedaan, die staat erin.'); } }, 'Ja, gedaan'),
      h('button', { class: `btn${known ? ' primary' : ''}`, onclick: () => applyFix(f) }, f.type === 'move' ? 'Haal in' : known ? 'Laat los' : 'Nee'),
      known ? h('button', { class: 'btn', onclick: () => setTick(f.from, 'ride', true) }, 'Toch gedaan') : null,
      f.type === 'move' ? h('button', { class: 'btn', onclick: drop }, 'Laat zitten') : null));
}

async function applyFix(f) {
  const s = make(f.session.spec);
  state.handled[f.id] = f.type === 'move' ? 'verplaatst' : 'vervallen';
  if (f.type === 'move') {
    const fix = { id: f.id, from: f.from, ...(state.overrides[f.from] && 'ride' in state.overrides[f.from] ? { ride: state.overrides[f.from].ride } : {}) };
    state.overrides[f.from] = { ...(state.overrides[f.from] || {}), ride: null };
    await change(f.to, { ride: f.spec, fix }, `Gemist op ${dateFull(f.from)}: ${s.name} verplaatst naar ${dateFull(f.to)}. ${f.reason}`, { noteTitle: 'Coach: training verplaatst' });
  } else {
    if (!hasLink() && !state.demo) state.notDone = { ...state.notDone, [`${f.from} ride`]: true }; // je zei het zelf: dan vraagt Week het niet nog eens
    save();
    log('gemist', `${s.name} (${dateFull(f.from)}) vervalt. ${f.reason}`, f.from);
    render();
  }
}

// ---------------------------------------------------------------- analyse tonen

const adjText = (v) => (v >= 0.5 ? 'zwaarder' : v <= -0.5 ? 'lichter' : 'blijft even zwaar');

function analysisBlock(a) {
  return h('div', { class: `ana v-${a.verdict || 'geen'}` },
    h('p', { class: 'ana-h' }, `${showName(a.name)} `, h('span', { class: 'ana-v' }, !a.verdict ? 'Geen meting' : a.verdict === 'zwaar' && a.reasons.includes('Zwaarder dan gepland.') ? 'Zwaarder dan gepland' : VERDICT_TEXT[a.verdict])),
    h('ul', {}, a.reasons.map((r) => (a.verdict === 'zwaar' && r === 'Zwaarder dan gepland.' ? 'Dit kostte flink meer dan er in je schema stond. Neem na zo\'n dag wat extra rust.' : r)).map((r) => h('li', {}, plainAna(a.verdict === 'zwaar' ? r.replace(' Precies waar hij moet zitten.', '') : r)))));
}

// Op Vandaag: de coach over je laatste training, en of je op schema ligt. De cijfers staan er klein onder.
function lastRideNote(t, { day, verdict, pain }) {
  const pick = pickFor(t);
  const yest = addDays(t, -1);
  const note = (x, { cls = 'goed', flow } = {}) => h('p', { class: `last-ride v-${cls}` }, x ? h('b', {}, `${x.head} `) : null, x?.text || null,
    flow ? (x ? ` ${flow}` : h('b', {}, flow)) : null); // de cijfers erachter staan bij Voortgang
  if (otherPlan()) { // Bergop kent dat plan niet, dus wel een compliment maar geen oordeel
    return !pain && verdict.level === 'groen' && (actsBy[yest] || []).some((a) => (isRideAct(a) && !isShortRide(a)) || isRunAct(a)) ? note({ head: pick(['Lekker bezig geweest gisteren!', 'Goed gedaan gisteren!']) }) : null;
  }
  // De laatste zeven dagen: wat stond er, en is het gedaan?
  const week = [...Array(7)].map((_, i) => addDays(t, -1 - i)).map((date) => {
    const d = dayPlan(date); const ride = d ? materialize(d).find((x) => x.slot === 'ride') : null;
    return { date, ride, planned: !!ride, done: !!ride && rideDone(date, ride.spec), skipped: !!d?.skipped?.some((x) => x.slot === 'ride') };
  });
  const late = clockHour() >= 21 && !!day && !doneFor(t, day); // zegt de coach dat overslaan mag, dan niet ook nog dat er één over is
  const flow = pain || late || verdict.level !== 'groen' ? '' : proud(t, onSchedule(week), pick);
  const y = week[0];
  const now = day ? materialize(day).find((x) => x.slot === 'ride') : null;
  if (y.done && y.ride.kind === 'event') return note({ head: 'Wat een dag gisteren!', text: `${y.ride.name}: die zit erop. Geniet ervan en herstel rustig.` });
  if (now?.kind === 'event') return null; // vandaag telt alleen je tocht
  if (day && doneFor(t, day)) return flow ? note(null, { flow }) : null; // je training van vandaag zit erop: dan niet meer over gisteren
  const list = Object.values(anaStore().analysis).filter((x) => x.date < t && x.date >= addDays(t, -3) && x.verdict && x.verdict !== 'vrij').sort((a, b) => b.date.localeCompare(a.date));
  const a = list[0];
  // Alleen vragen naar een gemiste rit als je verder wel traint, anders is het zeuren.
  const other = (actsBy[yest] || []).some((x) => (isRideAct(x) && !isShortRide(x)) || isRunAct(x)); // iets anders gedaan is niet gemist
  if (a?.date !== yest && y.planned && !y.done && !other && !pain && !data.error && (strayOn(yest) || y.ride.kind === 'event' || week.some((x) => x.done))) {
    if (strayOn(yest) || y.ride.kind === 'event') { // meteen af te vinken, zonder zoeken
      const p = note({ head: y.ride.kind === 'event' ? `Is je ${goalWord(y.ride.sport === 'Run')} gisteren gelukt?` : 'Was dat gisteren je training?', text: strayOn(yest) ? 'Er kwam iets binnen dat Bergop niet mag lezen. ' : '' }, { cls: 'gemist' });
      p.append(h('button', { type: 'button', class: 'linkbtn', onclick: () => { setTick(yest, 'ride', true); toast('Afgevinkt'); } }, y.ride.kind === 'event' ? 'Ja, gelukt' : 'Ja, vink af')); return p;
    }
    return note(missedLine(verdict.level !== 'groen' || !materialize(day || { sessions: [] }).some((x) => x.slot === 'ride'), pick, !!state.notDone?.[`${yest} ride`]), { cls: 'gemist' });
  }
  if (!a) return flow ? note(null, { flow }) : null;
  const kind = QUALITY_FNS.has(a.fam) ? 'quality' : /long/.test(a.fam) ? 'long' : 'easy';
  const x = lookBack({ when: a.date === yest ? 'gisteren' : dayLong(a.date), kind, verdict: a.verdict, reasons: a.reasons, next: QUALITY_FNS.has(a.fam) ? (FAM_PLAIN[a.fam] || FAM_NAME[a.fam]).replace(/^./, (x) => x.toLowerCase()) : '', pick });
  // Na een zware training geen "op schema", maar wat het voor vandaag betekent.
  if (a.verdict === 'zwaar') {
    const next = now && !(now.hard && verdict.level === 'groen') && clockHour() < 21 && !(now && rideDone(t, now.spec)) ? afterHeavy({ kind: now?.kind, eased: verdict.level !== 'groen' }) : '';
    return note(x, { cls: a.verdict, flow: next });
  }
  return note(x, { cls: a.verdict, flow });
}

// Bovenaan Voortgang: hoe het met je gaat, in één zin, met daaronder waar de coach dat aan ziet.
const WAY = { rest: ['M8 4v14M14 4v14', 'rust'], up: ['M5 17L17 5M8 5h9v9', 'omhoog'], flat: ['M4 11h14M12 5l6 6-6 6', 'gelijk'], down: ['M5 5l12 12M17 8v9H8', 'omlaag'] };
function progressCard(t) {
  const p = progress({ acts: data.acts, well: wellBy, t, lthr: lthrFromAthlete(data.athlete), runLthr: runLthrFromAthlete(data.athlete), run: runGoal(), hours: fmtHours });
  if (!p.lines.length) return null;
  const top = (...x) => h('div', { class: 'pg-top' }, h('h2', {}, 'Wat de coach ziet'), ...x); // het oordeel naast de kop, dan de beklimmingen
  return h('section', { class: 'sec pg' }, top(h('p', { class: `pg-head${/vooruit|pakt het weer op/.test(p.head) && !/herstellen/.test(p.head) ? ' good' : ''}` }, p.head)), (runGoal() ? null : monthClimb(t)) || journey(t),
    h('ul', { class: 'pg-list' }, p.lines.map((x) => h('li', { class: `pg-${x.way}` },
      svgEl('svg', { viewBox: '0 0 22 22', role: 'img', 'aria-label': WAY[x.way][1] }, svgEl('path', { d: WAY[x.way][0] })), h('div', {}, h('b', {}, x.name), h('p', {}, x.text))))),
    p.known ? null : h('p', { class: 'muted small' }, 'Na een week of vier trainen ziet de coach of je vooruitgaat.'));
}
function analysisCard() {
  if (otherPlan()) {
    const last = [...data.acts].filter((a) => a.start_date_local).sort((a, b) => b.start_date_local.localeCompare(a.start_date_local)).slice(0, 6);
    return card('Je laatste trainingen', last.length ? h('div', { class: 'acts' }, last.map((a) => actRow(a, { day: true })))
      : h('p', { class: 'hint' }, 'Nog geen trainingen. Zodra er een in intervals.icu staat, zie je hem hier.'));
  }
  const st = anaStore();
  const list = Object.values(st.analysis).filter((x) => x.verdict).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const row = (a) => h('div', { class: 'ana-row' }, h('span', { class: 'ana-d' }, dateNice(a.date)), analysisBlock(a));
  const fams = Object.entries(st.adj).filter(([, v]) => Math.abs(v) >= 0.2);
  return h('details', { class: 'more' }, h('summary', {}, 'Per training'),
    h('p', { class: 'muted small' }, 'Ging een training makkelijk, dan wordt de volgende van die soort zwaarder. Was hij zwaar, dan lichter.'),
    fams.length ? h('div', { class: 'adj' }, fams.map(([k, v]) => h('span', { class: `adj-c ${v > 0 ? 'up' : v < 0 ? 'down' : ''}` }, `${FAM_PLAIN[k] || cap(FAM_NAME[k] || k)}: ${adjText(v)}`))) : null,
    list.length
      ? list.map(row)
      : h('p', { class: 'hint' }, 'Nog geen trainingen om te bekijken. Train met je horloge of hartslagband, dan verschijnt hier wat de coach ziet.'));
}

// Kracht vlak voor een zware dag schuift op. Dan staat erbij van welke dag; dat volgt uit de dagen die je koos.
// Hoe lang je echt bezig was: bij "gedaan" hoort je eigen tijd, niet de geplande.
function realMin(date, x) {
  if (x.kind === 'event') return 0;
  const mine = (actsBy[date] || []).filter((a) => (x.slot === 'gym' ? isGymAct(a) : sessionDone({ slot: 'ride', spec: x.spec }, [a])));
  return Math.round(Math.max(0, ...mine.map((a) => (a.moving_time || 0) / 60)));
}
// Wat je bij een training ziet staan: na "gedaan" je eigen tijd, overal dezelfde.
const shownMin = (date, x) => (statusOf(date, x)[0] === 'gedaan' && realMin(date, x)) || x.minutes;
// Blijft de lange rit door weinig uren kort, dan zit er geen klimwerk in. Dan belooft het plan dat ook niet.
// Eén week uit je plan in het kort, onder je berg.
let planPick = null;
// De finishvlag, voor de dag waar je het voor doet.
const finishFlag = () => svgEl('svg', { viewBox: '0 0 30 26', class: 'peek-flag', 'aria-hidden': 'true' }, svgEl('path', { d: 'M3 2v23', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round' }), svgEl('rect', { x: 5, y: 2, width: 24, height: 15, fill: '#fff', stroke: '#1c1c1c', 'stroke-width': 1 }), svgEl('path', { d: 'M5 2h6v5H5zM17 2h6v5h-6zM11 7h6v5h-6zM23 7h6v5h-6zM5 12h6v5H5zM17 12h6v5h-6z', fill: '#1c1c1c' }));
const weekSessions = (w) => weekPlan(w).days.flatMap((d) => materialize(d).map((x) => [d.date, x]));
function weekPeek(w, t) {
  const now = w.start <= t && t <= w.end; const list = weekSessions(w); const min = weekMin(w); const big = list.find(([, x]) => x.kind === 'event')?.[1];
  const km = (d) => (d === state.settings.eventDate ? state.settings.eventKm : midGoals(state.settings).find((m) => m.date === d)?.km);
  return [h('div', { class: 'peek-h' },
    h('p', { class: 'peek-t' }, h('b', {}, `Week ${w.number}`), ' ', h('span', {}, now ? 'deze week' : `${dateNice(w.start)} tot ${dateNice(w.end)}`)),
    h('button', { type: 'button', class: 'linkbtn', 'aria-label': `Open week ${w.number}`, onclick: () => { viewWeek = w.start; openDay = null; tab = 'week'; render(); } }, min ? h('b', {}, fmtHours(r5(min)), big ? h('small', {}, big.sport === 'Run' ? ' + loop' : ' + tocht') : null) : null, h('span', {}, 'Open week'), chevron('M9 5l7 7-7 7'))),
  list.length ? h('ul', { class: 'peek-l' }, list.map(([d, x]) => h('li', { class: x.kind === 'event' ? 'peek-goal' : '' }, h('span', { class: 'peek-d' }, dayShort(d)), h('span', { class: 'peek-n' }, showName(x.name), d <= t && statusOf(d, x)[0] === 'gedaan' ? h('small', { class: 'peek-ok' }, 'gedaan') : null), h('span', { class: 'peek-p' }, x.blocks ? profileChart(x.blocks, { mini: true, run: x.sport === 'Run' }) : x.kind === 'event' ? finishFlag() : null), h('span', { class: 'peek-m' }, x.kind === 'event' ? (km(d) ? `${kmText(km(d))} km` : '') : fmtHours(near5(x.minutes)))))) : h('p', { class: 'muted' }, 'Rust')];
}
function phaseText(phase, s) {
  // Zijn je dagen te kort voor zwaarder werk, dan belooft het plan dat ook niet.
  const hard = otherPlan() ? 1 : weeks().filter((w) => w.phase === phase).flatMap((w) => weekPlan(w).days).flatMap((d) => d.sessions).filter((x) => x.slot === 'ride' && !isLongFn(x.spec.fn) && x.spec.fn !== 'event' && hardFn(x.spec.fn, x.spec.phase)).length;
  const long90 = () => weeks().filter((w) => w.phase === phase).flatMap((w) => weekPlan(w).days).some((d) => d.sessions.some((x) => x.spec.fn === 'long' && x.spec.min >= 90));
  if (!hard && !otherPlan() && (phase === 'opbouw' || (phase === 'specifiek' && !isRunGoal(s) && !long90()) || (phase === 'basis' && !isRunGoal(s)))) return `Rustige ${isRunGoal(s) ? 'lopen' : 'ritten'} die passen bij je tijd. Zo bouw je conditie op.`;
  if (phase !== 'specifiek' || isRunGoal(s) || otherPlan()) return phaseGoal(phase, s);
  // Vragen je tussendoelen de meeste weken, dan belooft deze fase geen reeks lange ritten.
  const own = weeks().filter((w) => w.phase === phase); const big = own.filter((w) => weekPlan(w).days.some((d) => d.sessions.some((x) => x.spec.fn === 'long' && x.spec.min >= 90)));
  if (own.some((w) => w.mid && !w.swap) && big.length < own.length / 2) return 'Rond je tussendoelen train je korter, zodat je fris bent. In de weken ertussen komt je langere rit terug.';
  const longs = own.flatMap((w) => weekPlan(w).days).flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'long').map((x) => make(x.spec));
  return !longs.length || longs.some((x) => x.blocks.some((b) => b.steps.some((q) => q.p > 70))) ? phaseGoal(phase, s)
    : `Rustige lange ritten, zo lang als je tijd toelaat.${hard ? ' Het zwaardere werk zit in je trainingen door de week.' : ''}`;
}
// Zolang je zelf geen gymdagen koos, kiest Bergop ze: dan is er ook niets verschoven.
const gymOwn = () => state.settings.gymPicked || String(state.settings.gymDays) !== String(DEFAULT_SETTINGS.gymDays);
function gymMoved(day, x) {
  if (state.settings.gymFix && weekStart(day.date) >= state.settings.gymFix) return '';
  if (!gymOwn() && state.settings.gymMode !== 'mix') return '';
  const s = state.settings; const mix = s.gymMode === 'mix';
  const days = weekPlan(weekFor(weeks(), day.date)).days;
  if (mix && !days.some((d) => d.sessions.some((y) => y.spec.fn === 'gym'))) return ''; // rustige week: alles thuis
  const own = x.spec?.fn === 'mat' && mix ? s.matDays || [] : s.gymDays || [];
  const same = (y) => y.slot === 'gym' && (!mix || y.spec.fn === x.spec?.fn); // bij Beide elk soort apart
  if (x.slot !== 'gym' || s.gymMode === 'none' || state.overrides[day.date] || own.includes(dow(day.date))) return '';
  const on = (i) => days.find((d) => dow(d.date) === i);
  const open = own.filter((i) => on(i) && !on(i).free && !state.overrides[on(i).date] && !on(i).sessions.some(same));
  // Zijn er twee verschoven, dan krijgt elk zijn eigen dag.
  const moved = days.filter((d) => d.sessions.some(same) && !own.includes(dow(d.date)) && !state.overrides[d.date]);
  const from = moved.length > 1 ? open[moved.findIndex((d) => d.date === day.date)] : open.sort((a, b) => Math.abs(a - dow(day.date)) - Math.abs(b - dow(day.date)))[0];
  return from == null ? '' : `verschoven van ${dayLong(on(from).date).toLowerCase()}`;
}
const heavyOn = (d) => !!d?.sessions.some((x) => x.slot === 'ride' && (x.spec.fn === 'event' || hardFn(x.spec.fn, x.spec.phase) || isLongFn(x.spec.fn)));
// Op een krachtdag voor iets zwaars: een tip, met de beste andere dag als knop. Jij beslist, Bergop verplaatst niets.
function gymTip(day) {
  const t = today(); if (!day || day.date < t || otherPlan()) return null;
  const gym = day.sessions.find((x) => x.slot === 'gym'); const own = gym && materialize(day).find((x) => x.slot === 'gym');
  if (own?.kind !== 'gym' || gym.spec.extra || statusOf(day.date, own)[0] === 'gedaan' || state.gymStay?.includes(day.date)) return null;
  const next = dayPlan(addDays(day.date, 1))?.sessions.find((x) => x.slot === 'ride' && (x.spec.fn === 'event' || hardFn(x.spec.fn, x.spec.phase) || isLongFn(x.spec.fn))); if (!next) return null;
  const run = isRunFn(next.spec.fn) || next.spec.sport === 'Run';
  const what = next.spec.fn === 'event' ? (run ? 'je loop' : 'je tocht') : isLongFn(next.spec.fn) ? `je lange ${run ? 'loop' : 'rit'}` : make(next.spec).kind === 'test' ? 'je test' : 'een zware training';
  const fit = (d) => !heavyOn(d) && !heavyOn(dayPlan(addDays(d.date, 1))); const free = gymRoom(day, fit); const best = free.find((d) => !d.sessions.length) || free[0];
  return h('section', { class: 'gym-tip', role: 'note' }, h('p', {}, h('b', {}, `${day.date === t ? 'Morgen' : 'De dag erna'} staat ${what} klaar. `), `Tip: ${best ? 'verplaats je kracht' : 'houd je kracht licht'}, dan begin je met frisse benen.`),
    h('div', { class: 'row wrap' }, best ? h('button', { type: 'button', class: 'btn primary', 'aria-label': `Verplaats naar ${dateFull(best.date)}`, onclick: () => gymTo(day, gym, best.date) }, `Naar ${dateFull(best.date)}`) : null,
      free.length > 1 ? moveGym(day, gym, { fit: (d) => fit(d) && d.date !== best.date, label: 'Andere dag…' }) : null,
      h('button', { type: 'button', class: 'btn', onclick: () => change(day.date, { gym: null }, `${make(gym.spec).name} overgeslagen`) }, 'Sla over'),
      h('button', { type: 'button', class: 'btn', onclick: () => { state.gymStay = [...(state.gymStay || []).filter((d) => d >= t), day.date]; save(); render(); } }, 'Laat staan')));

}
function dayPanel(day, sess) {
  const t = today();
  const panel = h('div', { class: 'day-p' });
  const acts = day.date < t ? {} : dayActs(day);
  for (const x of sess) panel.append(sessionRow(day.date, x, { detail: true, acts: acts[x.slot], lone: innerWidth < 1180 && sess.length === 1 && x.kind !== 'event' })); // op een laptop staat de naam in het open vak zelf, want de kolom erboven staat ver weg
  if (day.date >= t && sess.some((x) => gymMoved(day, x))) panel.append(h('p', { class: 'hint' }, 'Kracht schuift op als de dag erna zwaar is. Zo begin je daar fris aan.'));
  const tip = gymTip(day); if (tip) panel.append(tip);
  const long = day.sessions.find((x) => x.slot === 'ride' && isLongFn(x.spec.fn)); const swap = long && day.date >= t && dow(day.date) > 4 ? moveMenu(day, long, true) : null;
  if (swap && acts.ride) acts.ride.querySelector('.row').prepend(swap); // alles wat je aan een dag kunt veranderen, staat op één plek
  const stray = day.date <= t ? strayOn(day.date) : null; const mine = day.date <= t ? mineBtn(day.date, day) : null;
  if (stray) panel.prepend(h('div', { class: 'day-ext' }, actRow(stray), mine?.matches?.('.linkbtn') ? (mine.className = 'btn', mine) : mine)); // eerst wat er binnenkwam, dan pas de training
  for (const a of analysisOf(day.date)) panel.append(analysisBlock(a));
  if (mine && !stray) panel.append(mine);
  if (canLate(day.date, day)) panel.append(h('p', {}, 'Er stond niets. Ging je toch op pad?'), h('button', { type: 'button', class: 'btn', onclick: () => anywaySheet(day.date) }, 'Toch getraind'));
  if (day.date < t) return panel;
  if (!sess.length && (day.free || canAnyway(day.date, day))) panel.append(h('p', {}, extraText(day)), stray ? '' : extraBtn(day) || (canAnyway(day.date, day) ? h('button', { type: 'button', class: 'btn', onclick: () => anywaySheet(day.date) }, 'Toch trainen') : ''));
  const both = besideBtn(day.date, day); if (both && !stray) panel.append(h('div', { class: 'row wrap' }, both));
  onceHint(panel);
  const longer = plusBlock(day) || longerBlock(day);
  const side = innerWidth >= 1180 && panel.querySelector('.detail:has(> .profile-fig)'); // op een laptop bij de andere knoppen, niet onder alle stappen
  if (longer && side) { const tick = side.querySelector(':scope > .tick'); if (tick) tick.before(longer); else side.append(longer); } else if (longer) panel.append(longer);
  if (acts.rest) panel.append(acts.rest);
  return panel;
}
// Rit en kracht op één dag: de uitleg over afvinken één keer is genoeg.
function onceHint(root) { [...root.querySelectorAll('.tick > .hint')].filter((x) => x.textContent.startsWith('Neem je hem op')).slice(1).forEach((x) => x.remove()); }
// Passen de knoppen op je telefoon niet boven het menu, dan komt het woord van de coach eronder te staan.
function fitHero() {
  if (tab !== 'vandaag' || innerWidth >= 500 || !$main.querySelector) return;
  const say = $main.querySelector('.hero .lens > .coach'); const own = $main.querySelector('.hero > .hero-acts'); const acts = $main.querySelector('.hero .advice .row') || own; if (!acts) return; // vraagt de coach iets, dan tellen zijn knoppen
  const low = () => acts.getBoundingClientRect().bottom + window.scrollY > $nav.getBoundingClientRect().top - 6;
  const hero = $main.querySelector('.hero'); if (hero.querySelector('.hero-mtn.is-done')) return; // je training zit erop: dan gaat het compliment voor de knoppen
  const why = hero.querySelector('.why-s'); const talk = hero.querySelector('.coach');
  if (why && talk && !talk.children.length) { const rest = talk.textContent.replace(why.textContent.trim(), '').replace('Doe het vandaag liever rustig aan.', '').trim(); if (rest) talk.textContent = rest; else talk.remove(); } // de reden staat al boven de knoppen
  if (own && own === acts && say && low()) own.after(say);
  if (low()) hero.classList.add('snug'); // eerst de tekening lager
  if (low()) hero.classList.add('tight'); // past het dan nog niet, dan mag de tekening weg: de blokken staan ook in Week
}
// De knoppen per training: ride en gym horen bij hun eigen training, rest is voor een dag waar de rit is overgeslagen.
function dayActs(day) {
  const ride = day.sessions.find((x) => x.slot === 'ride');
  const gym = day.sessions.find((x) => x.slot === 'gym');
  const btns = h('div', { class: 'row wrap' });
  const undo = state.overrides[day.date] && !state.overrides[day.date].frozen ? h('button', { class: 'btn', onclick: () => undoDay(day.date) }, 'Terug naar het plan') : null;
  if (ride && isRunFn(ride.spec.fn)) {
    btns.append(...[
      ...easierBtns(day),
      h('button', { class: 'btn', onclick: () => skipAhead(day.date) }, 'Loop overslaan'),
      ...(canRun(day) ? swapBtns(day) : []),
      moveMenu(day, ride)].filter(Boolean));
  } else if (ride && ride.spec.fn !== 'event') {
    btns.append(...[
      ...easierBtns(day),
      h('button', { class: 'btn', onclick: () => skipAhead(day.date) }, 'Rit overslaan'),
      insideBtn(day) || outsideBtn(day),
      ...(canRun(day) ? swapBtns(day) : []),
      moveMenu(day, ride)].filter(Boolean));
  }
  if (ride && undo) btns.append(undo);
  return {
    ride: ride && btns.childElementCount ? h('details', { class: 'more acts' }, h('summary', {}, 'Deze dag anders'), btns, rouvyWhy(day)) : null,
    gym: gym ? h('details', { class: 'more acts' }, h('summary', {}, ride ? `${gym.spec.fn === 'gym' ? 'Kracht' : 'Matoefeningen'} anders` : 'Deze dag anders'), h('div', { class: 'row wrap' },
      h('button', { class: 'btn', onclick: () => change(day.date, { gym: null }, `${make(gym.spec).name} overgeslagen`) }, gym.spec.fn === 'gym' ? 'Kracht overslaan' : 'Overslaan'), moveGym(day, gym), !ride && undo)) : null,
    rest: !ride && !gym && undo ? h('div', { class: 'row wrap' }, undo) : null,
  };
}

// Slecht weer, of geen kans om buiten te rijden: de rit naar binnen, nooit langer dan je daar wilt fietsen.
const hoursWord = (m) => (m % 60 === 0 || m % 60 === 30 ? `${num(m / 60, m % 60 ? 1 : 0)} uur` : fmtHours(m));
function insideSpec(day) {
  const { spec } = rideOf(day); const w = weekFor(weeks(), day.date);
  const hard = (d) => { const x = rideOf(dayPlan(d)); return !!x && (hardFn(x.spec.fn, x.spec.phase) || isLongFn(x.spec.fn) || x.spec.fn === 'event'); };
  const heavy = w ? weekPlan(w).days.filter((d) => d.date !== day.date && d.sessions.some((x) => x.slot === 'ride' && hardFn(x.spec.fn, x.spec.phase))).length : 0;
  const calm = !w || easyWeek(w) || !!w.mid || !!w.after || hurtNow() || (day.date === today() && !freshToday) || heavy >= 2
    || hard(addDays(day.date, -1)) || hard(addDays(day.date, 1)) || (rideTier(state.settings, w) === 'starter' && w.idx < 4);
  const fam = spec.phase === 'basis' ? 'tempo' : 'sweetspot';
  const neu = insideRide(spec, state.settings, { calm, lvl: w ? Math.min(adjustedLvl(fam, spec.lvl ?? 1), capFor(fam, w)) : spec.lvl ?? 1 });
  // Twee weekenden achter elkaar binnen: dan zegt de coach er één keer iets over.
  const went = (n) => (state.settings.insideWeeks || []).includes(addDays(weekStart(day.date), -7 * n));
  return neu.wasLong && went(1) && !went(2) ? { ...neu, again: true } : neu;
}
function insideBtn(day) {
  if (!inside() || !canRun(day)) return null;
  const { spec } = rideOf(day);
  if (spec.indoor || isRunFn(spec.fn) || isSwapped(spec)) return null;
  const neu = insideSpec(day);
  return h('button', { type: 'button', class: 'btn', onclick: () => change(day.date, { ride: neu }, neu.out
    ? `${showName(make(spec).name)} (${fmtHours(make(spec).minutes)}) wordt binnen ${showName(make(neu).name)} (${fmtHours(make(neu).minutes)})` : `${make(spec).name}: binnen in plaats van buiten`) },
  neu.out ? `Kan niet buiten? ${hoursWord(neu.min).replace(' ', '\u00a0')}\u00a0binnen${neu.wasLong && neu.fn !== 'z2' ? ', wel steviger' : ''}` : 'Toch binnen');
}
function outsideBtn(day) {
  const { spec } = rideOf(day);
  if (!inside() || !spec.indoor || spec.wasLong || isSwapped(spec)) return null; // een geruilde lange rit zet je terug met "Terug naar het plan"
  const { out, ...rest } = spec;
  return h('button', { type: 'button', class: 'btn', onclick: () => change(day.date, { ride: { ...rest, indoor: false, min: out || spec.min } }, `${make(spec).name}: buiten in plaats van binnen`) }, 'Toch buiten');
}

// De lange training is ingekort op je weekuren. Komt het een keer uit, dan maak je hem met één
// tik langer, en net zo makkelijk weer terug. Niet aanbieden als een blessure opspeelt.
function longerBlock(day) {
  const ride = day.sessions.find((x) => x.slot === 'ride');
  if (!ride || day.date < today() || rideDone(day.date, ride.spec)) return null;
  const { more, was, ...spec } = ride.spec;
  const run = isRunFn(spec.fn);
  if (was) {
    return h('div', { class: 'longer' }, h('p', {}, h('b', {}, `Langer gemaakt: ${fmtHours(spec.min)}.`), ' Deze week kom je daarmee boven je uren.'),
      h('button', { type: 'button', class: 'btn', onclick: () => shorterAgain(day.date, { ...spec, min: was, more: spec.min }) }, `Terug naar ${fmtHours(was)}`));
  }
  if (!more || (rugOn(today())?.value ?? 0) >= 4 || (adviceNow?.t === today() && dismissedLevel(today()) == null)) return null; // ook niet als herstel vandaag voorgaat
  return h('div', { class: 'longer' }, h('p', {}, h('b', {}, 'Heb je meer tijd?'), ` ${fmtHours(spec.min)} past binnen je weekuren. Kun je een keer langer, maak er dan ${fmtHours(more)} van.`),
    h('button', { type: 'button', class: 'btn', onclick: () => change(day.date, { ride: { ...spec, min: more, was: spec.min } }, `${run ? 'Lange duurloop' : 'Lange rit'} langer gemaakt: ${fmtHours(more)} in plaats van ${fmtHours(spec.min)}`) }, `Maak er ${fmtHours(more)} van`));
}
async function shorterAgain(date, spec) {
  await change(date, { ride: spec }, `${isRunFn(spec.fn) ? 'Lange duurloop' : 'Lange rit'} weer ${fmtHours(spec.min)}, binnen je weekuren`);
}

// ---------------------------------------------------------------- korter, langer, rustiger of feller
// Je training zelf bijstellen. De grenzen staan in lengthRange; pas na "Pas aan" verandert er iets.
let freshToday = true; // je herstel van vandaag is in orde (gezet door het scherm Vandaag)
let restToday = ''; // de datum waarop de coach streng rust adviseert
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

// ---------------------------------------------------------------- de coach over je tijd
// De coach begint er zelf over: past je tijd bij je doel, doe je al meer dan je schema, of lukt het juist niet?
// Eén voorstel tegelijk. Bij nee is het klaar tot de volgende fase, of tot je doel of tijd verandert.
let timeMemo = { key: '', val: null };
function timeSays(target = null) {
  const s = state.settings;
  const key = JSON.stringify([target, s.avail, s.kidsMode, s.kidsAnchor, s.busyWeeks, s.eventDate, s.eventKm, s.eventHm, s.eventSport, s.mids, s.planStart, s.fit, s.ready, s.noTest, s.rode, s.ran, s.ranNow, s.longFit, s.noExtra, s.rideBase, s.rideOwn, s.rideKm, s.runBase, s.runOwn, s.runKm, s.bikeMode, s.bikeDays, s.runOn, s.runDays, s.runMin]);
  if (timeMemo.key !== key) timeMemo = { key, val: timeAdvice(s, target) };
  return timeMemo.val;
}
const timeSig = (kind, phase) => `${kind}|${hash(JSON.stringify([state.settings.eventDate, state.settings.eventKm, state.settings.eventHm, state.settings.eventSport, state.settings.avail]))}|${phase}`;
const said = (kind, sig) => { state.timeTalk = { ...state.timeTalk, [kind]: sig }; };
const hoursSpan = (a, b) => { const lo = Math.floor(a / 30) / 2; const hi = Math.floor(b / 30) / 2; return lo === hi ? `zo'n ${num(lo, lo % 1 ? 1 : 0)} uur` : `zo'n ${num(lo, lo % 1 ? 1 : 0)} tot ${num(hi, hi % 1 ? 1 : 0)} uur`; };
const extraWords = (m) => ({ 30: 'een half uur', 60: 'een uur', 90: 'anderhalf uur' }[m]);
const dayName = (d) => dayLong(addDays(weekStart(today()), d));
const phaseNow = (t) => weekFor(weeks(), t)?.phase || (t < state.settings.planStart ? 'basis' : '');
const freeWords = (add) => (add?.type === 'free' && weeks().some((w) => w.kids) ? ' in je gewone weken' : '');

function timeTopic(t) {
  const s = state.settings;
  if (state.demo || state.setup || otherPlan() || !hasGoal() || s.example || hurtNow()) return null;
  if (tooSoon()) return null; // eerst een haalbaar doel, dan pas over meer tijd
  if (state.reviewed[addDays(weekStart(t), -7)]?.reasons?.some((r) => /herstelweek/.test(r))) return null; // net te veel gedaan: dan niet om meer vragen
  const w = weekFor(weeks(), t); const phase = phaseNow(t);
  if (!['basis', 'opbouw', 'specifiek'].includes(phase) || w?.recovery || w?.mid || w?.after) return null;
  const talk = state.timeTalk || {}; const run = runGoal(); const f = fitAt(s, {}) || {};
  const x = run ? null : reach(s, today()); const tight = !!x && !x.ok; // zegt Plan dat je doel krap is, dan de coach ook
  const words = (kind, a, does) => timeTalk({ kind, tight, goal: mainGoal().short, run, phase, does, span: a && hoursSpan(a.lo, a.hi), extra: a?.add && extraWords(a.add.more), day: a?.add && dayName(a.add.day), free: freeWords(a?.add) });
  // Twee weken op rij minder dan 60% gelukt: korter maken. Hooguit eens per vier weken.
  const past = [1, 2, 3].map((n) => state.reviewed[addDays(weekStart(t), -7 * n)]).filter((r) => r && !r.skipped && r.compliance != null);
  const missed = past.filter((r) => r.compliance < 0.6).length;
  // Zonder koppeling weten we niet wat je deed, dan zeggen we hier niets over.
  const week1 = state.reviewed[addDays(weekStart(t), -7)]; const justDone = midGoals(s).some((m) => m.date === addDays(t, -1));
  if (api && missed >= 2 && !justDone && !(week1?.compliance >= 0.85)) { // lukte de laatste week wel, of was gisteren je doel: dan niet
    if (talk.less && daysBetween(talk.less, t) < 28) return null; // en dan ook niet om meer tijd vragen
    const smaller = Object.fromEntries(Object.entries(s.avail).map(([k, list]) => [k, list.map((m) => (m ? Math.max(Math.min(m, 30), Math.round(m * 0.8 / 15) * 15) : 0))]));
    if (JSON.stringify(smaller) === JSON.stringify(s.avail)) return null;
    return { kind: 'less', sig: t, words: words('less'), yes: 'Maak het korter', no: 'Laat zo', avail: smaller, done: 'Je trainingen zijn wat korter. Zo houd je het beter vol.' };
  }
  if (early()) return null; // de eerste weken laten we eerst zien wat er lukt
  if (api && (missed || state.level < 0.98)) return null; // lukt het nu niet, dan vraagt de coach niet om meer
  const real = run ? f.runWeek : f.rideWeek; const steady = run ? f.steady : f.rideSteady;
  let kind = 'more'; let a = real && steady >= 6 ? timeSays(real) : null;
  if (a?.status !== 'short' || !a.add || talk.more === timeSig('more', phase)) { kind = 'short'; a = timeSays(); }
  if (a?.status !== 'short' || talk[kind] === timeSig(kind, phase)) return null;
  return { kind, sig: timeSig(kind, phase), words: words(kind, a, kind === 'more' ? hoursSpan(real, real) : ''), ...moreTime(a), phase };
}
// Wat "ja" doet: die ene dag krijgt meer tijd.
function moreTime(a) {
  if (!a.add) return { no: 'Goed om te weten' };
  const { type, day, more } = a.add; const s = state.settings; const min = s.avail[type][day] + more;
  return { yes: 'Ja, voeg toe', no: 'Dit is wat lukt', avail: { ...s.avail, [type]: s.avail[type].map((m, i) => (i === day ? min : m)) },
    done: `${cap(dayName(day))} staat nu op ${fmtHours(min)}${freeWords(a.add)}. Je schema is meteen aangepast.` };
}
const answered = (x) => {
  for (const kind of ['short', 'more']) said(kind, timeSig(kind, phaseNow(today())));
  if (x.kind === 'less') said('less', x.sig);
};
function takeTime(x) {
  state.settings.avail = structuredClone(x.avail);
  answered(x); // niet meteen om nog meer vragen
  settingsChanged(); if (!wiz) toast(x.done);
}
function timeCard(t) {
  const x = timeTopic(t); if (!x) return null;
  return h('section', { class: 'talk', 'aria-labelledby': 'talk-t' },
    h('h2', { id: 'talk-t' }, x.words.head), h('p', {}, x.words.text),
    h('div', { class: 'row wrap' },
      x.avail ? h('button', { class: 'btn', onclick: () => takeTime(x) }, x.yes) : null,
      h('button', { class: 'btn', onclick: () => {
        answered(x); save(); render();
        toast(x.kind === 'less' ? 'Goed, we laten het zo.' : 'Prima. We halen alles uit de tijd die je hebt.');
      } }, x.no)));
}
// Feestdagen vrij houden. Wie al een schema had, krijgt één keer de vraag, zodra er een training op een feestdag staat.
// Dagen die al voorbij zijn, blijven zoals ze waren.
function setHolidays(on, train = state.settings.holidayTrain || []) {
  const s = state.settings; const t = today(); const w = weekFor(weeks(), t);
  if (w && !otherPlan()) for (const day of weekPlan(w).days) {
    if ((day.date >= t && !day.sessions.some((x) => statusOf(day.date, x)[0] === 'gedaan')) || state.overrides[day.date]) continue;
    const of = (slot) => day.sessions.find((x) => x.slot === slot)?.spec || null;
    state.overrides[day.date] = { ride: of('ride'), gym: of('gym'), frozen: true };
  }
  s.holidays = on; s.holidayTrain = train; settingsChanged();
}
function holidayCard(t) {
  const s = state.settings;
  if (s.holidays != null || state.demo || state.setup || !state.wizardDone || otherPlan() || !hasGoal() || s.example) return null;
  const hit = [...Array(15).keys()].map((i) => addDays(t, i)).filter((d) => d >= s.planStart && freeDay(d) && dayPlan(d)?.sessions.some((x) => x.spec.fn !== 'event'));
  if (!hit.length) return null;
  const names = hit.map((d) => `${dayLong(d)} ${dateNice(d)}`);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} en ${names[names.length - 1]}` : names[0];
  const done = (on) => { setHolidays(on); toast(on ? 'Je feestdagen zijn vrij, ook in je kalender' : 'Prima, je schema loopt door'); };
  return h('section', { class: 'talk', 'aria-labelledby': 'holi-t' },
    h('h2', { id: 'holi-t' }, 'Wil je de feestdagen vrij?'),
    h('p', {}, `Op ${list} ${names.length > 1 ? 'staan trainingen' : 'staat een training'}. Houd je feestdagen vrij, dan schuift de belangrijkste training zo mogelijk op en vervalt de rest. Je hoeft niets in te halen.`),
    h('div', { class: 'row wrap' },
      h('button', { type: 'button', class: 'btn primary', onclick: () => done(true) }, 'Ja, houd ze vrij'),
      h('button', { type: 'button', class: 'btn', onclick: () => done(false) }, 'Nee, train door')));
}
// De aanloop naar je eerste test volgt je eigen dagen. Komt die daarmee niet uit, dan vraagt de coach één keer om
// hooguit twee dagen extra. Die gelden alleen in die weken; je vaste uren blijven zoals ze zijn.
function leadCard(t) {
  const s = state.settings;
  if (state.demo || state.setup || otherPlan() || !hasGoal() || s.example || hurtNow()) return null;
  const x = leadExtra(s, t);
  if (!x || s.leadAsked === x.start || daysBetween(t, x.start) > 14) return null;
  const pick = x.days.map((d) => d.date); const one = pick.length === 1;
  const label = (d) => cap(`${dayLong(d)} ${dateNice(d)}`);
  const done = (days) => {
    s.leadAsked = x.start;
    if (days) s.extraDays = { ...s.extraDays, ...Object.fromEntries(days.map((d) => [d, LEAD_MIN])) };
    settingsChanged(); toast(days ? 'Staat in je schema. Daarna gelden je eigen dagen weer.' : 'Prima. We houden je eigen dagen aan.');
  };
  return h('section', { class: 'talk lead', 'aria-labelledby': 'lead-t' },
    h('h2', { id: 'lead-t' }, one ? 'Kun je één keer extra fietsen?' : 'Kun je twee keer extra fietsen?'),
    h('p', {}, `Dan kom je beter voorbereid aan je eerste test. Het is ${one ? 'één rit' : 'twee keer een rit'} van ${LEAD_MIN} minuten, alleen in de aanloop. Een andere dag kiezen mag.`),
    x.days.map((d, i) => h('label', { class: 'lead-day' }, h('span', { class: 'sr' }, `Extra rit ${i + 1}`),
      h('select', { onchange: (e) => { pick[i] = e.target.value; } }, d.options.map((o) => h('option', { value: o, ...(o === d.date ? { selected: true } : {}) }, label(o)))))),
    h('div', { class: 'row wrap' },
      h('button', { type: 'button', class: 'btn primary', onclick: () => done(pick) }, 'Ja, voeg toe'),
      h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Nee, dit zijn mijn dagen')));
}
// Vul je meer uren in dan je schema gebruikt, dan zegt de app dat er gewoon bij.
function usedWords() {
  const sum = state.settings.avail.free.reduce((n, m) => n + (Number(m) || 0), 0);
  const top = Math.max(0, ...weeks().map((w) => weekPlan(w).days.flatMap(materialize).reduce((n, x) => n + (x.slot === 'ride' && x.kind !== 'event' ? x.minutes : 0), 0)));
  return top && top < sum * 0.85 ? `Je schema gebruikt hooguit zo'n ${num(Math.round(r5(top) / 30) / 2, 1).replace(/[.,]0$/, '')} uur van deze tijd.` : '';
}
// Hetzelfde bij het kiezen van je tijd: genoeg, of een voorstel met één knop.
function timeNote() {
  if (otherPlan() || !hasGoal()) return null;
  if (tooSoon()) { const used = usedWords(); return used ? h('p', { class: 'hint time-note' }, used) : null; } // dan niet aanmoedigen om langer te lopen; de waarschuwing staat al bij je doel
  const a = timeSays(); if (!a) return null; const goal = mainGoal().short;
  if (a.status === 'enough') {
    if (tightNow()) return early() ? growLine() : null; // niet zeggen dat het ruim genoeg is als dat niet zo is
    const used = usedWords(); return used ? h('p', { class: 'hint time-note' }, used) : null; // geen oordeel over of je tijd genoeg is
  }
  // Al besproken: niet nog eens vragen.
  if (state.timeTalk?.short === timeSig('short', phaseNow(today()))) return h('p', { class: 'hint time-note' }, `Elke training telt. Heb je een keer meer tijd, maak dan je lange ${runGoal() ? 'loop' : 'rit'} langer.`);
  if (early()) return growLine(); // vragen om meer tijd komt later, als je een paar weken bezig bent
  const x = moreTime(a);
  // Beloof alleen een langere rit als die er ook komt: soms houdt je opbouw hem tegen, niet je tijd.
  if (!runGoal() && state.settings.grow && tightNow()) {
    const s = state.settings; const at = (y) => reach(state.setup ? { ...y, holidays: y.holidays ?? true } : y, today())?.best || 0;
    if (!x.avail || at({ ...s, avail: x.avail }) < at(s) + 10) return null;
  }
  const w = timeTalk({ kind: 'short', goal, run: runGoal(), phase: 'basis', span: hoursSpan(a.lo, a.hi), extra: a.add && extraWords(a.add.more), day: a.add && dayName(a.add.day), free: freeWords(a.add) });
  return h('div', { class: 'time-note' }, h('p', {}, a.add ? `Lukt ${extraWords(a.add.more)} extra op ${dayName(a.add.day)}${freeWords(a.add)}? Dan ${runGoal() ? 'bouw je meer kilometers op' : 'worden veel van je lange ritten langer'}.` : w.text), x.avail ? h('button', { type: 'button', class: 'btn', onclick: () => takeTime({ ...x, kind: 'short' }) }, 'Ja, voeg toe') : null);
}

// Druk: alleen vandaag korter, of de hele week als drukke week.
// De tekst belooft alleen wat er echt te kiezen is.
function shortText({ kids, today: day, week, sess, done }) {
  if (kids) return `Je trainingen zijn deze week korter. ${day ? 'Toch nog te lang, of heb je weer tijd?' : 'Heb je weer tijd?'}`;
  if (day) return week ? 'Maak vandaag korter, of maak er een drukke week van.' : 'Maak je training van vandaag korter.';
  return `${!sess.length ? 'Vandaag is al een rustdag.' : done ? 'Vandaag zit erop.' : 'Vandaag is al kort.'} Maak er een drukke week van?`;
}
function shortOption(t, day) {
  const w = weekFor(weeks(), t); const ride = canRun(day);
  const ov = ride ? null : busyDay(t, day); // de rit zelf korter maken kan al met de knop daarvoor
  const week = w && w.phase !== 'race' && w.after !== 1;
  if (!ov && !week) return null;
  return h('button', { type: 'button', class: 'btn', onclick: () => busySheet(t, day, ov, week ? w : null) }, w?.kids ? 'Drukke week aanpassen' : ov ? 'Ik heb het druk' : 'Drukke week');
}
// Wat er op een drukke dag verandert: een kortere training, en matoefeningen in plaats van de gym.
function busyDay(t, day) {
  const of = (slot) => day.sessions.find((x) => x.slot === slot);
  const ride = of('ride'); const gym = of('gym'); const ov = {};
  if (ride && ride.spec.fn === 'event') return null;
  if (ride && !rideDone(t, ride.spec)) { const neu = shortSpec(t, ride.spec); if (neu && make(neu).minutes < make(ride.spec).minutes) ov.ride = neu; }
  if (gym && gym.spec.fn === 'gym' && !sessionDone(gym, actsBy[t] || []) && !byHand(t)) ov.gym = { ...gym.spec, fn: 'mat' };
  return Object.keys(ov).length ? ov : null;
}
function busySheet(t, day, ov, w, { title: head = '', more = [] } = {}) {
  const names = (list) => list.map((x) => `${showName(make(x).name)} (${fmtHours(make(x).minutes)})`).join(' en ');
  const short = (list) => list.map((x) => `${showName(make(x).name)}, ${fmtHours(make(x).minutes).replace(' ', '\u00a0')}.`).join(' '); // wat je had, staat al op Vandaag
  const old = ov ? names(Object.keys(ov).map((slot) => day.sessions.find((x) => x.slot === slot).spec)) : '';
  const neu = ov ? names(Object.values(ov)) : '';
  const soft = calmShort(ov?.ride); const calm = soft ? { ...ov, ride: soft } : null;
  if (dow(t) === 6 && !w?.kids) w = null; // op zondag is de hele week alleen nog vandaag
  const pick = (fn) => () => { d.close(); fn(); };
  const opt = (title, text, fn) => h('button', { type: 'button', class: 'btn busy-opt', onclick: pick(fn) }, h('b', {}, title), h('span', {}, text));
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'busy-t' },
    h('h2', { id: 'busy-t', tabindex: '-1' }, head || (ov ? 'Hoe druk heb je het?' : w?.kids ? 'Deze week is druk' : 'Drukke week?')),
    head || !ov ? null : h('p', { class: 'muted' }, t !== today() ? `Je training van ${dayLong(t)} wordt korter.` : shortText({ kids: w?.kids, today: !!ov, week: !!w, sess: materialize(day), done: materialize(day).every((x) => statusOf(t, x)[0] === 'gedaan') })),
    h('div', { class: 'stack' },
      ov ? opt(calm ? 'Kort en fel' : t === today() && !head ? 'Alleen vandaag' : 'Kort en rustig', short(Object.values(ov)), () => change(t, ov, `Drukke dag: ${old} wordt ${neu}`)) : null,
      calm ? opt('Kort en rustig', short(Object.values(calm)), () => change(t, calm, `Drukke dag: ${old} wordt ${names(Object.values(calm))}`)) : null,
      more.map(([a, b, fn]) => opt(a, b, fn)),
      w ? opt(w.kids ? 'Toch een gewone week' : 'De hele week', w.kids ? 'Vanaf vandaag weer je gewone minuten per dag.' : `Vanaf vandaag tot en met zondag krijg je de minuten van een drukke week, samen hooguit ${fmtHours(state.settings.avail.kids.reduce((n, m) => n + (Number(m) || 0), 0))}${w.idx < 4 || runGoal() || w.recovery ? '' : ', soms met een kortere maar fellere training'}. Wat al voorbij is, blijft staan.`,
        () => { setBusy(w, !w.kids); toast(w.kids ? 'Deze week is weer een gewone week' : 'Deze week is nu een drukke week'); }) : null,
      h('button', { type: 'button', class: 'linkbtn', onclick: () => d.close() }, 'Niets veranderen')));
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d);
  modal(d);
  d.querySelector('h2').focus();
}

// Kracht naar een andere dag van de week. Niet op een vrije dag of de dag van je tocht.
const gymRoom = (day, fit) => weekPlan(weekFor(weeks(), day.date)).days.filter((d) => d.date >= today() && d.date !== day.date && !d.free && !d.sessions.some((x) => x.slot === 'gym' || x.spec.fn === 'event') && (!fit || fit(d)));
function gymTo(day, gym, to) {
  state.overrides[day.date] = { ...(state.overrides[day.date] || {}), gym: null, gymMoved: to };
  change(to, { gym: gym.spec }, `${make(gym.spec).name} verplaatst van ${dateFull(day.date)} naar ${dateFull(to)}`, { noteTitle: 'Coach: training verplaatst' })
    .then(() => calOn() && day.date >= today() && syncRange(day.date, 1).catch(() => {}));
}
// Met een toetsenbord loop je met de pijltjes door een lijst: dan voert hij pas iets uit als je op de knop ernaast drukt.
function careful(el, label, go) {
  const by = (on) => { if (on) el.dataset.keys = '1'; else delete el.dataset.keys; }; el.addEventListener('keydown', (e) => by(e.key !== 'Tab')); el.addEventListener('pointerdown', () => by(false));
  el.addEventListener('change', () => {
    const btn = el.nextElementSibling?.matches('.pick-go') ? el.nextElementSibling : null;
    if (!el.value) btn?.remove(); else if (!el.dataset.keys) go(el.value);
    else if (!btn) el.after(h('button', { type: 'button', class: 'btn primary pick-go', onclick: () => go(el.value) }, label));
  });
  return el;
}
function moveGym(day, gym, { fit = null, label = 'Andere dag…' } = {}) {
  const opts = gymRoom(day, fit); if (!opts.length) return null;
  return careful(h('select', { class: 'btn', 'aria-label': 'Verplaats naar een andere dag' }, h('option', { value: '' }, label), opts.map((d) => h('option', { value: d.date }, dateFull(d.date)))), 'Verplaats', (to) => gymTo(day, gym, to));
}
// Zet je rit of loop op een andere dag van dezelfde week. Wordt dat zwaar, dan vraagt hij het eerst.
function moveRide(day, ride, to, reset = () => {}) {
  const t = today(); const target = weekPlan(weekFor(weeks(), day.date)).days.find((d) => d.date === to);
  const isHard = hardFn(ride.spec.fn, ride.spec.phase);
  const neighbors = [addDays(to, -1), addDays(to, 1)].filter((d) => d !== day.date).some((d) => {
    const near = weekFor(weeks(), d); const x = near && weekPlan(near).days.find((y) => y.date === d); // ook de zondag of maandag van de week ernaast
    return x?.sessions.some((s2) => s2.slot === 'ride' && hardFn(s2.spec.fn, s2.spec.phase));
  });
  const back = target.sessions.find((x) => x.slot === 'ride'); // staat daar al een rit, dan ruilen ze van plek
  const go = () => {
    state.overrides[day.date] = { ...(state.overrides[day.date] || {}), ...(back ? { ride: { ...back.spec, indoor: day.indoor }, swap: to } : { ride: null, moved: to }) };
    const name = make(ride.spec).name;
    change(to, { ride: { ...ride.spec, indoor: target.indoor }, ...(back ? { swap: day.date } : {}) }, `${name} verplaatst van ${dateFull(day.date)} naar ${dateFull(to)}`, { noteTitle: 'Coach: training verplaatst' })
      .then(() => calOn() && day.date >= t && syncRange(day.date, 1).catch(() => {}));
  };
  const gym = target.sessions.find((x) => x.slot === 'gym' && x.spec.fn !== 'mat');
  if (isHard && gym && !neighbors) { reset(); askSheet('Toch verplaatsen?', `Op ${dateFull(to)} staat ook je kracht. Samen wordt dat een zware dag. Je kunt de kracht daarna naar een andere dag verplaatsen.`, 'Verplaats', go, 'Niets veranderen', true); return; }
  if (isHard && neighbors) { reset(); askSheet('Toch verplaatsen?', 'Dan heb je twee zware dagen achter elkaar. Een andere dag is beter voor je herstel.', 'Verplaats', go, 'Niets veranderen', true); } else go();
}
function moveMenu(day, ride, end = false) { // end: alleen de andere dag van het weekend, met één knop
  const t = today();
  const w = weekFor(weeks(), day.date);
  const plan = weekPlan(w);
  // Voor een tocht of wedstrijd niet verplaatsen naar de dagen erna.
  const race = plan.days.find((d) => d.date > day.date && d.sessions.some((x) => x.spec.fn === 'event'))?.date;
  const opts = plan.days.filter((d) => d.date >= t && d.date !== day.date && !(race && d.date > race) && !shut(d.date) && !d.sessions.some((x) => x.slot === 'ride' && !(end && x.spec.fn !== 'event' && !rideDone(d.date, x.spec))));
  if (!opts.length) return null;
  const other = end ? opts.find((d) => dow(d.date) === 11 - dow(day.date) && !d.free) : null; if (end && !other) return null;
  const pick = (to) => { if (to) moveRide(day, ride, to, () => { sel.value = ''; }); };
  const sel = end ? h('button', { type: 'button', class: 'btn', onclick: () => pick(other.date) }, `Liever ${dayLong(other.date).toLowerCase()}`) : h('select', { class: 'btn', 'aria-label': 'Verplaats naar een andere dag' }, h('option', { value: '' }, 'Andere dag…'), opts.map((d) => h('option', { value: d.date }, `${dateFull(d.date)}${d.free ? `, ${d.free.name}` : d.sessions.some((x) => x.slot === 'gym' && x.spec.fn !== 'mat') ? ', kracht' : d.sessions.length ? ', matoefeningen' : ''}`)));
  return end ? sel : careful(sel, 'Verplaats', pick);
}

// ---------------------------------------------------------------- Plan

// De laatste dag van het plan: je einddoel, of de tocht die je daarna nog rijdt.
const planEnd = (all) => all.filter((w) => w.after && w.mid).pop()?.midGoal.date || state.settings.eventDate;

// Is je doel op maandag, dan is die laatste week alleen de dag zelf: die telt niet als trainingsweek. Net als op de voorpagina.
const weekCount = (all) => { const d = planEnd(all); return all.length - (all.length > 1 && d && weekStart(d) === d ? 1 : 0); };

// Is je doel krap voor waar je nu naartoe groeit? Dan zeggen we dat vroeg, met wat wel past. Eén tekst voor de wizard en Plan.
// In de wizard: terug naar stap 1 om een ander doel te kiezen.
const otherGoalBtn = () => (wiz ? h('button', { type: 'button', class: 'btn', onclick: () => { wiz.step = 0; pickOpen.goal = -2; if (state.setup) { state.setup = { step: 0 }; save(); } renderWizard(); document.getElementById('wizard').scrollTop = 0; } }, 'Kies een ander doel') : tab === 'plan' ? h('button', { type: 'button', class: 'btn', onclick: () => { tab = 'instellingen'; setPage = 'goal'; render(); scrollTo(0, 0); } }, 'Kies een ander doel') : null);
// Heeft dezelfde loop een kortere afstand die wel past, dan kies je die met één tik.
const shorterRun = () => { const s = state.settings; const ev = EVENTS.find((e) => e.name === s.eventName);
  const r = (ev?.routes || []).filter((x) => x.km < Number(s.eventKm) && !tooSoon(x.km)).sort((a, b) => b.km - a.km)[0];
  return r ? h('button', { type: 'button', class: 'btn', onclick: () => { Object.assign(s, { eventKm: r.km, eventHm: r.hm ?? '' }); settingsChanged(); } }, `Kies ${kmText(r.km)} km`) : null; };
const soonNote = () => { const soon = otherPlan() || state.demo ? null : tooSoon();
  return soon ? h('section', { class: 'reach stop', role: 'note' }, h('h3', {}, 'Dit doel komt te snel'), h('p', {}, soon), h('div', { class: 'row wrap' }, shorterRun(), otherGoalBtn())) : null; };
// Bij je uren meteen eerlijk: is je doel met deze tijd krap, dan staat dat daar al. De keuzes staan aan het eind.
// Hetzelfde voor een loper: komt de langste loop niet in de buurt van wat fijn is voor je afstand?
function runTight() {
  const s = state.settings; const km = Number(s.eventKm) || 0; if (!runGoal() || otherPlan() || state.demo || !hasGoal() || km <= 15 || tooSoon()) return null;
  const need = km > 30 ? 150 : 90;
  const best = Math.max(0, ...weeks().filter((w) => !w.after).flatMap((w) => weekPlan(w).days).flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'runlong').map((x) => make(x.spec).minutes));
  return best && best < need * 0.85 ? { best, need, km } : null;
}
// Anderhalf uur meer op één dag, ook in een drukke week.
const longerDay = (s, top) => ({ free: s.avail.free.map((m, i) => (i === top ? m + 90 : m)), kids: s.avail.kids.map((m, i) => (i === top && Number(m) ? m + 90 : m)) });
// Meer dan 40% te kort is niet krap maar te ver. Dat zeggen we eerlijk.
const enough = (x) => fmtHours(Math.ceil((x.need * 0.9) / 15) * 15); // vanaf hier noemt reach het goed
// Deed je minder dan de helft van je geplande lopen? Dan zegt veel fietsen nog niet dat je benen zwaarder lopen aankunnen.
function ranLess(plan) {
  const runs = plan.days.filter((d) => d.sessions.some((x) => x.slot === 'ride' && isRunFn(x.spec.fn)));
  return runs.length > 0 && runs.filter((d) => (actsBy[d.date] || []).some(isRunAct) || handRide(d.date)).length < runs.length / 2;
}
const hilly = (s) => Number(s.eventHm) >= Number(s.eventKm) * 10;
const tooFar = (x) => x.best < x.need * 0.6;
// Vlak voor je tocht verandert meer tijd niets meer.
const tooLate = () => !state.setup && daysBetween(today(), state.settings.eventDate) < 28;
// Bij het kiezen en in de eerste vier weken geen oordeel over je doel: niemand weet dan hoe snel je vooruitgaat.
const early = () => !!wiz || !!state.setup || daysBetween(state.settings.planStart || today(), today()) < 28;
const growLine = () => { const x = runGoal() || (longWhen(Math.max(0, ...state.settings.avail.free.slice(5).map(Number))).weeks) ? null : reach({ ...state.settings, holidays: state.settings.holidays ?? true }, today());
  const words = [x?.best ? `Met deze tijd groeit je lange ${runGoal() ? 'loop' : 'rit'} naar ${fmtHours(x.best)}.` : '', usedWords()].filter(Boolean).join(' ');
  return words ? h('p', { class: 'hint time-note' }, words) : null; };
const tightLine = () => (early() ? null : tightNow());
function tightNow() {
  if (tooLate()) return null;
  const rt = runTight(); if (rt) return h('p', { class: 'hint warn-t' }, `Voor ${kmText(rt.km)} km helpt een langere duurloop: die van jou groeit tot ${fmtHours(rt.best)}, en ${fmtHours(rt.need)} is fijner.`);
  const s = state.settings; if (otherPlan() || state.demo || runGoal() || !s.grow || !hasGoal()) return null;
  const x = reach(state.setup ? { ...s, holidays: s.holidays ?? true } : s, today());
  const bodyFirst = () => { const top = s.avail.free.indexOf(Math.max(...s.avail.free)); return reach({ ...s, holidays: s.holidays ?? true, avail: longerDay(s, top) }, today())?.best <= x.best + 5; };
  if (x && !x.ok && bodyFirst()) return h('p', { class: 'hint warn-t' }, `Je lange rit groeit vanaf wat je nu rijdt, tot ${fmtHours(x.best)}. Meer uren invullen verandert dat nu niet.`);
  return !x || x.ok ? null : h('p', { class: 'hint warn-t' }, `Voor ${kmText(s.eventKm)} km is een lange rit van ${enough(x)} fijner. Die van jou groeit tot ${fmtHours(x.best)}.`);
}
// Wat helpt er echt bij een krap doel: meer tijd op één dag, of een latere datum? Dat rekent Bergop na, want met weinig uren
// maakt een latere datum niets uit.
function whatHelps() {
  const s = { ...state.settings, holidays: state.settings.holidays ?? true }; const run = runGoal();
  const best = (x) => (run ? Math.max(0, ...season(x).filter((w) => !w.after).flatMap((w) => generateWeek(w, x, 1).days).flatMap((d) => d.sessions).filter((y) => y.spec.fn === 'runlong').map((y) => y.spec.min || 0)) : reach(x, today())?.best || 0);
  const top = s.avail.free.indexOf(Math.max(...s.avail.free)); const now = best(s);
  const more = best({ ...s, avail: longerDay(s, top) }) >= now + 25;
  const later = best({ ...s, eventDate: addDays(s.eventDate, 56) }) > now + 10;
  const mid = !run && s.mids?.length && best({ ...s, mids: [] }) >= now + 25;
  return [mid ? `Je ${s.mids.length > 1 ? 'tussendoelen kosten' : 'tussendoel kost'} je een paar lange ritten.` : '', more ? 'Een dag met wat meer tijd helpt het meest.' : '', later ? `Een latere datum helpt ${more ? 'ook' : 'je verder'}.` : ''].filter(Boolean).join(' ');
}
// Een kortere afstand van dezelfde tocht: de langste die past, en de knop om hem te kiezen.
const shorterRide = (x) => { const s = state.settings;
  const kms = (EVENTS.find((e) => e.name === s.eventName)?.routes || []).filter((r) => Number(r.km) < Number(s.eventKm) && longOk(x.best, longNeed(r.km, r.hm))).map((r) => Number(r.km));
  return kms.length ? Math.max(...kms) : null; };
const rideBtn = (km) => h('button', { type: 'button', class: 'btn', onclick: () => { const s = state.settings; const ev = EVENTS.find((e) => e.name === s.eventName); const r = ev.routes.find((q) => Number(q.km) === km);
  Object.assign(s, { eventKm: r.km, eventHm: r.hm ?? '', summitName: r.summit?.name ?? ev.summit?.name ?? '', summitAlt: r.summit?.alt ?? ev.summit?.alt ?? null }); settingsChanged(); } }, `Kies ${kmText(km)} km`);
// Wanneer deed je je laatste FTP-test? Een test die verviel omdat je FTP al klopte, telt ook.
function testedOn(t = today()) {
  if (runGoal() || otherPlan() || state.demo || state.setup || !hasGoal()) return null;
  for (const w of weeks().filter((x) => x.start <= t).reverse()) {
    if (state.settings.noTest?.[w.start]) return w.start;
    if (!w.ftpTest) continue;
    const day = weekPlan(w).days.find((d) => d.date <= t && d.sessions.some((x) => x.spec.fn === 'ramptest' && statusOf(d.date, x)[0] === 'gedaan'));
    if (day) return day.date;
  }
  return null;
}
// Na 2 tot 3 weken één keer advies over hoe je je doel het beste haalt. Zo belooft de wizard het. Het zegt alleen wat er
// gemeten is of uit je schema volgt, en nooit wat je wel of niet zou kunnen. Na vier weken praat timeCard verder.
const adviceFits = () => { const s = state.settings; return !otherPlan() && hasGoal() && !s.example && daysBetween(s.planStart || today(), s.eventDate) >= 56; };
function goalCard(t) {
  const s = state.settings; const n = daysBetween(s.planStart || t, t);
  if (state.demo || state.setup || !adviceFits() || n < 14 || n > 27 || state.timeTalk?.best === s.planStart || hurtNow()) return null;
  const on = testedOn(t); if (!on && n < 21) return null; // liefst na je test, en anders na drie weken
  const kg = pickedWeight()?.value; const f = ftp(); const run = runGoal();
  const long = Math.max(0, ...weeks().filter((w) => w.end >= t && !w.after).flatMap((w) => weekPlan(w).days).flatMap((d) => d.sessions).filter((x) => x.spec.fn === (run ? 'runlong' : 'long')).map((x) => make(x.spec).minutes));
  const map = dayGoals(t).find((g) => g.date === s.eventDate); const x = run ? null : reach(s, today());
  const y = goalAdvice({ run, wkg: on && f && kg ? f / kg : null, map: !!map, long: long ? fmtHours(long) : '', help: (run ? runTight() : x && !x.ok) ? whatHelps() : '' });
  const done = () => { said('best', s.planStart); save(); render(); };
  return h('section', { class: 'talk', 'aria-labelledby': 'best-t' }, h('h2', { id: 'best-t' }, `Zo werk je naar ${mainGoal().short} toe`), ...y.map((p) => h('p', {}, p)),
    h('div', { class: 'row wrap' }, h('button', { type: 'button', class: 'btn', onclick: done }, 'Duidelijk'),
      map && on && f && kg ? h('button', { type: 'button', class: 'btn', onclick: () => openCourse(map) }, 'Bekijk je tochtkaart') : on && f && !kg ? h('button', { type: 'button', class: 'btn', onclick: () => { tab = 'instellingen'; setPage = 'body'; render(); scrollTo(0, 0); } }, 'Vul je gewicht in') : null));
}
function reachNote() {
  if (early() || tooLate()) return null;
  const rt = runTight();
  if (rt) return h('section', { class: 'reach', role: 'note' }, h('h3', {}, 'Zo kom je nog verder'),
    h('p', {}, `Met deze tijd kom je tot een lange duurloop van ${fmtHours(rt.best)}. Voor ${kmText(rt.km)} km is ${fmtHours(rt.need)} fijner.`),
    h('p', {}, `${whatHelps()} Een kortere afstand kan ook.`.trim()), otherGoalBtn());
  const s = state.settings; if (otherPlan() || state.demo || runGoal() || !s.grow || !hasGoal()) return null;
  const x = reach(state.setup ? { ...s, holidays: s.holidays ?? true } : s, today()); const less = state.timeTalk?.less; const eased = less && daysBetween(less, today()) < 28; // net korter gemaakt: dan niet meteen om meer tijd vragen
  if (!x || x.ok || (eased && !tooFar(x))) return null;
  const km = shorterRide(x);
  // Houdt de tijd van die dag je lange rit klein, zeg dat dan, met de knop die helpt. Een koppeling verandert daar niets aan.
  const bound = s.longFit && (reach({ ...s, longFit: false, holidays: s.holidays ?? true }, today())?.best || 0) >= x.best + 25;
  return h('section', { class: `reach${tooFar(x) ? ' stop' : ''}`, role: 'note' },
    h('h3', {}, tooFar(x) ? 'Dit is nog een flinke stap' : 'Zo kom je nog verder'),
    h('p', {}, `${bound ? 'Met de tijd die je nu hebt,' : 'In jouw tempo'} kom je tot een lange rit van ${fmtHours(longest(longList()) || x.best)}. Voor ${kmText(s.eventKm)} km${hilly(s) && longNeed(s.eventKm, s.eventHm) > longNeed(s.eventKm) ? ' met zoveel klimmen' : ''} is ${enough(x)} fijner.`),
    h('p', {}, [km ? `De ${km} km past goed bij waar je dan staat.` : hilly(s) && x.km >= Number(s.eventKm) * 0.9 ? 'Een tocht van deze lengte met minder klimmen past goed bij waar je dan staat.' : x.km >= 40 && x.km < Number(s.eventKm) ? `Een tocht van rond de ${x.km} km${hilly(s) ? ' met minder klimmen' : ''} past goed bij waar je dan staat.` : '', whatHelps()].filter(Boolean).join(' ')),
    km ? rideBtn(km) : otherGoalBtn(),
    bound ? h('p', { class: 'hint' }, 'Mag je lange rit soms langer duren dan de tijd van die dag? ', h('button', { type: 'button', class: 'linkbtn', onclick: () => { s.longFit = false; settingsChanged(); toast('Je lange rit mag nu langer duren'); } }, 'Lange rit mag langer'))
      : x.data || hasLink() ? h('p', { class: 'hint' }, 'Gaat het sneller dan verwacht, dan past je schema zich aan en verdwijnt deze melding.')
      : h('p', { class: 'hint' }, 'Met een koppeling ziet Bergop hoe je lange ritten gaan. Gaan ze goed, dan worden ze sneller langer.'));
}
// Een schema van voor versie 108 bouwt pas stap voor stap op als je dat zelf aanzet, vanaf de eerstvolgende maandag.
function growCard() {
  const s = state.settings; if (otherPlan() || state.demo || runGoal() || !hasGoal() || s.example) return null;
  if (!s.grow) {
    return card('Je lange rit stap voor stap langer',
      h('p', {}, 'Je uren per week blijven zoals je ze opgaf. Daarbinnen begint je lange rit bij wat je nu kunt, en wordt hij stap voor stap langer. Was je ziek of ging het zwaar, dan doe je het rustiger aan.'),
      h('p', { class: 'small muted' }, 'Vanaf maandag. Je eerste lange ritten kunnen korter worden dan nu. Terug kan altijd.'),
      h('button', { class: 'btn', onclick: () => { s.grow = addDays(weekStart(today()), 7); settingsChanged(); toast(`Vanaf ${dateNice(s.grow)} wordt je lange rit stap voor stap langer`); } }, 'Stap voor stap opbouwen'));
  }
  return h('p', { class: 'small muted grow-on' }, `Je lange rit volgt wat je aankunt, en je week blijft binnen de uren die je opgaf${plusWeeks().length ? `, op ${extraWeeks(plusWeeks().length)} met iets extra na` : ''}. `,
    h('button', { type: 'button', class: 'linkbtn', onclick: () => askSheet('Liever de vaste opbouw?', 'Dan volgt je lange rit een vast schema naar je doel, ook als dat meer is dan je nu gewend bent. De uren van je komende weken veranderen mee. Terug kan altijd.', 'Vaste opbouw', () => { s.grow = ''; settingsChanged(); toast('Je schema volgt weer de vaste opbouw'); }) }, 'Kies een vaste opbouw'));
}
// Wat je op de berg ziet, op Plan en aan het eind van de wizard hetzelfde.
const noGym = (s) => s.gymMode === 'none' || !(s.gymDays?.length || (s.gymMode === 'mix' && s.matDays?.length));
const mtnNote = (ws) => `Elk vak is een week, met je uren erin${noGym(state.settings) ? '' : ', ook die van kracht'}. Hoe roder, hoe meer uren.${ws.some((w) => w.mid) ? ' Zwart is een week met een tussendoel, zonder de uren van die dag zelf.' : ''}`;
function viewPlan() {
  const all = weeks();
  const t = today();
  const out = [];
  const s = state.settings;
  // Dezelfde berg als op Vandaag, met daaronder elke week als balk in de kleur van zijn vak.
  const to = daysBetween(t, s.eventDate);
  // Tik een week in je berg aan en je ziet wat je dan doet. Zonder keuze is dat deze week.
  const inMtn = all.filter((w) => w.phase !== 'na'); const cur0 = inMtn.find((w) => w.start === planPick) || inMtn.find((w) => w.end >= t) || inMtn[inMtn.length - 1];
  const peek = h('div', { class: 'peek' }); let held = false;
  const showPeek = (w) => { planPick = w.start; if (held) peek.style.minHeight = `${peek.offsetHeight}px`; /* krimpt niet, anders verspringt alles onder je vinger */ peek.replaceChildren(...weekPeek(inMtn.find((x) => x.start === w.start), t)); }; showPeek(cur0);
  const pickOf = { at: cur0.start, on: showPeek, say: (w) => `Week ${w.number}, ${dateNice(w.start)}, ${fmtHours(r5(weekMin(w)))}` };
  const m = mountain(t, all, false, true, true, goalBoard(to < 0 ? `✓ ${!didGoal() ? 'geweest' : runGoal() ? 'gelopen' : 'gereden'}` : to === 0 ? 'Vandaag' : `Nog ${to} ${to === 1 ? 'dag' : 'dagen'}`), null, innerWidth >= 1000, pickOf);
  m.svg.addEventListener('pointerdown', () => { held = true; const up = () => { held = false; peek.style.minHeight = ''; for (const e of ['pointerup', 'pointercancel']) removeEventListener(e, up); }; for (const e of ['pointerup', 'pointercancel']) addEventListener(e, up); }); // alleen tijdens het slepen even hoog, ook als je naast de berg loslaat
  const ahead = h('p', { class: 'sub', hidden: true }); const why = h('div', {});
  out.push(card(`Naar ${s.eventName}`,
    h('p', { class: 'sub' }, `${weekCount(all) === 1 ? '1 week' : `${weekCount(all)} weken`}, van ${dateFull(s.planStart)} tot ${dateFull(planEnd(all))}. Tik op een week.`),
    h('div', { class: 'plan-mtn' }, m.svg, m.slide), peek, ahead,
    h('details', { class: 'more' }, h('summary', {}, 'Uitleg bij je berg'), h('p', { class: 'small muted' }, mtnNote(all)), why,
      ...[timeLine(), fitLine(), landLine(), readyLine()].filter(Boolean).map((x) => h('p', { class: 'small muted' }, x)), s.grow ? growCard() : null),
    ((list) => (list.length ? h('div', { class: 'row wrap' }, list.map((g) => h('button', { type: 'button', class: 'btn course-btn', onclick: () => openCourse(g) }, courseChart(g.course, true), h('span', {}, list.length > 1 ? `Tochtkaart ${g.short}` : dayFtp() && dayWeight() ? 'Bekijk je tochtkaart' : 'Maak je tochtkaart', chevron('M9 5l7 7-7 7'))))) : null))(dayGoals(t))), reachNote(), soonNote(), s.grow ? null : growCard());
  const rows = all.map((w) => {
    let min = 0; let goal = null; let long = 0; const goals = [];
    for (const day of weekPlan(w).days) for (const x of materialize(day)) if (x.kind === 'event') { goal = x; goals.push(x.sport === 'Run' ? 'loop' : 'tocht'); } else { min += x.minutes; if (x.spec?.fn === (runGoal() ? 'runlong' : 'long')) long = Math.max(long, x.minutes); }
    return { w, min, goal, long, goals: [...new Set(goals)].join(' en ') };
  });
  const most = Math.max(1, ...rows.map((x) => x.min));
  // Waar je naartoe werkt: de langste rit of loop die nog komt.
  const long1 = longWhy(rows.reduce((n, x) => Math.max(n, x.long), 0));
  const still = rows.filter((x) => x.w.end >= t && x.long); const top = still.reduce((a, b) => (!a || b.long >= a.long ? b : a), null); const more = top && still.filter((x) => r5(x.long) === r5(top.long)).length > 1; // even lang: de laatste, net als aan het eind van de wizard
  if (top) { ahead.hidden = false; ahead.append(`Je langste ${runGoal() ? 'trainingsloop' : 'trainingsrit'} is `, h('b', {}, fmtHours(r5(top.long))), `, ${more ? 'voor het laatst ' : ''}${top.w.start <= t ? 'deze week' : `in de week van ${dateNice(top.w.start)}`}.`); if (long1) why.append(h('p', { class: 'small muted' }, long1)); } // het waarom staat bij de uitleg
  const row = ({ w, min, goal, long, goals }) => {
    const cur = w.start <= t && t <= w.end;
    const note = [cur ? 'deze week' : null, w.mid ? (w.midGoal?.name?.length > 40 ? midShort(w.midGoal.name) : w.midGoal?.name || 'tussendoel') : w.recovery ? 'herstel' : w.back ? 'rustig' : null, long ? `lange ${runGoal() ? 'loop' : 'rit'} ${fmtHours(r5(long))}` : longLoop(w) ? `lange loop ${fmtHours(r5(longLoop(w)))}` : null, w.kids ? 'druk' : null, weekPlan(w).days.some((d) => d.sessions.some((x) => plusOf(x.spec))) ? 'met extra' : null, !w.mid && weekPlan(w).days.some((d) => d.free) ? 'met feestdagen' : null].filter(Boolean).join(', ');
    return h('button', { type: 'button', class: `wk${cur ? ' cur' : ''}`, 'aria-label': `Week ${w.number}, ${dateNice(w.start)}, ${fmtHours(r5(min))}${goal ? (goal.sport === 'Run' ? ' en je loop' : ' en je tocht') : ''}${note ? `, ${note}` : ''}`, onclick: () => { viewWeek = w.start; openDay = null; tab = 'week'; render(); } },
      h('span', { class: 'wk-n' }, String(w.number)),
      h('span', { class: 'wk-d' }, dateNice(w.start)),
      h('span', { class: 'wk-b' }, h('i', { class: `w${w.mid ? 'm' : m.heat(weekMin(w))}`, style: `width:${Math.max(3, Math.round((min / most) * 100))}%` }), note ? h('small', {}, note.replace(/(, )?met extra/, ''), /met extra/.test(note) ? h('span', { class: 'plus-dot', title: 'Met extra' }) : null) : null), // een stip in de kleur van de extra's; de knop zelf leest het voor
      h('span', { class: 'wk-h' }, goal && !min ? cap(goals) : fmtHours(r5(min)), goal && min ? h('small', {}, `+ ${goals}`) : null));
  };
  const past = rows.filter((x) => x.w.end < t); const groups = []; const told = new Set();
  for (const x of rows.filter((y) => y.w.end >= t)) {
    if (groups[groups.length - 1]?.phase !== x.w.phase) groups.push({ phase: x.w.phase, list: [] });
    groups[groups.length - 1].list.push(x);
  }
  // De uitleg van de stip staat onder je eerste blok weken: dichtbij genoeg om te vinden, en je eerste week blijft in beeld.
  const dotKey = rows.some((x) => x.w.end >= t && weekPlan(x.w).days.some((d) => d.sessions.some((y) => plusOf(y.spec)))) ? h('p', { class: 'small muted dot-key' }, h('span', { class: 'plus-dot', 'aria-hidden': 'true' }), ' week met extra minuten, overslaan mag') : null;
  out.push(h('section', { class: 'sec all-weeks' }, h('h2', {}, 'Alle weken', h('small', {}, `uren ${noGym(state.settings) ? '' : 'met kracht, '}zonder ${runGoal() ? 'je loop' : 'de tocht'} zelf`)),
    h('div', { class: 'phases' }, groups.map(({ phase, list }) => {
      const n = list.length; const first = !told.has(phase); told.add(phase);
      return h('section', { class: 'phase' }, h('h3', {}, PHASES[phase].name, h('small', {}, `${past.some((x) => x.w.phase === phase) ? 'nog ' : ''}${n} ${n === 1 ? 'week' : 'weken'}`)),
        first ? h('p', { class: 'small muted' }, phaseText(phase, s)) : null, h('div', { class: 'weeks' }, list.map(row)), list === groups[0].list ? dotKey : null);
    })), // wat nog komt gaat voor; terugkijken kan eronder

    past.length ? h('details', { class: 'more' }, h('summary', {}, past.length === 1 ? 'De week die voorbij is' : `De ${past.length} weken die voorbij zijn`), h('div', { class: 'weeks' }, past.map(row))) : null));
  return out;
}

// ---------------------------------------------------------------- Tochtkaart
// Voor tochten waarvan Bergop het parcours kent (js/courses.js): hoe laat je waar bent, of je de
// tijdslimieten haalt, je tempo en wat je eet. Eigen keuzes (start en stops) staan in settings.day.

const dayWeight = () => weightNow()?.value || null;
const toBody = () => { tab = 'instellingen'; setPage = 'body'; render(); scrollTo(0, 0);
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
    h('button', { class: 'btn', onclick: () => dayDialog(g) }, 'Open je tochtkaart'));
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

// ---------------------------------------------------------------- Voortgang

// Horn-test bij Voortgang: de geplande tests met je klimtijd, en hoeveel je sneller bent
// dan de eerste keer.
function hornCard(t) {
  const dates = new Set(Object.keys(state.hornTimes || {}));
  for (const w of weeks()) {
    if (!w.hornTest) continue;
    for (const day of weekPlan(w).days) if (materialize(day).some((x) => x.spec?.fn === 'horntest')) dates.add(day.date);
  }
  if (!dates.size) return null;
  const list = [...dates].sort();
  const firstT = list.map((d) => state.hornTimes?.[d]).find(Boolean);
  return card('Horn-test',
    h('p', { class: 'hint' }, 'De slotklim van Kitzbühel op de trainer: 7,1 km en 870 hm. Drie keer in het seizoen, om te zien of je sneller wordt.'),
    !firstT && list[0] > t ? h('p', { class: 'horn-next' }, `Gepland op ${list.map((d) => dateNice(d)).join(', ').replace(/, ([^,]*)$/, ' en $1')}.`) : h('ol', { class: 'horn-list' }, list.map((d) => {
      const tm = state.hornTimes?.[d];
      const diff = tm && firstT && tm !== firstT ? timeSecs(firstT) - timeSecs(tm) : 0;
      const gain = diff > 0 ? `${Math.floor(diff / 60)}:${String(diff % 60).padStart(2, '0')} sneller dan de eerste keer` : '';
      return h('li', {},
        h('span', { class: 'horn-d' }, cap(`${dayShort(d)} ${dateNice(d)}`)),
        tm ? h('b', {}, tm) : h('span', { class: 'muted' }, d > t ? 'gepland' : 'nog geen tijd'),
        gain ? h('small', {}, gain) : null);
    })));
}

// Bij een loopdoel tellen je kilometers te voet, niet je wattages.
function runTiles(t, weight, wt) {
  const runs = data.acts.filter((a) => isRunAct(a) && (a.start_date_local || '').slice(0, 10) > addDays(t, -28));
  const km = runs.map((a) => (a.distance || 0) / 1000);
  return h('section', { class: 'fields' },
    tile('Gelopen', runs.length ? `${num(km.reduce((a, b) => a + b, 0))} km` : '–', runs.length ? `${runs.length} keer in 4 weken` : 'nog niets in 4 weken'),
    tile('Langste loop', runs.length ? `${num(Math.max(...km), 1)} km` : '–', Number(state.settings.eventKm) ? `je doel is ${kmText(state.settings.eventKm)} km` : 'laatste 4 weken'),
    tile('Gewicht', weight ? `${num(weight, 1)} kg` : '–', weight ? (wt.own ? 'zelf ingevuld' : wt.old ? `van ${dateNice(wt.date)}, niet recent` : dateNice(wt.date)) : 'nog niet bekend'));
}
function viewProgress() {
  const t = today();
  const out = [];
  const f = ftp();
  const wt = weightNow();
  const weight = wt?.value;
  if (otherPlan() && !hasLink() && !state.demo && !data.acts.length) return [state.keyGone ? null : linkLine('Voortgang', 'Na het koppelen zie je hier of je conditie stijgt, hoeveel uur je per week traint en hoe je laatste trainingen gingen.'), ...dayGoals(t).map((g) => dayCard(g, t))].filter(Boolean);
  const way = () => { const x = journey(t, true); return x && h('section', { class: 'sec pg pg-wide' }, h('h2', {}, 'Je weg omhoog'), x); };
  out.push(progressCard(t) || way(), monthCard(t), recentCard(t)); // eerst wat de coach ziet, meteen daarna je beklimmingen
  const nums = runGoal() ? runTiles(t, weight, wt) : !f && !weight ? null : f && !weight ? h('section', { class: 'fields two' }, tile('FTP', `${f} W`, ftpFromAthlete(data.athlete) ? (state.demo ? 'uit de demo' : 'uit intervals.icu') : 'uit instellingen'), h('button', { type: 'button', class: 'f3 f3-b', onclick: toBody }, h('span', { class: 'f3-l' }, 'Gewicht'), h('b', { class: 'f3-v' }, 'Nog leeg'), h('span', { class: 'f3-s f3-go' }, 'vul het in'))) : h('section', { class: 'fields' },
    tile('FTP', f ? `${f} W` : '–', f ? (ftpFromAthlete(data.athlete) ? (state.demo ? 'uit de demo' : 'uit intervals.icu') : 'uit instellingen') : 'nog niet bekend'),
    tile('Gewicht', weight ? `${num(weight, 1)} kg` : '–', weight ? (wt.own ? 'zelf ingevuld' : wt.old ? `van ${dateNice(wt.date)}, niet recent` : dateNice(wt.date)) : 'nog niet bekend'),
    tile('W/kg', f && weight ? num(f / weight, 2) : '–', f && weight ? 'watt per kilo' : 'volgt uit die twee'));
  const days = [...Array(90)].map((_, i) => addDays(t, i - 89));
  const lab = days.map(dateNice);
  const ctl = days.map((d) => wellBy[d]?.ctl ?? null);
  const atl = days.map((d) => wellBy[d]?.atl ?? null);
  const tsb = days.map((d, i) => (ctl[i] != null && atl[i] != null ? ctl[i] - atl[i] : null));
  // Nog niets gemeten: één uitnodiging in plaats van een rij lege vakken.
  if (!hasLink() && !state.demo && !otherPlan() && !data.acts.length) {
    const mine = weeks().filter((w) => w.start <= t).slice(-12).map((w) => ({ w, min: weekPlan(w).days.reduce((n, d) => n + (handSess(d)?.minutes || 0), 0), plan: weekPlan(w).days.flatMap(materialize).reduce((n, x) => n + (x.kind === 'event' ? 0 : x.minutes), 0) }));
    const some = mine.some((x) => x.min);
    return [way(), recentCard(t), some ? card('Uren per week', h('p', { class: 'muted' }, 'Wat je zelf afvinkte, naast wat er gepland stond.'), weekChart(mine.map((x) => ({ label: x.w.end >= t ? 'nu' : `w${x.w.number}`, name: x.w.end >= t ? 'Deze week' : `Week ${x.w.number}, vanaf ${dateNice(x.w.start)}`, plan: x.plan / 60, done: x.min / 60 })), mine.length - 1, (v) => fmtHours(near5((v || 0) * 60)))) : null,
    card(some ? 'Nog meer zien?' : 'Je voortgang', h('p', {}, some ? `Met een koppeling zie je ook ${runGoal() ? 'je kilometers' : 'je klimmeters'}, je fitheid en wat de coach van je trainingen vindt.` : `Hier zie je straks hoe je vooruitgaat: je uren, ${runGoal() ? 'je kilometers' : 'je klimmeters'} en wat de coach van je trainingen vindt.`),
      h('p', { class: 'muted' }, some ? 'Dat komt binnen via intervals.icu.' : 'Dat komt binnen via intervals.icu. Zonder koppeling vink je je trainingen af op Vandaag, dan staan hier je uren.'),
      h('button', { type: 'button', class: 'btn', onclick: openLink }, 'Koppel intervals.icu')), h('section', { class: 'sec look-back' }, h('h2', {}, 'Terugkijken'), viewLog())].filter(Boolean);
  }
  const all = weeks();
  // Twaalf weken: hooguit acht die er al zijn, en daarna wat er nog komt. Zo zegt de grafiek ook in je eerste week iets.
  const past = all.filter((w) => w.start <= t); const wk = [...past.slice(-8), ...all.filter((w) => w.start > t)].slice(0, 12);
  const items = otherPlan() ? [...Array(12)].map((_, i) => {
    const d = addDays(weekStart(t), (i - 11) * 7);
    return { label: i === 11 ? 'nu' : dateNice(d), name: i === 11 ? 'Deze week' : `Week van ${dateNice(d)}`, done: weekDone(d).min / 60 };
  }) : wk.map((w) => {
    let plan = 0; let done = 0; let left = 0; let own = false; // own: er is iets uit je schema gedaan
    for (const day of weekPlan(w).days) {
      if (handSess(day) || materialize(day).some((x) => statusOf(day.date, x)[0] === 'gedaan')) own = true;
      for (const x of materialize(day)) if (x.kind !== 'event') { plan += x.minutes; if (day.date >= t && statusOf(day.date, x)[0] !== 'gedaan') left += x.minutes; }
      for (const a of actsBy[day.date] || []) done += (a.moving_time || 0) / 60;
      done += handSess(day)?.minutes || 0;
    }
    const now = w.start <= t && w.end >= t;
    return { label: now ? 'nu' : `w${w.number}`, name: now ? 'Deze week' : `Week ${w.number}, vanaf ${dateNice(w.start)}`, plan: plan / 60, done: done / 60, ...(now ? { left: left / 60, extra: done > 0 && !own } : {}), ahead: w.start > t };
  });
  const hoursOf = (v) => fmtHours(near5((v || 0) * 60)); // op vijf minuten, net als in Week en Plan
  const since = otherPlan() ? addDays(weekStart(t), -77) : wk[0]?.start; const hidden = !otherPlan() ? Object.keys(actsBy).filter((d) => d >= since && d <= t && strayOn(d)).length : new Set(data.acts.filter((a) => isHiddenAct(a) && a.start_date_local?.slice(0, 10) >= since && !handRide(a.start_date_local.slice(0, 10))).map((a) => a.id)).size;
  if (items.length) out.push(card('Uren per week', weekChart(items, Math.max(0, items.filter((x) => !x.ahead).length - 1), hoursOf), hidden ? h('p', { class: 'small muted act-miss' }, strayText(hidden)) : null));
  const fit = ctl.filter((x) => x != null); const deep = []; // je cijfers in beeld; de grafieken erachter klap je open
  const drawer = (title, now, ...kids) => h('details', { class: 'more drawer' }, h('summary', {}, title, now ? h('span', { class: 'drawer-n' }, now) : null), ...kids);
  const horn = hornCard(t);
  if (horn) out.push(horn);

  const wts = days.map((d) => wellBy[d]?.weight ?? null);
  if (wts.some((x) => x != null)) {
    // Eén meting zegt weinig, de lijn door een week wel.
    const avg = wts.map((v, i) => { const near = wts.slice(Math.max(0, i - 6), i + 1).filter((x) => x != null); return v == null ? null : near.reduce((a, b) => a + b, 0) / near.length; });
    deep.push(drawer('Gewicht', 'het verloop', lineChart([{ name: 'per dag', color: 'var(--z1)', values: wts, width: 1 }, { name: 'gemiddeld over een week, in kg', color: '#2f8a57', values: avg, width: 3 }], { labels: lab, dec: 1, name: 'Gewicht' })));
  }

  if (inj()) {
  const rugDays = [...Array(42)].map((_, i) => addDays(weekStart(t), i - 35));
  const rug = rugDays.map((d) => (d <= t ? rugOn(d)?.value ?? null : null));
  const counts = { goed: 0, matig: 0, slecht: 0 };
  rug.forEach((x) => { const k = rugKey(x); if (k) counts[k]++; });
  deep.push(drawer(`Je ${inj()}`, counts.goed + counts.matig + counts.slecht ? `${counts.goed} van ${counts.goed + counts.matig + counts.slecht} dagen goed` : 'laatste 6 weken', rug.some((x) => x != null)
    ? [h('div', { class: 'rugcal' },
      dayNames.map((dn) => h('span', { class: 'rugcal-h' }, dn.slice(0, 2))),
      rugDays.map((d, i) => { const k = rugKey(rug[i]); return h('span', { class: `rugcell${k ? ` rug-${k}` : ''}${d === t ? ' now' : ''}`, title: `${dateFull(d)}: ${k ? RUG[k].label : 'niet ingevuld'}` }); })),
    h('div', { class: 'legend' }, Object.entries(RUG).map(([k, r]) => h('span', {}, h('i', { class: `rug-${k}` }), `${r.label} `, h('b', {}, String(counts[k])))))]
    : h('p', { class: 'muted' }, `Geef op Vandaag aan hoe je ${inj()} is.`)));
  }

  const form = formWord([...tsb].reverse().find((v) => v != null) ?? null);
  if (fit.length || !otherPlan()) deep.unshift(drawer('Fitheid en vermoeidheid', fit.length ? form.toLowerCase() : '',
    lineChart([{ name: 'fitheid', color: '#3d7fc1', values: ctl, width: 2.5 }, { name: 'vermoeidheid', color: '#d2412f', values: atl, width: 1.5 }, { name: 'vorm', color: '#a87000', values: tsb, width: 1.5, word: form.toLowerCase() }], { labels: lab, zeroLine: true, now: true, name: 'Fitheid, vermoeidheid en vorm' }),
    fit.length ? h('p', { class: 'small muted' }, 'Vorm is je fitheid min je vermoeidheid. Iets onder nul hoort bij trainen. Rust je uit, dan loopt hij op en word je fris.') : null));
  // Op je telefoon staan je uren direct onder wat de coach ziet; op een laptop staan ze er al naast.
  if (innerWidth < 1000 && items.length) { const at = out.findIndex((x) => x?.querySelector?.('.chart')&& x.querySelector('h2')?.textContent === 'Uren per week'); if (at > 1) out.splice(1, 0, ...out.splice(at, 1)); }
  if (nums || deep.length) out.splice(horn ? out.indexOf(horn) : out.length, 0, card('Je cijfers', nums, deep.length ? h('div', { class: 'drawers look-back' }, deep) : null));
  if (otherPlan() && dayFtp() && dayWeight()) out.push(...dayGoals(t).map((g) => dayCard(g, t))); // met een Bergop-plan staat je tochtkaart op Plan

  let lastWord = ''; // dezelfde zin niet twee keer onder elkaar
  const reviews = all.filter((w) => state.reviewed[w.start] && !state.reviewed[w.start].skipped).slice(-8).reverse();
  if (otherPlan()) out.push(analysisCard());
  const perWeek = otherPlan() ? null : h('details', { class: 'more' }, h('summary', {}, 'Per week'), reviews.length ? fold(reviews, 3, (w) => {
    const r = state.reviewed[w.start];
    return h('li', {}, h('b', {}, `Week ${w.number}: `), `${weekHours(w)}. `, r.compliance != null && weekFacts(w).blind ? `${strayText(weekFacts(w).blind)} ` : null, h('span', { class: 'muted' }, ((x) => (x === lastWord ? '' : (lastWord = x)))(plainWeek(r, { ...weekFacts(w), easy: w.recovery || weekPlan(w).days.some((d) => d.free) }))));
  }) : h('p', { class: 'muted' }, hasLink() || state.demo ? 'Na de eerste week verschijnt hier de terugblik.' : 'Koppel intervals.icu bij Instellen, dan zie je hier per week hoe het ging.'));
  out.push(limitCard(t));
  // Het logboek hoort bij je voortgang: wat de coach besloot en waarom.
  out.push(h('section', { class: 'sec look-back' }, h('h2', {}, 'Terugkijken'), otherPlan() ? null : analysisCard(), perWeek, viewLog()));
  return out.filter(Boolean);
}

// ---------------------------------------------------------------- Logboek

// Een lijst met de nieuwste bovenaan; de rest klapt open.
const fold = (items, max, li, n = items.length === max + 1 ? max + 1 : max) => [h('ul', { class: 'loglist' }, items.slice(0, n).map(li)),
  items.length > n ? h('details', { class: 'more' }, h('summary', {}, `Toon er nog ${items.length - n}`), h('ul', { class: 'loglist' }, items.slice(n).map(li))) : null];

function viewLog() {
  const entries = state.log.filter((e) => !!e.demo === !!state.demo).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  // Bleef je niveau gelijk, dan staat dat er zo. En hoeveel je deed hoeft er maar één keer te staan.
  const lvl = (s) => Number(s.replace(',', '.'));
  const say = (x) => x.replace(/^(Terugblik week \d+): \S+ van het plan gedaan\./, '$1.').replace(/ ?Je deed \d+% van het plan\./, '').replace(/Je deed \d+% van het plan in een herstelweek/, 'Je deed meer dan gepland in een herstelweek')
    .replace(/Niveau (\S+) → (\d,\d+)\./, (_, a, b) => (lvl(a) === lvl(b) ? 'De zwaarte blijft gelijk.' : lvl(b) > lvl(a) ? (lvl(b) <= 1 ? 'Je zware trainingen gaan weer een stapje richting gewoon.' : 'Je zware trainingen gaan een stapje omhoog.') : 'Je zware trainingen gaan een stapje omlaag.'))
    .replace(/; Gym: /g, '. ').replace(/krachtrondje/g, 'Krachttraining').replace(/ → overgeslagen/g, ' overgeslagen').replace(/ \(\d+,\d+ u\)/g, '').replace(/ Volgens plan\./, '')
    .replace(/Belasting \d+ tegen \d+ gepland/, 'Zwaarder dan gepland').replace(/ \((binnen|buiten)\)/g, '').replace(/(\d+)'/g, '$1 min')
    .replace(/\b(Hardlopen: [a-z ]+?|Drempeltest|FTP-test|Z2 duur) (?=\d)/g, (_, n) => `${showName(`${n} `)} `)
    .split(' → ').map((p) => p.replace(/^((?:.*: )?)(Z2 duur|Golfslag|Vliegwiel|Trappenhuis|Zonsopgang|Peper en zout|Cadansladder|Wisselslag|Eb en vloed|Vonken|Uitbollen|Snokken|Tandje bijsteken|Opstap|Drempelkus|Stoempen|Harmonica|Pieken|Achtbaan|Eindspurt|Finale|Kort en krachtig|Kermiskoers|Muurke|Katoen geven|Dokkeren|Vroege vlucht|Chasse patate|Tank leeg|Grote longen|Hagelbui|Vier om twee|Vliegende start|Aftellen|Haarspelden|Demarrage|Vals plat|Waaiers|Sweet spot|Drempel|VO2max|HIIT|Tempo) [^.;:]*?(?=$|[.;:]| (?:verplaatst|overgeslagen|in plaats|langer|korter|weer|blijft|vervalt)\b)/, (_, a, n) => `${a}${showName(`${n} `)}`)).join(' naar ');
  return [h('details', { class: 'more' }, h('summary', {}, 'Logboek'),
    h('p', { class: 'small muted' }, `Wat er veranderde, en meestal ook waarom.${hasLink() ? ' Aanpassingen staan ook als notitie in je intervals.icu-kalender.' : ''}`),
    entries.length ? fold(entries, 3, (e) => h('li', {},
      h('b', { class: 'when' }, `${cap(dateFull(e.t && e.date > new Date(e.t).toLocaleDateString('sv') && !e.demo ? new Date(e.t).toLocaleDateString('sv') : e.date))}, ${e.type}${e.t && e.date > new Date(e.t).toLocaleDateString('sv') && !e.demo ? ` voor ${dateNice(e.date)}` : ''}`), h('div', {}, say(e.text)))) : h('p', { class: 'muted' }, 'Past Bergop iets aan, dan lees je hier wat en waarom.')),
  ];
}
function partBackup() {
  return [h('p', { class: 'small muted' }, 'Je plan, je instellingen en je logboek in één bestand. Handig als je van telefoon wisselt.'),
    h('div', { class: 'row wrap' },
      h('button', { type: 'button', class: 'btn', onclick: exportData }, 'Bewaar een kopie'),
      h('button', { type: 'button', class: 'btn', onclick: (e) => e.currentTarget.nextElementSibling.click() }, 'Zet een kopie terug'),
      h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: importData }))];
}

function exportData() {
  const { apiToken, keyGone, ...rest } = state;
  const blob = new Blob([JSON.stringify(rest, null, 2)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `bergop-${localToday()}.json` });
  document.body.append(a); a.click(); a.remove();
}

function importData(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  file.text().then((txt) => {
    const obj = JSON.parse(txt);
    if (!confirm('Je huidige gegevens in deze app worden vervangen. Doorgaan?')) return;
    delete obj.apiKey;
    state = { ...freshState(), ...obj, apiToken: state.apiToken, keyGone: state.keyGone };
    save(); cache.key = ''; log('systeem', 'Kopie teruggezet'); loadData();
  }).catch((err) => toast(`Kopie terugzetten lukte niet: ${err.message}`, true));
}

// ---------------------------------------------------------------- Instellingen

// ================================================================ instellingen
// Elk onderdeel is een bouwsteen. Het instellingenscherm zet ze in kaarten, de wizard
// laat ze één voor één zien. Een uitlegknop (i) opent een korte uitleg.

// Body Battery komt pas binnen als je er in intervals.icu zelf twee velden voor maakt.
const BATTERY_HELP = [
  'Heb je Garmin, dan kan Bergop ook je Body Battery lezen. De hoogste waarde van de dag laat meestal zien hoe opgeladen je wakker werd. Wat goed of slecht is, verschilt per persoon. Daarom meet Bergop eerst 14 nachten; tot die tijd vraagt de app hoe je sliep. Daarna vergelijkt hij je met je eigen laatste zes weken. Lager dan 50 is voor iedereen slecht, en goed begint nooit onder de 60. Zonder gemeten slaap telt een nacht niet mee.',
  () => {
    const b = chargeBand(data.wellness, today());
    return b.lo ? `Jouw bandbreedte nu, uit ${b.n} nachten: lager dan ${b.lo} is slecht, ${b.lo} tot en met ${b.hi - 1} redelijk, vanaf ${b.hi} goed.`
      : b.n ? `Bergop leert je nog kennen: ${b.n} van de 14 nachten gemeten.` : null;
  },
  'Zo zet je dat één keer aan op intervals.icu: open de agenda en kies rechtsboven Aanpassen, dan Gezondheid en het potloodje. Voeg met het plusje een veld toe met de code BodyBatteryMax, en nog een met BodyBatteryMin. De naam mag je zelf kiezen.',
];
const METER_HELP = 'Op het balkje is de dichte stip vandaag en de open stip gisteren. Een streepje is je eigen gemiddelde. In het oranje deel doet de coach het rustiger aan.';
const INFO = {
  link: ['Koppeling met intervals.icu', [
    'intervals.icu is de gratis dienst waar je activiteiten (ritten en lopen), hartslag, slaap en fitheid binnenkomen, bijvoorbeeld vanuit Garmin. De app leest daar je gegevens en zet je trainingen in je kalender.',
    'Koppelen doe je door in te loggen op intervals.icu. De app ziet je wachtwoord niet, en je kunt de toegang daar altijd intrekken.',
    'Zonder koppeling kun je rondkijken in de demo, met verzonnen gegevens.',
  ]],
  injury: ['Blessure', [
    'Heb je een blessure, kies dan welke. Raak je later geblesseerd, tik dan op Vandaag op "Vandaag anders" en kies "Ik heb een blessure". Op Vandaag geef je aan of het goed, matig of slecht gaat. De stand blijft staan tot je hem verandert. Is het over? Zet dan de schakelaar op Vandaag uit. Is het vijf dagen goed, dan vraagt Bergop er zelf naar.',
    'Matig: geen intervallen, alleen rustig rijden, en in plaats van de gym doe je matoefeningen. Slecht: geen rit, hooguit matoefeningen.',
    'Zet je het veld uit, dan let de coach alleen op je herstel: vorm, HRV of rusthartslag, en slaap.',
  ]],
  goal: ['Je doel', [
    'De tocht of loop waar je naartoe traint. De app rekent vanaf de datum terug: de laatste week is je doelweek, in de week ervoor bouw je af, daarvoor 8 weken doelgericht, 10 weken opbouw en de rest basis.',
    'Afstand en hoogtemeters bepalen hoe zwaar het doel is. Kitzbühel (216 km, 4.400 hm) telt als 100%. Een kleiner doel geeft minder uren per week en kortere lange ritten.',
    'De top en zijn hoogte gebruikt het voorblad voor de berg en het aftellen.',
  ]],
  planStart: ['Start van het plan', [
    'Vanaf deze maandag loopt het schema. Tot die tijd hoeft er niets: lekker bewegen en goed slapen is genoeg.',
    'Hoe eerder je begint, hoe langer de basisfase. Minder dan 20 weken kan, maar dan is de opbouw krapper.',
    'Ben je gekoppeld, dan kijkt de app naar je langste rit en loop van de laatste 16 weken en naar je fitheid. Kun je de afstand voor je doel al, dan train je niet langer maar gerichter: je lange training blijft binnen de tijd die je opgaf, en je intervallen worden een stap zwaarder. Bereik je dat onderweg, dan geldt het vanaf de volgende maandag.',
    'In de laatste weken voor je doel kunnen je intervallen korter en harder worden. Dat gebeurt alleen als je de laatste drie maanden bijna elke week trainde en je lichaam het aankan. De coach kijkt daarvoor naar je herstel, hoe je trainingen voelden en of je hart rustig blijft bij hetzelfde werk. Dat bekijkt hij elke week opnieuw.',
  ]],
  ftp: ['FTP en gewicht', [
    'FTP is het vermogen dat je ongeveer een uur kunt volhouden. Alle intervallen staan in procenten daarvan.',
    'Heeft intervals.icu een FTP, dan gebruikt de app die. Dit veld is alleen voor als die er niet is. Elke fase begint met een FTP-test, in je schema heet die "Test van je niveau". Voor de eerste test krijg je een aanloop met een mixrit, korte prikkels en een oefenrit, zoveel als er in je dagen past. De test volgt later. In een lange fase komt er halverwege een test bij, zodat het getal klopt. Reed je kort ervoor al voluit en klopt dat met je FTP, dan vervalt de test.',
    'Gewicht gebruikt de app voor watt per kilo bij Voortgang en voor de tijden op je tochtkaart. Het nieuwste telt: elke keer dat je gewicht in beeld komt of meerekent, kijkt de app of intervals.icu een meting heeft van dezelfde dag of later dan wat je zelf invulde. Zo ja, dan geldt die. Is je laatste meting ouder dan 30 dagen, dan rekent de app daarmee door en vraagt of het nog klopt.',
  ]],
  mids: ['Tussendoelen', [
    'Toertochten onderweg naar je doel, zoals de Amstel Gold Race. Ze houden het leuk en zijn een goede generale repetitie.',
    'In de 6 weken ervoor groeit de lange rit richting 75% van de tochtduur, zover als je tijd en je opbouw dat toelaten. Zijn de hoogtemeters bekend, dan lijkt ook je zware training op die tocht: korte klimmetjes voor heuvels, lange klimblokken voor bergen, stevig doorrijden als het vlak is. In de laatste 8 weken voor je einddoel gaat je einddoel voor.',
    'Een korte tocht (tot en met 100 km) of loop (tot en met 15 km) komt in de plaats van je lange rit van dat weekend. Valt hij eerder in de week, dan houd je je lange rit. De rest van de week blijft gewoon staan. Voor iets langers is de week zelf rustig, met een paar korte prikkels.',
    'De dag erna is actief herstel, daarna ga je weer verder. Slaap je slecht, speelt je blessure op of voelde de dag zwaar, dan maakt Bergop de hele week erna rustiger.',
    'Een loop kan ook. In de 8 weken ervoor komt er dan elke week een langere loop bij, die groeit tot hooguit 2 uur, en een rustige loop als je dagen dat toelaten. Er blijft in die weken één zware fietstraining over.',
    'Valt je tussendoel tot 8 weken na je einddoel, dan loopt het plan door. De week na je einddoel is altijd herstel.',
  ]],
  trainer: ['Trainen op de trainer', [
    'Staat de kalender aan, dan zet de app de komende 14 dagen in je intervals.icu-kalender, elke keer dat je hem opent en direct na een wijziging. intervals.icu stuurt ze door. Je Garmin, je Wahoo en MyWhoosh krijgen de komende 7 dagen, ROUVY alleen de training van vandaag.',
    'Zonder vermogensmeter op de buitenfiets staan intervallen binnen: die zijn in procenten van je FTP en buiten kun je die niet volgen. Rustige en lange ritten mogen buiten; die staan dan in hartslag, als procent van je drempelhartslag. In elke training staat ook je hartslag als back-up.',
    'Heb je geen trainer, dan staat alles buiten. Met een vermogensmeter rijd je de intervallen en de FTP-test buiten op watt. Zonder meter gaan de intervallen op hartslag en gevoel, en vervalt de FTP-test.',
  ]],
  week: ['Week en tijd', [
    'Hoeveel je nu traint vult Bergop in uit je gegevens. Voor je langste loop telt wat je de 6 weken voor je plan liep. Voor je verste rit kijkt het 3 jaar terug: het afgelopen jaar telt helemaal, het jaar ervoor voor driekwart en het derde jaar voor de helft. Klopt het niet, dan kies je zelf.',
    'Hier geef je per dag aan hoeveel minuten je hebt. Je weektotaal is het maximum, geen opdracht. Je kiest zelf of je lange training langer mag duren dan die dag; de andere worden dan vaak korter. In Week wissel je hem met één tik naar de andere weekenddag. Gym en matoefeningen komen erbovenop.',
    'Voor een marathon of een heel lange tocht staat er in de laatste maanden iets extra in je schema, met het woord Extra erbij. Dan kun je boven je uren uitkomen. Je slaat het met één tik over, en dat telt niet als gemist. Na een slechte nacht of met een blessure vervalt het. Wil je het helemaal niet, kies dan bij je dagen "Liever geen extra\'s".',
    'Drukke weken zijn weken met weinig tijd, met kortere trainingen, met een trainer binnen, en met korte felle blokken in plaats van lange blokken. Gewone weken hebben ruimte voor een lange rit buiten.',
    'Heb je een vast ritme, zoals co-ouderschap, kies dan om de week. Anders zet je ze uit en wijs je in Week zelf een drukke week aan wanneer dat nodig is.',
    'Met vaste loopdagen vervangt een rustige loop van 30, 45 of 60 minuten de rustige rit van die dag. In je afbouwweek en in de week van een tocht plant de app geen loop. Los ruilen kan altijd: open een training en kies "Liever lopen".',
  ]],
  gym: ['Kracht', [
    'Je kiest zelf wat je doet en op welke dagen. Eén of twee keer per week is genoeg.',
    'Kracht komt boven op de uren die je bij Week en tijd invult. Sla je een keer over, dan telt dat niet als gemist.',
    'Staat er de dag erna een zware of lange training, dan geeft Bergop een tip: verplaats je kracht of houd hem licht. Overslaan mag ook, dat kies je zelf.',
    'Koos je geen dagen, dan zoekt Bergop elke week de dag die het beste past.',
  ]],
  widget: ['Widget op je telefoon', [
    'Met de gratis app Scriptable zet je je training van vandaag op je beginscherm of toegangsscherm: naam, duur, het profiel in kleur, je vorm en hoeveel dagen het nog is tot je tocht.',
    'Je plakt één keer een kort laadscript. Dat haalt zelf steeds de nieuwste widget op, dus verbeteringen komen vanzelf binnen.',
    'De widget logt zelf in met intervals.icu, los van de app: Scriptable kan niet bij de inlog van Bergop. Een sleutel is niet nodig.',
    'Tik je op de widget, dan opent Bergop in je browser. De app op je beginscherm open je met het icoon: iOS laat een widget van Scriptable die niet openen.',
    'Op Android gaat het via Google Agenda: die volgt je intervals.icu-agenda, en de gewone agendawidget laat je trainingen zien. Google ververst zo\'n gevolgde agenda zelf, soms pas na een paar uur. Een aanpassing van vandaag kan dus even op zich laten wachten.',
  ]],
  sleep: ['Slaap', [
    'Dit is je slaap van afgelopen nacht, geen gemiddelde. Je horloge meet hem en Bergop leest hem via intervals.icu.',
    () => (wellBy[today()]?.sleepSecs ? '' : 'Staat er "nog niet binnen", dan heeft intervals.icu je nacht nog niet. Synchroniseer je horloge en kom even terug, dan kijkt Bergop opnieuw.'),
    'Klopt het getal niet met je horloge? Kijk dan op intervals.icu bij vandaag. Bergop laat precies zien wat daar staat.',
    'Geeft je horloge een slaapscore, dan staat die eronder: vanaf 90 uitstekend, vanaf 80 goed, vanaf 60 redelijk, daaronder slecht. Je horloge schat je slaap, dus zie het als een aanwijzing. Geeft je horloge geen score, dan kijkt Bergop naar je Body Battery. Is die er ook niet, dan vraagt de app hoe je sliep.',
    ...BATTERY_HELP,
    'Sliep je korter dan 6 uur of is je score lager dan 60, dan doet de coach het rustiger aan. Eén slechte nacht telt één keer.', METER_HELP,
  ]],
  slept: ['Hoe heb je geslapen?', [
    'Bergop krijgt geen slaapscore van een horloge. Daarom kun je het zelf zeggen. Dat hoeft niet.',
    'Goed: je werd uitgerust wakker. Matig: je sliep onrustig, of je voelt je niet helemaal fit. Slecht: je lag veel wakker, of je voelt je gebroken.',
    'Laat je horloge stress tijdens je slaap zien, kijk dan of die lager of hoger is dan in je gewone nachten. Lage stress betekent meestal dat je lichaam goed tot rust kwam. Twijfel je, dan gaat je gevoel voor.',
    'Bij slecht maakt de coach je training rustiger. Bij matig alleen als je ook kort sliep of je rusthartslag hoger is dan normaal.',
    ...BATTERY_HELP,
  ]],
  hrv: ['Herstel (HRV)', [
    'HRV is de variatie in de tijd tussen je hartslagen. Je horloge meet die terwijl je slaapt.',
    'Ligt je HRV een stuk onder je eigen gemiddelde, dan ben je vaak nog niet hersteld. De coach maakt je training dan rustiger. Vergelijk hem alleen met je eigen gemiddelde.',
    () => `Bij jou waarschuwt de coach ${LIMITS.hrv.text(ownLimits(data.wellness, today(), state.limits).hrv)}. Dat berekent hij uit hoeveel je HRV de laatste zes weken op en neer ging; tot 14 metingen is het 15%.`, METER_HELP,
  ]],
  rhr: ['Rusthartslag', [
    'Zo vaak klopt je hart per minuut als je helemaal in rust bent. Je horloge meet het, vaak terwijl je slaapt.',
    'Bergop vergelijkt hem met je eigen gemiddelde van de laatste zeven metingen. Eronder is meestal een teken dat je goed hersteld bent.',
    () => `Bij jou waarschuwt de coach ${LIMITS.rust.text(ownLimits(data.wellness, today(), state.limits).rust)}. Dat berekent hij uit hoeveel je hartslag de laatste zes weken op en neer ging; tot 14 metingen is het 5 slagen.`,
    'Een hogere rusthartslag kan komen door zware training, weinig slaap, stress of een verkoudheid.',
    METER_HELP,
  ]],
  form: ['Vorm', [
    'Vorm is je fitheid min je vermoeidheid. Boven 5 ben je fris, tussen -20 en 5 ben je in balans, onder -20 ben je vermoeid.',
    'Een beetje onder nul hoort bij een goede trainingsweek. In de laatste weken voor je doel train je minder, dan loopt hij vanzelf op.',
    'Het getal komt uit intervals.icu.', METER_HELP,
  ]],
  load: ['Belasting', [
    'Belasting telt duur en zwaarte bij elkaar op. Een uur voluit op je FTP is 100, een uur rustig fietsen ongeveer 40.',
    'Zo kun je een korte zware training vergelijken met een lange rustige. In Week zie je hoeveel je deed van wat er stond.',
  ]],
  level: ['Je plan: lichter, normaal of zwaarder', [
    'Normaal is het plan zoals het bedoeld is. Deed je duidelijk meer en ging dat goed, dan maakt de coach je week een stukje zwaarder. Kwam er iets tussen, dan juist lichter. Altijd met kleine stappen.',
    'Elke week kijkt de coach hoeveel van het plan je deed, hoe je herstelde en hoe het met een blessure ging. Daarmee stelt hij de week erna bij.', 'Hij kijkt daarbij naar duur en zwaarte samen, niet alleen naar je uren. Een uur rustig telt dus minder dan een uur met intervallen.',
  ]],
  hours: ['Waarom zoveel uur?', [
    'De uren per week komen in vier stappen tot stand:',
    '1. De uren die je opgeeft zijn het maximum per week. Mag je lange rit langer duren dan de tijd van die dag, dan worden je andere ritten korter.',
    '2. De fase: basis 75 tot 90% daarvan, opbouw 88 tot 100%, doelgericht 100%. Om de paar weken is er een herstelweek met duidelijk minder uren, en vlak voor je doel een afbouwweek.',
    '3. Je doel: hoe zwaarder de tocht, hoe dichter bij 100%. Een kleiner doel gaat tot 65% omlaag.',
    '4. Lichter of zwaarder: elke week kijkt de coach hoeveel je echt reed, hoe je herstel en blessure waren, en zet de volgende week iets lichter of zwaarder.',
    'Je week blijft altijd binnen je opgegeven uren. De lange rit mag wel langer zijn dan de tijd van die ene dag; de andere ritten worden dan korter.',
    'Zou een langere rit beter zijn voor je doel, dan staat er bij die rit "Heb je meer tijd?". Met één tik maak je hem langer, en je wisselt net zo makkelijk terug. Hij groeit tot ongeveer 70% van de tochtduur, hooguit 6 uur.',
    'Gym en matoefeningen staan apart: die komen bovenop de fietsuren.',
  ]],
};

const infoIcon = () => svgEl('svg', { viewBox: '0 0 20 20', width: 18, height: 18, 'aria-hidden': 'true' },
  svgEl('circle', { cx: 10, cy: 10, r: 8.25, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 }),
  svgEl('path', { d: 'M10 9v5', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round' }),
  svgEl('circle', { cx: 10, cy: 6.2, r: 1.1, fill: 'currentColor' }));

// Uitleg die anders is als je doel hardlopen is.
// Bij trainen met een andere app gaat de uitleg niet over een schema.
const INFO_OTHER = {
  goal: ['Je doel', [
    'De tocht of loop waar je naartoe traint. Bergop telt af, tekent je klim en laat zien hoeveel van de hoogtemeters je deze maand al reed.',
    'Je schema maak je in je andere app. Vul je doel daar dus ook in.',
  ]],
  mids: ['Tussendoelen', [
    'Tochten of lopen onderweg naar je doel. Ze staan met hun kilometers op de berg en op Vandaag.',
    'Je schema maak je in je andere app. Zet ze daar dus ook in.',
  ]],
  injury: ['Blessure', [
    'Op Vandaag geef je aan of het goed, matig of slecht gaat. De stand blijft staan tot je hem verandert. Is het over? Zet dan de schakelaar op Vandaag uit. Is het vijf dagen goed, dan vraagt Bergop er zelf naar. Bij Voortgang zie je de laatste 6 weken.',
    'Bergop waarschuwt als je beter rustig aan doet. Je training zelf pas je aan in je andere app.',
  ]],
};
const INFO_RUN = {
  goal: ['Je doel', [
    'De wedstrijd waar je naartoe traint. De app rekent vanaf de datum terug: de laatste week is de wedstrijdweek, in de week ervoor bouw je af, daarvoor 8 weken doelgericht, 10 weken opbouw en de rest basis.',
    'Lopen komt eerst: elke week een lange duurloop, een tempo- of intervaltraining en een of twee rustige lopen. Of je ook fietst, en op welke dagen, kies je bij je uren. Laat je de app kiezen, dan fiets je rustig op de dagen die overblijven.',
    'Alles staat in hartslag, als procent van je drempelhartslag bij lopen. De drempeltest aan het begin van een fase zorgt dat dat getal klopt.',
  ]],
  mids: ['Tussendoelen', [
    'Een wedstrijd onderweg, zoals een halve marathon. Een mooie test van je tempo en je voeding.',
    'Een korte loop (tot en met 15 km) of fietstocht (tot en met 100 km) komt in de plaats van je lange duurloop van dat weekend. Valt hij eerder in de week, dan houd je je lange duurloop. De rest van de week blijft gewoon staan. Voor iets langers is de week zelf rustig.',
    'De dag erna is actief herstel, daarna ga je weer verder. Slaap je slecht, speelt je blessure op of voelde de dag zwaar, dan maakt Bergop de hele week erna rustiger.',
    'Een fietstocht kan ook. In de 6 weken ervoor wordt één rustige rit per week langer, tot hooguit 3,5 uur. Lopen blijft voorgaan.',
    'Valt je tussendoel tot 8 weken na je einddoel, zoals de Amstel na de marathon van Enschede, dan loopt het plan door. De week na je einddoel is altijd herstel: niet lopen, alleen kort en rustig fietsen.',
  ]],
  hours: ['Hoe wordt je week opgebouwd?', [
    'De lange duurloop is de basis. Hij groeit rustig, meestal met een minuut of tien per week, tot drie weken voor de wedstrijd: ongeveer 2 uur 45 voor een marathon, 1 uur 50 voor een halve en 1 uur 15 voor 10 km. Daarna wordt hij korter.',
    'Je week blijft binnen je opgegeven uren. De lange duurloop mag wel langer zijn dan de tijd van die ene dag; de andere trainingen worden dan korter. Zou hij voor je doel nog langer moeten, dan staat er "Heb je meer tijd?".',
    'Om de paar weken is er een herstelweek. En elke week kijkt de coach hoeveel je echt deed en hoe je herstel was, en maakt de volgende iets lichter of zwaarder.',
    'Fietsen, gym en matoefeningen staan apart.',
  ]],
};
// lead: eerst jouw getal van vandaag, dan de uitleg.
function infoDialog(key, lead = '') {
  const [title, paras] = (otherPlan() && INFO_OTHER[key]) || (runGoal() && INFO_RUN[key]) || INFO[key];
  const say = paras.map((p) => (typeof p === 'function' ? p() : p)).filter(Boolean).map((p) => h('p', {}, p));
  let cut = say.length > 3 ? 2 : say.length; // eerst de kern, de rest op verzoek
  while (cut < say.length && /^\d\. /.test(say[cut].textContent)) cut++; // een genummerd rijtje blijft heel
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'sheet-t' },
    h('h2', { id: 'sheet-t', tabindex: '-1' }, title), lead ? h('p', { class: 'strong' }, lead) : null,
    say.slice(0, cut), say.length > cut ? h('details', { class: 'more' }, h('summary', {}, 'Meer uitleg'), say.slice(cut)) : null,
    h('form', { method: 'dialog' }, h('button', { class: 'btn primary' }, 'Begrepen')));
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d);
  modal(d);
  d.querySelector('h2').focus(); // begin bovenaan de uitleg, niet bij de knop
}

const infoBtn = (key) => h('button', {
  type: 'button', class: 'info', 'aria-label': `Uitleg: ${INFO[key][0]}`,
  onclick: (e) => { e.preventDefault(); e.stopPropagation(); infoDialog(key); },
}, infoIcon());

// Widget: de regel voor Scriptable met één tik op je klembord.
// Eén regel; widget/start.js zet daarna zelf het laadscript neer.
const WIDGET_LINE = "await eval(await new Request('https://bergop.cc/widget/start.js').loadString())";
function partWidget() {
  const msg = h('p', { class: 'link-msg ok', role: 'status', hidden: true });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(WIDGET_LINE);
      msg.textContent = 'Gekopieerd. Plak het nu in Scriptable.'; msg.className = 'link-msg ok';
    } catch {
      msg.textContent = 'Kopiëren lukte niet. Houd de regel hieronder ingedrukt en kies Kopieer.'; msg.className = 'link-msg bad';
    }
    msg.hidden = false;
  };
  const android = /Android/i.test(navigator.userAgent);
  return [
    h('p', {}, `Handig, maar niet nodig: Bergop werkt ook zonder. Het is een klusje van een paar minuten.${hasLink() ? '' : ' Je hebt er een koppeling met intervals.icu voor nodig, die is gratis.'}`),
    h('details', { class: 'more', open: !android }, h('summary', {}, 'iPhone'),
    h('ol', { class: 'link-steps' },
      h('li', {}, h('p', { class: 'strong' }, 'Installeer Scriptable'),
        h('p', { class: 'muted small' }, 'Gratis, uit de App Store.'),
        h('a', { class: 'btn', href: 'https://apps.apple.com/app/scriptable/id1405459188', target: '_blank', rel: 'noopener' }, 'Scriptable in de App Store')),
      h('li', {}, h('p', { class: 'strong' }, 'Kopieer deze regel'),
        h('p', { class: 'code-line' }, WIDGET_LINE),
        h('button', { type: 'button', class: 'btn primary', onclick: copy }, 'Kopieer de regel'), msg),
      h('li', {}, h('p', { class: 'strong' }, 'Plak het in Scriptable'),
        h('p', { class: 'muted small' }, 'Tik op + voor een nieuw script, of open je bestaande script en haal de oude tekst weg. Houd het lege scherm ingedrukt, kies Plakken, noem het script Bergop en tik op afspelen.')),
      h('li', {}, h('p', { class: 'strong' }, 'Log in met intervals.icu'),
        h('p', { class: 'muted small' }, 'Scriptable vraagt er zelf om en opent Safari. Geef toestemming en ga terug naar Scriptable. Dit hoeft maar één keer. Je tocht en de datum haalt de widget uit je plan.')),
      h('li', {}, h('p', { class: 'strong' }, 'Zet de widget neer'),
        h('p', { class: 'muted small' }, 'Houd je beginscherm ingedrukt, tik op +, kies Scriptable en een formaat. Tik op de widget en kies bij Script "Bergop". Op het toegangsscherm gaat het net zo, via Pas aan.')),
      h('li', {}, h('p', { class: 'strong' }, 'Tik op de widget om Bergop te openen'),
        h('p', { class: 'muted small' }, 'Bergop opent dan in je browser. Daar log je misschien één keer opnieuw in, want de browser en de app op je beginscherm delen je inlog niet. Liever de app zelf? Tik op het icoon op je beginscherm.')))),

    h('details', { class: 'more', open: android }, h('summary', {}, 'Android'),
    h('ol', { class: 'link-steps' },
      h('li', {}, h('p', { class: 'strong' }, 'Kopieer je agenda-link op intervals.icu'),
        h('p', { class: 'muted small' }, 'Open je kalender op intervals.icu, tik op Options en kies de export van je kalender. Kopieer de link die je krijgt.'),
        h('a', { class: 'btn', href: 'https://intervals.icu/calendar', target: '_blank', rel: 'noopener' }, 'Kalender openen')),
      h('li', {}, h('p', { class: 'strong' }, 'Volg die link in Google Agenda'),
        h('p', { class: 'muted small' }, 'Dit gaat alleen in de browser, niet in de app: open Google Agenda, kies bij Andere agenda\'s het plusje, dan Via URL, en plak de link.'),
        h('a', { class: 'btn', href: 'https://calendar.google.com/calendar/u/0/r/settings/addbyurl', target: '_blank', rel: 'noopener' }, 'Google Agenda openen')),
      h('li', {}, h('p', { class: 'strong' }, 'Zet de agendawidget neer'),
        h('p', { class: 'muted small' }, 'Houd je startscherm ingedrukt, kies Widgets en dan Google Agenda. Je trainingen staan erin, met naam en duur. Zie je ze niet? Zet de nieuwe agenda aan bij de agenda\'s die de app laat zien.'))),
    kwgtGuide()),
  ];
}

// Android: een eigen widget in KWGT (gratis, zelf in elkaar zetten). Hij leest de agenda-link
// van intervals.icu, dus zonder sleutel. Nog niet op een echte Android-telefoon getest.
function kwgtGuide() {
  const g = state.settings;
  const [y, m, d] = (g.eventDate || '2027-09-05').split('-');
  const top = g.summitName ? `de ${g.summitName}` : g.eventShort || 'de tocht';
  // Het blok van één dag: de eerste afspraak op die datum die geen gym, mat of notitie is.
  const day = (when) => `$tc(reg, wg(gv(agenda), raw), "(?s)(?:.*?BEGIN:VEVENT(?=(?:(?!END:VEVENT).)*?DTSTART;VALUE=DATE:" + df(yyyyMMdd${when}) + ")(?:(?!END:VEVENT).)*?SUMMARY:((?![^\\r\\n]*(?:Gym|Mat:|Matoefeningen|Coach|instellingen))[^\\r\\n]+))?.*", "$1")$`;
  const clean = (v) => `tc(reg, gv(${v}), "^[A-Za-z]+: *", "")`;
  const F = [
    ['Global "vandaag" (tekst)', day('')],
    ['Global "morgen" (tekst)', day(', a1d')],
    ['Tekst: aftellen', `$mu(ceil, (df(S, ${y}y${m}M${d}d) - df(S)) / 86400)$ dagen tot ${top}`],
    ['Tekst: training (groot, vet)', `$if(gv(vandaag) = "", "Rustdag", ${clean('vandaag')})$`],
    ['Tekst: eronder (klein)', `$if(gv(vandaag) = "", if(gv(morgen) = "", "Morgen ook rust", "Morgen: " + ${clean('morgen')}), "Vandaag op het programma")$`],
  ];
  const copyRow = ([label, text]) => {
    const msg = h('span', { class: 'copied', role: 'status' });
    return h('div', { class: 'formula' },
      h('div', { class: 'formula-h' }, h('span', { class: 'strong small' }, label),
        h('button', { type: 'button', class: 'btn small-btn', onclick: async () => {
          try { await navigator.clipboard.writeText(text); msg.textContent = 'Gekopieerd'; } catch { msg.textContent = 'Kopiëren lukte niet'; }
          setTimeout(() => { msg.textContent = ''; }, 2500);
        }, 'aria-label': `Kopieer: ${label}` }, 'Kopieer'), msg),
      h('code', {}, text));
  };
  return h('details', { class: 'more kwgt' },
    h('summary', {}, 'Mooier: een eigen widget met KWGT (gratis)'),
    h('p', { class: 'small muted' }, 'Met de gratis app KWGT bouw je een widget in de stijl van Bergop: wit met donkere letters, en de naam en duur van je training en het aftellen. Een kant-en-klaar ontwerp importeren kan alleen met KWGT Pro, daarom zet je hem zelf in elkaar met de formules hieronder. Het profiel met de gekleurde blokken kan KWGT niet tekenen.'),
    h('p', { class: 'small muted' }, 'Let op: deze widget is nog niet getest op een Android-telefoon. Werkt een formule niet, laat het weten.'),
    h('ol', { class: 'kwgt-steps' },
      h('li', {}, 'Installeer KWGT uit de Play Store en zet een lege KWGT-widget (bijvoorbeeld 4x2) op je startscherm. Tik erop om hem te bewerken.'),
      h('li', {}, 'Ga naar het tabblad Globals, tik op + en maak een tekst-global "agenda". Plak daarin je agenda-link van intervals.icu (stap 1 hierboven).'),
      h('li', {}, 'Maak nog twee tekst-globals, "vandaag" en "morgen", en plak daarin de formules hieronder.'),
      h('li', {}, 'Achtergrond: Background, kies als kleur #FBFBFA, hoeken 22.'),
      h('li', {}, 'Voeg drie of vier tekstitems toe, onder elkaar. Bovenaan "Bergop" in #1C1C1C, vet, 12. Rechts daarvan het aftellen in #5C5C5C. Dan de training in #1C1C1C, vet, 22. Daaronder de kleine regel in #5C5C5C, 13.'),
      h('li', {}, 'Bij Touch van de hele widget: Open link, met de link van Bergop. Sla op met het diskette-icoon.'),
      h('li', {}, 'KWGT ververst zelf, standaard elk half uur tot uur (instelbaar bij KWGT-instellingen, Update interval). intervals.icu ververst de agenda-link elke 15 minuten.')),
    F.map(copyRow));
}

// Een kaart met een uitlegknop naast de titel.


// Met een uitlegknop staat die naast het label, niet erin: anders opent een tik op de naam de uitleg.
let fieldN = 0;
const sField = (label, input, hint, key) => {
  const small = hint ? h('small', { class: 'muted' }, hint) : null;
  if (!key) return h('label', { class: 'field' }, h('span', {}, label), input, small);
  input.id ||= `veld-${++fieldN}`;
  return h('div', { class: 'field' }, h('span', { class: 'field-l' }, h('label', { for: input.id }, label), infoBtn(key)), input, small);
};

// Wat voorbij is, blijft zoals het was: andere uren, gymdagen of een koppeling veranderen alleen vandaag en later.
// Pas je na 12 uur iets aan, dan komt er vandaag geen training meer bij: de rest van de week wordt zonder vandaag
// ingedeeld. Op maandag blijft vandaag de hele dag zoals het was, ook als je training zou veranderen of vervallen.
// Op zondag blijft vandaag staan en gaat de vraag over morgen: begint je nieuwe week dan al, of een week later?
// Een regel in beeld (lateLine) zegt vanaf wanneer je wijziging geldt, met een knop om hem eerder te laten ingaan.
// state.late onthoudt wat er stond vóór je eerste wijziging. Wat je vandaag zelf koos (een aanpassing op de dag),
// blijft altijd staan. Bij elke tik wordt opnieuw gekeken: draai je je wijziging terug, dan verdwijnt de regel.
const LATE = 12;
// Vandaag houden: state.late.held is wat Bergop zelf vasthield, note de regel in beeld, free en now zijn jouw keuze.
const DAY_KEYS = ['avail', 'perWeek', 'spare', 'busyOwn', 'busyWeeks', 'kidsMode', 'holidays', 'holidayTrain', 'gymMode', 'gymDays', 'matDays', 'runOn', 'runDays'];
const WEEK_KEYS = DAY_KEYS.filter((k) => !/^holiday/.test(k)); // een feestdag kies je per datum: die geldt meteen, ook in een week die nog je vorige indeling houdt
const edge = (t) => dow(t) === 6 || dow(t) === 0;
const lateNow = () => clockHour() >= LATE || edge(today());
// Zonder de bijsturing uit de analyse: die komt er bij het tekenen weer overheen.
const specsOn = (d) => { const w = weekFor(weeks(), d); return Object.fromEntries((w ? basePlan(w).days.find((x) => x.date === d).sessions : []).filter((x) => x.spec.fn !== 'event').map((x) => [x.slot, x.spec])); };
const todaySpecs = () => specsOn(today());
const sameSpecs = (a, b) => ['ride', 'gym'].every((x) => a[x]?.fn === b[x]?.fn && a[x]?.min === b[x]?.min);
function noteToday() { if (lateNow() && state.late?.date !== today()) {
  const t = today(); const next = addDays(t, 1); state.late = { date: t, had: todaySpecs() };
  if (dow(t) === 6) Object.assign(state.late, { kids: weekFor(weeks(), next)?.kids, keys: structuredClone(Object.fromEntries(WEEK_KEYS.map((k) => [k, state.settings[k] ?? null]))) });
} }
// Laat los wat Bergop zelf vasthield; koos je intussen iets anders voor vandaag, dan blijft dat.
function letGo(L) {
  const t = L.date; const s = state.settings; const o = state.overrides[t];
  if (s.lateDays?.includes(t)) { s.lateDays = s.lateDays.filter((d) => d !== t); cache.key = ''; }
  if (o && L.held) {
    for (const x of L.held) if (JSON.stringify(o[x] ?? null) === JSON.stringify(L.had[x] || null)) delete o[x];
    if (!L.frozen) delete o.frozen;
    if (!Object.keys(o).some((k) => k !== 'frozen')) delete state.overrides[t];
  }
  L.held = null; L.note = null;
}
function guardToday(ask, old) {
  const t = today(); const L = state.late; if (!lateNow() || L?.date !== t) return;
  const s = state.settings; const sunday = dow(t) === 6;
  if (ask) L.ask = true;
  const moved = (keys) => ask && keys.some((k) => JSON.stringify(old[k]) !== JSON.stringify(s[k]));
  if (moved(DAY_KEYS)) L.days = true;
  if (moved(WEEK_KEYS)) L.week = true;
  if (sunday && L.week) holdWeek(t, L);
  if (L.free) return;
  letGo(L);
  const now = todaySpecs(); const mine = state.overrides[t] || {}; const slots = ['ride', 'gym'].filter((x) => !(x in mine));
  const add = slots.filter((x) => now[x] && !L.had[x]);
  // Alleen een andere week telt: een blessure of een andere app mag je training van vandaag altijd aanpassen.
  const other = L.days && edge(t) ? slots.filter((x) => L.had[x] && (now[x]?.fn !== L.had[x].fn || now[x]?.min !== L.had[x].min)) : [];
  if (!add.length && !other.length) return;
  const min = add.reduce((n, x) => n + (now[x].min || dayPlan(t).sessions.find((y) => y.slot === x)?.minutes || 0), 0);
  if (add.includes('ride')) { s.lateDays = [...(s.lateDays || []).filter((d) => d > addDays(t, -400)), t]; cache.key = ''; }
  L.held = [...add, ...other]; L.frozen = !!mine.frozen;
  state.overrides[t] = { frozen: true, ...mine, ...Object.fromEntries(L.held.map((x) => [x, L.had[x] || null])) };
  if (L.ask && !sunday) L.note = { min: other.length ? 0 : min, same: !!other.length };
}
// Op zondag: verandert je maandag, dan houdt de komende week je vorige indeling, tot je zegt dat het morgen al mag.
function holdWeek(t, L) {
  const s = state.settings; const start = addDays(t, 1);
  if (L.now || !L.keys || !weekFor(weeks(), addDays(t, 8))) return;
  if (s.weekWas?.start === start) { s.weekWas = null; cache.key = ''; }
  const neu = specsOn(start);
  s.weekWas = { start, kids: !!(s.busyWeeks?.[start] ?? L.kids), keys: L.keys }; cache.key = '';
  // Gaat je wijziging meteen in, dan hoort hij bij je indeling: een volgende wijziging van vandaag draait hem niet terug.
  if (sameSpecs(neu, specsOn(start))) { s.weekWas = null; cache.key = ''; L.keys = structuredClone(Object.fromEntries(WEEK_KEYS.map((k) => [k, s[k] ?? null]))); }
}
// Wat er anders is aan de week die later begint: `was` is je vorige indeling. Extra dagen gaan voor tijden, tijden voor kracht.
function weekWith(was, s) {
  const days = (x) => (x?.avail?.free || []).map((m) => Number(m) || 0); const [a, b] = [days(was), days(s)]; const n = b.filter(Boolean).length - a.filter(Boolean).length;
  const other = (keys) => keys.some((k) => JSON.stringify(was?.[k] ?? null) !== JSON.stringify(s[k] ?? null));
  const what = n > 0 ? `extra trainingsdag${n > 1 ? 'en' : ''}` : n < 0 ? (n < -1 ? 'minder trainingsdagen' : 'een trainingsdag minder')
    : b.some((m, i) => !m !== !a[i]) ? 'andere trainingsdagen' : b.some((m, i) => m !== a[i]) ? 'andere trainingstijden' : other(['gymMode', 'gymDays', 'matDays']) ? 'andere kracht' : other(['runOn', 'runDays']) ? 'andere loopdagen' : '';
  return what ? `Je week met ${what}` : 'Je aangepaste week';
}
// De regel die zegt vanaf wanneer je wijziging geldt: bij de instellingen van je week en bovenaan Week.
function lateLine(cls = '', week = true) {
  if (state.demo || state.setup || otherPlan()) return null;
  const t = today(); const s = state.settings; const L = state.late?.date === t ? state.late : null; const held = s.weekWas;
  const line = (text, label, fn) => h('div', { class: `late-line ${cls}`, role: 'status' }, h('p', {}, text), h('button', { type: 'button', class: 'btn', onclick: () => {
    fn(); settingsChanged();
    const head = $main.querySelector('.set-head h2, .weeknav h1, .weeknav h2'); if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); } // de knop is weg: niet je plek kwijtraken
  } }, label));
  // Koos je zelf al iets voor vandaag, of is je training gedaan, dan is er niets meer te kiezen.
  const open = L?.note && !L.free && L.held.some((x) => JSON.stringify(state.overrides[t]?.[x] ?? null) === JSON.stringify(L.had[x] || null)) && !dayPlan(t).sessions.some((x) => statusOf(t, x)[0] === 'gedaan');
  if (open) {
    return line([h('b', {}, 'Je wijziging geldt vanaf morgen.'), L.note.same ? ' Vandaag blijft zoals het was.' : L.note.min ? ` Vandaag kan er nog ${fmtHours(r5(L.note.min))} bij.` : ' Vandaag kan er nog een training bij.'], 'Ook vandaag', () => {
      letGo(L); L.free = true; toast('Je wijziging geldt vandaag al');
    });
  }
  if (!week || !held || addDays(held.start, 7) <= t) return null;
  const soon = held.start > t;
  return line([h('b', {}, `${weekWith(held.keys, s)} begint ${dateFull(addDays(held.start, 7)).replaceAll(' ', '\u00a0')}.`), ` ${soon ? 'De komende' : 'Deze'} week blijft zoals hij was.`], soon ? 'Toch morgen al' : 'Toch deze week', () => {
    if (L) L.now = true; s.weekWas = null; toast(soon ? 'Je aangepaste week begint morgen' : 'Je aanpassing geldt nu ook deze week');
  });
}
let asDrawn = null; // je instellingen zoals ze bij de laatste keer tekenen waren
function keepPast(was, ask = true) {
  if (!was || state.demo || state.setup || !state.wizardDone || otherPlan() || state.settings.example) return;
  const now = state.settings; const old = JSON.parse(was); const t = today();
  if (JSON.stringify(now) === was || !old.planStart || old.planStart !== now.planStart || old.planBy === 'other' || old.example || !old.eventDate) return;
  state.settings = old; cache.key = '';
  try {
    noteToday();
    for (const w of weeks()) {
      if (w.start > t) break;
      for (const day of weekPlan(w).days) {
        if ((day.date >= t && !day.sessions.some((x) => statusOf(day.date, x)[0] === 'gedaan')) || state.overrides[day.date] || day.sessions.some((x) => x.spec.fn === 'event')) continue;
        const of = (slot) => day.sessions.find((x) => x.slot === slot)?.spec || null;
        state.overrides[day.date] = { ride: of('ride'), gym: of('gym'), frozen: true };
      }
    }
  } finally { state.settings = now; cache.key = ''; }
  guardToday(ask, old);
}
function settingsChanged() {
  pinRest(asDrawn); keepPast(asDrawn); asDrawn = null;
  updateRest(); updateFit(); updateReady(); save(); cache.key = ''; const what = tab === 'instellingen' && SET_PAGES[setPage] ? `${pageName(SET_PAGES[setPage])} aangepast` : 'Instellingen aangepast';
  if (!state.setup && !(state.log[0]?.type === 'instellingen' && state.log[0].date === today() && state.log[0].text === what)) log('instellingen', what); render(); syncLater();
}

const sInp = (key, type = 'text', extra = {}) => h('input', {
  type, value: String(state.settings[key] ?? ''), ...extra,
  onchange: (e) => { state.settings[key] = type === 'number' ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value; if (key === 'weight') state.settings.weightAt = e.target.value ? today() : null; if (key.startsWith('event') && state.settings.example) { state.settings.mids = []; delete state.settings.example; } settingsChanged(); },
});

// Koppelen met intervals.icu: inloggen met één knop (OAuth, zie oauth.js). De app controleert de
// toegang meteen en zegt met je naam dat het gelukt is.
let linkMsg = null; // { text, bad }
let planFirst = false; // eerst een plan gemaakt, daarna pas ingelogd

const LOGIN_FAIL = {
  denied: 'Je hebt geen toestemming gegeven. Probeer het opnieuw als je wilt koppelen.',
  state: 'Het inloggen is verlopen. Probeer het nog een keer.',
  token: 'intervals.icu gaf geen toegang. Probeer het nog een keer.',
  network: 'intervals.icu is niet bereikbaar. Controleer je internet en probeer het zo nog eens.',
  gate: 'Inloggen bij Bergop lukt nu even niet. Controleer je internet en probeer het later nog een keer.',
  blocked: 'Dit account heeft geen toegang tot Bergop. Denk je dat dit niet klopt? Vraag het de maker.',
  failed: 'Inloggen bij intervals.icu lukte niet. Probeer het nog een keer.',
};

async function loginReturn() {
  const r = await finishLogin();
  if (!r) return false;
  if (r.wipe) { await emptyAccount(r.wipe); return true; }
  tab = 'instellingen'; setPage = 'link';
  if (r.error) { linkMsg = { text: LOGIN_FAIL[r.error] || LOGIN_FAIL.failed, bad: true }; if (state.setup) startSetup(state.setup.step); else render(); return false; }
  planFirst = !state.keyGone && !hasLink() && realPlan(state.settings) && !state.setup;
  const ok = await linkWith(r.token);
  // Had je al een plan, dan is je horloge koppelen de volgende stap: die uitleg staat hier. Anders naar Vandaag.
  if (state.setup && !wiz) { tab = 'vandaag'; if (ok) toast(linkMsg.text); startSetup(state.setup.step); } // midden in de wizard: daar ga je verder
  else if (ok && !wiz && !planFirst) { tab = 'vandaag'; toast(linkMsg.text); render(); }
  renderWizard();
  return ok;
}

function login() {
  linkMsg = { text: 'Je gaat naar intervals.icu…' }; render();
  startLogin();
}

async function linkWith(token) {
  linkMsg = { text: 'Even controleren bij intervals.icu…' }; render();
  try {
    const who = await new IntervalsApi(token).athlete();
    // Een ander account op dit apparaat: begin schoon, zodat de gegevens van de vorige
    // gebruiker niet in jouw account belanden. Jouw eigen stand komt daarna uit intervals.icu.
    const prevId = state.athleteIcu || null;
    // Koppelde je eerst met een sleutel, dan is dit hetzelfde plan: niets te kiezen.
    const sameOld = state.keyGone && !prevId && state.athleteName && who?.name === state.athleteName;
    const other = (prevId && who?.id && prevId !== who.id) || (!prevId && (hasLink() || state.keyGone) && state.athleteName && who?.name && who.name !== state.athleteName);
    if (other) {
      clearTimeout(pushTimer);
      state = { ...freshState(), wizardDone: true };
      viewWeek = null; openDay = null;
    }
    const changedAt = state.updatedAt;
    state.apiToken = token; delete state.keyGone; delete state.settings.athleteId;
    state.athleteName = who?.name || ''; state.athleteIcu = who?.id || null;
    if (other || (prevId !== state.athleteIcu && !sameOld)) { state.cloudSeen = false; state.cloudId = null; }
    // Ingelogd vanuit de demo: het voorbeeld is niet jouw plan.
    if (state.settings.example) dropExample();
    state.demo = false; save();
    linkMsg = { text: `Gelukt! Gekoppeld${state.athleteName ? ` als ${state.athleteName}` : ''}.` };
    log('systeem', 'Gekoppeld met intervals.icu');
    // Inloggen is geen wijziging van je plan: het nieuwste plan wint, ook als dat in je account staat.
    clearTimeout(pushTimer);
    state.updatedAt = changedAt; store();
    lastAutoSync = 0; cache.key = '';
    loadData();
    return true;
  } catch (e) {
    linkMsg = {
      bad: true,
      text: e.status === 401 || e.status === 403
        ? LOGIN_FAIL.token
        : 'intervals.icu is niet bereikbaar. Controleer je internet en probeer het zo nog eens.',
    };
    render();
    return false;
  }
}

// Je horloge, fietscomputer en trainerapp koppel je bij intervals.icu, allemaal op één pagina
// (bekeken op 23 december 2026). Per dienst zijn de vinkjes anders; een eigen link per dienst is er niet.
const CONNECT_URL = 'https://intervals.icu/settings/connections';
const T_ACT = 'Download activiteiten'; const T_WELL = 'Download gezondheid-gegevens'; const T_PLAN = 'Geplande workouts uploaden';
const CONNECT = {
  garmin: { name: 'Garmin', group: 'dev', ticks: [T_ACT, T_WELL, T_PLAN] },
  wahoo: { name: 'Wahoo', group: 'dev', ticks: [T_ACT, T_PLAN] },
  karoo: { name: 'Hammerhead Karoo', group: 'dev', steps: ['Klik bij Hammerhead op Verbinden. Je gaat naar hammerhead.io.', 'Log daar in, zoek Intervals.icu bij je gekoppelde accounts en klik op Connect.'] },
  polar: { name: 'Polar', group: 'dev', ticks: [T_ACT, T_WELL], note: 'Polar kan geen geplande trainingen ontvangen.' },
  suunto: { name: 'Suunto', group: 'dev', ticks: [T_ACT, T_WELL, T_PLAN] },
  coros: { name: 'Coros', group: 'dev', ticks: [T_ACT, T_WELL, T_PLAN] },
  zwift: { name: 'Zwift', group: 'app', ticks: [T_ACT, T_PLAN] },
  mywhoosh: { name: 'MyWhoosh', group: 'app', steps: ['Klik op MyWhoosh en log in met je MyWhoosh-account.', 'Geef toestemming voor je activiteiten en je agenda.'] },
  rouvy: { name: 'ROUVY', group: 'app', steps: ['Klik op ROUVY en log in met je ROUVY-account.', 'Geef toestemming voor je activiteiten en je agenda.'] },
  strava: { name: 'Strava', group: 'rest', note: 'Liever niet: Strava staat niet toe dat intervals.icu je ritten doorgeeft aan andere apps, dus Bergop ziet ze niet goed. Koppel het horloge of de fietscomputer waarmee je opneemt.' },
};
let connPick = null; // gekozen dienst
function connectHelp() {
  const pick = connPick ?? detectedHead() ?? '';
  const c = CONNECT[pick];
  const opts = (g) => Object.entries(CONNECT).filter(([, x]) => x.group === g).map(([k, x]) => h('option', { value: k, selected: k === pick }, x.name));
  const ticks = (c?.ticks || []).filter((x) => x !== T_PLAN || !otherPlan());
  const steps = c?.steps || (ticks.length ? [`Zoek ${c.name} op de pagina.`, ['Zet aan: ', ticks.map((x, i) => [i ? (i === ticks.length - 1 ? ' en ' : ', ') : '', h('b', {}, x)]), '.'], `Log in met je ${c.name}-account en geef toestemming.`] : null);
  const none = hasLink() && !state.demo && data.loadedAt && !data.error && !data.acts.length;
  return h('section', { class: 'conn' },
    h('h3', {}, 'Koppel je horloge en trainerapp'),
    h('p', { class: none ? 'banner' : 'muted small' }, `${none ? 'Er komen nog geen ritten of lopen binnen. ' : ''}Koppelen doe je bij intervals.icu, één keer per apparaat of app. Daarna ${otherPlan() ? 'komen je ritten en lopen vanzelf binnen.' : 'komen je ritten en lopen vanzelf binnen, en gaan je trainingen naar je apparaat.'}`),
    h('label', { class: 'field' }, h('span', {}, 'Wat wil je koppelen?'),
      h('select', { onchange: (e) => { connPick = e.target.value; render(); } },
        h('option', { value: '' }, 'Kies een apparaat of app'),
        h('optgroup', { label: 'Horloge of fietscomputer' }, opts('dev')),
        h('optgroup', { label: 'Trainerapp' }, opts('app')),
        h('optgroup', { label: 'Overig' }, opts('rest')))),
    steps ? h('ol', { class: 'conn-steps' }, h('li', {}, 'Open de pagina met koppelingen en log zo nodig in bij intervals.icu.'), steps.map((x) => h('li', {}, x))) : null,
    c?.note ? h('p', { class: 'small' }, c.note) : null,
    steps ? h('a', { class: 'btn', href: CONNECT_URL, target: '_blank', rel: 'noopener' }, `${c.name} koppelen bij intervals.icu`) : null);
}

function partLink() {
  const linked = hasLink() && !state.demo;
  const msg = linkMsg ? h('p', { class: `link-msg${linkMsg.bad ? ' bad' : ' ok'}`, role: 'status' }, linkMsg.text) : null;

  if (linked) {
    return [
      h('div', { class: 'linked' },
        svgEl('svg', { viewBox: '0 0 24 24', width: 28, height: 28, 'aria-hidden': 'true' },
          svgEl('circle', { cx: 12, cy: 12, r: 11, fill: 'currentColor' }),
          svgEl('path', { d: 'M7 12.5l3.2 3.2L17 9', fill: 'none', stroke: '#fff', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })),
        h('div', {}, h('p', { class: 'strong' }, `Gekoppeld${state.athleteName ? ` als ${state.athleteName}` : ''}`),
          h('p', { class: 'muted small' }, `${data.acts.length ? 'Je activiteiten (ritten en lopen) komen binnen. ' : ''}${otherPlan() || state.settings.autoSync === false ? '' : 'Je trainingen staan in je kalender. '}Je instellingen bewaart de app in je eigen intervals.icu-account, zodat je ze op al je apparaten hebt: daar log je ook in met intervals.icu.`),
          state.gold && !otherPlan() ? h('p', { class: 'small gold-line' }, h('strong', {}, 'Goud staat aan. '), goldStart(state.gold) > today() ? `Vanaf ${dateNice(goldStart(state.gold))} staan er gouden trainingen in je schema.` : 'Er staan gouden trainingen in je schema.', ' De naam van je training gaat mee naar je kalender en MyWhoosh, en kan zo ook op Strava komen.') : null)),
      msg,
      connectHelp(), oldRides(),
      h('p', { class: 'muted small' }, 'Een ander account gebruiken? Log hier uit en ook op intervals.icu, en log daarna opnieuw in.'),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn', onclick: (e) => { e.currentTarget.disabled = true; logout(); } }, 'Uitloggen'),
        data.error ? h('button', { class: 'btn', onclick: login }, 'Opnieuw inloggen') : null,
        h('button', { class: 'btn', onclick: () => { if (!hasGoal()) { useExample(); return; } state.demo = true; save(); loadData(); } }, 'Bekijk de demo')),
    ];
  }

  // Eén knop. Een account maak je op de inlogpagina van intervals.icu, dus dat hoeft hier niet apart.
  return [
    state.keyGone ? h('p', { class: 'banner' }, KEY_GONE) : null,
    h('div', { class: 'login-one' },
      h('button', { class: 'btn primary big', onclick: login }, 'Inloggen met intervals.icu'),
      h('p', { class: 'muted small' }, 'Nog geen account? Op de inlogpagina maak je er gratis een. Na het inloggen laat de app zien hoe je je Garmin, Wahoo of trainerapp koppelt.'),
      h('p', { class: 'muted small' }, 'Je geeft de app toegang tot je activiteiten, herstel en kalender. Intrekken kan altijd, op intervals.icu bij Settings.'),
      gateUrl() ? h('p', { class: 'muted small' }, 'De maker van Bergop ziet je naam en accountnummer van intervals.icu, en wanneer je de app voor het eerst en het laatst gebruikte. ', h('a', { href: 'privacy.html' }, 'Meer over privacy')) : null),
    msg,
    state.demo ? null : h('div', { class: 'row wrap' },
      h('button', { class: 'btn', onclick: () => { if (!hasGoal()) { useExample(); toast('Demo staat aan, met een voorbeelddoel'); return; } state.demo = true; save(); loadData(); toast('Demo staat aan'); } }, 'Eerst de demo')),
  ];
}

// Wie maakt je trainingen: Bergop, of een app die je al hebt. Met erbij wat er dan wel en niet kan.
const OTHER_APPS = ['JOIN', 'TrainingPeaks', 'TrainerRoad'];
let otherName = false; // 'Andere app' gekozen, nog zonder naam
function partPlanner() {
  const s = state.settings;
  const other = otherPlan();
  const own = otherName || (!!s.otherApp && !OTHER_APPS.includes(s.otherApp));
  const app = planApp();
  const opt = (v, title, text) => h('button', {
    type: 'button', class: `who${(v === 'other') === other ? ' on' : ''}`, role: 'radio', 'aria-checked': (v === 'other') === other ? 'true' : 'false',
    onclick: () => { if (s.planBy !== v) { s.planBy = v; viewWeek = null; openDay = null; lastAutoSync = 0; settingsChanged(); } },
  }, h('b', { class: 'who-t' }, title), h('span', { class: 'who-s' }, text));
  const names = OTHER_APPS.flatMap((n, i) => [i === 0 ? '' : i === OTHER_APPS.length - 1 ? ' of ' : ', ', h('b', { class: 'app-n' }, n)]);
  const chip2 = (name, on, pick) => h('button', { type: 'button', class: `app-c${on ? ' on' : ''}`, role: 'radio', 'aria-checked': on ? 'true' : 'false', onclick: pick }, name);
  const list = (title, cls, items) => h('div', { class: `can ${cls}` }, h('h3', {}, title), h('ul', {}, items.map((x) => h('li', {}, x))));
  return [
    h('div', { class: 'whos', role: 'radiogroup', 'aria-label': 'Wie maakt je trainingen?' },
      opt('bergop', 'Bergop maakt mijn plan', 'Een schema tot je doel, in je kalender, aangepast op hoe het met je gaat.'),
      opt('other', 'Ik gebruik een andere app', ['Zoals ', names, '. Bergop laat dan zien hoe je ervoor staat. Daarvoor koppel je intervals.icu, gratis.'])),
    other ? h('div', { class: 'field' }, h('span', { id: 'app-q' }, 'Welke app?'),
      h('div', { class: 'app-cs', role: 'radiogroup', 'aria-labelledby': 'app-q' },
        OTHER_APPS.map((n) => chip2(n, !own && s.otherApp === n, () => { otherName = false; s.otherApp = n; settingsChanged(); })),
        chip2('Andere app', own, () => { if (!own) { otherName = true; s.otherApp = ''; settingsChanged(); } }))) : null,
    other && own ? sField('Naam van de app', h('input', { type: 'text', maxlength: 24, value: s.otherApp || '', onchange: (e) => { s.otherApp = e.target.value.trim(); otherName = !s.otherApp; settingsChanged(); } })) : null,
    other ? h('div', { class: 'cans' },
      list('Dit zie je in Bergop', 'yes', [
        'De berg naar je doel, met de dagen die je nog hebt',
        'Je ritten en lopen, je conditie en je herstel',
        'Een seintje als je beter rustig aan kunt doen',
      ]),
      list('Dit kan dan niet', 'no', [
        `Zien of aanpassen wat ${app} voor je plant`,
        'Trainingen naar je kalender, trainerapp of widget sturen',
      ])) : null,
    other ? h('p', { class: 'hint' }, 'Je ritten en lopen komen binnen via intervals.icu. ', h('a', { href: CONNECT_URL, target: '_blank', rel: 'noopener' }, 'Koppel daar je Garmin, Wahoo of andere apparaat'), '.') : null,
    other && !state.setup ? h('p', { class: 'hint' }, 'Zette Bergop al trainingen in je kalender, dan gaan die er vanaf vandaag uit. Kies je later weer voor Bergop, dan komen ze terug.') : null,
  ];
}

function partInjury() {
  const s = state.settings;
  const injS = { on: false, kind: 'rug', name: '', ...(s.injury || {}), ...(demoRug() ? { on: true, kind: 'rug' } : {}) };
  const setInj = (patch) => { s.injury = { ...injS, ...patch }; s.injuryAsked = true; settingsChanged(); };
  const on = injS.on !== false;
  return [
    h('div', { class: 'field' }, h('span', { id: 'inj-q' }, 'Heb je een blessure waar de coach rekening mee moet houden?'),
      h('div', { class: 'seg3 seg2', role: 'radiogroup', 'aria-labelledby': 'inj-q' }, [[true, 'Ja'], [false, 'Nee']].map(([v, l]) => h('button', {
        class: `segb${on === v ? ' on' : ''}`, role: 'radio', 'aria-checked': on === v ? 'true' : 'false',
        onclick: () => { if (on !== v || !s.injuryAsked) setInj({ on: v, ...(v && !(s.injuryAsked && s.injury?.kind) && !demoRug() ? { kind: '' } : {}) }); },
      }, h('span', { class: 'segl' }, l)))),
      h('small', { class: 'muted' }, on
        ? otherPlan() ? `Op Vandaag geef je aan hoe het gaat. Bergop zegt wanneer je beter rustig aan doet. Je training in ${planApp()} pas je zelf aan.`
        : 'Op Vandaag geef je aan hoe het gaat, en de coach past je training daarop aan.'
        : 'Geen blessure: de coach let op hoe fris je bent en hoe je sliep.')),
    on ? sField('Welke blessure', h('select', { class: 'inj-pick', onchange: (e) => setInj({ kind: e.target.value }) },
      injS.kind ? null : h('option', { value: '', selected: true, disabled: true }, 'Kies je blessure'), injuryKinds(s).map((k) => h('option', { value: k, selected: injS.kind === k }, k === 'anders' ? 'Iets anders' : cap(k))))) : null,
    on && injS.kind === 'anders' ? sField('Hoe noem je het?', h('input', { type: 'text', value: injS.name || '', placeholder: 'Bijvoorbeeld hamstring', onchange: (e) => setInj({ name: e.target.value }) })) : null,
    on ? h('p', { class: 'hint' }, 'Bergop is geen arts of fysiotherapeut. Bij pijn die blijft of erger wordt: laat het nakijken.') : null,
  ];
}

// Kies een bekende tocht in twee stappen: eerst de tocht, dan de afstand. Heeft een tocht
// maar één route, dan is hij meteen gekozen. Vult naam, datum, afstand, hoogtemeters en de
// top in; daarna blijft alles met de hand aan te passen.
const routeText = (r) => [r.label ? `${r.label}, ${kmText(r.km)} km` : `${kmText(r.km)} km`, r.hm ? `${r.hm.toLocaleString('nl-NL')} hm` : ''].filter(Boolean).join(', ');
const evDate = (ev) => `${dateNice(ev.date)}${ev.confirmed ? '' : ', datum nog niet zeker'}`;
const pickOpen = { goal: -1, mid: -1 }; // welke tocht staat open om een afstand te kiezen

// show(x): false = niet tonen, een tekst = tonen met die opmerking erachter.
// cur: de tocht die al gekozen is; die blijft in de lijst staan, met zijn afstand.
function eventPicker(slot, onPick, show = () => true, cur = null, sport = 'Ride') {
  if (!EVENTS.some((x) => show(x))) return h('p', { class: `hint pick-${slot}` }, sport === 'Run' ? 'Er staat nog geen andere loop in de lijst.' : 'Er staat geen andere tocht in de lijst.');
  const i = pickOpen[slot] >= 0 ? pickOpen[slot] : EVENTS.findIndex((x) => x.name === cur?.name);
  const ev = EVENTS[i];
  const choose = (e2, r) => { pickOpen[slot] = -1; onPick(e2, r); };
  // Een iPhone kan de keuzelijst open laten staan als het veld tijdens het kiezen vervangen wordt.
  // Daar dus eerst het veld loslaten, dan pas opnieuw tekenen.
  const settle = (e, fn) => { if (!touch()) return fn(); e.target.blur(); setTimeout(fn, 80); };
  const now = ev && ev.name === cur?.name ? ev.routes.findIndex((r) => r.km === Number(cur.km)) : -1;
  // Gekozen: de lijsten gaan dicht en je ziet alleen je tocht. pickOpen -2 = je tikte op Wijzig.
  if (now >= 0 && (pickOpen[slot] ?? -1) === -1) {
    return h('div', { class: `pick-done pick-${slot}` },
      h('p', {}, h('b', {}, ev.name), h('span', { class: 'muted small' }, `${evDate(ev)}, ${routeText(ev.routes[now])}`)),
      h('button', { type: 'button', class: 'btn', 'aria-label': `Wijzig: andere ${runGoal() ? 'loop' : 'tocht'} of afstand`, onclick: () => { pickOpen[slot] = -2; render(); } }, 'Wijzig'));
  }
  const tocht = h('select', {
    'aria-label': sport === 'Run' ? 'Loop' : 'Tocht',
    onchange: (e) => settle(e, () => {
      const n = e.target.value === '' ? -1 : Number(e.target.value);
      const chosen = EVENTS[n];
      if (!chosen) { pickOpen[slot] = -1; render(); return; }
      if (chosen.routes.length === 1) return choose(chosen, chosen.routes[0]);
      pickOpen[slot] = n; render();
      if (!touch()) requestAnimationFrame(() => document.querySelector(`.pick-${slot} .pick-route`)?.focus());
    }),
  },
  h('option', { value: '' }, sport === 'Run' ? 'Kies een loop uit de lijst' : 'Kies een tocht uit de lijst'),
  EVENTS.map((x, n) => { const v = show(x); return v ? h('option', { value: String(n), selected: n === i }, `${x.name}, ${dateNice(x.date)}${typeof v === 'string' ? `, ${v}` : ''}`) : null; }));
  const afstand = ev && (now < 0 || ev.routes.length > 1) ? h('select', {
    class: 'pick-route', 'aria-label': `Afstand bij ${ev.name}`,
  },
  h('option', { value: '' }, 'Kies de afstand'),
  ev.routes.map((r, n) => h('option', { value: String(n), selected: n === now }, routeText(r)))) : null;
  if (afstand) careful(afstand, 'Kies deze afstand', (v) => settle({ target: afstand }, () => { const r = ev.routes[Number(v)]; if (r) choose(ev, r); }));
  return h('div', { class: `pick pick-${slot}` }, tocht, afstand);
}

// Schakelaar Fietsen / Hardlopen: filtert de lijst met tochten.
const sportSeg = (label, cur, onPick) => h('div', { class: 'field' }, h('span', {}, label),
  h('div', { class: 'seg3 seg2', role: 'radiogroup', 'aria-label': label }, [['Ride', 'Fietsen'], ['Run', 'Hardlopen']].map(([v, l]) => h('button', {
    type: 'button', class: `segb${cur === v ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === v ? 'true' : 'false',
    onclick: () => { if (cur !== v) onPick(v); },
  }, h('span', { class: 'segl' }, l)))));
// Korte uitleg bij de keuze voor je einddoel.
const SPORT_WHY = {
  Ride: 'Fietsen gaat voor: lange ritten en intervallen naar je tocht toe. Lopen kan erbij.',
  Run: 'Lopen gaat voor: een lange duurloop, een pittige loop en rustige lopen. Of je ook fietst, kies je bij je uren.',
};
const listSport = { goal: null, mid: null }; // gekozen filter; null = de sport van je einddoel

const GOAL_KEYS = ['eventName', 'eventShort', 'eventDate', 'eventKm', 'eventHm', 'summitName', 'summitAlt', 'goalMin'];
// Je doeltijd als "2:00 op 21,1 km".
const raceTime = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
const raceWords = () => { const s = state.settings; return racePace(s) ? `${s.goalMin < 60 ? `${s.goalMin} min` : raceTime(s.goalMin)} op ${kmText(s.eventKm)} km` : ''; };
// Hoe snel wil je lopen? Alleen bij een loopdoel, en leeg mag. Je schema wordt er niet zwaarder van.
function goalTimeField() {
  const s = state.settings; const min = Number(s.goalMin) || 0; const p = racePace(s);
  const inp = (label, value, max, set) => h('label', { class: 'gt' }, h('input', { type: 'number', inputmode: 'numeric', min: 0, max, value, placeholder: '0', 'aria-label': `Doeltijd, ${label}`, onchange: (e) => { set(Math.max(0, Math.min(max, Math.round(Number(e.target.value) || 0)))); settingsChanged(); } }), h('span', { 'aria-hidden': 'true' }, label));
  return h('div', { class: 'field goal-time' }, h('span', {}, 'Je doeltijd'),
    h('div', { class: 'gt-row' }, inp('uur', min ? Math.floor(min / 60) : '', 12, (v) => { s.goalMin = v * 60 + (min % 60) || null; }), inp('min', min ? min % 60 : '', 719, (v) => { s.goalMin = Math.floor(min / 60) * 60 + v || null; }) /* 90 minuten wordt vanzelf 1 uur en 30 minuten */),
    h('small', { class: 'muted' }, p ? ['Dat is ', h('b', {}, `${paceText(p)} per km`), '. Je ziet het bij je trainingen op wedstrijdtempo.'] : min ? `Klopt je tijd? Voor ${kmText(s.eventKm)} km past hij niet.` : 'Leeg mag. Vul je hem in, dan staat je tempo per km bij je trainingen op wedstrijdtempo.'));
}
const goalOf = (s) => Object.fromEntries(['eventSport', ...GOAL_KEYS].map((k) => [k, s[k]]));
const clearGoal = (s) => { for (const k of GOAL_KEYS) s[k] = ''; };
// In de wizard hoort bij elke sport een eigen doel: wissel je, dan begint de andere sport leeg.
// Wissel je terug, dan staat je eerdere keuze er weer.
function wizardSport(v) {
  const s = state.settings;
  const cur = s.eventSport || 'Ride';
  if (v === cur) return;
  wiz.goals = { ...wiz.goals, [cur]: goalOf(s) };
  clearGoal(s);
  Object.assign(s, wiz.goals[v] || {}, { eventSport: v });
  if (s.example) { s.mids = []; delete s.example; }
  listSport.goal = null; listSport.mid = null; pickOpen.goal = -1;
  settingsChanged();
}

// Een tocht of loop uit de lijst staat in de wizard vast: naam, datum en afstand zijn dan grijs.
// Bij Instellen kun je ze daarna wel aanpassen.
const fixedEvent = (name, date, km) => (wiz ? EVENTS.find((e) => e.name === name && e.date === date && e.routes.some((r) => r.km === Number(km))) : null);

// Je schema als berg, dezelfde als op de voorpagina. Verandert mee met je tocht, afstand en startdatum.
let peakWas = null; // hoe hoog de berg stond, zodat hij van daar naar zijn nieuwe hoogte beweegt
function goalPeak({ finale = false, live = false } = {}) {
  const s = state.settings;
  if (otherPlan() || !hasGoal() || !s.planStart || s.eventDate <= s.planStart || !weeks().length) return null;
  const mins = weeks().map((w) => ({ ...w, min: weekMin(w) }));
  // Meer uren, hogere berg. Zonder oordeel: ook met weinig uren is het een klim.
  const rise = live ? 0.3 + 0.7 * Math.min(1, Math.max(...mins.map((w) => w.min)) / 600) : 1;
  const mt = drawMountain({ t: today(), plan: mins, s, midShort, rise, trim: live });
  if (live) {
    const el = h('div', { class: `wiz-peak live${s.daysOpen ? ' faint' : ''}` }, mt.svg, h('p', { class: 'hint' }, s.daysOpen ? 'Tik je dagen aan, dan zie je hier je eigen berg.' : 'Meer uren, hogere berg.'));
    const key = `${rise.toFixed(3)} ${s.daysOpen}`; if (peakWas && peakWas.key !== key) { el.style.setProperty('--from', (peakWas.rise / rise).toFixed(3)); el.classList.add('move'); } peakWas = { key, rise };
    return el;
  }
  if (finale) return h('div', { class: `wiz-peak${wiz?.drawn ? '' : ' go'}` }, mt.svg);
  return h('div', { class: 'wiz-peak' }, mt.svg, mt.hours ? h('p', { class: 'hint' }, `De cijfers zijn je trainingsuren per week${noGym(s) ? '' : ', met kracht erbij'}.${state.setup && s.daysOpen ? ' Dit is een voorbeeld, je eigen dagen kies je straks.' : ''}`) : null);
}

function partGoal() {
  const s = state.settings;
  const fixed = fixedEvent(s.eventName, s.eventDate, s.eventKm);
  const lock = fixed ? { disabled: true } : {};
  const noHm = fixed && fixed.routes.find((r) => r.km === Number(s.eventKm)).hm == null; // niet gepubliceerd: zelf invullen
  const goalSport = s.eventSport || 'Ride';
  const shown = listSport.goal || goalSport;
  const setSport = (v) => { s.eventSport = v; if (v === 'Run' && !(Number(s.eventKm) <= 60)) s.eventKm = 42.2; };
  const picked = EVENTS.find((ev) => ev.name === s.eventName);
  const run = runGoal();
  return [
    // Bij een tocht uit de lijst verandert de schakelaar alleen de lijst, tot je iets anders kiest.
    sportSeg('Waar train je voor?', shown, (v) => {
      if (wiz) { wizardSport(v); return; }
      if (picked) { listSport.goal = v; pickOpen.goal = v === goalSport ? -1 : -2; render(); return; }
      setSport(v); settingsChanged();
    }),
    otherPlan() ? null : h('p', { class: 'hint sport-why' }, SPORT_WHY[shown]),
    picked && shown !== goalSport ? h('div', {}, h('p', { class: 'hint' }, `Je doel blijft ${s.eventName}, tot je hieronder iets anders kiest.`),
      h('button', { type: 'button', class: 'linkbtn', onclick: () => {
        Object.assign(s, { eventName: '', eventShort: '', eventHm: '', summitName: '', summitAlt: null });
        setSport(shown); listSport.goal = null; pickOpen.goal = -1; settingsChanged();
      } }, `Eigen ${shown === 'Run' ? 'loop' : 'tocht'} invullen`)) : null,
    wiz?.own && !fixed ? h('button', { type: 'button', class: 'linkbtn', onclick: () => { wiz.own = false; pickOpen.goal = -2; if (wiz.prev) { Object.assign(s, wiz.prev); wiz.prev = null; settingsChanged(); } else render(); } }, `Toch een ${run ? 'loop' : 'tocht'} uit de lijst`) : sField(`${picked && shown === goalSport && pickOpen.goal === -1 ? 'Je' : 'Kies een'} ${shown === 'Run' ? 'loop' : 'tocht'}`, eventPicker('goal', (ev, r) => {
      listSport.goal = null; listSport.mid = null;
      Object.assign(s, {
        eventName: ev.name, eventShort: ev.short, eventSport: ev.sport || 'Ride', eventDate: ev.date, eventKm: r.km, eventHm: r.hm ?? '',
        summitName: r.summit?.name ?? ev.summit?.name ?? '', summitAlt: r.summit?.alt ?? ev.summit?.alt ?? null, ...(Number(s.eventKm) === Number(r.km) ? {} : { goalMin: null }), // een andere afstand vraagt een andere tijd
      });
      if (s.example) { s.mids = []; delete s.example; } // het voorbeeld gaat weg, ook zijn tussendoel
      settingsChanged();
      if (r.hm == null && ev.sport !== 'Run') toast('De organisatie noemt geen hoogtemeters. Vul ze zelf in.');
    }, (x) => (x.sport || 'Ride') === shown && x.date > today(), shown === goalSport ? { name: s.eventName, km: s.eventKm } : null, shown), picked && shown === goalSport && !picked.confirmed ? `De datum voor ${picked.date.slice(0, 4)} is nog niet bevestigd door de organisatie. Controleer hem later.` : null),

    run && hasGoal() && shown === goalSport && !otherPlan() ? goalTimeField() : null,
    // In de wizard: een tocht uit de lijst is klaar, dus geen grijze velden. Zelf invullen kan met één tik.
    wiz && (fixed || (!hasGoal() && !wiz.own)) ? h('button', { type: 'button', class: 'linkbtn', onclick: () => { wiz.own = true; if (fixed) { wiz.prev = goalOf(s); clearGoal(s); } pickOpen.goal = -1; settingsChanged(); } }, `Staat ${run ? 'je loop' : 'je tocht'} er niet bij? Vul hem zelf in`) : null,
    wiz && noHm && !run ? sField('Hoogtemeters', sInp('eventHm', 'number', { inputmode: 'numeric' }), 'Niet bekendgemaakt. Weet je ze, vul ze dan in. Leeg mag.') : null,
    ...(wiz && (fixed || (!hasGoal() && !wiz.own)) ? [] : [picked && !wiz].map((shut) => { const parts = [
    sField('Naam', sInp('eventName', 'text', lock)),
    sField(run ? 'Datum van de loop' : 'Datum van de tocht', sInp('eventDate', 'date', lock), fixed ? null : 'Weet je hem nog niet precies? Vul een schatting in, aanpassen kan altijd.'),
    run ? sField('Afstand in km', sInp('eventKm', 'number', { inputmode: 'decimal', step: 'any', ...lock })) : h('div', { class: 'two' },
      sField('Afstand in km', sInp('eventKm', 'number', { inputmode: 'numeric', ...lock })),
      sField('Hoogtemeters', sInp('eventHm', 'number', { inputmode: 'numeric', ...(noHm ? {} : lock) }), noHm ? 'Niet bekendgemaakt. Weet je ze, vul ze dan in.' : null)),
    h('details', { class: 'more' }, h('summary', {}, run ? 'Korte naam' : 'Korte naam en de top'),
      sField('Korte naam', sInp('eventShort', 'text', lock), 'Voor op je berg. Leeg mag.'), run ? null : h('div', { class: 'two' },
      sField('De top', sInp('summitName', 'text', lock), fixed ? null : 'Waar je naartoe rijdt. Leeg mag.'),
      sField('Hoogte van de top in m', sInp('summitAlt', 'number', { inputmode: 'numeric', ...lock }))))];
    return shut ? h('details', { class: 'more' }, h('summary', {}, `Naam, datum en afstand aanpassen`), parts) : parts; })),
    otherPlan() || wiz ? null : run ? h('p', { class: 'hint' }, !wiz && s.planStart < today() ? 'Lopen komt eerst. Je lange duurloop wordt langzaam langer.' : `Lopen komt eerst. Het schema begint met een lange duurloop van ${fmtHours(longRunMin({ idx: 0, total: 20, phase: 'opbouw' }, s))}. Lukt dat nu nog niet achter elkaar, wissel dan lopen en wandelen af.`)
    : null,
    otherPlan() || (wiz && !hasGoal()) ? null : sField('Start van het plan', sInp('planStart', 'date'), null, 'planStart'),
    otherPlan() || (wiz && !hasGoal()) ? null : planSummary(),
    wiz && shown === goalSport && !wideWiz() ? goalPeak() : null, // eerst wat je kiest, dan hoe dat eruitziet
  ];
}

// Begin je later dan het beste is, dan hoor je dat één keer, zonder oordeel. Ben je op tijd, dan staat hier niets.
let startSaid = ''; // welke datum je al las, dan komt hij in de laatste stap niet nog eens
function startNote(measured = false) {
  const s = state.settings; if (state.demo || s.example || otherPlan() || !hasGoal() || tooSoon() || !s.planStart || s.planStart < weekStart(today())) return null;
  const b = bestStart(s); if (!b?.late || (measured && (!b.data || b.date === startSaid))) return null;
  const ws = season(s); if (!ws.some((w) => w.phase === 'opbouw') || (isRunGoal(s) && Number(s.eventKm) > 30 && ws[0].total < 14)) return null; // dan staat er al dat het kort is
  if (!measured) startSaid = b.date;
  const day = new Date(`${b.date}T12:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
  return h('p', { class: 'hint start-note' }, `Je plan is gemaakt voor de weken die je hebt. ${b.data ? `Met wat je nu al ${runGoal() ? 'loopt' : 'rijdt'}, ${b.date > today() ? 'is' : 'was'} rond ${day} een goed moment om te beginnen.` : `Ideaal ${b.date > today() ? 'is' : 'was'} een start rond ${day}.`}`);
}
// Wat het schema met deze start en dit doel wordt: hoeveel weken per fase, of een waarschuwing.
function planSummary() {
  const s = state.settings;
  if (!s.planStart || !s.eventDate) return null;
  const thisWeek = weekStart(today());
  const nm = nextMonday(today());
  const later = !state.demo && s.planStart < thisWeek && nm < s.eventDate
    ? h('button', { class: 'btn', onclick: () => askSheet('Opnieuw beginnen?', `Week 1 begint dan op ${dateFull(nm)}. De weken die al voorbij zijn, vallen uit je plan. Je begon op ${dateFull(s.planStart)}; die datum kun je hier later weer invullen.`, 'Begin opnieuw', () => { s.planStart = nm; settingsChanged(); toast('Je plan begint opnieuw'); }) }, `Begin opnieuw op ${dateFull(nm)}`) : null;
  if (s.eventDate <= s.planStart) {
    return h('div', { class: 'plan-sum bad' }, h('p', {}, s.eventDate < today() ? 'Deze datum is al geweest. Kies een datum die nog komt.' : 'Je doel valt vóór de start van je plan. Zet de start eerder, of kies een later doel.'), later);
  }
  const ws = season(s);
  const count = {};
  for (const w of ws) count[w.phase] = (count[w.phase] || 0) + 1;
  const note = !count.specifiek ? ' Erg kort: alleen nog de afbouw en de dag zelf.'
    : !count.opbouw ? ' Kort: je begint meteen met de specifieke weken, zonder basis en opbouw.'
      : '';
  const runNote = isRunGoal(s) && Number(s.eventKm) > 30 && ws[0].total < 14
    ? ' Kort voor een marathon: de lange duurlopen worden niet lang genoeg als je nu nog weinig loopt. Kies anders de halve.' : '';
  const ago = Math.floor(daysBetween(weekStart(s.planStart), thisWeek) / 7);
  const past = ago > 0 && !state.demo ? ` Je plan loopt al ${ago} ${ago === 1 ? 'week' : 'weken'}.` : '';
  return h('div', { class: 'plan-sum' },
    h('p', {}, h('b', {}, ((n) => `${n} ${n === 1 ? 'week' : 'weken'}`)(ws.length - (ws.length > 1 && dow(s.eventDate) === 0 ? 1 : 0))), `, van ${dateFull(weekStart(s.planStart))} tot ${dateFull(planEnd(ws))}.${note}${runNote}${past}`),
    startNote(), later);
}

function partBody() {
  const wtLine = () => h('span', { class: 'wt-check' }, wtCheckText());
  // Komt de waarde uit intervals.icu, dan staat hij hier grijs: aanpassen doe je daar.
  const icuFtp = ftpFromAthlete(data.athlete);
  const wt = weightNow();
  const icuWt = wt && !wt.own && !wt.old ? wt : null;
  const fromIcu = (v, unit) => h('input', { type: 'text', value: `${num(v, unit === 'kg' ? 1 : 0)} ${unit}`, disabled: true, class: 'from-icu' });
  return [
    h('div', { class: 'two' },
      icuFtp ? sField('FTP in watt', fromIcu(icuFtp, 'W'), state.demo ? 'Uit de demo.' : 'Uit intervals.icu. Pas hem daar aan.', 'ftp')
        : sField('FTP in watt', sInp('ftp', 'number', { inputmode: 'numeric', placeholder: 'Bijv. 220' }), 'Weet je hem niet, laat hem dan leeg.', 'ftp'),
      icuWt ? sField('Gewicht in kg', fromIcu(icuWt.value, 'kg'), state.demo ? 'Uit de demo.' : ['Uit intervals.icu, ', dateNice(icuWt.date), '. ', wtLine()])
        : sField('Gewicht in kg', sInp('weight', 'number', { inputmode: 'decimal', placeholder: wt?.old ? num(wt.value, 1) : 'Bijvoorbeeld 80', ...(wt?.old ? { value: '' } : {}) }),
          wt?.old ? `De app gebruikt nu ${num(wt.value, 1)} kg van ${dateNice(wt.date)}, uit intervals.icu. Weeg je opnieuw of vul hier je gewicht van nu in.` : [wt?.own && wt.date ? `Zelf ingevuld op ${dateNice(wt.date)}. ` : 'Ongeveer is goed genoeg. ', 'Een latere meting in intervals.icu gaat voor. ', wtLine()])),
    // Drempelhartslag: alleen uit intervals.icu. Daarmee rekent de app de hartslag van buitenritten en de back-up.
    lthr() ? h('div', { class: 'two' }, sField('Drempelhartslag', fromIcu(lthr(), 'slagen'), state.demo ? 'Uit de demo.' : 'Uit intervals.icu. Hiermee rekent de app je hartslag.'))
      : data.athlete && !state.demo ? h('p', { class: 'hint' }, 'Je drempelhartslag staat niet in intervals.icu. Zet hem daar bij Settings, onder fietsen, dan kloppen de hartslagen in je trainingen.') : null,
  ];
}


let midOpen = null; // het tussendoel dat openstaat om aan te passen
function partMids() {
  const s = state.settings;
  if (!Array.isArray(s.mids)) s.mids = [];
  const midField = (g, key, label, type = 'text', hint) => sField(label, h('input', {
    type, value: String(g[key] ?? ''), ...(fixedEvent(g.name, g.date, g.km) ? { disabled: true } : {}), ...(key === 'name' ? { placeholder: g.sport === 'Run' ? 'Bijvoorbeeld Singelloop Utrecht' : 'Bijvoorbeeld Limburgs Mooiste' } : {}), ...(key === 'hm' ? { min: 0, max: 12000, step: 'any', inputmode: 'numeric' } : type === 'number' ? { min: 5, max: 400, step: 'any', inputmode: 'decimal' } : {}),
    onchange: (e) => { g[key] = type === 'number' ? Number(e.target.value) : e.target.value; if (key === 'name' && g.name.trim()) delete g.draft; settingsChanged(); },
  }), hint);
  const goalSport = s.eventSport || 'Ride';
  const shown = listSport.mid || goalSport;
  // Wat je moet weten over de dag of de sport van dit tussendoel.
  const midHint = (g) => {
    const run = g.sport === 'Run'; const out = [];
    const gap = g.date && s.eventDate ? daysBetween(s.eventDate, g.date) : null;
    const place = midPlace(s, g.date); const n = Math.abs(gap); const dagen = `${n} ${n === 1 ? 'dag' : 'dagen'}`;
    if (place === 'niet') return gap > 6 ? 'Dit is meer dan 8 weken na je einddoel, dus hij telt niet mee. Maak er na je einddoel een nieuw doel van.' : 'Dit is in dezelfde week als je einddoel, dus hij telt niet mee in het plan.';
    if (run && midSoon(Number(g.km), g.date)) out.push('Dit is te vroeg voor jou: je begint net met lopen en je kans op een blessure is dan groot. Kies liever een kortere afstand, of een loop later in het jaar.');
    if (place === 'na') out.push(`Dit is ${dagen} na je einddoel. Je plan loopt door tot die dag: de week na je einddoel is herstel, met alleen korte, rustige trainingen.${run && goalSport === 'Ride' ? ' Vooraf komen er twee rustige loopjes per week in, van hooguit een uur. Je zware fietstrainingen blijven staan.' : ''}${n < 14 ? ' Je bent dan nog niet hersteld: neem een korte afstand en rijd of loop hem rustig.' : ''}`);
    else if (gap != null && gap > -14) out.push(`Dit is ${dagen} voor je einddoel. Doe hem rustig aan, anders sta je vermoeid aan de start.`);
    else if (run && goalSport === 'Ride') out.push(`In de weken ervoor komt er een langere loop in je week, en een rustige loop als je dagen dat toelaten.${crossTop(g)} Je houdt dan één zware fietstraining over.`);
    else if (!run && goalSport === 'Run') out.push('In de 6 weken ervoor wordt één rustige rit per week langer, als je tijd dat toelaat. Lopen blijft voorgaan.');
    if (g.date && Number(g.km) > 0 && place !== 'na' && !(gap > -14)) out.push(Number(g.km) <= (run ? 15 : 100) ? (dow(g.date) >= 4 ? `${run ? 'De loop' : 'De tocht'} komt dat weekend in de plaats van je lange ${goalSport === 'Run' ? 'duurloop' : 'rit'}.` : 'De rest van die week traint je gewoon door.') : 'Die week is licht, zodat je fris start.');
    if (!plusWeeks().length && !s.noExtra && !s.longFit && !(run && goalSport === 'Ride') && season({ ...s, mids: s.mids.filter((x) => x !== g) }).some((w) => w.plus)) out.push('De extra minuten in je laatste maanden vervallen, want deze dag telt als lange training.');
    if (run && goalSport === 'Ride' && g.km > 30) out.push('Voor een hele marathon loop je zo te weinig: de langste loop is hooguit 2 uur. Kies de marathon liever als einddoel.');
    return out.join(' ') || null;
  };
  const byDate = (a, b) => ((a.date || '9') < (b.date || '9') ? -1 : 1);
  const sorted = [...s.mids].sort(byDate);
  // Je tussendoelen als haltes op weg naar je einddoel: datum links, kilometers rechts.
  const main = hasGoal() ? { name: mainGoal().short, date: s.eventDate, km: mainGoal().km, sport: s.eventSport } : null;
  const route = [...sorted, main].filter(Boolean).sort(byDate);
  const when = (d) => {
    const n = daysBetween(today(), d);
    return n < 0 ? 'geweest' : n === 0 ? 'vandaag' : n < 14 ? `over ${n} ${n === 1 ? 'dag' : 'dagen'}` : `over ${Math.round(n / 7)} weken`;
  };
  const stop = (g, ...more) => {
    const [day, month] = g.date ? dateNice(g.date).split(' ') : ['?', ''];
    const head = [
      h('span', { class: 'mid-date' }, h('b', {}, day), h('small', {}, month.slice(0, 3))),
      h('span', { class: 'mid-main' },
        h('span', { class: 'mid-name' }, g.name || 'Naam invullen'),
        h('span', { class: 'mid-meta' }, [g === main ? 'Einddoel' : g.sport === 'Run' ? 'Hardlopen' : 'Fietsen', g.date ? when(g.date) : null, g.draft ? 'telt mee zodra je een naam invult' : null].filter(Boolean).join(', '))),
      g.km ? h('span', { class: 'mid-km' }, h('b', {}, kmText(g.km)), h('small', {}, 'km')) : null];
    const open = midOpen === g;
    return h('li', { class: `mid-item${g === main ? ' main' : ''}${open ? ' open' : ''}` },
      g === main ? h('div', { class: 'mid-top' }, head)
        : h('button', { class: 'mid-top', 'aria-expanded': String(open), onclick: () => { midOpen = open ? null : g; render(); } }, head, chevron('M6 9l6 6 6-6')),
      ...more);
  };
  return [
    sorted.length ? null : h('p', { class: 'hint' }, 'Nog geen tussendoel. Kies er hieronder een, of voeg er zelf een toe.'),
    route.length > 1 || sorted.length ? h('ol', { class: 'mids' }, route.map((g) => (g === main ? stop(g) : stop(g,
      midHint(g) && !otherPlan() ? h('p', { class: `hint${g.sport === 'Run' && midSoon(Number(g.km), g.date) ? ' warn-t' : ''}` }, midHint(g)) : null,
      midOpen === g ? h('div', { class: 'mid-edit' },
      midField(g, 'name', 'Naam'),
      h('div', { class: 'two' },
        midField(g, 'date', 'Datum', 'date'),
        midField(g, 'km', 'Afstand in km', 'number', !g.km ? '' : g.sport === 'Run' ? '' : `ongeveer ${fmtHours(Math.round(((g.km / 25) * 60) / 15) * 15)}`)),
      goalSport === 'Ride' && g.sport !== 'Run' && !otherPlan() && !(fixedEvent(g.name, g.date, g.km) && knownHm(g.name, g.km)) ? midField(g, 'hm', 'Hoogtemeters', 'number', 'Dan lijkt je zware training in de 6 weken ervoor op deze tocht. Leeg mag.') : null,
      h('button', { class: 'linkbtn mid-del', onclick: () => {
        askSheet(`${g.name || 'Dit tussendoel'} weghalen?`, 'Je schema past zich meteen aan.', 'Weghalen', () => { s.mids = s.mids.filter((x) => x !== g); settingsChanged(); }, 'Niets veranderen', true);
      } }, 'Weghalen')) : null)))) : null,
    sportSeg('Tussendoel toevoegen', shown, (v) => { listSport.mid = v; pickOpen.mid = -1; render(); }),
    sField(shown === 'Run' ? 'Kies een bekende loop' : 'Kies een bekende tocht', eventPicker('mid', (ev, r) => {
      s.mids.push({ name: ev.name, date: ev.date, km: r.km, ...(r.hm ? { hm: r.hm } : {}), ...(ev.sport ? { sport: ev.sport } : {}) });
      settingsChanged();
      if (!(ev.sport === 'Run' && midSoon(r.km, ev.date))) toast(`${ev.name} toegevoegd`); // de waarschuwing staat bij het tussendoel zelf
    }, (x) => (x.name === s.eventName || x.date <= today() || (x.sport || 'Ride') !== shown ? false : x.sport === 'Run' && x.routes.every((r) => midSoon(r.km, x.date)) ? 'te vroeg voor jou' : x.sport === 'Run' && x.routes.every((r) => midShortRun(r.km, x.date)) ? 'weinig tijd om op te bouwen'
      : { voor: true, na: wiz ? false : 'na je einddoel', niet: false }[midPlace(s, x.date)]), null, shown)),
    h('button', { class: 'btn mid-add', onclick: () => {
      const last = sorted[sorted.length - 1];
      midOpen = { draft: true, name: '', date: addDays(weekStart(last?.date ? addDays(last.date, 42) : addDays(today(), 56)), 6), // een zondag: dan zijn de meeste tochten
        km: shown === 'Run' ? 21.1 : 150, ...(shown === 'Run' ? { sport: 'Run' } : {}) };
      s.mids.push(midOpen);
      settingsChanged();
      requestAnimationFrame(() => [...document.querySelectorAll('.mid-edit')].pop()?.querySelector('input')?.focus());
    } }, shown === 'Run' ? '+ Eigen loop toevoegen' : '+ Eigen tocht toevoegen'),
  ];
}

// Heb je een fietstrainer? Zonder staat elke rit buiten. Bij Instellen is niets kiezen hetzelfde als ja.
function trainerField() {
  const s = state.settings; const on = s.trainer ?? (wiz ? null : true);
  return h('div', { class: 'field' }, h('span', { id: 'tr-q' }, 'Heb je een fietstrainer?'),
    h('div', { class: 'seg3 seg2', role: 'radiogroup', 'aria-labelledby': 'tr-q' }, [[true, 'Ja'], [false, 'Nee']].map(([v, l]) => h('button', {
      class: `segb${on === v ? ' on' : ''}`, role: 'radio', 'aria-checked': on === v ? 'true' : 'false',
      onclick: () => { if (s.trainer !== v) { s.trainer = v; settingsChanged(); lastAutoSync = 0; autoSync(); } },
    }, h('span', { class: 'segl' }, l)))),
    on == null ? null : h('small', { class: 'muted' }, on
      ? 'In de winter rijd je doordeweeks binnen, en je lange rit buiten.'
      : 'Al je ritten staan buiten, ook in de winter.'));
}

// Hoe lang houd je het binnen vol? Zolang je niets kiest, is dat anderhalf uur.
// Ritten die je al naar binnen haalde, gaan mee met een nieuwe grens.
function trimInside(max) {
  for (const [d, ov] of Object.entries(state.overrides)) {
    if (d < today() || !ov?.ride?.indoor || !ov.ride.out || isSwapped(ov.ride)) continue;
    ov.ride = { ...ov.ride, min: max ? Math.min(max, ov.ride.out) : ov.ride.wasLong ? ov.ride.min : ov.ride.out };
    if (ov.why) ov.why = `${make(ov.ride).name}: binnen, ${fmtHours(make(ov.ride).minutes)}`;
  }
}
function indoorField() {
  const s = state.settings; const now = indoorLimit(s);
  return h('div', { class: 'field' }, h('span', { id: 'in-q' }, 'Hoe lang wil je hooguit binnen fietsen?'),
    h('div', { class: 'seg3 seg4', role: 'radiogroup', 'aria-labelledby': 'in-q' }, [[60, '1 uur'], [90, '1,5 uur'], [120, '2 uur'], [0, 'Geen grens']].map(([v, l]) => h('button', {
      type: 'button', class: `segb${now === v ? ' on' : ''}`, role: 'radio', 'aria-checked': now === v ? 'true' : 'false',
      onclick: () => { if (now !== v) { s.indoorMax = v; trimInside(v); settingsChanged(); lastAutoSync = 0; autoSync(); } },
    }, h('span', { class: 'segl' }, l)))),
    h('small', { class: 'muted' }, now ? 'Geen binnenrit duurt langer. Alleen een test houdt zijn eigen duur.' : 'Een rit die je naar binnen haalt, blijft even lang.'));
}

// Meet je fiets vermogen? Dan kunnen intervallen buiten op watt, en zonder trainer ook de FTP-test.
function powerField() {
  const s = state.settings; const on = wiz && s.powerOpen ? null : !!s.outdoorPower;
  return h('div', { class: 'field' }, h('span', { id: 'pm-q' }, 'Heeft je fiets een vermogensmeter?'),
    h('div', { class: 'seg3 seg2', role: 'radiogroup', 'aria-labelledby': 'pm-q' }, [[true, 'Ja'], [false, 'Nee']].map(([v, l]) => h('button', {
      class: `segb${on === v ? ' on' : ''}`, role: 'radio', 'aria-checked': on === v ? 'true' : 'false',
      onclick: () => { if (on !== v) { s.outdoorPower = v; s.powerOpen = false; settingsChanged(); lastAutoSync = 0; autoSync(); } },
    }, h('span', { class: 'segl' }, l)))),
    on == null ? null : h('small', { class: 'muted' }, wiz && s.trainer == null ? (on ? 'Dan kun je ook buiten op watt rijden.' : 'Buiten rijd je dan op hartslag en gevoel.') : on
      ? (inside() ? 'Intervallen kunnen ook buiten, op watt.' : 'Intervallen rijd je buiten op watt, en de FTP-test ook.')
      : inside() ? 'Intervallen rijd je binnen, op de watts van je trainer. Buiten rijd je op hartslag.' : 'Intervallen rijd je op hartslag en gevoel. Een test op vermogen krijg je dan niet.'));
}

function partTrainer() {
  const s = state.settings;
  const appSeg = h('div', { class: 'seg3 seg4', role: 'radiogroup', 'aria-label': 'Trainerapp' }, [['mywhoosh', 'MyWhoosh'], ['zwift', 'Zwift'], ['rouvy', 'ROUVY'], ['geen', 'Geen']].map(([k, l]) => h('button', {
    class: `segb${s.trainerApp === k ? ' on' : ''}`, role: 'radio', 'aria-checked': s.trainerApp === k ? 'true' : 'false',
    onclick: () => { if (s.trainerApp !== k) { s.trainerApp = k; settingsChanged(); lastAutoSync = 0; autoSync(); } },
  }, h('span', { class: 'segl' }, l))));
  const foot = runOnly() && !wiz;
  return [
    wiz || foot ? null : trainerField(),
    wiz || foot || !inside() ? null : indoorField(),
    foot || !inside() ? null : h('div', { class: 'field' }, h('span', {}, 'Trainerapp'), appSeg,
      h('small', { class: 'muted' }, !hasLink() && !state.demo && s.trainerApp !== 'geen' ? `Koppel je intervals.icu, dan zet Bergop je trainingen klaar voor ${TRAINER_APPS[s.trainerApp]}.` : s.trainerApp === 'mywhoosh'
        ? 'Zet in intervals.icu het versturen naar MyWhoosh aan. Je trainingen van de komende 7 dagen staan dan klaar.'
        : s.trainerApp === 'zwift'
          ? 'Koppel Zwift in intervals.icu. In Zwift staan je trainingen bij Workouts, Custom. Vul in Zwift dezelfde FTP in als hier.'
        : s.trainerApp === 'rouvy'
          ? 'Geef ROUVY in intervals.icu toegang tot je kalender. ROUVY haalt de training van vandaag op als je de ROUVY-app opent. Je vindt hem bij Workouts, in de tegel van intervals.icu.'
          : `De trainingen staan alleen in je intervals.icu-kalender en op je ${headName()}.`)),
    !foot && inside() && s.trainerApp !== 'rouvy' ? h('div', { class: 'field' },
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!s.rouvyToo, onchange: (e) => { s.rouvyToo = e.target.checked; settingsChanged(); } }), ' Af en toe een rit ruilen voor ROUVY'),
      s.rouvyToo ? h('small', { class: 'muted' }, `Bij je ritten staat nu de knop "Ruil voor ROUVY". ${s.trainerApp === 'geen' ? 'Verder verandert er niets.' : `Al je andere trainingen blijven naar ${TRAINER_APPS[s.trainerApp]} gaan.`} Geef je ROUVY in intervals.icu toegang tot je kalender, dan staat je binnenrit daar op de dag zelf ook bij Workouts.`) : null) : null,
    wiz || foot ? null : powerField(),
  ];
}
// Je horloge of fietscomputer, en of je trainingen vanzelf in je kalender komen.
function partWatch() {
  const s = state.settings; const ls = state.lastSync; const foot = runOnly() && !wiz; const watch = runGoal() && !wiz;
  return [
    watch ? h('p', {}, hasLink() || state.demo ? 'Zet in intervals.icu bij Garmin of Wahoo het versturen van geplande trainingen aan. Je trainingen staan dan op je horloge.' : 'Koppel eerst intervals.icu, dan komen je trainingen op je horloge.') : null,
    watch && !hasLink() && !state.demo ? h('button', { type: 'button', class: 'btn', onclick: openLink }, 'Koppel intervals.icu') : null,
    foot ? null : headField(),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.autoSync !== false, onchange: (e) => { s.autoSync = e.target.checked; settingsChanged(); } }), ' Zet mijn trainingen vanzelf klaar'),
    h('p', { class: 'hint' }, 'Ze komen in je kalender van intervals.icu. Die stuurt ze door naar je Garmin, Wahoo of trainer-app, als je die daar koppelde.'),
    ls ? h('p', { class: `hint${ls.error ? ' bad' : ''}` }, ls.error
      ? `Bijwerken lukte niet op ${new Date(ls.at).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' })}: ${ls.error}`
      : `Bijgewerkt op ${new Date(ls.at).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' })}.`) : null,
  ];
}

// Gym is extra: hoeveel er per week boven op je uren komt, uit een gewone week van je schema.
function gymExtra(step = false) {
  if (otherPlan() || state.settings.gymMode === 'none' || !hasGoal()) return null;
  const plain = weeks().filter((x) => !x.recovery && !x.mid && !x.after && !x.kids && x.phase !== 'race'); const w = plain.find((x) => x.end >= today()) || plain[0] || weeks()[0]; if (!w) return null; // een gewone week vanaf nu, dan klopt het met wat je in Week ziet
  const list = weekPlan(w).days.flatMap((d) => materialize(d)).filter((x) => x.slot === 'gym'); const min = list.reduce((n, x) => n + x.minutes, 0);
  if (step === true) return min ? h('div', { class: 'facts gym-facts' }, fact(list.every((x) => x.kind === 'mat') ? 'Matoefeningen' : 'Kracht', `+ ${fmtHours(min)} per week`, 'Komt boven op de tijd die je net koos.')) : null;
  if (!step) return min ? fact(list.every((x) => x.kind === 'mat') ? 'Matoefeningen' : 'Kracht', `+ ${fmtHours(min)} per week`, step === '' ? 'Komt boven op je uren bij Week en tijd.' : 'Komt boven op deze uren.') : null;
}
// Hoe lang wordt je lange rit echt, als hij langer mag dan de tijd van die dag? Uit je eigen schema gerekend.
let longMemo = {};
function longWhen(most) {
  const s = { ...state.settings, longFit: false, holidays: state.settings.holidays ?? true }; const key = JSON.stringify([s, most]);
  if (longMemo.key !== key) {
    const all = hasGoal() ? season(s).filter((w) => w.phase !== 'race' && w.end >= today()).map((w) => Math.max(0, ...generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.spec.fn === (runGoal() ? 'runlong' : 'long')).map((x) => make(x.spec).minutes))) : [];
    longMemo = { key, top: Math.max(0, ...all), weeks: all.filter((m) => m > most).length };
  }
  return longMemo;
}
function longWords(most) {
  const { top, weeks: n } = longWhen(most); const fit = state.settings.longFit; const weken = n === 1 ? 'één week' : `${n} weken`;
  const run = runGoal(); const now = fit && (run ? longest(longList()) : reach({ ...state.settings, holidays: state.settings.holidays ?? true }, today())?.best);
  return fit ? `${now ? `Nu wordt je langste ${run ? 'loop' : 'rit'} ${fmtHours(now)}` : 'Nu blijft hij binnen die tijd'}. Vink je dit aan, dan wordt hij in ${weken} langer, tot ${fmtHours(top)}.`
    : `In ${weken} duurt hij langer dan ${fmtHours(most)}, tot ${fmtHours(top)}.`;
}
// Je dagen: tik ze aan, dan staat er meteen een tijd die je zelf aanpast. Bergop telt de uren op.
// De dag van je lange rit of loop: in het weekend de langste dag, bij gelijke tijd de laatste.
const longDayOf = (free) => (free[5] || free[6] ? (free[5] > free[6] ? 5 : 6) : free.lastIndexOf(Math.max(...free)));
let dayWas = {}; // tijd van een dag die je uitzette, voor als je hem weer aanzet
const busyMin = (i, m) => Math.min(m, i < 5 ? 75 : 360, Math.max(30, Math.round((m * (i < 5 ? 0.7 : 0.55)) / 15) * 15)); // in een drukke week
// Wat je schema in een gewone week met je dagen doet: hoe vaak je hooguit traint, en of een dag meestal meedoet.
function weekUse() {
  const list = hasGoal() ? weeks().filter((w) => !w.recovery && !w.mid && !w.after && !w.kids && w.phase !== 'race').map((w) => weekPlan(w).days).filter((x) => !x.some((d) => d.free)).map((x) => x.map((d) => d.sessions.some((y) => y.slot === 'ride'))) : [];
  return { most: Math.max(0, ...list.map((x) => x.filter(Boolean).length)), often: (i) => list.filter((x) => x[i]).length > list.length / 2 };
}
// Dagen aantikken: overal hetzelfde vakje.
const dayChips = (label, on, pick) => h('div', { class: 'daychips', role: 'group', 'aria-label': label }, dayNames.map((dn, i) => h('button', {
  type: 'button', class: `daychip${on.includes(i) ? ' on' : ''}`, 'aria-pressed': String(on.includes(i)), 'aria-label': dayLong(addDays('2027-01-04', i)),
  onclick: () => { pick(on.includes(i) ? on.filter((x) => x !== i) : [...on, i].sort()); settingsChanged(); },
}, h('span', { class: 'dc-d' }, dn))));
// Je weekend is één vak: zaterdag of zondag, of beide dagen. Tik je de gekozen nog eens aan, dan valt je weekend weg.
const WEEKEND = [['one', 'Zaterdag of zondag'], ['both', 'Beide dagen']];
const weekendOf = (list) => (list[5] && list[6] ? 'both' : list[5] || list[6] ? 'one' : null);
const weekendChips = (cur, pick, any) => h('div', { class: 'daychips we-chips' }, [...WEEKEND, [null, 'Geen']].map(([k, l]) => { const on = k ? cur === k : any && !cur;
  return h('button', { type: 'button', class: `daychip${on ? ' on' : ''}`, 'aria-pressed': String(!!on), 'aria-label': k === 'both' ? 'Beide dagen, zaterdag en zondag' : k ? l : 'Geen weekend', onclick: () => { if (k || cur) pick(cur === k ? null : k); } }, h('span', { class: 'dc-d' }, l)); }));
const DAY_TIMES = [30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 210, 240, 270, 300, 330, 360];
const timeFields = (list, put, more = '') => h('div', { class: 'day-times' }, list.map((m, i) => { if (!m) return null;
  const day = i > 4 && weekendOf(list) === 'one' ? 'zaterdag of zondag' : dayLong(addDays('2027-01-04', i));
  return h('label', {}, h('span', {}, cap(day)), h('select', { 'aria-label': `Tijd op ${day}${more}`, onchange: (e) => put(i, Number(e.target.value)) },
    [...new Set([...DAY_TIMES, m])].sort((a, b) => a - b).map((x) => h('option', { value: x, selected: x === m }, fmtHours(x)))));
}));
function dayField() {
  const s = state.settings; const run = runGoal(); const none = Array(7).fill(0); const full = (i) => dayLong(addDays('2027-01-04', i));
  const now = s.avail.free.map((m) => Number(m) || 0); const free = s.daysOpen ? none : now.map((m, i) => m || (i > 4 && now[11 - i] ? 0 : Number(s.spare?.[i])) || 0); // alle dagen dat je kunt; naast je weekenddag telt de andere niet als reserve
  const on = free.map((m, i) => (m ? i : -1)).filter((i) => i >= 0); const used = s.daysOpen ? [] : on.filter((i) => now[i]);
  // can: tijd per dag dat je kunt. per: hoe vaak je wilt trainen.
  const set = (can, per) => {
    const all = can.filter(Boolean).length; s.perWeek = per && per < all ? per : null; s.daysOpen = !all; 
    if (!all) { s.avail = structuredClone(DEFAULT_SETTINGS.avail); s.spare = null; s.busyOwn = false; settingsChanged(); return; }
    const pick = pickDays(can, s.perWeek, !!can[5] && !!can[6]); const old = s.avail.kids.map((x) => Number(x) || 0);
    const kids = s.busyOwn ? s.avail.kids : can.map((m, i) => (!pick.includes(i) ? 0 : !used.includes(i) || old[i] === busyMin(i, now[i]) ? busyMin(i, m) : Math.min(old[i], m)));
    s.avail = { free: can.map((m, i) => (pick.includes(i) ? m : 0)), kids }; s.spare = s.perWeek ? can.map((m, i) => (pick.includes(i) ? 0 : m)) : null; settingsChanged();
  };
  const put = (i, m) => {
    if (!m && on.length === 1 && !state.setup) { toast('Eén dag heb je minstens nodig', true); return; }
    if (!m) dayWas[i] = free[i]; set(free.map((x, d) => (d === i ? m : x)), s.perWeek ? used.length : null);
  };
  // Doordeweeks een uur. In het weekend twee uur, of drie als je al langere ritten rijdt, en anderhalf voor een loper of een tweede weekenddag.
  const idea = (i) => dayWas[i] || (i < 5 ? 60 : run || free[11 - i] ? 90 : (s.rideNow || fitAt(s, {})?.rideBest || 0) >= 180 ? 180 : 120);
  const wk = weekendOf(free); const wd = on.filter((i) => i < 5); const wdUsed = used.filter((i) => i < 5).length;
  const weekend = (to) => {
    const next = [...free]; const per = s.perWeek; const keep = longDayOf(free);
    if (!to) {
      if (on.every((i) => i > 4) && !state.setup) { toast('Eén dag heb je minstens nodig', true); return; }
      for (const i of [5, 6]) { if (free[i]) dayWas[i] = free[i]; next[i] = 0; }
      set(next, per ? used.filter((i) => i < 5).length : null);
    } else if (to === 'both') {
      if (wk) next[11 - keep] = Math.min(idea(11 - keep), free[keep]); else { next[6] = idea(6); next[5] = Math.min(dayWas[5] || 90, next[6]); }
      set(next, per ? per + (wk ? 1 : 2) : null); // je weekend komt er altijd bij
    } else if (wk) { dayWas[11 - keep] = free[11 - keep]; next[11 - keep] = 0; set(next, per ? per - 1 : null); }
    else { next[6] = idea(6); set(next, per ? per + 1 : null); }
  };
  // Staat je lange rit liever altijd op de andere weekenddag? Dan verhuist je tijd mee.
  const flip = () => { for (const list of [s.avail.free, s.busyOwn ? null : s.avail.kids, s.spare]) if (list) [list[5], list[6]] = [list[6], list[5]]; settingsChanged(); };
  const plan = free.map((m, i) => (used.includes(i) ? m : 0)); const [sa, so] = plan.slice(5); const what = run ? 'duurloop' : 'rit'; const long = longDayOf(plan);
  const use = on.length ? weekUse() : null; const most = use?.most && used.length > use.most ? used.filter(use.often) : []; const real = most.length ? most : used;
  const rest = real.length > 1 && real.every((d, i) => (real[(i + 1) % real.length] - d + 7) % 7 !== 1);
  const spareSat = sa && so && !use?.often(11 - long);
  const long1 = !on.length ? 0 : longWhen(plan[long]).weeks; const names = (list) => { const x = list.map(full); return x.length > 1 ? `${x.slice(0, -1).join(', ')} en ${x.at(-1)}` : x[0]; };
  return h('div', { class: 'field day-pick', role: 'group', 'aria-labelledby': 'days-q' }, h('span', { id: 'days-q' }, 'Op welke dagen kun je trainen?'),
    h('div', { class: 'day-group' }, h('small', { class: 'muted' }, 'Doordeweeks'), h('div', { class: 'daychips' }, [0, 1, 2, 3, 4].map((i) => h('button', { type: 'button', class: `daychip${free[i] ? ' on' : ''}${free[i] && !used.includes(i) ? ' spare' : ''}`, 'aria-pressed': String(!!free[i]), 'aria-label': `${full(i)}${free[i] && !used.includes(i) ? ', reserve' : ''}`, onclick: () => put(i, free[i] ? 0 : idea(i)) },
      h('span', { class: 'dc-d' }, dayNames[i]))))),
    h('div', { class: 'day-group' }, h('small', { class: 'muted' }, 'Weekend'), weekendChips(wk, weekend, on.length > 0)),
    on.length ? timeFields(free, put) : null,
    // Hoe vaak gaat over doordeweeks: je weekend koos je hierboven al, en dat telt altijd mee.
    wd.length > 1 ? h('div', { class: 'field per-week' }, h('span', { id: 'per-q' }, 'Hoe vaak wil je doordeweeks trainen?'), h('div', { class: 'seg3 per-seg', role: 'radiogroup', 'aria-labelledby': 'per-q' }, wd.map((_, k) => k + 1).map((n) => h('button', {
      type: 'button', class: `segb${wdUsed === n ? ' on' : ''}`, role: 'radio', 'aria-checked': String(wdUsed === n), 'aria-label': `${n} keer doordeweeks`, onclick: () => { if (wdUsed !== n) set(free, n + on.length - wd.length); },
    }, h('span', { class: 'segl' }, `${n}x`)))), wk ? h('small', { class: 'muted' }, wk === 'both' ? (spareSat ? `Je weekend komt erbij, meestal alleen ${full(long)}.` : 'Je weekend komt erbij: zaterdag en zondag.') : 'Je weekend komt erbij: één dag.') : null) : null,
    // Alles wat uit je dagen volgt, staat in één lijst: links wat, rechts hoeveel. Meer weten kan met het knopje.
    on.length ? h('div', { class: 'facts' },
      fact('Samen', `${fmtHours(plan.reduce((a, b) => a + b, 0))} per week`, plusWeeks().length ? `Je maximum, op ${extraWeeks(plusWeeks().length)} na.` : 'Dat is je maximum.',
        [used.length < on.length ? `Je traint ${most.length ? 'meestal ' : ''}op ${names(real)}${rest ? ', zo zit er rust tussen' : ''}. ${cap(names(on.filter((i) => !real.includes(i))))} ${on.length - real.length > 1 ? 'zijn' : 'is'} reserve.` : null,
          use?.most && used.length > use.most ? (run ? `Bergop plant hooguit ${use.most} lopen per week, want je benen hebben rust nodig.${(s.bikeMode || 'auto') === 'none' ? ' Wil je vaker trainen? Zet er dan hieronder fietsen bij.' : ''}` : `Je schema gebruikt hooguit ${use.most} van deze dagen per week.`) : null]),
      fact(`Lange ${what}`, full(long), null,
        [`Je lange ${what} komt op ${full(long)}${sa && so && sa !== so ? ', want daar heb je de meeste tijd' : ''}.${sa && so ? ` ${use?.often(11 - long) ? `Op ${full(11 - long)} komt meestal een kortere training.` : wd.length > 1 ? '' : `${cap(full(11 - long))} blijft meestal vrij.`}` : ''}`,
          wk === 'one' ? h('button', { type: 'button', class: 'linkbtn', onclick: flip }, `Altijd op ${full(11 - long)}`) : null]),
      long1 ? h('div', { class: 'fact' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !s.longFit, onchange: (e) => { s.longFit = !e.target.checked; settingsChanged(); } }), h('span', {}, `Mag langer duren dan ${fmtHours(plan[long])}`, h('small', {}, `${s.longFit ? 'Dan wordt' : 'Zo wordt'} je langste ${what} ${fmtHours(longWhen(plan[long]).top)}.`)))) : null,
      plusHint(), gymExtra())
      : h('small', { class: 'muted' }, 'Tik je dagen aan. Je krijgt per dag een voorstel voor de tijd, en die pas je zelf aan.'));
}

// Bij een loopdoel: hoeveel je nu loopt. Wie net begint krijgt eerst alleen rustige lopen, zonder test.
const RUN_LEVELS = [
  ['new', 'Nog niet, of nauwelijks', 'Je begint met lopen en wandelen om en om.', 'Je begint net met lopen'],
  ['some', 'Af en toe', 'Een halfuur lukt. Je begint rustig, af en toe met een korte versnelling, en zonder test.', 'Je loopt af en toe'],
  ['weekly', 'Elke week', 'Past het in je dagen, dan begin je met een test van 45 minuten. Zo weet je bij welke hartslag je traint.', 'Je loopt elke week'],
];
// Wat je activiteiten al zeggen: dan hoef je het niet zelf te weten.
function ranLine() {
  const r = state.settings.ran; const b = state.settings.rode;
  if (!runGoal()) return b?.real >= 40 ? `Je verste rit: ${farText(b, 0)}.` : '';
  return r?.real >= 10 ? `Je langste loop: ${farText(r, 1)}.` : '';
}
// "152 km, op 17 apr", met het jaar erbij als het niet dit jaar was.
const farText = (r, dec) => `${num(r.real, dec)} km, op ${dateNice(r.date)}${r.date.slice(0, 4) === today().slice(0, 4) ? '' : ` ${r.date.slice(0, 4)}`}`;
// Hoe zwaar een oudere loop of rit telt.
const farWeight = (r) => { const w = r.real ? r.km / r.real : 1; return w > 0.9 ? '' : ` Dat is langer dan ${w > 0.6 ? 'een jaar' : 'twee jaar'} geleden en telt voor ${w > 0.6 ? 'driekwart' : 'de helft'}.`; };
function runBaseField() {
  // Je gegevens vullen het antwoord in; daarna kun je het zelf veranderen. Zonder gegevens vul je het zelf in.
  const s = state.settings; const own = !!s.runOwn; const v = fitAt(s, {})?.runWeek || 0;
  const found = !v ? null : v < 60 ? 'some' : 'weekly'; const cur = (own || !found ? s.runBase : found) || (state.setup ? null : 'weekly');
  return h('div', { class: 'field' }, h('span', { id: 'base-q' }, 'Hoeveel loop je nu?'),
    h('div', { class: 'whos', role: 'radiogroup', 'aria-labelledby': 'base-q' }, RUN_LEVELS.map(([k, t, x]) => h('button', {
      type: 'button', class: `who${cur === k ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === k ? 'true' : 'false',
      onclick: () => { if (cur !== k) { s.runBase = k; s.runOwn = !!found && k !== found; settingsChanged();
        if (tooSoon()) document.querySelector('#wizard .reach')?.scrollIntoView({ block: 'center' }); } }, // de waarschuwing staat onder het beeld
    }, h('b', { class: 'who-t' }, t), !wiz && s.planStart < today() ? null : h('span', { class: 'who-s' }, x)))),
    found ? h('p', { class: 'hint' }, own ? `Zelf gekozen. Volgens je gegevens loop je zo'n ${fmtHours(r5(v))} per week.` : `Ingevuld op basis van je gegevens: zo'n ${fmtHours(r5(v))} per week. Klopt het niet, kies dan zelf.`) : null,
    cur === 'new' ? null : runKmField(),
    soonNote());
}
// Je langste loop: Bergop vult hem in uit je activiteiten, en je kunt hem zelf veranderen.
const ranSpan = () => (!state.settings.ranNow && state.settings.ran?.real ? '3 jaar' : '6 weken'); // een lopend plan van voor deze vraag rekent met 3 jaar
const runKmField = () => kmField({ q: `Je langste loop van de laatste ${ranSpan()}?`, key: 'runKm', got: state.settings.ranNow || state.settings.ran, kms: RUN_KMS, step: kmStep, dec: 1, unit: true, none: 'Je lange duurloop begint daar.', does: 'loopt' });
const rideKmField = () => kmField({ q: 'Je verste rit van de laatste 3 jaar, in km?', key: 'rideKm', got: state.settings.rode, kms: RIDE_KMS, step: rideStep, dec: 0, none: 'Je lange ritten sluiten daarop aan.', does: 'rijdt' });
// Mist er een verre rit? Zeg tot waar Bergop terugkijkt, en wat je kunt doen.
function seenNote() {
  const s0 = state.settings; const got = runGoal() ? s0.ran : s0.rode; const what = runGoal() ? 'loop' : 'rit';
  if (!hasLink() || state.demo || !got?.at || (!got.from && !got.strava) || (runGoal() && s0.ranNow && !(got.strava > 3))) return null; // zes weken terug staat er altijd
  const go = h('a', { href: CONNECT_URL, target: '_blank', rel: 'noopener' }, 'Naar intervals.icu');
  if (got.strava > 3) return h('p', { class: 'hint' }, `${got.strava} van je trainingen komen via Strava. Die mag Bergop niet lezen, dus een verre ${what} kan ontbreken. Haal ze op via je horloge of fietscomputer, of kies je verste ${what} zelf. `, go);
  if (got.from > addDays(today(), -700)) return h('p', { class: 'hint' }, `Bergop ziet je trainingen vanaf ${dateNice(got.from)} ${got.from.slice(0, 4)}. Deed je eerder een verdere ${what}? Kies hem zelf, of haal je oude trainingen op met "Download oude gegevens". `, go);
  return null;
}
function kmField({ q, key, got, kms, step, dec, unit, none, does }) {
  const s = state.settings; const found = step(got?.real); const cur = s[key] || found;
  return h('div', { class: 'run-km' }, h('span', { id: 'km-q' }, q),
    h('div', { class: 'seg3 seg5', role: 'radiogroup', 'aria-labelledby': 'km-q' }, kms.map((k) => h('button', {
      type: 'button', class: `segb${cur === k ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === k ? 'true' : 'false',
      onclick: () => { if (cur !== k) { s[key] = k === found ? null : k; settingsChanged(); } },
    }, h('span', { class: 'segl' }, unit ? `${k} km` : `${k}`)))),
    h('p', { class: 'hint' }, found ? `${s[key] ? 'Zelf gekozen. Volgens je gegevens' : 'Ingevuld op basis van je gegevens'}: ${farText(got, dec)}.${s[key] ? '' : `${got?.real > found ? ` Daarom staat ${found} aan: dat haal je zeker.` : ''}${farWeight(got)} Klopt het niet, kies dan zelf.`}`
      : `Kies wat je zeker haalde. Weet je het niet, sla deze dan over. ${hasLink() ? none : `Koppel je straks je ${does === 'loopt' ? 'horloge' : 'horloge of fietscomputer'}, dan kijkt Bergop zelf wat je al ${does}.`}`), seenNote());
}
// Je niveau op de fiets, op dezelfde manier: ingevuld uit je weekvolume en regelmaat, en zelf aan te passen.
const RIDE_LEVELS = [
  ['starter', 'Beginner', 'Minder dan 2 uur per week. Je lange rit begint bij hooguit anderhalf uur, met één zwaardere training per week.'],
  ['regular', 'Regelmatig', 'Zo\'n 2 tot 6 uur per week. Je lange ritten groeien rustig naar je doel.'],
  ['strong', 'Ervaren', 'Vanaf 6 uur, bijna elke week. Je lange ritten beginnen een halfuur langer.'],
];
// Hetzelfde voor een schema dat stap voor stap opbouwt: daar bepaalt je langste rit van nu waar je begint.
const RIDE_NOW = {
  starter: ['Tot 2 uur', 'Je begint rustig. Daarna één zwaardere training per week, later twee.'],
  regular: ['2 tot 6 uur', 'Je begint met een paar stevige trainingen, en de rest rustig.'],
  strong: ['Meer dan 6 uur', 'Fiets je ook bijna elke week, dan beginnen je intervallen een stap zwaarder.'],
};
function rideBaseField() {
  const s = state.settings; const f = fitAt(s, {}); const v = (s.grow ? f?.sport : f?.rideWeek) || 0;
  const found = v ? rideTier({ ...s, rideOwn: false }, {}) : null; const cur = rideTier(s, {}) || (state.setup ? null : 'regular'); const own = !!found && s.rideOwn;
  return h('div', { class: 'field' }, h('span', { id: 'ride-q' }, s.grow ? 'Hoeveel uur sport je nu per week?' : 'Hoeveel fiets je nu?'), s.grow ? h('p', { class: 'hint q-hint' }, 'Alles telt mee: fietsen, lopen, gym of een andere sport.') : null,
    h('div', { class: 'whos', role: 'radiogroup', 'aria-labelledby': 'ride-q' }, RIDE_LEVELS.map(([k, t, x]) => h('button', {
      type: 'button', class: `who${cur === k ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === k ? 'true' : 'false',
      onclick: () => { if (cur !== k) { s.rideBase = k; s.rideOwn = !!found && k !== found; settingsChanged(); } },
    }, h('b', { class: 'who-t' }, s.grow ? RIDE_NOW[k][0] : t), (wiz ? cur !== k : s.planStart < today()) && s.grow ? null : h('span', { class: 'who-s' }, s.grow ? RIDE_NOW[k][1] : x)))), // in de wizard: uitleg bij wat je koos
    found ? h('p', { class: 'hint' }, own ? `Zelf gekozen. Volgens je gegevens ${s.grow ? 'sport' : 'fiets'} je zo'n ${fmtHours(r5(v))} per week.`
      : `Ingevuld op basis van je gegevens: zo'n ${fmtHours(r5(v))} per week, in ${f.rideSteady || 0} van de laatste 8 weken minstens twee ritten. Klopt het niet, kies dan zelf.`) : null,
    s.grow ? nowField() : null, wiz && !s.rideKm && !s.rode?.real ? null : rideKmField()); // in de wizard staat hij onder 'Meer vertellen'
}
// Je langste rit van de laatste zes weken: daar begint je lange rit. Uit je ritten, of zelf gekozen.
const NOW_MINS = [[45, 'Tot 1'], [75, '1 tot 2'], [135, '2 tot 3'], [195, '3 tot 4'], [240, '4+']];
const nowStep = (m) => (m > 0 ? NOW_MINS[m < 60 ? 0 : m < 120 ? 1 : m < 180 ? 2 : m < 235 ? 3 : 4][0] : null);
function nowField() {
  const s = state.settings; const real = fitAt(s, {})?.rideBest || 0; const found = nowStep(real); const cur = s.rideNow || found;
  return h('div', { class: 'run-km' }, h('span', { id: 'now-q' }, 'Je langste rit van de laatste 6 weken, in uren?'),
    h('div', { class: 'seg3 seg5', role: 'radiogroup', 'aria-labelledby': 'now-q' }, NOW_MINS.map(([m, l]) => h('button', {
      type: 'button', class: `segb${cur === m ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === m ? 'true' : 'false',
      onclick: () => { if (cur !== m) { s.rideNow = m === found ? null : m; settingsChanged(); } },
    }, h('span', { class: 'segl' }, l)))),
    h('p', { class: 'hint' }, found ? (s.rideNow ? `Zelf gekozen. In je ritten staat ${fmtHours(real)}.` : `Uit je ritten: ${fmtHours(real)}.`) : wiz ? 'Reed je niet, kies dan het eerste vak.' : 'Je lange ritten beginnen niet langer dan dit, en passen in de tijd die je opgeeft. Reed je niet, kies dan het eerste vak.'));
}
// Lag je er net een tijd uit? Dan begint je schema rustiger.
function pauseField() {
  const s = state.settings; const found = !!fitAt(s, {})?.ease?.length; const cur = s.paused ?? (found ? true : null);
  return h('div', { class: 'field' }, h('span', { id: 'pause-q' }, 'Lag je er de laatste weken uit, bijvoorbeeld door ziekte of drukte?'),
    h('div', { class: 'seg3 seg2', role: 'radiogroup', 'aria-labelledby': 'pause-q' }, [[true, 'Ja'], [false, 'Nee']].map(([v, l]) => h('button', {
      type: 'button', class: `segb${cur === v ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === v ? 'true' : 'false',
      onclick: () => { if (cur !== v) { s.paused = v; settingsChanged(); } },
    }, h('span', { class: 'segl' }, l)))),
    cur ? h('p', { class: 'hint' }, `${s.paused == null ? 'Bergop zag een pauze in je activiteiten. ' : ''}Je eerste weken zijn dan korter. Daarna bouw je weer op.`) : null);
}
// Weet Bergop genoeg uit je activiteiten om de vragen zelf te beantwoorden?
const fitKnown = () => { const f = fitAt(state.settings, {}); return hasLink() && !state.demo && !!(runGoal() ? f?.runWeek : f?.sport && f.long); };
const fitReady = () => { const s = state.settings; return fitKnown() || (runGoal() ? !!(s.runBase || fitAt(s, {})?.runWeek) : !!((s.rideBase || fitAt(s, {})?.sport) && (s.rideNow || fitAt(s, {})?.long))); };
// De stap 'Hoe fit ben je nu?': gekoppeld vult Bergop het in, met erbij waar het vandaan komt. Anders vul je het zelf in.
function partFit() {
  const s = state.settings; const run = runGoal(); const f = fitAt(s, {}) || {}; const linked = hasLink() && !state.demo;
  const km = !run && !s.rideKm && !s.rode?.real; const calm = pauseField();
  const fields = [run ? runBaseField() : rideBaseField(), run && s.runBase === 'new' ? null
    : s.paused == null && !fitAt(s, {})?.ease?.length ? h('details', { class: 'more tell-more', ontoggle: (e) => { if (e.target.open) e.target.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }, h('summary', {}, 'Meer vertellen, mag ook later'), h('div', { class: 'fine' }, km ? rideKmField() : null, calm)) : [km ? rideKmField() : null, calm]];
  const busy = linked && (data.loading || (!data.loadedAt && !data.error));
  if (!linked) {
    return [
      h('details', { class: 'more fit-link', open: !!linkMsg?.bad }, h('summary', { class: 'as-btn' }, 'Garmin of Wahoo? Laat Bergop dit invullen'),
        h('p', {}, 'Dat gaat via intervals.icu, een gratis dienst die je ritten en lopen verzamelt. Heb je daar nog geen account, dan maak je er bij het inloggen een.'),
        h('button', { type: 'button', class: 'btn', onclick: login }, 'Inloggen met intervals.icu'),
        gateUrl() ? h('p', { class: 'hint' }, 'De maker van Bergop ziet je naam, je accountnummer en je eerste en laatste bezoek. ', h('a', { href: 'privacy.html' }, 'Meer over privacy')) : null,
        linkMsg?.bad ? h('p', { class: 'link-msg bad', role: 'status' }, linkMsg.text) : null),
      fields];
  }
  if (busy) return [h('p', { class: 'muted', role: 'status' }, 'Bergop leest je ritten en lopen…')];
  const own = 'zelf ingevuld'; const from = run ? 'uit je lopen' : 'uit je ritten';
  const row = (name, val, src) => (val ? [h('dt', {}, name), h('dd', {}, h('b', {}, val), src)] : null);
  const far = run ? s.ranNow || s.ran : s.rode; const kmOwn = run ? s.runKm : s.rideKm;
  if (!fitKnown()) return [oldRides(), fields];
  return [
    h('dl', { class: 'wiz-facts fit-facts' },
      row(run ? 'Lopen per week' : 'Sporten per week, nu', fmtHours(r5(run ? f.runWeek : f.sport)), run ? from : 'alles samen, uit je activiteiten'),
      row(run ? 'Een loop die je nu aankunt' : 'Langste rit van de laatste 6 weken', run ? (f.run ? fmtHours(f.run) : null) : s.rideNow ? `${NOW_MINS.find(([m]) => m === s.rideNow)[1].toLowerCase().replace('4+', '4 of meer')} uur` : fmtHours(f.long), !run && s.rideNow ? own : from),
      row(run ? `Langste loop van de laatste ${ranSpan()}` : 'Verste rit van de laatste 3 jaar', kmOwn ? `${kmOwn} km` : far?.real ? `${num(far.real, run ? 1 : 0)} km` : null, kmOwn ? own : `${from}, ${far?.date ? `${dateNice(far.date)} ${far.date.slice(0, 4)}` : ''}`),
      row('Regelmaat', `${(run ? f.steady : f.rideSteady) || 0} van de 8 weken`, `minstens twee ${run ? 'lopen' : 'ritten'} per week, ${from}`),
      !run && ftp() ? row('FTP', `${ftp()} W`, ftpFromAthlete(data.athlete) ? 'uit intervals.icu' : own) : null),
    seenNote() ? h('p', { class: 'hint' }, `Mist er een verre ${run ? 'loop' : 'rit'}? Kijk bij "Klopt er iets niet?".`) : null, pauseField(),
    h('details', { class: 'more' }, h('summary', {}, 'Klopt er iets niet?'), h('div', { class: 'fine' }, run ? runBaseField() : rideBaseField()))];
}

// ---------------------------------------------------------------- oude ritten ophalen
// Een nieuw account bij intervals.icu begint leeg. Oude ritten ophalen kan alleen daar, met een knop die geen eigen
// adres heeft. Bergop brengt je naar die pagina en kijkt daarna zelf of er ritten bij komen.
const FEW = 4; // minder trainingen dan dit zegt nog niets
let conns = null; let connsAt = 0; // wat er gekoppeld is, of null als Bergop dat niet kan zien
async function checkConns() {
  if (state.demo || !api?.connections || Date.now() - connsAt < 60e3) return;
  connsAt = Date.now(); const from = api;
  try { const c = await api.connections(); if (from === api) { const was = JSON.stringify(conns); conns = c && typeof c === 'object' ? c : null; if (JSON.stringify(conns) !== was) render(); } } catch { /* dan tonen we gewoon beide wegen */ }
}
const fewActs = () => hasLink() && !state.demo && !!data.loadedAt && !data.error && data.acts.filter((a) => isRideAct(a) || isRunAct(a)).length < FEW;
function oldRides() {
  if (!fewActs()) return null;
  const garmin = conns?.garmin_health_connected; const wahoo = conns?.wahoo_connected; const any = conns && Object.entries(conns).some(([k, v]) => k.endsWith('_connected') && v === true && !/strava/.test(k));
  const n = data.acts.filter((a) => isRideAct(a) || isRunAct(a)).length;
  return h('section', { class: 'old-rides' },
    h('h3', {}, 'Haal je oude ritten op'),
    h('p', {}, `${n ? `Bergop ziet nog maar ${n} ${n === 1 ? 'training' : 'trainingen'}.` : 'Er staan nog geen ritten of lopen in intervals.icu.'} Je oude trainingen haal je één keer op bij intervals.icu. Daarna ${wiz ? 'vult Bergop dit vanzelf aan' : 'past je schema zich vanzelf aan'}.`),
    h('ol', { class: 'conn-steps' },
      conns && !any ? h('li', {}, 'Koppel eerst je horloge of fietscomputer op de pagina die opent.') : !conns ? h('li', {}, 'Is je horloge of fietscomputer nog niet gekoppeld, doe dat dan eerst.') : null,
      h('li', {}, garmin ? 'Zoek Garmin Connect.' : wahoo ? 'Zoek Wahoo.' : 'Zoek je merk, bijvoorbeeld Garmin of Wahoo.'),
      h('li', {}, 'Tik onder Download activiteiten op ', h('b', {}, 'Download oude gegevens'), wahoo && !garmin ? ', als die knop er staat.' : '.')),
    h('div', { class: 'old-pic', 'aria-hidden': 'true' }, h('span', {}, 'Download activiteiten'), h('b', {}, 'Download oude gegevens')),
    h('a', { class: 'btn primary', href: CONNECT_URL, target: '_blank', rel: 'noopener' }, 'Naar intervals.icu'),
    h('p', { class: 'hint' }, `Het kan even duren, soms langer dan een dag. Je hoeft niet te wachten${wiz ? ': vul het hieronder zelf in en ga door' : ', Bergop kijkt vanzelf of er iets bij komt'}.`));
}
// Komen er nog weinig trainingen binnen, dan kijkt de app elke minuut zolang je hem openhebt, en meteen als je terugkomt.
let actsAt = 0;
async function lookForActs(force = false) {
  if (document.visibilityState !== 'visible' || !fewActs() || !api || data.loading || Date.now() - actsAt < (force ? 10e3 : 55e3)) return;
  actsAt = Date.now(); const from = api; const before = data.acts.length;
  try {
    const list = await from.activities(addDays(today(), -120), today());
    if (from !== api || leaving || signedOut || !Array.isArray(list) || list.length === before) return;
    await loadData();
    if (!fewActs()) toast(state.setup ? 'Je ritten zijn binnen. Bergop heeft je antwoorden ingevuld.' : 'Je oude ritten zijn binnen. Je schema past zich vanaf maandag aan.');
  } catch { /* een volgende keer weer */ }
}
setInterval(() => lookForActs(), 60e3);

const pageName = (p) => (typeof p.title === 'function' ? p.title() : p.title);
// Een loper die er niet naast fietst: dan gaan de fietsvelden naar de achtergrond.
const runOnly = () => runGoal() && state.settings.bikeMode === 'none';
// Van niets naar een hele of halve marathon kost tijd. Dat zeggen we vooraf.
function tooSoon(km = Number(state.settings.eventKm) || 0) {
  const s = state.settings; const n = weeks()[0]?.total || 0;
  if (!runGoal() || s.runBase !== 'new' || !n) return null;
  if (km > 30 && n < 30) return `In ${n} weken van niet lopen naar een hele marathon is te snel: je kans op een blessure is dan groot. Kies liever ${n < 16 ? 'een 10 km' : 'een halve of een 10 km'}.`;
  if (km > 15 && n < 16) return `${n} weken is kort voor een eerste halve marathon. Kies liever een kortere afstand, of een loop later in het jaar.`;
  return null;
}

// Hetzelfde voor een loop onderweg: begin je net, dan is een lange loop na een paar weken te vroeg.
// Hoe lang je langste loop wordt op weg naar een loop, voor een fietser. Na die loop telt niet mee.
function crossTop(g) {
  const s = state.settings; if (!s.planStart) return '';
  const top = Math.max(0, ...season(s).filter((w) => w.toCross && w.end < g.date && daysBetween(w.start, g.date) < 63).flatMap((w) => generateWeek(w, s, 1).days).flatMap((d) => d.sessions).filter((x) => isRunFn(x.spec.fn)).map((x) => x.spec.min || 0));
  return top ? ` Je langste loop wordt ${fmtHours(top)}.${top < Number(g.km) * 6.25 * 0.5 ? ' Dat is kort voor deze afstand: loop hem rustig, of kies een loop later in het jaar.' : ''}` : '';
}
// Een fietser van wie Bergop geen lopen kent, begint met een halfuur: dan is een halve over een maand erg snel.
function midShortRun(km, date) {
  const s = state.settings; if (runGoal() || (s.runKm || (s.ranNow || s.ran)?.km || 0) >= 5 || !date) return false;
  return Math.floor(daysBetween(s.planStart > today() ? s.planStart : today(), date) / 7) < (km > 30 ? 16 : km > 15 ? 8 : km > 8 ? 4 : 0);
}
function midSoon(km, date) {
  const s = state.settings; if (s.runBase !== 'new' || !date || !(km > 0)) return false;
  const n = Math.floor(daysBetween(s.planStart > today() ? s.planStart : today(), date) / 7);
  return n < (km > 30 ? 30 : km > 15 ? 16 : km > 8 ? 8 : 0);
}

// Je drukke week heeft eigen dagen en tijden. Zolang je hier niets kiest, volgt hij je gewone week.
function busyField() {
  const s = state.settings; const run = runGoal(); const list = s.avail.kids.map((m) => Number(m) || 0); const free = s.avail.free.map((m) => Number(m) || 0); const wk = weekendOf(list);
  const save1 = (next) => { s.avail.kids = next; s.busyOwn = true; settingsChanged(); };
  const put = (i, m) => save1(list.map((x, d) => (d === i ? m : x))); const main = longDayOf(free) > 4 ? longDayOf(free) : 6;
  const weekend = (to) => { const next = [...list]; const keep = list[5] || list[6] ? longDayOf(list) : main; const m = list[keep] || busyMin(keep, free[keep] || 120); next[5] = next[6] = 0;
    if (to) next[keep] = m; if (to === 'both') next[11 - keep] = Math.min(m, 60); save1(next); };
  const total = list.reduce((a, b) => a + b, 0);
  return h('div', { class: 'field day-pick busy-pick', role: 'group', 'aria-labelledby': 'busy-q' }, h('span', { id: 'busy-q' }, `Je dagen in een drukke week${run || !inside() ? '' : ' (binnen)'}`),
    h('div', { class: 'day-group' }, h('small', { class: 'muted' }, 'Doordeweeks'), h('div', { class: 'daychips' }, [0, 1, 2, 3, 4].map((i) => h('button', { type: 'button', class: `daychip${list[i] ? ' on' : ''}`, 'aria-pressed': String(!!list[i]), 'aria-label': `${dayLong(addDays('2027-01-04', i))} in een drukke week`, onclick: () => put(i, list[i] ? 0 : busyMin(i, free[i] || 60)) }, h('span', { class: 'dc-d' }, dayNames[i]))))),
    h('div', { class: 'day-group' }, h('small', { class: 'muted' }, 'Weekend'), weekendChips(wk, weekend, true)),
    total ? timeFields(list, put, ' in een drukke week') : null,
    total ? h('p', { class: 'day-sum' }, h('b', {}, `Samen ${fmtHours(total)}.`), ` Naast je lange ${run ? 'loop' : 'rit'} zijn hooguit twee trainingen zwaar, de rest is rustig.`) : h('p', { class: 'hint' }, 'In een drukke week staat er nu geen training klaar.'),
    s.busyOwn ? h('button', { type: 'button', class: 'linkbtn', onclick: () => { s.busyOwn = false; s.avail.kids = free.map((m, i) => (m ? busyMin(i, m) : 0)); settingsChanged(); } }, 'Volg weer mijn gewone week') : null);
}
// Is het krap en is er een voorstel, dan is dat samen één blok.
function weekTalk() {
  const tight = tightLine(); const note = timeNote();
  if (tight && note?.matches('div.time-note')) { note.prepend(h('p', { class: 'tight' }, tight.textContent)); return h('div', { class: 'week-talk' }, note); }
  return h('div', { class: 'week-talk' }, tight, note);
}
function partWeek(must = []) { // kracht heeft een eigen stap in de wizard, en een eigen regel bij Instellen
  const s = state.settings;
  const kidsSel = h('select', { onchange: (e) => { s.kidsMode = e.target.value; settingsChanged(); } },
    [['never', 'Zelf aanwijzen in Week'], ['alternate', 'Om de week'], ['always', 'Altijd']].map(([v, l]) => h('option', { value: v, selected: s.kidsMode === v }, l)));
  const busy = () => (s.daysOpen ? null : busyField());
  const plainWeeks = wiz && s.kidsMode === 'never'; // in de wizard geen drukke weken, tenzij je die al had
  // Eerst de grote lijn; de rest staat onder één regel, voor wie dat wil. In de wizard en bij Instellen hetzelfde.
  return [
    dayField(), s.daysOpen ? null : weekTalk(), runGoal() ? bikeField() : wiz ? null : runField(), wiz ? null : must,
    plainWeeks && runGoal() ? null : h('details', { class: 'more' }, h('summary', {}, plainWeeks ? 'Ook hardlopen in je week?' : 'Drukke weken'),
      h('div', { class: 'fine' },
        plainWeeks ? null : busy(),
        plainWeeks ? null : sField('Wanneer is een week druk?', kidsSel, `Een drukke week heeft minder tijd${runGoal() || !inside() ? '' : ' en je traint binnen'}. In Week kun je elke week zelf omzetten.`),
        s.kidsMode === 'alternate' ? sField('Een maandag waarop een drukke week begint', sInp('kidsAnchor', 'date')) : null,
        runGoal() || !wiz ? null : runField(),
        wiz ? null : hoursOverview())),
    wiz ? must : null,
  ];
}

// Fietscomputer: automatisch uit je ritten, of zelf kiezen. Bij een Wahoo gaan oplopende
// blokken als trapjes, want Wahoo kent ze niet.
function headField() {
  const s = state.settings;
  const mode = s.headUnit || 'auto';
  const det = detectedHead();
  const detName = HEADS.find(([k]) => k === det)?.[1];
  const seg = h('div', { class: 'seg3 seg4', role: 'radiogroup', 'aria-label': 'Fietscomputer' },
    [['auto', 'Auto'], ['garmin', 'Garmin'], ['wahoo', 'Wahoo'], ['anders', 'Anders']].map(([k, l]) => h('button', {
      class: `segb${mode === k ? ' on' : ''}`, role: 'radio', 'aria-checked': mode === k ? 'true' : 'false',
      onclick: () => { if (mode !== k) { s.headUnit = k; settingsChanged(); lastAutoSync = 0; autoSync(); } },
    }, h('span', { class: 'segl' }, l))));
  const cur = headUnit();
  const how = !hasLink() && !state.demo ? 'Koppel eerst intervals.icu. Daarna leest je fietscomputer je trainingen uit je kalender daar.' : cur === 'wahoo'
    ? 'Koppel Wahoo in intervals.icu en zet "Upload planned workouts" aan. Dan staan je trainingen op je ELEMNT.'
    : cur === 'garmin'
      ? 'Zet in intervals.icu bij Garmin het versturen van geplande trainingen aan. Dan staan ze op je toestel.'
      : cur === 'karoo'
        ? 'Koppel je Karoo in intervals.icu, dan staan je trainingen erop.'
        : 'Je trainingen staan in je intervals.icu-kalender. Bij Settings, Connections zie je of je toestel ze kan ophalen.';
  return h('div', { class: 'field' }, h('span', {}, 'Fietscomputer'), seg,
    h('small', { class: 'muted' }, mode === 'auto'
      ? (detName ? `Herkend uit je ritten: ${detName}. ${how}` : hasLink() ? 'Na je eerste rit weet Bergop welke je hebt. Kiezen mag ook.' : 'Koppel eerst intervals.icu, dan herkent Bergop je fietscomputer.')
      : how));
}

// Kracht en core naast het fietsen: in de sportschool, thuis alleen de matoefeningen, of niet.
const GYM_MODES = [
  ['gym', 'Gym', 'Een krachtrondje langs de apparaten in de sportschool. Daarna 10 minuten matoefeningen voor buik, rug en billen. Dat helpt als het lang wordt.'],
  ['mat', 'Thuis', 'Alleen matoefeningen voor buik, rug en billen, een kwartier. In elke training staat hoe je ze doet.'],
  ['mix', 'Beide', 'De ene dag naar de gym, de andere thuis op de mat.'],
  ['none', 'Geen', 'Geen krachttraining of matoefeningen in je schema.'],
];
// Bij "Beide": per dag een knop die wisselt tussen niets, sportschool (gymDays) en thuis (matDays).
function mixDays() {
  const s = state.settings;
  if (!Array.isArray(s.matDays)) s.matDays = [];
  const stateOf = (i) => (s.gymDays.includes(i) ? 'gym' : s.matDays.includes(i) ? 'mat' : '');
  const next = { '': 'gym', gym: 'mat', mat: '' };
  const label = { '': 'niets', gym: 'Gym', mat: 'Thuis' };
  return h('div', { class: 'daychips' }, dayNames.map((dn, i) => {
    const cur = stateOf(i);
    return h('button', {
      class: `daychip${cur ? ` on ${cur}` : ''}`, 'aria-label': `${dayLong(addDays('2027-01-04', i))}: ${label[cur]}. Tik om te wisselen.`,
      onclick: () => {
        const n = next[cur];
        s.gymDays = s.gymDays.filter((x) => x !== i);
        s.matDays = s.matDays.filter((x) => x !== i);
        if (n === 'gym') s.gymDays = [...s.gymDays, i].sort();
        if (n === 'mat') s.matDays = [...s.matDays, i].sort();
        settingsChanged();
      },
    }, h('span', { class: 'dc-d' }, dn), h('span', { class: 'dc-w' }, cur === 'gym' ? 'Gym' : cur === 'mat' ? 'Thuis' : '–'));
  }));
}
// Op welke dagen kracht in een gewone week staat.
function gymLands() {
  const s = state.settings; if (!hasGoal() || otherPlan() || !s.gymDays?.length) return null;
  const w = weeks().find((x) => (state.demo ? x.end >= today() : x.start > today()) && !x.recovery && !x.mid && !x.after && !x.kids && !['race', 'taper'].includes(x.phase) && ![0, 1, 2, 3, 4, 5, 6].some((i) => freeDay(addDays(x.start, i)))); if (!w) return null;
  const on = weekPlan(w).days.filter((d) => d.sessions.some((x) => x.slot === 'gym')).map((d) => dow(d.date));
  return on;
}
// Vanaf nu kies je je krachtdagen zelf. Wie al een schema had, houdt de dagen waarop kracht meestal stond, vanaf volgende week.
function ownGym() {
  const s = state.settings; if (s.gymFix || state.demo || state.setup || !state.wizardDone || otherPlan() || !hasGoal()) return;
  if (!gymOwn() && ['gym', 'mat'].includes(s.gymMode)) return; // nog niets gekozen: dan blijft Bergop de beste dag zoeken
  const from = addDays(weekStart(today()), 7); const was = JSON.stringify(s);
  if (s.gymMode === 'none') { if (!s.gymPicked) { s.gymDays = []; s.matDays = []; } } else {
    const w = weeks().find((x) => x.start >= from && !x.recovery && !x.mid && !x.after && !x.kids && !['race', 'taper'].includes(x.phase) && ![0, 1, 2, 3, 4, 5, 6].some((i) => freeDay(addDays(x.start, i))));
    const on = (fn) => generateWeek(w, s, 1).days.filter((d) => d.sessions.some((x) => x.slot === 'gym' && (!fn || x.spec.fn === fn))).map((d) => d.d);
    if (w && s.gymMode === 'mix') [s.gymDays, s.matDays] = [on('gym'), on('mat')]; else if (w) s.gymDays = on();
  }
  s.gymFix = from; s.gymPicked = true; keepPast(was, false); cache.key = ''; store();
}
function gymField() {
  const s = state.settings; const landed = gymOwn() ? null : gymLands(); const days = landed?.length ? landed : s.gymDays; // nog niets gekozen: toon waar kracht echt komt
  const mode = s.gymOpen ? '' : s.gymMode || 'gym';
  const seg = h('div', { class: 'seg3 seg4', role: 'radiogroup', 'aria-labelledby': 'gym-q' }, GYM_MODES.map(([k, l]) => h('button', {
    class: `segb${mode === k ? ' on' : ''}`, role: 'radio', 'aria-checked': mode === k ? 'true' : 'false',
    onclick: () => { if (mode === k) return; if (landed?.length) s.gymDays = [...landed]; s.gymMode = k; s.gymOpen = false; s.gymFix ||= addDays(weekStart(today()), 7);
      // Beide: begin met van elk één, daarna wissel je zelf.
      if (k === 'mix' && !s.matDays?.length && s.gymDays?.length > 1) { s.matDays = s.gymDays.slice(1); s.gymDays = s.gymDays.slice(0, 1); }
      settingsChanged(); },
  }, h('span', { class: 'segl' }, l))));
  return [
    h('div', { class: 'field' }, h('span', { id: 'gym-q' }, 'Kracht en matoefeningen'), seg,
      mode ? h('small', { class: 'muted' }, GYM_MODES.find(([k]) => k === mode)?.[2]) : null),
    mode && mode !== 'none' && !s.daysOpen ? h('p', { class: 'hint gym-with' }, `Tip: kies liever niet de dag voor je lange ${runGoal() ? 'loop' : 'rit'} of een zware training.`) : null,
    mode === 'mix' ? h('div', { class: 'field' }, h('span', {}, 'Tik een dag: gym, thuis of niets'), mixDays(), h('small', { class: 'muted' }, s.gymDays.length || s.matDays?.length ? 'Eén of twee dagen is genoeg. Meer mag.' : `Tik de dagen aan die jou passen, één of twee is genoeg.${state.setup ? '' : ' Kies je niets, dan komt er geen kracht in je schema.'}`)) : null,
    !mode || mode === 'none' || mode === 'mix' ? null : h('div', { class: 'field' }, h('span', {}, mode === 'mat' ? 'Op welke dagen' : 'Gymdagen'),
      dayChips(mode === 'mat' ? 'Dagen voor matoefeningen' : 'Gymdagen', days, (x) => { s.gymDays = x; s.gymPicked = true; if (!state.setup) s.gymFix ||= addDays(weekStart(today()), 7); }), h('small', { class: 'muted' }, landed?.length && !state.setup ? 'Bergop zoekt nu elke week de beste dagen. Tik je zelf een dag aan of uit, dan blijven jouw dagen vast staan.' : days.length ? 'Jij kiest, elke dag mag. Het blijft extra: sla je een keer over, dan telt dat niet als gemist.' : `Tik de dagen aan die jou passen, één of twee is genoeg.${state.setup ? '' : ' Kies je niets, dan komt er geen kracht in je schema.'}`)),
  ];
}

// Fietsen naast een loopdoel: niet, op de dagen die overblijven, of op dagen die je zelf kiest.
function bikeField() {
  const s = state.settings;
  const mode = s.bikeMode || 'auto';
  const picked = s.bikeDays || [];
  const usable = s.avail[s.kidsMode === 'always' ? 'kids' : 'free'].flatMap((m, i) => (Number(m) >= 30 ? [i] : []));
  const fewRuns = usable.length > 2 && usable.some((i) => picked.includes(i)) && usable.filter((i) => !picked.includes(i)).length < 3;
  const weekendGone = [5, 6].every((i) => picked.includes(i) || !(Number(s.avail.free[i]) >= 30)) && [5, 6].some((i) => picked.includes(i));
  return [
    h('div', { class: 'field' }, h('span', {}, 'Wil je ook fietsen?'),
      h('div', { class: 'seg3', role: 'radiogroup', 'aria-label': 'Wil je ook fietsen?' }, [['none', 'Nee'], ['auto', 'Bergop kiest'], ['days', 'Ik kies']].map(([v, l]) => h('button', {
        class: `segb${mode === v ? ' on' : ''}`, role: 'radio', 'aria-checked': mode === v ? 'true' : 'false',
        onclick: () => { if (mode !== v) { s.bikeMode = v; settingsChanged(); } },
      }, h('span', { class: 'segl' }, l)))),
      h('small', { class: 'muted' }, {
        none: 'Alleen lopen; de andere dagen zijn rust. Heb je een fietstocht als tussendoel, dan komt er in de weken ervoor wel één rit per week bij. Los ruilen kan altijd: kies bij een loop "Liever fietsen".',
        auto: 'Bergop kiest de dagen: je krijgt een rustige rit erbij, of in plaats van een rustige loop. Zo bouw je conditie op zonder extra klappen.',
        days: 'Je fietst rustig op de dagen die je kiest. Lopen gaat voor: er blijven altijd minstens twee loopdagen over.',
      }[mode])),
    mode === 'days' ? h('div', { class: 'field' }, h('span', {}, 'Op welke dagen fiets je?'),
      dayChips('Fietsdagen', picked, (x) => { s.bikeDays = x; }),
      !picked.length ? h('small', { class: 'muted' }, 'Kies minstens één dag, anders staat er alleen lopen in je plan.')
        : weekendGone ? h('small', { class: 'muted' }, 'Je lange duurloop heeft een weekenddag nodig. Op die dag loop je, ook al koos je hem als fietsdag.')
          : fewRuns ? h('small', { class: 'muted' }, 'Zo houd je twee loopdagen over en valt je tempoloop vaak weg. Kies een fietsdag minder, of vul hierboven bij een extra dag minuten in.') : null) : null,
  ];
}

// Hardlopen: vaste loopdagen, waarop een rustige loop de rustige rit vervangt.
function runField() {
  const s = state.settings;
  const on = !!s.runOn;
  const seg = (label, opts, cur, pick) => h('div', { class: `seg3${opts.length === 2 ? ' seg2' : ''}`, role: 'radiogroup', 'aria-label': label }, opts.map(([v, l]) => h('button', {
    class: `segb${cur === v ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === v ? 'true' : 'false',
    onclick: () => { if (cur !== v) { pick(v); settingsChanged(); } },
  }, h('span', { class: 'segl' }, l))));
  return [
    h('div', { class: 'field' }, h('span', {}, 'Vaste loopdagen'),
      seg('Vaste loopdagen', [[true, 'Ja'], [false, 'Nee']], on, (v) => { s.runOn = v; }),
      h('small', { class: 'muted' }, on
        ? 'Een rustige loop komt in de plaats van een rustige rit. Je traint dus niet vaker. Staat er die dag geen rustige rit, dan schuift hij naar een dag waar dat wel zo is, of vervalt hij die week.'
        : 'Af en toe lopen kan altijd: kies bij een training "Liever lopen".')),
    on ? h('div', { class: 'field' }, h('span', {}, 'Op welke dagen'),
      dayChips('Loopdagen', s.runDays, (x) => { s.runDays = x; })) : null,
    on ? h('div', { class: 'field' }, h('span', {}, 'Hoe lang'),
      seg('Hoe lang', RUN_MINS.map((m) => [m, `${m} min`]), Number(s.runMin) || 30, (v) => { s.runMin = v; })) : null,
    on && inj() ? h('p', { class: 'hint' }, `Let op met je ${inj()}: lopen geeft meer klappen dan fietsen. Loop alleen als het zonder pijn gaat.`) : null,
  ];
}

// Week omzetten naar druk of vrij. Wijkt het af van je ritme, dan bewaart de app het per week.
function setBusy(w, busy) {
  const s = state.settings; const was = JSON.stringify(s);
  if (busy === w.kids) return;
  const held = s.weekWas?.start === w.start;
  // Wissel je halverwege de week, dan blijven de dagen die al voorbij zijn zoals ze waren:
  // die leggen we vast, zodat alleen vandaag en later meeveranderen.
  const t = today();
  for (const day of weekPlan(w).days) {
    if ((day.date >= t && !day.sessions.some((x) => statusOf(day.date, x)[0] === 'gedaan')) || state.overrides[day.date]) continue;
    const of = (slot) => day.sessions.find((x) => x.slot === slot)?.spec || null;
    state.overrides[day.date] = { ride: of('ride'), gym: of('gym'), frozen: true };
  }
  s.busyWeeks = { ...(s.busyWeeks || {}) };
  const base = season({ ...s, busyWeeks: {} }).find((x) => x.start === w.start)?.kids ?? false;
  if (busy === base) delete s.busyWeeks[w.start]; else s.busyWeeks[w.start] = busy;
  if (held) { s.weekWas = null; if (state.late) state.late.now = true; } // je kiest nu zelf hoe deze week wordt
  pinRest(was); if (w.start <= t) keepPast(was);
  save(); cache.key = '';
  if (busy) toast(busyGrows(w) ? 'Deze week volgt je eigen drukke dagen.' : busyLess(weekFor(weeks(), w.start)) || s.kidsMode === 'always' ? `Minder uren deze week${runGoal() || !inside() ? '' : ', en binnen'}${w.idx < 4 || runGoal() || w.recovery ? '' : ', soms wat feller'}` : `Deze week is al kort. Er verandert ${runGoal() || !inside() ? 'bijna niets' : 'weinig, je ritten zijn wel binnen'}.`); log('week', `Week ${w.number}: ${busy ? 'drukke week' : 'gewone week'}`);
  render(); lastAutoSync = 0; autoSync();
}
// Koos je zelf je drukke dagen, dan kan zo'n week ook even lang of langer zijn dan een gewone.
function busyGrows(w) {
  if (!state.settings.busyOwn) return false;
  const sum = (kids) => generateWeek({ ...w, kids }, state.settings, levelFor(w)).days.reduce((n, d) => n + d.sessions.filter((y) => y.slot === 'ride' && y.spec.fn !== 'event').reduce((a, y) => a + make(y.spec).minutes, 0), 0);
  return sum(true) >= sum(false);
}
// Hoeveel korter je drukke week is dan dezelfde week zonder drukte.
function busyLess(w) {
  if (!w.kids || state.settings.kidsMode === 'always') return null;
  const sum = (x) => weekPlan(x).days.reduce((n, d) => n + d.sessions.filter((y) => y.slot === 'ride' && y.spec.fn !== 'event').reduce((a, y) => a + make(y.spec).minutes, 0), 0);
  const gone = season({ ...state.settings, busyWeeks: { ...state.settings.busyWeeks, [w.start]: false } }).find((x) => x.start === w.start) || w; // herstel en extra's zoals ze dan zouden zijn
  const plain = generateWeek(gone, state.settings, levelFor(gone)).days.reduce((n, d) => n + d.sessions.filter((y) => y.slot === 'ride' && y.spec.fn !== 'event').reduce((a, y) => a + make(y.spec).minutes, 0), 0);
  const less = r5(plain - sum(w)); return less >= 15 ? h('p', { class: 'small muted busy-less' }, `${fmtHours(less)} minder dan in een gewone week.`) : null;
}
// Wat je tussendoel met deze week doet, in één zin.
function midLine(w) {
  const next = addDays(w.midGoal.date, 1); const nw = weekFor(weeks(), next); const nd = nw && weekPlan(nw).days.find((x) => x.date === next);
  const after = `De dag erna is ${nd?.sessions.some((x) => x.slot === 'ride') ? 'actief herstel' : 'rustig'}.`;
  if (!w.swap) return dow(w.midGoal.date) < 2 ? `${after.replace('erna', 'na je tussendoel')} Daarna ga je rustig verder.` : `Lichte week, zodat je fris start. ${after}`;
  const long = runGoal() ? 'lange duurloop' : 'lange rit'; const name = w.midGoal.name;
  if (w.recovery) return `${name} valt in je herstelweek. ${after}`;
  return dow(w.midGoal.date) >= 4 ? `${name} komt in de plaats van je ${long}. ${after}` : after.replace('erna', `na ${name}`);
}
// Op weg naar een halve marathon staat er soms een lange loop op de plek van je lange rit.
function longLoop(w) {
  if (runGoal() || !w.toCross) return 0;
  const all = weekPlan(w).days.flatMap((d) => d.sessions).map((x) => x.spec);
  return all.some((x) => x.fn === 'long') ? 0 : Math.max(0, ...all.filter((x) => x.fn === 'runlong').map((x) => x.min || 0));
}
// Met goud: in de zwaarste weken staat kracht er één keer in, en één keer zijn zaterdag en zondag allebei stevig.
const ONE_GYM = 'Eén keer kracht, dan blijven je benen fris. Vaker mag.';
function oneGymText(w) {
  const { days } = weekPlan(w); const duo = days.some((d) => d.sessions.some((x) => x.spec.duo && x.spec.fn === 'sweetspot'));
  const gym = days.some((d) => d.matGym) ? 'Deze week matoefeningen in plaats van gewichten. Zo houd je frisse benen voor je lange rit. Toch naar de gym mag altijd.' : days.some((d) => d.oneGym) ? ONE_GYM : days.some((d) => d.tipGym) && w.start <= today() ? 'Tip: één keer kracht is deze week genoeg. Een keer overslaan mag gerust.' : '';
  return [duo ? 'Zaterdag en zondag zijn allebei stevig: zo leer je rijden op vermoeide benen.' : '', gym].filter(Boolean).join(' ');
}
// Na een zwaar tussendoel is de week soms lichter, en soms alleen het begin ervan. Zeg wat er echt staat.
function afterText(w, all, i) {
  const sum = (x) => weekPlan(x).days.flatMap((d) => d.sessions).reduce((n, y) => n + (y.slot === 'ride' && y.spec.fn !== 'event' ? y.spec.min || 0 : 0), 0);
  const usual = Math.max(0, ...all.slice(Math.max(0, i - 5), i - 1).filter((x) => !x.mid && !x.recovery).map(sum)); const what = all[i - 1].midGoal.sport === 'Run' ? 'loop' : 'tocht';
  // Kracht haalt Bergop niet weg: de tip zegt dat één keer genoeg is, overslaan doe je zelf.
  const gym = weekPlan(w).days.filter((d) => d.sessions.some((x) => x.spec.fn === 'gym')); const own = gym.filter((d) => d.date < addDays(w.start, 2));
  const light = gym.length > 1 ? ` Tip: één keer kracht is deze week genoeg.${own.length ? ` Die van ${dayLong(own[0].date)} kun je het best overslaan.` : ' Een keer overslaan mag gerust.'}` : own.length ? ` Houd je kracht op ${dayLong(own[0].date)} licht.` : '';
  if (w.phase === 'race') return `Rustig aan deze week, na je ${what}. Zo sta je zo fris mogelijk aan de start.`;
  const hard = weekPlan(w).days.some((d) => d.sessions.some((x) => x.slot === 'ride' && !isLongFn(x.spec.fn) && x.spec.fn !== 'event' && hardFn(x.spec.fn, x.spec.phase)));
  return sum(w) <= usual * 0.9 && !hard ? `Deze week is rustiger, na je ${what}.${['taper', 'race'].includes(all[i + 1]?.phase) ? '' : ' Daarna bouw je weer op.'}` : `Tot woensdag doe je rustig aan, na je ${what}. Daarna volgt je gewone week.${light}`;
}
function crossName(w) {
  const g = midGoals(state.settings).filter((m) => m.sport === 'Run' && m.date > w.end).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  return g ? `, op weg naar je loop op ${dateNice(g.date)}` : '';
}
// De klim van je week: elke dag stijgt zoveel als je traint, en je ruit staat bij wat je al deed. Vink je iets af, dan rijdt hij verder.
let slopeWas = null; let weekTick = 0;
function weekSlope(w, mins7, share) { // share: per dag het deel dat je deed; een dag die je oversloeg blijft bleek
  const big = innerWidth >= 1000; const W = big ? 960 : 362; const H = big ? 104 : 58; const x0 = big ? 0 : 10; const base = H - 3; const sum = mins7.reduce((a, b) => a + b, 0) || 1; const dx = (W - 2 * x0) / 7; const y = (f) => base - 8 - f * (H - 26);
  let n = 0; const P = [[x0, 0], ...mins7.map((m, i) => [x0 + (i + 1) * dx, (n += m) / sum])]; const at = (x) => { const i = Math.max(1, P.findIndex((q) => q[0] >= x)); const [a, b] = [P[i - 1], P[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); };
  const last = share.findLastIndex((v) => v > 0); const to = last < 0 ? x0 : x0 + (last + share[last]) * dx; // je ruit staat bij het laatste wat je deed
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'wk-slope', 'aria-hidden': 'true' });
  const fills = () => mins7.map((m, i) => { const [a, b] = [P[i], P[i + 1]]; return svgEl('path', { class: `mtn-w w${!m ? 1 : m < 50 ? 2 : m < 80 ? 3 : m < 150 ? 4 : 5}`, d: `M${a[0].toFixed(1)} ${base}V${y(a[1]).toFixed(1)}L${b[0].toFixed(1)} ${y(b[1]).toFixed(1)}V${base}Z` }); });
  const did = share.map((v, i) => [i, v]).filter(([, v]) => v > 0).map(([i, v]) => ({ a: x0 + i * dx, b: x0 + (i + v) * dx, box: svgEl('rect', { x: x0 + i * dx, y: 0, height: H, width: 0 }) })); const line = (from, to) => `M${from.toFixed(1)} ${y(at(from)).toFixed(1)}${P.filter((q) => q[0] > from && q[0] < to).map((q) => `L${q[0].toFixed(1)} ${y(q[1]).toFixed(1)}`).join('')}L${to.toFixed(1)} ${y(at(to)).toFixed(1)}`;
  const done = svgEl('path', { class: 'wk-line done' }); const me = svgEl('path', { class: 'mtn-me', d: 'M0 -8L8 0L0 8L-8 0Z' });
  svg.append(svgEl('clipPath', { id: 'wk-upto' }, ...did.map((q) => q.box)), svgEl('g', { class: 'wk-todo' }, ...fills()), svgEl('g', { 'clip-path': 'url(#wk-upto)' }, ...fills()), svgEl('path', { class: 'wk-line', d: line(x0, W - x0) }), done, me);
  const put = (x) => { const on = did.map((q) => [q, Math.min(q.b, x)]).filter(([q, b]) => b > q.a + 0.05); did.forEach((q) => q.box.setAttribute('width', Math.max(0, Math.min(q.b, x) - q.a))); done.setAttribute('d', on.map(([q, b]) => line(q.a, b)).join('')); me.setAttribute('transform', `translate(${x.toFixed(1)} ${y(at(x)).toFixed(1)})`); };
  const now = Date.now(); const ticked = now - weekTick < 1500; weekTick = 0;
  if (slopeWas?.week !== w.start) slopeWas = { week: w.start, from: to, to, at: 0 }; else if (Math.abs(slopeWas.to - to) > 0.5) slopeWas = { week: w.start, from: to > slopeWas.to ? slopeWas.to : to, to, at: now + (ticked ? 350 : 0) };
  if (ticked) requestAnimationFrame(() => { const box = svg.closest('.wk-sum'); if (box && box.getBoundingClientRect().top < 0) scrollTo({ top: box.getBoundingClientRect().top + scrollY - 70, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }); // vinkte je onderaan iets af, dan zie je je ruit toch rijden
  const run = slopeWas; const part = () => Math.max(0, Math.min(1, (Date.now() - run.at) / CHEER));
  if (part() < 1 && run.from !== to && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const step = () => { const q = part(); put(run.from + (to - run.from) * (1 - (1 - q) ** 3)); if (q < 1) requestAnimationFrame(step); }; step(); setTimeout(() => put(to), CHEER + 420);
  } else put(to);
  return svg;
}
function busyToggle(w) {
  return h('div', { class: 'seg3 seg2 busy', role: 'radiogroup', 'aria-label': 'Soort week' },
    [[false, 'Gewone week', w.mid || w.recovery ? 'je gewone tijd' : runGoal() ? 'tijd voor een lange duurloop' : longLoop(w) ? 'tijd voor een lange loop' : 'tijd voor een lange rit'], [true, 'Drukke week', busyGrows(w) ? 'je eigen drukke dagen' : `korter${runGoal() || !inside() ? '' : ', binnen'}${w.idx < 4 || runGoal() || w.recovery ? '' : ', soms feller'}`]].map(([v, l, hint]) => h('button', {
      class: `segb${w.kids === v ? ' on' : ''}`, role: 'radio', 'aria-checked': w.kids === v ? 'true' : 'false', onclick: () => setBusy(w, v),
    }, h('span', { class: 'segl' }, l), h('span', { class: 'segh' }, hint))));
}

// Hoeveel uur je per fase traint, uit het echte plan: zo zie je waar de uren vandaan komen.
function hoursOverview() {
  const all = weeks();
  if (!all.length) return null;
  const rows = {};
  let gym = 0; let gymWeeks = 0; let run = 0; // run: de tweede sport, dus fietsen bij een loopdoel
  for (const w of all) {
    if (w.recovery || w.mid || w.after || w.phase === 'race' || w.end < today() || weekPlan(w).days.some((d) => d.free)) continue; // voorbije weken hadden misschien andere uren, en feestweken staan er apart onder
    let min = 0; let g = 0;
    for (const day of weekPlan(w).days) for (const x of materialize(day)) {
      if (x.slot === 'ride' && x.kind !== 'event' && (x.sport === 'Run') !== runGoal()) run += x.minutes;
      else if (x.slot === 'ride' && x.kind !== 'event') min += x.minutes;
      else if (x.kind === 'gym' || x.kind === 'mat') g += x.minutes;
    }
    gym += g; gymWeeks++;
    (rows[w.phase] ||= { kids: [], free: [] })[w.kids ? 'kids' : 'free'].push(min);
  }
  const gymAvg = gymWeeks ? Math.round(gym / gymWeeks / 15) * 15 : 0;
  const runAvg = gymWeeks ? Math.round(run / gymWeeks / 5) * 5 : 0;
  const hasMid = all.some((w) => w.toMid);
  const hasBusy = all.some((w) => w.kids);
  if (!gymWeeks) return null;
  const span = (arr) => {
    if (!arr.length) return '–';
    const lo = r5(Math.min(...arr)); const hi = r5(Math.max(...arr));
    return lo === hi ? fmtHours(lo) : `${fmtHours(lo)} tot ${fmtHours(hi)}`;
  };
  const s = state.settings;
  return h('div', { class: 'hours' },
    h('div', { class: 'sec-h' }, h('h3', {}, runGoal() ? 'Zo veel loop je per week' : 'Zo veel fiets je per week'), infoBtn('hours')),
    h('table', { class: 'hours-t' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Fase'), hasBusy ? h('th', {}, 'Drukke week') : null, s.kidsMode !== 'always' ? h('th', {}, 'Gewone week') : null)),
      h('tbody', {}, Object.keys(PHASES).filter((p) => rows[p]).map((p) => h('tr', {},
        h('td', {}, h('i', { class: `ph-dot ph-${p}`, 'aria-hidden': 'true' }), PHASES[p].name),
        hasBusy ? h('td', {}, span(rows[p].kids)) : null,
        s.kidsMode !== 'always' ? h('td', {}, span(rows[p].free)) : null)))),
    h('p', { class: 'hint' }, [
      runAvg ? `${runGoal() ? 'Fietsen' : 'Hardlopen'}: gemiddeld ${fmtHours(runAvg)} per week. ` : '',
      hasMid && !runGoal() ? 'De hoogste waarde in een fase komt vaak uit de weken voor een tussendoel: dan groeit de lange rit naar die tocht toe. ' : '',
      'Herstelweken tellen hier niet mee. In een week met feestdagen train je minder.'].join('')));
}

// Instellen is een kort menu; elk onderwerp heeft een eigen scherm. Achter elk onderwerp
// staat je keuze van nu, zodat je niet hoeft te openen om te kijken.
let setPage = null; // het open onderwerp, of null voor het menu
let menuY = 0;

const TRAINER_APPS = { mywhoosh: 'MyWhoosh', zwift: 'Zwift', rouvy: 'ROUVY' };
const weekSum = () => {
  const s = state.settings;
  const total = (type) => fmtHours(s.avail[type].reduce((a, b) => a + (Number(b) || 0), 0));
  const gym = noGym(s) ? '' : s.gymMode === 'mat' ? ', matoefeningen komen erbij' : ', kracht komt erbij';
  return (s.kidsMode === 'alternate' ? `Gewone week ${total('free')}, drukke week ${total('kids')}` : `${total(s.kidsMode === 'always' ? 'kids' : 'free')} per week`) + gym;
};
// Alle feestdagen van het komende jaar, op volgorde: aangevinkt is vrij.
function holidayList() {
  const s = state.settings; const t = today(); const train = s.holidayTrain || []; const seen = new Set();
  const days = [...Array(400).keys()].map((i) => addDays(t, i)).map((d) => ({ d, name: freeDay(d)?.name })).filter((x) => x.name && !seen.has(x.name) && seen.add(x.name));
  return h('div', { class: 'holi-list', role: 'group', 'aria-label': 'Op welke feestdagen ben je vrij?' }, days.map(({ d, name }) => h('label', { class: 'check' },
    h('input', { type: 'checkbox', checked: !train.includes(name), onchange: (e) => setHolidays(true, e.target.checked ? train.filter((x) => x !== name) : [...train, name]) }), h('span', {}, `${cap(name)} `, h('small', { class: 'muted' }, dateFull(d), train.includes(name) ? `, ${dayHas(d)}` : null)))));
}
// Wat er op een feestdag komt als je gewoon traint. Staat er niets, dan zeggen we dat ook.
function dayHas(d) {
  const min = weekFor(weeks(), d) ? dayPlan(d).sessions.reduce((n, x) => n + (x.minutes || x.spec?.min || 0), 0) : 0;
  return min ? `${fmtHours(min)} training` : 'geen training in je schema';
}
function partFeest() {
  const s = state.settings;
  return [otherPlan() ? null : [
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.holidays === true, onchange: (e) => setHolidays(e.target.checked) }), ' Houd feestdagen vrij'),
    h('p', { class: 'hint' }, 'Op deze dagen staat er dan niets in je schema. Een tocht of wedstrijd die je koos, blijft staan.'),
    s.holidays ? h('details', { class: 'more' }, h('summary', {}, 'Kies je vrije dagen'), h('p', { class: 'small muted' }, 'Haal het vinkje weg bij een dag waarop je gewoon wilt trainen.'), holidayList(), h('p', { class: 'small muted' }, 'Ben je vrij met Pasen of Pinksteren, dan kun je zelf een extra rit of loop toevoegen.')) : null],
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.feest !== false, onchange: (e) => { s.feest = e.target.checked; settingsChanged(); } }), ' Kleur mee met feestdagen'),
    h('p', { class: 'hint' }, 'Met kerst, oud en nieuw en Pasen krijgt de bovenkant van Vandaag een feestelijke tint en een groet.')];
}
const SET_PAGES = {
  planner: { title: 'Wie maakt je trainingen', body: partPlanner, sum: () => (otherPlan() ? cap(planApp()) : 'Bergop') },
  goal: { title: 'Doel', info: 'goal', body: partGoal,
    sum: () => (hasGoal() ? `${mainGoal().short}, ${dateNice(state.settings.eventDate)}` : 'Nog niet gekozen') },
  mids: { title: 'Tussendoelen', info: 'mids', body: partMids,
    sum: () => (state.settings.mids || []).filter((g) => g.name).map((g) => (g.km ? `${g.name} ${kmText(g.km)} km` : g.name)).join(', ') || 'Geen' },
  week: { title: 'Week en tijd', info: 'week', body: partWeek, sum: weekSum },
  gym: { title: 'Kracht', info: 'gym', body: () => [((x) => (x ? h('div', { class: 'facts gym-facts' }, x) : null))(gymExtra('')), gymField()],
    sum: () => { const s = state.settings; const n = new Set([...((gymOwn() ? null : gymLands()) || s.gymDays || []), ...(s.gymMode === 'mix' ? s.matDays || [] : [])]).size;
      return noGym(s) || !n ? 'Geen' : `${{ gym: 'Gym', mat: 'Thuis', mix: 'Gym en thuis' }[s.gymMode]}, ${n} keer per week`; } },
  fit: { title: 'Hoe fit je nu bent', body: () => [runGoal() ? runBaseField() : rideBaseField(), state.settings.grow ? pauseField() : null], sum: () => (runGoal() ? RUN_LEVELS.find(([k]) => k === state.settings.runBase)?.[3] || 'Hoeveel je nu loopt' : state.settings.grow ? (RIDE_NOW[state.settings.rideBase] ? `${RIDE_NOW[state.settings.rideBase][0]} sport per week` : 'Hoeveel je nu sport, en je langste rit') : RIDE_LEVELS.find(([k]) => k === state.settings.rideBase)?.[1] || 'Hoeveel je nu fietst') },
  injury: { title: 'Blessure', info: 'injury', body: partInjury, sum: () => Inj() || 'Geen' },
  watch: { title: 'Horloge en kalender', body: partWatch, sum: () => (!hasLink() && !state.demo ? 'Je trainingen op je horloge' : state.settings.autoSync === false ? 'Kalender staat uit' : 'Je trainingen komen vanzelf in je kalender') },
  trainer: { title: 'Je fiets en trainer', info: 'trainer', body: partTrainer,
    sum: () => !inside() ? 'Zonder trainer, alles buiten' : [TRAINER_APPS[state.settings.trainerApp] || 'Geen trainerapp', state.settings.rouvyToo && state.settings.trainerApp !== 'rouvy' ? 'ook ROUVY' : null].filter(Boolean).join(', ') },
  link: { title: 'Koppeling met intervals.icu', info: 'link', body: partLink, open: true,
    sum: () => (state.demo ? 'Demo staat aan' : hasLink() ? `Gekoppeld${state.athleteName ? ` als ${state.athleteName}` : ''}` : state.keyGone ? 'Log opnieuw in' : 'Nog niet gekoppeld') },
  body: { title: () => (runGoal() ? 'Gewicht en FTP' : 'FTP en gewicht'), info: 'ftp', body: partBody, sum: () => (runGoal() ? (weightNow() ? `${num(weightNow().value, 1)} kg` : 'Mag leeg blijven') : ftp() ? `FTP ${ftp()} W` : 'FTP nog niet bekend') },
  name: { title: 'Hoe de coach je noemt', body: partName, sum: () => callName() || 'Nog geen naam' },
  feest: { title: 'Feestdagen', body: partFeest, sum: () => [state.settings.holidays && !otherPlan() ? ((n) => (n ? `Vrij, behalve ${n} ${n === 1 ? 'dag' : 'dagen'}` : 'Vrij in je schema'))((state.settings.holidayTrain || []).length) : null, state.settings.feest === false ? null : 'feestkleuren aan'].filter(Boolean).join(', ').replace(/^f/, 'F') || 'Uit' },
  widget: { title: 'Widget op je telefoon', info: 'widget', body: partWidget, sum: () => 'Je training op je beginscherm' },
  rules: { title: 'Regels van de coach', body: partRules, open: true, sum: () => 'Zo past de coach je plan aan' },
  backup: { title: 'Kopie van je gegevens', body: partBackup, sum: () => 'Bewaren of terugzetten' },
  wipe: { title: 'Alles wissen', body: partWipe, sum: () => 'Opnieuw beginnen' },
};

// Een onderwerp staat in de geschiedenis van de browser: terugvegen brengt je naar het menu.
function openSet(key) {
  menuY = window.scrollY;
  // Ging je via de onderbalk weg uit een ander onderwerp, dan staat dat er nog: neem die plek over, anders brengt "terug" je daarheen.
  if (history.state?.set) { here = { ...history.state, tab, set: key }; history.replaceState(here, ''); } else pushHere({ tab, set: key });
  showSet(key);
}
function closeSet() {
  if (history.state?.set) history.back(); else showSet(null);
}
function showSet(key) {
  const from = setPage;
  document.activeElement?.blur?.(); // een veld waar je nog in stond, bewaart zo eerst zijn waarde
  setPage = key; render();
  if (key) $main.querySelector('.set-head h2')?.focus({ preventScroll: true });
  else { window.scrollTo(0, menuY); $main.querySelector(`[data-set="${from}"]`)?.focus({ preventScroll: true }); }
}
// Een open venster en elke stap in de wizard zijn ook een plek in de geschiedenis: "terug" sluit het venster of brengt je naar de vorige vraag.
// Sloot je het venster zelf, dan staat die plek er nog; daar gaat "terug" vanzelf aan voorbij.
function pushHere(x) { here = x; history.pushState(x, ''); }
const pushOver = () => pushHere({ tab, ...(setPage ? { set: setPage } : {}), over: true });
function modal(d) { d.showModal(); pushOver(); }
window.addEventListener('popstate', (e) => {
  const left = here; here = e.state;
  const over = [...document.querySelectorAll('dialog[open]:not(#wizard)')].pop();
  if (over) { if (over.dispatchEvent(new Event('cancel', { cancelable: true }))) over.close(); else pushOver(); return; }
  if (wiz) { wizBack(); return; }
  if (left?.over) { history.back(); return; }
  const key = SET_PAGES[e.state?.set] ? e.state.set : null; const to = e.state?.tab || (key ? 'instellingen' : firstTab);
  if (!firstTab) return;
  if (to !== tab && VIEWS[to]) { tab = shownTab = to; setPage = key; if (to === 'week') { openDay = null; viewWeek = null; } render(); return; } // terug naar het scherm waar je was
  if (tab === 'instellingen' && key !== setPage) showSet(key);
});

const chevron = (d) => svgEl('svg', { viewBox: '0 0 24 24', width: 20, height: 20, 'aria-hidden': 'true' },
  svgEl('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
const setRow = (title, sum, attrs) => h('button', { class: 'set-row', ...attrs },
  h('span', { class: 'set-t' }, title), h('span', { class: 'set-s' }, sum), chevron('M9 5l7 7-7 7'));
const setGroup = (title, ...rows) => h('section', { class: 'sec set-group' }, h('h2', {}, title), h('div', { class: 'set-list' }, rows));

// Op een laptop staan het menu en het onderwerp naast elkaar.
const wideSet = () => innerWidth >= 1180;
function viewSettings() {
  if (wideSet()) { setPage ||= otherPlan() ? 'planner' : 'goal'; return [h('div', { class: 'set-split' }, h('div', { class: 'set-menu' }, setMenu()), h('div', { class: 'set-pane' }, viewSetPage(setPage)))]; }
  return setPage ? viewSetPage(setPage) : setMenu();
}
function setMenu() {
  const row = (key) => setRow(pageName(SET_PAGES[key]), SET_PAGES[key].sum(), { 'data-set': key, ...(wideSet() && setPage === key ? { 'aria-current': 'page' } : {}), onclick: () => openSet(key) });
  const inst = installBar({ always: true, cls: 'plain' }); const s = state.settings;
  const sign = !otherPlan() && hasGoal() ? h('button', { type: 'button', class: 'goal-sign', 'data-set': 'goal', ...(wideSet() && setPage === 'goal' ? { 'aria-current': 'page' } : {}), 'aria-label': `Doel: ${s.eventName}, ${SET_PAGES.goal.sum()}`, onclick: () => openSet('goal') },
    goalBoardArt(), h('span', { class: 'set-t' }, 'Doel'), h('b', {}, mainGoal().short), h('span', {}, [dateNice(s.eventDate), s.eventKm ? `${kmText(s.eventKm)} km` : null].filter(Boolean).join(', ')), chevron('M9 5l7 7-7 7')) : null; // je doel als het bord dat ook op je berg staat
  return [
    sign, setGroup('Je plan', row('planner'), sign ? null : row('goal'), row('mids'), otherPlan() ? null : [row('week'), row('gym')], row('feest'), otherPlan() ? null : row('rules'),
      state.demo ? null : setRow('Loop de vragen opnieuw door', 'Korte stappen, met uitleg', { onclick: openWizard })),
    setGroup('Over jou', otherPlan() ? null : row('fit'), row('body'), row('injury'), row('name')),
    setGroup('App en account', row('link'), otherPlan() ? null : [runOnly() ? null : row('trainer'), row('watch'), row('widget')], state.demo ? null : [row('backup'), row('wipe')]),
    inst ? card('Op je beginscherm', inst) : null,
    state.demo ? card('Demo', sField('Doe alsof het vandaag is', h('input', { type: 'date', value: state.demoToday, onchange: (e) => { state.demoToday = e.target.value; save(); loadData(); } }))) : null,
    h('p', { class: 'muted small center' }, data.loadedAt ? `Bijgewerkt ${data.loadedAt.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}` : ''),
  ];
}

function viewSetPage(key) {
  const p = SET_PAGES[key];
  const body = h('div', { class: 'set-body' }, p.body());
  // In de demo staan de instellingen vast (grijs, niet aan te klikken); de koppeling
  // blijft open, want koppelen is ook een weg uit de demo.
  const locked = state.demo && !p.open;
  if (locked) { body.inert = true; body.classList.add('demo-lock'); }
  return [
    wideSet() ? null : h('button', { class: 'set-back', onclick: closeSet }, chevron('M15 5l-7 7 7 7'), 'Instellen'),
    h('section', { class: 'sec set-page' },
      h('div', { class: 'sec-h set-head' }, h('h2', { tabindex: '-1' }, pageName(p)), p.info ? infoBtn(p.info) : null),
      locked ? h('p', { class: 'hint' }, key === 'injury' ? 'In de demo is dit een voorbeeld. Onderaan Vandaag kun je goed, matig en slecht uitproberen.' : key === 'mids' ? 'In de demo kun je hier niets veranderen.' : 'In de demo staan deze instellingen vast.') : null,
      body),
    ['week', 'gym', 'feest'].includes(key) ? lateLine('stick', key === 'week') : null,
  ];
}

function partName() {
  return [sField('Je naam of bijnaam', h('input', { type: 'text', maxlength: 20, autocomplete: 'nickname', value: state.settings.callName || '', placeholder: callName(),
    onchange: (e) => { state.settings.callName = e.target.value.trim(); save(); toast(callName() ? `Hoi ${callName()}!` : 'Bewaard'); } }),
  'Zo begroet de coach je op Vandaag. Laat je het leeg, dan gebruikt hij je voornaam uit intervals.icu.')];
}

function partRules() {
  return [
    h('h3', {}, 'Zwaar en rust'), h('ul', {},
      h('li', {}, h('b', {}, 'Zwaar: '), 'nooit twee dagen achter elkaar, tenzij je zelf schuift.'),
      state.settings.gymMode === 'none' ? null : h('li', {}, state.settings.gymMode === 'mat' ? [h('b', {}, 'Matoefeningen: '), 'licht en kort, dus op elke dag goed.'] : [h('b', {}, 'Kracht: '), 'op de dagen die jij kiest. Koos je niets, dan zoekt Bergop de beste dagen.'])),
    inj() ? h('h3', {}, `Je ${inj()}`) : null, inj() ? h('ul', {},
      h('li', {}, h('b', {}, 'Matig: '), `alleen rustig${['gym', 'mix', undefined].includes(state.settings.gymMode) ? ', met matoefeningen in plaats van gym' : ''}.`),
      h('li', {}, h('b', {}, 'Slecht: '), `niet ${runGoal() ? 'lopen' : state.settings.runOn ? 'fietsen of lopen' : 'fietsen'}, hooguit matoefeningen.`),
      inj() === 'rug' && !runOnly() ? h('li', {}, 'Klim zittend op een licht verzet en houd je onderrug recht.') : null) : null,
    h('h3', {}, 'Slaap en herstel'), h('ul', {},
      h('li', {}, h('b', {}, 'Eén signaal: '), 'een rustigere training. Kort geslapen, erg moe of een lage HRV.'),
      h('li', {}, h('b', {}, 'Twee signalen: '), 'een hersteldag.')),
    h('p', { class: 'hint' }, 'HRV is de variatie tussen je hartslagen. Je horloge meet die in je slaap.'),
    h('h3', {}, 'Na elke week'), h('ul', {},
      h('li', {}, h('b', {}, 'Veel minder gedaan: '), `de volgende week wordt lichter.${inj() ? ` Ook als je ${inj()} onrustig was.` : ''}`),
      h('li', {}, h('b', {}, 'Gedaan wat er stond: '), 'de zwaarte blijft gelijk.'),
      h('li', {}, h('b', {}, 'Meer gedaan en het ging goed: '), 'iets zwaarder.')),
  ];
}

function partWipe() {
  return [
      hasLink() ? h('ul', { class: 'wipe-l' },
        h('li', {}, h('b', {}, 'Weg: '), 'je plan, instellingen, check-ins en logboek, hier en in je intervals.icu-account. Ook de geplande trainingen vanaf vandaag en je plek op de gebruikerslijst.'),
        h('li', {}, h('b', {}, 'Blijft: '), 'al je activiteiten.'),
        h('li', {}, h('b', {}, 'Alleen uitloggen? '), 'Dat kan bij Koppeling met intervals.icu. Dan blijft je plan bewaard.'))
        : h('p', { class: 'small muted' }, 'Wist je plan, instellingen, check-ins en logboek op dit apparaat. Daarna begin je opnieuw.'),
      h('button', { class: 'btn danger', onclick: async (e) => {
        const b = e.currentTarget;
        if (!confirm(hasLink() ? 'Je hele plan wissen, ook uit je intervals.icu-account? Dit kan niet ongedaan worden gemaakt.' : 'Alles in deze app wissen? Dit kan niet ongedaan worden gemaakt.')) return;
        b.disabled = true; b.textContent = 'Bezig met wissen…';
        const again = () => { b.disabled = false; b.textContent = 'Alles wissen'; };
        try { if (!await wipeAll()) again(); } catch (err) {
          again(); api = makeApi();
          toast(`Wissen lukte niet helemaal. ${errorText(err.message)} Probeer het opnieuw.`, true);
        }
      } }, 'Alles wissen'),
  ];
}

// ---------------------------------------------------------------- wizard
// Dezelfde bouwstenen als het instellingenscherm, maar één onderwerp per stap, met uitleg.

// Eerst je plan zien, dan pas koppelen: wie Bergop nog niet kent, logt niet in bij iets wat hij niet kent.
const WIZ = [
  { title: 'Je doel', lead: () => (hasGoal() ? 'Hier werk je naartoe. Klopt het? Dan door.' : 'Waar wil je bovenkomen of finishen?'), body: () => [partGoal(),
    hasLink() ? null : h('p', { class: 'wiz-have' }, 'Heb je al een plan in Bergop? ', h('button', { type: 'button', class: 'linkbtn', onclick: toLogin }, 'Log in'))] },
  { title: 'Wie maakt je trainingen?', lead: 'Laat Bergop je schema maken, of blijf trainen met de app die je al hebt.', body: partPlanner },
  { title: 'Hoe fit ben je nu?', lead: () => (fitKnown() ? 'Dit vond Bergop in je ritten en lopen. Klopt het? Dan door.' : 'Je eerste weken passen bij wat je nu kunt. Je dagen kies je in de volgende stap.'), body: partFit, skip: otherPlan },
  { title: 'Je week', lead: 'Zo past je schema in je week. Later aanpassen kan altijd.', body: () => partWeek(), skip: otherPlan },
  { title: 'Je spullen en kracht', lead: 'Zo passen je trainingen bij wat je hebt.', body: () => [trainerField(), powerField(), gymField(), gymExtra(true)], skip: () => otherPlan() || (runGoal() && state.settings.bikeMode === 'none') },
  { title: 'Kracht erbij', lead: 'Sterker in de laatste kilometers, en minder kans op blessures.', body: () => [gymField(), gymExtra(true)], skip: () => otherPlan() || !(runGoal() && state.settings.bikeMode === 'none') }, // alleen lopen: dan valt er over een fiets niets te vragen
  { title: 'Nog iets?', lead: 'Alles hier mag leeg blijven. Je kunt het later bij Instellen aanpassen.', body: () => [partInjury(), h('h3', { class: 'wiz-sub' }, 'Een tocht of loop onderweg?'), partMids()] },
  { title: 'FTP en gewicht', lead: 'Voor je watt per kilo en de tijden op je tochtkaart.', body: partBody, skip: () => !otherPlan() || !hasLink() }, // zonder koppeling later, bij Instellen
 
  { title: 'FTP en gewicht', lead: () => `Weet je je FTP niet? Dat is het vermogen dat je een uur volhoudt. Laat hem dan leeg${inside() || state.settings.outdoorPower ? ': in de eerste weken doe je een test' : ''}.`, body: () => [...partBody(), ...partTrainer(), ...partWatch()], skip: () => otherPlan() || runGoal() || !hasLink() },
  { title: () => (otherPlan() ? 'Je dashboard staat klaar' : `Dit is je weg naar ${mainGoal().toWhat}`), lead: () => finaleLead(), body: partFinale, finale: true },
];

// Al een plan in je account (nieuw toestel, of net op je beginscherm gezet): meteen naar het inloggen.
function toLogin() {
  // Een doel van een half afgemaakt plan gaat niet mee: anders lijkt dat straks je echte plan.
  if (state.setup) { clearGoal(state.settings); state.settings.mids = []; cache.key = ''; }
  wiz = null; delete state.setup; save();
  const d = document.getElementById('wizard'); if (d) { d.close(); d.remove(); }
  openLink();
}

function finaleLead() {
  if (otherPlan()) return `Bergop telt af naar ${mainGoal().short} en houdt je ritten en lopen bij.`;
  const ws = weeks(); const n = weekCount(ws);
  return n ? `${n === 1 ? '1 week' : `${n} weken`}, vanaf ${dateFull(ws[0].start)}. ${mtnNote(ws)}` : '';
}
// Je langste training is korter dan je tocht. Zeg waarom dat klopt; is je doel krap, dan staat dat er al.
function longWhy(min) {
  const s = state.settings; const km = Number(s.eventKm) || 0; const run = runGoal();
  if (!min || !km || tooSoon() || (run ? km <= 30 || runTight() : km < 100 || tightNow())) return '';
  if (!run && (weeks()[0]?.total || 9) <= 4) return 'Zo kort van tevoren gaat het vooral om fris aan de start staan. Rijd de dag zelf rustig en eet op tijd; een kortere afstand is ook mooi.';
  return run ? 'De hele afstand vooraf lopen hoeft niet. Uitgeruste benen en goed eten doen de rest.' : 'De hele afstand vooraf rijden hoeft niet. Uitgeruste benen en goed eten doen de rest.';
}
// Al je lange ritten of lopen op volgorde, zoals ze in je schema staan.
const longList = () => weeks().flatMap((w) => weekPlan(w).days).flatMap((d) => d.sessions.filter((x) => x.spec.fn === (runGoal() ? 'runlong' : 'long') && d.date < state.settings.eventDate).map((x) => ({ date: d.date, min: make(x.spec).minutes }))).sort((a, b) => (a.date < b.date ? -1 : 1));
const longest = (list) => Math.max(0, ...list.map((x) => x.min));
const inMonth = (d) => new Date(`${d}T12:00`).toLocaleDateString('nl-NL', { month: 'long' });
// Wil je verder komen? Eén keer een voorstel voor meer tijd op je langste dag, met wat je lange rit daar echt van wordt.
// Geen oordeel over je doel: wie veel in de benen heeft, komt met weinig uren ook ver.
function moreNote(now) {
  const s = state.settings; if (otherPlan() || !now || tooSoon() || tooLate()) return null;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b); const run = runGoal(); const what = run ? 'loop' : 'rit';
  const box = (...x) => h('section', { class: 'reach', role: 'note' }, ...x);
  const x = wiz?.extra;
  if (x && same(x.avail, s.avail)) return box(h('p', {}, `${cap(extraWords(x.min))} extra op ${dayName(x.day)} staat erin.`),
    h('button', { type: 'button', class: 'linkbtn', onclick: () => { s.avail = x.old; wiz.extra = null; settingsChanged(); } }, 'Toch niet'));
  if (wiz?.freed && !s.longFit) return box(h('p', {}, `Je lange ${what} mag nu langer duren dan de tijd van die dag.`),
    h('button', { type: 'button', class: 'linkbtn', onclick: () => { s.longFit = true; wiz.freed = false; settingsChanged(); } }, 'Toch niet'));
  // Mag hij langer duren dan die dag? Dat vakje stond bij je dagen; helpt het echt, dan staat de keuze hier ook.
  const freeTop = wiz && s.longFit ? longWhen(Math.max(...s.avail.free.map((m) => Number(m) || 0))).top : 0;
  const free = freeTop >= now + 25 ? [h('p', { class: 'reach-or' }, `Mag je lange ${what} soms langer duren dan de tijd van die dag? Dan groeit hij tot ${fmtHours(freeTop)}.`),
    h('button', { type: 'button', class: 'btn', onclick: () => { s.longFit = false; wiz.freed = true; settingsChanged(); } }, `Lange ${what} mag langer`)] : null;
  const old = structuredClone(s.avail); const day = longDayOf(old.free.map((m) => Number(m) || 0)); let more = null;
  for (const min of [60, 90]) {
    if (old.free[day] + min > 360) break;
    const add = (list) => list.map((m, i) => (i === day ? (Number(m) || 0) + min : m)); const avail = { free: add(old.free), kids: Number(old.kids[day]) ? add(old.kids) : old.kids };
    s.avail = avail; cache.key = ''; const top = longest(longList()); s.avail = old; cache.key = '';
    if (top >= now + 25) { more = { min, top, avail }; break; }
  }
  const btn = (text) => h('button', { type: 'button', class: 'btn', onclick: () => { if (wiz) wiz.extra = { old, avail: more.avail, min: more.min, day }; s.avail = more.avail; settingsChanged(); } }, text);
  // Een grote stap: eerst de waardering, dan de twee getallen naast elkaar, en meteen wat je kunt doen. Nooit "te ver" of "te weinig".
  const rt = run ? runTight() : reach({ ...s, holidays: s.holidays ?? true }, today()); const big = run ? !!rt : !!rt && !rt.ok && tooFar(rt);
  if (big) {
    const kms = (EVENTS.find((e) => e.name === s.eventName)?.routes || []).map((r) => Number(r.km)).filter((k) => k < Number(s.eventKm)); const km = run ? null : shorterRide(rt) || (kms.length ? Math.min(...kms) : null);
    const short = km ? rideBtn(km) : null; if (short) { short.className = 'linkbtn'; short.textContent = `Kies ${kmText(km)} km`; }
    return box(h('h3', {}, 'Mooi dat je hiervoor gaat!'),
      h('p', {}, `${kmText(s.eventKm)} km is een flinke uitdaging. Je bouwt nu op naar een lange ${what} van ${fmtHours(now)}. ${more ? `Met ${extraWords(more.min)} extra op ${dayName(day)} wordt dat ${fmtHours(more.top)}, en dan sta je sterker aan de start.` : 'Elke lange training brengt je dichterbij.'}`),
      more ? btn(`${cap(extraWords(more.min))} extra op ${dayName(day)}`) : null,
      ...((rest) => (more && rest.length ? [h('details', { class: 'reach-more' }, h('summary', {}, 'Andere mogelijkheden'), rest)] : rest))([free, short ? h('p', { class: 'hint' }, 'Liever een kortere afstand? ', short) : null].filter(Boolean)));
  }
  return more || free ? box(h('h3', {}, 'Wil je verder komen?'), more ? [h('p', {}, `Je langste ${what} is nu ${fmtHours(now)}. Met ${extraWords(more.min)} extra op ${dayName(day)} wordt dat ${fmtHours(more.top)}.`), btn('Ja, voeg toe')] : null, free) : null;
}
// Het slot van de wizard: je seizoen tekent zich als klim, met waar je mee begint.
function partFinale() {
  if (!hasGoal()) return [];
  const s = state.settings; const out = [];
  const art = goalBoardArt(); if (art) out.push(h('div', { class: 'wiz-board' }, art, h('p', {}, h('b', {}, `Nog ${daysBetween(today(), s.eventDate)} dagen`), cap(dateFull(s.eventDate))))); // het bord dat je koos
  const peak = wideWiz() ? null : goalPeak({ finale: true }); // dezelfde berg als in stap 1 en op Vandaag; op een laptop staat hij ernaast
  if (peak) { out.push(peak); if (wiz) wiz.drawn = true; }
  const tight = reachNote();
  out.push(tight, soonNote());
  const f = otherPlan() ? null : firstTraining();
  const longs = otherPlan() ? [] : longList(); const max = longest(longs); const top = longs.filter((x) => x.min === max).pop(); // even lang: de laatste, dan ben je op je best
  const grows = top && longs[0].min + 10 <= top.min; const there = longs.find((x) => x.min === max); // de eerste keer dat je er bent
  out.push(h('dl', { class: 'wiz-facts' },
    f ? [h('dt', {}, f.sess.sport === 'Run' ? 'Je eerste loop' : 'Je eerste rit'), h('dd', {}, h('b', {}, cap(dateFull(f.date))), `${showName(f.sess.name)}, ${fmtHours(f.sess.minutes).replace(' ', '\u00a0')}`)] : null,
    grows ? [h('dt', {}, `Zo groeit je lange ${runGoal() ? 'loop' : 'rit'}`), h('dd', {}, h('b', {}, `Van ${fmtHours(longs[0].min)} naar ${fmtHours(top.min)}`), inMonth(longs[0].date) === inMonth(there.date) ? `In ${inMonth(there.date)}` : `Van ${inMonth(longs[0].date)} naar ${inMonth(there.date)}`)] : top ? [h('dt', {}, runGoal() ? 'Langste loop' : 'Langste rit'), h('dd', {}, h('b', {}, fmtHours(top.min)), cap(dateFull(top.date)))] : null,
    art ? null : [h('dt', {}, 'Tot de start'), h('dd', {}, h('b', {}, `${daysBetween(today(), s.eventDate)} dagen`), cap(dateFull(s.eventDate)))]));
  if (!tight) out.push(moreNote(max));
  if (top && !tight && longWhy(top.min)) out.push(h('p', { class: 'hint' }, longWhy(top.min)));
  out.push(startNote(true)); // nu je conditie bekend is
  if (adviceFits()) out.push(h('p', { class: 'hint' }, 'Na 2 tot 3 weken krijg je advies over hoe je je doel het beste haalt.'));
  if (!hasLink()) out.push(h('p', { class: 'hint' }, otherPlan() ? 'Koppel hierna intervals.icu, dan zie je hier je ritten en lopen.' : 'Wil je de trainingen op je Garmin of Wahoo? Dat koppel je op het volgende scherm.'));
  return out;
}

let wiz = null; // { step } zolang de wizard open is
const wideWiz = () => innerWidth >= 1000; // op een laptop: links je berg, rechts de vragen
// Op een laptop blijft je berg de hele tijd naast de vragen staan.
function wizSide(st, ...head) {
  const fin = !!st.finale; const peak = !hasGoal() ? null : st.title === 'Je week' ? goalPeak({ live: true }) : goalPeak({ finale: fin });
  if (fin && wiz) wiz.drawn = true;
  return h('div', { class: 'wiz-side' }, wordmark(), ...head, peak);
}

// keep: het doel van een lopend plan. Sluit je de wizard zonder nieuw doel, dan komt dat terug.
function openWizard() {
  listSport.goal = null; listSport.mid = null;
  if (state.wizardDone && hasGoal() && !state.setup && !state.settings.example) {
    wiz = { step: 0, keep: goalOf(state.settings) }; renderWizard(); // er is al een plan: alleen nalopen
  } else startSetup(state.setup?.step || 0);
}
// Een nieuw schema groeit met je mee. Een schema dat al liep, blijft zoals het was tot je daar zelf voor kiest.
function startSetup(step, own = false) { if (!state.setup) { state.settings.daysOpen = true; state.settings.busyOwn = false; state.settings.perWeek = null; state.settings.spare = null; dayWas = {}; state.settings.avail = structuredClone(DEFAULT_SETTINGS.avail); state.settings.gymMode = 'none'; state.settings.gymOpen = true; state.settings.powerOpen = true; state.settings.gymDays = []; state.settings.matDays = []; state.settings.gymFix = '2020-01-06'; state.settings.longFit = true; } // kracht kies je zelf, niets staat al aan
  state.settings.grow ||= '2020-01-06'; state.settings.holidays ??= true; // feestdagen meteen vrij, zodat de berg in de wizard al klopt
  cache.key = ''; state.setup = { step: Math.min(step, WIZ.length - 1) }; save(); wiz = { step: state.setup.step, own }; render(); }

// "Terug" in de wizard: naar de vorige vraag, en vanaf de eerste vraag dicht.
function wizBack() { const b = document.querySelector('#wizard .wiz-nav > .btn:not(.primary)'); if (b) b.click(); else closeWizard(); }
function closeWizard() {
  if (wiz?.keep && !hasGoal()) { Object.assign(state.settings, wiz.keep); wiz = null; settingsChanged(); }
  wiz = null;
  state.wizardDone = true; save();
  const d = document.getElementById('wizard');
  if (d) { d.close(); d.remove(); }
  if (document.activeElement === document.body) { const top = document.querySelector('main .hero-day'); if (top) { top.tabIndex = -1; top.focus({ preventScroll: true }); } else focusHead($main.querySelector('h2, h1')); } // de knop waar je begon, is er niet meer
  if (reloadDue) setTimeout(reloadIfQuiet, 4000); // de nieuwe versie wachtte op de wizard
  // Zonder doel en zonder koppeling is er niets te zien: terug naar de voorpagina. Zonder herladen, dat flitst.
  if (!hasLink() && !hasGoal()) {
    try { sessionStorage.removeItem('bergop.landed'); } catch { /* privémodus */ }
    openLanding(); focusHead(document.querySelector('.landing h1'));
  }
}

function renderWizard() {
  // Een nieuw loopschema heeft alleen fietsritten als je zegt dat je wilt fietsen, of als je de laatste tijd al fietste.
  if (state.setup && runGoal() && !state.settings.bikeAsked) {
    const cycles = data.acts.some((a) => isTrainRide(a) && (a.start_date_local || '') > addDays(today(), -42));
    Object.assign(state.settings, { bikeAsked: true, ...(state.settings.bikeMode === 'days' ? {} : { bikeMode: cycles ? 'auto' : 'none' }) }); cache.key = ''; save();
  }
  let d = document.getElementById('wizard');
  if (!wiz) return;
  if (state.setup) setOrder(true, true); // zodra je doel er is: de berg blijft dan in elke stap gelijk, en is precies die op Vandaag
  if (!d) {
    d = h('dialog', { id: 'wizard', class: 'wizard', 'aria-labelledby': 'wiz-t' });
    d.addEventListener('cancel', (e) => { e.preventDefault(); closeWizard(); });
    document.body.append(d);
    modal(d); for (let i = 0; i < wiz.step; i++) pushOver(); // ga je halverwege verder, dan kun je ook stap voor stap terug
  }
  // wiz.step wijst in WIZ; stappen die niet bij je keuze horen, tellen niet mee.
  const steps = WIZ.filter((x) => !x.skip?.()); const n = steps.length;
  const at = Math.max(0, steps.indexOf(WIZ[wiz.step])); const st = steps[at]; const last = at === n - 1;
  const go = (k) => {
    d.querySelectorAll(':scope > .toast').forEach((x) => x.remove()); // een oude melding hoort niet bij de volgende stap
    wiz.step = WIZ.indexOf(steps[Math.min(n - 1, Math.max(0, at + k))]);
    if (state.setup) { state.setup = { step: wiz.step }; save(); }
    if (k > 0) pushOver();
    renderWizard(); d.scrollTop = 0;
  };
  // Ontbreekt er iets, dan staat dat bij het veld zelf.
  const miss = (el, text) => {
    d.querySelectorAll('.miss-t').forEach((x) => x.remove()); d.querySelectorAll('.miss').forEach((x) => x.classList.remove('miss'));
    if (!el) return toast(text, true);
    el.classList.add('miss');
    // Ontbreekt de datum ook, dan kleurt die mee.
    if (el.matches('input[type=text]')) { const dt = d.querySelector('.wiz-body input[type=date]'); if (dt && !dt.value && !dt.closest('details')) dt.classList.add('miss'); }
    el.before(h('p', { class: 'miss-t', role: 'alert' }, text));
    el.scrollIntoView({ block: 'center' }); (el.matches('input, select') ? el : el.querySelector('[role=radio], button, input, select'))?.focus({ preventScroll: true });
  };
  const top = d.scrollTop;
  d.classList.toggle('finale', !!st.finale);
  const toasts = [...d.querySelectorAll(':scope > .toast')];
  const same = d.dataset.step === String(wiz.step); d.dataset.step = wiz.step;
  const wide = wideWiz(); d.classList.toggle('split', wide);
  const head = [h('h2', { id: 'wiz-t', tabindex: '-1' }, typeof st.title === 'function' ? st.title() : st.title),
    h('p', { class: 'wiz-lead' }, typeof st.lead === 'function' ? st.lead() : st.lead)];
  keepPlace(d, () => d.replaceChildren(...toasts, ...(wide ? [wizSide(st, ...head)] : []),
    h('div', { class: 'wiz-top' },
      h('p', { class: 'wiz-n' }, `Stap ${at + 1} van ${n}`),
      h('button', { class: 'linkbtn', onclick: closeWizard }, 'Sluiten')),
    h('div', { class: 'wiz-bar', role: 'progressbar', 'aria-valuemin': 1, 'aria-valuemax': n, 'aria-valuenow': at + 1, 'aria-label': 'Voortgang' },
      steps.map((_, i) => h('span', { class: i <= at ? 'on' : null }))),
    ...(wide ? [] : head), ...(!wide && st.title === 'Je week' && hasGoal() ? [goalPeak({ live: true })].filter(Boolean) : []),
    h('div', { class: 'wiz-body' }, st.body()),
    h('div', { class: 'wiz-nav' },
      at > 0 ? h('button', { class: 'btn', onclick: () => go(-1) }, 'Vorige') : h('span'),
      h('button', { class: 'btn primary', onclick: () => {
        // Zonder doel is er geen plan: dat zeggen we hier, niet pas aan het eind.
        if ((at === 0 || last) && (!hasGoal() || (!otherPlan() && !weeks().length))) {
          if (at) go(-at);
          const far = [...d.querySelectorAll('.wiz-body select.pick-route')].find((x) => !x.value && !x.closest('details'));
          if (!hasGoal() && !wiz.own && far) { miss(far, 'Kies nog je afstand'); return; }
          const when = d.querySelector('.wiz-body input[type=date]');
          if (hasGoal() && when) { miss(when, state.settings.eventDate < today() ? 'Deze datum is al geweest. Kies een datum die nog komt.' : 'Je doel valt vóór de start van je plan. Pas een van de twee aan.'); return; }
          miss([...d.querySelectorAll('.wiz-body input[type=text], .wiz-body input[type=date]')].find((x) => !x.value && !x.closest('details')) || d.querySelector('.wiz-body select, .wiz-body input'), hasGoal() ? 'Je doel valt vóór de start van je plan. Pas een van de twee aan.' : state.settings.eventName ? 'Vul ook de datum in' : wiz.own ? 'Vul de naam en de datum in' : 'Kies eerst je tocht of loop'); return;
        }
        const far = at === 0 && wiz.own && !Number(state.settings.eventKm) && d.querySelector('.wiz-body input[type=number]');
        if (far) { miss(far, 'Vul ook de afstand in'); return; }
        if (state.setup && st.body === partFit && !fitReady()) {
          const el = [...d.querySelectorAll('.wiz-body [role=radiogroup]')].find((x) => !x.closest('details') && !x.querySelector('[aria-checked=true]'));
          miss(el || d.querySelector('.wiz-body .field'), runGoal() ? 'Kies eerst hoeveel je nu loopt' : el?.getAttribute('aria-labelledby') === 'now-q' ? 'Kies ook je langste rit' : 'Kies eerst hoeveel je sport'); return;
        }
        // Een tocht gekozen maar nog geen afstand: anders verdwijnt je tussendoel zonder dat je het merkt.
        const route = d.querySelector('.pick-mid .pick-route');
        if (route && !route.value) return miss(route, 'Kies nog de afstand, dan telt hij mee');
        // Een eigen tussendoel zonder naam telt niet mee: dat merk je hier, niet pas op je berg.
        const bare = d.querySelector('.pick-mid') && (state.settings.mids || []).find((g) => g.draft && !g.name?.trim());
        if (bare) { if (midOpen !== bare) { midOpen = bare; renderWizard(); } return miss(d.querySelector('.mid-edit input'), 'Vul nog een naam in, dan telt hij mee. Of tik op Weghalen.'); }
        if (state.setup && st.title === 'Je week' && state.settings.daysOpen) return miss(d.querySelector('.day-pick'), 'Tik minstens één dag aan');
        // Twee vragen die je schema echt anders maken: die vullen we niet voor je in.
        const open = state.setup && ['tr-q', 'pm-q', 'gym-q'].map((q) => d.querySelector(`.wiz-body [aria-labelledby=${q}]`)).find((x) => x && !x.querySelector('[aria-checked=true]'));
        if (open) return miss(open, open.getAttribute('aria-labelledby') === 'gym-q' ? 'Tik er één aan. Geen kracht? Kies dan Geen' : 'Kies ja of nee');
        const g = state.settings; const box = d.querySelector('.wiz-body .field:has([aria-labelledby=gym-q]) ~ .field');
        if (state.setup && ['Kracht erbij', 'Je spullen en kracht'].includes(st.title) && box && !g.gymOpen && g.gymMode !== 'none' && !g.gymDays?.length && !(g.gymMode === 'mix' && g.matDays?.length)) return miss(box, 'Tik minstens één dag aan. Toch geen kracht? Kies dan Geen');
        const hurts = d.querySelector('.inj-pick'); if (hurts && !hurts.value) return miss(hurts, 'Kies je blessure, of tik op Nee');
        if (!last) return go(1);
        const fresh = !!state.setup;
        if (fresh) state.settings.holidays ??= true; // een nieuw schema houdt feestdagen vrij; uit te zetten bij Instellen
        delete state.setup;
        if (fresh && !otherPlan()) said('short', timeSig('short', phaseNow(today()))); // over je tijd ging het net al
        if ([updateFit(), updateReady()].some(Boolean)) save();
        closeWizard(); if (fresh) setOrder(true); // een nieuw plan heeft meteen je eigen volgorde
        tab = 'vandaag'; render(); focusHead($main.querySelector('.hero-day') || $main.querySelector(HEAD_TAGS));
        if (fresh && !state.demo) { schedulePush(); lastAutoSync = 0; autoSync(); }
      } }, last ? (otherPlan() ? 'Naar mijn dashboard' : 'Naar mijn plan') : 'Volgende'))), same);
  d.scrollTop = same ? top : 0; // na een wijziging op dezelfde plek blijven
  if (!same) d.querySelector('#wiz-t').focus({ preventScroll: true }); // een voorlezer begint bij de nieuwe vraag
  roving(d);
}

const VIEWS = { vandaag: viewToday, week: viewWeekTab, plan: viewPlan, voortgang: viewProgress, logboek: viewProgress, instellingen: viewSettings };

$nav.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  tab = b.dataset.tab;
  setPage = null; // Instellen begint altijd bij het menu
  if (tab === 'week') { openDay = null; viewWeek = null; } // via het menu kom je altijd bij deze week
  render();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') { if (pushTimer && !signedOut) { clearTimeout(pushTimer); pushState(); } splashSeen(); return; } // je laatste wijziging gaat nog mee
  if (!document.querySelector('dialog[open]')) splash({ back: true }); // alleen als je een uur weg was
  lookVersion(); if (fewActs()) { connsAt = 0; checkConns(); lookForActs(true); }
  if (data.loadedAt && Date.now() - data.loadedAt > 3 * 60e3) loadData(); else { touchedAt = Date.now(); lookForPlan(true).then(checkWeight); }
});

// Nieuwe versie: een app op het beginscherm komt na het wegleggen terug zonder te herladen.
// Daarom zoekt hij bij terugkomen naar een nieuwe versie en herlaadt hij zichzelf zodra die er
// is. Staat er een venster open (zoals de wizard), dan wacht het herladen tot de volgende keer.
const returning = /[?&](code|error)=/.test(location.search);
let loggingIn = returning;
let reloadDue = false;
function reloadIfQuiet() {
  // Ook niet tijdens het inloggen: de code van intervals.icu werkt maar één keer.
  if (loggingIn || document.querySelector('dialog[open]')) { reloadDue = true; return; }
  leaving = true;
  location.reload();
}
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // De eerste keer is de eigen eerste installatie; elke keer daarna is een nieuwe versie.
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) reloadIfQuiet(); hadController = true; });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (reloadDue) return reloadIfQuiet();
      reg.update().catch(() => {});
    });
  }).catch(() => {});
}

// Voor de tests en om te debuggen.
window.kbm = { get state() { return state; }, get data() { return data; }, weeks, weekPlan, dayPlan, materialize, syncRange, loadData, lookForPlan, linkWith, render };

if (state.demo && !hasGoal()) { state.demo = false; save(); } // een demo zonder doel heeft niets te laten zien
if (hasLink() && state.settings.example) dropExample(); // gekoppeld en toch nog een voorbeelddoel
// Tot versie 109 kon de demo meetellen in je eigen plan. Zonder koppeling zijn er geen ritten, dus dan was dat het.
if (!hasLink() && !state.demo && !state.keyGone && !state.cloudSeen && state.settings.fit?.length) { state.settings.fit = []; state.settings.ready = []; }
// Terug van "Inloggen met intervals.icu": eerst de code omruilen, dan pas laden.
if (returning) {
  loginReturn().then((ok) => {
    loggingIn = false;
    if (!ok) loadData();
    else if (reloadDue) setTimeout(reloadIfQuiet, 4000); // de nieuwe versie wachtte op het inloggen
  });
}
else { checkGate(); loadData(); } // meteen vragen of je nog mag, dan valt het antwoord nog tijdens het openingsscherm
// De landingspagina komt terug tot je echt begonnen bent: gekoppeld, of een eigen doel met de
// wizard doorlopen. Rondkijken in de demo telt niet. Binnen één sessie zie je hem één keer.

const ownPlan = hasLink() || ((state.wizardDone || state.keyGone) && hasGoal() && !state.settings.example);
let landed = false;
try { landed = !!sessionStorage.getItem('bergop.landed'); } catch { /* privémodus */ }
const firstVisit = !ownPlan && !returning && (!landed || !hasGoal()); // zonder doel altijd de landingspagina
const leaveLanding = (fn) => (...a) => { try { sessionStorage.setItem('bergop.landed', '1'); } catch { /* privémodus */ } fn(...a); };
function startFromLanding(ev, r) {
  const s = state.settings;
  const wasDemo = state.demo;
  if (s.example) { clearGoal(s); s.eventSport = 'Ride'; s.mids = []; delete s.example; } // het voorbeeld uit de demo gaat weg
  state.demo = false; if (wasDemo) dropDemoData();
  if (ev && r) {
    Object.assign(s, {
      eventName: ev.name, eventShort: ev.short, eventSport: ev.sport || 'Ride', eventDate: ev.date, eventKm: r.km, eventHm: r.hm ?? '',
      summitName: r.summit?.name ?? ev.summit?.name ?? '', summitAlt: r.summit?.alt ?? ev.summit?.alt ?? null,
    });
  } else if (EVENTS.some((x) => x.name === s.eventName)) clearGoal(s); // zelf een doel maken: de velden staan meteen open
  settingsChanged();
  tab = 'vandaag'; render();
  if (wasDemo) loadData();
  startSetup(0, !ev);
}
function openLanding(ready) {
  showLanding({
    ready,
    onStart: leaveLanding(startFromLanding),
    onDemo: leaveLanding((ev, r) => { useExample(ev, r); state.demoPick = true; save(); tab = 'vandaag'; render(); }),
    onLogin: leaveLanding(openLink),
  });
}
if (firstVisit) { openLanding(splash({ first: true })); newsOnce(false); }
else if (returning) splashSeen(); // terug van het inloggen: geen openingsscherm
else splash().then(() => newsOnce(ownPlan)); // wie al bezig is: kort
document.body.classList.remove('boot'); // vanaf hier staat er iets echts
lookVersion();
