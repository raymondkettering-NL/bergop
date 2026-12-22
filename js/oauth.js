// Inloggen met intervals.icu (OAuth met PKCE). Geen geheim en geen server nodig:
// de browser maakt een eenmalige code, intervals.icu ruilt die om voor een toegangssleutel.
// De sleutel blijft alleen op dit apparaat, net als een API-sleutel.

// Client-id van de app bij intervals.icu (intervals.icu/settings/apps).
// Live toont de app de inlogknop alleen als APPROVED true is; anders alleen de sleutelroute.
export const CLIENT_ID = '2693'; // Bergop, aangevraagd 2026-12-21
// Goedgekeurd door intervals.icu op 2026-12-22. Op false verdwijnt de inlogknop en blijft de sleutelroute.
export const APPROVED = true;

export const SCOPE = 'ACTIVITY:READ,WELLNESS:READ,CALENDAR:WRITE,SETTINGS:READ';
const AUTHORIZE = 'https://intervals.icu/oauth/authorize';
const TOKEN = 'https://intervals.icu/api/oauth/token';
const KEY = 'kbm.oauth'; // { state, verifier } tijdens het inloggen

// Op localhost kun je een test-id zetten zonder de code te wijzigen.
export function clientId() {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (local) return localStorage.getItem('kbm.oauthClient') || CLIENT_ID;
  return APPROVED ? CLIENT_ID : '';
}

// Het terugkeeradres moet precies kloppen met wat bij intervals.icu geregistreerd staat.
export function redirectUri(loc = location) {
  return loc.origin + loc.pathname.replace(/index\.html$/, '');
}

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function randomString(n = 32) {
  return b64url(crypto.getRandomValues(new Uint8Array(n)));
}

export async function challengeFor(verifier) {
  return b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
}

export async function authorizeUrl({ id = clientId(), redirect = redirectUri(), store = sessionStorage } = {}) {
  const verifier = randomString(48);
  const state = randomString(16);
  store.setItem(KEY, JSON.stringify({ state, verifier }));
  const u = new URL(AUTHORIZE);
  u.search = new URLSearchParams({
    client_id: id, redirect_uri: redirect, response_type: 'code', scope: SCOPE, state,
    code_challenge: await challengeFor(verifier), code_challenge_method: 'S256',
  }).toString();
  return u.toString();
}

export async function startLogin() {
  location.assign(await authorizeUrl());
}

// Na terugkomst van intervals.icu: null als er niets te doen is, anders
// { token, athlete } of { error }. Haalt de code altijd uit de adresbalk.
export async function finishLogin({ loc = location, store = sessionStorage, fetchFn = fetch, clean = true } = {}) {
  const q = new URLSearchParams(loc.search);
  if (!q.has('code') && !q.has('error')) return null;
  if (clean) history.replaceState(null, '', redirectUri(loc) + loc.hash);
  let saved = null;
  try { saved = JSON.parse(store.getItem(KEY) || 'null'); } catch { saved = null; }
  store.removeItem(KEY);
  if (q.has('error')) return { error: q.get('error') === 'access_denied' ? 'denied' : 'failed' };
  if (!saved || saved.state !== q.get('state')) return { error: 'state' };
  try {
    const res = await fetchFn(TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code', client_id: clientId(), code: q.get('code'),
        redirect_uri: redirectUri(loc), code_verifier: saved.verifier,
      }).toString(),
    });
    if (!res.ok) return { error: 'token' };
    const j = await res.json();
    if (!j?.access_token) return { error: 'token' };
    return { token: j.access_token, athlete: j.athlete || null };
  } catch {
    return { error: 'network' };
  }
}
