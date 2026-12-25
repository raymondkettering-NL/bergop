// Klopt een waarschuwing? 's Ochtends vraagt de app naar de waarde zelf (slaap, rusthartslag). Na de rit zeggen je
// watts tegenover je hartslag of je echt moe was. Zo leert Bergop welke grens bij jou past.
import { addDays } from './dates.js';

// Welke meting zit er achter een reden uit assess() (engine.js)? 'zelf' is wat je zelf al zei.
export function signalOf(reason) {
  if (/^HRV/.test(reason)) return 'hrv';
  if (/^Rusthartslag/.test(reason)) return 'rust';
  if (/^Hartslag \d+% hoger/.test(reason)) return 'hart';
  if (/Body Battery/.test(reason)) return 'batterij';
  if (/^(Kort|Onrustig) geslapen/.test(reason)) return 'slaap';
  if (/^(Erg v|V)ermoeid/.test(reason)) return 'vorm';
  return 'zelf';
}

// Een dag: { l: 'groen' | 'oranje' | 'rood', s: [signalen], q?: { slaap: 'ja' | 'nee', oorzaak: 'alcohol' | 'warmte' | 'ziek' | 'geen' } }.
// Welke vragen horen bij deze dag? Je vorm rekent de app zelf uit: daar valt niets aan te vragen.
export const questions = (day) => [
  day?.s.some((x) => x === 'slaap' || x === 'batterij') ? 'slaap' : null,
  day?.s.some((x) => x === 'rust' || x === 'hrv') ? 'oorzaak' : null].filter(Boolean);

// Wat assess() te zien krijgt nadat je antwoordde: klopt je slaapmeting niet, dan telt hij vandaag niet mee.
export const corrected = (c, q = {}) => (q.slaap === 'nee' ? { ...c, sleepH: null, sleepScore: null, charge: null, sleepFelt: 'goed' } : c);
export const SICK = { level: 'stop', title: 'Ziek? Dan vandaag rust', reasons: ['Je voelt je ziek'] };

const KEEP = 180; // dagen
// Schrijft de dag van vandaag bij. Geeft true als er iets veranderde. Wat je antwoordde, blijft staan.
export function noteDay(days, date, verdict) {
  const s = verdict.level === 'groen' ? [] : [...new Set(verdict.reasons.map(signalOf))];
  const was = days[date];
  if (was && was.l === verdict.level && was.s.join() === s.join()) return false;
  days[date] = { ...was, l: verdict.level, s };
  for (const d of Object.keys(days)) if (d < addDays(date, -KEEP)) delete days[d];
  return true;
}

// Niet elke dag een opmerking. Eén lichte waarschuwing van een meting noemt de coach alleen als hij je training van
// vandaag zou veranderen (matters), en hooguit om de drie dagen. Wat je zelf zegt, en meerdere signalen tegelijk, altijd.
const REST = 3;
export function speaks(days, date, raw, matters) {
  if (raw.level === 'groen') return false;
  if (raw.level !== 'oranje' || raw.reasons.some((r) => signalOf(r) === 'zelf') || days[date]?.shown) return true;
  return matters && !Object.entries(days).some(([d, x]) => x.shown && d < date && d >= addDays(date, -REST));
}

// ---------------------------------------------------------------- eigen grenzen

// Wanneer is een waarde bij jou opvallend? Uit je eigen dagen van de laatste zes weken: verder van je middelste waarde dan
// op 9 van de 10 dagen. Schommelt je rusthartslag veel, dan is de grens dus ruimer. Tot 14 gemeten dagen, en als
// onder- en bovengrens, gelden vuistregels.
export function ownLimits(well, date, extra = {}) {
  const own = (key, low) => {
    const v = well.filter((w) => w[key] > 0 && w.id >= addDays(date, -42) && w.id < date).map((w) => w[key]).sort((x, y) => x - y);
    if (v.length < 14) return null;
    const p = low ? v[Math.floor((v.length - 1) * 0.1)] : v[Math.ceil((v.length - 1) * 0.9)];
    return low ? 1 - p / median(v) : p - median(v);
  };
  const fit = (x, std, lo, hi) => Math.min(hi, Math.max(lo, x ?? std));
  return {
    rust: Math.round(fit(own('restingHR'), 5, 4, 8)) + (extra.rust ? LIMITS.rust.add : 0),
    hrv: Math.round((fit(own('hrv', true), 0.15, 0.1, 0.25) + (extra.hrv ? LIMITS.hrv.add : 0)) * 100) / 100,
    batterij: extra.batterij ? LIMITS.batterij.add : 0,
  };
}
// Waarschuwt een meting bij jou toch te vroeg, dan komt er één kleine stap bij, alleen als jij het goedvindt.
export const LIMITS = {
  rust: { name: 'Je rusthartslag', add: 2, text: (v) => `vanaf ${v} slagen hoger dan normaal` },
  hrv: { name: 'Je HRV', add: 0.05, text: (v) => `vanaf ${Math.round(v * 100)}% onder je gemiddelde` },
  batterij: { name: 'Je Body Battery', add: 5, text: (v) => (v ? `${v} punten later dan je gewone grens` : 'vanaf je gewone grens') },
};
export const NEED = 8; // zoveel dagen voor er een voorstel komt

// Hoe vaak waarschuwde een meting te vroeg? Alleen dagen waarop hij als enige waarschuwde. rides: { datum: oordeel }.
export function proof(days, rides, key, since = '') {
  let n = 0; let early = 0;
  for (const [date, d] of Object.entries(days)) {
    if (date <= since || d.l === 'groen' || d.s.join() !== key) continue;
    if (key !== 'batterij' && d.q?.oorzaak && d.q.oorzaak !== 'geen') continue; // er was een andere oorzaak
    const no = key === 'batterij' && d.q?.slaap === 'nee';
    if (!no && !rides[date]) continue;
    n++; if (no || rides[date] !== 'moe') early++;
  }
  return { n, early };
}
// De meting waarvoor de coach een ruimere grens voorstelt, of null. asked: wanneer je daar eerder over besliste.
export function widen(days, rides, limits = {}, asked = {}) {
  for (const key of Object.keys(LIMITS)) {
    if (limits[key]) continue;
    const p = proof(days, rides, key, asked[key]);
    if (p.n >= NEED && p.early / p.n >= 0.6) return { key, ...p };
  }
  return null;
}

// ---------------------------------------------------------------- lange blokken: watts tegenover hartslag

const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const median = (l) => { const s = [...l].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// Uit de blokken van intervals.icu alleen de lange (vanaf 8 minuten), als [seconden, watt, hartslag].
export const longBlocks = (list = []) => list.filter((x) => x.type === 'WORK' && x.moving_time >= 480 && x.average_watts > 0 && x.average_heartrate > 0)
  .sort((a, b) => a.start_time - b.start_time).map((x) => [Math.round(x.moving_time), Math.round(x.average_watts), Math.round(x.average_heartrate)]);

// Beoordeelt de lange blokken van één rit. store: { id: { d: datum, in: binnen?, hot?, b: longBlocks } }.
// Vergelijkt met blokken van ongeveer dezelfde lengte en watts, uit minstens drie eerdere ritten van de laatste twaalf
// weken, binnen met binnen. heavy: het voelde zwaar, of je was al minder goed hersteld. null = niet te zeggen.
export function judgeBlocks(id, store, heavy = false) {
  const me = store[id];
  if (!me?.b.length || me.hot) return null;
  const old = Object.values(store).filter((x) => x.d < me.d && x.d >= addDays(me.d, -84) && !!x.in === !!me.in && !x.hot);
  const seen = [];
  for (const [secs, w, hr] of me.b) {
    const was = old.map((x) => x.b.filter(([s, v]) => Math.abs(v / w - 1) <= 0.07 && s / secs >= 0.6 && s / secs <= 1.67).map(([, v, p]) => v / p)).filter((l) => l.length).map(median);
    if (was.length >= 3) seen.push({ w, hr, d: w / hr / median(was) - 1 });
  }
  if (!seen.length) return null;
  const d = median(seen.map((x) => x.d)); const w = Math.round(mean(seen.map((x) => x.w))); const hr = Math.round(mean(seen.map((x) => x.hr)));
  const [a, z] = [me.b[0], me.b[me.b.length - 1]];
  const drop = me.b.length > 1 && z[0] / a[0] >= 0.6 && z[0] / a[0] <= 1.67 ? 1 - z[1] / a[1] : 0;
  // Zakten je watts weg terwijl je hart even hard bleef werken, of voelde het zwaar, dan was je moe. Stonden er lichtere
  // blokken aan het eind, dan zakt je hartslag mee en telt het niet.
  const fade = drop >= 0.1 && (heavy || (z[1] / z[2]) / (a[1] / a[2]) <= 0.95);
  const q = d <= -0.05 || fade || (d >= 0.04 && heavy) ? 'moe' : d >= 0.04 ? 'fit' : 'normaal';
  return { q, w, hr, norm: Math.round(hr * (1 + d)), drop: fade && d > -0.05 ? drop : 0 };
}
export function blockLine({ q, w, hr, norm, drop }) {
  const is = `Lange blokken: ${w} watt bij hartslag ${hr}.`;
  if (drop) return `${is} Je laatste blok ging ${Math.round(drop * 100)}% minder hard: je was vermoeid.`;
  if (q === 'moe') return hr > norm ? `${is} Normaal is dat ${norm}: je was vermoeid.` : `${is} Dat is lager dan je normale ${norm}, maar je was nog niet fris. Ook dat past bij vermoeid zijn.`;
  return q === 'fit' ? `${is} Normaal is dat ${norm}: je wordt fitter.` : `${is} Dat is normaal voor jou.`;
}
