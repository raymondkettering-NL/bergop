// Bergop-widget voor Scriptable (iPhone).
// Dezelfde opbouw als Vandaag in de app: het aftellen, in het groen wat je gedaan hebt, en een vak met je training.
// Op een rustdag staat in dat vak de eerstvolgende training, met de dag op een zwart bordje. Heeft de coach iets aangepast, dan zie je dat aan de kleur.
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
const GOAL = 'bergop.goal'; // { date, name, days, ticked }, voor als er geen internet is
const LAST = 'bergop.last'; // je trainingen van de laatste keer dat het lukte, voor als er geen internet is
// De inlogpoort, gelijk aan GATE_URL in js/gate.js. Leeg = geen poort.
const GATE = 'https://bergop-poort.raymondkettering.workers.dev';
const ACCOUNT = 'bergop.account'; // { id, name } van intervals.icu, voor de poort
const CHECKED = 'bergop.checked'; // wanneer de poort voor het laatst "ja" zei
const BLOCKED = 'bergop.blocked';
const NO_ACCESS = 'Dit account heeft geen toegang tot Bergop.';
const OLD_KEY = 'bergop.intervals.key'; // API-sleutel van oudere versies
// Dezelfde stijl als de app: wit papier met donkere inkt, en neutraal donkergrijs als je iPhone donker staat.
const C = {
  // De lijst is altijd zwart, ook in de lichte modus. De vakken zijn net als in de app een gedrukte kaart: licht papier met donkere inkt.
  paper: new Color('#1e1e1e'), text: new Color('#ededeb'), soft: new Color('#a8a8a5'), accent: new Color('#f3c31b'),
  lens: new Color('#dfe6e2'), done: new Color('#cfe5d6'), ink: new Color('#1f2a2c'), inkSoft: new Color('#46524f'),
  sign: new Color('#1c1c1c'), white: new Color('#ffffff'), chip: new Color('#1f6b41'),
  rule: new Color('#1f2a2c', 0.2), tray: new Color('#1f2a2c', 0.07), // het lijntje onder de naam, en het kader om de kleurblokken
};
// Wat de coach deed, met een eigen kleur. De app zet dit als "#kbm-st:..." in je kalender.
const STATUS = {
  aangepast: { label: 'Aangepast door de coach', short: 'aangepast', color: new Color('#824b00') },
  lichter: { label: 'Iets lichter gemaakt', short: 'lichter', color: new Color('#1f5a94') },
  extra: { label: 'Extra', short: 'extra', color: new Color('#a01a6c') },
  zwaarder: { label: 'Iets zwaarder gemaakt', short: 'zwaarder', color: new Color('#98380f') },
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
// iOS bepaalt zelf wanneer de widget ververst, 's nachts vaak later. Daarom staat er vanaf 18 uur de dag zelf:
// "Morgen" zou na middernacht niet meer kloppen.
const whenNice = (iso) => {
  if (daysTo(iso) === 1 && new Date().getHours() < 18) return 'Morgen';
  const d = parseYmd(iso);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
const todayWord = () => { const d = new Date(); return d.getHours() < 18 ? 'Vandaag' : `${DAYS[d.getDay()].replace(/^./, (x) => x.toUpperCase())} ${d.getDate()} ${MONTHS[d.getMonth()]}`; }; // 's avonds om dezelfde reden de dag zelf
// Elk half uur, en in elk geval net na middernacht: dan begint er een nieuwe dag.
const nextLook = () => { const x = new Date(); x.setHours(24, 1, 0, 0); return new Date(Math.min(Date.now() + 30 * 60e3, x.getTime())); };
const fmtMin = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}u${String(m % 60).padStart(2, '0')}`);
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Zonder "(binnen)" en zonder de duur in de naam, want die staat er al naast (showName in js/app.js).
const rawName = (name) => name.replace(/ \(binnen\)/g, '').replace(/ 1x(\d+)'/, ' $1 min').replace(/(\d+)x(\d+)'/, '$1 x $2 min').replace(/ (\d+'|\d+u\d*)(?=[ ,]|$)/, '');
// Dezelfde gewone woorden als in de app (PLAIN in js/workouts.js).
const PLAIN = [
  [/^(Z2 duur|Golfslag|Vliegwiel|Trappenhuis|Zonsopgang|Peper en zout)/, 'Rustige rit'], [/^Sweet spot/, 'Stevige blokken'], [/^(FTP-test|Drempeltest)/, 'Test van je niveau'],
  [/^Drempel /, 'Zware blokken'], [/^VO2max/, 'Korte zware blokken'], [/^HIIT/, 'Korte felle blokken'], [/^Tempo /, 'Vlotte blokken'], [/^Klimsimulatie/, 'Klimblokken'],
  [/^Oefenrit voor de FTP-test/, 'Oefenrit voor je test'], [/^Openers/, 'Losrijden'], [/^Mixrit/, 'Gevarieerde rit'], [/^Horn-test/, 'Lange klimtest'], [/^Gym: /, 'Krachttraining'],
  [/^Hardlopen/, 'Rustige loop'],
];
// De namen in goud: wie goud heeft, ziet die naam zelf.
const GOLD_PLAIN = [
  [/^(Cadansladder|Wisselslag|Eb en vloed|Vonken)/, 'Rustige rit'], [/^Uitbollen/, 'Herstelrit'], [/^(Opstap|Drempelkus|Stoempen|Dokkeren|Vroege vlucht|Vals plat|Kort en krachtig)/, 'Stevige blokken'], [/^(Snokken|Katoen geven|Tandje bijsteken)/, 'Vlotte blokken'],
  [/^(Harmonica|Pieken|Achtbaan|Eindspurt|Finale|Kermiskoers)/, 'Zware blokken'], [/^Grote longen/, 'Korte zware blokken'], [/^(Hagelbui|Vier om twee|Vliegende start|Aftellen|Chasse patate|Tank leeg)/, 'Korte felle blokken'], [/^(Haarspelden|Demarrage|Muurke)/, 'Klimblokken'], [/^Waaiers/, 'Stevig doorrijden'],
  [/^Benen wakker/, 'Losrijden'], [/^Proeverij/, 'Gevarieerde rit'], [/^Vlugge voeten/, 'Korte prikkels'], [/^(Parcoursverkenning|Proeftrapjes)/, 'Oefenrit voor je test'], [/^Trapjestest/, 'Test van je niveau'], [/^Slotklimtest/, 'Lange klimtest'], [/^Grote ronde/, 'Lange rit'], [/^Blokje om/, 'Rustige rit'], [/^De HEL-lingen/, 'Heuvelronde'],
];
const plainName = (name) => { const hit = [...PLAIN, ...GOLD_PLAIN].find(([re]) => re.test(name)); return hit ? hit[1] : name; };
const goldName = (name) => GOLD_PLAIN.map(([re]) => (name.match(re) || [])[0]).find(Boolean) || ((name.match(/^Hardlopen: (\D+?)(?= \d|$)/) || [])[1] || '').replace(/^./, (c) => c.toUpperCase());

// ---- wat je gedaan hebt ---------------------------------------------------------
// Dezelfde regels als de app (js/engine.js en js/analysis.js). Een test bewaakt dat effortOf en EFFORTS gelijk blijven.
const isRideAct = (a) => /ride|cyclocross/i.test(a.type || '');
const isRunAct = (a) => /run/i.test(a.type || '');
const isGymAct = (a) => /weight|workout|strength|yoga|pilates/i.test(a.type || '');
const isEbike = (a) => /^e(mountain)?bike/i.test(a.type || '');
const isShortRide = (a, min = 0) => isRideAct(a) && a.moving_time > 0 && a.moving_time < Math.min(1200, min > 0 ? min * 45 : 1200);
const isTrainRide = (a, min) => isRideAct(a) && !isEbike(a) && !isShortRide(a, min);
const EFFORTS = { herstel: ['Herstel', 1], duur: ['Rustig', 2], tempo: ['Vlot', 3], hard: ['Hard', 5] };
function effortOf(a) {
  const hr = a.average_heartrate; const l = a.lthr || (a.athlete_max_hr ? a.athlete_max_hr * 0.9 : null);
  if (!hr || !l) return null;
  const run = /run/i.test(a.type || ''); const calm = run ? 0.86 : 0.835; const firm = 0.945; const avg = hr / l;
  // Hoelang je boven een grens zat. Je zones in intervals.icu liggen soms net anders: een zone die de grens kruist, telt naar rato mee.
  const tops = a.icu_hr_zones || []; const secs = a.icu_hr_zone_times || []; const all = secs.reduce((x, y) => x + (y || 0), 0);
  if (tops.length && secs.length && all >= 300) {
    const above = (lim) => secs.reduce((sum, sec, i) => {
      const lo = i ? tops[i - 1] : 0; const hi = tops[i] || Infinity; const c = lim * l;
      if (!sec || lo == null || hi <= c) return sum;
      return sum + (lo >= c || hi === Infinity ? sec : i ? (sec * (hi - c)) / (hi - lo) : 0);
    }, 0) / all;
    if (above(firm) >= 0.15) return 'hard';
    if (above(calm) >= 0.4) return 'tempo';
  } else {
    if (avg > firm) return 'hard';
    if (avg > calm) return 'tempo';
  }
  return avg <= (run ? 0.72 : 0.685) ? 'herstel' : 'duur';
}
// Een kort en rustig ritje vinkt een zware of lange training niet af (isExtraAct in js/engine.js).
function extraAct(a, main) {
  if (a.role) return a.role === 'extra';
  const load = a.icu_training_load || 0; const min = (a.moving_time || 0) / 60; const hour = min ? (load * 60) / min : 0;
  if (!(min > 0) || !(load > 0) || (a.start_date_local || '') < '2026-12-29') return false;
  if (main.run) return !/^Hardlopen|^Lopen en wandelen/.test(main.raw) && isRunAct(a) && min < main.min * (/^Lange duurloop/.test(main.raw) ? 0.5 : 0.6) && hour < 75;
  const share = /^(Lange rit|Grote ronde|Blokje om)/.test(main.raw) || main.min >= 100 ? 0.5 : main.min > 0 && (main.load / main.min) * 60 >= 48 ? 0.6 : 0;
  if (!share || !isRideAct(a)) return false;
  return min < main.min * share ? hour < 48 : share === 0.6 && hour < 35;
}
// main: je training van vandaag. done: die is gedaan. extra: de langste rit of loop die je daarnaast deed.
function didToday(acts, main, ticked = false, tickedRide = false) {
  const all = (acts || []).filter((a) => (isRideAct(a) && !isShortRide(a)) || isRunAct(a)).sort((a, b) => (b.moving_time || 0) - (a.moving_time || 0));
  let own = null; let done = false; let gymMin = 0; // hoelang je echt in de gym was
  if (main && !main.ride) { done = ticked || (acts || []).some(isGymAct); gymMin = Math.max(0, ...(acts || []).filter(isGymAct).map((a) => Math.round((a.moving_time || 0) / 60))); }
  else if (main) {
    const mustRun = main.run && !/^Hardlopen|^Lopen en wandelen/.test(main.raw); // een lange of pittige loop moet je lopen
    const runOk = main.run || /^(Z2 duur|Herstelrit|Uitbollen|Cadansladder|Wisselslag|Eb en vloed|Vonken)/.test(main.raw); // een loop telt ook voor een rustige rit
    const fits = (a) => a.role === 'mine' || (!extraAct(a, main) && ((!mustRun && isTrainRide(a, main.min)) || (runOk && isRunAct(a))));
    own = all.find((a) => fits(a) && (main.run ? isRunAct(a) : isTrainRide(a))) || all.find(fits) || null;
    done = !!own || (acts || []).some(fits) || tickedRide; // of zelf afgevinkt in de app
  }
  const x = all.find((a) => a !== own);
  const facts = (a) => [a.distance ? `${(a.distance / 1000).toFixed(1).replace('.', ',')} km` : null, !isRunAct(a) && Math.round(a.total_elevation_gain || 0) ? `${Math.round(a.total_elevation_gain)} hm` : null];
  const ridden = own ? { min: Math.round((own.moving_time || 0) / 60), facts: facts(own).filter(Boolean), km: Math.round((own.distance || 0) / 1000), hm: isRunAct(own) ? 0 : Math.round(own.total_elevation_gain || 0) } : null; // je training zoals je hem deed
  if (!x) return { done, ridden, gymMin, extra: null };
  const eff = EFFORTS[effortOf(x)];
  return { done, ridden, gymMin, extra: {
    name: x.name || (isRunAct(x) ? 'Loop' : /mountain/i.test(x.type) ? 'MTB-rit' : 'Rit'), min: Math.round((x.moving_time || 0) / 60),
    color: eff ? new Color(ZONES[eff[1] - 1][1]) : null, facts: [eff ? eff[0] : null, ...facts(x)].filter(Boolean),
  } };
}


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
      if (g.blocked || (g.json && g.json.wis)) return NO_ACCESS; // leegmaken doet de app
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
    for (const k of [ACCOUNT, CHECKED, BLOCKED, LAST]) if (Keychain.contains(k)) Keychain.remove(k); // misschien een ander account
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
  for (const k of [TOKEN, GOAL, LAST, ACCOUNT, CHECKED]) if (Keychain.contains(k)) Keychain.remove(k);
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
// De feestdagen die je schema vrij houdt, gelijk aan freeDay in js/dates.js (een test bewaakt dat).
const FIXED = { '12-25': 'eerste kerstdag', '12-26': 'tweede kerstdag', '12-31': 'oudjaarsdag', '01-01': 'nieuwjaarsdag', '01-02': 'de dag na nieuwjaar' };
const MOVING = { '-2': 'Goede Vrijdag', 0: 'eerste paasdag', 1: 'tweede paasdag', 39: 'Hemelvaartsdag', 40: 'de dag na Hemelvaart', 49: 'eerste pinksterdag', 50: 'tweede pinksterdag' };
function holiday(iso) {
  if (FIXED[iso.slice(5)]) return FIXED[iso.slice(5)];
  const day = parseYmd(iso); const y = day.getFullYear();
  const a = y % 19; const b = Math.floor(y / 100); const c = y % 100;
  const x = (19 * a + b - Math.floor(b / 4) - Math.floor((8 * b + 13) / 25) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - x - (c % 4)) % 7;
  const n = x + l - 7 * Math.floor((a + 11 * x + 22 * l) / 451) + 114;
  const after = Math.round((day - new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1)) / 864e5);
  if (MOVING[after]) return MOVING[after];
  return iso === `${y}-04-${new Date(y, 3, 27).getDay() === 0 ? 26 : 27}` ? 'Koningsdag' : '';
}
// Je einddoel en tussendoelen, voor het beeld op de dag zelf.
function goalDays(s) {
  const mids = Array.isArray(s.mids) ? s.mids : s.midDate ? [{ name: s.midName, date: s.midDate, km: s.midKm }] : [];
  return [{ date: s.eventDate, name: s.eventName || s.eventShort || 'De tocht', km: s.eventKm, hm: s.eventSport === 'Run' ? 0 : s.eventHm },
    ...mids.map((m) => ({ date: m && m.date, name: (m && m.name) || 'Tussendoel', km: m && m.km, hm: m && m.sport !== 'Run' ? m.hm : 0 }))]
    .filter((x) => x.date && Number(x.km)).map((x) => ({ ...x, km: Number(x.km), hm: Number(x.hm) || 0 }));
}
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
      g = { date: s.eventDate, name: s.summitName ? `de ${s.summitName}` : s.eventShort || 'de tocht', days: goalDays(s), free: s.holidays === true, train: s.holidayTrain || [],
        ticked: Object.keys(notes[0].ticked || {}).filter((d) => notes[0].ticked[d]).slice(-14),
        tickedRide: Object.keys(notes[0].tickedRide || {}).filter((d) => notes[0].tickedRide[d]).slice(-14), roles: notes[0].actRole || {} }; // gym die je in de app zelf afvinkte
      Keychain.set(GOAL, JSON.stringify(g));
    } else if (Keychain.contains(GOAL)) Keychain.remove(GOAL); // plan gewist
  } catch (e) { /* dan de vorige keer */ }
  if (!g && Keychain.contains(GOAL)) g = JSON.parse(Keychain.get(GOAL));
  if (g) { CONFIG.eventDate = g.date; CONFIG.countdownTo = g.name; }
  return g || {};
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
  const top = Math.min(130, Math.max(80, ...steps.map((s) => (s.from != null ? Math.max(s.from, s.to) : s.p)))); // het hoogste blok vult de hoogte
  // Net als in de app: afgeronde blokken in een zacht kader. Is het te laag, dan alleen de blokken.
  const boxed = h >= 26; const px = boxed ? 9 : 0; const py = boxed ? 7 : 0; const iw = w - 2 * px; const base = h - py; const ih = h - 2 * py;
  const block = (x, y, bw, bh, r, color) => { const p = new Path(); p.addRoundedRect(new Rect(x, y, bw, bh), r, r); ctx.addPath(p); ctx.setFillColor(color); ctx.fillPath(); };
  if (boxed) block(0, 0, w, h, 9, C.tray);
  const y = (p) => base - (Math.min(p, top) / top) * ih;
  let x = px;
  for (const s of steps) {
    const sw = (s.m / total) * iw; const bw = Math.max(1.5, sw - 1.6);
    if (s.from != null) {
      // Een oplopend blok: een schuine bovenkant, met de kleur per zone.
      const at = (f) => s.from + (s.to - s.from) * f;
      const cuts = [0, ...ZONES.map(([max]) => (max - s.from) / ((s.to - s.from) || 1)).filter((f) => f > 0 && f < 1).sort((a, b) => a - b), 1];
      for (let i = 1; i < cuts.length; i++) {
        const [a, b] = [cuts[i - 1], cuts[i]]; const p = new Path();
        p.move(new Point(x + bw * a, base)); p.addLine(new Point(x + bw * a, y(at(a)))); p.addLine(new Point(x + bw * b, y(at(b)))); p.addLine(new Point(x + bw * b, base)); p.closeSubpath();
        ctx.addPath(p); ctx.setFillColor(zoneColor(at((a + b) / 2))); ctx.fillPath();
      }
    } else block(x, y(s.p), bw, base - y(s.p), Math.min(3, bw / 2, (base - y(s.p)) / 2), zoneColor(s.p));
    x += sw;
  }
  return ctx.getImage();
}

// ---- gegevens -------------------------------------------------------------------
function session(e) {
  const desc = e.description || '';
  const st = (desc.match(/#kbm-st:(\w+)/) || [])[1];
  const real = ((desc.match(/^#kbm-naam:(.+)$/m) || [])[1] || '').trim(); const full = real || (e.name || '').trim(); // in de kalender staat een gewone titel, de training zelf staat in de omschrijving
  const raw = rawName(full || 'Training').trim(); const plain = plainName(raw) === 'Lange rit' && /^(Lange rit|Grote ronde) \d+'/.test(full || '') ? 'Rustige rit' : plainName(raw); // onder een uur is hij niet lang, net als in de app
  const gold = real && e.name === real.replace(/ \(binnen\)$/, '') ? goldName(raw) : ''; // alleen met goud staat de naam van de training in de titel
  return {
    date: (e.start_date_local || '').slice(0, 10),
    name: gold || plain, sort: gold ? plain : '', raw,
    indoor: /\(binnen\)/i.test(full),
    min: Math.round((e.moving_time || 0) / 60), load: e.icu_training_load || 0,
    desc,
    steps: parseSteps(desc),
    status: STATUS[st] || null,
    why: ((desc.match(/^Coach: (.+)$/m) || [])[1] || '').trim(),
    ride: /Ride|Run/.test(e.type || ''), // een loop staat op de plek van de rit
    run: /Run/.test(e.type || ''),
    gym: /^Gym/.test(full),
  };
}

const NEED_LOGIN = { error: 'Tik hier om in te loggen met intervals.icu.', login: true };

function asOf(at) {
  const d = new Date(at); const n = -daysTo(ymd(d));
  return n === 0 ? `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` : n === 1 ? 'gisteren' : `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
async function load() {
  const key = Keychain.contains(TOKEN) ? Keychain.get(TOKEN) : null;
  const blocked = { error: NO_ACCESS, login: true, blocked: true };
  if (!key) return Keychain.contains(BLOCKED) ? blocked : NEED_LOGIN;
  if (!await mayUse(key)) return blocked;
  const goal = await loadGoal(key);
  const now = new Date();
  const from = ymd(now);
  let raw;
  try {
    const events = await get(`events?oldest=${from}&newest=${ymd(addDays(now, 21))}`, key);
    const acts = await get(`activities?oldest=${from}&newest=${from}`, key);
    raw = { at: Date.now(), acts: acts || [], events: (events || []).filter((e) => e.category === 'WORKOUT')
      .map((e) => ({ start_date_local: e.start_date_local, name: e.name, type: e.type, moving_time: e.moving_time, description: e.description })) };
    Keychain.set(LAST, JSON.stringify(raw));
  } catch (e) {
    if (e.login) {
      CONFIG.eventDate = ''; for (const k of [GOAL, LAST]) if (Keychain.contains(k)) Keychain.remove(k); // uitgelogd: niet meer aftellen
      return NEED_LOGIN;
    }
    // Geen internet: je plan van de laatste keer, met erbij van wanneer het is. Na een week is het te oud.
    try { raw = JSON.parse(Keychain.get(LAST)); } catch (x) { raw = null; }
    if (!raw || Date.now() - raw.at > 7 * 864e5) return { error: 'intervals.icu is niet bereikbaar.' };
    raw.stale = true;
  }
  const work = raw.events.map(session).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : Number(b.ride) - Number(a.ride)));
  const acts = (ymd(new Date(raw.at)) === from ? raw.acts : []).map((a) => ((goal.roles || {})[a.id] ? { ...a, role: goal.roles[a.id] } : a)); // wat je gisteren deed, is niet van vandaag
  const todays = work.filter((s) => s.date === from);
  const ride = todays.find((s) => s.ride) || todays[0] || null;
  const next = work.find((s) => s.date > from && s.ride) || work.find((s) => s.date > from) || null;
  const others = todays.filter((s) => s !== ride);
  const ticked = (goal.ticked || []).includes(from);
  const did = didToday(acts, ride, ticked, (goal.tickedRide || []).includes(from));
  // Je rit is klaar, maar je gym van vandaag nog niet.
  const gymLeft = did.done && !ticked && !acts.some(isGymAct) ? others.find((s) => s.gym) || null : null;
  const race = (did.done ? did.ridden : !did.extra) ? (goal.days || []).find((g) => g.date === from) || null : null;
  return { ride, others, next, ...did, gymLeft, race, holiday: goal.free && !(goal.train || []).includes(holiday(from)) ? holiday(from) : '', asOf: raw.stale ? asOf(raw.at) : '' };
}

// ---- bouwstenen -----------------------------------------------------------------
function text(stack, s, size, color, weight = 'regular', lines = 1) {
  const t = stack.addText(s);
  // De smalle letter is voor het woordmerk en het aftellen. Namen en tijden staan in de gewone letter, net als in de app.
  t.font = weight === 'title' ? new Font('AvenirNextCondensed-Bold', size) : weight === 'bold' ? Font.boldSystemFont(size) : weight === 'semibold' ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  t.textColor = color;
  t.lineLimit = lines;
  t.minimumScaleFactor = 0.75;
  return t;
}

function profile(w, s, pw, ph) {
  if (!s || !s.steps.length || ph < 10) return; // te laag om iets te zien
  const img = profileImage(s.steps, pw, ph);
  if (!img) return;
  const im = w.addImage(img); im.imageSize = new Size(pw, ph); im.resizable = true;
}

// De B uit het logo, met het weggetje (de vorm staat in js/brand.js), als plaatje van 10,5 bij 19,25 punten: vier
// pixels per punt, met onder de B lege ruimte zodat hij op dezelfde regel staat als "ergop".
const LOGO_B = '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';
function wordmark(row) {
  let logo = null;
  if (CONFIG.appName === 'Bergop') try { logo = Image.fromData(Data.fromBase64String(LOGO_B)); } catch { /* dan gewoon de letter */ }
  if (logo) { const im = row.addImage(logo); im.imageSize = new Size(10.5, 19.25); row.addSpacer(1); } else text(row, CONFIG.appName.slice(0, 1), 17, C.accent, 'title');
  text(row, CONFIG.appName.slice(1), 17, C.text, 'title');
}
const EDGE = 7; // de zwarte rand om de vakken
// Past de inhoud niet, dan snijdt iOS boven en onder een stuk af, en dan is de rand weg. Daarom krijgt het
// profiel precies de hoogte die overblijft. Regelhoogtes zoals op de iPhone, met wat speling.
const TITLE = 1.37; const SYS = 1.2; const FLEX = 8; const SLACK = 4;
const HEAD = 9 + 17 * TITLE + 4;
// De vakken samen in één lijst met ronde hoeken.
function frame(w) { const b = w.addStack(); b.layoutVertically(); b.cornerRadius = 16; return b; }
// Een vak over de volle breedte. De rij met een lege ruimte erin duwt het vak tot aan beide randen.
function panel(w, color, top, bottom) {
  const s = w.addStack(); s.layoutVertically();
  if (color) s.backgroundColor = color;
  s.setPadding(top, 16 - EDGE, bottom, 16 - EDGE);
  return s;
}
const mins = (m) => (m ? fmtMin(m) : '');
function titleRow(s, name, min, size, lines = 1) {
  const row = s.addStack(); row.centerAlignContent();
  text(row, name, size, C.ink, 'semibold', lines);
  row.addSpacer();
  if (min) { row.addSpacer(8); text(row, min, size, C.ink, 'semibold'); }
}
function rule(s, width) { s.addSpacer(6); const l = s.addStack(); l.size = new Size(width, 1); l.backgroundColor = C.rule; s.addSpacer(6); }
const RULE = 13; const NAME = 17; // de hoogte van het lijntje met wat lucht, en van een regel met een naam
// Een klein bordje: groen voor gedaan, zwart voor de dag, net als je doelen in de berg.
function plate(row, label, color, size, radius) {
  const s = row.addStack(); s.backgroundColor = color; s.cornerRadius = radius; s.setPadding(1, 6, 1, 6);
  text(s, label, size, C.white, 'semibold');
}
const doneChip = (row) => { row.addSpacer(6); plate(row, 'gedaan', C.chip, 11, 5); };

// Buiten je schema gereden of gelopen, met de soort op je hartslag.
// Op één regel van de kleine widget is geen plek voor "3 x 12 min".
const brief = (name) => name.replace(/ \d+ x \d.*$/, '');
function didPanel(w, x, small, room, more = false) {
  const s = panel(w, C.done, small && !more ? 7 : 5, small && !more ? 8 : 6);
  if (small && more) {
    text(s, brief(x.name), 14, C.ink, 'semibold');
    const row = s.addStack(); row.centerAlignContent();
    text(row, mins(x.min), 12, C.inkSoft, 'semibold'); doneChip(row); row.addSpacer();
    return;
  }
  if (small) {
    text(s, x.name, 14, C.ink, 'semibold', 2);
    text(s, mins(x.min), 14, C.ink, 'semibold');
    s.addSpacer();
  } else { titleRow(s, x.name, mins(x.min), 14); s.addSpacer(2); }
  const row = s.addStack(); row.centerAlignContent();
  if (x.color) { const b = row.addStack(); b.size = new Size(9, 9); b.backgroundColor = x.color; b.cornerRadius = 1; row.addSpacer(5); }
  const facts = small ? x.facts.slice(0, 1) : x.facts;
  if (facts.length) text(row, facts.join(', '), 12, C.inkSoft, 'semibold');
  if (facts.length) doneChip(row); else plate(row, 'gedaan', C.chip, 11, 5);
  row.addSpacer();
}

// Je training in één regel met het profiel eronder. when: hij is niet vandaag, dan staat de dag op een zwart bordje.
function nextPanel(w, n, { when = null, done = false, width, ph, small = false, large = false, room, lines = 2, above = 0 }) {
  const s = panel(w, done ? C.done : C.lens, 6, small && room < 158 ? 5 : 8);
  if (small) {
    if (when) { const top = s.addStack(); plate(top, cap(when), C.sign, 11, 5); top.addSpacer(); text(top, mins(n.min), 12, C.inkSoft, 'semibold'); s.addSpacer(3); }
    // Is er plek voor het profiel, dan staat de naam op één regel.
    const ph = Math.min(40, Math.floor(room - HEAD - EDGE - SLACK - FLEX - above - (14 + 13 * SYS + 2 + 3 + NAME)));
    const lift = when && above && n.steps.length && ph >= 14;
    const one = lift || lines === 1 || room < 158;
    titleRow(s, one ? brief(n.name) : n.name, '', 14, one ? 1 : 2);
    if (lift) { s.addSpacer(); profile(s, n, width, ph); return; }
    if (!when) text(s, mins(n.min), 12, C.inkSoft, 'semibold');
    s.addSpacer();
    return;
  }
  const row = s.addStack(); row.centerAlignContent();
  if (when) { plate(row, cap(when), C.sign, 12, 5); row.addSpacer(7); }
  text(row, n.steps.length ? brief(n.name) : n.name, 14, C.ink, 'semibold'); // de blokken zie je in het profiel: zo staat er maar één tijd
  if (done) doneChip(row);
  row.addSpacer(); row.addSpacer(8);
  text(row, mins(n.min), 14, C.ink, 'semibold');
  if (!large) { s.addSpacer(); profile(s, n, width, ph); return; }
  rule(s, width); s.addSpacer(6);
  if (n.steps.length) { profile(s, n, width, ph); s.addSpacer(12); }
  const note = noteOf(n);
  if (note) text(s, note, 13, C.inkSoft, 'regular', 4);
  s.addSpacer();
}
// Eerste regel uitleg uit de omschrijving (geen stappen, geen coachregel, geen markering).
const noteOf = (r) => r.desc.split('\n').map((x) => x.trim())
  .find((x) => x && !x.startsWith('-') && !/^\d+x$/.test(x) && !x.includes('#kbm') && !x.startsWith('Coach:') && x.length > 25);

// Breedte van de inhoud (widget min de rand van 16 aan elke kant), zodat het profiel precies
// even breed is als de tekst erboven. Maten van Apple per schermformaat; onbekend: geschat.
const SIZES = [ // [schermbreedte, schermhoogte, klein, middel]
  [440, 956, 170, 364], [430, 932, 170, 364], [428, 926, 170, 364], [414, 896, 169, 360],
  [414, 736, 159, 348], [402, 874, 164, 349], [393, 852, 158, 338], [390, 844, 158, 338],
  [375, 812, 155, 329], [360, 780, 155, 329], [375, 667, 148, 321], [320, 568, 141, 292],
];
function contentWidth(fam) {
  const s = Device.screenSize();
  const sw = Math.round(Math.min(s.width, s.height)); const sh = Math.round(Math.max(s.width, s.height));
  const hit = SIZES.find(([w, h]) => w === sw && h === sh) || SIZES.find(([w]) => w <= sw) || SIZES[SIZES.length - 1];
  return (fam === 'small' ? hit[2] : hit[3]) - 32;
}

// ---- beginscherm ------------------------------------------------------------------
// Eén regel: de dag, de naam en de duur. Zo passen er twee onder wat je al deed.
function slimPanel(w, n, { when = null, done = false, room, last = false }) {
  const size = room < 164 ? 12 : 13;
  const s = panel(w, done ? C.done : C.lens, 4, 4);
  const row = s.addStack(); row.centerAlignContent();
  if (when) { plate(row, cap(when), C.sign, 12, 5); row.addSpacer(7); }
  text(row, n.name, size, C.ink, 'semibold');
  if (done) doneChip(row);
  row.addSpacer(); row.addSpacer(8);
  text(row, mins(n.min), size, C.ink, 'semibold');
  if (last) s.addSpacer();
}
const hms = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const kms = (n) => String(n).replace('.', ',');
// De berg op de dag van je doel, met het weggetje uit het logo naar de top.
function mountain(w, h) {
  const ctx = new DrawContext(); ctx.size = new Size(w, h); ctx.opaque = false; ctx.respectScreenScale = true;
  const shape = (color, pts) => {
    const p = new Path(); pts.forEach(([x, y], i) => (i ? p.addLine(new Point(x * w, y * h)) : p.move(new Point(x * w, y * h)))); p.closeSubpath();
    ctx.addPath(p); ctx.setFillColor(color); ctx.fillPath();
  };
  shape(C.ink, [[0, 1], [0.16, 0.7], [0.26, 0.76], [0.6, 0.04], [0.74, 0.32], [0.82, 0.26], [1, 0.56], [1, 1]]);
  const left = []; const right = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40; const x = 0.44 + 0.16 * t + 0.15 * (1 - t) * Math.sin(t * 10); const half = 0.045 * (1 - t) + 0.006;
    left.push([x - half, 1 - 0.9 * t]); right.unshift([x + half, 1 - 0.9 * t]);
  }
  shape(C.accent, [...left, ...right]);
  return ctx.getImage();
}
// De dag waar je voor traint: een geel bord met je kilometers en hoogtemeters, en de berg. Na afloop staan
// je eigen kilometers, hoogtemeters en tijd erop.
function racePanel(w, g, d, { small, large, room, wide }) {
  const did = d.done ? d.ridden : null; const tight = room < 158;
  const s = w.addStack(); s.layoutVertically(); s.backgroundColor = C.accent;
  // Klein: de naam over de volle breedte, met de berg naast de getallen. Anders staat alles links van de berg.
  const over = small ? panel(s, null, 7, 0) : null;
  if (small) s.addSpacer();
  const top = s.addStack(); top.bottomAlignContent();
  const col = top.addStack(); col.layoutVertically(); col.setPadding(small ? 0 : 8, 16 - EDGE, 8, 0);
  const kop = over || col;
  text(kop, g.name, small ? (tight ? 15 : 17) : 22, C.ink, 'title');
  if (did) { const row = kop.addStack(); row.centerAlignContent(); text(row, mins(did.min), 13, C.ink, 'semibold'); doneChip(row); }
  if (large) col.addSpacer(16); else if (!small) col.addSpacer();
  const big = small ? (tight ? 20 : room < 164 ? 23 : 26) - (did ? 6 : 0) : large ? 52 : (tight ? 36 : 44) - (did ? 12 : 0);
  const num = (row, n, unit) => {
    text(row, n, big, C.ink, 'title'); row.addSpacer(small ? 2 : 4);
    const u = row.addStack(); u.setPadding(0, 0, Math.round(big * 0.2), 0); text(u, unit, small ? 12 : 17, C.ink, 'semibold'); // op dezelfde regel als het getal
  };
  const line = () => { const row = col.addStack(); row.bottomAlignContent(); return row; };
  const { km, hm } = did && did.km ? did : g;
  const row = line(); num(row, kms(km), 'km');
  if (hm) { if (!small) row.addSpacer(16); num(small ? line() : row, hms(hm), 'hm'); }
  top.addSpacer();
  const berg = (to, bw, bh) => { const im = to.addImage(mountain(bw, bh)); im.imageSize = new Size(bw, bh); };
  if (!large) { berg(top, small ? 58 : 104, small ? 46 : 78); return; }
  const note = !did && d.ride ? noteOf(d.ride) : '';
  if (note) { const p = panel(s, null, 0, 0); text(p, note, 15, C.ink, 'regular', 5); }
  s.addSpacer();
  berg(s, wide, 120);
}
function home(d, fam) {
  const small = fam === 'small'; const large = fam === 'large';
  const width = contentWidth(fam);
  const room = contentWidth('small') + 32; // klein is vierkant, en middel is even hoog
  const forProfile = (used) => Math.floor(Math.min(60, room - HEAD - EDGE - SLACK - FLEX - used)); // wat er overblijft voor het profiel
  const w = new ListWidget();
  w.backgroundColor = C.paper;
  w.setPadding(0, EDGE, EDGE, EDGE);
  w.url = CONFIG.appUrl;
  w.refreshAfterDate = nextLook();

  // Kop: het woordmerk en het aftellen, met het getal groot zoals in de app.
  const head = w.addStack(); head.setPadding(9, 16 - EDGE, 4, 16 - EDGE); head.centerAlignContent();
  wordmark(head);
  head.addSpacer();
  const left = daysTo(CONFIG.eventDate);
  if (d.asOf) text(head, small ? `van ${d.asOf}` : `Stand van ${d.asOf}`, 12, C.soft, 'semibold');
  else if (left === 0) text(head, small ? 'Vandaag' : `Vandaag ${CONFIG.countdownTo}`, 13, C.accent, 'semibold');
  else if (left > 0) {
    text(head, `${left}`, 17, C.text, 'title'); head.addSpacer(4);
    const unit = left === 1 ? 'dag' : 'dagen';
    text(head, small ? unit : `${unit} tot ${CONFIG.countdownTo}`, 12, C.accent, 'semibold');
  }

  if (d.error) {
    const s = panel(w, null, 4, 14);
    text(s, d.error, 13, C.soft, 'regular', 3);
    s.addSpacer();
    return w;
  }

  if (d.race) { racePanel(frame(w), d.race, d, { small, large, room, wide: width + 32 - 2 * EDGE }); return w; }

  const r = d.ride;
  const mine = r && d.done ? { name: r.name, min: d.gymMin || r.min, facts: r.ride && !r.run ? [r.indoor ? 'Binnen' : 'Buiten'] : [], ...d.ridden } : null;
  // Wat er nog komt: je training of gym van vandaag, en anders je eerstvolgende training.
  const todo = r && !d.done ? r : d.gymLeft;
  const n = todo || d.next;
  const when = !todo ? n && whenNice(n.date) : todo === r ? null : lower(todayWord());
  const line = 14 + NAME;

  // Je hebt vandaag al iets gedaan: dat staat groen bovenaan, met eronder wat er nog komt.
  if (d.extra || mine) {
    const box = frame(w);
    didPanel(box, d.extra || mine, small, room, !!n);
    const used = 11 + NAME + 2 + 11 * SYS + 2 + line;
    // Twee dingen gedaan, of er komt nog gym: dan passen er twee regels onder, als het scherm hoog genoeg is.
    const two = !small && !large && room >= 158;
    const gym = todo && !todo.ride && d.next;
    if (two && (d.extra && mine ? n : gym)) {
      slimPanel(box, d.extra && mine ? r : todo, { done: !!(d.extra && mine), when: d.extra && mine ? null : lower(todayWord()), room });
      slimPanel(box, d.extra && mine ? n : d.next, { when: d.extra && mine ? when : whenNice(d.next.date), room, last: true });
      return w;
    }
    if (d.extra && mine && !small) {
      if (!large) { nextPanel(box, r, { done: true, width, ph: forProfile(used), room }); return w; } // middel is dan vol
      didPanel(box, mine, small, room);
    }
    if (n) nextPanel(box, n, { when, width, ph: large ? 96 : forProfile(used), small, large, room, lines: 1 });
    return w;
  }

  // Rustdag of gymdag: eerst je dag, dan het vak met je eerstvolgende training.
  if (!r || (!r.ride && d.next)) {
    const s = panel(w, null, 1, 6); // de regel houdt lucht boven het lichte vak
    if (r) {
      const row = s.addStack(); row.centerAlignContent();
      text(row, r.name, small ? 14 : 16, C.text, 'semibold'); row.addSpacer();
      if (!small) { row.addSpacer(8); text(row, mins(r.min), 16, C.text, 'semibold'); }
      text(s, small ? `${todayWord()}, ${mins(r.min)}` : [todayWord(), ...d.others.map((o) => `ook ${lower(o.name)}`)].join(', '), 13, C.soft);
    } else {
      text(s, d.holiday ? 'Vrij' : 'Rustdag', 16, C.text, 'semibold');
      if (!small) text(s, d.holiday ? `${cap(d.holiday)}. Er hoeft niets.` : 'Wandelen, wat matoefeningen, en vroeg naar bed.', 13, C.soft);
      if (!small) s.addSpacer(4);
      else if (d.holiday || !d.next) text(s, d.holiday ? cap(d.holiday) : 'Vroeg naar bed.', 13, C.soft);
    }
    if (d.next) nextPanel(frame(w), d.next, { when: whenNice(d.next.date), width, ph: large ? 96 : forProfile(7 + (r ? 0 : 4) + 16 * SYS + 13 * SYS + line), small, large, room, lines: r || d.holiday ? 1 : 2, above: r || d.holiday ? 7 + 16 * SYS + 13 * SYS : 7 + 16 * SYS });
    else w.addSpacer();
    return w;
  }

  // Je training van vandaag: naam en duur, waar, en het profiel.
  const s = panel(frame(w), C.lens, small ? 7 : 8, small ? 8 : 10);
  const gym = d.others.some((o) => o.gym);
  if (small) { // eerst de dag, dan de naam: net als in de grote
    const top = s.addStack(); top.centerAlignContent(); plate(top, todayWord(), C.sign, 11, 5); top.addSpacer(); text(top, mins(r.min), 12, C.inkSoft, 'semibold');
    s.addSpacer(4); titleRow(s, r.name, '', 14, 2);
  } else {
    const top = s.addStack(); top.centerAlignContent();
    plate(top, todayWord(), C.sign, 12, 5); top.addSpacer(8); text(top, r.name, 14, C.ink, 'semibold');
    top.addSpacer(); top.addSpacer(8); text(top, mins(r.min), 14, C.ink, 'semibold');
    rule(s, width);
  }
  const meta = s.addStack(); meta.centerAlignContent();
  const where = small ? '' : r.ride && !r.run ? (r.indoor ? 'Binnen' : 'Buiten') : '';
  const kind = [!small && !gym && r.sort, where].filter(Boolean).join(', ').replace(/, B/, ', b');
  const about = !gym ? kind : where ? `${where}, en gym` : 'Ook gym';
  if (about) text(meta, about, 13, C.inkSoft, 'semibold');
  if (r.status) { if (about) meta.addSpacer(8); text(meta, r.status.short, 13, r.status.color, 'bold'); }
  meta.addSpacer();
  if (large) s.addSpacer(12); else s.addSpacer();
  profile(s, r, width, large ? 96 : forProfile(small ? 19 + 2 * 14 * SYS + 11 * SYS + 2 + (about || r.status ? 13 * SYS : 0) : 18 + NAME + RULE + (about || r.status ? 13 * SYS : 0)));

  if (large) {
    s.addSpacer(12);
    if (r.status) {
      text(s, r.status.label, 13, r.status.color, 'bold');
      if (r.why) text(s, r.why, 13, C.inkSoft, 'regular', 3);
      s.addSpacer(8);
    }
    const note = noteOf(r);
    if (note) text(s, note, 13, C.inkSoft, 'regular', 4);
    if (d.others.length) { s.addSpacer(6); text(s, `Ook vandaag: ${d.others.map((o) => o.name).join(', ')}`, 13, C.inkSoft, 'regular', 2); }
    s.addSpacer();
  }
  return w;
}

// ---- toegangsscherm ---------------------------------------------------------------
// iOS kleurt deze zelf; je kiest alleen wat er staat.
function lock(d, fam) {
  const w = new ListWidget();
  w.url = CONFIG.appUrl;
  w.refreshAfterDate = nextLook();
  const white = Color.white();
  // Wat je buiten je schema deed gaat voor, tenzij je training van vandaag nog komt.
  const x = d.extra && (!d.ride || d.done) ? d.extra : null;
  const r = d.ride;

  if (fam === 'accessoryInline') {
    if (d.error) text(w, d.login ? `${CONFIG.appName}: log in` : `${CONFIG.appName}: geen verbinding`, 12, white);
    else if (x && !r) text(w, `${x.name}, ${fmtMin(x.min)}, gedaan`, 12, white);
    else if (r) text(w, `${r.name}, ${fmtMin(r.min)}${d.done ? ', gedaan' : ''}`, 12, white);
    else text(w, d.next ? `${d.holiday ? 'Vrij' : 'Rust'}. ${whenNice(d.next.date)}: ${d.next.name}` : d.holiday ? cap(d.holiday) : 'Rustdag', 12, white);
    return w;
  }

  if (fam === 'accessoryCircular') {
    w.addAccessoryWidgetBackground = true;
    const big = d.race && !d.done ? kms(d.race.km) : r ? `${r.min}` : CONFIG.eventDate ? `${Math.max(0, daysTo(CONFIG.eventDate))}` : '–';
    const unit = d.race && !d.done ? 'km' : r ? (d.done ? 'klaar' : 'min') : 'dagen';
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    const a = text(s, big, 20, white, 'bold'); a.centerAlignText();
    const b = text(s, unit, 10, white, 'semibold'); b.centerAlignText();
    return w;
  }

  // accessoryRectangular
  const old = d.asOf ? `Stand van ${d.asOf}` : '';
  if (d.error) { text(w, CONFIG.appName, 13, white, 'bold'); text(w, d.error, 12, white, 'regular', 2); return w; }
  if (d.race && !d.done) {
    text(w, d.race.name, 14, white, 'bold');
    text(w, `${kms(d.race.km)} km${d.race.hm ? `, ${hms(d.race.hm)} hm` : ''}`, 12, white, 'semibold');
    return w;
  }
  if (x && !r) {
    text(w, x.name, 14, white, 'bold');
    text(w, `${fmtMin(x.min)}, gedaan`, 12, white, 'semibold');
    if (d.next) text(w, `${whenNice(d.next.date)}: ${d.next.name}`, 12, white);
  } else if (r) {
    text(w, r.name, 14, white, 'bold');
    text(w, `${fmtMin(r.min)}${r.indoor ? ', binnen' : ''}${d.done ? ', gedaan' : ''}`, 12, white, 'semibold');
    const left = daysTo(CONFIG.eventDate);
    const extra = old || (d.done && d.next ? `${whenNice(d.next.date)}: ${d.next.name}` : '') || (r.status ? r.status.label : left > 0 ? `${left} ${left === 1 ? 'dag' : 'dagen'} tot ${CONFIG.countdownTo}` : '');
    if (extra) text(w, extra, 12, white);
  } else {
    text(w, d.holiday ? cap(d.holiday) : 'Rustdag', 14, white, 'bold');
    if (d.next) {
      text(w, `${whenNice(d.next.date)}:`, 12, white, 'semibold');
      text(w, `${d.next.name}, ${fmtMin(d.next.min)}`, 12, white);
    }
  }
  return w;
}

// iOS opent een gewone link uit een widget altijd in de browser, nooit in de app op je beginscherm.
// Scriptable kan het adres webapp:// niet openen. Een tik opent Bergop daarom in de browser.
// Vul je bij Parameter een naam in, dan start de opdracht met die naam in Opdrachten ("web" en "app" tellen niet als naam).
function tapUrl() {
  const name = String(args.widgetParameter || '').trim();
  return !name || /^(web|app)$/i.test(name) ? CONFIG.appUrl : `shortcuts://run-shortcut?name=${encodeURIComponent(name)}`;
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
  } else data = await load();
  const widget = fam.startsWith('accessory') ? lock(data, fam) : home(data, fam);
  widget.url = data.login ? URLScheme.forRunningScript() : tapUrl(); // zonder inlog: tikken opent het script, dat om inloggen vraagt
  if (config.runsInWidget) Script.setWidget(widget);
  else await widget.presentMedium();
  Script.complete();
}
module.exports = main;
