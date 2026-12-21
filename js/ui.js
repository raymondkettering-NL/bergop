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

// Lijngrafiek. series: [{ name, color, values: [getal|null] }]
export function lineChart(series, { labels = [], height = 150, zeroLine = false } = {}) {
  const W = 340;
  const H = height;
  const pl = 30; const pr = 6; const pt = 8; const pb = 18;
  const n = Math.max(...series.map((x) => x.values.length));
  const vals = series.flatMap((x) => x.values).filter((v) => v != null);
  if (!vals.length || n < 2) return h('p', { class: 'muted' }, 'Nog te weinig data.');
  let lo = Math.min(...vals); let hi = Math.max(...vals);
  if (zeroLine) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  if (hi - lo < 1) { hi += 1; lo -= 1; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const x = (i) => pl + (i * (W - pl - pr)) / (n - 1);
  const y = (v) => pt + ((hi - v) * (H - pt - pb)) / (hi - lo);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img' });
  for (let k = 0; k <= 3; k++) {
    const v = lo + ((hi - lo) * k) / 3;
    svg.append(s('line', { x1: pl, x2: W - pr, y1: y(v), y2: y(v), class: 'grid' }));
    svg.append(s('text', { x: pl - 4, y: y(v) + 3, class: 'axis', 'text-anchor': 'end' }, String(Math.round(v))));
  }
  if (zeroLine) svg.append(s('line', { x1: pl, x2: W - pr, y1: y(0), y2: y(0), class: 'zero' }));
  const step = Math.ceil(labels.length / 4);
  labels.forEach((l, i) => {
    if (l && i % step === 0) svg.append(s('text', { x: x(i), y: H - 4, class: 'axis', 'text-anchor': 'middle' }, l));
  });
  for (const ser of series) {
    let d = '';
    ser.values.forEach((v, i) => {
      if (v == null) return;
      d += `${d && ser.values[i - 1] != null ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    });
    svg.append(s('path', { d, fill: 'none', stroke: ser.color, 'stroke-width': ser.width || 2, 'stroke-linejoin': 'round' }));
  }
  const legend = h('div', { class: 'legend' }, series.map((ser) => h('span', {}, h('i', { style: `background:${ser.color}` }), ser.name)));
  return h('div', {}, svg, legend);
}

// Staafgrafiek gepland tegenover gedaan. items: [{ label, plan, done }]
export function barChart(items, { height = 150, unit = '' } = {}) {
  const W = 340; const H = height; const pl = 30; const pr = 6; const pt = 8; const pb = 18;
  const hi = Math.max(1, ...items.flatMap((i) => [i.plan || 0, i.done || 0])) * 1.1;
  const bw = (W - pl - pr) / items.length;
  const y = (v) => pt + ((hi - v) * (H - pt - pb)) / hi;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img' });
  for (let k = 0; k <= 3; k++) {
    const v = (hi * k) / 3;
    svg.append(s('line', { x1: pl, x2: W - pr, y1: y(v), y2: y(v), class: 'grid' }));
    svg.append(s('text', { x: pl - 4, y: y(v) + 3, class: 'axis', 'text-anchor': 'end' }, `${Math.round(v)}${unit}`));
  }
  items.forEach((it, i) => {
    const x0 = pl + i * bw;
    svg.append(s('rect', { x: x0 + bw * 0.12, y: y(it.plan || 0), width: bw * 0.36, height: Math.max(0, H - pb - y(it.plan || 0)), class: 'bar-plan', rx: 2 }));
    svg.append(s('rect', { x: x0 + bw * 0.52, y: y(it.done || 0), width: bw * 0.36, height: Math.max(0, H - pb - y(it.done || 0)), class: 'bar-done', rx: 2 }));
    if (i % Math.ceil(items.length / 6) === 0) svg.append(s('text', { x: x0 + bw / 2, y: H - 4, class: 'axis', 'text-anchor': 'middle' }, it.label));
  });
  const legend = h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'bar-plan-i' }), 'gepland'), h('span', {}, h('i', { class: 'bar-done-i' }), 'gedaan'));
  return h('div', {}, svg, legend);
}

export function hash(str) {
  let x = 5381;
  for (let i = 0; i < str.length; i++) x = ((x << 5) + x + str.charCodeAt(i)) >>> 0;
  return x.toString(36);
}
