// Koppeling met intervals.icu, en een demo die hetzelfde doet met verzonnen data.
// De toegang (na inloggen) staat alleen in de browser (localStorage) en gaat alleen naar intervals.icu (inloggen: zie js/oauth.js).

import { addDays } from './dates.js';

const ROOT = 'https://intervals.icu/api/v1';
const BASE = `${ROOT}/athlete/`;

export class IntervalsApi {
  // token: de toegang van "Inloggen met intervals.icu". 0 is het account dat is ingelogd.
  constructor(token) {
    this.auth = `Bearer ${token}`;
    this.base = `${BASE}0`;
  }

  async req(method, path, { params, body, base = this.base } = {}) {
    const url = new URL(base + path);
    if (params) for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, v);
    const res = await fetch(url, {
      method,
      headers: { Authorization: this.auth, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const err = new Error(`intervals.icu gaf ${res.status}${text ? `: ${text.slice(0, 200)}` : ''}`);
      err.status = res.status;
      throw err;
    }
    if (res.status === 204) return null;
    const type = res.headers.get('content-type') || '';
    return type.includes('json') ? res.json() : res.text();
  }

  // Trekt de toegang van Bergop tot dit account in.
  disconnect() { return fetch('https://intervals.icu/api/v1/disconnect-app', { method: 'DELETE', headers: { Authorization: this.auth } }); }
  athlete() { return this.req('GET', ''); }
  wellness(oldest, newest) { return this.req('GET', '/wellness', { params: { oldest, newest } }); }
  activities(oldest, newest) { return this.req('GET', '/activities', { params: { oldest, newest } }); }
  // De blokken van één rit, met vermogen en hartslag per blok.
  blocks(id) { return this.req('GET', `/activity/${encodeURIComponent(id)}/intervals`, { base: ROOT, params: { fields: ['start_time', 'moving_time', 'type', 'average_watts', 'average_heartrate'].map((x) => `icu_intervals.${x}`).join(',') } }); }
  // Welke horloges, fietscomputers en apps gekoppeld zijn: { garmin_health_connected, wahoo_connected, ... }.
  connections() { return this.req('GET', '/connections'); }
  // Welke horloges, fietscomputers en apps gekoppeld zijn: { garmin_health_connected, wahoo_connected, ... }.
  connections() { return this.req('GET', '/connections'); }
  events(oldest, newest) { return this.req('GET', '/events', { params: { oldest, newest } }); }
  createEvent(body) { return this.req('POST', '/events', { body }); }
  updateEvent(id, body) { return this.req('PUT', `/events/${id}`, { body }); }
  deleteEvent(id) { return this.req('DELETE', `/events/${id}`); }
}

// FTP uit de sportinstellingen van intervals.icu (fiets).
export function ftpFromAthlete(a) {
  const list = a?.sportSettings || [];
  const ride = list.find((s) => (s.types || []).some((t) => /ride/i.test(t))) || list[0];
  return ride?.ftp || null;
}

// ---------------------------------------------------------------- demo

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class DemoApi {
  // planFor(date) => [{ slot, session }] gematerialiseerd volgens het plan
  constructor({ today, planStart, planFor }) {
    this.today = today;
    this.evs = [];
    this.nextId = 1;
    const rand = rng(42);
    this.acts = [];
    this.well = [];
    let ctl = 32;
    let atl = 30;
    const start = addDays(planStart, -42);
    // Wellness ook voor vandaag (HRV en slaap van vannacht), activiteiten tot gisteren.
    for (let d = start; d <= today; d = addDays(d, 1)) {
      let load = 0;
      if (d === today) { /* nog niets gereden */ } else if (d >= planStart) {
        for (const { slot, session } of planFor(d)) {
          if (session.kind === 'event') {
            // Een tussentocht in het verleden: gereden, met de hellingen erbij.
            const km = session.spec.km || 150;
            const l = Math.round(km * 1.9);
            load += l;
            this.acts.push({
              id: `demo${this.acts.length}`, start_date_local: `${d}T08:00:00`, type: session.sport, name: session.name,
              moving_time: session.minutes * 60, icu_training_load: l, distance: km * 1000, total_elevation_gain: Math.round(km * 13.5), device_name: 'Wahoo ELEMNT BOLT',
            });
            continue;
          }
          if (rand() < (slot === 'gym' ? 0.8 : 0.87)) {
            const l = Math.round(session.load * (0.85 + rand() * 0.25));
            load += l;
            const run = session.sport === 'Run';
            const ride = slot !== 'gym' && !run;
            const hmPerMin = session.indoor ? 5 : session.kind === 'long' ? 9 : 7;
            // Hartslag en vermogen, met wat spreiding zodat de analyse iets te zeggen heeft.
            const iF = Math.sqrt(session.load / Math.max(1, session.minutes / 60) / 100);
            const hrBase = { easy: 0.78, long: 0.8, quality: 0.87, test: 0.9 }[session.kind] || 0.8;
            const hr = Math.round(160 * (hrBase + (rand() - 0.5) * 0.12));
            this.acts.push({
              id: `demo${this.acts.length}`, start_date_local: `${d}T18:00:00`,
              type: slot === 'gym' ? 'WeightTraining' : run ? 'Run' : session.indoor ? 'VirtualRide' : 'Ride',
              name: session.name, moving_time: session.minutes * 60, icu_training_load: l,
              total_elevation_gain: ride ? Math.round(session.minutes * hmPerMin * (0.7 + rand() * 0.6)) : 0,
              distance: ride ? Math.round(session.minutes * (session.indoor ? 470 : 430)) : run ? session.minutes * 160 : 0,
              ...(run ? { average_heartrate: Math.round(hr * 1.05), lthr: 168 } : {}),
              ...(ride ? { average_heartrate: hr, lthr: 160, icu_weighted_avg_watts: Math.round(240 * iF * (0.94 + rand() * 0.12)) } : {}),
            });
          }
        }
      } else if (rand() < 0.4) {
        const l = Math.round(35 + rand() * 30);
        load += l;
        this.acts.push({ id: `demo${this.acts.length}`, start_date_local: `${d}T18:00:00`, type: 'Ride', name: 'Rit', moving_time: 3600, icu_training_load: l, total_elevation_gain: Math.round(250 + rand() * 300), distance: 26000, device_name: 'Wahoo ELEMNT BOLT' });
      }
      const prevCtl = ctl;
      ctl += (load - ctl) / 42;
      atl += (load - atl) / 7;
      const days = Math.max(0, (new Date(d) - new Date(start)) / 864e5);
      this.well.push({
        id: d, ctl: Math.round(ctl * 10) / 10, atl: Math.round(atl * 10) / 10,
        rampRate: Math.round((ctl - prevCtl) * 7 * 10) / 10,
        hrv: Math.round(52 + rand() * 12 - (atl - ctl > 15 ? 8 : 0)),
        sleepSecs: Math.round((6 + rand() * 2.2) * 3600),
        sleepScore: 0,
        weight: Math.round((78 - days * 0.02 + rand() * 0.6) * 10) / 10,
        restingHR: Math.round(52 + rand() * 5),
      });
      const night = this.well[this.well.length - 1]; // de score volgt de uren: 6 uur is 64, 8 uur is 90
      night.sleepScore = Math.round(64 + (night.sleepSecs / 3600 - 6) * 13);
    }
  }

  async athlete() { return { id: 'demo', name: 'Demo', sportSettings: [{ types: ['Ride', 'VirtualRide'], ftp: 240, lthr: 160 }, { types: ['Run'], lthr: 168 }] }; }
  async wellness(oldest, newest) { return this.well.filter((w) => w.id >= oldest && w.id <= newest); }
  async activities(oldest, newest) {
    return this.acts.filter((a) => a.start_date_local.slice(0, 10) >= oldest && a.start_date_local.slice(0, 10) <= newest);
  }
  async events(oldest, newest) {
    return this.evs.filter((e) => e.start_date_local.slice(0, 10) >= oldest && e.start_date_local.slice(0, 10) <= newest);
  }
  async createEvent(body) { const e = { ...body, id: this.nextId++ }; this.evs.push(e); return e; }
  async updateEvent(id, body) {
    const i = this.evs.findIndex((e) => e.id === id);
    if (i < 0) { const err = new Error('niet gevonden'); err.status = 404; throw err; }
    this.evs[i] = { ...this.evs[i], ...body };
    return this.evs[i];
  }
  async deleteEvent(id) { this.evs = this.evs.filter((e) => e.id !== id); return null; }
}

// Drempelhartslag bij hardlopen: ligt meestal hoger dan op de fiets, dus geen terugval daarop.
export function runLthrFromAthlete(a) {
  return (a?.sportSettings || []).find((s) => (s.types || []).some((t) => /run/i.test(t)))?.lthr || null;
}

// Drempelhartslag (LTHR) van het fietsprofiel, voor hartslagdoelen.
export function lthrFromAthlete(a) {
  const list = a?.sportSettings || [];
  const ride = list.find((s) => (s.types || []).some((t) => /ride/i.test(t))) || list[0];
  return ride?.lthr || null;
}
