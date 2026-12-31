// Elke tocht en loop als verweerd klimbordje, in de stijl van het land.
// Zelf getekend: geen logo's van organisaties en geen echte gemeentewapens.
// Nieuwe tocht in events.js? Zet hem hier ook neer. Zonder regel krijgt hij een blauw plaatsbordje.
//   look: kleuren (css/landing.css, .sg-...); wide: liggend bord; top: de tocht (small: kleiner); big: klim of plaats;
//   Wissel af: naast elkaar nooit dezelfde kleur, en breed naast smal.
//   alt: kleine regel eronder; icon: symbooltje. Klimnamen en hoogtes nagekeken op 24 december 2026.

import { h, s as svg } from './ui.js';
import { dateNice } from './dates.js';
import { B, LINE } from './brand.js';

const SIGNS = {
  Montferland: { look: 'groen', top: 'Montferland Halve Marathon', small: true, big: ["'s-Heeren-", 'berg'] },
  Vorden: { look: 'bruin', wide: true, top: 'Achtkastelenloop', big: ['Vorden'], icon: 'kasteel' },
  Hengelo: { look: 'kom', top: 'Halve van Hengelo', big: ['Hengelo'] },
  Ronde: { look: 'be', wide: true, top: 'Ronde van Vlaanderen', big: ['Oude', 'Kwaremont'] }, // werideflanders.com
  Roubaix: { look: 'kassei', top: 'Paris-Roubaix', big: ['Roubaix'], alt: 'Vélodrome' },
  Enschede: { look: 'rood', wide: true, top: 'Enschede Marathon', big: ['Enschede'] },
  Amstel: { look: 'col', wide: true, top: 'Amstel Gold Race', big: ['Col du Cauberg'], alt: 'hoogte 134 m', stickers: true }, // naar het echte bord boven op de Cauberg
  Mallorca: { look: 'es', top: 'Mallorca 312', big: ['Playa', 'de Muro'] },
  LBL: { look: 'rood', small: true, top: 'Luik-Bastenaken-Luik', big: ['Côte de', 'La Redoute'] }, // bevestigd door de maker
  Tecklenburg: { look: 'de', wide: true, top: 'Tecklenburg Rundfahrt', big: ['Tecklenburg'] },
  'Limburgs Mooiste': { look: 'groen', top: 'Limburgs Mooiste', big: ['Koekoeks-', 'berg'] }, // in 5 van de 7 routes van 2027 (niet in rood); geen klim zit in alle zeven. limburgsmooiste.nl
  Groenlo: { look: 'herfst', top: 'Grolse Linieloop', big: ['Groenlo', 'Lievelde'] },
  Eiberrun: { look: 'wit', wide: true, top: 'Eiberrun', big: ['Eibergen'], icon: 'eiber' },
  Marmotte: { look: 'fr', wide: true, top: 'Marmotte', big: ['Col du', 'Galibier'], alt: 'alt. 2645 m' },
  'Dreiländergiro': { look: 'it', top: 'Dreiländergiro', big: ['Passo', 'dello', 'Stelvio'], alt: 'm. 2757 s.l.m.' },
  Maratona: { look: 'roze', top: 'Maratona dles Dolomites', big: ['Passo', 'Sella'], alt: 'alt. m. 2244' },
  'Étape': { look: 'wal', top: "L'Étape du Tour", big: ['Les', 'Saisies'] },
  Arlberg: { look: 'groen', wide: true, top: 'Arlberg Giro', big: ['Arlbergpass'] }, // arlberg-giro.com
  'Ötztaler': { look: 'pas', top: 'Ötztaler Radmarathon', big: ['Timmels-', 'joch'], alt: '2474 m' }, // soelden.com
  'Kitzbühel': { look: 'rood', wide: true, top: 'Kitzbüheler Radmarathon', big: ['Kitzbüheler', 'Horn'], alt: '1670 m' },
  Oldenzaal: { look: 'nl', wide: true, top: 'Halve Marathon Oldenzaal', big: ['Oldenzaal'] },
  Vlearmoes: { look: 'nacht', top: 'Vlearmoestocht', big: ['Needse', 'Berg'], icon: 'vleermuis' },
  Herfstloop: { look: 'herfst', top: 'Herfstloop Twente', big: ['Enschede'] },
  Doetinchem: { look: 'groen', wide: true, top: 'Halve Marathon Doetinchem', big: ['Doetinchem'] },
};
export const signOf = (e) => SIGNS[e.short] || { look: 'nl', wide: true, top: e.name, big: [e.finish || e.short] };
export const hasSign = (e) => !!SIGNS[e.short];

const ICONS = {
  kasteel: ['0 0 40 30', 'M4 30V12h3V7l4-6 4 6v5h10V7l4-6 4 6v5h3v18H24v-6a4 4 0 0 0-8 0v6z'],
  eiber: ['0 0 44 40', 'M4 22Q14 11 22 16L25 6Q26 1 30 2L43 8 32 7 28 20Q25 27 20 27.6V40H18.4V28H15.8V40H14.2V27L6 25Z'],
  vleermuis: ['0 0 60 24', 'M30 24l-4-7-7 2-3-6-9 3Q8 5 18 0q2 6 8 6l1-5 3 3 3-3 1 5q6 0 8-6 10 5 11 16l-9-3-3 6-7-2z'],
};
const icon = (name) => (ICONS[name] ? svg('svg', { viewBox: ICONS[name][0], class: 'sg-ic', 'aria-hidden': 'true' }, svg('path', { d: ICONS[name][1] })) : null);

// Het bord op de Cauberg hangt vol stickers. Alleen eigen tekeningen, geen logo's van merken. Het wiel is van de
// Needse Bergrenners, nagetekend van hun shirt op verzoek van een van de renners.
// Getekend op 254 bij 200, de verhouding van een breed bord. De tekst van het bord blijft vrij.
const el = (tag, attrs, text) => { const x = svg(tag, attrs); if (text) x.textContent = text; return x; };
// Handschrift in losse lijnen: per letter het pad en de breedte.
const HAND = {
  N: ['M0 0L2-19L10 0L13-20', 17], B: ['M2-19L1 0M0-18Q9-22 10-16.5Q10-12 3-10.5Q12-10.5 11-4.5Q9 1 0 0', 14],
  e: ['M1-5Q7-5 7.5-8Q7.5-11 4.5-10.5Q1-10 1-5Q1 0 4.5 0Q7 0 9-2.5', 9.8], d: ['M8-8Q5-11 2.5-8.5Q0-5 1.5-1.5Q4 1.5 7.5-4L10-20L8.3-3Q8.3 0 11-1.5', 12],
  s: ['M7.5-9.5Q4.5-12 2.5-9.5Q2-7 5-5.5Q8-3.5 6-1Q3.5 1 .5-1.5', 9.5], r: ['M1-10L1.5 0Q2-8 7-10', 8.3],
  g: ['M8-8.5Q5-11.5 2.5-8.5Q0-5 2-2Q5 .5 8-5L8.5-10L7 5Q5 10 1 6.5', 10.5], n: ['M1-10L1 0Q3-10 6-10Q8-9.5 7.5-3Q7.5 0 10-1.5', 10.8],
};
const write = (text, y, k) => {
  let at = 0; const parts = [...text].map((c) => { const p = el('path', { d: HAND[c][0], transform: `translate(${at} 0)` }); at += HAND[c][1]; return p; });
  return svg('g', { transform: `translate(${-at * k / 2} ${y}) scale(${k}) skewX(-6)`, fill: 'none', stroke: '#f7aaa3', 'stroke-width': 2.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, ...parts);
};
// Een wiel met een schuine band erdoor: boven geel, onder zwart, de naam in twee regels op de band: zo lees je hem ook op een telefoon.
const clubWheel = () => {
  const p = (r, a) => `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
  const spokes = [...Array(28)].map((_, i) => { const a = (i + 0.5) * Math.PI / 14; return `M${p(90, a)}L${p(20, a + (i % 2 ? 1.25 : -1.25))}`; }).join('');
  return svg('g', { transform: 'rotate(-24)' },
    el('circle', { r: 127, fill: '#fff' }), el('circle', { r: 122, fill: '#2a292d' }), el('path', { d: 'M-113-46A122 122 0 0 1 113-46Z', fill: '#e3a919' }),
    svg('g', { fill: 'none', stroke: '#fff' }, el('circle', { r: 97, 'stroke-width': 6.5 }), el('circle', { r: 90, 'stroke-width': 1.6 }), el('path', { d: spokes, 'stroke-width': 1.5 })),
    el('path', { d: 'M-113-46H113A122 122 0 0 1 113 46H-113A122 122 0 0 1-113-46Z', fill: '#2a292d' }),
    el('path', { d: 'M-110-46H110M-110 46H110', stroke: '#fff', 'stroke-width': 3.5 }), write('Needse', -5, 1.9), write('Bergrenners', 34, 1.9));
};
const beer = () => {
  const glass = 'M-8-5H8L6 12.5Q5.9 13.5 4.9 13.5H-4.9Q-5.9 13.5-6 12.5Z'; const foam = 'M-8.7-3.5A3.6 3.6 0 0 1-7.5-10.2A4.6 4.6 0 0 1 0-12.3A4.6 4.6 0 0 1 7.5-10.2A3.6 3.6 0 0 1 8.7-3.5Z';
  const edge = (c, w) => el('path', { d: glass + foam, fill: c, stroke: c, 'stroke-width': w, 'stroke-linejoin': 'round' });
  return svg('g', {}, edge('#1f2a2c', 5.6), edge('#fff', 4.4), el('path', { d: glass, fill: '#f3b51b' }), el('path', { d: 'M-4.5-1L-3.5 10', stroke: '#ffe08a', 'stroke-width': 1.8, 'stroke-linecap': 'round' }), el('path', { d: foam, fill: '#fff', stroke: '#c9b98a', 'stroke-width': 0.5 }));
};
const stickers = () => svg('svg', { viewBox: '0 0 254 200', class: 'sg-st', 'aria-hidden': 'true' },
  svg('g', { transform: 'translate(228 23) rotate(9)' },
    el('rect', { x: -23, y: -10, width: 46, height: 20, rx: 3, fill: '#f0b323', stroke: '#111', 'stroke-width': 1.2 }), el('text', { y: 5.7, 'font-size': 17, fill: '#111' }, 'N590')),
  svg('g', { transform: 'translate(30 31)' },
    el('circle', { r: 16, fill: '#1f2a2c', stroke: '#f3c31b', 'stroke-width': 2 }),
    svg('g', { transform: 'translate(-6.6 -10) scale(.167)' }, el('path', { d: B, 'fill-rule': 'evenodd', fill: '#f3c31b' }), el('path', { d: LINE, class: 'brand-line small' }))),
  svg('g', { transform: 'translate(212 139) scale(1.1)' },
    el('path', { d: 'M0-24L25 19H-25Z', fill: '#fff', stroke: '#c8261d', 'stroke-width': 5.5, 'stroke-linejoin': 'round' }), el('path', { d: 'M-15 16H15V8.5Z', fill: '#111' }), el('text', { y: 6.5, 'font-size': 11.5, fill: '#111' }, '12%')),
  svg('g', { transform: 'translate(37 132.5) scale(.3)' }, clubWheel()),
  svg('g', { transform: 'translate(88 137) rotate(9) scale(1.25)' }, beer()));

// De letters vullen het bord. Gemeten in het lettertype dat dit toestel heeft, als deel van de hoogte
// van het bord: dan schaalt alles mee, zonder opnieuw te meten.
const FONT = '700 100px "DIN Alternate", Bahnschrift, Roboto, sans-serif'; // gelijk aan --bord in landing.css
let pen = null;
const widest = (lines) => { pen ||= document.createElement('canvas').getContext('2d'); pen.font = FONT; return Math.max(...lines.map((t) => pen.measureText(t).width)) / 100; };
const fit = (lines, room, max) => Math.min(max, room / widest(lines)).toFixed(4);

// Een eigen naam over hooguit drie regels, zo verdeeld dat de letters het grootst blijven.
const ROWS = [0, 0.27, 0.2, 0.165];
export function nameLines(name) {
  const text = name.trim().replace(/\s+/g, ' '); const w = (text.length > 60 ? `${text.slice(0, 59).trimEnd()}…` : text).split(' ');
  const all = [[w.join(' ')]];
  for (let a = 1; a < w.length; a++) {
    all.push([w.slice(0, a).join(' '), w.slice(a).join(' ')]);
    for (let b = a + 1; b < w.length; b++) all.push([w.slice(0, a).join(' '), w.slice(a, b).join(' '), w.slice(b).join(' ')]);
  }
  const size = (x) => Number(fit(x, 1.08, ROWS[x.length]));
  return all.reduce((best, x) => (size(x) > size(best) ? x : best));
}

const plate = (d, foot, attrs) => {
  const room = d.room || (d.wide ? 1.08 : 0.65);
  const max = d.wide ? d.big.length > 2 ? ROWS[3] : (d.icon || d.big.length > 1 ? 0.2 : 0.27) : d.big.length > 2 ? 0.135 : 0.165;
  return h('button', { type: 'button', translate: 'no', ...attrs, class: `sg sg-${d.look}${d.wide ? ' wide' : ''}` },
    h('span', { class: 'sg-in' },
      h('span', { class: `sg-top${d.small ? ' small' : ''}` }, d.top),
      h('span', { class: 'sg-mid', style: `--k:${fit(d.big, room, max)}` }, icon(d.icon), d.big.map((t) => h('span', { class: 'sg-big' }, t)), d.alt ? h('span', { class: 'sg-alt' }, d.alt) : null),
      h('span', { class: 'sg-foot' }, foot)),
    d.stickers ? stickers() : null);
};

const km = (n) => `${n.toLocaleString('nl-NL')}\u00a0km`;
// Een eigen doel (own: de sport) heeft geen bordje: dan staat de naam er groot op.
// De afstand op het bord is de afstand die je koos; anders de langste.
export function goalSign(e, i, attrs) {
  const dist = h('span', {}, km(e.routes[0].km));
  const el = plate(e.own ? { look: 'nl', wide: true, room: 0.98, top: e.own, big: nameLines(e.name) } : signOf(e), [h('span', {}, dateNice(e.date)), h('span', { 'aria-hidden': 'true' }, '-'), dist], { ...attrs, 'aria-label': `${e.name}, ${dateNice(e.date)}` });
  el.style.setProperty('--at', `${-i * 97}px ${-i * 61}px`); // elk bord een ander stuk van dezelfde roest
  return { el, setKm: (n) => { dist.textContent = km(n); } };
}
// Hetzelfde bord als beeld in de app: geen knop, maar een plaatje van het doel dat je koos.
export function board(e) {
  const { el } = goalSign(e, 0, {}); const b = h('span', { class: el.className, translate: 'no', 'aria-hidden': 'true' }); b.append(...el.childNodes); return b;
}
export const ownSign = (onclick) => plate({ look: 'leeg', top: 'Staat hij er niet bij?', big: ['Je eigen', 'doel'] }, h('span', {}, 'Vul het zelf in'), { onclick });
