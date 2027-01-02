// Voortgang en het logboek.
// Wat de schermen delen (je plan, je gegevens, tekenen en opslaan), staat in app.js.
import { ftpFromAthlete } from './api.js';
import { plainWeek } from './coach.js';
import { addDays, dateFull, dateNice, dayNames, dayShort, daysBetween, localToday, weekStart } from './dates.js';
import { limitLevels } from './dayplan.js';
import { RUG, isHiddenAct, isRunAct, rugKey } from './engine.js';
import { h, lineChart, num, weekChart } from './ui.js';
import { HIIT, fmtHours } from './workouts.js';
import {
  actsBy, cache, cap, card, data, freshState, ftp, handRide, handSess, hasLink, inj, kmText, loadData, log, materialize, otherPlan, rugOn, runGoal,
  save, setState, showName, state, statusOf, strayOn, strayText, timeSecs, toast, today, weekPlan, weeks, weightNow, wellBy,
} from './app.js';
import { dayCard, dayDialog, dayFtp, dayGoals, dayOpts, dayWeight, minWord, span, toBody } from './view-course.js';
import { testedOn } from './view-plan.js';
import { formWord, journey, limitCard, linkLine, monthCard, near5, openLink, recentCard, tile, weekDone } from './view-today.js';
import { analysisCard, progressCard, weekFacts, weekHours } from './view-week.js';


// ---------------------------------------------------------------- Voortgang

// Na een FTP-test: je watt per kilo naast wat je voor de tijdslimieten van je doel nodig hebt. Alleen gemeten cijfers, geen
// oordeel over wat je kunt en nooit een advies om af te vallen. Bij een doel zonder limieten staat hier niets.
let levelMemo = { key: '', val: null };
function limitLevelCard(t) {
  const g = dayGoals(t).find((x) => x.date === state.settings.eventDate); const on = g && testedOn(t); const f = ftp(); const kg = dayWeight();
  if (!on || !f || !kg || !g.course.pts.some((p) => p[4]?.limit)) return null;
  const { o } = dayOpts(g.course); const key = JSON.stringify([g.short, g.km, o]); if (levelMemo.key !== key) levelMemo = { key, val: limitLevels(g.course, o) };
  const x = levelMemo.val; if (!x) return null;
  const n1 = (v) => num(v, x.d); const lo = x.just - 0.6; const hi = x.room + 0.6; const at = (v) => `${(Math.min(0.97, Math.max(0.03, (v - lo) / (hi - lo))) * 100).toFixed(1)}%`;
  const weeksLeft = Math.floor(daysBetween(t, g.date) / 7); const mins = (p) => { const m = Math.round(Math.abs(p.left)); return m < 1 ? 'minder dan een minuut' : `ongeveer ${minWord(m)}`; };
  // Dezelfde woorden als op de tochtkaart, anders spreken die twee elkaar tegen.
  const head = x.state === 'ruim' ? 'Je haalt alle tijdslimieten, met marge' : x.state === 'krap' ? 'Je haalt het, maar het is krap' : x.just - x.now < 0.05 ? 'Je zit er vlak onder' : `Nog ${n1(x.just - x.now)} watt per kilo erbij en je haalt ze allemaal`;
  const say = x.state === 'laat' ? `${x.first ? `Bij ${x.first.name} kom je nu ${mins(x.first)} te laat. ` : ''}${weeksLeft > 1 ? `Je hebt nog ${weeksLeft} weken om ernaartoe te werken.` : 'Op je tochtkaart zie je wat het meest scheelt.'}`
    : `Het krapst is het bij ${x.tight.name}, met ${mins(x.tight)} over.${x.state === 'krap' ? ` Vanaf ${n1(x.room)} lukt het ook op een mindere dag.` : ''}`;
  return h('section', { class: 'sec wkg' }, h('h2', {}, `De tijdslimieten van ${g.short}`), h('p', { class: 'wkg-head' }, head),
    h('p', { class: 'wkg-now' }, h('b', {}, n1(x.now)), h('span', {}, `watt per kilo, met je FTP van ${Math.round(f)} W`)),
    h('div', { class: 'wkg-bar', role: 'img', 'aria-label': `Jij ${n1(x.now)} watt per kilo. Op tijd vanaf ${n1(x.just)}, ruim op tijd vanaf ${n1(x.room)}.` },
      h('i', { class: 'wkg-a', style: `width:${at(x.just)}` }), h('i', { class: 'wkg-b', style: `left:${at(x.just)};right:calc(100% - ${at(x.room)})` }), h('i', { class: 'wkg-c', style: `left:${at(x.room)}` }), h('i', { class: 'wkg-me', style: `left:${at(x.now)}` })),
    h('ul', { class: 'wkg-key' }, h('li', {}, h('i', { class: 'wkg-b' }), 'Op tijd vanaf ', h('b', {}, n1(x.just))), h('li', {}, h('i', { class: 'wkg-c' }), 'Ruim op tijd vanaf ', h('b', {}, n1(x.room)))),
    h('p', { class: 'wkg-say' }, say), h('p', { class: 'hint' }, 'Een berekening zonder wind en warmte, met je gewicht en stops van nu.'),
    h('button', { type: 'button', class: 'btn', onclick: () => dayDialog(g) }, 'Open je tochtkaart'));
}

// Horn-test bij Voortgang: de geplande tests met je klimtijd, en hoeveel je sneller bent
// dan de eerste keer.
function hornCard(t) {
  const dates = new Set(Object.keys(state.hornTimes || {}));
  for (const w of weeks()) {
    if (!w.hornTest) continue;
    for (const day of weekPlan(w).days) if (materialize(day).some((x) => x.spec?.fn === 'horntest')) dates.add(day.date);
  }
  if (!dates.size) return null;
  const list = [...dates].sort();
  const firstT = list.map((d) => state.hornTimes?.[d]).find(Boolean);
  return card('Horn-test',
    h('p', { class: 'hint' }, 'De slotklim van Kitzbühel op de trainer: 7,1 km en 870 hm. Drie keer in het seizoen, om te zien of je sneller wordt.'),
    !firstT && list[0] > t ? h('p', { class: 'horn-next' }, `Gepland op ${list.map((d) => dateNice(d)).join(', ').replace(/, ([^,]*)$/, ' en $1')}.`) : h('ol', { class: 'horn-list' }, list.map((d) => {
      const tm = state.hornTimes?.[d];
      const diff = tm && firstT && tm !== firstT ? timeSecs(firstT) - timeSecs(tm) : 0;
      const gain = diff > 0 ? `${Math.floor(diff / 60)}:${String(diff % 60).padStart(2, '0')} sneller dan de eerste keer` : '';
      return h('li', {},
        h('span', { class: 'horn-d' }, cap(`${dayShort(d)} ${dateNice(d)}`)),
        tm ? h('b', {}, tm) : h('span', { class: 'muted' }, d > t ? 'gepland' : 'nog geen tijd'),
        gain ? h('small', {}, gain) : null);
    })));
}

// Bij een loopdoel tellen je kilometers te voet, niet je wattages.
function runTiles(t, weight, wt) {
  const runs = data.acts.filter((a) => isRunAct(a) && (a.start_date_local || '').slice(0, 10) > addDays(t, -28));
  const km = runs.map((a) => (a.distance || 0) / 1000);
  return h('section', { class: 'fields' },
    tile('Gelopen', runs.length ? `${num(km.reduce((a, b) => a + b, 0))} km` : '–', runs.length ? `${runs.length} keer in 4 weken` : 'nog niets in 4 weken'),
    tile('Langste loop', runs.length ? `${num(Math.max(...km), 1)} km` : '–', Number(state.settings.eventKm) ? `je doel is ${kmText(state.settings.eventKm)} km` : 'laatste 4 weken'),
    tile('Gewicht', weight ? `${num(weight, 1)} kg` : '–', weight ? (wt.own ? 'zelf ingevuld' : wt.old ? `van ${dateNice(wt.date)}, niet recent` : dateNice(wt.date)) : 'nog niet bekend'));
}
function viewProgress() {
  const t = today();
  const out = [];
  const f = ftp();
  const wt = weightNow();
  const weight = wt?.value;
  if (otherPlan() && !hasLink() && !state.demo && !data.acts.length) return [state.keyGone ? null : linkLine('Voortgang', 'Na het koppelen zie je hier of je conditie stijgt, hoeveel uur je per week traint en hoe je laatste trainingen gingen.'), ...dayGoals(t).map((g) => dayCard(g, t))].filter(Boolean);
  const way = () => { const x = journey(t, true); return x && h('section', { class: 'sec pg pg-wide' }, h('h2', {}, 'Je weg omhoog'), x); };
  out.push(progressCard(t) || way(), monthCard(t), recentCard(t)); // eerst wat de coach ziet, meteen daarna je beklimmingen
  const nums = runGoal() ? runTiles(t, weight, wt) : !f && !weight ? null : f && !weight ? h('section', { class: 'fields two' }, tile('FTP', `${f} W`, ftpFromAthlete(data.athlete) ? (state.demo ? 'uit de demo' : 'uit intervals.icu') : 'uit instellingen'), h('button', { type: 'button', class: 'f3 f3-b', onclick: toBody }, h('span', { class: 'f3-l' }, 'Gewicht'), h('b', { class: 'f3-v' }, 'Nog leeg'), h('span', { class: 'f3-s f3-go' }, 'vul het in'))) : h('section', { class: 'fields' },
    tile('FTP', f ? `${f} W` : '–', f ? (ftpFromAthlete(data.athlete) ? (state.demo ? 'uit de demo' : 'uit intervals.icu') : 'uit instellingen') : 'nog niet bekend'),
    tile('Gewicht', weight ? `${num(weight, 1)} kg` : '–', weight ? (wt.own ? 'zelf ingevuld' : wt.old ? `van ${dateNice(wt.date)}, niet recent` : dateNice(wt.date)) : 'nog niet bekend'),
    tile('W/kg', f && weight ? num(f / weight, 2) : '–', f && weight ? 'watt per kilo' : 'volgt uit die twee'));
  const days = [...Array(90)].map((_, i) => addDays(t, i - 89));
  const lab = days.map(dateNice);
  const ctl = days.map((d) => wellBy[d]?.ctl ?? null);
  const atl = days.map((d) => wellBy[d]?.atl ?? null);
  const tsb = days.map((d, i) => (ctl[i] != null && atl[i] != null ? ctl[i] - atl[i] : null));
  // Nog niets gemeten: één uitnodiging in plaats van een rij lege vakken.
  if (!hasLink() && !state.demo && !otherPlan() && !data.acts.length) {
    const mine = weeks().filter((w) => w.start <= t).slice(-12).map((w) => ({ w, min: weekPlan(w).days.reduce((n, d) => n + (handSess(d)?.minutes || 0), 0), plan: weekPlan(w).days.flatMap(materialize).reduce((n, x) => n + (x.kind === 'event' ? 0 : x.minutes), 0) }));
    const some = mine.some((x) => x.min);
    return [way(), recentCard(t), limitLevelCard(t), some ? card('Uren per week', h('p', { class: 'muted' }, 'Wat je zelf afvinkte, naast wat er gepland stond.'), weekChart(mine.map((x) => ({ label: x.w.end >= t ? 'nu' : `w${x.w.number}`, name: x.w.end >= t ? 'Deze week' : `Week ${x.w.number}, vanaf ${dateNice(x.w.start)}`, plan: x.plan / 60, done: x.min / 60 })), mine.length - 1, (v) => fmtHours(near5((v || 0) * 60)))) : null,
    card(some ? 'Nog meer zien?' : 'Je voortgang', h('p', {}, some ? `Met een koppeling zie je ook ${runGoal() ? 'je kilometers' : 'je klimmeters'}, je fitheid en wat de coach van je trainingen vindt.` : `Hier zie je straks hoe je vooruitgaat: je uren, ${runGoal() ? 'je kilometers' : 'je klimmeters'} en wat de coach van je trainingen vindt.`),
      h('p', { class: 'muted' }, some ? 'Dat komt binnen via intervals.icu.' : 'Dat komt binnen via intervals.icu. Zonder koppeling vink je je trainingen af op Vandaag, dan staan hier je uren.'),
      h('button', { type: 'button', class: 'btn', onclick: openLink }, 'Koppel intervals.icu')), h('section', { class: 'sec look-back' }, h('h2', {}, 'Terugkijken'), viewLog())].filter(Boolean);
  }
  const all = weeks();
  // Twaalf weken: hooguit acht die er al zijn, en daarna wat er nog komt. Zo zegt de grafiek ook in je eerste week iets.
  const past = all.filter((w) => w.start <= t); const wk = [...past.slice(-8), ...all.filter((w) => w.start > t)].slice(0, 12);
  const items = otherPlan() ? [...Array(12)].map((_, i) => {
    const d = addDays(weekStart(t), (i - 11) * 7);
    return { label: i === 11 ? 'nu' : dateNice(d), name: i === 11 ? 'Deze week' : `Week van ${dateNice(d)}`, done: weekDone(d).min / 60 };
  }) : wk.map((w) => {
    let plan = 0; let done = 0; let left = 0; let own = false; // own: er is iets uit je schema gedaan
    for (const day of weekPlan(w).days) {
      if (handSess(day) || materialize(day).some((x) => statusOf(day.date, x)[0] === 'gedaan')) own = true;
      for (const x of materialize(day)) if (x.kind !== 'event') { plan += x.minutes; if (day.date >= t && statusOf(day.date, x)[0] !== 'gedaan') left += x.minutes; }
      for (const a of actsBy[day.date] || []) done += (a.moving_time || 0) / 60;
      done += handSess(day)?.minutes || 0;
    }
    const now = w.start <= t && w.end >= t;
    return { label: now ? 'nu' : `w${w.number}`, name: now ? 'Deze week' : `Week ${w.number}, vanaf ${dateNice(w.start)}`, plan: plan / 60, done: done / 60, ...(now ? { left: left / 60, extra: done > 0 && !own } : {}), ahead: w.start > t };
  });
  const hoursOf = (v) => fmtHours(near5((v || 0) * 60)); // op vijf minuten, net als in Week en Plan
  const since = otherPlan() ? addDays(weekStart(t), -77) : wk[0]?.start; const hidden = !otherPlan() ? Object.keys(actsBy).filter((d) => d >= since && d <= t && strayOn(d)).length : new Set(data.acts.filter((a) => isHiddenAct(a) && a.start_date_local?.slice(0, 10) >= since && !handRide(a.start_date_local.slice(0, 10))).map((a) => a.id)).size;
  if (items.length) out.push(card('Uren per week', weekChart(items, Math.max(0, items.filter((x) => !x.ahead).length - 1), hoursOf), hidden ? h('p', { class: 'small muted act-miss' }, strayText(hidden)) : null));
  const fit = ctl.filter((x) => x != null); const deep = []; // je cijfers in beeld; de grafieken erachter klap je open
  const drawer = (title, now, ...kids) => h('details', { class: 'more drawer' }, h('summary', {}, title, now ? h('span', { class: 'drawer-n' }, now) : null), ...kids);
  const horn = hornCard(t);
  if (horn) out.push(horn);
  const level = otherPlan() ? null : limitLevelCard(t); if (level) out.splice(horn ? out.indexOf(horn) : out.length, 0, level);

  const wts = days.map((d) => wellBy[d]?.weight ?? null);
  if (wts.some((x) => x != null)) {
    // Eén meting zegt weinig, de lijn door een week wel.
    const avg = wts.map((v, i) => { const near = wts.slice(Math.max(0, i - 6), i + 1).filter((x) => x != null); return v == null ? null : near.reduce((a, b) => a + b, 0) / near.length; });
    deep.push(drawer('Gewicht', 'het verloop', lineChart([{ name: 'per dag', color: 'var(--z1)', values: wts, width: 1 }, { name: 'gemiddeld over een week, in kg', color: '#2f8a57', values: avg, width: 3 }], { labels: lab, dec: 1, name: 'Gewicht' })));
  }

  if (inj()) {
  const rugDays = [...Array(42)].map((_, i) => addDays(weekStart(t), i - 35));
  const rug = rugDays.map((d) => (d <= t ? rugOn(d)?.value ?? null : null));
  const counts = { goed: 0, matig: 0, slecht: 0 };
  rug.forEach((x) => { const k = rugKey(x); if (k) counts[k]++; });
  deep.push(drawer(`Je ${inj()}`, counts.goed + counts.matig + counts.slecht ? `${counts.goed} van ${counts.goed + counts.matig + counts.slecht} dagen goed` : 'laatste 6 weken', rug.some((x) => x != null)
    ? [h('div', { class: 'rugcal' },
      dayNames.map((dn) => h('span', { class: 'rugcal-h' }, dn.slice(0, 2))),
      rugDays.map((d, i) => { const k = rugKey(rug[i]); return h('span', { class: `rugcell${k ? ` rug-${k}` : ''}${d === t ? ' now' : ''}`, title: `${dateFull(d)}: ${k ? RUG[k].label : 'niet ingevuld'}` }); })),
    h('div', { class: 'legend' }, Object.entries(RUG).map(([k, r]) => h('span', {}, h('i', { class: `rug-${k}` }), `${r.label} `, h('b', {}, String(counts[k])))))]
    : h('p', { class: 'muted' }, `Geef op Vandaag aan hoe je ${inj()} is.`)));
  }

  const form = formWord([...tsb].reverse().find((v) => v != null) ?? null);
  if (fit.length || !otherPlan()) deep.unshift(drawer('Fitheid en vermoeidheid', fit.length ? form.toLowerCase() : '',
    lineChart([{ name: 'fitheid', color: '#3d7fc1', values: ctl, width: 2.5 }, { name: 'vermoeidheid', color: '#d2412f', values: atl, width: 1.5 }, { name: 'vorm', color: '#a87000', values: tsb, width: 1.5, word: form.toLowerCase() }], { labels: lab, zeroLine: true, now: true, name: 'Fitheid, vermoeidheid en vorm' }),
    fit.length ? h('p', { class: 'small muted' }, 'Vorm is je fitheid min je vermoeidheid. Iets onder nul hoort bij trainen. Rust je uit, dan loopt hij op en word je fris.') : null));
  // Op je telefoon staan je uren direct onder wat de coach ziet; op een laptop staan ze er al naast.
  if (innerWidth < 1000 && items.length) { const at = out.findIndex((x) => x?.querySelector?.('.chart')&& x.querySelector('h2')?.textContent === 'Uren per week'); if (at > 1) out.splice(1, 0, ...out.splice(at, 1)); }
  if (nums || deep.length) out.splice(level || horn ? out.indexOf(level || horn) : out.length, 0, card('Je cijfers', nums, deep.length ? h('div', { class: 'drawers look-back' }, deep) : null));
  if (otherPlan() && dayFtp() && dayWeight()) out.push(...dayGoals(t).map((g) => dayCard(g, t))); // met een Bergop-plan staat je tochtkaart op Plan

  let lastWord = ''; // dezelfde zin niet twee keer onder elkaar
  const reviews = all.filter((w) => state.reviewed[w.start] && !state.reviewed[w.start].skipped).slice(-8).reverse();
  if (otherPlan()) out.push(analysisCard());
  const perWeek = otherPlan() ? null : h('details', { class: 'more' }, h('summary', {}, 'Per week'), reviews.length ? fold(reviews, 3, (w) => {
    const r = state.reviewed[w.start];
    return h('li', {}, h('b', {}, `Week ${w.number}: `), `${weekHours(w)}. `, r.compliance != null && weekFacts(w).blind ? `${strayText(weekFacts(w).blind)} ` : null, h('span', { class: 'muted' }, ((x) => (x === lastWord ? '' : (lastWord = x)))(plainWeek(r, { ...weekFacts(w), easy: w.recovery || weekPlan(w).days.some((d) => d.free) }))));
  }) : h('p', { class: 'muted' }, hasLink() || state.demo ? 'Na de eerste week verschijnt hier de terugblik.' : 'Koppel intervals.icu bij Instellen, dan zie je hier per week hoe het ging.'));
  out.push(limitCard(t));
  // Het logboek hoort bij je voortgang: wat de coach besloot en waarom.
  out.push(h('section', { class: 'sec look-back' }, h('h2', {}, 'Terugkijken'), otherPlan() ? null : analysisCard(), perWeek, viewLog()));
  return out.filter(Boolean);
}

// ---------------------------------------------------------------- Logboek

// Een lijst met de nieuwste bovenaan; de rest klapt open.
const fold = (items, max, li, n = items.length === max + 1 ? max + 1 : max) => [h('ul', { class: 'loglist' }, items.slice(0, n).map(li)),
  items.length > n ? h('details', { class: 'more' }, h('summary', {}, `Toon er nog ${items.length - n}`), h('ul', { class: 'loglist' }, items.slice(n).map(li))) : null];

function viewLog() {
  const entries = state.log.filter((e) => !!e.demo === !!state.demo).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  // Bleef je niveau gelijk, dan staat dat er zo. En hoeveel je deed hoeft er maar één keer te staan.
  const lvl = (s) => Number(s.replace(',', '.'));
  const say = (x) => x.replace(/^(Terugblik week \d+): \S+ van het plan gedaan\./, '$1.').replace(/ ?Je deed \d+% van het plan\./, '').replace(/Je deed \d+% van het plan in een herstelweek/, 'Je deed meer dan gepland in een herstelweek')
    .replace(/Niveau (\S+) → (\d,\d+)\./, (_, a, b) => (lvl(a) === lvl(b) ? 'De zwaarte blijft gelijk.' : lvl(b) > lvl(a) ? (lvl(b) <= 1 ? 'Je zware trainingen gaan weer een stapje richting gewoon.' : 'Je zware trainingen gaan een stapje omhoog.') : 'Je zware trainingen gaan een stapje omlaag.'))
    .replace(/; Gym: /g, '. ').replace(/krachtrondje/g, 'Krachttraining').replace(/ → overgeslagen/g, ' overgeslagen').replace(/ \(\d+,\d+ u\)/g, '').replace(/ Volgens plan\./, '')
    .replace(/Belasting \d+ tegen \d+ gepland/, 'Zwaarder dan gepland').replace(/ \((binnen|buiten)\)/g, '').replace(/(\d+)'/g, '$1 min')
    .replace(/\b(Hardlopen: [a-z ]+?|Drempeltest|FTP-test|Z2 duur) (?=\d)/g, (_, n) => `${showName(`${n} `)} `)
    .split(' → ').map((p) => p.replace(/^((?:.*: )?)(Z2 duur|Golfslag|Vliegwiel|Trappenhuis|Zonsopgang|Peper en zout|Cadansladder|Wisselslag|Eb en vloed|Vonken|Uitbollen|Snokken|Tandje bijsteken|Opstap|Drempelkus|Stoempen|Harmonica|Pieken|Achtbaan|Eindspurt|Finale|Kort en krachtig|Kermiskoers|Muurke|Katoen geven|Dokkeren|Vroege vlucht|Chasse patate|Tank leeg|Grote longen|Hagelbui|Vier om twee|Vliegende start|Aftellen|Haarspelden|Demarrage|Vals plat|Waaiers|Sweet spot|Drempel|VO2max|HIIT|Tempo) [^.;:]*?(?=$|[.;:]| (?:verplaatst|overgeslagen|in plaats|langer|korter|weer|blijft|vervalt)\b)/, (_, a, n) => `${a}${showName(`${n} `)}`)).join(' naar ');
  return [h('details', { class: 'more' }, h('summary', {}, 'Logboek'),
    h('p', { class: 'small muted' }, `Wat er veranderde, en meestal ook waarom.${hasLink() ? ' Aanpassingen staan ook als notitie in je intervals.icu-kalender.' : ''}`),
    entries.length ? fold(entries, 3, (e) => h('li', {},
      h('b', { class: 'when' }, `${cap(dateFull(e.t && e.date > new Date(e.t).toLocaleDateString('sv') && !e.demo ? new Date(e.t).toLocaleDateString('sv') : e.date))}, ${e.type}${e.t && e.date > new Date(e.t).toLocaleDateString('sv') && !e.demo ? ` voor ${dateNice(e.date)}` : ''}`), h('div', {}, say(e.text)))) : h('p', { class: 'muted' }, 'Past Bergop iets aan, dan lees je hier wat en waarom.')),
  ];
}
function partBackup() {
  return [h('p', { class: 'small muted' }, 'Je plan, je instellingen en je logboek in één bestand. Handig als je van telefoon wisselt.'),
    h('div', { class: 'row wrap' },
      h('button', { type: 'button', class: 'btn', onclick: exportData }, 'Bewaar een kopie'),
      h('button', { type: 'button', class: 'btn', onclick: (e) => e.currentTarget.nextElementSibling.click() }, 'Zet een kopie terug'),
      h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: importData }))];
}

function exportData() {
  const { apiToken, keyGone, ...rest } = state;
  const blob = new Blob([JSON.stringify(rest, null, 2)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `bergop-${localToday()}.json` });
  document.body.append(a); a.click(); a.remove();
}

function importData(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  file.text().then((txt) => {
    const obj = JSON.parse(txt);
    if (!confirm('Je huidige gegevens in deze app worden vervangen. Doorgaan?')) return;
    delete obj.apiKey;
    setState({ ...freshState(), ...obj, apiToken: state.apiToken, keyGone: state.keyGone });
    save(); cache.key = ''; log('systeem', 'Kopie teruggezet'); loadData();
  }).catch((err) => toast(`Kopie terugzetten lukte niet: ${err.message}`, true));
}

export { fold, partBackup, viewProgress };
