import { isDay } from './dates.js';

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

// 'blocked' = geen toegang, 'wis' = ook geen toegang, maar eerst nog leegmaken. Anders null.
export async function saysNo(res) {
  const j = res.status === 403 ? await res.json().catch(() => null) : null;
  return j?.blocked !== true ? null : j.wis === true ? 'wis' : 'blocked';
}

// Mag dit account nog? Alleen een duidelijk "nee" telt: ligt de poort eruit, dan werkt de app gewoon door.
export const isBlocked = async (id, name, opts) => ['blocked', 'wis'].includes(await askGate(id, name, opts));
// 'ok' = aangemeld, 'blocked' of 'wis' = geen toegang, 'down' = geen antwoord: dan straks nog eens proberen.
// onGold krijgt bij 'ok' de dag waarop je goud kreeg (of null) en je plek in die lijst.
export async function askGate(id, name, { onGold, ...opts } = {}) {
  try {
    const res = await gatePost('/check', { id, name }, opts); const no = await saysNo(res);
    if (no || !res.ok) return no || 'down';
    const j = await res.json().catch(() => null);
    if (j?.ok === true) onGold?.(isDay(j.goud) ? j.goud : null, Number(j.plek) || 1);
    return 'ok';
  } catch { return 'down'; }
}
// Alles wissen: van de lijst af. De poort vraagt met je inlog aan intervals.icu wie je bent. Geeft true als het lukte.
export async function leaveGate(token, opts) {
  try { return (await gatePost('/wis', { token }, opts)).ok; } catch { return false; }
}
// Een geblokkeerd account is leeggemaakt: dat zet het vinkje in de lijst.
export async function tellWiped(token, opts) {
  try { return (await gatePost('/gewist', { token }, opts)).ok; } catch { return false; }
}
