// De berg: je seizoen als klim, van het dal naar de top van je tocht.
// Alleen rekenen en tekenen, zonder de stand van de app: de landingspagina gebruikt hem ook.

import { daysBetween } from './dates.js';
import { MAIN_KM, MAIN_HM, PHASES, isRunGoal, midGoals } from './engine.js';
import { s as svgEl } from './ui.js';

const kmText = (km) => Number(km).toLocaleString('nl-NL');

// Het hoofddoel uit de instellingen: korte naam, afstand, hoogtemeters en de top.
export function goalInfo(s) {
  const short = (s.eventShort || s.eventName || "de tocht").trim();
  const top = (s.summitName || "").trim();
  if (isRunGoal(s)) return { short, top: '', km: Number(s.eventKm) || 42.2, hm: 0, alt: 0, toWhat: short };
  return {
    short, top, km: Number(s.eventKm) || MAIN_KM, hm: Number(s.eventHm) || 0, // 0 = onbekend
    alt: Number(s.summitAlt) || 0,
    toWhat: top ? `de ${top}` : short, // "tot de Horn" of "tot Kitzbühel"
  };
}
const VALLEY_M = 760;
function ridge(f) {
  const climb = 0.06 + 0.78 * Math.pow(f, 1.35);
  const wiggle = (1 - f) * (0.045 * Math.sin(f * 19 + 0.6) + 0.025 * Math.sin(f * 47 + 1.3));
  const summit = 0.14 * Math.exp(-Math.pow((f - 1) / 0.05, 2));
  return Math.min(1, climb + wiggle + summit);
}

// Zet bordjes neer zonder dat ze elkaar, een paaltje of de berg raken. Elk bordje krijgt
// { x, y, w, h }; past het nergens, dan is y null en blijft alleen het punt op de lijn over.
function placeSigns(signs, { groundY, taken, width, height, minY = 2 }) {
  const boxes = [...taken]; const poles = [];
  const hit = (a, b, pad = 3) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
  const free = (box, pole) => !boxes.some((b) => hit(box, b) || hit(pole, b, 1)) && !poles.some((p) => hit(box, p, 2));
  return signs.map((s, n) => {
    let best = null;
    const offer = (x, y, cost) => {
      const box = { x, y, w: s.w, h: s.h }; const below = y > s.py;
      const pole = below ? { x: s.px - 1, y: s.py, w: 2, h: y - s.py } : { x: s.px - 1, y: y + s.h, w: 2, h: s.py - y - s.h };
      if (!free(box, pole)) return false;
      // Hang niet boven de punten die nog komen: daar moeten hun paaltjes omhoog.
      const later = signs.slice(n + 1).filter((o) => o.px > x - 4 && o.px < x + s.w + 4).length;
      const c = cost + later * 40;
      if (!best || c < best.c) best = { box, pole, c };
      return true;
    };
    for (const k of [0.5, 0.25, 0.75, 0.06, 0.94]) {
      const x = Math.min(width - s.w - 4, Math.max(4, s.px - s.w * k));
      const edge = Array.from({ length: 9 }, (_, i) => groundY(x + (s.w * i) / 8));
      const off = Math.abs(k - 0.5) * 8;
      const start = Math.min(...edge, s.py) - 10 - s.h;
      for (let y = start; y >= minY; y -= 4) if (offer(x, y, start - y + off)) break;
      // Liever boven de lijn; onder de lijn, in de berg, als het boven te vol is.
      const under = Math.max(...edge, s.py) + 8;
      for (let y = under; y + s.h <= height; y += 4) if (offer(x, y, 60 + y - under + off)) break;
    }
    if (!best) return { ...s, x: 0, y: null };
    boxes.push(best.box); poles.push(best.pole);
    return { ...s, x: best.box.x, y: best.box.y };
  });
}

// phases: de band met fasen onderaan. maps: doelen met een tochtkaart. id: voorvoegsel, zodat twee bergen op één pagina elkaars kleuren niet lenen.
export function drawMountain({ t, plan, s, phases = true, maps = [], openCourse = null, midShort = (n) => n, id = 'mtn' }) {
  const all = plan.filter((w) => w.phase !== 'na'); // de klim eindigt bij je einddoel
  const W = 360; const H = 206; const top = 58; const bottom = 180;
  const first = all[0].start; const last = s.eventDate;
  const span = Math.max(1, daysBetween(first, last));
  const fx = (d) => Math.min(1, Math.max(0, daysBetween(first, d) / span));
  const L = 20; const R = 34; // ruimte voor jou links, en voor de afdaling achter de top rechts
  const X = (f) => L + f * (W - L - R);
  const Y = (f) => bottom - ridge(f) * (bottom - top);
  const pts = []; const N = 140;
  for (let i = 0; i <= N; i++) pts.push([X(i / N), Y(i / N)]);
  const line = (arr) => arr.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
  const fNow = fx(t);
  const done = pts.filter((p) => p[0] <= X(fNow));
  done.push([X(fNow), Y(fNow)]);
  const g = goalInfo(s);
  const sx = X(1); const sy = Y(1);
  // De berg loopt door tot beide randen: links het dal in, rechts achter de top weer omlaag.
  const body = `${line([[0, Y(0) + 3], ...pts, [sx + 7, sy + 9], [sx + 13, sy + 13], [sx + 22, sy + 27], [W, sy + 38]])}L${W} ${H}L0 ${H}Z`;
  const grad = (id, a, b) => svgEl('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 },
    svgEl('stop', { offset: '0', 'stop-color': a }), svgEl('stop', { offset: '1', 'stop-color': b }));

  // De bordjes en de vlag openen ook je tochtkaart (voor wie niet tikt, staan je doelen eronder als knop).
  const tap = (el, map) => { if (map) { el.classList.add('tap'); el.addEventListener('click', () => openCourse(map)); } return el; };
  const names = midGoals(s).filter((m) => m.date > first && m.date < last).map((m) => `${midShort(m.name)} ${kmText(m.km)} km`);
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'mtn', role: 'img', 'aria-label': `Je seizoen als klim naar ${g.toWhat}. Je bent op ${Math.round(fNow * 100)} procent.${names.length ? ` Onderweg: ${names.join(', ')}.` : ''}` });
  svg.append(
    svgEl('defs', {},
      grad(`${id}Fill`, '#3b6170', '#14262e'), grad(`${id}Far`, '#2a4753', '#16282f'), grad(`${id}Far2`, '#1f3843', '#14252d'),
      svgEl('radialGradient', { id: `${id}Sun` }, svgEl('stop', { offset: '0', 'stop-color': '#f5b942', 'stop-opacity': 0.42 }), svgEl('stop', { offset: '1', 'stop-color': '#f5b942', 'stop-opacity': 0 })),
      svgEl('clipPath', { id: `${id}Clip` }, svgEl('path', { d: body }))),
    svgEl('circle', { cx: sx - 6, cy: sy + 14, r: 120, fill: `url(#${id}Sun)` }),
    // Twee bergketens erachter, voor diepte.
    svgEl('path', { d: `M0 128L26 104L44 118L78 84L102 108L128 92L160 122L196 98L226 118L262 88L296 110L332 82L${W} 104V${H}H0Z`, fill: `url(#${id}Far2)` }),
    svgEl('path', { d: `M0 152L34 132L58 146L96 118L124 140L150 126L188 148L230 116L258 132L300 106L${W} 128V${H}H0Z`, fill: `url(#${id}Far)` }),
    svgEl('path', { d: body, fill: `url(#${id}Fill)` }),
    // Sneeuw op de top en schaduw op de achterkant.
    svgEl('g', { 'clip-path': `url(#${id}Clip)` },
      svgEl('path', { class: 'mtn-shade', d: `M${sx} ${sy}l-6 24l7 16l-20 30l5 20l-26 60H${W}V${sy}Z` }),
      svgEl('path', { class: 'mtn-snow', d: `M${sx - 46} ${sy - 6}V${sy + 27}l9 4l8 -8l9 9l8 -11l8 12l7 -9l8 8l7 -7l12 5V${sy - 6}Z` })),
    svgEl('path', { class: 'mtn-ahead', d: line(pts) }),
  );
  // Fasen als band onderaan.
  let acc = 0;
  for (const p of phases ? Object.keys(PHASES) : []) {
    const n = all.filter((x) => x.phase === p).length;
    if (!n) continue;
    const a = acc / all.length; const b = (acc + n) / all.length; acc += n;
    svg.append(svgEl('rect', { class: `mtn-ph ph-${p}`, x: X(a), y: H - 6, width: Math.max(0, X(b) - X(a) - 1.5), height: 4, rx: 1 }));
  }
  svg.append(svgEl('path', { class: 'mtn-done', d: line(done) }));

  // De top: vlag met naam, hoogte en kilometers.
  const cut = (txt, n) => (txt.length > n ? `${txt.slice(0, n - 1).trimEnd()}…` : txt);
  const CH = 6.4; // ruim genomen breedte per teken bij 12,5 px in de smalle letter
  const sumName = cut(g.top || g.short, 20); const sumAlt = g.alt ? ` ${g.alt.toLocaleString('nl-NL')} m` : '';
  const sumW = Math.max(sumName.length + sumAlt.length, 8) * 6.2;
  const sumBox = { x: sx - 14 - sumW, y: sy - 34, w: sumW + 18, h: 32 };

  // Tussendoelen als bordjes langs de route, met naam en kilometers.
  const signs = placeSigns(midGoals(s).filter((m) => m.date > first && m.date < last)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((m) => {
      const name = cut(midShort(m.name), names.length > 4 ? 11 : 16); const km = m.km ? `${kmText(m.km)} km` : ''; const f = fx(m.date);
      return { name, km, map: maps.find((x) => x.date === m.date && Number(x.km) === Number(m.km)), past: m.date < t, px: X(f), py: Y(f), w: Math.max(name.length, km.length) * CH + 14, h: km ? 31 : 19 };
    }), { groundY: (x) => Y(Math.min(1, Math.max(0, (x - L) / (W - L - R)))), taken: [sumBox], width: W, height: H - 10 });
  for (const m of signs) {
    const c = m.past ? ' past' : '';
    if (m.y != null) {
      svg.append(tap(svgEl('g', { class: `mtn-sign${c}` },
        svgEl('line', { x1: m.px, y1: m.py, x2: m.px, y2: m.y > m.py ? m.y : m.y + m.h }),
        svgEl('rect', { x: m.x, y: m.y, width: m.w, height: m.h, rx: 5 }),
        svgEl('text', { x: m.x + m.w / 2, y: m.y + 13, 'text-anchor': 'middle' }, m.name),
        m.km ? svgEl('text', { class: 'mtn-km', x: m.x + m.w / 2, y: m.y + 26.5, 'text-anchor': 'middle' }, m.km) : null), m.map));
    }
    svg.append(svgEl('circle', { class: `mtn-stop${c}`, cx: m.px, cy: m.py, r: 3.6 }));
  }
  svg.append(
    svgEl('g', { class: 'mtn-flag' },
      svgEl('line', { x1: sx, y1: sy, x2: sx, y2: sy - 30 }),
      svgEl('path', { d: `M${sx} ${sy - 30}l17 5.5l-17 5.5z` })),
    svgEl('text', { class: 'mtn-label', x: sx - 8, y: sy - 21, 'text-anchor': 'end' }, sumName, sumAlt ? svgEl('tspan', {}, sumAlt) : null),
    svgEl('text', { class: 'mtn-label km', x: sx - 8, y: sy - 8, 'text-anchor': 'end' }, `${kmText(g.km)} km`),
    tap(svgEl('rect', { class: 'mtn-hit', x: sumBox.x, y: sumBox.y, width: W - sumBox.x, height: 44 }), maps.find((x) => x.date === s.eventDate)),
    // Jij.
    svgEl('circle', { class: 'mtn-ring', cx: X(fNow), cy: Y(fNow), r: 9 }), svgEl('circle', { class: 'mtn-me', cx: X(fNow), cy: Y(fNow), r: 5 }));
  const topM = g.alt || g.hm;
  const valley = Math.min(VALLEY_M, Math.round(topM * 0.38));
  const alt = Math.round(valley + ridge(fNow) * (topM - valley));
  // Zet jou op een ander punt van de route (de voorpagina laat je erlangs slepen).
  const place = (f) => {
    const x = X(f); const y = Y(f);
    svg.querySelector('.mtn-done').setAttribute('d', line([...pts.filter((p) => p[0] < x), [x, y]]));
    for (const c of svg.querySelectorAll('.mtn-ring, .mtn-me')) { c.setAttribute('cx', x); c.setAttribute('cy', y); }
  };
  // Van een plek op het scherm naar een punt op de route.
  const fracAt = (clientX) => { const r = svg.getBoundingClientRect(); return Math.min(1, Math.max(0, ((clientX - r.left) / r.width * W - L) / (W - L - R))); };
  return { svg, alt, frac: fNow, place, fracAt };
}

