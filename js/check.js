// Klopte de coach? Bewaart per dag wat de coach 's ochtends zei en of je dat zelf ook voelde, en telt dat op.
// Bergop past zijn grenzen hier niet mee aan: het laat alleen zien of ze bij je passen.
import { addDays } from './dates.js';

// Welk signaal zit er achter een reden uit assess() (engine.js)? 'zelf' is wat je zelf al zei: daar valt niets aan
// te controleren.
export function signalOf(reason) {
  if (/^HRV/.test(reason)) return 'hrv';
  if (/^Rusthartslag/.test(reason)) return 'rust';
  if (/^Hartslag \d+% hoger/.test(reason)) return 'hart';
  if (/Body Battery/.test(reason)) return 'batterij';
  if (/^(Kort|Onrustig) geslapen/.test(reason)) return 'slaap';
  if (/^(Erg v|V)ermoeid/.test(reason)) return 'vorm';
  return 'zelf';
}
export const SIGNAL = { hrv: 'Je HRV', rust: 'Je rusthartslag', hart: 'Je hartslag onder het trainen', slaap: 'Je slaap', batterij: 'Je Body Battery', vorm: 'Je vorm' };

// Een dag: { l: 'groen' | 'oranje' | 'rood', s: [signalen], a?: 'moe' | 'goed', f?: 'ja' | 'nee' (advies gevolgd) }.
const measured = (d) => (d?.s || []).filter((x) => x !== 'zelf');
// Alleen vragen als een meting waarschuwt, niet als je zelf al zei dat het niet goed gaat.
export const asks = (day) => !!day && day.l !== 'groen' && measured(day).length > 0;

const KEEP = 180; // dagen
// Schrijft de dag van vandaag bij. Geeft true als er iets veranderde. Wat je antwoordde, blijft staan.
export function noteDay(days, date, verdict) {
  const s = verdict.level === 'groen' ? [] : [...new Set(verdict.reasons.map(signalOf))];
  const was = days[date];
  if (was && (was.fix || (was.l === verdict.level && was.s.join() === s.join()))) return false;
  days[date] = { ...was, l: verdict.level, s };
  for (const d of Object.keys(days)) if (d < addDays(date, -KEEP)) delete days[d];
  return true;
}

export const NEED = 8; // zoveel antwoorden voor er een uitkomst staat
const EACH = 4; // en zoveel per signaal

// days: zie boven. analyses: de beoordeelde trainingen, met { date, fam, verdict }.
export function tally(days, analyses = []) {
  const all = Object.entries(days);
  const said = all.filter(([, d]) => asks(d) && d.a);
  const by = {};
  for (const [, d] of said) for (const x of measured(d)) { by[x] ||= { n: 0, yes: 0 }; by[x].n++; if (d.a === 'moe') by[x].yes++; }
  const heavy = (pick) => {
    const set = new Set(all.filter(([, d]) => pick(d)).map(([date]) => date));
    const list = analyses.filter((a) => set.has(a.date) && a.verdict && a.verdict !== 'vrij');
    return { n: list.length, heavy: list.filter((a) => a.verdict === 'zwaar').length };
  };
  return { n: said.length, yes: said.filter(([, d]) => d.a === 'moe').length, by, green: heavy((d) => d.l === 'groen'), kept: heavy((d) => asks(d) && d.f === 'nee') };
}

// Dezelfde uitkomst in gewone zinnen.
export function checkLines(c) {
  if (c.n < NEED) return null;
  const out = [`Bij ${c.yes} van de ${c.n} waarschuwingen was je ook echt moe.`];
  for (const [k, x] of Object.entries(c.by)) {
    if (x.n < EACH) continue;
    if (x.yes / x.n >= 0.7) out.push(`${SIGNAL[k]} klopte meestal (${x.yes} van de ${x.n}).`);
    else if (x.yes / x.n <= 0.4) out.push(`${SIGNAL[k]} waarschuwde vaak te vroeg (${x.yes} van de ${x.n} klopte).`);
  }
  if (c.green.n >= NEED) out.push(`Op dagen zonder waarschuwing viel je training ${c.green.heavy} van de ${c.green.n} keer zwaarder uit dan bedoeld.`);
  if (c.kept.n >= 3) out.push(`Je hield ${c.kept.n} keer toch het plan aan. ${c.kept.heavy ? `Dat viel ${c.kept.heavy} keer zwaar uit.` : 'Dat viel nooit zwaar uit.'}`);
  return out;
}
