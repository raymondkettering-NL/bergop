// Week, met wat de coach van je trainingen vindt.
// Wat de schermen delen (je plan, je gegevens, tekenen en opslaan), staat in app.js.
import { EFFORTS, VERDICT_TEXT, effortOf, progress } from './analysis.js';
import { lthrFromAthlete, runLthrFromAthlete } from './api.js';
import { afterHeavy, lookBack, missedLine, onSchedule, plainAna } from './coach.js';
import { addDays, dateFull, dateNice, dayLong, dayShort, dow, weekStart } from './dates.js';
import {
  DEFAULT_SETTINGS, PHASES, hardFn, insideRide, isGymAct, isHiddenAct, isLongFn, isRideAct, isRunAct, isRunFn, isRunGoal, isShortRide, midGoals,
  phaseGoal, rideTier, rugKey, sessionDone, suggestFixes, weekFor,
} from './engine.js';
import { h, num, profileChart, s as svgEl } from './ui.js';
import { fmtHours, isSwapped, make } from './workouts.js';
import {
  $main, $nav, EARLY, FAM_NAME, FAM_PLAIN, QUALITY_FNS, actsBy, adjustedLvl, anaStore, analysisOf, api, byHand, cap, capFor, card, change, chip, data,
  dayPlan, earlyWhy, extName, goalWord, handRide, handSess, hasLink, inj, inside, keepRhythm, kmText, levelFor, listNl, log, lthr, materialize,
  openDay, otherPlan, plusBlock, plusChip, r5, ranInstead, render, rugOn, runGoal, runTerm, save, sessionRow, setOpenDay, setTab, setTick, setViewWeek,
  plainShow, showName, typeOf, state, statusOf, strayOn, strayText, syncRange, tab, toast, today, viewWeek, weekPlan, weeks, wellBy,
} from './app.js';
import { canRun, easierBtns, easyWeek, hurtNow, rideDone, rideOf, rouvyWhy, swapBtns } from './view-change.js';
import { span } from './view-course.js';
import { early } from './view-plan.js';
import { ONE_GYM, afterText, busyLess, busyToggle, chevron, crossName, infoDialog, lateLine, longLoop, midLine, oneGymText, weekSlope } from './view-settings.js';
import { gymRoom, gymTo, moveGym, moveMenu } from './view-time.js';
import {
  actName, actRow, adviceFor, adviceNow, anywaySheet, besideBtn, besides, canAnyway, canExtra, canLate, clockHour, dismissedLevel, doneFor, extraBtn,
  extraText, freshToday, hero, journey, jumpTo, keepDay, mineBtn, monthClimb, near5, pickFor, proud, resetWeek, restToday, shut, skipAhead, undoDay,
  viewWeekOther, weekMin,
} from './view-today.js';


// ---------------------------------------------------------------- Week

const levelWord = (l) => (l > 1.02 ? 'Zwaarder' : l < 0.98 ? 'Lichter' : 'Normaal');
// Gepland en gedaan in uren, hetzelfde als bovenaan die week.
function weekHours(w) {
  let pm = 0; let dm = 0;
  for (const day of weekPlan(w).days) {
    for (const x of materialize(day)) if (x.kind !== 'event') pm += x.minutes;
    for (const a of actsBy[day.date] || []) dm += (a.moving_time || 0) / 60;
    dm += handSess(day)?.minutes || 0;
  }
  return `${fmtHours(r5(dm))} gedaan, ${fmtHours(r5(pm))} gepland`;
}
// Hoe een week ging: uren gedaan tegenover gepland, en hoeveel ritten of lopen niet doorgingen.
function weekFacts(w) {
  let pm = 0; let dm = 0; let missed = 0; let did = 0; let blind = 0; let open = false;
  for (const day of weekPlan(w).days) {
    const stray = strayOn(day.date); if (stray) { blind += 1; open ||= day.date >= addDays(today(), -13); }
    for (const x of materialize(day)) { if (stray && x.slot === 'ride') continue; if (x.kind !== 'event') pm += x.minutes - (day.date < today() && x.plus < x.minutes ? x.plus : 0); if (day.date < today() && x.kind !== 'event') { if (statusOf(day.date, x)[0] === 'gedaan') did += 1; else if (x.slot === 'ride' && !rideDone(day.date, x.spec)) missed += 1; } }
    for (const a of actsBy[day.date] || []) dm += (a.moving_time || 0) / 60;
    dm += handSess(day)?.minutes || 0;
  }
  return { blind, open, missed, most: missed > did, hours: pm ? dm / pm : null, none: missed > 0 && !did };
}
// Speelt je blessure op, dan zegt Week dat je schema er nog gewoon staat, maar niet vanzelf doorgaat.
const painLine = (t) => { const v = inj() ? rugOn(t)?.value ?? 0 : 0; return rugKey(v) !== 'goed' ? `Je ${inj()} ${rugKey(v) === 'slecht' ? 'doet pijn' : 'is gevoelig'}. Bergop kijkt elke dag opnieuw of je training doorgaat.` : ''; };
function viewWeekTab() {
  if (otherPlan()) return viewWeekOther();
  const all = weeks();
  if (!all.length) return card('Week', h('p', {}, 'Geen plan: controleer de datums bij Instellingen.'));
  const t = today();
  if (!viewWeek) setViewWeek((weekFor(all, t) || (t < all[0].start ? all[0] : all[all.length - 1])).start);
  const w = all.find((x) => x.start === viewWeek) || all[0];
  const plan = weekPlan(w);
  const out = [];
  const i = all.indexOf(w);
  out.push(w.start <= addDays(today(), 1) ? lateLine() : null, h('div', { class: 'weeknav' },
    h('button', { class: 'btn', 'aria-label': 'Week terug', disabled: i === 0, onclick: () => { setViewWeek(all[i - 1].start); setOpenDay(null); render(); } }, chevron('M15 5l-7 7 7 7')),
    h('div', { class: 'center' }, h('h1', { class: 'strong' }, `Week ${w.number}, ${w.recovery && w.phase !== 'na' ? 'herstel' : PHASES[w.phase].name.toLowerCase()}`),
      h('div', { class: 'muted small' }, `${dateNice(w.start)} tot ${dateNice(w.end)}.${w.mid ? ' Met een tussendoel.' : w.kids ? (runGoal() || !inside() ? ' Drukke week.' : ' Drukke week, binnen.') : ''}`)),
    h('button', { class: 'btn', 'aria-label': 'Week vooruit', disabled: i === all.length - 1, onclick: () => { setViewWeek(all[i + 1].start); setOpenDay(null); render(); } }, chevron('M9 5l7 7-7 7'))));
  const soort = w.phase !== 'race' && w.after !== 1 && w.end >= today() ? [busyToggle(w), busyLess(w)] : []; // onder je dagen: die wil je eerst zien
  const changedDays = plan.days.filter((d) => d.date >= today() && state.overrides[d.date] && !state.overrides[d.date].frozen && !keepDay(d.date));
  let reset = null;
  if (changedDays.length) {
    reset = h('div', { class: 'reset-week' },
      h('p', { class: 'small muted' }, 'Deze week is anders dan je plan.'),
      h('button', { class: 'btn', onclick: () => resetWeek(w, changedDays.map((d) => d.date)) }, 'Hele week terug naar het plan'));
  }

  const share = plan.days.map((d) => { const l = materialize(d).filter((x) => x.kind !== 'event'); const all7 = l.reduce((n, x) => n + x.minutes, 0); return all7 ? l.filter((x) => statusOf(d.date, x)[0] === 'gedaan' || (x.slot === 'gym' ? byHand(d.date) : handRide(d.date))).reduce((n, x) => n + x.minutes, 0) / all7 : 0; }); // per dag: welk deel gedaan is
  let pm = 0; let pl = 0; let dm = 0; let dl = 0; let gym = 0; let left = 0; let open = 0; let plus = 0; // plus: gedaan op een dag waarop niets uit je schema gedaan is; left: wat er deze week nog open staat; gym: minuten kracht en matoefeningen, die staan niet in je fietsuren
  for (const day of plan.days) {
    for (const x of materialize(day)) if (x.kind !== 'event') { pm += x.minutes; pl += x.load; if (x.slot === 'gym') gym += x.minutes; if (w.start <= t && day.date >= t && statusOf(day.date, x)[0] !== 'gedaan') { left += x.minutes; open++; } }
    for (const a of actsBy[day.date] || []) { dm += (a.moving_time || 0) / 60; dl += a.icu_training_load || 0; }
    const own = handSess(day); if (own) { dm += own.minutes; dl += own.load; }
    if (!own && !materialize(day).some((x) => statusOf(day.date, x)[0] === 'gedaan')) plus += (actsBy[day.date] || []).reduce((n, a) => n + (a.moving_time || 0) / 60, 0);
  }
  // Eén regel zegt hoe je week ervoor staat; daaronder klein wat erin zit, en rechts hoe zwaar je plan staat.
  const now = w.start <= t && t <= w.end; const calm = levelFor(w) <= 1.02 ? null : now && restToday === t ? 'vandaag gaat herstel voor' : now && painLine(t) ? `voor je ${inj()}`
    : w.recovery ? 'herstelweek' : (w.mid && !w.swap) || ['race', 'taper'].includes(w.phase) ? 'fris aan de start' : null;
  const race = plan.days.flatMap((d) => materialize(d)).filter((x) => x.kind === 'event').map((x) => (x.sport === 'Run' ? 'je loop' : 'je tocht'));
  const kinds = [['gym', 'kracht'], ['mat', 'matoefeningen']].filter(([k]) => plan.days.some((d) => materialize(d).some((x) => x.kind === k))).map(([, n]) => n).join(' en ');
  const B = (m) => h('b', {}, fmtHours(near5(m))); const todo = now && open ? `, nog ${open} ${open === 1 ? 'training' : 'trainingen'}` : '';
  const sum = r5(pm) < 5 ? (dm ? [B(dm), ' gedaan'] : race.length ? cap(listNl([...new Set(race)])) : 'Rust') : !r5(dm) ? [B(pm), w.end < t ? ' stond gepland' : ' gepland', todo] : r5(dm) > r5(pm) ? [B(dm), ` gedaan, ${fmtHours(r5(pm))} was gepland`, todo] : [B(dm), ` van ${fmtHours(r5(pm))} gedaan`, todo];
  const small = [r5(pm) >= 5 && race.length ? `Plus ${listNl([...new Set(race)])}.` : '', gym ? `Met ${fmtHours(r5(gym))} ${kinds}${w.end >= t && w.start >= '2027-01-04' && !w.mid && !w.longer && oneGymText(w) === ONE_GYM ? ', dat is genoeg' : ''}.` : '', r5(plus) >= 5 ? (r5(plus) >= r5(dm) ? 'Wat je deed, was buiten je schema.' : `Je deed ${fmtHours(r5(plus))} buiten je schema.`) : ''].filter(Boolean).join(' ');
  out.push(h('section', { class: 'wk-sum' }, h('div', { class: 'wk-sum-top' }, h('p', { class: 'wk-sum-t' }, sum), innerWidth >= 1000 ? soort[0] : null),
    r5(pm) >= 5 ? weekSlope(w, plan.days.map((d) => materialize(d).reduce((n, x) => n + (x.kind === 'event' ? 0 : x.minutes), 0)), share) : null,
    h('div', { class: 'wk-sum-f' }, h('span', { class: 'muted small' }, small),
      h('button', { type: 'button', class: 'wk-lvl', onclick: () => infoDialog('level') }, h('span', { class: 'muted' }, 'Je plan: '), h('b', {}, calm ? 'Rustig aan' : levelWord(levelFor(w))), calm ? h('span', { class: 'muted' }, `, ${calm}`) : null, chevron('M9 5l7 7-7 7')))));

  const hid = plan.days.filter((d) => strayOn(d.date)).length; if (hid) out.push(h('p', { class: 'small muted act-miss' }, strayText(hid)));
  if (w.start <= t && t <= w.end) {
    const fixes = suggestFixes(plan.days.map((d) => (handRide(d.date) || strayOn(d.date) ? { ...d, sessions: d.sessions.filter((x) => x.slot !== 'ride') } : d)), actsBy, t, state.handled, shut);
    if (fixes.length) out.push(fixCard(fixes));
  }

  const sore = w.start <= t && t <= w.end ? painLine(t) : ''; if (sore) out.push(h('p', { class: 'small muted week-sore' }, sore));
  if (w.longer && w.end >= t) out.push(h('p', { class: 'small muted week-rest' }, `${{ injury: `Je ${inj() || 'blessure'} speelt op`, heavy: `${all[i - 1].midGoal.name} was zwaar`, sleep: `Je slaapt slecht sinds ${all[i - 1].midGoal.name}` }[state.settings.restWhy?.[w.start]] || `Je herstelt nog van ${all[i - 1].midGoal.name}`}, dus deze week is rustiger. Daarna ga je weer verder.`));
  const nx = all[i + 1];
  if (earlyWhy(w) && w.end >= t) out.push(h('div', { class: 'reset-week early-rest' }, h('p', { class: 'small muted' }, `Je herstelweek komt een week eerder. Je herstelt nu minder goed dan je gewend bent: dat zie je aan ${listNl(earlyWhy(w).map((k) => EARLY[k])) || 'je metingen'}.`), t <= addDays(w.start, 1) ? h('button', { type: 'button', class: 'btn', onclick: () => keepRhythm(w) }, 'Houd het plan') : null)); // later in de week krijg je anders twee rustige weken achter elkaar
  if (w.mid && !w.after && w.end >= t && w.start >= '2027-01-04') out.push(h('p', { class: 'small muted week-rest' }, midLine(w)));
  // Op een laptop is er ruimte: daar staat vandaag open, of in een andere week je eerste training. Klap je hem dicht, dan blijft hij dicht.
  const wideOpen = innerWidth < 1180 ? null : (plan.days.find((d) => d.date === t && materialize(d).length) || plan.days.find((d) => d.date > t && materialize(d).length) || plan.days.find((d) => materialize(d).length))?.date;
  const why = w.end >= t && w.start >= '2027-01-04' && !w.mid && !w.longer ? (w.past?.big && all[i - 1]?.midGoal ? afterText(w, all, i) : w.back ? `Je komt terug na een pauze, dus deze week is alles rustig${w.walk ? ' en wissel je lopen en wandelen af' : ''}.${nx?.back || nx?.recovery ? ' Volgende week blijft het nog rustig.' : w.phase === 'taper' ? '' : ' Volgende week pak je je gewone trainingen weer op.'}` : longLoop(w) ? `Deze week gaat je lange loop voor${crossName(w)}. Volgende week rijd je weer lang.` : oneGymText(w)) : '';
  const add = w.end >= t ? plan.days.flatMap((d) => materialize(d)).reduce((n, x) => n + (x.plus || 0), 0) : 0; // iets meer dan je uren
  if (add) out.push(h('p', { class: 'small muted week-rest' }, chip(`Extra ${add < 60 ? `${add} min` : fmtHours(add)}`, 'plus'), ' Al meegeteld, overslaan mag.'));
  if (why && why !== ONE_GYM) out.push(h('p', { class: 'small muted week-rest' }, why)); // dat één keer kracht genoeg is, staat al bij je uren
  const list = h('div', { class: 'days' });
  for (const day of plan.days) {
    const sess = materialize(day);
    const isOpen = (openDay ?? wideOpen) === day.date; // ook wat je buiten je schema deed, met kracht op een andere dag
    const stray = strayOn(day.date);
    const did = [...besides(day.date, day).filter((a) => !isHiddenAct(a)), ...(day.sessions.some((x) => x.slot === 'gym') ? [] : (actsBy[day.date] || []).filter(isGymAct))];
    const blank = !sess.length && !did.length && !stray && !canLate(day.date, day) && (day.date < t || (!(day.free && canExtra(day)) && !canAnyway(day.date, day) && !day.skipped?.length && !state.overrides[day.date])); // rust: niets om te openen
    const under = (x) => adviceFor(day, x) || (ranInstead(day.date, x) || isOpen ? '' : typeOf(x.name)) || runTerm(x) || gymMoved(day, x); // klein onder de naam; met goud wat voor training het is, in een open dag staat dat er al onder
    const el = h('div', { class: `day${day.date === t ? ' today' : ''}${sess.some((x) => x.kind === 'event') ? ' goal-day' : ''}${!sess.length && !did.length && !stray ? ' free' : ''}` },
      h('h2', { class: 'day-hh' }, h(blank ? 'div' : 'button', blank ? { class: 'day-h still' } : { class: `day-h${sess.length === 1 && sess[0].kind !== 'event' ? ' one' : sess.length > 1 && !sess.some((x) => x.kind === 'event') ? ' multi' : ''}`, 'aria-expanded': isOpen ? 'true' : 'false', onclick: () => { setOpenDay(isOpen ? '' : day.date); render(); const row = isOpen ? null : document.querySelector('main .day:has([aria-expanded=true])'); if (row && row.getBoundingClientRect().bottom > innerHeight - 90) jumpTo('.day:has([aria-expanded=true])'); } },
        h('span', { class: 'day-d' }, dayShort(day.date), h('small', {}, dateNice(day.date))),
        h('span', { class: 'day-s' }, sess.length ? sess.map((x) => {
          const [st0, cls] = statusOf(day.date, x); const real = realMin(day.date, x);
          const st = st0 === 'gedaan' && x.slot === 'gym' && !real && !byHand(day.date) ? 'op een andere dag gedaan' : st0;
          return h('span', { class: 'day-item' }, h('span', { class: 'dn' }, ranInstead(day.date, x) ? [h('span', { class: 'tn' }, 'Loop'), h('small', {}, `in plaats van ${plainShow(x.name).toLowerCase()}`)] : h('span', { class: 'tn' }, showName(x.name).replace(/(edstrijd|arcours)(tempo|verkenning)/, '$1\u00ad$2')), x.plus ? h('small', { class: 'pl' }, plusChip(x), !isOpen && typeOf(x.name) ? ` ${typeOf(x.name)}` : null) : under(x) ? h('small', {}, under(x)) : x.kind === 'gym' && gymTip(day) ? h('small', {}, gymTip(day).querySelector('.primary') ? 'tip: liever een andere dag' : 'tip: houd het licht') : null), x.minutes && st !== 'op een andere dag gedaan' ? h('span', { class: 'dmin' }, x.kind === 'event' && x.spec.km ? `${kmText(x.spec.km)} km` : fmtHours(shownMin(day.date, x))) : null, st === 'op een andere dag gedaan' || ['gedaan', 'niet gedaan', 'gedaan?', 'onbekend'].includes(st) ? h('span', { class: `dst ${cls}` }, st) : null);
        }) : h('span', { class: 'muted' }, day.skipped?.length ? (((to) => (to.length ? `verplaatst naar ${to.map(dateNice).join(' en ')}` : 'overgeslagen'))([...new Set([state.overrides[day.date]?.moved, state.overrides[day.date]?.gymMoved])].filter((x) => x && state.overrides[x]))) : day.free ? `vrij, ${day.free.name}` : did.length || stray ? '' : 'rust'),
          stray ? h('span', { class: 'day-item' }, h('span', { class: 'dn' }, extName(stray)), day.date === t && mineBtn(t, day) ? h('span', { class: 'dst' }, 'gedaan?') : null) : null,
          did.map((a) => h('span', { class: 'day-item' }, h('span', { class: 'dn' }, actName(a)), h('span', { class: 'dmin' }, fmtHours(Math.round((a.moving_time || 0) / 60))), h('span', { class: 'dst ok' }, ['gedaan', EFFORTS[effortOf(a)]?.[0].replace(/^[HT]/, (c) => c.toLowerCase())].filter(Boolean).join(', '))))),
        h('span', { class: 'day-prof' }, (() => { const r = sess.find((x) => x.blocks); return r ? profileChart(r.blocks, { mini: true, run: r.sport === 'Run' }) : null; })()), !blank ? h('span', { class: `day-c${isOpen ? ' up' : ''}`, 'aria-hidden': 'true' }, chevron('M5 9l7 7 7-7')) : null)),
      isOpen ? dayPanel(day, sess) : null);
    list.append(el);
  }
  out.push(...(innerWidth >= 1000 ? [soort[1], list, reset] : [list, ...soort, reset])); // op een laptop staat de keuze boven je klim: onder je dagen, met een open training ertussen, vind je hem niet terug
  const loose = plan.days.flatMap((d) => materialize(d).filter((x) => statusOf(d.date, x)[0] === 'gedaan?' && (!hasLink() || strayOn(d.date))).map((x) => [d.date, x.slot]));
  if (loose.length > 1) out.push(h('button', { type: 'button', class: 'btn tick-all', onclick: () => { // Met een koppeling alleen waar een vraagteken staat.
    if (hasLink()) { for (const [d, k] of loose) setTick(d, k, true); toast('Goed gedaan, alles staat erin.'); return; }
    // Ook ritten van langer dan twee weken terug, als de week daarvoor net te lang geleden begon: "alles" is dan ook alles.
    const extra = plan.days.flatMap((d) => (d.date < t ? materialize(d) : []).filter((x) => ['extra', 'gepland'].includes(statusOf(d.date, x)[0]) && !state.notDone?.[`${d.date} ${x.slot}`]).map((x) => [d.date, x.slot])); for (const [d, k] of [...loose, ...extra]) setTick(d, k, true); toast('Goed gedaan, alles staat erin.'); } }, hasLink() ? 'Alles via extern gedaan? Vink het in één keer af' : 'Alles gedaan? Vink het in één keer af'));

  // De kalender gaat vanzelf mee. Een knop is er alleen als dat uit staat of niet lukte.
  if (api && !state.demo && !state.setup && !data.error && w.end >= t && w.start <= addDays(t, 14)) {
    const off = state.settings.autoSync === false;
    const failed = !off && state.lastSync?.error;
    out.push(off || failed ? card('Kalender',
      h('p', { class: 'small muted' }, off ? 'Zet hier de komende 14 dagen in je intervals.icu-kalender. Wil je dat het voortaan vanzelf gaat? Dat kies je bij Instellen, Horloge en kalender.' : `Je intervals.icu-kalender bijwerken lukte niet: ${state.lastSync.error}`),
      h('button', { class: 'btn', onclick: syncButton }, off ? 'Zet 14 dagen in de kalender' : 'Probeer opnieuw'))
      : h('p', { class: 'small muted cal-auto' }, 'Je intervals.icu-kalender gaat vanzelf mee: altijd de komende 14 dagen.'));
  }
  return out;
}

async function syncButton(e) {
  e.target.disabled = true;
  try {
    const r = await syncRange(today(), 14);
    state.lastSync = { at: new Date().toISOString(), ...r }; save();
    const text = `Kalender bijgewerkt (${dateNice(r.start)} tot ${dateNice(r.end)}): ${r.made} nieuw, ${r.changed} gewijzigd, ${r.removed} verwijderd.`;
    log('kalender', text);
    toast(text);
  } catch (err) {
    toast(err.message, true);
  }
  render();
}

let fixOpen = false;
// Ging er meer dan één niet door, dan staan ze samen in één vak. Alleen de eerste heeft een gele knop.
function fixCard(list) {
  const known = hasLink() || state.demo;
  if (list.length === 1) return h('section', { class: 'card fix' }, fixItem(list[0], known, true, true));
  const rows = h('div', { class: 'fix-l' }, list.map((f, i) => h('div', {}, fixItem(f, known, !i, false)))); const ask = known ? `${list.length} trainingen niet gelukt` : `Heb je deze ${list.length} gedaan?`;
  const n = list.filter((f) => f.type === 'move').length; // één regel, zodat je dagen in beeld blijven
  return h('details', { class: 'card fix fix-fold', open: fixOpen, ontoggle: (e) => { fixOpen = e.currentTarget.open; } }, h('summary', {}, h('span', {}, h('b', {}, ask), h('small', {}, !known ? 'Tik om ze af te vinken' : n ? `${n === 1 ? 'Eén kun' : `${n} kun`} je inhalen` : 'Inhalen hoeft niet'))), rows);
}
function fixItem(f, known, first, alone) {
  const s = make(f.session.spec);
  const title = !alone ? `${showName(s.name)}, ${dayLong(f.from)}` : known ? `Niet gelukt: ${showName(s.name)}` : `Heb je deze gedaan? ${showName(s.name)}, ${dayLong(f.from)}`;
  const gone = f.type === 'move' ? rideOf(dayPlan(f.to)) : null; // wat er die dag nu staat
  const drop = () => { state.handled[f.id] = 'genegeerd'; save(); log('gemist', `${s.name} (${dateFull(f.from)}) blijft staan`, f.from); render(); };
  const body = f.type === 'move'
    ? `${known ? 'Je kunt hem inhalen' : 'Niet gedaan? Je kunt hem inhalen'} op ${dateFull(f.to)}. ${f.reason}${gone ? ` ${showName(make(gone.spec).name)} vervalt dan.` : ''}`
    : `${known ? '' : 'Niet gedaan? Geeft niks. '}${f.reason}`;
  return [h(alone ? 'h2' : 'h3', {}, title), h('p', {}, body),
    h('div', { class: 'row' },
      known ? null : h('button', { class: `btn${first ? ' primary' : ''}`, onclick: () => { setTick(f.from, 'ride', true); toast('Goed gedaan, die staat erin.'); } }, 'Ja, gedaan'),
      h('button', { class: `btn${known && first ? ' primary' : ''}`, onclick: () => applyFix(f) }, f.type === 'move' ? 'Haal in' : known ? 'Laat los' : 'Nee'),
      known ? h('button', { class: 'btn', onclick: () => setTick(f.from, 'ride', true) }, 'Toch gedaan') : null,
      f.type === 'move' ? h('button', { class: 'btn', onclick: drop }, 'Laat zitten') : null)];
}

async function applyFix(f) {
  const s = make(f.session.spec);
  state.handled[f.id] = f.type === 'move' ? 'verplaatst' : 'vervallen';
  if (f.type === 'move') {
    const fix = { id: f.id, from: f.from, ...(state.overrides[f.from] && 'ride' in state.overrides[f.from] ? { ride: state.overrides[f.from].ride } : {}) };
    state.overrides[f.from] = { ...(state.overrides[f.from] || {}), ride: null };
    await change(f.to, { ride: f.spec, fix }, `Gemist op ${dateFull(f.from)}: ${s.name} verplaatst naar ${dateFull(f.to)}. ${f.reason}`, { noteTitle: 'Coach: training verplaatst' });
  } else {
    if (!hasLink() && !state.demo) state.notDone = { ...state.notDone, [`${f.from} ride`]: true }; // je zei het zelf: dan vraagt Week het niet nog eens
    save();
    log('gemist', `${s.name} (${dateFull(f.from)}) vervalt. ${f.reason}`, f.from);
    render();
  }
}

// ---------------------------------------------------------------- analyse tonen

const adjText = (v) => (v >= 0.5 ? 'zwaarder' : v <= -0.5 ? 'lichter' : 'blijft even zwaar');

function analysisBlock(a) {
  return h('div', { class: `ana v-${a.verdict || 'geen'}` },
    h('p', { class: 'ana-h' }, `${showName(a.name)} `, h('span', { class: 'ana-v' }, !a.verdict ? 'Geen meting' : a.verdict === 'zwaar' && a.reasons.includes('Zwaarder dan gepland.') ? 'Zwaarder dan gepland' : VERDICT_TEXT[a.verdict])),
    h('ul', {}, a.reasons.map((r) => (a.verdict === 'zwaar' && r === 'Zwaarder dan gepland.' ? 'Dit kostte flink meer dan er in je schema stond. Neem na zo\'n dag wat extra rust.' : r)).map((r) => h('li', {}, plainAna(a.verdict === 'zwaar' ? r.replace(' Precies waar hij moet zitten.', '') : r)))));
}

// Op Vandaag: de coach over je laatste training, en of je op schema ligt. De cijfers staan er klein onder.
function lastRideNote(t, { day, verdict, pain }) {
  const pick = pickFor(t);
  const yest = addDays(t, -1);
  const note = (x, { cls = 'goed', flow } = {}) => h('p', { class: `last-ride v-${cls}` }, x ? h('b', {}, `${x.head} `) : null, x?.text || null,
    flow ? (x ? ` ${flow}` : h('b', {}, flow)) : null); // de cijfers erachter staan bij Voortgang
  if (otherPlan()) { // Bergop kent dat plan niet, dus wel een compliment maar geen oordeel
    return !pain && verdict.level === 'groen' && (actsBy[yest] || []).some((a) => (isRideAct(a) && !isShortRide(a)) || isRunAct(a)) ? note({ head: pick(['Lekker bezig geweest gisteren!', 'Goed gedaan gisteren!']) }) : null;
  }
  // De laatste zeven dagen: wat stond er, en is het gedaan?
  const week = [...Array(7)].map((_, i) => addDays(t, -1 - i)).map((date) => {
    const d = dayPlan(date); const ride = d ? materialize(d).find((x) => x.slot === 'ride') : null;
    return { date, ride, planned: !!ride, done: !!ride && rideDone(date, ride.spec), skipped: !!d?.skipped?.some((x) => x.slot === 'ride') };
  });
  const late = clockHour() >= 21 && !!day && !doneFor(t, day); // zegt de coach dat overslaan mag, dan niet ook nog dat er één over is
  const flow = pain || late || verdict.level !== 'groen' ? '' : proud(t, onSchedule(week), pick);
  const y = week[0];
  const now = day ? materialize(day).find((x) => x.slot === 'ride') : null;
  if (y.done && y.ride.kind === 'event') return note({ head: 'Wat een dag gisteren!', text: `${y.ride.name}: die zit erop. Geniet ervan en herstel rustig.` });
  if (now?.kind === 'event') return null; // vandaag telt alleen je tocht
  if (day && doneFor(t, day)) return flow ? note(null, { flow }) : null; // je training van vandaag zit erop: dan niet meer over gisteren
  const list = Object.values(anaStore().analysis).filter((x) => x.date < t && x.date >= addDays(t, -3) && x.verdict && x.verdict !== 'vrij').sort((a, b) => b.date.localeCompare(a.date));
  const a = list[0];
  // Alleen vragen naar een gemiste rit als je verder wel traint, anders is het zeuren.
  const other = (actsBy[yest] || []).some((x) => (isRideAct(x) && !isShortRide(x)) || isRunAct(x)); // iets anders gedaan is niet gemist
  if (a?.date !== yest && y.planned && !y.done && !other && !pain && !data.error && (strayOn(yest) || y.ride.kind === 'event' || week.some((x) => x.done))) {
    if (strayOn(yest) || y.ride.kind === 'event') { // meteen af te vinken, zonder zoeken
      const p = note({ head: y.ride.kind === 'event' ? `Is je ${goalWord(y.ride.sport === 'Run')} gisteren gelukt?` : 'Was dat gisteren je training?', text: strayOn(yest) ? 'Er kwam iets binnen dat Bergop niet mag lezen. ' : '' }, { cls: 'gemist' });
      p.append(h('button', { type: 'button', class: 'linkbtn', onclick: () => { setTick(yest, 'ride', true); toast('Afgevinkt'); } }, y.ride.kind === 'event' ? 'Ja, gelukt' : 'Ja, vink af')); return p;
    }
    return note(missedLine(verdict.level !== 'groen' || !materialize(day || { sessions: [] }).some((x) => x.slot === 'ride'), pick, !!state.notDone?.[`${yest} ride`]), { cls: 'gemist' });
  }
  if (!a) return flow ? note(null, { flow }) : null;
  const kind = QUALITY_FNS.has(a.fam) ? 'quality' : /long/.test(a.fam) ? 'long' : 'easy';
  const x = lookBack({ when: a.date === yest ? 'gisteren' : dayLong(a.date), kind, verdict: a.verdict, reasons: a.reasons, next: QUALITY_FNS.has(a.fam) ? (FAM_PLAIN[a.fam] || FAM_NAME[a.fam]).replace(/^./, (x) => x.toLowerCase()) : '', pick });
  // Na een zware training geen "op schema", maar wat het voor vandaag betekent.
  if (a.verdict === 'zwaar') {
    const next = now && !(now.hard && verdict.level === 'groen') && clockHour() < 21 && !(now && rideDone(t, now.spec)) ? afterHeavy({ kind: now?.kind, eased: verdict.level !== 'groen' }) : '';
    return note(x, { cls: a.verdict, flow: next });
  }
  return note(x, { cls: a.verdict, flow });
}

// Bovenaan Voortgang: hoe het met je gaat, in één zin, met daaronder waar de coach dat aan ziet.
const WAY = { rest: ['M8 4v14M14 4v14', 'rust'], up: ['M5 17L17 5M8 5h9v9', 'omhoog'], flat: ['M4 11h14M12 5l6 6-6 6', 'gelijk'], down: ['M5 5l12 12M17 8v9H8', 'omlaag'] };
function progressCard(t) {
  const p = progress({ acts: data.acts, well: wellBy, t, lthr: lthrFromAthlete(data.athlete), runLthr: runLthrFromAthlete(data.athlete), run: runGoal(), hours: fmtHours });
  if (!p.lines.length) return null;
  const top = (...x) => h('div', { class: 'pg-top' }, h('h2', {}, 'Wat de coach ziet'), ...x); // het oordeel naast de kop, dan de beklimmingen
  return h('section', { class: 'sec pg' }, top(h('p', { class: `pg-head${/vooruit|pakt het weer op/.test(p.head) && !/herstellen/.test(p.head) ? ' good' : ''}` }, p.head)),
    h('ul', { class: 'pg-list' }, p.lines.map((x) => h('li', { class: `pg-${x.way}` },
      svgEl('svg', { viewBox: '0 0 22 22', role: 'img', 'aria-label': WAY[x.way][1] }, svgEl('path', { d: WAY[x.way][0] })), h('div', {}, h('b', {}, x.name), h('p', {}, x.text))))), (runGoal() ? null : monthClimb(t)) || journey(t),
    p.known ? null : h('p', { class: 'muted small' }, 'Na een week of vier trainen ziet de coach of je vooruitgaat.'));
}
function analysisCard() {
  if (otherPlan()) {
    const last = [...data.acts].filter((a) => a.start_date_local).sort((a, b) => b.start_date_local.localeCompare(a.start_date_local)).slice(0, 6);
    return card('Je laatste trainingen', last.length ? h('div', { class: 'acts' }, last.map((a) => actRow(a, { day: true })))
      : h('p', { class: 'hint' }, 'Nog geen trainingen. Zodra er een in intervals.icu staat, zie je hem hier.'));
  }
  const st = anaStore();
  const list = Object.values(st.analysis).filter((x) => x.verdict).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const row = (a) => h('div', { class: 'ana-row' }, h('span', { class: 'ana-d' }, dateNice(a.date)), analysisBlock(a));
  const fams = Object.entries(st.adj).filter(([, v]) => Math.abs(v) >= 0.2);
  return h('details', { class: 'more' }, h('summary', {}, 'Per training'),
    h('p', { class: 'muted small' }, 'Ging een training makkelijk, dan wordt de volgende van die soort zwaarder. Was hij zwaar, dan lichter.'),
    fams.length ? h('div', { class: 'adj' }, fams.map(([k, v]) => h('span', { class: `adj-c ${v > 0 ? 'up' : v < 0 ? 'down' : ''}` }, `${FAM_PLAIN[k] || cap(FAM_NAME[k] || k)}: ${adjText(v)}`))) : null,
    list.length
      ? list.map(row)
      : h('p', { class: 'hint' }, 'Nog geen trainingen om te bekijken. Train met je horloge of hartslagband, dan verschijnt hier wat de coach ziet.'));
}

// Kracht vlak voor een zware dag schuift op. Dan staat erbij van welke dag; dat volgt uit de dagen die je koos.
// Hoe lang je echt bezig was: bij "gedaan" hoort je eigen tijd, niet de geplande.
function realMin(date, x) {
  if (x.kind === 'event') return 0;
  const mine = (actsBy[date] || []).filter((a) => (x.slot === 'gym' ? isGymAct(a) : sessionDone({ slot: 'ride', spec: x.spec }, [a])));
  return Math.round(Math.max(0, ...mine.map((a) => (a.moving_time || 0) / 60)));
}
// Wat je bij een training ziet staan: na "gedaan" je eigen tijd, overal dezelfde.
const shownMin = (date, x) => (statusOf(date, x)[0] === 'gedaan' && realMin(date, x)) || x.minutes;
// De finishvlag, voor de dag waar je het voor doet.
const finishFlag = () => svgEl('svg', { viewBox: '0 0 30 26', class: 'peek-flag', 'aria-hidden': 'true' }, svgEl('path', { d: 'M3 2v23', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round' }), svgEl('rect', { x: 5, y: 2, width: 24, height: 15, fill: '#fff', stroke: '#1c1c1c', 'stroke-width': 1 }), svgEl('path', { d: 'M5 2h6v5H5zM17 2h6v5h-6zM11 7h6v5h-6zM23 7h6v5h-6zM5 12h6v5H5zM17 12h6v5h-6z', fill: '#1c1c1c' }));
const weekSessions = (w) => weekPlan(w).days.flatMap((d) => materialize(d).map((x) => [d.date, x]));
function weekPeek(w, t) {
  const now = w.start <= t && t <= w.end; const list = weekSessions(w); const min = weekMin(w); const big = list.find(([, x]) => x.kind === 'event')?.[1];
  const km = (d) => (d === state.settings.eventDate ? state.settings.eventKm : midGoals(state.settings).find((m) => m.date === d)?.km);
  return [h('div', { class: 'peek-h' },
    h('p', { class: 'peek-t' }, h('b', {}, `Week ${w.number}`), ' ', h('span', {}, now ? 'deze week' : `${dateNice(w.start)} tot ${dateNice(w.end)}`)),
    h('button', { type: 'button', class: 'linkbtn', 'aria-label': `Open week ${w.number}`, onclick: () => { setViewWeek(w.start); setOpenDay(null); setTab('week'); render(); } }, min ? h('b', {}, fmtHours(r5(min)), big ? h('small', {}, big.sport === 'Run' ? ' + loop' : ' + tocht') : null) : null, h('span', {}, 'Open week'), chevron('M9 5l7 7-7 7'))),
  list.length ? h('ul', { class: 'peek-l' }, list.map(([d, x]) => h('li', { class: x.kind === 'event' ? 'peek-goal' : '' }, h('span', { class: 'peek-d' }, dayShort(d)), h('span', { class: 'peek-n' }, showName(x.name), typeOf(x.name) ? h('small', { class: 'peek-k' }, typeOf(x.name)) : null, d <= t && statusOf(d, x)[0] === 'gedaan' ? h('small', { class: 'peek-ok' }, 'gedaan') : null), h('span', { class: 'peek-p' }, x.blocks ? profileChart(x.blocks, { mini: true, run: x.sport === 'Run' }) : x.kind === 'event' ? finishFlag() : null), h('span', { class: 'peek-m' }, x.kind === 'event' ? (km(d) ? `${kmText(km(d))} km` : '') : fmtHours(near5(x.minutes)))))) : h('p', { class: 'muted' }, 'Rust')];
}
function phaseText(phase, s) {
  // Zijn je dagen te kort voor zwaarder werk, dan belooft het plan dat ook niet.
  const hard = otherPlan() ? 1 : weeks().filter((w) => w.phase === phase).flatMap((w) => weekPlan(w).days).flatMap((d) => d.sessions).filter((x) => x.slot === 'ride' && !isLongFn(x.spec.fn) && x.spec.fn !== 'event' && hardFn(x.spec.fn, x.spec.phase)).length;
  const long90 = () => weeks().filter((w) => w.phase === phase).flatMap((w) => weekPlan(w).days).some((d) => d.sessions.some((x) => x.spec.fn === 'long' && x.spec.min >= 90));
  if (!hard && !otherPlan() && (phase === 'opbouw' || (phase === 'specifiek' && !isRunGoal(s) && !long90()) || (phase === 'basis' && !isRunGoal(s)))) return `Rustige ${isRunGoal(s) ? 'lopen' : 'ritten'} die passen bij je tijd. Zo bouw je conditie op.`;
  if (phase !== 'specifiek' || isRunGoal(s) || otherPlan()) return phaseGoal(phase, s);
  // Vragen je tussendoelen de meeste weken, dan belooft deze fase geen reeks lange ritten.
  const own = weeks().filter((w) => w.phase === phase); const big = own.filter((w) => weekPlan(w).days.some((d) => d.sessions.some((x) => x.spec.fn === 'long' && x.spec.min >= 90)));
  if (own.some((w) => w.mid && !w.swap) && big.length < own.length / 2) return 'Rond je tussendoelen train je korter, zodat je fris bent. In de weken ertussen komt je langere rit terug.';
  const longs = own.flatMap((w) => weekPlan(w).days).flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'long').map((x) => make(x.spec));
  return !longs.length || longs.some((x) => x.blocks.some((b) => b.steps.some((q) => q.p > 70))) ? phaseGoal(phase, s)
    : `Rustige lange ritten, zo lang als je tijd toelaat.${hard ? ' Het zwaardere werk zit in je trainingen door de week.' : ''}`;
}
// Zolang je zelf geen gymdagen koos, kiest Bergop ze: dan is er ook niets verschoven.
const gymOwn = () => state.settings.gymPicked || String(state.settings.gymDays) !== String(DEFAULT_SETTINGS.gymDays);
function gymMoved(day, x) {
  if (state.settings.gymFix && weekStart(day.date) >= state.settings.gymFix) return '';
  if (!gymOwn() && state.settings.gymMode !== 'mix') return '';
  const s = state.settings; const mix = s.gymMode === 'mix';
  const days = weekPlan(weekFor(weeks(), day.date)).days;
  if (mix && !days.some((d) => d.sessions.some((y) => y.spec.fn === 'gym'))) return ''; // rustige week: alles thuis
  const own = x.spec?.fn === 'mat' && mix ? s.matDays || [] : s.gymDays || [];
  const same = (y) => y.slot === 'gym' && (!mix || y.spec.fn === x.spec?.fn); // bij Beide elk soort apart
  if (x.slot !== 'gym' || s.gymMode === 'none' || state.overrides[day.date] || own.includes(dow(day.date))) return '';
  const on = (i) => days.find((d) => dow(d.date) === i);
  const open = own.filter((i) => on(i) && !on(i).free && !state.overrides[on(i).date] && !on(i).sessions.some(same));
  // Zijn er twee verschoven, dan krijgt elk zijn eigen dag.
  const moved = days.filter((d) => d.sessions.some(same) && !own.includes(dow(d.date)) && !state.overrides[d.date]);
  const from = moved.length > 1 ? open[moved.findIndex((d) => d.date === day.date)] : open.sort((a, b) => Math.abs(a - dow(day.date)) - Math.abs(b - dow(day.date)))[0];
  return from == null ? '' : `verschoven van ${dayLong(on(from).date).toLowerCase()}`;
}
const heavyOn = (d) => !!d?.sessions.some((x) => x.slot === 'ride' && (x.spec.fn === 'event' || hardFn(x.spec.fn, x.spec.phase) || isLongFn(x.spec.fn)));
// Op een krachtdag voor iets zwaars: een tip, met de beste andere dag als knop. Jij beslist, Bergop verplaatst niets.
function gymTip(day) {
  const t = today(); if (!day || day.date < t || otherPlan()) return null;
  const gym = day.sessions.find((x) => x.slot === 'gym'); const own = gym && materialize(day).find((x) => x.slot === 'gym');
  if (own?.kind !== 'gym' || gym.spec.extra || statusOf(day.date, own)[0] === 'gedaan' || state.gymStay?.includes(day.date)) return null;
  const next = dayPlan(addDays(day.date, 1))?.sessions.find((x) => x.slot === 'ride' && (x.spec.fn === 'event' || hardFn(x.spec.fn, x.spec.phase) || isLongFn(x.spec.fn))); if (!next) return null;
  const run = isRunFn(next.spec.fn) || next.spec.sport === 'Run';
  const what = next.spec.fn === 'event' ? (run ? 'je loop' : 'je tocht') : isLongFn(next.spec.fn) ? `je lange ${run ? 'loop' : 'rit'}` : make(next.spec).kind === 'test' ? 'je test' : 'een zware training';
  const fit = (d) => !heavyOn(d) && !heavyOn(dayPlan(addDays(d.date, 1))); const free = gymRoom(day, fit); const best = free.find((d) => !d.sessions.length) || free[0];
  return h('section', { class: 'gym-tip', role: 'note' }, h('p', {}, h('b', {}, `${day.date === t ? 'Morgen' : 'De dag erna'} staat ${what} klaar. `), `Tip: ${best ? 'verplaats je kracht' : 'houd je kracht licht'}, dan begin je met frisse benen.`),
    h('div', { class: 'row wrap' }, best ? h('button', { type: 'button', class: 'btn primary', 'aria-label': `Verplaats naar ${dateFull(best.date)}`, onclick: () => gymTo(day, gym, best.date) }, `Naar ${dateFull(best.date)}`) : null,
      free.length > 1 ? moveGym(day, gym, { fit: (d) => fit(d) && d.date !== best.date, label: 'Andere dag…' }) : null,
      h('button', { type: 'button', class: 'btn', onclick: () => change(day.date, { gym: null }, `${make(gym.spec).name} overgeslagen`) }, 'Sla over'),
      h('button', { type: 'button', class: 'btn', onclick: () => { state.gymStay = [...(state.gymStay || []).filter((d) => d >= t), day.date]; save(); render(); } }, 'Laat staan')));

}
function dayPanel(day, sess) {
  const t = today();
  const panel = h('div', { class: 'day-p' });
  const acts = day.date < t ? {} : dayActs(day);
  for (const x of sess) panel.append(sessionRow(day.date, x, { detail: true, acts: acts[x.slot], lone: sess.length === 1 && x.kind !== 'event' })); // de naam en de duur staan al in de dag erboven
  if (day.date >= t && sess.some((x) => gymMoved(day, x))) panel.append(h('p', { class: 'hint' }, 'Kracht schuift op als de dag erna zwaar is. Zo begin je daar fris aan.'));
  const tip = gymTip(day); if (tip) panel.append(tip);
  const long = day.sessions.find((x) => x.slot === 'ride' && isLongFn(x.spec.fn)); const swap = long && day.date >= t && dow(day.date) > 4 ? moveMenu(day, long, true) : null;
  if (swap && acts.ride) acts.ride.querySelector('.row').prepend(swap); // alles wat je aan een dag kunt veranderen, staat op één plek
  const stray = day.date <= t ? strayOn(day.date) : null; const mine = day.date <= t ? mineBtn(day.date, day) : null;
  if (stray) panel.prepend(h('div', { class: 'day-ext' }, actRow(stray), mine?.matches?.('.linkbtn') ? (mine.className = 'btn', mine) : mine)); // eerst wat er binnenkwam, dan pas de training
  for (const a of analysisOf(day.date)) panel.append(analysisBlock(a));
  if (mine && !stray) panel.append(mine);
  if (canLate(day.date, day)) panel.append(h('p', {}, 'Er stond niets. Ging je toch op pad?'), h('button', { type: 'button', class: 'btn', onclick: () => anywaySheet(day.date) }, 'Toch getraind'));
  if (day.date < t) return panel;
  if (!sess.length && (day.free || canAnyway(day.date, day))) panel.append(h('p', {}, extraText(day)), stray ? '' : extraBtn(day) || (canAnyway(day.date, day) ? h('button', { type: 'button', class: 'btn', onclick: () => anywaySheet(day.date) }, 'Toch trainen') : ''));
  const both = besideBtn(day.date, day); if (both && !stray) panel.append(h('div', { class: 'row wrap' }, both));
  onceHint(panel);
  const longer = plusBlock(day) || longerBlock(day);
  const side = innerWidth >= 1180 && panel.querySelector('.detail:has(> .profile-fig)'); // op een laptop bij de andere knoppen, niet onder alle stappen
  if (longer && side) { const tick = side.querySelector(':scope > .tick'); if (tick) tick.before(longer); else side.append(longer); } else if (longer) panel.append(longer);
  if (acts.rest) panel.append(acts.rest);
  return panel;
}
// Rit en kracht op één dag: de uitleg over afvinken één keer is genoeg.
function onceHint(root) { [...root.querySelectorAll('.tick > .hint')].filter((x) => x.textContent.startsWith('Neem je hem op')).slice(1).forEach((x) => x.remove()); }
// Passen de knoppen op je telefoon niet boven het menu, dan komt het woord van de coach eronder te staan.
function fitHero() {
  if (tab !== 'vandaag' || innerWidth >= 500 || !$main.querySelector) return;
  const say = $main.querySelector('.hero .lens > .coach'); const own = $main.querySelector('.hero > .hero-acts'); const acts = $main.querySelector('.hero .advice .row') || own; if (!acts) return; // vraagt de coach iets, dan tellen zijn knoppen
  const low = () => acts.getBoundingClientRect().bottom + window.scrollY > $nav.getBoundingClientRect().top - 6;
  const hero = $main.querySelector('.hero'); if (hero.querySelector('.hero-mtn.is-done')) return; // je training zit erop: dan gaat het compliment voor de knoppen
  const why = hero.querySelector('.why-s'); const talk = hero.querySelector('.coach');
  if (why && talk && !talk.children.length) { const rest = talk.textContent.replace(why.textContent.trim(), '').replace('Doe het vandaag liever rustig aan.', '').trim(); if (rest) talk.textContent = rest; else talk.remove(); } // de reden staat al boven de knoppen
  if (own && own === acts && say && low()) own.after(say);
  if (low()) hero.classList.add('snug'); // eerst de tekening lager
  if (low()) hero.classList.add('tight'); // past het dan nog niet, dan mag de tekening weg: de blokken staan ook in Week
}
// De knoppen per training: ride en gym horen bij hun eigen training, rest is voor een dag waar de rit is overgeslagen.
function dayActs(day) {
  const ride = day.sessions.find((x) => x.slot === 'ride');
  const gym = day.sessions.find((x) => x.slot === 'gym');
  const btns = h('div', { class: 'row wrap' });
  const undo = state.overrides[day.date] && !state.overrides[day.date].frozen ? h('button', { class: 'btn', onclick: () => undoDay(day.date) }, 'Terug naar het plan') : null;
  if (ride && isRunFn(ride.spec.fn)) {
    btns.append(...[
      ...easierBtns(day),
      h('button', { class: 'btn', onclick: () => skipAhead(day.date) }, 'Loop overslaan'),
      ...(canRun(day) ? swapBtns(day) : []),
      moveMenu(day, ride)].filter(Boolean));
  } else if (ride && ride.spec.fn !== 'event') {
    btns.append(...[
      ...easierBtns(day),
      h('button', { class: 'btn', onclick: () => skipAhead(day.date) }, 'Rit overslaan'),
      insideBtn(day) || outsideBtn(day),
      ...(canRun(day) ? swapBtns(day) : []),
      moveMenu(day, ride)].filter(Boolean));
  }
  if (ride && undo) btns.append(undo);
  return {
    ride: ride && btns.childElementCount ? h('details', { class: 'more acts' }, h('summary', {}, 'Deze dag anders'), btns, rouvyWhy(day)) : null,
    gym: gym ? h('details', { class: 'more acts' }, h('summary', {}, ride ? `${gym.spec.fn === 'gym' ? 'Kracht' : 'Matoefeningen'} anders` : 'Deze dag anders'), h('div', { class: 'row wrap' },
      h('button', { class: 'btn', onclick: () => change(day.date, { gym: null }, `${make(gym.spec).name} overgeslagen`) }, gym.spec.fn === 'gym' ? 'Kracht overslaan' : 'Overslaan'), moveGym(day, gym), !ride && undo)) : null,
    rest: !ride && !gym && undo ? h('div', { class: 'row wrap' }, undo) : null,
  };
}

// Slecht weer, of geen kans om buiten te rijden: de rit naar binnen, nooit langer dan je daar wilt fietsen.
const hoursWord = (m) => (m % 60 === 0 || m % 60 === 30 ? `${num(m / 60, m % 60 ? 1 : 0)} uur` : fmtHours(m));
function insideSpec(day) {
  const { spec } = rideOf(day); const w = weekFor(weeks(), day.date);
  const hard = (d) => { const x = rideOf(dayPlan(d)); return !!x && (hardFn(x.spec.fn, x.spec.phase) || isLongFn(x.spec.fn) || x.spec.fn === 'event'); };
  const heavy = w ? weekPlan(w).days.filter((d) => d.date !== day.date && d.sessions.some((x) => x.slot === 'ride' && hardFn(x.spec.fn, x.spec.phase))).length : 0;
  const calm = !w || easyWeek(w) || !!w.mid || !!w.after || hurtNow() || (day.date === today() && !freshToday) || heavy >= 2
    || hard(addDays(day.date, -1)) || hard(addDays(day.date, 1)) || (rideTier(state.settings, w) === 'starter' && w.idx < 4);
  const fam = spec.phase === 'basis' ? 'tempo' : 'sweetspot';
  const neu = insideRide(spec, state.settings, { calm, lvl: w ? Math.min(adjustedLvl(fam, spec.lvl ?? 1), capFor(fam, w)) : spec.lvl ?? 1 });
  // Twee weekenden achter elkaar binnen: dan zegt de coach er één keer iets over.
  const went = (n) => (state.settings.insideWeeks || []).includes(addDays(weekStart(day.date), -7 * n));
  return neu.wasLong && went(1) && !went(2) ? { ...neu, again: true } : neu;
}
function insideBtn(day) {
  if (!inside() || !canRun(day)) return null;
  const { spec } = rideOf(day);
  if (spec.indoor || isRunFn(spec.fn) || isSwapped(spec)) return null;
  const neu = insideSpec(day);
  return h('button', { type: 'button', class: 'btn', onclick: () => change(day.date, { ride: neu }, neu.out
    ? `${showName(make(spec).name)} (${fmtHours(make(spec).minutes)}) wordt binnen ${showName(make(neu).name)} (${fmtHours(make(neu).minutes)})` : `${make(spec).name}: binnen in plaats van buiten`) },
  neu.out ? `Kan niet buiten? ${hoursWord(neu.min).replace(' ', '\u00a0')}\u00a0binnen${neu.wasLong && neu.fn !== 'z2' ? ', wel steviger' : ''}` : 'Toch binnen');
}
function outsideBtn(day) {
  const { spec } = rideOf(day);
  if (!inside() || !spec.indoor || spec.wasLong || isSwapped(spec)) return null; // een geruilde lange rit zet je terug met "Terug naar het plan"
  const { out, ...rest } = spec;
  return h('button', { type: 'button', class: 'btn', onclick: () => change(day.date, { ride: { ...rest, indoor: false, min: out || spec.min } }, `${make(spec).name}: buiten in plaats van binnen`) }, 'Toch buiten');
}

// De lange training is ingekort op je weekuren. Komt het een keer uit, dan maak je hem met één
// tik langer, en net zo makkelijk weer terug. Niet aanbieden als een blessure opspeelt.
function longerBlock(day) {
  const ride = day.sessions.find((x) => x.slot === 'ride');
  if (!ride || day.date < today() || rideDone(day.date, ride.spec)) return null;
  const { more, was, ...spec } = ride.spec;
  const run = isRunFn(spec.fn);
  if (was) {
    return h('div', { class: 'longer' }, h('p', {}, h('b', {}, `Langer gemaakt: ${fmtHours(spec.min)}.`), ' Deze week kom je daarmee boven je uren.'),
      h('button', { type: 'button', class: 'btn', onclick: () => shorterAgain(day.date, { ...spec, min: was, more: spec.min }) }, `Terug naar ${fmtHours(was)}`));
  }
  if (!more || (rugOn(today())?.value ?? 0) >= 4 || (adviceNow?.t === today() && dismissedLevel(today()) == null)) return null; // ook niet als herstel vandaag voorgaat
  return h('div', { class: 'longer' }, h('p', {}, h('b', {}, 'Heb je meer tijd?'), ` ${fmtHours(spec.min)} past binnen je weekuren. Kun je een keer langer, maak er dan ${fmtHours(more)} van.`),
    h('button', { type: 'button', class: 'btn', onclick: () => change(day.date, { ride: { ...spec, min: more, was: spec.min } }, `${run ? 'Lange duurloop' : 'Lange rit'} langer gemaakt: ${fmtHours(more)} in plaats van ${fmtHours(spec.min)}`) }, `Maak er ${fmtHours(more)} van`));
}
async function shorterAgain(date, spec) {
  await change(date, { ride: spec }, `${isRunFn(spec.fn) ? 'Lange duurloop' : 'Lange rit'} weer ${fmtHours(spec.min)}, binnen je weekuren`);
}

export {
  analysisCard, fitHero, gymMoved, gymOwn, gymTip, insideBtn, lastRideNote, longerBlock, onceHint, phaseText, progressCard, shownMin, viewWeekTab,
  weekFacts, weekHours, weekPeek,
};
