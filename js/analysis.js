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

// a: activiteit uit intervals.icu. planned: uitgewerkte geplande sessie of null.
// history: eerdere activiteiten van dezelfde soort (voor vermogen per hartslag).
export function analyzeRide(a, planned, history = []) {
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
      reasons.push(`Hartslag gemiddeld ${Math.round(hr)}, ${pct(r)} van je drempel. Precies waar hij moet zitten.`);
    } else {
      reasons.push(`Hartslag gemiddeld ${Math.round(hr)}, netjes rustig.`);
    }
  }

  const ef = efficiency(a);
  const prev = history.map(efficiency).filter(Boolean);
  if (ef && prev.length >= 2) {
    const d = ef / median(prev) - 1;
    if (d > 0.04) { score += 1; reasons.push(`${pct(d)} meer watt per hartslag dan de vorige keren. Je wordt fitter.`); }
    else if (d < -0.05) { score -= 1; reasons.push(`${pct(-d)} minder watt per hartslag dan de vorige keren. Moe, of te veel achter elkaar.`); }
  }

  const load = a.icu_training_load ?? a.hr_load ?? null;
  if (planned?.load && load && load / planned.load > 1.3) {
    score -= 1;
    reasons.push(`Belasting ${Math.round(load)} tegen ${planned.load} gepland.`);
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
export function nextAdj(adj = 0, verdict) {
  const step = { licht: 0.5, goed: 0.2, zwaar: -1 }[verdict] ?? 0;
  return Math.max(-2, Math.min(2, Math.round((adj + step) * 10) / 10));
}

export const VERDICT_TEXT = { licht: 'Makkelijk', goed: 'Goed', zwaar: 'Stevig', vrij: 'Vrije rit' };
