import { VERDICT_TEXT, analyzeRide, beatOn, ftpKnown, heavyFeel, lateBlocks, lessRested, nextAdj, power, readiness, swapAdj, worn } from './analysis.js';
import { DemoApi, IntervalsApi, ftpFromAthlete, lthrFromAthlete, runLthrFromAthlete } from './api.js';
import { wordmark } from './brand.js';
import { judgeBlocks, longBlocks } from './check.js';
import { addDays, dateFull, dateNice, dayLong, daysBetween, dow, isDay, localToday, weekStart } from './dates.js';
import { lastWeight, pickWeight } from './dayplan.js';
import {
  DEFAULT_SETTINGS, MAIN_KM, RUG, applyOverrides, backEase, earlyRestAt, fitAt, fitFrom, furthest, generateWeek, goalLand, goalReady, goldRides,
  growsAt, hardFn, injuryWord, isEbike, isExtraAct, isGymAct, isHiddenAct, isLongFn, isRideAct, isRunAct, isRunFn, isRunGoal, isTrainRide, kmStep,
  longFrom, lvlCap, midGoals, noPlus, ownStart, plusOf, racePace, reach, readyAt, reviewWeek, rideStep, runEaseFrom, season, sessionDone, setGold,
  setTurn, startLevel, terrain, volumeFrom, weekFor,
} from './engine.js';
import { EVENTS } from './events.js';
import { exerciseSheet } from './exercises.js';
import { askGate, gateUrl, leaveGate, tellWiped } from './gate.js';
import { showLanding, splash, splashSeen } from './landing.js';
import { fits } from './rouvy.js';
import { merge } from './samen.js';
import { ZONES, h, hash, num, profileChart, stepZone, zoneSplit } from './ui.js';
import { VERSION, VERSION_NOTE, checkVersion, versionLabel } from './version.js';
import { HIIT, calName, fmtHours, goldName, hrBand, make, paceText, plainName, setRideContext } from './workouts.js';
import { hurtNow, rideDone, rideOf } from './view-change.js';
import { refreshDay, span, toBody } from './view-course.js';
import { enough, noGym, ranLess, viewPlan } from './view-plan.js';
import { fold, viewProgress } from './view-progress.js';
import {
  FEW, LOGIN_FAIL, NOW_MINS, SET_PAGES, TRAINER_APPS, checkConns, clearGoal, fewActs, infoBtn, infoIcon, keepPast, linkWith, login, loginReturn,
  lookForActs, modal, ownGym, planFirst, pushHere, pushOver, raceWords, ranLine, setAsDrawn, setConnsAt, setLinkMsg, setPage, setSetPage, setWeekTick,
  settingsChanged, showSet, viewSettings,
} from './view-settings.js';
import { said } from './view-time.js';
import { jumpTo, mainGoal, midShort, mountain, newsOnce, openLink, setRole, setWideAt, setWideTimer, timeOn, trained, viewToday, wideAt, wideTimer } from './view-today.js';
import { fitHero, onceHint, shownMin, viewWeekTab } from './view-week.js';
import { closeWizard, openWizard, renderWizard, startSetup, wideWiz, wiz, wizBack } from './wizard.js';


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
    if (st.gold && !isDay(st.gold)) { delete st.gold; delete st.goldAt; } // de poort geeft straks de goede dag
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
  setLinkMsg(null); render(); renderWizard();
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
  setAsDrawn(JSON.stringify(state.settings));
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
  state[key] = { ...state[key] }; if (on) state[key][date] = true; else delete state[key][date]; if (on && tab === 'week') setWeekTick(Date.now());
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
const plainShow = (name) => { const n = plainName(rawName(name)); if (n === 'Lange rit' && /^Lange rit \d+'/.test(name)) return 'Rustige rit'; /* onder een uur is hij niet lang */ return n.match(RUN_SETS)?.[1] || n; };
// Met goud zie je de naam van de training zelf, net als in je kalender. typeOf: de gewone naam, die er dan klein bij staat.
const goldOf = (name) => (hasGold() ? goldName(rawName(name)) : '');
const showName = (name) => goldOf(name) || plainShow(name);
const typeOf = (name) => (goldOf(name) ? plainShow(name) : '');
// De vakterm, klein erbij, als die anders is dan de gewone naam.
const termOf = (name) => { const raw = rawName(name); return raw === plainShow(name) || raw === 'Lange rit' || /^(Gym: |Hardlopen$)/.test(raw) ? '' : raw; };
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
  const seen = [];
  for (const b of sess.blocks) {
    // Dezelfde reeks nog een keer: één regel in plaats van alles opnieuw.
    const key = JSON.stringify([b.title, b.n, b.steps]); const again = !isRun && !feel && !hr && !(b.n > 1) && b.steps.length > 3 && b.steps.every((st) => st.from == null && st.c === b.steps[0].c) && seen.includes(key); seen.push(key);
    if (again) {
      const ps = b.steps.map((st) => st.p); const w = (p) => Math.round((p * f) / 100);
      rows.push(h('tr', { class: 'bt' }, h('th', { colspan: cols, scope: 'rowgroup' }, STEP_PLAIN[b.title] || b.title, h('span', { class: 'rep' }, 'nog een keer'))),
        h('tr', {}, h('td', { class: 'bx todo' }, h('div', { class: 'go mix', style: `--mix:linear-gradient(0deg,${b.steps.map((st, i, l) => `var(--z${stepZone({ ...st, title: b.title }, isRun).id}) ${Math.round((i / l.length) * 100)}% ${Math.round(((i + 1) / l.length) * 100)}%`).join(',')})` }, h('span', { class: 'what' }, unit(`${ps.length} stapjes, ${w(ps[0])} tot ${w(ps[ps.length - 1])}\u00a0W`)), h('span', { class: 'long' }, unit(minutesLabel(b.steps.reduce((n, st) => n + st.m, 0)))))), cad(b.steps[0])));
      continue;
    }
    rows.push(h('tr', { class: 'bt' }, h('th', { colspan: cols, scope: 'rowgroup' }, isRun && b.title === 'Tempo' ? 'Tempoblok' : b.title === 'Rustig' && !isRun && b.steps.every((st) => st.p <= 50) ? 'Even bijkomen' : STEP_PLAIN[b.title] || b.title, b.n > 1 ? h('span', { class: 'rep' }, `${b.n} keer`) : null)));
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
    const steps = (table) => (bare || flat ? table : h('details', { class: 'more steps', open: false }, h('summary', {}, 'Bekijk de stappen'), table));
  const plan = steps(h('table', { class: `sched${feel || hr ? ' by-feel' : ''}` },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, feel || hr ? 'Zo voelt het' : 'Vermogen'), hr && !feel ? h('th', { scope: 'col', class: 'w' }, 'Hartslag') : null, rpm ? h('th', { scope: 'col', class: 'rpm' }, 'Cadans') : null)),
      h('tbody', {}, rows)));
  return h('div', { class: 'detail' },
    h('figure', { class: 'profile-fig' }, bare ? null : profileChart(sess.blocks, { ftp: f, run: isRun }),
      h('div', { class: 'zbar', role: 'img', 'aria-label': 'Tijd per zone' },
        used.map((z) => h('span', { class: `zb z${z.id}`, style: `flex:${split[z.id]}` }))),
      h('figcaption', { class: 'zlegend' }, used.map((z) => h('span', {},
        h('i', { class: `swatch z${z.id}` }), `${z.name} `, h('b', {}, `${pct[z.id]}%`))))),
    said.filter((x) => !folds.includes(x)),
    bare || flat ? acts : null,
    plan, tips,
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
// De naam die in je kalender en op je trainer staat, als die anders is. Alleen voor de dagen die Bergop daar al in zet.
const termLine = (date, sess) => (!goldOf(sess.name) && termOf(sess.name) && date >= today() && date <= addDays(today(), 13) && (hasLink() || state.demo) && state.settings.autoSync !== false ? h('p', { class: 'sess-term' }, `In je kalender: ${termOf(sess.name)}`) : null);
function sessionRow(date, sess, { detail = false, acts = null, bare = false, lone = false } = {}) {
  const [st, cls] = statusOf(date, sess);
  const ran = ranInstead(date, sess);
  const dur = shownMin(date, sess);
  const where = sess.sport === 'Ride' && sess.kind !== 'event' && !ran ? (sess.indoor ? 'binnen' : 'buiten') : null;
  const isRun = sess.sport === 'Run';
  const label = [!ran && typeOf(sess.name) ? typeOf(sess.name) : ran ? 'Lopen' : sess.spec?.mid ? 'Tussendoel' : isRun && sess.kind === 'long' ? 'Lange duurloop' : sess.kind === 'long' && sess.minutes < 60 ? 'Rustig' : isRun && sess.kind === 'event' ? 'De wedstrijd' : sess.kind === 'quality' && !sess.hard ? 'Afwisselende training' : KIND_NAME[sess.kind]].filter((x) => !(lone && x === showName(sess.name)));
  const kind = cap([...label, lone && innerWidth >= 1000 && dur ? fmtHours(dur) : null, where].filter(Boolean).join(', ')) + (sess.changed ? (sess.spec?.extra ? ', extra' : ', aangepast') : '');
  const tick = bare && date === today() && !hasLink() ? null : tickBox(date, sess); // zonder koppeling staat die knop al onder je berg
  const full = detail && sess.kind !== 'event' && date >= today() ? workoutDetail(sess, acts, bare) : null;
  const inside1 = tick && innerWidth >= 1180 && full?.querySelector?.('.profile-fig') && !bare ? (full.append(tick), true) : false; // op een laptop staan alle knoppen bij elkaar, naast de tekening
  return h('article', { class: `sess k-${sess.kind}${detail ? ' big' : ''}` },
    bare ? h('header', { class: 'sess-load' }, h('div', {}, h('h3', {}, innerWidth >= 1000 && sess.blocks ? `${showName(sess.name)}, stap voor stap` : sess.sport === 'Ride' || sess.sport === 'Run' ? [showName(sess.name), sess.minutes ? `, ${fmtHours(sess.minutes)}` : ''] : 'De oefeningen'), typeOf(sess.name) ? (innerWidth >= 1000 ? null : h('p', { class: 'sess-term' }, typeOf(sess.name))) : termLine(date, sess)), h('p', {}, `belasting ${sess.load}`, infoBtn('load'))) : h('header', { class: 'sess-head' },
      h('div', { class: 'sess-main' },
        h('p', { class: 'sess-kind' }, kind, sess.plus && !lone ? [' ', plusChip(sess)] : null, !lone && st !== 'gepland' && st !== 'vandaag' ? [' ', chip(st, cls)] : null),
        lone ? null : h('h3', { class: 'sess-name' }, ran ? `Loop in plaats van ${plainShow(sess.name).toLowerCase()}` : showName(sess.name)),
        termLine(date, sess)),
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
addEventListener('resize', () => {
  clearTimeout(wideTimer);
  setWideTimer(setTimeout(() => {
    if (wiz && document.getElementById('wizard')?.classList.contains('split') !== wideWiz()) { setWideAt(innerWidth); renderWizard(); return; }
    if (innerWidth === wideAt || !['vandaag', 'plan', 'voortgang'].includes($main.dataset.tab) || !$main.querySelector('.mtn') || document.querySelector('dialog[open]') || document.activeElement?.matches('input, select, textarea')) return;
    setWideAt(innerWidth); render();
  }, 250));
});
setInterval(() => lookForActs(), 60e3);
window.addEventListener('popstate', (e) => {
  const left = here; here = e.state;
  const over = [...document.querySelectorAll('dialog[open]:not(#wizard)')].pop();
  if (over) { if (over.dispatchEvent(new Event('cancel', { cancelable: true }))) over.close(); else pushOver(); return; }
  if (wiz) { wizBack(); return; }
  if (left?.over) { history.back(); return; }
  const key = SET_PAGES[e.state?.set] ? e.state.set : null; const to = e.state?.tab || (key ? 'instellingen' : firstTab);
  if (!firstTab) return;
  if (to !== tab && VIEWS[to]) { tab = shownTab = to; setSetPage(key); if (to === 'week') { openDay = null; viewWeek = null; } render(); return; } // terug naar het scherm waar je was
  if (tab === 'instellingen' && key !== setPage) showSet(key);
});

const VIEWS = { vandaag: viewToday, week: viewWeekTab, plan: viewPlan, voortgang: viewProgress, logboek: viewProgress, instellingen: viewSettings };

$nav.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  tab = b.dataset.tab;
  setSetPage(null); // Instellen begint altijd bij het menu
  if (tab === 'week') { openDay = null; viewWeek = null; } // via het menu kom je altijd bij deze week
  render();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') { if (pushTimer && !signedOut) { clearTimeout(pushTimer); pushState(); } splashSeen(); return; } // je laatste wijziging gaat nog mee
  if (!document.querySelector('dialog[open]')) splash({ back: true }); // alleen als je een uur weg was
  lookVersion(); if (fewActs()) { setConnsAt(0); checkConns(); lookForActs(true); }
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

// Een ander bestand kan deze waarden niet zelf zetten, dus dat gaat hierlangs.
const setApi = (v) => { api = v; };
const setHere = (v) => { here = v; };
const setLastAutoSync = (v) => { lastAutoSync = v; };
const setOpenDay = (v) => { openDay = v; };
const setState = (v) => { state = v; };
const setTab = (v) => { tab = v; };
const setViewWeek = (v) => { viewWeek = v; };

export {
  $main, $nav, EARLY, FAM_NAME, FAM_PLAIN, FEEL, HEADS, HEAD_TAGS, Inj, KEY_GONE, QUALITY_FNS, actsBy, adjustedLvl, anaStore, analysisOf, api,
  autoSync, banner, basePlan, byHand, cache, calOn, cap, capFor, card, change, checkins, chip, climbTip, data, dayPlan, demoMem, demoRug, detectedHead,
  didGoal, dropExample, dropTick, earlyWhy, easyFeel, emptyAccount, errorText, extName, extraWeeks, fact, feelText, fitLine, focusHead, freshState,
  ftp, goalWord, handRide, handSess, hasGoal, hasGold, hasLink, headName, headUnit, here, hrvBaseline, inj, inside, keepPlace, keepRhythm, kmText,
  landLine, landed, latestWell, leaving, levelFor, listNl, loadData, log, logout, lthr, makeApi, materialize, nextMonday, openDay, openLanding,
  otherPlan, pickedWeight, pinRest, planApp, plusBlock, plusBtn, plusChip, plusHint, plusWeeks, pushTimer, quiet, r5, ranInstead, readyLine, realPlan,
  reloadDue, reloadIfQuiet, render, restNow, rhrBaseline, roving, rugOn, runAnalysis, runGoal, runTerm, save, schedulePush, sessionRow, setApi,
  setHere, setLastAutoSync, setOpenDay, setOrder, setState, setTab, setTick, setViewWeek, showName, signedOut, state, statusOf, store, strayOn,
  strayText, syncLater, syncRange, tab, termOf, typeOf, plainShow, tickedActs, timeLine, timeSecs, toast, today, touch, trainsFor, trekCard, unit, updateFit, updateReady,
  updateRest, useExample, versionState, viewWeek, weekPlan, weeks, weightNow, wellBy, wipeAll, withMin, wtCheckText,
};
