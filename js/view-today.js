// Vandaag, met de berg, de coach en de knoppen van de dag.
// Wat de schermen delen (je plan, je gegevens, tekenen en opslaan), staat in app.js.
import { EFFORTS, beatDrop, charge, effortOf, heavyFeel, warmTest } from './analysis.js';
import { wordmark } from './brand.js';
import { LIMITS, corrected, noteDay, ownLimits, questions, speaks, widen } from './check.js';
import { easeLine, freshLine, greeting, plainReason, proudLine, restLine, roughly, scoreWord, sleptWell, versus } from './coach.js';
import { addDays, dateFull, dateNice, dayLong, dayShort, daysBetween, weekStart } from './dates.js';
import {
  PHASES, RUG, adapt, assess, didEnough, generateWeek, goodFor, hardBlock, hardFn, indoorLimit, injuryKinds, injuryWord, isExtraAct, isGymAct,
  isHiddenAct, isLongFn, isRideAct, isRunAct, isRunFn, isShortRide, isTrainRide, midGoals, otherWay, planSkip, rugKey, weekFor,
} from './engine.js';
import { EVENTS } from './events.js';
import { cheer, corner, feestOn } from './feest.js';
import { installBar } from './install.js';
import { drawMountain, goalInfo } from './mountain.js';
import { board } from './signs.js';
import { barChart, h, hash, num, profileChart, s as svgEl } from './ui.js';
import { NEWS, newsDue, newsLog, versionLabel } from './version.js';
import { fmtHours, make } from './workouts.js';
import {
  $main, HEAD_TAGS, Inj, QUALITY_FNS, actsBy, api, byHand, cache, calOn, cap, card, change, checkins, chip, climbTip, data, dayPlan, demoMem, didGoal,
  dropTick, earlyWhy, extName, focusHead, ftp, goalWord, handRide, hasGoal, hasGold, hasLink, hrvBaseline, inj, inside, kmText, latestWell, leaving,
  levelFor, loadData, log, materialize, otherPlan, planApp, plusBtn, plusChip, plusWeeks, quiet, r5, render, restNow, rhrBaseline, rugOn, runAnalysis,
  runGoal, save, sessionRow, setOpenDay, setTab, setTick, setViewWeek, showName, signedOut, state, statusOf, store, strayOn, strayText, syncRange, tab,
  termOf, typeOf, plainShow, tickedActs, toast, today, trainsFor, trekCard, unit, versionState, viewWeek, weekPlan, weeks, wellBy, withMin,
} from './app.js';
import { canRouvy, canRun, easierBtns, easyWeek, hurtNow, rideDone, rideOf, rouvyWhy, swapBtns } from './view-change.js';
import { askSheet, dayCard, dayGoals, openCourse, span } from './view-course.js';
import { adviceFits, early, goalCard, noGym, weekCount } from './view-plan.js';
import { CONNECT_URL, INFO, chevron, infoBtn, infoDialog, modal, setSetPage, settingsChanged } from './view-settings.js';
import { holidayCard, leadCard, moveGym, moveMenu, moveRide, said, shortOption, timeCard } from './view-time.js';
import { gymTip, insideBtn, lastRideNote, longerBlock, progressCard, shownMin, weekFacts } from './view-week.js';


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
const openLink = () => { setTab('instellingen'); setSetPage('link'); render(); scrollTo(0, 0); focusHead($main.querySelector('.set-head h2')); };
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
      tomorrow = h('button', { type: 'button', class: 'next-row', onclick: () => { setViewWeek(weekStart(tm.date)); setOpenDay(tm.date); setTab('week'); render(); jumpTo('.day:has([aria-expanded=true])'); } },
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
  const about = [typeOf(main.name) || null, term || null, first ? `je eerste ${main.sport === 'Run' ? 'loop' : 'rit'}` : null, asked ? 'gepland' : null, main.sport === 'Ride' && main.kind !== 'event' ? (main.indoor ? 'binnen' : 'buiten') : null, main.changed ? (main.spec?.extra ? 'extra' : 'aangepast') : null].filter(Boolean).join(', ');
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
  h('button', { type: 'button', class: 'btn primary', onclick: () => { setViewWeek(lead.week.start); setOpenDay(lead.date); setTab('week'); render(); } }, 'Bekijk je eerste week'));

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
  const go = (k) => { setViewWeek(addDays(start, k * 7)); render(); };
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
    const way = (p) => { const x = p.ride ? make(p.ride) : null; const mat = 'gym' in p ? p.gym : before.find((y) => y.slot === 'gym'); if (!x && mat) return `Doe alleen de ${(mat.fn || mat.kind) === 'gym' ? 'kracht' : 'matoefeningen'}`; return x ? `Doe de ${plainShow(x.name).toLowerCase()}` : 'Neem een rustdag'; };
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
  const showGoals = only ? () => openCourse(only) : plain ? () => { setTab('plan'); render(); $main.querySelector(HEAD_TAGS)?.focus(); } : () => goalsSheet(goals.map(goal), maps.length);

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

// ---------------------------------------------------------------- korter, langer, rustiger of feller
// Je training zelf bijstellen. De grenzen staan in lengthRange; pas na "Pas aan" verandert er iets.
let freshToday = true; // je herstel van vandaag is in orde (gezet door het scherm Vandaag)
let restToday = ''; // de datum waarop de coach streng rust adviseert

// Een ander bestand kan deze waarden niet zelf zetten, dus dat gaat hierlangs.
const setWideAt = (v) => { wideAt = v; };
const setWideTimer = (v) => { wideTimer = v; };

export {
  CHEER, actName, actRow, adviceFor, adviceNow, anywaySheet, besideBtn, besides, callName, canAnyway, canExtra, canLate, climbs, clockHour,
  dismissedLevel, doneFor, extraBtn, extraText, feest, firstTraining, formWord, freshToday, goalBoard, goalBoardArt, hero, journey, jumpTo, keepDay,
  limitCard, linkLine, mainGoal, meter, midShort, mineBtn, monthCard, monthClimb, mountain, near5, newsOnce, openLink, pickFor, proud, recentCard,
  resetWeek, restToday, setRole, setWideAt, setWideTimer, shut, skipAhead, tile, timeOn, trained, undoDay, viewToday, viewWeekOther, weekDone, weekMin,
  wideAt, wideTimer,
};
