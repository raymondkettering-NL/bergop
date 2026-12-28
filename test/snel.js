// Alle tests naast elkaar: http://localhost:8765/test/snel.html, of met ?onderdeel=week of ?alleen=drukke week.
// Start de server met banen: tools/serve.ps1 -Banen 6. Laat dit tabblad vooraan staan: de browser remt een verborgen tabblad af.
import { plan, PARTS } from './banen.js';
const q = new URLSearchParams(location.search); const n = Number(q.get('banen')) || 6; const port = Number(location.port); const t0 = performance.now();
const taken = new Map(); const lanes = []; const started = new Set(); const $ = (id) => document.getElementById(id);
const sec = () => Math.round((performance.now() - t0) / 100) / 10;
addEventListener('message', (e) => {
  const lane = lanes.findIndex((x) => x.frame.contentWindow === e.source); if (lane < 0) return; const m = e.data; const L = lanes[lane];
  if (m.ask != null) { if (!taken.has(m.ask)) taken.set(m.ask, lane); e.source.postMessage({ answer: m.ask, yours: taken.get(m.ask) === lane }, '*'); }
  if (m.step) { started.add(m.step); $('kop').textContent = `Bezig… ${started.size} app-starts klaar, ${sec()} seconden`; }
  if (m.result && !L.result) { L.result = m.result; L.at = sec(); if (lanes.every((x) => x.result)) finish(); }
});
function finish(late = '') {
  if (window.testResult) return;
  const results = new Map(); const bad = late ? [late] : [];
  for (const [i, L] of lanes.entries()) for (const r of L.result?.results || []) { const [head] = r.split('\n'); const name = head.slice(2); if (head[0] === '✗') bad.push(`${r} (baan ${i + 1})`); else results.set(name, r); }
  // Samen moeten de banen alles gedraaid hebben: een vergeten test telt als fout.
  const failed = new Set(bad.map((r) => r.split('\n')[0].slice(2))); const missed = plan.names.filter((name) => !results.has(name) && ![...failed].some((x) => x.startsWith(name)));
  if (missed.length) bad.push(`✗ ${missed.length} niet gedraaid: ${missed.slice(0, 5).join('; ')}`);
  window.testResult = { pass: results.size, fail: bad.length, results: [...bad, ...results.values()], seconds: sec(), lanes: lanes.map((x) => x.at), times: lanes.map((x) => x.result?.times), hidden };
  $('kop').textContent = `${bad.length ? `✗ ${bad.length} mislukt` : '✓ alles goed'}: ${results.size} van ${plan.names.length} geslaagd in ${sec()} seconden${plan.names.length < plan.total ? ` (van de ${plan.total} tests)` : ''}`;
  document.title = $('kop').textContent; $('uit').textContent = `${bad.join('\n')}\n\nOnderdelen: ${Object.keys(PARTS).join(', ')}`;
}
let hidden = document.hidden; document.addEventListener('visibilitychange', () => { hidden ||= document.hidden; });
for (let i = 0; i < n; i++) {
  const frame = document.createElement('iframe'); const p = new URLSearchParams(q); p.set('baan', i); p.set('van', n);
  frame.src = `http://localhost:${port + 100 + i}/test/index.html?${p}`; lanes.push({ frame }); $('banen').append(frame);
}
setTimeout(() => finish('✗ niet klaar binnen vier minuten'), 240e3);
