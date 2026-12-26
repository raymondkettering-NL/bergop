// Welke versie je ziet, en of het een bewaarde (oude) kopie is.
// Ophogen: hier én in sw.js (VERSION); een test bewaakt dat ze gelijk zijn.
export const VERSION = '101';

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
// NEWS ga je alleen ophogen (naar VERSION) als je de punten hieronder vernieuwt.
export const NEWS = 101;
// other = je traint met een andere app; linked = er zijn metingen; rouvy = je kunt ritten ruilen; run = je doel is een loop.
export function newsPoints({ other = false, linked = true, rouvy = false, run = false } = {}) {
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
// seen: het laatste nieuws dat je zag. Wie nog geen eigen plan heeft, krijgt niets te zien: voor diegene is alles nieuw.
export const newsDue = (seen, own) => own && !(Number(seen) >= NEWS);
