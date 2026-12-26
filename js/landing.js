// Landingspagina voor wie bergop.cc voor het eerst opent, en een kort openingsscherm.
// Bovenaan alle tochten en lopen als klimbordje (signs.js). Het profiel eronder is het echte
// schema voor de gekozen tocht: dezelfde engine als de app, met de standaard beschikbare tijd. Je seizoen, getekend als klim.

import { addDays, daysBetween, weekStart, localToday, dateNice, dayShort, dayLong, dow, toD } from './dates.js';
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
import { DEFAULT_SETTINGS, season, generateWeek, assess, adapt } from './engine.js';
import { make, fmtHours } from './workouts.js';
import { EVENTS } from './events.js';
import { h, s as svg, profileChart } from './ui.js';
import { versionLabel } from './version.js';
import { drawMountain } from './mountain.js';
import { dayPlan } from './dayplan.js';
import { courseFor } from './courses.js';
import { goalSign, ownSign } from './signs.js';
import { wordmark, brandB } from './brand.js';

const nextMonday = (t = localToday()) => (dow(t) === 0 ? t : addDays(weekStart(t), 7));
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const year = (d) => toD(d).getUTCFullYear();
const MONTH_LONG = { jan: 'januari', feb: 'februari', mrt: 'maart', apr: 'april', mei: 'mei', jun: 'juni', jul: 'juli', aug: 'augustus', sep: 'september', okt: 'oktober', nov: 'november', dec: 'december' };
const halfHours = (min) => { const x = Math.round(min / 30) / 2; const whole = Math.floor(x); return `${whole || ''}${x % 1 ? '½' : ''} uur`.trim(); };
const longMonth = (d) => dateNice(d).replace(/ (\w+)$/, (m, mo) => ` ${MONTH_LONG[mo] || mo}`);
const longDate = (d) => `${dayShort(d)} ${dateNice(d)} ${year(d)}`;
// Op de knoppen de herkenbare naam, zonder toevoegingen als "Cyclo" of "toerversie".
const chipName = (e) => e.name.replace(/ (Cyclo|Challenge|toerversie|Granfondo Alpes)$/, '');
const nl = (n) => n.toLocaleString('nl-NL');
const hoursText = (min) => {
  const hh = Math.floor(min / 60); const mm = Math.round((min % 60) / 5) * 5;
  return mm ? `${hh} uur ${mm}` : `${hh} uur`;
};

// ---------------------------------------------------------------- het schema

// Alleen tochten waar nog genoeg tijd voor is: minstens acht weken vanaf de start (met soon: twee).
function choices() {
  const start = nextMonday();
  return EVENTS.filter((e) => e.date >= addDays(start, e.soon ? 14 : 56));
}

function settingsFor(ev, r) {
  const start = nextMonday();
  return {
    ...structuredClone(DEFAULT_SETTINGS),
    eventName: ev.name, eventShort: ev.short, eventSport: ev.sport || 'Ride', eventDate: ev.date, eventKm: r.km, eventHm: r.hm ?? '',
    summitName: r.summit?.name ?? ev.summit?.name ?? '', summitAlt: r.summit?.alt ?? ev.summit?.alt ?? null,
    mids: [], planStart: start, kidsAnchor: start, injury: { on: false, kind: 'rug', name: '' },
  };
}

function planFor(ev, r) {
  const st = settingsFor(ev, r);
  return season(st).map((w) => {
    let min = 0; const { days } = generateWeek(w, st, 1);
    for (const d of days) {
      for (const x of d.sessions) {
        if (x.slot !== 'ride') continue;
        const m = make(x.spec);
        if (m.kind !== 'event') min += m.minutes || 0;
      }
    }
    return { ...w, min, days };
  });
}

// Een training in gewone woorden: "Sweet spot 3x10' (binnen)" wordt "Sweet spot 3 × 10 minuten".
export const plain = (w) => w.name.replace(/ \((binnen|ramp)\)/g, '').replace(/^Oefenrit voor de FTP-test/, 'Oefenen voor de test van je niveau').replace(/^(FTP-test|Drempeltest)/, 'Test van je niveau').replace(/^Horn-test/, 'Lange klimtest').replace(/^Gym: .*/, 'Krachttraining').replace(/^Openers/, 'Losrijden met korte versnellingen').replace(/^Z2 duur/, 'Rustige duurrit')
  .replace(/^HIIT .*/, 'Korte, felle intervallen').replace(/(\d+)x(\d+)'/, '$1 × $2 minuten').replace(/ (\d+u\d*|\d+')(?= met|,|$)/, '');

// Wat er op een dag in je schema staat. null = de dag van je tocht of loop zelf.
export function dayLine(plan, date) {
  const w = plan.find((x) => date >= x.start && date <= addDays(x.start, 6));
  const list = w?.days.find((d) => d.date === date)?.sessions || [];
  const x = list.find((k) => k.slot === 'ride') || list[0];
  if (!x) return { week: w, name: 'Rustdag', min: 0 };
  const m = make(x.spec);
  return m.kind === 'event' ? null : { week: w, name: plain(m), min: m.minutes || 0 };
}

// ---------------------------------------------------------------- de dag zelf

// Een dagdeel, geen kloktijd: hoe laat je vertrekt weet Bergop hier nog niet.
export const dayPart = (min) => (min < 720 ? 'in de ochtend' : min < 840 ? 'aan het begin van de middag' : min < 960 ? 'halverwege de middag' : min < 1080 ? 'aan het eind van de middag' : 'in de avond');
// Het beeld van de dag: jij onderaan de laatste klim. Hoe laat dat is, zeggen we alleen met eigen cijfers;
// zonder die cijfers doen we geen aanname over hoe sterk iemand is.
export function arrival(course, own = null) {
  const last = course.pts.find((x) => x[1] === 'Voet van de Horn') || course.pts.filter((x) => x[0] === 'k').pop();
  if (!last) return null;
  const where = last[1] === 'Voet van de Horn' ? 'onderaan de Kitzbüheler Horn' : `onderaan de ${last[1]}`;
  if (!own) return { time: '', where, basis: 'Klaar voor de laatste klim.' };
  const at = dayPlan(course, own).points.filter((x) => x.name === last[1]).pop();

  return { time: dayPart(at.mid), where,
    basis: `Geschat met jouw FTP en gewicht${course.lastStart ? ', als je vroeg vertrekt' : ''}.` };
}

// ---------------------------------------------------------------- het klimprofiel

const PH_SHORT = { basis: 'Basis', opbouw: 'Opbouw', specifiek: 'Specifiek', taper: 'Taper', race: '' };

export function climb(weeks, ev, host) {
  const W = host.clientWidth || 300;
  const small = W < 640;
  const H = small ? 236 : 360;
  const depth = small ? 7 : 11;
  const padL = 2; const padR = depth + 4;
  const top = small ? 58 : 74; const base = H - (small ? 40 : 46);
  const n = weeks.length;
  const total = weeks.reduce((t, w) => t + w.min, 0) || 1;
  const segW = (W - padL - padR) / n;
  const X = (i) => padL + i * segW;
  let acc = 0;
  const cum = [0, ...weeks.map((w) => (acc += w.min))];
  const Y = (c) => base - (c / total) * (base - top);

  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'climb', role: 'img',
    'aria-label': `Je schema als klim: ${n} weken, samen ${hoursText(total)} ${ev.sport === 'Run' ? 'trainen' : 'fietsen'}, naar ${ev.name} op ${longDate(ev.date)}.` });
  const g = svg('g', { class: 'climb-draw' });
  root.append(g);

  // Grondlijn en weekstreepjes.
  g.append(svg('line', { x1: 0, x2: W, y1: base + 0.5, y2: base + 0.5, class: 'climb-ground' }));
  for (let i = 0; i < n; i++) {
    const w = weeks[i];
    const x0 = X(i); const x1 = X(i + 1);
    const y0 = Y(cum[i]); const y1 = Y(cum[i + 1]);
    const ph = `ph-${w.phase}${w.recovery ? ' rest' : ''}`;
    // Voorkant: de week, in de kleur van zijn fase.
    g.append(svg('path', { d: `M${x0},${base}L${x0},${y0}L${x1},${y1}L${x1},${base}Z`, class: `cf ${ph}` }));
    // Bovenkant: de weg, iets lichter, schuin naar achteren.
    g.append(svg('path', { d: `M${x0},${y0}L${x1},${y1}L${x1 + depth},${y1 - depth}L${x0 + depth},${y0 - depth}Z`, class: `ct ${ph}` }));
    // Uren per week in het segment, als er plek is (zoals de procenten op een klimprofiel).
    if (segW >= 21 && w.min >= 60) {
      const tx = x0 + segW / 2 + 3; const ty = base - 8;
      g.append(svg('text', { x: tx, y: ty, class: 'cw', transform: `rotate(-90 ${tx} ${ty})` }, fmtHours(w.min)));
    }
  }
  // Rechterzijkant van de top.
  const yEnd = Y(total);
  g.append(svg('path', { d: `M${X(n)},${base}L${X(n)},${yEnd}L${X(n) + depth},${yEnd - depth}L${X(n) + depth},${base - depth}Z`, class: 'cs' }));

  // Fasen onder de grond.
  let i0 = 0;
  for (let i = 1; i <= n; i++) {
    if (i < n && weeks[i].phase === weeks[i0].phase) continue;
    const p = weeks[i0].phase; const span = (i - i0) * segW;
    if (PH_SHORT[p] && span > (small ? 34 : 44)) {
      g.append(svg('text', { x: X(i0) + 1, y: base + (small ? 17 : 20), class: 'cp' }, PH_SHORT[p]));
      g.append(svg('text', { x: X(i0) + 1, y: base + (small ? 31 : 36), class: 'cpn' }, `${i - i0} wk`));
    }
    i0 = i;
  }
  // Start en top.
  const fx = X(n) + depth / 2; const fy = yEnd - depth / 2;
  const flag = svg('g', { class: 'climb-flag' },
    svg('line', { x1: fx, x2: fx, y1: fy, y2: fy - (small ? 40 : 52), class: 'pole' }),
    svg('path', { d: `M${fx},${fy - (small ? 40 : 52)}l15,6l-15,6z`, class: 'pen' }),
    svg('text', { x: fx - 8, y: fy - (small ? 30 : 38), class: 'fl', 'text-anchor': 'end' }, ev.finish || ev.summit?.name || ev.short),
    svg('text', { x: fx - 8, y: fy - (small ? 16 : 20), class: 'fd', 'text-anchor': 'end' }, `${dayShort(ev.date)} ${dateNice(ev.date)}`));
  root.append(flag);

  return { root };
}

// ---------------------------------------------------------------- de pagina

const PHOTOS = {
  afloop: 'img/land/afzien.webp',
  afloopM: 'img/land/afzien-m.webp',
};
// Telefoons krijgen een kleinere versie van dezelfde foto.
const photo = (name, alt) => h('picture', {},
  h('source', { media: '(max-width: 500px)', srcset: PHOTOS[`${name}M`] }),
  h('img', { src: PHOTOS[name], alt, loading: 'lazy', decoding: 'async' }));

// Adres van de kudo-Worker bij Cloudflare (worker/kudo-worker.js). Leeg = geen formulier.
// Staat het adres erin, zet het dan ook in connect-src van de CSP in index.html.
const KUDO_URL = '';

// Rolodex: één kaartje tegelijk, met een rugnummer, dat om de paar seconden omslaat naar de
// volgende renner. Tikken slaat zelf om. Stilstaand als hij niet in beeld is of als je erboven
// hangt; zonder animatie bij "minder beweging".
function rolodex() {
  let list = []; let i = 0; let timer = 0; let visible = false; let hover = false; let busy = false;
  const num = h('span', { class: 'l-rolo-n' });
  const name = h('b', { class: 'l-rolo-name' });
  const goal = h('span', { class: 'l-rolo-goal' });
  const card = h('button', { class: 'l-rolo-card', type: 'button', 'aria-live': 'polite', onclick: () => { step(1); restart(); } },
    h('span', { class: 'l-rolo-rings', 'aria-hidden': 'true' }), num, name, goal);
  const count = h('p', { class: 'l-rolo-count' });
  const el = h('div', { class: 'l-rolo', hidden: true }, h('div', { class: 'l-rolo-stack' }, card), count);
  const fill = () => {
    const k = list[i];
    num.textContent = `Nº ${i + 1}`;
    name.textContent = k.name;
    goal.textContent = k.goal || '';
    card.setAttribute('aria-label', `${k.name}${k.goal ? `, ${k.goal}` : ''}. Tik voor de volgende.`);
    count.textContent = list.length > 1 ? `${i + 1} van ${list.length} renners` : '1 renner';
  };
  function step(d) {
    if (list.length < 2 || busy) return;
    if (still()) { i = (i + d + list.length) % list.length; fill(); return; }
    busy = true;
    card.classList.add('out');
    setTimeout(() => {
      i = (i + d + list.length) % list.length; fill();
      card.classList.remove('out'); card.classList.add('in');
      void card.offsetWidth; // eerst de begin-stand neerzetten, dan terugdraaien naar plat
      card.classList.remove('in');
      setTimeout(() => { busy = false; }, 260);
    }, 230);
  }
  function restart() {
    clearInterval(timer); timer = 0;
    if (list.length > 1 && visible && !hover) timer = setInterval(() => step(1), still() ? 5000 : 3200);
  }
  card.addEventListener('pointerenter', () => { hover = true; restart(); });
  card.addEventListener('pointerleave', () => { hover = false; restart(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; restart(); }, { threshold: 0.4 }).observe(el);
  } else visible = true;
  return {
    el,
    set(l) { list = l; i = Math.floor(Math.random() * l.length); fill(); el.hidden = false; restart(); },
  };
}

// Twee velden en een knop. Een verborgen derde veld vangt spambots (mensen zien het niet).
function kudoForm() {
  const name = h('input', { id: 'k-name', type: 'text', maxlength: 30, autocomplete: 'given-name', required: true });
  const goal = h('input', { id: 'k-goal', type: 'text', maxlength: 40, list: 'k-goals', required: true, placeholder: 'Bijvoorbeeld Marmotte' });
  const trap = h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', class: 'l-trap', 'aria-hidden': 'true' });
  const btn = h('button', { class: 'l-btn primary', type: 'submit' }, 'Geef een kudo');
  const msg = h('p', { class: 'l-kmsg', role: 'status' });
  const goals = h('datalist', { id: 'k-goals' }, ...EVENTS.map((e) => h('option', { value: chipName(e) })));
  return h('form', { class: 'l-kform', noValidate: true, onsubmit: async (e) => {
    e.preventDefault();
    msg.className = 'l-kmsg';
    if (name.value.trim().length < 2) { msg.textContent = 'Vul je naam in.'; msg.classList.add('bad'); name.focus(); return; }
    if (goal.value.trim().length < 2) { msg.textContent = 'Vul je doel in.'; msg.classList.add('bad'); goal.focus(); return; }
    btn.disabled = true; msg.textContent = 'Versturen…';
    try {
      const r = await fetch(KUDO_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.value, goal: goal.value, website: trap.value }) });
      const out = await r.json().catch(() => ({}));
      if (!r.ok || !out.ok) throw new Error(out.error || 'Versturen lukte niet. Probeer het later nog eens.');
      msg.textContent = `Dank je, ${name.value.trim()}! Je komt in het peloton zodra Ketje je kudo heeft gezien.`;
      msg.classList.add('good'); name.value = ''; goal.value = '';
    } catch (err) {
      msg.textContent = err.message === 'Failed to fetch' ? 'Geen verbinding. Probeer het later nog eens.' : err.message;
      msg.classList.add('bad');
    } finally { btn.disabled = false; }
  } },
    h('p', { class: 'l-kform-t' }, 'Ook in het peloton?'),
    h('div', { class: 'l-kfields' },
      h('label', { class: 'l-kfield', for: 'k-name' }, h('span', {}, 'Je naam'), name),
      h('label', { class: 'l-kfield', for: 'k-goal' }, h('span', {}, 'Je doel'), goal)),
    trap, goals, btn, msg,
    h('p', { class: 'l-kudos-s small' }, 'Je naam en doel komen op deze openbare pagina, na een korte controle.'));
}

// Voorbeeld uit het schema zelf: de eerste kwaliteitstraining binnen in de opbouwfase.
function sampleWorkout(ev, r) {
  const st = settingsFor(ev, r);
  const w = season(st).find((x) => x.phase === 'opbouw' && !x.recovery && !x.ftpTest && !x.mid);
  if (!w) return null;
  for (const d of generateWeek(w, st, 1).days) {
    for (const x of d.sessions) {
      if (x.slot === 'ride' && x.spec.indoor && /sweetspot|threshold|tempo/.test(x.spec.fn)) {
        try { return { date: d.date, day: d, w: make(x.spec) }; } catch { return null; }
      }
    }
  }
  return null;
}

// Dezelfde training, en wat de coach ervan maakt als het tegenzit. Het zijn de echte regels uit de app.
function tryOut(sample) {
  const CASES = [
    ['Geen goede dag?', { sleepH: 4.8 }, 'Weinig slaap, stress of zware benen: vandaag houden we het rustig.'],
    ['Pijn aan je knie?', { rug: 8, label: 'knie' }, 'Je knie doet echt pijn. Vandaag geen training; morgen vraagt de app hoe het gaat.'],
  ];
  let on = -1;
  const why = h('p', { class: 'l-try-why', role: 'status' });
  const old = h('p', { class: 'l-try-old' }); const name = h('p', { class: 'l-today-n' });
  const len = h('p', { class: 'l-today-m' }); const prof = h('div', { class: 'l-try-prof' });
  const btns = CASES.map(([label], i) => h('button', { type: 'button', class: 'l-try-b', 'aria-pressed': 'false', onclick: () => { on = on === i ? -1 : i; draw(true); } }, label));
  const draw = (animate) => {
    const c = CASES[on]; let w = sample.w;
    if (c) {
      const out = adapt(sample.day, assess(c[1]), c[1].rug ?? null);
      w = out?.ride ? make(out.ride) : null;
    }
    btns.forEach((b, i) => { b.setAttribute('aria-pressed', String(i === on)); });
    old.replaceChildren(...(c ? [h('span', { class: 'sr' }, 'Eerst: '), h('s', {}, plain(sample.w))] : []));
    old.hidden = !c;
    name.textContent = w ? plain(w) : 'Rustdag';
    len.textContent = w ? `${fmtHours(w.minutes)} op de trainer` : 'Eerst beter worden';
    prof.replaceChildren(...(w ? [profileChart(w.blocks)] : []));
    why.textContent = c ? c[2] : 'Dit staat er gepland. Tik op een knop en kijk wat de coach doet.';
    if (animate && !still()) { prof.classList.remove('go'); void prof.offsetWidth; prof.classList.add('go'); }
  };
  draw(false);
  return h('div', { class: 'l-try' },
    h('div', { class: 'l-try-bs' }, btns),
    h('figure', { class: 'l-today' },
      h('figcaption', {}, h('span', { class: 'l-today-d' }, cap(dayLong(sample.date))), h('span', { class: 'l-tag' }, 'Voorbeeld')),
      old, name, len, prof, why));
}

export function showLanding({ onStart, onDemo, onLogin, ready = Promise.resolve() }) {
  const list = choices();
  let ev = list.find((e) => e.short === 'Amstel') || list[0];
  let r = ev?.routes.find((x) => x.km === 240) || ev?.routes[0];

  let plan = [];
  let shown = false;
  document.body.classList.add('is-landing');
  // De balk van de telefoon kleurt mee met de donkere kop.
  const bars = [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => [m, m.content]);
  const paintBar = (on) => bars.forEach(([m, was]) => { m.content = on ? '#1f2a2c' : was; });
  paintBar(true);
  window.scrollTo(0, 0);

  const close = (fn, pick = true) => () => {
    document.body.classList.remove('is-landing');
    paintBar(false);
    page.remove();
    removeEventListener('resize', onResize);
    if (pick) fn?.(ev, r); else fn?.();
  };

  // ---- de bordjes: elke tocht en loop, in twee rijen. Samen één keuze.
  const signs = new Map();
  const arrow = (row, dir, name, d) => h('button', { type: 'button', class: `l-arrow ${dir < 0 ? 'prev' : 'next'}`, 'aria-label': name,
    onclick: () => row.scrollBy({ left: dir * Math.max(200, row.clientWidth * 0.75), behavior: still() ? 'auto' : 'smooth' }) },
  svg('svg', { viewBox: '0 0 24 24', width: 24, height: 24, 'aria-hidden': 'true' },
    svg('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })));
  const rows = [['Fietsen', list.filter((e) => e.sport !== 'Run')], ['Hardlopen', list.filter((e) => e.sport === 'Run')]]
    .filter(([, evs]) => evs.length).map(([label, evs], n) => {
      const el = h('div', { class: 'l-row', role: 'group', 'aria-label': label });
      // Met het toetsenbord: Tab gaat naar je keuze, de pijltjes naar het bord ernaast.
      el.addEventListener('keydown', (k) => {
        const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[k.key]; const all = [...signs.values()].map((x) => x.el); const at = all.indexOf(k.target);
        if (!dir || at < 0) return;
        k.preventDefault(); const to = all[(at + dir + all.length) % all.length]; to.click(); to.focus({ preventScroll: true });
      });
      evs.forEach((e, i) => {
        const x = goalSign(e, i + n * 5, { role: 'radio', 'aria-checked': 'false', onclick: () => { if (e === ev) return; ev = e; r = e.routes[0]; update(true); } });
        signs.set(e, x); el.append(x.el);
      });
      el.append(ownSign(close(onStart, false)));
      const prev = arrow(el, -1, `${label}: vorige bordjes`, 'M15 5l-7 7 7 7'); const next = arrow(el, 1, `${label}: volgende bordjes`, 'M9 5l7 7-7 7');
      // Aan het begin of eind gaat die pijl weg.
      const ends = () => { prev.disabled = el.scrollLeft < 4; next.disabled = el.scrollLeft > el.scrollWidth - el.clientWidth - 4; };
      el.addEventListener('scroll', () => { ends(); if (evs.includes(ev)) aim(); }, { passive: true });
      return { evs, el, ends, head: h('p', { class: 'l-row-t', 'aria-hidden': 'true' }, label), wrap: h('div', { class: 'l-rowbox' }, el, prev, next) };
    });
  // Het gekozen bord helemaal in beeld, als het dat niet al is.
  const reveal = (center) => {
    const x = rows.find((k) => k.evs.includes(ev)); const el = signs.get(ev)?.el;
    if (!x || !el?.isConnected) return;
    const a = el.getBoundingClientRect(); const b = x.el.getBoundingClientRect();
    if (!center && a.left >= b.left + 16 && a.right <= b.right - 16 && aim().under) return;
    x.el.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: still() || !shown ? 'auto' : 'smooth' });
  };

  // De afstanden hangen onder het gekozen bord: de middelste knop (bij een even aantal het midden van de rij) onder
  // het midden van het bord. Aan de rand van het scherm schuiven ze net genoeg op om heel in beeld te blijven.
  const aim = () => {
    const kids = [...routes.children]; const el = signs.get(ev)?.el; const width = routes.clientWidth;
    if (!kids.length || !el?.isConnected || !width) return { under: true };
    const from = kids[0].offsetLeft; const last = kids[kids.length - 1]; const all = last.offsetLeft + last.offsetWidth - from;
    const m = kids[(kids.length - 1) / 2]; const mid = m ? m.offsetLeft + m.offsetWidth / 2 - from : all / 2;
    const a = el.getBoundingClientRect(); const want = a.left + a.width / 2 - routes.getBoundingClientRect().left - mid;
    const edge = 20; const room = width - 2 * edge - all;
    // Past de rij niet op het scherm, dan begint hij links en veeg je verder.
    routes.style.paddingRight = `${edge}px`; routes.style.paddingLeft = `${room < 0 ? edge : Math.min(Math.max(want, edge), edge + room)}px`;
    return { under: room < 0 || (want >= edge && want <= edge + room) };
  };

  const lastSign = h('div', { class: 'l-close-s', inert: '', 'aria-hidden': 'true' });
  const routes = h('div', { class: 'l-routes', role: 'radiogroup', 'aria-label': 'Afstand' });
  const title = h('h2', { class: 'l-ride' });
  const meta = h('p', { class: 'l-meta' });
  const sum = h('p', { class: 'l-sum' });
  const peak = h('div', { class: 'l-peak' });
  const count = h('p', { class: 'l-count' });
  const when = h('p', { class: 'l-when' });
  const basis = h('p', { class: 'l-basis' });
  // Je seizoen in je vinger: sleep langs de berg en zie elke dag van het schema. Met het toetsenbord via dezelfde schuif.
  const slide = h('input', { type: 'range', class: 'l-slide', min: 0, max: 1, step: 1, value: 0, 'aria-label': 'Loop door je schema, dag voor dag' });
  const dayW = h('p', { class: 'l-dw' }); const dayN = h('p', { class: 'l-dn' });
  const nowBox = h('div', { class: 'l-now' }, dayW, dayN);
  const hint = h('p', { class: 'l-hint' });
  let mt = null; let ride = 0; let touched = false;
  // Het doel dat je ziet, gaat altijd mee naar je plan. Daar kun je het nog wijzigen.
  const startBtn = (cls) => h('button', { class: `l-btn primary ${cls || ''}`, onclick: close(onStart) }, 'Maak mijn schema');
  const demoBtn = () => h('button', { class: 'l-demo', onclick: close(onDemo) }, 'Bekijk eerst de demo');

  // ---- de balk onderaan: je keuze, en de startknop altijd bij je duim
  const goN = h('b', {}); const goA = h('span', { class: 'l-go-a' }); const goB = h('span', { class: 'l-go-b' });
  const goS = h('span', { class: 'sr' }, 'Bekijk het schema');
  const goT = h('button', { type: 'button', class: 'l-go-t', onclick: () => (go.classList.contains('up') ? page : planBox).scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' }) },
      goN, h('span', { class: 'l-go-x' }, goA, goB, goS),
      svg('svg', { viewBox: '0 0 24 24', width: 22, height: 22, 'aria-hidden': 'true' },
        svg('path', { d: 'M12 4v15M5 12l7 7 7-7', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })));
  const go = h('div', { class: 'l-go' }, goT, startBtn());

  // Bij de bordjes telt de balk af. Verderop staat dat getal al bij het schema en noemt de balk je tocht.
  const drawGo = () => {
    const up = go.classList.contains('up'); const days = daysBetween(localToday(), ev.date);
    goN.textContent = String(days); goN.hidden = up;
    goA.textContent = up ? chipName(ev) : `${days === 1 ? 'dag' : 'dagen'} tot ${chipName(ev)}`;
    goB.textContent = `${plan.length} weken trainen, ${nl(r.km)} km`;
  };

  // De afstanden hangen onder de rij waarin je koos. Wissel je van rij, dan glijden de rijen naar hun nieuwe plek.
  const placeRoutes = () => {
    const x = rows.find((k) => k.evs.includes(ev)); if (!x || x.wrap.nextSibling === routes) return;
    const parts = rows.flatMap((k) => [k.head, k.wrap]); const was = parts.map((p) => p.offsetTop);
    x.wrap.after(routes);
    if (!shown || still()) return;
    parts.forEach((p, i) => { const d = was[i] - p.offsetTop; if (d) p.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.7,.2,1)' }); });
    routes.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
  };

  const drawPicks = () => {
    for (const [e, x] of signs) {
      x.el.classList.toggle('on', e === ev); x.el.setAttribute('aria-checked', String(e === ev)); x.el.tabIndex = e === ev ? 0 : -1;
      x.setKm((e === ev ? r : e.routes[0]).km);
    }
    for (const x of rows) x.ends();
    placeRoutes();
    routes.setAttribute('aria-label', `Afstand voor ${ev.name}`);
    const had = routes.contains(document.activeElement);
    routes.replaceChildren(...ev.routes.map((x) => h('button', {
      class: `l-route${x === r ? ' on' : ''}`, role: 'radio', 'aria-checked': x === r ? 'true' : 'false',
      onclick: () => { if (x === r) return; r = x; update(true); },
    }, x.label ? `${x.label} ${nl(x.km)} km` : `${nl(x.km)} km`)));
    aim();
    if (had) routes.querySelector('.on')?.focus({ preventScroll: true });
  };

  // Dag i van het schema: jij op de berg, het aantal dagen tot je doel en wat je die dag doet.
  const showDay = (i, { text = true } = {}) => {
    const last = Number(slide.max); const date = addDays(plan[0].start, i);
    mt.place(i / last); slide.value = i;
    const n = daysBetween(i ? date : localToday(), ev.date);
    count.replaceChildren(h('b', {}, String(n)), h('span', {}, `${n === 1 ? 'dag' : 'dagen'} tot ${chipName(ev)}`));
    if (!text) return;
    // Aan het begin staat je eerste training, ook als het schema met een rustdag opent.
    let k = 0; if (!i) while (k < 6 && dayLine(plan, addDays(date, k))?.name === 'Rustdag') k++;
    const on = addDays(date, k); const d = dayLine(plan, on); const big = `${cap(dayLong(on))} ${longMonth(on)}`;
    dayW.textContent = !d ? big : i ? `${big}, week ${d.week.number} van ${plan.length}` : `Je eerste training, ${dayLong(on).toLowerCase()} ${longMonth(on)}`;
    dayN.textContent = d ? `${d.name}${d.min ? `, ${fmtHours(d.min)}` : ''}` : `${chipName(ev)}. Hier deed je het voor.`;
    slide.setAttribute('aria-valuetext', `${dayW.textContent}: ${dayN.textContent}`);
  };
  // Eén keer het hele seizoen in een paar tellen: van vandaag naar de top, en weer terug naar het begin.
  const play = (ms) => {
    if (still()) return;
    const last = Number(slide.max); const t0 = performance.now(); const back = 450; const hold = 500;
    const step = (now) => {
      const e = Math.max(0, now - t0);
      const f = e < ms ? 1 - (1 - e / ms) ** 2.2 : e < ms + hold ? 1 : Math.max(0, 1 - (e - ms - hold) / back);
      const end = e >= ms + hold + back;
      // Onderweg telt alleen het getal; de tekst staat stil bij de top en aan het begin.
      const top = f === 1; nowBox.classList.toggle('going', !top && !end);
      showDay(Math.round(f * last), { text: top || end });
      if (!end) ride = requestAnimationFrame(step);
    };
    cancelAnimationFrame(ride); ride = requestAnimationFrame(step);
  };
  const grab = (i) => { cancelAnimationFrame(ride); nowBox.classList.remove('going'); touched = true; showDay(i); };
  slide.addEventListener('input', () => grab(Number(slide.value)));
  // De hele berg is de schuif, niet alleen het bolletje.
  let down = false;
  const drag = (e) => grab(Math.round(mt.fracAt(e.clientX) * Number(slide.max)));
  peak.addEventListener('pointerdown', (e) => { if (e.button) return; down = true; try { peak.setPointerCapture(e.pointerId); } catch { /* al losgelaten */ } drag(e); });
  peak.addEventListener('pointermove', (e) => { if (down) drag(e); });
  for (const k of ['pointerup', 'pointercancel']) peak.addEventListener(k, () => { down = false; });

  // De berg staat op een telefoon onder de bordjes. De rit speelt zich af zodra je hem ziet, één keer per keuze.
  let inView = false; let waiting = false;
  const ridePeak = () => { if (!waiting || !inView || !shown) return; waiting = false; play(touched ? 1100 : 2200); };

  const drawPeak = () => {
    cancelAnimationFrame(ride); nowBox.classList.remove('going');
    mt = drawMountain({ t: localToday(), plan, s: settingsFor(ev, r) });
    peak.replaceChildren(mt.svg, slide);
    hint.textContent = `Sleep over het profiel en bekijk elke dag van dit schema.${mt.hours ? ' De cijfers zijn je trainingsuren per week.' : ''}`;
    slide.max = daysBetween(plan[0].start, ev.date);
    showDay(0);
    const day = `${cap(dayLong(ev.date))} ${longMonth(ev.date)}`;
    const c = courseFor(ev.short, r.km); const a = c && arrival(c);
    when.textContent = a ? `${day} sta je ${a.where}, klaar voor de laatste klim.` : `${day} sta je aan de start.`;
    basis.textContent = a ? 'Vul straks je FTP en gewicht in, dan zie je ook hoe laat je daar ongeveer bent.' : '';
    basis.hidden = !a;
  };

  const update = (animate) => {
    plan = planFor(ev, r);
    drawPicks(); drawPeak();
    drawGo();
    const big = goalSign(ev, 2, { tabindex: '-1' }); big.setKm(r.km); lastSign.replaceChildren(big.el);
    title.textContent = ev.name;
    meta.textContent = [longDate(ev.date), `${nl(r.km)} km`, r.hm ? `${nl(r.hm)} hm` : null,
      ev.summit ? (ev.summit.alt ? `top ${ev.summit.name} ${nl(ev.summit.alt)} m` : ev.summit.name) : null].filter(Boolean).join(', ');
    const hard = Math.max(...plan.map((w) => w.min));
    // Afgerond op een half uur: niemand denkt in "89 uur 40".
    const nTrain = plan.filter((w) => w.phase !== 'race').length || 1;
    const avg = plan.filter((w) => w.phase !== 'race').reduce((t, w) => t + w.min, 0) / nTrain;
    const startLong = `${dayLong(plan[0].start)} ${longMonth(plan[0].start)}`;
    sum.textContent = `${plan.length} weken trainen, vanaf ${startLong}. Gemiddeld ${halfHours(avg)} per week ${ev.sport === 'Run' ? 'lopen en rustig fietsen' : 'op de fiets'}, in de zwaarste week ${halfHours(hard)}.`;
    waiting = true;
    if (!animate) return;
    reveal(false); ridePeak();
  };

  let rz = 0;
  const onResize = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { for (const x of rows) x.ends(); aim(); }); };
  addEventListener('resize', onResize);

  const sample = list.length ? sampleWorkout(ev, r) : null; // voor "Geen goede dag?"

  // Het peloton: kudo's uit kudos.txt in de repo ("naam, doel" per regel) als rolodex.
  // Zonder namen blijft het blok weg. Alleen textContent, dus een naam kan geen HTML zijn.
  // Met KUDO_URL ingesteld staat er ook een formulier onder: naam en doel gaan naar de
  // Worker, en na goedkeuring in de rolodex.
  const rolo = rolodex();
  const kform = KUDO_URL ? kudoForm() : null;
  const kudos = h('section', { class: 'l-kudos', hidden: !kform },
    h('h2', { class: 'l-h2' }, 'Het peloton.'),
    h('p', { class: 'l-kudos-s' }, 'Wie met Bergop naar de top trainde.'),
    rolo.el,
    kform);
  fetch('kudos.txt', { cache: 'no-cache' }).then((x) => (x.ok ? x.text() : '')).then((txt) => {
    const seen = new Set();
    const names = txt.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
      .map((l) => { const [n, ...g] = l.split(','); return { name: n.trim().slice(0, 30), goal: g.join(',').trim().slice(0, 40) }; })
      .filter((k) => k.name && !seen.has(k.name.toLowerCase()) && seen.add(k.name.toLowerCase()));
    if (!names.length) return;
    rolo.set(names);
    kudos.hidden = false;
  }).catch(() => {});

  const planBox = h('section', { class: 'l-plan', 'aria-label': 'Het schema voor dit doel' },
    h('div', { class: 'l-plan-h' }, title, meta),
    peak,
    h('div', { class: 'l-day-t' }, count, nowBox, hint),
    h('div', { class: 'l-plan-t' },
      h('div', { class: 'l-goal' }, when, basis),
      h('div', {},
        sum,
        h('p', { class: 'l-note' }, 'Dit is het echte schema voor dit doel, met de standaard tijd per dag. Hoeveel tijd jij hebt, stel je straks zelf in.'),
        demoBtn())));
  // De pagina eindigt waar ze begon: op de muur, met alleen het bord dat je koos.
  const last = h('section', { class: 'l-close' }, h('div', { class: 'l-close-in' },
    h('div', { class: 'l-close-t' },
      h('h2', { class: 'l-h1' }, 'Op naar de top.'),
      h('div', { class: 'l-cta' }, startBtn('big')), demoBtn()),
    lastSign));

  const page = h('div', { id: 'landing', class: 'landing' },
    h('div', { class: 'l-top' },
      h('header', { class: 'l-bar' },
        h('span', { class: 'l-logo' }, wordmark()),
        h('button', { class: 'l-skip', onclick: close(onLogin) }, 'Inloggen')),
      h('p', { id: 'l-version', class: 'l-version', role: 'status', hidden: true }), // gevuld door app.js bij een oude kopie
      h('div', { class: 'l-head' },
        h('h1', { class: 'l-h1' }, 'Met je conditie ', wordmark({ run: true })),
        h('p', { class: 'l-lead' }, 'Kies je bordje (je doel) of ',
          h('button', { type: 'button', class: 'l-own', onclick: close(onStart, false) }, 'maak er zelf een aan'), ' en train naar je eigen top.')),
      h('div', { class: 'l-wall', role: 'radiogroup', 'aria-label': 'Kies je tocht of loop' }, rows.flatMap((x) => [x.head, x.wrap]))),

    planBox,

    h('section', { class: 'l-photo l-afloop' },
      photo('afloop', 'Uitgeputte renner met modder op zijn gezicht'),
      h('div', { class: 'l-photo-t' },
        h('h2', { class: 'l-h2' }, 'Vermoeid of geblesseerd? Het plan schakelt terug.'))),
    h('section', { class: 'l-band' },
      // Eerst zien en tikken, dan pas lezen.
      sample ? tryOut(sample) : null,
      h('div', { class: 'l-copy' },
        h('p', {}, 'Aan je horloge ziet Bergop hoe je sliep en of je hersteld bent. Is het te veel, dan doe je het vandaag rustiger aan.'),
        h('p', {}, 'Geen horloge? Dan train je gewoon je schema, alleen past de coach het niet aan op je slaap en herstel.'),
        h('p', { class: 'l-fine' }, 'Bergop is geen arts of fysiotherapeut. Bij pijn die blijft of erger wordt: laat het nakijken.'))),

    h('section', { class: 'l-band l-steps-b' },
      h('h2', { class: 'l-h2' }, 'Zo begin je.'),
      h('ol', { class: 'l-steps' },
        h('li', {}, h('b', {}, 'Kies je tocht of loop'), h('span', {}, 'Uit de bordjes, of vul je eigen doel in.')),
        h('li', {}, h('b', {}, 'Bekijk je plan'), h('span', {}, 'Zeg hoeveel tijd je hebt en je ziet meteen je weken en je eerste training. Zonder account.')),
        h('li', {}, h('b', {}, 'Koppel je horloge'), h('span', {}, 'Mag later. Via intervals.icu, een gratis dienst, staan je trainingen op je Garmin of Wahoo of in MyWhoosh, en kijkt de coach elke week terug. Je hartslagband en vermogensmeter tellen vanzelf mee.'))),
      h('p', { class: 'l-free' }, h('strong', {}, 'Gratis.'), 'Geen abonnement en geen advertenties. Je gegevens staan alleen in je browser en in je eigen intervals.icu.')),

    kudos,
    last,

    h('footer', { class: 'l-foot' },
      // Dezelfde afzender als onderaan de app, met het bergje.
      h('p', { class: 'l-by' },
        svg('svg', { viewBox: '0 0 24 12', width: 24, height: 12, 'aria-hidden': 'true' },
          svg('path', { d: 'M1 11 L8 3 L12 7 L16 1 L23 11', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })),
        'Gemaakt door Ketje, samen met Claude'),
      h('p', {}, h('a', { href: 'privacy.html' }, 'Privacy')),
      h('p', { id: 'l-vnr' }, versionLabel()),
      h('p', { class: 'l-credit' }, 'Foto: Fernando Lucas, via Pexels.')),
    go);

  document.body.append(page);
  update(false);
  reveal(true); aim();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; ridePeak(); }, { threshold: 0.6 }).observe(peak);
    // Zijn de bordjes uit beeld, dan brengt de balk je er weer heen.
    new IntersectionObserver(([e]) => { go.classList.toggle('up', !e.isIntersecting); drawGo(); goS.textContent = e.isIntersecting ? 'Bekijk het schema' : 'Terug naar de bordjes'; }, { rootMargin: '-40% 0px 0px 0px' }).observe(rows[0].wrap.parentElement);
    // Onderaan staat de startknop groot op de pagina zelf; dan mag de balk weg.
    new IntersectionObserver(([e]) => { go.classList.toggle('off', e.isIntersecting || e.boundingClientRect.top < 0); }, { threshold: 0.35 }).observe(last);
  }
  // Pas na het openingsscherm, anders speelt de rit zich onzichtbaar af.
  ready.then(() => { shown = true; page.classList.add('ready'); ridePeak(); });
  return page;
}

// ---------------------------------------------------------------- openingsscherm

// Kort en krachtig: een muur van klimborden en het woord BERGOP. Tik om door te gaan.
// first = eerste bezoek (iets langer). Je ziet het elke keer als je Bergop opent. Stond hij nog open op de
// achtergrond, dan pas weer na een uur. Herlaadt de app zichzelf (nieuwe versie), dan komt het niet nog een keer.
const AWAY = 3600e3;
// Onthoudt wanneer je hier voor het laatst was. skip = de volgende keer laden is geen openen, maar terug naar het begin.
export function splashSeen(skip = false) {
  try {
    localStorage.setItem('bergop.splashAt', String(Date.now()));
    if (skip) sessionStorage.setItem('bergop.splashSkip', '1');
  } catch { /* privémodus */ }
}
function splashDue(back) {
  let opened = !back && (performance.getEntriesByType('navigation')[0]?.type || 'navigate') === 'navigate';
  if (location.hash === '#terug') { opened = false; history.replaceState(null, '', location.pathname + location.search); } // van de privacypagina
  try {
    if (!back && sessionStorage.getItem('bergop.splashSkip')) { sessionStorage.removeItem('bergop.splashSkip'); return false; }
    return opened || Math.abs(Date.now() - Number(localStorage.getItem('bergop.splashAt') || 0)) > AWAY;
  } catch { return opened; /* privémodus */ }
}

// Alle borden door elkaar, in rijen die om en om naar links en rechts schuiven. Alleen om te kijken.
function signWall() {
  const rides = EVENTS.filter((e) => e.sport !== 'Run'); const runs = EVENTS.filter((e) => e.sport === 'Run');
  const n = innerWidth > 700 ? 14 : 6;
  const row = (list, from, k) => h('div', { class: 'sp-row' }, Array.from({ length: n }, (_, i) => goalSign(list[(from + i) % list.length], i + k * 5, { tabindex: '-1' }).el));
  return h('div', { class: 'sp-wall', inert: '', 'aria-hidden': 'true' }, row(rides, 1, 0), row(runs, 0, 1), row(rides, 8, 2), row(runs, 4, 3));
}

// back = de app kwam terug van de achtergrond.
export function splash({ first = false, back = false } = {}) {
  if (document.getElementById('splash') || !splashDue(back)) return Promise.resolve();
  splashSeen();
  const quick = still();
  const word = h('p', { class: 'sp-word', 'aria-hidden': 'true' }, ...[brandB(), ...'ergop'].map((c, i) => h('span', { class: `sp-c c${i}` }, c)));
  const el = h('div', { id: 'splash', class: `splash${first ? ' first' : ''}`, role: 'button', tabindex: '0', 'aria-label': 'Bergop. Doorgaan' },
    signWall(),
    h('div', { class: 'sp-t' }, word, h('p', { class: 'sp-sub' }, 'Je eigen coach, naar je eigen top.')));
  document.body.append(el);
  if (first) el.focus({ preventScroll: true });
  return new Promise((done) => {
    let gone = false;
    const key = (e) => { if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); leave(); } };
    const leave = () => {
      if (gone) return; gone = true;
      removeEventListener('keydown', key);
      el.classList.add('out');
      setTimeout(done, quick ? 0 : 180); // de pagina begint al terwijl het scherm wegschuift
      setTimeout(() => el.remove(), quick ? 0 : 650);
    };
    el.addEventListener('click', leave); addEventListener('keydown', key);
    setTimeout(leave, quick ? 900 : first ? 2400 : 1500);
  });
}
