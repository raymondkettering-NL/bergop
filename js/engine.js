// De coach: bouwt het seizoen en de weken, en past ze aan op je rug, je herstel
// en wat je echt gereden hebt. Alles hier is puur rekenwerk zonder netwerk of
// opslag, zodat het met tests te controleren is.

import { addDays, dow, weekStart, weeksBetween, month, daysBetween, freeFor, isDay } from './dates.js';
import { EVENTS } from './events.js';
import { make } from './workouts.js';

export const DEFAULT_SETTINGS = {
  // Blessure waar de coach rekening mee houdt. Uit = geen blessureveld en geen blessureregels.
  injury: { on: false, kind: 'rug', name: '' }, // standaard geen blessure; de wizard vraagt het
  eventName: 'Kitzbüheler Radmarathon',
  eventDate: '2027-09-05',
  eventShort: 'Kitzbühel', // korte naam voor labels
  eventSport: 'Ride', // 'Ride' = fietstocht, 'Run' = hardloopwedstrijd: dan lopen eerst, fietsen als tweede
  eventKm: 216,
  eventHm: 4400,
  goalMin: null, // de tijd die je wilt lopen, in minuten. Alleen bij een loopdoel; leeg mag
  summitName: 'Horn', // de top waar je naartoe rijdt; leeg = de korte naam
  summitAlt: 1670, // finish bij het Alpenhaus (echtsteil.at)
  planStart: '2027-01-04',
  callName: '', // hoe de coach je noemt; leeg = je voornaam uit intervals.icu
  ftp: null, // leeg: de app neemt je FTP uit intervals.icu
  weight: null, // leeg: de app neemt je gewicht uit intervals.icu
  // Drukke weken: minder tijd, binnen op de trainer. never = zelf per week aanwijzen in Week.
  kidsMode: 'never', // never | alternate | always
  busyWeeks: {}, // weekstart -> true (druk) of false (vrij), afwijkend van het ritme
  kidsAnchor: '2027-01-04', // een maandag waarop een kidsweek begint
  avail: {
    kids: [0, 60, 0, 60, 0, 60, 90], // minuten per dag, ma t/m zo, binnen op de trainer
    free: [0, 60, 0, 60, 0, 75, 165], // samen precies 6 uur
  },
  runBase: null, // hoeveel je nu loopt: 'new', 'some' of 'weekly' (alleen bij een loopdoel)
  runOwn: false, // je gegevens vulden runBase in, en je koos zelf iets anders
  runKm: null, // je langste loop, zelf gekozen: 5, 10, 15, 21 of 30
  ran: null, // je langste loop van de laatste drie jaar, uit je activiteiten: zie furthest
  ranNow: null, // je langste loop van de zes weken voor je plan begon: daar begint je lange duurloop
  rideBase: null, // je niveau op de fiets, zelf gekozen: 'starter', 'regular' of 'strong'
  rideOwn: false, // je gegevens vulden je niveau in, en je koos zelf iets anders
  rideKm: null, // je verste rit, zelf gekozen: 50, 100, 150, 200 of 250
  rode: null, // je verste rit van de laatste drie jaar: zie furthest
  gymMode: 'gym', // 'gym' sportschool, 'mat' thuis alleen core, 'none' geen
  gymDays: [0, 2],
  gymFix: null, // vanaf deze maandag staat kracht precies op de dagen die je koos (gymDays en matDays) en schuift hij niet meer
  longFit: false, // de lange rit blijft binnen de tijd die je voor die dag invult
  noExtra: false, // geen extra's boven je uren (pickPlus)
  matDays: [], // bij gymMode 'mix': de dagen dat je thuis op de mat traint
  powerOpen: false, // nog niet gezegd of de fiets vermogen meet
  busyOwn: false, // je koos zelf de dagen en tijden van een drukke week: dan volgen ze je gewone week niet meer
  perWeek: null, // hoe vaak je wilt trainen, als dat minder is dan het aantal dagen dat je kunt. null = al je dagen
  spare: null, // tijd op de dagen die je wel kunt, maar die nu niet in je schema staan
  daysOpen: false, // nog geen trainingsdagen gekozen in de wizard: de uren hieronder zijn dan een voorbeeld
  gymOpen: false, // nog niet gekozen in de wizard: dan nog geen kracht in het schema
  trainer: null, // fietstrainer in huis? false = alles buiten. null = nooit gevraagd, dan zoals altijd
  runOn: false, // hardlopen: op runDays vervangt een rustige loop de rustige rit
  runDays: [3],
  runMin: 30, // 30, 45 of 60
  // Fietsen naast een loopdoel: 'auto' (op de dagen die overblijven), 'days' (op bikeDays) of 'none'.
  bikeMode: 'auto',
  bikeDays: [],
  // Tussendoel: een toertocht onderweg. De datum is een aanname; zet hem goed zodra hij bekend is.
  // Tussendoelen: toertochten onderweg. De lange ritten groeien ernaartoe, de dag erna is rustig.
  mids: [{ name: 'Amstel Gold Race', date: '2027-04-17', km: 150 }],
  trainerApp: 'mywhoosh', // mywhoosh | zwift | rouvy | geen
  runSimple: false, // je horloge toont de stapjes van een loop niet goed: stuur een eenvoudige versie
  rouvyToo: false, // ROUVY als extra: alleen de ruilknop, je trainingen blijven naar trainerApp gaan
  headUnit: 'auto', // fietscomputer: auto (uit je ritten) | garmin | wahoo | anders
  autoSync: true,
  holidays: null, // feestdagen vrij houden: true, false, of null als we het nog niet vroegen (zie freeDay)
  weekWas: null, // { start, kids, keys }: de week die op zondag je vorige indeling hield
  lateDays: [], // dagen waarop je na 12 uur je week aanpaste: daar komt geen training meer bij
  holidayTrain: [], // feestdagen waarop je toch gewoon traint, op naam
  feest: true, // de bovenkant kleurt mee met kerst, oud en nieuw en Pasen
  planBy: 'bergop', // wie de trainingen maakt: 'bergop', of 'other' (een andere app, dan is Bergop het dashboard)
  otherApp: '', // de naam van die app, bijvoorbeeld JOIN
  indoorMax: null, // langste rit binnen, in minuten. 0 = geen grens. null = nooit gekozen: dan geldt INDOOR_MAX
  insideWeeks: [], // weken waarin de lange rit binnen werd gedaan; de app houdt dit bij
  restWeeks: [], // weken na een tussendoel die herstel worden omdat je lichaam daarom vraagt; de app houdt dit bij
  restFix: {}, // weken die herstel of juist gewoon blijven, ook als je een latere week verandert: maandag -> true of false
  earlyRest: [], // herstelweken die een week eerder komen: { w, after } (after: de vorige herstelweek); de app houdt dit bij
  outdoorPower: false, // vermogensmeter op de buitenfiets? Zo niet, dan intervallen binnen
  ready: [], // [{ from, ok, why }]: kan je lichaam het hardere blok aan, per maandag (zie readiness)
  extraDays: {}, // 'YYYY-MM-DD' -> minuten: extra tijd in de aanloop naar de eerste test (zie leadExtra)
  leadAsked: '', // de week van de oefenrit waarvoor we al om extra tijd vroegen
  noTest: {}, // weekstart -> true: FTP-test niet nodig, een rit bevestigde je FTP al
  // Wat je al kunt, uit je activiteiten: [{ from: weekstart, run, ride }] in minuten. Zie fitFrom.
  fit: [],
  // Een schema dat stap voor stap opbouwt: vanaf deze maandag volgt de lange rit wat je echt deed (zie longGrown). Leeg = de oude opbouw.
  grow: '',
  rideNow: null, // je langste rit van de laatste zes weken in minuten, zelf gekozen
  paused: null, // lag je er bij de start net een tijd uit? true, false, of null als je niets koos
};

// Hoe lang je onderweg bent op een toertocht, grof: 25 km/u inclusief stops.
export const eventMinutes = (km) => Math.round(((km / 25) * 60) / 15) * 15;
export const MAIN_KM = 216;
export const MAIN_HM = 4400;

export const PHASES = {
  basis: { name: 'Basis', goal: 'Duurvermogen en een sterke romp. Veel rustig rijden, één zwaardere training per week, nog zonder haast.' },
  opbouw: { name: 'Opbouw', goal: 'Stevige en zware blokken, zodat je langer hard kunt rijden.' },
  specifiek: { name: 'Doelgericht', goal: 'Een lange rit met het klimwerk aan het eind, zoals op de dag zelf. In een lichte of drukke week is hij korter.' },
  taper: { name: 'Afbouw', goal: 'Kortere trainingen, scherp blijven. Je komt fris aan de start.' },
  race: { name: 'Doelweek', goal: 'Korte prikkels, rust en dan je grote dag.' },
  na: { name: 'Na je doel', goal: 'Eerst herstellen, dan rustig door naar de tocht die je daarna nog rijdt.' },
};

// Dezelfde fases, met hardlopen als doel.
const RUN_PHASE_GOAL = {
  basis: 'Rustige kilometers en een sterke romp. De lange duurloop groeit langzaam.',
  opbouw: 'Eén tempo- of intervaltraining per week. De lange duurloop wordt langzaam langer, met af en toe een kortere ertussen.',
  specifiek: 'Lopen op wedstrijdtempo, ook aan het eind van de lange duurloop. De langste loop is twee tot drie weken voor de wedstrijd.',
  taper: 'Minder lopen, scherp blijven. Je komt fris aan de start.',
  race: 'Kort losmaken, rust en de wedstrijd.',
  na: 'Eerst herstellen: een week niet lopen, alleen rustig fietsen. Dan rustig door naar wat je daarna nog doet.',
};
export const isRunGoal = (s) => s?.eventSport === 'Run';

// Wat voor tocht het is, naar hoogtemeters per kilometer. Leeg als de hoogtemeters niet bekend zijn: dan blijft
// het schema zoals het altijd was. De grenzen zijn een inschatting: Kitzbühel 20, Amstel 9 tot 13.
export function terrain(km, hm) {
  if (!(Number(km) > 0) || !(Number(hm) > 0)) return null;
  const r = Number(hm) / Number(km);
  return r >= 16 ? 'berg' : r >= 8 ? 'heuvel' : 'vlak';
}
export const goalLand = (s) => (isRunGoal(s) ? null : terrain(s.eventKm, s.eventHm));
const LAND_GOAL = {
  heuvel: 'Een lange rit met korte klimmetjes aan het eind, zoals op de dag zelf. In een lichte of drukke week is hij korter.',
  vlak: 'Een lange rit waarin je aan het eind stevig doorrijdt, zoals op de dag zelf. In een lichte of drukke week is hij korter.',
};
// Wie nog niet elke week loopt, krijgt in het begin geen tempo of intervallen: dan moet de tekst dat ook niet beloven.
const RUN_NEW_GOAL = {
  basis: 'Rustig lopen, zodat je benen wennen. De lange duurloop groeit langzaam.',
  opbouw: 'Vooral rustig lopen, zodat je benen wennen, soms met een korte versnelling. Later komt er een vlottere loop per week bij.',
  specifiek: 'Je lange duurloop groeit verder. Zijn je benen eraan toe, dan loop je ook stukken in het tempo van je doel.',
};
const RUN_SHORT_GOAL = 'Lopen op wedstrijdtempo en iets sneller. De langste duurloop is twee tot drie weken voor de wedstrijd.'; // tot 15 km
export const phaseGoal = (p, settings) => (isRunGoal(settings) ? (runBase(settings, {}) && RUN_NEW_GOAL[p]) || (p === 'specifiek' && Number(settings.eventKm) > 0 && Number(settings.eventKm) <= 15 && RUN_SHORT_GOAL) || RUN_PHASE_GOAL[p] : (p === 'specifiek' && LAND_GOAL[goalLand(settings)]) || PHASES[p].goal);
export const isRunFn = (fn) => /^run/.test(fn || '');
export const isLongFn = (fn) => fn === 'long' || fn === 'runlong';

const r5 = (m) => Math.max(5, Math.round(m / 5) * 5);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mod = (a, n) => ((a % n) + n) % n;
const round2 = (x) => Math.round(x * 100) / 100;

const hardFn = (fn, phase) => {
  if (['hiit', 'tempo', 'sweetspot', 'threshold', 'vo2', 'climb', 'ramptest', 'horntest', 'event', 'runtempo', 'runint', 'runmp', 'runtest', 'runlong'].includes(fn)) return true;
  if (fn === 'long') return phase !== 'basis';
  return false;
};

// ---------------------------------------------------------------- seizoen

// Rust is geen vaste prijs voor een tussendoel. De dag erna is rustig, en alleen als je slaap, je blessure of hoe zwaar het
// was daarom vraagt (restWeeks) wordt het een week. Weken van voor deze datum blijven zoals ze waren.
const REST_FROM = '2027-01-04';
// Een korte loop of rit, in welke sport ook: die komt in de plaats van je lange training van dat weekend.
const isSwapGoal = (g) => (g.sport === 'Run' ? g.km <= 15 : g.km <= 100);
// Kosten feestdagen minstens een derde van je week, dan is die week al rustig.
function holidayWeek(week, settings) {
  const time = settings.avail?.[week.kids ? 'kids' : 'free'] || []; const all = time.reduce((n, m) => n + (Number(m) || 0), 0);
  const off = time.reduce((n, m, d) => n + (freeFor(settings, addDays(week.start, d)) ? Number(m) || 0 : 0), 0);
  return all > 0 && off >= all / 3;
}

// Kan de herstelweek van volgende week een week eerder? Op zondag of maandag, voor de week die dan begint: { w, after } of null.
export function earlyRestAt(settings, t) {
  const at = weekStart(addDays(t, 1)); if (addDays(at, -1) !== t && at !== t) return null;
  if (settings.earlySkip === at || settings.earlyRest?.some((x) => x.w === at)) return null;
  const all = season(settings); const i = all.findIndex((x) => x.start === at);
  if (i < 2 || all[i].recovery || !all[i + 1]?.recovery || all[i + 1].longer || all[i + 1].after || [all[i - 1], all[i - 2]].some((x) => x.recovery || (x.mid && !x.swap))) return null;
  const to = { w: at, after: all.slice(0, i).filter((x) => x.recovery).pop()?.start || '' };
  return season({ ...settings, earlyRest: [...(settings.earlyRest || []), to] })[i].early === true ? to : null; // anders past hij hier niet
}

export function season(settings) {
  if (!settings.eventDate || !settings.planStart) return []; // nog geen doel: nog geen plan
  const start = weekStart(settings.planStart);
  const evW = weekStart(settings.eventDate);
  const n = weeksBetween(start, evW) + 1;
  if (n <= 0) return [];
  const weeks = [];
  // Rijd of loop je kort na je einddoel nog iets, dan loopt het plan door tot en met die week.
  const later = midGoals(settings).filter((g) => midPlace(settings, g.date) === 'na').pop();
  const extra = later ? weeksBetween(evW, weekStart(later.date)) : 0;
  for (let i = 0; i < n + extra; i++) {
    const fromEnd = n - 1 - i;
    const phase = fromEnd === 0 ? 'race' : fromEnd === 1 ? 'taper' : fromEnd <= 9 ? 'specifiek' : fromEnd <= 19 ? 'opbouw' : 'basis';
    const ws = addDays(start, i * 7);
    const ov = settings.weekWas?.start === ws ? settings.weekWas.kids : settings.busyWeeks?.[ws];
    const kids = ov != null ? ov : settings.kidsMode === 'always' ? true
      : settings.kidsMode === 'never' ? false
      : mod(weeksBetween(settings.kidsAnchor, ws), 2) === 0;
    weeks.push({ idx: i, total: n, number: i + 1, start: ws, end: addDays(ws, 6), phase: fromEnd < 0 ? 'na' : phase, kids, ...(fromEnd < 0 ? { after: -fromEnd } : {}) });
  }
  // Week binnen de fase, herstelweken (elke 4e week) en het niveau binnen de fase.
  const byPhase = {};
  for (const w of weeks) (byPhase[w.phase] ||= []).push(w);
  const factorOf = (w) => { const p = w.phaseLen > 1 ? w.phaseWeek / (w.phaseLen - 1) : 0;
    return round2(w.recovery ? 0.6 : { basis: 0.75 + 0.15 * p, opbouw: 0.88 + 0.12 * p, specifiek: 1, taper: 0.65, race: 0.4, na: 0.75 }[w.phase]); };
  const setRest = (w, on) => { w.recovery = on; w.factor = factorOf(w); };
  for (const list of Object.values(byPhase)) {
    let hardIdx = 0;
    list.forEach((w, k) => {
      w.phaseWeek = k;
      w.phaseLen = list.length;
      w.recovery = (['basis', 'opbouw', 'specifiek'].includes(w.phase) && k % 4 === 3) || w.after === 1;
      w.hardIdx = hardIdx;
      if (!w.recovery) hardIdx++;
      w.lvl = Math.min(3, Math.floor(w.hardIdx / 2));
      w.factor = factorOf(w);
    });
  }
  // Een marathon over zeven weken: de rustweek zou net vallen waar je langste loop hoort. Dan groeit hij vier weken rustig door.
  if (isRunGoal(settings) && (Number(settings.eventKm) || 42.2) > 30 && !['new', 'some'].includes(settings.runBase) && weeks[6]?.phase === 'race' && weeks[0].start >= SMOOTH_FROM) for (const w of weeks.slice(0, 5)) { if (w.recovery && !w.after) setRest(w, false); w.noRest = true; }
  // Een week met veel feestdagen is al rustig: dan geen herstelweek er vlak voor of vlak na.
  for (const w of weeks) if (w.recovery && !w.after && w.start >= REST_FROM && [weeks[w.idx - 1], weeks[w.idx + 1]].some((x) => x && !x.recovery && holidayWeek(x, settings))) setRest(w, false);
  // Tussendoelen: die week een mini-taper rond de tocht, en in de weken ervoor groeit de lange rit naar de
  // afstand toe. Een korte loop of rit vraagt geen rustige week: die ruilt met je lange training.
  const midIdx = [];
  for (const g of midGoals(settings)) {
    const mi = weeks.findIndex((w) => w.start === weekStart(g.date));
    if (mi < 0 || weeks[mi].phase === 'race') continue;
    if (weeks[mi].mid) { if (weeks[mi].midGoal.date !== g.date) (weeks[mi].also ||= []).push(g); continue; } // nog een doel in dezelfde week
    weeks[mi].mid = true; weeks[mi].midGoal = g; weeks[mi].swap = isSwapGoal(g) && !weeks[mi].after && weeks[mi].start >= REST_FROM;
    if (!weeks[mi].swap) weeks[mi].recovery = false;
    if (dow(g.date) === 0 && weeks[mi - 1]?.start >= REST_FROM) weeks[mi - 1].eve = true; // maandag al: dan zondag rust
    midIdx.push(mi);
  }
  // Past hier een herstelweek? Niet naast een andere en niet naast een week met veel feestdagen. from: de week waar hij vandaan komt.
  const canRest = (w, from) => !!w && w.start >= REST_FROM && ['basis', 'opbouw', 'specifiek'].includes(w.phase) && !w.mid
    && [weeks[w.idx - 1], weeks[w.idx + 1]].every((x) => !x || x === from || (!x.recovery && !holidayWeek(x, settings)));
  for (const mi of midIdx) {
    const w = weeks[mi]; const nx = weeks[mi + 1];
    if (w.also && w.swap) { w.swap = false; w.recovery = false; } // twee doelen in één week: dan is die week rustig
    if (!nx) continue;
    const last = [w.midGoal, ...(w.also || [])].map((g) => g.date).sort().pop();
    if (nx.start >= REST_FROM) nx.past = { sunday: dow(last) === 6, big: !w.swap };
    if (nx.mid || ['race', 'taper'].includes(nx.phase)) continue;
    if (nx.start < REST_FROM) { nx.recovery = true; nx.factor = 0.6; continue; }
    if (nx.after === 1) continue;
    // Een zwaar tussendoel heeft zelf al een lichte week: een vaste herstelweek vlak erna vervalt. Bij een licht tussendoel
    // blijven die week en de week erna gewoon: de vaste herstelweek schuift een week op. Past dat niet, dan valt hij samen met die week.
    const longer = settings.restWeeks?.includes(nx.start);
    if (longer) { if (w.recovery) setRest(w, false); } // de week erna wordt rustig, dan deze niet ook nog
    else if (nx.recovery) { setRest(nx, false); if (w.swap) setRest(canRest(weeks[mi + 2]) ? weeks[mi + 2] : w, true); }
    else if (w.swap && w.recovery && canRest(weeks[mi - 1], w)) { setRest(w, false); setRest(weeks[mi - 1], true); }
    if (longer) {
      setRest(nx, true); nx.longer = true;
      const then = weeks[mi + 2]; if (then?.recovery && !then.after) setRest(then, false); // geen twee herstelweken achter elkaar
    }
  }
  for (const mi of midIdx) {
    for (let k = 1; k <= 6; k++) {
      const w = weeks[mi - k];
      if (!w || w.mid || w.phase === 'race') break;
      if (weeks[mi].midGoal.cross) { // andere sport: zie hieronder. Vlak voor een zwaar doel ook hier geen herstelweek.
        if (k > 2 || w.start < REST_FROM) break;
        if (w.recovery && !w.after && !w.longer && !weeks[mi].swap) { if (canRest(weeks[mi - 3], w)) setRest(weeks[mi - 3], true); setRest(w, false); }
        continue;
      }
      if (w.toMid && w.toMid <= k) continue; // een dichterbij tussendoel gaat voor
      w.toMid = k; w.toMidKm = weeks[mi].midGoal.km; w.toMidHm = weeks[mi].midGoal.hm;
      if (k <= 2 && w.after !== 1 && !w.longer && !weeks[mi].swap) {
        if (w.recovery && w.start >= REST_FROM && canRest(weeks[mi - 3], w)) setRest(weeks[mi - 3], true); // drie weken ervoor past hij wel
        if (w.start >= REST_FROM) setRest(w, false); else w.recovery = false;
      }
    }
  }
  // Herstel je minder goed dan je gewend bent, dan komt je herstelweek een week eerder. De vorige blijft staan waar hij was.
  for (const e of settings.earlyRest || []) {
    if (e.w === settings.earlySkip) continue; // je hield je plan
    const w = weeks.find((x) => x.start === e.w); const was = weeks.find((x) => x.start === e.after);
    const ok = (x) => !!x && x.start >= REST_FROM && ['basis', 'opbouw', 'specifiek'].includes(x.phase) && !x.mid && !x.longer && !holidayWeek(x, settings);
    if (!ok(w) || w.past?.big || w.toMid <= 2 || [weeks[w.idx - 1], weeks[w.idx + 1]].some((x) => x && (x.longer || x.early || (x.mid && !x.swap) || holidayWeek(x, settings)))) continue;
    setRest(w, true); w.early = true;
    if (ok(was) && was.idx < w.idx - 1) { setRest(was, true); was.early ||= 'was'; }
  }
  // Verander je een latere week, dan houdt de week waar je in zit zijn soort: herstel blijft herstel (de app houdt dit bij).
  for (const [ws, on] of Object.entries(settings.restFix || {})) {
    const w = weeks.find((x) => x.start === ws); if (!w || w.start < REST_FROM || w.mid || w.longer || w.after || w.early === true || !['basis', 'opbouw', 'specifiek'].includes(w.phase)) continue;
    setRest(w, on); if (on) w.early ||= 'was'; else w.noRest = true;
  }
  rhythm(weeks, settings, setRest);
  // Een tussendoel in de andere sport krijgt elke week één groeiende training in die sport:
  // 8 weken vooraf voor een loop (benen wennen langzaam), 6 weken voor een fietstocht.
  for (const mi of midIdx) {
    const g = weeks[mi].midGoal;
    if (!g.cross) continue;
    for (let k = 1; k <= (g.sport === 'Run' ? 8 : 6); k++) {
      const w = weeks[mi - k];
      if (!w) break;
      if (w.mid || w.toCross <= k || w.after === 1 || ['taper', 'race'].includes(w.phase)) continue;
      w.toCross = k; w.toCrossKm = g.km;
      w.crossEasy = !!weeks[mi].after && !w.after; // bijvangst na je einddoel: die gaat er niet voor inleveren
    }
  }
  // FTP-test in de eerste gewone (geen herstel-)week van basis, opbouw en specifiek.
  for (const ph of ['basis', 'opbouw', 'specifiek']) {
    const all = weeks.filter((x) => x.phase === ph && !x.recovery && !x.mid && !x.past?.big);
    // Vlak na een zware tocht zegt een test weinig: dan komt hij een week later.
    let w = all[1] && all[0].start >= SMOOTH_FROM && weeks[all[0].idx - 1]?.past?.big ? all[1] : all[0];
    // Een test zegt het meest met frisse benen: liefst in de week na een herstelweek, iets later of anders iets eerder.
    const last = weeks.filter((x) => x.ftpTest).pop();
    if (w && last && w.start >= SMOOTH_FROM && !weeks[w.idx - 1]?.recovery) {
      const fit = (x) => x && x.start >= SMOOTH_FROM && ['basis', 'opbouw', 'specifiek'].includes(x.phase) && !x.recovery && !x.mid && !x.past?.big && !(x.toMid <= 2) && !x.toCross && weeks[x.idx - 1]?.recovery && x.idx - last.idx >= 4 && x.idx - last.idx <= 10;
      const to = [1, 2, 3, -1, -2].map((k) => weeks[w.idx + k]).find(fit);
      if (to) w = to;
    }
    if (w) w.ftpTest = true;
  }
  // Lopen: twee tests binnen vijf weken meten bijna hetzelfde. Dan is die week meer waard als training.
  if (isRunGoal(settings)) { const [a, b, c] = weeks.filter((w) => w.ftpTest); if (b && b.start >= SMOOTH_FROM && b.idx - a.idx <= 5 && (c || weeks.length <= 14 || began(settings, b))) b.ftpTest = false; else if (c && b.start >= SMOOTH_FROM && c.idx - b.idx <= 5) b.ftpTest = false; }
  if (!isRunGoal(settings) && settings.planStart >= TRY_FROM) firstTry(weeks);
  // Op weg naar een heuveltocht komt de Heuvelronde terug, elke keer iets langer, liefst om de week en niet in de week
  // voor de tocht zelf.
  for (const mi of midIdx) {
    const can = [6, 5, 4, 3, 2].map((k) => weeks[mi - k])
      .filter((w, i) => w && w.toMid === 6 - i && !w.recovery && !w.ftpTest && !w.ftpTry && w.idx > 1 && ['basis', 'opbouw'].includes(w.phase));
    const pick = new Set();
    for (const w of [...can].reverse()) if (pick.size < 3 && !pick.has(weeks[w.idx + 1])) pick.add(w);
    for (const w of can) if (pick.size < 3) pick.add(w); // te weinig weken ertussen: dan ook twee weken achter elkaar
    can.filter((w) => pick.has(w)).forEach((w, i) => { w.hill = i + 1; });
  }
  // Weken waarin de lange rit niet groeit: herstel, de week van een tocht, en een lange rit die je ruilde voor binnen. Eén lijst voor alle weken.
  const still = weeks.filter((w) => w.recovery || w.mid || settings.insideWeeks?.includes(w.start)).map((w) => w.start);
  for (const w of weeks) w.still = still;
  if (isRunGoal(settings)) for (const w of weeks) if (began(settings, w) || (even0(w) && runBase(settings, w))) w.plain = true;
  extraTests(weeks, isRunGoal(settings) && settings.planStart >= SMOOTH_FROM ? 6 : 0);
  if (!isRunGoal(settings) && goalLand(settings) === 'berg' && !(isKitz(settings) && settings.trainer !== false) /* daar meet de Horn-test al hoe je ervoor staat */ && (settings.avail?.free || []).filter((m) => m > 0).length >= 4 /* met drie ritten per week kost hij je een van je weinige klimtrainingen */) lateTest(weeks.slice(0, n));
  if (!isRunGoal(settings)) pickDress(weeks.slice(0, n), settings);
  if (isKitz(settings)) pickHornWeeks(weeks.slice(0, n), settings);

  // Reed je kort geleden al voluit, dan hoeft die test niet. De andere tests blijven staan waar ze staan.
  // Dat geldt ook voor de oefenrit, en dan voor de test die erop volgt.
  if (!isRunGoal(settings)) for (const w of weeks) {
    if (w.ftpTest && (settings.noTest?.[w.start] || settings.noTest?.[w.tryFrom])) w.ftpTest = false;
    if (w.ftpTry && settings.noTest?.[w.start]) w.ftpTry = false;
    // Geen trainer: de klimtest vervalt. De FTP-test kan buiten, maar alleen met een vermogensmeter.
    if (settings.trainer === false) { w.hornTest = false; if (!settings.outdoorPower) { w.ftpTest = false; w.ftpTry = false; } }
  }
  backWeeks(weeks, settings);
  // Valt de test op je eerste week met marathontempo, dan begint dat tempo een zware week later, net zo rustig.
  if (isRunGoal(settings)) { const w = weeks.find((x) => x.phase === 'specifiek' && x.hardIdx === 1 && x.ftpTest); for (const x of w ? weeks : []) if (x.phase === 'specifiek' && [2, 3].includes(x.hardIdx) && !x.recovery) x.paceNew = true; }
  if (isRunGoal(settings) && n <= 12) for (const x of weeks) if (x.phase === 'specifiek' && x.hardIdx === 2) x.paceNew = true; // een kort plan: twee weken achter elkaar korte blokken, dan pas langer
  if (isRunGoal(settings)) for (const w of weeks) if (weeks[w.idx - 1]?.ftpTest) w.afterTest = true;
  if (!isRunGoal(settings)) fewerTests(weeks, settings);
  smoothLongs(weeks, settings);
  evenLongs(weeks, settings);
  evenCross(weeks, settings);
  evenWeeks(weeks, settings);
  // Voor de beurten van goud: welke zware weken er in deze fase al waren. Een testweek telt niet mee, want de test neemt daar de plaats in.
  const done = {}; for (const w of weeks) { w.clean = done[w.phase] ??= []; if (!w.recovery && !w.ftpTest && !w.ftpTry && !w.hornTest && !w.past?.big && !w.back) done[w.phase] = [...w.clean, w.hardIdx]; }
  weeks.forEach((w, i) => { if (weeks[i - 1]?.hornTest) w.afterHorn = true; });
  pickPlus(weeks.slice(0, n), settings);
  return weeks;
}
// Extra's: iets meer dan de uren die je opgaf, omdat een heel lange tocht of een marathon dat eigenlijk vraagt.
// Ze staan in je schema omdat het zo het beste is, en overslaan mag altijd. Fietsen: vier lange ritten worden langer.
// Marathon: in de meeste weken een rustige loop erbij, want je langste loop is al ruim de helft van je week.
// En bij het fietsen blijven je gewone dagen in de maanden ervoor even lang, ook als je lange rit langer wordt (pickQuiet).
const PLUS = 30; const PLUS_DRESS = 45; const PLUS_RUN = 35;
function pickPlus(weeks, settings) {
  if (!settings.avail?.free || settings.longFit || settings.noExtra) return; // je koos: nooit langer dan je tijd
  const run = isRunGoal(settings); const km = Number(settings.eventKm) || (run ? 42.2 : MAIN_KM); const last = weeks.length - 1;
  if (run ? km < 40 : !(km >= 180 || (km >= 140 && goalLand(settings) === 'berg'))) return;
  const top = run ? weeks[last - 3] : weeks.find((w) => w.dress); if (!top || top.start < SMOOTH_FROM) return;
  const fits = (w) => w.idx <= top.idx && w.start >= SMOOTH_FROM && ['opbouw', 'specifiek'].includes(w.phase)
    && !w.recovery && !w.mid && !w.kids && !w.past && !w.calm && !w.soften && !weeks[w.idx - 1]?.back && !w.toCross && !(w.toMid <= 2)
    && (run ? !runBase(settings, w) && runTier(settings, w) !== 'starter' : rideTier(settings, w) !== 'starter' && !goalReady(settings, w));
  const list = weeks.filter((w) => fits(w) && last - w.idx <= 12 && !(run && w.idx >= top.idx - (isGold(w) && weeks.length > 12 ? 2 : 1) /* met goud ook niet naast je op een na langste loop */)).map((w) => {
    const { days } = generateWeek(w, settings, 1); const all = days.flatMap((d) => d.sessions); if (days.some((d) => d.free)) return null;
    if (!run && w.ftpTest) return null; // een testweek is al zwaar genoeg
    if (run && weeks.length <= 12 && w.ftpTest) return null; // een kort marathonplan begint met de test: daarna geen extra loopje
    if (run && isGold(w) && weeks.length > 12 && (lightThird(w) || lightFourth(w))) return null; // die twee weken geen extra loop: anders bouw je vier weken op rij op
    if (run) return plusDay(days) && all.filter((x) => isRunFn(x.spec.fn)).length <= 3 ? { w, add: PLUS_RUN } : null;
    const min = all.find((x) => x.spec.fn === 'long')?.spec.min || 0;
    const far = (from) => Math.max(0, ...weeks.slice(Math.max(0, from), w.idx).flatMap((x) => (x.mid ? [999] : generateWeek(x, settings, 1).days.flatMap((d) => d.sessions).filter((y) => y.spec.fn === 'long').map((y) => y.spec.min))));
    if (w.idx >= 3 && far(w.idx - 3) < min * 0.6) return null; // drie korte weken achter de rug: dan is je lange rit al een grote stap
    // Samen met de extra minuten hooguit drie kwartier langer dan je langste rit tot dan toe, en bij je generale repetitie een uur.
    const been = Math.max(0, ...weeks.slice(0, w.idx).filter((x) => !x.mid).flatMap((x) => generateWeek(x, settings, 1).days).flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'long').map((x) => x.spec.min));
    // Reed je met goud een stevig weekend, dan telt de zaterdag mee: samen was dat je langste rit.
    const both = w.dress && isGold(w) ? Math.max(0, ...weeks.slice(0, w.idx).filter((x) => !x.mid).map((x) => generateWeek(x, settings, 1).days.flatMap((d) => d.sessions)).filter((l) => l.some((x) => x.spec.duo)).map((l) => l.filter((x) => x.spec.duo || x.spec.fn === 'long').reduce((n, x) => n + x.spec.min, 0))) : 0;
    const add = Math.floor(Math.min(w.dress ? PLUS_DRESS : PLUS, 360 - min, longGrown(settings, w) - min, been ? Math.max(been, both) + (w.dress ? 60 : 45) - min : Infinity, w.dress ? Infinity : afterPause(weeks, w, settings) - min) / 5) * 5;
    return min >= 210 && add >= 15 ? { w, add, duo: all.some((x) => x.spec.duo) } : null;
  }).filter(Boolean);
  // Zo dicht mogelijk bij je doel. Een week met een stevige zaterdag gaat minder snel voor.
  const near = (x) => x.w.idx - (x.duo ? 3.5 : 0) - (x.w.phase === 'specifiek' ? 0 : 20);
  const pick = [...list].sort((a, b) => near(b) - near(a)).slice(0, run ? 7 : 4).sort((a, b) => a.w.idx - b.w.idx);
  // Het begint klein en wordt per keer iets meer, zodat je lange rit of je weekaantal kilometers niet in één keer springt.
  const most = (run ? [20, 20, 25, 30, PLUS_RUN, PLUS_RUN, 40] : [15, 20, 30, PLUS_DRESS]).slice(...(run && pick.length < 5 ? [1] : [-Math.max(1, pick.length)]));
  pick.forEach((x, i) => { x.w.plus = Math.min(run ? (weeks[x.w.idx - 1]?.recovery ? 30 : 40) /* vlak na een herstelweek niet meteen de langste */ : x.add, x.w.dress ? PLUS_DRESS : most[i]); });
  if (!run) pickQuiet(weeks.filter((w) => fits(w) && last - w.idx <= 16), weeks, settings);
  if (!run) sundayFirst(weeks.filter((w) => fits(w) && !w.dress), last, km, settings, weeks);
}
// Met goud, na een pauze: ook met de extra minuten hooguit een uur langer dan je langste rit van de vier weken ervoor.
function afterPause(all, w, settings) {
  if (!isGold(w) || !all.slice(0, w.idx).some((x) => x.back)) return Infinity;
  const longs = (list) => Math.max(0, ...list.flatMap((x) => (x.mid ? [999] : generateWeek(x, settings, 1).days.flatMap((d) => d.sessions).filter((y) => y.spec.fn === 'long').map((y) => y.spec.min)))); const before = all[w.idx - 1];
  return Math.min(longs(all.slice(Math.max(0, w.idx - 4), w.idx)) + 60, before?.hornTest ? longs([before]) + 45 /* naast de lange klimtest was die rit korter */ : Infinity);
}
// Met goud gaat een deel van de extra minuten van doordeweeks naar je lange rit: voor een heel lange tocht leer je het meest van
// lang op de fiets zitten. De week wordt er niet drukker van. Het getal is hoeveel weken het nog is tot je doel.
function sundayFirst(weeks, last, km, settings, all) {
  const more = goalLand(settings) === 'berg' ? { 13: 30, 10: 15, 9: 30, 5: 45 } : km >= 200 ? { 7: 25, 5: 45 } : {};
  // Heb je op zondag weinig tijd, dan staat je lange rit op weg naar een heel lange tocht weken stil. Ook zonder goud stel je hem dan iets langer voor.
  const early = goalLand(settings) !== 'berg' && km >= 200 ? { 10: 30, 8: 15 } : {};
  for (const w of weeks) {
    const soon = early[last - w.idx]; const want = soon || (isGold(w) ? more[last - w.idx] : 0); const had = w.plus || 0; if (!want || want <= had || !w.quiet || (w.ftpTest && want > 15)) continue;
    const min = generateWeek({ ...w, plus: 0 }, settings, 1).days.flatMap((d) => d.sessions).find((x) => x.spec.fn === 'long')?.spec.min || 0; if (min < 210 || (soon && min > 230)) continue;
    const near = Math.max(0, ...all.slice(Math.max(0, w.idx - 3), w.idx).flatMap((x) => (x.mid ? [999] : generateWeek(x, settings, 1).days.flatMap((d) => d.sessions).filter((y) => y.spec.fn === 'long').map((y) => y.spec.min)))); if (near < min * 0.6) continue; // drie korte weken achter de rug
    const been = Math.max(0, ...all.slice(0, w.idx).filter((x) => !x.mid).flatMap((x) => generateWeek(x, settings, 1).days).flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'long').map((x) => x.spec.min));
    const plus = Math.floor(Math.min(want, had + w.quiet + (soon ? 15 : 0), 360 - min, longGrown(settings, w) - min, been ? been + 45 - min : Infinity, afterPause(all, w, settings) - min) / 5) * 5; if (plus < 15 || plus <= had) continue;
    const left = Math.max(0, w.quiet - (plus - had)); w.plus = plus; w.quiet = 0;
    if (left >= 15) w.quiet = fillQuiet(w, settings, generateWeek({ ...w, plus: 0 }, settings, 1).days, left); // zoveel als er echt past
  }
}
// Hoe langer je lange rit, hoe korter Bergop je andere dagen maakt om binnen je uren te blijven. In de laatste maanden kost dat
// juist de rustige tijd die een heel lange tocht vraagt. Daarom krijg je die minuten als extra terug, op dagen die je zelf koos
// en nooit langer dan je tijd van die dag. Het begint met een half uur en groeit naar anderhalf uur per week.
function pickQuiet(weeks, all, settings) {
  const ramp = [30, 45, 60, 60, 75, 90]; let n = 0;
  for (const w of weeks) {
    const { days } = generateWeek(w, settings, 1); if (days.some((d) => d.free)) continue;
    const far = Math.max(0, ...days.flatMap((d) => d.sessions).filter((x) => isLongFn(x.spec.fn)).map((x) => x.spec.min || 0)); if (far < 180) continue; // pas als de lange dag echt tijd kost
    const duo = days.some((d) => d.sessions.some((x) => x.spec.duo)); // al een zware week: hooguit een half uur, en in de week van je langste rit drie kwartier
    const got = fillQuiet(w, settings, days, Math.min(duo ? 30 : w.dress ? (isGold(w) ? 30 : 45) : all[w.idx - 1]?.recovery ? 60 : Infinity /* vlak na een herstelweek geen grote sprong */, ramp[Math.min(n, ramp.length - 1)], (isGold(w) ? 90 : 120) - (w.plus || 0)));
    if (got) { w.quiet = got; n++; }
  }
}
// Vult rustige trainingen aan tot de tijd van die dag, en daarna een gekozen dag die leeg bleef. Geeft hoeveel minuten er pasten.
function fillQuiet(week, settings, days, most) {
  const ride = (d) => d.sessions.find((x) => x.slot === 'ride'); let left = most;
  const short = days.filter((d) => { const s = ride(d)?.spec; return s && !d.free && !s.plus && !s.steady && !s.walk && s.fn === 'z2' && s.min >= 30; }).sort((a, b) => ride(a).spec.min - ride(b).spec.min);
  for (const d of short) {
    const x = ride(d); const m = Math.floor(Math.min(left, Math.min(d.avail, 90) - x.spec.min) / 5) * 5; if (m < 15) continue;
    x.spec = { ...x.spec, min: x.spec.min + m, plus: m, plusFn: x.spec.fn }; left -= m;
  }
  for (const d of days.filter((x) => !x.free && x.avail >= 30 && !ride(x) && !isLongFn(ride(days[mod(x.d - 1, 7)])?.spec.fn)).sort((a, b) => b.avail - a.avail || a.d - b.d)) {
    const m = Math.floor(Math.min(left, d.avail, 60) / 5) * 5; if (m < 30 || days.filter(ride).length >= 4) break;
    const spec = { lvl: lvlFor(week, settings), phase: week.phase, indoor: d.indoor, fn: 'z2', min: m, plus: m }; const had = days.filter((y) => ride(y)?.spec.fn === 'z2').map((y) => ride(y).spec.form || '');
    const list = isGold(week) ? [0, 1, 2, 3, 4, 5].map((k) => goldForm(spec, week, false, k, !d.indoor && !settings.outdoorPower)) : shuffled(easyTurn(spec, settings), week.turn, 'z2');
    const form = list.find((f) => !had.includes(f || '')); d.sessions.unshift({ slot: 'ride', spec: form ? { ...spec, form } : spec }); left -= m;
  }
  return most - left;
}
// De dag voor de extra loop: een dag zonder training, niet de dag na je lange loop en liefst niet naast een zware dag.
function plusDay(days) {
  const has = (d) => days[mod(d, 7)].sessions.find((x) => x.slot === 'ride'); const heavy = (d) => { const x = has(d); return !!x && (isLongFn(x.spec.fn) || hardFn(x.spec.fn, x.spec.phase)); };
  const three = (d) => Number([d - 1, d + 1].every((k) => isRunFn(has(k)?.spec.fn))); // liever geen drie dagen achter elkaar lopen
  return days.filter((x) => !x.free && !has(x.d) && has(x.d - 1)?.spec.fn !== 'runlong' && has(x.d + 1)?.spec.fn !== 'runlong')
    .sort((a, b) => three(a.d) - three(b.d) || (Number(heavy(a.d - 1)) + Number(heavy(a.d + 1))) - (Number(heavy(b.d - 1)) + Number(heavy(b.d + 1))) || a.sessions.length - b.sessions.length || a.d - b.d)[0] || null;
}
function putPlus(week, settings, level, days) {
  if (level < 1 || week.calm || settings.injury?.on) return; // gaat het even minder of heb je een blessure, dan geen extra
  if (week.quiet && !week.kids) fillQuiet(week, settings, days, week.quiet);
  if (!week.plus) return;
  if (isRunGoal(settings)) {
    const day = plusDay(days); if (day) day.sessions.unshift({ slot: 'ride', spec: { lvl: lvlFor(week, settings), phase: week.phase, indoor: false, fn: 'run', min: week.plus, steady: true, plus: week.plus } });
    return;
  }
  const x = days.flatMap((d) => d.sessions).find((y) => y.spec.fn === 'long'); if (!x) return;
  const { more, ...spec } = x.spec; x.spec = { ...spec, min: spec.min + week.plus, plus: week.plus };
  // Je langste rit is al zwaar genoeg: de Heuvelronde blijft die week een deel korter.
  if (week.dress) for (const y of days.flatMap((d) => d.sessions)) if (y.spec.part > 2) y.spec = { ...y.spec, part: 2 };
}
// De training zonder het extra stuk. Was de hele training extra, dan vervalt hij.
export const noPlus = (spec) => { if (!spec?.plus) return spec; const { plus, plusFn, ...rest } = spec; return plus >= rest.min ? null : { ...rest, min: rest.min - plus }; };
// Hoeveel minuten van deze training extra zijn. Koos je zelf een andere lengte of soort, dan geldt het niet meer.
export const plusOf = (spec) => (spec?.plus && spec.len == null && spec.was == null && spec.out == null && (spec.fn === 'long' || spec.fn === spec.plusFn || spec.plus >= spec.min) ? Math.min(spec.plus, spec.min) : 0);
// Drie weken opbouwen, één week lichter. Zit een feestweek, een tussendoel of de afbouw in de weg, dan hooguit vier.
// Weken die al rustig zijn staan vast; daartussen zoeken we de beste plekken voor de herstelweken: nooit vlak naast een
// rustige week, liever niet in of vlak na de week van een licht tussendoel, en liefst in een drukke week. Weken van voor REST_FROM blijven zoals ze waren.
const RUN_COST = [Infinity, 3000, 1500, 0, 1000]; // hele getallen, anders bepaalt een afrondfout de keuze
function rhythm(weeks, settings, setRest) {
  const fixed = (w) => !w || w.after || ['taper', 'race'].includes(w.phase) || (w.mid && !w.swap) || w.longer || w.early || holidayWeek(w, settings) || (w.start < REST_FROM && w.recovery);
  for (let a = 0; a < weeks.length; a++) {
    if (fixed(weeks[a])) continue;
    let b = a; while (!fixed(weeks[b])) b++; // de week na het blok
    const cost = (run, end) => (RUN_COST[run] ?? 100000 * (run - 4)) + (run === 3 ? 0 : b - end); // wijkt het af, dan zo laat mogelijk
    const at = (i) => { // wat kost een herstelweek hier
      const w = weeks[i]; if (w.start < REST_FROM || w.noRest) return Infinity;
      return 500 + (w.kids ? 0 : settings.kidsMode !== 'never' && (weeks[i - 1]?.kids || weeks[i + 1]?.kids) ? 2600 : 300) + (w.swap || weeks[i - 1]?.swap ? 6000 : 0);
    };
    const best = { [a - 1]: { c: 0, from: null } };
    for (let i = a; i <= b; i++) {
      const own = i === b ? 0 : at(i); best[i] = { c: Infinity, from: null };
      for (let j = a - 1; j < i; j++) { const c = best[j].c + cost(i - j - 1, i) + own; if (c < best[i].c) best[i] = { c, from: j }; }
    }
    const rest = new Set(); for (let i = best[b].from; i != null && i >= a; i = best[i].from) rest.add(i);
    for (let i = a; i < b; i++) if (weeks[i].start >= REST_FROM && !!weeks[i].recovery !== rest.has(i)) setRest(weeks[i], rest.has(i));
    a = b;
  }
  // Een week met veel feestdagen is zelf al de lichte week: niet nog eens korter.
  for (const w of weeks) if (w.recovery && !w.after && !w.longer && w.start >= REST_FROM && holidayWeek(w, settings)) setRest(w, false);
  // Naast een week die om een andere reden al rustig is, blijft geen herstelweek staan.
  for (const w of weeks) if (w.recovery && !w.after && !w.longer && !w.early && w.start >= REST_FROM && [weeks[w.idx - 1], weeks[w.idx + 1]].some((x) => x && (x.recovery || (x.mid && !x.swap)))) setRest(w, false);
  // Welke soort zware training aan de beurt is, telt over de weken die echt zwaar zijn.
  const n = {}; for (const w of weeks) { n[w.phase] ??= 0; if (w.start >= REST_FROM) { w.hardIdx = n[w.phase]; w.lvl = Math.min(3, Math.floor(w.hardIdx / 2)); } if (!w.recovery) n[w.phase]++; }
  // In de laatste fase groeit je lange rit elke gewone week een stap. Zit er door het ritme een stap minder in, dan begint hij
  // een stap hoger (zo ver was je in de opbouw al), zodat je langste rit even lang blijft.
  const sp = weeks.filter((w) => w.phase === 'specifiek'); const can = (w) => !w.mid && !w.kids;
  const was = sp.filter((w, k) => can(w) && k % 4 !== 3).pop(); const now = sp.filter((w) => can(w) && !w.recovery).pop();
  if (was && now && weeks.some((w) => w.phase === 'opbouw')) {
    const k = sp.indexOf(was); const less = k - Math.floor((k + 1) / 4) - now.hardIdx;
    if (less > 0) for (const w of sp) if (w.start >= REST_FROM) w.longUp = 1;
  }
}
// Weinig uren: dan houdt een volle week de lange rit soms weken kort, terwijl longGrown doorloopt. Zonder grens haalt het
// schema dat in één keer in. Daarom hooguit een halfuur boven de langste rit die er al stond, en bij lopen twintig minuten.
// In de week na een zwaar tussendoel komt er niets bij.
const EVEN_FROM = '2027-01-04'; // weken van daarvoor blijven zoals ze waren
// Een fietser op weg naar een loop: de langste loop van de week wordt hooguit een kwartier langer dan de langste ervoor.
function evenCross(weeks, settings) {
  if (isRunGoal(settings)) return;
  // Weet Bergop niet hoe ver je loopt, dan is je eerste loop een halfuur. Liep je al verder, dan begin je daar.
  const far = settings.runKm || (settings.ranNow || settings.ran)?.km || 0; const from = Math.max(15, Math.min(75, r5(far * 6)));
  let top = from;
  for (const w of weeks) {
    if (!w.toCross) { if (w.mid && w.midGoal?.sport === 'Run') top = Math.max(from, r5(top * 0.75)); continue; }
    w.crossMax = top + 15;
    for (const d of generateWeek(w, settings, 1).days) for (const x of d.sessions) if (isRunFn(x.spec.fn)) top = Math.max(top, x.spec.min || 0);
  }
}
// Na een loop worden je loopjes weer ritten. Die week wordt hooguit een tiende drukker dan je drukste week ervoor.
function evenWeeks(weeks, settings) {
  if (isRunGoal(settings) || !settings.avail?.free) return;
  let top = 0; let sunday = false;
  for (const [i, w] of weeks.entries()) {
    if (sunday && w.start >= EVEN_FROM) w.sunLong = true; // gisteren reed je lang, ook als het deze week druk is: maandag niets zwaars
    const run = weeks[i - 1]?.mid && weeks[i - 1].midGoal?.sport === 'Run';
    if (run && top && w.start >= EVEN_FROM && !w.after) w.weekMax = r5(top * 1.1);
    const made = generateWeek(w, settings, 1).days;
    sunday = made[6].sessions.some((x) => x.spec.fn === 'long' && x.spec.min >= 150);
    if (!w.mid) top = Math.max(top, made.flatMap((d) => d.sessions).reduce((n, x) => n + (x.slot === 'ride' ? x.spec.min || 0 : 0), 0));
  }
}
// De lange rit groeit in kleine stappen. Zonder dit bleef hij in de eerste maanden steken op je dagtijd, om daarna in twee weken
// een uur langer te worden. We rekenen terug vanaf de lange ritten van later: elke gewone week ervoor is hooguit een kwartier
// korter, en in de laatste fase een halfuur. Je langste rit is de generale repetitie, en de zondag na een zware tocht is kort.
// Je uren per week en wat je lichaam al kan (longGrown) blijven de grens. Alleen als je lange rit langer mag duren dan die dag.
const SMOOTH_FROM = '2027-01-04'; // weken van daarvoor blijven zoals ze waren
function smoothLongs(weeks, settings) {
  if (isRunGoal(settings) || !settings.avail?.free || settings.longFit) return;
  const gold = goldFrom; goldFrom = ''; // met goud is de lijn dezelfde, met een andere inhoud. Alleen de ritten na de generale repetitie zijn er iets langer
  try { longLine(weeks, settings, (w) => !!gold && w.start >= gold); } finally { goldFrom = gold; }
}
function longLine(weeks, settings, golden) {
  const list = weeks.filter((w) => w.start >= SMOOTH_FROM && ['basis', 'opbouw', 'specifiek'].includes(w.phase) && !w.recovery && !w.mid && !w.kids)
    .map((w) => {
      const days = generateWeek(w, { ...settings, runOn: false, noCross: true, holidays: false }, 1).days; /* een feestdag of vast loopje verandert de lijn niet */ const rides = days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride');
      const m = rides.find((x) => x.spec.fn === 'long')?.spec.min || 0; const room = days.reduce((n, d) => n + (d.avail >= 30 ? d.avail : 0), 0);
      // keep: zo lang mag hij worden zonder dat er een andere training vervalt. Een rustige rit wordt hooguit wat korter.
      const keep = room - rides.reduce((n, x) => n + (x.spec.fn === 'long' ? 0 : x.spec.fn === 'z2' ? Math.min(45, x.spec.min || 0) : (x.spec.min || 0) + (['hiit', 'ramptest'].includes(x.spec.fn) && x.spec.min < 45 ? 10 : 0)), 0);
      const work = rides.reduce((n, x) => n + (['long', 'z2'].includes(x.spec.fn) ? 0 : (x.spec.min || 0) + (['hiit', 'ramptest'].includes(x.spec.fn) && x.spec.min < 45 ? 10 : 0)), 0);
      const main = Math.max(0, ...rides.map((x) => (['long', 'z2'].includes(x.spec.fn) ? 0 : (x.spec.min || 0) + (['hiit', 'ramptest'].includes(x.spec.fn) && x.spec.min < 45 ? 10 : 0))));
      return { w, m, was: m, room, work, main, keep: Math.floor(keep / 5) * 5, one: Math.max(...days.filter((d) => d.sessions.some((x) => x.spec.fn === 'long')).map((d) => d.avail), 0) + 30 };
    }).filter((x) => x.m);
  const raced = (a, b) => weeks.slice(a.w.idx, b.w.idx).some((w) => w.mid && !w.swap); // een zware tocht ertussen: dan begint het opnieuw
  // In de laatste fase niet eerst terug, maar verder waar je was.
  let best = 0; list.forEach((x, i) => { if (i && raced(list[i - 1], x)) best = 0; if (x.w.phase === 'specifiek') x.m = Math.max(x.m, best); best = Math.max(best, x.m); });
  // Een kort plan begint meteen met de opbouw: tot de eerste rustweek hooguit een kwartier per week erbij.
  if (list.length && !list.some((x) => x.w.phase === 'basis') && !weeks.slice(0, list[0].w.idx).some((w) => w.recovery && w.start >= weekStart(settings.planStart || w.start))) { // had je je eerste rustweek al, dan gaat je lange rit gewoon verder
    const pre = weeks[list[0].w.idx - 1];
    let was = pre?.start >= settings.planStart && !pre.kids ? generateWeek(pre, settings, 1).days.flatMap((d) => d.sessions).find((x) => x.spec.fn === 'long')?.spec.min || 0 : 0;
    for (const [i, x] of list.entries()) {
      if (i && x.w.idx - list[i - 1].w.idx > 1) break;
      if (was && x.m > was + 15) { x.m = was + 15; x.w.longTop = x.m; } was = x.m;
    }
  }
  const at = list.findIndex((x) => x.w.dress);
  const top = at < 0 ? 0 : Math.max(...list.slice(at).map((x) => x.m));
  if (at >= 0) {
    const d = list[at]; const far = Math.max(0, ...list.slice(0, at).map((x) => x.m)); d.m = Math.min(top, longGrown(settings, d.w));
    // Weinig uren: dan krijgt de generale repetitie de hele week, zodat het toch je langste rit wordt.
    const most = Math.min(longCap(settings.eventKm || MAIN_KM), longGrown(settings, d.w)); const all = Math.min(most, r5(d.room - 2), far + STRETCH);
    // Is je tocht veel langer dan je langste rit, dan vallen in die week de rustige ritten weg: naast de repetitie blijft één stevige training over.
    // Zonder rustweek ervoor is de week voor de repetitie wat korter, zodat je er fris aan begint en hij echt je langste rit wordt.
    const room = Math.min(most, Math.floor((d.room - 62) / 5) * 5); const pre = list[at - 1];
    if (room >= 270 && d.room < 482 && pre && d.w.idx - pre.w.idx === 1 && pre.w.phase === 'specifiek' && !raced(pre, d) && (!d.w.toCross || d.w.crossEasy)) {
      pre.m = Math.min(pre.m, r5(room * 0.8)); pre.w.longTop = pre.m;
      const two = list[at - 2]; if (two && pre.w.idx - two.w.idx === 1 && two.w.phase === 'specifiek' && !raced(two, d)) { two.m = Math.min(Math.max(two.m, room - 25), room - 10); two.w.longTop = two.m; }
    }
    // Een ervaren fietser kreeg hier ritten die nooit in de week passen. Die tellen dan niet als je langste rit.
    if (d.w.start >= SMOOTH_FROM && !goalReady(settings, d.w) && !weeks.some((w) => w.mid) /* met een tocht onderweg ligt de opbouw al vast */) for (const x of list.slice(0, at)) if (!raced(x, d)) x.m = Math.min(x.m, Math.max(180, Math.floor((x.room - x.main - (x.main > 70 ? 0 : 30)) / 5) * 5));
    const near = Math.max(0, ...list.slice(0, at).filter((x) => !raced(x, d)).map((x) => x.m)); // wat je voor een eerdere zware tocht reed, telt hier niet
    const bare = Math.min(most + (longGrown(settings, d.w) >= most + 15 && most < 345 ? 15 : 0), Math.floor((d.room - 62) / 5) * 5, Math.max(d.m, near + 45));
    const full = bare > d.room - 122 && bare >= near && (!d.w.toCross || d.w.crossEasy) && !goalReady(settings, d.w);
    const ready = longGrown(settings, d.w) >= top; // kan je lichaam die langste rit dan nog niet, dan groei je gewoon door
    if (!full && !ready) d.m = d.was;
    else if (full) { d.m = d.w.crossEasy ? Math.min(bare, Math.floor((d.room - 92) / 5) * 5) : bare; /* bij een loop na je doel blijft er plek voor een loopje */ for (const x of list.slice(0, at + 1)) if (x.w.phase === 'specifiek' && (!x.w.toCross || (x.w.crossEasy && x.w !== d.w))) x.w.hungry = true; if (!raced(list[0], d)) climbOn(list); }
    else if (top <= far && all > top && !d.w.crossEasy && !goalReady(settings, d.w)) { d.m = all; d.w.solo = true; d.w.longTop = all; }
    if (full || ready) for (const x of list.slice(at + 1)) { const most = [0.7, 195]; /* na je generale repetitie duidelijk korter */ if (x.w.total <= 8 && x.w.start >= SMOOTH_FROM && x.w.total - 1 - x.w.idx === 2 && x.w.idx - d.w.idx >= 2) most[0] = 0.82; /* een kort plan met een vroege generale: twee weken voor je tocht nog één keer langer */ x.m = Math.min(x.m, r5(d.m * most[0]), most[1]); x.w.longTop = x.m; x.w.eased = true; }
  }
  // Reed je in de laatste weken al een lange tocht, bijvoorbeeld een fietsweekend, dan is dat je generale repetitie. Daarna bouw je af:
  // drie weken voor je doel hooguit 4 uur, twee weken ervoor hooguit 3 uur en een kwartier.
  else if (weeks.some((w) => w.mid && !w.swap && w.midGoal.sport === 'Ride' && [3, 4, 5].includes(w.total - 1 - w.idx))) for (const x of list) {
    const to = x.w.total - 1 - x.w.idx; const seen = weeks.some((w) => w.mid && !w.swap && w.midGoal.sport === 'Ride' && w.idx < x.w.idx && w.total - 1 - w.idx <= 5);
    if (seen && to <= 3) { x.m = Math.min(x.m, to === 3 ? 240 : 195); x.w.longTop = x.m; }
  }
  // Geen generale repetitie, omdat het in die weken druk is? Dan in de laatste twee weken voor je doel geen heel lange rit meer.
  else for (const x of list) if (x.w.total - 1 - x.w.idx <= 2 && x.m > 195) { x.m = 195; x.w.longTop = x.m; }
  // Een vroege generale repetitie: wordt een latere rit toch nog even lang, dan is het geen generale. De laatste twee weken blijven hoe dan ook korter.
  if (at >= 0 && list[at].w.total - 1 - list[at].w.idx >= 5) {
    for (const x of list.slice(at + 1)) if (x.w.total - 1 - x.w.idx <= 2 && x.m > 195) { x.m = 195; x.w.longTop = x.m; }
    if (list.slice(at + 1).some((x) => x.m >= list[at].m)) list[at].w.dress = false;
  }
  // De week voor een zware tocht is lichter: je bent er dan klaar voor, nu fris worden.
  for (const x of list) if (weeks[x.w.idx + 1]?.mid && !weeks[x.w.idx + 1].swap) { x.m = Math.min(x.m, r5(Math.max(...list.slice(0, list.indexOf(x) + 1).map((y) => y.m)) * ((weeks[x.w.idx + 1].midGoal.km || 0) >= 200 ? 0.5 : 0.7))); x.w.longTop = x.m; }
  for (const x of list) if (x.w.past?.big) { x.m = r5(x.m * 0.7); x.w.longTop = x.m; }
  for (let i = list.length - 2; i >= 0; i--) if (!list[i].w.longTop) list[i].m = Math.max(list[i].m, list[i + 1].m - (list[i + 1].w.phase !== 'specifiek' ? (list[i + 1].w.idx - list[i].w.idx > 1 ? 30 : 15) /* na een rustweek ben je fris */ : list[i + 1].m <= 225 ? 15 : list[i + 1].w.dress ? (list[i + 1].w.hungry ? 10 : 30) : 20));
  // In de eerste maanden liever elke week een klein stapje dan weken gelijk: een rechte lijn naar je langste rit van de opbouw,
  // zolang er geen andere training voor hoeft te vervallen en je niet over de grens komt waarboven de rest van je week inkrimpt.
  let from = 0;
  while (from < list.length) {
    let to = from; while (to + 1 < list.length && !raced(list[to], list[to + 1]) && list[to + 1].w.phase !== 'specifiek') to++;
    const part = list.slice(from, to + 1).filter((x) => !x.w.longTop && x.w.phase !== 'specifiek'); const end = part.length ? Math.max(...part.map((x) => x.m)) : 0; const n = part.findIndex((x) => x.m === end);
    for (let i = 1; i < part.length; i++) part[i].m = Math.max(part[i].m, Math.min(Math.floor((part[0].m + (end - part[0].m) * Math.min(1, i / Math.max(1, n * (part.length >= 9 ? 0.6 : 1)))) / 5) * 5, part[i].keep, part[i].one));
    from = to + 1;
  }
  // Naar een heel lange heuveltocht groeit de lange rit ook in de opbouw door, met één stevige training ernaast.
  if (goalLand(settings) === 'heuvel' && (Number(settings.eventKm) || MAIN_KM) >= 200) for (let i = 1; i < list.length; i++) {
    const [p, x] = [list[i - 1], list[i]];
    if (x.w.phase !== 'opbouw' || x.w.idx < 5 || x.w.start < EVEN_FROM || x.w.longTop || x.w.ftpTest || x.w.toCross || x.w.soften || x.w.easing || raced(p, x) || x.m >= p.m + 10) continue;
    const m = Math.min(p.m + 20, x.one, longGrown(settings, x.w), Math.floor((x.room - x.main - 60) / 5) * 5); if (m > x.m) { x.m = m; x.w.single = true; }
  }
  for (const x of list) if (x.extra && x.m >= x.one) x.m = Math.min(x.m + x.extra, Math.floor((x.room - x.main - 60) / 5) * 5);
  // Met goud, voor de bergen: in de lange maanden ervoor is de lange rit vlak voor een rustweek twee keer duidelijk langer, naar hooguit
  // 4 uur en een kwartier en dan 4,5 uur. Daarnaast blijven één stevige training en een kort ritje over, dus het past binnen je uren.
  if (at >= 0 && list[at].w.hungry && goalLand(settings) === 'berg') {
    const far = list.filter((x) => golden(x.w) && x.w.phase !== 'specifiek' && x.w.idx >= 12 && weeks[x.w.idx + 1]?.recovery && !x.w.longTop && !x.w.toCross && !x.w.ftpTest).slice(0, 2);
    // Had je een pauze, dan hooguit een uur langer dan je langste rit van de vier weken ervoor.
    const lately = (w) => (weeks.slice(0, w.idx).some((y) => y.back) ? Math.max(0, ...list.filter((y) => y.w.idx < w.idx && y.w.idx >= w.idx - 4).map((y) => y.m)) + 60 : Infinity);
    const step = (x) => { const p = list[list.indexOf(x) - 1]; return p && weeks.slice(0, x.w.idx).some((y) => y.back && y.idx >= x.w.idx - 16) ? (p.w.hornTest ? Math.min(p.m, 185) : p.m) /* naast de lange klimtest was die rit korter */ + 45 : Infinity; }; // en hooguit drie kwartier langer dan de vorige
    far.forEach((x, i) => { const m = Math.min([255, 270][i], lately(x.w), step(x), longGrown(settings, x.w), Math.floor((x.room - x.main - 30) / 5) * 5); if (m > x.m) { x.m = m; x.w.hungry = true; x.w.single = true; }
      // De week ervoor groeit al een stap mee, met één zware training: zo is de sprong kleiner en zijn er geen drie zware dagen.
      const pre = i && list[list.indexOf(x) - 1]; if (pre && x.w.idx - pre.w.idx === 1 && !pre.w.longTop && !pre.w.toCross && !pre.w.ftpTest) { const p = Math.min(x.m - 30, longGrown(settings, pre.w), Math.floor((pre.room - pre.main - 60) / 5) * 5); if (p > pre.m) { pre.m = p; pre.w.single = true; } } });
  }
  // Een lange heuveltocht: in de zware week vlak voor een rustweek naast je lange rit één zware training, geen twee.
  if (at >= 0 && goalLand(settings) === 'heuvel') for (const x of list.slice(0, at)) if (golden(x.w) && x.w.phase === 'specifiek' && x.m >= 210 && weeks[x.w.idx + 1]?.recovery && !x.w.ftpTest && !x.w.toCross) x.w.single = true;
  for (const x of list) if (x.m > x.was && !goalReady(settings, x.w)) x.w.longAim = x.m;
  // Na een heel lange zondag komt je enige zware training liever op donderdag. En een rustweek is niet minder dan ongeveer de helft.
  for (const x of list) {
    const next = weeks[x.w.idx + 1]; if (!next || next.mid) continue;
    if (next.recovery) next.longLow = golden(next) && !x.w.back && !x.w.soften /* rond een pauze is rust ook echt rust */ ? Math.min(165, r5(x.m * 0.65)) /* met goud ongeveer een derde minder dan de week ervoor, en niet de helft */ : Math.min(120, r5(x.m * 0.5)); else next.rodeLong = x.m;
  }
}
// Een lange aanloop naar een heel lange tocht: ook in de opbouw blijft de lange rit groeien, van je langste rit in de basis naar
// een uur langer. In de tweede helft blijft er dan één zware training over, naast de lange rit en een rustige rit.
function climbOn(list) {
  const base = Math.max(0, ...list.filter((x) => x.w.phase === 'basis').map((x) => x.m)); const part = list.filter((x) => x.w.phase === 'opbouw' && !x.w.longTop && !x.w.toCross);
  if (base < 150 || part.length < 5) return;
  // Het laatste blok van de basis groeit straks ook een beetje door: er is dan maar één zware training, dus de rustige ritten worden korter.
  list.filter((x) => x.w.phase === 'basis' && x.w.idx >= 10 && !x.w.longTop && !x.w.toCross).slice(-3).forEach((x, i) => { x.extra = 5 * (i + 1); });
  const from = Math.max(base, ...part.map((x) => x.m)); let top = from;
  part.forEach((x, i) => {
    const aim = Math.floor((from + (60 * (i + 1)) / part.length) / 5) * 5; const both = Math.floor((x.room - x.work - 30) / 5) * 5;
    const m = Math.min(aim, top + 20, x.one + 60, i >= part.length / 4 ? Math.floor((x.room - x.main - 30) / 5) * 5 : both);
    if (m > x.m) { x.m = m; x.w.hungry = true; if (m > both) x.w.single = true; } top = Math.max(top, x.m);
  });
  // Begint de laatste fase, dan niet ineens veel korter: hooguit 20 minuten terug, met één zware training ernaast.
  for (const x of list) if (x.w.phase === 'specifiek' && x.w.hungry && !x.w.dress && !x.w.longTop) {
    const m = Math.min(top + 5, x.one + 60, Math.floor((x.room - x.main - (x.main > 70 ? 0 : 30)) / 5) * 5); if (m > x.m) { x.m = m; x.w.single = true; } // naast een lange klimtest hoeft er geen rustige rit meer bij
  }
}
function evenLongs(weeks, settings) {
  if (!settings.avail?.free) return;
  if (isRunGoal(settings)) {
    let top = 0; let easy = 0; let last = 0; let sun = false; // sun: je lange loop was op zondag
    let back = 0; let held = false; // na lopen en wandelen: hooguit een kwartier langer dan je sindsdien liep, tot je weer op je oude lengte zit
    for (const w of weeks) {
      if (w.start >= SMOOTH_FROM) { w.ranLong = last; w.ranSun = sun; } last = 0; sun = false;
      if (top && w.start >= EVEN_FROM && !w.after) w.longMax = w.past?.big ? r5(top * 0.75) : top + (weeks[w.idx - 1]?.past?.big ? 0 : 20); // na een zware loop eerst korter, de week erna hooguit terug naar je langste
      if (w.walk) { back = 0; held = true; } else if (held && back >= top) held = false;
      if (held && !w.walk && back && w.start >= SMOOTH_FROM) w.longMax = Math.min(w.longMax || Infinity, back + 15);
      if (easy && settings.runBase === 'new' && w.start >= EVEN_FROM) w.qualMax = Math.max(30, easy) + 15; // je eerste training met versnellingen is niet ineens dubbel zo lang
      for (const d of generateWeek(w, settings, 1).days) for (const x of d.sessions) {
        if (x.spec.fn === 'runlong') { top = Math.max(top, x.spec.min); last = x.spec.min; sun = d.d === 6; if (held) back = Math.max(back, last); } else if (isRunFn(x.spec.fn)) easy = Math.max(easy, x.spec.min || 0);
      }

    }
    return;
  }
  if (!settings.grow) return;
  let from = null; let best = 0; let seen = []; // seen: je langste rit in de laatste drie weken
  for (const w of weeks) {
    if (!growsAt(settings, w)) continue;
    const b = growBase(settings, w); if (w.start < b.from) continue;
    if (b.from !== from) { from = b.from; best = b.long; seen = []; }
    if (w.start >= EVEN_FROM) w.longMax = best + (w.past?.big ? 0 : STRETCH);
    // Drie weken alleen korte lange ritten, bijvoorbeeld door drukke weken? Dan niet in één keer terug naar je langste.
    const late = Math.max(0, ...seen); if (w.start >= SMOOTH_FROM && seen.length === 3 && late < best * 0.65) w.longMax = Math.min(w.longMax, Math.max(late + 60, Math.min(late * 3, r5(best * 0.9))));
    let now = 0;
    for (const d of generateWeek(w, settings, 1).days) for (const x of d.sessions) if (x.spec.fn === 'long') { now = Math.max(now, x.spec.min); if (!settings.insideWeeks?.includes(w.start)) best = Math.max(best, x.spec.min); }
    seen = [...seen, now].slice(-3);
  }
}

// De eerste test begint met een oefenrit: dezelfde trapjes, maar niet tot het uiterste. De test zelf komt een week
// later. Staat er binnen vier weken toch al een test, dan is dat de eerste. Plannen van voor TRY_FROM blijven zoals ze waren.
const TRY_FROM = '2026-12-28';
function firstTry(weeks) {
  const [first, next] = weeks.filter((w) => w.ftpTest);
  if (!first) return;
  if (weeks.length <= 8 && first.start >= SMOOTH_FROM) { first.firstTest = true; if (next) next.ftpTest = false; return; } // een heel kort plan: meteen de test, dan blijft er een week over om te trainen
  const soon = next && next.idx - first.idx <= 4;
  const to = soon ? next : weeks.slice(first.idx + 1, first.idx + 4)
    .find((w) => w.phase === first.phase && !w.recovery && !w.mid && !(next && next.idx - w.idx < 4));
  if (!to) return;
  first.ftpTest = false; first.ftpTry = true; to.ftpTest = true; to.firstTest = true;
  if (!soon) to.tryFrom = first.start;
}

// De week van de oefenrit en de week van de eerste test.
const isLead = (w) => !!(w.ftpTry || (w.firstTest && w.ftpTest));

// Komt de aanloop met je eigen dagen niet uit? Dan zoeken we hooguit twee dagen die het meest helpen, en vraagt de app
// of dat kan. Eerst telt of de test en de oefenrit er zijn, dan de korte rit vlak voor de test, dan de mixrit.
export const LEAD_MIN = 45;
export function leadExtra(settings, from = '') {
  if (isRunGoal(settings)) return null;
  const weeks = season(settings).filter(isLead);
  if (!weeks[0]?.ftpTry) return null;
  const withDays = (list) => ({ ...settings, extraDays: { ...settings.extraDays, ...Object.fromEntries(list.map((d) => [d, LEAD_MIN])) } });
  const worth = (list) => { const s = withDays(list);
    return weeks.reduce((n, w) => {
      const f = generateWeek(w, s, 1).days.map((d) => d.sessions.find((x) => x.slot === 'ride')?.spec.fn || '');
      const test = f.indexOf('ramptest'); const tried = f.indexOf('ramptry');
      // Een rustige loop vlak ervoor maakt je benen ook los: dan hoeft er geen rit bij.
      const loose = f.includes('openers') || (test > 0 && f.slice(Math.max(0, test - 2), test).includes('run'));
      const mixed = f.includes('mix') || (tried > 0 && f.slice(0, tried).includes('run'));
      return n + (test >= 0 ? 8 : 0) + (tried >= 0 ? 4 : 0) + (loose && test >= 0 ? 2 : 0) + (mixed ? 1 : 0);
    }, 0); };
  const off = (w, d) => !!freeFor(settings, addDays(w.start, d));
  const time = (w, d) => (off(w, d) ? 0 : Math.max(settings.avail[w.kids ? 'kids' : 'free'][d] || 0, settings.extraDays?.[addDays(w.start, d)] || 0));
  const free = weeks.flatMap((w) => [0, 1, 2, 3, 4, 5, 6].map((d) => ({ w, d, date: addDays(w.start, d), now: time(w, d) })))
    .filter((x) => x.date >= from && x.now < LEAD_MIN && !off(x.w, x.d) && !(settings.runOn && (settings.runDays || []).includes(x.d)));
  const out = []; let base = worth([]);
  while (out.length < 2) {
    const got = out.map((x) => x.date);
    const near = (x) => [(x.d + 6) % 7, (x.d + 1) % 7].filter((d) => time(x.w, d) >= 30).length; // zondag en maandag liggen ook naast elkaar
    // Bij gelijke winst: een dag die je al had maar te kort is, dan met rust ertussen, dan dezelfde weekdag als de vorige.
    const score = (x) => (x.now >= 30 ? 0 : 4) + near(x) + (out.length && dow(out[0].date) !== x.d ? 0.5 : 0) + x.d / 100;
    const all = free.filter((x) => !got.includes(x.date)).map((x) => ({ ...x, win: worth([...got, x.date]) - base })).filter((x) => x.win > 0);
    if (!all.length) break;
    const top = Math.max(...all.map((x) => x.win)); const same = all.filter((x) => x.win === top).sort((a, b) => score(a) - score(b));
    const best = same[0];
    out.push({ date: best.date, now: best.now, options: same.filter((x) => x.w === best.w).map((x) => x.date).sort() });
    base += top;
  }
  return out.length ? { start: weeks[0].start, days: out.sort((a, b) => (a.date < b.date ? -1 : 1)) } : null;
}

// Is een fase lang, dan klopt je FTP aan het eind niet meer. Zitten er meer dan 10 weken tussen
// twee tests, dan komt er een bij, in de eerste week na een herstelweek (dan ben je fris) en het
// dichtst bij 8 weken na de vorige. Dit is een vuistregel van coaches, geen uitkomst van onderzoek.
// Niet vlak voor een tussendoel, en minstens 4 weken van een andere test.
const TEST_GAP = 10;

function extraTests(weeks, room = 0) {
  const full = new Set(); // geen goede week gevonden: dan blijft het zo
  for (;;) {
    const at = weeks.filter((w) => w.ftpTest).map((w) => w.idx);
    const g = at.findIndex((a, i) => at[i + 1] - a > TEST_GAP && !full.has(a));
    if (g < 0) return;
    const [a, b] = [at[g], at[g + 1]];
    const best = weeks.slice(a + 4, b - 3)
      .filter((w) => !w.recovery && !w.mid && !w.past?.big && !(w.toMid <= 2) && weeks[w.idx - 1].recovery && w.idx - a >= room && b - w.idx >= room)
      .sort((x, y) => Math.abs(x.idx - a - 8) - Math.abs(y.idx - a - 8))[0];
    if (best) best.ftpTest = true; else full.add(a);
  }
}

// Voor de bergen, met goud: nog een test na de laatste herstelweek die minstens 5 weken voor je doel ligt, zodat je
// laatste zware weken en het tempo op de klimmen op een verse meting rusten.
// Net terug na een pauze, door ziekte, een blessure of drukte: de eerste week of weken alleen rustig, zonder intervallen en zonder
// test. Een test schuift naar de eerstvolgende gewone week die niet meer rustig hoeft.
function backWeeks(weeks, settings) {
  const run = isRunGoal(settings);
  const soften = () => { let was = false; for (const w of weeks) { if (w.back) was = true; else if (was && !w.recovery) { w.soften = true; was = false; const next = weeks.slice(w.idx + 1).find((x) => !x.recovery); if (next) next.easing = true; const then = next && weeks.slice(next.idx + 1).find((x) => !x.recovery); if (then) then.gentle = true; if (run && w.ftpTest && next && !settings.noTest?.[next.start] && !next.ftpTest && !next.mid && !next.dress && !['taper', 'race'].includes(next.phase)) { w.ftpTest = false; next.ftpTest = true; for (const x of weeks.slice(next.idx + 1, next.idx + 5)) x.ftpTest = false; /* geen twee tests kort na elkaar */ } /* de looptest valt niet weg, maar komt een week later */ /* en de week daarna nog geen twee stevige lopen */ } } }; // je eerste stevige week na een loopstop is een halve
  const at = (w, k) => w.start >= SMOOTH_FROM && !w.mid && backEase(settings, w, run) <= k;
  for (const w of weeks) if (['basis', 'opbouw', 'specifiek'].includes(w.phase) && at(w, 0.75)) { w.back = true; w.calm = true; if (run && backEase(settings, w, true) <= 0.6) w.walk = true; }
    else if (w.phase === 'taper' && at(w, 0.65)) { w.back = true; w.calm = true; } // drie weken of langer niets gedaan, vlak voor je doel: alleen rustig
  // Begon je weer met lopen en wandelen, dan hebben je pezen langer nodig dan je conditie: de eerste twee weken daarna geen test.
  const early = (w) => { let n = 0; for (let i = w.idx - 1; i >= 0; i--) { if (weeks[i].walk) return true; if (!weeks[i].recovery && ++n >= 2) return false; } return false; }; // een rustige week telt niet mee
  const fresh = (w, k = '') => (run ? early(w) : k === 'hornTest' && weeks.slice(Math.max(0, w.idx - 2), w.idx).some((x) => x.back)); // de lange klimtest is ook na een pauze op de fiets te zwaar voor je eerste stevige week
  for (const w of weeks) for (const k of ['ftpTest', 'ftpTry', 'hornTest']) {
    if (!(w.back || fresh(w, k)) || !w[k]) continue;
    // Niet naast een andere test, niet in de week van je generale repetitie en niet vlak voor je doel. Past het nergens, dan vervalt hij.
    w[k] = false; const to = weeks.slice(w.idx + 1, w.idx + 5).find((x) => !x.back && !fresh(x, k) && !x.recovery && !x.mid && !x.past?.big && !(x.toMid <= 2) && !x.ftpTest && !x.ftpTry && !x.hornTest && !x.dress && !(k === 'hornTest' && x.kids && [...(settings.avail?.kids || [])].sort((a, b) => b - a)[1] < 85)
      && x.total - 1 - x.idx >= 4 && ['basis', 'opbouw', 'specifiek'].includes(x.phase));
    if (to && (k === 'hornTest' || !settings.noTest?.[to.start])) { to[k] = true; if (k === 'ftpTest' && w.firstTest) to.firstTest = true; }
  }
  soften();
}
// Twee FTP-tests binnen vier weken zeggen niets nieuws en kosten een training. Net na een pauze vervalt de eerste, vlak voor een
// zware tussentocht de tweede, en anders de eerste.
function fewerTests(weeks, settings) {
  const list = weeks.filter((w) => w.ftpTest);
  for (let i = 1; i < list.length; i++) {
    const [a, b] = [list[i - 1], list[i]];
    if (b.idx - a.idx > 4 || a.start < SMOOTH_FROM || a.firstTest || settings.noTest?.[b.start]) continue;
    const off = !a.soften && b.toMid <= 5 ? b : a; if (off === a && !a.soften && i > 1 && b.idx - list[i - 2].idx > 12) continue; // anders zit er te veel tijd tussen
    off.ftpTest = false; if (off === b) list[i] = a;
  }
}
function lateTest(weeks) {
  const last = weeks.filter((w) => w.ftpTest).pop(); const end = weeks.length - 1;
  if (!last || end - last.idx <= 8) return;
  const w = weeks.filter((x) => isGold(x) && x.start >= SMOOTH_FROM && x.idx - last.idx >= 4 && end - x.idx >= 5 && x.phase === 'specifiek' && !x.recovery && !x.mid && !x.past?.big && !(x.toMid <= 2) && weeks[x.idx - 1].recovery).pop();
  if (w) { w.ftpTest = true; if (weeks[w.idx + 1]) weeks[w.idx + 1].climbNext = true; } // de klimtraining van die week schuift naar het stevige weekend erna
}

// De generale repetitie: de lange rit van drie weken voor je doel, of vier als dat beter past (geen drukke week,
// herstelweek of tussendoel). Rijd je in die tijd al een tocht, dan is dat je generale.
function pickDress(weeks, settings) {
  const off = (w) => [5, 6].some((d) => freeFor(settings, addDays(w.start, d))); // een vrij weekend maakt de lange rit kort
  const at = (n) => weeks[weeks.length - 1 - n];
  if ([2, 3, 4, 5].some((n) => at(n)?.mid && !at(n).swap && at(n).midGoal.sport === 'Ride')) return;
  // In een drukke week past zo'n lange rit niet, en een test en een generale samen is te veel.
  const busy = (w) => w.kids && w.start >= SMOOTH_FROM && settings.kidsMode !== 'always';
  const brisk = weeks.length <= 5 && weeks[0].start >= SMOOTH_FROM && ['regular', 'strong'].includes(rideTier(settings, weeks[0])); // een heel kort plan, en je rijdt al: dan twee weken voor je tocht
  const all = (brisk ? [at(2)] : [at(3), at(4)]).filter((w) => w?.phase === 'specifiek' && !w.recovery && !w.mid && !w.past?.big);
  const ok = all.some((w) => w.start < SMOOTH_FROM) ? all /* een week die al loopt blijft zoals hij was */ : all.filter((w) => !busy(w) && !w.ftpTest && !w.ftpTry);
  // Kan het in die twee weken niet, bijvoorbeeld door een drukke week, dan iets eerder: beter een vroege generale dan geen.
  if (!ok.length) ok.push(...[at(5), at(6)].filter((x) => x && x.start >= SMOOTH_FROM && x.phase === 'specifiek' && !x.recovery && !x.mid && !x.past?.big && !busy(x) && !x.ftpTest && !x.ftpTry && !(x.toMid <= 1)).slice(0, 1));
  const w = ok.find((x) => !x.kids && !off(x)) || ok.find((x) => !off(x)) || ok.find((x) => !x.kids) || ok[0];
  if (w) w.dress = true;
}

// Horn-test: de slotklim van Kitzbühel (7,1 km, 870 hm) drie keer op de trainer, om te
// voelen hoe hij is en te zien of je vooruitgaat. Doelmomenten: halverwege Opbouw, begin
// Specifiek en zo laat mogelijk maar minstens 4 weken voor de tocht. Valt zo'n week op een
// herstelweek, een FTP-test of rond een tussendoel, dan de dichtstbijzijnde gewone week.
// Altijd minstens 3 weken tussen twee tests; is er geen plek, dan valt er een af.
export const isKitz = (s) => /kitzb/i.test(`${s.eventName || ''} ${s.eventShort || ''}`);
function pickHornWeeks(weeks, settings) {
  const last = weeks.length - 1; const brief = weeks[last].start >= SMOOTH_FROM;
  if (brief && weeks.length <= 10) return; // in een kort plan is de FTP-test genoeg: de weken zijn om te trainen
  const ok = (w) => ['opbouw', 'specifiek'].includes(w.phase) && !w.recovery && !w.mid && !w.past?.big && !w.ftpTest && !w.ftpTry && !w.dress && !(w.kids && w.start >= REST_FROM && [...(settings.avail?.kids || [])].sort((a, b) => b - a)[1] < 85) /* in een drukke week moet hij passen, naast je lange rit */
    && !(w.toMid && w.toMid <= 1) && last - w.idx >= 4;
  const op = weeks.filter((w) => w.phase === 'opbouw');
  const sp = weeks.filter((w) => w.phase === 'specifiek');
  const targets = [op.length && !(brief && weeks.length <= 14) ? op[Math.floor(op.length / 2)].idx : null, sp.length && sp[0].start < SMOOTH_FROM ? sp[0].idx : null /* twee keer vergelijken is genoeg: daartussen gaan gewone blokken voor */, last - (weeks[last].start >= SMOOTH_FROM ? 6 : 4)]; // de laatste weken zijn voor de langste ritten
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

// Waar een tussendoel valt: 'voor' je einddoel, 'na' (tot 8 weken erna, het plan loopt dan door)
// of 'niet' (zelfde week als je einddoel, of te lang erna): dan telt hij niet mee.
export function midPlace(settings, date) {
  if (!date || !settings.eventDate) return 'voor';
  const gap = weeksBetween(weekStart(settings.eventDate), weekStart(date));
  return gap < 0 ? 'voor' : gap >= 1 && gap <= 8 ? 'na' : 'niet';
}

// Hoogtemeters van een bekende tocht, voor een tussendoel waar ze niet bij staan. 0 = onbekend.
export const knownHm = (name, km) => EVENTS.find((e) => e.name === name)?.routes.find((r) => r.km === Number(km) && r.hm)?.hm || 0;

// De tussendoelen als lijst, gesorteerd op datum. Leest ook de oude losse velden.
export function midGoals(settings) {
  const list = Array.isArray(settings.mids) ? settings.mids
    : settings.midDate ? [{ name: settings.midName, date: settings.midDate, km: settings.midKm }] : [];
  // cross: een tussendoel in de andere sport dan je einddoel.
  const main = isRunGoal(settings) ? 'Run' : 'Ride';
  return list.filter((g) => g && g.date && !g.draft)
    .map((g) => {
      const sport = g.sport === 'Run' ? 'Run' : 'Ride';
      return { name: g.name || 'Tussendoel', date: g.date, km: Number(g.km) || (sport === 'Run' ? 21.1 : 150), hm: sport === 'Run' ? 0 : Number(g.hm) || knownHm(g.name, g.km), sport, cross: sport !== main };
    })
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

// De langere loop naar een loop als tussendoel van een fietser: groeit naar driekwart van de
// verwachte tijd, hooguit 2 uur, twee weken ervoor het langst. Nooit veel langer dan je die dag hebt.
export function crossRunMin(week, avail, busy = false, own = false) { // busy: een drukke week, dan nooit langer dan je tijd
  const peak = clamp(week.toCrossKm * 6.25 * 0.75, 40, 120);
  let m = week.toCross === 1 ? peak * 0.6 : peak * (1 - (week.toCross - 2) * 0.1);
  if (week.recovery) m *= 0.7;
  return Math.max(30, Math.min(r5(m), busy ? Math.max(30, avail) : own && week.start >= REST_FROM ? Math.max(30, avail) : week.kids ? Math.max(60, avail) : avail + 30));
}
// De langere rustige rit naar een fietstocht als tussendoel van een loper: hooguit 3,5 uur.
function crossRideMin(week, day, busy, own = false) {
  const m = eventMinutes(week.toCrossKm) * 0.6 * (week.toCross === 1 ? 0.65 : 1 - (week.toCross - 2) * 0.12) * (week.recovery ? 0.7 : 1);
  if (busy) return Math.min(r5(m), 210, day.avail);
  // Koos je dat je lange training binnen de tijd van die dag blijft, dan geldt dat ook hier. Een herstelweek is altijd korter.
  if (own && week.start >= REST_FROM) return Math.max(30, Math.min(r5(m), 210, week.recovery ? r5(day.avail * 0.75) : day.avail));
  return Math.max(60, Math.min(r5(m), 210, day.d >= 5 && !week.kids ? 210 : day.avail + 30));
}

// Wat iemand al kan: de lange training die hij nu aankan, in minuten, per sport. Uit de langste
// loop en rit van de laatste 16 weken. Een deel telt mee (85%, na zes weken 70%), en wie er de
// laatste vier weken weinig aan deed begint lager; helemaal niets gedaan is weer van voren af aan.
// acts: [{ date, sport: 'Run' | 'Ride', min }]
export function fitFrom(acts, today) {
  const one = (sport) => {
    const list = acts.filter((a) => a.sport === sport && a.min > 0 && a.date <= today && daysBetween(a.date, today) <= 112);
    const recent = list.filter((a) => daysBetween(a.date, today) <= 28).length;
    if (!recent) return 0;
    const best = Math.max(...list.map((a) => a.min * (daysBetween(a.date, today) <= 42 ? 0.85 : 0.7)));
    return r5(best * (recent >= 4 ? 1 : 0.7));
  };
  return { run: one('Run'), ride: one('Ride') };
}
// Hoeveel je per week traint: minuten lopen (runWeek) en alles samen (week). Het gemiddelde van de laatste
// vier weken, of 80% van dat van twaalf weken als je net een rustige maand had. Bij minder dan vier
// trainingen in vier weken weten we te weinig: dan 0, en blijft het schema zoals het is.
export function volumeFrom(acts, today) {
  const one = (list) => {
    const sum = (n) => list.filter((a) => a.min > 0 && a.date <= today && daysBetween(a.date, today) < n);
    const per = (n) => sum(n).reduce((m, a) => m + a.min, 0) / (n / 7);
    return sum(28).length < 4 ? 0 : Math.round(Math.max(per(28), per(84) * 0.8));
  };
  // Je gewone duur, per sport: de middelste van de laatste zes weken. Een gemiddelde zou door één lange
  // training omhoog gaan. Ritjes onder de twintig minuten (naar je werk, de winkel) tellen niet mee.
  const usual = (sport) => {
    const list = acts.filter((a) => a.sport === sport && a.min >= 20 && a.date <= today && daysBetween(a.date, today) < 42)
      .map((a) => a.min).sort((a, b) => a - b);
    return list.length < 4 ? 0 : Math.round((list[Math.floor((list.length - 1) / 2)] + list[Math.ceil((list.length - 1) / 2)]) / 2);
  };
  // Hoe regelmatig je loopt: in hoeveel van de laatste acht weken minstens twee keer.
  const often = (sport) => [...Array(8).keys()].filter((w) => acts.filter((a) => a.sport === sport && a.min > 0 && a.date <= today && Math.floor(daysBetween(a.date, today) / 7) === w).length >= 2).length;
  return { runWeek: one(acts.filter((a) => a.sport === 'Run')), rideWeek: one(acts.filter((a) => a.sport === 'Ride')), week: one(acts),
    runTyp: usual('Run'), rideTyp: usual('Ride'), steady: often('Run'), rideSteady: often('Ride') };
}
// Je verste rit of loop van de laatste drie jaar. Het afgelopen jaar telt helemaal, het jaar ervoor voor
// driekwart en het derde jaar voor de helft. Wat dan het zwaarst telt, is je basis.
// acts: [{ date, km }]. Geeft { km: wat meetelt, real: de echte afstand, date, years: in hoeveel jaren je
// minstens 80% daarvan deed }.
export const YEAR_WEIGHT = [1, 0.75, 0.5];
export function furthest(acts, today) {
  const best = [null, null, null];
  for (const a of acts) {
    const n = daysBetween(a.date, today); if (!(a.km > 0) || !(n >= 0) || n > 1095) continue;
    const y = Math.min(2, Math.floor(n / 365)); if (!best[y] || a.km > best[y].km) best[y] = a;
  }
  const y = [0, 1, 2].reduce((b, i) => ((best[i]?.km || 0) * YEAR_WEIGHT[i] > (best[b]?.km || 0) * YEAR_WEIGHT[b] ? i : b), 0);
  const r1 = (n) => Math.round(n * 10) / 10; const top = best[y];
  return !top ? { km: 0, real: 0, date: null, years: 0 }
    : { km: r1(top.km * YEAR_WEIGHT[y]), real: r1(top.km), date: top.date, years: best.filter((b) => b && b.km >= top.km * 0.8).length };
}
// Hoeveel je training sinds die stand gegroeid mag zijn: 8% per week.
const grown = (f, week) => 1.08 ** Math.max(0, daysBetween(f.from, week.start) / 7);
// Wat dat betekent voor je lopen: 'starter' onder een uur per week, 'strong' vanaf drie uur en al zes van
// de acht weken regelmatig: een paar drukke weken maken nog geen ervaren loper. Leeg: niet bekend.
export function runTier(settings, week) {
  const { runWeek: v, steady = 0 } = fitAt(settings, week) || {};
  const tier = !v ? '' : v < 60 ? 'starter' : v >= 180 && steady >= 6 ? 'strong' : 'regular';
  // Zette je het antwoord uit je gegevens zelf anders (runOwn), dan gaat dat voor.
  if (!tier || !settings.runOwn) return tier;
  return settings.runBase !== 'weekly' ? 'starter' : tier === 'starter' ? 'regular' : tier;
}
// Hetzelfde voor fietsen: 'starter' onder twee uur per week, 'strong' vanaf zes uur en in zes van de laatste
// acht weken minstens twee ritten. Zonder gegevens telt wat je zelf koos. Leeg: niet bekend.
export function rideTier(settings, week) {
  const f = fitAt(settings, week) || {};
  // Groeit het schema mee, dan tellen al je sporturen: lopen en gym maken je ook fit. Ervaren blijf je pas met genoeg ritten.
  const v = settings.grow && f.sport != null ? f.sport : f.rideWeek ?? f.week;
  const tier = !v ? '' : v < 120 ? 'starter' : v >= 360 && (f.rideSteady || 0) >= 6 ? 'strong' : 'regular';
  return tier && !settings.rideOwn ? tier : settings.rideBase || tier;
}
// Je langste loop of rit, als afstand om uit te kiezen. Net te kort door de gps telt ook.
export const RUN_KMS = [5, 10, 15, 21, 30];
export const RIDE_KMS = [50, 100, 150, 200, 250];
const stepOf = (list) => (km) => list.filter((k) => Number(km) >= k * 0.95).pop() || 0;
export const kmStep = stepOf(RUN_KMS);
export const rideStep = stepOf(RIDE_KMS);
// Wat daarvan meetelt. Wat je zelf koos (settings.runKm) gaat voor; anders je activiteiten (settings.ran), en
// die alleen als bekend is hoeveel je nu loopt: uit je gegevens of omdat je het zei. Wie nu nauwelijks loopt, begint gewoon rustig.
export function longestRun(settings, week) {
  const tier = runTier(settings, week);
  // Weinig lopen en nooit verder dan een kilometer of vijf: dan begint je lange duurloop daar.
  // Een plan van voor deze vraag kent alleen je langste loop van drie jaar.
  const ran = settings.ranNow || settings.ran; const far = settings.runKm || ran?.real;
  const short = far > 0 && far < 9.5 ? 5 : 0;
  if (tier === 'starter' || (settings.runBase === 'new' && !tier)) return tier ? short : 0;
  return settings.runKm || (tier || settings.runBase ? kmStep(ran?.km) : 0);
}
// Met hoeveel minuten je lange duurloop dan begint.
const RUN_START = { 5: 40, 10: 60, 15: 75, 21: 90, 30: 105 };
// Voor fietsen: welk deel van de afstand van je doel reed je al? Wat je zelf koos (settings.rideKm) gaat
// voor; anders je activiteiten (settings.rode). Reed je zo'n afstand in meer jaren, dan telt hij per extra
// jaar 10% zwaarder: elk jaar 150 km is een andere basis dan één keer. Geeft 0 tot 1; 0 als je nu weinig
// rijdt, want dan is die basis er niet meer.
export function rodeShare(settings, week, km) {
  const tier = rideTier(settings, week); const r = settings.rode;
  if (tier === 'starter' || (!tier && !settings.rideKm)) return 0;
  const did = settings.rideKm || (r?.km > 0 ? r.km * (1 + 0.1 * Math.max(0, (r.years || 1) - 1)) : 0);
  return clamp(did / km, 0, 1);
}
// De eerste weken sluiten aan op wat je nu doet: hooguit 30% meer, daarna elke week 8% erbij. Alleen de
// rustige trainingen worden daarvoor korter, nooit onder een half uur.
// Zonder gegevens telt wat je zelf zei over hoeveel uur je nu sport: ook dan gaat je lichaam voor de tijd die je hebt.
const SAID_WEEK = { starter: 120, regular: 240, strong: 420 };
const saidFit = (settings, week) => {
  if (!week.start || !growsAt(settings, week)) return null;
  const v = isRunGoal(settings) ? { new: 75, some: 120 }[settings.runBase] : SAID_WEEK[rideTier(settings, week)]; return v ? { from: weekStart(settings.planStart || week.start), week: v, said: true } : null;
};
function easeIn(week, days, settings) {
  const f = fitAt(settings, week) || saidFit(settings, week); if (!f || (isRunGoal(settings) && settings.runOwn)) return;
  const rides = days.flatMap((d) => d.sessions.filter((x) => x.slot === 'ride' && x.spec.fn !== 'event' && x.spec.min));
  const easy = rides.filter((y) => ['z2', 'recovery', 'run'].includes(y.spec.fn));
  // Per keer: hooguit 30% langer dan je gewend bent.
  for (const x of easy) {
    const usual = x.spec.fn === 'run' ? f.runTyp : f.rideTyp; if (!usual) continue;
    const most = Math.max(x.spec.fn === 'run' ? 30 : 45, r5(usual * 1.3 * grown(f, week)));
    if (x.spec.min > most) x.spec = { ...x.spec, min: most };
  }
  if (!f.week) return;
  // Zelf ingevuld: dan telt alleen een week waarin je echt opbouwde als groei.
  const room = Math.max(150, f.week * 1.3 * (f.said ? 1.08 ** buildWeeks(f.from, week) : grown(f, week))) * (f.said && week.recovery ? 0.7 : 1);
  let over = rides.reduce((n, x) => n + x.spec.min, 0) - room;
  for (const x of easy.sort((a, b) => b.spec.min - a.spec.min)) {
    const m = Math.floor(Math.min(over, x.spec.min - 30) / 5) * 5;
    if (m > 0) { x.spec = { ...x.spec, min: x.spec.min - m }; over -= m; }
  }
  // Is het dan nog te veel, dan worden ook de intervaltrainingen korter. Een test blijft zoals hij is.
  if (f.said) for (const x of rides.filter((y) => ['tempo', 'sweetspot', 'threshold', 'vo2', 'climb'].includes(y.spec.fn))) {
    const m = Math.floor(Math.min(over, x.spec.min - 45) / 5) * 5;
    if (m > 0) { x.spec = { ...x.spec, min: x.spec.min - m }; over -= m; }
  }
}
// De stand die in deze week geldt. Zonder datum (de uitleg bij het doel): de laatste.
export function fitAt(settings, week) {
  const list = settings?.fit || [];
  return (week.start ? list.filter((x) => x.from <= week.start) : list).slice(-1)[0] || null;
}
// Kun je de lange training voor dit doel al? Dan hoeft die niet te groeien: hij blijft binnen de
// tijd die je hebt, en de intervallen worden een stap zwaarder. Al goed zijn maakt je week dus
// nooit langer. Reken met 80% van de langste training die het schema anders zou vragen.
const longCap = (km) => Math.min(360, Math.max(150, Math.round((eventMinutes(km) * 0.7) / 15) * 15));
export function goalReady(settings, week) {
  const f = fitAt(settings, week);
  if (!f) return false;
  if (isRunGoal(settings)) return f.run >= RUN_DIST(Number(settings.eventKm) || 42.2).cap * 0.8;
  // Komt er onderweg nog een langere tocht, dan telt die vanaf het begin: anders springt je lange rit er ineens naartoe.
  const far = Math.max(0, ...midGoals(settings).filter((g) => !g.cross && (!week.start || g.date >= week.start)).map((g) => g.km));
  if ((!week.start || week.start >= SMOOTH_FROM) && far > (Number(settings.eventKm) || MAIN_KM) && f.ride < eventMinutes(far) * 0.6) return false;
  // Een kortere tussentocht kunnen is niet genoeg: dan zou je lange rit stilstaan terwijl je einddoel verder is.
  const mid = week.toMid && (week.toMidKm || 150) >= (Number(settings.eventKm) || MAIN_KM);
  return f.ride >= (mid ? eventMinutes(week.toMidKm || 150) * 0.75 : longCap(settings.eventKm || MAIN_KM)) * 0.8;
}
// Wanneer je het beste begint: zoveel weken voor je doel is er tijd om rustig op te bouwen. Ben je fitter, dan is minder genoeg; begin je
// net, dan is meer beter. Telt je conditie uit intervals.icu mee, dan staat data op true. late: je begint minstens twee weken later.
// Per doel: gewoon, voor wie net begint, en het minste waarmee je nog goed voorbereid bent.
export function bestStart(settings) {
  const km = Number(settings.eventKm) || 0; const run = isRunGoal(settings); if (!settings.planStart || !settings.eventDate || km < (run ? 8 : 80)) return null;
  const w = { start: weekStart(settings.planStart) }; const berg = goalLand(settings) === 'berg';
  const [full, fresh, least] = run ? (km > 30 ? [24, 40, 16] : km > 15 ? [17, 22, 12] : [16, 22, 8])
    : berg && km >= 140 ? [24, 28, 16] : km >= 200 ? [24, 28, 12] : berg || km >= 140 ? [16, 20, 12] : [12, 16, 8];
  const tier = run ? runTier(settings, w) || (['new', 'some'].includes(settings.runBase) ? 'starter' : 'regular') : rideTier(settings, w);
  const n = goalReady(settings, w) ? least : tier === 'strong' ? Math.ceil((full + least) / 2) : tier === 'starter' ? fresh : full;
  const date = addDays(weekStart(settings.eventDate), -7 * (n - 1)); const f = fitAt(settings, w);
  return { date, weeks: n, late: daysBetween(date, w.start) >= 14 && settings.eventDate > settings.planStart, data: !!(run ? f?.runWeek : f?.rideWeek || f?.week) };
}
// Groeit het schema met je mee, dan begint een beginner een stap lager met de intervallen en een ervaren fietser een stap hoger.
const lvlFor = (week, settings) => {
  if (goalReady(settings, week)) return Math.min(3, week.lvl + 1);
  const tier = growsAt(settings, week) && !isRunGoal(settings) ? rideTier(settings, week) : '';
  return clamp(week.lvl + (tier === 'strong' ? 1 : tier === 'starter' ? -1 : 0), 0, 3);
};

// ---------------------------------------------------------------- stap voor stap opbouwen
// Je lichaam gaat voor het doel. De lange rit groeit vanaf je langste rit van de laatste zes weken: een kwartier per
// week, en om de week een halfuur (de oprek) als de vorige goed ging en je hersteld bent. Na een pauze begin je lager.
// De stappen zijn vuistregels.
export const STEP = 15; export const STRETCH = 30;
export const growsAt = (settings, week) => !!settings?.grow && (!week.start || week.start >= settings.grow);
// Lang eruit geweest: welk deel van je langste rit je de eerste weken doet.
export const easeAfter = (days) => (days >= 21 ? [0.6, 0.75, 0.9] : days >= 10 ? [0.75, 0.9] : []);
// De laatste pauze van tien dagen of meer, en welke stappen er vanaf deze maandag nog komen. Duurt je pauze nog, dan begint het
// tellen pas als je terug bent. De week waarin je terugkomt telt mee vanaf twee trainingen. days: de dagen waarop je iets deed.
const nextMonday = (today) => addDays(weekStart(today), 7);
function easeFrom(days, today, monday = nextMonday(today), after = easeAfter) {
  const list = [...new Set(days)].filter((d) => d <= today).sort(); if (!list.length) return [];
  const away = daysBetween(list.at(-1), today); if (away >= 10) return after(away);
  for (let i = list.length - 1; i > 0; i--) {
    const gap = daysBetween(list[i - 1], list[i]); if (gap < 10) continue;
    const week = weekStart(list[i]); const few = list.filter((d) => weekStart(d) === week).length < 2;
    return after(gap).slice(Math.max(0, weeksBetween(week, monday) - (few ? 1 : 0)));
  }
  return [];
}
// Een tijd niet gelopen, maar wel gefietst? Je conditie blijft dan, maar je pezen en botten moeten weer wennen. days: de dagen waarop je liep.
// Na drie weken of langer gaat het nog wat rustiger: de eerste week wissel je lopen en wandelen af.
export const runEaseFrom = (days, today, monday = nextMonday(today)) => easeFrom(days, today, monday, (gap) => (gap >= 21 ? [0.6, 0.65, 0.8] : easeAfter(gap)));
const RUN_BACK = { 0.6: 60, 0.65: 80, 0.8: 100 }; // hoe lang je lange loop dan hooguit is
// Welk deel van je lange training je deze week doet als je net terug bent. Alleen voor een pauze tijdens je schema.
export function backEase(settings, week, run = false) {
  if (!growsAt(settings, week) || !week.start || week.start < SMOOTH_FROM) return 1;
  const f = fitAt(settings, week); if (!f || f.from <= (settings.planStart ? weekStart(settings.planStart) : week.start)) return 1;
  const k = weeksBetween(f.from, week.start); /* ook een herstelweek is een week rustig aan */ return Math.min(f.ease?.[k] ?? 1, run ? f.runEase?.[k] ?? 1 : 1);
}

// Wat je activiteiten zeggen. acts: [{ date, sport, min }]. planned: de lange rit die deze week nog komt, in minuten.
// good: de laatste lange rit ging goed en je bent hersteld. also: dagen waarop je iets anders deed dat je conditie op peil houdt, of iets
// via extern. monday: vanaf welke week het geldt. Geeft { long, step, ease }.
export function longFrom(acts, today, { planned = 0, good = true, also = [], monday = nextMonday(today) } = {}) {
  const ago = (a) => daysBetween(a.date, today);
  const rides = acts.filter((a) => a.sport === 'Ride' && a.min > 0 && ago(a) >= 0);
  const top = (lo, hi) => Math.max(0, ...rides.filter((a) => ago(a) >= lo && ago(a) < hi).map((a) => a.min));
  const ease = easeFrom([...acts.filter((a) => a.min >= 20).map((a) => a.date), ...also], today, monday);
  const real = top(0, 42) || (ease.length ? top(0, 121) : 0); // na een heel lange pauze: wat je ervoor reed
  // Een geplande rit telt mee, maar hooguit een halfuur boven wat je echt reed: anders bouwt het schema op een rit die er nooit was.
  const long = r5(Math.max(real, real ? Math.min(planned, real + STRETCH) : 0));
  const was = top(7, 49);
  // Ging de vorige stap al een halfuur omhoog, dan is de volgende een gewone stap.
  const step = ease.length ? 0 : !good ? 0 : planned > real ? (planned - real >= 25 ? STEP : STRETCH) : was && real - was >= 25 ? STEP : STRETCH;
  return { long: real ? long : 0, step, ease };
}

// De basis waar deze week vanaf telt: { from, long, step, ease, data }.
const NOW_BY_TIER = { starter: 45, regular: 90, strong: 150 };
function growBase(settings, week) {
  const f = fitAt(settings, week); const start = settings.planStart ? weekStart(settings.planStart) : week.start;
  const own = Number(settings.rideNow) || 0; const fresh = !f || daysBetween(start, f.from) < 21;
  const pause = settings.paused ? easeAfter(14) : [];
  if (f?.long > 0) {
    // Voor de start gaat voor wat je zelf zei; daarna wat je echt doet. De eerste drie weken telt jouw antwoord nog mee.
    const before = f.from <= start; const long = before && own ? own : fresh ? Math.max(f.long, own) : f.long;
    const ease = !before ? f.ease || [] : settings.paused === false ? [] : f.ease?.length ? f.ease : pause;
    return { from: f.from, long, step: before ? Math.min(STEP, f.step ?? STEP) : f.step ?? STEP, ease, data: true };
  }
  return { from: start, long: own || NOW_BY_TIER[rideTier(settings, week)] || NOW_BY_TIER.regular, step: STEP, ease: pause, data: false };
}
// Begint het schema bij je eigen antwoord, of bij wat je ritten zeggen?
export const ownStart = (settings) => { const own = Number(settings.rideNow) || 0; return !!own && growBase(settings, {}).long === own; };
const buildWeeks = (from, week) => Math.max(0, weeksBetween(from, week.start) - (week.still || []).filter((x) => x >= from && x < week.start).length);
// Hoe lang de lange rit deze week hooguit is. Zonder ritten in je account weet Bergop niet hoe het ging: dan geen oprek.
export function longGrown(settings, week) {
  if (!growsAt(settings, week) || !week.start) return Infinity;
  const b = growBase(settings, week); const now = week.start >= SMOOTH_FROM; const gone = now ? weeksBetween(b.from, week.start) : buildWeeks(b.from, week);
  if (gone < b.ease.length) return Math.max(45, r5(b.long * b.ease[Math.max(0, gone)]));
  let k = now ? buildWeeks(addDays(b.from, 7 * b.ease.length), week) : gone - b.ease.length;
  let step = b.ease.length ? 0 : b.step; let m = b.long + step;
  for (; k > 0; k--) { step = b.data && step === STEP ? STRETCH : STEP; m += step; }
  return r5(m);
}
// Net terug na een pauze: ook de lange duurloop begint dan lager.
const easeNow = (settings, week) => {
  if (!growsAt(settings, week) || !week.start) return 1;
  const b = growBase(settings, week); return b.ease[week.start >= SMOOTH_FROM ? weeksBetween(b.from, week.start) : buildWeeks(b.from, week)] ?? 1;
};
// Hoe zwaar een soort training deze week mag zijn: hooguit één stap boven wat je al goed deed, met elke twee weken een
// stap erbij. done: [{ date, lvl, ok }] van deze soort. ahead: hoeveel weken deze week nog weg is.
export function lvlCap(settings, week, done, ahead = 0) {
  if (!growsAt(settings, week)) return 3;
  const good = done.filter((x) => x.ok).map((x) => x.lvl); const tier = rideTier(settings, week);
  const base = good.length ? Math.max(...good) + 1 : tier === 'starter' ? 0 : tier === 'strong' ? 2 : 1;
  return clamp((easeNow(settings, week) < 1 ? base - 1 : base) + Math.floor(Math.max(0, ahead) / 2), 0, 3);
}
// Klimmen kost tijd: boven een vlakke tocht (5 meter per kilometer) rekent Bergop 40 minuten per 1000 hoogtemeters. Dat vraagt
// nooit om meer dan vierenhalf uur, vlak of niet: daarna word je vooral moe, en wordt je rit niet nuttiger.
export function longNeed(km, hm = 0) {
  const flat = eventMinutes(km) * 0.5; const climb = Math.max(0, (Number(hm) || 0) - Number(km) * 5) * 0.04 * 0.5;
  return Math.min(270, flat + climb);
}
export const longOk = (best, need) => best >= need * 0.9 - 10; // tien minuten speling: daar hoef je je doel niet voor te veranderen
// Komt je langste rit ver genoeg voor je tocht? De helft van je tijd op de dag zelf, met 10% speling. Een vuistregel.
// from: alleen weken die nog komen; anders telt een lange rit mee die al voorbij is.
export function reach(settings, from = '') {
  if (isRunGoal(settings) || !settings?.grow || !(Number(settings.eventKm) > 0)) return null;
  const list = season(settings).filter((w) => ['basis', 'opbouw', 'specifiek'].includes(w.phase) && !w.recovery && !w.mid && w.end >= from && growsAt(settings, w));
  if (!list.length) return null;
  const longs = list.map((w) => generateWeek({ ...w, plus: 0 } /* wat je kunt, mag niet van een extra afhangen */, settings, 1).days.flatMap((d) => d.sessions).find((x) => x.spec.fn === 'long')?.spec.min || 0);
  const best = Math.max(0, ...longs); const need = longNeed(settings.eventKm, settings.eventHm);
  // Reed je de afstand de laatste jaren al bijna, dan kun je dit.
  const been = Math.max(Number(settings.rideKm) || 0, settings.rode?.km || 0) >= Number(settings.eventKm) * 0.75;
  const ok = been || longOk(best, need) || goalReady(settings, list[list.length - 1]);
  return { best, need, ok, km: Math.floor((best / 0.45 / 60) * 25 / 10) * 10, first: longs.find(Boolean) || 0, data: growBase(settings, list[0]).data };
}
// Met welk niveau je begint: hoger dan 1 als je nu al meer doet dan de eerste weken vragen.
// Lager niet: weinig ritten in intervals.icu kan ook betekenen dat je er net bent.
export const startLevel = (ctl, weekLoad) => (ctl > 0 && weekLoad > 0 ? clamp(round2((ctl * 7) / weekLoad), 1, 1.15) : 1);

export function weekFor(weeks, date) {
  const ws = weekStart(date);
  return weeks.find((w) => w.start === ws) || null;
}

// ---------------------------------------------------------------- een week

function longTarget(week, settings, plain) {
  if (week.kids || week.recovery) return 0;
  if (!plain && goalReady(settings, week)) return 0; // kun je al: gewoon binnen je tijd
  // Naar de tussentocht toe: de lange rit groeit naar ongeveer 75% van de verwachte tijd. Is je einddoel verder,
  // dan houdt een kortere tussentocht de weg daarheen niet tegen. Alleen de laatste week ervoor telt de tussentocht.
  const mid = week.toMid ? Math.round(Math.max(150, eventMinutes(week.toMidKm || 150) * 0.75 * (1 - (week.toMid - 1) * 0.12)) / 15) * 15 : 0;
  if (mid && (week.toMid === 1 || (week.toMidKm || 150) >= (Number(settings.eventKm) || MAIN_KM))) return mid;
  // De langste rit groeit naar ongeveer 70% van de verwachte tijd van de tocht, hooguit 6 uur.
  const cap = longCap(settings.eventKm || MAIN_KM);
  // Reed je al minstens twee derde van je afstand of ben je een ervaren fietser, dan beginnen je lange
  // ritten een halfuur langer. De langste rit verandert niet: je bent er alleen eerder.
  const more = rideTier(settings, week) === 'strong' || rodeShare(settings, week, Number(settings.eventKm) || MAIN_KM) >= 0.66 ? 30 : 0;
  if (week.phase === 'specifiek') return Math.max(mid, Math.min(cap, 180 + more + 30 * (week.hardIdx + (week.longUp || 0))));
  if (week.phase === 'opbouw') return Math.max(mid, Math.min(cap, 210, 150 + more + 15 * week.hardIdx));
  return mid;
}

// Welke HIIT past bij welke fase. De app wisselt per week, zodat het niet steeds hetzelfde is.
export const HIIT_BY_PHASE = {
  basis: ['4020', 'raket', '3030', 'pingpong', 'tabata'],
  opbouw: ['3030', 'overunder', 'raket', 'vo2short', 'pingpong', 'pyramid', 'dubbel', '4020'],
  specifiek: ['overunder', 'pyramid', 'prikken', '3030', 'dubbel', 'vo2short', 'raket'],
  taper: ['3030'],
};
// Goud: extra soorten zware training, voor wie dat van de maker krijgt (zie worker/poort-worker.js). Het gaat in op de
// maandag erna; weken van daarvoor blijven zoals ze waren. Even vaak zwaar en ongeveer even lang als anders, met een andere inhoud.
let goldFrom = ''; let goldPlace = 1;
export const goldStart = (since) => (isDay(since) ? addDays(weekStart(since), 7) : '');
// place: je plek in de lijst van de maker. Plek 1 krijgt de beste uitvoering, plek 2 en 3 krijgen andere blokken (daarna begint het
// opnieuw). Zo hebben twee mensen met goud ook onderling niet dezelfde rit.
export const setGold = (since, place = 1) => { goldFrom = goldStart(since); goldPlace = (((Math.floor(place) || 1) - 1) % 3) + 1; };
const isGold = (week) => !!goldFrom && week.start >= goldFrom && !week.plain; // plain: wie net begint met lopen, krijgt ook met goud de gewone opbouw
// Welke van een lijst: plek 1 begint vooraan, waar de beste staat; een ander begint ergens anders.
const goldTurn = (list, week, i, salt) => list[(i + (goldPlace > 1 ? 1 + (week.turn ? draw(week.turn, salt) : 0) : 0)) % list.length];
// Zet elke rit van een gouden week op goud, ook als je hem zelf verschoof of ruilde. Is het goud weg, dan is het weer een gewone rit.
export function goldRides(week, days, settings) {
  const on = isGold(week);
  for (const day of days) day.sessions = day.sessions.map((x) => {
    const { gold, film, ...spec } = x.spec; const want = (on || (goldFrom && spec.fn === 'ramptry')) /* de oefenrit krijgt zijn naam meteen; de training is gelijk */ && !spec.same && x.slot === 'ride' && !['event', 'runtest'].includes(spec.fn) ? goldPlace : undefined;
    return gold === want ? x : { ...x, spec: want ? { ...spec, gold: want, ...(spec.fn === 'long' && week.number % 2 ? { film: true } : {}) } : spec };
  });
  return days;
}
// De korte felle trainingen gaan om de beurt, te beginnen met 30/15. In de laatste weken staan de lange blokken eerder.
// Hagelbui, Drempelkus, Haarspelden en Harmonica zijn vast: ze komen steeds terug en beginnen later in het seizoen een stap hoger; de rest is afwisseling.
const goldFixed = (spec, form) => (spec.fn === 'hiit' ? spec.v === '3015' : spec.fn === 'sweetspot' ? true : spec.fn === 'climb' ? form === 'haarspeld' : spec.fn === 'threshold' && form === 'overonder');
// Hoe vaak een training al aan de beurt was. every: alleen de weken met dezelfde soort, want veel trainingen staan er om de week.
const goldBeen = (week, every = 1) => (week.clean || []).filter((h) => (week.hardIdx - h) % every === 0).length;
const GOLD_HIITS = ['3015', '4om1', '3015', 'tank', '9030', 'start', 'drie', '3015', 'afbouw'];
function goldHiit(week, k = 0) {
  if (week.phase === 'basis' && week.hardIdx >= 10 && !k) return '4om1'; /* laat in de basis: langere blokken, want Hagelbui had je net */ const i = week.phase === 'basis' ? goldBeen(week, 3) : week.kids ? goldBeen(week) >> 1 : week.hardIdx >> 1; const first = goldTurn(GOLD_HIITS, week, i, 'goud'); if (!k) return !i && first === '3015' && week.phase === 'opbouw' && week.start >= SMOOTH_FROM ? 'start' : first; /* Hagelbui had je de hele winter al */
  for (let j = i + 2; ; j++) { const v = goldTurn(GOLD_HIITS, week, j, 'goud'); if (v !== first) return v; } // twee in een week: nooit dezelfde
}
const GOLD_TURN = { tempo: ['duw', 'schakel', 'katoen'], sweetspot: ['boost', 'dokker', 'boost', 'stap', 'boost', 'stoot', 'boost', 'vlucht'], climb: ['haarspeld', 'vals', 'haarspeld', 'aanval', 'haarspeld', 'vals'], vo2: ['acht', 'drie'] };
// Drempel: over en onder, een piramide, een spurt aan het eind van elk blok, of steeds korter en harder.
const GOLD_EDGE = ['overonder', 'spurt', 'piramide', 'finale', 'overonder', 'piramide']; // voor iedereen dezelfde volgorde, met eigen stappen per plek. Met drie ritten per week zie je de oneven plekken niet
const goldEdge = (week) => GOLD_EDGE[goldBeen(week) % GOLD_EDGE.length];
const GOLD_CALM = { tempo: 'schakel', sweetspot: 'stap', climb: 'haarspeld', vo2: 'drie' }; // wie net fietst: zonder felle stukjes
const GOLD_EASY_TURN = ['ladder', 'eb', 'wissel', 'vonken'];
function goldForm(spec, week, starter, i, feel) {
  const h = goldBeen(week);
  if (spec.fn === 'z2') return goldTurn(feel ? GOLD_EASY_TURN.filter((x) => x !== 'eb') : GOLD_EASY_TURN, week, week.number * 5 + i, 'z2'); // op hartslag merk je niets van eb en vloed
  if (spec.fn === 'long') return goldTurn(['', 'kop', 'golf'], week, week.number, 'lang');
  if (spec.fn === 'threshold') return starter ? 'overonder' : goldEdge(week);
  if (!GOLD_TURN[spec.fn]) return '';
  // Zijn er twee weken achter elkaar stevige blokken, dan is de tweede keer altijd een andere vorm.
  if (!starter && spec.fn === 'sweetspot' && ['opbouw', 'specifiek'].includes(week.phase) && (h % 2 === 0 || week.ftpTest || week.hornTest)) return goldTurn(['stoot', 'stap', 'vlucht', 'dokker'], week, h >> 1, 'even');
  return starter ? GOLD_CALM[spec.fn] : goldTurn(GOLD_TURN[spec.fn], week, (week.phase === 'basis' && spec.fn === 'tempo') || ['vo2', 'climb'].includes(spec.fn) ? h : h >> 1, spec.fn);
}
// Met drie ritten per week zijn stevige blokken vaak je enige zware training. Dan zijn ze om de week over en onder of een
// piramide, anders zie je die nooit. Staat er die week al een drempeltraining,
// dan wisselen de twee van plek: de tweede valt vaak af, en twee keer drempel in een week is te veel.
// In deze weken mag goud een stap verder: niet in de basis, en niet als je net fietst.
const goldUp = (week, settings) => isGold(week) && ['opbouw', 'specifiek'].includes(week.phase) && rideTier(settings, week) !== 'starter';
const nearRace = (week) => !!(week.mid || week.swap || week.past); // de week van een tussendoel (swap: het komt in de plaats van je lange rit) en de week erna
function goldFns(list, week, settings) {
  const h = goldBeen(week);
  if (list.length && week.past?.big && goldUp(week, settings)) return [{ fn: 'tempo', form: 'schakel', lvl: 0 }]; // net een zware tocht gehad: één rustig opgebouwde training, de rest schuift een week op
  if (!list.length || !goldUp(week, settings) || week.kids || list.some((q) => q.fn === 'threshold')) return list; // de Heuvelronde blijft
  // Eén keer per vier zware weken staat Hagelbui vooraan. Anders zie je hem met één zware training per week bijna nooit.
  // Is er door een lange rit maar één zware training, dan was die de vorige keer al kort en fel. Nu blokken die langzaam oplopen.
  // Voor de bergen, aan het eind van de opbouw: één keer lang en gelijkmatig net onder je drempel.
  if (week.hungry && week.phase === 'opbouw' && goalLand(settings) === 'berg' && week.total - week.idx <= 11 && week.start >= SMOOTH_FROM && !week.ftpTest && !week.hornTest) return [{ fn: 'threshold', form: 'spurt' }, ...list.filter((q) => q !== 'sweetspot' && q !== 'threshold')].slice(0, list.length);
  if (week.hungry && week.phase === 'opbouw' && h % 4 === 3 && !week.ftpTest && !week.hornTest && goalLand(settings) === 'berg') return [{ fn: 'sweetspot', form: 'vals' }, ...list.filter((q) => q !== 'sweetspot')].slice(0, list.length);
  if (h % 4 === (week.phase === 'opbouw' ? 3 : 2)) return [{ fn: 'hiit', v: week.phase === 'specifiek' && ((week.hungry && goalLand(settings) === 'berg') || (goalLand(settings) === 'heuvel' && week.start >= SMOOTH_FROM && week.total - 1 - week.idx <= 6)) ? '4om1' : week.phase === 'opbouw' && goalLand(settings) !== 'vlak' && week.start >= SMOOTH_FROM ? 'start' /* klimmen: leren doorrijden na een versnelling */ : '3015', ...(week.phase === 'specifiek' && goalLand(settings) === 'heuvel' && week.start >= SMOOTH_FROM && week.total - 1 - week.idx <= 6 ? { lvl: 2 } : {}) }, ...list.filter((q) => q.fn !== 'hiit')].slice(0, list.length);

  if (h % 2) return list;
  return list.map((q) => (q === 'sweetspot' ? { fn: 'threshold', form: goldEdge(week), ...(nearRace(week) ? { lvl: Math.min(1, lvlFor(week, settings)) } : {}) } : q === 'threshold' ? 'sweetspot' : q));
}
export const hiitFor = (week, k = 0) => {
  if (isGold(week)) return { fn: 'hiit', v: goldHiit(week, k) };
  const list = shuffled(HIIT_BY_PHASE[week.phase] || HIIT_BY_PHASE.basis, week.turn, 'hiit');
  return { fn: 'hiit', v: list[(week.number + k * 2) % list.length] };
};

// Het hardere blok: eerst piramidaal (veel rustig, een deel rond je drempel), in de laatste weken gepolariseerd
// (veel rustig, weinig rond je drempel, meer erboven). Alleen als je het volhield en je lichaam het aankan:
// settings.ready, elke week opnieuw bekeken (zie readiness in analysis.js). Een lopende week blijft staan.
export const readyAt = (settings, week) => (settings?.ready || []).filter((x) => !week.start || x.from <= week.start).slice(-1)[0] || null;
export const hardBlock = (settings, week) => ['specifiek', 'taper'].includes(week.phase) && !!readyAt(settings, week)?.ok;
const HARD_HIIT = ['3030', 'vo2short', '4020'];
export function hardFns(week, land) {
  const h = week.hardIdx; const list = shuffled(HARD_HIIT, week.turn, 'hard'); const hiit = isGold(week) ? hiitFor(week) : { fn: 'hiit', v: list[week.number % list.length] };
  if (week.phase === 'taper') return [hiit]; // minder doen, wel scherp blijven
  // Bergen: om de week een klimblok, want daar klim je lang net onder je grens. Anders om de drie weken; op het
  // vlakke is dat blok lang stevig doorrijden. Er is geen onderzoek dat precies dit vergelijkt.
  const block = land === 'berg' ? h % 2 === 1 : h % 3 === 2;
  const climb = { fn: 'climb', ...(land ? { land } : {}) };
  return week.kids ? [hiit, block ? climb : 'vo2'] : block ? [climb, hiit] : ['vo2', hiit];
}

// Op weg naar een tussentocht lijkt de zware training op die tocht: even vaak als anders, met een andere inhoud.
const HILL_HIIT = ['pyramid', 'dubbel', 'prikken', 'vo2short', 'overunder'];
function midFns(week, land) {
  const h = week.hardIdx; const list = shuffled(HILL_HIIT, week.turn, 'heuvel'); const hills = isGold(week) ? hiitFor(week) : { fn: 'hiit', v: list[week.number % list.length] };
  const block = { fn: 'climb', land };
  const one = week.phase === 'basis';
  if (land === 'heuvel' && week.hill) { const ronde = { fn: 'threshold', form: 'heuvel', part: week.hill }; return one ? [ronde] : [ronde, hills]; }
  if (land === 'heuvel') return one ? [h % 3 === 2 ? 'sweetspot' : hills] : [hills, h % 2 ? 'threshold' : 'sweetspot'];
  const other = h % 2 ? hiitFor(week) : land === 'berg' ? 'threshold' : 'sweetspot';
  return one ? [h % 3 === 2 ? hiitFor(week) : block] : [block, other];
}

// Kwaliteitstrainingen per week. In kidsweken (weinig tijd, binnen) kort en fel: HIIT.
// Fiets je hooguit drie keer per week, dan is er na twee zware trainingen en je lange rit geen rustige rit meer over. Dan
// is er om de week één zware, en in de week ertussen twee.
function qualityFns(week, settings, rides = 7) {
  const list = allQuality(week, settings);
  const two = (l) => (isGold(week) && week.phase === 'opbouw' && week.start >= SMOOTH_FROM && goalLand(settings) === 'heuvel' && l.length > 1 && l.every((q) => ['sweetspot', 'threshold'].includes(q?.fn || q)) ? l.slice(0, 1) : l); // geen twee keer rond je drempel in één week
  return two(goldFns(rides <= 3 && week.start >= REST_FROM && list.length > 1 && (week.hardIdx % 2 === 0 || rideTier(settings, week) === 'starter') ? list.slice(0, 1) : list, week, settings));
}
function allQuality(week, settings) {
  if (week.recovery) return [];
  const land = goalLand(settings);
  if (hardBlock(settings, week)) return hardFns(week, land);
  const mid = week.toMid && week.idx > 1 && ['basis', 'opbouw'].includes(week.phase) ? terrain(week.toMidKm, week.toMidHm) : null;
  if (mid) return midFns(week, mid);
  const h = week.hardIdx;
  if (week.kids) {
    // De eerste weken maakt druk je week alleen korter, niet feller.
    if (week.idx < 4 && week.start >= EVEN_FROM && ['basis', 'opbouw'].includes(week.phase)) return [week.phase === 'basis' ? 'tempo' : 'sweetspot'];
    switch (week.phase) {
      case 'basis': return [h % 2 ? hiitFor(week) : 'tempo'];
      case 'opbouw': return [hiitFor(week, 0), h % 2 ? 'sweetspot' : hiitFor(week, 1)];
      case 'specifiek': return [hiitFor(week, 0), 'sweetspot'];
      case 'taper': return [hiitFor(week)];
      default: return [];
    }
  }
  // Een heuveltocht heeft korte, steile klimmen: om de week de Heuvelronde, en ertussen korte harde blokken.
  if (week.phase === 'specifiek' && land === 'heuvel' && week.start >= SMOOTH_FROM) {
    const list = shuffled(['vo2short', 'dubbel', '4020'], week.turn, 'heuvel'); const hills = isGold(week) ? hiitFor(week) : { fn: 'hiit', v: list[h % list.length] };
    if (h === 3 && !isGold(week)) return [{ fn: 'climb', land }]; // één keer lange klimblokken, ook als er maar één zware training past
    return h % 2 ? [hills, { fn: 'climb', land }] : [{ fn: 'threshold', form: 'heuvel', part: Math.min(3, (h >> 1) + 1) }, hills];
  }
  switch (week.phase) {
    case 'basis': return [h >= 4 && h % 2 ? 'sweetspot' : h % 3 === 2 || (h >= 10 && week.start >= SMOOTH_FROM) ? hiitFor(week) : 'tempo']; // een lange basis: ook in het laatste blok een keer kort en fel
    case 'opbouw': return [h % 4 === 1 && !isGold(week) && week.start >= SMOOTH_FROM && land !== 'berg' ? 'tempo' /* niet elke week hetzelfde stevige werk */ : 'sweetspot', h % 2 ? hiitFor(week) : 'threshold'];
    case 'specifiek': return [{ fn: 'climb', ...(land ? { land } : {}) }, h % 2 ? hiitFor(week) : 'sweetspot'];
    case 'taper': return land === 'heuvel' && week.start >= SMOOTH_FROM && rideTier(settings, week) !== 'starter' ? [{ fn: 'sweetspot', sets: 2 }, ...(isGold(week) ? [] /* de paar bultjes op zondag houden je scherp */ : [{ fn: 'hiit', v: 'vo2short', lvl: 0 }])] : [isGold(week) && week.start >= SMOOTH_FROM ? { fn: 'sweetspot', sets: 2 } : 'sweetspot']; // korte klimmen: ook in de afbouw even fel, maar kort
    default: return [];
  }
}

// Afwisseling: elke rustige rit een andere vorm, en ook de blokken van de zware training wisselen. De belasting blijft
// ongeveer gelijk. Buiten zonder vermogensmeter rijd je op hartslag: dan alleen vlak of met snelle benen. In een korte
// rit passen de meeste vormen niet.
const EASY_TURN = ['golf', 'snel', 'trap', '', 'peper', 'zon'];
const easyTurn = (spec, settings) => (!spec.indoor && !settings.outdoorPower ? ['snel', ''] : spec.min < 40 ? ['snel', 'zon', ''] : EASY_TURN);
const BLOCK_TURN = {
  tempo: ['op', '', 'prik'], sweetspot: ['', 'prik', 'op'], threshold: ['op', ''],
  climb: ['', 'op'],
  berg: ['kracht', 'op', 'kracht', ''], // zwaar verzet voor de bergen: hooguit één keer per week
};
function shapeRides(week, days, settings) {
  let i = 0; let last = null; const own = (salt) => (week.turn ? draw(week.turn, salt) % 12 : 0);
  const mountains = goalLand(settings) === 'berg' && ['opbouw', 'specifiek'].includes(week.phase);
  const starter = rideTier(settings, week) === 'starter';
  for (const day of days) for (const x of day.sessions) {
    // Een kort plan begint met goud niet meteen met het zwaarste: eerst twee keer 12 minuten net onder je drempel.
    if (x.slot === 'ride' && isGold(week) && week.idx === 2 && week.phase === 'opbouw' && week.start >= SMOOTH_FROM && ['threshold', 'sweetspot'].includes(x.spec.fn) && x.spec.min >= 45) x.spec = { ...x.spec, fn: 'sweetspot', form: 'boost', lvl: 0 };
    const { spec } = x; if (x.slot !== 'ride' || spec.form) continue;
    let form = '';
    if (isGold(week)) {
      const pick = (k) => goldForm(spec, week, starter, k, !spec.indoor && !settings.outdoorPower); form = pick(i);
      if (spec.fn === 'sweetspot' && form === 'stap' && spec.min < 55 && !spec.hold && !starter && week.start >= SMOOTH_FROM) form = 'stoot'; // in drie kwartier past maar één blok: dan een dat de hele tijd stevig is
      // Drempelkus loopt het hele seizoen op: in de basis 2x12 en 2x15, daarna 2x17 minuten.
      if (spec.fn === 'sweetspot' && form === 'boost' && week.phase === 'basis') x.spec = { ...spec, lvl: week.hardIdx >= 11 && !starter && week.start >= SMOOTH_FROM ? 3 : Math.min(week.hardIdx >= (week.start >= SMOOTH_FROM ? 7 : 8) ? 2 : 1, spec.lvl || 0) };
      else if (nearRace(week) && ['hiit', 'threshold'].includes(spec.fn)) x.spec = { ...spec, lvl: Math.min(1, spec.lvl || 0) }; // in de week van een tussendoel en de week erna kort en fris
      else if (!starter && ['opbouw', 'specifiek'].includes(week.phase) && goldFixed(spec, form)) x.spec = { ...spec, lvl: Math.min(3, (spec.lvl || 0) + (form === 'boost' ? 2 : 1)) };
      if (spec.fn === 'z2') { if (form === last) form = pick(i + 1); last = form; i++; }
    }
    else if (spec.fn === 'z2') { const easy = easyTurn(spec, settings); const list = shuffled(easy, week.turn, 'z2'); form = list[(week.number * 5 + i) % list.length]; if (form === last) form = list[(week.number * 5 + i + 1) % list.length]; last = form; i++; }
    else if (spec.fn === 'long') form = (week.number + own('long')) % 2 ? 'snel' : even0(week) && (week.phase === 'basis' ? week.idx >= 5 : week.phase === 'opbouw' && week.idx >= 4 && goalLand(settings) === 'heuvel' && !spec.climbs) && !(week.toMid <= 2) && !week.soften && !week.recovery && !week.calm && !week.kids && spec.min >= 180 && rideTier(settings, week) !== 'starter' ? 'slot' : '';
    else {
      const turn = BLOCK_TURN[mountains && (spec.fn === 'climb' || (spec.fn === 'sweetspot' && week.phase === 'opbouw')) ? 'berg' : spec.fn];
      form = turn ? turn[(week.hardIdx + own(spec.fn)) % turn.length] : '';
      // Na een lange aanloop begin je een nieuwe fase niet weer onderaan.
      if (!starter && !nearRace(week) && week.start >= SMOOTH_FROM && week.idx >= (week.phase === 'opbouw' ? 12 : 5) && ['opbouw', 'specifiek'].includes(week.phase) && ['sweetspot', 'hiit'].includes(spec.fn)) x.spec = { ...spec, lvl: Math.min(3, (spec.lvl || 0) + 1) };
      if (form === 'kracht' && starter) form = ''; // zwaar trappen pas als je langer fietst
    }
    if (form) x.spec = { ...x.spec, form };
    if ((week.soften || spec.hold) && x.spec.lvl > (spec.lvl || 0)) x.spec = { ...x.spec, lvl: spec.lvl || 0 }; // bewust klein gehouden: dan komt er geen stap bij
    if (week.eased && spec.fn === 'hiit') x.spec = { ...x.spec, lvl: Math.min(2, x.spec.lvl || 0) }; // na de generale repetitie: scherp blijven, niet meer opbouwen
  }
}

// Afwisseling in het lopen. Alleen voor wie al gewend is aan lopen: meer tempowisselingen zijn meer klappen voor pezen
// en kuiten. Weten we het niet, dan alleen bij een loopdoel waar je zei dat je elke week loopt (of niets zei).
const RUN_TURN = { run: ['paal', '', 'zon'], runlong: ['', 'slot'], runtempo: ['', 'trap', 'af'], runint: ['ladder', 'kort', '', 'heuvel'] };
const GOLD_RUN_TURN = { run: ['babbel', 'opneer', 'kwik', 'stoom'], runlong: ['', 'slot'], runtempo: ['over', 'snipper', 'over', 'wig'], runint: ['vast', 'dertig', 'vast', 'trapaf', 'vast', 'geit'] };
export function runForm(fn, settings, week, i = 0) {
  if (!RUN_TURN[fn] || week.recovery || week.calm || ['taper', 'race'].includes(week.phase)) return '';
  const tier = runTier(settings, week); const base = runBase(settings, week);
  if (isGold(week) && fn === 'run' && !tier && !isRunGoal(settings)) return week.past?.big ? 'babbel' : goldTurn(['babbel', 'opneer', 'stoom'], week, week.number * 2 + i, fn); // alleen rustige vormen, zonder snelle pasjes
  if (tier === 'starter' || (base && week.idx < base.noTest) || (!tier && !isRunGoal(settings))) return '';
  const at = (fn === 'run' ? week.number * 2 + i : fn === 'runlong' ? week.number : Math.floor(week.hardIdx / 2));
  if (isGold(week)) return goldTurn(GOLD_RUN_TURN[fn], week, fn === 'run' ? week.number * 3 + i : fn === 'runlong' ? at : goldBeen(week, 2), fn); // drie verder per week: zo komen alle vormen langs
  const turn = shuffled(RUN_TURN[fn], week.turn, fn); return turn[at % turn.length];
}
function shapeRuns(week, days, settings) {
  let i = 0;
  const brief = even0(week) && isRunGoal(settings) && (Number(settings.eventKm) || 42.2) <= 15 && !runBase(settings, week) && runTier(settings, week) !== 'starter';
  // Ook een rustige week houdt één loopje met een paar korte versnellingen.
  if (even0(week) && isRunGoal(settings) && !runBase(settings, week) && runTier(settings, week) !== 'starter' && week.recovery && !week.calm && !isGold(week)) for (const day of days) { const x = day.sessions.find((y) => y.spec.fn === 'run' && !y.spec.walk); if (x && day.avail >= 35) { x.spec = { ...x.spec, fn: 'runstrides', min: 35 }; break; } }
  for (const day of days) for (const x of day.sessions) {
    if (x.slot !== 'ride' || !isRunFn(x.spec.fn) || x.spec.form || x.spec.walk) continue;
    let form = runForm(x.spec.fn, settings, week, x.spec.fn === 'run' ? i++ : 0);
    if (form === 'heuvel' && even0(week) && week.phase !== 'specifiek' && Math.floor(week.hardIdx / 2) < RUN_TURN.runint.length) x.spec = { ...x.spec, first: true };
    if (x.spec.fn === 'runint' && ['dertig', 'kort'].includes(form) && even0(week) && week.phase === 'specifiek' && (isGold(week) || (Number(settings.eventKm) || 42.2) > 15)) form = isGold(week) ? 'vast' : ''; // naar een langere wedstrijd toe blokken die je op hartslag kunt lopen
    if (x.spec.fn === 'runint' && form === 'vast' && brief && isGold(week) && week.phase === 'opbouw') x.spec = { ...x.spec, sets: 5 }; // de lijn begint met vier blokken
    if (isGold(week) && even0(week) && (week.easing || week.soften) && form === 'slot') form = ''; // kort na een loopstop blijft de lange loop helemaal rustig
    if (isGold(week) && even0(week) && week.easing && form === 'trapaf') { form = 'vast'; x.spec = { ...x.spec, sets: 5 }; }
    if (form === 'slot' && days.some((d) => d.sessions.some((y) => y.spec.fn === 'runtempo')) && days.some((d) => d.sessions.some((y) => y.spec.fn === 'runint'))) form = ''; // twee stevige lopen in de week: dan blijft de lange rustig
    if (form === 'slot' && even0(week) && days.some((d) => d.sessions.some((y) => y.spec.fn === 'runtest'))) form = ''; // in de week van een test blijft de lange loop rustig
    if (form === 'slot' && even0(week) && (Number(settings.eventKm) || 42.2) > 15 && week.idx > week.total - 4) form = ''; // na je langste loop alleen nog rustig
    if (isGold(week) && form === 'slot' && x.spec.min >= 140) form = ''; // de langste lopen zijn al zwaar genoeg
    if (form === 'slot' && even0(week) && week.phase === 'specifiek' && (Number(settings.eventKm) || 42.2) > 15 && week.idx <= week.total - 4) form = ''; // tussen twee lange lopen met wedstrijdtempo is er één helemaal rustig
    // In de laatste fase groeien de intervallen: een blok erbij, en voor een korte wedstrijd geen minuutjes maar blokken van drie.
    if (x.spec.fn === 'runint' && even0(week) && isRunGoal(settings) && week.phase === 'specifiek' && week.idx >= 2 && !runBase(settings, week) && runTier(settings, week) !== 'starter') {
      x.spec = { ...x.spec, lvl: Math.min(3, (x.spec.lvl || 0) + 1) };
      if (!isGold(week) && week.hardIdx >= 3 && (Number(settings.eventKm) || 42.2) <= 15) form = '';
      // Er zit een lijn in: de blokken worden langer, en vlak voor je wedstrijd korter en sneller.
      if (brief && isGold(week) && week.hardIdx === 0) form = 'geit';
      if (brief && isGold(week) && [1, 3].includes(week.hardIdx) && !began(settings, week)) { form = 'vast'; x.spec = { ...x.spec, ...{ 1: { sets: 6, lvl: 3 }, 3: { work: 5, sets: 4 } }[week.hardIdx] }; }
      if (brief && isGold(week) && x.spec.peak) { form = 'vast'; x.spec = { ...x.spec, sets: 5, peak: false }; } // vlak voor je wedstrijd: korter en frisser
      if (brief && !isGold(week) && [1, 3, 5].includes(week.hardIdx) && !began(settings, week)) { form = ''; x.spec = { ...x.spec, ...{ 1: { work: 4 }, 3: { work: 5 }, 5: { sets: 5 } }[week.hardIdx] }; }
    }
    if (isGold(week) && x.spec.fn === 'run' && week.phase === 'taper' && even0(week) && isRunGoal(settings) && !runBase(settings, week)) form = 'kwik'; // in de afbouw een paar vlotte pasjes: zo blijven je benen wakker
    if (isGold(week) && even0(week) && isRunGoal(settings) && week.phase === 'specifiek' && !runBase(settings, week)) {
      const short = (Number(settings.eventKm) || 42.2) <= 15;

      if (x.spec.fn === 'run' && !short && (Number(settings.eventKm) || 42.2) < 30 && week.total - week.idx === 5) form = 'babbel'; // de week voor je langste loop
      if (x.spec.fn === 'run' && !week.calm && week.idx === week.total - (short ? 4 : 3)) form = 'kwik'; // vlotte pasjes blijven ook vlak voor de afbouw terugkomen
      if (x.spec.fn === 'run' && !short && (Number(settings.eventKm) || 42.2) > 30 && [4, 5].includes(week.total - week.idx)) form = 'babbel'; // rond je langste lopen is de rest echt rustig
      if (x.spec.fn === 'run' && !short && (Number(settings.eventKm) || 42.2) > 30 && week.total - week.idx === 4 && day.d >= 3) form = 'kwik'; // in de week van je langste loop één keer een paar vlotte pasjes
    }
    if (isGold(week) && even0(week) && isRunGoal(settings) && !runBase(settings, week) && !week.calm && !week.past && week.recovery && x.spec.fn === 'run' && day.d >= 3) form = 'kwik'; // in een herstelweek één keer een paar vlotte pasjes
    if (form === 'slot' && even0(week) && week.phase === 'opbouw' && isRunGoal(settings) && (Number(settings.eventKm) || 42.2) > (isGold(week) ? 30 : 15)) form = ''; // de lange loop groeit dan al hard genoeg
    if (form) x.spec = { ...x.spec, form };
  }
}

// De week direct na je einddoel: niet lopen en niets zwaars, hooguit een paar korte, rustige
// ritjes vanaf woensdag. Staat er die week nog een tocht, dan is dit alles wat ervoor komt.
function afterWeek(week, days, settings, add) {
  const g = week.midGoal;
  const ev = week.mid ? dow(g.date) : 7;
  const free = days.filter((x) => x.avail >= 30 && x.d >= 2 && x.d < ev);
  const last = free[free.length - 1];
  const early = free.filter((x) => last && x.d <= last.d - 2)[0];
  for (const x of [early, last]) if (x) add(x, 'ride', { fn: 'recovery', min: Math.min(40, x.avail) });
  if (week.mid) add(days[ev], 'ride', { fn: 'event', name: g.name, km: g.km, mid: true, after: true, main: settings.eventShort || 'je einddoel', indoor: false, sport: g.sport, ...(g.cross ? { cross: true } : {}) });
  return { week, days };
}

// Je opgegeven uren zijn de grens van de week. De lange training mag langer zijn dan de tijd van
// zijn dag, maar dan wordt de rest korter: eerst de rustige ritten en lopen, dan de lange training
// zelf, die van je hoofdsport (main) als laatste. Was die langer bedoeld, dan staat dat in `more`:
// de app biedt hem aan voor als het kan.
// runs: op weg naar een loop houdt je langste loopje zijn tijd, want je benen wennen niet op de fiets. Dan levert de lange rit in.
// drop: vanaf hoeveel minuten te veel een rustige rit vervalt; daaronder wordt de lange rit wat korter.
function withinHours(days, main, swap = false, cap = Infinity, runs = false, drop = 30) {
  // Komt een korte wedstrijd in de plaats van je lange training, dan hoeft de rest van de week daar geen tijd voor in te leveren.
  if (swap) for (const d of days) for (const x of d.sessions) if (x.spec.fn === main) x.spec.min = Math.min(x.spec.min, d.avail);
  const all = days.flatMap((day) => day.sessions.filter((x) => x.slot === 'ride' && x.spec.fn !== 'event' && x.spec.min).map((x) => ({ day, x })));
  // Een loop op een dag zonder opgegeven tijd koos je zelf: die minuten tellen als tijd.
  const room = Math.min(cap, days.reduce((n, d) => n + (d.avail >= 30 ? d.avail : all.filter((a) => a.day === d).reduce((m, a) => m + a.x.spec.min, 0)), 0));
  // Korte intervallen en een korte ramptest duren met in- en uitrijden wat langer dan hun plek: dat gaat van de rustige minuten af.
  const extra = (x) => (x.spec.fn === 'hiit' && x.spec.min <= 40 && !x.spec.duo ? 10 : x.spec.fn === 'ramptest' && x.spec.min < 45 ? 10 : 0);
  let over = all.reduce((n, a) => n + a.x.spec.min + extra(a.x), 0) - room;
  if (over <= 0) return;
  const cut = (a, floor) => {
    const m = Math.min(over, a.x.spec.min - floor);
    if (m > 0) { a.x.spec = { ...a.x.spec, min: a.x.spec.min - m }; over -= m; }
  };
  const bikes = all.filter((a) => ['z2', 'recovery'].includes(a.x.spec.fn));
  const jogs = all.filter((b) => b.x.spec.fn === 'run').sort((a, b) => b.x.spec.min - a.x.spec.min);
  for (const a of [...bikes, ...jogs]) cut(a, runs && a === jogs[0] ? a.x.spec.min : 30);
  for (const a of bikes) {
    if (over < drop) break;
    a.day.sessions = a.day.sessions.filter((x) => x !== a.x); over -= a.x.spec.min;
  }
  for (const a of all.filter((b) => isLongFn(b.x.spec.fn)).sort((p, q) => Number(p.x.spec.fn === main) - Number(q.x.spec.fn === main))) {
    const was = a.x.spec.min;
    // De Horn-test ligt vast op bijna anderhalf uur: dan mag de lange rit korter dan zijn dag.
    cut(a, Math.min(was, all.some((b) => b.x.spec.fn === 'horntest') ? 45 : Math.max(40, a.day.avail)));
    // Hooguit anderhalf uur erbij: een grotere sprong is niet verstandig.
    if (was - a.x.spec.min >= 15) a.x.spec.more = Math.min(was, a.x.spec.min + 90);
  }
}

// Kan een rit niet buiten? Dan binnen, en niet langer dan je daar wilt fietsen. Een lange rit die niet past, wordt een
// kortere rit met stevige blokken, of blijft rustig als er al zwaar werk omheen staat (calm). out: hoe lang hij buiten was.
export const INDOOR_MAX = 90;
const NO_CAP = new Set(['event', 'ramptest', 'ramptry', 'horntest']);
export const indoorLimit = (settings) => settings.indoorMax ?? INDOOR_MAX;
export function insideRide(spec, settings, { calm = false, lvl = spec.lvl ?? 1 } = {}) {
  const max = indoorLimit(settings);
  if (!max || !(spec.min > max) || NO_CAP.has(spec.fn)) return { ...spec, indoor: true };
  if (spec.fn !== 'long') return { ...spec, indoor: true, min: max, out: spec.min };
  return { fn: calm ? 'z2' : spec.phase === 'basis' ? 'tempo' : 'sweetspot', min: max, lvl: calm ? spec.lvl ?? 1 : lvl, phase: spec.phase, indoor: true, out: spec.min, wasLong: true };
}
// Ieder een eigen volgorde: twee mensen met hetzelfde doel krijgen dan niet elke dag dezelfde training. Alleen de vorm en
// de soort HIIT wisselen; welke dag zwaar is en hoe lang je traint, blijft gelijk. Het gaat in op de dag na je update
// (from), dus wat je al reed blijft staan.
let ownTurn = 0; let turnFrom = ''; // 0 = de gewone volgorde
export const setTurn = (n, from = '') => { ownTurn = n || 0; turnFrom = from; };
// Elk lijstje krijgt een eigen getal (salt). Anders wisselen alle lijstjes tegelijk en rijden twee mensen vaak toch hetzelfde.
function draw(turn, salt) {
  let x = turn >>> 0; for (const c of salt) x = Math.imul(x ^ c.charCodeAt(0), 2654435761) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0; return (x ^ (x >>> 13)) >>> 0;
}
// Dezelfde lijst, voor iedereen anders geschud. Je loopt hem daarna gewoon rond, dus je krijgt nog steeds alles om de beurt.
function shuffled(list, turn, salt) {
  if (!turn) return list;
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = draw(turn, salt + i) % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
export const turned = (week, date) => (ownTurn && date >= turnFrom ? { ...week, turn: ownTurn } : week);
export function generateWeek(week, now, level = 1) {
  if (!ownTurn || week.end < turnFrom) return planWeek(week, now, level);
  const own = planWeek({ ...week, turn: ownTurn }, now, level);
  if (!(week.start < turnFrom)) return own;
  const was = planWeek(week, now, level);
  return { ...own, days: own.days.map((d, i) => (d.date < turnFrom ? was.days[i] : d)) };
}
function planWeek(week, now, level) {
  const plan = buildWeek(week, now, level); putPlus(week, now, level, plan.days); goldRides(week, plan.days, now);
  // Valt je wedstrijd op maandag of dinsdag, dan is de lange training in het weekend ervoor alleen losmaken.
  if (week.start >= SMOOTH_FROM && now.eventDate) for (const d of plan.days) { const n = daysBetween(d.date, now.eventDate); if (n > 0 && n <= 3) d.sessions = d.sessions.map((x) => (['long', 'runlong'].includes(x.spec.fn) ? { ...x, spec: { fn: x.spec.fn === 'long' ? 'openers' : 'runopen', min: x.spec.fn === 'long' ? 40 : 25, indoor: x.spec.indoor, ...(x.spec.gold ? { gold: x.spec.gold } : {}) } } : x)); }
  // Loop je dan verder alleen nog rustig, dan komt je wedstrijdtempo op de eerste loop van die week.
  if (week.start >= SMOOTH_FROM && isRunGoal(now) && now.eventDate && !week.recovery && !week.mid && week.phase === 'taper' && (!runBase(now, week) || began(now, week))) { const left = daysBetween(week.start, now.eventDate); const runs = plan.days.flatMap((d) => d.sessions.filter((x) => isRunFn(x.spec.fn)).map((x) => ({ d, x })));
    if (left > 6 && left <= 8 && runs.length && !runs.some(({ x }) => ['runmp', 'runtempo', 'runint', 'runstrides'].includes(x.spec.fn))) { const one = runs.find(({ d, x }) => daysBetween(d.date, now.eventDate) >= (began(now, week) ? 4 : 5) && x.spec.min >= 30); if (one) { const { form, walk, mp, cuts, fuel, ...keep } = one.x.spec; one.x.spec = { ...keep, fn: 'runmp', ...(began(now, week) ? { min: 35, tune: true } : { min: Math.max(40, Math.min(45, keep.min)) }), rp: RUN_DIST(Number(now.eventKm) || 42.2).rp }; } } }
  if (isGold(week) && !isRunGoal(now) && !week.recovery && !week.mid && week.start >= SMOOTH_FROM && ['basis', 'opbouw', 'specifiek'].includes(week.phase)) longAsUsual(plan, week, now, level);
  return isGold(week) && isRunGoal(now) && !week.recovery && week.start >= SMOOTH_FROM && ['basis', 'opbouw', 'specifiek'].includes(week.phase) ? bestOf(plan, week, now, level) : plan;
}
// Met goud loop je nooit duidelijk minder stevig dan zonder: is de gewone week beter gevuld, dan krijg je die.
const hardMin = (plan) => plan.days.flatMap((d) => d.sessions).filter((x) => x.slot === 'ride' && x.spec.fn !== 'event').reduce((n, x) => n + make(x.spec).blocks.reduce((m, b) => m + (b.n || 1) * b.steps.reduce((k, q) => k + (q.p >= 90 ? q.m : 0), 0), 0), 0);
// En je lange rit is met goud nooit duidelijk korter: het verschil komt van een rustige rit. In een stevig weekend mag het wel.
function longAsUsual(plan, week, now, level) {
  const rides = (p) => p.days.flatMap((d) => d.sessions.filter((x) => x.slot === 'ride').map((x) => ({ d, x }))); const mine = rides(plan); const long = mine.find(({ x }) => x.spec.fn === 'long');
  if (!long || mine.some(({ d, x }) => Math.abs(d.d - long.d.d) === 1 && !['z2', 'recovery'].includes(x.spec.fn))) return;
  const usual = rides(buildWeek({ ...week, plain: true }, now, level)).find(({ x }) => x.spec.fn === 'long')?.x.spec.min || 0;
  const easy = mine.filter(({ x }) => x.spec.fn === 'z2').sort((a, b) => b.x.spec.min - a.x.spec.min)[0]; const more = Math.min(usual - long.x.spec.min, easy ? easy.x.spec.min - 30 : 0);
  if (more < 10) return;
  long.x.spec = { ...long.x.spec, min: long.x.spec.min + more }; easy.x.spec = { ...easy.x.spec, min: easy.x.spec.min - more };
}
function bestOf(plan, week, now, level) {
  const usual = { ...week, plain: true }; const other = buildWeek(usual, now, level); putPlus(usual, now, level, other.days); goldRides(usual, other.days, now);
  if (hardMin(plan) >= hardMin(other) * 0.9 || ((Number(now.eventKm) || 42.2) > 30 && (lightThird(week) || lightFourth(week)))) return plan; // de lichtere derde week naar een marathon is met opzet
  for (const d of other.days) d.sessions = d.sessions.map((x) => ({ ...x, spec: { ...x.spec, same: true } }));
  return other;
}
function buildWeek(week, now, level) {
  const settings = now.weekWas?.start === week.start ? { ...now, ...now.weekWas.keys } : now; // deze week houdt je vorige indeling
  const build = isRunGoal(settings) ? generateRunWeek : generateRideWeek;
  const plan = week.swap ? swapWeek(week, settings, build({ ...week, mid: false, swapIn: dow(week.midGoal.date) >= 4 }, settings, level)) : build(week, settings, level);
  if (week.past?.sunday && week.phase !== 'race') easeDay(plan.days[0], week, settings); // gisteren was je tussendoel
  // Twee tussendoelen in één week: de tweede staat er ook in, en de dagen eromheen blijven rustig.
  for (const g of week.also || []) {
    const d = dow(g.date);
    for (const x of plan.days) if (Math.abs(x.d - d) === 1) x.sessions = x.sessions.filter((y) => ['event', 'recovery', 'mat'].includes(y.spec.fn));
    plan.days[d].sessions = [{ slot: 'ride', spec: { lvl: lvlFor(week, settings), phase: week.phase, fn: 'event', name: g.name, km: g.km, mid: true, main: settings.eventShort || 'je einddoel', indoor: false, sport: g.sport, ...(g.cross ? { cross: true } : {}) } }];
  }
  // Loop je al regelmatig, dan is de tip over lopen en wandelen niet voor jou.
  if (isRunGoal(settings) && !['new', 'some'].includes(settings.runBase) && runTier(settings, week) !== 'starter') for (const x of plan.days) for (const y of x.sessions) if (y.spec.fn === 'run') y.spec.steady = true;
  // Geen binnenrit duurt langer dan je binnen wilt fietsen. Een test houdt zijn eigen duur.
  const inMax = settings.indoorMax == null && week.start < EVEN_FROM ? 0 : indoorLimit(settings);
  if (inMax > 0 && settings.trainer !== false) for (const x of plan.days) for (const y of x.sessions) {
    if (y.slot === 'ride' && y.spec.indoor && y.spec.min > inMax && !NO_CAP.has(y.spec.fn)) y.spec = { ...y.spec, min: inMax };
  }
  if (!plan.days.some((x) => x.free)) return plan;
  // Op een vrije feestdag blijft alleen een tocht of wedstrijd staan die je zelf koos.
  for (const x of plan.days) if (x.free) x.sessions = x.sessions.filter((y) => y.spec.fn === 'event');
  if (!week.mid && !week.after && week.phase !== 'race' && plan.days.some((x) => x.free?.extra)) addExtras(plan, week, settings, level);
  return plan;
}
// Een drukke week tussen gewone weken. Heb je altijd weinig tijd, dan is dat je gewone week.
const isBusy = (week, settings) => !!week.kids && settings.kidsMode !== 'always';
// De dag na een tussendoel: actief herstel, kort en rustig op de fiets. Fiets je niet, dan een korte rustige loop.
function easeDay(day, week, settings) {
  const run = isRunGoal(settings) && settings.bikeMode === 'none';
  for (const y of day?.sessions || []) if (y.spec.fn === 'gym') y.spec = { ...y.spec, fn: 'mat' }; // vandaag geen zware kracht
  const x = day?.sessions.find((y) => y.slot === 'ride'); if (!x || x.spec.fn === 'event') return;
  x.spec = { lvl: lvlFor(week, settings), phase: week.phase, fn: run ? 'run' : 'recovery', min: Math.min(run ? 30 : 45, x.spec.min || 45, day.avail || 45), indoor: run ? false : day.indoor };
}
// Een korte loop of rit als tussendoel: een gewone week, met die ene dag in plaats van je
// lange training. De dag ervoor maak je je benen los, de dag erna is actief herstel.
function swapWeek(week, settings, plan) {
  const g = week.midGoal; const ev = dow(g.date); const run = isRunGoal(settings); const { days } = plan;
  const base = { lvl: lvlFor(week, settings), phase: week.phase }; const ride = (d) => days[d]?.sessions.find((x) => x.slot === 'ride');
  const long = days.find((x) => x.d !== ev && ride(x.d)?.spec.fn === (run ? 'runlong' : 'long'));
  if (long && ev >= 4) ride(long.d).spec = { ...base, fn: run ? 'run' : 'z2', min: Math.min(run ? 40 : 60, long.avail || 60), indoor: run ? false : long.indoor };
  days[ev].sessions = [{ slot: 'ride', spec: { ...base, fn: 'event', name: g.name, km: g.km, mid: true, main: settings.eventShort || 'je einddoel', indoor: false, sport: g.sport, ...(g.cross ? { cross: true } : {}) } }];
  const eve = days[ev - 1];
  if (eve) {
    eve.sessions = eve.sessions.filter((x) => x.slot === 'ride');
    if (ride(eve.d)) ride(eve.d).spec = { ...base, ...(g.sport === 'Run' ? { fn: 'runopen', min: 25, indoor: false } : { fn: 'openers', min: Math.min(40, eve.avail || 40), indoor: eve.indoor }) };
  }
  // Is de dag ervoor vrij, dan maakt een kort loopje eerder in de week je benen los.
  if (g.sport === 'Run' && g.cross && !settings.noCross && week.start >= SMOOTH_FROM && !days.some((x) => x.d < ev && isRunFn(ride(x.d)?.spec.fn))) {
    const d = days.filter((x) => x.d < ev && ride(x.d)?.spec.fn === 'z2').pop(); if (d) ride(d.d).spec = { ...base, fn: 'runopen', min: 25, indoor: false };
  }
  easeDay(days[ev + 1], week, settings);
  return { ...plan, week };
}
// Valt een zwaar tussendoel op maandag tot en met donderdag, dan ga je na de rustige dag verder: rustig, met in het
// weekend de langste.
function afterMid(week, days, ev, after, put) {
  if (ev > 3 || !after || week.start < REST_FROM) return;
  const open = days.filter((x) => x.d > after.d && x.avail >= 30 && !(week.eve && x.d === 6)); if (!open.length) return;
  const end = [...open].sort((a, b) => (b.d >= 5) - (a.d >= 5) || b.avail - a.avail)[0];
  const mid = open.find((x) => x.d >= after.d + 2 && x.d <= end.d - 2);
  if (mid) put(mid, false);
  put(end, true);
}
// Matoefeningen in de week van een tussendoel: op je eigen krachtdagen, niet op de dag zelf, de dag ervoor of een vrije dag.
function placeMat(week, days, settings, ev, add) {
  if (settings.gymMode === 'none') return;
  if (week.start < REST_FROM) { if (ev >= 3) add(days[0], 'gym', { fn: 'mat' }); return; }
  const own = [...new Set([...(settings.gymDays || []), ...(settings.gymMode === 'mix' ? settings.matDays || [] : [])])].sort((a, b) => a - b).filter((d) => d !== ev && d !== ev - 1 && !days[d].free);
  for (const d of settings.gymFix && week.start >= settings.gymFix ? own : own.filter((x) => x < ev).slice(0, 1)) add(days[d], 'gym', { fn: 'mat' });
}
// Pasen en Pinksteren: de rit die er anders had gestaan, als dat een lange of rustige was. Anders een rustig uur.
function addExtras(plan, week, settings, level) {
  const usual = generateWeek(week, { ...settings, holidays: false }, level).days;
  const run = isRunGoal(settings);
  // Ook met de extra rit blijf je binnen de uren die je per week hebt.
  const have = settings.avail.free.reduce((n, m) => n + (Number(m) || 0), 0);
  const used = plan.days.flatMap((x) => x.sessions).reduce((n, y) => n + (y.slot === 'ride' ? y.spec.min || 0 : 0), 0);
  for (const x of plan.days) {
    if (!x.free?.extra) continue;
    const was = usual[x.d].sessions.find((y) => y.slot === 'ride')?.spec;
    x.extra = was && (isLongFn(was.fn) || ['z2', 'recovery', 'run'].includes(was.fn)) ? was
      : { fn: run ? 'run' : 'z2', min: run ? 40 : 60, lvl: lvlFor(week, settings), phase: week.phase, indoor: false };
    const room = Math.max(run ? 40 : 60, r5(have - used));
    if (x.extra.min > room) x.extra = { ...x.extra, min: room };
  }
}
// De dagen van een week met je tijd per dag. Houd je feestdagen vrij, dan is er op die dagen geen tijd.
function daysOf(week, settings, extra = false) {
  const type = week.kids ? 'kids' : 'free';
  // Is je tocht op maandag, dan is de zondag ervoor een rustdag, als je die week nog een andere dag hebt.
  const next = addDays(week.start, 7); const eve = (settings.eventDate === next || week.eve) && settings.avail[type].slice(0, 6).some((m) => Number(m) >= 30);
  return [...Array(7)].map((_, d) => {
    const date = addDays(week.start, d);
    const winter = [10, 11, 12, 1, 2, 3].includes(month(date));
    const free = freeFor(settings, date);
    return {
      date, d, ...(free ? { free } : {}),
      avail: free || (eve && d === 6) || (settings.lateDays || []).includes(date) ? 0 : Math.max(settings.avail[type][d] || 0, extra ? settings.extraDays?.[date] || 0 : 0),
      indoor: settings.trainer !== false && (week.kids || (d < 5 && winter)),
      sessions: [],
    };
  });
}
// Was de lange training van vorige week op zondag? Dan is maandag geen dag voor iets zwaars, ook niet als feestdagen de week verschuiven.
function sundayLong(week, settings) {
  const a = settings.avail.free;
  return week.idx > 0 && a[6] >= 30 && a[6] >= a[5];
}
// Voor de bergen: hoeveel klimblokken er in je lange rit zitten. Het loopt op van twee keer 20 minuten in de opbouw naar drie keer
// 35 in de generale repetitie, zonder dat de rit er langer van wordt.
function longClimbs(week, settings, min) {
  if (week.start < SMOOTH_FROM || week.recovery || week.back || week.mid || week.past?.big || !['opbouw', 'specifiek'].includes(week.phase) || goalLand(settings) !== 'berg' || min < 150) return {};
  const to = week.total - 1 - week.idx; const starter = rideTier(settings, week) === 'starter';
  // Met goud zijn het in de laatste weken drie lange klimmen, in de generale repetitie van 45 tot 50 minuten, zoals een echte pas.
  const gold = isGold(week) && !week.eased && !week.dress && !week.afterHorn ? { 18: [2, 20], 17: [2, 25], 16: [2, 25], 15: [2, 25], 14: [3, 25], 13: [2, 40], 12: [2, 40], 11: [2, 40], 10: [3, 30], 9: [2, 45], 8: [2, 45], 7: [3, 40], 6: [2, 45], 5: [3, 45] }[to] : null; /* met goud groeit eerst het aantal blokken en dan de lengte */
  let [n, m] = gold ? gold : week.dress ? (isGold(week) ? [3, 50] /* drie lange klimmen, zoals in de tocht */ : [3, 35]) : week.eased ? [2, 25] : to <= 5 ? (isGold(week) && !week.afterHorn ? [2, to === 5 ? 50 : 45] : [3, 30]) : to === 6 && isGold(week) && !week.afterHorn ? [2, 35] : to <= 7 ? [3, isGold(week) && to === 7 ? 30 : 25] : to <= 10 ? [2, isGold(week) ? 30 : 25] : [2, isGold(week) && to <= 17 ? 25 : 20]; /* met goud groeit een blok elke keer: 20, 25, 30, 35, 45, 50 */
  if (week.phase === 'opbouw' && (to > 18 || starter)) return {};
  if (to > 15 && !isGold(week)) m = 15; // de eerste keren kort; met goud reed je in de winter al twee keer 20 minuten tempo
  if (starter || (week.toMid && week.toMid <= 1)) n = Math.min(n, 2);
  if (week.soften) { n = Math.min(n, 2); m = Math.min(m, 20); } // je eerste stevige week na een pauze blijft klein
  if (week.idx === 0) { n = Math.min(n, 2); m = Math.min(m, 25); } // en je allereerste week ook
  if (week.idx === 1 && week.total <= 8 && isGold(week)) { n = 3; m = 25; } // in een kort plan niet na een week al de langste blokken
  while (n * (m + 10) > (min - 25) * 0.6) { if (m > 25 || n === 1) m -= 5; else n--; }
  return { climbs: [n, m] };
}
// Goud, voor een heuveltocht: hoeveel steile bultjes er in je lange rit zitten. Het loopt op tot de generale repetitie, en is meer voor een tocht met veel hoogtemeters.
function hillBumps(week, settings, min) {
  if (!isGold(week) || week.start < SMOOTH_FROM || week.phase !== 'specifiek' || week.recovery || min < 150 || rideTier(settings, week) === 'starter') return {};
  const to = week.total - 1 - week.idx; const big = Number(settings.eventHm) >= 2200;
  // long: hoe lang de drie langere klimmen aan het eind duren. Ook die groeien: 6, 8, 10 en 12 minuten. In de zwaarste week iets minder bultjes.
  const [small, more, long] = week.dress ? [10, 13, 12] : week.eased ? [6, 7, 0] : week.ftpTest ? [6, 9, to <= 7 ? 6 : 0] : to >= 9 ? [6, 8, 6] : to >= 7 ? [8, 10, 6] : to === 6 ? [10, 13, 8] : [8, 10, 10];
  let n = big ? more : small; while (n > 5 && n * 6 + (long ? 3 * (long + 4) : 0) > (min - 25) * 0.5) n--;
  const mid = long && min >= 240 && n >= 8 ? 2 : 0; // halverwege ook twee klimmen van zeven minuten, in de plaats van een paar bultjes
  return { bumps: { n: mid ? n - 2 : n, long: min >= 210 ? long : 0, ...(mid ? { mid } : {}) } };
}
// Goud, voor een heel lange tocht: één keer in de laatste zes weken een stevige zaterdag vlak voor je lange zondag. Zo leer je
// rijden op vermoeide benen, binnen dezelfde uren. Niet rond een tussendoel, een test of een drukke week.
function blockWeekend(week, settings, days, longDay, longMin) {
  const berg = goalLand(settings) === 'berg'; const to = week.total - 1 - week.idx;
  return isGold(week) && week.start >= SMOOTH_FROM && week.total > 8 && week.phase === 'specifiek' && to === (berg && !week.afterHorn ? 6 : 5) && (Number(settings.eventKm) || MAIN_KM) >= 140 && goalLand(settings) !== 'vlak'
    && !week.recovery && !week.kids && !week.dress && !week.eased && !week.ftpTest && !week.hornTest && !week.mid && !week.past && !week.toCross && !(week.toMid && week.toMid <= 2) && !week.calm && !week.solo
    && !settings.runOn && !settings.longFit && rideTier(settings, week) !== 'starter' && longDay.d === 6 && longMin >= 210 && days[5].avail >= 50 && !days.some((x) => x.free) && days.some((x) => x.d > 0 && x.d < 4 && x.avail >= 45);
}
function generateRideWeek(week, settings, level) {
  const type = week.kids ? 'kids' : 'free';
  const f = week.factor * level * goalScale(settings);
  const days = daysOf(week, settings, isLead(week));
  const base = { lvl: lvlFor(week, settings), phase: week.phase };
  const add = (day, slot, spec) => day.sessions.push({ slot, spec: { ...base, indoor: day.indoor, ...spec } });

  if (week.phase === 'race') {
    const evIdx = dow(settings.eventDate);
    const before = days.filter((x) => x.d < evIdx && x.avail >= 30);
    const last = before.filter((x) => x.d === evIdx - 1)[0] || before[before.length - 1];
    if (last) add(last, 'ride', { fn: 'openers', min: Math.min(40, last.avail) });
    const earlier = before.filter((x) => last && x.d <= last.d - 2);
    // Vier of vijf dagen voor je doel nog één keer kort en fel, zodat je benen scherp blijven. De rest is rustig.
    const sharp = week.start >= SMOOTH_FROM && rideTier(settings, week) !== 'starter' && !week.past?.big ? earlier.find((x) => x.avail >= 30 && x.d > 0 && evIdx - x.d >= 4) : null; // niet als je net een zware tocht reed
    if (sharp) add(sharp, 'ride', { fn: 'hiit', v: isGold(week) ? '3015' : 'vo2short', lvl: 0, min: Math.min(35, sharp.avail), ...(settings.outdoorPower || settings.trainer === false ? {} : { indoor: true }) });
    const calm = earlier.filter((x) => x !== sharp).pop(); if (calm) add(calm, 'ride', { fn: 'z2', min: Math.min(sharp ? 45 : 60, calm.avail) });
    add(days[evIdx], 'ride', { fn: 'event', name: settings.eventName, km: settings.eventKm || MAIN_KM, hm: Number(settings.eventHm) || 0, top: settings.summitName || '', indoor: false });
    return { week, days };
  }

  if (week.after === 1) return afterWeek(week, days, settings, add);
  if (week.mid) return midWeek(week, days, settings, add);

  const usable = days.filter((x) => x.avail >= 30);
  if (!usable.length) { placeGym(week, days, settings, new Set(), add); return { week, days }; } // geen tijd om te trainen: je krachtdagen blijven staan

  // Lange rit: het weekenddag met de meeste tijd (bij gelijk de zondag).
  // Een extra dag in de aanloop wordt nooit de lange rit.
  const own = usable.filter((x) => (settings.avail[type][x.d] || 0) >= 30);
  const weekend = own.filter((x) => x.d >= 5);
  const pool = weekend.length ? weekend : own.length ? own : usable;
  // Valt het weekend weg door feestdagen, dan liever niet op maandag, met de lange rit van zondag nog in je benen.
  const later = days.some((x) => x.free) && week.idx > 0 ? pool.filter((x) => x.d > 0) : pool;
  const longDay = (later.length ? later : pool).reduce((a, b) => (b.avail >= a.avail ? b : a));
  let longMin = r5(longDay.avail * f);
  const target = Math.max(longTarget(week, settings), week.longAim || 0);
  if (target && !settings.longFit) longMin = Math.max(longMin, target);
  if (!target && !isRunGoal(settings) && ['opbouw', 'specifiek'].includes(week.phase) && week.start >= SMOOTH_FROM && goalReady(settings, week)) longMin = Math.max(longMin, Math.min(165, longDay.avail, longTarget(week, settings, true))); // kun je je tocht al, dan blijft je lange rit wel een echte lange rit
  // Koos je dat hij binnen je tijd blijft, dan mag hij die tijd in de laatste maanden wel helemaal gebruiken.
  if (target && settings.longFit && week.start >= REST_FROM && ['opbouw', 'specifiek'].includes(week.phase)) longMin = Math.max(longMin, Math.min(target, longDay.avail));
  if (week.kids) longMin = Math.min(longMin, 120);
  if (week.recovery) longMin = Math.min(longMin, 120);
  if (week.phase === 'taper') longMin = Math.min(longMin, 150);
  // Schuift de lange rit voor een feestdag naar een dag met minder tijd, dan past hij zich aan die dag aan.
  if (!target || days.some((x) => x.free && (settings.avail[type][x.d] || 0) > longDay.avail)) longMin = Math.min(longMin, longDay.avail);
  // Begin je net met fietsen, dan groeit de lange rit vanaf anderhalf uur met een kwartier per week.
  // Is de aanloop kort, dan begint het plan meteen in de laatste fase. Ook dan eerst acht weken rustig aan.
  const fresh = rideTier(settings, week) === 'starter' && (['basis', 'opbouw'].includes(week.phase) || (week.phase === 'specifiek' && week.idx < 8 && week.start >= REST_FROM));
  const grown = longGrown(settings, week);
  if (fresh && !week.toMid && grown === Infinity) longMin = Math.min(longMin, 90 + 15 * week.idx);
  // Je lichaam gaat voor: nooit langer dan waar je naartoe groeide. In een herstelweek een kwart korter.
  longMin = Math.min(longMin, week.recovery ? r5(grown * 0.75) : grown);
  if (week.recovery && week.longLow) longMin = Math.max(longMin, Math.min(week.longLow, longDay.avail));
  if (week.toMid === 3 && week.phase === 'basis' && week.start >= SMOOTH_FROM && !isGold(week)) longMin = Math.min(longMin, 270); // tussen je twee langste ritten voor een zware tussentocht: iets korter, met een rustige rit erbij
  if (week.soften) longMin = Math.min(longMin, 225); // je eerste stevige week na een pauze
  if (week.longTop) longMin = Math.min(longMin, week.longTop); // na de generale repetitie of een zware tocht korter
  const wish = longMin; // hoe druk de rest van de week mag zijn, hangt af van waar de lange rit naartoe wil
  if (week.longMax) longMin = Math.min(longMin, week.longMax); // geen grote sprong na een paar korte weken
  longMin = Math.max(grown < 60 ? 45 : 60, longMin);
  if (settings.longFit || (week.kids && week.start >= REST_FROM)) longMin = Math.min(longMin, Math.max(30, longDay.avail)); // je koos het zelf, of het is een drukke week: nooit langer dan de tijd van die dag
  const land = week.phase === 'specifiek' && !(week.recovery && isGold(week)) && !week.back ? goalLand(settings) : null; // het eind van de rit lijkt op je doel, behalve in een rustweek
  // Blijven er door feestdagen te weinig dagen over voor de test of de oefenrit, dan gaat die voor de lange rit.
  const swap = !week.calm && (week.ftpTest || week.ftpTry) && longDay.avail >= 45 && days.some((x) => x.free)
    && usable.filter((x) => x !== longDay && x.avail >= 45).length < (week.ftpTry ? 2 : 1);
  if (swap) longMin = 60;
  // Op weg naar een halve marathon moet je echt een paar keer langer lopen. Is daar naast je lange rit geen dag voor, dan
  // gaat de loop vier en twee weken ervoor een keer voor, op de dag van je lange rit.
  const runFirst = !swap && week.toCross && [2, 4].includes(week.toCross) && week.toCrossKm > 15 && week.start >= EVEN_FROM && !week.crossEasy && !settings.noCross
    && !week.recovery && !week.kids && !week.ftpTest && !week.ftpTry && !week.hornTest && week.phase !== 'taper' && !(week.toMid && week.toMid <= 2)
    && !usable.some((x) => x.avail > 60 && Math.min(Math.abs(x.d - longDay.d), 7 - Math.abs(x.d - longDay.d)) >= 2)
    ? Math.min(crossRunMin(week, longDay.avail, false, !!settings.longFit), week.crossMax || Infinity) : 0;
  const duo = !swap && blockWeekend(week, settings, days, longDay, longMin) ? (goalLand(settings) === 'berg' && days[5].avail >= 55 ? (week.climbNext && days[5].avail >= 60 ? 60 : 55) : 50) : 0;
  if (duo) longMin = Math.min(longMin, Math.max(210, r5(Math.min(week.weekMax || Infinity, days.reduce((n, x) => n + (x.avail >= 30 ? x.avail : 0), 0)) - duo - 40)));
  if (swap || runFirst > 60) { /* geen lange rit deze week */ }
  else add(longDay, 'ride', { fn: 'long', min: longMin, ...(week.start >= SMOOTH_FROM && week.toMid <= 8 && !week.toCross ? { eat: week.toMid <= 4 ? 70 : 60 } : {}), ...(week.back || (week.recovery && isGold(week) && week.start >= SMOOTH_FROM) ? { phase: 'basis' } : {}) /* in een rustweek blijft hij helemaal rustig, ook als hij wat langer is */, ...(land ? { land } : week.phase === 'taper' && week.start >= SMOOTH_FROM && goalLand(settings) === 'heuvel' && !fresh ? { land: 'heuvel' } : {}), ...(week.dress && !week.back ? { dress: true } : {}), ...(land === 'heuvel' && !fresh && !week.mid ? hillBumps(week, settings, longMin) : {}), ...(isGold(week) && week.phase === 'basis' && !week.recovery && !week.calm && !week.mid && !fresh && week.start >= SMOOTH_FROM && week.hardIdx >= 7 && week.hardIdx % 2 === 1 && longMin >= 180 && goalLand(settings) === 'berg' && rideTier(settings, week) !== 'starter' ? { tempo: true, lvl: 1 } : isGold(week) && week.phase === 'opbouw' && goalLand(settings) === 'heuvel' && !week.recovery && !week.mid && !week.past && !week.calm && !week.ftpTest && !fresh && week.start >= SMOOTH_FROM && week.idx >= 5 && longMin >= 180 && rideTier(settings, week) !== 'starter' ? { tempo: true, lvl: 1 } /* vlak voor de laatste fase alvast tempo aan het eind */ : isGold(week) && (week.phase === 'basis' || (week.phase === 'opbouw' && goalLand(settings) === 'heuvel' && !week.ftpTest)) && !week.recovery && !week.mid && !week.past && !week.calm && !fresh && week.start >= SMOOTH_FROM && week.idx >= 2 && week.hardIdx % 2 === 0 && longMin >= 90 && rideTier(settings, week) !== 'starter' ? { sprints: true } /* in de winter om de week een paar korte sprintjes aan het eind */ : {}), ...(land === 'heuvel' && week.eased && week.phase === 'specifiek' && week.start >= SMOOTH_FROM ? { lvl: Math.min(1, lvlFor(week, settings)) } : {}), ...(land === 'heuvel' && week.phase === 'specifiek' && week.start >= SMOOTH_FROM && !week.dress && !week.eased && !fresh && longMin >= 180 && week.hardIdx % 2 === 1 ? { steady: true } : {}), ...longClimbs(week, settings, longMin), ...(isGold(week) && week.phase === 'taper' && week.start >= SMOOTH_FROM && goalLand(settings) === 'berg' && !fresh && longMin >= 90 ? { climbs: [2, 10] } : {}) });

  // Is de lange rit langer dan je normale tijd (zomer), dan de rest van de week
  // lichter: één kwaliteitstraining en korte rustige ritten.
  const bigLong = week.single || Math.max(longMin, wish) > longDay.avail + (week.longAim ? (week.hungry && week.phase === 'opbouw' ? 60 : 45) : 30);

  // Kwaliteit: nooit twee zware dagen achter elkaar.
  // Een lange rit op zondag telt ook voor de maandag erna: die blijft rustig (dag -1 is de zondag van vorige week).
  const hard = new Set(!swap && (hardFn('long', week.phase) || runFirst > 60 || (longMin >= 150 && week.start >= EVEN_FROM)) ? [longDay.d, ...(longDay.d === 6 && week.idx > 0 ? [-1] : [])] : []);
  if (hardFn('long', week.phase) && days.some((x) => x.free) && sundayLong(week, settings)) hard.add(-1);
  if (week.past || week.sunLong) hard.add(-1); // net een tussendoel: maandag niets zwaars
  if (week.past?.big) hard.add(0); // en na een zware tocht pas woensdag weer
  const cross = week.toCross && week.phase !== 'taper' && !settings.noCross; // op weg naar een loop
  const longCross = cross && !week.crossEasy; // anders alleen rustige loopjes, hooguit een uur
  // Een beginner start zonder zware training: eerst een week rustig rijden.
  const calmStart = fresh && growsAt(settings, week) && week.idx === 0 && !week.ftpTest && !week.ftpTry && !week.hornTest;
  // Voor de bergen: in de week van je generale repetitie lange klimblokken, en met goud in de week erna iets kort en fels.
  const pick = (list) => {
    if (duo) return []; // zaterdag en zondag zijn al stevig: doordeweeks blijft het rustig
    // Voor de bergen, met goud: acht weken voor je doel een stevige klimtraining van twee keer 20 minuten.
    if (week.hungry && isGold(week) && week.start >= SMOOTH_FROM && week.phase === 'specifiek' && goalLand(settings) === 'berg' && week.total - 1 - week.idx === 7 && !week.ftpTest && !week.hornTest && list.length) return [{ fn: 'climb', land: 'berg', form: 'haarspeld', lvl: 3, top: true }, ...list.slice(1).filter((q) => (q?.fn || q) !== 'climb')];
    // Voor de bergen, met goud: ook in de laatste maanden komt er af en toe iets kort en fels langs.
    if (week.hungry && isGold(week) && week.start >= SMOOTH_FROM && week.phase === 'specifiek' && goalLand(settings) === 'berg' && week.total - 1 - week.idx === 9 && !week.ftpTest && !week.hornTest && list.length) return [{ fn: 'hiit', v: '4om1', lvl: 2 }, ...list.filter((q) => q?.fn !== 'hiit')];
    // Voor de bergen, met goud: twee weken voor de generale repetitie werk je rond je grens. Klimblokken van 20 minuten had je dan net, en komen in de repetitie terug.
    if (week.hungry && isGold(week) && week.start >= SMOOTH_FROM && week.phase === 'specifiek' && goalLand(settings) === 'berg' && !week.dress && !week.eased && !week.ftpTest && !week.hornTest && week.total - 1 - week.idx === 5) return [{ fn: 'threshold', form: 'overonder', lvl: 2 }, ...list.filter((q) => (q?.fn || q) !== 'threshold')];
    // Voor de bergen, met goud: in de laatste fase groeien de klimblokken door. Kort en fel zit dan in de week erna.
    if (week.hungry && isGold(week) && week.phase === 'specifiek' && goalLand(settings) === 'berg' && !week.dress && !week.eased && !week.ftpTest && !week.hornTest && week.hardIdx % 4 === 3 && !(week.start >= SMOOTH_FROM && week.total - 1 - week.idx === 4) /* zo kort voor je doel eerst nog iets fels: de lange klim had je drie weken eerder */ && !hardBlock(settings, week)) return [{ fn: 'climb', land: 'berg', form: 'haarspeld', lvl: 3, top: true }, ...list.filter((q) => (q?.fn || q) !== 'climb')];
    // Blijft er door een lange rit maar één zware training over, dan is die om de paar weken kort en fel. Anders verdwijnt dat werk.
    if (week.hungry && !week.dress && !week.eased && !week.ftpTest && !week.hornTest && week.hardIdx % 4 === (week.phase === 'opbouw' ? 1 : 3)) { const k = list.findIndex((q) => q?.fn === 'hiit'); if (k > 0) return [list[k], ...list.filter((q, i) => i !== k)]; }
    if (week.hungry && week.phase === 'opbouw' && !isGold(week) && !week.ftpTest && !week.hornTest && week.hardIdx % 4 === 3 && list[0] === 'sweetspot') return ['threshold', ...list.filter((q) => q !== 'threshold')]; // en één keer per blok echt rond je drempel
    if (week.eased && isGold(week) && week.start >= SMOOTH_FROM) return [{ fn: 'hiit', v: '3015' }]; // kort en fel na de generale repetitie: de langste blokken had je daarvoor al
    if (!list.length || (!week.dress && !week.eased) || week.start < SMOOTH_FROM || terrain(settings.eventKm || MAIN_KM, settings.eventHm) !== 'berg') return list;
    const fn = (q) => q?.fn || q; const first = week.dress ? list.find((q) => fn(q) === 'climb') || { fn: 'climb', land: 'berg' } : isGold(week) ? list.find((q) => fn(q) === 'hiit') || { fn: 'hiit', v: '3015' } : hardBlock(settings, week) ? 'vo2' : list.find((q) => fn(q) === 'hiit') || { fn: 'hiit', v: 'vo2short' };
    return first ? [week.dress && isGold(week) ? { ...(first.fn ? first : { fn: first }), form: 'haarspeld', ...(week.easing ? { lvl: 1 } /* kort na een pauze: twee gewone blokken */ : { lvl: 3, top: true, one: true }) } /* in de week van je repetitie één lang blok, als een echte slotklim */ : first, ...list.filter((q) => q !== first)] : list;
  };
  const testOnly = isGold(week) && week.ftpTest && !week.firstTest && week.phase === 'specifiek' && week.start >= SMOOTH_FROM && goalLand(settings) === 'heuvel'; // naast de test alleen nog een paar korte stevige blokken
  const fns = calmStart || week.calm || week.solo ? [] : testOnly ? [...qualityFns(week, settings).slice(0, 1), { fn: 'vo2', form: 'acht', lvl: 0 }] : duo || bigLong || longCross || fresh || isLead(week) || week.eased || (week.start >= SMOOTH_FROM && week.idx === 2) ? pick(qualityFns(week, settings)).slice(0, week.ftpTest && !week.firstTest && week.phase === 'specifiek' && week.hungry && !longCross && !fresh && !week.single && usable.length >= 4 && longMin + 114 <= usable.reduce((n, x) => n + x.avail, 0) ? 2 : 1) : qualityFns(week, settings, usable.length); // een test is kort: dan past er nog een klimtraining naast
  // Voor de bergen, met goud: in de lange basis elke paar weken een tweede stevige training, in de tweede gewone week na een
  // herstelweek. Dan ben je weer op gang en is de volgende rust nog ver genoeg. Het past binnen je uren.
  const calmAt = (k) => (week.still || []).includes(addDays(week.start, 7 * k));
  if (week.soften) fns.splice(1); // net terug na een pauze: één stevige training
  if (isGold(week) && week.start >= SMOOTH_FROM && week.phase === 'basis' && goalLand(settings) === 'berg' && fns.length === 1 && level >= 1 && !settings.injury?.on && !fresh && rideTier(settings, week) !== 'starter' && usable.length >= 4
    && !week.kids && !week.recovery && !week.mid && !week.past && !week.ftpTest && !week.ftpTry && !week.hornTest && !longCross && !(week.toMid <= 2) && !week.easing && !week.gentle /* net terug na een pauze: één stevige training is genoeg */ && calmAt(-2) && !calmAt(-1)) {
    fns.push((fns[0]?.fn || fns[0]) === 'hiit' ? { fn: 'threshold', form: 'overonder', lvl: 1 } : { fn: 'vo2', form: 'acht', lvl: 0 });
  }
  // Een loop van meer dan een uur telt als zwaar en gaat voor de kwaliteit uit. In een testweek
  // blijft hij korter, zodat de test een frisse dag houdt.
  let crossDay = null;
  if (runFirst > 60) { crossDay = longDay; add(longDay, 'ride', { fn: 'runlong', min: runFirst, indoor: false }); }
  else if (longCross && !week.ftpTest && !week.hornTest) {
    const day = usable.filter((x) => x !== longDay && !hard.has(x.d - 1) && !hard.has(x.d + 1) && !(x.d === 0 && hard.has(6)))
      .sort((a, b) => b.avail - a.avail || a.d - b.d)[0];
    const min = day ? Math.min(crossRunMin(week, day.avail, isBusy(week, settings), !!settings.longFit), week.crossMax || Infinity) : 0;
    if (min > 60) {
      crossDay = day; hard.add(day.d);
      add(day, 'ride', { fn: 'runlong', min, indoor: false });
    }
  }
  // De test liever niet op maandag, met de lange rit van zondag nog in je benen.
  // Koos je zelf de dagen van je drukke week, dan is maandag ook voor iets zwaars de laatste keus.
  const tired = (x) => (week.past && !week.past.big && week.past.sunday && week.start >= SMOOTH_FROM && x.d < 2 ? 1 : 0) + (((week.ftpTest && week.start >= TRY_FROM) || (week.kids && settings.busyOwn)) && x.d === 0 && longDay.d === 6 ? 1 : 0);
  const worn = (x) => Number(!duo && week.rodeLong >= 230 && fns.length === 1 && longDay.d === 6 && x.d < 3 && !week.ftpTest && !week.ftpTry);
  // De oefenrit komt laat in de week, na de mixrit en de prikkels, en liefst voor de lange rit. De eerste test komt
  // liefst op een dag met één of twee dagen ervoor nog een ritje, zodat je benen wakker zijn.
  const lead = (x) => {
    if (week.ftpTry) return (usable.some((y) => y !== longDay && y.d < x.d) ? 0 : 20) + (x.d === longDay.d + 1 ? 30 : x.d > longDay.d ? 10 : 0) - x.d;
    if (!week.firstTest || !week.ftpTest) return 0;
    const wake = usable.some((y) => y !== longDay && y.avail >= 40 && (y.d === x.d - 1 || y.d === x.d - 2));
    return (wake ? 0 : 1) + (longDay.d === x.d - 1 ? 2 : 0);
  };
  // Begin je net met fietsen, dan zijn de eerste weken kort: drie ritten, later vier, en alleen de lange rit is echt lang.
  const soft = fresh && growsAt(settings, week) && week.idx < 10 ? clamp(r5(longMin * 0.8), 30, 60) : Infinity;
  // Goud: heb je doordeweeks nergens drie kwartier, dan is één van de korte dagen toch een stevige training. Past dat niet naast je lange rit, dan om de week: de ene week de volle lange rit, de andere week een iets kortere en een stevige training.
  const brief = isGold(week) && !week.kids && !week.calm && week.idx >= 2 && fns.length > 0 && !week.ftpTry && soft === Infinity && rideTier(settings, week) !== 'starter' && (longMin + 35 <= days.reduce((n, x) => n + (x.avail || 0), 0) + 5 || (goldUp(week, settings) && week.hardIdx % 2 === 1 && longMin >= 150 && !week.dress && !week.mid && !week.past)) && !usable.some((x) => x !== longDay && x !== crossDay && x.avail >= 45);
  if (duo) hard.add(5);
  const cands = usable.filter((x) => (swap || x !== longDay) && x !== crossDay && !(duo && x.d === 5) && x.avail >= (brief ? 30 : 45)).sort((a, b) => lead(a) - lead(b) || tired(a) - tired(b) || worn(a) - worn(b) || b.avail - a.avail || a.d - b.d);
  const qDays = [];
  for (const item of brief ? [['sweetspot', 'threshold', 'climb'][(week.phase === 'basis' ? week.hardIdx : week.hardIdx + (['specifiek', 'taper'].includes(week.phase) ? 1 : 0)) % (goalLand(settings) === 'vlak' ? 2 : 3)]].map((fn) => ({ fn, lvl: goldUp(week, settings) ? 3 : week.phase === 'taper' ? 1 : lvlFor(week, settings) })) : fns) {
    const q = typeof item === 'string' ? { fn: item } : item;
    const fits = (x) => !qDays.includes(x) && !hard.has(x.d + 1) && !hard.has(x.d);
    const rush = week.total <= 8 && week.start >= SMOOTH_FROM && q.fn === 'hiit'; // een heel kort plan: kort en fel hoort doordeweeks, zodat er op zaterdag een langere rustige rit past
    const day = (rush && cands.find((x) => x.d < 5 && fits(x) && !hard.has(x.d - 1))) || cands.find((x) => fits(x) && !hard.has(x.d - 1)) || (week.ftpTest && !qDays.length ? cands.find((x) => fits(x) && x.d === 0 && !week.past) : null);
    if (!day) break;
    qDays.push(day);
    hard.add(day.d);
    let min = Math.min(day.avail, Math.max(60, r5(day.avail * f)));
    if (week.kids) min = Math.min(min, 90);
    if (week.phase === 'taper') min = Math.min(min, 60);
    min = Math.min(min, Math.max(45, soft));
    const beside = isGold(week) && week.start >= SMOOTH_FROM && q.fn === 'hiit' && fns.some((y) => (y?.fn || y) === 'threshold'); // naast een drempeltraining blijft kort en fel kort
    const four = isGold(week) && week.start >= SMOOTH_FROM && q.v === '4om1' ? (week.soften ? 0 : week.toMid === 1 ? Math.min(1, q.lvl ?? base.lvl) : beside ? Math.max(0, (q.lvl ?? base.lvl) - 1) : undefined) : undefined;
    if (q.fn === 'hiit') min = q.v === '3015' && !beside && !(isGold(week) && week.easing) && !week.kids && !(isGold(week) && nearRace(week)) && !(isGold(week) && week.phase === 'basis') && lvlFor(week, settings) + (goldUp(week, settings) ? 1 : 0) >= 3 && day.avail >= 50 ? 50 : 35;
    if (swap) min = Math.min(min, 60);
    // Zonder vermogensmeter buiten zijn intervallen op % FTP niet goed te rijden: dan binnen op de trainer.
    add(day, 'ride', { ...q, min, ...(week.soften ? { lvl: Math.min(1, q.lvl ?? base.lvl), ...(q.top ? { top: false } : {}) } : {}), ...(four === undefined ? {} : { lvl: four }), ...(week.phase === 'taper' && q.fn === 'sweetspot' && !isGold(week) && week.start >= SMOOTH_FROM && goalLand(settings) === 'berg' ? { sets: 2 } : {}), ...(settings.outdoorPower || settings.trainer === false ? {} : { indoor: true }) });
  }
  if (duo) { qDays.push(days[5]); add(days[5], 'ride', { ...(duo === 60 ? { fn: 'climb', land: 'berg', form: 'haarspeld', lvl: 3, top: true } : { fn: 'sweetspot', form: 'boost', lvl: duo === 55 ? 2 : 1, sets: 2 }), min: duo, duo: true, ...(settings.outdoorPower || settings.trainer === false ? {} : { indoor: true }) }); }
  // FTP-test in de eerste week van basis, opbouw en specifiek, en halverwege een lange fase.
  if ((week.ftpTest || week.ftpTry) && qDays.length && !brief) {
    const s = qDays[0].sessions.find((x) => x.slot === 'ride');
    s.spec = { ...s.spec, fn: week.ftpTest ? 'ramptest' : 'ramptry', indoor: settings.trainer !== false };
  }
  // Horn-test op de kwaliteitsdag met de meeste tijd (die staat vooraan).
  if (week.hornTest && qDays.length && !brief && !(week.start >= REST_FROM && isBusy(week, settings) && qDays[0].avail < 85)) { // in een drukke week alleen als hij past
    const s = qDays[0].sessions.find((x) => x.slot === 'ride');
    s.spec = { ...s.spec, fn: 'horntest', min: 85, indoor: true }; // zo lang duurt hij: de rest van de week wordt dan korter
  }

  // Overige dagen: rustige rit.
  let first = true;
  for (const day of usable) {
    if ((day === longDay && !swap) || day === crossDay || qDays.includes(day)) continue;
    let min = Math.min(day.avail, Math.max(30, r5(day.avail * f))); // een dag van een half uur blijft ook in een rustige week een rit
    if (week.kids) min = Math.min(min, 75);
    if (bigLong || week.eased || week.soften) min = Math.min(min, week.eased && !bigLong && !week.soften && week.total <= 8 && week.start >= SMOOTH_FROM && day.d >= 5 && day.avail >= 80 ? 60 : 45);
    if (day.d >= 5 && longDay.d >= 5 && !swap) min = Math.min(min, Math.max(45, r5(longMin * 0.8))); // de andere weekenddag blijft korter dan je lange rit
    min = Math.min(min, soft);
    if (min < 30) continue;
    if (soft < Infinity && days.filter((x) => x.sessions.some((y) => y.slot === 'ride')).length >= (week.idx < 4 ? 3 : 4)) continue;
    add(day, 'ride', { fn: week.recovery && first ? 'recovery' : 'z2', min });
    first = false;
  }

  // De laatste maanden voor de bergen: ook in een testweek één echte training, twee dagen na de test. Anders gaat er te veel werk verloren aan testen.
  if ((week.hungry || (week.phase === 'specifiek' && week.start >= SMOOTH_FROM && !fresh && level >= 1 && !(week.toMid <= 2))) && week.ftpTest && !week.firstTest && !week.soften && !week.kids && !cross && goalLand(settings) === 'berg' && qDays.length === 1) {
    const day = days.find((x) => x.d >= qDays[0].d + 2 && x.avail >= 45 && !hard.has(x.d - 1) && !hard.has(x.d + 1) && !hard.has(x.d) && x.sessions.some((y) => y.slot === 'ride' && y.spec.fn === 'z2'));
    if (day) { const y = day.sessions.find((x) => x.slot === 'ride'); y.spec = { ...base, fn: week.phase === 'specifiek' ? 'vo2' : 'sweetspot', lvl: 0, hold: true, ...(isGold(week) && week.phase !== 'specifiek' ? { form: 'boost' } : {}), min: 45, indoor: day.indoor, ...(settings.outdoorPower || settings.trainer === false ? {} : { indoor: true }) }; qDays.push(day); hard.add(day.d); }
  }
  const key = new Set([longDay, ...qDays]);
  if (cross) placeCrossRuns(days, week, settings, key, crossDay, add);
  placeRuns(week, days, settings, key, hard, add);
  easeIn(week, days, settings);
  // In een drukke week wordt geen dag langer dan in dezelfde week zonder drukte.
  if (week.kids && settings.kidsMode !== 'always') {
    const plain = generateRideWeek({ ...week, kids: false }, settings, level).days;
    for (const x of days) for (const y of x.sessions) {
      const was = plain[x.d].sessions.find((q) => q.slot === 'ride')?.spec; if (y.slot === 'ride' && was?.min && y.spec.min > was.min && ['z2', 'recovery', 'long'].includes(y.spec.fn) && was.min >= 30) y.spec = { ...y.spec, min: was.min };
    }
  }
  // In de week van de oefenrit: eerst een rit met van alles wat, dan korte prikkels. Is er maar één dag voor de
  // oefenrit, dan zit het samen in één rit.
  if (week.ftpTry && qDays.length) {
    const before = days.filter((x) => x.d < qDays[0].d && x.avail >= 40 && x.sessions.some((s) => s.slot === 'ride' && s.spec.fn === 'z2'));
    before.slice(0, 2).forEach((x, i) => {
      const s = x.sessions.find((y) => y.slot === 'ride');
      s.spec = { ...s.spec, fn: i ? 'prik' : 'mix', min: clamp(x.avail, 40, 50), ...(before.length === 1 ? { both: true } : {}), ...(week.turn && !i ? { v: draw(week.turn, 'mix') % 4 } : {}), ...(settings.outdoorPower || settings.trainer === false ? {} : { indoor: true }) };
    });
  }
  // In de laatste fase krijgt de rustweek één korte prikkel, zodat je benen wakker blijven.
  if (week.recovery && week.phase === 'specifiek' && week.start >= SMOOTH_FROM && rideTier(settings, week) !== 'starter') {
    const at = days.filter((x) => x !== longDay && x.d < 5 && x.avail >= 40 && x.sessions.some((y) => y.slot === 'ride' && y.spec.fn === 'z2')).pop();
    if (at) { const y = at.sessions.find((q) => q.slot === 'ride'); y.spec = { ...y.spec, fn: 'openers', min: 40 }; }
  }
  // Voor een test: de rustige rit van de dag ervoor (of twee dagen ervoor, met rust ertussen) wordt kort, met een paar
  // versnellingen. Loop je die dag, dan blijft dat zo.
  if (week.ftpTest && qDays.length) {
    const has = (d) => days[d]?.sessions.find((x) => x.slot === 'ride');
    const at = [qDays[0].d - 1, qDays[0].d - 2].find(has);
    const s = has(at);
    if (s?.spec.fn === 'z2' && days[at].avail >= 40) s.spec = { ...s.spec, fn: 'openers', min: 40 };
  }
  withinHours(days, 'long', week.swapIn, week.weekMax, week.start >= SMOOTH_FROM && longCross && !week.recovery, week.hungry || (week.longAim && usable.length <= 3) ? 15 : 30);
  shapeRides(week, days, settings);
  shapeRuns(week, days, settings);
  placeGym(week, days, settings, hard, add);
  leanGym(week, days, settings, hard);
  return { week, days };
}
// In een drukke week komt er geen kracht bij doordat er een training korter wordt: hooguit even vaak als in een gewone week.
function busyGym(week, days, settings) {
  if (!week.kids || settings.kidsMode === 'always' || week.start < SMOOTH_FROM) return;
  const gyms = (list) => list.filter((d) => d.sessions.some((x) => x.slot === 'gym')); const now = gyms(days);
  const list = generateWeek({ ...week, kids: false }, settings, 1).days; const plain = gyms(list).map((d) => d.d); let more = now.length - plain.length;
  // De laatste maanden voor een bergtocht staat er in een gewone week al één keer kracht: in een drukke week dan ook.
  const late = !isRunGoal(settings) && goalLand(settings) === 'berg' && week.total - 1 - week.idx <= 12 && !week.recovery && !ownGymDays(settings) && ['opbouw', 'specifiek'].includes(week.phase); if (late) more = Math.max(more, now.length - 1);
  const one = more > 0 && (late || list.some((d) => d.oneGym)); // dan legt Week ook hier uit waarom het één keer is
  for (const d of [...now].sort((a, b) => Number(plain.includes(a.d)) - Number(plain.includes(b.d)) || b.d - a.d)) if (more-- > 0) d.sessions = d.sessions.filter((x) => x.slot !== 'gym'); else if (one) d.oneGym = true;
}
// In de zwaarste weken: één keer kracht in de agenda. Zelf vaker gaan mag altijd. De keer die het verst van je zware
// trainingen ligt blijft staan. Matoefeningen blijven allemaal. Koos je je krachtdagen zelf, dan blijven ze staan en krijg je alleen een tip (behalve met goud).
function leanGym(week, days, settings, hard) {
  busyGym(week, days, settings);
  if (week.start < SMOOTH_FROM || week.recovery || !['opbouw', 'specifiek'].includes(week.phase)) return;
  // Een halve of hele marathon: in de week na je langste loop geen gewichten, alleen nog een keer matoefeningen.
  // Met goud ook in de laatste zware week voor een 10 km, want daarin staan twee stevige lopen.
  if (isRunGoal(settings) && week.idx === week.total - 3 && (((Number(settings.eventKm) || 42.2) > 15 && week.ranLong >= 100 && (isGold(week) || !ownGymDays(settings))) || (isGold(week) && ['runint', 'runtempo'].every((fn) => days.some((x) => x.sessions.some((y) => y.spec.fn === fn)))))) {
    let kept = false; for (const x of days) x.sessions = x.sessions.filter((y) => { if (y.slot !== 'gym' || y.spec.fn !== 'gym') return true; if (kept) return false; kept = true; y.spec = { ...y.spec, fn: 'mat' }; return true; });
    return;
  }
  // Een marathon met goud: in de week van je langste loop matoefeningen in plaats van gewichten.
  const longest = isGold(week) && isRunGoal(settings) && (Number(settings.eventKm) || 42.2) > 30 && week.idx === week.total - 4;
  // Met goud in de week van je generale repetitie of je stevige weekend: matoefeningen in plaats van gewichten, zodat je benen fris zijn.
  if (longest || isGold(week) && !isRunGoal(settings) && (week.dress || days.some((x) => x.sessions.some((y) => y.spec.duo)))) {
    let kept = false; for (const x of days) x.sessions = x.sessions.filter((y) => { if (y.slot !== 'gym' || y.spec.fn !== 'gym') return true; if (kept) return false; kept = true; x.matGym = true; y.spec = { ...y.spec, fn: 'mat' }; return true; });
    return;
  }
  const long = days.flatMap((x) => x.sessions.map((y) => ({ d: x.d, y }))).filter(({ y }) => y.slot === 'ride' && isLongFn(y.spec.fn)).sort((a, b) => b.y.spec.min - a.y.spec.min)[0];
  if (!long || !((isRunGoal(settings) && (Number(settings.eventKm) || 42.2) > 30 && isGold(week) && lightThird(week)) || (week.plus && isRunGoal(settings) && !settings.injury?.on) /* met een extra loop erbij */ || (week.phase === 'specifiek' && week.total - 1 - week.idx <= 6) || long.y.spec.min >= (!isRunGoal(settings) ? (week.phase === 'specifiek' ? (isGold(week) ? 205 : 215) : isGold(week) ? 240 : 255) : (Number(settings.eventKm) || 42.2) > 30 ? 110 : 75))) return;
  const gym = days.filter((x) => x.sessions.some((y) => y.slot === 'gym' && y.spec.fn === 'gym')); if (gym.length < 2) return;
  const near = (d) => (hard.has(d + 1) || d + 1 === long.d ? 4 : 0) + (d + 2 === long.d ? 2 : 0) + (hard.has(d - 1) ? 2 : 0) + d / 10;
  const keepDay = [...gym].sort((a, b) => near(a.d) - near(b.d))[0];
  if (!isGold(week) && ownGymDays(settings)) { keepDay.tipGym = true; return; }
  keepDay.oneGym = true; // Week legt uit waarom
  for (const x of gym) if (x !== keepDay) x.sessions = x.sessions.filter((y) => !(y.slot === 'gym' && y.spec.fn === 'gym'));
}

// Je gekozen fietsdagen bij een loopdoel. Lopen gaat voor: de dag van de lange duurloop valt af,
// en er blijven minstens twee loopdagen over.
export function bikeDaysFor(settings, usable, longD) {
  if (settings.bikeMode !== 'days') return new Set();
  const wish = usable.filter((x) => x.d !== longD && (settings.bikeDays || []).includes(x.d)).map((x) => x.d);
  return new Set(wish.slice(0, Math.max(0, usable.length - 2)));
}
export const ownGymDays = (s) => !!s.gymPicked || String(s.gymDays) !== String(DEFAULT_SETTINGS.gymDays);
function placeGym(week, days, settings, hard, add) {
  // Gym: nooit op de dag vóór een zware training of lange rit (spierpijn).
  // Liefst op een rustige dag; lukt dat niet, dan na de rit op een zware dag.
  // gymMode: 'gym' = sportschool (kracht en core), 'mat' = thuis alleen core, 'mix' = per dag
  // sportschool (gymDays) of thuis (matDays), 'none' = geen.
  const mode = settings.gymMode || 'gym';
  const easyWeek = week.recovery || week.phase === 'taper';
  // Zondag kijkt naar de maandag erna: is maandag een zware dag, dan is die dat volgende week meestal ook.
  const isHard = (d) => hard.has(d % 7) || hard.has(d) || d < 7 && !!days[d]?.sessions.some((x) => x.slot === 'ride' && isLongFn(x.spec.fn));
  // Je kiest je krachtdagen zelf, ook de dag voor een zware training. Alleen een vrije dag, en de dag van en voor een tocht, blijven leeg.
  // Koos je zelf niets, dan zoekt Bergop een dag waarna je fris bent. Overslaan doe jij.
  const own = week.start < REST_FROM || ownGymDays(settings);
  if (own && settings.gymFix && week.start >= settings.gymFix) {
    if (mode === 'none') return;
    const event = (d) => days[d]?.sessions.some((x) => x.spec.fn === 'event');
    const picks = [...(settings.gymDays || []).map((d) => [d, mode === 'mat' || easyWeek ? 'mat' : 'gym']), ...(mode === 'mix' ? settings.matDays || [] : []).map((d) => [d, 'mat'])]
      .filter(([d]) => !days[d].free && !event(d) && !event(d + 1)).sort((a, b) => a[0] - b[0]);
    for (const [d, fn] of week.phase === 'taper' ? picks.slice(0, 1) : picks) add(days[d], 'gym', { fn });
    return;
  }
  const dayAfter = week.start >= SMOOTH_FROM && ['opbouw', 'specifiek'].includes(week.phase) && (isRunGoal(settings) ? week.ranLong >= 75 : hard.has(-1)); // de dag na een lange zondag liever geen kracht
  const taken = new Set();
  let left = mode === 'none' ? 0 : week.phase === 'taper' ? 1 : Infinity;
  const place = (prefs, fn) => {
    const allowed = (d) => fn === 'mat' || !isHard(d + 1);
    const tender = (d) => !own && !!week.past?.big && d < 2; // net een zware tocht of loop: tot woensdag geen gewichten, behalve als je die dag zelf koos
    const best = (d) => fn === 'mat' || (!isHard(d) && !isHard(d + 1) && !tender(d) && !(d === 0 && dayAfter && !ownGymDays(settings)));
    for (const pref of prefs) {
      if (left <= 0) return;
      if (days[pref].free) continue; // vrij is vrij: kracht schuift niet door
      let d = pref;
      if (!best(d) || taken.has(d)) {
        const score = (x) => (best(x) ? 0 : 10) + (x === 0 && dayAfter ? 4 : 0) + days[x].sessions.length + Math.abs(x - pref) / 10 + ([x - 1, x + 1].some((y) => taken.has(y) || (prefs.includes(y) && y !== pref && best(y))) ? 3 : 0); // liever geen twee dagen achter elkaar kracht
        const alt = [...Array(7).keys()].filter((x) => allowed(x) && !taken.has(x) && !days[x].free && !(fn === 'gym' && days[x].sessions.some((y) => isLongFn(y.spec.fn)))).sort((a, b) => score(a) - score(b));
        d = alt.length ? alt[0] : own || taken.has(pref) ? null : pref;
      }
      if (d == null) continue;
      if (fn === 'gym' && days.some((x) => x.free) && (taken.has(d - 1) || taken.has(d + 1))) { // door vrije dagen te weinig ruimte: dan één keer kracht, en de andere dag matoefeningen
        if (!own && !taken.has(d)) { taken.add(d); left--; add(days[d], 'gym', { fn: 'mat' }); }
        continue;
      }
      taken.add(d); left--;
      add(days[d], 'gym', { fn: fn === 'gym' && tender(d) ? 'mat' : fn });
    }
  };
  if (mode === 'mix') {
    place(settings.gymDays || [], easyWeek ? 'mat' : 'gym');
    place(settings.matDays || [], 'mat');
  } else {
    place(settings.gymDays || [], mode === 'mat' || easyWeek ? 'mat' : 'gym');
  }
}

// ---------------------------------------------------------------- hardlopen als doel

// Lange duurloop in minuten: groeit van een uur (marathon) naar de piek drie weken voor de
// wedstrijd, met hooguit 12 minuten per week. Hooguit 2 uur 45: langer kost meer dan het oplevert.
const RUN_DIST = (km) => (km > 30 ? { start: 60, cap: 165, rp: 84, scale: 1 }
  : km > 15 ? { start: 50, cap: 110, rp: 92, scale: 0.85 }
    : { start: 40, cap: 75, rp: 100, scale: 0.7 });
// Hoeveel loop je nu? 'new' = nog niet of nauwelijks, 'some' = af en toe, 'weekly' = elke week.
// Zonder antwoord (oudere plannen) geldt 'weekly'. Laten je lopen zien dat je al meer kunt, dan telt dat.
export const RUN_BASE = { new: { start: 30, step: 10, low: 25, easy: 6, noTest: 8 }, some: { start: 45, step: 12, low: 40, easy: 0, noTest: 4 } };
const began = (settings, week) => settings.runBase === 'new' && week.start >= SMOOTH_FROM && !settings.runOwn && (fitAt(settings, { start: addDays(week.start, -7 * week.idx) })?.run || 0) < 45; // toen het plan begon liep je nog niet
// Begon je als nieuwe loper, dan blijf je dat zestien weken: je conditie groeit sneller dan je pezen, en wandelminuten tellen in je gemeten tijd mee.
const newRunner = (settings, week) => week.idx < 16 && began(settings, week);
const runBase = (settings, week) => (!settings.runOwn && !newRunner(settings, week) && (fitAt(settings, week)?.run || 0) >= 45 ? null : RUN_BASE[settings.runBase] || null);
const even0 = (week) => week.start >= SMOOTH_FROM;
const settled0 = (settings, week) => even0(week) && !runBase(settings, week);
// Een marathon met een korte aanloop, hooguit twaalf weken. occasional: wie nu af en toe loopt.
const quickMar = (settings, week) => even0(week) && week.total <= 12 && !week.after && isRunGoal(settings) && (Number(settings.eventKm) || 42.2) > 30;
const occasional = (settings, week) => quickMar(settings, week) && runBase(settings, week) === RUN_BASE.some;
export function longRunMin(week, settings, level = 1) {
  const dist = RUN_DIST(Number(settings.eventKm) || 42.2);
  const base = runBase(settings, week); const cap = dist.cap < 100 && week.start >= SMOOTH_FROM && !base ? 80 : dist.cap; // loop je al elke week, dan mag de lange loop voor een 10 km iets langer worden
  let start = Math.min(dist.start, base?.start ?? dist.start);
  if (week.start >= SMOOTH_FROM && cap < 100 && !base) start += 10; // loop je al elke week, dan is je lange loop ook echt je langste
  // Loop je al minstens twee uur per week, dan begint de lange duurloop bij wat je nu kunt. Dat telt
  // alleen zoals het bij de start was: anders zou je eigen training hem steeds een sprong laten maken.
  // Kwamen je gegevens pas na de start binnen, dan geldt de eerste stand.
  const f0 = week.start ? fitAt(settings, { start: addDays(week.start, -7 * week.idx) }) || (settings.fit || [])[0] : null;
  const all = week.start >= SMOOTH_FROM && (cap < 100 || (cap <= 110 && week.total <= 12) || (quickMar(settings, week) && week.total <= 10)); // een korte wedstrijd of een kort plan: begin bij wat je al loopt
  if (f0?.runWeek >= 120) start = clamp(r5(f0.run * (all ? 1 : 0.9)), start, r5(cap * (all ? 0.85 : 0.75)));
  // Je langste loop bepaalt mee waar je begint. Loop je maar af en toe, dan hooguit bij een uur.
  const km = longestRun(settings, week);
  if (km === 5) start = Math.min(start, RUN_START[5]);
  else if (km) start = Math.max(start, Math.min(RUN_START[km], r5(cap * 0.65), base && !runTier(settings, week) ? 60 : 999));
  if (week.after) return clamp(r5(start * 0.6 + 10 * week.after), 30, 90); // na je doel rustig weer opbouwen
  const peak = Math.max(1, week.total - 4);
  const step = Math.min(base?.step ?? 12, (cap - start) / peak);
  // Na een rustige week ga je verder waar je was. De groei is verdeeld over de weken waarin je echt opbouwt, dus zonder dubbele stap.
  const first = week.start ? addDays(week.start, -7 * week.idx) : ''; const calm = (to) => (week.still || []).filter((x) => x >= first && x < to).length;
  const even = week.start >= SMOOTH_FROM && week.idx < peak; const n = even ? Math.max(1, peak - calm(addDays(first, 7 * peak))) : peak;
  let m = (start + (even ? Math.min(15, (step * peak) / n) * Math.min(week.idx - calm(week.start), n) : step * Math.min(week.idx, peak))) * clamp(level, 0.8, 1); // goed bezig maakt hem niet langer
  // Voor een 10 km of halve marathon groeit de lange loop elke keer met hetzelfde deel, ongeveer een tiende. Een sprong van meer dan
  // een tiende boven je langste loop van de laatste maand gaf in een onderzoek onder 5200 lopers duidelijk meer blessures.
  if (even && !base && cap <= 110 && cap > start && (step * peak) / n <= 8) m = start * (cap / start) ** (Math.min(week.idx - calm(week.start), n) / n) * clamp(level, 0.8, 1);
  // Voor een marathon zijn de eerste stappen iets kleiner en de latere iets groter: je benen wennen het langzaamst.
  else if (even && !base && cap > 150 && cap > start && (step * peak) / n <= 15) m = (start + (cap - start) * (Math.min(week.idx - calm(week.start), n) / n) ** 1.05) * clamp(level, 0.8, 1);
  if (week.phase === 'taper') m *= week.start >= SMOOTH_FROM && !base && cap < 150 ? (cap < 100 ? 0.72 : 0.64) : 0.5;
  else if (week.recovery) m *= 0.7;
  else if (week.idx > peak) m *= even0(week) && dist.cap < 100 ? 0.87 : even0(week) && dist.cap > 150 ? 0.64 : 0.75; // voor een korte wedstrijd hoeft hij minder terug
  // Marathon: drie heel lange lopen achter elkaar is te veel. De week voor je langste loop is korter, die daarvoor iets langer.
  if (week.start >= SMOOTH_FROM && cap > 150 && !base && week.phase === 'specifiek' && !week.recovery) m = week.idx === peak - 1 ? Math.min(m, 105) : week.idx === peak - 2 ? Math.max(m, Math.min(145, m + 10)) : m;

  const back = backEase(settings, week, true); m = Math.min(m * Math.min(easeNow(settings, week), back), RUN_BACK[back] || Infinity);
  // Je lichaam gaat voor het doel: hooguit twaalf minuten langer dan je langste loop van de laatste zes weken, en
  // daarna elke week twaalf erbij, behalve na een rustige week. Loop je minder dan je schema vroeg, dan springt de lange loop dus niet vooruit.
  const f = week.start && !settings.runOwn ? fitAt(settings, week) : null; const did = f ? f.runBest || (f.run ? f.run / 0.85 : 0) : 0;
  if (did) m = Math.min(m, (did + 12 * (1 + buildWeeks(f.from, week))) * (week.recovery ? 0.7 : 1)); // een herstelweek blijft korter
  return clamp(r5(m), base?.low ?? 40, cap);
}

// De derde van vier zware weken op rij: de week erna is ook zwaar, en pas daarna komt de rustweek.
const lightThird = (week) => week.idx >= 3 && week.start >= SMOOTH_FROM && week.phase === 'specifiek' && !week.recovery && week.idx < week.total - 6
  && (week.still || []).includes(addDays(week.start, 14)) && ![-14, -7, 0, 7].some((d) => (week.still || []).includes(addDays(week.start, d)));
// En de vierde: vlak voor de rustweek.
const lightFourth = (week) => week.idx >= 3 && week.start >= SMOOTH_FROM && week.phase === 'specifiek' && !week.recovery && week.idx < week.total - 5
  && (week.still || []).includes(addDays(week.start, 7)) && ![-21, -14, -7, 0].some((d) => (week.still || []).includes(addDays(week.start, d)));
function runQuality(week, settings) {
  if (week.recovery || week.calm) return null;
  // Wie net begint loopt eerst alleen rustig, en doet pas een test als de benen gewend zijn.
  const base = runBase(settings, week);
  if (base === RUN_BASE.new && week.start >= SMOOTH_FROM && week.idx < 12 && week.phase === 'taper') return 'runstrides';
  if (base && week.phase !== 'taper') {
    if (week.idx < base.easy) return null;
    const novice = base === RUN_BASE.new && week.start >= SMOOTH_FROM;
    if (week.idx < (novice ? 12 : base.noTest)) return 'runstrides'; // zolang je nog wandelt alleen korte versnellingen
    if (novice && week.idx < 16) return 'runtempo'; // eerst een paar weken zonder wandelen, dan pas een test
  }
  if (occasional(settings, week) && week.total > 8 && week.phase === 'specifiek' && week.idx === week.total - 4) return null; // in de week van je langste loop is de rest rustig
  if (occasional(settings, week) && week.total === 9 && week.idx === 6) return 'runmp'; // dan oefen je je wedstrijdtempo nog
  if (week.soften) return 'runtempo';
  if (week.ftpTest) return 'runtest';
  if (!base && quickMar(settings, week)) { if (week.total === 6 && week.idx === 1) return 'runmp'; if (week.total === 12 && week.idx === 2) return 'runtempo'; } // na de test eerst op marathontempo, en in twaalf weken niet twee keer dezelfde blokken
  if (week.past?.big) return 'runstrides'; // je benen herstellen nog van de wedstrijd
  const odd = week.hardIdx % 2 === 1;
  switch (week.phase) {
    case 'basis': return odd ? 'runtempo' : 'runstrides';
    case 'opbouw': return odd ? 'runint' : 'runtempo';
    case 'specifiek': {
      if (week.start >= SMOOTH_FROM && !base) {
        const km = Number(settings.eventKm) || 42.2; const peak = week.total - 4;
        if (km > 30 && week.hardIdx === 0 && week.total > 20) return 'runmp'; // eerst een keer kort op wedstrijdtempo, dan pas in je lange loop
        if (week.hardIdx === 0 || (km <= 30 && week.hardIdx % 4 === 3)) return 'runint'; // snelheid houd je alleen als je hem blijft oefenen
        if (km > 30 && week.idx === peak) return null; // in de week van je langste loop is de rest rustig
        if (km > 30) return week.idx === peak - 1 || (peak >= 10 && week.hardIdx === 2) ? 'runtempo' : 'runmp'; // het drempelwerk komt in de week met een kortere zondag
        if (km <= 15 && odd) return 'runint'; // een korte wedstrijd vraagt vaker werk boven je drempel
      }
      return odd ? (hardBlock(settings, week) ? 'runint' : 'runtempo') : 'runmp';
    }
    case 'taper': return 'runmp';
    default: return null;
  }
}

// Een week met lopen als hoofdsport: lange duurloop, één pittige loop en één of twee rustige
// lopen, met een dag ertussen als dat kan. De dagen die overblijven zijn rustig fietsen:
// conditie zonder klappen. Bij drie dagen of minder is alles lopen.
function generateRunWeek(week, settings, level) {
  const busy = week.kids && settings.kidsMode !== 'always'; // een drukke week geeft echt lucht
  const f = week.factor * level * (busy ? 0.75 : 1);
  const days = daysOf(week, settings);
  const { rp } = RUN_DIST(Number(settings.eventKm) || 42.2);
  const novice = week.walk || (settings.runBase === 'new' && week.idx < 12 && !!runBase(settings, week)); // lopen en wandelen om en om
  const walk = week.walk || week.start < SMOOTH_FROM ? true : [2, 2, 3, 3, 5, 5, 5, 8, 8, 12, 12, 12][week.idx] || true; // zoveel minuten loop je achter elkaar
  const add = (day, slot, spec) => day.sessions.push({ slot, spec: { lvl: lvlFor(week, settings), phase: week.phase, indoor: isRunFn(spec.fn) ? false : day.indoor, ...(novice && (spec.fn === 'run' || (spec.fn === 'runstrides' && typeof walk === 'number')) ? { walk } : {}), ...spec } });
  const event = (day, g) => add(day, 'ride', { fn: 'event', sport: 'Run', indoor: false, ...g });

  // Zonder fietsen: alleen nog op de fiets als er een fietstocht aankomt.
  const noBike = settings.bikeMode === 'none' && !week.toCross && !(week.mid && week.midGoal.sport === 'Ride');
  if (week.after === 1) return noBike && !week.mid ? { week, days } : afterWeek(week, days, settings, add);
  if (week.phase === 'race' || week.mid) {
    const ev = dow(week.mid ? week.midGoal.date : settings.eventDate);
    const before = days.filter((x) => x.d < ev && x.avail >= 30);
    // Losmaken: liefst twee dagen van tevoren, zodat de dag ervoor rust is.
    const last = before.filter((x) => x.d <= ev - 2).pop() || before[before.length - 1];
    const bike = week.mid && week.midGoal.sport === 'Ride';
    if (last) add(last, 'ride', bike ? { fn: 'openers', min: Math.min(40, last.avail) } : { fn: 'runopen', min: 25 });
    const early = before.filter((x) => last && x.d <= last.d - 2)[0];
    if (early) add(early, 'ride', !week.mid && even0(week) && early.avail >= 35 && !runBase(settings, week) ? (ev - early.d >= 4 && early.d > 0 ? { fn: 'runmp', min: 35, rp, tune: true } : { fn: 'runstrides', min: 35 }) : { fn: 'run', min: 30 }); // in de week van je doel een paar korte versnellingen
    if (week.mid) {
      event(days[ev], { name: week.midGoal.name, km: week.midGoal.km, mid: true, main: settings.eventShort || 'de wedstrijd', ...(bike ? { sport: 'Ride', cross: true } : {}) });
      const after = days.find((x) => x.d > ev && x.avail >= 30);
      if (after && !noBike) add(after, 'ride', { fn: 'recovery', min: Math.min(40, after.avail) });
      afterMid(week, days, ev, after, (d, end) => add(d, 'ride', { fn: 'run', min: Math.min(end ? 60 : 30, d.avail) }));
      placeMat(week, days, settings, ev, add);
    } else event(days[ev], { name: settings.eventName, km: Number(settings.eventKm) || 42.2, hm: Number(settings.eventHm) || 0 });
    return { week, days };
  }

  const usable = days.filter((x) => x.avail >= 30);
  if (!usable.length) { placeGym(week, days, settings, new Set(), add); return { week, days }; } // geen tijd om te trainen: je krachtdagen blijven staan
  const weekend = usable.filter((x) => x.d >= 5);
  // De lange duurloop houdt een weekenddag, liefst een die je niet als fietsdag koos.
  const pool = weekend.length ? weekend : usable;
  const late = days.some((x) => x.free) && sundayLong(week, settings) ? pool.filter((x) => x.d > 0) : pool;
  const open = late.length ? late : pool;
  const own = settings.bikeMode === 'days' ? open.filter((x) => !(settings.bikeDays || []).includes(x.d)) : open;
  const longDay = (own.length ? own : open).reduce((a, b) => (b.avail >= a.avail ? b : a));
  const bikes = bikeDaysFor(settings, usable, longDay.d);
  let longMin = longRunMin(week, settings, level);
  if (week.longMax) longMin = Math.min(longMin, Math.max(30, week.longMax)); // geen grote sprong
  if (settings.longFit) longMin = Math.min(longMin, Math.max(30, longDay.avail)); // je koos: nooit langer dan de tijd van die dag
  if (week.kids) longMin = Math.min(longMin, Math.max(60, longDay.avail), busy ? Math.max(60, r5(longMin * 0.8)) : Infinity);
  if (goalReady(settings, week) || days.some((x) => x.free && (settings.avail[week.kids ? 'kids' : 'free'][x.d] || 0) > longDay.avail)) longMin = Math.min(longMin, longDay.avail);
  // Een herstelweek blijft korter dan een gewone week, ook als je uren je lange duurloop daar al inkorten.
  if (week.recovery) {
    const usual = generateRunWeek({ ...week, recovery: false }, settings, level).days.flatMap((x) => x.sessions).find((x) => x.spec.fn === 'runlong');
    if (usual) longMin = Math.min(longMin, Math.max(30, r5(usual.spec.min * 0.8)), usual.spec.min < longRunMin({ ...week, recovery: false }, settings, level) ? Math.max(30, r5(longDay.avail * 0.8)) : Infinity);
  }
  // Ook de afbouw is korter dan je langste loop. Met korte dagen was die al ingekort: dan telt wat er echt stond.
  if (week.phase === 'taper' && week.start >= REST_FROM) {
    const top = generateRunWeek({ ...week, phase: 'specifiek', factor: 1, idx: Math.max(0, week.total - 4) }, settings, level).days.flatMap((x) => x.sessions).find((x) => x.spec.fn === 'runlong');
    if (top) longMin = Math.min(longMin, Math.max(30, r5(top.spec.min * (even0(week) && RUN_DIST(Number(settings.eventKm) || 42.2).cap < 150 && !runBase(settings, week) ? (RUN_DIST(Number(settings.eventKm) || 42.2).cap < 100 ? 0.72 : isGold(week) ? 0.56 : 0.64) : isGold(week) && even0(week) ? 0.45 : 0.6))));
  }
  if (busy && week.start >= REST_FROM) longMin = Math.min(longMin, Math.max(30, longDay.avail)); // een drukke week: nooit langer dan je tijd
  const { cap } = RUN_DIST(Number(settings.eventKm) || 42.2);
  // Om de week in de specifieke fase: het laatste deel van de lange duurloop op wedstrijdtempo.
  // Voor een marathon loopt dat op, van ongeveer een half uur naar bijna een uur in je langste loop.
  const goldRun = isGold(week) && even0(week) && !runBase(settings, week); if (even0(week) && cap > 150 && !runBase(settings, week) && !week.recovery && week.total <= 20 && longMin >= 90 && longMin < cap && week.idx < week.total - 5) longMin -= 5; // gelijkmatiger omhoog in een kort plan: na een rustige week geen grote sprong
  if (goldRun && cap > 150 && week.total > 12) longMin = Math.min(longMin, lightFourth(week) ? 120 : week.total <= 20 ? (week.idx < week.total - 5 ? 135 : 150) : week.idx < week.total - 9 ? 135 : week.idx < week.total - 7 ? 145 : week.idx < week.total - 5 ? 150 : 160); // de vierde zware week op rij groeit hij bijna niet
  // Zes of zeven weken: gelijke stappen naar je langste loop drie weken voor je wedstrijd, en daarna korter.
  const steps = { 6: [0, 10, 20], 7: [0, 15, 25, 35] }[week.total];
  if (steps && week.idx && week.idx <= steps.length && settled0(settings, week) && quickMar(settings, week) && !settings.longFit && !busy && !week.soften && !week.back && !week.recovery) {
    const one = longRunMin({ ...week, idx: 0, start: addDays(week.start, -7 * week.idx), phase: 'specifiek' }, settings, level);
    longMin = Math.min(week.longMax || Infinity, week.idx === steps.length ? r5((one + steps[steps.length - 1]) * 0.68) : one + steps[week.idx]);
  }
  const far = even0(week) && cap > 150 && longMin >= 120 && !runBase(settings, week);
  const mp = week.phase === 'specifiek' && !(week.total <= 7 && week.idx === week.total - 3 && quickMar(settings, week)) && !(even0(week) && settings.runBase === 'some' && runBase(settings, week) && week.idx <= 5) /* je eerste zware week: het tempowerk is dan genoeg */ && !(week.ftpTest && (far || week.start >= SMOOTH_FROM)) /* de test is die week al zwaar genoeg */ && !week.recovery && !week.back && !week.soften && !(even0(week) && (week.easing /* net terug: de lange loop blijft nog rustig */ || (began(settings, week) && week.idx < 20))) && week.hardIdx % 2 === 1 && longMin >= 75 && (cap > 100 || !even0(week)) ? r5(far ? Math.min(week.hardIdx === 1 || week.paceNew ? (week.total <= 22 ? 25 : 30) /* de eerste keer korter */ : goldRun && week.idx < week.total - 4 ? 40 : 45, (longMin - 60) / 2) : Math.min(began(settings, week) ? 20 : 40, longMin * 0.25)) : settled0(settings, week) && cap > 150 && !week.recovery && !week.ftpTest && !week.back && !week.soften && !week.easing && ((week.phase === 'opbouw' && week.total >= 16 && week.hardIdx % 2 === 1 && week.idx >= week.total - 16 && longMin >= 90) || (week.total <= 16 && week.idx === week.total - 4 && longMin >= 140)) ? 20 /* marathon: al vroeg kennismaken met het tempo, en in een kort plan ook in je langste loop */ : goldRun && cap > 100 && cap < 150 && week.phase === 'specifiek' && week.idx === week.total - 3 && longMin >= 75 ? 10 /* halve marathon: na je langste loop nog heel even op tempo aan het eind */ : 0;
  // Met goud wordt de rest van de week korter vlak voor je langste marathonloop, en bij de halve in de derde zware week op rij.
  const third = goldRun && week.phase === 'specifiek' && !week.recovery && (cap > 150 ? week.idx === week.total - 5 : cap > 100 && week.idx < week.total - 6 && (week.still || []).includes(addDays(week.start, 7)));
  const calmer = third ? (cap > 150 ? 0.8 : 0.75) : goldRun && cap > 150 && week.phase === 'specifiek' && [4, 6].includes(week.total - week.idx) ? (week.total - week.idx === 6 ? 0.9 : 0.75) /* naast je twee langste lopen */ : even0(week) && cap > 100 && week.phase === 'specifiek' && !week.recovery && week.idx > week.total - 4 ? 0.7 : 1; // na je langste loop begint de afbouw al een beetje
  add(longDay, 'ride', { fn: 'runlong', min: longMin, rp, ...(novice || (longMin < 40 && !even0(week)) ? { walk } : settings.runBase === 'new' && even0(week) && longMin >= 55 && ((week.idx < 15 && runBase(settings, week)) || (began(settings, week) && week.idx < 20 && !(week.total <= 22 && week.idx >= week.total - 3) /* vlak voor je wedstrijd één keer lang zonder wandelen */ && !['taper', 'race'].includes(week.phase))) ? { walk: 15 } : {}), /* een langere loop houdt nog even een wandelminuut per kwartier */ ...(mp ? { mp } : {}), ...(mp && far && week.idx === week.total - 4 ? { cuts: isGold(week) ? [24, 24] : [22, 22] } : mp && goldRun && cap > 100 && cap < 150 && longMin >= 100 && week.total > 10 && week.idx === week.total - 4 ? { cuts: [20, 15] } : {}), ...(cap > 100 ? { fuel: true } : {}) });

  // Loop je nog niet elke week, dan blijven de andere lopen duidelijk korter dan je lange duurloop, en groeien ze mee.
  const fresh = runBase(settings, week) && !['regular', 'strong'].includes(runTier(settings, week));
  const soft = fresh && week.idx < 12 ? clamp(r5(longMin * Math.min(0.85, 0.6 + 0.03 * week.idx)), 20, 60) : week.back ? clamp(r5(longMin * 0.75), 30, week.walk ? 30 : 45) : Infinity; // net terug: ook je andere lopen kort
  const hard = new Set([longDay.d]); const heavy = !!week.past?.big; // na een zware wedstrijd pas donderdag weer iets pittigs
  const runDays = new Set([longDay.d]);
  const near = (d) => runDays.has(mod(d - 1, 7)) || runDays.has(mod(d + 1, 7));
  // Op weg naar een fietstocht: de dag met de meeste tijd naast de lange duurloop is voor een
  // langere rustige rit. Dan blijven er minstens twee loopdagen over.
  const bikeDay = week.toCross && week.phase !== 'taper' && usable.length >= 3
    ? usable.filter((x) => (bikes.size ? bikes.has(x.d) : x !== longDay)).sort((a, b) => b.avail - a.avail || b.d - a.d)[0] : null;
  if (bikeDay) add(bikeDay, 'ride', { fn: 'long', phase: 'basis', min: crossRideMin(week, bikeDay, busy, settings.longFit) });
  const rest = () => usable.filter((x) => !runDays.has(x.d) && x !== bikeDay && !bikes.has(x.d));

  const q = runQuality(week, settings);
  if (q) {
    const tired = !!week.past || (days.some((x) => x.free) && sundayLong(week, settings)); // gisteren liep je lang of was je tussendoel
    const worn = (x) => Number(week.ranLong >= (even0(week) && !runBase(settings, week) ? (cap > 150 ? 110 : goldRun && cap > 100 ? 80 : 110) : 140) && longDay.d === 6 && x.d < 3); // na een heel lange loop komt het zware werk later in de week
    const day = rest().filter((x) => x.avail >= 40 && !near(x.d) && !(tired && x.d === 0) && !(heavy && x.d < 3)).sort((a, b) => Number(!!week.ranSun && a.d === 0) - Number(!!week.ranSun && b.d === 0) || worn(a) - worn(b) || b.avail - a.avail || a.d - b.d)[0]; // liefst niet de dag na je lange loop
    if (day) {
      // Halve marathon: in de week van je langste loop is de tempoloop korter.
      const sharp = goldRun && cap < 100 && week.phase === 'taper' && day.avail >= 50 && !week.easing && !week.soften ? 50 : 40; // korte wedstrijd, met goud: in de afbouw blijven er vier blokken staan
      const min = clamp(r5(day.avail * f), sharp, week.phase === 'taper' ? sharp : even0(week) && cap > 100 && cap < 150 && q === 'runtempo' && [3, 4].includes(week.total - week.idx) && !runBase(settings, week) ? 45 : even0(week) && cap > 150 && q === 'runtempo' && (week.phase === 'opbouw' || (week.phase === 'basis' && week.idx >= 17)) && !week.easing && !runBase(settings, week) ? 70 : 60);
      const big = min === 70; // marathon: in de opbouw groeit je tempowerk door, als je dag daar tijd voor heeft
      add(day, 'ride', { fn: q, min: Math.min(min, day.avail, Math.max(soft, 30), week.qualMax || Infinity, week.soften || novice || (began(settings, week) && week.idx < 15) ? 45 : Infinity), rp, ...(settings.runBase === 'new' && q === 'runtempo' && week.start >= SMOOTH_FROM && runBase(settings, week) && week.idx < 18 ? (isGold(week) ? { lvl: 0, sets: week.idx < 14 ? 2 : 3 } : { work: 5, sets: week.idx < 14 ? 3 : 4 }) /* je eerste tempowerk is kort */ : week.soften ? { lvl: 0 } : big && !goldRun ? { lvl: 2 } : {}), ...(q === 'runmp' && even0(week) && cap > 150 && week.phase === 'specifiek' && week.hardIdx < 5 && !runBase(settings, week) ? { lvl: week.hardIdx === 1 || week.paceNew ? 0 : Math.min(2, week.hardIdx) } : {}), ...(q === 'runmp' && even0(week) && cap > 100 && cap < 150 && week.phase === 'specifiek' && began(settings, week) ? { two: week.idx < 19 ? 12 : 15 } : {}), ...(q === 'runint' && even0(week) && (cap < 100 || (goldRun && cap < 150)) && week.phase === 'specifiek' && week.hardIdx >= (cap < 100 ? 5 : 6) ? { peak: true } : {}), ...(q === 'runmp' && even0(week) && !runBase(settings, week) && cap > 150 && mp >= 40 ? { pair: true } : {}), ...(q === 'runmp' && even0(week) && cap > 100 && week.phase === 'specifiek' && week.idx === week.total - 3 && !runBase(settings, week) ? { fresh: true } : {}), ...(q === 'runtempo' && occasional(settings, week) && !week.soften && (week.idx === 4 || (week.idx === 5 && (week.still || []).includes(addDays(week.start, -7)))) ? { work: 8, sets: 2 } /* je eerste tempowerk is kort */ : {}), ...(goldRun && week.soften && week.phase === 'taper' ? { sets: 2 } /* net terug en al bijna je wedstrijd */ : {}), ...(q === 'runtempo' && goldRun && !week.soften ? (began(settings, week) && week.idx >= 18 ? { work: 10, sets: 3 } /* voor wie net begon niet langer dan gewoon */ : big ? { work: 9 } : cap > 150 && week.phase === 'basis' && week.idx >= 8 ? { work: 10, sets: 3 } : week.phase === 'opbouw' ? { work: 6 } : { work: 8, sets: cap > 100 && cap < 150 && [3, 4].includes(week.total - week.idx) ? 2 : cap > 150 || (cap > 100 && week.idx >= week.total - 5) ? 3 : 4 }) : {}), ...(q === 'runtempo' && settled0(settings, week) && week.afterTest && cap > 100 && cap < 150 ? { work: 8, sets: 2 } /* vorige week was de test */ : {}), ...(q === 'runtempo' && even0(week) && (began(settings, week) || runBase(settings, week)) && cap > 100 && cap < 150 && (mp || (began(settings, week) && week.idx === 18)) ? { work: 10, sets: 2 } /* zondag loop je op wedstrijdtempo: doordeweeks minder */ : {}), ...(q === 'runmp' && even0(week) && began(settings, week) && cap < 100 && week.idx < 18 ? { eight: true } : {}), ...(q === 'runint' && began(settings, week) && week.idx < 19 ? { work: 4, sets: 4 } : {}), ...(q === 'runtempo' && even0(week) && cap > 100 && cap < 150 && mp && week.hardIdx === 1 && !runBase(settings, week) ? { sets: week.afterTest ? 2 : 3 } /* je eerste wedstrijdtempo op zondag: doordeweeks een blok minder */ : {}) }); // drempel loopt op, en naast je langste lopen iets minder
      runDays.add(day.d);
      if (hardFn(q, week.phase)) hard.add(day.d);
      // Een korte wedstrijd: in de laatste fase om de week een tweede stevige loop, met een rustige dag ertussen.
      const more = even0(week) && cap < 100 && week.phase === 'specifiek' && week.hardIdx >= 3 && week.hardIdx % 2 === 1 && !runBase(settings, week) && !busy && !week.calm && !week.soften && !week.easing && !week.past && !began(settings, week) /* wie net begon houdt het bij één stevige loop per week */ && settings.eventSport === 'Run' && !week.mid;
      const second = more ? rest().filter((x) => x.avail >= 50 && !near(x.d)).sort((a, b) => Number(!!week.ranSun && a.d === 0) - Number(!!week.ranSun && b.d === 0))[0] : null;
      if (second) { add(second, 'ride', { fn: 'runtempo', min: Math.min(60, second.avail), rp, ...(goldRun ? { work: 8, ...(week.hardIdx >= 5 ? { form: 'lang' } : { sets: 2 }) } : { sets: 2 }) }); /* de tweede stevige loop van de week is kort */ runDays.add(second.d); hard.add(second.d); }
    }
  }
  // Vier lopen bij vijf dagen, of bij vier dagen zonder fietsen: anders blijft er een dag leeg.
  // Wie net begint met lopen krijgt die vierde pas als de benen gewend zijn.
  const base = runBase(settings, week); const tier = runTier(settings, week);
  const settled = tier === 'strong' || (longestRun(settings, week) >= 21 && (!base || tier)) || (tier !== 'starter' && (!base || week.idx >= base.noTest));
  const four = usable.length >= 5 || (usable.length === 4 && settings.bikeMode === 'none' && settled);
  const want = four && !(fresh && week.idx < base.noTest) && (week.phase !== 'basis' || tier === 'strong') && week.phase !== 'taper' && !week.recovery && !busy ? 4 : 3;
  // Rustige lopen: tot een uur, en op weg naar een (halve) marathon tot vijf kwartier als je die tijd hebt.
  // Naast een andere loop of de lange duurloop blijft het bij een uur.
  const roomy = settled && cap > 100;
  const free = () => rest().filter((x) => !(heavy && x.d < 2)); // na een zware loop pas woensdag weer lopen, en kort
  while (runDays.size < want && free().length) {
    // Liefst los van je andere lopen, en anders naast zo min mogelijk.
    const beside = (d) => Number(runDays.has(mod(d - 1, 7))) + Number(runDays.has(mod(d + 1, 7)));
    const day = free().sort((a, b) => beside(a.d) - beside(b.d) || a.d - b.d)[0];
    const more = tier === 'strong' ? 15 : 0; // wie veel loopt, kan ook langere rustige lopen aan
    const most = heavy ? 40 : (week.recovery ? 40 : roomy && !near(day.d) ? 75 : 60) + more;
    // Loop je gewoonlijk langer, dan is dat het begin: korter dan je gewend bent levert niets op.
    const used = week.recovery || heavy ? 0 : r5(Math.min(fitAt(settings, week)?.runTyp || 0, 90));
    const pause = began(settings, week) && week.idx >= 12 && week.idx < (['taper', 'race'].includes(week.phase) ? 15 : 18) && day.avail >= 40; // na de wandel-loopweken nog even een wandelminuut per kwartier
    add(day, 'ride', { fn: 'run', ...(pause ? { walk: 15 } : {}), min: Math.min(day.avail, soft, pause ? 45 : Infinity, Math.max(most, used), even0(week) && settled ? Math.max(40, longMin - 5, used) : Infinity, Math.max((cap < 100 ? week.phase === 'taper' : week.recovery) && even0(week) && settled && !busy ? 40 : 30, used, r5(day.avail * f * calmer * (roomy || (even0(week) && settled && week.phase === 'specifiek' && !week.recovery) ? 1 : 0.8)))) });
    runDays.add(day.d);
  }
  const rides = settings.bikeMode === 'none' ? [] : settings.bikeMode === 'days' ? usable.filter((x) => bikes.has(x.d) && x !== bikeDay) : rest();
  for (const day of rides) {
    add(day, 'ride', { fn: week.recovery || week.phase === 'taper' ? 'recovery' : 'z2', min: Math.min(day.avail, 90, Math.max(30, r5(day.avail * f * calmer))) });
  }
  easeIn(week, days, settings);
  withinHours(days, 'runlong', week.swapIn);
  // De week van je langste loop als je nu af en toe loopt: één loopje langer, en een lange rit daar korter voor.
  if (occasional(settings, week) && week.total > 8 && week.idx === week.total - 4 && !week.recovery && !week.back && !week.soften && !busy) {
    const one = days.find((x) => x.avail >= 45 && x.sessions.some((y) => y.spec.fn === 'run' && y.spec.min === 30)); const ride = days.flatMap((x) => x.sessions).find((y) => y.spec.fn === 'z2' && y.spec.min >= 45);
    if (one) { const y = one.sessions.find((q) => q.spec.fn === 'run'); y.spec = { ...y.spec, min: 45 }; if (ride) ride.spec = { ...ride.spec, min: ride.spec.min - 15 }; }
  }
  // In een drukke week wordt ook voor een loper geen dag langer dan in dezelfde week zonder drukte.
  if (busy) {
    const plain = generateRunWeek({ ...week, kids: false }, settings, level).days;
    for (const x of days) for (const y of x.sessions) {
      const was = plain[x.d].sessions.find((q) => q.slot === 'ride')?.spec;
      if (y.slot === 'ride' && was?.min >= 20 && y.spec.min > was.min && ['run', 'runlong', 'z2', 'recovery'].includes(y.spec.fn)) y.spec = isRunFn(y.spec.fn) || was.min >= 30 ? { ...y.spec, min: was.min } : { ...was, ...(was.fn === 'runlong' ? { fn: 'run' } : {}) }; // een rit duurt minstens een half uur
    }
  }
  if (isGold(week)) shapeRides(week, days, settings); // met goud wisselt ook de rustige rit van een loper
  shapeRuns(week, days, settings);
  if (!q && even0(week) && cap > 150 && week.phase === 'specifiek' && !week.recovery) hard.add(7); // de week van je langste loop: de maandag erna kan weer zwaar zijn, dus zondag geen kracht
  placeGym(week, days, settings, hard, add);
  leanGym(week, days, settings, hard);
  return { week, days };
}

// Vaste loopdagen: een rustige loop in plaats van de rustige rit van die dag. Nooit op een
// zware dag, de dag van de lange rit of een dag zonder tijd; dan schuift hij naar een andere rustige rit, liefst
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
  // Een loop komt in de plaats van een rit. Hij levert nooit een extra trainingsdag op.
  for (const d of wish) if (free(days[d]) && days[d].sessions.some((s) => s.slot === 'ride')) put(days[d]); else moved.push(d);
  for (const d of moved) {
    const score = (x) => (hard.has(x.d + 1) ? 2 : 0) + (runs.has(x.d - 1) || runs.has(x.d + 1) ? 3 : 0) + Math.abs(x.d - d) / 10;
    const alt = days.filter((x) => free(x) && x.sessions.some((s) => s.slot === 'ride')).sort((a, b) => score(a) - score(b))[0];
    if (alt) put(alt);
  }
}

// Op weg naar een loop als tussendoel: naast de langere loop één rustige loop, in plaats van
// een rustige rit. Is de langere loop hooguit een uur, dan komt ook die op zo'n rustige dag.
// Wie al vaste loopdagen heeft, loopt daar rustig; dan komt er geen extra loop bij.
function placeCrossRuns(days, week, settings, key, crossDay, add) {
  const easy = () => days.filter((x) => !key.has(x) && x !== crossDay && x.sessions.some((s) => s.slot === 'ride' && !isRunFn(s.spec.fn)));
  const put = (day, min) => {
    day.sessions = day.sessions.filter((x) => x.slot !== 'ride');
    add(day, 'ride', { fn: 'run', min, indoor: false });
    key.add(day);
  };
  let main = crossDay;
  if (!main) {
    main = easy().sort((a, b) => b.avail - a.avail || a.d - b.d)[0];
    if (!main) return;
    put(main, clamp(Math.min(crossRunMin(week, main.avail, isBusy(week, settings), !!settings.longFit), week.crossMax || Infinity), 30, 60));
  } else key.add(main);
  if (settings.runOn && (settings.runDays || []).length) return;
  const gap = (x) => Math.min(Math.abs(x.d - main.d), 7 - Math.abs(x.d - main.d));
  const second = easy().filter((x) => gap(x) >= 2).sort((a, b) => gap(b) - gap(a) || a.d - b.d)[0];
  if (second) put(second, Math.min(week.recovery ? 30 : 40, second.avail, week.crossMax || Infinity));
}

// Korter of langer: tussen welke minuten je een training zelf mag zetten, of null als dat niet zinvol is.
// Onder de ondergrens doet de training te weinig voor je doel. Zware trainingen worden nooit langer, en
// in een rustige week of met een zeurende blessure (calm) wordt niets langer.
export const plannedMin = (spec) => spec.len ?? spec.was ?? spec.min;
export function lengthRange(spec, { km = 42.2, calm = false } = {}) {
  const len = plannedMin(spec); if (!len) return null;
  const up = (extra, cap) => (calm ? len : Math.max(len, Math.min(cap, len + extra)));
  const low = (m) => Math.min(m, len);
  const most = Math.ceil((len * 0.8) / 5) * 5; // de lange training: hooguit een vijfde eraf
  const r = {
    run: () => [low(30), up(30, 90)],
    runlong: () => [low(Math.max(spec.walk ? 25 : 40, most)), up(spec.walk ? 10 : 30, RUN_DIST(km).cap)],
    runstrides: () => [low(40), len], runtempo: () => [low(40), len], runint: () => [low(40), len], runmp: () => [low(40), len],
    recovery: () => [low(30), up(15, 60)],
    z2: () => [low(30), up(60, 240)],
    long: () => [low(Math.max(60, most)), up(90, 360)],
    tempo: () => [low(45), len], sweetspot: () => [low(45), len], threshold: () => [low(45), len], vo2: () => [low(45), len], climb: () => [low(45), len],
  }[spec.fn]?.();
  return r && r[1] > r[0] ? { min: r[0], max: r[1], len } : null;
}
// Past je tijd bij je doel? Er is geen vaste norm; dit is een richtlijn voor een gesprek met de coach.
// Een tocht vraagt in een gewone week ongeveer 60% van de tijd die je er die dag over doet (25 km/u, plus
// een uur per 1000 hoogtemeters), met een ondergrens van 2,5 en een bovengrens van 8 uur. Ben je ervaren
// of reed je al ver, dan 10% minder. Voor lopen: 4 uur voor een marathon, 2u45 voor een halve, 1u45 korter.
export function minutesWanted(settings) {
  const km = Number(settings.eventKm) || (isRunGoal(settings) ? 42.2 : MAIN_KM);
  if (isRunGoal(settings)) return km > 30 ? 240 : km > 15 ? 165 : 105;
  const hours = Math.max(km / 25 + (Number(settings.eventHm) || 0) / 1000, ...midGoals(settings).filter((m) => m.sport !== 'Run' && m.date < settings.eventDate).map((m) => (Number(m.km) || 0) / 25));
  const base = rideTier(settings, {}) === 'strong' || rodeShare(settings, {}, km) >= 0.66 ? 0.9 : 1;
  return r5(clamp(hours * 0.6 * 60, 150, 480) * base);
}
// Hoeveel je in een gewone week traint volgens je schema: { avg, lo, hi } in minuten. Zonder herstelweken,
// weken met een tocht en de taper. Bij een loopdoel tellen alleen de lopen.
export function minutesPlanned(own) {
  const settings = { ...own, holidays: false }; // een gewone week, dus zonder feestdagen
  const all = season(settings).filter((w) => !w.recovery && !w.mid && !w.after && ['basis', 'opbouw', 'specifiek'].includes(w.phase));
  const build = all.filter((w) => w.phase !== 'basis'); const run = isRunGoal(settings);
  const list = (build.length ? build : all).map((w) => generateWeek({ ...w, plus: 0 }, settings, 1).days.flatMap((d) => d.sessions)
    .reduce((n, x) => n + (x.slot === 'ride' && x.spec.fn !== 'event' && (!run || isRunFn(x.spec.fn)) ? x.spec.min || 0 : 0), 0)).sort((a, b) => a - b);
  if (!list.length) return null;
  return { avg: Math.round(list.reduce((a, b) => a + b, 0) / list.length), lo: list[Math.floor((list.length - 1) * 0.2)], hi: list[Math.ceil((list.length - 1) * 0.8)] };
}
// Wat de coach over je tijd kan zeggen. target: hoeveel je per week zou willen (leeg: wat je doel vraagt).
// 'enough' vanaf 80% daarvan. Anders 'short', met zo mogelijk één dag waar tijd bij kan (add), hooguit
// anderhalf uur en alleen als je schema daar echt langer van wordt.
export function timeAdvice(settings, target = null) {
  const now = minutesPlanned(settings); if (!now) return null;
  const want = target || minutesWanted(settings);
  if (now.avg >= want * 0.8) return { status: 'enough', want, ...now };
  const type = settings.kidsMode === 'always' ? 'kids' : 'free'; const grid = settings.avail[type]; const run = isRunGoal(settings);
  const max = run ? 180 : 300;
  const days = grid.map((m, d) => ({ d, m })).filter((x) => x.m >= 30 && x.m < max);
  // Fietsen: de weekenddag met de meeste tijd, want de lange rit telt het meest. Lopen: de dag die het meest oplevert.
  // Traint iemand niet in het weekend, dan de dag van de lange rit: die met de meeste tijd.
  const end = days.filter((x) => x.d >= 5); const long = (end.length ? end : days).slice().sort((a, b) => b.m - a.m || b.d - a.d)[0];
  let best = null;
  for (const { d, m } of !run && long ? [long] : days) {
    for (const more of [30, 60, 90]) {
      if (m + more > max) break;
      const s = { ...settings, avail: { ...settings.avail, [type]: grid.map((x, i) => (i === d ? x + more : x)) } };
      const after = minutesPlanned(s); const gain = after.avg - now.avg;
      if (gain >= 10 && (!best || (best.after < want * 0.95 && after.avg > best.after + 5))) best = { type, day: d, more, after: after.avg };
    }
  }
  return { status: 'short', want, ...now, add: best };
}
// Is je week nog genoeg voor je doel? Vanaf vier vijfde van wat er gepland stond.
export const weekEnough = (planned, now) => (now > planned * 1.1 ? 'meer' : now >= planned * 0.8 ? 'genoeg' : 'kort');

// Hardlopen in plaats van een rit: dezelfde plek in het schema, rustig, hooguit een uur.
export const RUN_MINS = [30, 45, 60];
export const runSpec = (spec, min, form = '') => ({ fn: 'run', min: clamp(min, 20, 60), lvl: spec.lvl, phase: spec.phase, indoor: false, ...(spec.walk ? { walk: spec.walk } : form ? { form } : {}) });
export const suggestRunMin = (rideMin) => (rideMin > 45 ? 45 : 30);

// De week van de tussentocht: vroeg in de week nog één keer kort scherp,
// de dag ervoor openers, de tocht zelf, daarna rustig losfietsen.
function midWeek(week, days, settings, add) {
  const g = week.midGoal;
  const ev = dow(g.date);
  const before = days.filter((x) => x.d < ev && x.avail >= 30);
  const last = before[before.length - 1];
  if (last) add(last, 'ride', g.sport === 'Run' ? { fn: 'runopen', min: 25, indoor: false } : { fn: 'openers', min: Math.min(40, last.avail) });
  const early = before.filter((x) => last && x.d <= last.d - 2);
  // Niet op maandag als de lange rit van zondag nog in je benen zit; dan een andere dag, of rustig.
  const sharp = sundayLong(week, settings) ? early.find((x) => x.d > 0) : early[0];
  if (early.length) add(sharp || early[0], 'ride', { fn: sharp && sharp.avail >= 40 ? 'sweetspot' : 'z2', min: Math.min(60, (sharp || early[0]).avail), ...(sharp && sharp.avail >= 40 && week.start >= SMOOTH_FROM && g.sport !== 'Run' && g.km >= 180 ? { lvl: 0, sets: 2, hold: true } : {}) }); // vlak voor een heel lange tocht alleen even wakker worden
  add(days[ev], 'ride', { fn: 'event', name: g.name, km: g.km, mid: true, main: settings.eventShort || 'de grote tocht', indoor: false, ...(g.cross ? { sport: g.sport, cross: true } : {}) });
  const after = days.find((x) => x.d > ev && x.avail >= 30);
  if (after) add(after, 'ride', { fn: 'recovery', min: Math.min(45, after.avail) });
  afterMid(week, days, ev, after, (d, end) => add(d, 'ride', { fn: 'z2', min: Math.min(end ? 120 : 60, d.avail) }));
  placeMat(week, days, settings, ev, add);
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
      if (ov[slot] === null) { if (had && !ov.frozen) skipped.push(had); }
      else sessions.push({ slot, spec: ov[slot], changed: !ov.frozen }); // frozen: vastgelegd, niet aangepast
    }
    sessions.sort((a, b) => (a.slot === 'gym') - (b.slot === 'gym')); // je rit of loop eerst, ook na een aanpassing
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
export const INJURY_KINDS = ['rug', 'knie', 'heup', 'schouder', 'nek', 'enkel', 'kuit', 'achillespees', 'scheenbeen', 'voet', 'anders'];
const RUN_INJURIES = ['kuit', 'achillespees', 'scheenbeen', 'voet'];
// Loop je naar een wedstrijd, dan staan de blessures van lopers bovenaan.
export const injuryKinds = (settings) => (isRunGoal(settings) ? [...RUN_INJURIES, ...INJURY_KINDS.filter((k) => !RUN_INJURIES.includes(k))] : INJURY_KINDS);
// Je tempo per km (in seconden) bij de tijd die je wilt lopen; null zonder tijd, of als de tijd niet bij de afstand kan horen.
export const racePace = (settings) => { const p = isRunGoal(settings) ? (Number(settings.goalMin) * 60) / Number(settings.eventKm) : 0; return p >= 150 && p <= 900 ? p : null; };
// Vijf dagen goed: dan vraagt de app of je blessure uit kan. Zei je "Nog niet", dan pas weer na twee weken.
// Vragen en niet vanzelf uitzetten: "Goed" blijft staan tot je het aanpast, dus de app weet niet of het nog klopt.
export const goodFor = (since, keep, today) => daysBetween(since, today) >= 5 && (!keep || daysBetween(keep, today) >= 14);
export function injuryWord(settings) {
  const i = settings.injury;
  if (!i || i.on === false) return null;
  if (i.kind === 'anders') return (i.name || '').trim().toLowerCase() || 'blessure';
  return i.kind === '' ? 'blessure' : i.kind || 'rug'; // leeg: nog niet gekozen in de wizard
}

// Hoe zwaar is je doel? Kitzbühel (216 km, 4.400 hm) telt als 1. Een kleiner doel
// vraagt minder uren per week, met een ondergrens: fit worden blijft het doel.
export function goalScale(settings) {
  if (isRunGoal(settings)) return RUN_DIST(Number(settings.eventKm) || 42.2).scale;
  const km = Number(settings.eventKm) || MAIN_KM;
  const hm = Number(settings.eventHm) || 0;
  const demand = km / 25 + hm / 1000; // uren rijden plus een uur per 1000 hoogtemeters
  const ref = MAIN_KM / 25 + MAIN_HM / 1000;
  return Math.round(Math.min(1, Math.max(0.65, 0.55 + 0.45 * (demand / ref))) * 100) / 100;
}

// c: { rug, hrv, hrvBase, sleepH, sleepScore, sleepFelt, charge, tsb, beat, limits } limits: je eigen grenzen (check.js)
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
    if (drop >= (c.limits?.hrv || 0.15)) amber.push(`HRV ${Math.round(drop * 100)}% onder je gemiddelde`);
  }
  // Zonder HRV (Vivoactive 4) is je rusthartslag het signaal: 5 slagen of meer boven normaal.
  if (!c.hrv && c.rhr && c.rhrBase && c.rhr - c.rhrBase >= (c.limits?.rust || 5)) amber.push(`Rusthartslag ${Math.round(c.rhr - c.rhrBase)} slagen hoger dan normaal`);
  if (c.beat) amber.push(`Hartslag ${Math.round(c.beat * 100)}% hoger dan normaal bij hetzelfde werk`);
  // Je nacht telt als één signaal, ook als hij kort én onrustig was. De score van je horloge gaat voor; zonder
  // score telt wat je zelf invult. Matig telt alleen als je uren of je rusthartslag hetzelfde zeggen.
  const rhrUp = !c.hrv && c.rhr && c.rhrBase ? c.rhr - c.rhrBase : 0;
  if (c.sleepH != null && c.sleepH < 6) amber.push(`Kort geslapen (${c.sleepH.toFixed(1).replace('.', ',')} u)`);
  else if (c.sleepScore != null) { if (c.sleepScore < 60) amber.push(`Onrustig geslapen (slaapscore ${Math.round(c.sleepScore)})`); }
  else if (c.sleepFelt === 'slecht') amber.push('Slecht geslapen');
  else if (c.sleepFelt === 'matig') { if ((c.sleepH != null && c.sleepH < 6.5) || (rhrUp >= 3 && rhrUp < (c.limits?.rust || 5))) amber.push('Matig geslapen'); }
  // Niets ingevuld, wel Body Battery (charge() in analysis.js): laag wakker worden is een slechte nacht.
  else if (!c.sleepFelt && c.charge?.low) amber.push(`Slecht geslapen (Body Battery ${Math.round(c.charge.value)})`);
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
  const had = day.sessions.find((s) => s.slot === 'ride'); const whole = !!had && plusOf(had.spec) >= had.spec.min;
  const ride = had && plusOf(had.spec) && !whole ? { ...had, spec: noPlus(had.spec) } : had; // het extra stuk vervalt als eerste
  const gym = day.sessions.find((s) => s.slot === 'gym');
  const out = {};
  const why = verdict.reasons.join(', ');
  if (verdict.level === 'stop') {
    if (ride) out.ride = null;
    if (gym) out.gym = null;
    return Object.keys(out).length ? { ...out, reason: `${verdict.title}: ${why}` } : null;
  }
  if (whole) out.ride = null; // de hele loop was extra
  else if (ride?.spec.light && verdict.level === 'rood') { /* je koos al de korte versie: die blijft staan */ } else if (ride && isRunFn(ride.spec.fn)) {
    // Lopen geeft meer klappen dan fietsen: bij een zeurende blessure rustig op de fiets, bij rood
    // rust, en anders een korte rustige loop.
    const { min = 30, lvl, phase } = ride.spec;
    if (verdict.level !== 'oranje') out.ride = null;
    else if (rug != null && rug >= 4) out.ride = { fn: 'z2', min: clamp(min, 30, 45), lvl, phase, indoor: !!day.indoor };
    else if (ride.spec.fn === 'runlong') out.ride = { fn: 'run', min: clamp(r5(min * 0.6), 30, 60), lvl, phase, indoor: false, ...(ride.spec.walk ? { walk: ride.spec.walk } : {}) };
    else if (ride.spec.fn !== 'run' || min > 30) out.ride = { fn: 'run', min: 30, lvl, phase, indoor: false, ...(ride.spec.walk ? { walk: ride.spec.walk } : {}) };
  } else if (ride && ride.spec.fn !== 'event') {
    const isHard = hardFn(ride.spec.fn, ride.spec.phase);
    if (verdict.level === 'oranje') {
      if (ride.spec.fn === 'long') out.ride = { ...ride.spec, fn: 'z2', min: Math.min(150, r5(ride.spec.min * 0.6)) };
      else if (isHard) out.ride = { ...ride.spec, fn: 'z2', min: clamp(r5((ride.spec.min || 60) * 0.7), 30, 60) }; // rustiger is ook korter
    } else if (rug != null && rug >= 6) {
      out.ride = null;
    } else if (ride.spec.fn !== 'recovery' || ride.spec.min > 40) {
      out.ride = { ...ride.spec, fn: 'recovery', min: Math.min(40, ride.spec.min || 40) };
    }
  }
  if (gym && gym.spec.fn === 'gym') out.gym = { ...gym.spec, fn: 'mat' };
  return Object.keys(out).length ? { ...out, reason: why } : null;
}

// De andere keuze bij een streng advies: stelt de coach overslaan voor, dan kan het ook kort en rustig, en andersom.
// Een loop wordt bij pijn een ritje, want lopen geeft klappen. Moet je stoppen, dan is er geen andere keuze.
export function otherWay(day, verdict, proposal, pain) {
  if (verdict.level !== 'rood' || !proposal || !('ride' in proposal)) return null;
  if (proposal.ride) return { ...proposal, ride: null };
  if (pain >= 6) return null; // gaat het slecht met je blessure, dan geen rit, ook geen korte
  const { spec } = day.sessions.find((s) => s.slot === 'ride'); if (plusOf(spec) >= spec.min) return null;
  const { min = 30, lvl, phase } = spec; const run = isRunFn(spec.fn);
  const ride = run && !(pain >= 4) ? { fn: 'run', min: 20, indoor: false } : { fn: 'recovery', min: Math.min(30, min), indoor: run ? !!day.indoor : spec.indoor };
  return { ...proposal, ride: { ...ride, lvl, phase, light: true } };
}

// ---------------------------------------------------------------- wat is er gedaan

// Elke fietssoort van intervals.icu: weg, gravel, MTB, baan, e-bike en virtueel eindigen op Ride; veldrijden niet.
export const isRideAct = (a) => /ride|cyclocross/i.test(a.type || '');
// Een ritje naar de winkel is geen training. De grens is 20 minuten, of driekwart van een geplande rit die zelf al kort is.
export const isShortRide = (a, min = 0) => isRideAct(a) && a.moving_time > 0 && a.moving_time < Math.min(1200, min > 0 ? min * 45 : 1200);
// Een e-bike staat wel op Vandaag, maar vinkt je training niet af.
export const isEbike = (a) => /^e(mountain)?bike/i.test(a.type || '');
export const isTrainRide = (a, min) => isRideAct(a) && !isEbike(a) && !isShortRide(a, min);
export const isRunAct = (a) => /run/i.test(a.type || '');
// Kwam een training via Strava in intervals.icu, dan geeft die hem niet door: er komt een lege regel zonder soort en duur.
export const isHiddenAct = (a) => /strava/i.test(`${a.source || ''} ${a._note || ''}`) && !(a.moving_time > 0);
export const isGymAct = (a) => /weight|workout|strength|yoga|pilates/i.test(a.type || '');

// Een kort en rustig ritje is iets extra's: het vinkt je zware of lange training van die dag niet af. role: 'mine' of 'extra'
// als jij het zelf zei, of als je je training daarna nog veranderde. De widget rekent hetzelfde.
const EXTRA_FROM = '2026-12-29';
export function isExtraAct(a, spec) {
  if (a.role) return a.role === 'extra';
  const load = a.icu_training_load || 0; const min = (a.moving_time || 0) / 60; const hour = min ? (load * 60) / min : 0; // belasting per uur
  if (!(min > 0) || !(load > 0) || !(spec.min > 0) || (a.start_date_local || '') < EXTRA_FROM) return false;
  // Een kort rustig loopje is niet je lange loop of je intervallen.
  if (isRunFn(spec.fn)) return spec.fn !== 'run' && isRunAct(a) && min < spec.min * (spec.fn === 'runlong' ? 0.5 : 0.6) && hour < 75;
  const share = spec.fn === 'long' ? 0.5 : hardFn(spec.fn, spec.phase) ? 0.6 : 0;
  if (!share || !isRideAct(a)) return false;
  // Was de rit wel lang genoeg maar heel rustig, dan was het ook niet die zware training.
  return min < (spec.min - plusOf(spec)) * share ? hour < 48 : share === 0.6 && hour < 35;
}
// Hoeveel deed je vandaag al, los van wat er nog komt? null als dat te weinig is om de training erna aan te passen.
export function didEnough(acts) {
  const min = (a) => (a.moving_time || 0) / 60; const load = (a) => a.icu_training_load || 0; const sum = (f) => acts.reduce((n, a) => n + f(a), 0);
  return acts.some((a) => load(a) >= 45 || a.heavy || (isGymAct(a) && min(a) >= 40)) || sum(load) >= 45 || sum(min) >= 60 ? Math.round(sum(min)) : null; // kracht heeft vaak een lage belasting: daar telt de duur
}

export function sessionDone(session, all) {
  const ride = session.slot !== 'gym' && session.spec.fn !== 'event';
  if (ride && all.some((a) => a.role === 'mine')) return true;
  const acts = ride ? all.filter((a) => !isExtraAct(a, session.spec)) : all;
  if (session.spec.fn === 'event') return acts.some((a) => (session.spec.sport === 'Run' ? isRunAct(a) : isRideAct(a) && !isShortRide(a))); // het ritje naar de start is nog niet je tocht
  if (session.slot === 'gym') return acts.some(isGymAct);
  // Een loop telt voor een geplande loop of een rustige rit, niet voor een zware of lange rit.
  // Een lange of pittige loop is pas gedaan als je gelopen hebt.
  if (isRunFn(session.spec.fn) && session.spec.fn !== 'run') return acts.some(isRunAct);
  return acts.some((a) => isTrainRide(a, session.spec.min)) || (['run', 'z2', 'recovery'].includes(session.spec.fn) && acts.some(isRunAct));
}

// Voorstellen voor gemiste trainingen deze week.
// days: weekdagen na overrides; actsBy: { date: [activiteiten] }; isHardSpec: (spec) => bool
export function suggestFixes(days, actsBy, today, handled = {}, closed = () => false) {
  const out = [];
  const hardOn = (date) => {
    const day = days.find((x) => x.date === date);
    if (!day) return false;
    const acts = actsBy[date] || [];
    if (date < today) return acts.some((a) => (isRideAct(a) || isRunAct(a)) && (a.icu_training_load || 0) >= 70);
    return day.sessions.some((s) => s.slot === 'ride' && hardFn(s.spec.fn, s.spec.phase));
  };
  for (const day of days) {
    if (day.date >= today) continue;
    for (const s of day.sessions) {
      if (s.slot !== 'ride' || s.spec.fn === 'event' || plusOf(s.spec) >= s.spec.min) continue;
      if (sessionDone(s, actsBy[day.date] || [])) continue;
      const id = `${day.date}|${s.slot}`;
      if (handled[id]) continue;
      const isHard = hardFn(s.spec.fn, s.spec.phase);
      if (!isHard) {
        out.push({ id, type: 'drop', from: day.date, session: s, reason: isRunFn(s.spec.fn) ? 'Een rustige loop hoef je niet in te halen.' : 'Een rustige rit hoef je niet in te halen.' });
        continue;
      }
      const target = days.find((x) => {
        if (x.date < today || x.avail < 45 || closed(x.date)) return false;
        const acts = actsBy[x.date] || [];
        if (x.date === today && acts.some((a) => isTrainRide(a) || isRunAct(a))) return false;
        const cur = x.sessions.find((y) => y.slot === 'ride');
        if (cur && hardFn(cur.spec.fn, cur.spec.phase)) return false;
        return !hardOn(addDays(x.date, -1)) && !hardOn(addDays(x.date, 1));
      });
      if (target) {
        out.push({
          id, type: 'move', from: day.date, to: target.date, session: s,
          spec: { ...noPlus(s.spec), min: Math.min(noPlus(s.spec).min || 60, target.avail), indoor: isRunFn(s.spec.fn) ? false : target.indoor },
          reason: 'Er is ruimte zonder twee zware dagen achter elkaar.',
        });
      } else {
        out.push({ id, type: 'drop', from: day.date, session: s, reason: 'Laat deze los, dan sta je fris aan de volgende.' });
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
// closed(datum): daar is al getraind, of je koos er zelf iets voor. Die dag blijft zoals hij is.
export function planSkip(days, date, today, closed = () => false, stay = false, calm = false) { // stay: kracht blijft op de dag die je zelf koos; calm: een rustige week, dan haal je geen minuten in
  const day = days.find((x) => x.date === date);
  const rideOf = (x) => x?.sessions.find((y) => y.slot === 'ride');
  const s = rideOf(day);
  if (!s || s.spec.fn === 'event' || date < today) return null;
  const isKey = (spec) => hardFn(spec.fn, spec.phase) || spec.fn === 'hiit' || isLongFn(spec.fn);
  const keyOn = (d) => { if (d === date) return false; const r = rideOf(days.find((x) => x.date === d)); return !!r && isKey(r.spec); };
  const min = s.spec.min || 60;
  const changes = { [date]: { ride: null } };
  const steps = [{ date, type: 'skip', spec: s.spec }];
  if (day.free) return { changes, steps: [...steps, { type: 'none', key: false }] }; // een extra rit haal je niet in
  // Tot zes dagen na de overgeslagen training, ook als dat in de volgende week valt.
  const future = days.filter((x) => x.date >= today && x.date !== date && x.date <= addDays(date, 6) && !closed(x.date));

  if (isKey(s.spec)) {
    const need = isLongFn(s.spec.fn) ? Math.min(min, 120) : 45;
    const room = future.filter((x) => {
      const cur = rideOf(x);
      if (cur && (isKey(cur.spec) || cur.spec.fn === 'event')) return false;
      return x.avail >= need && !keyOn(addDays(x.date, -1)) && !keyOn(addDays(x.date, 1));
    });
    // De lange rit naar de dag met de meeste tijd, kwaliteit naar de eerste vrije plek.
    // Kracht de dag ervoor past niet. Liefst een dag waar dat niet speelt; anders gaat de kracht mee naar de dag zelf.
    const gymOn = (d) => !stay && days.find((x) => x.date === d)?.sessions.find((y) => y.slot === 'gym' && y.spec.fn === 'gym');
    const clean = room.filter((x) => !gymOn(addDays(x.date, -1)));
    const from = clean.length ? clean : room.filter((x) => addDays(x.date, -1) >= today && !closed(addDays(x.date, -1)));
    const t = isLongFn(s.spec.fn) ? from.reduce((a, b) => (!a || b.avail > a.avail ? b : a), null) : from[0];
    if (t) {
      const eve = addDays(t.date, -1); const gym = gymOn(eve);
      if (gym) {
        changes[eve] = { ...changes[eve], gym: null, gymMoved: t.date };
        steps.push({ date: eve, type: 'gym', spec: gym.spec, to: t.date });
      }
      const nm = Math.min(min, t.avail);
      changes[t.date] = { ride: { ...s.spec, min: nm, indoor: isRunFn(s.spec.fn) ? false : t.indoor }, ...(gym && !gymOn(t.date) ? { gym: gym.spec } : {}) };
      steps.push({ date: t.date, type: 'move', spec: changes[t.date].ride, replaced: rideOf(t)?.spec || null, shorter: nm < min });
      return { changes, steps };
    }
  }

  let budget = calm ? 0 : Math.floor((min * 0.5) / 5) * 5;
  // Samen nooit meer dan de uren die je voor die week opgaf, ook als de lange rit al tijd van een andere dag leende.
  const spare = (x) => days.filter((y) => weekStart(y.date) === weekStart(x.date)).reduce((n, y) => n + (y.avail || 0) - (y.date in changes ? changes[y.date].ride?.min || 0 : rideOf(y)?.spec.min || 0), 0);
  const easy = future
    .map((x) => ({ x, r: rideOf(x) }))
    .filter(({ r }) => r && ['z2', 'long', 'run'].includes(r.spec.fn) && !hardFn(r.spec.fn, r.spec.phase))
    .sort((a, b) => (b.r.spec.min || 0) - (a.r.spec.min || 0));
  for (const { x, r } of easy) {
    if (budget < 10) break;
    const cur = r.spec.min || 60;
    // Een loop wordt hooguit 10 minuten langer, tot een uur.
    const room = r.spec.fn === 'run' ? Math.min(10, 60 - cur) : 30;
    const add = Math.floor(Math.min(room, budget, x.avail - cur, spare(x)) / 5) * 5;
    if (add < 10) continue;
    changes[x.date] = { ride: { ...r.spec, min: cur + add } };
    steps.push({ date: x.date, type: 'longer', spec: changes[x.date].ride, add });
    budget -= add;
  }
  if (steps.length === 1) steps.push({ type: 'none', key: isKey(s.spec) });
  return { changes, steps };
}

// ---------------------------------------------------------------- terugblik per week

// back: na een mindere tijd kom je met een gewone week vanzelf terug op niveau.
export function reviewWeek({ plannedLoad, doneLoad, rugs = [], rampRate = null, level = 1, label = 'rug', back = false, rest = false, other = false }) {
  const compliance = plannedLoad > 0 ? doneLoad / plannedLoad : null;
  const rugAvg = rugs.length ? rugs.reduce((a, b) => a + b, 0) / rugs.length : null;
  let f = 1;
  const reasons = [];
  if (rugAvg != null && rugAvg >= 5) { f = 0.85; reasons.push(`Je ${label} was die week vaak matig of slecht`); }
  if (compliance != null) {
    const pct = Math.round(compliance * 100);
    if (compliance < 0.6) { f = Math.min(f, 0.85); reasons.push(`Je deed ${pct}% van het plan`); }
    else if (compliance < 0.85) { f = Math.min(f, 0.95); reasons.push(`Je deed ${pct}% van het plan`); }
    else if (compliance > 1.1 && rest && !(back && level < 1)) reasons.push(`Je deed ${pct}% van het plan in een herstelweek, dus er komt nu niets bij`); // meer doen dan herstel is geen teken dat het zwaarder kan
    else if (compliance > 1.1 && other) reasons.push('Je deed genoeg, maar vooral andere sport dan gepland. Daarom komt er nu niets bij');
    else if (compliance > 1.1 && f === 1 && (rugAvg == null || rugAvg <= 3)) { f = 1.05; reasons.push(`Je deed ${pct}% van het plan${rugAvg == null ? '' : ` en je ${label} was rustig`}`); }
  }
  if (rampRate != null && rampRate > 7) { f = Math.min(f, 0.9); reasons.push(`Je fitheid steeg te snel (+${Math.round(rampRate)} per week)`); }
  if (!reasons.length) reasons.push('Volgens plan');
  const up = back && f === 1 && level < 1 && compliance >= 0.85;
  if (up) reasons.push('Je komt terug op je oude niveau');
  const newLevel = up ? Math.min(1, round2(level + 0.1)) : clamp(round2(level * f), 0.75, 1.15);
  return { compliance, rugAvg, factor: f, reasons, newLevel };
}

export { hardFn, daysBetween };


// Kun je op meer dagen dan je wilt trainen, dan kiest Bergop ze zo dat er rust tussen zit. De weekenddag met de meeste
// tijd blijft altijd, voor je lange training. Bij gelijke rust winnen de dagen met de meeste tijd.
export function pickDays(can, n, both = false) { // both: je wilt zaterdag én zondag trainen
  const on = can.map((m, i) => (m > 0 ? i : -1)).filter((i) => i >= 0); if (!n || n >= on.length) return on;
  const pool = on.some((i) => i > 4) ? on.filter((i) => i > 4) : on; const long = pool.reduce((a, b) => (can[b] >= can[a] ? b : a));
  const sets = (list, k) => (k ? list.flatMap((x, i) => sets(list.slice(i + 1), k - 1).map((y) => [x, ...y])) : [[]]);
  const score = (set) => { const gaps = set.map((d, i) => (set[(i + 1) % set.length] - d + 7) % 7 || 7).sort((a, b) => a - b); return [...gaps, set.reduce((a, d) => a + can[d], 0)]; };
  const better = (a, b) => { const i = a.findIndex((x, k) => x !== b[k]); return i >= 0 && a[i] > b[i]; };
  if (both && n > 1 && can[5] > 0 && can[6] > 0) return sets(on.filter((d) => d < 5), n - 2).map((x) => [...x, 5, 6]).reduce((a, b) => (better(score(b), score(a)) ? b : a));
  // Tot drie keer: één weekenddag, en de rest doordeweeks als je daar genoeg dagen hebt.
  const rest = on.filter((d) => d !== long); const mid = rest.filter((d) => d < 5);
  return sets(n < 4 && mid.length >= n - 1 ? mid : rest, n - 1).map((x) => [...x, long].sort((a, b) => a - b)).reduce((a, b) => (better(score(b), score(a)) ? b : a));
}
