// Bewaart alleen de app zelf, zodat hij snel opent. Gegevens van intervals.icu
// worden nooit bewaard: die gaan altijd rechtstreeks over het netwerk.
// Ophogen bij elke wijziging, samen met js/version.js: alleen dan komt een nieuwe versie door.
const VERSION = 'kbm-100';
// Elk bestand met zijn controlegetal (sha-256, eerste 12 tekens), gezet door tools/stamp.sh.
const SHELL = {
  './': '981c40b9e071',
  'index.html': '981c40b9e071',
  'css/app.css': '8ca08c4c8f22',
  'manifest.webmanifest': '0dc9473a546c',
  'js/brand.js': '7249aea4020c',
  'icon.svg': '4d1a100f6b3e',
  'icon-180.png': '99f6930b92ff',
  'icon-512.png': 'a6128a88fa31',
  'js/app.js': '595f00dacf91',
  'js/engine.js': '521c8dd18e32',
  'js/workouts.js': 'fc3ceff51abe',
  'js/exercises.js': '98d0de5973b0',
  'js/api.js': 'a20f86005690',
  'js/dates.js': '6c9d5dca2fed',
  'js/ui.js': '2bf8a4ac3463',
  'js/analysis.js': '29fb9c5780c9',
  'js/check.js': 'd4203ecf6f60',
  'js/oauth.js': 'cd091914207f',
  'js/gate.js': 'b39dfd690578',
  'js/rouvy.js': '368830bd62d2',
  'js/events.js': 'fad01be0d328',
  'js/courses.js': 'a867c4f8066d',
  'js/dayplan.js': '60639d80939a',
  'js/coach.js': '8cf99bab4ca5',
  'js/mountain.js': '9deb9abc7021',
  'js/landing.js': '23ff77e2d6d8',
  'js/feest.js': 'a42595e5483b',
  'js/signs.js': 'f0cebcc6397f',
  'js/version.js': 'd95c2b182952',
  'js/install.js': 'a35d75daac39',
  'css/landing.css': 'e479d2268395',
  'assets/fonts/sofia-sans-extra-condensed-latin.woff2': '1194eac07dcf',
  'img/land/roest.png': '77b4e7334f3b',
  'img/land/kras.png': '39bf9b00d6e7',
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
