// Cloudflare Worker voor kudo's op bergop.cc.
//
// De site stuurt { name, goal } hierheen. De Worker controleert de invoer en zet de kudo
// als melding (issue, label "kudo") in de repo. Pas als Raymond er het label "goedgekeurd"
// op zet, zet de GitHub-actie hem in kudos.txt. Zo komt er niets ongezien op de site.
//
// Instellen in Cloudflare (Workers > deze worker > Settings > Variables and Secrets):
//   GITHUB_TOKEN  (Secret)  fine-grained token, alleen repo bergop, alleen Issues: Read and write
// Er staat bewust geen sleutel in deze code: de repo is openbaar.

const REPO = 'raymondkettering-NL/bergop';
const ORIGINS = ['https://bergop.cc', 'http://localhost:8765'];
const MAX_NAME = 30;
const MAX_GOAL = 40;
const WAIT_SECONDS = 600; // één kudo per tien minuten per adres

// Letters (ook met accenten), cijfers, spatie en een paar leestekens. Geen komma in de naam,
// want die scheidt naam en doel in kudos.txt.
const OK_NAME = /^[\p{L}\p{M}0-9 .'&()-]+$/u;
const OK_GOAL = /^[\p{L}\p{M}0-9 .,'&()\/-]+$/u;

const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

function cors(origin) {
  const allow = ORIGINS.includes(origin) ? origin : ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const reply = (status, body, origin) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(origin) },
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== 'POST') return reply(405, { ok: false, error: 'Alleen versturen.' }, origin);
    if (!ORIGINS.includes(origin)) return reply(403, { ok: false, error: 'Niet toegestaan.' }, origin);
    if (!env.GITHUB_TOKEN) return reply(500, { ok: false, error: 'De kudo-dienst is nog niet ingesteld.' }, origin);

    let data;
    try { data = await request.json(); } catch { return reply(400, { ok: false, error: 'Onleesbaar bericht.' }, origin); }

    // Honingpot: een verborgen veld dat mensen leeg laten en spambots invullen.
    if (data.website) return reply(200, { ok: true }, origin);

    const name = clean(data.name, MAX_NAME);
    const goal = clean(data.goal, MAX_GOAL);
    if (name.length < 2) return reply(400, { ok: false, error: 'Vul je naam in.' }, origin);
    if (goal.length < 2) return reply(400, { ok: false, error: 'Vul je doel in.' }, origin);
    if (!OK_NAME.test(name)) return reply(400, { ok: false, error: 'Gebruik in je naam alleen letters, cijfers en spaties.' }, origin);
    if (!OK_GOAL.test(goal)) return reply(400, { ok: false, error: 'Gebruik in je doel alleen letters, cijfers en spaties.' }, origin);

    // Eén kudo per tien minuten per adres, bijgehouden in de cache van Cloudflare.
    const ip = request.headers.get('CF-Connecting-IP') || 'onbekend';
    const key = new Request(`https://kudo.cache/${encodeURIComponent(ip)}`);
    const cache = caches.default;
    if (await cache.match(key)) return reply(429, { ok: false, error: 'Je kudo is al binnen. Probeer het later nog eens.' }, origin);

    const res = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'bergop-kudo-worker',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: `Kudo: ${name}, ${goal}`,
        body: `Nieuwe kudo via bergop.cc.\n\nNaam: ${name}\nDoel: ${goal}\n\nGeef deze melding het label **goedgekeurd** om de kudo op de muur te zetten. Niet goed? Sluit de melding.`,
        labels: ['kudo'],
      }),
    });
    if (!res.ok) return reply(502, { ok: false, error: 'Opslaan lukte niet. Probeer het later nog eens.' }, origin);

    await cache.put(key, new Response('1', { headers: { 'Cache-Control': `max-age=${WAIT_SECONDS}` } }));
    return reply(200, { ok: true }, origin);
  },
};
