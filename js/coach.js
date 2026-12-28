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
  const small = (verdict === 'goed' ? find(/fitter/) : verdict === 'licht' ? find(/bleef laag|fitter/) : find(/Te hard|Dat was zwaar|minder watt|vermoeid|Belasting|liep/)) || reasons[0] || '';
  if (verdict === 'goed') {
    const why = said(/fitter/) ? 'Je wordt fitter.'
      : kind === 'quality' ? pick(['Hier groei je van.', 'Zo hoort een zware training.'])
      : kind === 'long' ? pick(['Zo bouw je duurvermogen op.', 'Die uren neem je mee naar je doel.'])
      : said(/netjes rustig/) ? pick(['Rustig gebleven, precies de bedoeling.', 'Mooi rustig gehouden.']) : 'Weer een training erbij.';
    return { head: pick([`Lekker bezig geweest ${when}!`, `Goed gedaan ${when}!`, `Mooi gewerkt ${when}!`]), text: why, small };
  }
  if (verdict === 'licht') return { head: `Dat ging je makkelijk af ${when}!`, text: next ? `Je kunt meer aan: volgende keer maken we je ${next} zwaarder.` : 'Je kunt meer aan.', small };
  if (verdict === 'zwaar') {
    const hard = said(/Te hard|Dat was zwaar|Belasting/);
    return { head: hard ? pick([`Stevig gewerkt ${when}.`, `Flink doorgetrokken ${when}.`]) : `Je hebt doorgezet ${when}.`,
      text: next ? `Knap volgehouden. Volgende keer maken we je ${next} wat lichter.` : said(/Te hard/) ? 'De volgende mag rustiger, dan haal je er nog meer uit.' : hard ? 'Daar word je sterker van.' : 'Het ging niet vanzelf, zulke dagen horen erbij.', small };
  }
  return null;
}

// Een duur zoals je hem zegt.
export function roughly(min) {
  if (min < 25) return 'een kwartiertje';
  if (min < 38) return 'een halfuurtje';
  if (min < 43) return 'veertig minuten';
  if (min < 48) return 'drie kwartier';
  if (min < 58) return 'bijna een uur';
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
  if (/^Hartslag \d+% hoger/.test(r)) return 'Je hart werkt wat harder dan normaal voor hetzelfde werk';
  if (/^Kort geslapen/.test(r)) return 'Je sliep kort';
  if (/^Onrustig geslapen/.test(r)) return 'Je sliep onrustig';
  if (/^Slecht geslapen/.test(r)) return 'Je sliep slecht';
  if (/^Matig geslapen/.test(r)) return 'Je sliep niet zo goed';
  if (/^Erg vermoeid/.test(r)) return 'Je hebt de laatste tijd veel gedaan';
  if (/^Vermoeid/.test(r)) return 'Je hebt flink getraind de laatste dagen';
  const pain = r.match(/^(.+) (matig|slecht)$/);
  if (pain) return `Je ${pain[1].toLowerCase()} ${pain[2] === 'matig' ? 'is gevoelig' : 'doet pijn'}`;
  return r;
}

// De cijfers over je training bij Voortgang: zelfde getal, maar met wat je eraan hebt.
export const plainAna = (r) => r
  .replace('Moe, of te veel achter elkaar.', 'Waarschijnlijk was je wat moe. Goed herstellen helpt.')
  .replace(/Te hard voor een rustige (loop|rit)\./, 'Lekker doorgetrokken. Rustiger haal je er nog meer uit.')
  .replace('Je duurvermogen mag nog groeien.', 'Daar groei je met elke lange training in.')
  .replace('Dat was zwaar.', 'Stevig gewerkt.');

// Terugblik op een week. factor onder de 1: de coach maakt de volgende weken iets lichter.
// missed: geplande ritten of lopen die niet doorgingen. hours: gedane uren gedeeld door geplande uren.
export function plainWeek({ compliance, reasons = [] }, { missed = 0, hours = null, easy = false, none = false } = {}) {
  const c = compliance == null ? null : hours ?? compliance;
  if (reasons.some((r) => /matig of slecht/.test(r))) return 'Je lichaam vroeg om rust. We bouwen rustig weer op.';
  if (reasons.some((r) => /steeg te snel/.test(r))) return 'Je gaat hard vooruit. Even iets rustiger, dan houd je dat vast.';
  if (c == null) return 'Een week zonder plan.';
  if (c < 0.6) return 'Er kwam iets tussen, dat kan. We bouwen rustig weer op.';
  if (c > 1.1 && reasons.some((r) => /herstelweek/.test(r))) return 'Je deed meer dan gepland in je herstelweek. Houd je rustdagen nu echt vrij.';
  if (c > 1.1 && easy) return 'Dit was een rustige week en je deed meer dan gepland. Houd je rustdagen nu echt vrij.';
  if (c > 1.1) return 'Je deed meer dan gepland, knap. Neem ook je rustdagen.';
  if (none) return 'Je trainde anders dan gepland. Die uren tellen gewoon mee.';
  if (missed > 1 && c >= 0.85) return 'Je trainde anders dan gepland, maar wel genoeg uren. Die tellen gewoon mee.';
  if (compliance < 0.85) return missed > 2 ? 'Een deel is gelukt, en dat telt. Je zware trainingen worden iets lichter.' : 'Het meeste is gelukt. Je zware trainingen worden iets lichter.';
  if (missed || c < 0.9) return 'Het meeste is gelukt. Zo bouw je rustig verder.';
  return 'Sterke week, je deed wat er stond.';
}

// Hoe de coach je begroet. hour: 0-23.
export const greeting = (hour, name = '') => `${hour < 5 ? 'Hallo' : hour < 12 ? 'Goedemorgen' : hour < 18 ? 'Goedemiddag' : 'Goedenavond'}${name ? `, ${name}` : ''}`;

const TIMES = ['', '', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien'];
// Waar je trots op mag zijn, in één zin. Alleen dingen die uit je eigen trainingen blijken; niets te melden is een lege zin.
// week: { planned, done } van deze week tot en met vandaag en wat er nog komt. streak: weken op rij gehaald.
// climbs: hoe vaak je de hoogtemeters van je doel klom in de laatste twaalf weken. goal: korte naam van je doel.
// word: rit, loop of allebei, zodat er niet "alles" staat terwijl je kracht nog moet.
export function proudLine({ week, word = ['rit', 'ritten'], streak = 0, climbs = 0, goal = '', onTrack = false, pick }) {
  const left = week ? week.planned - week.done : 0;
  if (week && week.planned >= 2 && week.missed === 0) {
    if (left === 0) return `Alle ${word[1]} van deze week zijn binnen.`;
    if (left === 1 && week.done) return `Nog één ${word[0]} te gaan deze week.`;
  }
  const facts = [];
  if (streak >= 2) facts.push(`Al ${TIMES[streak] || streak} weken op rij je plan gehaald.`);
  if (climbs >= 2 && goal) facts.push(`In twaalf weken klom je al ${TIMES[Math.floor(climbs)] || Math.floor(climbs)} keer de hoogtemeters van ${goal}.`);
  if (onTrack) facts.push(flowLine(pick));
  return facts.length ? pick(facts) : '';
}

// De coach begint zelf over je tijd. kind: 'short' (je doel vraagt meer), 'more' (je traint al meer dan je
// schema) of 'less' (het lukt de laatste weken niet). Eén voorstel, en nee is een goed antwoord.
// span: '3 tot 4 uur'; extra: 'anderhalf uur'; day: 'zondag', leeg als er geen dag is waar tijd bij kan.
export function timeTalk({ kind, tight = false, goal, run, span, extra, day, free, does, phase }) {
  const verb = run ? 'loop' : 'fiets';
  if (kind === 'less') return { head: 'Zullen we het wat passender maken?', text: 'De laatste weken kwam er vaak iets tussen. Dat gebeurt iedereen. Met wat kortere trainingen lukt het vaker, en regelmaat brengt je het verst.' };
  if (kind === 'more') return { head: 'Je doet al meer dan je schema', text: `Je ${run ? 'loopt' : 'fietst'} nu ${does} per week en houdt dat goed vol. Je schema rekent met ${span}.${day ? ` Zal ik ${extra} erbij zetten op ${day}${free}?` : ''}` };
  return { head: tight ? 'Zo kom je nog verder' : phase === 'basis' ? `${goal}, een mooi groot doel` : day ? (run ? 'Heb je wat meer tijd om te lopen?' : 'Zullen we je lange rit langer maken?') : `${goal} komt dichterbij`,
    text: `Met de tijd die je nu invult, ${verb} je straks ${span} per week. Daar word je sterker van. ${day ? `Met ${extra} extra op ${day}${free} ${run ? 'bouw je meer kilometers op' : 'worden veel van je lange ritten langer'} en sta je met meer vertrouwen aan de start. Lukt dat?` : `Heb je een keer meer tijd, maak dan je lange ${run ? 'loop' : 'rit'} langer. Daar heb je op de dag zelf het meest aan.`}` };
}

// Gisteren stond er iets, maar het is er niet van gekomen.
// said: je zei zelf al dat het niet lukte, dan is het geen vraag meer.
export const missedLine = (rest, pick, said = false) => ({
  head: said ? 'Gisteren lukte het niet.' : 'Gisteren niet gelukt?',
  text: rest ? 'Geeft niks. Rust vandaag lekker uit, dan gaan we daarna weer verder.' : pick(['Geeft niks, vandaag pakken we het weer op.', 'Kan gebeuren. Eén training maakt je seizoen niet.']),
});

// Geen rit of loop vandaag, wel kracht of matoefeningen: dat is geen rustdag.
export const restLine = ({ gym, run, pick }) => (gym
  ? pick([`Vandaag geen ${run ? 'loop' : 'rit'}, wel kracht. Daar heb je straks ${run ? 'in de laatste kilometers' : 'bergop'} plezier van.`, `Krachtdag. Je benen en je romp zijn aan de beurt.`])
  : pick([`Vandaag geen ${run ? 'loop' : 'rit'}, alleen even de mat op voor buik, rug en billen.`, 'Vandaag even op de mat, meer hoeft er niet.']));

export const flowLine = (pick) => pick(['Keep the flow, je ligt op schema.', 'Je ligt op schema. Zo doorgaan.', 'Je zit er lekker in. Zo doorgaan.', 'Mooi ritme, je ligt op schema.']);

// days: de laatste zeven dagen met { planned, done, skipped }. Op schema: minstens twee ritten gepland, allemaal gedaan.
export const onSchedule = (days) => {
  const p = days.filter((d) => d.planned);
  return p.length >= 2 && p.every((d) => d.done) && !days.some((d) => d.skipped);
};

// Minder doen hoort bij het plan. pain: het woord voor je blessure als die nu pijn doet.
export function easeLine(level, pain, pick) {
  if (pain) return level === 'oranje' ? `Je ${pain} is gevoelig. Doe het vandaag liever rustig aan.` : `Je ${pain} gaat vandaag voor. Neem de rust die nodig is.`;
  return level === 'oranje'
    ? pick(['Je plan blijft staan. Voelt het vandaag zwaar, dan mag het rustiger.', 'Begin rustig en voel hoe het gaat. Minder mag ook, herstellen hoort bij trainen.'])
    : pick(['Doe het vandaag rustig aan. Dat helpt je nu het meest.', 'Doe het vandaag rustig aan. Daar word je nu het meest beter van.']);
}

// Goed hersteld? Zeg het in woorden, de cijfers staan eronder.
export const freshLine = (hrvOk, sleepOk) => (hrvOk && sleepOk ? 'Goed geslapen en goed hersteld. ' : hrvOk ? 'Je bent goed hersteld. ' : sleepOk ? 'Goed geslapen. ' : '');

// Je laatste training viel zwaar uit: wat betekent dat voor vandaag? kind: de training van vandaag, leeg bij rust.
// eased: de coach vraagt al om rust, dan hoeft het hier niet nog een keer.
export function afterHeavy({ kind, eased = false }) {
  if (eased) return '';
  if (!kind) return 'Vandaag hoef je niet op pad, dat komt goed uit.';
  if (kind === 'quality' || kind === 'test') return 'Vandaag staat er weer iets zwaars: begin beheerst en kijk hoe het voelt.';
  if (kind === 'long' || kind === 'event') return 'Begin vandaag extra rustig.';
  return 'Vandaag blijft rustig, dat past.';
}

// De slaapscore van je horloge in een woord, met de indeling die Garmin gebruikt.
export const scoreWord = (n) => (n >= 90 ? 'uitstekend' : n >= 80 ? 'goed' : n >= 60 ? 'redelijk' : 'slecht');
// Mag de coach "Goed geslapen" zeggen? Alleen als je score of jijzelf dat zegt: lang slapen is niet altijd goed slapen.
export const sleptWell = ({ hours = null, score = null, felt = null }) => (hours == null || hours >= 6) && (score != null ? score >= 80 : felt === 'goed');

// Het verschil met gisteren in woorden. minutes: slaap, in minuten. Een van de twee onbekend: niets zeggen.
export function versus(now, prev, { minutes = false } = {}) {
  if (now == null || prev == null) return '';
  const d = Math.round(now) - Math.round(prev); const n = Math.abs(d);
  if (!d) return 'gelijk aan gisteren';
  if (!minutes) return `${n} ${d > 0 ? 'hoger' : 'lager'} dan gisteren`;
  const len = n < 60 ? `${n} min` : `${Math.floor(n / 60)}u${String(n % 60).padStart(2, '0')}`;
  return `${len} ${d > 0 ? 'langer' : 'korter'} dan gisteren`;
}

// Wat je watt per kilo zegt over je doel, na een FTP-test. Eerst wat kan. Nooit een advies om af te vallen.
export function wkgAdvice({ wkg, land, goal, km, shorter = null, long = false, tight = false, best = '', help = '' }) {
  const now = `Je rijdt nu ${wkg.toFixed(1).replace('.', ',')} watt per kilo.`;
  const climb = wkg < 2.2 ? 'Met een licht verzet blijf je bergop soepel trappen, ook als het steil wordt.'
    : wkg < 3.2 ? 'Daar kom je goed mee omhoog. Begin elke klim rustiger dan je denkt te kunnen, dan houd je over voor de laatste.'
      : 'Daarmee klim je vlot. De meeste winst zit nu in je lange ritten en in goed eten onderweg.';
  const first = land === 'vlak' ? `${now} Op het vlakke telt vooral wat je lang volhoudt, en dat bouw je op met je lange ritten.` : `${now} ${climb}`;
  if (shorter) return [first, tight ? `Je lange rit groeit tot ${best}. Daar past ${shorter} km mooi bij. Wil je ${km} km blijven rijden, dan kan dat ook.${help ? ` ${help}` : ''}`
    : `${goal} wordt met ${km} km een heel lange dag. ${shorter} km past nu mooi bij je, en je kunt later nog wisselen.`];
  if (tight) return [first, `Je lange rit groeit tot ${best}.${help ? ` ${help}` : ''}`];
  if (long) return [first, `${goal} wordt een lange dag. Houd je stops kort en kijk hoe laat je uiterlijk binnen mag zijn.`];
  return [first, `Je lange ritten liggen op koers voor ${goal}.`];
}
