// De coach: bouwt het seizoen en de weken, en past ze aan op je rug, je herstel
// en wat je echt gereden hebt. Alles hier is puur rekenwerk zonder netwerk of
// opslag, zodat het met tests te controleren is.

import { addDays, dow, weekStart, weeksBetween, month, daysBetween } from './dates.js';

export const DEFAULT_SETTINGS = {
  // Blessure waar de coach rekening mee houdt. Uit = geen blessureveld en geen blessureregels.
  injury: { on: false, kind: 'rug', name: '' }, // standaard geen blessure; de wizard vraagt het
  eventName: 'Kitzbüheler Radmarathon',
  eventDate: '2027-09-05',
  eventShort: 'Kitzbühel', // korte naam voor labels
  eventKm: 216,
  eventHm: 4400,
  summitName: 'Horn', // de top waar je naartoe rijdt; leeg = de korte naam
  summitAlt: 1670, // finish bij het Alpenhaus (echtsteil.at)
  planStart: '2027-01-04',
  ftp: null, // leeg: de app neemt je FTP uit intervals.icu
  weight: null, // leeg: de app neemt je gewicht uit intervals.icu
  // Drukke weken: minder tijd, binnen op de trainer. never = zelf per week aanwijzen in Week.
  kidsMode: 'never', // never | alternate | always
  busyWeeks: {}, // weekstart -> true (druk) of false (vrij), afwijkend van het ritme
  kidsAnchor: '2027-01-04', // een maandag waarop een kidsweek begint
  avail: {
    kids: [0, 60, 0, 60, 0, 60, 90], // minuten per dag, ma t/m zo, binnen op de trainer
    free: [0, 60, 0, 60, 0, 75, 150],
  },
  gymMode: 'gym', // 'gym' sportschool, 'mat' thuis alleen core, 'none' geen
  gymDays: [0, 2],
  matDays: [], // bij gymMode 'mix': de dagen dat je thuis op de mat traint
  runOn: false, // hardlopen: op runDays vervangt een rustige loop de rustige rit
  runDays: [3],
  runMin: 30, // 30, 45 of 60
  athleteId: '0',
  // Tussendoel: een toertocht onderweg. De datum is een aanname; zet hem goed zodra hij bekend is.
  // Tussendoelen: toertochten onderweg. De lange ritten groeien ernaartoe, de week erna is herstel.
  mids: [{ name: 'Amstel Gold Race', date: '2027-04-17', km: 150 }],
  trainerApp: 'mywhoosh', // mywhoosh | zwift | rouvy | geen
  headUnit: 'auto', // fietscomputer: auto (uit je ritten) | garmin | wahoo | anders
  autoSync: true,
  outdoorPower: false, // vermogensmeter op de buitenfiets? Zo niet, dan intervallen binnen
};

// Hoe lang je onderweg bent op een toertocht, grof: 25 km/u inclusief stops.
export const eventMinutes = (km) => Math.round(((km / 25) * 60) / 15) * 15;
export const MAIN_KM = 216;
export const MAIN_HM = 4400;

export const PHASES = {
  basis: { name: 'Basis', goal: 'Duurvermogen en een sterke romp. Veel Z2, één rustige kwaliteitstraining per week.' },
  opbouw: { name: 'Opbouw', goal: 'Sweet spot en drempel: je FTP omhoog. Twee kwaliteitstrainingen per week.' },
  specifiek: { name: 'Specifiek', goal: 'Lange ritten en lange klimblokken, zoals op de dag zelf. In vrije weken groeit de lange rit naar ongeveer 70% van de tocht, hooguit 6 uur.' },
  taper: { name: 'Taper', goal: 'Minder volume, scherp blijven. Je komt fris aan de start.' },
  race: { name: 'Eventweek', goal: 'Openers, rust en de tocht.' },
};

const r5 = (m) => Math.max(5, Math.round(m / 5) * 5);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mod = (a, n) => ((a % n) + n) % n;
const round2 = (x) => Math.round(x * 100) / 100;

export const HARD_KINDS = new Set(['quality', 'long', 'test', 'event']);
const hardFn = (fn, phase) => {
  if (['tempo', 'sweetspot', 'threshold', 'vo2', 'climb', 'ramptest', 'horntest', 'event'].includes(fn)) return true;
  if (fn === 'long') return phase !== 'basis';
  return false;
};

// ---------------------------------------------------------------- seizoen

export function season(settings) {
  if (!settings.eventDate || !settings.planStart) return []; // nog geen doel: nog geen plan
  const start = weekStart(settings.planStart);
  const evW = weekStart(settings.eventDate);
  const n = weeksBetween(start, evW) + 1;
  if (n <= 0) return [];
  const weeks = [];
  for (let i = 0; i < n; i++) {
    const fromEnd = n - 1 - i;
    const phase = fromEnd === 0 ? 'race' : fromEnd === 1 ? 'taper' : fromEnd <= 9 ? 'specifiek' : fromEnd <= 19 ? 'opbouw' : 'basis';
    const ws = addDays(start, i * 7);
    const ov = settings.busyWeeks?.[ws];
    const kids = ov != null ? ov : settings.kidsMode === 'always' ? true
      : settings.kidsMode === 'never' ? false
      : mod(weeksBetween(settings.kidsAnchor, ws), 2) === 0;
    weeks.push({ idx: i, number: i + 1, start: ws, end: addDays(ws, 6), phase, kids });
  }
  // Week binnen de fase, herstelweken (elke 4e week) en het niveau binnen de fase.
  const byPhase = {};
  for (const w of weeks) (byPhase[w.phase] ||= []).push(w);
  for (const list of Object.values(byPhase)) {
    let hardIdx = 0;
    list.forEach((w, k) => {
      w.phaseWeek = k;
      w.phaseLen = list.length;
      w.recovery = ['basis', 'opbouw', 'specifiek'].includes(w.phase) && k % 4 === 3;
      w.hardIdx = hardIdx;
      if (!w.recovery) hardIdx++;
      w.lvl = Math.min(3, Math.floor(w.hardIdx / 2));
      const p = w.phaseLen > 1 ? k / (w.phaseLen - 1) : 0;
      w.factor = w.recovery ? 0.6
        : { basis: 0.75 + 0.15 * p, opbouw: 0.88 + 0.12 * p, specifiek: 1, taper: 0.65, race: 0.4 }[w.phase];
      w.factor = round2(w.factor);
    });
  }
  // Tussendoelen: die week een mini-taper rond de tocht, de week erna herstel,
  // en in de weken ervoor groeit de lange rit naar de afstand toe.
  const midIdx = [];
  for (const g of midGoals(settings)) {
    const mi = weeks.findIndex((w) => w.start === weekStart(g.date));
    if (mi < 0 || weeks[mi].mid || ['race', 'taper'].includes(weeks[mi].phase)) continue;
    weeks[mi].mid = true; weeks[mi].midGoal = g; weeks[mi].recovery = false;
    midIdx.push(mi);
  }
  for (const mi of midIdx) {
    const nx = weeks[mi + 1];
    if (nx && !nx.mid && !['race', 'taper'].includes(nx.phase)) { nx.recovery = true; nx.factor = 0.6; }
  }
  for (const mi of midIdx) {
    for (let k = 1; k <= 6; k++) {
      const w = weeks[mi - k];
      if (!w || w.mid) break;
      if (w.toMid && w.toMid <= k) continue; // een dichterbij tussendoel gaat voor
      w.toMid = k; w.toMidKm = weeks[mi].midGoal.km;
      if (k <= 2) w.recovery = false;
    }
  }
  // FTP-test in de eerste gewone (geen herstel-)week van basis, opbouw en specifiek.
  for (const ph of ['basis', 'opbouw', 'specifiek']) {
    const w = weeks.find((x) => x.phase === ph && !x.recovery && !x.mid);
    if (w) w.ftpTest = true;
  }
  if (isKitz(settings)) pickHornWeeks(weeks);
  return weeks;
}

// Horn-test: de slotklim van Kitzbühel (7,1 km, 870 hm) drie keer op de trainer, om te
// voelen hoe hij is en te zien of je vooruitgaat. Doelmomenten: halverwege Opbouw, begin
// Specifiek en zo laat mogelijk maar minstens 4 weken voor de tocht. Valt zo'n week op een
// herstelweek, een FTP-test of rond een tussendoel, dan de dichtstbijzijnde gewone week.
// Altijd minstens 3 weken tussen twee tests; is er geen plek, dan valt er een af.
export const isKitz = (s) => /kitzb/i.test(`${s.eventName || ''} ${s.eventShort || ''}`);
function pickHornWeeks(weeks) {
  const last = weeks.length - 1;
  const ok = (w) => ['opbouw', 'specifiek'].includes(w.phase) && !w.recovery && !w.mid && !w.ftpTest
    && !(w.toMid && w.toMid <= 1) && last - w.idx >= 4;
  const op = weeks.filter((w) => w.phase === 'opbouw');
  const sp = weeks.filter((w) => w.phase === 'specifiek');
  const targets = [op.length ? op[Math.floor(op.length / 2)].idx : null, sp.length ? sp[0].idx : null, last - 4];
  const chosen = [];
  for (const t of targets) {
    if (t == null) continue;
    // Liefst geen drukke week: de test duurt bijna anderhalf uur. Alleen als het niet anders kan.
    const free = (w) => ok(w) && chosen.every((c) => Math.abs(c - w.idx) >= 3);
    const near = (a, b) => Math.abs(a.idx - t) - Math.abs(b.idx - t) || a.idx - b.idx;
    const best = weeks.filter((w) => free(w) && !w.kids).sort(near)[0] || weeks.filter(free).sort(near)[0];
    if (best) chosen.push(best.idx);
  }
  for (const i of chosen) weeks[i].hornTest = true;
}

// De tussendoelen als lijst, gesorteerd op datum. Leest ook de oude losse velden.
export function midGoals(settings) {
  const list = Array.isArray(settings.mids) ? settings.mids
    : settings.midDate ? [{ name: settings.midName, date: settings.midDate, km: settings.midKm }] : [];
  return list.filter((g) => g && g.date).map((g) => ({ name: g.name || 'Tussendoel', date: g.date, km: Number(g.km) || 150 }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function weekFor(weeks, date) {
  const ws = weekStart(date);
  return weeks.find((w) => w.start === ws) || null;
}

// ---------------------------------------------------------------- een week

function longTarget(week, settings) {
  if (week.kids || week.recovery) return 0;
  if (week.toMid) {
    // Naar de tussentocht toe: de lange rit groeit naar ongeveer 75% van de verwachte tijd.
    const goal = eventMinutes(week.toMidKm || 150) * 0.75;
    const t = goal * (1 - (week.toMid - 1) * 0.12);
    return Math.round(Math.max(150, t) / 15) * 15;
  }
  // De langste rit groeit naar ongeveer 70% van de verwachte tijd van de tocht, hooguit 6 uur.
  const cap = Math.min(360, Math.max(150, Math.round((eventMinutes(settings.eventKm || MAIN_KM) * 0.7) / 15) * 15));
  if (week.phase === 'specifiek') return Math.min(cap, 180 + 30 * week.hardIdx);
  if (week.phase === 'opbouw') return Math.min(cap, 210, 150 + 15 * week.hardIdx);
  return 0;
}

// Welke HIIT past bij welke fase. De app wisselt per week, zodat het niet steeds hetzelfde is.
export const HIIT_BY_PHASE = {
  basis: ['4020', '3030', 'tabata'],
  opbouw: ['3030', 'overunder', 'vo2short', 'pyramid', '4020'],
  specifiek: ['overunder', 'pyramid', '3030', 'vo2short'],
  taper: ['3030'],
};
export const hiitFor = (week, k = 0) => {
  const list = HIIT_BY_PHASE[week.phase] || HIIT_BY_PHASE.basis;
  return { fn: 'hiit', v: list[(week.number + k * 2) % list.length] };
};

// Kwaliteitstrainingen per week. In kidsweken (weinig tijd, binnen) kort en fel: HIIT.
function qualityFns(week) {
  if (week.recovery) return [];
  const h = week.hardIdx;
  if (week.kids) {
    switch (week.phase) {
      case 'basis': return [h % 2 ? hiitFor(week) : 'tempo'];
      case 'opbouw': return [hiitFor(week, 0), h % 2 ? 'sweetspot' : hiitFor(week, 1)];
      case 'specifiek': return [hiitFor(week, 0), 'sweetspot'];
      case 'taper': return [hiitFor(week)];
      default: return [];
    }
  }
  switch (week.phase) {
    case 'basis': return [h >= 4 && h % 2 ? 'sweetspot' : h % 3 === 2 ? hiitFor(week) : 'tempo'];
    case 'opbouw': return ['sweetspot', h % 2 ? hiitFor(week) : 'threshold'];
    case 'specifiek': return ['climb', h % 2 ? hiitFor(week) : 'sweetspot'];
    case 'taper': return ['sweetspot'];
    default: return [];
  }
}

export function generateWeek(week, settings, level = 1) {
  const type = week.kids ? 'kids' : 'free';
  const f = week.factor * level * goalScale(settings);
  const days = [...Array(7)].map((_, d) => {
    const date = addDays(week.start, d);
    const winter = [10, 11, 12, 1, 2, 3].includes(month(date));
    return {
      date, d,
      avail: settings.avail[type][d] || 0,
      indoor: week.kids || (d < 5 && winter),
      sessions: [],
    };
  });
  const base = { lvl: week.lvl, phase: week.phase };
  const add = (day, slot, spec) => day.sessions.push({ slot, spec: { ...base, indoor: day.indoor, ...spec } });

  if (week.phase === 'race') {
    const evIdx = dow(settings.eventDate);
    const before = days.filter((x) => x.d < evIdx && x.avail >= 30);
    const last = before.filter((x) => x.d === evIdx - 1)[0] || before[before.length - 1];
    if (last) add(last, 'ride', { fn: 'openers', min: 40 });
    const earlier = before.filter((x) => last && x.d <= last.d - 2);
    if (earlier.length) add(earlier[earlier.length - 1], 'ride', { fn: 'z2', min: Math.min(60, earlier[earlier.length - 1].avail) });
    add(days[evIdx], 'ride', { fn: 'event', name: settings.eventName, km: settings.eventKm || MAIN_KM, hm: Number(settings.eventHm) || 0, top: settings.summitName || '', indoor: false });
    return { week, days };
  }

  if (week.mid) return midWeek(week, days, settings, add);

  const usable = days.filter((x) => x.avail >= 30);
  if (!usable.length) return { week, days };

  // Lange rit: het weekenddag met de meeste tijd (bij gelijk de zondag).
  const weekend = usable.filter((x) => x.d >= 5);
  const pool = weekend.length ? weekend : usable;
  const longDay = pool.reduce((a, b) => (b.avail >= a.avail ? b : a));
  let longMin = r5(longDay.avail * f);
  const target = longTarget(week, settings);
  if (target) longMin = Math.max(longMin, target);
  if (week.kids) longMin = Math.min(longMin, 120);
  if (week.recovery) longMin = Math.min(longMin, 120);
  if (week.phase === 'taper') longMin = Math.min(longMin, 150);
  if (week.phase === 'basis' && !week.toMid) longMin = Math.min(longMin, longDay.avail);
  longMin = Math.max(60, longMin);
  add(longDay, 'ride', { fn: 'long', min: longMin });

  // Is de lange rit langer dan je normale tijd (zomer), dan de rest van de week
  // lichter: één kwaliteitstraining en korte rustige ritten.
  const bigLong = longMin > longDay.avail + 30;

  // Kwaliteit: nooit twee zware dagen achter elkaar.
  const hard = new Set(hardFn('long', week.phase) ? [longDay.d] : []);
  const fns = bigLong ? qualityFns(week).slice(0, 1) : qualityFns(week);
  const cands = usable.filter((x) => x !== longDay && x.avail >= 45).sort((a, b) => b.avail - a.avail || a.d - b.d);
  const qDays = [];
  for (const item of fns) {
    const q = typeof item === 'string' ? { fn: item } : item;
    const day = cands.find((x) => !qDays.includes(x) && !hard.has(x.d - 1) && !hard.has(x.d + 1) && !hard.has(x.d));
    if (!day) break;
    qDays.push(day);
    hard.add(day.d);
    let min = Math.min(day.avail, Math.max(60, r5(day.avail * f)));
    if (week.kids) min = Math.min(min, 90);
    if (week.phase === 'taper') min = Math.min(min, 60);
    if (q.fn === 'hiit') min = 35;
    // Zonder vermogensmeter buiten zijn intervallen op % FTP niet goed te rijden: dan binnen op de trainer.
    add(day, 'ride', { ...q, min, ...(settings.outdoorPower ? {} : { indoor: true }) });
  }
  // FTP-test in de eerste week van basis, opbouw en specifiek.
  if (week.ftpTest && qDays.length) {
    const s = qDays[0].sessions.find((x) => x.slot === 'ride');
    s.spec = { ...s.spec, fn: 'ramptest', indoor: true };
  }
  // Horn-test op de kwaliteitsdag met de meeste tijd (die staat vooraan).
  if (week.hornTest && qDays.length) {
    const s = qDays[0].sessions.find((x) => x.slot === 'ride');
    s.spec = { ...s.spec, fn: 'horntest', indoor: true };
  }

  // Overige dagen: rustige rit.
  let first = true;
  for (const day of usable) {
    if (day === longDay || qDays.includes(day)) continue;
    let min = Math.min(day.avail, r5(day.avail * f));
    if (week.kids) min = Math.min(min, 75);
    if (bigLong) min = Math.min(min, 45);
    if (min < 30) continue;
    add(day, 'ride', { fn: week.recovery && first ? 'recovery' : 'z2', min });
    first = false;
  }

  placeRuns(week, days, settings, new Set([longDay, ...qDays]), hard, add);

  // Gym: nooit op de dag vóór een zware training of lange rit (spierpijn).
  // Liefst op een rustige dag; lukt dat niet, dan na de rit op een zware dag.
  // gymMode: 'gym' = sportschool (kracht en core), 'mat' = thuis alleen core, 'mix' = per dag
  // sportschool (gymDays) of thuis (matDays), 'none' = geen.
  const mode = settings.gymMode || 'gym';
  const easyWeek = week.recovery || week.phase === 'taper';
  const isHard = (d) => hard.has(d);
  const taken = new Set();
  let left = mode === 'none' ? 0 : week.phase === 'taper' ? 1 : Infinity;
  const place = (prefs, fn) => {
    const allowed = (d) => fn === 'mat' || !isHard(d + 1);
    const best = (d) => fn === 'mat' || (!isHard(d) && !isHard(d + 1));
    for (const pref of prefs) {
      if (left <= 0) return;
      let d = pref;
      if (!best(d) || taken.has(d)) {
        const score = (x) => (best(x) ? 0 : 10) + days[x].sessions.length + Math.abs(x - pref) / 10;
        const alt = [...Array(7).keys()].filter((x) => allowed(x) && !taken.has(x)).sort((a, b) => score(a) - score(b));
        d = alt.length ? alt[0] : null;
      }
      if (d == null) continue;
      taken.add(d); left--;
      add(days[d], 'gym', { fn });
    }
  };
  if (mode === 'mix') {
    place(settings.gymDays || [], easyWeek ? 'mat' : 'gym');
    place(settings.matDays || [], 'mat');
  } else {
    place(settings.gymDays || [], mode === 'mat' || easyWeek ? 'mat' : 'gym');
  }
  return { week, days };
}

// Vaste loopdagen: een rustige loop in plaats van de rustige rit van die dag. Nooit op een
// zware dag of de dag van de lange rit; dan schuift hij naar een andere rustige rit, liefst
// niet naast een zware dag of een andere loop. Past dat niet, dan vervalt hij die week.
function placeRuns(week, days, settings, keyDays, hard, add) {
  if (!settings.runOn || week.phase === 'taper') return;
  const runs = new Set();
  const free = (x) => !keyDays.has(x) && !runs.has(x.d);
  const wish = [...new Set(settings.runDays || [])];
  const put = (day) => {
    const want = week.recovery ? 30 : clamp(Number(settings.runMin) || 30, 20, 60);
    day.sessions = day.sessions.filter((x) => x.slot !== 'ride');
    add(day, 'ride', { fn: 'run', min: day.avail >= 30 ? Math.min(want, day.avail) : want, indoor: false });
    runs.add(day.d);
  };
  const moved = [];
  for (const d of wish) if (free(days[d])) put(days[d]); else moved.push(d);
  for (const d of moved) {
    const score = (x) => (hard.has(x.d + 1) ? 2 : 0) + (runs.has(x.d - 1) || runs.has(x.d + 1) ? 3 : 0) + Math.abs(x.d - d) / 10;
    const alt = days.filter((x) => free(x) && x.sessions.some((s) => s.slot === 'ride')).sort((a, b) => score(a) - score(b))[0];
    if (alt) put(alt);
  }
}

// Hardlopen in plaats van een rit: dezelfde plek in het schema, rustig, hooguit een uur.
export const RUN_MINS = [30, 45, 60];
export const runSpec = (spec, min) => ({ fn: 'run', min: clamp(min, 20, 60), lvl: spec.lvl, phase: spec.phase, indoor: false });
export const suggestRunMin = (rideMin) => (rideMin > 45 ? 45 : 30);

// De week van de tussentocht: vroeg in de week nog één keer kort scherp,
// de dag ervoor openers, de tocht zelf, daarna rustig losfietsen.
function midWeek(week, days, settings, add) {
  const g = week.midGoal;
  const ev = dow(g.date);
  const before = days.filter((x) => x.d < ev && x.avail >= 30);
  const last = before[before.length - 1];
  if (last) add(last, 'ride', { fn: 'openers', min: 40 });
  const early = before.filter((x) => last && x.d <= last.d - 2);
  if (early.length) add(early[0], 'ride', { fn: 'sweetspot', min: Math.min(60, early[0].avail) });
  add(days[ev], 'ride', { fn: 'event', name: g.name, km: g.km, mid: true, main: settings.eventShort || 'de grote tocht', indoor: false });
  const after = days.find((x) => x.d > ev && x.avail >= 30);
  if (after) add(after, 'ride', { fn: 'recovery', min: 45 });
  if (ev >= 3 && settings.gymMode !== 'none') add(days[0], 'gym', { fn: 'mat' });
  return { week, days };
}

// Overrides: { 'YYYY-MM-DD': { ride?: spec|null, gym?: spec|null } }. null = overgeslagen.
export function applyOverrides(weekPlan, overrides = {}) {
  const days = weekPlan.days.map((day) => {
    const ov = overrides[day.date];
    if (!ov) return { ...day, skipped: [] };
    const skipped = [];
    let sessions = day.sessions.slice();
    for (const slot of ['ride', 'gym']) {
      if (!(slot in ov)) continue;
      const had = sessions.find((s) => s.slot === slot);
      sessions = sessions.filter((s) => s.slot !== slot);
      if (ov[slot] === null) { if (had) skipped.push(had); }
      else sessions.push({ slot, spec: ov[slot], changed: !ov.frozen }); // frozen: vastgelegd, niet aangepast
    }
    return { ...day, sessions, skipped };
  });
  return { ...weekPlan, days };
}

// ---------------------------------------------------------------- hoe sta je ervoor

// De rug vul je in als goed, matig of slecht. Intern blijft het een getal, zodat
// de regels (en oude check-ins op de schaal 1-10) gewoon blijven werken.
export const RUG = {
  goed: { value: 2, label: 'Goed', hint: 'niets of bijna niets te merken' },
  matig: { value: 5, label: 'Matig', hint: 'stijf of gevoelig, wel te doen' },
  slecht: { value: 8, label: 'Slecht', hint: 'bewegen gaat moeizaam' },
};
export const rugKey = (n) => (n == null ? null : n >= 6 ? 'slecht' : n >= 4 ? 'matig' : 'goed');

// Soorten blessure. Bij "anders" kies je zelf het woord.
export const INJURY_KINDS = ['rug', 'knie', 'heup', 'schouder', 'nek', 'enkel', 'anders'];
export function injuryWord(settings) {
  const i = settings.injury;
  if (!i || i.on === false) return null;
  if (i.kind === 'anders') return (i.name || '').trim().toLowerCase() || 'blessure';
  return i.kind || 'rug';
}

// Hoe zwaar is je doel? Kitzbühel (216 km, 4.400 hm) telt als 1. Een kleiner doel
// vraagt minder uren per week, met een ondergrens: fit worden blijft het doel.
export function goalScale(settings) {
  const km = Number(settings.eventKm) || MAIN_KM;
  const hm = Number(settings.eventHm) || 0;
  const demand = km / 25 + hm / 1000; // uren rijden plus een uur per 1000 hoogtemeters
  const ref = MAIN_KM / 25 + MAIN_HM / 1000;
  return Math.round(Math.min(1, Math.max(0.65, 0.55 + 0.45 * (demand / ref))) * 100) / 100;
}

// c: { rug, hrv, hrvBase, sleepH, tsb }
export function assess(c) {
  const red = [];
  const amber = [];
  if (c.rug != null) {
    const L = c.label ? c.label[0].toUpperCase() + c.label.slice(1) : 'Rug';
    if (c.rug >= 6) red.push(`${L} slecht`);
    else if (c.rug >= 4) amber.push(`${L} matig`);
  }
  if (c.hrv && c.hrvBase) {
    const drop = 1 - c.hrv / c.hrvBase;
    if (drop >= 0.15) amber.push(`HRV ${Math.round(drop * 100)}% onder je gemiddelde`);
  }
  // Zonder HRV (Vivoactive 4) is je rusthartslag het signaal: 5 slagen of meer boven normaal.
  if (!c.hrv && c.rhr && c.rhrBase && c.rhr - c.rhrBase >= 5) amber.push(`Rusthartslag ${Math.round(c.rhr - c.rhrBase)} slagen hoger dan normaal`);
  if (c.sleepH != null && c.sleepH < 6) amber.push(`Kort geslapen (${c.sleepH.toFixed(1).replace('.', ',')} u)`);
  if (c.tsb != null) {
    if (c.tsb < -30) red.push(`Erg vermoeid (vorm ${Math.round(c.tsb)})`);
    else if (c.tsb < -20) amber.push(`Vermoeid (vorm ${Math.round(c.tsb)})`);
  }
  const level = red.length || amber.length >= 2 ? 'rood' : amber.length ? 'oranje' : 'groen';
  const title = { groen: 'Train zoals gepland', oranje: 'Rustiger aan vandaag', rood: 'Herstel gaat voor' }[level];
  return { level, title, reasons: [...red, ...amber] };
}

// Wat moet er vandaag anders? Geeft { ride?, gym?, reason } in overrides-vorm, of null.
export function adapt(day, verdict, rug) {
  if (verdict.level === 'groen') return null;
  const ride = day.sessions.find((s) => s.slot === 'ride');
  const gym = day.sessions.find((s) => s.slot === 'gym');
  const out = {};
  const why = verdict.reasons.join(', ');
  if (verdict.level === 'stop') {
    if (ride) out.ride = null;
    if (gym) out.gym = null;
    return Object.keys(out).length ? { ...out, reason: `${verdict.title}: ${why}` } : null;
  }
  if (ride && ride.spec.fn === 'run') {
    // Lopen geeft meer klappen dan fietsen: bij een zeurende blessure of rood niet lopen, anders kort.
    if (verdict.level !== 'oranje' || (rug != null && rug >= 4)) out.ride = null;
    else if (ride.spec.min > 30) out.ride = { ...ride.spec, min: 30 };
  } else if (ride && ride.spec.fn !== 'event') {
    const isHard = hardFn(ride.spec.fn, ride.spec.phase);
    if (verdict.level === 'oranje') {
      if (ride.spec.fn === 'long') out.ride = { ...ride.spec, fn: 'z2', min: Math.min(150, r5(ride.spec.min * 0.6)) };
      else if (isHard) out.ride = { ...ride.spec, fn: 'z2', min: Math.min(ride.spec.min, 75) };
    } else if (rug != null && rug >= 6) {
      out.ride = null;
    } else {
      out.ride = { ...ride.spec, fn: 'recovery', min: 40 };
    }
  }
  if (gym && gym.spec.fn === 'gym') out.gym = { ...gym.spec, fn: 'mat' };
  return Object.keys(out).length ? { ...out, reason: why } : null;
}

// ---------------------------------------------------------------- wat is er gedaan

export const isRideAct = (a) => /ride/i.test(a.type || '');
export const isRunAct = (a) => /run/i.test(a.type || '');
export const isGymAct = (a) => /weight|workout|strength|yoga|pilates/i.test(a.type || '');

export function sessionDone(session, acts) {
  if (session.spec.fn === 'event') return acts.some(isRideAct);
  if (session.slot === 'gym') return acts.some(isGymAct);
  // Een loop telt voor een geplande loop of een rustige rit, niet voor een zware of lange rit.
  return acts.some(isRideAct) || (['run', 'z2', 'recovery'].includes(session.spec.fn) && acts.some(isRunAct));
}

// Voorstellen voor gemiste trainingen deze week.
// days: weekdagen na overrides; actsBy: { date: [activiteiten] }; isHardSpec: (spec) => bool
export function suggestFixes(days, actsBy, today, handled = {}) {
  const out = [];
  const hardOn = (date) => {
    const day = days.find((x) => x.date === date);
    if (!day) return false;
    const acts = actsBy[date] || [];
    if (date < today) return acts.some((a) => isRideAct(a) && (a.icu_training_load || 0) >= 70);
    return day.sessions.some((s) => s.slot === 'ride' && hardFn(s.spec.fn, s.spec.phase));
  };
  for (const day of days) {
    if (day.date >= today) continue;
    for (const s of day.sessions) {
      if (s.slot !== 'ride' || s.spec.fn === 'event') continue;
      if (sessionDone(s, actsBy[day.date] || [])) continue;
      const id = `${day.date}|${s.slot}`;
      if (handled[id]) continue;
      const isHard = hardFn(s.spec.fn, s.spec.phase);
      if (!isHard) {
        out.push({ id, type: 'drop', from: day.date, session: s, reason: s.spec.fn === 'run' ? 'Een rustige loop hoef je niet in te halen.' : 'Een rustige rit hoef je niet in te halen.' });
        continue;
      }
      const target = days.find((x) => {
        if (x.date < today || x.avail < 45) return false;
        const acts = actsBy[x.date] || [];
        if (x.date === today && acts.some(isRideAct)) return false;
        const cur = x.sessions.find((y) => y.slot === 'ride');
        if (cur && hardFn(cur.spec.fn, cur.spec.phase)) return false;
        return !hardOn(addDays(x.date, -1)) && !hardOn(addDays(x.date, 1));
      });
      if (target) {
        out.push({
          id, type: 'move', from: day.date, to: target.date, session: s,
          spec: { ...s.spec, min: Math.min(s.spec.min || 60, target.avail), indoor: target.indoor },
          reason: 'Er is ruimte zonder twee zware dagen achter elkaar.',
        });
      } else {
        out.push({ id, type: 'drop', from: day.date, session: s, reason: 'Inhalen zou twee zware dagen achter elkaar geven. Laat hem vallen.' });
      }
    }
  }
  return out;
}

// Vooruit een training overslaan, en de week laten kloppen.
// Een sleuteltraining (kwaliteit, HIIT of de lange rit) schuift naar een dag later in de week
// met genoeg tijd, zonder twee zware dagen achter elkaar; een rustige rit op die dag maakt plaats.
// Lukt dat niet, of was het een rustige rit, dan gaat een deel van de minuten (max. de helft)
// naar de rustige ritten die nog komen, de langste eerst, met hooguit 30 minuten erbij per rit.
// days: dagen na overrides (met avail), deze en de volgende week; geeft { changes: { datum: { ride } }, steps: [...] } of null.
export function planSkip(days, date, today) {
  const day = days.find((x) => x.date === date);
  const rideOf = (x) => x?.sessions.find((y) => y.slot === 'ride');
  const s = rideOf(day);
  if (!s || s.spec.fn === 'event' || date < today) return null;
  const isKey = (spec) => hardFn(spec.fn, spec.phase) || spec.fn === 'hiit' || spec.fn === 'long';
  const keyOn = (d) => { if (d === date) return false; const r = rideOf(days.find((x) => x.date === d)); return !!r && isKey(r.spec); };
  const min = s.spec.min || 60;
  const changes = { [date]: { ride: null } };
  const steps = [{ date, type: 'skip', spec: s.spec }];
  // Tot zes dagen na de overgeslagen training, ook als dat in de volgende week valt.
  const future = days.filter((x) => x.date >= today && x.date !== date && x.date <= addDays(date, 6));

  if (isKey(s.spec)) {
    const need = s.spec.fn === 'long' ? Math.min(min, 120) : 45;
    const room = future.filter((x) => {
      const cur = rideOf(x);
      if (cur && (isKey(cur.spec) || cur.spec.fn === 'event')) return false;
      return x.avail >= need && !keyOn(addDays(x.date, -1)) && !keyOn(addDays(x.date, 1));
    });
    // De lange rit naar de dag met de meeste tijd, kwaliteit naar de eerste vrije plek.
    const t = s.spec.fn === 'long' ? room.reduce((a, b) => (!a || b.avail > a.avail ? b : a), null) : room[0];
    if (t) {
      const nm = Math.min(min, t.avail);
      changes[t.date] = { ride: { ...s.spec, min: nm, indoor: t.indoor } };
      steps.push({ date: t.date, type: 'move', spec: changes[t.date].ride, replaced: rideOf(t)?.spec || null, shorter: nm < min });
      return { changes, steps };
    }
  }

  let budget = Math.floor((min * 0.5) / 5) * 5;
  const easy = future
    .map((x) => ({ x, r: rideOf(x) }))
    .filter(({ r }) => r && ['z2', 'long'].includes(r.spec.fn) && !hardFn(r.spec.fn, r.spec.phase))
    .sort((a, b) => (b.r.spec.min || 0) - (a.r.spec.min || 0));
  for (const { x, r } of easy) {
    if (budget < 10) break;
    const cur = r.spec.min || 60;
    const add = Math.floor(Math.min(30, budget, x.avail - cur) / 5) * 5;
    if (add < 10) continue;
    changes[x.date] = { ride: { ...r.spec, min: cur + add } };
    steps.push({ date: x.date, type: 'longer', spec: changes[x.date].ride, add });
    budget -= add;
  }
  if (steps.length === 1) steps.push({ type: 'none', key: isKey(s.spec) });
  return { changes, steps };
}

// ---------------------------------------------------------------- terugblik per week

export function reviewWeek({ plannedLoad, doneLoad, rugs = [], rampRate = null, level = 1, label = 'rug' }) {
  const compliance = plannedLoad > 0 ? doneLoad / plannedLoad : null;
  const rugAvg = rugs.length ? rugs.reduce((a, b) => a + b, 0) / rugs.length : null;
  let f = 1;
  const reasons = [];
  if (rugAvg != null && rugAvg >= 5) { f = 0.85; reasons.push(`Je ${label} was die week vaak matig of slecht`); }
  if (compliance != null) {
    const pct = Math.round(compliance * 100);
    if (compliance < 0.6) { f = Math.min(f, 0.85); reasons.push(`Je reed ${pct}% van het plan`); }
    else if (compliance < 0.85) { f = Math.min(f, 0.95); reasons.push(`Je reed ${pct}% van het plan`); }
    else if (compliance > 1.1 && f === 1 && (rugAvg == null || rugAvg <= 3)) { f = 1.05; reasons.push(`Je reed ${pct}% van het plan${rugAvg == null ? '' : ` en je ${label} was rustig`}`); }
  }
  if (rampRate != null && rampRate > 7) { f = Math.min(f, 0.9); reasons.push(`Je fitheid steeg te snel (+${Math.round(rampRate)} per week)`); }
  if (!reasons.length) reasons.push('Volgens plan');
  const newLevel = clamp(round2(level * f), 0.75, 1.15);
  return { compliance, rugAvg, factor: f, reasons, newLevel };
}

export { hardFn, daysBetween };
