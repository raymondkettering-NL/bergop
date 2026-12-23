// De stem van de coach op Vandaag. Regels:
// - Positief en aansporend, in gewone woorden. Geen schijnprecisie: "ruim een uur", niet "1u05".
//   De precieze cijfers staan in de training zelf, op de tochtkaart en bij Voortgang.
// - Een compliment moet kloppen. "Op schema" alleen als je geplande ritten echt gedaan zijn.
// - Hooguit één uitroepteken per scherm: alleen in de terugblik, nooit in de grote zin.
// - Bij pijn geen peptalk, maar rustig en duidelijk.
// pick kiest per dag een zin uit een lijst, zodat je niet elke dag hetzelfde leest.

// Terugblik op je laatste training. when: 'gisteren' of 'zaterdag'. kind: quality, long of easy.
export function lookBack({ when, kind, verdict, reasons = [], next = '', pick }) {
  const find = (re) => reasons.find((r) => re.test(r));
  const said = (re) => !!find(re);
  // Het cijfer eronder hoort bij wat de zin zegt, anders spreken ze elkaar tegen.
  const small = (verdict === 'goed' ? find(/fitter/) : verdict === 'licht' ? find(/bleef laag|fitter/) : find(/Te hard|Dat was zwaar|minder watt|Belasting|liep/)) || reasons[0] || '';
  if (verdict === 'goed') {
    const why = said(/fitter/) ? 'Je wordt fitter.'
      : kind === 'quality' ? pick(['Hier groei je van.', 'Zo hoort een zware training.'])
      : kind === 'long' ? pick(['Zo bouw je duurvermogen.', 'Die uren neem je mee naar je doel.'])
      : said(/netjes rustig/) ? pick(['Rustig gebleven, precies de bedoeling.', 'Rustig is ook goed getraind.']) : 'Weer een stap verder.';
    return { head: pick([`Lekker bezig geweest ${when}!`, `Goed gedaan ${when}!`, `Mooi gewerkt ${when}!`]), text: why, small };
  }
  if (verdict === 'licht') return { head: `Dat ging je makkelijk af ${when}!`, text: next ? `Je kunt meer aan: de volgende ${next} wordt zwaarder.` : 'Je kunt meer aan.', small };
  if (verdict === 'zwaar') {
    const hard = said(/Te hard|Dat was zwaar|Belasting/);
    return { head: hard ? `Stevig gewerkt ${when}.` : `Dat kostte wat meer moeite ${when}.`,
      text: next ? `Knap volgehouden. De volgende ${next} maken we lichter.` : said(/Te hard/) ? 'De volgende mag rustiger, dan heb je er meer aan.' : hard ? 'Neem de tijd om te herstellen.' : 'Dat hoort erbij. Goed slapen en eten helpt nu het meest.', small };
  }
  return null;
}

// Een duur zoals je hem zegt.
export function roughly(min) {
  if (min < 25) return 'een kwartiertje';
  if (min < 38) return 'een halfuurtje';
  if (min < 53) return 'drie kwartier';
  if (min < 68) return 'een uur';
  if (min < 83) return 'ruim een uur';
  if (min < 98) return 'anderhalf uur';
  if (min < 113) return 'ruim anderhalf uur';
  const half = Math.round(min / 30); const n = Math.floor(half / 2);
  return half % 2 ? `zo'n ${n},5 uur` : `zo'n ${n} uur`;
}

// Waarom de coach gas terugneemt, zonder percentages. De tekst van de regels zelf (engine.js) blijft in het logboek.
export function plainReason(r) {
  if (/^HRV/.test(r)) return 'Je lichaam is nog aan het herstellen';
  if (/^Rusthartslag/.test(r)) return 'Je hart klopte vannacht wat sneller dan normaal';
  if (/^Kort geslapen/.test(r)) return 'Je sliep wat kort';
  if (/^Erg vermoeid/.test(r)) return 'Je hebt de laatste tijd veel gedaan';
  if (/^Vermoeid/.test(r)) return 'Je hebt flink getraind de laatste dagen';
  const pain = r.match(/^(.+) (matig|slecht)$/);
  if (pain) return `Je ${pain[1].toLowerCase()} ${pain[2] === 'matig' ? 'is gevoelig' : 'doet pijn'}`;
  return r;
}

// Gisteren stond er iets, maar het is er niet van gekomen.
export const missedLine = (rest, pick) => ({
  head: 'Gisteren niet gelukt?',
  text: rest ? 'Geeft niks. Rust vandaag lekker uit, dan gaan we daarna weer verder.' : pick(['Geeft niks, vandaag pakken we het weer op.', 'Kan gebeuren. Eén training maakt je seizoen niet.']),
});

// Geen rit of loop vandaag, wel kracht of matoefeningen: dat is geen rustdag.
export const restLine = ({ gym, run, pick }) => (gym
  ? pick([`Vandaag geen ${run ? 'loop' : 'rit'}, wel kracht. Sterke benen en een sterke romp helpen je straks.`, 'Krachtdag. Je benen krijgen iets anders, je conditie rust uit.'])
  : pick([`Vandaag geen ${run ? 'loop' : 'rit'}, alleen even de mat op voor buik, rug en billen.`, 'Een kwartier op de mat, meer hoeft er vandaag niet.']));

export const flowLine = (pick) => pick(['Keep the flow, je ligt op schema.', 'Je ligt op schema. Zo doorgaan.', 'Alles gedaan, je zit er lekker in.', 'Mooi ritme, je ligt op schema.']);

// days: de laatste zeven dagen met { planned, done, skipped }. Op schema: minstens twee ritten gepland, allemaal gedaan.
export const onSchedule = (days) => {
  const p = days.filter((d) => d.planned);
  return p.length >= 2 && p.every((d) => d.done) && !days.some((d) => d.skipped);
};

// Minder doen hoort bij het plan. pain: het woord voor je blessure als die nu pijn doet.
export function easeLine(level, pain, pick) {
  if (pain) return level === 'oranje' ? `Je ${pain} vraagt vandaag om rust, dus we doen het kalm aan.` : `Eerst je ${pain}. Rust nu scheelt weken later.`;
  return level === 'oranje'
    ? pick(['Je mag vandaag minderen. Je lichaam is nog aan het herstellen, en daar word je sterker van.', 'Vandaag mag het rustiger. Goed herstellen is ook trainen.', 'Doe het vandaag maar wat rustiger. Morgen heb je daar plezier van.'])
    : pick(['Vandaag is herstel je training. Zo kom je sterker terug.', 'Neem vandaag je rust. Die heb je verdiend.']);
}

// Goed hersteld? Zeg het in woorden, de cijfers staan eronder.
export const freshLine = (hrvOk, sleepOk) => (hrvOk && sleepOk ? 'Goed geslapen en goed hersteld. ' : hrvOk ? 'Je bent goed hersteld. ' : sleepOk ? 'Goed geslapen. ' : '');

// Je laatste training viel zwaar uit: wat betekent dat voor vandaag? kind: de training van vandaag, leeg bij rust.
// eased: de coach vraagt al om rust, dan hoeft het hier niet nog een keer.
export function afterHeavy({ kind, eased = false }) {
  if (eased) return '';
  if (!kind) return 'Vandaag is een rustdag, dat komt goed uit.';
  if (kind === 'quality' || kind === 'test') return 'Vandaag staat er weer iets zwaars: begin beheerst en voel hoe het gaat.';
  if (kind === 'long' || kind === 'event') return 'Begin vandaag extra rustig.';
  return 'Vandaag blijft rustig, dat past.';
}
