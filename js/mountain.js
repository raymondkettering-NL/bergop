// Je seizoen als hoogteprofiel, getekend zoals in het routeboek van een koers: elke week is een vak,
// de hoogte is het aantal uren dat je tot dan getraind hebt. Een zware week is dus een steil, donker vak.
// Alleen rekenen en tekenen, zonder de stand van de app: de landingspagina gebruikt hem ook.

import { addDays, daysBetween } from './dates.js';
import { MAIN_KM, MAIN_HM, isRunGoal, midGoals } from './engine.js';
import { s as svgEl } from './ui.js';
import { onMountain } from './feest.js';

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
const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const VALLEY_M = 760;

// Zet bordjes neer zonder dat ze elkaar, een paaltje of de berg raken. Elk bordje krijgt
// { x, y, w, h }; past het nergens, dan is y null en blijft alleen het punt op de lijn over.
function placeSigns(signs, { groundY, taken, width, height, minY = 2 }) {
  const boxes = [...taken]; const poles = [];
  const hit = (a, b, pad = 3) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
  const free = (box, pole) => !boxes.some((b) => hit(box, b) || (!b.flag && hit(pole, b, 1))) && !poles.some((p) => hit(box, p, 2));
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

// Volg een muis of een vinger over de berg. Omhoog en omlaag vegen blijft gewoon scrollen. Laat je los, dan blijft de week nog
// even staan. Met het toetsenbord loop je er met de pijltjes door: daarvoor is de schuif die dit teruggeeft.
export function follow(svg, { read, count, say, index, now, name = 'Loop door je weken', hover = true }) { // hover: volgt de muis; anders kies je met een klik
  svg.classList.add('live'); let start = null; let moved = false; let timer = 0;
  const show = (i) => { clearTimeout(timer); read(i); }; const rest = (ms) => { clearTimeout(timer); timer = setTimeout(() => read(-1), ms); };
  svg.addEventListener('pointerdown', (e) => { start = e.pointerType === 'mouse' ? null : e.clientX; moved = false; });
  svg.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') { if (hover || e.buttons === 1) show(index(e.clientX)); return; }
    if (start == null || (!moved && Math.abs(e.clientX - start) < 6)) return;
    if (!moved) { moved = true; try { svg.setPointerCapture(e.pointerId); } catch { /* al losgelaten */ } }
    show(index(e.clientX));
  });
  svg.addEventListener('pointerup', (e) => { if (start == null) return; if (!moved && !e.target.closest('.tap')) show(index(e.clientX)); start = null; rest(2200); });
  svg.addEventListener('pointercancel', () => { start = null; rest(0); });
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') rest(120); });
  // Vegen dat op een bordje eindigt, opent geen tochtkaart.
  svg.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); moved = false; } }, true);
  const el = document.createElement('input'); Object.assign(el, { type: 'range', className: 'sr mtn-slide', min: 0, max: count - 1, step: 1, value: now });
  el.setAttribute('aria-label', name); el.setAttribute('aria-valuetext', say(now));
  el.addEventListener('input', () => { el.setAttribute('aria-valuetext', say(Number(el.value))); show(Number(el.value)); });
  el.addEventListener('focus', () => { if (el.matches(':focus-visible')) show(Number(el.value)); });
  el.addEventListener('blur', () => rest(0));
  return el;
}

// plan: de weken, met min = trainingsminuten per week (zonder min: gelijke vakken zonder cijfers).
// "Eiberrun" met "10 km" eronder leest als een straat met huisnummer. Browsers op de iPhone maken daar zelf een
// link van, en die is in een tekening onzichtbaar: dan blijft er een leeg bordje over. Onzichtbare tekens
// rond de cijfers voorkomen dat. De meta-regels in index.html vragen het de browser ook.
export const noAddress = (txt) => txt.replace(/\d/g, '\u2060$&\u2060');
// maps: doelen met een tochtkaart. zoom: het vak van deze week klapt onderaan open over de volle breedte; op Vandaag
// staat daar je training onder.
const cap1 = (x) => x.charAt(0).toUpperCase() + x.slice(1);
export function drawMountain({ t, plan, s, maps = [], openCourse = null, midShort = (n) => n, feest = null, zoom = false, trim = !!zoom, big = false, info = null, tell = null, pano = false, rise = 1, pick = null }) { // pick: { at, on }: tik een week aan en je hoort welke; hij blijft gekozen // rise: hoe hoog de klim is; in de wizard hoger bij meer uren
  const all = plan.filter((w) => w.phase !== 'na'); // de klim eindigt bij je einddoel
  // pano: op een laptop is de berg een breed etappeprofiel. pz: hoeveel pixels een eenheid daar is.
  const W = pano ? 700 : 360; const pz = Math.min(1160, innerWidth - 312) / W; const H = 194; const low = 150; const top = low - (low - (info ? 64 : 50)) * rise; const base = 172;
  const first = all[0].start; const last = s.eventDate;
  const span = Math.max(1, daysBetween(first, last));
  const fx = (d) => Math.min(1, Math.max(0, daysBetween(first, d) / span));
  const L = 16; const R = 26;
  const X = (f) => L + f * (W - L - R);

  // De weken als vakken: hoe meer uren, hoe steiler.
  const known = all.some((w) => w.min > 0); const most = Math.max(1, ...all.map((w) => w.min || 0));
  let acc = 0;
  const segs = all.map((w) => {
    const a = fx(w.start); const b = fx(addDays(w.start, 7)); const from = acc;
    acc += known ? Math.max(w.min || 0, most * 0.08) : b - a;
    return { w, a, b, from, to: acc };
  }).filter((x) => x.b > x.a);
  const total = acc || 1;
  const cum = (f) => { const g = segs.find((x) => f <= x.b) || segs[segs.length - 1]; return (g.from + (g.to - g.from) * Math.min(1, (f - g.a) / (g.b - g.a))) / total; };
  const Y = (f) => low - cum(f) * (low - top);
  const corners = [0, ...segs.map((x) => x.b)];
  const line = (fs) => fs.map((f, i) => `${i ? 'L' : 'M'}${X(f).toFixed(1)} ${Y(f).toFixed(1)}`).join('');
  const upTo = (f) => line([...corners.filter((c) => c < f), f]);
  const fNow = fx(t);
  const g = goalInfo(s);
  const sx = X(1); const sy = Y(1);

  // De bordjes en de finish openen ook je tochtkaart (voor wie niet tikt, staan je doelen eronder als knop).
  const tap = (el, map) => { if (map) { el.classList.add('tap'); el.addEventListener('click', () => openCourse(map)); } return el; };
  const mids = midGoals(s).filter((m) => m.date > first && m.date < last);
  const names = mids.map((m) => `${midShort(m.name)} ${kmText(m.km)} km`);
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: `mtn${pano ? ' pano' : big ? ' big' : ''}`, role: 'img', 'aria-label': `Je seizoen als hoogteprofiel naar ${g.toWhat}. Je bent op ${Math.round(fNow * 100)} procent.${names.length ? ` Onderweg: ${names.join(', ')}.` : ''}` });

  // Het getal in een vak: je uren, eerst op 5 minuten zoals in de lijst eronder. Past het, dan op een half uur, zodat
  // vijf minuten verschil geen heel uur lijkt. De kleur volgt altijd het getal.
  // Hele uren: nooit meer dan er in je drukste week past, anders staat er 4 bij een maximum van 3u30.
  const whole = (min) => Math.min(Math.round((Math.round(min / 5) * 5) / 60), Math.max(1, Math.floor(Math.round((Math.round(most / 5) * 5) / 30) / 2)));
  const half = (min) => Math.round((Math.round(min / 5) * 5) / 30) / 2;
  const cell = segs.length > 1 ? X(segs[1].b) - X(segs[1].a) : W; const all5 = segs.map((x) => half(x.w.min || 0));
  const fine = cell >= 15 && innerWidth > 350; const round = fine ? half : whole; // smaller: hele uren, anders loopt het getal over zijn vak
  // De kleur rekent altijd met halve uren: zo is hij op elk scherm gelijk.
  const heat = (min) => { const r = half(min) / (half(most) || 1); return !known ? 2 : r < 0.45 ? 1 : r < 0.65 ? 2 : r < 0.8 ? 3 : r < 0.92 ? 4 : 5; };
  const hrsOf = (w) => round(w.min || 0); const word = (n) => String(n).replace('.', ',');
  // Raken de cijfers elkaar, dan om de week een getal, met de drukste week er altijd bij.
  const need = (big || pano ? 0.72 : 1) * (fine ? (all5.some((n) => n >= 10 && n % 1) ? 27 : all5.some((n) => n % 1) ? 19.5 : 13) : segs.some((x) => hrsOf(x.w) > 9) ? 13 : 8); // big: groot getekend, dus dan mag het cijfer kleiner
  const slim = segs.length > 1 && cell < need; const peak = Math.max(0, all5.indexOf(Math.max(...all5)));
  // Deze week krijgt zijn getal ook, ook als de drukste week ernaast staat: dan valt dat getal weg.
  const cur = segs.findIndex(({ w }) => w.start <= t && t < addDays(w.start, 7));
  const odd = (i) => (i - peak) % 2; const near = cur >= 0 && Math.abs(cur - peak) === 1;
  const skip = (i) => slim && (near ? (i - cur) % 2 : cur >= 0 && odd(cur) ? i !== cur && (odd(i) || Math.abs(i - cur) === 1) : odd(i));
  const cells = []; // per week zijn vak en zijn getal
  for (const [i, { w, a, b }] of segs.entries()) {
    const x0 = X(a); const x1 = X(b); const n = w.mid ? 'm' : heat(w.min || 0); const hrs = hrsOf(w); // m: een week met een tussendoel is zwart, net als zijn bordje
    const bar = svgEl('path', { class: `mtn-w w${n}`, d: `M${x0} ${base}V${Y(a)}L${x1} ${Y(b)}V${base}Z` }); bar.style.setProperty('--i', (i / segs.length).toFixed(3));
    svg.append(bar); cells.push([bar]);
    // In het laatste vak staat de paal van de finish: een half uur erbij past daar alleen als het vak breed genoeg is.
    // Het aantal uren in het vak, zoals het stijgingspercentage op een klimprofiel.
    if (known && hrs && x1 - x0 >= (hrs > 9 ? 6.5 : i === segs.length - 1 ? 4.6 : 6.2) && !skip(i) && !(hrs % 1 && x1 - x0 < (i === segs.length - 1 && !big ? 15 : 10))) {
      cells[i].push(svgEl('text', { class: `mtn-hrs w${n}${hrs % 1 ? ' half' : ''}`, x: (x0 + x1) / 2, y: base - 6, 'text-anchor': 'middle' }, word(hrs))); svg.append(cells[i][1]);
    }
  }
  // De meetlat: om en om zwart en wit, een stuk per maand.
  const open = zoom ? segs.find(({ w }) => w.start <= (zoom === true ? t : zoom) && (zoom === true ? t : zoom) < addDays(w.start, 7)) : null;
  const lines = open ? [X(open.a), X(open.b)] : [];
  let from = first; let dark = true;
  while (from < last) {
    const [y, m] = from.split('-').map(Number);
    const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
    const a = X(fx(from)); const b = X(fx(next < last ? next : last));
    svg.append(svgEl('rect', { class: `mtn-rule${dark ? ' on' : ''}`, x: a, y: base, width: b - a, height: 4 }));
    // De lijnen naar je training van deze week gaan niet door de naam van een maand.
    let mx = (a + b) / 2; const near = lines.find((x) => Math.abs(x - mx) < 13);
    if (near != null) { const l = near - 13; const r = near + 13; const ok = (x) => x - 10 >= a && x + 10 <= b && lines.every((y) => Math.abs(y - x) >= 12.9); mx = ok(l) ? l : ok(r) ? r : null; }
    if (b - a > 20 && mx != null) svg.append(svgEl('text', { class: 'mtn-mon', x: mx, y: base + 16, 'text-anchor': 'middle' }, MONTHS[m - 1]));
    from = next; dark = !dark;
  }
  svg.append(svgEl('path', { class: 'mtn-ahead', d: line(corners) }), svgEl('path', { class: 'mtn-done', d: upTo(fNow) }));
  if (feest) svg.append(...onMountain(feest, { X, Y, busy: [fNow, ...mids.map((m) => fx(m.date))] }));

  // Start en finish: een zwart rondje op een paal.
  const post = (x, y) => svgEl('line', { class: 'mtn-post', x1: x, x2: x, y1: y, y2: base });
  const startY = Y(0) - 28;
  svg.append(post(L, startY), svgEl('circle', { class: 'mtn-pin', cx: L, cy: startY, r: 8 }), svgEl('path', { class: 'mtn-pin-i', d: `M${L - 2.6} ${startY - 4}l7 4l-7 4z` }));
  const fy = info ? sy : sy - 27; // met een bord erboven staat de vlag op de route zelf
  svg.append(post(sx, fy), svgEl('circle', { class: 'mtn-pin', cx: sx, cy: fy, r: 9 }));
  for (let i = 0; i < 9; i++) if (i % 2 === 0) svg.append(svgEl('rect', { class: 'mtn-pin-i', x: sx - 4.8 + (i % 3) * 3.2, y: fy - 4.8 + Math.floor(i / 3) * 3.2, width: 3.2, height: 3.2 }));

  // De finish: naam, hoogte en kilometers.
  // Een lange naam stopt liefst na een heel woord.
  const cut = (txt, n) => { if (txt.length <= n) return txt; const s = txt.slice(0, n - 1); const at = txt[n - 1] === ' ' ? n - 1 : s.lastIndexOf(' '); return `${s.slice(0, at > n / 2 ? at : n - 1).trimEnd()}…`; };
  // k: hoe groot de letters op de bordjes zijn ten opzichte van de berg. Op een tablet is de berg breed en blijven de bordjes klein.
  // Een telefoon op zijn kant: de berg is daar smaller getekend (app.css), dus reken met die breedte.
  const wide = innerWidth > 480 && innerWidth < 1000 && innerHeight < 500 ? 480 : innerWidth; const k = pano ? 14.5 / 11 / pz : big ? 0.62 : wide <= 350 ? 1.2 : wide < 600 ? 1 : wide < 1000 ? Math.max(0.62, 560 / wide) : wide < 1120 && names.length < 5 ? 1.15 : 1; const kh = Math.min(1.1, k);
  svg.style.setProperty('--k', k.toFixed(3)); const CH = 5.6 * k; // ruim genomen breedte per teken
  const sumName = cut(g.short || g.top, 20); const sumAlt = g.alt && !g.short ? ` ${g.alt.toLocaleString('nl-NL')} m` : '';
  const sumW = Math.max(sumName.length + sumAlt.length, 8) * 6.2;
  const sumBox = info ? { flag: true, x: sx - 11, y: fy - 11, w: 22, h: 22 } : { x: sx - 14 - sumW, y: fy - 11, w: sumW + 26, h: 32 };
  // info: je einddoel als geel bord op zijn paal bij de finish: hoeveel dagen nog, en daaronder wat en hoe ver.
  // Past het niet, dan wordt alleen de naam korter: de datum of de kilometers erachter blijven staan.
  const fit = (x, n) => { const at = x.length > n ? x.lastIndexOf(', ') : -1; return at < 0 ? cut(x, n) : `${cut(x.slice(0, at), Math.max(6, n - (x.length - at)))}${x.slice(at)}`.replace('…,', '…'); };
  const facts = info ? info.filter(Boolean).map((x) => fit(x, 22)) : [];
  const cardOf = (rows) => { const w = Math.max(...rows.map((x, i) => x.length * (i ? 5.2 : 5.7))) * k + 15 * kh; const h = (10 + rows.length * 14.5) * kh; return { rows, x: Math.min(sx - w / 2, W - 16 - w), y: fy - 13 - h, w, h }; };

  // Tussendoelen als zwarte bordjes met een lijn naar hun dag, met naam en kilometers.
  const list = mids.sort((a, b) => (a.date < b.date ? -1 : 1)).map((m) => {
    // Veel tussendoelen: liever een heel woord dan een halve naam. "Ronde van" en "Halve" vallen dan als eerste weg.
    const full = midShort(m.name); const most = pano ? 22 : names.length > 4 ? 11 : innerWidth >= 1000 ? 26 : 16;
    const whole = (x) => { const w = x.split(' '); let out = w[0]; for (const y of w.slice(1)) { if (`${out} ${y}`.length > most) break; out += ` ${y}`; } return out.replace(/ (de|het|van|der|of)$/, ''); };
    const bare = full.replace(/^(ronde|tour|halve|marathon|toertocht|klassieker)( (van|de|het|der|of))* (?=\S)/i, ''); const word = full.length <= most ? full : whole(cap1(bare));
    const name = names.length > 4 && !pano ? cut(word, most) : cut(full, most); const km = m.km ? `${kmText(m.km)} km` : ''; const f = fx(m.date);
    return { name, km, date: m.date, map: maps.find((x) => x.date === m.date && Number(x.km) === Number(m.km)), past: m.date < t, px: X(f), py: Y(f), w: Math.max(name.length, km.length) * CH + 12 * kh, h: (km ? 28 : 17) * kh };
  });
  // Veel tussendoelen: op Vandaag alleen een bordje voor de eerstvolgende twee, de rest is een stip. Op Plan staan ze allemaal.
  const calm = info && zoom && list.length > 4 ? list.filter((m) => !m.past).slice(0, 2) : null;
  const dots = calm ? list.filter((m) => !calm.includes(m)) : []; if (calm) list.splice(0, list.length, ...calm);
  const lost = (o) => o.signs.filter((m) => m.y == null).length;
  const setOut = (more, of = list) => placeSigns(of, { groundY: (x) => Y(Math.min(1, Math.max(0, (x - L) / (W - L - R)))), taken: [sumBox, { x: 0, y: startY - 9, w: L + 10, h: 18 }, ...more], width: W - 12, height: base - 14 }); // rechts op één lijn met het bord van je einddoel
  // Is het te vol, dan staat op de bordjes van je tussendoelen alleen de naam. De kilometers vind je bij je doelen.
  const plainList = list.map((m) => ({ ...m, km: '', w: m.name.length * CH + 12 * kh, h: 17 * kh }));
  const tightList = plainList.map((m) => ({ ...m, w: m.name.length * 5 * k + 7 * kh })); // en past dat nog niet, dan zitten ze krap om de naam
  const tries = info ? [list, plainList, tightList].map((of) => { const card = cardOf(facts); return { card, signs: setOut([card], of) }; }) : [list, plainList, tightList].map((of) => ({ card: null, signs: setOut([], of) }));
  const { card, signs } = tries.reduce((a, b) => (lost(b) < lost(a) ? b : a));
  const link = svgEl('path', { class: 'mtn-link' }); if (card) svg.append(svgEl('line', { class: 'mtn-post', x1: sx, x2: sx, y1: card.y + card.h, y2: fy - 9 }), link);
  for (const m of dots) svg.append(svgEl('circle', { class: `mtn-stop${m.past ? ' past' : ''}`, cx: m.px, cy: m.py, r: 3.4 }));
  // Een bordje onder de route komt over de paaltjes van de andere heen.
  for (const m of [...signs].sort((a, b) => (a.y > a.py) - (b.y > b.py))) {
    const c = m.past ? ' past' : '';
    if (m.y != null) {
      const at = segs.findIndex((x) => x.w.start <= m.date && m.date < addDays(x.w.start, 7));
      const sign = tap(svgEl('g', { class: `mtn-sign${c}` },
        svgEl('line', { x1: m.px, y1: m.y > m.py ? m.py : m.y + m.h, x2: m.px, y2: m.y > m.py ? m.y : base - 16 }), // stopt boven het aantal uren
        svgEl('rect', { x: m.x, y: m.y, width: m.w, height: m.h, rx: 3 }),
        svgEl('text', { x: m.x + m.w / 2, y: m.y + 12 * kh, 'text-anchor': 'middle' }, m.name),
        m.km ? svgEl('text', { class: 'mtn-km', x: m.x + m.w / 2, y: m.y + 23.5 * kh, 'text-anchor': 'middle' }, noAddress(m.km)) : null), m.map); svg.append(sign); cells[at]?.push(sign);
    }
    svg.append(svgEl('circle', { class: `mtn-stop${c}`, cx: m.px, cy: m.py, r: 3.4 }));
  }
  // Het vak van deze week: een rand eromheen, en twee lijnen naar de hoeken eronder. zoom mag ook een datum zijn.
  const on = zoom === true ? t : zoom;
  const now = on ? segs.find(({ w }) => w.start <= on && on < addDays(w.start, 7)) : null;
  if (now) {
    const a = X(now.a).toFixed(1); const b = X(now.b).toFixed(1); const end = base + 44; const neck = base + 21;
    svg.prepend(svgEl('path', { class: 'mtn-lens', d: `M${a} ${base + 4}V${neck}L0 ${end}H${W}L${b} ${neck}V${base + 4}Z` }),
      svgEl('path', { class: 'mtn-lens-l', d: `M${a} ${base + 4}V${neck}L0 ${end}M${b} ${base + 4}V${neck}L${W} ${end}` }));
    svg.append(svgEl('path', { class: 'mtn-now', d: `M${a} ${base}V${Y(now.a)}L${b} ${Y(now.b)}V${base}Z` }));
  }
  let up = 0;
  if (trim) { // geen lege ruimte boven de bordjes en de finish
    up = Math.max(0, Math.min(card ? card.y : fy - 9, ...signs.filter((m) => m.y != null).map((m) => m.y)) - 4);
    svg.setAttribute('viewBox', `0 ${up} ${W} ${(now ? base + 44 : H) - up}`);
  }
  const plate = svgEl('g');
  const write = (c) => plate.replaceChildren(svgEl('rect', { class: 'mtn-card', x: c.x, y: c.y, width: c.w, height: c.h, rx: 3 }),
    svgEl('rect', { class: 'mtn-card-in', x: c.x + 2, y: c.y + 2, width: c.w - 4, height: c.h - 4, rx: 1.8 }),
    ...c.rows.map((x, i) => svgEl('text', { class: i ? 'mtn-info' : 'mtn-info mtn-days', x: c.x + c.w / 2, y: c.y + (16.5 + i * 14.5) * kh, 'text-anchor': 'middle' }, noAddress(x))));
  if (card) write(card);
  const at = (f) => `translate(${X(f).toFixed(1)} ${Y(f).toFixed(1)})`;
  svg.append(
    ...(card ? [plate] : []),
    card ? '' : svgEl('text', { class: 'mtn-label', x: sx - 14, y: fy, 'text-anchor': 'end' }, sumName, sumAlt ? svgEl('tspan', {}, sumAlt) : null),
    card ? '' : svgEl('text', { class: 'mtn-label km', x: sx - 14, y: fy + 14, 'text-anchor': 'end' }, `${kmText(g.km)} km`),
    tap(svgEl('rect', { class: 'mtn-hit', x: sumBox.x, y: fy - 11, width: W - sumBox.x, height: 44 }), maps.find((x) => x.date === s.eventDate)),
    // Jij: een rood ruitje op de route.
    svgEl('path', { class: 'mtn-me', d: 'M0 -8L8 0L0 8L-8 0Z', transform: at(fNow) }));
  const topM = g.alt || g.hm;
  const valley = Math.min(VALLEY_M, Math.round(topM * 0.38));
  const alt = Math.round(valley + cum(fNow) * (topM - valley));
  // Zet jou op een ander punt van de route (de voorpagina laat je erlangs slepen).
  const place = (f) => {
    svg.querySelector('.mtn-done').setAttribute('d', upTo(f));
    svg.querySelector('.mtn-me').setAttribute('transform', at(f));
  };
  // Van een plek op het scherm naar een punt op de route.
  const fracAt = (clientX) => { const r = svg.getBoundingClientRect(); return Math.min(1, Math.max(0, ((clientX - r.left) / r.width * W - L) / (W - L - R))); };
  // Ga met je vinger of muis over de berg: het gele bord vertelt over die week en de lijn wijst hem aan. -1: terug naar je einddoel.
  const spot = svgEl('circle', { class: 'mtn-stop mtn-spot', r: 3.4 }); let shown = -1;
  const read = (i) => {
    if (i === shown) return; shown = i; const s = segs[i];
    svg.classList.toggle('reading', !!s); for (const [k, c] of cells.entries()) for (const el of c) el.classList.toggle('at', k === i);
    if (!s) { write(card); link.setAttribute('d', ''); spot.remove(); return; }
    const c = cardOf(tell(s.w).filter(Boolean).map((x) => fit(x, 24))); write(c);
    const goal = signs.find((m) => cells[i].length > 1 && m.date >= s.w.start && m.date < addDays(s.w.start, 7)); const f = goal ? fx(goal.date) : (s.a + s.b) / 2; const x = X(f); const y = Y(f);
    link.setAttribute('d', x < c.x - 4 ? `M${c.x} ${c.y + 10}H${x}V${y}` : `M${x} ${c.y + c.h}V${y}`);
    spot.setAttribute('cx', x); spot.setAttribute('cy', y); plate.before(spot);
  };
  const weekAt = (x) => { const f = fracAt(x); const i = segs.findIndex((s) => f < s.b); return i < 0 ? segs.length - 1 : i; };
  const frame = svgEl('path', { class: 'mtn-pick' }); let chosen = -1;
  // Dezelfde twee lijnen als op Vandaag: van de gekozen week naar de hoeken van de lijst eronder.
  const lens = svgEl('path', { class: 'mtn-lens' }); const rays = svgEl('path', { class: 'mtn-lens-l' });
  const fan = (q) => { const a = X(q.a).toFixed(1); const b = X(q.b).toFixed(1); const end = base + 44; const neck = base + 21; const ex = pano ? 20 : 0; const left = `M${a} ${base + 4}V${neck}L${-ex} ${end}`; lens.setAttribute('d', `${left}H${W + ex}L${b} ${neck}V${base + 4}Z`); rays.setAttribute('d', `${left}M${b} ${base + 4}V${neck}L${W + ex} ${end}`); };
  let wheel = null; const choose = (i) => { if (i < 0 || i === chosen) return; if (wheel) { wheel.value = i; wheel.setAttribute('aria-valuetext', pick.say(segs[i].w)); } /* de schuif voor het toetsenbord loopt mee met je vinger */ const quiet = chosen < 0; chosen = i; frame.setAttribute('d', cells[i][0].getAttribute('d')); fan(segs[i]); if (!quiet) pick.on(segs[i].w); };
  if (pick) { svg.prepend(lens, rays); const box = svg.getAttribute('viewBox').split(' ').map(Number); svg.setAttribute('viewBox', `${box[0]} ${box[1]} ${box[2]} ${base + 44 - box[1]}`); svg.querySelector('.mtn-done').before(frame); choose(Math.max(0, segs.findIndex((x) => x.w.start === pick.at))); }
  const slide = pick ? follow(svg, { read: choose, count: segs.length, name: 'Kies een week in je berg', say: (i) => pick.say(segs[i].w), index: weekAt, now: chosen, hover: false }) : tell && card ? follow(svg, { read, count: segs.length, say: (i) => tell(segs[i].w).filter(Boolean).join(', '), index: (x) => { const f = fracAt(x); const i = segs.findIndex((s) => f < s.b); return i < 0 ? segs.length - 1 : i; }, now: Math.max(0, cur) }) : null;
  if (pick) wheel = slide;
  if (pick) svg.addEventListener('click', (e) => { if (!e.target.closest('.tap')) choose(weekAt(e.clientX)); });
  // hours: staan er uren in de vakken? Bij heel veel weken of een andere trainingsapp niet.
  return { svg, slide, alt, heat, frac: fNow, place, fracAt, zoomed: !!now, card: card && { x: card.x, y: card.y - up, w: card.w, h: card.h, W }, hours: !!svg.querySelector('.mtn-hrs'), round: half };
}
