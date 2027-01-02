import { GYM_TEXT, MAT_TEXT } from './exercises.js';

// Workoutbibliotheek. Alle vermogens zijn een percentage van je FTP, zodat
// intervals.icu, MyWhoosh en je Garmin ze bij een nieuwe FTP vanzelf goed zetten.
//
// Een workout wordt bewaard als "spec" ({fn, min, lvl, phase, indoor}) en pas bij
// het tonen of synchroniseren uitgewerkt met make(spec). Zo kan een workout
// eenvoudig verschoven, ingekort of vervangen worden.

const r5 = (m) => Math.max(5, Math.round(m / 5) * 5);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

function dur(m) {
  if (m < 1) return `${Math.round(m * 60)}s`;
  const whole = Math.floor(m);
  const sec = Math.round((m - whole) * 60);
  return sec ? `${whole}m${sec}s` : `${whole}m`;
}

// Hartslag: vermogenszones (% FTP) omgerekend naar % van je drempelhartslag (LTHR),
// volgens de zones van Coggan. Hartslag loopt achter, dus bij korte blokken zegt hij weinig.
const HR_BANDS = [[55, 60, 68], [75, 69, 83], [90, 84, 94], [105, 95, 105], [Infinity, 100, 108]];
export function hrBand(p) {
  const b = HR_BANDS.find(([max]) => p <= max);
  return [b[1], b[2]];
}

// Bij hardlopen ligt je hartslag op praattempo hoger dan op de fiets, dus rustig lopen heeft eigen grenzen.
// Bij rustig lopen is de ondergrens ruim: te langzaam bestaat daar niet, en je horloge hoeft niet te piepen.
const RUN_BANDS = [[60, 65, 78], [68, 65, 80], [75, 65, 85], [80, 80, 87], [86, 86, 91], [90, 90, 95], [94, 92, 98], [100, 95, 102], [108, 97, 105]];
const LOOSE = [80, 100]; // korte versnellingen: je hartslag komt in zo'n kort stukje niet op tijd omhoog
export function runBand(p) {
  const b = RUN_BANDS.find(([max]) => p <= max);
  return b ? [b[1], b[2]] : hrBand(p);
}

// Context van de rijder, door de app gezet: meet de buitenfiets vermogen, en wat is de drempelhartslag?
let ctx = { outdoorPower: false, lthr: null, back: false, soft: false, hurt: false, noTrainer: false }; // back: rug als blessure, dan rugtips in de tekst. soft: knie of rug, dan niet zwaar trappen. hurt: een blessure, dan geen loopvormen
export function setRideContext(c) { ctx = { ...ctx, ...c }; }

const stepP = (s) => (s.from != null ? (s.from + s.to) / 2 : s.p);

// c = cadans, omwentelingen per minuut. Eén vast getal: een bandbreedte komt niet in elke trainingsapp goed aan.
function stepLine(s, hr, bare = false) {
  const c = s.c && !(bare && s.std) ? ` ${s.c}rpm` : '';
  if (hr) {
    const [lo, hi] = s.hr || hrBand(stepP(s));
    return `- ${dur(s.m)} ${lo}-${hi}% LTHR${c}`;
  }
  if (s.from != null) return `- ${dur(s.m)} ramp ${s.from}-${s.to}%${c}`;
  return `- ${dur(s.m)} ${s.p}%${c}`;
}

// Elke stap op de fiets krijgt een cadans. Heeft de training er zelf geen, dan een gewone (std): soepel rond, en in zware
// stukken iets sneller. Alleen op een echte klim niet: daar bepaalt de helling hoe snel je rondkomt.
const usual = (p) => (p >= 110 ? 95 : p >= 90 ? 90 : 85);
const withCad = (blocks) => blocks.map((b) => (b.free ? b : { ...b, steps: b.steps.map((s) => (s.c ? s : { ...s, c: usual(stepP(s)), std: true })) }));

// De cadans ook in woorden, want niet elke app laat hem bij het blok zien.
function cadText(all) {
  const std = all.flatMap((b) => b.steps.filter((s) => s.std).map((s) => s.c)); const rest = std.length ? [...new Set(std)].sort((a, b) => a - b) : [];
  const span = rest.length > 1 ? `${rest[0]} tot ${rest[rest.length - 1]}` : rest[0];
  const blocks = all.map((b) => ({ ...b, steps: b.steps.map((s) => (s.std ? { ...s, c: null } : s)) }));
  const seen = new Map();
  for (const b of blocks) {
    const title = (b.title || '').replace(/, blok \d+$/, '');
    const brief = b.steps.filter((s) => s.c).every((s) => s.m <= 0.5) || (b.steps.some((s) => !s.c && s.m > 1) && b.steps.every((s) => !s.c || s.m <= 1));
    const two = !brief && b.steps.some((s) => !s.c && s.m > 2 && stepP(s) >= 75) && b.steps.every((s) => !s.c || s.m <= 2); // ook stukken van twee minuten horen bij naam genoemd
    const key = brief && !/^(Snelle benen|Eerste heuvels|Heuvels)/.test(title) ? `${title}, in de korte stukjes` : two ? `${title}, in de stukken van twee minuten` : title;
    for (const s of b.steps) if (s.c) seen.set(key, [...new Set([...(seen.get(key) || []), s.c])]);
  }
  if (!seen.size && all.some((b) => b.free)) return `Cadans: kies op de klim je lichtste verzet. Vaak trap je daar 55 tot 70 keer per minuut rond.${rest.length ? ` Ervoor en erna rond ${span}.` : ''}`;
  if (!seen.size) return rest.length ? `Cadans als richtlijn: rond ${span}. Wat prettig trapt, is ook goed.` : null;
  const low = [...seen.values()].flat().some((c) => c < 80);
  return `Cadans als richtlijn. ${[...seen].map(([k, v]) => `${k}: rond ${v.length > 1 ? `${v.slice(0, -1).join(', ')} en ${v[v.length - 1]}` : v[0]}`).join('. ')}.${rest.length ? ` De rest: rond ${span}.` : ''}${low ? ' Je trapt daar bewust zwaarder. Blijf zitten, en schakel lichter als je knieën of rug het voelen.' : ''}`;
}

function hrText(p) {
  const [lo, hi] = hrBand(p);
  const bpm = ctx.lthr ? ` (${Math.round((lo * ctx.lthr) / 100)}-${Math.round((hi * ctx.lthr) / 100)} slagen)` : '';
  return `${lo}-${hi}% van je drempelhartslag${bpm}`;
}

// Eén regel met de hartslag per hoofdblok, voor als je vermogensmeter het niet doet.
const SKIP_HR = /^(Warming-up|Cooling-down|Aanloop|Herstel|Wakker maken|Rustig)$/;
function hrBackup(blocks) {
  const seen = new Set();
  const parts = [];
  for (const b of blocks) {
    const title = (b.title || '').replace(/, blok \d+$/, '');
    if (!title || SKIP_HR.test(title) || seen.has(title)) continue;
    seen.add(title);
    const work = b.steps.reduce((a, s) => (stepP(s) > stepP(a) ? s : a));
    const near = b.steps.filter((s) => s.m >= 3 && stepP(s) >= stepP(work) - 10); // een blok in trapjes: het gemiddelde
    const mean = near.reduce((n, s) => n + s.m * stepP(s), 0) / near.reduce((n, s) => n + s.m, 0);
    // Een lang blok met korte versnellingen of trapjes erin is voor je hart gewoon één lang blok.
    let run = []; let long = [];
    for (const s of b.steps) { run = stepP(s) >= 80 ? [...run, s] : []; if (run.reduce((n, x) => n + x.m, 0) > long.reduce((n, x) => n + x.m, 0)) long = run; }
    const mins = long.reduce((n, x) => n + x.m, 0);
    if (work.m < 3 && mins >= 6) { parts.push(`${title}: ${hrText(long.reduce((n, x) => n + x.m * stepP(x), 0) / mins)}`); continue; }
    parts.push(work.m < 3 ? `${title}: op gevoel, je hartslag loopt achter bij korte blokken` : `${title}: ${hrText(mean)}`);
  }
  return parts.length ? `Hartslag als back-up. ${parts.join('. ')}.` : null;
}

function flatSteps(blocks) {
  const out = [];
  for (const b of blocks) {
    for (let i = 0; i < (b.n || 1); i++) out.push(...b.steps);
  }
  return out;
}

export function blocksMinutes(blocks) {
  return flatSteps(blocks).reduce((t, s) => t + s.m, 0);
}

export function blocksLoad(blocks) {
  return flatSteps(blocks).reduce((t, s) => {
    const p = (s.from != null ? (s.from + s.to) / 2 : s.p) / 100;
    return t + (s.m / 60) * p * p * 100;
  }, 0);
}

// Tekstformaat van de workout-editor van intervals.icu. Een herhaling ("3x")
// loopt tot de eerstvolgende lege regel, dus elk blok staat apart.
export function renderBlocks(blocks, hr = false, bare = false) {
  const lines = [];
  for (const b of blocks) {
    if (b.title) lines.push(b.title);
    if (b.n && b.n > 1) lines.push(`${b.n}x`);
    for (const s of b.steps) lines.push(stepLine(s, hr, bare));
    lines.push('');
  }
  return lines.join('\n').trim();
}

const TEST_ROAD = 'Rijd dit buiten op je vermogensmeter, op een lange rustige weg of klim zonder kruispunten.';
const NOTE_POSITION = 'Neutrale onderrug: kantel vanuit de heup, schouders los.';
const NOTE_CLIMB = 'Blijf zitten bij het klimmen, op een licht verzet. Niet trekken of wringen aan het stuur.';
// Je maag went er net zo goed aan als je benen: per fase een beetje meer.
const noteFuel = (spec) => { const g = Math.max({ opbouw: 60, specifiek: 70 }[spec.phase] || 50, spec.eat || 0); return `Eten en drinken: vanaf het eerste halfuur, ongeveer ${g} gram koolhydraten per uur. ${g > 50 ? 'Valt dat niet goed, neem dan iets minder.' : 'Later in je plan wordt dat stap voor stap meer.'}`; };

// Op een slimme trainer. In heel korte stukken loopt de trainer achter, daarom trap je daar eerder aan.
const ergText = (blocks) => { const quick = blocks.some((b) => b.steps.some((s) => s.m <= 0.7 && s.p >= 90));
  return `Slimme trainer? Zet ERG aan, dan regelt hij het vermogen.${quick ? ' Trap bij de korte stukjes een paar tellen eerder sneller. Reageert hij te traag, zet ERG dan uit.' : ''}`; };

function ride({ key, name, kind, hard, indoor, notes = [], blocks: plain, spec }) {
  const blocks = withCad(plain);
  const minutes = Math.round(blocksMinutes(blocks));
  const load = Math.round(blocksLoad(blocks));
  // Buiten zonder vermogensmeter staat de rit in hartslag; anders is hartslag de back-up.
  const onHr = !indoor && !ctx.outdoorPower && kind !== 'test';
  const hrNote = kind === 'test' ? null
    : onHr ? 'Je buitenfiets meet geen vermogen, dus deze rit staat in hartslag.'
      : hrBackup(blocks);
  // Intervallen buiten zonder vermogen: korte harde stukken gaan op gevoel, want je hartslag komt dan te laat.
  const quick = onHr && blocks.some((b) => b.steps.some((s) => s.m <= 3 && stepP(s) >= 100));
  const roadNote = !indoor && ctx.noTrainer && kind === 'quality' && hard ? `Kies een rustige weg of een klimmetje waar je door kunt rijden.${quick ? ' Rijd de korte harde stukken op gevoel, want je hartslag loopt achter.' : ''}` : null;
  const allNotes = [...notes.filter((n) => n && (ctx.back || n !== NOTE_POSITION)), cadText(blocks), indoor && !blocks.some((b) => b.free) ? ergText(blocks) : null, roadNote, hrNote].filter(Boolean);
  const text = [...allNotes, '', renderBlocks(blocks, onHr, !indoor)].join('\n').trim();
  return {
    key, kind, hard, indoor, minutes, load, text, blocks, notes: allNotes, spec, onHr,
    sport: 'Ride',
    name: `${name}${indoor ? ' (binnen)' : ''}`,
  };
}

const WU = (m = 10, from = 50, to = 68) => ({ title: 'Warming-up', steps: [{ m, from, to }] });
const CD = (m = 5, p = 50) => ({ title: 'Cooling-down', steps: [{ m, p }] });

// Vormen voor een blok: even lang en ongeveer even zwaar als het vlakke blok, met een ander verloop.
const r15 = (m) => Math.round(m * 4) / 4;
const BLOCK_FORMS = {
  op: { name: 'in trapjes', note: 'Elk blok gaat in drie trapjes omhoog: begin beheerst, het laatste stuk is het zwaarst.',
    steps: (m, p, c) => { const a = r15(m / 3); return [{ m: a, p: p - 4, c }, { m: a, p, c }, { m: m - 2 * a, p: p + 4, c }]; } },
  prik: { name: 'met peper', note: 'In elk blok zitten korte versnellingen van 15 seconden. Daarna meteen terug naar je tempo, zonder uit te rusten.',
    steps: (m, p, c) => { const k = Math.floor(m / 3); const u = r15(m / k); return Array.from({ length: k }, (_, i) => (i < k - 1 ? u : m - u * (k - 1))).flatMap((x) => [{ m: x - 0.25, p: p - 2, c }, { m: 0.25, p: p + 20, c: 100 }]); } },
  kracht: { name: 'zwaar en soepel', note: 'Eerst een zwaar verzet en langzaam rond, dan schakel je lichter en draai je soepel door op hetzelfde vermogen.',
    steps: (m, p, c, lvl) => { const a = Math.floor(m / 2); return [{ m: a, p, c: [75, 70, 65, 65][lvl] }, { m: m - a, p, c: 85 }]; } },
};
// Zonder undefined in de stappen, zodat twee gelijke trainingen ook gelijk bewaard worden.
const clean = (steps) => steps.map((s) => { const x = { ...s }; if (x.c == null) delete x.c; return x; });

// Passen langere blokken minder vaak in je tijd, dan liever een blok meer dat iets korter is, als daar samen meer werk in zit.
// Zo wordt een training nooit lichter doordat je een niveau hoger zit. least: korter dan dit wordt een blok niet.
const fuller = (time, work, rest, nMax, least = 10, step = 1) => { const n = clamp(Math.floor(time / (work + rest)), 1, nMax); const w = Math.floor((time / (n + 1) - rest) / step) * step; return n < nMax && w >= least && w < work && (n + 1) * w > n * work ? w : work; };

// Intervalblok dat de beschikbare tijd vult: warming-up, n herhalingen, rest in Z2.
function intervalSession(spec, o) {
  const min = Math.max(spec.min, 40);
  const form = spec.form === 'kracht' && ctx.soft ? null : BLOCK_FORMS[spec.form]; // knie of rug: niet zwaar trappen
  const short = min <= 70; // korte sessie: kortere warming-up en cooling-down
  const wu = short ? 10 : 15;
  const cd = short ? 5 : 10;
  o = { ...o, work: fuller(min - wu - cd, o.work, o.rest, o.nMax || 6) };
  const per = o.work + o.rest;
  const n = clamp(Math.floor((min - wu - cd) / per), 1, o.nMax || 6);
  const fill = spec.wasLong ? 1 : 5; // een geruilde lange rit vult precies de tijd die op de knop stond
  const extra = Math.max(0, Math.floor((min - wu - cd - n * per) / fill) * fill); // naar beneden: nooit langer dan je tijd
  const blocks = [WU(o.wake && short ? 6 : 10, 50, 68)];
  if (o.wake) blocks.push({ title: 'Wakker maken', n: 2, steps: [{ m: 1, p: 95 }, { m: 1, p: 55 }] }); // voor de zware blokken: je benen en hart alvast op gang
  if (!short) blocks.push({ title: 'Aanloop', steps: [{ m: o.wake ? 1 : 5, p: 65 }] });
  blocks.push({ title: o.title, n, steps: clean([...(form ? form.steps(o.work, o.pWork, o.c, clamp(spec.lvl || 0, 0, 3)) : [{ m: o.work, p: o.pWork, c: o.c }]), { m: o.rest, p: o.pRest || 55 }]) });
  if (extra >= fill) blocks.push({ title: 'Duur Z2', steps: [{ m: extra, p: 65 }] });
  blocks.push(CD(cd, 50));
  return ride({
    key: spec.fn, kind: o.kind || 'quality', hard: true, indoor: spec.indoor, spec,
    name: `${o.name}${form ? ` ${form.name}` : ''} ${n}x${o.work}'`, notes: [form?.note, o.note === NOTE_CLIMB && form === BLOCK_FORMS.kracht ? null : o.note, NOTE_POSITION].filter(Boolean), blocks,
  });
}

// Korte HIIT, 30 tot 40 minuten. Alles zittend: staand sprinten vraagt veel van je rug.
// Per variant: de opzet per niveau (0 t/m 3), zodat het analyse-niveau het zwaarder of lichter maakt.
const NOTE_STEADY = 'Zoek een houding die je lang volhoudt en rijd één tempo, ook als het even makkelijk voelt.';
const NOTE_DRESS = 'Dit is je generale repetitie. Vertrek zo vroeg als op de dag zelf, met hetzelfde ontbijt, dezelfde kleding en schoenen, en eet en drink precies zoals je dan van plan bent. Schrijf na afloop op wat je anders wilt doen.';
const NOTE_HIIT = 'Blijf zitten, ook in de harde stukken, en adem rustig in de pauzes.';
export const HIIT = {
  '3030': { label: '30/30', plain: 'Korte stukken hard: veel tijd vlak bij je maximum, zonder dat het lang pijn doet.', goal: 'VO2max met korte stukken: veel tijd vlak bij je maximum, zonder dat het lang pijn doet.',
    sets: [2, 2, 2, 2], reps: [8, 9, 10, 12], steps: [{ m: 0.5, p: 120 }, { m: 0.5, p: 50 }] },
  '4020': { label: '40/20', goal: 'Korte pauzes, dus je hart blijft hoog. Goed voor je zuurstofopname.',
    sets: [2, 2, 2, 3], reps: [6, 8, 10, 7], steps: [{ m: 40 / 60, p: 115 }, { m: 20 / 60, p: 50 }] },
  tabata: { label: 'Tabata', goal: 'Heel kort en heel hard. Vier minuten per blok, maar die tellen.',
    sets: [2, 2, 3, 3], reps: [6, 8, 7, 8], steps: [{ m: 20 / 60, p: 140 }, { m: 10 / 60, p: 45 }] },
  overunder: { label: 'Over-unders', plain: 'Wissel tussen zwaar en heel zwaar. Zo leer je herstellen terwijl je doorrijdt, zoals op een lange klim.', goal: 'Net onder en net boven je FTP wisselen. Leert je lichaam melkzuur weg te werken, zoals op een lange klim.',
    sets: [2, 2, 3, 2], reps: [3, 4, 3, 5], steps: [{ m: 1, p: 95 }, { m: 1, p: 106 }] },
  vo2short: { label: '2 minuten VO2', plain: 'Blokken van twee minuten hard, met even lang rust.', goal: 'Blokken van 2 minuten boven je FTP, met even lang rust. Goed voor je zuurstofopname.',
    sets: [1, 1, 1, 1], reps: [4, 5, 6, 7], steps: [{ m: 2, p: 116 }, { m: 2, p: 50 }] },
  pyramid: { label: 'Piramide', goal: 'De blokken worden langer en daarna weer korter. Hoe korter het blok, hoe harder. Wisselend tempo, zoals de hellingen in Limburg.',
    sets: [1, 1, 1, 1], reps: [1, 1, 1, 1], pyramid: [[1, 2, 3, 2, 1], [2, 3, 3, 2], [1, 2, 3, 3, 2, 1], [2, 3, 4, 3, 2]] },
  raket: { label: 'Raket', plain: 'Elk blok begint zwaar en gaat twee trapjes omhoog. Begin beheerst, dan red je de laatste minuut.', goal: 'Elk blok begint op je FTP en gaat twee trapjes omhoog. Begin beheerst, dan red je de laatste minuut.',
    sets: [1, 1, 1, 1], reps: [3, 4, 5, 6], steps: [{ m: 1, p: 100 }, { m: 1, p: 107 }, { m: 1, p: 114 }, { m: 2, p: 50 }] },
  pingpong: { label: 'Pingpong', plain: 'Hard beginnen, dan heen en weer tussen stevig en zwaar, en hard eindigen. Je hart krijgt weinig rust.', goal: 'Hard beginnen, dan heen en weer tussen stevig en net boven je FTP, en hard eindigen. Je hart krijgt weinig rust.',
    sets: [1, 1, 1, 1], reps: [5, 6, 7, 9], steps: [{ m: 1, p: 80 }, { m: 1, p: 104 }], start: { m: 2, p: 108 }, end: { m: 1, p: 115 } },
  dubbel: { label: 'Dubbelslag', goal: 'Twee minuten hard, en de tweede is harder dan de eerste. Zoals een heuvel die bovenin steiler wordt.',
    sets: [1, 1, 1, 1], reps: [3, 4, 5, 6], steps: [{ m: 1, p: 108 }, { m: 1, p: 120 }, { m: 2, p: 50 }] },
  prikken: { label: 'Speldenprikken', plain: 'Zwaar doorrijden, met telkens een korte prik erbovenop. Leert je doorrijden na een versnelling.', goal: 'Net onder je FTP rijden, met telkens een korte prik erboven. Leert je doorrijden na een versnelling.',
    sets: [2, 2, 2, 2], reps: [3, 4, 5, 6], steps: [{ m: 1.5, p: 94 }, { m: 0.5, p: 115 }] },
};

// In de harde stukken trap je snel rond.
const spin = (steps) => steps.map((s) => (s.p >= 90 ? { ...s, c: s.p >= 138 ? 100 : s.p >= 110 ? 95 : 90 } : s));
function hiitSession(spec) {
  const v = HIIT[spec.v] || HIIT['3030'];
  const lvl = clamp(spec.lvl || 0, 0, 3);
  const times = v.reps[lvl];
  const blocks = [WU(8, 50, 70), { title: 'Wakker maken', steps: [{ m: 1, p: 95 }, { m: 1, p: 55 }] }];
  if (v.pyramid) {
    const steps = v.pyramid[lvl].flatMap((m) => [{ m, p: [120, 115, 110, 106][m - 1] }, { m, p: 50 }]); // hoe korter het blok, hoe harder
    blocks.push({ title: ctx.words ? 'Korte felle blokken' : v.label, steps: spin(steps) });
  } else {
    if (v.start) blocks.push({ title: 'Harde start', steps: spin([v.start]) });
    for (let s = 0; s < v.sets[lvl]; s++) {
      blocks.push({ title: `${ctx.words ? 'Korte felle blokken' : v.label}, blok ${s + 1}`, n: times, steps: spin(v.steps) });
      if (s < v.sets[lvl] - 1) blocks.push({ title: 'Herstel', steps: [{ m: 4, p: 55 }] });
    }
  }
  if (v.end) blocks.push({ title: 'Hard eindigen', steps: spin([v.end]) });
  blocks.push(CD(5, 50));
  const reps = v.pyramid ? v.pyramid[lvl].join('-') : `${v.sets[lvl] > 1 ? `${v.sets[lvl]}x` : ''}${times}`;
  return ride({
    key: 'hiit', kind: 'quality', hard: true, indoor: spec.indoor, spec,
    name: `HIIT ${v.label} ${reps}`, notes: [ctx.words ? v.plain || v.goal : v.goal, NOTE_HIIT], blocks,
  });
}

// Hoe lang een lang blok kan zijn: zo lang als je niveau vraagt, korter als er meer werk past met kortere blokken
// (hooguit vijf minuten korter) of als je te weinig tijd hebt.
function blockFit(minutes, most, rest) {
  const min = Math.max(minutes, 40); const room = min - (min <= 70 ? 15 : 25);
  const total = (w) => Math.min(3, Math.floor(room / (w + rest))) * w;
  const list = [most, most - 5];
  const best = list.reduce((b, w) => (total(w) > total(b) ? w : b));
  return total(best) ? best : Math.max(10, Math.floor((room - rest) / 5) * 5);
}

// Is de rit korter dan de klimmen vragen, dan worden de klimmen korter, of het wordt er één minder.
function fitClimbs(spec, min) {
  if (!spec.climbs || spec.climbs[0] * (spec.climbs[1] + 10) <= min - 35) return spec;
  let [k, m, ...more] = spec.climbs; const fit = () => Math.floor(((min - 35) / k - 10) / 5) * 5;
  while (k > 1 && fit() < 15) k--;
  m = Math.min(m, fit()); const { climbs, ...plain } = spec; return m >= 15 ? { ...spec, climbs: [k, m, ...more] } : plain;
}

// Het laatste stuk van de lange rit in de laatste weken, naar wat voor tocht je doel is. n keer een halfuur.
const LATE = 'met vermoeide benen. Houd er in het begin dus genoeg over.';
const LONGER = { title: 'Langere klimmen', n: 3, steps: [{ m: 6, p: 88, c: 80 }, { m: 4, p: 62 }] }; // niet elke heuvel is in twee minuten boven
const LONG_END = {
  gewoon: { name: 'met tempo', note: `De klimblokken komen aan het eind, ${LATE}`, pose: NOTE_CLIMB,
    block: (n) => ({ title: 'Tempo, als een col', n, steps: [{ m: 20, p: 80, c: 80 }, { m: 10, p: 65 }] }) },
  berg: { name: 'met lange klimblokken', note: `De lange klimblokken komen aan het eind, ${LATE}`, pose: NOTE_CLIMB,
    block: (n, g, climbs) => (climbs ? { title: 'Tempo, als een col', n: climbs[0], steps: [{ m: climbs[1], p: climbs[1] >= 35 ? 77 : 79, c: 80 }, { m: 10, p: 65 }] } : { title: 'Tempo, als een col', n: Math.min(n, 2), steps: n === 3 ? [{ m: 30, p: 80, c: 80 }, { m: 15, p: 65 }] : [{ m: 25, p: 80, c: 80 }, { m: 5, p: 65 }] }) },
  heuvel: { name: 'met korte klimmetjes', note: `De korte klimmetjes komen aan het eind, ${LATE} Buiten hoeft het niet op de seconde: neem de heuvels zoals ze komen.`, pose: NOTE_CLIMB,
    block: (n) => ({ title: 'Korte klimmetjes', n: n * 6, steps: [{ m: 1, p: 108 }, { m: 1, p: 90 }, { m: 3, p: 62 }] }) },
  vlak: { name: 'met stevig doorrijden', note: `Aan het eind rijd je lang in één tempo door, ${LATE}`, pose: NOTE_STEADY,
    block: (n) => ({ title: 'Stevig doorrijden', steps: [{ m: n * 30 - 10, p: 76 }, { m: 10, p: 65 }] }) },
};

// Rustige ritten met een vorm. Gemiddeld even zwaar als het vlakke blok, en nergens zwaarder dan rustig tempo.
// Elke vorm vult precies m minuten; wat niet in een rondje past, is vlak.
const loop = (m, title, steps) => {
  const one = steps.reduce((t, s) => t + s.m, 0); const n = Math.floor(m / one); const rest = m - n * one;
  return [{ title, n, steps }, ...(rest ? [{ title: 'Duur Z2', steps: [{ m: rest, p: 65 }] }] : [])];
};
export const EASY_FORMS = {
  golf: { name: 'Golfslag', note: 'Het gaat steeds een klein beetje op en neer. Je blijft de hele rit rustig, je hoofd heeft wat te doen.',
    blocks: (m) => loop(m, 'Golven', [{ m: 4, p: 61 }, { m: 4, p: 69 }]) },
  snel: { name: 'Vliegwiel', note: 'Af en toe een minuut sneller rondtrappen, op een lichter verzet. Het vermogen blijft hetzelfde. Zo went je lichaam aan een hogere cadans.',
    blocks: (m) => loop(m, 'Snelle benen', [{ m: 5, p: 65 }, { m: 1, p: 65, c: 100 }]) },
  trap: { name: 'Trappenhuis', note: 'Drie treden omhoog en weer opnieuw. Ook de bovenste trede is nog rustig.',
    blocks: (m) => loop(m, 'Drie treden', [{ m: 3, p: 60 }, { m: 3, p: 65 }, { m: 3, p: 70 }]) },
  zon: { name: 'Zonsopgang', note: 'Heel rustig beginnen en langzaam wakker worden: in drie stappen steeds een tikje zwaarder.',
    blocks: (m) => { const a = Math.floor(m / 3); return [{ title: 'Langzaam omhoog', steps: [{ m: a, p: 60 }, { m: a, p: 65 }, { m: m - 2 * a, p: 70 }] }]; } },
  peper: { name: 'Peper en zout', note: 'Rustig rijden met af en toe twee minuten iets steviger. Je moet daarna meteen weer kunnen kletsen.',
    blocks: (m) => loop(m, 'Rustig met een snufje', [{ m: 8, p: 63 }, { m: 2, p: 76 }]) },
};
// Buiten zonder vermogensmeter rijd je op hartslag, en die merkt niets van kleine golven: dan alleen de snelle benen.
const easyForm = (spec) => EASY_FORMS[!spec.indoor && !ctx.outdoorPower && spec.form !== 'snel' ? '' : spec.form];

// Heuvelronde: eerst prikkels, dan lang rond je drempel, en dan weer prikkels op vermoeide benen. Zo gaat het in een
// heuveltocht ook. Komt drie keer terug, elke keer iets langer.
function hillRide(spec) {
  const part = clamp(spec.part || 1, 1, 3); const min = clamp(spec.min || 0, 45, 90);
  const end = [5, 6, min < 60 ? 5 : min < 70 ? 6 : 8][part - 1]; const room = min - 10 - 6 - end * 1.5 - 5;
  const n = room >= 18 ? 2 : 1; const off = n === 1 || part === 3 ? 3 : 4; const w = clamp(Math.floor(room / n) - off, 4, (n === 1 ? [10, 12, 14] : min >= 80 ? [12, 13, 15] : [7, 9, 11])[part - 1]);
  const rest = room - n * (w + off); const early = rest >= 12 ? rest - 5 : 0; // tijd over? Vooral voor het lange stuk, zodat je benen aan het eind echt moe zijn
  return ride({
    key: 'threshold', kind: 'quality', hard: true, indoor: spec.indoor, spec,
    name: 'Heuvelronde',
    notes: ['Eerst korte prikkels, dan lang doorrijden rond je drempel, en aan het eind weer prikkels als je benen al moe zijn. Dat laatste is waar het om gaat.', NOTE_POSITION],
    blocks: [WU(10, 50, 68),
      { title: 'Eerste heuvels', n: 3, steps: [{ m: 0.5, p: 120, c: 95 }, { m: 1.5, p: 55 }] },
      ...(early ? [{ title: 'Duur Z2', steps: [{ m: early, p: 62 }] }] : []),
      { title: 'Drempel', n, steps: [{ m: w, p: 96, c: 80 }, { m: off, p: 55 }] },
      { title: 'Heuvels op vermoeide benen', n: end, steps: [{ m: 0.5, p: 115, c: 95 }, { m: 1, p: 55 }] },
      ...(rest > early ? [{ title: 'Duur Z2', steps: [{ m: rest - early, p: 62 }] }] : []), CD(5)],
  });
}

// De Mixrit in vier versies: dezelfde stukjes in een andere volgorde, dus even zwaar. Elk rondje duurt 11 minuten.
const MIX = [
  ['Van rustig naar stevig', [[3, 65], [2, 75], [2, 85], [1, 95], [3, 55]]],
  ['Op en weer neer', [[3, 65], [1, 75], [1, 85], [1, 95], [1, 85], [1, 75], [3, 55]]],
  ['Van stevig naar rustig', [[3, 65], [1, 95], [2, 85], [2, 75], [3, 55]]],
  ['Losse stukjes', [[1, 65], [2, 75], [1, 55], [1, 65], [2, 85], [1, 55], [1, 65], [1, 95], [1, 55]]],
];

// Past een blok van twintig minuten maar één keer in je tijd, dan twee van zeventien: samen veel meer werk.
const twice = (spec, work) => (work === 20 && spec.min >= 59 && spec.min < 65 ? 17 : work);

const LIB = {
  hiit: hiitSession,

  z2(spec) {
    const min = Math.max(spec.min, 30); const m = Math.max(10, min - 15);
    const form = min >= 40 || ['snel', 'zon'].includes(spec.form) ? easyForm(spec) : null;
    return ride({
      key: 'z2', kind: 'easy', hard: false, indoor: spec.indoor, spec,
      name: `${form ? form.name : 'Z2 duur'} ${min}'`, notes: [form ? form.note : 'Rustig en constant.', 'Je kunt blijven praten.', NOTE_POSITION],
      blocks: [WU(10, 50, 65), ...(form ? form.blocks(m) : [{ title: 'Duur Z2', steps: [{ m, p: 65 }] }]), CD(5)],
    });
  },

  recovery(spec) {
    const min = clamp(spec.min, 30, 60);
    return ride({
      key: 'recovery', kind: 'easy', hard: false, indoor: spec.indoor, spec,
      name: `Herstelrit ${min}'`, notes: ['Heel licht trappen, alleen om los te draaien.', NOTE_POSITION],
      blocks: [WU(5, 45, 55), { title: 'Los', steps: [{ m: min - 10, p: 55 }] }, CD(5, 45)],
    });
  },

  tempo(spec) {
    const work = twice(spec, [12, 15, 15, 20][spec.lvl || 0]);
    return intervalSession(spec, { title: 'Tempo', name: 'Tempo', work, rest: spec.min < 50 ? 3 : 5, pWork: 80 + (spec.lvl || 0), nMax: 4, pRest: 60, note: 'Vlot, maar niet hard: korte zinnen lukken nog. Zo rijd je straks langer door in een lekker tempo.' });
  },

  sweetspot(spec) {
    const lvl = spec.lvl || 0;
    const work = twice(spec, [10, spec.min >= 55 && spec.min < 65 ? 15 : 12, 15, 20][lvl]);
    return intervalSession(spec, { title: 'Sweet spot', name: 'Sweet spot', work, rest: spec.min < 50 && lvl ? 3 : 5, pWork: lvl >= 2 ? 90 : 88, nMax: spec.sets || 4, note: 'Stevig, maar je houdt het vol: een paar woorden lukken nog. Hier word je sterker van zonder dat je er dagen moe van bent.' });
  },

  threshold(spec) {
    const lvl = spec.lvl || 0;
    if (spec.form === 'heuvel') return hillRide(spec);
    return intervalSession(spec, { title: 'Drempel', name: 'Drempel', wake: true, work: lvl >= 2 ? (spec.min > 70 && spec.min < 85 ? 11 : 10) : 8, rest: 4, pWork: 97, nMax: 4, note: 'Zwaar maar beheerst. Begin zo dat je het laatste blok net zo goed rijdt als het eerste.' });
  },

  vo2(spec) {
    const lvl = spec.lvl || 0;
    return intervalSession(spec, {
      title: 'VO2max', name: 'VO2max', wake: true, work: lvl >= 2 ? 4 : 3, rest: 3, pWork: lvl >= 2 ? 108 : 110, pRest: 50, nMax: lvl === 1 ? 6 : 5,
      note: 'Blijf zitten, ook als het zwaar wordt. Zakt je vermogen ver weg, stop dan na dat blok: een paar goede blokken zijn meer waard dan veel halve.',
    });
  },

  // land: wat voor tocht je doel is. Voor de bergen groeien de blokken naar een halfuur, op het vlakke is het
  // lang in één tempo doorrijden. Past zo'n blok niet in je tijd, dan wordt het korter.
  climb(spec) {
    const lvl = spec.lvl || 0; const { land } = spec;
    if (land !== 'berg' && land !== 'vlak') {
      return intervalSession(spec, {
        title: 'Klimblok', name: 'Klimsimulatie', work: [15, 15, 20, 20][lvl], rest: spec.min < 50 ? 3 : 6, pWork: 87 + Math.min(lvl, 3),
        nMax: 3, c: 80, note: NOTE_CLIMB,
      });
    }
    const flat = land === 'vlak'; const rest = spec.min < 50 ? 3 : flat ? 5 : 6;
    const two = !flat && spec.min >= 59 && spec.min < 70; // twee blokken geven meer klimtijd dan één lang blok; de echt lange zitten in je weekendrit
    const work = two ? (lvl >= 2 ? 17 : 15) : spec.land === 'berg' && spec.min >= 42 && spec.min < 50 ? 12 : blockFit(spec.min, [20, 25, 30, 30][lvl], rest);
    return intervalSession(spec, { title: flat ? 'Stevig doorrijden' : 'Klimblok', name: flat ? 'Stevig doorrijden' : 'Klimsimulatie', work, rest: two && lvl >= 2 ? 5 : rest,
      pWork: flat ? 83 : 87 + (spec.min < 50 ? Math.min(lvl, 3) : 0), nMax: 3, c: flat ? undefined : 80, note: flat ? NOTE_STEADY : NOTE_CLIMB });
  },

  long(spec) {
    const min = Math.max(spec.min, 30); spec = fitClimbs(spec, min);
    const lvl = spec.lvl || 0;
    const few = spec.phase === 'taper' && spec.land === 'heuvel' && min >= 90; // de week voor een heuveltocht: nog een paar klimmetjes, zodat je benen het ritme houden
    const withTempo = (spec.phase === 'specifiek' && min >= 150) || !!spec.climbs || few;
    const notes = [spec.dress ? NOTE_DRESS : null, spec.indoor ? 'Lange duurrit. Blijf in Z2.' : withTempo ? 'Lange duurrit. Tussen de zware stukken door blijf je rustig.' : 'Lange duurrit. Blijf in Z2; op klimmen rustig zittend omhoog.', spec.dress ? null : noteFuel(spec), NOTE_POSITION].filter(Boolean);
    const extra = spec.dress ? ', generale repetitie' : '';
    if (!withTempo) {
      // Eén blok, ook met de snelle stukjes erin: aan het aantal blokken ziet de app of er zwaar werk aan het eind zat.
      const fast = spec.form === 'snel' && !spec.dress && min >= 90;
      const a = min - 25;
      if (spec.form === 'slot' && !spec.dress && min >= 180) return ride({
        key: 'long', kind: 'long', hard: spec.phase !== 'basis', indoor: spec.indoor, spec, name: `Lange rit ${inName(min)} met een stevig slot`,
        notes: ['Lange duurrit. In het laatste uur rijd je twee keer een kwartier iets steviger door. Praten lukt dan nog in korte zinnen.', ...notes.slice(1)],
        blocks: [WU(15, 50, 65), { title: 'Duur Z2', steps: [{ m: min - 75, p: 65 }] }, { title: 'Stevig doorrijden', n: 2, steps: [{ m: 15, p: 79 }, { m: 10, p: 62 }] }, CD(10, 50)],
      });
      if (fast) notes.splice(1, 0, 'Halverwege vijf keer een minuut sneller rondtrappen, op een lichter verzet.');
      return ride({
        key: 'long', kind: 'long', hard: spec.phase !== 'basis', indoor: spec.indoor, spec,
        name: `Lange rit ${inName(min)}${extra}`, notes,
        blocks: [WU(15, 50, 65), ...(fast ? [{ title: 'Duur Z2', steps: [{ m: Math.floor((a - 25) / 2), p: 65 }] }, { title: 'Sneller rondtrappen', n: 5, steps: [{ m: 1, p: 65, c: 100 }, { m: 4, p: 65 }] }, { title: 'Duur Z2', steps: [{ m: a - 25 - Math.floor((a - 25) / 2), p: 65 }] }] : [{ title: 'Duur Z2', steps: [{ m: a, p: 65 }] }]), CD(10, 50)],
      });
    }
    const n = few ? 1 : clamp(1 + lvl, 1, 3);
    // Het zware werk komt aan het eind, op vermoeide benen: zo is het op de dag zelf ook. Hoe het eruitziet hangt
    // af van je doel; het hele stuk duurt altijd even lang.
    // Een langere heuvelrit: de klimmetjes komen halverwege, en aan het eind drie langere klimmen. Die groeien van 6 naar 10 minuten.
    const tall = spec.land === 'heuvel' && spec.phase === 'specifiek' && n > 1 && min >= 235 ? (spec.dress ? 10 : spec.steady ? 8 : 6) : 0;
    const a = min - 25 - (spec.climbs ? spec.climbs[0] * (spec.climbs[1] + 10) : tall ? (n - 1) * 30 + 3 * (tall + 4) : n * 30);
    const end = LONG_END[spec.climbs ? 'berg' : spec.land] || LONG_END.gewoon;
    return ride({
      key: 'long', kind: 'long', hard: true, indoor: spec.indoor, spec,
      name: `Lange rit ${inName(min)} ${end.name}${extra}`, notes: [tall ? 'De korte klimmetjes komen halverwege, de langere klimmen aan het eind als je benen al moe zijn. Buiten hoeft het niet op de seconde: neem de heuvels zoals ze komen.' : end.note, ...notes, end.pose],
      blocks: [
        WU(15, 50, 65),
        { title: 'Duur Z2', steps: [{ m: tall ? Math.round(a * 0.55) : a, p: 65 }] },
        ...(tall ? [end.block(n - 1, 0), { title: 'Duur Z2', steps: [{ m: a - Math.round(a * 0.55), p: 65 }] }, { ...LONGER, steps: [{ m: tall, p: tall >= 10 ? 85 : tall >= 8 ? 86 : 88, c: 80 }, { m: 4, p: 62 }] }] : spec.steady && n > 1 ? [end.block(n - 1, 0), LONGER] : [end.block(n, 0, spec.climbs)]),
        CD(10, 50),
      ],
    });
  },

  openers(spec) {
    const min = clamp(spec.min, 30, 60); const short = min < 40; // op een korte dag korter in- en uitrijden
    return ride({
      key: 'openers', kind: 'quality', hard: false, indoor: spec.indoor, spec,
      name: `Openers ${min}'`, notes: ['Kort en fris: de benen wakker maken, niet vermoeien.', NOTE_POSITION],
      blocks: [
        WU(short ? 7 : 10, 50, 65),
        { title: 'Duur Z2', steps: [{ m: Math.max(5, min - (short ? 25 : 32)), p: 65 }] },
        { title: 'Korte versnellingen', n: 3, steps: [{ m: 1, p: 105 }, { m: 3, p: 55 }] },
        CD(short ? 6 : 10, 50),
      ],
    });
  },

  // De slotklim van Kitzbühel op de trainer, met de GPX van de organisator in SIM-modus.
  // Het blok van 60 minuten op 80% is een schatting van de duur; de helling stuurt.
  horntest(spec) {
    return ride({
      key: 'horntest', kind: 'test', hard: true, indoor: true, spec,
      name: 'Horn-test', notes: [
        'De slotklim van Kitzbühel: 7,1 km en 870 hm, gemiddeld 12%, het steilste stuk boven 20%.',
        'Rij hem met de GPX van de organisator: stuk 4, "Die Bergankunft am Kitzbüheler Horn", op echtsteil.at/strecke.html. Op je Garmin (Koers volgen) of in Rouvy stuurt de trainer de helling mee. Niet in ERG-modus.',
        'Tempo: wat je na 209 km nog volhoudt, rond 80% van je FTP. Geen tijdrit. Haalt je trainer de 20% niet, rij dat stuk dan op zijn maximum.',
        'Druk aan de voet en op de top op de rondeknop, en vul daarna je klimtijd in bij deze training. Zo zie je bij Voortgang of je sneller wordt.',
        NOTE_CLIMB,
      ],
      blocks: [WU(11, 50, 68), { title: 'Wakker maken', n: 2, steps: [{ m: 1, p: 90 }, { m: 1, p: 55 }] }, { title: 'De Horn', free: true, steps: [{ m: 60, p: 80 }] }, CD(10, 50)],
    });
  },

  // De eerste ritten van het plan: van elk tempo een stukje, en korte prikkels. Licht, want je FTP is dan nog een schatting.
  mix(spec) {
    const min = clamp(spec.min || 0, 40, 60); const n = spec.both ? 1 : min >= 48 ? 3 : 2; const quick = spec.both ? 8 : 0; const [title, steps] = MIX[spec.v] || MIX[0];
    const rest = min - 15 - n * 11 - quick;
    return ride({
      key: 'mix', kind: 'quality', hard: false, indoor: spec.indoor, spec,
      name: `Mixrit ${min}'`, notes: [
        `Van elk tempo een stukje, zodat je weer voelt hoe het zit.${spec.both ? ' Aan het eind vier korte prikkels: trap die sneller rond dan je gewend bent, op een lichter verzet.' : ''}`,
        'Voelt het te zwaar, doe het dan gerust lichter. De zware stukjes zijn kort, zo blijft de rit als geheel licht.', NOTE_POSITION],
      blocks: [WU(10, 50, 65),
        { title, n, steps: steps.map(([m, p]) => ({ m, p })) },
        ...(quick ? [{ title: 'Korte prikkels', n: 4, steps: [{ m: 0.5, p: 100, c: 100 }, { m: 1.5, p: 55 }] }] : []),
        ...(rest > 0 ? [{ title: 'Duur Z2', steps: [{ m: rest, p: 65 }] }] : []), CD(5)],
    });
  },

  prik(spec) {
    const min = clamp(spec.min || 0, 40, 60);
    return ride({
      key: 'prik', kind: 'quality', hard: false, indoor: spec.indoor, spec,
      name: `Korte prikkels ${min}'`, notes: ['Korte, lichte intervallen. Trap in de snelle stukjes sneller rond dan je gewend bent, op een lichter verzet.',
        'Je stopt terwijl je nog wel even door kunt. Zo blijven je benen fris voor de oefenrit.', NOTE_POSITION],
      blocks: [WU(10, 50, 65),
        { title: 'Snelle benen', n: 5, steps: [{ m: 1, p: 80, c: 100 }, { m: 1, p: 60 }] },
        { title: 'Korte prikkels', n: 6, steps: [{ m: 0.5, p: 105, c: 100 }, { m: 1.5, p: 55 }] },
        ...(min > 37 ? [{ title: 'Duur Z2', steps: [{ m: min - 37, p: 65 }] }] : []), CD(5)],
    });
  },

  // Dezelfde trapjes als de test, twee keer, maar je stopt onder je FTP.
  ramptry(spec) {
    const steps = []; for (let p = 45; p <= 93; p += 8) steps.push({ m: 1, p, c: 90 });
    const rest = Math.min(spec.min || 0, 75) - 39; // tijd over: rustig doorrijden
    return ride({
      key: 'ramptry', kind: 'quality', hard: false, indoor: !ctx.noTrainer, spec,
      name: 'Oefenrit voor de FTP-test', notes: [
        'Zo voelt je test straks: elke minuut een stapje zwaarder. Vandaag stop je ruim voordat het echt zwaar wordt.',
        ctx.noTrainer ? `${TEST_ROAD} Zoek die vandaag alvast uit.` : 'Let op je trapritme en je ademhaling, en zet je fiets en ventilator alvast zoals je ze bij de test wilt.',
        NOTE_POSITION,
      ],
      blocks: [WU(10, 45, 60), { title: 'Trapjes', steps }, { title: 'Rustig', steps: [{ m: 5, p: 45 }] }, { title: 'Trapjes', steps }, ...(rest >= 5 ? [{ title: 'Duur Z2', steps: [{ m: rest, p: 65 }] }] : []), CD(10, 45)],
    });
  },

  ramptest(spec) {
    const steps = [];
    for (let p = 45; p <= 166; p += 8) steps.push({ m: 1, p, c: 90 });
    return ride({
      key: 'ramptest', kind: 'test', hard: true, indoor: !ctx.noTrainer, spec,
      name: 'FTP-test (ramp)', notes: [
        'Elke minuut wordt het zwaarder. Ga door tot je het vermogen niet meer haalt, stop dan direct en fiets uit.',
        ctx.noTrainer ? TEST_ROAD : null,
        'Je nieuwe FTP is ongeveer 75% van je beste minuut. Zet die bij Instellen, of in intervals.icu als je gekoppeld bent (Settings, Ride, FTP).',
        NOTE_POSITION,
      ],
      blocks: [WU(10, 45, 60), { title: 'Wakker maken', n: 3, steps: [{ m: 0.5, p: 95 }, { m: 1, p: 50 }] }, { title: 'Rustig', steps: [{ m: 3, p: 45 }] }, { title: 'Ramp', steps }, CD(10, 45)],
    });
  },
};

// ---------------------------------------------------------------- goud
// Een eigen bibliotheek, voor wie de maker goud geeft (zie worker/poort-worker.js): eigen namen en eigen stappen voor elke
// rit, zodat een gouden rit nergens gelijk is aan een gewone. De tijd en de belasting blijven ongeveer die van de gewone rit.
// spec.gold is 1, 2 of 3: drie uitvoeringen met andere blokken, voor plek 1, 2 en 3 in de lijst. Een test bewaakt dat alles.
const at3 = (spec) => clamp((spec.gold || 1) - 1, 0, 2);
const heavy = () => (ctx.soft ? 85 : 75);
const gWarm = (spec, m) => { const k = (m < 10 ? [3, 4, 2] : [4, 5, 3])[at3(spec)]; return { title: 'Warming-up', steps: [{ m: m - k, from: 45, to: 60 }, { m: k, from: 60, to: 72 }] }; };
const gCool = (spec, m) => { const k = [2, 1.5, 1][at3(spec)]; return { title: 'Cooling-down', steps: [{ m: m - k, p: 53 }, { m: k, p: 44 }] }; };
const gCalm = (spec, m) => ({ title: 'Duur Z2', steps: [{ m, p: [63, 66, 64][at3(spec)] }] });
// Een blok van m minuten in gelijke stukken van ongeveer vijf minuten; op plek 2 een stuk meer, op plek 3 een minder.
const beat = (m, g, part) => { const k = Math.max(1, Math.floor(m / 5) + [0, 1, -1][g]); const u = r15(m / k); return Array.from({ length: k }, (_, i) => (i < k - 1 ? u : m - u * (k - 1))).flatMap(part); };

const GOLD_FORMS = {
  duw: { name: 'Snokken', note: 'Om de paar minuten versnel je een halve minuut. Daarna meteen terug naar je tempo, zonder uit te rusten.',
    steps: (m, p, c, g) => beat(m, g, (x) => [{ m: x - 0.5, p: p - 4, c }, { m: 0.5, p: p + 35, c: 95 }]) },
  schakel: { name: 'Tandje bijsteken', note: 'Elk blok begint kalm en gaat twee keer een tandje omhoog. Je trapt daarbij ook steeds iets sneller rond.',
    steps: (m, p, c, g) => { const [a, b] = [[0.25, 0.5], [0.4, 0.2], [0.3, 0.35]][g].map((x) => r15(m * x)); return [{ m: a, p: p - 8, c: 80 }, { m: b, p, c: 88 }, { m: m - a - b, p: p + 7, c: 95 }]; } },
  katoen: { name: 'Katoen geven', note: 'Om de paar minuten zet je in twee stappen aan: eerst een minuut steviger, dan kort fel. Daarna meteen terug naar je tempo.',
    steps: (m, p, c, g) => beat(m, g, (x) => [{ m: x - 1.5, p: p - 5, c }, { m: 1, p: p + 11, c: 90 }, { m: 0.5, p: p + 32, c: 97 }]) },
  stoot: { name: 'Stoempen', note: 'Stevig doorrijden, en af en toe een paar minuten op een groot verzet. Blijf zitten en duw rustig rond.',
    steps: (m, p, c, g, short) => beat(m, g === 2 && short ? 0 : g, (x) => { const a = r15(Math.min(3, x * 0.6)); return [{ m: x - a, p: p - 4, c }, { m: a, p: p + 5, c: 67 }]; }) },
  dokker: { name: 'Dokkeren', note: 'Zoals over de kasseien: eerst licht en snel rond, dan zwaar en langzaam, op bijna hetzelfde vermogen.',
    steps: (m, p, c, g) => beat(m, g, (x) => { const a = r15(x * [0.6, 0.5, 0.7][g]); return [{ m: a, p, c: 98 }, { m: x - a, p: p + 2, c: 70 }]; }) },
  vlucht: { name: 'Vroege vlucht', note: 'Elk blok begint fel, alsof je in de vlucht wilt zitten. Daarna zak je in twee stappen naar een tempo dat je volhoudt.',
    steps: (m, p, c, g) => { const [a, b] = [[0.2, 0.2], [0.15, 0.3], [0.25, 0.1]][g].map((x) => r15(m * x)).map((x, i, [y]) => (i ? x + Math.max(0, y - 3) : Math.min(3, x))); /* fel is hooguit drie minuten */ return [{ m: a, p: p + 22, c: 95 }, { m: b, p: p + 5, c: 90 }, { m: m - a - b, p: p - 7, c }]; } },
  spurt: { name: 'Eindspurt', note: 'Lang rond je grens, en aan het eind van elk blok nog een spurt. Blijf daarbij zitten en trap vooral snel rond.',
    steps: (m, p, c, g) => { const [s, q] = [[0.5, 135], [2 / 3, 126], [1 / 3, 145]][g]; return [{ m: m - s, p: p - 1, c }, { m: s, p: q, c: 100 }]; } },
  boost: { name: 'Drempelkus', note: 'Steeds een paar minuten stevig en dan één minuut net boven je grens. Daarna zak je terug naar stevig, zonder uit te rusten.',
    steps: (m, p, c, g) => beat(m, g, (x) => [{ m: x - 1, p: p - 4, c }, { m: 1, p: 107, c: 90 }]) },
  stap: { name: 'Opstap', note: 'Elk blok begint een paar minuten vlot en gaat dan door naar stevig. Ertussen rijd je rustig door, dus je staat nooit stil.',
    steps: (m, p, c, g) => { const a = [5, 4, 6][g] - (m <= 12 ? 1 : 0); return [{ m: a, p: p - 10, c }, { m: m - a, p, c }]; } },
  overonder: { name: 'Harmonica', note: 'Je wisselt steeds tussen net onder en net boven je grens. Zo leer je herstellen terwijl je zwaar doorrijdt.',
    steps: (m, p, c, g) => { const [a, b, lo, hi] = [[2, 1, 3, 6], [1.5, 1.5, 5, 4], [1, 0.5, 3, 7]][g]; return Array.from({ length: m / (a + b) }).flatMap(() => [{ m: a, p: p - lo, c }, { m: b, p: p + hi, c }]); } },
  acht: { name: 'Achtbaan', note: 'Lange blokken net boven je grens. Rijd het eerste blok beheerst: je wilt het laatste net zo goed rijden.',
    steps: (m, p, c, g) => [{ m, p: p + [0, -1, 1][g], c }] },
  drie: { name: 'Grote longen', count: true, note: 'Hard, maar elk blok even hard. Zakt je vermogen ver weg, stop dan na dat blok: een paar goede blokken zijn meer waard dan veel halve.',
    steps: (m, p, c) => [{ m, p, c }] },
  haarspeld: { name: 'Haarspelden', note: 'Een klim met bochten: op het rechte stuk trap je zwaar en rustig rond, in de bocht versnel je een minuut op een lichter verzet.',
    steps: (m, p, c, g) => beat(m, g, (x) => [{ m: x - 1, p: p - 2, c: heavy() }, { m: 1, p: p + 10, c: 90 }]) },
  aanval: { name: 'Demarrage', note: 'Je begint elk blok fel, alsof je wegrijdt. Dan vind je je tempo, en de laatste minuut geef je nog eens gas.',
    steps: (m, p, c, g) => { const a = [2, 1.5, 2.5][g]; return [{ m: a, p: p + 26, c: 90 }, { m: m - a - 1, p: p - 4, c }, { m: 1, p: p + 26, c: 90 }]; } },
  vals: { name: 'Vals plat', note: 'De weg loopt ongemerkt steeds verder op: elk blok begint rustig en wordt om de paar minuten iets zwaarder. Houd dus iets over voor het eind.',
    steps: (m, p, c, g) => { const k = [5, 4, 6][g]; const u = r15(m / k); return Array.from({ length: k }, (_, i) => ({ m: i < k - 1 ? u : m - u * (k - 1), p: Math.round(p - 9 + (17 * i) / (k - 1)), c: Math.round(80 + (10 * i) / (k - 1)) })); } },
  waaier: { name: 'Waaiers', note: 'Stevig doorrijden en om de paar minuten je beurt op kop: dan gaat het even een tandje harder.',
    steps: (m, p, c, g) => beat(m, g, (x) => [{ m: x - 1.5, p, c }, { m: 1.5, p: p + 12, c: 92 }]) },
};
// Zoals intervalSession: vul de tijd met n blokken, de rest is rustig.
function goldSet(spec, { form, kind, title, work, rest, pWork, pRest, nMax = 4, c, note, solo, tight }) {
  const f = GOLD_FORMS[form]; const g = at3(spec); const min = Math.max(spec.min, 40); const short = min <= 70;
  const wu = tight ? 8 : short ? 10 : 15; const cd = tight ? 3 : short ? 5 : 10; const time = min - wu - cd;
  // Past het langere blok maar één keer, dan liever twee gelijke blokken die iets korter zijn: zo wordt een vaste training nooit lichter.
  if (!solo) work = form === 'overonder' ? fuller(time, work, rest, nMax, 9, 3) /* in stappen van drie: dan komen de wissels precies uit */ : fuller(time, work, rest, nMax);
  const per = work + rest; const n = clamp(Math.floor(time / per), 1, nMax); const fill = spec.wasLong ? 1 : 5;
  const extra = Math.max(0, Math.floor((min - wu - cd - n * per) / fill) * fill);
  return ride({
    key: spec.fn, kind: kind || 'quality', hard: true, indoor: spec.indoor, spec, name: `${f.name} ${f.count ? `${n} keer` : `${n}x${work}'`}`, notes: [f.note, note, NOTE_POSITION].filter(Boolean),
    blocks: [gWarm(spec, tight ? 8 : 10), ...(short ? [] : [{ title: 'Aanloop', steps: [{ m: 5, p: [62, 66, 64][g] }] }]),
      { title, n, steps: clean([...f.steps(work, pWork, c, g, spec.min < 50), { m: rest, p: pRest || [56, 54, 58][g] }]) },
      ...(extra >= fill ? [gCalm(spec, extra)] : []), gCool(spec, cd)],
  });
}

// Korte felle trainingen. De eerste volgt de opzet uit onderzoek van Rønnestad (2015 en 2020): drie blokken van 13, met drie
// minuten rust ertussen. Alleen binnen, want buiten is elke 15 seconden wisselen onhandig. long = genoeg tijd voor de volle opzet.
export const GOLD_HIIT = {
  '3015': { name: 'Hagelbui', plain: 'Korte stukken hard met nog kortere pauzes. Je hart blijft hoog, terwijl elk stuk maar kort duurt.', goal: 'Heel korte pauzes, dus je zit lang vlak bij je maximum. Begin beheerst, dan haal je het laatste blok ook.',
    sets: [2, 2, 2, 3], reps: [8, 10, 13, 9], long: 13, steps: [[[0.5, 118], [0.25, 55]], [[0.5, 117], [1 / 3, 50]], [[5 / 12, 120], [0.25, 57]]] },
  '4om1': { name: 'Vier om twee', plain: 'Lange blokken hard, met twee minuten rust. Net te kort om helemaal bij te komen. Begin beheerst.', goal: 'Blokken net boven je FTP, met twee minuten rust. Net te kort om helemaal bij te komen. Begin beheerst.',
    sets: [1, 1, 1, 1], reps: [3, 4, 5, 5], steps: [[[4, 105], [2, 50]], [[3.75, 106], [2, 48]], [[4.25, 104], [2, 52]]] },
  start: { name: 'Vliegende start', plain: 'Elk blok begint kort en heel fel. Daarna rijd je iets rustiger door, maar nog steeds hard. Tussen de blokken trap je rustig door.', goal: 'Elk blok begint kort en heel fel. Daarna rijd je net boven je FTP door. Zo leer je doorrijden na een versnelling, zoals onder aan een klim.',
    sets: [1, 1, 1, 1], reps: [3, 4, 5, 5], steps: [[[1 / 3, 130], [19 / 6, 105], [2.5, 62]], [[5 / 12, 127], [37 / 12, 106], [2.5, 60]], [[0.25, 135], [3.5, 104], [2.25, 63]]] },
  '9030': { name: 'Chasse patate', plain: 'Korte blokken hard en maar een halve minuut rust. Alsof je alleen achter de kopgroep aan rijdt.', goal: 'Korte blokken ruim boven je FTP en maar een halve minuut rust. Alsof je alleen achter de kopgroep aan rijdt.',
    sets: [1, 2, 2, 2], reps: [6, 4, 5, 6], steps: [[[1.5, 112], [0.5, 50]], [[1.25, 114], [0.5, 48]], [[1.75, 110], [0.5, 52]]] },
  tank: { name: 'Tank leeg', goal: 'Eerst een stevig blok, daarna heel korte felle stukjes met nog kortere pauzes. Daarmee rijd je het laatste restje uit je benen.',
    first: [8, 9, 9, 10], sets: [2, 2, 2, 2], reps: [5, 6, 7, 8], steps: [[[1 / 3, 140], [1 / 6, 50]], [[0.25, 150], [0.25, 50]], [[5 / 12, 140], [0.25, 50]]] },
  afbouw: { name: 'Aftellen', goal: 'Elk blok is korter en iets harder dan het vorige, met hooguit drie minuten rust. Het langste heb je dus meteen gehad.',
    list: [[4, 3, 2], [4, 3.5, 2.5], [5, 4, 3], [5, 4, 3, 2]] },
  drie: { name: 'Grote longen', plain: 'Blokken van ongeveer drie minuten hard. Rijd elk blok even hard.', goal: 'Blokken van ongeveer drie minuten ruim boven je FTP. Daar groeit je zuurstofopname van. Rijd elk blok even hard.',
    sets: [1, 1, 1, 1], reps: [3, 4, 5, 5], steps: [[[3, 113], [2.5, 50]], [[3.25, 112], [2.5, 48]], [[2.75, 114], [2.5, 52]]] },
};
function goldHiitRide(spec) {
  const g = at3(spec); const v = GOLD_HIIT[['3015', 'tank'].includes(spec.v) && !spec.indoor ? 'drie' : spec.v === 'start' && (ctx.soft || ctx.hurt) ? '4om1' : spec.v] /* blessure: geen felle start */ || GOLD_HIIT.drie; const lvl = clamp(spec.lvl || 0, 0, 3);
  const title = ctx.words ? 'Korte felle blokken' : v.name; const pair = v.steps?.[g].map(([m, p]) => ({ m, p: p >= 100 && lvl === 3 && v.reps[3] === v.reps[2] && v.sets[3] === v.sets[2] ? p + 1 : p })); let say; let main; // het hoogste niveau: evenveel blokken, een tikje harder
  if (v.list) {
    const shift = [0, 0.5, -0.5][g]; const list = v.list[lvl].map((m, i, all) => (i === 0 ? m + shift : i === all.length - 1 ? Math.min(3, m - shift) : m));
    main = [{ title, steps: spin(list.flatMap((m, i) => [{ m, p: (list.length > 3 ? [108, 111, 115, 120] : [list[0] >= 4.5 ? 108 : 110, 114, 119])[i] }, { m: Math.min(m, 3), p: 50 }])) }]; say = list.map((m) => String(m).replace('.', ',')).join('-');
  } else {
    const times = lvl === 3 && v.long && spec.min >= 50 && spec.phase !== 'basis' ? v.long : v.reps[lvl] - (spec.v === '9030' && g === 2 && lvl === 3 ? 1 : 0); const sets = v.sets[lvl];
    main = Array.from({ length: sets }).flatMap((_, s) => [{ title: sets > 1 ? `${title}, blok ${s + 1}` : title, n: times, steps: spin(pair) }, ...(s < sets - 1 ? [{ title: 'Herstel', steps: [{ m: 3, p: 55 }] }] : [])]);
    if (v.first) main.unshift({ title: ctx.words ? 'Stevig blok' : 'Aanloop', steps: [{ m: v.first[lvl] + [0, 1, -1][g], p: [88, 87, 90][g] }, { m: 3, p: 55 }] });
    say = sets > 1 ? `${sets}x${times}` : `${times} keer`;
  }
  const wake = [[2, 0.5, 100, 0.5], [1, 0.75, 98, 1.25], [2, 1 / 3, 105, 2 / 3]][g];
  return ride({ key: 'hiit', kind: 'quality', hard: true, indoor: spec.indoor, spec, name: `${v.name} ${say}`, notes: [ctx.words ? v.plain || v.goal : v.goal, v.first ? 'De pauzes zijn te kort om bij te komen. Dat hoort zo.' : NOTE_HIIT],
    blocks: [gWarm(spec, 8), { title: 'Wakker maken', n: wake[0], steps: [{ m: wake[1], p: wake[2] }, { m: wake[3], p: 55 }] }, ...main, gCool(spec, 5)] });
}

// Heb je maar 30 tot 39 minuten: korte warming-up, en daarna meteen aan het werk. up: later in de fase iets zwaarder.
const GOLD_SHORT = {
  kort: { name: 'Kort en krachtig', note: 'Eén lang blok dat in drie stappen zwaarder wordt. Weinig tijd, en toch een stevige training.',
    blocks: (m, g, up) => { const [a, b] = [[0.4, 0.35], [0.3, 0.4], [0.5, 0.3]][g].map((x) => r15(m * x)); return [{ title: 'Kort en krachtig', steps: [{ m: a, p: 83 + up, c: 88 }, { m: b, p: 88 + up, c: 90 }, { m: m - a - b, p: 93 + up, c: 92 }] }]; } },
  kermis: { name: 'Kermiskoers', note: 'Korte rondjes rond je grens, met een korte versnelling uit elke bocht. De rust is kort, dus begin beheerst.',
    blocks: (m, g, up) => { const [a, s, r] = [[3.5, 0.5, 1], [2.5, 0.5, 1], [4.5, 0.5, 1.25]][g]; const n = Math.floor(m / (a + s + r)); const rest = m - n * (a + s + r);
      const lap = (p) => [{ m: a, p, c: 90 }, { m: s, p: 115, c: 97 }, { m: r, p: 55 }]; return [{ title: 'Eerste rondje', steps: lap(92 + up) }, { title: 'Kermiskoers', n: n - 1, steps: lap(97 + up) }, ...(rest > 0 ? [{ title: 'Rustig', steps: [{ m: rest, p: 60 }] }] : [])]; } },
  muur: { name: 'Muurke', note: 'Twee keer een klim. Je begint zwaar en rustig rond. Daarna schakel je lichter en rijd je harder naar de top.',
    blocks: (m, g, up) => { const u = r15(m / 2) - 2; const a = r15(u * [0.6, 0.5, 0.7][g]); return [{ title: 'Muurke', n: 2, steps: [{ m: a, p: 88 + up, c: heavy() }, { m: u - a, p: 98 + up, c: 90 }, { m: 2, p: 55 }] }]; } },
};
function goldShort(spec, form) {
  const f = GOLD_SHORT[form]; const min = Math.max(spec.min || 0, 30); const m = min - 10;
  return ride({ key: spec.fn, kind: 'quality', hard: true, indoor: spec.indoor, spec, name: `${f.name} ${min}'`, notes: [f.note, NOTE_POSITION],
    blocks: [gWarm(spec, 7), ...f.blocks(m, at3(spec), clamp((spec.lvl || 0) - 1, -1, 2)), gCool(spec, 3)] });
}
const brief = (spec) => spec.min < 40 && !spec.wasLong;

// Een piramide met het langste blok in het midden. Hoe korter het blok, hoe harder.
function goldPeak(spec) {
  const top = spec.min >= 85 ? 15 : spec.min >= 75 ? 12 : (spec.lvl || 0) >= 3 && spec.min >= 60 ? 10 : 8; const side = (spec.lvl || 0) >= 2 ? 5 : 4;
  const [e, s, t] = [[[3, 112], [side, 107], [top, 98]], [[2, 114], [side + 1, 106], [top, 98]], [[3, 111], [side, 108], [top - 1, 99]]][at3(spec)];
  const list = [e, s, t, s, e]; const extra = Math.max(0, Math.floor((spec.min - 15 - list.reduce((n, [m]) => n + m + 3, 0)) / 5) * 5);
  return ride({ key: 'threshold', kind: 'quality', hard: true, indoor: spec.indoor, spec, name: `Pieken ${list.map(([m]) => m).join('-')}`,
    notes: ['De blokken worden langer en daarna weer korter. Hoe korter het blok, hoe harder je rijdt. Houd je in de eerste helft in.', NOTE_POSITION],
    blocks: [gWarm(spec, 10), ...(extra >= 15 ? [gCalm(spec, extra)] : []) /* veel tijd over: eerst rustig, dan pas de blokken */, { title: 'Pieken', steps: list.flatMap(([m, p]) => [{ m, p }, { m: 3, p: 55 }]) }, ...(extra && extra < 15 ? [gCalm(spec, extra)] : []), gCool(spec, 5)] });
}

// Van lang en stevig naar kort en fel, zoals het laatste uur van een koers.
function goldFinale(spec) {
  const more = (spec.lvl || 0) >= 2; // verder in je opbouw duren de eerste blokken langer
  const list = (spec.min >= 75 ? (more ? [[14, 9, 5, 3], [12, 9, 6, 3], [15, 8, 4, 2]] : [[12, 8, 5, 3], [10, 8, 6, 3], [13, 7, 4, 2]]) : more ? [[11, 7, 4, 2], [10, 7, 5, 3], [12, 6, 3, 2]] : [[9, 6, 4, 2], [8, 6, 5, 3], [10, 5, 3, 2]])[at3(spec)];
  const extra = Math.max(0, Math.floor((spec.min - 15 - list.reduce((n, m) => n + m + 3, 0)) / 5) * 5);
  return ride({ key: 'threshold', kind: 'quality', hard: true, indoor: spec.indoor, spec, name: `Finale ${list.join('-')}`,
    notes: ['Elk blok is korter en harder dan het vorige, zoals het laatste uur van een koers. Begin rustig genoeg, dan heb je aan het eind nog over.', NOTE_POSITION],
    blocks: [gWarm(spec, 10), ...(extra >= 15 ? [gCalm(spec, extra)] : []), { title: 'Finale', steps: list.flatMap((m, i) => [{ m, p: [93, 99, 106, 120][i] }, { m: 3, p: 55 }]) }, ...(extra && extra < 15 ? [gCalm(spec, extra)] : []), gCool(spec, 5)] });
}

// Op weg naar een heuveltocht, in drie delen die steeds iets langer worden. Net als de Heuvelronde (hillRide), met andere blokken.
function goldHills(spec) {
  const g = at3(spec); const part = clamp(spec.part || 1, 1, 3); const min = clamp(spec.min || 0, 45, 90);
  const end = [5, 6, 6][part - 1]; const room = min - 10 - 6 - end * 1.5 - 5; const n = room >= 18 ? 2 : 1;
  const off = part === 3 || n === 1 ? 3 : 4; const w = clamp(Math.floor(room / n) - off, 4, (n === 1 ? [10, 12, 14] : min >= 80 ? [12, 13, 15] : [7, 9, 11])[part - 1]); const rest = room - n * (w + off); const a = r15(w * [0.5, 0.6, 0.4][g]);
  const [q, qp] = [[0.75, 122], [1, 116], [2 / 3, 125]][g]; const [z, zp] = [[2 / 3, 122], [0.75, 118], [5 / 12, 127]][g]; const early = rest >= 12 ? rest - 5 : 0; // is er tijd over, dan vooral voor de lange klim: zo zijn je benen aan het eind echt moe
  return ride({ key: 'threshold', kind: 'quality', hard: true, indoor: spec.indoor, spec, name: 'De HEL-lingen',
    notes: ['Eerst een paar steile stukjes, dan lang doorrijden rond je grens, en aan het eind weer steil als je benen al moe zijn. Dat laatste is waar het om gaat.', NOTE_POSITION],
    blocks: [gWarm(spec, 10), { title: 'Steile stukjes', n: 3, steps: [{ m: q, p: qp, c: 95 }, { m: 2 - q, p: 55 }] },
      ...(early ? [gCalm(spec, early)] : []), { title: 'De lange klim', n, steps: [{ m: a, p: 93, c: heavy() }, { m: w - a, p: 99, c: 88 }, { m: off, p: 55 }] },
      ...(rest > early ? [gCalm(spec, rest - early)] : []), { title: 'Steil op vermoeide benen', n: end, steps: [{ m: z, p: zp, c: 95 }, { m: 1.5 - z, p: 55 }] }, gCool(spec, 5)] });
}

// Rustige ritten. Het vermogen blijft gemiddeld dat van een gewone rustige rit; eb is alleen voor wie zijn vermogen ziet.
const gLoop = (spec, m, title, steps) => { const one = steps.reduce((t, s) => t + s.m, 0); const n = Math.max(1, Math.floor(m / one)); const rest = m - n * one; return [{ title, n, steps }, ...(rest > 0 ? [gCalm(spec, rest)] : [])]; };
const cadRow = (list) => list.map(([m, c]) => ({ m, p: 65, c }));
export const GOLD_EASY = {
  ladder: { name: 'Cadansladder', title: 'Cadansladder', note: 'Je trapt in stapjes sneller rond en dan weer langzamer, op een licht verzet. Bovenin trap je even gewoon rond, en dan nog één keer snel. Het vermogen blijft rustig. Ga je stuiteren op je zadel, trap dan iets langzamer.',
    steps: () => [[[3, 95], [2, 105], [1, 115], [2, 85], [1, 115], [2, 105], [3, 95], [1, 85]], [[4, 90], [3, 100], [2, 110], [1, 80], [2, 110], [3, 100]], [[2, 88], [2, 98], [2, 108], [1, 115], [2, 108], [2, 98], [3, 88]]].map(cadRow) },
  wissel: { name: 'Wisselslag', title: 'Licht en zwaar', note: 'Eerst een licht verzet en snel rond, dan een zwaarder verzet en rustig rond. Het vermogen blijft hetzelfde.',
    steps: () => [[[6, 95], [4, heavy()]], [[5, 97], [5, heavy()]], [[7, 93], [3, heavy()]]].map(cadRow) },
  eb: { name: 'Eb en vloed', title: 'Eb en vloed', note: 'Lang heel rustig, en dan een paar minuten iets steviger. Ook bij vloed blijft het rustig.',
    steps: () => [[[7, 62], [3, 72]], [[8, 62], [4, 71]], [[5, 61], [3, 71]]].map((l) => l.map(([m, p]) => ({ m, p }))) },
  vonken: { name: 'Vonken', title: 'Vonken', note: 'Rustig rijden met af en toe een minuut vlot rondtrappen. Je ademhaling mag daarna meteen weer zakken.',
    steps: () => [[[6, 64], [1, 74]], [[7, 64], [1, 74]], [[5, 63], [1, 75]]].map(([a, b]) => [{ m: a[0], p: a[1] }, { m: b[0], p: b[1], c: 95 }]) },
};

// Het laatste stuk van de lange rit in de laatste weken. Even lang en even zwaar als bij LONG_END, met wissels erin.
const surge = (m, g, less = 0) => { const [a, p, b, q] = [[4, 77, 1, 92], [3.5, 76, 1.5, 88], [4.5, 78, 0.5, 100]][g]; return Array.from({ length: m / 5 }).flatMap(() => [{ m: a, p: p - less, c: 80 }, { m: b, p: q - less, c: 90 }]); };
const GOLD_END = {
  gewoon: { name: 'met tempowissels', note: `De tempoblokken komen aan het eind, ${LATE}`, pose: NOTE_CLIMB, block: (n, g) => ({ title: 'Tempowissels', n, steps: [...surge(20, g), { m: 10, p: 63 }] }) },
  berg: { name: 'met haarspelden', note: `De lange klimblokken komen aan het eind, ${LATE}`, pose: NOTE_CLIMB,
    block: (n, g, climbs) => (climbs ? { title: 'Haarspelden', n: climbs[0], steps: [...(climbs[2] ? [...surge(climbs[1] - climbs[2], g, 3), ...surge(climbs[2], g, climbs[0] >= 2 && climbs[1] >= 45 ? -5 : -8)] : surge(climbs[1], g, climbs[1] >= 35 ? 3 : 1)), { m: 10, p: 63 }] } : { title: 'Haarspelden', n: Math.min(n, 2), steps: n === 3 ? [...surge(30, g), { m: 15, p: 63 }] : [...surge(25, g), { m: 5, p: 63 }] }) },
  heuvel: { name: 'met steile bultjes', note: `De steile bultjes komen aan het eind, ${LATE} Buiten hoeft het niet op de seconde: neem de heuvels zoals ze komen.`, pose: NOTE_CLIMB,
    block: (n, g) => ({ title: 'Steile bultjes', n: n * 5, steps: [[[1, 105], [1.5, 90], [3.5, 63]], [[1.5, 100], [1, 88], [3.5, 63]], [[0.75, 108], [2, 90], [3.25, 63]]][g].map(([m, p]) => ({ m, p })) }) },
  vlak: { name: 'met waaiers', note: `Aan het eind rijd je lang stevig door, ${LATE}`, pose: NOTE_STEADY,
    block: (n, g) => ({ title: 'Waaiers', steps: [...Array.from({ length: n * 3 - 1 }).flatMap(() => [[[8, 74], [2, 84]], [[7, 73], [3, 82]], [[8.5, 74], [1.5, 87]]][g].map(([m, p]) => ({ m, p }))), { m: 10, p: 63 }] }) },
};
// Een lange rit voor een heuveltocht: het aantal bultjes groeit per week. Vanaf een stuk of tien zit een derde al halverwege, zoals
// in de tocht zelf, en de rest aan het eind. long: er komen ook drie langere klimmen bij, van zoveel minuten.
function goldBumps(spec, min, g, { n, long, mid = 0 }) {
  const climb = long ? 3 * (long + 4) : 0; const longer = { ...LONGER, steps: [{ m: long, p: min >= 330 ? 78 : long >= 10 ? 85 : long >= 8 ? 86 : 88, c: 80 } /* de allerlangste rit is al zwaar genoeg */, { m: 4, p: 62 }] };
  const bumps = (k) => ({ ...GOLD_END.heuvel.block(1, g), n: k }); const way = GOLD_LONG[spec.form] || GOLD_LONG.wissel; const steps = way.steps(g).map(([m, p, c]) => ({ m, p, ...(c ? { c } : {}) }));
  const early = mid ? Math.max(2, Math.floor(n / 3) - 1) : n >= 8 ? Math.max(3, Math.floor(n / 3)) : 0; const room = min - 25 - n * 6 - climb - mid * 11; const half = { title: 'Klimmen halverwege', n: mid, steps: [{ m: 7, p: 90, c: 80 }, { m: 4, p: 62 }] }; const first = early ? Math.round(room * 0.45) : room;
  return ride({ key: 'long', kind: 'long', hard: true, indoor: spec.indoor, spec, name: `Grote ronde ${inName(min)} ${GOLD_END.heuvel.name}${spec.dress ? ', generale repetitie' : ''}`,
    notes: [early ? 'Een deel van de steile bultjes komt halverwege, de rest aan het eind als je benen al moe zijn. Buiten hoeft het niet op de seconde: neem de heuvels zoals ze komen.' : GOLD_END.heuvel.note, spec.dress ? NOTE_DRESS : null, way.note(), spec.dress ? null : noteFuel(spec), NOTE_CLIMB, NOTE_POSITION].filter(Boolean),
    blocks: [gWarm(spec, 15), ...gLoop(spec, first, way.title, steps), ...(early ? [mid && !spec.dress && !ctx.soft && !ctx.hurt ? { ...bumps(early), title: 'Extra steile bultjes', steps: bumps(early).steps.map((s, i) => (i ? s : { ...s, p: s.p + 10 })) } : bumps(early), ...(mid ? [half] : []), ...gLoop(spec, room - first, way.title, steps)] : []), bumps(n - early), ...(long ? [longer] : []), gCool(spec, 10)] });
}
const GOLD_MIX = [['Een hapje van alles', [[2, 62], [3, 77], [1, 97], [2, 70], [1, 88], [2, 55]]], ['Heen en weer', [[2, 64], [2, 82], [2, 60], [1, 96], [2, 76], [2, 56]]], ['Met een toetje', [[3, 66], [2, 74], [1, 84], [2, 60], [1, 97], [2, 57]]]];
const keep = (fn, name) => (spec) => { const w = LIB[fn](spec); return { ...w, name: `${name}${w.indoor && / \(binnen\)$/.test(w.name) ? ' (binnen)' : ''}` }; };
const oneOf = (form, list) => (list.includes(form) ? form : list[0]);

const NOTE_FILM = 'Tip: zet er een fietsvideo bij op, van een rit door de bergen of langs de kust. Dan gaat de tijd sneller.';
// De lange rit: drie manieren om de tijd te breken, allemaal rustig.
const GOLD_LONG = {
  wissel: { name: '', title: 'Rustig met wissels', steps: (g) => [[[18, 65], [6, 65, 95], [6, 67, heavy()]], [[21, 65], [5, 65, 95], [4, 67, heavy()]], [[14, 65], [8, 65, 95], [8, 67, heavy()]]][g],
    note: () => `Lang en rustig. Af en toe trap je even sneller rond${ctx.soft ? '' : ', en daarna even zwaarder en langzamer'}. Je kunt blijven praten.` },
  kop: { name: ' met kopbeurten', title: 'Rustig met kopbeurten', steps: (g) => [[[8.5, 64], [1.5, 73, 95]], [[6, 64], [1, 74, 92]], [[13, 64], [2, 72, 95]]][g],
    note: () => 'Lang en rustig. Om de zoveel tijd neem je je beurt op kop: even iets vlotter, daarna meteen weer terug. Je kunt blijven praten.' },
  golf: { name: ' met golven', title: 'Rustig met golven', steps: (g) => [[[20, 63], [10, 70]], [[17, 63], [8, 70]], [[24, 63], [11, 70]]][g],
    note: () => 'Lang en rustig, in lange golven: eerst heel ontspannen, dan een poos iets steviger. Je kunt blijven praten.' },
};
const GOLD_LIB = {
  hiit: goldHiitRide,
  z2(spec) {
    const min = Math.max(spec.min, 30); const feel = !spec.indoor && !ctx.outdoorPower; const form = oneOf(spec.form, Object.keys(GOLD_EASY)); const f = GOLD_EASY[form === 'wissel' && ctx.soft ? 'ladder' : feel && form === 'eb' ? 'vonken' : form];
    return ride({ key: 'z2', kind: 'easy', hard: false, indoor: spec.indoor, spec, name: `${f.name} ${min}'`, notes: [f.note, 'Je kunt blijven praten.', NOTE_POSITION],
      blocks: [gWarm(spec, 10), ...gLoop(spec, min - 15, f.title, f.steps()[at3(spec)]), gCool(spec, 5)] });
  },
  recovery(spec) {
    const min = clamp(spec.min, 30, 60); const a = [4, 5, 3][at3(spec)]; const m = min - 10; const n = Math.floor(m / (a + 1)); const rest = m - n * (a + 1);
    return ride({ key: 'recovery', kind: 'easy', hard: false, indoor: spec.indoor, spec, name: `Uitbollen ${min}'`, notes: ['Heel licht trappen, met af en toe een minuut sneller rond zonder kracht.', NOTE_POSITION],
      blocks: [{ title: 'Warming-up', steps: [{ m: 5, from: 42, to: 54 }] }, { title: 'Los', n, steps: [{ m: a, p: 54 }, { m: 1, p: 56, c: 95 }] }, { title: 'Cooling-down', steps: [{ m: 5 + rest, p: 46 }] }] });
  },
  tempo: (spec) => (brief(spec) ? goldShort(spec, 'kort') : goldSet(spec, { form: oneOf(spec.form, ['schakel', 'duw', 'katoen']), title: 'Tempo', work: [12, 15, 15, 20][spec.lvl || 0], rest: spec.min < 50 ? 3 : 5, pWork: 80 + (spec.lvl || 0), pRest: 60 })),
  sweetspot(spec) {
    if (brief(spec)) return goldShort(spec, 'kort');
    const lvl = spec.lvl || 0; const form = oneOf(['dokker', 'stoot'].includes(spec.form) && ctx.soft ? 'boost' : spec.form, ['stap', 'boost', 'stoot', 'dokker', 'vlucht', 'vals']); const pWork = lvl >= 2 ? 90 : 88;
    return goldSet(spec, { form, title: 'Sweet spot', rest: spec.min < 50 && lvl && !spec.hold ? 3 : 5, pWork, nMax: spec.sets || 4, ...(form === 'stap' ? { work: spec.hold ? 10 : lvl >= 2 && spec.min >= 75 ? 20 : lvl >= 3 && spec.min >= 59 && spec.min < 65 ? 17 : 15, pRest: 65 } : { work: [10, spec.min >= 55 && spec.min < 65 ? 15 : 12, 15, 20][lvl] }) });
  },
  threshold(spec) {
    if (spec.form === 'heuvel') return goldHills(spec);
    if (brief(spec)) return goldShort(spec, 'kermis');
    if (!['overonder', 'spurt'].includes(spec.form) && spec.min >= 55) return spec.form === 'finale' ? goldFinale(spec) : goldPeak(spec);
    return goldSet(spec, { form: spec.form === 'spurt' ? 'spurt' : 'overonder', title: 'Drempel', work: (spec.lvl || 0) < 2 ? 9 : spec.min >= 53 && spec.min < 63 ? 15 : 12, rest: spec.min < 50 && (spec.lvl || 0) >= 2 ? 3 : 4, pWork: 97, nMax: Math.min(spec.sets || 4, (spec.lvl || 0) >= 2 ? 3 : 4) });
  },
  vo2(spec) {
    if (brief(spec)) return goldShort(spec, 'kermis');
    const lvl = spec.lvl || 0; const g = at3(spec);
    if (oneOf(spec.form, ['acht', 'drie']) === 'acht' && spec.min >= 50) return goldSet(spec, { form: 'acht', title: 'Lange blokken', work: lvl >= 2 && g === 0 && spec.min < 70 ? 9 : lvl >= 2 && g === 1 && spec.min >= 80 ? 10 : [8, 9, 7][g], rest: lvl >= 2 ? 4 : 3, pWork: 102 + (g === 2 ? 0 : Math.min(lvl, 1)), pRest: 50, nMax: lvl >= 2 && !(g === 1 && spec.min >= 80) ? 4 : 3 });
    return goldSet(spec, { form: 'drie', title: 'VO2max', work: [3, 3.25, 2.75][g], rest: 2.5, pWork: [114, 113, 115][g] + (lvl === 3 && spec.min < 55 ? 1 : 0), pRest: 50, nMax: [4, 5, 6, 6][lvl] });
  },
  climb(spec) {
    if (brief(spec)) return goldShort(spec, 'muur');
    const lvl = spec.lvl || 0; const flat = spec.land === 'vlak'; const rest = spec.min < 50 ? 3 : flat ? 5 : 6; const form = flat ? 'waaier' : ctx.soft && spec.form !== 'vals' ? 'aanval' : oneOf(spec.form, ['haarspeld', 'aanval', 'vals']); // knie of rug: niet zwaar trappen
    // Geen tijd voor twee lange blokken? Dan twee van ruim een kwartier. De echt lange klimblokken zitten in je weekendrit.
    const two = spec.land === 'berg' && spec.min >= 59 && spec.min < 75;
    const top = two && spec.top && spec.min >= 60; // de langste klimblokken: iets korter in- en uitrijden, zodat er twee keer 20 minuten in een uur past
    const one = top && spec.one; // één lang blok, als een echte slotklim
    const work = one ? 40 : top ? 20 : two ? (lvl >= 2 ? 17 : 15) : spec.land === 'berg' && spec.min >= 42 && spec.min < 50 ? 12 : flat || spec.land === 'berg' ? blockFit(spec.min, [20, 25, 30, 30][lvl], rest) : [15, 15, 20, 20][lvl];
    return goldSet(spec, { form, title: flat ? 'Stevig doorrijden' : 'Klimblok', work, rest: top ? 4.5 : two ? 5 : rest, solo: !!(one || top || two), tight: !!top,
      pWork: flat ? 83 : spec.land === 'berg' ? (form === 'vals' ? 91 : 87 + (spec.min < 50 ? Math.min(lvl, 3) : 0)) : 87 + Math.min(lvl, 3), nMax: 3, c: flat ? undefined : 80, note: flat ? 'Zoek een houding die je lang volhoudt, en zak na elke beurt meteen terug naar je tempo.' : form === 'aanval' ? NOTE_CLIMB : null });
  },
  long(spec) {
    const min = Math.max(spec.min, 30); spec = fitClimbs(spec, min);
    const g = at3(spec); const few = spec.phase === 'taper' && spec.land === 'heuvel' && min >= 90; const hills = spec.bumps && spec.land === 'heuvel' && spec.phase === 'specifiek' && min >= 150 ? spec.bumps : null; if (hills) return goldBumps(spec, min, g, hills); const n = few ? 1 : clamp(1 + (spec.lvl || 0), 1, 3); const end = spec.climbs ? GOLD_END.berg : few ? GOLD_END.heuvel : spec.tempo && min >= 150 ? GOLD_END.gewoon : spec.phase === 'specifiek' && min >= 150 ? GOLD_END[spec.land] || GOLD_END.gewoon : null;
    const both = spec.steady && n > 1 && min >= 250; /* genoeg tijd: alle bultjes en ook de langere klimmen */ const kick = spec.sprints && !end && min >= 90 && !ctx.soft && !ctx.hurt; /* met een blessure geen sprintjes */ const room = min - 25 - (kick ? 15 : 0) - (spec.climbs ? spec.climbs[0] * (spec.climbs[1] + 10) : few ? 18 : end ? n * 30 + (both ? 30 : 0) : 0); const half = room < 60 ? 0.5 : 1;
    const way = GOLD_LONG[spec.form] || GOLD_LONG.wissel; const steps = way.steps(g).map(([m, p, c]) => ({ m: m * half, p, ...(c ? { c } : {}) }));
    const split = (spec.climbs?.[0] >= 3 || spec.climbs?.[1] >= 35) && room >= 80; const steep = !split || spec.climbs[1] < 35 ? 0 : spec.dress ? 10 : spec.climbs[1] >= 45 ? 15 : 10; /* zo lang is het laatste stuk van de slotklim steiler */ /* in de zwaarste weken komt één klimblok al halverwege, zoals in de tocht zelf */ const first = Math.round(room * 0.45);
    const calm = split ? [...gLoop(spec, first, way.title, steps), { title: 'Lange klim, gelijkmatig', steps: [{ m: spec.climbs[1], p: 78, c: 80 }, { m: 10, p: 63 }] }, ...gLoop(spec, room - first, way.title, steps)] : room >= 30 * half ? gLoop(spec, room, way.title, steps) : [{ title: 'Duur Z2', steps: room >= 10 ? [{ m: room - 4, p: 64 }, { m: 4, p: 66, c: 95 }] : [{ m: room, p: 64 }] }]; if (kick) { const [n, m] = [[5, 1 / 6], [4, 0.2], [6, 1 / 6]][g]; calm.push({ title: 'Korte sprintjes', n, steps: [{ m, p: 150, c: 105 }, { m: 15 / n - m, p: 60 }] }); }
    const notes = [kick ? `Aan het eind ${[5, 4, 6][g]} sprintjes van een tel of tien, met ruim rust ertussen. Fel en soepel, niet tot het gaatje. Geen zin of moe? Rijd dan gewoon rustig door.` : null, spec.dress ? NOTE_DRESS : null, way.note(), spec.dress ? null : noteFuel(spec), spec.film && spec.indoor && min >= 60 ? NOTE_FILM : null, end?.pose, NOTE_POSITION].filter(Boolean);
    return ride({ key: 'long', kind: 'long', hard: spec.phase !== 'basis', indoor: spec.indoor, spec, name: `${min < 60 ? 'Blokje om' : 'Grote ronde'} ${inName(min)}${end ? ` ${end.name}` : kick ? ' met sprintjes' : way.name}${spec.dress ? ', generale repetitie' : ''}`,
      notes: end ? [split ? 'Het eerste klimblok komt al halverwege, de andere aan het eind als je benen moe zijn. Zo gaat het in de bergen ook.' + ' De eerste klim rijd je zo gelijkmatig mogelijk.' + (steep ? ` ${steep === 15 ? 'Het laatste kwartier is' : `De laatste ${steep === 10 ? 'tien' : steep} minuten klimmen zijn`} het zwaarst: bewaar daar iets voor.` : '') : end.note, ...notes] : notes, blocks: [gWarm(spec, 15), ...calm, ...(end && spec.steady && n > 1 ? [end.block(both ? n : n - 1, g), LONGER] : few ? [{ ...end.block(1, g), n: 3 }] /* zes dagen voor je doel: alleen even voelen */ : end ? [end.block(n, g, split ? [spec.climbs[0] - 1, spec.climbs[1], steep] : spec.climbs)] : []), gCool(spec, 10)] });
  },
  openers(spec) {
    const min = clamp(spec.min, 30, 60); const short = min < 40; const [n, a, p, b] = [[4, 2 / 3, 108, 7 / 3], [3, 1.25, 104, 2.75], [6, 0.5, 112, 1.5]][at3(spec)];
    return ride({ key: 'openers', kind: 'quality', hard: false, indoor: spec.indoor, spec, name: `Benen wakker ${min}'`, notes: ['Kort en fris: je benen wakker maken, niet vermoeien.', NOTE_POSITION],
      blocks: [gWarm(spec, short ? 7 : 10), gCalm(spec, Math.max(5, min - (short ? 25 : 32))), { title: 'Benen wakker', n, steps: [{ m: a, p }, { m: b, p: 55 }] }, gCool(spec, short ? 6 : 10)] });
  },
  mix(spec) {
    const g = at3(spec); const min = clamp(spec.min || 0, 40, 60); const n = spec.both ? 1 : min >= 48 ? 3 : 2; const quick = spec.both ? 8 : 0; const [title, steps] = GOLD_MIX[g]; const rest = min - 15 - n * 11 - quick;
    return ride({ key: 'mix', kind: 'quality', hard: false, indoor: spec.indoor, spec, name: `Proeverij ${min}'`, notes: [
      `Je proeft van elk tempo tot rond je grens, zodat je weer voelt hoe het zit.${spec.both ? ' Aan het eind vier korte prikkels: trap die sneller rond dan je gewend bent, op een lichter verzet.' : ''}`,
      'Voelt het te zwaar, doe het dan gerust lichter. De zware stukjes zijn kort, zo blijft de rit als geheel licht.', NOTE_POSITION],
      blocks: [gWarm(spec, 10), { title, n, steps: steps.map(([m, p]) => ({ m, p })) }, ...(quick ? [{ title: 'Korte prikkels', n: 4, steps: [{ m: [0.75, 1, 2 / 3][g], p: 98, c: 100 }, { m: [1.25, 1, 4 / 3][g], p: 55 }] }] : []),
        ...(rest > 0 ? [gCalm(spec, rest)] : []), gCool(spec, 5)] });
  },
  prik(spec) {
    const g = at3(spec); const min = clamp(spec.min || 0, 40, 60); const [n, a, p, b] = [[8, 1 / 3, 88, 7 / 6], [6, 0.75, 86, 1.25], [4, 1, 84, 2]][g]; const [k, x] = [[4, 1.5], [5, 1.25], [4, 1.25]][g];
    return ride({ key: 'prik', kind: 'quality', hard: false, indoor: spec.indoor, spec, name: `Vlugge voeten ${min}'`, notes: ['Korte, lichte stukjes waarin je sneller rondtrapt dan je gewend bent, op een lichter verzet.',
      'Je stopt terwijl je nog wel even door kunt. Zo blijven je benen fris voor de oefenrit.', NOTE_POSITION],
      blocks: [gWarm(spec, 10), { title: 'Snelle benen', n: k, steps: [{ m: x, p: 79, c: 100 }, { m: (10 - k * x) / k, p: 59 }] }, { title: 'Korte prikkels', n, steps: [{ m: a, p, c: 110 }, { m: b, p: 55 }] },
        ...(min > 37 ? [gCalm(spec, min - 37)] : []), gCool(spec, 5)] });
  },
  // Een test meet alleen goed als hij voor iedereen gelijk is: alleen de naam is anders.
  ramptry: keep('ramptry', 'Parcoursverkenning'), ramptest: keep('ramptest', 'Trapjestest'), horntest: keep('horntest', 'Slotklimtest'),
};

// ---------------------------------------------------------------- hardlopen
// Alles in hartslag (% van je drempelhartslag bij lopen): bij lopen is er zelden een
// betrouwbare vermogensmeter, en je tempo kent de app niet. p bepaalt de zone.
const NOTE_RUN_FEEL = 'Bij korte blokken loopt je hartslag achter: loop die op gevoel.';
const onRun = (blocks) => blocks.map((b) => ({ ...b, steps: b.steps.map((s) => (s.hr || s.p == null ? s : { ...s, hr: runBand(s.p) })) }));
// Een tempo in seconden per km als 5:41.
export const paceText = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
function runSession({ key, name, kind, hard = true, notes: said = [], blocks: plain, spec, formed = false }) {
  const blocks = onRun(plain);
  const notes = ctx.pace && blocks.some((b) => b.title === 'Wedstrijdtempo') ? [...said, `Voor ${ctx.race} is je wedstrijdtempo ${paceText(ctx.pace)} per km. Loopt je hartslag te hoog op, volg dan je hartslag.`] : said; // alleen met een eigen doeltijd
  const say = formed ? [runWords(blocks)] : [];
  return {
    key, kind, hard, indoor: false, sport: 'Run', onHr: true, spec, blocks, notes, name,
    minutes: Math.round(blocksMinutes(blocks)), load: Math.round(blocksLoad(blocks)),
    text: [...notes, ...say, '', renderBlocks(blocks, true)].join('\n').trim(),
    simple: kind === 'test' ? null : simpleRun(notes, blocks, kind === 'quality'),
  };
}
// De kern van een loop in gewone woorden, voor wie de stapjes niet op zijn horloge ziet.
const inWords = (m) => (m < 1 ? `${Math.round(m * 60)} seconden` : Number.isInteger(m) ? `${m} min` : `${Math.floor(m)} min ${Math.round((m % 1) * 60)} s`);
const pace = (s) => s.say || (s.p <= 60 ? 'heel rustig' : s.p <= 73 ? 'rustig' : s.p <= 90 ? 'iets vlotter' : s.p <= 103 ? 'stevig' : s.m < 1 ? 'vlot' : 'hard');
function runWords(blocks) {
  return `Zo loop je hem: ${blocks.map((b) => b.say || `${b.n > 1 ? `${b.n} keer ` : ''}${b.steps.map((s) => `${inWords(s.m)} ${b.title === 'Wedstrijdtempo' && s.p >= 75 && !s.say ? 'op wedstrijdtempo' : pace(s)}`).join(' en ')}`).join(', dan ')}.`;
}
// Voor een horloge dat korte stapjes niet goed toont: inlopen, één blok, uitlopen. Wat je in dat blok doet, staat in woorden.
// null = de training heeft zo weinig stapjes dat hij geen eenvoudige versie nodig heeft.
function simpleRun(notes, blocks, hard) {
  const core = flatSteps(blocks.slice(1, -1));
  if (core.length < 3) return null;
  const m = core.reduce((n, s) => n + s.m, 0); const bands = core.map((s) => s.hr || hrBand(s.p));
  const long = hard ? [] : core.filter((s) => s.m >= 1); /* bij rustige lopen tellen korte versnellingen niet mee voor de bovengrens */ const top = (long.length ? long : core).map((s) => (s.hr || hrBand(s.p))[1]);
  const kern = { title: 'Je training', steps: [{ m: Math.round(m * 60) / 60, p: 72, hr: [Math.min(...bands.map((x) => x[0])), Math.max(...top)] }] };
  return [...notes, runWords(blocks), 'Je horloge laat dit als één blok zien; de wissels doe je zelf.', '', renderBlocks([blocks[0], kern, blocks[blocks.length - 1]], true)].join('\n').trim();
}
const IN = (m = 10) => ({ title: 'Inlopen', steps: [{ m, p: 55 }] });
const WARM = (easy) => (easy >= 5 ? IN(10) : { title: 'Inlopen', steps: [{ m: 7, p: 55 }, { m: 3, p: 72, hr: [76, 85] }] }); // geen rustig stuk na het inlopen: dan gaan de laatste minuten al wat vlotter
const OUT = (m = 5) => ({ title: 'Uitlopen', steps: [{ m, p: 50 }] });
// Wie net begint: steeds een paar minuten lopen en 1 minuut wandelen, ook als stappen op je horloge. Het lopen duurt gaandeweg langer.
const WALKS = (min, walk) => { const run = Math.min(typeof walk === 'number' ? walk : 4, Math.max(2, Math.floor((min - 10) / 2) - 1)); const n = Math.floor((min - 10) / (run + 1)); const left = min - 10 - n * (run + 1); const extra = left >= 3 ? left - 1 : 0; const over = extra ? 0 : left; /* wat overblijft wordt nog een korter stukje lopen */
  return [{ title: 'Inwandelen', steps: [{ m: 5, p: 50, say: 'stevig wandelen' }] }, { title: 'Lopen en wandelen', n, steps: [{ m: run, p: 70, hr: [65, 90], say: 'rustig lopen' }, { m: 1, p: 50, say: 'wandelen' }] }, ...(extra ? [{ title: 'Nog een korter stuk', steps: [{ m: extra, p: 70, hr: [65, 90], say: 'rustig lopen' }, { m: 1, p: 50, say: 'wandelen' }] }] : []),
    { title: 'Uitwandelen', steps: [{ m: 5 + over, p: 50, say: 'wandelen' }] }]; };
// Dicht bij je wedstrijd mag je maag wennen aan iets meer.
const runFuel = (spec, min) => (spec.phase === 'specifiek' && min >= 120 ? 'Oefen meteen je eten en drinken: werk toe naar 60 g koolhydraten per uur, en iets meer als je maag dat goed verdraagt. Neem wat je straks ook neemt.' : 'Oefen meteen je eten en drinken: 30 tot 60 g koolhydraten per uur, wat je straks ook neemt.');
const WALK_NOTE = 'Loop zo langzaam dat je kunt praten. Kun je praten, dan is een hogere hartslag niet erg. Gaat het makkelijk, sla dan gerust een wandelminuut over.';
const EASY = (m) => (m >= 1 ? [{ title: 'Rustig lopen', steps: [{ m, p: 72 }] }] : []);
const STRIDES = (n) => ({ title: 'Versnellingen', n, steps: [{ m: 1 / 3, p: 108, hr: LOOSE }, { m: 5 / 3, p: 60 }] });

// Blokken met rust ertussen; wat overblijft is rustig lopen, meteen na het inlopen.
// forms: andere verdelingen van dezelfde minuten. Geeft een vorm niets terug, dan past hij niet en blijft het bij gelijke blokken.
function runIntervals(spec, { name, title, work, rest, p, hr, nMax, note, minTotal = 30, forms = {}, share = 1 }) {
  const min = clamp(Math.round(spec.min || 45), minTotal, 90);
  const room = min - 15;
  const w = Math.min(work, room - rest);
  const n = clamp(Math.floor(Math.min(room, min * share) / (w + rest)), 1, nMax);
  const form = !ctx.hurt && forms[spec.form]?.(n, w, rest, min, spec);
  if (form) {
    const used = blocksMinutes(form.blocks);
    return runSession({ key: spec.fn, kind: 'quality', spec, formed: true, notes: [form.note], name: `${name} ${form.name}`,
      blocks: [WARM(room - used), ...EASY(room - used), ...form.blocks, OUT(5)] });
  }
  return runSession({
    key: spec.fn, kind: 'quality', spec, notes: [note],
    name: `${name} ${n}x${w}'`,
    blocks: [WARM(room - n * (w + rest)), ...EASY(room - n * (w + rest)), { title, n, steps: [{ m: w, p, ...(hr ? { hr } : {}) }, { m: rest, p: 55 }] }, OUT(5)],
  });
}

// Vormen voor de tempoloop en de intervallen. n blokken van w minuten met rest ertussen: samen altijd even lang.
const TEMPO_FORMS = {
  trap: (n, long, rest) => { if (long < 6) return null; /* te kort om in te delen */ const w = n >= 4 ? Math.min(long, 9) : long; return { name: `in trapjes ${n}x${w}'`, note: 'Elk blok begint beheerst en eindigt een tikje sneller. Houd iets over voor de tweede helft. Je hartslag komt na een minuut of twee pas op gang.',
    blocks: [{ title: 'Tempo in trapjes', n, steps: [{ m: w / 2, p: 94, hr: [88, 97], say: 'beheerst' }, { m: w / 2, p: 99, hr: [95, 100], say: 'een tikje sneller' }, { m: rest, p: 55 }] }] }; },
  af: (n, long, rest, min) => {
    const w = n === 3 && min <= 60 ? Math.min(long, 10) : long; const list = { 2: [1, -1], 3: [2, 0, -2], 4: [2, 1, -1, -2] }[n]?.map((x) => w + x);
    return list && { name: `aflopend ${list.join('-')}`, note: 'Elk blok is korter dan het vorige, en mag een tikje sneller. Zo eindig je sterk.',
      blocks: list.map((m, i) => { const k = i / (n - 1); return { title: `Tempo, blok ${i + 1}`, steps: [{ m, p: 96 + Math.round(k * 3), hr: [93 + Math.round(k * 3), 98 + Math.round(k * 2)], say: i ? 'iets sneller' : 'stevig' }, { m: rest, p: 55 }] }; }) };
  },
};
const INT_FORMS = {
  ladder: (n) => {
    if (n < 3) return null;
    const up = [1, 2, ...Array(n - 2).fill(3), 2, 1]; const off = [1, 1, ...Array(n - 2).fill(2), 1, 1];
    return { name: `ladder ${up.join('-')}`, note: `De blokken worden langer en daarna weer korter. Hard maar beheerst: op de weg terug wil je nog over hebben. ${NOTE_RUN_FEEL}`,
      blocks: [{ title: 'Ladder', steps: up.flatMap((m, i) => [{ m, p: 108 }, { m: off[i], p: 55 }]), say: `${up.join(', ')} minuten hard, met steeds 1 tot 2 minuten heel rustig ertussen` }] };
  },
  kort: (n) => { const k = Math.floor((n * 5) / 2); return { name: `kort en fel ${k}x1'`, note: `Een minuut hard, een minuut dribbelen. Kort genoeg om soepel te blijven, dus let op je pas. ${NOTE_RUN_FEEL}`,
    blocks: [{ title: 'Kort en fel', n: k, steps: [{ m: 1, p: 111 }, { m: 1, p: 58 }] }] }; },
  heuvel: (n, w, rest, min, spec) => { const k = spec.first ? Math.min(8, 2 * n) : 2 * n; /* de eerste keer minder, voor je kuiten en achillespezen */ return { name: `heuvels ${k} keer`, note: `Zoek een helling die je in een minuut vlot omhoog loopt, met korte passen. Terug wandel je. Geen helling in de buurt? Loop de vlotte stukjes dan op het vlakke. ${NOTE_RUN_FEEL}`,
    blocks: [{ title: 'Heuvels', n: k, steps: [{ m: 1, p: 118, hr: [85, 108] }, { m: 1.5, p: 50 }], say: `${k} keer een minuut vlot omhoog en terug wandelen` },
      ...(min >= 60 ? [{ title: 'Daarna op het vlakke', n: 2, steps: [{ m: 5, p: 98, hr: [95, 100], say: 'stevig' }, { m: 2, p: 55 }] }] : [])] }; }, // tijd genoeg: na de heuvels nog twee stevige blokken
};
// Rustige lopen met een vorm. Praattempo blijft praattempo.
export const RUN_FORMS = {
  zon: { name: 'zonsopgang', note: 'Begin heel rustig en word langzaam wakker. Ook het laatste deel moet je nog kunnen praten.',
    blocks: (m) => { const a = Math.floor(m / 3); return [{ title: 'Langzaam omhoog', steps: [{ m: a, p: 68, say: 'heel rustig' }, { m: a, p: 72 }, { m: m - 2 * a, p: 76, hr: [74, 85], say: 'iets vlotter' }], say: `${a} min heel rustig, ${a} min rustig en ${m - 2 * a} min iets vlotter` }]; } },
  paal: { name: 'lantaarnpalen', note: 'Rustig lopen, met af en toe 20 seconden vlot, bijvoorbeeld van lantaarnpaal naar lantaarnpaal. Vlot is geen sprint: je kunt nog lachen. Loop het op gevoel, want je hartslag komt zo snel niet mee.',
    blocks: (m) => { const k = Math.min(8, Math.floor(m / 4)); return [...EASY(m - 4 * k), { title: 'Lantaarnpalen', n: k, steps: [{ m: 11 / 3, p: 71 }, { m: 1 / 3, p: 105, hr: LOOSE }], say: `${k} keer bijna 4 min rustig en 20 seconden vlot` }]; } },
};

const RUN = {
  runlong(spec) {
    const min = clamp(Math.round(spec.min || 60), spec.walk ? 20 : 30, 180);
    if (spec.walk) return runSession({ key: 'runlong', kind: 'long', spec, formed: true, notes: [WALK_NOTE], name: `Lopen en wandelen ${inName(min)}`, blocks: WALKS(min, spec.walk) });
    const cuts = spec.cuts && spec.mp && min >= 100 ? spec.cuts : null; const mp = cuts ? cuts.reduce((n, x) => n + x + 4, 0) : spec.mp && min >= 60 ? Math.min(spec.mp, min - 30) : 0;
    const notes = ['Rustig, op praattempo. Te langzaam bestaat hier niet.'];
    if (cuts) notes.push(`Aan het eind twee keer ${cuts[0]} minuten op wedstrijdtempo, met 4 minuten rustig ertussen. Zo loop je meer op tempo en blijf je netjes lopen.`);
    else if (mp) notes.push(`De laatste ${mp} minuten voor het uitlopen op wedstrijdtempo: zo leer je lopen op vermoeide benen.`);
    const slot = spec.form === 'slot' && !ctx.hurt && !mp && min >= 60 ? 10 : 0;
    if (slot) notes.push('De laatste 10 minuten voor het uitlopen mag het iets vlotter. Zo eindig je sterk in plaats van moe.');
    if (min >= (spec.fuel ? 75 : 90)) notes.push(runFuel(spec, min));
    return runSession({
      key: 'runlong', kind: 'long', spec, notes, name: `Lange duurloop ${inName(min)}${slot ? ', sterk slot' : mp ? ', met wedstrijdtempo' : ''}`,
      blocks: [IN(10), { title: 'Duurloop', steps: [{ m: min - 15 - mp - slot, p: 70 }] },
        ...(slot ? [{ title: 'Sterk slot', steps: [{ m: slot, p: 78, hr: [82, 88] }] }] : []),
        ...(cuts ? [{ title: 'Wedstrijdtempo', steps: cuts.flatMap((m) => [{ m, p: spec.rp || 84 }, { m: 4, p: 70 }]) }] : mp ? [{ title: 'Wedstrijdtempo', steps: [{ m: mp, p: spec.rp || 84 }] }] : []), OUT(5)],
    });
  },
  runtempo(spec) {
    return runIntervals(spec, { name: 'Tempoloop', title: 'Tempo', work: spec.work || [8, 8, 10, 12][spec.lvl ?? 1] || 8, rest: 2, p: 98, hr: [95, 100], nMax: spec.sets || 4, forms: TEMPO_FORMS,
      note: 'Stevig maar beheerst: korte zinnen lukken nog. In de pauzes dribbelen.' });
  },
  runint(spec) {
    return runIntervals(spec, { name: 'Intervallen', title: 'Snel', work: spec.work || 3, rest: 2, p: spec.work > 3 ? 105 : 108, nMax: spec.sets || [4, 5, 6, 6][spec.lvl ?? 1] || 5, forms: INT_FORMS, share: 0.5, // korter lopen is ook minder hard lopen
      note: `Hard, maar elk blok even snel. ${spec.work >= 4 ? 'In de eerste minuut loopt je hartslag achter: loop die op gevoel.' : NOTE_RUN_FEEL}` });
  },
  runmp(spec) {
    const { w, nMax } = paceCut(spec);
    return runIntervals(spec, { name: 'Wedstrijdtempo', title: 'Wedstrijdtempo', work: w, rest: 3, p: spec.rp || 84, nMax,
      note: 'Het tempo waarmee je de wedstrijd wilt lopen. Zoek het ritme en houd het vast.' });
  },
  runstrides(spec) {
    const min = clamp(Math.round(spec.min || 40), spec.walk ? 30 : 35, 60);
    if (spec.walk) { const b = WALKS(min - 8, spec.walk); return runSession({ key: 'runstrides', kind: 'run', hard: false, spec, formed: true, name: `Lopen en wandelen met versnellingen ${min}'`, notes: [`${WALK_NOTE} Aan het eind vier keer 20 seconden vlot en ontspannen, op gevoel. Geen sprint.`], blocks: [...b.slice(0, -1), STRIDES(4), b[b.length - 1]] }); }
    return runSession({ key: 'runstrides', kind: 'run', hard: false, spec, name: `Duurloop met versnellingen ${min}'`,
      notes: [`Rustig, met aan het eind zes keer 20 seconden vlot en ontspannen. Geen sprint. ${NOTE_RUN_FEEL}`],
      blocks: [IN(10), ...EASY(min - 27), STRIDES(6), OUT(5)] });
  },
  // Losmaken voor de wedstrijd.
  runopen(spec) {
    return runSession({ key: 'runopen', kind: 'run', hard: false, spec, name: "Losmaken 25'",
      notes: ['Heel rustig, met vier korte versnellingen om je benen wakker te maken. Loop die op gevoel.'],
      blocks: [IN(12), STRIDES(4), OUT(5)] });
  },
  runtest(spec) {
    const warm = (spec.min || 0) >= 50; // tijd genoeg: iets langer inlopen, met drie korte versnellingen
    return runSession({ key: 'runtest', kind: 'test', spec, name: "Drempeltest 30'",
      notes: ['Kijk tijdens de test niet naar je hartslag, en loop de eerste 5 minuten beheerst. De eerste keer begin je liever iets te rustig dan te snel.', 'Loop 30 minuten zo hard als je gelijkmatig volhoudt. Je gemiddelde hartslag over de laatste 20 minuten is je drempelhartslag. Ben je gekoppeld, zet die dan in intervals.icu bij Settings, onder hardlopen: daar rekent elke loop mee. Niet gekoppeld? Schrijf op hoe ver je kwam, en loop de volgende test op dezelfde plek. Dan zie je of je vooruitgaat.'],
      blocks: [IN(warm ? 10 : 8), warm ? { title: 'Versnellingen', n: 3, steps: [{ m: 1 / 3, p: 108, hr: LOOSE }, { m: 4 / 3, p: 60 }] } : { title: 'Versnellingen', n: 2, steps: [{ m: 1 / 3, p: 108, hr: LOOSE }, { m: 2 / 3, p: 60 }] }, { title: 'Test', steps: [{ m: 30, p: 100, hr: [90, 115] }] }, OUT(5)] }); // ruime grenzen: met je oude drempel als plafond zou je steeds dezelfde uitslag meten
  },
};

// ---------------------------------------------------------------- goud, lopen
// Net als bij de ritten: eigen vormen, even lang en ongeveer even zwaar, in drie uitvoeringen. De namen beginnen hetzelfde als
// gewone loopjes, want daaraan herkennen de app en de widget de soort. Met een blessure of als je nog wandelt: de gewone loop.
const calm = (m, p, say) => ({ m, p, hr: p >= 75 ? [74, 87] : [65, 85], ...(say ? { say } : {}) });
const rounds = (title, m, steps, say) => { const one = steps.reduce((t, s) => t + s.m, 0); const n = Math.max(1, Math.floor(m / one)); const rest = m - n * one; return [{ title, n, steps, ...(say ? { say: `${n} keer ${say}` } : {}) }, ...(rest > 0 ? [{ title: 'Rustig lopen', steps: [calm(rest, 71)] }] : [])]; };
const GOLD_RUNS = {
  run: {
    babbel: { name: 'babbeltempo', note: 'Lopen en praten tegelijk. De tweede helft mag een fractie vlotter, maar je praat gewoon door.', blocks: (m, g) => { const a = Math.round(m * [0.5, 0.6, 0.4][g]); return [{ title: 'Babbeltempo', steps: [calm(a, 69), calm(m - a, 73, 'een fractie vlotter')] }]; } },
    opneer: { name: 'op en neer', note: 'Een paar minuten heel rustig, dan even iets vlotter. Ook het vlotte stuk is nog praattempo.', blocks: (m, g) => rounds('Op en neer', m, [[4, 2], [5, 1.5], [3, 2]].map(([a, b]) => [calm(a, 69, 'heel rustig'), calm(b, 76)])[g]) },
    kwik: { name: 'vlugge pasjes', note: 'Rustig lopen, met aan het eind een paar korte, vlotte versnellingen. Geen sprint: blijf ontspannen en kijk niet naar je hartslag.', blocks: (m, g) => { const [n, a, b] = [[8, 1 / 3, 5 / 3], [6, 0.5, 2], [10, 0.25, 1.25]][g]; const w = Math.round(n * (a + b)); return [{ title: 'Babbeltempo', steps: [calm(m - w, 70)] }, { title: 'Vlugge pasjes', n, steps: [{ m: a, p: 105, hr: [80, 100], say: 'vlot en ontspannen, op gevoel' }, calm(b, 66)] }]; } },
    stoom: { name: 'twee keer op stoom', note: 'Je bouwt twee keer rustig op. Begin beide keren echt langzaam.', blocks: (m, g) => { const u = m / 2; const [a, b] = [[0.4, 0.35], [0.5, 0.25], [0.35, 0.35]][g].map((x) => r15(u * x)); return [{ title: 'Op stoom', n: 2, steps: [{ ...calm(a, 68, 'heel rustig'), hr: [65, 80] }, calm(b, 72), calm(u - a - b, 76)] }]; } },
  },
  runtempo: {
    over: { name: 'over de drempel', note: 'Je wisselt steeds tussen net onder en net boven je grens. Zo leer je herstellen terwijl je doorloopt. Loop de minuten erboven op gevoel, want je hartslag loopt achter.', blocks: (n, w, rest, g) => {
      const [a, b] = [[3, 1], [2, 1], [2.5, 1]][g]; const k = Math.max(1, Math.floor(w / (a + b))); const left = w - k * (a + b);
      return [{ title: 'Over de drempel', n, steps: [...Array.from({ length: k }).flatMap(() => [{ m: a, p: 95, hr: [92, 103], say: 'net onder je grens' }, { m: b, p: 103, hr: [92, 103], say: 'net erboven' }]), ...(left > 0 ? [{ m: left, p: 95, hr: [92, 103], say: 'net onder je grens' }] : []), { m: rest, p: 55 }] }]; } },
    snipper: { name: 'met korte rust', note: 'Blokken van een paar minuten, met maar een minuut dribbelen ertussen. Loop elk blok even snel.', blocks: (n, w, rest, g, few) => { const c = [4, 5, 3][g]; const k = clamp(Math.floor((n * (w + rest)) / (c + 1)), 1, few ? [5, 4, 7][g] : w > 8 && n * (w + rest) <= 45 ? [7, 6, 9][g] : 99); /* naast de langste lopen niet nog meer blokken */ return [{ title: 'Korte rust', n: k, steps: [{ m: c, p: 97, hr: [95, 100] }, { m: 1, p: 55 }] }]; } },
    lang: { name: 'in lange blokken', note: 'Twee lange blokken rond je grens, met dribbelen ertussen. Begin beheerst, zodat het tweede blok even snel gaat als het eerste.', blocks: (n, w, rest, g) => [{ title: 'Lange blokken', n: 2, steps: [{ m: [10, 9.5, 10.5][g], p: 97, hr: [95, 100] }, { m: 3, p: 55 }] }] },
    wig: { name: 'met slotakkoord', note: 'Elk blok loop je beheerst, en het laatste stukje ga je iets boven je grens. Geen sprint.', blocks: (n, w, rest, g) => { const z = Math.min([1.75, 2, 1.5][g], r15(w * [0.25, 0.4, 0.2][g])); return [{ title: 'Slotakkoord', n, steps: [{ m: w - z, p: 96, hr: [92, 98], say: 'beheerst' }, { m: z, p: 105, hr: [98, 103], say: 'iets boven je grens' }, { m: rest, p: 55 }] }]; } },
  },
  runint: {
    vast: { name: 'vast ritme', note: `Langere blokken, allemaal precies even snel. Kies een tempo dat je ook in het laatste blok haalt. In de eerste minuut loopt je hartslag nog achter.`, blocks: (n, w, rest, g, peak) => { const [a, b, per] = [[4, 3, 6], [3.5, 2.5, 5.5], [2.5, 2, 4]][g]; if (peak) return [{ title: 'Vast ritme', n: [5, 6, 8][g], steps: [{ m: a, p: 106 }, { m: [2, 1.75, 1.25][g], p: 55 }] }]; /* evenveel blokken als de vorige keer, met minder rust */ if (w >= 5) return [{ title: 'Vast ritme', n: [n, n, n + 1][g], steps: [{ m: [5, 4.5, 3.5][g], p: 105 }, { m: 2, p: 55 }] }]; /* de langste blokken */ return [{ title: 'Vast ritme', n: Math.max(1, Math.floor((n * 5) / per)), steps: [{ m: a, p: 106 }, { m: n > 3 ? b : per - a, p: 55 }] }]; } },
    dertig: { name: 'dertigers', note: `Steeds kort vlot en dan even rustig doorlopen. Kort genoeg om soepel te blijven. ${NOTE_RUN_FEEL}`, blocks: (n, w, rest, g) => { const [a, b] = [[0.5, 0.5], [0.75, 0.5], [0.5, 1 / 3]][g]; const sets = n >= 4 ? 2 : 1; const k = Math.floor((n * 5 - sets * 2) / sets / (a + b));
      return Array.from({ length: sets }).flatMap((_, i) => [{ title: sets > 1 ? `Dertigers, blok ${i + 1}` : 'Dertigers', n: k, steps: [{ m: a, p: 112, hr: [85, 108] }, { m: b, p: 60 }] }, { title: 'Dribbelen', steps: [{ m: 2, p: 55 }] }]); } },
    trapaf: { name: 'trapje af', note: `Elk blok is korter dan het vorige en mag iets sneller. Het langste heb je dus meteen gehad. ${NOTE_RUN_FEEL}`, blocks: (n, w, rest, g) => {
      const [list, off] = { 1: [[2, 1], 1], 2: [[3, 2, 1], 1.25], 3: [[4, 3, 2], 2], 4: [[5, 4, 2, 1], 2], 5: [[5, 4, 3, 2, 1], 2] }[n] || [[5, 4, 4, 3, 2], 2]; const d = [0, -0.25, 0.25][g];
      return [{ title: 'Trapje af', steps: list.flatMap((m, i) => { const cool = i < (list.length > 3 ? 2 : 1); const last = i === list.length - 1; return [{ m: i === 0 ? m + d : last ? m - d : m, p: cool ? 102 : 107, hr: cool ? [97, 103] : [99, 106], ...(cool ? { say: 'stevig' } : {}) }, { m: off + (off < 2 ? 0 : i === 0 ? 1 : last ? -1 : 0), p: 55 }]; }) }]; } },
    geit: { name: 'klimgeit', note: `Zoek een helling en loop hem vlot omhoog, met korte passen. Dribbel of wandel rustig terug. Geen helling in de buurt? Loop de vlotte stukjes dan op het vlakke. ${NOTE_RUN_FEEL}`, blocks: (n, w, rest, g) => { const [a, b, per] = [[1.5, 2.5, 3.5], [1.25, 2, 3], [1, 1.75, 2.25]][g]; return [{ title: 'Klimgeit', n: Math.max(1, Math.floor((n * 5) / per)), steps: [{ m: a, p: 115, say: 'vlot omhoog' }, { m: n > 3 ? b : per - a, p: 55, say: 'rustig terug' }] }]; } },
  },
};
const GOLD_RUN = {
  run(spec) {
    const min = clamp(Math.round(spec.min || 30), 20, 90); const f = GOLD_RUNS.run[oneOf(min >= 30 ? spec.form : '', Object.keys(GOLD_RUNS.run))];
    return runSession({ key: 'run', kind: 'run', hard: false, spec, formed: true, name: `Hardlopen: ${f.name} ${min}'`, blocks: [IN(5), ...f.blocks(min - 10, at3(spec)), OUT(5)],
      notes: [f.note, ...(spec.steady ? [] : ['Loop je nog niet lang, wissel dan 4 minuten lopen af met 1 minuut wandelen.'])] });
  },
  runtempo: (spec) => goldRunSet(spec, 'Tempoloop', { first: 'snipper', work: spec.work || [7, 8, 12, 12][spec.lvl ?? 1] || 8, rest: (spec.lvl ?? 1) >= 2 ? 3 : 2, nMax: spec.sets || 4, fill: true }),
  runint: (spec) => goldRunSet(spec, 'Intervallen', { first: 'dertig', work: spec.work || 3, rest: 2, nMax: spec.sets || [4, 5, 6, 6][spec.lvl ?? 1] || 5, share: 0.5 }),
  runmp(spec) {
    const g = at3(spec); const p = spec.rp || 84; const { n, w, room } = paceCut({ ...spec, soft10: true }); const one = n === 1 && w >= 20;
    const jog = [2, 1, 1.5][g]; /* het blok zelf loop je in één tempo, zoals in de wedstrijd. In de pauze eerst dribbelen en dan rustig op gang komen */
    const last = p >= 95 && spec.phase === 'specifiek' && n > 1; /* een korte wedstrijd loop je iets boven je grens: het laatste blok mag vlotter */
    const block = (k, say, x) => ({ title: say, n: k, steps: [x, { m: jog, p: 55 }, { m: 3 - jog, p: 66 }] });
    return runSession({ key: 'runmp', kind: 'quality', spec, name: `Wedstrijdtempo ${spec.tune ? 'proeven' : one ? 'in één stuk' : 'op de klok'} ${n}x${w}'`, notes: [one ? 'Eén lang blok op het tempo waarmee je de wedstrijd wilt lopen. Zoek het ritme en houd het vast.' : 'Elk blok loop je precies op het tempo van je wedstrijd: niet sneller, niet langzamer. In de pauze eerst dribbelen, dan rustig weer op gang komen.', ...(last ? ['Het laatste blok mag een tikje vlotter, als je benen dat toelaten.'] : [])],
      blocks: [WARM(room - n * (w + 3)), ...EASY(room - n * (w + 3)), block(last ? n - 1 : n, 'Wedstrijdtempo', { m: w, p: p >= 95 && spec.phase === 'taper' ? 100 : p }), ...(last ? [block(1, 'Laatste blok, iets vlotter', { m: w, p: 102, hr: [99, 102], say: 'iets vlotter' })] : []), OUT(5)] });
  },
  runlong(spec) {
    const g = at3(spec); const min = clamp(Math.round(spec.min || 60), 30, 180); const cuts = spec.cuts && spec.mp && min >= 100 ? spec.cuts : null; const mp = cuts ? cuts.reduce((n, x) => n + x + 4, 0) : spec.mp && min >= 60 ? Math.min(spec.mp, min - 30) : 0; const end = spec.form === 'slot' && !mp && min >= 60 ? 10 : 0;
    const notes = [end ? 'Rustig, op praattempo, met een sterk slot: de laatste tien minuten voor het uitlopen word je in twee stapjes sneller.' : 'Rustig, op praattempo. Om het kwartier loop je een paar minuten een fractie vlotter, maar je praat gewoon door.'];
    if (cuts) notes.push(`Aan het eind ${cuts[0] === cuts[1] ? `twee keer ${cuts[0]}` : `eerst ${cuts[0]} en dan ${cuts[1]}`} minuten op wedstrijdtempo, met 4 minuten rustig ertussen. Zo loop je meer op tempo en blijf je netjes lopen.`);
    else if (mp) notes.push(`De laatste ${mp} minuten voor het uitlopen op wedstrijdtempo: zo leer je lopen op vermoeide benen.`);
    if (min >= (spec.fuel ? 75 : 90)) notes.push(runFuel(spec, min));
    return runSession({ key: 'runlong', kind: 'long', spec, notes, name: `Lange duurloop ${inName(min)}, ${end ? 'met een sterk slot' : mp ? 'met wedstrijdtempo' : 'grote lus'}`,
      blocks: [IN(10), ...rounds('Grote lus', min - 15 - mp - end, [[12, 3], [10, 2.5], min < 35 ? [10.5, 3] : [14, 4]].map(([a, b]) => [calm(a, 69), calm(b, 73, 'een fractie vlotter')])[g]),
        ...(end ? [{ title: 'Sterk einde', steps: [{ m: [6, 5, 7][g], p: 78, hr: [81, 85] }, { m: 10 - [6, 5, 7][g], p: 82, hr: [84, 88] }] }] : []), ...(cuts ? [{ title: 'Wedstrijdtempo', steps: cuts.flatMap((m) => [{ m, p: spec.rp || 84 }, { m: 4, p: 70 }]) }] : mp ? [{ title: 'Wedstrijdtempo', steps: [{ m: mp, p: spec.rp || 84 }] }] : []), OUT(5)] });
  },
  runstrides(spec) {
    const min = clamp(Math.round(spec.min || 40), 35, 60); const [n, a, b] = [[8, 0.25, 1.25], [4, 0.5, 2.5], [6, 5 / 12, 19 / 12]][at3(spec)];
    return runSession({ key: 'runstrides', kind: 'run', hard: false, spec, name: `Duurloop met losse pas ${min}'`, notes: [`Rustig, met aan het eind ${n} keer kort en ontspannen versnellen. Geen sprint. ${NOTE_RUN_FEEL}`],
      blocks: [IN(10), ...EASY(min - 27), { title: 'Losse pas', n, steps: [{ m: a, p: 108, hr: LOOSE }, { m: b, p: 60 }] }, OUT(5)] });
  },
  runopen(spec) {
    const [n, a, b] = [[5, 0.25, 1.35], [4, 0.5, 1.5], [3, 5 / 12, 9 / 4]][at3(spec)];
    return runSession({ key: 'runopen', kind: 'run', hard: false, spec, name: "Losmaken: fris aan de start 25'", notes: ['Heel rustig, met een paar korte versnellingen om je benen wakker te maken. Loop die op gevoel.'],
      blocks: [IN(12), { title: 'Fris aan de start', n, steps: [{ m: a, p: 106, hr: LOOSE }, { m: b, p: 60 }] }, OUT(5)] });
  },
};
// Wedstrijdtempo bij lopen: de blokken worden langer, 3x12, 2x19, 1x35. Voor een korte wedstrijd ligt het tempo rond je drempel: dan 4x8 en 3x12.
function paceCut(spec) {
  if (spec.tune) return (spec.rp || 84) >= 95 ? { nMax: 3, room: spec.min - 15, w: 3, n: 3 } : { nMax: 2, room: spec.min - 15, w: 5, n: 2 }; // de week van je wedstrijd: even voelen, niet vermoeien
  if (spec.eight && spec.min >= 48) return { nMax: 3, room: spec.min - 15, w: 8, n: 3 }; // je eerste keer wedstrijdtempo
  if (spec.two) return { nMax: 2, room: spec.min - 15, w: Math.min(spec.two, Math.floor((spec.min - 15) / 2 - 3)), n: 2 }; // wie net begon of net terug is: twee kortere blokken
  if (spec.fresh && spec.min >= 50) return (spec.rp || 84) > 86 ? { nMax: 2, room: spec.min - 15, w: spec.soft10 ? 10 : 15, n: 2 } : { nMax: 1, room: spec.min - 15, w: 25, n: 1 }; // de week na je langste loop: nog één keer op tempo, maar korter
  const lvl = spec.lvl ?? 1; const short = (spec.rp || 84) >= 95; const nMax = short && lvl < 2 ? 4 : 3;
  if (spec.pair && spec.min >= 55) return { nMax: 2, room: spec.min - 15, w: 16, n: 2 }; // zondag loop je al lang op tempo: doordeweeks iets minder
  if (short && spec.soft10 && spec.phase === 'taper' && spec.min >= 39) return { nMax: spec.min >= 47 ? 4 : 3, room: spec.min - 15, w: 5, n: spec.min >= 47 ? 4 : 3 }; // in de afbouw korter en een tikje vlotter
  if (short && spec.soft10 && lvl < 2 && spec.min >= 55) return { nMax: 4, room: spec.min - 15, w: 7, n: 4 };
  return { nMax, ...goldRoom(spec, (short ? [8, 8, 10, 10] : [10, 12, 20, 35])[lvl] || 12, 3, nMax, 1, true) };
}
// Zoals runIntervals: hoeveel blokken er in je tijd passen. De rest is rustig lopen.
// fill: past het langere blok niet vaak genoeg, dan iets kortere blokken, zodat er samen het meeste werk in zit.
function goldRoom(spec, work, rest, nMax, share = 1, fill = false) {
  const min = clamp(Math.round(spec.min || 45), 30, 90); const room = min - 15; const w = Math.min(work, room - rest);
  if (fill) { let best = { room, w, n: 1 }; for (let n = 2; n <= nMax; n++) { const x = Math.min(work, Math.floor(room / n - rest)); if (x >= work * 0.7 && n * x > best.n * best.w) best = { room, w: x, n }; } return best; }
  return { room, w, n: clamp(Math.floor(Math.min(room, min * share) / (w + rest)), 1, nMax) };
}
function goldRunSet(spec, name, { first, work, rest, nMax, share, fill }) {
  const all = GOLD_RUNS[spec.fn]; const f = all[spec.form] || all[first]; const { n, w, room } = goldRoom(spec, work, rest, nMax, share, fill);
  const blocks = f.blocks(n, w, rest, at3(spec), (spec.peak && spec.min >= 60) || spec.few); const left = room - blocksMinutes(blocks); const main = blocks.find((b) => b.n > 1) || blocks[0];
  const sets = blocks.filter((b) => b.n === main.n && b.title !== 'Dribbelen').length;
  const size = main.n > 1 ? (sets > 1 ? ` ${sets}x${main.n}` : ` ${main.n} keer`) : ` ${main.steps.filter((s) => s.p > 90).map((s) => String(s.m).replace('.', ',')).join('-')}`;
  return runSession({ key: spec.fn, kind: 'quality', spec, formed: true, name: `${name} ${f.name}${size}`, notes: [f.note], blocks: [WARM(left), ...(left > 0 ? [{ title: 'Rustig lopen', steps: [{ m: Math.round(left * 60) / 60, p: 72 }] }] : []), ...blocks, OUT(5)] });
}

const OTHER = {
  ...RUN,
  // Rustig hardlopen, 20 tot 90 minuten. Altijd in hartslag: procenten van je drempelhartslag bij lopen.
  run(spec) {
    const min = clamp(Math.round(spec.min || 30), 20, 90);
    if (spec.walk) return runSession({ key: 'run', kind: 'run', hard: false, spec, formed: true, notes: [WALK_NOTE], name: `Lopen en wandelen ${min}'`, blocks: WALKS(min, spec.walk) });
    const form = min >= 30 && !ctx.hurt ? RUN_FORMS[spec.form] : null;
    if (form) return runSession({ key: 'run', kind: 'run', hard: false, spec, formed: true, notes: [form.note], name: `Hardlopen: ${form.name} ${min}'`,
      blocks: [IN(5), ...form.blocks(min - 10), OUT(5)] });
    const blocks = onRun([
      { title: 'Inlopen', steps: [{ m: 5, p: 55 }] },
      { title: 'Rustig lopen', steps: [{ m: min - 10, p: 72 }] },
      { title: 'Uitlopen', steps: [{ m: 5, p: 55 }] },
    ]);
    const notes = [`Praattempo: je kunt blijven praten.${spec.steady ? '' : ' Loop je nog niet lang, wissel dan 4 minuten lopen af met 1 minuut wandelen.'}`];
    return {
      key: 'run', kind: 'run', hard: false, indoor: false, sport: 'Run', onHr: true, spec, blocks, notes,
      minutes: min, load: Math.round(blocksLoad(blocks)), name: `Hardlopen ${min}'`,
      text: [...notes, '', renderBlocks(blocks, true)].join('\n').trim(),
    };
  },
  gym(spec) {
    return { key: 'gym', kind: 'gym', hard: false, sport: 'WeightTraining', minutes: 45, load: 30, name: 'Gym: krachtrondje', text: GYM_TEXT, spec };
  },
  mat(spec) {
    return { key: 'mat', kind: 'mat', hard: false, sport: 'WeightTraining', minutes: 15, load: 5, name: 'Matoefeningen', text: MAT_TEXT, spec };
  },
  event(spec) {
    if (spec.sport === 'Run') {
      const km = spec.km || 42.2; const kmT = km.toLocaleString('nl-NL');
      return { key: 'event', kind: 'event', hard: true, sport: 'Run', minutes: Math.round((km * 6.25) / 5) * 5, load: 0, name: spec.name || 'De wedstrijd', spec,
        text: spec.after ? `${kmT} km hardlopen, kort na ${spec.main}. Je bent nog aan het herstellen: loop hem alleen voor je plezier, en sla hem over als je benen nog zwaar of pijnlijk zijn.`
          : spec.cross ? `Je tussendoel, ${kmT} km hardlopen. Fietsen is je hoofdsport: je conditie is er, je benen zijn het lopen minder gewend. Begin dus rustig en loop hem voor je plezier.`
          : spec.mid ? `Je tussendoel, ${kmT} km. Een mooie test voor ${spec.main || 'de wedstrijd'}: begin rustig, en kijk wat er in de tweede helft nog in zit.`
          : `De dag waar je voor traint: ${kmT} km. Begin langzamer dan je wilt${km > 15 ? ', eet en drink vanaf het eerste half uur' : ''}, en houd over voor het laatste stuk.${km > 15 ? ` ${km > 30 ? 'De eerste 5 km bewust rustig, daarna tot 30 km het gevoel van je blokken op wedstrijdtempo. Pas daarna mag je versnellen.' : 'De eerste 3 km bewust rustig, daarna het gevoel van je blokken op wedstrijdtempo. Na 15 km mag je versnellen.'} Neem het ontbijt, de schoenen en de gelletjes van je lange lopen.` : ''}${ctx.pace ? ` Voor ${ctx.race} loop je gemiddeld ${paceText(ctx.pace)} per km.` : ''}` };
    }
    const km = spec.km || 216;
    const minutes = Math.round(((km / 25) * 60) / 15) * 15;
    const text = spec.after
      ? `${km} km op de fiets, kort na ${spec.main}. Je bent nog aan het herstellen: rij hem rustig uit, eet en drink elk uur, en kies een kortere afstand of sla hem over als je benen nog zwaar zijn.`
      : spec.cross
      ? `Je tussendoel, ${km} km op de fiets. Lopen is je hoofdsport: rij hem rustig, eet en drink elk uur, en geniet. De dag erna is rustig.`
      : spec.mid
      ? `Je tussendoel, ${km} km. Generale repetitie voor ${spec.main || 'de grote tocht'}: rustig starten, elk uur eten en drinken, de hellingen op je eigen tempo.${ctx.back ? ' Kijk na afloop hoe je rug het vond.' : ''}`
      : `De dag waar je voor traint: ${km} km${spec.hm ? `, ${spec.hm.toLocaleString('nl-NL')} hoogtemeters` : ''}. Rustig starten, eten vanaf het eerste halfuur, en ${spec.top ? `de ${spec.top}` : 'de laatste klim'} op je eigen tempo.`;
    return { key: 'event', kind: 'event', hard: true, sport: 'Ride', minutes, load: 0, name: spec.name || 'De tocht', text, spec };
  },
};

const NOTE_INSIDE = 'Dit is je lange rit, maar dan binnen. Zo houd je je conditie goed op peil.';
const NOTE_AGAIN = 'Weer je lange rit binnen: goed dat je blijft fietsen. Kan het volgend weekend buiten, doe dat dan. Lang in het zadel zitten oefen je alleen daar.';
export function make(asked) {
  const spec = ctx.noTrainer && asked.indoor ? { ...asked, indoor: false } : asked; // geen trainer: ook een ingekorte rit is buiten
  const f = (spec.gold && (GOLD_LIB[spec.fn] || (!ctx.hurt && !spec.walk && GOLD_RUN[spec.fn]))) || LIB[spec.fn] || OTHER[spec.fn];
  if (!f) throw new Error(`Onbekende workout: ${spec.fn}`);
  const w = isSwapped(spec) ? fromRouvy(f(spec), spec) : f(spec);
  if (spec.wasLong) w.notes = [spec.again ? NOTE_AGAIN : NOTE_INSIDE, ...(w.notes || [])];
  return w;
}

// Geruild voor een workout uit ROUVY (spec.ext). De soort training blijft die van Bergop, zodat de rest van
// het schema klopt. Wordt de training daarna korter, rustiger of buiten, dan past de ruil niet meer en
// is het weer een gewone rit van Bergop.
export const isSwapped = ({ ext, fn, min, lvl, indoor }) => !!(ext && indoor && ext.fn === fn && ext.min === min && ext.lvl === (lvl ?? 1));
export const swapSpec = ({ fn, lvl, phase }, ride, was) => ({ fn, lvl: lvl ?? 1, phase, indoor: true, min: ride.min,
  ext: { name: ride.name, min: ride.min, ...(ride.tss ? { tss: ride.tss } : {}), ...(ride.id ? { id: ride.id } : {}), fn, lvl: lvl ?? 1, was } });
function fromRouvy(base, spec) {
  const { ext } = spec;
  const load = ext.tss || Math.round((base.load / base.minutes) * ext.min); // geen TSS bekend: zoals deze soort meestal is
  const notes = [`Rijd deze workout in ROUVY zelf. Zoek hem daar bij Workouts op naam: ${ext.name}.`, 'Bergop kan hem niet voor je klaarzetten. Na afloop komt je rit vanzelf terug.'];
  return { key: 'rouvy', kind: base.kind, hard: base.hard, indoor: true, sport: 'Ride', onHr: false, spec, ext, notes,
    minutes: ext.min, load, name: `${ext.name} (ROUVY)`, text: notes.join('\n') };
}

// In namen blijft 45' staan: daaraan herkent je kalender een training.
const inName = (min) => (min < 60 ? `${Math.round(min)}'` : fmtHours(min));

export function fmtHours(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h}u${String(m).padStart(2, '0')}` : `${h}u`;
}

// Gewone woorden voor de namen van trainingen. In de app staat de vakterm er klein bij; in de kalender staat een gewone titel (calName).
const PLAIN = [
  [/^(Z2 duur|Golfslag|Vliegwiel|Trappenhuis|Zonsopgang|Peper en zout)/, 'Rustige rit'], [/^Sweet spot/, 'Stevige blokken'], [/^(FTP-test|Drempeltest)/, 'Test van je niveau'],
  [/^Drempel /, 'Zware blokken'], [/^VO2max/, 'Korte zware blokken'], [/^HIIT/, 'Korte felle blokken'], [/^Tempo /, 'Vlotte blokken'], [/^Klimsimulatie/, 'Klimblokken'],
  [/^Oefenrit voor de FTP-test/, 'Oefenrit voor je test'], [/^Openers/, 'Losrijden'], [/^Mixrit/, 'Gevarieerde rit'], [/^Horn-test/, 'Lange klimtest'], [/^Gym: /, 'Krachttraining'],
  [/^Hardlopen/, 'Rustige loop'],
];
// De namen in goud. Wie goud heeft, ziet die naam ook in de app; deze woorden staan er dan klein onder.
const GOLD_PLAIN = [
  [/^(Cadansladder|Wisselslag|Eb en vloed|Vonken)/, 'Rustige rit'], [/^Uitbollen/, 'Herstelrit'], [/^(Opstap|Drempelkus|Stoempen|Dokkeren|Vroege vlucht|Vals plat|Kort en krachtig)/, 'Stevige blokken'], [/^(Snokken|Katoen geven|Tandje bijsteken)/, 'Vlotte blokken'],
  [/^(Harmonica|Pieken|Achtbaan|Eindspurt|Finale|Kermiskoers)/, 'Zware blokken'], [/^Grote longen/, 'Korte zware blokken'], [/^(Hagelbui|Vier om twee|Vliegende start|Aftellen|Chasse patate|Tank leeg)/, 'Korte felle blokken'], [/^(Haarspelden|Demarrage|Muurke)/, 'Klimblokken'], [/^Waaiers/, 'Stevig doorrijden'],
  [/^Benen wakker/, 'Losrijden'], [/^Proeverij/, 'Gevarieerde rit'], [/^Vlugge voeten/, 'Korte prikkels'], [/^(Parcoursverkenning|Proeftrapjes)/, 'Oefenrit voor je test'], [/^Trapjestest/, 'Test van je niveau'], [/^Slotklimtest/, 'Lange klimtest'], [/^Grote ronde/, 'Lange rit'], [/^Blokje om/, 'Rustige rit'], [/^De HEL-lingen/, 'Heuvelronde'],
];
// De titel in je kalender. Je trainingsapp of horloge kan hem doorgeven aan Strava, dus hij zegt niet welke training het is.
// Met goud wel: dan krijgt hij de naam van de training mee.
export const calName = (sport, min, name = '') => name.replace(/ \(binnen\)$/, '') || `${sport === 'Run' ? 'Hardlopen' : 'Fietsen'} ${fmtHours(min)}`;
export const plainName = (name) => [...PLAIN, ...GOLD_PLAIN].find(([re]) => re.test(name))?.[1] || name;
// De gouden naam zonder blokken en duur, of niets als het geen gouden naam is. Een loop houdt alleen zijn eigen naam over.
export const goldName = (name) => GOLD_PLAIN.map(([re]) => name.match(re)?.[0]).find(Boolean) || (name.match(/^Hardlopen: (\D+?)(?= \d|$)/)?.[1] || '').replace(/^./, (c) => c.toUpperCase());
