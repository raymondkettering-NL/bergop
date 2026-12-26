// Feestdagen: de bovenkant van Vandaag krijgt een paar dagen per jaar een eigen tint, een groet en een kleine
// versiering. Alleen aankleding: knoppen, zones en waarschuwingen houden hun kleur. Uit te zetten bij Instellen.

import { addDays } from './dates.js';
import { s } from './ui.js';

// Eerste paasdag volgens de gregoriaanse kalender (de methode van Meeus, Jones en Butcher).
export function easter(year) {
  const a = year % 19; const b = Math.floor(year / 100); const c = year % 100;
  const g = Math.floor((8 * b + 13) / 25);
  const x = (19 * a + b - Math.floor(b / 4) - g + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - x - (c % 4)) % 7;
  const m = Math.floor((a + 11 * x + 22 * l) / 451);
  const n = x + l - 7 * m + 114;
  return `${year}-${String(Math.floor(n / 31)).padStart(2, '0')}-${String((n % 31) + 1).padStart(2, '0')}`;
}

// { kind, groet } op een feestdag, anders null.
export function feestOn(date) {
  const day = date.slice(5);
  if (day === '12-24') return { kind: 'kerst', groet: 'Fijne kerstavond.' };
  if (day === '12-25' || day === '12-26') return { kind: 'kerst', groet: 'Fijne kerst.' };
  if (day === '12-31') return { kind: 'nieuw', groet: 'Een mooie jaarwisseling.' };
  if (day === '01-01') return { kind: 'nieuw', groet: 'Gelukkig nieuwjaar.' };
  const zo = easter(Number(date.slice(0, 4)));
  if (date === addDays(zo, -2) || date === addDays(zo, -1)) return { kind: 'pasen', groet: 'Fijn paasweekend.' };
  if (date === zo || date === addDays(zo, 1)) return { kind: 'pasen', groet: 'Vrolijk Pasen.' };
  return null;
}

// Rechtsboven, boven en onder de datum (die staat op 16 tot 40 hoog, dat blijft leeg). Vaste plekken, zodat het bij elke keer tekenen hetzelfde is.
const burst = (x, y, r, n, c) => {
  let d = '';
  for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; const f = i % 2 ? 0.72 : 1;
    d += `M${(x + Math.cos(a) * r * 0.32).toFixed(1)} ${(y + Math.sin(a) * r * 0.32).toFixed(1)}L${(x + Math.cos(a) * r * f).toFixed(1)} ${(y + Math.sin(a) * r * f).toFixed(1)}`; }
  return s('path', { class: `fst-burst ${c}`, d });
};
const flake = (x, y, r) => { let d = '';
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI + Math.PI / 6; const dx = Math.cos(a) * r; const dy = Math.sin(a) * r;
    d += `M${(x - dx).toFixed(1)} ${(y - dy).toFixed(1)}L${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`; }
  return s('path', { class: 'fst-flake', d }); };
export function corner(kind) {
  const svg = s('svg', { class: 'feest-art', viewBox: '0 0 170 100', 'aria-hidden': 'true' });
  if (kind === 'nieuw') svg.append(burst(112, 70, 24, 16, 'a'), burst(60, 58, 13, 12, 'b'), burst(156, 56, 9, 10, 'b'), burst(24, 9, 6, 8, 'a'));
  if (kind === 'kerst') svg.append(...[[16, 9, 4], [50, 54, 5], [82, 8, 4], [90, 64, 4], [118, 52, 5], [146, 66, 7], [152, 8, 4]].map((p) => flake(...p)));
  return kind === 'pasen' ? null : svg;
}

// Op de berg: sneeuw op de top, of eitjes langs de klim. X en Y zetten een punt op de route om naar de tekening;
// busy zijn de punten waar al iets staat.
export function onMountain(kind, { X, Y, busy = [] }) {
  if (kind === 'kerst') {
    const n = 14; const from = 0.62; const up = []; const down = [];
    for (let i = 0; i <= n; i++) {
      const f = from + ((1 - from) * i) / n;
      up.push(`${X(f).toFixed(1)} ${Y(f).toFixed(1)}`);
      down.unshift(`${X(f).toFixed(1)} ${(Y(f) + (i === 0 ? 0 : (i / n) * 11 + (i % 2 ? 5 : 1))).toFixed(1)}`);
    }
    return [s('path', { class: 'fst-snow', d: `M${[...up, ...down].join('L')}Z` })];
  }
  if (kind === 'pasen') {
    return [0.1, 0.24, 0.38, 0.52, 0.66, 0.8, 0.9].filter((f) => !busy.some((b) => Math.abs(b - f) < 0.035))
      .map((f, i) => s('g', { class: `fst-egg e${i % 3}`, transform: `translate(${X(f).toFixed(1)} ${(Y(f) - 5.5).toFixed(1)})` },
        s('path', { d: 'M0 -6C3 -6 4.6 -1.6 4.6 1.2C4.6 4 2.6 5.6 0 5.6C-2.6 5.6 -4.6 4 -4.6 1.2C-4.6 -1.6 -3 -6 0 -6Z' }),
        s('path', { class: 'fst-band', d: 'M-4.4 0.4L-2.2 -1.2L0 0.4L2.2 -1.2L4.4 0.4' })));
  }
  return [];
}
