// De wizard.
// Wat de schermen delen (je plan, je gegevens, tekenen en opslaan), staat in app.js.
import { wordmark } from './brand.js';
import { addDays, dateFull, daysBetween } from './dates.js';
import { DEFAULT_SETTINGS, isTrainRide, reach } from './engine.js';
import { EVENTS } from './events.js';
import { board } from './signs.js';
import { h } from './ui.js';
import { fmtHours, make } from './workouts.js';
import {
  $main, HEAD_TAGS, autoSync, cache, cap, data, focusHead, hasGoal, hasLink, inside, keepPlace, kmText, openLanding, otherPlan, reloadDue,
  reloadIfQuiet, render, roving, runGoal, save, schedulePush, setLastAutoSync, setOrder, setTab, showName, state, toast, today, updateFit, updateReady,
  weekPlan, weeks,
} from './app.js';
import { span } from './view-course.js';
import { adviceFits, mtnNote, reachNote, rideBtn, runTight, shorterRide, soonNote, tightNow, tooFar, tooLate, weekCount } from './view-plan.js';
import {
  clearGoal, fitKnown, fitReady, goalOf, goalPeak, gymExtra, gymField, listSport, longDayOf, longWhen, midOpen, modal, partBody, partFit, partGoal,
  partInjury, partMids, partPlanner, partTrainer, partWatch, partWeek, powerField, pushOver, setMidOpen, settingsChanged, startNote, tooSoon,
  trainerField,
} from './view-settings.js';
import { dayName, extraWords, phaseNow, said, timeSig } from './view-time.js';
import { firstTraining, goalBoardArt, mainGoal, openLink } from './view-today.js';

let dayWas = {}; // tijd van een dag die je uitzette, voor als je hem weer aanzet

// ---------------------------------------------------------------- wizard
// Dezelfde bouwstenen als het instellingenscherm, maar één onderwerp per stap, met uitleg.

// Eerst je plan zien, dan pas koppelen: wie Bergop nog niet kent, logt niet in bij iets wat hij niet kent.
const WIZ = [
  { title: 'Je doel', lead: () => (hasGoal() ? 'Hier werk je naartoe. Klopt het? Dan door.' : 'Waar wil je bovenkomen of finishen?'), body: () => [partGoal(),
    hasLink() ? null : h('p', { class: 'wiz-have' }, 'Heb je al een plan in Bergop? ', h('button', { type: 'button', class: 'linkbtn', onclick: toLogin }, 'Log in'))] },
  { title: 'Wie maakt je trainingen?', lead: 'Laat Bergop je schema maken, of blijf trainen met de app die je al hebt.', body: partPlanner },
  { title: 'Hoe fit ben je nu?', lead: () => (fitKnown() ? 'Dit vond Bergop in je ritten en lopen. Klopt het? Dan door.' : 'Je eerste weken passen bij wat je nu kunt. Je dagen kies je in de volgende stap.'), body: partFit, skip: () => otherPlan() },
  { title: 'Je week', lead: 'Zo past je schema in je week. Later aanpassen kan altijd.', body: () => partWeek(), skip: () => otherPlan() },
  { title: 'Je spullen en kracht', lead: 'Zo passen je trainingen bij wat je hebt.', body: () => [trainerField(), powerField(), gymField(), gymExtra(true)], skip: () => otherPlan() || (runGoal() && state.settings.bikeMode === 'none') },
  { title: 'Kracht erbij', lead: 'Sterker in de laatste kilometers, en minder kans op blessures.', body: () => [gymField(), gymExtra(true)], skip: () => otherPlan() || !(runGoal() && state.settings.bikeMode === 'none') }, // alleen lopen: dan valt er over een fiets niets te vragen
  { title: 'Nog iets?', lead: 'Alles hier mag leeg blijven. Je kunt het later bij Instellen aanpassen.', body: () => [partInjury(), h('h3', { class: 'wiz-sub' }, 'Een tocht of loop onderweg?'), partMids()] },
  { title: 'FTP en gewicht', lead: 'Voor je watt per kilo en de tijden op je tochtkaart.', body: partBody, skip: () => !otherPlan() || !hasLink() }, // zonder koppeling later, bij Instellen
 
  { title: 'FTP en gewicht', lead: () => `Weet je je FTP niet? Dat is het vermogen dat je een uur volhoudt. Laat hem dan leeg${inside() || state.settings.outdoorPower ? ': in de eerste weken doe je een test' : ''}.`, body: () => [...partBody(), ...partTrainer(), ...partWatch()], skip: () => otherPlan() || runGoal() || !hasLink() },
  { title: () => (otherPlan() ? 'Je dashboard staat klaar' : `Dit is je weg naar ${mainGoal().toWhat}`), lead: () => finaleLead(), body: partFinale, finale: true },
];

// Al een plan in je account (nieuw toestel, of net op je beginscherm gezet): meteen naar het inloggen.
function toLogin() {
  // Een doel van een half afgemaakt plan gaat niet mee: anders lijkt dat straks je echte plan.
  if (state.setup) { clearGoal(state.settings); state.settings.mids = []; cache.key = ''; }
  wiz = null; delete state.setup; save();
  const d = document.getElementById('wizard'); if (d) { d.close(); d.remove(); }
  openLink();
}

function finaleLead() {
  if (otherPlan()) return `Bergop telt af naar ${mainGoal().short} en houdt je ritten en lopen bij.`;
  const ws = weeks(); const n = weekCount(ws);
  return n ? `${n === 1 ? '1 week' : `${n} weken`}, vanaf ${dateFull(ws[0].start)}. ${mtnNote(ws)}` : '';
}
// Je langste training is korter dan je tocht. Zeg waarom dat klopt; is je doel krap, dan staat dat er al.
function longWhy(min) {
  const s = state.settings; const km = Number(s.eventKm) || 0; const run = runGoal();
  if (!min || !km || tooSoon() || (run ? km <= 30 || runTight() : km < 100 || tightNow())) return '';
  if (!run && (weeks()[0]?.total || 9) <= 4) return 'Zo kort van tevoren gaat het vooral om fris aan de start staan. Rijd de dag zelf rustig en eet op tijd; een kortere afstand is ook mooi.';
  return run ? 'De hele afstand vooraf lopen hoeft niet. Uitgeruste benen en goed eten doen de rest.' : 'De hele afstand vooraf rijden hoeft niet. Uitgeruste benen en goed eten doen de rest.';
}
// Al je lange ritten of lopen op volgorde, zoals ze in je schema staan.
const longList = () => weeks().flatMap((w) => weekPlan(w).days).flatMap((d) => d.sessions.filter((x) => x.spec.fn === (runGoal() ? 'runlong' : 'long') && d.date < state.settings.eventDate).map((x) => ({ date: d.date, min: make(x.spec).minutes }))).sort((a, b) => (a.date < b.date ? -1 : 1));
const longest = (list) => Math.max(0, ...list.map((x) => x.min));
const inMonth = (d) => new Date(`${d}T12:00`).toLocaleDateString('nl-NL', { month: 'long' });
// Wil je verder komen? Eén keer een voorstel voor meer tijd op je langste dag, met wat je lange rit daar echt van wordt.
// Geen oordeel over je doel: wie veel in de benen heeft, komt met weinig uren ook ver.
function moreNote(now) {
  const s = state.settings; if (otherPlan() || !now || tooSoon() || tooLate()) return null;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b); const run = runGoal(); const what = run ? 'loop' : 'rit';
  const box = (...x) => h('section', { class: 'reach', role: 'note' }, ...x);
  const x = wiz?.extra;
  if (x && same(x.avail, s.avail)) return box(h('p', {}, `${cap(extraWords(x.min))} extra op ${dayName(x.day)} staat erin.`),
    h('button', { type: 'button', class: 'linkbtn', onclick: () => { s.avail = x.old; wiz.extra = null; settingsChanged(); } }, 'Toch niet'));
  if (wiz?.freed && !s.longFit) return box(h('p', {}, `Je lange ${what} mag nu langer duren dan de tijd van die dag.`),
    h('button', { type: 'button', class: 'linkbtn', onclick: () => { s.longFit = true; wiz.freed = false; settingsChanged(); } }, 'Toch niet'));
  // Mag hij langer duren dan die dag? Dat vakje stond bij je dagen; helpt het echt, dan staat de keuze hier ook.
  const freeTop = wiz && s.longFit ? longWhen(Math.max(...s.avail.free.map((m) => Number(m) || 0))).top : 0;
  const free = freeTop >= now + 25 ? [h('p', { class: 'reach-or' }, `Mag je lange ${what} soms langer duren dan de tijd van die dag? Dan groeit hij tot ${fmtHours(freeTop)}.`),
    h('button', { type: 'button', class: 'btn', onclick: () => { s.longFit = false; wiz.freed = true; settingsChanged(); } }, `Lange ${what} mag langer`)] : null;
  const old = structuredClone(s.avail); const day = longDayOf(old.free.map((m) => Number(m) || 0)); let more = null;
  for (const min of [60, 90]) {
    if (old.free[day] + min > 360) break;
    const add = (list) => list.map((m, i) => (i === day ? (Number(m) || 0) + min : m)); const avail = { free: add(old.free), kids: Number(old.kids[day]) ? add(old.kids) : old.kids };
    s.avail = avail; cache.key = ''; const top = longest(longList()); s.avail = old; cache.key = '';
    if (top >= now + 25) { more = { min, top, avail }; break; }
  }
  const btn = (text) => h('button', { type: 'button', class: 'btn', onclick: () => { if (wiz) wiz.extra = { old, avail: more.avail, min: more.min, day }; s.avail = more.avail; settingsChanged(); } }, text);
  // Een grote stap: eerst de waardering, dan de twee getallen naast elkaar, en meteen wat je kunt doen. Nooit "te ver" of "te weinig".
  const rt = run ? runTight() : reach({ ...s, holidays: s.holidays ?? true }, today()); const big = run ? !!rt : !!rt && !rt.ok && tooFar(rt);
  if (big) {
    const kms = (EVENTS.find((e) => e.name === s.eventName)?.routes || []).map((r) => Number(r.km)).filter((k) => k < Number(s.eventKm)); const km = run ? null : shorterRide(rt) || (kms.length ? Math.min(...kms) : null);
    const short = km ? rideBtn(km) : null; if (short) { short.className = 'linkbtn'; short.textContent = `Kies ${kmText(km)} km`; }
    return box(h('h3', {}, 'Mooi dat je hiervoor gaat!'),
      h('p', {}, `${kmText(s.eventKm)} km is een flinke uitdaging. Je bouwt nu op naar een lange ${what} van ${fmtHours(now)}. ${more ? `Met ${extraWords(more.min)} extra op ${dayName(day)} wordt dat ${fmtHours(more.top)}, en dan sta je sterker aan de start.` : 'Elke lange training brengt je dichterbij.'}`),
      more ? btn(`${cap(extraWords(more.min))} extra op ${dayName(day)}`) : null,
      ...((rest) => (more && rest.length ? [h('details', { class: 'reach-more' }, h('summary', {}, 'Andere mogelijkheden'), rest)] : rest))([free, short ? h('p', { class: 'hint' }, 'Liever een kortere afstand? ', short) : null].filter(Boolean)));
  }
  return more || free ? box(h('h3', {}, 'Wil je verder komen?'), more ? [h('p', {}, `Je langste ${what} is nu ${fmtHours(now)}. Met ${extraWords(more.min)} extra op ${dayName(day)} wordt dat ${fmtHours(more.top)}.`), btn('Ja, voeg toe')] : null, free) : null;
}
// Het slot van de wizard: je seizoen tekent zich als klim, met waar je mee begint.
function partFinale() {
  if (!hasGoal()) return [];
  const s = state.settings; const out = [];
  const art = goalBoardArt(); if (art) out.push(h('div', { class: 'wiz-board' }, art, h('p', {}, h('b', {}, `Nog ${daysBetween(today(), s.eventDate)} dagen`), cap(dateFull(s.eventDate))))); // het bord dat je koos
  const peak = wideWiz() ? null : goalPeak({ finale: true }); // dezelfde berg als in stap 1 en op Vandaag; op een laptop staat hij ernaast
  if (peak) { out.push(peak); if (wiz) wiz.drawn = true; }
  const tight = reachNote();
  out.push(tight, soonNote());
  const f = otherPlan() ? null : firstTraining();
  const longs = otherPlan() ? [] : longList(); const max = longest(longs); const top = longs.filter((x) => x.min === max).pop(); // even lang: de laatste, dan ben je op je best
  const grows = top && longs[0].min + 10 <= top.min; const there = longs.find((x) => x.min === max); // de eerste keer dat je er bent
  out.push(h('dl', { class: 'wiz-facts' },
    f ? [h('dt', {}, f.sess.sport === 'Run' ? 'Je eerste loop' : 'Je eerste rit'), h('dd', {}, h('b', {}, cap(dateFull(f.date))), `${showName(f.sess.name)}, ${fmtHours(f.sess.minutes).replace(' ', '\u00a0')}`)] : null,
    grows ? [h('dt', {}, `Zo groeit je lange ${runGoal() ? 'loop' : 'rit'}`), h('dd', {}, h('b', {}, `Van ${fmtHours(longs[0].min)} naar ${fmtHours(top.min)}`), inMonth(longs[0].date) === inMonth(there.date) ? `In ${inMonth(there.date)}` : `Van ${inMonth(longs[0].date)} naar ${inMonth(there.date)}`)] : top ? [h('dt', {}, runGoal() ? 'Langste loop' : 'Langste rit'), h('dd', {}, h('b', {}, fmtHours(top.min)), cap(dateFull(top.date)))] : null,
    art ? null : [h('dt', {}, 'Tot de start'), h('dd', {}, h('b', {}, `${daysBetween(today(), s.eventDate)} dagen`), cap(dateFull(s.eventDate)))]));
  if (!tight) out.push(moreNote(max));
  if (top && !tight && longWhy(top.min)) out.push(h('p', { class: 'hint' }, longWhy(top.min)));
  out.push(startNote(true)); // nu je conditie bekend is
  if (adviceFits()) out.push(h('p', { class: 'hint' }, 'Na 2 tot 3 weken krijg je advies over hoe je je doel het beste haalt.'));
  if (!hasLink()) out.push(h('p', { class: 'hint' }, otherPlan() ? 'Koppel hierna intervals.icu, dan zie je hier je ritten en lopen.' : 'Wil je de trainingen op je Garmin of Wahoo? Dat koppel je op het volgende scherm.'));
  return out;
}

let wiz = null; // { step } zolang de wizard open is
const wideWiz = () => innerWidth >= 1000; // op een laptop: links je berg, rechts de vragen
// Op een laptop blijft je berg de hele tijd naast de vragen staan.
function wizSide(st, ...head) {
  const fin = !!st.finale; const peak = !hasGoal() ? null : st.title === 'Je week' ? goalPeak({ live: true }) : goalPeak({ finale: fin });
  if (fin && wiz) wiz.drawn = true;
  return h('div', { class: 'wiz-side' }, wordmark(), ...head, peak);
}

// keep: het doel van een lopend plan. Sluit je de wizard zonder nieuw doel, dan komt dat terug.
function openWizard() {
  listSport.goal = null; listSport.mid = null;
  if (state.wizardDone && hasGoal() && !state.setup && !state.settings.example) {
    wiz = { step: 0, keep: goalOf(state.settings) }; renderWizard(); // er is al een plan: alleen nalopen
  } else startSetup(state.setup?.step || 0);
}
// Een nieuw schema groeit met je mee. Een schema dat al liep, blijft zoals het was tot je daar zelf voor kiest.
function startSetup(step, own = false) { if (!state.setup) { state.settings.daysOpen = true; state.settings.busyOwn = false; state.settings.perWeek = null; state.settings.spare = null; dayWas = {}; state.settings.avail = structuredClone(DEFAULT_SETTINGS.avail); state.settings.gymMode = 'none'; state.settings.gymOpen = true; state.settings.powerOpen = true; state.settings.gymDays = []; state.settings.matDays = []; state.settings.gymFix = '2020-01-06'; state.settings.longFit = true; } // kracht kies je zelf, niets staat al aan
  state.settings.grow ||= '2020-01-06'; state.settings.holidays ??= true; // feestdagen meteen vrij, zodat de berg in de wizard al klopt
  cache.key = ''; state.setup = { step: Math.min(step, WIZ.length - 1) }; save(); wiz = { step: state.setup.step, own }; render(); }

// "Terug" in de wizard: naar de vorige vraag, en vanaf de eerste vraag dicht.
function wizBack() { const b = document.querySelector('#wizard .wiz-nav > .btn:not(.primary)'); if (b) b.click(); else closeWizard(); }
function closeWizard() {
  if (wiz?.keep && !hasGoal()) { Object.assign(state.settings, wiz.keep); wiz = null; settingsChanged(); }
  wiz = null;
  state.wizardDone = true; save();
  const d = document.getElementById('wizard');
  if (d) { d.close(); d.remove(); }
  if (document.activeElement === document.body) { const top = document.querySelector('main .hero-day'); if (top) { top.tabIndex = -1; top.focus({ preventScroll: true }); } else focusHead($main.querySelector('h2, h1')); } // de knop waar je begon, is er niet meer
  if (reloadDue) setTimeout(reloadIfQuiet, 4000); // de nieuwe versie wachtte op de wizard
  // Zonder doel en zonder koppeling is er niets te zien: terug naar de voorpagina. Zonder herladen, dat flitst.
  if (!hasLink() && !hasGoal()) {
    try { sessionStorage.removeItem('bergop.landed'); } catch { /* privémodus */ }
    openLanding(); focusHead(document.querySelector('.landing h1'));
  }
}

function renderWizard() {
  // Een nieuw loopschema heeft alleen fietsritten als je zegt dat je wilt fietsen, of als je de laatste tijd al fietste.
  if (state.setup && runGoal() && !state.settings.bikeAsked) {
    const cycles = data.acts.some((a) => isTrainRide(a) && (a.start_date_local || '') > addDays(today(), -42));
    Object.assign(state.settings, { bikeAsked: true, ...(state.settings.bikeMode === 'days' ? {} : { bikeMode: cycles ? 'auto' : 'none' }) }); cache.key = ''; save();
  }
  let d = document.getElementById('wizard');
  if (!wiz) return;
  if (state.setup) setOrder(true, true); // zodra je doel er is: de berg blijft dan in elke stap gelijk, en is precies die op Vandaag
  if (!d) {
    d = h('dialog', { id: 'wizard', class: 'wizard', 'aria-labelledby': 'wiz-t' });
    d.addEventListener('cancel', (e) => { e.preventDefault(); closeWizard(); });
    document.body.append(d);
    modal(d); for (let i = 0; i < wiz.step; i++) pushOver(); // ga je halverwege verder, dan kun je ook stap voor stap terug
  }
  // wiz.step wijst in WIZ; stappen die niet bij je keuze horen, tellen niet mee.
  const steps = WIZ.filter((x) => !x.skip?.()); const n = steps.length;
  const at = Math.max(0, steps.indexOf(WIZ[wiz.step])); const st = steps[at]; const last = at === n - 1;
  const go = (k) => {
    d.querySelectorAll(':scope > .toast').forEach((x) => x.remove()); // een oude melding hoort niet bij de volgende stap
    wiz.step = WIZ.indexOf(steps[Math.min(n - 1, Math.max(0, at + k))]);
    if (state.setup) { state.setup = { step: wiz.step }; save(); }
    if (k > 0) pushOver();
    renderWizard(); d.scrollTop = 0;
  };
  // Ontbreekt er iets, dan staat dat bij het veld zelf.
  const miss = (el, text) => {
    d.querySelectorAll('.miss-t').forEach((x) => x.remove()); d.querySelectorAll('.miss').forEach((x) => x.classList.remove('miss'));
    if (!el) return toast(text, true);
    el.classList.add('miss');
    // Ontbreekt de datum ook, dan kleurt die mee.
    if (el.matches('input[type=text]')) { const dt = d.querySelector('.wiz-body input[type=date]'); if (dt && !dt.value && !dt.closest('details')) dt.classList.add('miss'); }
    el.before(h('p', { class: 'miss-t', role: 'alert' }, text));
    el.scrollIntoView({ block: 'center' }); (el.matches('input, select') ? el : el.querySelector('[role=radio], button, input, select'))?.focus({ preventScroll: true });
  };
  const top = d.scrollTop;
  d.classList.toggle('finale', !!st.finale);
  const toasts = [...d.querySelectorAll(':scope > .toast')];
  const same = d.dataset.step === String(wiz.step); d.dataset.step = wiz.step;
  const wide = wideWiz(); d.classList.toggle('split', wide);
  const head = [h('h2', { id: 'wiz-t', tabindex: '-1' }, typeof st.title === 'function' ? st.title() : st.title),
    h('p', { class: 'wiz-lead' }, typeof st.lead === 'function' ? st.lead() : st.lead)];
  keepPlace(d, () => d.replaceChildren(...toasts, ...(wide ? [wizSide(st, ...head)] : []),
    h('div', { class: 'wiz-top' },
      h('p', { class: 'wiz-n' }, `Stap ${at + 1} van ${n}`),
      h('button', { class: 'linkbtn', onclick: closeWizard }, 'Sluiten')),
    h('div', { class: 'wiz-bar', role: 'progressbar', 'aria-valuemin': 1, 'aria-valuemax': n, 'aria-valuenow': at + 1, 'aria-label': 'Voortgang' },
      steps.map((_, i) => h('span', { class: i <= at ? 'on' : null }))),
    ...(wide ? [] : head), ...(!wide && st.title === 'Je week' && hasGoal() ? [goalPeak({ live: true })].filter(Boolean) : []),
    h('div', { class: 'wiz-body' }, st.body()),
    h('div', { class: 'wiz-nav' },
      at > 0 ? h('button', { class: 'btn', onclick: () => go(-1) }, 'Vorige') : h('span'),
      h('button', { class: 'btn primary', onclick: () => {
        // Zonder doel is er geen plan: dat zeggen we hier, niet pas aan het eind.
        if ((at === 0 || last) && (!hasGoal() || (!otherPlan() && !weeks().length))) {
          if (at) go(-at);
          const far = [...d.querySelectorAll('.wiz-body select.pick-route')].find((x) => !x.value && !x.closest('details'));
          if (!hasGoal() && !wiz.own && far) { miss(far, 'Kies nog je afstand'); return; }
          const when = d.querySelector('.wiz-body input[type=date]');
          if (hasGoal() && when) { miss(when, state.settings.eventDate < today() ? 'Deze datum is al geweest. Kies een datum die nog komt.' : 'Je doel valt vóór de start van je plan. Pas een van de twee aan.'); return; }
          miss([...d.querySelectorAll('.wiz-body input[type=text], .wiz-body input[type=date]')].find((x) => !x.value && !x.closest('details')) || d.querySelector('.wiz-body select, .wiz-body input'), hasGoal() ? 'Je doel valt vóór de start van je plan. Pas een van de twee aan.' : state.settings.eventName ? 'Vul ook de datum in' : wiz.own ? 'Vul de naam en de datum in' : 'Kies eerst je tocht of loop'); return;
        }
        const far = at === 0 && wiz.own && !Number(state.settings.eventKm) && d.querySelector('.wiz-body input[type=number]');
        if (far) { miss(far, 'Vul ook de afstand in'); return; }
        if (state.setup && st.body === partFit && !fitReady()) {
          const el = [...d.querySelectorAll('.wiz-body [role=radiogroup]')].find((x) => !x.closest('details') && !x.querySelector('[aria-checked=true]'));
          miss(el || d.querySelector('.wiz-body .field'), runGoal() ? 'Kies eerst hoeveel je nu loopt' : el?.getAttribute('aria-labelledby') === 'now-q' ? 'Kies ook je langste rit' : 'Kies eerst hoeveel je sport'); return;
        }
        // Een tocht gekozen maar nog geen afstand: anders verdwijnt je tussendoel zonder dat je het merkt.
        const route = d.querySelector('.pick-mid .pick-route');
        if (route && !route.value) return miss(route, 'Kies nog de afstand, dan telt hij mee');
        // Een eigen tussendoel zonder naam telt niet mee: dat merk je hier, niet pas op je berg.
        const bare = d.querySelector('.pick-mid') && (state.settings.mids || []).find((g) => g.draft && !g.name?.trim());
        if (bare) { if (midOpen !== bare) { setMidOpen(bare); renderWizard(); } return miss(d.querySelector('.mid-edit input'), 'Vul nog een naam in, dan telt hij mee. Of tik op Weghalen.'); }
        if (state.setup && st.title === 'Je week' && state.settings.daysOpen) return miss(d.querySelector('.day-pick'), 'Tik minstens één dag aan');
        // Twee vragen die je schema echt anders maken: die vullen we niet voor je in.
        const open = state.setup && ['tr-q', 'pm-q', 'gym-q'].map((q) => d.querySelector(`.wiz-body [aria-labelledby=${q}]`)).find((x) => x && !x.querySelector('[aria-checked=true]'));
        if (open) return miss(open, open.getAttribute('aria-labelledby') === 'gym-q' ? 'Tik er één aan. Geen kracht? Kies dan Geen' : 'Kies ja of nee');
        const g = state.settings; const box = d.querySelector('.wiz-body .field:has([aria-labelledby=gym-q]) ~ .field');
        if (state.setup && ['Kracht erbij', 'Je spullen en kracht'].includes(st.title) && box && !g.gymOpen && g.gymMode !== 'none' && !g.gymDays?.length && !(g.gymMode === 'mix' && g.matDays?.length)) return miss(box, 'Tik minstens één dag aan. Toch geen kracht? Kies dan Geen');
        const hurts = d.querySelector('.inj-pick'); if (hurts && !hurts.value) return miss(hurts, 'Kies je blessure, of tik op Nee');
        if (!last) return go(1);
        const fresh = !!state.setup;
        if (fresh) state.settings.holidays ??= true; // een nieuw schema houdt feestdagen vrij; uit te zetten bij Instellen
        delete state.setup;
        if (fresh && !otherPlan()) said('short', timeSig('short', phaseNow(today()))); // over je tijd ging het net al
        if ([updateFit(), updateReady()].some(Boolean)) save();
        closeWizard(); if (fresh) setOrder(true); // een nieuw plan heeft meteen je eigen volgorde
        setTab('vandaag'); render(); focusHead($main.querySelector('.hero-day') || $main.querySelector(HEAD_TAGS));
        if (fresh && !state.demo) { schedulePush(); setLastAutoSync(0); autoSync(); }
      } }, last ? (otherPlan() ? 'Naar mijn dashboard' : 'Naar mijn plan') : 'Volgende'))), same);
  d.scrollTop = same ? top : 0; // na een wijziging op dezelfde plek blijven
  if (!same) d.querySelector('#wiz-t').focus({ preventScroll: true }); // een voorlezer begint bij de nieuwe vraag
  roving(d);
}

export { closeWizard, dayWas, longList, longWhy, longest, openWizard, renderWizard, startSetup, wideWiz, wiz, wizBack };
