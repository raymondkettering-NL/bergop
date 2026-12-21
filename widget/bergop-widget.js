// Bergop-widget voor Scriptable (iPhone).
// Laat je training van vandaag zien, met het profiel in zonekleuren en het aftellen tot je tocht.
// Leest je intervals.icu-kalender; je API-sleutel blijft in de sleutelhanger van Scriptable.
//
// Zo zet je hem neer:
// 1. Installeer Scriptable uit de App Store (gratis).
// 2. Maak in Scriptable een nieuw script, plak deze tekst erin en noem het "Bergop".
// 3. Tik op afspelen: de eerste keer vraagt hij je API-sleutel (intervals.icu, Settings, Developer Settings).
// 4. Houd je beginscherm ingedrukt, voeg een Scriptable-widget toe (klein, middel of groot),
//    tik erop en kies bij Script "Bergop".

// ---- Pas dit aan als je wilt --------------------------------------------------
const CONFIG = {
  appName: 'Bergop',
  eventName: 'Kitzbühel',
  eventDate: '2027-09-05',
  countdownTo: 'de Horn', // "dagen tot de Horn"
  athleteId: '0', // 0 = het account van de sleutel
  appUrl: 'https://raymondkettering-nl.github.io/bergop/',
};
// --------------------------------------------------------------------------------

const KEY = 'bergop.intervals.key';
const C = {
  bgTop: new Color('#0e1b22'), bgBottom: new Color('#15303a'),
  text: new Color('#ffffff'), soft: new Color('#a9bfbc'), gold: new Color('#f5c84c'), ok: new Color('#6fd39a'),
  grid: new Color('#ffffff', 0.12),
};
// Dezelfde zones en kleuren als in de app.
const ZONES = [[55, '#9aa5a8'], [75, '#3d7fc1'], [87, '#3e9a62'], [94, '#e0b321'], [105, '#e07b24'], [120, '#d2412f'], [Infinity, '#7b4bb4']];
const zoneColor = (p) => new Color(ZONES.find(([max]) => p <= max)[1]);

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const daysTo = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  const a = new Date(); a.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d) - a) / 864e5);
};
const fmtMin = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}u${String(m % 60).padStart(2, '0')}`);

// ---- sleutel -----------------------------------------------------------------
async function apiKey() {
  if (Keychain.contains(KEY)) return Keychain.get(KEY);
  if (!config.runsInApp) return null;
  const a = new Alert();
  a.title = 'Je intervals.icu-sleutel';
  a.message = 'intervals.icu, Settings, Developer Settings, API key. Hij blijft op deze telefoon.';
  a.addSecureTextField('API-sleutel', '');
  a.addAction('Bewaren');
  a.addCancelAction('Annuleren');
  if ((await a.present()) !== 0) return null;
  const k = a.textFieldValue(0).trim();
  if (k) Keychain.set(KEY, k);
  return k || null;
}

async function get(path, key) {
  const r = new Request(`https://intervals.icu/api/v1/athlete/${CONFIG.athleteId}/${path}`);
  r.headers = { Authorization: `Basic ${Data.fromString(`API_KEY:${key}`).toBase64String()}` };
  return r.loadJSON();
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
  const ctx = new DrawContext();
  ctx.size = new Size(w, h);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  const total = steps.reduce((a, s) => a + s.m, 0);
  if (!total) return null;
  const top = 130; // %FTP bovenaan
  const y = (p) => h - (Math.min(p, top) / top) * h;
  // FTP-lijn
  ctx.setFillColor(C.grid);
  ctx.fillRect(new Rect(0, y(100), w, 1));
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
async function load() {
  const key = await apiKey();
  if (!key) return { error: 'Open Bergop in Scriptable en vul je sleutel in.' };
  const today = new Date();
  const from = ymd(today); const to = ymd(addDays(today, 1));
  try {
    const events = await get(`events?oldest=${from}&newest=${to}`, key);
    const acts = await get(`activities?oldest=${from}&newest=${from}`, key);
    const work = (events || []).filter((e) => e.category === 'WORKOUT');
    const todayW = work.filter((e) => (e.start_date_local || '').startsWith(from));
    const tomorrowW = work.filter((e) => (e.start_date_local || '').startsWith(to));
    const ride = todayW.find((e) => /Ride/.test(e.type || '')) || todayW[0] || null;
    const done = (acts || []).some((a) => /Ride/.test(a.type || ''));
    return { ride, others: todayW.filter((e) => e !== ride), tomorrow: tomorrowW.find((e) => /Ride/.test(e.type || '')) || tomorrowW[0] || null, done };
  } catch (e) {
    return { error: 'intervals.icu is niet bereikbaar.' };
  }
}

// ---- widget ---------------------------------------------------------------------
function text(stack, s, size, color, weight = 'regular', lines = 1) {
  const t = stack.addText(s);
  t.font = weight === 'bold' ? Font.boldSystemFont(size) : weight === 'semibold' ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  t.textColor = color;
  t.lineLimit = lines;
  t.minimumScaleFactor = 0.75;
  return t;
}

async function build(d) {
  const fam = config.widgetFamily || 'medium';
  const w = new ListWidget();
  const g = new LinearGradient();
  g.colors = [C.bgTop, C.bgBottom]; g.locations = [0, 1];
  w.backgroundGradient = g;
  w.setPadding(14, 16, 14, 16);
  w.url = CONFIG.appUrl;
  w.refreshAfterDate = new Date(Date.now() + 30 * 60e3);

  // Kop: naam van de app en het aftellen.
  const head = w.addStack(); head.centerAlignContent();
  text(head, CONFIG.appName, 12, C.gold, 'bold');
  head.addSpacer();
  const left = daysTo(CONFIG.eventDate);
  if (left >= 0) text(head, fam === 'small' ? `${left} d` : `${left} dagen tot ${CONFIG.countdownTo}`, 12, C.soft, 'semibold');
  w.addSpacer(fam === 'small' ? 6 : 8);

  if (d.error) {
    text(w, d.error, 13, C.soft, 'regular', 3);
    w.addSpacer();
    return w;
  }

  const r = d.ride;
  if (!r) {
    text(w, 'Rustdag', fam === 'small' ? 20 : 24, C.text, 'bold');
    text(w, 'Wandelen, de mat, en vroeg naar bed.', 13, C.soft, 'regular', 2);
    if (d.tomorrow && fam !== 'small') {
      w.addSpacer(6);
      text(w, `Morgen: ${d.tomorrow.name} (${fmtMin(Math.round((d.tomorrow.moving_time || 0) / 60))})`, 12, C.soft, 'regular', 2);
    }
    w.addSpacer();
    return w;
  }

  const mins = Math.round((r.moving_time || 0) / 60);
  const name = (r.name || 'Training').replace(/\s*\(binnen\)\s*/i, '');
  const indoor = /\(binnen\)/i.test(r.name || '');
  text(w, name, fam === 'small' ? 17 : 20, C.text, 'bold', 2);
  const meta = w.addStack(); meta.centerAlignContent();
  text(meta, `${fmtMin(mins)}${indoor ? ', binnen' : ''}`, 13, C.soft, 'semibold');
  if (d.done) { meta.addSpacer(8); text(meta, 'gedaan', 13, C.ok, 'bold'); }

  const steps = parseSteps(r.description);
  if (steps.length) {
    w.addSpacer(fam === 'large' ? 14 : 8);
    const pw = fam === 'small' ? 130 : 300; const ph = fam === 'large' ? 90 : fam === 'small' ? 34 : 46;
    const img = profileImage(steps, pw, ph);
    if (img) { const im = w.addImage(img); im.imageSize = new Size(pw, ph); im.resizable = true; }
  }

  if (fam === 'large') {
    w.addSpacer(12);
    // Eerste regel uitleg uit de omschrijving (geen stappen, geen markering).
    const note = (r.description || '').split('\n').map((x) => x.trim())
      .find((x) => x && !x.startsWith('-') && !/^\d+x$/.test(x) && !x.includes('#kbm') && x.length > 25);
    if (note) text(w, note, 13, C.soft, 'regular', 4);
    if (d.others.length) { w.addSpacer(6); text(w, `En: ${d.others.map((o) => o.name).join(', ')}`, 12, C.soft, 'regular', 2); }
  }
  w.addSpacer();
  return w;
}

const data = await load();
const widget = await build(data);
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
