// Kracht- en matoefeningen: één lijst voor de tekst naar intervals.icu en voor de kaarten in de app.
// De tekeningen zijn van onszelf: licht = beginstand, donker = eindstand, groen = wat er werkt.
import { h, s } from './ui.js';

// video: uitleg op YouTube, gecontroleerd op 23 december 2026.
export const MAT = [
  { id: 'birddog', name: 'Bird dog', part: 'Rug en billen', cue: 'op handen en knieën, strek één arm en het andere been', video: '4aSWD1ZS7Ik' }, // HealthCoachPlus
  { id: 'sideplank', name: 'Zijplank', part: 'Zijkant van je romp', cue: 'op je zij, steun op je onderarm en houd je lijf recht', video: '9qH9xWKoCs8' }, // Fysiotherapie de Klerk
  { id: 'curlup', name: 'Curl-up (McGill)', part: 'Buik', cue: 'op je rug met één knie gebogen en je handen onder je onderrug, til hoofd en schouders een klein stukje op', video: 'vLpHJ1Cxj6k' }, // Northern Nevada Chiropractic, Engels
  { id: 'bridge', name: 'Glute bridge', part: 'Billen', cue: 'op je rug met je voeten plat, til je heupen op', video: '3eapUhOiNz0' }, // Paramedisch Centrum Eindhoven
  { id: 'pallof', name: 'Pallof press', part: 'Buik en romp', cue: 'duw een weerstandsband recht voor je uit zonder mee te draaien. Geen band? Sla deze over', video: 'jGQih-Li0B0' }, // Training for Mamas
];
export const GYM = [
  { id: 'chest', name: 'Chest press', part: 'borst', cue: 'van je af duwen' },
  { id: 'row', name: 'Seated row', part: 'rug', cue: 'naar je toe trekken' },
  { id: 'lat', name: 'Lat pulldown', part: 'rug', cue: 'naar beneden trekken' },
  { id: 'legext', name: 'Leg extension', part: 'voorkant bovenbeen' },
  { id: 'legcurl', name: 'Leg curl', part: 'achterkant bovenbeen' },
  { id: 'legpress', name: 'Leg press', part: 'benen', cue: 'kleine uitslag, onderrug blijft tegen de leuning' },
  { id: 'backext', name: 'Back extension', part: 'onderrug', cue: 'niet verder strekken dan rechtop' },
  { id: 'abduction', name: 'Hip abduction', part: 'buitenkant heup', cue: 'als die er is' },
];

const matLines = MAT.map((x) => `- ${x.name}: ${x.cue}`);
export const MAT_TEXT = ['Oefeningen op een matje, voor je buik, rug en billen. Rustig en gecontroleerd:', ...matLines].join('\n');
const GYM_ROUND = 30; // minuten
export const GYM_TEXT = [
  'Een krachtrondje langs de apparaten in de sportschool. Daarna 10 minuten matoefeningen.',
  // Eén stap met een tijd: zonder stap krijgt je horloge geen workout om te starten. De lijst eronder zijn dus geen stappen.
  '', `- Twee rondes langs de apparaten ${GYM_ROUND}m`,
  '', 'Apparaten:',
  ...GYM.map((x) => `• ${x.name} (${x.part})${!x.cue ? '' : x.id === 'abduction' ? `, ${x.cue}` : `: ${x.cue}`}`),
  '', 'Matoefeningen (in plaats van het buikspierapparaat):', ...matLines.map((x) => x.replace(/^- /, '• ')),
].join('\n');

// Een houding is een lijst lijnen in een vlak van 120 bij 80. m = apparaat, g = beginstand (gh = hoofd),
// f = arm of been achter het lichaam, t = romp, n = arm of been voor het lichaam, h = hoofd, a = wat er werkt.
const SEAT = ['42 57 62 57', '52 57 52 71', '42 71 62 71'];
const BACK = '38 26 40 53';
const FIG = {
  birddog: { floor: 1, g: ['78 38 80 67', '44 40 44 67 27 67'], f: ['78 38 110 34', '44 40 10 35'], t: ['78 38 44 40'], n: ['78 38 77 67', '44 40 45 67 28 67'], h: [90, 28], a: ['70 38.5 46 40'] },
  sideplank: { floor: 1, f: ['81 40 80 13'], t: ['81 40 49 52'], n: ['49 52 13 66', '81 40 82 67 99 67'], h: [94, 32], a: ['74 42.5 52 51'] },
  curlup: { floor: 1, gh: [21, 62], f: ['64 64 109 66', '36 57 45 67 55 67'], t: ['36 57 64 64'], n: ['64 64 80 41 90 67'], h: [24, 49], a: ['43 58.5 59 62.5'] },
  bridge: { floor: 1, g: ['32 63 62 64 80 43 90 67'], f: ['32 62 58 67'], t: ['32 62 64 44'], n: ['64 44 87 38 90 67'], h: [19, 62], a: ['59 47 68 43'] },
  pallof: { floor: 1, m: ['14 12 14 70'], band: '14 35 71 35', t: ['72 27 72 44'], n: ['62 26 58 38 71 35', '82 26 86 38 73 35', '69 46 60 67', '75 46 84 67', '63 26 81 26'], h: [72, 12], a: ['72 40 72 46'] },
  chest: { m: [...SEAT, BACK, '83 18 83 38'], g: ['48 27 42 40 58 32'], t: ['48 27 50 50'], n: ['50 50 71 50 71 68', '48 27 64 34 82 28'], h: [49, 13], a: ['50 28 51 36'] },
  row: { m: [...SEAT, '104 14 104 71', '61 28 61 42'], band: '59 36 104 36', g: ['48 27 80 36'], t: ['48 27 50 50'], n: ['50 50 71 50 71 68', '48 27 37 41 58 36'], h: [50, 13], a: ['47 29 48 40'] },
  lat: { m: [...SEAT, '64 4 104 4 104 71', '56 25 74 25'], band: '66 4 66 25', g: ['48 27 66 8'], t: ['48 27 50 50'], n: ['50 50 71 50 71 68', '48 27 56 41 65 25'], h: [49, 13], a: ['47 30 49 42'] },
  legext: { m: [...SEAT, BACK], g: ['71 50 71 68'], t: ['48 27 50 50'], n: ['50 50 71 50 97 45', '48 27 46 42 56 47'], h: [49, 13], a: ['53 48.5 69 48.5'], roll: [94, 38] },
  legcurl: { m: [...SEAT, BACK], g: ['71 50 98 50'], t: ['48 27 50 50'], n: ['50 50 71 50 63 70', '48 27 46 42 56 47'], h: [49, 13], a: ['53 52 69 52'], roll: [55, 66] },
  legpress: { m: ['11 40 32 65', '32 65 60 65', '46 65 46 71', '95 24 95 58'], g: ['40 56 57 27 80 42'], t: ['23 35 40 56'], n: ['40 56 68 36 91 42', '23 35 32 50 44 47'], h: [15, 22], a: ['44 53 65 38'] },
  backext: { m: [...SEAT, '36 26 40 26'], g: ['50 50 68 32'], gh: [78, 22], t: ['48 27 50 50'], n: ['50 50 71 50 71 68', '48 27 57 38 50 34'], h: [49, 13], a: ['49 39 50 49'] },
  abduction: { m: ['44 57 76 57', '60 57 60 71', '27 42 27 58', '93 42 93 58'], g: ['56 46 53 54 53 68', '64 46 67 54 67 68'], t: ['60 27 60 44'], n: ['56 46 35 51 33 68', '64 46 85 51 87 68', '51 26 69 26', '51 26 48 41', '69 26 72 41'], h: [60, 12], a: ['54 46.5 43 49', '66 46.5 77 49'] },
};
const line = (cls) => (p) => s('polyline', { class: cls, points: p });
function figure(id) {
  const f = FIG[id];
  const head = (at, cls) => (at ? s('circle', { class: cls, cx: at[0], cy: at[1], r: 6.5 }) : null);
  return s('svg', { class: 'fig', viewBox: '0 0 120 80', 'aria-hidden': 'true' },
    f.floor ? line('fig-floor')('4 73 116 73') : null,
    (f.m || []).map(line('fig-m')), f.band ? line('fig-band')(f.band) : null,
    (f.g || []).map(line('fig-g')), head(f.gh, 'fig-gh'),
    (f.f || []).map(line('fig-f')), f.t.map(line('fig-t')), f.n.map(line('fig-n')),
    head(f.h, 'fig-h'), f.a.map(line('fig-a')),
    f.roll ? s('circle', { class: 'fig-roll', cx: f.roll[0], cy: f.roll[1], r: 4 }) : null);
}

const cap = (x) => x[0].toUpperCase() + x.slice(1);
const matRow = (x) => h('li', { class: 'ex' }, figure(x.id),
  h('div', {}, h('h4', {}, x.name), h('p', { class: 'ex-part' }, x.part), h('p', {}, `${cap(x.cue)}.`),
    h('a', { class: 'vid', href: `https://www.youtube.com/watch?v=${x.video}`, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Bekijk video van ${x.name}, opent YouTube` },
      s('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, s('path', { d: 'M6 3.8v12.4L16.4 10z' })), 'Bekijk video')));
const gymTile = (x) => h('li', { class: 'ap' }, figure(x.id), h('h4', {}, x.name), h('p', { class: 'ex-part' }, cap(x.part)), x.cue ? h('p', {}, `${cap(x.cue)}.`) : null);
const part = (title, meta) => h('div', { class: 'ex-head' }, h('h3', {}, title), h('span', {}, meta));

// open: op Vandaag tik je zelf op de oefeningen. In Week staan ze dicht, anders is een dag met kracht heel lang.
export function exerciseSheet(gym, open = true) {
  const all = h('div', { class: 'exs' },
    h('p', { class: 'ex-intro' }, gym ? 'Een rondje langs de apparaten in de sportschool. Daarna de oefeningen op de mat.' : 'Voor je buik, rug en billen. Rustig en gecontroleerd.'),
    h('p', { class: 'ex-intro' }, gym ? 'Doe twee rondes, met 10 tot 15 herhalingen per apparaat. Kies een gewicht waarbij je er na de laatste nog twee zou kunnen. Telt het apparaat zelf mee, dan volg je dat.' : 'Doe twee rondes. Per kant of per oefening 8 tot 10 rustige herhalingen; de zijplank houd je 15 tot 30 seconden vast. Doet iets pijn, sla het dan over.'),
    h('p', { class: 'ex-key' }, h('span', { class: 'k-a' }, 'Dit werkt'), h('span', { class: 'k-g' }, 'Beginstand')),
    gym ? [part('Apparaten', `${GYM.length} stuks`), h('ul', { class: 'aps' }, GYM.map(gymTile))] : null,
    part('Matoefeningen', gym ? '10 minuten' : `${MAT.length} oefeningen`),
    h('ul', { class: 'exl' }, MAT.map(matRow)));
  return open ? all : h('details', { class: 'more' }, h('summary', {}, gym ? `Bekijk de oefeningen: ${GYM.length} apparaten en ${MAT.length} op de mat` : `Bekijk de ${MAT.length} oefeningen`), all);
}
