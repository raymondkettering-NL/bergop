// Het logo: de B van Bergop, met een weg die door de twee buiken van de letter naar de top slingert.
// In een kop staat hij als eerste letter van het woord. Dezelfde B staat in icon.svg en de iconen
// (tools/make-logo.ps1).
import { h, s as svg } from './ui.js';

export const B = 'M0 0H36C61 0 74 13 74 34C74 46 68 54 58 58C71 62 79 72 79 86C79 109 64 120 38 120H0ZM39 120C41 111 61 106 61 90C61 74 33 71 33 60C33 50 57 47 57 33C57 22 40 17 31 11Q28 9 26.500 11.500T28 16C35 21 49 25 49 33C49 42 20 45 20 61C20 77 46 78 46 90C46 101 17 103 17 120Z';
export const LINE = 'M29.5 13.5C41 20 53 25 53 33.5C53 44 26.5 48 26.5 60.5C26.5 75 53.5 76 53.5 90C53.5 102 30 105 28 120';
const INNER = 'M8 4H36C59 4 70 15 70 34C70 46 66 54 54 58C68 62 75 72 75 86C75 107 62 119.5 38 119.5H8Z'; // vult de weg in de letter
const road = (d) => svg('path', { d, class: 'brand-road' });
const line = (d, small) => svg('path', { d, class: `brand-line${small ? ' small' : ''}` });
// Op de weg staan witte strepen; in een klein logo zijn die dikker (small). run = de weg loopt de letter uit, onder
// het woord door en het scherm uit, zoals in het logo (tools/logo.svg).
export const brandB = ({ small = false, run = false } = {}) => svg('svg', { viewBox: '0 0 79 120', class: `brand-b${run ? ' run' : ''}`, 'aria-hidden': 'true' },
  ...(run ? [road(INNER), road('M17 119H39C38 142 54 152 92 156C230 168 420 158 640 166C1100 178 1700 160 2600 176V212C1700 196 1100 214 640 200C420 192 230 200 84 180C36 175 14 156 17 119Z')] : []),
  svg('path', { d: B, 'fill-rule': 'evenodd' }),
  line(LINE, small),
  ...(run ? [line('M28 124C27 150 48 164 88 168C230 184 420 175 640 183C1100 196 1700 178 2600 194')] : []));
// Op Vandaag loopt de weg uit de B en stopt hij onder het woord. In de lichte versie staat de B geel op een zwart
// blokje (tile); het woord begint dan verder naar rechts, dus de weg is er langer. Welke je ziet, regelt css/app.css.
const tail = (x, kind) => svg('g', { class: `brand-way ${kind}` },
  svg('path', { d: `M17 119H39C38 142 54 151 92 154C190 162 ${280 + x} 152 ${390 + x} 160C${280 + x} 164 200 186 84 179C36 175 14 156 17 119Z`, class: 'brand-tail' }),
  line(`M28 124C27 150 48 163 88 167C150 172 ${210 + x} 168 ${280 + x} 163`, true));
const brandUnder = () => svg('svg', { viewBox: '0 0 79 120', class: 'brand-b under', 'aria-hidden': 'true' },
  svg('rect', { x: -20, y: -18, width: 119, height: 156, rx: 22, class: 'brand-tile' }),
  road(INNER), tail(0, 'plain'), tail(24, 'tiled'), svg('path', { d: B, 'fill-rule': 'evenodd' }), line(LINE, true));
// Een schermlezer hoort "Bergop"; wie de tekst uitleest (zoekmachines) krijgt ook gewoon het hele woord.
export const wordmark = (look = { small: true }) => h('span', { class: 'brand', role: 'img', 'aria-label': 'Bergop' }, h('span', { class: 'sr' }, 'B'), look.under ? brandUnder() : brandB(look), 'ergop');
