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

// Het bord op de Cauberg hangt vol stickers. Alleen eigen tekeningen, geen logo's van clubs of merken.
// Getekend op 254 bij 200, de verhouding van een breed bord. De tekst van het bord blijft vrij.
const el = (tag, attrs, text) => { const x = svg(tag, attrs); if (text) x.textContent = text; return x; };
const stickers = () => svg('svg', { viewBox: '0 0 254 200', class: 'sg-st', 'aria-hidden': 'true' },
  svg('g', { transform: 'translate(228 23) rotate(9)' },
    el('rect', { x: -23, y: -10, width: 46, height: 20, rx: 3, fill: '#f0b323', stroke: '#111', 'stroke-width': 1.2 }), el('text', { y: 5.2, 'font-size': 15, fill: '#111' }, 'N590')),
  svg('g', { transform: 'translate(30 31)' },
    el('circle', { r: 16, fill: '#1f2a2c', stroke: '#f3c31b', 'stroke-width': 2 }),
    svg('g', { transform: 'translate(-6.6 -10) scale(.167)' }, el('path', { d: B, 'fill-rule': 'evenodd', fill: '#f3c31b' }), el('path', { d: LINE, class: 'brand-line small' }))),
  svg('g', { transform: 'translate(214 141) scale(.93)' },
    el('path', { d: 'M0-24L25 19H-25Z', fill: '#fff', stroke: '#c8261d', 'stroke-width': 5.5, 'stroke-linejoin': 'round' }), el('path', { d: 'M-14 14.5H14V5Z', fill: '#111' }), el('text', { y: 4.5, 'font-size': 9.5, fill: '#111' }, '12%')),
  // Eén sticker, scheef geplakt: links een getapt biertje, rechts de Needse Bergrenners.
  svg('g', { transform: 'translate(99 139) rotate(-5)' },
    el('rect', { x: -75, y: -20, width: 150, height: 40, rx: 11, fill: '#fff', stroke: '#1f2a2c', 'stroke-width': .8 }), el('rect', { x: -72.5, y: -17.5, width: 145, height: 35, rx: 8.5, fill: '#17407f' }),
    svg('g', { transform: 'translate(-54 .8) scale(1.12)' },
      el('path', { d: 'M-8-5H8L6 12.500Q5.900 13.500 4.900 13.500H-4.900Q-5.900 13.500-6 12.500Z', fill: '#f3b51b' }), el('path', { d: 'M-4.500-1L-3.500 10', stroke: '#ffe08a', 'stroke-width': 1.8, 'stroke-linecap': 'round' }),
      el('path', { d: 'M-8.700-3.500A3.600 3.600 0 0 1-7.500-10.200A4.600 4.600 0 0 1 0-12.300A4.600 4.600 0 0 1 7.500-10.200A3.600 3.600 0 0 1 8.700-3.500Z', fill: '#fff' })),
    el('text', { x: 15, y: -3.5, 'font-size': 12.5, fill: '#ffe9a3' }, 'Needse'), el('text', { x: 15, y: 11.5, 'font-size': 17, fill: '#fff' }, 'Bergrenners')));

// De letters vullen het bord. Gemeten in het lettertype dat dit toestel heeft, als deel van de hoogte
// van het bord: dan schaalt alles mee, zonder opnieuw te meten.
const FONT = '700 100px "DIN Alternate", Bahnschrift, Roboto, sans-serif'; // gelijk aan --bord in landing.css
let pen = null;
const widest = (lines) => { pen ||= document.createElement('canvas').getContext('2d'); pen.font = FONT; return Math.max(...lines.map((t) => pen.measureText(t).width)) / 100; };
const fit = (lines, room, max) => Math.min(max, room / widest(lines)).toFixed(4);

const plate = (d, foot, attrs) => {
  const room = d.wide ? 1.08 : 0.53;
  const max = d.wide ? (d.icon || d.big.length > 1 ? 0.2 : 0.27) : d.big.length > 2 ? 0.135 : 0.165;
  return h('button', { type: 'button', translate: 'no', ...attrs, class: `sg sg-${d.look}${d.wide ? ' wide' : ''}` },
    h('span', { class: 'sg-in' },
      h('span', { class: `sg-top${d.small ? ' small' : ''}` }, d.top),
      h('span', { class: 'sg-mid', style: `--k:${fit(d.big, room, max)}` }, icon(d.icon), d.big.map((t) => h('span', { class: 'sg-big' }, t)), d.alt ? h('span', { class: 'sg-alt' }, d.alt) : null),
      h('span', { class: 'sg-foot' }, foot)),
    d.stickers ? stickers() : null);
};

const km = (n) => `${n.toLocaleString('nl-NL')}\u00a0km`;
// De afstand op het bord is de afstand die je koos; anders de langste.
export function goalSign(e, i, attrs) {
  const dist = h('span', {}, km(e.routes[0].km));
  const el = plate(signOf(e), [h('span', {}, dateNice(e.date)), dist], { ...attrs, 'aria-label': `${e.name}, ${dateNice(e.date)}` });
  el.style.setProperty('--at', `${-i * 97}px ${-i * 61}px`); // elk bord een ander stuk van dezelfde roest
  return { el, setKm: (n) => { dist.textContent = km(n); } };
}
export const ownSign = (onclick) => plate({ look: 'leeg', top: 'Staat hij er niet bij?', big: ['Je eigen', 'doel'] }, h('span', {}, 'Vul het zelf in'), { onclick });
