// Welke versie je ziet, en of het een bewaarde (oude) kopie is.
// Ophogen: hier én in sw.js (VERSION); een test bewaakt dat ze gelijk zijn.
export const VERSION = '125';

// Vergelijkt met wat er nu op de site staat. sw.js gaat nooit via de bewaarde kopie (zie daar).
// 'ok' = de nieuwste, 'nieuw' = er staat een nieuwere, 'kopie' = de site is niet bereikbaar.
export async function checkVersion(fetchFn = fetch) {
  try {
    const res = await fetchFn('sw.js', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    const live = res.ok ? (await res.text()).match(/kbm-(\d+)/)?.[1] : null;
    if (!live) return 'kopie';
    return live === VERSION ? 'ok' : 'nieuw';
  } catch {
    return 'kopie';
  }
}

// Onderaan de app en de landingspagina.
export const versionLabel = (state = 'ok') => `Versie ${VERSION}${state === 'ok' ? '' : ' (lokale kopie)'}`;

export const VERSION_NOTE = {
  nieuw: 'Er is een nieuwere versie van Bergop. ',
  klaar: 'De nieuwe versie is binnen, maar je telefoon toont de oude nog. Sluit Bergop helemaal en open hem opnieuw.',
  kopie: `Je ziet een bewaarde kopie van Bergop (versie ${VERSION}), want de site is nu niet bereikbaar. Er kan een nieuwere versie zijn. Ververs als je weer verbinding hebt.`,
};

// Wat er nieuw is: één keer na een grote verandering, in hooguit drie punten. Kleine verbeteringen komen er stil in.
// Iets nieuws melden: zet een regel boven in LOG, met de versie en hooguit drie punten. Iedereen ziet alleen wat hij nog niet zag.
export const NEWS = 112;
// other = je traint met een andere app; linked = er zijn metingen; rouvy = je kunt ritten ruilen; run = je doel is een loop.
function points101({ other = false, linked = true, rouvy = false, run = false }) {
  const words = linked ? 'Slaap, herstel en vorm in één woord' : null;
  if (other) {
    return [
      words && [words, 'Tik erop voor uitleg. Sliep je slecht of heb je een blessure, dan geeft de coach advies.'],
      ['Je doelen bij elkaar', 'Tik op het aantal dagen bovenaan.'],
    ].filter(Boolean);
  }
  // Alles wat achter "Vandaag anders" kan staan (changes in app.js); welke knoppen je ziet, hangt van je training af.
  const all = ['korter of langer', ...(run ? ['fietsen in plaats van lopen'] : ['rustig of juist HIIT', 'hardlopen']), rouvy && 'ruilen voor een ROUVY-rit', 'een drukke dag of een blessure'].filter(Boolean);
  return [
    ['Je training zit in de berg', 'Het vak van deze week klapt open tot je training van vandaag.'],
    [words || 'Advies als het even niet lukt', 'Sliep je slecht of heb je een blessure, dan geeft de coach advies. Jij kiest: je plan houden, het rustiger doen of overslaan.'],
    ['Iets anders vandaag?', `Tik op "Vandaag anders" en kies: ${all.join(', ')}. Je ziet wat bij je training past.`],
  ];
}
// hurt = je hebt een blessure aanstaan; alleen dan is de schakelaar er.
function points107({ other = false, hurt = false }) {
  return [
    hurt && ['Blessure over? Zet hem uit', 'Met de schakelaar op Vandaag. Gaat het vijf dagen goed, dan vraagt Bergop er zelf naar.'],
    !other && ['Alles wat je doet telt mee', 'Reed of liep je iets buiten je schema? Dan staat het in het groen boven de berg, met erbij hoe zwaar het was.'],
    !other && ['Vrij met feestdagen', 'Je schema houdt ze vrij als je dat wilt, en je hoeft niets in te halen. Kies het bij Instellen, onder Feestdagen.'],
  ].filter(Boolean);
}
// Alleen voor een fietsdoel: lopen groeide al mee vanaf je eigen begin.
function points108({ other = false, run = false }) {
  return other || run ? [] : [['Je lange rit stap voor stap langer', 'Hij begint bij wat je nu kunt, binnen de uren die je opgaf. Bij Plan kies je tussen deze opbouw en de vaste.']];
}
// Gaat over het schema van Bergop, dus niet voor wie met een andere app traint. gym = er staat kracht in je schema.
function points109({ other = false, run = false, gym = false, advice = true }) {
  return other ? [] : [
    ['Kies je eigen dagen', 'Tik aan wanneer je kunt en hoeveel tijd je hebt. Bergop maakt er je week van. Je vindt het bij Instellen, onder Week en tijd.'],
    ['Kies hoe vaak je traint', 'Kun je doordeweeks vijf dagen, maar wil je er twee? Bergop kiest dagen met rust ertussen, en je weekend komt erbij.'],
    gym && [`Fris aan je lange ${run ? 'loop' : 'rit'}`, 'Staat er kracht op de dag ervoor, dan verplaats je die met één tik.'],
    advice && ['Advies over je doel', 'Na 2 tot 3 weken krijg je advies over hoe je je doel het beste haalt.'],
  ].filter(Boolean);
}
// 'Toch trainen' is er niet voor wie met een andere app traint.
const points110 = ({ other = false }) => (other ? [] : [['Toch trainen op een rustdag', 'Je kiest zelf: fietsen, lopen of naar de gym.'], ['Je weekend is één keuze', 'Zaterdag of zondag, of beide dagen. Komt de andere dag beter uit, dan wissel je in Week met één tik.'], ['Drukke week, eigen dagen', 'Kies zelf op welke dagen je dan traint, bijvoorbeeld vaker en korter. Je vindt het bij Instellen, onder Week en tijd.']]);
const points111 = ({ other = false }) => (other ? [] : [['Kies je vrije feestdagen', 'Per dag kies je of je vrij bent of gewoon traint. Je vindt het bij Instellen, onder Feestdagen.'], ['Je week aanpassen', 'Na 12 uur komt er vandaag niets zomaar bij. Op zondag kies je of je aangepaste week morgen al begint.']]);
const points112 = ({ other = false }) => (other ? [] : [['Je ziet wanneer je wijziging ingaat', 'Gaat een wijziging in je week pas later in, dan zie je vanaf wanneer. Met één tik gaat het eerder in.'], ['De coach over je voortgang', 'Op Voortgang zie je eerst of je vooruitgaat, en waar de coach dat aan ziet.']]);
// Kleine verbeteringen: wel in de lijst, geen eigen venster (NEWS blijft 112).
const points113 = ({ other = false }) => (other ? [] : [['Ook een half uur telt', 'Kies je een trainingsdag van een half uur, dan houdt je schema die ook in rustige weken vast.']]);
const points114 = ({ other = false }) => (other ? [] : [['Je doelen onder elkaar', 'Tik op het aantal dagen bovenaan Vandaag: je ziet per doel de datum en de afstand.'], ['Elke week je uren', 'Op een groot scherm staan bij Plan nu de uren van elke week in de berg.']]);
const points115 = ({ other = false }) => (other ? [] : [['Vandaag in één oogopslag', 'Slaap, herstel en vorm staan boven je training. Veeg over je berg en het gele bord vertelt over elke week. Het rondje naast de datum haalt je laatste training op.'], ['Slecht geslapen of al getraind? Jij kiest', 'Je ziet alleen nog de keuze: rustiger, of je plan houden. Bij "Vandaag anders" zet je er kracht bij.'], ['Meer ritme in je schema', 'Drie weken opbouwen, dan een lichtere. Een korte wedstrijd vervangt je lange training, en na een dag rustig aan train je weer door.']]);
const points116 = ({ other = false, ext = false }) => [...(other ? [['Ritten die Bergop niet mag lezen', 'Kwam een rit via Strava binnen, dan zie je geen 0 minuten meer. Tik erop en je leest hoe Bergop hem wel ziet.']]
  : ext ? [['Ritten die Bergop niet mag lezen', 'Kwam een rit via Strava binnen, dan vraagt Bergop of het je training was. Je vinkt hem zelf af.']] : []),
  ['Sneller gelijk op al je apparaten', 'Wijzig je iets op je laptop, dan staat het meestal binnen een halve minuut ook op je telefoon, en andersom.']];
const points117 = ({ other = false, run = false }) => (other || run ? [] : [['Cadans bij elke fietstraining', 'Bij elke stap zie je je vermogen en hoe snel je rondtrapt, elk in een eigen kader. Bij binnenritten gaat dat mee naar je trainingsapp, als die cadans laat zien.'], ['Wel of geen ERG', 'Bij binnenritten lees je of je ERG op je trainer aanzet.']]);
const points118 = ({ other = false, linked = true }) => (other || !linked ? [] : [['Geen vraag meer als je slaap gemeten is', 'Na een slechte nacht kies je zelf: rustiger of je plan houden.']]);
const points119 = ({ other = false, linked = true, cal = true }) => (other ? [] : [['Ieder een eigen volgorde', 'Jij en je vrienden krijgen minder vaak dezelfde training.'],
  linked && cal && ['Gewone titel in je kalender', 'Daar komt "Fietsen 50 min" te staan, zodat de naam van je training niet op Strava hoeft. Welke training het is, zie je in Bergop.'],
  ['Je stappen in één oogopslag', 'Bij elke stap zie je in één balk wat je doet en hoe lang, met je cadans of hartslag ernaast.']].filter(Boolean));
const points120 = ({ other = false, run = false, gym = true }) => (other || !gym ? [] : [['Fietsen of lopen op een krachtdag', `Zin in meer op je krachtdag? Kies Training doen voor een rustige rit of loop, of haal je volgende ${run ? 'training' : 'rit'} van deze week naar vandaag.`]]);
// Over goud staat hier bewust niets: wie het heeft, ziet het bij Instellen.
const points121 = ({ other = false, run = false, gym = true, freeLong = false }) => [...(other || !gym ? [] : [['Kracht overslaan', 'Komt je kracht vandaag niet uit? Tik op Vandaag anders en sla hem over, of zet hem op een andere dag.']]), ...(other || !(run || freeLong) ? [] : [[`Je lange ${run ? 'loop' : 'rit'} groeit gelijkmatiger`, `Elke gewone week een klein stapje langer, zonder grote sprongen.${run ? '' : ' Vlak na je langste rit wordt hij weer korter.'} Je blijft binnen de uren die je opgaf.`]])];
const points122 = ({ other = false, run = false, plus = false, linked = true }) => (other ? [] : [linked && ['Eerder rust als je dat nodig hebt', 'Herstel je minder goed dan je gewend bent, dan komt je herstelweek een week eerder. Liever niet? Bij Week houd je met één tik je plan.'], plus && ['Iets extra voor je lange doel', `In de laatste maanden staat er ${run ? 'vaker een rustige loop bij' : 'wat rustige tijd bij en wordt je lange rit langer'}, boven op je uren. Er staat Extra bij en je slaat het met één tik over. Liever niet? Zet het uit bij je dagen.`], run ? ['Je doeltijd', 'Vul bij je doel in welke tijd je wilt lopen. Dan staat bij je wedstrijdtempo hoe snel dat is, per kilometer. Leeg laten mag.']
  : ['Sleep over het parcours', 'Heeft je tocht een tochtkaart? Ga dan met je vinger over het profiel. Je ziet waar je bent, hoe laat dat ongeveer is en hoeveel je dan gegeten hebt.']].filter(Boolean));
const points123 = ({ other = false }) => (other ? [] : [['Tik op een week in je berg', 'Bij Plan zie je dan meteen welke trainingen je die week doet. Slepen over je berg kan ook.']]);
const points124 = ({ other = false, run = false }) => (other || run ? [] : [['Haal je de tijdslimieten?', 'Heeft je tocht tijdslimieten? Dan zie je na je FTP-test bij Voortgang hoe je ervoor staat.']]);
const points125 = ({ other = false }) => (other ? [] : [['Gemiste trainingen bij elkaar', 'Ging er meer dan één niet door? Dan staan ze bij Week samen in één vak.']]);
const LOG = [[125, points125], [124, points124], [123, points123], [122, points122], [121, points121], [120, points120], [119, points119], [118, points118], [117, points117], [116, points116], [115, points115], [114, points114], [113, points113], [NEWS, points112], [111, points111], [110, points110], [109, points109], [108, points108], [107, points107], [101, points101]];
// Het nieuws na versie `seen`, het nieuwste eerst: [[versie, punten], ...]. Zonder seen krijg je alles.
export const newsLog = (o = {}, seen = 0) => LOG.filter(([v]) => v > (Number(seen) || 0)).map(([v, f]) => [v, f(o)]).filter(([, p]) => p.length);
// seen: het laatste nieuws dat je zag. Wie nog geen eigen plan heeft, krijgt niets te zien: voor diegene is alles nieuw.
export const newsDue = (seen, own) => own && !(Number(seen) >= NEWS);
