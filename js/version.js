// Welke versie je ziet, en of het een bewaarde (oude) kopie is.
// Ophogen: hier én in sw.js (VERSION); een test bewaakt dat ze gelijk zijn.
export const VERSION = '100';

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
