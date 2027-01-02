// Kleine hulpjes voor de interface. Data uit intervals.icu gaat altijd als tekst
// de pagina in (textContent), nooit als HTML.

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  setAttrs(el, attrs);
  append(el, kids);
  return el;
}

const SVGNS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
  append(el, kids);
  return el;
}

function setAttrs(el, attrs) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (typeof v === 'boolean' || k === 'value') el[k] = v;
    else el.setAttribute(k, v);
  }
}

function append(el, kids) {
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
}

export const num = (x, dec = 0) => (x == null || Number.isNaN(x) ? '–' : x.toFixed(dec).replace('.', ','));

// Ronde streepjes voor een as: stappen van 1, 2 of 5 (keer tien), hooguit vijf stuks.
export function niceTicks(lo, hi, minStep = 1) {
  const raw = Math.max((hi - lo) / 4, minStep * 0.999);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((k) => k * mag).find((x) => x >= raw * 0.999);
  const at = (k) => Math.round(k * step * 1000) / 1000;
  const from = Math.floor(lo / step + 1e-9); let to = Math.ceil(hi / step - 1e-9);
  if (to <= from) to = from + 1;
  return Array.from({ length: to - from + 1 }, (_, i) => at(from + i));
}

// Lijngrafiek. series: [{ name, color, values: [getal|null] }], labels: een datum per punt.
// name: waar de grafiek over gaat, voor wie hem laat voorlezen.
export function lineChart(series, { labels = [], height = 160, zeroLine = false, dec = 0, name = '', now = false } = {}) {
  const W = 340;
  const H = height;
  const pl = 34; const pr = 6; const pt = 8; const pb = 22;
  const n = Math.max(...series.map((x) => x.values.length));
  const vals = series.flatMap((x) => x.values).filter((v) => v != null);
  if (!vals.length || n < 2) return h('p', { class: 'muted' }, 'Nog te weinig data.');
  let lo = Math.min(...vals); let hi = Math.max(...vals);
  if (zeroLine) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  if (hi - lo < 1) { const mid = (hi + lo) / 2; lo = mid - 0.5; hi = mid + 0.5; }
  const ticks = niceTicks(lo, hi, dec ? 0.5 : 1);
  lo = ticks[0]; hi = ticks[ticks.length - 1];
  const x = (i) => pl + (i * (W - pl - pr)) / (n - 1);
  const y = (v) => pt + ((hi - v) * (H - pt - pb)) / (hi - lo);
  // Voorgelezen: de laatste stand van elke lijn, en waar hij vandaan komt.
  const said = series.map((ser) => {
    const known = ser.values.map((v, i) => [v, i]).filter(([v]) => v != null);
    if (!known.length) return null;
    const [a, ai] = known[0]; const [b] = known[known.length - 1];
    const way = Number(num(b, dec).replace(',', '.')) - Number(num(a, dec).replace(',', '.'));
    return `${ser.name} ${ser.word ? `${ser.word}, ` : ''}${num(b, dec)}, ${known.length < 2 || !way ? 'gelijk gebleven' : `${way > 0 ? 'gestegen' : 'gedaald'} van ${num(a, dec)}${labels[ai] ? ` op ${labels[ai]}` : ''}`}`;
  }).filter(Boolean).join('; ');
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${name ? `${name}: ` : ''}${said}.` });
  for (const v of ticks) {
    svg.append(s('line', { x1: pl, x2: W - pr, y1: y(v), y2: y(v), class: zeroLine && v === 0 ? 'zero' : 'grid' }));
    svg.append(s('text', { x: pl - 5, y: y(v) + 4, class: 'axis', 'text-anchor': 'end' }, num(v, dec)));
  }
  // Vier vaste datums: begin, twee ertussen, en vandaag.
  if (labels.length) [0, 1, 2, 3].forEach((k) => {
    const i = Math.round((k * (n - 1)) / 3);
    svg.append(s('text', { x: x(i), y: H - 5, class: 'axis', 'text-anchor': k === 0 ? 'start' : k === 3 ? 'end' : 'middle' }, labels[i] || ''));
  });
  for (const ser of series) {
    let d = '';
    ser.values.forEach((v, i) => {
      if (v == null) return;
      d += `${d && ser.values[i - 1] != null ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    });
    svg.append(s('path', { d, fill: 'none', stroke: ser.color, 'stroke-width': ser.width || 2, 'stroke-linejoin': 'round' }));
  }
  const legend = h('div', { class: 'legend' }, series.map((ser) => h('span', {}, h('i', { style: `background:${ser.color}` }), ser.name, now ? [' ', h('b', {}, ser.word || num([...ser.values].reverse().find((v) => v != null), dec))] : null)));
  return h('div', {}, svg, legend);
}

// Staafgrafiek gepland tegenover gedaan. items: [{ label, plan, done }]
// Uren per week: gepland als lichte balk, gedaan ervoor, en de weken die nog komen. Erboven staat de gekozen week in cijfers:
// tik of sleep over de grafiek, of gebruik de pijltjes. items: { label, name, plan, done, ahead } in uren.
export function weekChart(items, now, say) {
  const W = 340; const H = 168; const pl = 28; const pr = 2; const pt = 8; const pb = 22; const n = items.length;
  const ticks = niceTicks(0, Math.max(1, ...items.flatMap((i) => [i.plan || 0, i.done || 0]))); const hi = ticks[ticks.length - 1];
  const bw = (W - pl - pr) / n; const y = (v) => pt + ((hi - v) * (H - pt - pb)) / hi; const wide = Math.min(20, bw * 0.72); const thin = wide * 0.56;
  const mid = (i) => pl + (i + 0.5) * bw;
  const bar = (i, v, w, cls) => { const top = y(v); const r = Math.min(3, w / 2, H - pb - top); const x = mid(i) - w / 2;
    return s('path', { class: cls, d: `M${x} ${H - pb}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + w - r}Q${x + w} ${top} ${x + w} ${top + r}V${H - pb}Z` }); };
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', 'aria-hidden': 'true' });
  const mark = s('rect', { class: 'uw-pick', y: 0, width: bw, height: H, rx: 6 }); svg.append(mark);
  for (const v of ticks) svg.append(s('line', { x1: pl, x2: W - pr, y1: y(v), y2: y(v), class: 'grid' }), s('text', { x: pl - 6, y: y(v) + 4, class: 'axis', 'text-anchor': 'end' }, `${v}u`));
  items.forEach((it, i) => {
    if (it.plan > 0) svg.append(bar(i, it.plan, wide, `bar-plan${it.ahead ? ' ahead' : ''}`));
    if (it.done > 0) svg.append(bar(i, it.done, it.plan > 0 ? thin : wide, 'bar-done'));
    if (i === now || (Math.abs(i - now) % 2 === 0 && n > 7) || n <= 7) svg.append(s('text', { x: mid(i), y: H - 5, class: `axis${i === now ? ' is-now' : ''}`, 'text-anchor': 'middle' }, it.label));
  });
  const big = h('b', {}); const rest = h('span', {}); const name = h('p', { class: 'uw-name' });
  const box = h('div', { class: 'uw-box', role: 'slider', tabindex: '0', 'aria-label': 'Uren per week, kies een week', 'aria-valuemin': '1', 'aria-valuemax': String(n) }, svg);
  let at = -1;
  const pick = (i) => {
    const k = Math.min(n - 1, Math.max(0, i)); if (k === at) return; at = k; const it = items[k];
    const [a, b] = it.left != null && k === now && it.done ? [say(it.done), `${it.extra ? ' extra' : ''} gedaan${it.left ? `, nog ${say(it.left)} te gaan` : ''}`] : k === now && !it.done && it.left > 0 ? [`Nog ${say(it.left)}`, ' te gaan'] : it.ahead || (k === now && !it.done && it.plan > 0) ? [say(it.plan), ' gepland'] : [say(it.done), it.plan > 0 ? ` van ${say(it.plan)}` : ' gedaan'];
    big.textContent = a; big.className = it.done > 0 && b !== ' gepland' ? 'good' : ''; rest.textContent = b; name.textContent = it.name; mark.setAttribute('x', pl + k * bw);
    box.setAttribute('aria-valuenow', String(k + 1)); box.setAttribute('aria-valuetext', `${it.name}: ${a}${b}`);
  };
  const from = (e) => { const r = svg.getBoundingClientRect(); pick(Math.floor((((e.clientX - r.left) / r.width) * W - pl) / bw)); };
  box.addEventListener('pointerdown', from);
  box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) from(e); });
  box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') pick(now); });
  box.addEventListener('keydown', (e) => { const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: n - 1 }[e.key]; if (to == null) return; e.preventDefault(); pick(to); });
  pick(now);
  const has = (k) => items.some((it) => it[k] > 0);
  return h('div', { class: 'uw' }, h('div', { class: 'uw-now' }, h('p', { class: 'uw-n' }, big, rest), name), box,
    has('plan') ? h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'bar-plan-i' }), 'gepland'), h('span', {}, h('i', { class: 'bar-done-i' }), 'gedaan'), items.some((x) => x.ahead) ? h('span', {}, h('i', { class: 'bar-ahead-i' }), 'komt nog') : null) : null);
}
export function barChart(items, { height = 160, unit = '', planned = true, name = '', goal = null } = {}) {
  const W = 340; const H = height; const pl = unit.length > 1 ? 46 : 34; const pr = 6; const pt = 8; const pb = 22;
  const ticks = niceTicks(0, Math.max(1, goal || 0, ...items.flatMap((i) => [i.plan || 0, i.done || 0])));
  const hi = ticks[ticks.length - 1];
  const bw = (W - pl - pr) / items.length;
  const y = (v) => pt + ((hi - v) * (H - pt - pb)) / hi;
  const say = (v) => `${num(v || 0, 1)}${unit === 'u' ? ' uur' : unit}`;
  const last = items[items.length - 1]; const before = items[items.length - 2];
  const said = `deze week ${say(last.done)}${planned ? ` van ${say(last.plan)} gepland` : ''}${before ? `, de week ervoor ${say(before.done)}${planned ? ` van ${say(before.plan)}` : ''}` : ''}`;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${name ? `${name}: ` : ''}${said}.` });
  for (const v of ticks) {
    svg.append(s('line', { x1: pl, x2: W - pr, y1: y(v), y2: y(v), class: 'grid' }));
    svg.append(s('text', { x: pl - 5, y: y(v) + 4, class: 'axis', 'text-anchor': 'end' }, `${v}${unit}`));
  }
  items.forEach((it, i) => {
    const x0 = pl + i * bw;
    if (planned) svg.append(s('rect', { x: x0 + bw * 0.12, y: y(it.plan || 0), width: bw * 0.36, height: Math.max(0, H - pb - y(it.plan || 0)), class: 'bar-plan', rx: 3 }));
    svg.append(s('rect', { x: x0 + bw * (planned ? 0.52 : 0.2), y: y(it.done || 0), width: bw * (planned ? 0.36 : 0.6), height: Math.max(0, H - pb - y(it.done || 0)), class: 'bar-done', rx: 3 }));
    if ((items.length - 1 - i) % Math.ceil(items.length / 6) === 0) svg.append(s('text', { x: x0 + bw / 2, y: H - 5, class: 'axis', 'text-anchor': 'middle' }, it.label));
  });
  if (goal) svg.append(s('line', { x1: pl, x2: W - pr, y1: y(goal), y2: y(goal), class: 'bar-goal' }));
  const legend = h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'bar-plan-i' }), 'gepland'), h('span', {}, h('i', { class: 'bar-done-i' }), 'gedaan'));
  return h('div', {}, svg, planned ? legend : null);
}

// ---------------------------------------------------------------- zones en vermogensprofiel

export const ZONES = [
  { id: 1, name: 'Heel rustig', max: 55 },
  { id: 2, name: 'Rustig', max: 75 },
  { id: 3, name: 'Vlot', max: 87 },
  { id: 4, name: 'Stevig', max: 94 },
  { id: 5, name: 'Zwaar', max: 105 },
  { id: 6, name: 'Heel zwaar', max: 120 },
  { id: 7, name: 'Voluit', max: Infinity },
];

export const zoneOf = (p) => ZONES.find((z) => p <= z.max);

// Dezelfde zone als het woord dat bij de stap staat: een versnelling bij het lopen is vlot, geen sprint, en een stevig blok is stevig.
export function stepZone(st, run = false) {
  const p = st.from != null ? (st.from + st.to) / 2 : st.p; const z = zoneOf(p); const as = (id) => ZONES.find((x) => x.id === id);
  if (run) return st.m < 0.7 && p > 95 ? as(3) : p > 88 && p <= 100 ? as(5) : z;
  return st.title === 'Sweet spot' && z.id === 3 && p >= 80 ? as(4) : z;
}

function flat(blocks) {
  const out = [];
  for (const b of blocks || []) for (let i = 0; i < (b.n || 1); i++) out.push(...b.steps.map((x) => ({ ...x, title: b.title })));
  return out;
}

// Vermogensprofiel van een workout: elke stap een blok in de kleur van zijn zone.
// mini = klein, zonder assen (voor in een lijst).
let ramps = 0; // elk oplopend blok heeft een eigen naam nodig
export function profileChart(blocks, { mini = false, ftp = null, run = false, tall = 120, snug = false } = {}) { // tall: hoogte van de tekening; lager tekenen in plaats van platdrukken
  const steps = flat(blocks);
  const total = steps.reduce((t, x) => t + x.m, 0);
  if (!total) return null;
  const W = mini ? 120 : 340;
  const H = mini ? 30 : tall;
  // Het woord bij de FTP-lijn komt aan de kant waar de blokken het laagst zijn. Zijn er aan beide kanten pieken, dan krijgt het een eigen regel erboven.
  const peak = (from, to) => { let at = 0; let m = 0; for (const q of steps) { if (at < to && at + q.m > from) m = Math.max(m, q.p ?? Math.max(q.from, q.to)); at += q.m; } return m; };
  const ends = [peak(0, total * 0.25), peak(total * 0.75, total)]; const over = !mini && !snug && (run || ftp) && Math.min(...ends) > 100;
  const pl = mini ? 0 : 4; const pr = mini ? 0 : 4; const pt = mini ? 2 : snug ? 7 : over ? 20 : 14; const pb = mini ? 0 : snug ? 19 : 16; // snug: in een kadertje, zonder lege ruimte erboven
  const maxP = Math.max(112, ...steps.map((x) => (x.from != null ? Math.max(x.from, x.to) : x.p))) + 5;
  const x = (m) => pl + (m * (W - pl - pr)) / total;
  const y = (p) => pt + ((maxP - p) * (H - pt - pb)) / maxP;
  const base = H - pb;
  const gap = mini ? 0.6 : 1.8;
  const round = (w, high) => Math.min(mini ? 1.4 : 5, w / 2.4, high / 2); // zachte hoeken, ook bij smalle blokjes
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: `profile${mini ? ' mini' : ''}`, role: 'img', 'aria-label': run ? 'Hartslagprofiel' : 'Vermogensprofiel', preserveAspectRatio: 'none' });
  if (!mini) {
    const line = run || ftp; // zonder FTP zegt die lijn je niets
    for (const p of line ? [50, 100] : [50]) {
      svg.append(s('line', { x1: pl, x2: W - pr, y1: y(p), y2: y(p), class: p === 100 ? 'ftp' : 'guide' }));
    }
    const left = ends[0] < ends[1];
    if (line) svg.append(s('text', { x: left ? pl : W - pr, y: over ? 14 : y(100) - 3, class: 'ftp-l', 'text-anchor': left ? 'start' : 'end' }, run ? 'Drempel' : `FTP ${ftp} W`));
  }
  let t = 0; let spikeEnd = -9; const spikes = []; // in het klein: korte pieken krijgen een zichtbare breedte en liggen bovenop
  for (const [i, st] of steps.entries()) {
    const x0 = x(t) + gap / 2; const spike = mini && st.from == null && st.p > 100 && x(st.m) - gap < 2.6;
    const room = spike ? Math.max(1.8, Math.min(2.6, x(st.m + (steps[i + 1]?.m || 0)) * 0.55)) : 0; // nooit breder dan ruim de helft van blok en rust samen, dan blijven het losse pieken
    const x1 = Math.max(x0 + (spike ? room : !mini && st.p > 100 ? 1.4 : 0.5), x(t + st.m) - gap / 2); // ook groot blijft een korte piek breed genoeg om zijn kleur te zien
    if (st.from != null) {
      // Een oplopend blok bestaat uit reepjes; samen krijgen ze één vorm met zachte hoeken.
      const ya = y(st.from); const yb = y(st.to); const c = round(x1 - x0, base - Math.max(ya, yb)); const d = c * (yb - ya) / (x1 - x0); const id = `ramp${++ramps}`;
      svg.append(s('clipPath', { id }, s('path', { d: `M${x0},${ya + c}Q${x0},${ya} ${x0 + c},${ya + d}L${x1 - c},${yb - d}Q${x1},${yb} ${x1},${yb + c}L${x1},${base - c}Q${x1},${base} ${x1 - c},${base}L${x0 + c},${base}Q${x0},${base} ${x0},${base - c}Z` })));
      const group = s('g', { 'clip-path': `url(#${id})` }); svg.append(group);
      const k = Math.max(2, Math.min(16, Math.round(st.m)));
      for (let i = 0; i < k; i++) {
        const a = st.from + ((st.to - st.from) * i) / k;
        const b = st.from + ((st.to - st.from) * (i + 1)) / k;
        const xa = x0 + ((x1 - x0) * i) / k;
        const xb = x0 + ((x1 - x0) * (i + 1)) / k + (i < k - 1 ? 0.8 : 0);
        group.append(s('path', { d: `M${xa},${base}L${xa},${y(a)}L${xb},${y(b)}L${xb},${base}Z`, class: `z z${zoneOf((a + b) / 2).id}` }));
      }
    } else {
      const top = y(st.p);
      const bar = s('rect', { x: x0, y: top, width: x1 - x0, height: base - top, rx: round(x1 - x0, base - top), class: `z z${stepZone(st, run).id}` }); if (!spike) svg.append(bar); else if (x0 > spikeEnd + 1.1) { spikes.push(bar); spikeEnd = x1; } // te dicht op elkaar vloeien ze samen tot roze: dan liever een paar minder, wel rood
    }
    t += st.m;
  }
  svg.append(...spikes);
  if (!mini) {
    const every = total > 180 ? 60 : total > 75 ? 30 : 15;
    // Een tijdlijn met begin, streepjes en eind, zodat je de tijden niet leest als de duur van een blok.
    const at = (m) => (m < 60 ? String(m) : `${Math.floor(m / 60)}u${m % 60 ? String(m % 60).padStart(2, '0') : ''}`);
    const mark = (m, anchor, text) => svg.append(s('line', { x1: x(m), x2: x(m), y1: base, y2: base + 4, class: 'axis-t' }), s('text', { x: x(m), y: H - (snug ? 5 : 3), class: 'axis', 'text-anchor': anchor }, text));
    mark(0, 'start', '0');
    for (let m = every; m < total - every / 2; m += every) if (((total - m) * (W - pl - pr)) / total >= 46) mark(m, 'middle', at(m));
    mark(total, 'end', total < 60 ? `${Math.round(total)} min` : at(Math.round(total)));
  }
  return svg;
}

// Hoeveel minuten per zone, voor de verdeling onder het profiel.
export function zoneSplit(blocks, run = false) {
  const mins = {};
  for (const st of flat(blocks)) {
    const z = stepZone(st, run).id;
    mins[z] = (mins[z] || 0) + st.m;
  }
  return mins;
}

export function hash(str) {
  let x = 5381;
  for (let i = 0; i < str.length; i++) x = ((x << 5) + x + str.charCodeAt(i)) >>> 0;
  return x.toString(36);
}
