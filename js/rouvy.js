// Ruilen voor een workout uit ROUVY. De lijst met ritten staat niet in deze code: hij staat achter de
// inlogpoort (worker/poort-worker.js, /ritten) en komt alleen binnen bij wie is ingelogd.
// Van een rit kennen we naam, soort, duur en soms de belasting (TSS), niet de blokken.

import { gatePost, saysBlocked } from './gate.js';

// Welke soort rit past bij een training van Bergop. Testen, oefenritten en de lange rit ruil je niet.
const SORT = { hiit: 'kort', vo2: 'kort', tempo: 'sweetspot', sweetspot: 'sweetspot', threshold: 'drempel', climb: 'klimmen', z2: 'rustig', recovery: 'rustig' };
const NEAR = { heuvels: 'drempel', drempel: 'heuvels', klimmen: 'sweetspot' }; // ook goed, als er te weinig past
export const sortOf = (spec) => (spec.fn === 'threshold' && spec.form === 'heuvel' ? 'heuvels' : SORT[spec.fn] || null);

const SORTS = new Set([...Object.values(SORT), 'heuvels']);
const whole = (v, lo, hi) => { const n = Math.round(Number(v)); return n >= lo && n <= hi ? n : null; };
// Alleen wat klopt: een typefout in de lijst mag de rest niet tegenhouden.
export function cleanList(raw) {
  return (Array.isArray(raw) ? raw : []).map((x) => ({
    name: String(x?.naam ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 60), sort: x?.soort,
    min: whole(x?.min, 10, 240), tss: whole(x?.tss, 5, 300), id: whole(x?.id, 1, 1e10),
  })).filter((x) => x.name && x.min && SORTS.has(x.sort));
}

// De ritten die het meest lijken op je training: zelfde soort, ongeveer even lang en even zwaar.
export function fits(list, { sort, min, load }, max = 5) {
  const room = Math.max(10, min * 0.25);
  return list.filter((x) => (x.sort === sort || x.sort === NEAR[sort]) && Math.abs(x.min - min) <= room
    && (!x.tss || (x.tss >= load * 0.6 && x.tss <= load * (sort === 'rustig' ? 1.25 : 1.4))))
    .map((x) => [Math.abs(x.min - min) / min + (x.tss ? Math.abs(x.tss - load) / load / 2 : 0.1) + (x.sort === sort ? 0 : 0.3), x])
    .sort((a, b) => a[0] - b[0]).slice(0, max).map(([, x]) => x);
}

let memo = null;
// Geeft { list } of { error }: 'blocked', 'leeg' (nog geen lijst neergezet) of 'down'.
export async function rouvyList(token, opts) {
  if (memo?.token === token) return { list: memo.list };
  try {
    const res = await gatePost('/ritten', { token }, opts);
    if (await saysBlocked(res.clone())) return { error: 'blocked' };
    if (res.status === 404) return { error: 'leeg' };
    if (!res.ok) return { error: 'down' };
    const list = cleanList((await res.json()).ritten);
    if (!list.length) return { error: 'leeg' };
    memo = { token, list };
    return { list };
  } catch { return { error: 'down' }; }
}
