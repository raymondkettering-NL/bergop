// Bewaart alleen de app zelf, zodat hij snel opent. Gegevens van intervals.icu
// worden nooit bewaard: die gaan altijd rechtstreeks over het netwerk.
const VERSION = 'kbm-63';
const SHELL = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-512.png',
  'js/app.js', 'js/engine.js', 'js/workouts.js', 'js/api.js', 'js/dates.js', 'js/ui.js', 'js/analysis.js', 'js/oauth.js', 'js/events.js', 'js/landing.js', 'js/version.js', 'css/landing.css',
  'assets/fonts/sofia-sans-extra-condensed-latin.woff2', 'img/land/afzien-m.webp',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;
  if (url.pathname.endsWith('/sw.js')) return; // de versiecontrole moet de echte site zien, nooit de kopie
  // Eerst het netwerk (nieuwste versie), anders de bewaarde kopie.
  e.respondWith(
    // no-cache: altijd even bij de server navragen, zodat een update niet blijft hangen.
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request)),
  );
});
