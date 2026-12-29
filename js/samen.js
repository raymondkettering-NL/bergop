// Twee apparaten, één plan. Wijzigde je op allebei iets, dan voegt dit de wijzigingen samen.
// base: wat dit apparaat het laatst in je account zag. Alleen wat daarvan afwijkt, is een wijziging.

const plain = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : plain(x) ? Object.fromEntries(Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => [k, sorted(x[k])])) : x);
export const same = (a, b) => a === b || JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

// Deze velden horen bij elkaar: de naam van het ene doel met de datum van het andere zou onzin zijn.
const GROUPS = [/^(event|summit)|^planStart$|^grow$/, /^(gymDays|gymPicked|gymMode|matDays)$/];
const groupOf = (k) => GROUPS.findIndex((g) => g.test(k));
// Hier telt elk onderdeel apart: per instelling, per vinkje, per dag. Dieper niet: een dag blijft één geheel.
const DEEP = 0;

function pick(base, mine, theirs, mineLast, depth, name) {
  if (same(mine, theirs) || same(theirs, base)) return mine;
  if (same(mine, base)) return theirs;
  if (name === 'log') return logs(base, mine, theirs);
  if (name === 'mids' && [mine, theirs].every(Array.isArray)) return goals(base, mine, theirs, mineLast);
  if ((depth <= DEEP || name === 'avail') && plain(mine) && plain(theirs)) return each(plain(base) ? base : {}, mine, theirs, mineLast, depth + 1, name);
  return mineLast ? mine : theirs;
}

function each(base, mine, theirs, mineLast, depth, name) {
  const keys = [...new Set([...Object.keys(mine), ...Object.keys(theirs)])]; const out = {}; const from = {};
  if (name === 'settings') GROUPS.forEach((g, i) => {
    const mv = keys.filter((k) => g.test(k)); const moved = (x) => mv.some((k) => !same(x[k], base[k]));
    from[i] = !moved(theirs) ? mine : !moved(mine) ? theirs : mineLast ? mine : theirs;
  });
  for (const k of keys) {
    const g = name === 'settings' ? groupOf(k) : -1;
    const v = g >= 0 ? from[g][k] : pick(base[k], mine[k], theirs[k], mineLast, depth, k);
    if (v !== undefined) out[k] = v; // weggehaald blijft weg
  }
  return out;
}

// Voeg je op allebei een tussendoel toe, dan heb je ze allebei. Je herkent een doel aan zijn naam, zodat het bij een
// andere datum hetzelfde doel blijft. Staat een naam er vaker in, dan telt de datum mee.
function goals(base, mine, theirs, mineLast) {
  const lists = [base, mine, theirs].map((l) => (Array.isArray(l) ? l : []));
  const twice = (name) => !name || lists.some((l) => l.filter((x) => x?.name === name).length > 1);
  const map = (list) => Object.fromEntries((Array.isArray(list) ? list : []).map((x) => [twice(x?.name) ? `${x?.date}|${x?.name}` : `=${x.name}`, x]));
  return Object.values(each(map(base), map(mine), map(theirs), mineLast, 9, '')).sort((a, b) => String(a?.date).localeCompare(String(b?.date)));
}

// Het logboek: alles van allebei, nieuwste eerst, en niets dubbel.
function logs(base, mine, theirs) {
  const seen = new Set(); const key = (x) => JSON.stringify([x.t, x.type, x.text]);
  return [...(mine || []), ...(theirs || [])].filter((x) => !seen.has(key(x)) && seen.add(key(x))).sort((a, b) => String(b.t).localeCompare(String(a.t)));
}

// mineLast: bij een echte botsing (allebei hetzelfde veranderd) telt wat het laatst veranderde.
export const merge = (base, mine, theirs, mineLast) => each(plain(base) ? base : {}, mine, theirs, mineLast, 0, '');
