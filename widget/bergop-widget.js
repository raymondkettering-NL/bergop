// Bergop-widget voor Scriptable (iPhone).
// Laat je training van vandaag zien, met het profiel in zonekleuren, je vorm en het aftellen tot je tocht.
// Op een rustdag zie je de eerstvolgende training. Heeft de coach iets aangepast, dan zie je dat aan de kleur.
// Leest je intervals.icu-kalender; je API-sleutel blijft in de sleutelhanger van Scriptable.
//
// Installeren: plak widget/bergop-loader.js in Scriptable. Dat laadscript haalt dit bestand op en draait het,
// zodat verbeteringen vanzelf binnenkomen. Zie README.md, "Widget op je iPhone".

// ---- Pas dit aan als je wilt --------------------------------------------------
const CONFIG = {
  appName: 'Bergop',
  eventDate: '2027-09-05',
  countdownTo: 'de Horn', // "dagen tot de Horn"
  athleteId: '0', // 0 = het account van de sleutel
  appUrl: 'https://bergop.cc/',
};
// --------------------------------------------------------------------------------

const KEY = 'bergop.intervals.key';
const C = {
  bgTop: new Color('#0e1b22'), bgBottom: new Color('#15303a'),
  text: new Color('#ffffff'), soft: new Color('#a9bfbc'), dim: new Color('#7f9895'),
  gold: new Color('#f5c84c'), ok: new Color('#6fd39a'), bad: new Color('#ff8a7a'),
  grid: new Color('#ffffff', 0.12),
};
// Wat de coach deed, met een eigen kleur. De app zet dit als "#kbm-st:..." in je kalender.
const STATUS = {
  aangepast: { label: 'Aangepast door de coach', short: 'aangepast', color: new Color('#f5a54c') },
  lichter: { label: 'Iets lichter gemaakt', short: 'lichter', color: new Color('#7fc4ff') },
  zwaarder: { label: 'Iets zwaarder gemaakt', short: 'zwaarder', color: new Color('#ff8a5c') },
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
  const k = a.textFieldValue(0).trim().replace(/^API_KEY:/i, '');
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

async function load() {
  const key = await apiKey();
  if (!key) return { error: 'Open Bergop in Scriptable en vul je sleutel in.' };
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
    return { error: 'intervals.icu is niet bereikbaar.' };
  }
}

// ---- bouwstenen -----------------------------------------------------------------
function text(stack, s, size, color, weight = 'regular', lines = 1) {
  const t = stack.addText(s);
  t.font = weight === 'bold' ? Font.boldSystemFont(size) : weight === 'semibold' ? Font.semiboldSystemFont(size) : Font.systemFont(size);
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
  text(s, value, 15, color || C.text, 'bold');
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
    text(w, 'Rustdag', small ? 20 : 24, C.text, 'bold');
    if (!small || !d.next) text(w, 'Wandelen, de mat, en vroeg naar bed.', 13, C.soft, 'regular', 2);
    // Wat er aankomt onderin: links datum en training, rechts je vorm, daaronder het profiel
    // over de volle breedte, gelijk met de onderrand.
    w.addSpacer(small ? 4 : 8); w.addSpacer();
    const row = w.addStack(); row.bottomAlignContent();
    if (d.next) {
      const n = d.next;
      const col = row.addStack(); col.layoutVertically();
      text(col, whenNice(n.date), 11, C.gold, 'semibold');
      text(col, `${n.name}, ${fmtMin(n.min)}`, small ? 12 : 13, C.text, 'semibold', 2);
    }
    if (!small) body(row, d);
    if (d.next && !small) { w.addSpacer(6); profile(w, d.next, width, large ? 60 : 24); }
    return w;
  }

  if (r.status) { statusBar(w, r.status, width); w.addSpacer(6); }
  text(w, r.name, small ? 17 : 20, C.text, 'bold', 2);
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
    if (d.error) text(w, `${CONFIG.appName}: open Scriptable`, 12, white);
    else if (r) text(w, `${r.name}, ${fmtMin(r.min)}${d.done ? ', gedaan' : ''}`, 12, white);
    else text(w, d.next ? `Rust. ${whenNice(d.next.date)}: ${d.next.name}` : 'Rustdag', 12, white);
    return w;
  }

  if (fam === 'accessoryCircular') {
    w.addAccessoryWidgetBackground = true;
    const big = r ? `${r.min}` : `${Math.max(0, daysTo(CONFIG.eventDate))}`;
    const unit = r ? (d.done ? 'klaar' : 'min') : 'dagen';
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    const a = text(s, big, 20, white, 'bold'); a.centerAlignText();
    const b = text(s, unit, 10, white, 'semibold'); b.centerAlignText();
    return w;
  }

  // accessoryRectangular
  if (d.error) { text(w, CONFIG.appName, 13, white, 'bold'); text(w, 'Open het script in Scriptable', 12, white, 'regular', 2); return w; }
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

// ---- starten ------------------------------------------------------------------------
// Het laadscript (bergop-loader.js) haalt dit bestand op en roept main() aan,
// eventueel met eigen instellingen: main({ eventDate: '2027-07-03', countdownTo: 'de Ventoux' }).
async function main(opts = {}) {
  Object.assign(CONFIG, opts);
  const fam = config.widgetFamily || 'medium';
  const data = await load();
  const widget = fam.startsWith('accessory') ? lock(data, fam) : home(data, fam);
  if (config.runsInWidget) Script.setWidget(widget);
  else await widget.presentMedium();
  Script.complete();
}
module.exports = main;
