// Wat de coach over je tijd zegt, en een drukke dag.
// Wat de schermen delen (je plan, je gegevens, tekenen en opslaan), staat in app.js.
import { timeTalk } from './coach.js';
import { addDays, dateFull, dateNice, dayLong, daysBetween, dow, freeDay, weekStart } from './dates.js';
import { LEAD_MIN, fitAt, hardFn, leadExtra, midGoals, reach, sessionDone, timeAdvice, weekFor } from './engine.js';
import { h, hash, num } from './ui.js';
import { fmtHours, make } from './workouts.js';
import {
  actsBy, api, byHand, calOn, cap, change, dayPlan, hasGoal, materialize, otherPlan, r5, render, runGoal, save, showName, state, statusOf, syncRange,
  toast, today, weekPlan, weeks,
} from './app.js';
import { calmShort, canRun, hurtNow, rideDone, shortSpec } from './view-change.js';
import { askSheet, span } from './view-course.js';
import { early, enough, growLine, tightNow } from './view-plan.js';
import { modal, setBusy, settingsChanged, tooSoon } from './view-settings.js';
import { mainGoal, shut } from './view-today.js';
import { gymMoved } from './view-week.js';
import { wiz } from './wizard.js';


// ---------------------------------------------------------------- de coach over je tijd
// De coach begint er zelf over: past je tijd bij je doel, doe je al meer dan je schema, of lukt het juist niet?
// Eén voorstel tegelijk. Bij nee is het klaar tot de volgende fase, of tot je doel of tijd verandert.
let timeMemo = { key: '', val: null };
function timeSays(target = null) {
  const s = state.settings;
  const key = JSON.stringify([target, s.avail, s.kidsMode, s.kidsAnchor, s.busyWeeks, s.eventDate, s.eventKm, s.eventHm, s.eventSport, s.mids, s.planStart, s.fit, s.ready, s.noTest, s.rode, s.ran, s.ranNow, s.longFit, s.noExtra, s.rideBase, s.rideOwn, s.rideKm, s.runBase, s.runOwn, s.runKm, s.bikeMode, s.bikeDays, s.runOn, s.runDays, s.runMin]);
  if (timeMemo.key !== key) timeMemo = { key, val: timeAdvice(s, target) };
  return timeMemo.val;
}
const timeSig = (kind, phase) => `${kind}|${hash(JSON.stringify([state.settings.eventDate, state.settings.eventKm, state.settings.eventHm, state.settings.eventSport, state.settings.avail]))}|${phase}`;
const said = (kind, sig) => { state.timeTalk = { ...state.timeTalk, [kind]: sig }; };
const hoursSpan = (a, b) => { const lo = Math.floor(a / 30) / 2; const hi = Math.floor(b / 30) / 2; return lo === hi ? `zo'n ${num(lo, lo % 1 ? 1 : 0)} uur` : `zo'n ${num(lo, lo % 1 ? 1 : 0)} tot ${num(hi, hi % 1 ? 1 : 0)} uur`; };
const extraWords = (m) => ({ 30: 'een half uur', 60: 'een uur', 90: 'anderhalf uur' }[m]);
const dayName = (d) => dayLong(addDays(weekStart(today()), d));
const phaseNow = (t) => weekFor(weeks(), t)?.phase || (t < state.settings.planStart ? 'basis' : '');
const freeWords = (add) => (add?.type === 'free' && weeks().some((w) => w.kids) ? ' in je gewone weken' : '');

function timeTopic(t) {
  const s = state.settings;
  if (state.demo || state.setup || otherPlan() || !hasGoal() || s.example || hurtNow()) return null;
  if (tooSoon()) return null; // eerst een haalbaar doel, dan pas over meer tijd
  if (state.reviewed[addDays(weekStart(t), -7)]?.reasons?.some((r) => /herstelweek/.test(r))) return null; // net te veel gedaan: dan niet om meer vragen
  const w = weekFor(weeks(), t); const phase = phaseNow(t);
  if (!['basis', 'opbouw', 'specifiek'].includes(phase) || w?.recovery || w?.mid || w?.after) return null;
  const talk = state.timeTalk || {}; const run = runGoal(); const f = fitAt(s, {}) || {};
  const x = run ? null : reach(s, today()); const tight = !!x && !x.ok; // zegt Plan dat je doel krap is, dan de coach ook
  const words = (kind, a, does) => timeTalk({ kind, tight, goal: mainGoal().short, run, phase, does, span: a && hoursSpan(a.lo, a.hi), extra: a?.add && extraWords(a.add.more), day: a?.add && dayName(a.add.day), free: freeWords(a?.add) });
  // Twee weken op rij minder dan 60% gelukt: korter maken. Hooguit eens per vier weken.
  const past = [1, 2, 3].map((n) => state.reviewed[addDays(weekStart(t), -7 * n)]).filter((r) => r && !r.skipped && r.compliance != null);
  const missed = past.filter((r) => r.compliance < 0.6).length;
  // Zonder koppeling weten we niet wat je deed, dan zeggen we hier niets over.
  const week1 = state.reviewed[addDays(weekStart(t), -7)]; const justDone = midGoals(s).some((m) => m.date === addDays(t, -1));
  if (api && missed >= 2 && !justDone && !(week1?.compliance >= 0.85)) { // lukte de laatste week wel, of was gisteren je doel: dan niet
    if (talk.less && daysBetween(talk.less, t) < 28) return null; // en dan ook niet om meer tijd vragen
    const smaller = Object.fromEntries(Object.entries(s.avail).map(([k, list]) => [k, list.map((m) => (m ? Math.max(Math.min(m, 30), Math.round(m * 0.8 / 15) * 15) : 0))]));
    if (JSON.stringify(smaller) === JSON.stringify(s.avail)) return null;
    return { kind: 'less', sig: t, words: words('less'), yes: 'Maak het korter', no: 'Laat zo', avail: smaller, done: 'Je trainingen zijn wat korter. Zo houd je het beter vol.' };
  }
  if (early()) return null; // de eerste weken laten we eerst zien wat er lukt
  if (api && (missed || state.level < 0.98)) return null; // lukt het nu niet, dan vraagt de coach niet om meer
  const real = run ? f.runWeek : f.rideWeek; const steady = run ? f.steady : f.rideSteady;
  let kind = 'more'; let a = real && steady >= 6 ? timeSays(real) : null;
  if (a?.status !== 'short' || !a.add || talk.more === timeSig('more', phase)) { kind = 'short'; a = timeSays(); }
  if (a?.status !== 'short' || talk[kind] === timeSig(kind, phase)) return null;
  return { kind, sig: timeSig(kind, phase), words: words(kind, a, kind === 'more' ? hoursSpan(real, real) : ''), ...moreTime(a), phase };
}
// Wat "ja" doet: die ene dag krijgt meer tijd.
function moreTime(a) {
  if (!a.add) return { no: 'Goed om te weten' };
  const { type, day, more } = a.add; const s = state.settings; const min = s.avail[type][day] + more;
  return { yes: 'Ja, voeg toe', no: 'Dit is wat lukt', avail: { ...s.avail, [type]: s.avail[type].map((m, i) => (i === day ? min : m)) },
    done: `${cap(dayName(day))} staat nu op ${fmtHours(min)}${freeWords(a.add)}. Je schema is meteen aangepast.` };
}
const answered = (x) => {
  for (const kind of ['short', 'more']) said(kind, timeSig(kind, phaseNow(today())));
  if (x.kind === 'less') said('less', x.sig);
};
function takeTime(x) {
  state.settings.avail = structuredClone(x.avail);
  answered(x); // niet meteen om nog meer vragen
  settingsChanged(); if (!wiz) toast(x.done);
}
function timeCard(t) {
  const x = timeTopic(t); if (!x) return null;
  return h('section', { class: 'talk', 'aria-labelledby': 'talk-t' },
    h('h2', { id: 'talk-t' }, x.words.head), h('p', {}, x.words.text),
    h('div', { class: 'row wrap' },
      x.avail ? h('button', { class: 'btn', onclick: () => takeTime(x) }, x.yes) : null,
      h('button', { class: 'btn', onclick: () => {
        answered(x); save(); render();
        toast(x.kind === 'less' ? 'Goed, we laten het zo.' : 'Prima. We halen alles uit de tijd die je hebt.');
      } }, x.no)));
}
// Feestdagen vrij houden. Wie al een schema had, krijgt één keer de vraag, zodra er een training op een feestdag staat.
// Dagen die al voorbij zijn, blijven zoals ze waren.
function setHolidays(on, train = state.settings.holidayTrain || []) {
  const s = state.settings; const t = today(); const w = weekFor(weeks(), t);
  if (w && !otherPlan()) for (const day of weekPlan(w).days) {
    if ((day.date >= t && !day.sessions.some((x) => statusOf(day.date, x)[0] === 'gedaan')) || state.overrides[day.date]) continue;
    const of = (slot) => day.sessions.find((x) => x.slot === slot)?.spec || null;
    state.overrides[day.date] = { ride: of('ride'), gym: of('gym'), frozen: true };
  }
  s.holidays = on; s.holidayTrain = train; settingsChanged();
}
function holidayCard(t) {
  const s = state.settings;
  if (s.holidays != null || state.demo || state.setup || !state.wizardDone || otherPlan() || !hasGoal() || s.example) return null;
  const hit = [...Array(15).keys()].map((i) => addDays(t, i)).filter((d) => d >= s.planStart && freeDay(d) && dayPlan(d)?.sessions.some((x) => x.spec.fn !== 'event'));
  if (!hit.length) return null;
  const names = hit.map((d) => `${dayLong(d)} ${dateNice(d)}`);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} en ${names[names.length - 1]}` : names[0];
  const done = (on) => { setHolidays(on); toast(on ? 'Je feestdagen zijn vrij, ook in je kalender' : 'Prima, je schema loopt door'); };
  return h('section', { class: 'talk', 'aria-labelledby': 'holi-t' },
    h('h2', { id: 'holi-t' }, 'Wil je de feestdagen vrij?'),
    h('p', {}, `Op ${list} ${names.length > 1 ? 'staan trainingen' : 'staat een training'}. Houd je feestdagen vrij, dan schuift de belangrijkste training zo mogelijk op en vervalt de rest. Je hoeft niets in te halen.`),
    h('div', { class: 'row wrap' },
      h('button', { type: 'button', class: 'btn primary', onclick: () => done(true) }, 'Ja, houd ze vrij'),
      h('button', { type: 'button', class: 'btn', onclick: () => done(false) }, 'Nee, train door')));
}
// De aanloop naar je eerste test volgt je eigen dagen. Komt die daarmee niet uit, dan vraagt de coach één keer om
// hooguit twee dagen extra. Die gelden alleen in die weken; je vaste uren blijven zoals ze zijn.
function leadCard(t) {
  const s = state.settings;
  if (state.demo || state.setup || otherPlan() || !hasGoal() || s.example || hurtNow()) return null;
  const x = leadExtra(s, t);
  if (!x || s.leadAsked === x.start || daysBetween(t, x.start) > 14) return null;
  const pick = x.days.map((d) => d.date); const one = pick.length === 1;
  const label = (d) => cap(`${dayLong(d)} ${dateNice(d)}`);
  const done = (days) => {
    s.leadAsked = x.start;
    if (days) s.extraDays = { ...s.extraDays, ...Object.fromEntries(days.map((d) => [d, LEAD_MIN])) };
    settingsChanged(); toast(days ? 'Staat in je schema. Daarna gelden je eigen dagen weer.' : 'Prima. We houden je eigen dagen aan.');
  };
  return h('section', { class: 'talk lead', 'aria-labelledby': 'lead-t' },
    h('h2', { id: 'lead-t' }, one ? 'Kun je één keer extra fietsen?' : 'Kun je twee keer extra fietsen?'),
    h('p', {}, `Dan kom je beter voorbereid aan je eerste test. Het is ${one ? 'één rit' : 'twee keer een rit'} van ${LEAD_MIN} minuten, alleen in de aanloop. Een andere dag kiezen mag.`),
    x.days.map((d, i) => h('label', { class: 'lead-day' }, h('span', { class: 'sr' }, `Extra rit ${i + 1}`),
      h('select', { onchange: (e) => { pick[i] = e.target.value; } }, d.options.map((o) => h('option', { value: o, ...(o === d.date ? { selected: true } : {}) }, label(o)))))),
    h('div', { class: 'row wrap' },
      h('button', { type: 'button', class: 'btn primary', onclick: () => done(pick) }, 'Ja, voeg toe'),
      h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Nee, dit zijn mijn dagen')));
}
// Vul je meer uren in dan je schema gebruikt, dan zegt de app dat er gewoon bij.
function usedWords() {
  const sum = state.settings.avail.free.reduce((n, m) => n + (Number(m) || 0), 0);
  const top = Math.max(0, ...weeks().map((w) => weekPlan(w).days.flatMap(materialize).reduce((n, x) => n + (x.slot === 'ride' && x.kind !== 'event' ? x.minutes : 0), 0)));
  return top && top < sum * 0.85 ? `Je schema gebruikt hooguit zo'n ${num(Math.round(r5(top) / 30) / 2, 1).replace(/[.,]0$/, '')} uur van deze tijd.` : '';
}
// Hetzelfde bij het kiezen van je tijd: genoeg, of een voorstel met één knop.
function timeNote() {
  if (otherPlan() || !hasGoal()) return null;
  if (tooSoon()) { const used = usedWords(); return used ? h('p', { class: 'hint time-note' }, used) : null; } // dan niet aanmoedigen om langer te lopen; de waarschuwing staat al bij je doel
  const a = timeSays(); if (!a) return null; const goal = mainGoal().short;
  if (a.status === 'enough') {
    if (tightNow()) return early() ? growLine() : null; // niet zeggen dat het ruim genoeg is als dat niet zo is
    const used = usedWords(); return used ? h('p', { class: 'hint time-note' }, used) : null; // geen oordeel over of je tijd genoeg is
  }
  // Al besproken: niet nog eens vragen.
  if (state.timeTalk?.short === timeSig('short', phaseNow(today()))) return h('p', { class: 'hint time-note' }, `Elke training telt. Heb je een keer meer tijd, maak dan je lange ${runGoal() ? 'loop' : 'rit'} langer.`);
  if (early()) return growLine(); // vragen om meer tijd komt later, als je een paar weken bezig bent
  const x = moreTime(a);
  // Beloof alleen een langere rit als die er ook komt: soms houdt je opbouw hem tegen, niet je tijd.
  if (!runGoal() && state.settings.grow && tightNow()) {
    const s = state.settings; const at = (y) => reach(state.setup ? { ...y, holidays: y.holidays ?? true } : y, today())?.best || 0;
    if (!x.avail || at({ ...s, avail: x.avail }) < at(s) + 10) return null;
  }
  const w = timeTalk({ kind: 'short', goal, run: runGoal(), phase: 'basis', span: hoursSpan(a.lo, a.hi), extra: a.add && extraWords(a.add.more), day: a.add && dayName(a.add.day), free: freeWords(a.add) });
  return h('div', { class: 'time-note' }, h('p', {}, a.add ? `Lukt ${extraWords(a.add.more)} extra op ${dayName(a.add.day)}${freeWords(a.add)}? Dan ${runGoal() ? 'bouw je meer kilometers op' : 'worden veel van je lange ritten langer'}.` : w.text), x.avail ? h('button', { type: 'button', class: 'btn', onclick: () => takeTime({ ...x, kind: 'short' }) }, 'Ja, voeg toe') : null);
}

// Druk: alleen vandaag korter, of de hele week als drukke week.
// De tekst belooft alleen wat er echt te kiezen is.
function shortText({ kids, today: day, week, sess, done }) {
  if (kids) return `Je trainingen zijn deze week korter. ${day ? 'Toch nog te lang, of heb je weer tijd?' : 'Heb je weer tijd?'}`;
  if (day) return week ? 'Maak vandaag korter, of maak er een drukke week van.' : 'Maak je training van vandaag korter.';
  return `${!sess.length ? 'Vandaag is al een rustdag.' : done ? 'Vandaag zit erop.' : 'Vandaag is al kort.'} Maak er een drukke week van?`;
}
function shortOption(t, day) {
  const w = weekFor(weeks(), t); const ride = canRun(day);
  const ov = ride ? null : busyDay(t, day); // de rit zelf korter maken kan al met de knop daarvoor
  const week = w && w.phase !== 'race' && w.after !== 1;
  if (!ov && !week) return null;
  return h('button', { type: 'button', class: 'btn', onclick: () => busySheet(t, day, ov, week ? w : null) }, w?.kids ? 'Drukke week aanpassen' : ov ? 'Ik heb het druk' : 'Drukke week');
}
// Wat er op een drukke dag verandert: een kortere training, en matoefeningen in plaats van de gym.
function busyDay(t, day) {
  const of = (slot) => day.sessions.find((x) => x.slot === slot);
  const ride = of('ride'); const gym = of('gym'); const ov = {};
  if (ride && ride.spec.fn === 'event') return null;
  if (ride && !rideDone(t, ride.spec)) { const neu = shortSpec(t, ride.spec); if (neu && make(neu).minutes < make(ride.spec).minutes) ov.ride = neu; }
  if (gym && gym.spec.fn === 'gym' && !sessionDone(gym, actsBy[t] || []) && !byHand(t)) ov.gym = { ...gym.spec, fn: 'mat' };
  return Object.keys(ov).length ? ov : null;
}
function busySheet(t, day, ov, w, { title: head = '', more = [] } = {}) {
  const names = (list) => list.map((x) => `${showName(make(x).name)} (${fmtHours(make(x).minutes)})`).join(' en ');
  const short = (list) => list.map((x) => `${showName(make(x).name)}, ${fmtHours(make(x).minutes).replace(' ', '\u00a0')}.`).join(' '); // wat je had, staat al op Vandaag
  const old = ov ? names(Object.keys(ov).map((slot) => day.sessions.find((x) => x.slot === slot).spec)) : '';
  const neu = ov ? names(Object.values(ov)) : '';
  const soft = calmShort(ov?.ride); const calm = soft ? { ...ov, ride: soft } : null;
  if (dow(t) === 6 && !w?.kids) w = null; // op zondag is de hele week alleen nog vandaag
  const pick = (fn) => () => { d.close(); fn(); };
  const opt = (title, text, fn) => h('button', { type: 'button', class: 'btn busy-opt', onclick: pick(fn) }, h('b', {}, title), h('span', {}, text));
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'busy-t' },
    h('h2', { id: 'busy-t', tabindex: '-1' }, head || (ov ? 'Hoe druk heb je het?' : w?.kids ? 'Deze week is druk' : 'Drukke week?')),
    head || !ov ? null : h('p', { class: 'muted' }, t !== today() ? `Je training van ${dayLong(t)} wordt korter.` : shortText({ kids: w?.kids, today: !!ov, week: !!w, sess: materialize(day), done: materialize(day).every((x) => statusOf(t, x)[0] === 'gedaan') })),
    h('div', { class: 'stack' },
      ov ? opt(calm ? 'Kort en fel' : t === today() && !head ? 'Alleen vandaag' : 'Kort en rustig', short(Object.values(ov)), () => change(t, ov, `Drukke dag: ${old} wordt ${neu}`)) : null,
      calm ? opt('Kort en rustig', short(Object.values(calm)), () => change(t, calm, `Drukke dag: ${old} wordt ${names(Object.values(calm))}`)) : null,
      more.map(([a, b, fn]) => opt(a, b, fn)),
      w ? opt(w.kids ? 'Toch een gewone week' : 'De hele week', w.kids ? 'Vanaf vandaag weer je gewone minuten per dag.' : `Vanaf vandaag tot en met zondag krijg je de minuten van een drukke week, samen hooguit ${fmtHours(state.settings.avail.kids.reduce((n, m) => n + (Number(m) || 0), 0))}${w.idx < 4 || runGoal() || w.recovery ? '' : ', soms met een kortere maar fellere training'}. Wat al voorbij is, blijft staan.`,
        () => { setBusy(w, !w.kids); toast(w.kids ? 'Deze week is weer een gewone week' : 'Deze week is nu een drukke week'); }) : null,
      h('button', { type: 'button', class: 'linkbtn', onclick: () => d.close() }, 'Niets veranderen')));
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d);
  modal(d);
  d.querySelector('h2').focus();
}

// Kracht naar een andere dag van de week. Niet op een vrije dag of de dag van je tocht.
const gymRoom = (day, fit) => weekPlan(weekFor(weeks(), day.date)).days.filter((d) => d.date >= today() && d.date !== day.date && !d.free && !d.sessions.some((x) => x.slot === 'gym' || x.spec.fn === 'event') && (!fit || fit(d)));
function gymTo(day, gym, to) {
  state.overrides[day.date] = { ...(state.overrides[day.date] || {}), gym: null, gymMoved: to };
  change(to, { gym: gym.spec }, `${make(gym.spec).name} verplaatst van ${dateFull(day.date)} naar ${dateFull(to)}`, { noteTitle: 'Coach: training verplaatst' })
    .then(() => calOn() && day.date >= today() && syncRange(day.date, 1).catch(() => {}));
}
// Met een toetsenbord loop je met de pijltjes door een lijst: dan voert hij pas iets uit als je op de knop ernaast drukt.
function careful(el, label, go) {
  const by = (on) => { if (on) el.dataset.keys = '1'; else delete el.dataset.keys; }; el.addEventListener('keydown', (e) => by(e.key !== 'Tab')); el.addEventListener('pointerdown', () => by(false));
  el.addEventListener('change', () => {
    const btn = el.nextElementSibling?.matches('.pick-go') ? el.nextElementSibling : null;
    if (!el.value) btn?.remove(); else if (!el.dataset.keys) go(el.value);
    else if (!btn) el.after(h('button', { type: 'button', class: 'btn primary pick-go', onclick: () => go(el.value) }, label));
  });
  return el;
}
function moveGym(day, gym, { fit = null, label = 'Andere dag…' } = {}) {
  const opts = gymRoom(day, fit); if (!opts.length) return null;
  return careful(h('select', { class: 'btn', 'aria-label': 'Verplaats naar een andere dag' }, h('option', { value: '' }, label), opts.map((d) => h('option', { value: d.date }, dateFull(d.date)))), 'Verplaats', (to) => gymTo(day, gym, to));
}
// Zet je rit of loop op een andere dag van dezelfde week. Wordt dat zwaar, dan vraagt hij het eerst.
function moveRide(day, ride, to, reset = () => {}) {
  const t = today(); const target = weekPlan(weekFor(weeks(), day.date)).days.find((d) => d.date === to);
  const isHard = hardFn(ride.spec.fn, ride.spec.phase);
  const neighbors = [addDays(to, -1), addDays(to, 1)].filter((d) => d !== day.date).some((d) => {
    const near = weekFor(weeks(), d); const x = near && weekPlan(near).days.find((y) => y.date === d); // ook de zondag of maandag van de week ernaast
    return x?.sessions.some((s2) => s2.slot === 'ride' && hardFn(s2.spec.fn, s2.spec.phase));
  });
  const back = target.sessions.find((x) => x.slot === 'ride'); // staat daar al een rit, dan ruilen ze van plek
  const go = () => {
    state.overrides[day.date] = { ...(state.overrides[day.date] || {}), ...(back ? { ride: { ...back.spec, indoor: day.indoor }, swap: to } : { ride: null, moved: to }) };
    const name = make(ride.spec).name;
    change(to, { ride: { ...ride.spec, indoor: target.indoor }, ...(back ? { swap: day.date } : {}) }, `${name} verplaatst van ${dateFull(day.date)} naar ${dateFull(to)}`, { noteTitle: 'Coach: training verplaatst' })
      .then(() => calOn() && day.date >= t && syncRange(day.date, 1).catch(() => {}));
  };
  const gym = target.sessions.find((x) => x.slot === 'gym' && x.spec.fn !== 'mat');
  if (isHard && gym && !neighbors) { reset(); askSheet('Toch verplaatsen?', `Op ${dateFull(to)} staat ook je kracht. Samen wordt dat een zware dag. Je kunt de kracht daarna naar een andere dag verplaatsen.`, 'Verplaats', go, 'Niets veranderen', true); return; }
  if (isHard && neighbors) { reset(); askSheet('Toch verplaatsen?', 'Dan heb je twee zware dagen achter elkaar. Een andere dag is beter voor je herstel.', 'Verplaats', go, 'Niets veranderen', true); } else go();
}
function moveMenu(day, ride, end = false) { // end: alleen de andere dag van het weekend, met één knop
  const t = today();
  const w = weekFor(weeks(), day.date);
  const plan = weekPlan(w);
  // Voor een tocht of wedstrijd niet verplaatsen naar de dagen erna.
  const race = plan.days.find((d) => d.date > day.date && d.sessions.some((x) => x.spec.fn === 'event'))?.date;
  const opts = plan.days.filter((d) => d.date >= t && d.date !== day.date && !(race && d.date > race) && !shut(d.date) && !d.sessions.some((x) => x.slot === 'ride' && !(end && x.spec.fn !== 'event' && !rideDone(d.date, x.spec))));
  if (!opts.length) return null;
  const other = end ? opts.find((d) => dow(d.date) === 11 - dow(day.date) && !d.free) : null; if (end && !other) return null;
  const pick = (to) => { if (to) moveRide(day, ride, to, () => { sel.value = ''; }); };
  const sel = end ? h('button', { type: 'button', class: 'btn', onclick: () => pick(other.date) }, `Liever ${dayLong(other.date).toLowerCase()}`) : h('select', { class: 'btn', 'aria-label': 'Verplaats naar een andere dag' }, h('option', { value: '' }, 'Andere dag…'), opts.map((d) => h('option', { value: d.date }, `${dateFull(d.date)}${d.free ? `, ${d.free.name}` : d.sessions.some((x) => x.slot === 'gym' && x.spec.fn !== 'mat') ? ', kracht' : d.sessions.length ? ', matoefeningen' : ''}`)));
  return end ? sel : careful(sel, 'Verplaats', pick);
}

export {
  busyDay, busySheet, careful, dayName, extraWords, gymRoom, gymTo, holidayCard, leadCard, moveGym, moveMenu, moveRide, phaseNow, said, setHolidays,
  shortOption, timeCard, timeNote, timeSig, usedWords,
};
