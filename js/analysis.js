import { addDays } from './dates.js';
import { blockLine } from './check.js';
import { isHiddenAct } from './engine.js';
// Analyse van een gereden training: was hij te licht, goed of te zwaar?
// Werkt op hartslag (Vivoactive, borstband) en, als die er is, vermogen (trainer,
// powermeter). Puur rekenwerk, zodat het te testen is.

const pct = (x) => `${Math.round(x * 100)}%`;
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};

// Verwachte gemiddelde hartslag als deel van je drempelhartslag (LTHR), per soort.
// Bij intervallen telt de rust mee, dus het gemiddelde ligt lager dan in de blokken.
const EXPECT = { easy: [0, 0.82], run: [0, 0.85], long: [0, 0.85], quality: [0.8, 0.94], test: [0, 1.05] };

export const power = (a) => a.icu_weighted_avg_watts || a.icu_average_watts || a.average_watts || null;
export const efficiency = (a) => (power(a) && a.average_heartrate ? power(a) / a.average_heartrate : null);

// Wat voor rit of loop was het, alleen op hartslag? Zelfde grenzen als de trainingen in je plan (HR_BANDS in workouts.js);
// bij hardlopen ligt je hartslag iets hoger. Korte blokken zie je niet terug in je hartslag, dus sweet spot, drempel en
// VO2max heten hier samen Hard. Zonder hartslag of drempel: null, dan gokt Bergop niet.
export const EFFORTS = { herstel: ['Herstel', 1], duur: ['Rustig', 2], tempo: ['Vlot', 3], hard: ['Hard', 5] }; // naam, en de kleur in je trainingsprofiel
export function effortOf(a) {
  const hr = a.average_heartrate; const l = a.lthr || (a.athlete_max_hr ? a.athlete_max_hr * 0.9 : null);
  if (!hr || !l) return null;
  const run = /run/i.test(a.type || ''); const calm = run ? 0.86 : 0.835; const firm = 0.945; const avg = hr / l;
  // Hoelang je boven een grens zat. Je zones in intervals.icu liggen soms net anders: een zone die de grens kruist, telt naar rato mee.
  const tops = a.icu_hr_zones || []; const secs = a.icu_hr_zone_times || []; const all = secs.reduce((x, y) => x + (y || 0), 0);
  if (tops.length && secs.length && all >= 300) {
    const above = (lim) => secs.reduce((sum, sec, i) => {
      const lo = i ? tops[i - 1] : 0; const hi = tops[i] || Infinity; const c = lim * l;
      if (!sec || lo == null || hi <= c) return sum;
      return sum + (lo >= c || hi === Infinity ? sec : i ? (sec * (hi - c)) / (hi - lo) : 0);
    }, 0) / all;
    if (above(firm) >= 0.15) return 'hard';
    if (above(calm) >= 0.4) return 'tempo';
  } else {
    if (avg > firm) return 'hard';
    if (avg > calm) return 'tempo';
  }
  return avg <= (run ? 0.72 : 0.685) ? 'herstel' : 'duur';
}

// a: activiteit uit intervals.icu. planned: uitgewerkte geplande sessie of null.
// history: eerdere activiteiten van dezelfde soort (voor vermogen per hartslag).
// blocks: het oordeel over je lange blokken (judgeBlocks in check.js). Dat is preciezer dan de hele rit, en gaat dus voor.
export function analyzeRide(a, planned, history = [], { tired = false, blocks = null } = {}) {
  const kind = planned?.kind || 'easy';
  const hr = a.average_heartrate || null;
  const lthr = a.lthr || (a.athlete_max_hr ? a.athlete_max_hr * 0.9 : null);
  const np = power(a);
  const reasons = [];
  let score = 0; // positief: te licht, negatief: te zwaar

  const run = /run/i.test(a.type || '');
  if (!hr && !np) return { verdict: null, reasons: [`Geen hartslag of vermogen in deze ${run ? 'loop' : 'rit'}.`] };
  if (!planned) {
    // Een vrije rit (niet uit het plan) beoordelen we niet, we laten alleen zien wat er was.
    const load = a.icu_training_load ?? a.hr_load ?? null;
    const parts = [];
    if (hr) parts.push(`hartslag gemiddeld ${Math.round(hr)}${lthr ? ` (${pct(hr / lthr)} van je drempel)` : ''}`);
    if (load) parts.push(`belasting ${Math.round(load)}`);
    return { verdict: 'vrij', reasons: [`${run ? 'Vrije loop' : 'Vrije rit'}: ${parts.join(', ')}.`] };
  }

  if (hr && lthr && EXPECT[kind]) {
    const r = hr / lthr;
    const [lo, hi] = EXPECT[kind];
    if (r > hi + 0.03) {
      score -= 1;
      reasons.push(kind === 'run' || (kind === 'long' && run)
        ? `Hartslag gemiddeld ${Math.round(hr)}, dat is ${pct(r)} van je drempel. Te hard voor een rustige loop.`
        : kind === 'easy' || kind === 'long'
        ? `Hartslag gemiddeld ${Math.round(hr)}, dat is ${pct(r)} van je drempel. Te hard voor een rustige rit.`
        : `Hartslag gemiddeld ${Math.round(hr)}, ${pct(r)} van je drempel. Dat was zwaar.`);
    } else if (kind === 'quality' && r < lo - 0.03) {
      score += 1;
      reasons.push(`Hartslag bleef laag, ${pct(r)} van je drempel. Je kunt meer aan.`);
    } else if (kind === 'quality') {
      reasons.push(`Hartslag gemiddeld ${Math.round(hr)}, ${pct(r)} van je drempel. ${r >= 0.84 && r <= hi ? 'Precies waar hij moet zitten.' : 'Dicht bij wat de bedoeling was.'}`);
    } else {
      reasons.push(`Hartslag gemiddeld ${Math.round(hr)}, netjes rustig.`);
    }
  }

  const ef = efficiency(a);
  const prev = history.map(efficiency).filter(Boolean);
  if (blocks) {
    score += { moe: -1, fit: 1 }[blocks.q] || 0;
    reasons.push(blockLine(blocks));
  } else if (ef && prev.length >= 2) {
    const d = ef / median(prev) - 1;
    // Een lage hartslag bij veel watt past ook bij vermoeidheid: dan is het geen reden voor meer.
    if (d > 0.04 && (heavyFeel(a) || tired)) reasons.push(`${pct(d)} meer watt per hartslag, maar ${heavyFeel(a) ? 'het voelde zwaar' : 'je was nog niet goed hersteld'}. Je hart kan dan ook lager blijven doordat je moe bent.`);
    else if (d > 0.04) { score += 1; reasons.push(`${pct(d)} meer watt per hartslag dan de vorige keren. Je wordt fitter.`); }
    else if (d < -0.05) { score -= 1; reasons.push(`${pct(-d)} minder watt per hartslag dan de vorige keren. Moe, of te veel achter elkaar.`); }
  }

  if (['easy', 'run'].includes(kind) && a.icu_rpe >= 7) { score -= 1; reasons.push(`Het voelde zwaar voor een rustige ${run ? 'loop' : 'rit'}.`); }

  const load = a.icu_training_load ?? a.hr_load ?? null;
  if (planned?.load && load && load / planned.load > 1.3) {
    score -= 1;
    reasons.push('Zwaarder dan gepland.');
  }
  if (planned?.minutes && a.moving_time && a.moving_time / 60 < planned.minutes * 0.7) {
    reasons.push(`Korter dan gepland: ${Math.round(a.moving_time / 60)} van ${planned.minutes} minuten.`);
  }
  if (kind === 'long' && a.decoupling != null) {
    if (a.decoupling > 8) { score -= 1; reasons.push(`Je hartslag liep ${Math.round(a.decoupling)}% weg van je vermogen. Je duurvermogen mag nog groeien.`); }
    else if (a.decoupling < 5) reasons.push('Hartslag en vermogen bleven gelijk op. Sterk duurvermogen.');
  }

  // Bij rustige en lange ritten is "makkelijk" juist goed: alleen intervallen kunnen te licht zijn.
  const verdict = score <= -1 ? 'zwaar' : score >= 1 && kind === 'quality' ? 'licht' : 'goed';
  return { verdict, reasons, ef };
}

// Bijsturen per soort training: te licht maakt de volgende zwaarder, te zwaar lichter.
// Een niveau is een stap in de opbouw (bijvoorbeeld 2x10 naar 2x12 minuten).
const STEP = { licht: 0.5, goed: 0.2, zwaar: -1 };
export function nextAdj(adj = 0, verdict) {
  const step = STEP[verdict] ?? 0;
  return Math.max(-2, Math.min(2, Math.round((adj + step) * 10) / 10));
}

// Het oordeel over dezelfde training veranderde, omdat je blokken later binnenkwamen: oude stap eraf, nieuwe erbij.
export const swapAdj = (adj = 0, was, now) => Math.max(-2, Math.min(2, Math.round((adj - (STEP[was] ?? 0) + (STEP[now] ?? 0)) * 10) / 10));

export const VERDICT_TEXT = { licht: 'Makkelijk', goed: 'Goed', zwaar: 'Zwaarder', vrij: 'Eigen keuze' };

// ---------------------------------------------------------------- wat je lichaam aankan

// Hoe het voelde, uit intervals.icu: feel loopt van 1 (sterk) tot 5 (zwak), icu_rpe van 1 tot 10 hoe zwaar het was.
// Vaak leeg. Een hoge rpe zegt alleen iets bij een rustige training: intervallen horen zwaar te voelen.
const wasEasy = (a) => a.moving_time < 9000 && (power(a) && a.icu_ftp ? power(a) / a.icu_ftp <= 0.75 : !!(a.average_heartrate && a.lthr && a.average_heartrate / a.lthr <= 0.83));
export const heavyFeel = (a) => a.feel >= 4 || (a.icu_rpe >= 7 && wasEasy(a));
const actDate = (a) => (a.start_date_local || '').slice(0, 10);
const ago = (a, today) => Math.round((Date.parse(today) - Date.parse(actDate(a))) / 864e5);
const isSport = (a, run) => (run ? /run/i : /^(?!e(mountain)?bike).*(ride|cyclocross)/i).test(a.type || '');
const isHot = (a) => a.average_temp >= 28; // bij warmte klopt je hart sneller zonder dat je moe bent
// Werk per hartslag: watt, of bij lopen je snelheid.
const perBeat = (a, run) => (run ? (a.average_heartrate && a.average_speed ? a.average_speed / a.average_heartrate : null) : efficiency(a));
// Bij fietsen liever alleen de minuten in zone 2 (intervals.icu rekent die uit): die zijn het best te vergelijken.
const z2Beat = (a, run) => (!run && a.icu_power_hr_z2 > 0 && a.icu_power_hr_z2_mins >= 20 ? a.icu_power_hr_z2 : null);
// Alleen rustige, gelijkmatige trainingen zijn met elkaar te vergelijken.
const isEven = (a, run) => a.moving_time >= 2400 && !isHot(a) && !(a.icu_variability_index > 1.15)
  && !(!run && a.icu_ftp && power(a) / a.icu_ftp > 0.8) && !!perBeat(a, run);

// Rustige trainingen van de laatste twaalf weken, met hun werk per hartslag tegenover wat voor jou gewoon
// is: de middelste van je trainingen van dezelfde soort (binnen, buiten) van meer dan `base` dagen terug.
function beats(acts, today, run, base) {
  const list = acts.filter((a) => isSport(a, run) && ago(a, today) >= 0 && ago(a, today) < 84 && isEven(a, run))
    .sort((a, b) => (a.start_date_local < b.start_date_local ? 1 : -1));
  return list.filter((a) => ago(a, today) < base).map((a) => {
    const was = list.filter((b) => b.type === a.type && ago(b, today) >= base);
    // Altijd hetzelfde getal met elkaar vergelijken: zone 2 met zone 2, of anders de hele rit met de hele rit.
    for (const val of [z2Beat, perBeat]) {
      const now = val(a, run); const old = was.map((b) => val(b, run)).filter(Boolean);
      if (now && old.length >= 3) return { days: ago(a, today), d: now / median(old) - 1 };
    }
    return null;
  }).filter(Boolean);
}

// Klopt je hart de laatste drie rustige trainingen duidelijk harder voor hetzelfde werk? Geeft het deel (0,07 is
// 7%), of null. Duurt het langer dan vijf trainingen, dan is het je nieuwe gewoon (of een andere meter).
export function beatDrop(acts, today, run = false) {
  const b = beats(acts, today, run, 21); const low = b.findIndex((x) => x.d > -0.05);
  const n = low < 0 ? b.length : low;
  return n >= 3 && n <= 5 && b[0].days <= 4 ? -median(b.slice(0, n).map((x) => x.d)) : null;
}

// Een rustige rit zonder lange blokken: werkte je hart harder dan normaal voor dezelfde watts? 'moe', 'normaal' of null.
export function beatOn(a, acts) {
  const date = actDate(a);
  if (!isSport(a, false) || !isEven(a, false)) return null;
  const was = acts.filter((b) => isSport(b, false) && b.type === a.type && actDate(b) < date && ago(b, date) <= 84 && isEven(b, false));
  for (const val of [z2Beat, perBeat]) {
    const now = val(a, false); const old = was.map((b) => val(b, false)).filter(Boolean);
    if (now && old.length >= 3) return now / median(old) - 1 <= -0.05 ? 'moe' : 'normaal';
  }
  return null;
}

// De proef in de warming-up: welke hartslag hoort er bij rustig rijden op vaste watts? Uit je eigen rustige ritten van
// de laatste acht weken, binnen met binnen. max: 5% erboven. null = te weinig ritten om iets te zeggen.
export function warmTest(acts, today, ftp, indoor) {
  if (!ftp) return null;
  const list = acts.filter((a) => isSport(a, false) && /virtual/i.test(a.type) === !!indoor && ago(a, today) > 0 && ago(a, today) <= 56 && isEven(a, false));
  const pick = (val) => { const v = list.map(val).filter(Boolean); return v.length >= 3 ? median(v) : null; };
  const easy = (a) => (power(a) / ftp >= 0.55 && power(a) / ftp <= 0.78 ? perBeat(a, false) : null);
  const beat = pick((a) => z2Beat(a, false)) || pick(easy);
  if (!beat) return null;
  const watts = Math.round((ftp * 0.65) / 5) * 5; const hr = Math.round(watts / beat);
  return hr >= 85 && hr <= 170 ? { watts, hr, max: Math.round(hr * 1.05) } : null; // buiten die grenzen klopt er iets niet
}

// Kun je een blok met hardere intervallen aan? Nooit op één getal: eerst of je het volhield, dan of je
// lichaam het bijhoudt. Wat we niet weten, telt niet mee. De grenzen zijn vuistregels.
// pain: speelt er een blessure op; tired: je bent al een week minder goed hersteld (zie worn).
export const READY_WEEKS = 9;
export function readiness({ acts = [], today, run = false, pain = false, tired = false }) {
  const mine = acts.filter((a) => isSport(a, run) && ago(a, today) >= 0 && ago(a, today) < 84);
  const weeks = [...Array(12).keys()].filter((w) => mine.filter((a) => a.moving_time >= 1200 && Math.floor(ago(a, today) / 7) === w).length >= 2).length;
  const now = beats(acts, today, run, 28).map((x) => x.d);
  const long = mine.filter((a) => a.moving_time >= 5400 && a.decoupling != null && !isHot(a) && ago(a, today) < 56)
    .sort((a, b) => (a.start_date_local < b.start_date_local ? 1 : -1)).slice(0, 3).map((a) => a.decoupling);
  const felt = mine.filter((a) => (a.feel || (a.icu_rpe && wasEasy(a))) && ago(a, today) < 14);
  const heart = now.length >= 3; const drift = long.length >= 2;
  const why = pain ? 'blessure' : weeks < READY_WEEKS ? 'weken'
    : tired ? 'herstel' : felt.length >= 3 && felt.filter(heavyFeel).length > felt.length / 2 ? 'gevoel'
      : heart && median(now) < -0.05 ? 'hart' : drift && [...long].sort((a, b) => a - b)[Math.floor(long.length / 2)] > 8 ? 'lang' : null;
  return { ok: !why, why, weeks, body: heart || drift };
}

// Hoe opgeladen je wakker werd: de hoogste Body Battery van de dag (Garmin, via een eigen veld in intervals.icu).
// Alleen op dagen met slaapuren: zonder gemeten slaap droeg je je horloge 's nachts niet en zegt de waarde niets.
const battery = (w) => (w?.sleepSecs > 0 && w.BodyBatteryMax > 0 ? w.BodyBatteryMax : null);

// Je eigen bandbreedte, uit je nachten van de laatste zes weken. Eerst veertien nachten meten: tot die tijd alleen n,
// en vraagt de app hoe je sliep. Slecht is lager dan lo: je zwakste één op de vijf nachten, en minstens 10 punten onder
// je middelste nacht (wie heel gelijkmatig slaapt, heeft anders om een paar punten al een slechte nacht). Slaap je al
// lang slecht, dan zakt je band mee; daarom is lager dan 50 voor iedereen slecht. Goed is vanaf hi: je middelste nacht,
// maar nooit lager dan 60. Eén op de vijf, 50, 60 en 10 zijn een inschatting; Garmin geeft geen grenzen.
export function chargeBand(days, date) {
  const from = addDays(date, -42);
  const was = days.filter((w) => w.id >= from && w.id < date).map(battery).filter(Boolean).sort((x, y) => x - y);
  if (was.length < 14) return { n: was.length };
  const at = (was.length - 1) / 5; const i = Math.floor(at);
  const fifth = was[i] + (was[i + 1] - was[i]) * (at - i);
  const normal = median(was);
  const lo = Math.max(50, Math.min(Math.round(fifth), normal - 9));
  return { n: was.length, normal, lo, hi: Math.max(normal, 60) };
}

// lower: jouw eigen, ruimere grens (LIMITS in check.js).
export function charge(days, date, lower = 0) {
  const value = battery(days.find((w) => w.id === date));
  if (value == null) return null;
  const { lo, hi, normal } = chargeBand(days, date);
  return lo ? { value, normal, edge: lo - lower, low: value < lo - lower, good: value >= hi } : null;
}

// Ben je al een week minder goed hersteld dan je gewend bent? Dagen uit intervals.icu, met HRV, rusthartslag en
// slaap: het gemiddelde van zeven dagen, want één slechte nacht zegt weinig. Zonder HRV telt je rusthartslag.
// felt: wat je zelf over je nacht invulde, per datum. Dat telt als je horloge geen slaapscore geeft.
export function worn(days, today, felt = {}) {
  const part = (key, lo, hi, n) => { const v = days.filter((w) => w[key] && ago({ start_date_local: w.id }, today) >= lo && ago({ start_date_local: w.id }, today) < hi).map((w) => w[key]); return v.length >= n ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const [hrv, hrvWas, rhr, rhrWas, sleep] = [part('hrv', 0, 7, 4), part('hrv', 7, 35, 10), part('restingHR', 0, 7, 4), part('restingHR', 7, 35, 10), part('sleepSecs', 0, 7, 4)];
  if (sleep && sleep < 6 * 3600) return true;
  const score = part('sleepScore', 0, 7, 4);
  const bad = (i) => { const d = addDays(today, -i); return felt[d] ? felt[d] === 'slecht' : !!charge(days, d)?.low; };
  if (score ? score < 60 : [0, 1, 2, 3, 4, 5, 6].filter(bad).length >= 4) return true;
  return hrv && hrvWas ? hrv < hrvWas * 0.92 : !!(rhr && rhrWas && rhr - rhrWas >= 4);
}

// Herstel je minder goed dan je zelf gewend bent? Steeds je laatste zeven dagen tegenover je vier weken daarvoor, dus wie altijd
// kort slaapt krijgt hier niets. Drie dingen tellen: je hart (HRV, of anders je rusthartslag), je slaap, en hoe je trainingen
// gaan. Bij twee van de drie komt je herstelweek een week eerder. De grenzen zijn een inschatting.
// rest: maandagen van je herstelweken. Die tellen niet mee in je gewone waarde, anders lijkt een normale zware week al slecht.
export function lessRested(days, acts, today, run = false, rest = []) {
  const at = (w) => ago({ start_date_local: w.id }, today);
  const calm = (w) => rest.some((r) => w.id >= r && w.id < addDays(r, 7));
  const mean = (val, lo, hi, n) => { const v = days.filter((w) => at(w) >= lo && at(w) < hi && !(lo && calm(w))).map(val).filter((x) => x > 0); return v.length >= n ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const drop = (val) => { const now = mean(val, 0, 7, 4); const was = mean(val, 7, 35, 10); return now && was ? was - now : null; };
  const hrv = (w) => w.hrv; const less = drop(hrv);
  const heart = less != null ? less > mean(hrv, 7, 35, 10) * 0.08 : drop((w) => w.restingHR) <= -4;
  const sleep = drop((w) => w.sleepSecs) >= 2400 || drop((w) => w.sleepScore) >= 7 || drop((w) => battery(w)) >= 10;
  const felt = acts.filter((a) => isSport(a, run) && ago(a, today) >= 0 && ago(a, today) < 14 && (a.feel || (a.icu_rpe && wasEasy(a))));
  const work = !!beatDrop(acts, today, run) || (felt.length >= 3 && felt.filter(heavyFeel).length > felt.length / 2);
  return [heart && 'hart', sleep && 'slaap', work && 'training'].filter(Boolean);
}

// Bevestigt een rit van de laatste vier weken je FTP al? Dan was je minstens acht minuten voluit en komt de
// schatting uit op wat er staat. Kortere inspanningen schatten te hoog als je goed bent in korte stukken.
// Wijkt de schatting af, dan is de test juist nuttig. ftp: waar je nu mee traint.
export function ftpKnown(acts, today, ftp) {
  const est = acts.filter((a) => isSport(a, false) && ago(a, today) >= 0 && ago(a, today) <= 28 && a.icu_pm_ftp && a.icu_pm_ftp_secs >= 480)
    .sort((a, b) => b.icu_pm_ftp - a.icu_pm_ftp)[0];
  return !!(ftp && est && est.icu_pm_ftp >= ftp * 0.97 && est.icu_pm_ftp <= ftp * 1.05);
}

// Bleven je blokken aan het eind van de lange rit even sterk? list: de blokken uit intervals.icu, met vermogen en
// hartslag. Vergelijkt de eerste helft van de blokken na halverwege met de laatste. null = niet te zeggen.
export function lateBlocks(list = []) {
  const all = list.filter((x) => x.start_time != null && x.moving_time > 0);
  if (!all.length) return null;
  const end = Math.max(...all.map((x) => x.start_time + x.moving_time));
  const late = all.filter((x) => x.type === 'WORK' && x.average_watts > 0 && x.moving_time >= 90 && x.start_time > end * 0.4)
    .sort((a, b) => a.start_time - b.start_time);
  const most = Math.max(0, ...late.map((x) => x.moving_time));
  const same = late.filter((x) => x.moving_time >= most * 0.6); // alleen blokken van ongeveer dezelfde lengte
  if (same.length < 2) return null;
  const half = Math.floor(same.length / 2);
  const mean = (l, k) => { const v = l.map((x) => x[k]).filter(Boolean); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const [a, b] = [same.slice(0, half), same.slice(-half)];
  const watts = mean(b, 'average_watts') / mean(a, 'average_watts') - 1;
  const [h1, h2] = [mean(a, 'average_heartrate'), mean(b, 'average_heartrate')];
  const heart = h1 && h2 ? h2 / h1 - 1 : 0;
  if (watts <= -0.08) return `Je laatste blokken gingen ${pct(-watts)} minder hard dan de eerste. Rustiger beginnen en op tijd eten helpt.`;
  if (heart >= 0.08) return 'Je hield je vermogen vast, maar je hart moest er aan het eind harder voor werken. Dat went met elke lange rit.';
  return watts > -0.05 ? 'Je blokken aan het eind bleven even sterk, ook met vermoeide benen. Precies wat je op de dag zelf nodig hebt.' : null;
}

// Wat de coach aan je voortgang ziet: de laatste vier weken naast de acht (of vier) ervoor. Alleen uit wat gemeten is;
// wat er niet is, noemt hij niet. acts: activiteiten, well: metingen per dag, hours: minuten naar tekst.
export function progress({ acts = [], well = {}, t, lthr = null, runLthr = null, run = false, hours = String }) {
  const back = (n) => { const d = new Date(`${t}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  const day = (a) => (a.start_date_local || '').slice(0, 10); const isRun = (a) => /run/i.test(a.type || ''); const isRide = (a) => /ride|cyclocross/i.test(a.type || '') && !/^e(mountain)?bike/i.test(a.type || ''); // met een motor zegt een rit niets over wat je kunt
  const moves = acts.filter((a) => (isRun(a) || isRide(a)) && a.moving_time > 0 && day(a) <= t);
  const now = moves.filter((a) => day(a) > back(28)); const old = moves.filter((a) => day(a) <= back(28) && day(a) > back(84));
  const lines = []; const add = (way, name, text) => lines.push({ way, name, text });
  const fit = (from) => { for (let i = 0; i < 4; i++) { const v = well[back(from + i)]?.ctl; if (v != null) return Math.round(v); } return null; };
  const [b, a] = [fit(0), fit(28)];
  if (b != null && a != null && (a || b)) { // twee keer nul is geen fitheid op peil, maar nog geen training
    if (b - a >= 2) add('up', 'Fitheid', `In vier weken van ${a} naar ${b}. Je kunt meer aan dan een maand geleden.`);
    else if (a - b >= 2) add('down', 'Fitheid', `In vier weken van ${a} naar ${b}. Dat bouw je met trainen weer op.`);
    else add('flat', 'Fitheid', `Al vier weken op peil, rond ${b}.`);
  }
  // Ligt je vermoeidheid ver boven je fitheid, dan hoort dat erbij: anders lijkt het alleen maar goed te gaan.
  const tired = [0, 1, 2, 3].map((i) => well[back(i)]).find((x) => x?.ctl != null && x?.atl != null);
  if (tired && tired.atl - tired.ctl >= 25) add('rest', 'Herstel', 'Je hebt de laatste dagen veel gedaan. Van een paar rustige dagen word je nu sterker.');
  // Rustige trainingen van een half uur of langer: hoeveel vermogen (of snelheid) je per hartslag haalt.
  const middle = (l) => { const x = [...l].sort((p, q) => p - q); return x.length % 2 ? x[(x.length - 1) / 2] : (x[x.length / 2 - 1] + x[x.length / 2]) / 2; };
  for (const sport of run ? ['Run', 'Ride'] : ['Ride', 'Run']) {
    const top = sport === 'Run' ? runLthr || lthr : lthr; const title = sport === 'Run' ? 'Snelheid bij dezelfde hartslag' : 'Vermogen bij dezelfde hartslag';
    const per = (list) => list.filter((x) => (sport === 'Run' ? isRun(x) : isRide(x)) && x.moving_time >= 1800 && x.average_heartrate > 80 && (!top || x.average_heartrate < top * 0.92))
      .map((x) => (sport === 'Run' ? (x.distance || 0) / x.moving_time : power(x) || 0) / x.average_heartrate).filter((v) => v > 0);
    const [n, o] = [per(now), per(old)]; if (n.length < 3 || o.length < 3) continue;
    const pct = Math.round((middle(n) / middle(o) - 1) * 100);
    const beat = sport === 'Run' ? middle(now.filter((x) => isRun(x) && x.average_heartrate > 80).map((x) => x.average_heartrate)) : 0; const tempo = (v) => { const sec = Math.round(1000 / (v * beat)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }; // beide bij dezelfde hartslag, dus eerlijk te vergelijken
    if (pct >= 3) add('up', title, sport === 'Run' ? `Op rustige lopen ga je ${pct}% sneller dan in de weken ervoor: van ${tempo(middle(o))} naar ${tempo(middle(n))} per km.` : `Op rustige ritten trap je ${pct}% meer watt dan in de weken ervoor.`);
    else if (pct > -3) add('flat', title, sport === 'Run' ? 'Op rustige lopen ga je net zo snel als in de weken ervoor.' : 'Op rustige ritten trap je net zoveel watt als in de weken ervoor.');
    else add('down', title, `${sport === 'Run' ? 'Op rustige lopen ga je iets langzamer' : 'Op rustige ritten trap je iets minder watt'} dan in de weken ervoor. Slaap, warmte en vermoeidheid tellen daarin mee.`);
  }
  const best = (list, is) => Math.round(Math.max(0, ...list.filter(is).map((x) => x.moving_time)) / 60);
  for (const [is, w] of run ? [[isRun, 'loop'], [isRide, 'rit']] : [[isRide, 'rit'], [isRun, 'loop']]) {
    const [n, o] = [best(now, is), best(old, is)];
    if (o && n >= o + 10) add('up', `Langste ${w}`, `${hours(n)}, eerder was dat ${hours(o)}.`);
  }
  // Ritten via Strava zijn leeg, maar je ging wel: voor de regelmaat tellen ze mee, één per dag en niet naast een rit die wel binnenkwam.
  const seen = new Set(moves.map(day)); const blind = [...new Set(acts.filter((a) => isHiddenAct(a) && day(a) && day(a) <= t && !seen.has(day(a))).map(day))];
  const ext = blind.filter((d) => d > back(28)).length; const count = now.length + ext;
  const before = old.filter((x) => day(x) > back(56)).length + blind.filter((d) => d <= back(28) && d > back(56)).length;
  const did = [...now, ...old]; const [one, many] = ext || (did.some(isRun) && did.some(isRide)) ? ['rit of loop', 'ritten en lopen'] : did.some(isRun) ? ['loop', 'lopen'] : ['rit', 'ritten']; // alleen noemen wat je doet
  if (count) add(before && count > before ? 'up' : count <= before * 0.6 ? 'down' : 'flat', 'Regelmaat', `${count} ${count === 1 ? one : many} in vier weken${ext ? (ext === count ? ', via extern' : `, waarvan ${ext} via extern`) : ''}${before ? (before === count ? ', net zoveel als in de vier weken ervoor' : `, in de vier weken ervoor ${before}`) : ''}.`);
  const ups = lines.filter((x) => x.way === 'up').length; const downs = lines.filter((x) => x.way === 'down').length;
  const known = lines.some((x) => !['Regelmaat', 'Herstel'].includes(x.name) && !(x.name === 'Fitheid' && !a)) || before > 0; // vanaf nul is er nog niets om mee te vergelijken
  const lower = lines.some((x) => x.name === 'Fitheid' && x.way === 'down'); // daalt je fitheid, dan houd je hem niet vast
  const head = !known ? 'Je bent begonnen.' : lower && ups <= downs ? (lines.some((x) => x.name === 'Regelmaat' && x.way === 'up') ? 'Je pakt het weer op.' : 'Het ging even rustiger.') : ups > 1 && !downs ? 'Je gaat vooruit.' : ups > downs ? 'Er zit vooruitgang in.' : downs > ups ? 'Het ging even rustiger.' : 'Je houdt je conditie goed vast.';
  if (lines.some((x) => x.name === 'Regelmaat' && x.way === 'down') && /vooruit/.test(head)) return { head: 'Je bent sterker geworden. De laatste weken trainde je minder.', lines, known }; // half zo vaak op pad: dan geen gejuich
  const rest = lines.some((x) => x.name === 'Herstel') && ['Je gaat vooruit.', 'Er zit vooruitgang in.'].includes(head); // erg vermoeid: dan hoort dat in de kop
  return { head: rest ? `${head.slice(0, -1)}, en nu eerst herstellen.` : head, lines, known };
}
