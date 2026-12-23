// Bewaart alleen de app zelf, zodat hij snel opent. Gegevens van intervals.icu
// worden nooit bewaard: die gaan altijd rechtstreeks over het netwerk.
// Ophogen bij elke wijziging, samen met js/version.js: alleen dan komt een nieuwe versie door.
const VERSION = 'kbm-75';
// Elk bestand met zijn controlegetal (sha-256, eerste 12 tekens), gezet door tools/stamp.sh.
const SHELL = {
  './': 'd633e9ee17f7',
  'index.html': 'd633e9ee17f7',
  'css/app.css': '3219df9a5a6d',
  'manifest.webmanifest': '0dc9473a546c',
  'icon.svg': '56f454b99b79',
  'icon-180.png': '305430ca6265',
  'icon-512.png': 'd38c0b38153a',
  'js/app.js': '39012be4a303',
  'js/engine.js': '352ec854a9ba',
  'js/workouts.js': 'd97f392a8231',
  'js/exercises.js': '98d0de5973b0',
  'js/api.js': '082169120103',
  'js/dates.js': '6c9d5dca2fed',
  'js/ui.js': 'dc3c2ec3d1f4',
  'js/analysis.js': 'e82275f9f7b2',
  'js/oauth.js': '5164c1a52ff2',
  'js/events.js': 'd8a497a1bb06',
  'js/landing.js': 'c021ce922e91',
  'js/version.js': 'bdf1b2c1b375',
  'js/install.js': 'a35d75daac39',
  'css/landing.css': 'c6b358dc588d',
  'assets/fonts/sofia-sans-extra-condensed-latin.woff2': '1194eac07dcf',
  'img/land/afzien-m.webp': '2b2298f6b531',
};
const SHELL_URLS = new Set(Object.keys(SHELL).map((u) => new URL(u, self.registration.scope).href));

// GitHub bewaart elk bestand los, tot tien minuten. Vlak na een publicatie kan sw.js dus nieuw zijn
// en de rest nog oud. Klopt één controlegetal niet, dan gaat de update niet door: de oude versie
// blijft heel, en de browser probeert het bij de volgende keer kijken opnieuw.
async function fetchExact(path) {
  const req = new Request(path, { cache: 'reload' }); // echt van de site, niet uit het geheugen van de browser
  const res = await fetch(req);
  const sum = await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer());
  const hex = [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
  if (!res.ok || hex !== SHELL[path]) throw new Error(`nog niet de nieuwe versie: ${path}`);
  return [path, res];
}

// Een iPhone kan na het herladen oude scripts uit zijn geheugen blijven gebruiken, tot je de app
// sluit. Daarom krijgt elk script en elke stijl in de bewaarde versie een eigen adres (?v=...):
// wat nog in het geheugen zit, past dan nooit meer. De bestanden op de site zelf blijven gewoon.
const TAG = `?v=${VERSION.slice(4)}`;
const tagHtml = (t) => t.replace(/((?:href|src)=")((?:js|css)\/[\w-]+\.(?:js|css))"/g, `$1$2${TAG}"`);
const tagJs = (t) => t.replace(/(\bfrom\s*|\bimport\s*\(?\s*)'(\.\/[\w-]+\.js)'/g, `$1'$2${TAG}'`);
async function store(c, [path, res]) {
  const type = res.headers.get('content-type') || '';
  const headers = { 'Content-Type': type, 'Cache-Control': 'no-store' }; // en ook niet tien minuten onthouden
  const isHtml = path === './' || path.endsWith('.html');
  if (!isHtml && !/\.(js|css)$/.test(path)) return c.put(path, new Response(await res.blob(), { headers }));
  const text = await res.text();
  await c.put(path, new Response(isHtml ? tagHtml(text) : text, { headers }));
  if (!isHtml) await c.put(path + TAG, new Response(path.endsWith('.js') ? tagJs(text) : text, { headers }));
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const all = await Promise.all(Object.keys(SHELL).map(fetchExact)); // eerst alles goed, dan pas bewaren
    const c = await caches.open(VERSION);
    await Promise.all(all.map((one) => store(c, one)));
    await self.skipWaiting();
  })());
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
    e.respondWith(caches.open(VERSION)
      .then(async (c) => (url.search === TAG && await c.match(e.request.url)) || c.match(own ? plain : e.request))
      .then((hit) => hit || fromNetwork(e.request)));
    return;
  }
  // De rest (kudo's, privacy): eerst het netwerk, anders de bewaarde kopie.
  e.respondWith(fromNetwork(e.request, { cache: 'no-cache' }).catch(() => caches.match(e.request)));
});
