// Cloudflare Worker voor de inlogpoort van bergop.cc.
//
// Inloggen met intervals.icu loopt hierlangs: de Worker ruilt de eenmalige code om voor toegang en
// kijkt of iemand geblokkeerd is. De toegang zelf gaat door naar het apparaat en wordt hier niet bewaard.
// Wie al is ingelogd, meldt zich bij het openen van de app (/check).
// Wie in de app Alles wissen kiest, gaat van de lijst af (/wis).
// Na het leegmaken van een geblokkeerd account meldt de app dat (/gewist).
// Wie is ingelogd en ROUVY gebruikt, kan hier de lijst met ROUVY-ritten ophalen (/ritten).
//
// Instellen in Cloudflare (deze worker > Settings):
//   Bindings:               LIJST          KV namespace, bijvoorbeeld "bergop-gebruikers"
//   Variables and Secrets:  CLIENT_SECRET  (Secret) het geheim van de Bergop-app bij intervals.icu
// Er staat bewust geen geheim in deze code: de repo is openbaar.
//
// In de KV-lijst staat per persoon   gebruiker:i123  {"naam":"...","eerst":"...","laatst":"...","bron":"inlog"}
// Iemand blokkeren: voeg de sleutel  blok:i123       toe. Weghalen = weer welkom. De waarde bepaalt wat er gebeurt:
//   wis                 de app haalt bij de eerstvolgende keer openen het plan en de geplande trainingen van Bergop uit
//                       het intervals.icu-account en van het apparaat. Wie is uitgelogd, mag daarvoor nog één keer inloggen.
//   gewist 2027-01-31   zet de Worker er zelf neer als dat is gelukt. Vanaf dan komt diegene er niet meer in.
//   iets anders         alleen blokkeren, zonder te wissen.
// Iemand goud geven: voeg de sleutel  goud:i123  toe met de waarde  ja . Diegene krijgt dan ook de gouden trainingen. De
// Worker maakt er zelf  sinds 2027-01-31  van, zodat goud op elk apparaat op dezelfde dag ingaat. Weghalen = weer gewoon.
// De ROUVY-ritten staan in één sleutel   ritten:rouvy   [{"naam":"...","soort":"sweetspot","min":60,"tss":55,"id":123}]
// soort is kort, sweetspot, drempel, heuvels, klimmen of rustig; tss en id mogen weg.
// bron "inlog" komt van intervals.icu zelf; bron "app" is wat de app van iemand doorgaf.

const CLIENT_ID = '2693';
const ORIGINS = ['https://bergop.cc', 'http://localhost:8765'];
const REDIRECTS = ['https://bergop.cc/', 'https://bergop.cc/widget/', 'http://localhost:8765/'];
const KEEP = 365 * 24 * 3600; // een jaar niet gebruikt: dan vervalt de regel vanzelf
const OK_ID = /^i?\d{1,15}$/;

const clean = (v) => String(v ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 60);

function reply(status, body, origin) {
  return new Response(body == null ? null : JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
  });
}

// null = welkom, 'wis' = eerst nog leegmaken, 'blok' = geen toegang.
async function blockOf(env, id) {
  const v = await env.LIJST.get(`blok:${id}`);
  return v === null ? null : String(v).trim().toLowerCase() === 'wis' ? 'wis' : 'blok';
}
const isBlocked = async (env, id) => (await blockOf(env, id)) !== null;

// De dag waarop iemand goud kreeg, of null.
async function goldOf(env, id) {
  const v = await env.LIJST.get(`goud:${id}`);
  if (v === null || /^\s*nee\s*$/i.test(v)) return null;
  const since = String(v).match(/\d{4}-\d\d-\d\d/)?.[0];
  if (since) return since;
  const today = new Date().toISOString().slice(0, 10);
  // Lukt het vastleggen niet, dan de volgende keer opnieuw: anders zou de datum per apparaat kunnen verschillen.
  return env.LIJST.put(`goud:${id}`, `sinds ${today}`).then(() => today, () => null);
}

// Hoogstens één keer per dag per persoon schrijven.
async function remember(env, id, name, bron) {
  const key = `gebruiker:${id}`;
  let old = null;
  try { old = JSON.parse(await env.LIJST.get(key)); } catch { /* onleesbaar: opnieuw beginnen */ }
  const today = new Date().toISOString().slice(0, 10);
  // Een naam van intervals.icu zelf wint van wat een app doorgeeft.
  const sure = bron === 'inlog' || old?.bron !== 'inlog';
  const next = { naam: (sure && clean(name)) || old?.naam || '', eerst: old?.eerst || today, laatst: today, bron: sure ? bron : 'inlog' };
  if (JSON.stringify(next) !== JSON.stringify(old)) await env.LIJST.put(key, JSON.stringify(next), { expirationTtl: KEEP });
}

async function token(env, data, origin) {
  if (!env.CLIENT_SECRET) return reply(500, { error: 'niet ingesteld' }, origin);
  if (!data.code || !data.code_verifier || !REDIRECTS.includes(data.redirect_uri)) return reply(400, { error: 'onvolledig' }, origin);
  const res = await fetch('https://intervals.icu/api/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code', client_id: CLIENT_ID, client_secret: env.CLIENT_SECRET,
      code: String(data.code), redirect_uri: data.redirect_uri, code_verifier: String(data.code_verifier),
    }).toString(),
  });
  const j = res.ok ? await res.json().catch(() => null) : null;
  if (!j?.access_token) return reply(502, { error: 'intervals.icu gaf geen toegang' }, origin);
  const id = String(j.athlete?.id ?? '');
  if (!OK_ID.test(id)) return reply(502, { error: 'account onbekend' }, origin);
  const block = await blockOf(env, id);
  // Nog één keer erin, alleen om leeg te maken. De app laat verder niets zien en trekt de toegang daarna in.
  if (block === 'wis') return reply(200, { wis: true, access_token: j.access_token, athlete: { id } }, origin);
  if (block) {
    await fetch('https://intervals.icu/api/v1/disconnect-app', { method: 'DELETE', headers: { Authorization: `Bearer ${j.access_token}` } }).catch(() => {});
    return reply(403, { blocked: true }, origin);
  }
  await remember(env, id, j.athlete.name, 'inlog').catch(() => {}); // de lijst mag het inloggen niet tegenhouden
  return reply(200, { access_token: j.access_token, athlete: { id, name: j.athlete.name || '' } }, origin);
}

async function check(env, data, origin) {
  const id = String(data.id ?? '');
  if (!OK_ID.test(id)) return reply(400, { error: 'onvolledig' }, origin);
  const block = await blockOf(env, id);
  if (block) return reply(403, { blocked: true, ...(block === 'wis' ? { wis: true } : {}) }, origin);
  await remember(env, id, data.name, 'app').catch(() => {});
  const goud = await goldOf(env, id);
  return reply(200, { ok: true, ...(goud ? { goud } : {}) }, origin);
}

// Wie is dit? Dat vraagt de Worker met de inlog van die persoon aan intervals.icu. De inlog wordt niet bewaard.
async function whoIs(data) {
  if (typeof data.token !== 'string' || !data.token || data.token.length > 4000) return { status: 400, error: 'onvolledig' };
  const res = await fetch('https://intervals.icu/api/v1/athlete/0', { headers: { Authorization: `Bearer ${data.token}` } });
  const id = String((res.ok ? await res.json().catch(() => null) : null)?.id ?? '');
  return OK_ID.test(id) ? { id } : { status: 401, error: 'account onbekend' };
}

// De ROUVY-ritten, alleen voor wie echt is ingelogd en niet is geblokkeerd.
async function rides(env, data, origin) {
  const { id, status, error } = await whoIs(data);
  if (!id) return reply(status, { error }, origin);
  if (await isBlocked(env, id)) return reply(403, { blocked: true }, origin);
  const raw = await env.LIJST.get('ritten:rouvy');
  if (raw == null) return reply(404, { error: 'geen lijst' }, origin);
  return reply(200, { ritten: JSON.parse(raw) }, origin);
}

// Alles wissen in de app: haal deze persoon van de lijst. Je kunt alleen jezelf weghalen. Een blokkade blijft staan.
async function forget(env, data, origin) {
  const { id, status, error } = await whoIs(data);
  if (!id) return reply(status, { error }, origin);
  await Promise.all(['gebruiker', 'goud'].map((k) => env.LIJST.delete(`${k}:${id}`)));
  return reply(200, { ok: true }, origin);
}

// Het account is leeggemaakt: zet het vinkje bij de blokkade en haal de naam van de lijst. Dat kan alleen voor jezelf, en
// alleen als er "wis" stond.
async function wiped(env, data, origin) {
  const { id, status, error } = await whoIs(data);
  if (!id) return reply(status, { error }, origin);
  if (await blockOf(env, id) !== 'wis') return reply(409, { error: 'niet gevraagd' }, origin);
  await env.LIJST.put(`blok:${id}`, `gewist ${new Date().toISOString().slice(0, 10)}`);
  await Promise.all(['gebruiker', 'goud'].map((k) => env.LIJST.delete(`${k}:${id}`)));
  return reply(200, { ok: true }, origin);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') return reply(204, null, origin);
    if (request.method !== 'POST') return reply(405, { error: 'alleen POST' }, origin);
    if (origin && !ORIGINS.includes(origin)) return reply(403, { error: 'niet toegestaan' }, origin); // de widget stuurt geen Origin mee
    if (!env.LIJST) return reply(500, { error: 'niet ingesteld' }, origin);
    let data;
    try { data = await request.json(); } catch { data = null; }
    if (!data || typeof data !== 'object') return reply(400, { error: 'onleesbaar' }, origin);
    try {
      const path = new URL(request.url).pathname;
      if (path === '/token') return await token(env, data, origin);
      if (path === '/check') return await check(env, data, origin);
      if (path === '/wis') return await forget(env, data, origin);
      if (path === '/gewist') return await wiped(env, data, origin);
      if (path === '/ritten') return await rides(env, data, origin);
      return reply(404, { error: 'onbekend' }, origin);
    } catch {
      return reply(500, { error: 'storing' }, origin);
    }
  },
};
