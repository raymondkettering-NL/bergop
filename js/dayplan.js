// De tochtkaart: hoe laat je ongeveer waar bent, met welk vermogen, en hoeveel je eet.
// Een rekenmodel, geen voorspelling: per stukje weg de snelheid die bij je vermogen, gewicht en de
// helling hoort. Zonder wind, en in een tocht deels in groepjes. Daarom altijd een marge: snel, midden en traag.
// Getoetst aan de uitslag van Kitzbühel 2026 (events.racetime.pro, 1.164 finishers): de middelste reed er
// 9u02 over, 90% was binnen 10u43 en de laatste deed 12u23. Het model geeft
// 9u28 voor 3,8 W/kg en 11u06 voor 3 W/kg: liever iets te voorzichtig dan te laat bij een limiet.

export const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const clock = (m) => { const x = Math.round(m); return `${Math.floor(x / 60) % 24}:${String(x % 60).padStart(2, '0')}`; };

export function profile(course) {
  let km = 0;
  return course.prof.split(',').map((x) => { const [d, e] = x.split(' ').map(Number); km += d; return [km / 10, e]; });
}
const upOf = (P) => P.reduce((a, p, i) => a + (i ? Math.max(0, p[1] - P[i - 1][1]) : 0), 0);
export function altAt(P, km) {
  const i = P.findIndex((p) => p[0] >= km);
  if (i <= 0) return P[i < 0 ? P.length - 1 : 0][1];
  const [a, b] = [P[i - 1], P[i]];
  return a[1] + ((b[1] - a[1]) * (km - a[0])) / (b[0] - a[0]);
}

const BIKE = 9; // fiets, kleding en bidons in kg
function speed(watt, grade, mass, air) {
  let lo = 0.5; let hi = 30;
  for (let i = 0; i < 30; i++) {
    const v = (lo + hi) / 2;
    if ((mass * 9.81 * (grade + 0.0045) * v + 0.5 * 1.15 * air * v ** 3) / 0.97 > watt) hi = v; else lo = v;
  }
  return lo;
}

// Welk deel van je FTP je volhoudt, hangt af van hoe lang je onderweg bent.
export function effort(hours) {
  const h = Math.min(13, Math.max(3, hours));
  return { flat: 0.72 - 0.0105 * h, climb: 0.9 - 0.0145 * h };
}
const FINAL = 0.77; // de slotklim na een hele dag
const CLIMB = 0.03;
const GROUP = 0.27; // luchtweerstand (m2) in een tocht, deels uit de wind
const ALONE = 0.33;
// Je begint vanzelf harder dan je eindigt.
const fade = (part) => 1.05 - 0.1 * part;

// Eén keer rijden. Geeft de minuten sinds de start op elk gevraagd punt, zonder stops.
function ride(P, extra, at, { ftp, kg, frac, air = GROUP, factor = 1, final = null }) {
  const out = []; let t = 0; let n = 0;
  const pass = (km, mins0, km0, km1, dt) => {
    while (n < at.length && at[n] <= km + 1e-6) { out.push(mins0 + (dt * (at[n] - km0)) / (km1 - km0)); n++; }
  };
  for (let i = 1; i < P.length; i++) {
    const m = (P[i][0] - P[i - 1][0]) * 1000;
    const raw = (P[i][1] - P[i - 1][1]) / m;
    const g = raw > 0 && raw < 0.06 ? raw * extra : raw;
    const L = P[P.length - 1][0];
    const share = final && P[i - 1][0] >= final.from - 0.4 && raw > CLIMB ? final.share : raw > CLIMB ? frac.climb : raw < -0.02 ? 0.2 : frac.flat;
    const v = Math.min(speed(share * (final && share === final.share ? 1 : fade(P[i][0] / L)) * ftp, g, kg + BIKE, air), g < -0.05 ? 13.5 : 15);
    const dt = (m / v / 60) * factor;
    pass(P[i][0], t, P[i - 1][0], P[i][0], dt);
    t += dt;
  }
  while (out.length < at.length) out.push(t);
  return { out, total: t };
}

// De hoogtemeters die het vereenvoudigde profiel mist, gaan naar de flauwe klimmetjes.
function missing(P, hm) {
  const low = P.reduce((a, p, i) => { const d = i ? p[1] - P[i - 1][1] : 0; return a + (d > 0 && d / ((p[0] - P[i - 1][0]) * 1000) < 0.06 ? d : 0); }, 0);
  return low ? Math.min(2, Math.max(1, 1 + (hm - upOf(P)) / low)) : 1;
}

function solve(course, o) {
  const P = profile(course);
  const extra = missing(P, course.hm);
  const horn = course.short === 'Kitzbühel' ? { from: 208, share: o.finalShare || FINAL } : null;
  const at = [...new Set([...course.pts.flatMap((p) => [p[2], p[3], p[4]?.climb].filter((x) => x != null)), ...(o.more || [])])].sort((a, b) => a - b);
  let h = course.km / 25; let res; let frac;
  for (let i = 0; i < 4; i++) {
    frac = effort(h);
    const k = { ...frac, flat: frac.flat * (o.push || 1), climb: frac.climb * (o.push || 1) };
    res = ride(P, extra, at, { ...o, frac: k, final: horn && { ...horn, share: horn.share * (o.push || 1) } });
    h = res.total / 60;
  }
  // Stops op de posten: wat er vóór een punt ligt, telt mee. Aankomst op een post is vóór de stop.
  const posts = course.pts.filter((p) => p[0] === 'p').map((p) => p[2]);
  const time = (km) => res.out[at.indexOf(km)] + posts.filter((x) => x < km).length * o.stop;
  const pure = (km) => res.out[at.indexOf(km)];
  return { P, frac, horn: horn?.share, time, pure, ride: res.total, total: res.total + posts.length * o.stop };
}

// o: ftp, kg, stop (minuten per post), start ('7:00'), factor (uit je eigen ritten), finalShare (uit de Horn-test)
export function dayPlan(course, o) {
  const opt = { stop: course.stop, start: course.start, factor: 1, ...o };
  const mid = solve(course, opt);
  const fast = solve(course, { ...opt, push: 1.04, air: GROUP - 0.03 });
  const slow = solve(course, { ...opt, push: 0.95, air: ALONE });
  const s0 = mins(opt.start);
  // Een limiet op een pas geldt boven; andere klimmen tonen hoe laat je onderaan bent.
  const points = course.pts.map(([kind, name, km, top, x = {}]) => {
    const k = x.limit && top ? top : km;
    const p = { kind, name, km: x.at ?? km, about: !!x.about, max: x.max, top: k !== km, mid: s0 + mid.time(k), early: s0 + fast.time(k), late: s0 + slow.time(k) };
    const end = x.climb || (kind === 'k' ? top : null);
    if (end) {
      p.len = Math.round((end - km) * 10) / 10;
      p.gain = Math.round(altAt(mid.P, end) - altAt(mid.P, km));
      p.grade = (p.gain / (end - km)) / 10;
      p.mins = mid.pure(end) - mid.pure(km); // zonder een stop onderweg, zoals op de Gerlospass
    }
    if (x.limit) {
      p.limit = mins(x.limit); p.left = p.limit - p.mid; p.leftLate = p.limit - p.late;
      p.state = p.left < 0 ? 'laat' : p.leftLate < 0 ? 'krap' : 'ruim';
    }
    return p;
  });
  const limits = points.filter((p) => p.limit != null);
  const tight = limits.length ? limits.reduce((a, b) => (b.leftLate < a.leftLate ? b : a)) : null;
  return {
    points, tight, state: !tight ? null : limits.some((p) => p.state === 'laat') ? 'laat' : limits.some((p) => p.state === 'krap') ? 'krap' : 'ruim',
    total: { mid: mid.total, early: fast.total, late: slow.total }, end: { mid: s0 + mid.total, early: s0 + fast.total, late: s0 + slow.total },
    share: { flat: mid.frac.flat, climb: mid.frac.climb, final: mid.horn },
    posts: course.pts.filter((p) => p[0] === 'p').length,
  };
}

// Vanaf hoeveel watt per kilo je elke limiet haalt: just op een gewone dag, room ook op een mindere. Met jouw
// gewicht en stops. In tienden, naar boven afgerond; zegt dat iets anders dan state, dan in honderdsten (d is het aantal cijfers).
export function limitLevels(course, o) {
  const own = dayPlan(course, o); if (!own.tight) return null;
  const from = (good) => { let lo = 100; let hi = 700; const ok = (n) => good(dayPlan(course, { ...o, ftp: (n / 100) * o.kg })); if (!ok(hi)) return null;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ok(m)) hi = m; else lo = m; }
    return hi; };
  const just = from((p) => p.state !== 'laat'); const room = from((p) => p.state === 'ruim'); if (!just || !room) return null;
  const raw = Math.round((o.ftp / o.kg) * 100); const st = own.state;
  const fits = (n, a, b) => (st === 'laat' ? n < a : st === 'krap' ? n >= a && n < b : n >= b);
  const up = (n) => Math.ceil(n / 10) * 10; const near = Math.round((o.ftp / o.kg) * 10) * 10; const rough = fits(near, up(just), up(room));
  const [a, b] = rough ? [up(just), up(room)] : [just, room];
  const now = rough ? near : st === 'laat' ? Math.min(raw, a - 1) : st === 'ruim' ? Math.max(raw, b) : Math.max(a, Math.min(raw, Math.max(a, b - 1)));
  return { state: st, now: now / 100, just: a / 100, room: b / 100, d: rough ? 1 : 2, tight: own.tight, first: own.points.find((p) => p.state === 'laat') || null };
}

// Hoeveel minuten je onderweg bent op elk van deze kilometers, met je stops erbij: voor het profiel waar je overheen sleept.
export function minutesAt(course, o, kms) {
  const x = solve(course, { stop: course.stop, start: course.start, factor: 1, ...o, more: kms });
  return kms.map((km) => x.time(km));
}

// Klimtijden bij een paar niveaus in W/kg, in het tempo van de tocht zelf. Elke klim staat er één keer in.
export const LEVELS = [2, 2.5, 3, 3.5];
export function climbTable(course, o) {
  const all = [o, ...LEVELS.map((w) => ({ ...o, ftp: w * o.kg, finalShare: null }))].map((x) => dayPlan(course, x).points.filter((p) => p.mins));
  return all[0].map((p, i) => ({ name: p.name, times: all.map((l) => l[i].mins) })).filter((x, i, a) => a.findIndex((y) => y.name === x.name) === i);
}
// Klimtijd als minuten:seconden, afgerond: preciezer is het model niet.
export const climbTime = (m) => `${Math.max(1, Math.round(m))} min`;

// Wat scheelt het meest op het krapste punt? In minuten.
export function gains(course, o) {
  const base = dayPlan(course, o);
  if (!base.tight) return [];
  const i = base.points.indexOf(base.tight);
  const win = (x) => Math.round(dayPlan(course, { ...o, ...x }).points[i].left - base.tight.left);
  return [
    { what: 'Steeds in een groep blijven', min: win({ air: 0.22 }) },
    { what: '10 watt meer FTP', min: win({ ftp: o.ftp + 10 }) },
    { what: 'Twee minuten korter stoppen per post', min: win({ stop: Math.max(0, (o.stop ?? course.stop) - 2) }) },
  ].filter((x) => x.min > 0).sort((a, b) => b.min - a.min);
}

// Klopt het model bij jou? Vergelijk het met je eigen buitenritten van twee uur en langer.
// Zonder vermogensmeter komt de inspanning uit de belasting (bij intervals.icu dan uit je hartslag).
export function calibrate(acts, { ftp, kg }) {
  const list = [];
  for (const a of acts || []) {
    const km = (a.distance || 0) / 1000; const h = (a.moving_time || 0) / 3600; const hm = a.total_elevation_gain || 0;
    if (a.type !== 'Ride' || a.trainer || h < 2 || km < 40) continue;
    const intensity = a.icu_training_load ? Math.sqrt(a.icu_training_load / h / 100) : null;
    const watt = a.icu_average_watts || (intensity ? intensity * ftp * 0.93 : null);
    if (!watt || watt < ftp * 0.35 || watt > ftp) continue;
    // Een rond parcours met dezelfde hoogtemeters: klimmen en dalen van 5%, de rest vlak.
    const c = Math.min(km * 0.4, hm / 50);
    const v = (g, w) => Math.min(speed(w, g, kg + BIKE, ALONE), g < 0 ? 13.5 : 15) * 3.6;
    const est = (km - 2 * c) / v(0, watt) + c / v(0.05, watt * 1.2) + c / v(-0.05, watt * 0.3);
    list.push(h / est);
  }
  if (list.length < 3) return { n: list.length, factor: 1 };
  list.sort((a, b) => a - b);
  const med = list[Math.floor(list.length / 2)];
  return { n: list.length, raw: med, factor: Math.min(1.12, Math.max(0.92, med)) };
}

// Het vermogen waarmee je de Horn-test reed, als deel van je FTP. Na een hele dag gaat daar wat af.
export function hornShare(seconds, { ftp, kg }) {
  if (!seconds) return null;
  const v = 7100 / seconds;
  const watt = ((kg + BIKE) * 9.81 * (870 / 7100 + 0.0045) * v + 0.5 * 1.15 * ALONE * v ** 3) / 0.97;
  return Math.min(0.85, Math.max(0.55, (watt / ftp) * 0.92));
}

// Koolhydraten per uur op de dag zelf, en wat je nu op je lange ritten oefent.
export function food(totalMin, daysTo) {
  const h = totalMin / 60;
  const goal = h > 5 ? [70, 90] : h > 3 ? [60, 70] : [40, 60];
  const w = daysTo / 7;
  const now = w > 16 ? 40 : w > 10 ? 50 : w > 6 ? 60 : 70;
  return { goal, now: Math.min(now, goal[1]), total: goal.map((g) => Math.round((g * h) / 10) * 10), hours: h };
}

// De laatste meting van je gewicht in de wellness-gegevens van intervals.icu.
export const lastWeight = (list, upto) => (list || []).filter((w) => w.weight && w.id <= upto)
  .reduce((a, w) => (!a || w.id > a.date ? { value: w.weight, date: w.id } : a), null);

// Welk gewicht telt? Het nieuwste: een meting uit intervals.icu die later is dan wat je zelf invulde
// (ownAt) gaat voor, en andersom. Op dezelfde dag wint de meting. Is de meting die telt 30 dagen oud of
// ouder, dan krijgt hij old, zodat de app het erbij kan zeggen. Wat je zelf invulde, geldt als recent.
export function pickWeight({ known, own, ownAt, today }) {
  if (own && (!known || (ownAt && ownAt > known.date))) return { value: own, date: ownAt || null, own: true };
  if (!known) return null;
  return Date.parse(today) - Date.parse(known.date) < 30 * 864e5 ? known : { ...known, old: true };
}
