// Plan.
// Wat de schermen delen (je plan, je gegevens, tekenen en opslaan), staat in app.js.
import { goalAdvice } from './coach.js';
import { addDays, dateFull, dateNice, daysBetween, weekStart } from './dates.js';
import { PHASES, generateWeek, isRunAct, isRunFn, longNeed, longOk, plusOf, reach, season } from './engine.js';
import { EVENTS } from './events.js';
import { h } from './ui.js';
import { fmtHours, make } from './workouts.js';
import {
  actsBy, cap, card, didGoal, extraWeeks, fitLine, ftp, handRide, hasGoal, hasLink, kmText, landLine, materialize, otherPlan, pickedWeight, plusWeeks,
  r5, readyLine, render, runGoal, save, setOpenDay, setTab, setViewWeek, state, statusOf, tab, timeLine, toast, today, weekPlan, weeks,
} from './app.js';
import { hurtNow } from './view-change.js';
import { askSheet, courseChart, dayFtp, dayGoals, dayWeight, openCourse, span } from './view-course.js';
import { chevron, longLoop, longWhen, pickOpen, setSetPage, settingsChanged, tooSoon } from './view-settings.js';
import { said, usedWords } from './view-time.js';
import { goalBoard, mainGoal, midShort, mountain, weekMin } from './view-today.js';
import { phaseText, weekPeek } from './view-week.js';
import { longList, longWhy, longest, renderWizard, wiz } from './wizard.js';

// Blijft de lange rit door weinig uren kort, dan zit er geen klimwerk in. Dan belooft het plan dat ook niet.
// Eén week uit je plan in het kort, onder je berg.
let planPick = null;

// ---------------------------------------------------------------- Plan

// De laatste dag van het plan: je einddoel, of de tocht die je daarna nog rijdt.
const planEnd = (all) => all.filter((w) => w.after && w.mid).pop()?.midGoal.date || state.settings.eventDate;

// Is je doel op maandag, dan is die laatste week alleen de dag zelf: die telt niet als trainingsweek. Net als op de voorpagina.
const weekCount = (all) => { const d = planEnd(all); return all.length - (all.length > 1 && d && weekStart(d) === d ? 1 : 0); };

// Is je doel krap voor waar je nu naartoe groeit? Dan zeggen we dat vroeg, met wat wel past. Eén tekst voor de wizard en Plan.
// In de wizard: terug naar stap 1 om een ander doel te kiezen.
const otherGoalBtn = () => (wiz ? h('button', { type: 'button', class: 'btn', onclick: () => { wiz.step = 0; pickOpen.goal = -2; if (state.setup) { state.setup = { step: 0 }; save(); } renderWizard(); document.getElementById('wizard').scrollTop = 0; } }, 'Kies een ander doel') : tab === 'plan' ? h('button', { type: 'button', class: 'btn', onclick: () => { setTab('instellingen'); setSetPage('goal'); render(); scrollTo(0, 0); } }, 'Kies een ander doel') : null);
// Heeft dezelfde loop een kortere afstand die wel past, dan kies je die met één tik.
const shorterRun = () => { const s = state.settings; const ev = EVENTS.find((e) => e.name === s.eventName);
  const r = (ev?.routes || []).filter((x) => x.km < Number(s.eventKm) && !tooSoon(x.km)).sort((a, b) => b.km - a.km)[0];
  return r ? h('button', { type: 'button', class: 'btn', onclick: () => { Object.assign(s, { eventKm: r.km, eventHm: r.hm ?? '' }); settingsChanged(); } }, `Kies ${kmText(r.km)} km`) : null; };
const soonNote = () => { const soon = otherPlan() || state.demo ? null : tooSoon();
  return soon ? h('section', { class: 'reach stop', role: 'note' }, h('h3', {}, 'Dit doel komt te snel'), h('p', {}, soon), h('div', { class: 'row wrap' }, shorterRun(), otherGoalBtn())) : null; };
// Bij je uren meteen eerlijk: is je doel met deze tijd krap, dan staat dat daar al. De keuzes staan aan het eind.
// Hetzelfde voor een loper: komt de langste loop niet in de buurt van wat fijn is voor je afstand?
function runTight() {
  const s = state.settings; const km = Number(s.eventKm) || 0; if (!runGoal() || otherPlan() || state.demo || !hasGoal() || km <= 15 || tooSoon()) return null;
  const need = km > 30 ? 150 : 90;
  const best = Math.max(0, ...weeks().filter((w) => !w.after).flatMap((w) => weekPlan(w).days).flatMap((d) => d.sessions).filter((x) => x.spec.fn === 'runlong').map((x) => make(x.spec).minutes));
  return best && best < need * 0.85 ? { best, need, km } : null;
}
// Anderhalf uur meer op één dag, ook in een drukke week.
const longerDay = (s, top) => ({ free: s.avail.free.map((m, i) => (i === top ? m + 90 : m)), kids: s.avail.kids.map((m, i) => (i === top && Number(m) ? m + 90 : m)) });
// Meer dan 40% te kort is niet krap maar te ver. Dat zeggen we eerlijk.
const enough = (x) => fmtHours(Math.ceil((x.need * 0.9) / 15) * 15); // vanaf hier noemt reach het goed
// Deed je minder dan de helft van je geplande lopen? Dan zegt veel fietsen nog niet dat je benen zwaarder lopen aankunnen.
function ranLess(plan) {
  const runs = plan.days.filter((d) => d.sessions.some((x) => x.slot === 'ride' && isRunFn(x.spec.fn)));
  return runs.length > 0 && runs.filter((d) => (actsBy[d.date] || []).some(isRunAct) || handRide(d.date)).length < runs.length / 2;
}
const hilly = (s) => Number(s.eventHm) >= Number(s.eventKm) * 10;
const tooFar = (x) => x.best < x.need * 0.6;
// Vlak voor je tocht verandert meer tijd niets meer.
const tooLate = () => !state.setup && daysBetween(today(), state.settings.eventDate) < 28;
// Bij het kiezen en in de eerste vier weken geen oordeel over je doel: niemand weet dan hoe snel je vooruitgaat.
const early = () => !!wiz || !!state.setup || daysBetween(state.settings.planStart || today(), today()) < 28;
const growLine = () => { const x = runGoal() || (longWhen(Math.max(0, ...state.settings.avail.free.slice(5).map(Number))).weeks) ? null : reach({ ...state.settings, holidays: state.settings.holidays ?? true }, today());
  const words = [x?.best ? `Met deze tijd groeit je lange ${runGoal() ? 'loop' : 'rit'} naar ${fmtHours(x.best)}.` : '', usedWords()].filter(Boolean).join(' ');
  return words ? h('p', { class: 'hint time-note' }, words) : null; };
const tightLine = () => (early() ? null : tightNow());
function tightNow() {
  if (tooLate()) return null;
  const rt = runTight(); if (rt) return h('p', { class: 'hint warn-t' }, `Voor ${kmText(rt.km)} km helpt een langere duurloop: die van jou groeit tot ${fmtHours(rt.best)}, en ${fmtHours(rt.need)} is fijner.`);
  const s = state.settings; if (otherPlan() || state.demo || runGoal() || !s.grow || !hasGoal()) return null;
  const x = reach(state.setup ? { ...s, holidays: s.holidays ?? true } : s, today());
  const bodyFirst = () => { const top = s.avail.free.indexOf(Math.max(...s.avail.free)); return reach({ ...s, holidays: s.holidays ?? true, avail: longerDay(s, top) }, today())?.best <= x.best + 5; };
  if (x && !x.ok && bodyFirst()) return h('p', { class: 'hint warn-t' }, `Je lange rit groeit vanaf wat je nu rijdt, tot ${fmtHours(x.best)}. Meer uren invullen verandert dat nu niet.`);
  return !x || x.ok ? null : h('p', { class: 'hint warn-t' }, `Voor ${kmText(s.eventKm)} km is een lange rit van ${enough(x)} fijner. Die van jou groeit tot ${fmtHours(x.best)}.`);
}
// Wat helpt er echt bij een krap doel: meer tijd op één dag, of een latere datum? Dat rekent Bergop na, want met weinig uren
// maakt een latere datum niets uit.
function whatHelps() {
  const s = { ...state.settings, holidays: state.settings.holidays ?? true }; const run = runGoal();
  const best = (x) => (run ? Math.max(0, ...season(x).filter((w) => !w.after).flatMap((w) => generateWeek(w, x, 1).days).flatMap((d) => d.sessions).filter((y) => y.spec.fn === 'runlong').map((y) => y.spec.min || 0)) : reach(x, today())?.best || 0);
  const top = s.avail.free.indexOf(Math.max(...s.avail.free)); const now = best(s);
  const more = best({ ...s, avail: longerDay(s, top) }) >= now + 25;
  const later = best({ ...s, eventDate: addDays(s.eventDate, 56) }) > now + 10;
  const mid = !run && s.mids?.length && best({ ...s, mids: [] }) >= now + 25;
  return [mid ? `Je ${s.mids.length > 1 ? 'tussendoelen kosten' : 'tussendoel kost'} je een paar lange ritten.` : '', more ? 'Een dag met wat meer tijd helpt het meest.' : '', later ? `Een latere datum helpt ${more ? 'ook' : 'je verder'}.` : ''].filter(Boolean).join(' ');
}
// Een kortere afstand van dezelfde tocht: de langste die past, en de knop om hem te kiezen.
const shorterRide = (x) => { const s = state.settings;
  const kms = (EVENTS.find((e) => e.name === s.eventName)?.routes || []).filter((r) => Number(r.km) < Number(s.eventKm) && longOk(x.best, longNeed(r.km, r.hm))).map((r) => Number(r.km));
  return kms.length ? Math.max(...kms) : null; };
const rideBtn = (km) => h('button', { type: 'button', class: 'btn', onclick: () => { const s = state.settings; const ev = EVENTS.find((e) => e.name === s.eventName); const r = ev.routes.find((q) => Number(q.km) === km);
  Object.assign(s, { eventKm: r.km, eventHm: r.hm ?? '', summitName: r.summit?.name ?? ev.summit?.name ?? '', summitAlt: r.summit?.alt ?? ev.summit?.alt ?? null }); settingsChanged(); } }, `Kies ${kmText(km)} km`);
// Wanneer deed je je laatste FTP-test? Een test die verviel omdat je FTP al klopte, telt ook.
function testedOn(t = today()) {
  if (runGoal() || otherPlan() || state.demo || state.setup || !hasGoal()) return null;
  for (const w of weeks().filter((x) => x.start <= t).reverse()) {
    if (state.settings.noTest?.[w.start]) return w.start;
    if (!w.ftpTest) continue;
    const day = weekPlan(w).days.find((d) => d.date <= t && d.sessions.some((x) => x.spec.fn === 'ramptest' && statusOf(d.date, x)[0] === 'gedaan'));
    if (day) return day.date;
  }
  return null;
}
// Na 2 tot 3 weken één keer advies over hoe je je doel het beste haalt. Zo belooft de wizard het. Het zegt alleen wat er
// gemeten is of uit je schema volgt, en nooit wat je wel of niet zou kunnen. Na vier weken praat timeCard verder.
const adviceFits = () => { const s = state.settings; return !otherPlan() && hasGoal() && !s.example && daysBetween(s.planStart || today(), s.eventDate) >= 56; };
function goalCard(t) {
  const s = state.settings; const n = daysBetween(s.planStart || t, t);
  if (state.demo || state.setup || !adviceFits() || n < 14 || n > 27 || state.timeTalk?.best === s.planStart || hurtNow()) return null;
  const on = testedOn(t); if (!on && n < 21) return null; // liefst na je test, en anders na drie weken
  const kg = pickedWeight()?.value; const f = ftp(); const run = runGoal();
  const long = Math.max(0, ...weeks().filter((w) => w.end >= t && !w.after).flatMap((w) => weekPlan(w).days).flatMap((d) => d.sessions).filter((x) => x.spec.fn === (run ? 'runlong' : 'long')).map((x) => make(x.spec).minutes));
  const map = dayGoals(t).find((g) => g.date === s.eventDate); const x = run ? null : reach(s, today());
  const y = goalAdvice({ run, wkg: on && f && kg ? f / kg : null, map: !!map, long: long ? fmtHours(long) : '', help: (run ? runTight() : x && !x.ok) ? whatHelps() : '' });
  const done = () => { said('best', s.planStart); save(); render(); };
  return h('section', { class: 'talk', 'aria-labelledby': 'best-t' }, h('h2', { id: 'best-t' }, `Zo werk je naar ${mainGoal().short} toe`), ...y.map((p) => h('p', {}, p)),
    h('div', { class: 'row wrap' }, h('button', { type: 'button', class: 'btn', onclick: done }, 'Duidelijk'),
      map && on && f && kg ? h('button', { type: 'button', class: 'btn', onclick: () => openCourse(map) }, 'Bekijk je tochtkaart') : on && f && !kg ? h('button', { type: 'button', class: 'btn', onclick: () => { setTab('instellingen'); setSetPage('body'); render(); scrollTo(0, 0); } }, 'Vul je gewicht in') : null));
}
function reachNote() {
  if (early() || tooLate()) return null;
  const rt = runTight();
  if (rt) return h('section', { class: 'reach', role: 'note' }, h('h3', {}, 'Zo kom je nog verder'),
    h('p', {}, `Met deze tijd kom je tot een lange duurloop van ${fmtHours(rt.best)}. Voor ${kmText(rt.km)} km is ${fmtHours(rt.need)} fijner.`),
    h('p', {}, `${whatHelps()} Een kortere afstand kan ook.`.trim()), otherGoalBtn());
  const s = state.settings; if (otherPlan() || state.demo || runGoal() || !s.grow || !hasGoal()) return null;
  const x = reach(state.setup ? { ...s, holidays: s.holidays ?? true } : s, today()); const less = state.timeTalk?.less; const eased = less && daysBetween(less, today()) < 28; // net korter gemaakt: dan niet meteen om meer tijd vragen
  if (!x || x.ok || (eased && !tooFar(x))) return null;
  const km = shorterRide(x);
  // Houdt de tijd van die dag je lange rit klein, zeg dat dan, met de knop die helpt. Een koppeling verandert daar niets aan.
  const bound = s.longFit && (reach({ ...s, longFit: false, holidays: s.holidays ?? true }, today())?.best || 0) >= x.best + 25;
  return h('section', { class: `reach${tooFar(x) ? ' stop' : ''}`, role: 'note' },
    h('h3', {}, tooFar(x) ? 'Dit is nog een flinke stap' : 'Zo kom je nog verder'),
    h('p', {}, `${bound ? 'Met de tijd die je nu hebt,' : 'In jouw tempo'} kom je tot een lange rit van ${fmtHours(longest(longList()) || x.best)}. Voor ${kmText(s.eventKm)} km${hilly(s) && longNeed(s.eventKm, s.eventHm) > longNeed(s.eventKm) ? ' met zoveel klimmen' : ''} is ${enough(x)} fijner.`),
    h('p', {}, [km ? `De ${km} km past goed bij waar je dan staat.` : hilly(s) && x.km >= Number(s.eventKm) * 0.9 ? 'Een tocht van deze lengte met minder klimmen past goed bij waar je dan staat.' : x.km >= 40 && x.km < Number(s.eventKm) ? `Een tocht van rond de ${x.km} km${hilly(s) ? ' met minder klimmen' : ''} past goed bij waar je dan staat.` : '', whatHelps()].filter(Boolean).join(' ')),
    km ? rideBtn(km) : otherGoalBtn(),
    bound ? h('p', { class: 'hint' }, 'Mag je lange rit soms langer duren dan de tijd van die dag? ', h('button', { type: 'button', class: 'linkbtn', onclick: () => { s.longFit = false; settingsChanged(); toast('Je lange rit mag nu langer duren'); } }, 'Lange rit mag langer'))
      : x.data || hasLink() ? h('p', { class: 'hint' }, 'Gaat het sneller dan verwacht, dan past je schema zich aan en verdwijnt deze melding.')
      : h('p', { class: 'hint' }, 'Met een koppeling ziet Bergop hoe je lange ritten gaan. Gaan ze goed, dan worden ze sneller langer.'));
}
// Een schema van voor versie 108 bouwt pas stap voor stap op als je dat zelf aanzet, vanaf de eerstvolgende maandag.
function growCard() {
  const s = state.settings; if (otherPlan() || state.demo || runGoal() || !hasGoal() || s.example) return null;
  if (!s.grow) {
    return card('Je lange rit stap voor stap langer',
      h('p', {}, 'Je uren per week blijven zoals je ze opgaf. Daarbinnen begint je lange rit bij wat je nu kunt, en wordt hij stap voor stap langer. Was je ziek of ging het zwaar, dan doe je het rustiger aan.'),
      h('p', { class: 'small muted' }, 'Vanaf maandag. Je eerste lange ritten kunnen korter worden dan nu. Terug kan altijd.'),
      h('button', { class: 'btn', onclick: () => { s.grow = addDays(weekStart(today()), 7); settingsChanged(); toast(`Vanaf ${dateNice(s.grow)} wordt je lange rit stap voor stap langer`); } }, 'Stap voor stap opbouwen'));
  }
  return h('p', { class: 'small muted grow-on' }, `Je lange rit volgt wat je aankunt, en je week blijft binnen de uren die je opgaf${plusWeeks().length ? `, op ${extraWeeks(plusWeeks().length)} met iets extra na` : ''}. `,
    h('button', { type: 'button', class: 'linkbtn', onclick: () => askSheet('Liever de vaste opbouw?', 'Dan volgt je lange rit een vast schema naar je doel, ook als dat meer is dan je nu gewend bent. De uren van je komende weken veranderen mee. Terug kan altijd.', 'Vaste opbouw', () => { s.grow = ''; settingsChanged(); toast('Je schema volgt weer de vaste opbouw'); }) }, 'Kies een vaste opbouw'));
}
// Wat je op de berg ziet, op Plan en aan het eind van de wizard hetzelfde.
const noGym = (s) => s.gymMode === 'none' || !(s.gymDays?.length || (s.gymMode === 'mix' && s.matDays?.length));
const mtnNote = (ws) => `Elk vak is een week, met je uren erin${noGym(state.settings) ? '' : ', ook die van kracht'}. Hoe roder, hoe meer uren.${ws.some((w) => w.mid) ? ' Zwart is een week met een tussendoel, zonder de uren van die dag zelf.' : ''}`;
function viewPlan() {
  const all = weeks();
  const t = today();
  const out = [];
  const s = state.settings;
  // Dezelfde berg als op Vandaag, met daaronder elke week als balk in de kleur van zijn vak.
  const to = daysBetween(t, s.eventDate);
  // Tik een week in je berg aan en je ziet wat je dan doet. Zonder keuze is dat deze week.
  const inMtn = all.filter((w) => w.phase !== 'na'); const cur0 = inMtn.find((w) => w.start === planPick) || inMtn.find((w) => w.end >= t) || inMtn[inMtn.length - 1];
  const peek = h('div', { class: 'peek' }); let held = false;
  const showPeek = (w) => { planPick = w.start; if (held) peek.style.minHeight = `${peek.offsetHeight}px`; /* krimpt niet, anders verspringt alles onder je vinger */ peek.replaceChildren(...weekPeek(inMtn.find((x) => x.start === w.start), t)); }; showPeek(cur0);
  const pickOf = { at: cur0.start, on: showPeek, say: (w) => `Week ${w.number}, ${dateNice(w.start)}, ${fmtHours(r5(weekMin(w)))}` };
  const m = mountain(t, all, false, true, true, goalBoard(to < 0 ? `✓ ${!didGoal() ? 'geweest' : runGoal() ? 'gelopen' : 'gereden'}` : to === 0 ? 'Vandaag' : `Nog ${to} ${to === 1 ? 'dag' : 'dagen'}`), null, innerWidth >= 1000, pickOf);
  m.svg.addEventListener('pointerdown', () => { held = true; const up = () => { held = false; peek.style.minHeight = ''; for (const e of ['pointerup', 'pointercancel']) removeEventListener(e, up); }; for (const e of ['pointerup', 'pointercancel']) addEventListener(e, up); }); // alleen tijdens het slepen even hoog, ook als je naast de berg loslaat
  const ahead = h('p', { class: 'sub', hidden: true }); const why = h('div', {});
  out.push(card(`Naar ${s.eventName}`,
    h('p', { class: 'sub' }, `${weekCount(all) === 1 ? '1 week' : `${weekCount(all)} weken`}, van ${dateFull(s.planStart)} tot ${dateFull(planEnd(all))}. Tik op een week.`),
    h('div', { class: 'plan-mtn' }, m.svg, m.slide), peek, ahead,
    h('details', { class: 'more' }, h('summary', {}, 'Uitleg bij je berg'), h('p', { class: 'small muted' }, mtnNote(all)), why,
      ...[timeLine(), fitLine(), landLine(), readyLine()].filter(Boolean).map((x) => h('p', { class: 'small muted' }, x)), s.grow ? growCard() : null),
    ((list) => (list.length ? h('div', { class: 'row wrap' }, list.map((g) => h('button', { type: 'button', class: 'btn course-btn', onclick: () => openCourse(g) }, courseChart(g.course, true), h('span', {}, list.length > 1 ? `Tochtkaart ${g.short}` : dayFtp() && dayWeight() ? 'Bekijk je tochtkaart' : 'Maak je tochtkaart', chevron('M9 5l7 7-7 7'))))) : null))(dayGoals(t))), reachNote(), soonNote(), s.grow ? null : growCard());
  const rows = all.map((w) => {
    let min = 0; let goal = null; let long = 0; const goals = [];
    for (const day of weekPlan(w).days) for (const x of materialize(day)) if (x.kind === 'event') { goal = x; goals.push(x.sport === 'Run' ? 'loop' : 'tocht'); } else { min += x.minutes; if (x.spec?.fn === (runGoal() ? 'runlong' : 'long')) long = Math.max(long, x.minutes); }
    return { w, min, goal, long, goals: [...new Set(goals)].join(' en ') };
  });
  const most = Math.max(1, ...rows.map((x) => x.min));
  // Waar je naartoe werkt: de langste rit of loop die nog komt.
  const long1 = longWhy(rows.reduce((n, x) => Math.max(n, x.long), 0));
  const still = rows.filter((x) => x.w.end >= t && x.long); const top = still.reduce((a, b) => (!a || b.long >= a.long ? b : a), null); const more = top && still.filter((x) => r5(x.long) === r5(top.long)).length > 1; // even lang: de laatste, net als aan het eind van de wizard
  if (top) { ahead.hidden = false; ahead.append(`Je langste ${runGoal() ? 'trainingsloop' : 'trainingsrit'} is `, h('b', {}, fmtHours(r5(top.long))), `, ${more ? 'voor het laatst ' : ''}${top.w.start <= t ? 'deze week' : `in de week van ${dateNice(top.w.start)}`}.`); if (long1) why.append(h('p', { class: 'small muted' }, long1)); } // het waarom staat bij de uitleg
  const row = ({ w, min, goal, long, goals }) => {
    const cur = w.start <= t && t <= w.end;
    const note = [cur ? 'deze week' : null, w.mid ? (w.midGoal?.name?.length > 40 ? midShort(w.midGoal.name) : w.midGoal?.name || 'tussendoel') : w.recovery ? 'herstel' : w.back ? 'rustig' : null, long ? `lange ${runGoal() ? 'loop' : 'rit'} ${fmtHours(r5(long))}` : longLoop(w) ? `lange loop ${fmtHours(r5(longLoop(w)))}` : null, w.kids ? 'druk' : null, weekPlan(w).days.some((d) => d.sessions.some((x) => plusOf(x.spec))) ? 'met extra' : null, !w.mid && weekPlan(w).days.some((d) => d.free) ? 'met feestdagen' : null].filter(Boolean).join(', ');
    return h('button', { type: 'button', class: `wk${cur ? ' cur' : ''}`, 'aria-label': `Week ${w.number}, ${dateNice(w.start)}, ${fmtHours(r5(min))}${goal ? (goal.sport === 'Run' ? ' en je loop' : ' en je tocht') : ''}${note ? `, ${note}` : ''}`, onclick: () => { setViewWeek(w.start); setOpenDay(null); setTab('week'); render(); } },
      h('span', { class: 'wk-n' }, String(w.number)),
      h('span', { class: 'wk-d' }, dateNice(w.start)),
      h('span', { class: 'wk-b' }, h('i', { class: `w${w.mid ? 'm' : m.heat(weekMin(w))}`, style: `width:${Math.max(3, Math.round((min / most) * 100))}%` }), note ? h('small', {}, note.replace(/(, )?met extra/, ''), /met extra/.test(note) ? h('span', { class: 'plus-dot', title: 'Met extra' }) : null) : null), // een stip in de kleur van de extra's; de knop zelf leest het voor
      h('span', { class: 'wk-h' }, goal && !min ? cap(goals) : fmtHours(r5(min)), goal && min ? h('small', {}, `+ ${goals}`) : null));
  };
  const past = rows.filter((x) => x.w.end < t); const groups = []; const told = new Set();
  for (const x of rows.filter((y) => y.w.end >= t)) {
    if (groups[groups.length - 1]?.phase !== x.w.phase) groups.push({ phase: x.w.phase, list: [] });
    groups[groups.length - 1].list.push(x);
  }
  // De uitleg van de stip staat onder je eerste blok weken: dichtbij genoeg om te vinden, en je eerste week blijft in beeld.
  const dotKey = rows.some((x) => x.w.end >= t && weekPlan(x.w).days.some((d) => d.sessions.some((y) => plusOf(y.spec)))) ? h('p', { class: 'small muted dot-key' }, h('span', { class: 'plus-dot', 'aria-hidden': 'true' }), ' week met extra minuten, overslaan mag') : null;
  out.push(h('section', { class: 'sec all-weeks' }, h('h2', {}, 'Alle weken', h('small', {}, `uren ${noGym(state.settings) ? '' : 'met kracht, '}zonder ${runGoal() ? 'je loop' : 'de tocht'} zelf`)),
    h('div', { class: 'phases' }, groups.map(({ phase, list }) => {
      const n = list.length; const first = !told.has(phase); told.add(phase);
      return h('section', { class: 'phase' }, h('h3', {}, PHASES[phase].name, h('small', {}, `${past.some((x) => x.w.phase === phase) ? 'nog ' : ''}${n} ${n === 1 ? 'week' : 'weken'}`)),
        first ? h('p', { class: 'small muted' }, phaseText(phase, s)) : null, h('div', { class: 'weeks' }, list.map(row)), list === groups[0].list ? dotKey : null);
    })), // wat nog komt gaat voor; terugkijken kan eronder

    past.length ? h('details', { class: 'more' }, h('summary', {}, past.length === 1 ? 'De week die voorbij is' : `De ${past.length} weken die voorbij zijn`), h('div', { class: 'weeks' }, past.map(row))) : null));
  return out;
}

export {
  adviceFits, early, enough, goalCard, growLine, mtnNote, noGym, planEnd, ranLess, reachNote, rideBtn, runTight, shorterRide, soonNote, testedOn,
  tightLine, tightNow, tooFar, tooLate, viewPlan, weekCount,
};
