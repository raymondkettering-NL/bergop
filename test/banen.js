// De tests naast elkaar. Elke baan is dezelfde testpagina op een eigen poort, want op één adres delen ze hun opslag.
// Deze module leest de testcode zelf: welke test hoort bij welke app-start? Wat bij elkaar hoort, draait in dezelfde baan.
const q = new URLSearchParams(location.search);
export const LANE = q.has('baan') ? Number(q.get('baan')) : null; const LANES = Number(q.get('van')) || 1;
// Onderdelen: ?onderdeel=week draait alleen de schermtests die erover gaan, plus alle rekentests. Liever te veel dan te weinig.
export const PARTS = {
  wizard: /wizard|setup|\.wiz/i, vandaag: /vandaag|\.hero|today|roadbook/i, week: /data-tab=week|\.day-h|kbm\.weekPlan|lens/i, plan: /data-tab=plan|\.reach|\.course/i,
  voortgang: /voortgang/i, instellen: /instellingen|data-set|\.set-/i, lopen: /Run|loop|loper/, kracht: /gym|kracht/i, inloggen: /inlog|uitlog|poort|wissen|cloud|wiped|login/i, voorpagina: /landing|splash/i,
};
const src = await (await fetch('engine.test.js', { cache: 'no-store' })).text();

export function readTests(text) {
  const list = []; // de losse blokken op het hoogste niveau: { from, to, text }
  text.split('\n').forEach((line, i) => {
    if (/^[A-Za-z]/.test(line)) list.push({ from: i + 1, text: line }); else if (list.length && !/^\/\//.test(line)) list[list.length - 1].text += `\n${line}`;
  });
  list.forEach((s, i) => { s.i = i; s.to = (list[i + 1]?.from || Infinity) - 1; });
  const by = new Map(); const add = (name, s) => { if (!by.has(name)) by.set(name, new Set()); by.get(name).add(s); };
  for (const s of list) {
    s.name = s.text.match(/^(?:await a)?t\((['`])((?:\\.|(?!\1).)*)\1/)?.[2]?.replace(/\\(.)/g, '$1');
    s.fn = /^(async )?function |^const \w+ = (async )?(\([^)]*\)|\w+) =>/.test(s.text) || /^const \w+ = (async )?\(.*\) =>/.test(s.text.split('\n')[0]);
    if (/^import /.test(s.text) || s.name != null) continue;
    const first = s.text.split('\n').filter((l) => /^\S/.test(l)).join('\n');
    for (const m of first.matchAll(/(?:^|; )(?:const|let) (\{[^}]*\}|\[[^\]]*\]|\w+)/g)) for (const n of m[1].match(/\w+/g)) add(n, s);
    const f = s.text.match(/^(?:async )?function (\w+)/); if (f) add(f[1], s);
  }
  // Wie een lijst later aanvult, hoort er ook bij.
  for (const s of list) if (!s.fn && s.name == null && !/^(const|let|import) /.test(s.text)) for (const m of s.text.matchAll(/(?:^|\n) *(\w+)(?:\.push\(|(?:\.\w+)? = )/g)) if (by.has(m[1])) add(m[1], s);
  const words = list.map((s) => new Set(s.text.replace(/(^|\s)\/\/ .*$/gm, '').replace(/'(?:\\.|[^'\\\n])*'/g, "''").replaceAll('...', ' ').match(/(?<![.\w$])[A-Za-z_$][\w$]*(?!:|[\w$])/g)));
  const reach = (s, onlyFn) => { const seen = new Set([s]); for (const x of seen) for (const w of words[x.i]) for (const y of by.get(w) || []) if (!seen.has(y) && (!onlyFn || y.fn)) seen.add(y); return seen; };
  const starts = (s) => [...reach(s, true)].some((x) => words[x.i].has('inApp') || words[x.i].has('inTurn'));
  const units = new Set(list.filter((s) => !s.fn && s.name == null && !/^(import|export) /.test(s.text) && starts(s)));
  const root = new Map([...units].map((s) => [s, s])); const find = (s) => { while (root.get(s) !== s) s = root.get(s); return s; };
  const join = (set) => { const [a, ...rest] = set; for (const b of rest) root.set(find(b), find(a)); };
  const needs = (s) => [...reach(s)].filter((x) => units.has(x));
  for (const u of units) join(needs(u));
  const tests = list.filter((s) => s.name != null); for (const x of tests) { x.needs = needs(x); if (x.needs.length) join(x.needs); }
  const groupAt = (line) => { const s = list.find((x) => line >= x.from && line <= x.to); return units.has(s) ? find(s).from : null; };
  return { groupAt, tests: tests.map((x) => ({ name: x.name, text: [x, ...x.needs].map((y) => y.text).join('\n'), groups: [...new Set(x.needs.map((u) => find(u).from))] })), groups: new Set([...units].map((u) => find(u).from)) };
}

const only = q.get('alleen')?.toLowerCase(); const part = q.get('onderdeel');
if (part && !PARTS[part]) throw new Error(`Onderdeel ${part} bestaat niet. Kies uit: ${Object.keys(PARTS).join(', ')}`);
export const read = readTests(src);
const chosen = read.tests.filter((x) => (only ? x.name.toLowerCase().includes(only) : !part || !x.groups.length || PARTS[part].test(x.text)));
const wanted = new Set(chosen.flatMap((x) => x.groups)); if (!only && !part) read.groups.forEach((g) => wanted.add(g));
export const plan = { names: chosen.map((x) => x.name), total: read.tests.length, groups: wanted.size };

// Een blok hoort bij de baan die er het eerst om vraagt. Zo verdeelt het werk zich vanzelf.
const got = new Map(); const asks = new Map();
if (LANE != null) addEventListener('message', (e) => { if (e.source === parent && e.data?.answer != null) asks.get(e.data.answer)?.(e.data.yours); });
export async function mine(stack) {
  // De buitenste regel van de testcode in de aanroep zegt welk blok dit is.
  const lines = [...stack.matchAll(/engine\.test\.js[^:]*:(\d+):\d+/g)].map((m) => Number(m[1])); const group = read.groupAt(lines.pop());
  if (group == null) throw new Error(`Een app-start zonder blok: ${stack.slice(0, 300)}`);
  if (!wanted.has(group)) return false;
  if (!got.has(group)) got.set(group, LANE == null ? true : await new Promise((r) => { asks.set(group, r); parent.postMessage({ ask: group }, '*'); }));
  return got.get(group);
}
const pure = new Map(read.tests.filter((x) => !x.groups.length).map((x, i) => [x.name, i % LANES]));
const test = new Map(chosen.map((x) => [x.name, x]));
export const runs = (name) => { const x = test.get(name); if (!x) return false; return x.groups.length ? x.groups.every((g) => got.get(g)) : LANE == null || pure.get(name) === LANE; };
export const report = (r) => { if (LANE != null) parent.postMessage({ result: r }, '*'); };
export const step = (n) => { if (LANE != null) parent.postMessage({ step: n }, '*'); };
