// Bergop-widget voor Scriptable (iPhone).
// Laat je training van vandaag zien, met het profiel in zonekleuren, je vorm en het aftellen tot je tocht.
// Op een rustdag zie je de eerstvolgende training. Heeft de coach iets aangepast, dan zie je dat aan de kleur.
// Leest je intervals.icu-kalender. Je logt één keer in met intervals.icu (OAuth met PKCE, net als de app);
// de toegang blijft in de sleutelhanger van Scriptable. Een API-sleutel is niet nodig.
// Je tocht en de datum komen uit je Bergop-plan.
//
// Installeren: plak widget/bergop-loader.js in Scriptable. Dat laadscript haalt dit bestand op en draait het,
// zodat verbeteringen vanzelf binnenkomen. Zie README.md, "Widget op je iPhone".

const CONFIG = {
  appName: 'Bergop',
  eventDate: '', // komt uit je plan
  countdownTo: 'de tocht',
  appUrl: 'https://bergop.cc/',
};

// Dezelfde aanmelding en dezelfde rechten als de app (js/oauth.js). intervals.icu laat de laatst
// gevraagde rechten gelden voor app én widget: vraagt de widget minder, dan kan de app minder.
const CLIENT_ID = '2693';
const SCOPE = 'ACTIVITY:READ,WELLNESS:READ,CALENDAR:WRITE,SETTINGS:READ';
const REDIRECT = 'https://bergop.cc/widget/';
const TOKEN = 'bergop.intervals.token';
const PENDING = 'bergop.intervals.login'; // { state, verifier } tijdens het inloggen
const GOAL = 'bergop.goal'; // { date, name }, voor als er geen internet is
// De inlogpoort, gelijk aan GATE_URL in js/gate.js. Leeg = geen poort.
const GATE = 'https://bergop-poort.raymondkettering.workers.dev';
const ACCOUNT = 'bergop.account'; // { id, name } van intervals.icu, voor de poort
const CHECKED = 'bergop.checked'; // wanneer de poort voor het laatst "ja" zei
const BLOCKED = 'bergop.blocked';
const NO_ACCESS = 'Dit account heeft geen toegang tot Bergop.';
const OLD_KEY = 'bergop.intervals.key'; // API-sleutel van oudere versies
// Dezelfde stijl als de app: wit papier met donkere inkt, en neutraal donkergrijs als je iPhone donker staat.
const duo = (light, dark) => Color.dynamic(new Color(light), new Color(dark));
const C = {
  paper: duo('#fbfbfa', '#1e1e1e'),
  text: duo('#1c1c1c', '#ededeb'), soft: duo('#5c5c5c', '#a8a8a5'), dim: duo('#6b6b6b', '#9c9c9c'),
  accent: duo('#1f5e4e', '#7fbf6b'), ok: duo('#23784a', '#62bb6c'), bad: duo('#b23325', '#ec6a58'),
  grid: new Color('#808080', 0.4), // in het plaatje zelf, dus één kleur voor licht en donker
};
// Wat de coach deed, met een eigen kleur. De app zet dit als "#kbm-st:..." in je kalender.
const STATUS = {
  aangepast: { label: 'Aangepast door de coach', short: 'aangepast', color: duo('#9a5a00', '#f5a54c') },
  lichter: { label: 'Iets lichter gemaakt', short: 'lichter', color: duo('#2a6aa8', '#7fc4ff') },
  zwaarder: { label: 'Iets zwaarder gemaakt', short: 'zwaarder', color: duo('#b0431a', '#ff8a5c') },
};
// Dezelfde zones en kleuren als in de app.
const ZONES = [[55, '#9aa5a8'], [75, '#3d7fc1'], [87, '#3e9a62'], [94, '#e0b321'], [105, '#e07b24'], [120, '#d2412f'], [Infinity, '#7b4bb4']];
const zoneColor = (p) => new Color(ZONES.find(([max]) => p <= max)[1]);

const DAYS = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const parseYmd = (iso) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const daysTo = (iso) => {
  if (!iso) return -1;
  const a = new Date(); a.setHours(0, 0, 0, 0);
  return Math.round((parseYmd(iso) - a) / 864e5);
};
const whenNice = (iso) => {
  if (daysTo(iso) === 1) return 'Morgen';
  const d = parseYmd(iso);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
const fmtMin = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}u${String(m % 60).padStart(2, '0')}`);
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

// ---- inloggen -----------------------------------------------------------------
// SHA-256, want Scriptable heeft geen crypto. Alleen voor gewone tekens (de code hieronder is hex).
function sha256(str) {
  const K = []; const H = [];
  const frac = (x) => ((x - Math.floor(x)) * 4294967296) | 0;
  for (let n = 2; K.length < 64; n++) {
    let prime = true;
    for (let i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; }
    if (!prime) continue;
    if (H.length < 8) H.push(frac(Math.sqrt(n)));
    K.push(frac(Math.cbrt(n)));
  }
  const bytes = [...str].map((c) => c.charCodeAt(0));
  const bits = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(Math.floor(bits / 2 ** (8 * i)) & 255);
  const rot = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < bytes.length; o += 64) {
    const w = [];
    for (let i = 0; i < 64; i++) {
      if (i < 16) w[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3];
      else {
        const s0 = rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((x, i) => { H[i] = (H[i] + x) | 0; });
  }
  return H.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255]);
}
const url64 = (b64) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => `${UUID.string()}${UUID.string()}`.replace(/-/g, '').toLowerCase();
const form = (o) => Object.entries(o).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');

// Vraagt om in te loggen en opent intervals.icu in Safari. Daarna start widget/index.html dit script weer.
async function askLogin(problem) {
  const a = new Alert();
  a.title = problem ? 'Inloggen lukte niet' : 'Koppel de widget';
  a.message = `${problem ? `${problem}\n\n` : ''}Log één keer in met intervals.icu. Daarna ziet de widget je trainingen.`;
  a.addAction('Inloggen met intervals.icu');
  a.addCancelAction('Niet nu');
  if ((await a.present()) !== 0) return;
  const verifier = random();
  // De naam van dit script gaat mee, zodat de terugkeerpagina het juiste script kan starten.
  const state = `${random()}.${url64(Data.fromString(Script.name()).toBase64String())}`;
  Keychain.set(PENDING, JSON.stringify({ state, verifier }));
  Safari.open(`https://intervals.icu/oauth/authorize?${form({
    client_id: CLIENT_ID, redirect_uri: REDIRECT, response_type: 'code', scope: SCOPE, state,
    code_challenge: url64(Data.fromBytes(sha256(verifier)).toBase64String()), code_challenge_method: 'S256',
  })}`);
}

// Terug van intervals.icu: ruilt de code om voor toegang. Geeft een melding terug als dat niet lukt.
async function finishLogin() {
  const q = args.queryParameters || {};
  if (!q.code && !q.error) return null;
  const saved = Keychain.contains(PENDING) ? JSON.parse(Keychain.get(PENDING)) : null;
  if (Keychain.contains(PENDING)) Keychain.remove(PENDING);
  if (!saved && Keychain.contains(TOKEN)) return null; // dezelfde link nog een keer geopend
  if (q.error) return q.error === 'access_denied' ? 'Je hebt geen toestemming gegeven.' : 'intervals.icu gaf een fout.';
  if (!saved || saved.state !== q.state) return 'Het inloggen is verlopen.';
  try {
    let j;
    if (GATE) {
      const g = await askGate('/token', { code: q.code, redirect_uri: REDIRECT, code_verifier: saved.verifier });
      if (g.blocked) return NO_ACCESS;
      j = g.json;
    } else {
      const r = new Request('https://intervals.icu/api/oauth/token');
      r.method = 'POST';
      r.headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
      r.body = form({ grant_type: 'authorization_code', client_id: CLIENT_ID, code: q.code, redirect_uri: REDIRECT, code_verifier: saved.verifier });
      j = await r.loadJSON();
    }
    if (!j || !j.access_token) return GATE ? 'Inloggen lukt nu even niet. Probeer het later nog een keer.' : 'intervals.icu gaf geen toegang.';
    Keychain.set(TOKEN, j.access_token);
    for (const k of [ACCOUNT, CHECKED, BLOCKED]) if (Keychain.contains(k)) Keychain.remove(k); // misschien een ander account
    if (Keychain.contains(OLD_KEY)) Keychain.remove(OLD_KEY); // de oude sleutel is niet meer nodig
    return null;
  } catch (e) {
    return GATE ? 'Inloggen lukt nu even niet. Controleer je internet.' : 'intervals.icu is niet bereikbaar.';
  }
}

async function askGate(path, body) {
  const r = new Request(GATE + path);
  r.method = 'POST';
  r.headers = { 'Content-Type': 'application/json' };
  r.body = JSON.stringify(body);
  r.timeoutInterval = 10;
  const json = await r.loadJSON();
  return { json, blocked: !!r.response && r.response.statusCode === 403 && !!json && json.blocked === true };
}

// Vraagt de poort hoogstens eens per zes uur of dit account nog mag. Alleen een duidelijk "nee" telt:
// is de poort er even niet, dan werkt de widget gewoon door.
async function mayUse(key) {
  if (!GATE) return true;
  if (Keychain.contains(CHECKED) && Date.now() - Number(Keychain.get(CHECKED)) < 6 * 36e5) return true;
  try {
    if (!Keychain.contains(ACCOUNT)) {
      const a = await get('', key);
      Keychain.set(ACCOUNT, JSON.stringify({ id: a.id, name: a.name || '' }));
    }
    const g = await askGate('/check', JSON.parse(Keychain.get(ACCOUNT)));
    if (!g.blocked) { if (g.json && g.json.ok) Keychain.set(CHECKED, String(Date.now())); return true; }
  } catch (e) { return true; }
  for (const k of [TOKEN, GOAL, ACCOUNT, CHECKED]) if (Keychain.contains(k)) Keychain.remove(k);
  Keychain.set(BLOCKED, '1');
  return false;
}

async function get(path, key) {
  const r = new Request(`https://intervals.icu/api/v1/athlete/0${path ? `/${path}` : ''}`);
  r.headers = { Authorization: `Bearer ${key}` };
  const j = await r.loadJSON();
  const code = r.response ? r.response.statusCode : 200;
  if (code === 401 || code === 403) { const e = new Error('inloggen'); e.login = true; throw e; }
  if (code >= 400) throw new Error(`intervals.icu gaf ${code}`);
  return j;
}

// Je tocht uit je Bergop-plan: de app bewaart dat als notitie op 1 januari 2000 (zie js/app.js).
async function loadGoal(key) {
  let g = null;
  try {
    const all = (await get('events?oldest=2000-01-01&newest=2000-01-01', key)).map((e) => {
      try { return JSON.parse(e.description.slice(e.description.indexOf('{'))); } catch (x) { return null; }
    }).filter(Boolean);
    const wipedAt = Math.max(0, ...all.map((s) => s.wipedAt || 0)); // een plan van vóór het wissen telt niet
    const notes = all.filter((s) => s.settings && s.settings.eventDate && !s.settings.example && (s.wipedAt || 0) >= wipedAt)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (notes.length) {
      const s = notes[0].settings;
      g = { date: s.eventDate, name: s.summitName ? `de ${s.summitName}` : s.eventShort || 'de tocht', app: s.widgetOpen === 'app' };
      Keychain.set(GOAL, JSON.stringify(g));
    } else if (Keychain.contains(GOAL)) Keychain.remove(GOAL); // plan gewist
  } catch (e) { /* dan de vorige keer */ }
  if (!g && Keychain.contains(GOAL)) g = JSON.parse(Keychain.get(GOAL));
  if (g) { CONFIG.eventDate = g.date; CONFIG.countdownTo = g.name; CONFIG.openApp = !!g.app; }
}

// ---- workouttekst naar blokken -------------------------------------------------
// De app schrijft regels als "- 10m 50%", "- 30s 120%", "- 5m ramp 50-68%" en "3x" voor herhalingen.
function parseSteps(text) {
  const steps = [];
  let block = []; let n = 1;
  const flush = () => { for (let i = 0; i < n; i++) steps.push(...block); block = []; n = 1; };
  for (const raw of (text || '').split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const rep = line.match(/^(\d+)x$/);
    if (rep) { flush(); n = Number(rep[1]); continue; }
    const m = line.match(/^-\s*(?:(\d+)m)?(?:(\d+)s)?\s+(?:ramp\s+(\d+)-(\d+)|(\d+))%/);
    if (!m) continue;
    const min = (Number(m[1] || 0)) + (Number(m[2] || 0)) / 60;
    if (!min) continue;
    if (m[3]) block.push({ m: min, from: Number(m[3]), to: Number(m[4]) });
    else block.push({ m: min, p: Number(m[5]) });
  }
  flush();
  return steps;
}

function profileImage(steps, w, h) {
  const total = steps.reduce((a, s) => a + s.m, 0);
  if (!total) return null;
  const ctx = new DrawContext();
  ctx.size = new Size(w, h);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  const top = 130; // %FTP bovenaan
  const y = (p) => h - (Math.min(p, top) / top) * h;
  ctx.setFillColor(C.grid);
  ctx.fillRect(new Rect(0, y(100), w, 1)); // FTP-lijn
  let x = 0;
  for (const s of steps) {
    const sw = (s.m / total) * w;
    if (s.from != null) {
      // Ramp in een paar treden, elk in zijn eigen zonekleur.
      const k = 4;
      for (let i = 0; i < k; i++) {
        const p = s.from + ((s.to - s.from) * (i + 0.5)) / k;
        ctx.setFillColor(zoneColor(p));
        ctx.fillRect(new Rect(x + (sw * i) / k, y(p), Math.max(1, sw / k - 0.5), h - y(p)));
      }
    } else {
      ctx.setFillColor(zoneColor(s.p));
      ctx.fillRect(new Rect(x, y(s.p), Math.max(1, sw - 0.8), h - y(s.p)));
    }
    x += sw;
  }
  return ctx.getImage();
}

// ---- gegevens -------------------------------------------------------------------
function session(e) {
  const desc = e.description || '';
  const st = (desc.match(/#kbm-st:(\w+)/) || [])[1];
  return {
    date: (e.start_date_local || '').slice(0, 10),
    name: (e.name || 'Training').replace(/\s*\(binnen\)\s*/i, '').trim(),
    indoor: /\(binnen\)/i.test(e.name || ''),
    min: Math.round((e.moving_time || 0) / 60),
    desc,
    steps: parseSteps(desc),
    status: STATUS[st] || null,
    why: ((desc.match(/^Coach: (.+)$/m) || [])[1] || '').trim(),
    ride: /Ride|Run/.test(e.type || ''), // een loop staat op de plek van de rit
    run: /Run/.test(e.type || ''),
  };
}

const NEED_LOGIN = { error: 'Tik hier om in te loggen met intervals.icu.', login: true };

async function load() {
  const key = Keychain.contains(TOKEN) ? Keychain.get(TOKEN) : null;
  const blocked = { error: NO_ACCESS, login: true, blocked: true };
  if (!key) return Keychain.contains(BLOCKED) ? blocked : NEED_LOGIN;
  if (!await mayUse(key)) return blocked;
  await loadGoal(key);
  const now = new Date();
  const from = ymd(now);
  try {
    const events = await get(`events?oldest=${from}&newest=${ymd(addDays(now, 21))}`, key);
    const acts = await get(`activities?oldest=${from}&newest=${from}`, key);
    let well = null;
    try { well = await get(`wellness/${from}`, key); } catch (e) { /* geen wellness: dan zonder vorm */ }
    const work = (events || []).filter((e) => e.category === 'WORKOUT').map(session)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : Number(b.ride) - Number(a.ride)));
    const todays = work.filter((s) => s.date === from);
    const ride = todays.find((s) => s.ride) || todays[0] || null;
    const next = work.find((s) => s.date > from && s.ride) || work.find((s) => s.date > from) || null;
    // Zoals in de app: een loop telt voor een geplande loop of een rustige rit.
    const runOk = !!ride && (ride.run || /^(Z2 duur|Herstelrit)/.test(ride.name));
    const rideOk = !ride || !ride.run || /^Hardlopen/.test(ride.name); // een lange of pittige loop moet je lopen
    const done = (acts || []).some((a) => (rideOk && /Ride/.test(a.type || '')) || (runOk && /Run/.test(a.type || '')));
    const form = well && well.ctl != null && well.atl != null ? Math.round(well.ctl - well.atl) : null;
    return {
      ride, others: todays.filter((s) => s !== ride), next, done,
      form, rhr: (well && well.restingHR) || null, hrv: well && well.hrv ? Math.round(well.hrv) : null,
    };
  } catch (e) {
    if (!e.login) return { error: 'intervals.icu is niet bereikbaar.' };
    CONFIG.eventDate = ''; if (Keychain.contains(GOAL)) Keychain.remove(GOAL); // uitgelogd: niet meer aftellen
    return NEED_LOGIN;
  }
}

// ---- bouwstenen -----------------------------------------------------------------
function text(stack, s, size, color, weight = 'regular', lines = 1) {
  const t = stack.addText(s);
  // De smalle letter van de app voor namen en cijfers.
  t.font = weight === 'title' ? new Font('AvenirNextCondensed-Bold', size) : weight === 'bold' ? Font.boldSystemFont(size) : weight === 'semibold' ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  t.textColor = color;
  t.lineLimit = lines;
  t.minimumScaleFactor = 0.75;
  return t;
}

function profile(w, s, pw, ph) {
  if (!s || !s.steps.length) return;
  const img = profileImage(s.steps, pw, ph);
  if (!img) return;
  const im = w.addImage(img); im.imageSize = new Size(pw, ph); im.resizable = true;
}

// Dunne lijn bovenaan in de kleur van wat de coach deed.
function statusBar(w, st, width) {
  const bar = w.addStack();
  bar.size = new Size(width, 3);
  bar.backgroundColor = st.color;
  bar.cornerRadius = 1.5;
}

// Vorm (fitheid min vermoeidheid): erg negatief is rood, fris is groen.
const formColor = (f) => (f < -25 ? C.bad : f > 5 ? C.ok : C.text);

function stat(row, value, label, color) {
  const s = row.addStack(); s.layoutVertically();
  text(s, value, 16, color || C.text, 'title');
  text(s, label, 10, C.dim, 'semibold');
}

// Vorm, rusthartslag en HRV als kleine getallen, rechts in de rij die je meegeeft.
function body(row, d) {
  const items = [];
  if (d.form != null) items.push([signed(d.form), 'vorm', formColor(d.form)]);
  if (d.rhr) items.push([`${d.rhr}`, 'rust-hs']);
  if (d.hrv) items.push([`${d.hrv}`, 'hrv']);
  if (!items.length) return;
  row.addSpacer();
  items.forEach(([v, l, c], i) => { if (i) row.addSpacer(14); stat(row, v, l, c); });
}

// Breedte van de inhoud (widget min de rand van 16 aan elke kant), zodat het profiel precies
// even breed is als de tekst erboven. Maten van Apple per schermformaat; onbekend: geschat.
const SIZES = [ // [schermbreedte, schermhoogte, klein, middel]
  [440, 956, 170, 364], [430, 932, 170, 364], [428, 926, 170, 364], [414, 896, 169, 360],
  [414, 736, 159, 348], [402, 874, 164, 344], [393, 852, 158, 338], [390, 844, 158, 338],
  [375, 812, 155, 329], [360, 780, 155, 329], [375, 667, 148, 321], [320, 568, 141, 292],
];
function contentWidth(fam) {
  const s = Device.screenSize();
  const sw = Math.round(Math.min(s.width, s.height)); const sh = Math.round(Math.max(s.width, s.height));
  const hit = SIZES.find(([w, h]) => w === sw && h === sh) || SIZES.find(([w]) => w <= sw) || SIZES[SIZES.length - 1];
  return (fam === 'small' ? hit[2] : hit[3]) - 32;
}

// ---- beginscherm ------------------------------------------------------------------
function home(d, fam) {
  const small = fam === 'small'; const large = fam === 'large';
  const width = contentWidth(fam);
  const w = new ListWidget();
  w.backgroundColor = C.paper;
  w.setPadding(14, 16, 14, 16);
  w.url = CONFIG.appUrl;
  w.refreshAfterDate = new Date(Date.now() + 30 * 60e3);

  // Kop: naam van de app en het aftellen.
  const head = w.addStack(); head.centerAlignContent();
  text(head, CONFIG.appName, 14, C.text, 'title');
  head.addSpacer();
  const left = daysTo(CONFIG.eventDate);
  if (left >= 0) text(head, small ? `${left} d` : `${left} dagen tot ${CONFIG.countdownTo}`, 12, C.soft, 'semibold');
  w.addSpacer(small ? 6 : 8);

  if (d.error) {
    text(w, d.error, 13, C.soft, 'regular', 3);
    w.addSpacer();
    return w;
  }

  const r = d.ride;
  if (!r) {
    // Rustdag: rust voorop, daarna wat er aankomt.
    text(w, 'Rustdag', small ? 23 : 24, C.text, 'title');
    if (!small || !d.next) text(w, 'Wandelen, wat matoefeningen, en vroeg naar bed.', 13, C.soft, 'regular', 2);
    // Wat er aankomt onderin: links datum en training, rechts je vorm, daaronder het profiel
    // over de volle breedte, gelijk met de onderrand.
    w.addSpacer(4); w.addSpacer();
    const row = w.addStack(); row.bottomAlignContent();
    if (d.next) {
      const n = d.next;
      const col = row.addStack(); col.layoutVertically();
      text(col, whenNice(n.date), 11, C.accent, 'semibold');
      text(col, `${n.name}, ${fmtMin(n.min)}`, small ? 12 : 13, C.text, 'semibold', 2);
    }
    if (!small) body(row, d);
    if (d.next && !small) { w.addSpacer(6); profile(w, d.next, width, large ? 60 : 20); }
    return w;
  }

  if (r.status) { statusBar(w, r.status, width); w.addSpacer(6); }
  text(w, r.name, small ? 20 : 24, C.text, 'title', 2);
  const meta = w.addStack(); meta.bottomAlignContent();
  text(meta, `${fmtMin(r.min)}${r.indoor ? ', binnen' : ''}`, 13, C.soft, 'semibold');
  if (d.done) { meta.addSpacer(8); text(meta, 'gedaan', 13, C.ok, 'bold'); }
  else if (r.status && !small) { meta.addSpacer(8); text(meta, r.status.short, 13, r.status.color, 'bold'); }
  if (!small) body(meta, d); // vorm rechts op dezelfde regel

  // Het profiel over de volle breedte; op middel en klein gelijk met de onderrand.
  if (large) w.addSpacer(14); else { w.addSpacer(6); w.addSpacer(); }
  profile(w, r, width, large ? 90 : small ? 34 : 40);

  if (large) {
    w.addSpacer(12);
    if (r.status) {
      text(w, r.status.label, 12, r.status.color, 'bold');
      if (r.why) text(w, r.why, 13, C.soft, 'regular', 3);
      w.addSpacer(8);
    }
    // Eerste regel uitleg uit de omschrijving (geen stappen, geen coachregel, geen markering).
    const note = r.desc.split('\n').map((x) => x.trim())
      .find((x) => x && !x.startsWith('-') && !/^\d+x$/.test(x) && !x.includes('#kbm') && !x.startsWith('Coach:') && x.length > 25);
    if (note) text(w, note, 13, C.soft, 'regular', 4);
    if (d.others.length) { w.addSpacer(6); text(w, `En: ${d.others.map((o) => o.name).join(', ')}`, 12, C.soft, 'regular', 2); }
    w.addSpacer();
  }
  return w;
}

// ---- toegangsscherm ---------------------------------------------------------------
// iOS kleurt deze zelf; je kiest alleen wat er staat.
function lock(d, fam) {
  const w = new ListWidget();
  w.url = CONFIG.appUrl;
  w.refreshAfterDate = new Date(Date.now() + 30 * 60e3);
  const white = Color.white();
  const r = d.ride;

  if (fam === 'accessoryInline') {
    if (d.error) text(w, d.login ? `${CONFIG.appName}: log in` : `${CONFIG.appName}: geen verbinding`, 12, white);
    else if (r) text(w, `${r.name}, ${fmtMin(r.min)}${d.done ? ', gedaan' : ''}`, 12, white);
    else text(w, d.next ? `Rust. ${whenNice(d.next.date)}: ${d.next.name}` : 'Rustdag', 12, white);
    return w;
  }

  if (fam === 'accessoryCircular') {
    w.addAccessoryWidgetBackground = true;
    const big = r ? `${r.min}` : CONFIG.eventDate ? `${Math.max(0, daysTo(CONFIG.eventDate))}` : '–';
    const unit = r ? (d.done ? 'klaar' : 'min') : 'dagen';
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    const a = text(s, big, 20, white, 'bold'); a.centerAlignText();
    const b = text(s, unit, 10, white, 'semibold'); b.centerAlignText();
    return w;
  }

  // accessoryRectangular
  if (d.error) { text(w, CONFIG.appName, 13, white, 'bold'); text(w, d.error, 12, white, 'regular', 2); return w; }
  if (r) {
    text(w, r.name, 14, white, 'bold');
    text(w, `${fmtMin(r.min)}${r.indoor ? ', binnen' : ''}${d.done ? ', gedaan' : ''}`, 12, white, 'semibold');
    const extra = r.status ? r.status.label : d.form != null ? `Vorm ${signed(d.form)}${d.rhr ? `, rust-hs ${d.rhr}` : ''}` : '';
    if (extra) text(w, extra, 12, white);
  } else {
    text(w, 'Rustdag', 14, white, 'bold');
    if (d.next) {
      text(w, `${whenNice(d.next.date)}:`, 12, white, 'semibold');
      text(w, `${d.next.name}, ${fmtMin(d.next.min)}`, 12, white);
    }
  }
  return w;
}

// iOS opent een gewone link uit een widget altijd in de browser, nooit in de app op je beginscherm.
// Via webapp:// kan het wel (niet door Apple beschreven), maar Scriptable zelf blijft daarop hangen. Opdrachten
// niet: de opdracht "Bergop" opent dat adres. Kies je in Bergop bij Widget voor "De app" (widgetOpen in je
// bewaarde plan), dan start de widget die opdracht. Parameter "web" kiest de browser, een andere Parameter
// is de naam van een eigen opdracht.
const SHORTCUT = 'Bergop';
function tapUrl() {
  const name = String(args.widgetParameter || '').trim();
  if (name.toLowerCase() === 'web') return CONFIG.appUrl;
  const own = name && name.toLowerCase() !== 'app' ? name : '';
  if (own || CONFIG.openApp) return `shortcuts://run-shortcut?name=${encodeURIComponent(own || SHORTCUT)}`;
  return name ? CONFIG.appUrl.replace('https:', 'webapp:') : CONFIG.appUrl;
}

// ---- starten ------------------------------------------------------------------------
// Het laadscript (bergop-loader.js) haalt dit bestand op en roept main() aan,
// eventueel met eigen instellingen, zoals main({ appName: 'Training' }).
async function main(opts = {}) {
  // Oudere laadscripts geven een vaste datum en tocht mee. Die negeren we: aftellen doet de widget
  // alleen naar het doel in je plan, anders blijft een oud doel staan.
  const { eventDate, countdownTo, ...rest } = opts;
  Object.assign(CONFIG, rest);
  const fam = config.widgetFamily || 'medium';
  let data = null;
  if (!config.runsInWidget) {
    const problem = await finishLogin();
    if (!problem) data = await load();
    if (problem || data.login) { await askLogin(problem || (data.blocked ? NO_ACCESS : null)); Script.complete(); return; }
    // Staat de widget op "Run Script" of op scriptable:///run/..., dan start tikken dit script in Scriptable zelf.
    // Ook dan meteen door naar de app. Net ingelogd: dan eerst laten zien dat het werkt.
    if (CONFIG.openApp && !(args.queryParameters || {}).code) { Safari.open(tapUrl()); Script.complete(); return; }
  } else data = await load();
  const widget = fam.startsWith('accessory') ? lock(data, fam) : home(data, fam);
  widget.url = data.login ? URLScheme.forRunningScript() : tapUrl(); // zonder inlog: tikken opent het script, dat om inloggen vraagt
  if (config.runsInWidget) Script.setWidget(widget);
  else await widget.presentMedium();
  Script.complete();
}
module.exports = main;
