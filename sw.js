// Bewaart alleen de app zelf, zodat hij snel opent. Gegevens van intervals.icu
// worden nooit bewaard: die gaan altijd rechtstreeks over het netwerk.
// Ophogen bij elke wijziging, samen met js/version.js: alleen dan komt een nieuwe versie door.
const VERSION = 'kbm-125';
// Elk bestand met zijn controlegetal (sha-256, eerste 12 tekens), gezet door tools/stamp.sh.
const SHELL = {
  './': '88a6a9ed3e3b',
  'index.html': '88a6a9ed3e3b',
  'css/app.css': 'f1ca751887c6',
  'manifest.webmanifest': '0dc9473a546c',
  'js/brand.js': 'b26393c30d3e',
  'icon.svg': '4d1a100f6b3e',
  'icon-180.png': '99f6930b92ff',
  'icon-512.png': 'a6128a88fa31',
  'js/app.js': 'ece181b71787',
  'js/view-today.js': 'b197468ed03b',
  'js/view-week.js': '36f9cadb0bf6',
  'js/view-change.js': '7771ecb7238b',
  'js/view-time.js': '8e27ad30a60a',
  'js/view-plan.js': '6d7e209e7da1',
  'js/view-course.js': 'f1271295eb17',
  'js/view-progress.js': '749d9b6f5af9',
  'js/view-settings.js': 'e8cd0ea94239',
  'js/wizard.js': '01a29e5963eb',
  'js/engine.js': '0163af92fa73',
  'js/workouts.js': '2df102486e83',
  'js/exercises.js': 'f8c97a474d73',
  'js/api.js': 'f00c2e635e6a',
  'js/dates.js': '77dceb4f4658',
  'js/ui.js': '57f8ca60245e',
  'js/analysis.js': '533ce2311d13',
  'js/check.js': '513a0906fa25',
  'js/oauth.js': '884036f50c6c',
  'js/gate.js': 'da16a490bb96',
  'js/rouvy.js': '00423ed81c82',
  'js/samen.js': 'a6ad310be60a',
  'js/events.js': 'fad01be0d328',
  'js/courses.js': 'a867c4f8066d',
  'js/dayplan.js': 'e057ec79587d',
  'js/coach.js': '7f9b6e235599',
  'js/mountain.js': 'e6a1ec5c0cb3',
  'js/landing.js': '7090a5f4a406',
  'js/feest.js': '19679fbcb183',
  'js/signs.js': '8b6601f32c11',
  'js/version.js': 'a129baf9ed6c',
  'js/install.js': '8e55ff464dbc',
  'css/landing.css': '624fac10a66d',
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
  // De rest (privacy): eerst het netwerk, anders de bewaarde kopie.
  e.respondWith(fromNetwork(e.request, { cache: 'no-cache' }).catch(() => caches.match(e.request)));
});
