// De inlogpoort: een Cloudflare Worker (worker/poort-worker.js) die bijhoudt wie Bergop gebruikt en
// geblokkeerde accounts tegenhoudt. Leeg = geen poort, dan gaat inloggen rechtstreeks via intervals.icu.
// Vul je hier een adres in, zet het dan ook in de connect-src van index.html en in GATE van
// widget/bergop-widget.js. Een test bewaakt dat die drie gelijk zijn.
export const GATE_URL = 'https://bergop-poort.raymondkettering.workers.dev';

export function gateUrl() {
  try { return sessionStorage.getItem('bergop.gatetest') || GATE_URL; } catch { return GATE_URL; }
}

export const gatePost = (path, body, { gate = gateUrl(), fetchFn = fetch } = {}) => fetchFn(gate + path, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
});

export const saysBlocked = async (res) => res.status === 403 && (await res.json().catch(() => null))?.blocked === true;

// Mag dit account nog? Alleen een duidelijk "nee" telt: ligt de poort eruit, dan werkt de app gewoon door.
export const isBlocked = async (id, name, opts) => (await askGate(id, name, opts)) === 'blocked';
// 'ok' = aangemeld, 'blocked' = geen toegang, 'down' = geen antwoord: dan straks nog eens proberen.
export async function askGate(id, name, opts) {
  try { const res = await gatePost('/check', { id, name }, opts); return await saysBlocked(res) ? 'blocked' : res.ok ? 'ok' : 'down'; } catch { return 'down'; }
}
// Alles wissen: van de lijst af. De poort vraagt met je inlog aan intervals.icu wie je bent. Geeft true als het lukte.
export async function leaveGate(token, opts) {
  try { return (await gatePost('/wis', { token }, opts)).ok; } catch { return false; }
}
