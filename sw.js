// Bewaart alleen de app zelf, zodat hij snel opent. Gegevens van intervals.icu
// worden nooit bewaard: die gaan altijd rechtstreeks over het netwerk.
// Ophogen bij elke wijziging, samen met js/version.js: alleen dan komt een nieuwe versie door.
const VERSION = 'kbm-66';
const SHELL = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-512.png',
  'js/app.js', 'js/engine.js', 'js/workouts.js', 'js/api.js', 'js/dates.js', 'js/ui.js', 'js/analysis.js', 'js/oauth.js', 'js/events.js', 'js/landing.js', 'js/version.js', 'js/install.js', 'css/landing.css',
  'assets/fonts/sofia-sans-extra-condensed-latin.woff2', 'img/land/afzien-m.webp',
];
const SHELL_URLS = new Set(SHELL.map((u) => new URL(u, self.registration.scope).href));

self.addEventListener('install', (e) => {
  // reload: echt van de site, niet uit het geheugen van de browser. Zo horen alle bestanden bij elkaar.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function fromNetwork(req, opts) {
  const res = await fetch(req, opts);
  if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
  return res;
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;
  if (url.pathname.endsWith('/sw.js')) return; // de versiecontrole moet de echte site zien, nooit de kopie
  if (url.pathname.includes('/widget/')) return; // inlogcodes van de widget niet bewaren
  const plain = url.origin + url.pathname; // zonder ?code=... na het inloggen
  const own = SHELL_URLS.has(plain);
  if (own || /\/(img|assets)\//.test(url.pathname)) {
    // De app opent meteen uit de bewaarde versie. De browser kijkt zelf of er een nieuwe sw.js
    // is; die haalt alles in één keer op, en daarna herlaadt de app (zie js/app.js).
    e.respondWith(caches.open(VERSION).then((c) => c.match(own ? plain : e.request)).then((hit) => hit || fromNetwork(e.request)));
    return;
  }
  // De rest (kudo's, privacy): eerst het netwerk, anders de bewaarde kopie.
  e.respondWith(fromNetwork(e.request, { cache: 'no-cache' }).catch(() => caches.match(e.request)));
});
