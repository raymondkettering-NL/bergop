// Inloggen met intervals.icu (OAuth met PKCE). De browser maakt een eenmalige code en ruilt die om
// voor een toegangssleutel, die alleen op dit apparaat blijft. Dat omruilen gaat via de inlogpoort
// (js/gate.js), of rechtstreeks bij intervals.icu als er geen poort is ingesteld.

import { gateUrl, gatePost, saysNo } from './gate.js';

// Client-id van de app bij intervals.icu (intervals.icu/settings/apps).
export const CLIENT_ID = '2693'; // Bergop, goedgekeurd door intervals.icu op 2026-12-22

export const SCOPE = 'ACTIVITY:READ,WELLNESS:READ,CALENDAR:WRITE,SETTINGS:READ';
const AUTHORIZE = 'https://intervals.icu/oauth/authorize';
const TOKEN = 'https://intervals.icu/api/oauth/token';
const KEY = 'kbm.oauth'; // { state, verifier } tijdens het inloggen

// Op localhost kun je een test-id zetten zonder de code te wijzigen.
export function clientId() {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  return (local && localStorage.getItem('kbm.oauthClient')) || CLIENT_ID;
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
export async function finishLogin({ loc = location, store = sessionStorage, fetchFn = fetch, clean = true, gate = gateUrl() } = {}) {
  const q = new URLSearchParams(loc.search);
  if (!q.has('code') && !q.has('error')) return null;
  if (clean) history.replaceState(null, '', redirectUri(loc) + loc.hash);
  let saved = null;
  try { saved = JSON.parse(store.getItem(KEY) || 'null'); } catch { saved = null; }
  store.removeItem(KEY);
  if (q.has('error')) return { error: q.get('error') === 'access_denied' ? 'denied' : 'failed' };
  if (!saved || saved.state !== q.get('state')) return { error: 'state' };
  try {
    const res = gate ? await gatePost('/token', { code: q.get('code'), redirect_uri: redirectUri(loc), code_verifier: saved.verifier }, { gate, fetchFn }) : await fetchFn(TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code', client_id: clientId(), code: q.get('code'),
        redirect_uri: redirectUri(loc), code_verifier: saved.verifier,
      }).toString(),
    });
    if (gate && await saysNo(res)) return { error: 'blocked' };
    if (!res.ok) return { error: gate && res.status !== 502 ? 'gate' : 'token' };
    const j = await res.json();
    if (!j?.access_token) return { error: 'token' };
    if (gate && j.wis === true) return { error: 'blocked', wipe: j.access_token }; // alleen nog om leeg te maken
    return { token: j.access_token, athlete: j.athlete || null };
  } catch {
    return { error: gate ? 'gate' : 'network' };
  }
}
