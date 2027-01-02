// Instellen, en oude ritten ophalen.
// Wat de schermen delen (je plan, je gegevens, tekenen en opslaan), staat in app.js.
import { chargeBand } from './analysis.js';
import { IntervalsApi, ftpFromAthlete } from './api.js';
import { LIMITS, ownLimits } from './check.js';
import { addDays, dateFull, dateNice, dayLong, dayNames, daysBetween, dow, freeDay, weekStart } from './dates.js';
import { mins } from './dayplan.js';
import {
  DEFAULT_SETTINGS, PHASES, RIDE_KMS, RUN_KMS, RUN_MINS, bestStart, fitAt, generateWeek, goldStart, hardFn, indoorLimit, injuryKinds, isLongFn,
  isRideAct, isRunAct, isRunFn, isRunGoal, kmStep, knownHm, longRunMin, midGoals, midPlace, pickDays, racePace, reach, rideStep, rideTier, season,
  weekFor,
} from './engine.js';
import { EVENTS } from './events.js';
import { gateUrl } from './gate.js';
import { installBar } from './install.js';
import { drawMountain } from './mountain.js';
import { finishLogin, startLogin } from './oauth.js';
import { h, num, s as svgEl } from './ui.js';
import { fmtHours, isSwapped, make, paceText } from './workouts.js';
import {
  $main, HEADS, Inj, KEY_GONE, api, autoSync, banner, basePlan, cache, cap, card, data, dayPlan, demoRug, detectedHead, dropExample, emptyAccount,
  errorText, extraWeeks, fact, freshState, ftp, hasGoal, hasLink, headName, headUnit, here, inj, inside, kmText, landed, leaving, levelFor, loadData,
  log, logout, lthr, makeApi, materialize, nextMonday, otherPlan, pinRest, planApp, plusHint, plusWeeks, pushTimer, r5, realPlan, render, runGoal,
  save, setApi, setHere, setLastAutoSync, setOpenDay, setState, setTab, setViewWeek, signedOut, state, statusOf, store, syncLater, tab, toast, today,
  touch, unit, updateFit, updateReady, updateRest, useExample, weekPlan, weeks, weightNow, wellBy, wipeAll, wtCheckText,
} from './app.js';
import { askSheet, courseChart, dayGoals, openCourse, span } from './view-course.js';
import { noGym, planEnd, soonNote, tightLine } from './view-plan.js';
import { partBackup } from './view-progress.js';
import { careful, setHolidays, timeNote } from './view-time.js';
import { CHEER, callName, clockHour, feest, goalBoardArt, mainGoal, meter, midShort, openLink, shut, weekMin } from './view-today.js';
import { gymOwn } from './view-week.js';
import { dayWas, longList, longest, openWizard, renderWizard, startSetup, wideWiz, wiz } from './wizard.js';


// ---------------------------------------------------------------- Instellingen

// ================================================================ instellingen
// Elk onderdeel is een bouwsteen. Het instellingenscherm zet ze in kaarten, de wizard
// laat ze één voor één zien. Een uitlegknop (i) opent een korte uitleg.

// Body Battery komt pas binnen als je er in intervals.icu zelf twee velden voor maakt.
const BATTERY_HELP = [
  'Heb je Garmin, dan kan Bergop ook je Body Battery lezen. De hoogste waarde van de dag laat meestal zien hoe opgeladen je wakker werd. Wat goed of slecht is, verschilt per persoon. Daarom meet Bergop eerst 14 nachten; tot die tijd vraagt de app hoe je sliep. Daarna vergelijkt hij je met je eigen laatste zes weken. Lager dan 50 is voor iedereen slecht, en goed begint nooit onder de 60. Zonder gemeten slaap telt een nacht niet mee.',
  () => {
    const b = chargeBand(data.wellness, today());
    return b.lo ? `Jouw bandbreedte nu, uit ${b.n} nachten: lager dan ${b.lo} is slecht, ${b.lo} tot en met ${b.hi - 1} redelijk, vanaf ${b.hi} goed.`
      : b.n ? `Bergop leert je nog kennen: ${b.n} van de 14 nachten gemeten.` : null;
  },
  'Zo zet je dat één keer aan op intervals.icu: open de agenda en kies rechtsboven Aanpassen, dan Gezondheid en het potloodje. Voeg met het plusje een veld toe met de code BodyBatteryMax, en nog een met BodyBatteryMin. De naam mag je zelf kiezen.',
];
const METER_HELP = 'Op het balkje is de dichte stip vandaag en de open stip gisteren. Een streepje is je eigen gemiddelde. In het oranje deel doet de coach het rustiger aan.';
const INFO = {
  link: ['Koppeling met intervals.icu', [
    'intervals.icu is de gratis dienst waar je activiteiten (ritten en lopen), hartslag, slaap en fitheid binnenkomen, bijvoorbeeld vanuit Garmin. De app leest daar je gegevens en zet je trainingen in je kalender.',
    'Koppelen doe je door in te loggen op intervals.icu. De app ziet je wachtwoord niet, en je kunt de toegang daar altijd intrekken.',
    'Zonder koppeling kun je rondkijken in de demo, met verzonnen gegevens.',
  ]],
  injury: ['Blessure', [
    'Heb je een blessure, kies dan welke. Raak je later geblesseerd, tik dan op Vandaag op "Vandaag anders" en kies "Ik heb een blessure". Op Vandaag geef je aan of het goed, matig of slecht gaat. De stand blijft staan tot je hem verandert. Is het over? Zet dan de schakelaar op Vandaag uit. Is het vijf dagen goed, dan vraagt Bergop er zelf naar.',
    'Matig: geen intervallen, alleen rustig rijden, en in plaats van de gym doe je matoefeningen. Slecht: geen rit, hooguit matoefeningen.',
    'Zet je het veld uit, dan let de coach alleen op je herstel: vorm, HRV of rusthartslag, en slaap.',
  ]],
  goal: ['Je doel', [
    'De tocht of loop waar je naartoe traint. De app rekent vanaf de datum terug: de laatste week is je doelweek, in de week ervoor bouw je af, daarvoor 8 weken doelgericht, 10 weken opbouw en de rest basis.',
    'Afstand en hoogtemeters bepalen hoe zwaar het doel is. Kitzbühel (216 km, 4.400 hm) telt als 100%. Een kleiner doel geeft minder uren per week en kortere lange ritten.',
    'De top en zijn hoogte gebruikt het voorblad voor de berg en het aftellen.',
  ]],
  planStart: ['Start van het plan', [
    'Vanaf deze maandag loopt het schema. Tot die tijd hoeft er niets: lekker bewegen en goed slapen is genoeg.',
    'Hoe eerder je begint, hoe langer de basisfase. Minder dan 20 weken kan, maar dan is de opbouw krapper.',
    'Ben je gekoppeld, dan kijkt de app naar je langste rit en loop van de laatste 16 weken en naar je fitheid. Kun je de afstand voor je doel al, dan train je niet langer maar gerichter: je lange training blijft binnen de tijd die je opgaf, en je intervallen worden een stap zwaarder. Bereik je dat onderweg, dan geldt het vanaf de volgende maandag.',
    'In de laatste weken voor je doel kunnen je intervallen korter en harder worden. Dat gebeurt alleen als je de laatste drie maanden bijna elke week trainde en je lichaam het aankan. De coach kijkt daarvoor naar je herstel, hoe je trainingen voelden en of je hart rustig blijft bij hetzelfde werk. Dat bekijkt hij elke week opnieuw.',
  ]],
  ftp: ['FTP en gewicht', [
    'FTP is het vermogen dat je ongeveer een uur kunt volhouden. Alle intervallen staan in procenten daarvan.',
    'Heeft intervals.icu een FTP, dan gebruikt de app die. Dit veld is alleen voor als die er niet is. Elke fase begint met een FTP-test, in je schema heet die "Test van je niveau". Voor de eerste test krijg je een aanloop met een mixrit, korte prikkels en een oefenrit, zoveel als er in je dagen past. De test volgt later. In een lange fase komt er halverwege een test bij, zodat het getal klopt. Reed je kort ervoor al voluit en klopt dat met je FTP, dan vervalt de test.',
    'Gewicht gebruikt de app voor watt per kilo bij Voortgang en voor de tijden op je tochtkaart. Het nieuwste telt: elke keer dat je gewicht in beeld komt of meerekent, kijkt de app of intervals.icu een meting heeft van dezelfde dag of later dan wat je zelf invulde. Zo ja, dan geldt die. Is je laatste meting ouder dan 30 dagen, dan rekent de app daarmee door en vraagt of het nog klopt.',
  ]],
  mids: ['Tussendoelen', [
    'Toertochten onderweg naar je doel, zoals de Amstel Gold Race. Ze houden het leuk en zijn een goede generale repetitie.',
    'In de 6 weken ervoor groeit de lange rit richting 75% van de tochtduur, zover als je tijd en je opbouw dat toelaten. Zijn de hoogtemeters bekend, dan lijkt ook je zware training op die tocht: korte klimmetjes voor heuvels, lange klimblokken voor bergen, stevig doorrijden als het vlak is. In de laatste 8 weken voor je einddoel gaat je einddoel voor.',
    'Een korte tocht (tot en met 100 km) of loop (tot en met 15 km) komt in de plaats van je lange rit van dat weekend. Valt hij eerder in de week, dan houd je je lange rit. De rest van de week blijft gewoon staan. Voor iets langers is de week zelf rustig, met een paar korte prikkels.',
    'De dag erna is actief herstel, daarna ga je weer verder. Slaap je slecht, speelt je blessure op of voelde de dag zwaar, dan maakt Bergop de hele week erna rustiger.',
    'Een loop kan ook. In de 8 weken ervoor komt er dan elke week een langere loop bij, die groeit tot hooguit 2 uur, en een rustige loop als je dagen dat toelaten. Er blijft in die weken één zware fietstraining over.',
    'Valt je tussendoel tot 8 weken na je einddoel, dan loopt het plan door. De week na je einddoel is altijd herstel.',
  ]],
  trainer: ['Trainen op de trainer', [
    'Staat de kalender aan, dan zet de app de komende 14 dagen in je intervals.icu-kalender, elke keer dat je hem opent en direct na een wijziging. intervals.icu stuurt ze door. Je Garmin, je Wahoo en MyWhoosh krijgen de komende 7 dagen, ROUVY alleen de training van vandaag.',
    'Zonder vermogensmeter op de buitenfiets staan intervallen binnen: die zijn in procenten van je FTP en buiten kun je die niet volgen. Rustige en lange ritten mogen buiten; die staan dan in hartslag, als procent van je drempelhartslag. In elke training staat ook je hartslag als back-up.',
    'Heb je geen trainer, dan staat alles buiten. Met een vermogensmeter rijd je de intervallen en de FTP-test buiten op watt. Zonder meter gaan de intervallen op hartslag en gevoel, en vervalt de FTP-test.',
  ]],
  week: ['Week en tijd', [
    'Hoeveel je nu traint vult Bergop in uit je gegevens. Voor je langste loop telt wat je de 6 weken voor je plan liep. Voor je verste rit kijkt het 3 jaar terug: het afgelopen jaar telt helemaal, het jaar ervoor voor driekwart en het derde jaar voor de helft. Klopt het niet, dan kies je zelf.',
    'Hier geef je per dag aan hoeveel minuten je hebt. Je weektotaal is het maximum, geen opdracht. Je kiest zelf of je lange training langer mag duren dan die dag; de andere worden dan vaak korter. In Week wissel je hem met één tik naar de andere weekenddag. Gym en matoefeningen komen erbovenop.',
    'Voor een marathon of een heel lange tocht staat er in de laatste maanden iets extra in je schema, met het woord Extra erbij. Dan kun je boven je uren uitkomen. Je slaat het met één tik over, en dat telt niet als gemist. Na een slechte nacht of met een blessure vervalt het. Wil je het helemaal niet, kies dan bij je dagen "Liever geen extra\'s".',
    'Drukke weken zijn weken met weinig tijd, met kortere trainingen, met een trainer binnen, en met korte felle blokken in plaats van lange blokken. Gewone weken hebben ruimte voor een lange rit buiten.',
    'Heb je een vast ritme, zoals co-ouderschap, kies dan om de week. Anders zet je ze uit en wijs je in Week zelf een drukke week aan wanneer dat nodig is.',
    'Met vaste loopdagen vervangt een rustige loop van 30, 45 of 60 minuten de rustige rit van die dag. In je afbouwweek en in de week van een tocht plant de app geen loop. Los ruilen kan altijd: open een training en kies "Liever lopen".',
  ]],
  gym: ['Kracht', [
    'Je kiest zelf wat je doet en op welke dagen. Eén of twee keer per week is genoeg.',
    'Kracht komt boven op de uren die je bij Week en tijd invult. Sla je een keer over, dan telt dat niet als gemist.',
    'Staat er de dag erna een zware of lange training, dan geeft Bergop een tip: verplaats je kracht of houd hem licht. Overslaan mag ook, dat kies je zelf.',
    'Koos je geen dagen, dan zoekt Bergop elke week de dag die het beste past.',
  ]],
  widget: ['Widget op je telefoon', [
    'Met de gratis app Scriptable zet je je training van vandaag op je beginscherm of toegangsscherm: naam, duur, het profiel in kleur, je vorm en hoeveel dagen het nog is tot je tocht.',
    'Je plakt één keer een kort laadscript. Dat haalt zelf steeds de nieuwste widget op, dus verbeteringen komen vanzelf binnen.',
    'De widget logt zelf in met intervals.icu, los van de app: Scriptable kan niet bij de inlog van Bergop. Een sleutel is niet nodig.',
    'Tik je op de widget, dan opent Bergop in je browser. De app op je beginscherm open je met het icoon: iOS laat een widget van Scriptable die niet openen.',
    'Op Android gaat het via Google Agenda: die volgt je intervals.icu-agenda, en de gewone agendawidget laat je trainingen zien. Google ververst zo\'n gevolgde agenda zelf, soms pas na een paar uur. Een aanpassing van vandaag kan dus even op zich laten wachten.',
  ]],
  sleep: ['Slaap', [
    'Dit is je slaap van afgelopen nacht, geen gemiddelde. Je horloge meet hem en Bergop leest hem via intervals.icu.',
    () => (wellBy[today()]?.sleepSecs ? '' : 'Staat er "nog niet binnen", dan heeft intervals.icu je nacht nog niet. Synchroniseer je horloge en kom even terug, dan kijkt Bergop opnieuw.'),
    'Klopt het getal niet met je horloge? Kijk dan op intervals.icu bij vandaag. Bergop laat precies zien wat daar staat.',
    'Geeft je horloge een slaapscore, dan staat die eronder: vanaf 90 uitstekend, vanaf 80 goed, vanaf 60 redelijk, daaronder slecht. Je horloge schat je slaap, dus zie het als een aanwijzing. Geeft je horloge geen score, dan kijkt Bergop naar je Body Battery. Is die er ook niet, dan vraagt de app hoe je sliep.',
    ...BATTERY_HELP,
    'Sliep je korter dan 6 uur of is je score lager dan 60, dan doet de coach het rustiger aan. Eén slechte nacht telt één keer.', METER_HELP,
  ]],
  slept: ['Hoe heb je geslapen?', [
    'Bergop krijgt geen slaapscore van een horloge. Daarom kun je het zelf zeggen. Dat hoeft niet.',
    'Goed: je werd uitgerust wakker. Matig: je sliep onrustig, of je voelt je niet helemaal fit. Slecht: je lag veel wakker, of je voelt je gebroken.',
    'Laat je horloge stress tijdens je slaap zien, kijk dan of die lager of hoger is dan in je gewone nachten. Lage stress betekent meestal dat je lichaam goed tot rust kwam. Twijfel je, dan gaat je gevoel voor.',
    'Bij slecht maakt de coach je training rustiger. Bij matig alleen als je ook kort sliep of je rusthartslag hoger is dan normaal.',
    ...BATTERY_HELP,
  ]],
  hrv: ['Herstel (HRV)', [
    'HRV is de variatie in de tijd tussen je hartslagen. Je horloge meet die terwijl je slaapt.',
    'Ligt je HRV een stuk onder je eigen gemiddelde, dan ben je vaak nog niet hersteld. De coach maakt je training dan rustiger. Vergelijk hem alleen met je eigen gemiddelde.',
    () => `Bij jou waarschuwt de coach ${LIMITS.hrv.text(ownLimits(data.wellness, today(), state.limits).hrv)}. Dat berekent hij uit hoeveel je HRV de laatste zes weken op en neer ging; tot 14 metingen is het 15%.`, METER_HELP,
  ]],
  rhr: ['Rusthartslag', [
    'Zo vaak klopt je hart per minuut als je helemaal in rust bent. Je horloge meet het, vaak terwijl je slaapt.',
    'Bergop vergelijkt hem met je eigen gemiddelde van de laatste zeven metingen. Eronder is meestal een teken dat je goed hersteld bent.',
    () => `Bij jou waarschuwt de coach ${LIMITS.rust.text(ownLimits(data.wellness, today(), state.limits).rust)}. Dat berekent hij uit hoeveel je hartslag de laatste zes weken op en neer ging; tot 14 metingen is het 5 slagen.`,
    'Een hogere rusthartslag kan komen door zware training, weinig slaap, stress of een verkoudheid.',
    METER_HELP,
  ]],
  form: ['Vorm', [
    'Vorm is je fitheid min je vermoeidheid. Boven 5 ben je fris, tussen -20 en 5 ben je in balans, onder -20 ben je vermoeid.',
    'Een beetje onder nul hoort bij een goede trainingsweek. In de laatste weken voor je doel train je minder, dan loopt hij vanzelf op.',
    'Het getal komt uit intervals.icu.', METER_HELP,
  ]],
  load: ['Belasting', [
    'Belasting telt duur en zwaarte bij elkaar op. Een uur voluit op je FTP is 100, een uur rustig fietsen ongeveer 40.',
    'Zo kun je een korte zware training vergelijken met een lange rustige. In Week zie je hoeveel je deed van wat er stond.',
  ]],
  level: ['Je plan: lichter, normaal of zwaarder', [
    'Normaal is het plan zoals het bedoeld is. Deed je duidelijk meer en ging dat goed, dan maakt de coach je week een stukje zwaarder. Kwam er iets tussen, dan juist lichter. Altijd met kleine stappen.',
    'Elke week kijkt de coach hoeveel van het plan je deed, hoe je herstelde en hoe het met een blessure ging. Daarmee stelt hij de week erna bij.', 'Hij kijkt daarbij naar duur en zwaarte samen, niet alleen naar je uren. Een uur rustig telt dus minder dan een uur met intervallen.',
  ]],
  hours: ['Waarom zoveel uur?', [
    'De uren per week komen in vier stappen tot stand:',
    '1. De uren die je opgeeft zijn het maximum per week. Mag je lange rit langer duren dan de tijd van die dag, dan worden je andere ritten korter.',
    '2. De fase: basis 75 tot 90% daarvan, opbouw 88 tot 100%, doelgericht 100%. Om de paar weken is er een herstelweek met duidelijk minder uren, en vlak voor je doel een afbouwweek.',
    '3. Je doel: hoe zwaarder de tocht, hoe dichter bij 100%. Een kleiner doel gaat tot 65% omlaag.',
    '4. Lichter of zwaarder: elke week kijkt de coach hoeveel je echt reed, hoe je herstel en blessure waren, en zet de volgende week iets lichter of zwaarder.',
    'Je week blijft altijd binnen je opgegeven uren. De lange rit mag wel langer zijn dan de tijd van die ene dag; de andere ritten worden dan korter.',
    'Zou een langere rit beter zijn voor je doel, dan staat er bij die rit "Heb je meer tijd?". Met één tik maak je hem langer, en je wisselt net zo makkelijk terug. Hij groeit tot ongeveer 70% van de tochtduur, hooguit 6 uur.',
    'Gym en matoefeningen staan apart: die komen bovenop de fietsuren.',
  ]],
};

const infoIcon = () => svgEl('svg', { viewBox: '0 0 20 20', width: 18, height: 18, 'aria-hidden': 'true' },
  svgEl('circle', { cx: 10, cy: 10, r: 8.25, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 }),
  svgEl('path', { d: 'M10 9v5', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round' }),
  svgEl('circle', { cx: 10, cy: 6.2, r: 1.1, fill: 'currentColor' }));

// Uitleg die anders is als je doel hardlopen is.
// Bij trainen met een andere app gaat de uitleg niet over een schema.
const INFO_OTHER = {
  goal: ['Je doel', [
    'De tocht of loop waar je naartoe traint. Bergop telt af, tekent je klim en laat zien hoeveel van de hoogtemeters je deze maand al reed.',
    'Je schema maak je in je andere app. Vul je doel daar dus ook in.',
  ]],
  mids: ['Tussendoelen', [
    'Tochten of lopen onderweg naar je doel. Ze staan met hun kilometers op de berg en op Vandaag.',
    'Je schema maak je in je andere app. Zet ze daar dus ook in.',
  ]],
  injury: ['Blessure', [
    'Op Vandaag geef je aan of het goed, matig of slecht gaat. De stand blijft staan tot je hem verandert. Is het over? Zet dan de schakelaar op Vandaag uit. Is het vijf dagen goed, dan vraagt Bergop er zelf naar. Bij Voortgang zie je de laatste 6 weken.',
    'Bergop waarschuwt als je beter rustig aan doet. Je training zelf pas je aan in je andere app.',
  ]],
};
const INFO_RUN = {
  goal: ['Je doel', [
    'De wedstrijd waar je naartoe traint. De app rekent vanaf de datum terug: de laatste week is de wedstrijdweek, in de week ervoor bouw je af, daarvoor 8 weken doelgericht, 10 weken opbouw en de rest basis.',
    'Lopen komt eerst: elke week een lange duurloop, een tempo- of intervaltraining en een of twee rustige lopen. Of je ook fietst, en op welke dagen, kies je bij je uren. Laat je de app kiezen, dan fiets je rustig op de dagen die overblijven.',
    'Alles staat in hartslag, als procent van je drempelhartslag bij lopen. De drempeltest aan het begin van een fase zorgt dat dat getal klopt.',
  ]],
  mids: ['Tussendoelen', [
    'Een wedstrijd onderweg, zoals een halve marathon. Een mooie test van je tempo en je voeding.',
    'Een korte loop (tot en met 15 km) of fietstocht (tot en met 100 km) komt in de plaats van je lange duurloop van dat weekend. Valt hij eerder in de week, dan houd je je lange duurloop. De rest van de week blijft gewoon staan. Voor iets langers is de week zelf rustig.',
    'De dag erna is actief herstel, daarna ga je weer verder. Slaap je slecht, speelt je blessure op of voelde de dag zwaar, dan maakt Bergop de hele week erna rustiger.',
    'Een fietstocht kan ook. In de 6 weken ervoor wordt één rustige rit per week langer, tot hooguit 3,5 uur. Lopen blijft voorgaan.',
    'Valt je tussendoel tot 8 weken na je einddoel, zoals de Amstel na de marathon van Enschede, dan loopt het plan door. De week na je einddoel is altijd herstel: niet lopen, alleen kort en rustig fietsen.',
  ]],
  hours: ['Hoe wordt je week opgebouwd?', [
    'De lange duurloop is de basis. Hij groeit rustig, meestal met een minuut of tien per week, tot drie weken voor de wedstrijd: ongeveer 2 uur 45 voor een marathon, 1 uur 50 voor een halve en 1 uur 15 voor 10 km. Daarna wordt hij korter.',
    'Je week blijft binnen je opgegeven uren. De lange duurloop mag wel langer zijn dan de tijd van die ene dag; de andere trainingen worden dan korter. Zou hij voor je doel nog langer moeten, dan staat er "Heb je meer tijd?".',
    'Om de paar weken is er een herstelweek. En elke week kijkt de coach hoeveel je echt deed en hoe je herstel was, en maakt de volgende iets lichter of zwaarder.',
    'Fietsen, gym en matoefeningen staan apart.',
  ]],
};
// lead: eerst jouw getal van vandaag, dan de uitleg.
function infoDialog(key, lead = '') {
  const [title, paras] = (otherPlan() && INFO_OTHER[key]) || (runGoal() && INFO_RUN[key]) || INFO[key];
  const say = paras.map((p) => (typeof p === 'function' ? p() : p)).filter(Boolean).map((p) => h('p', {}, p));
  let cut = say.length > 3 ? 2 : say.length; // eerst de kern, de rest op verzoek
  while (cut < say.length && /^\d\. /.test(say[cut].textContent)) cut++; // een genummerd rijtje blijft heel
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': 'sheet-t' },
    h('h2', { id: 'sheet-t', tabindex: '-1' }, title), lead ? h('p', { class: 'strong' }, lead) : null,
    say.slice(0, cut), say.length > cut ? h('details', { class: 'more' }, h('summary', {}, 'Meer uitleg'), say.slice(cut)) : null,
    h('form', { method: 'dialog' }, h('button', { class: 'btn primary' }, 'Begrepen')));
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d);
  modal(d);
  d.querySelector('h2').focus(); // begin bovenaan de uitleg, niet bij de knop
}

const infoBtn = (key) => h('button', {
  type: 'button', class: 'info', 'aria-label': `Uitleg: ${INFO[key][0]}`,
  onclick: (e) => { e.preventDefault(); e.stopPropagation(); infoDialog(key); },
}, infoIcon());

// Widget: de regel voor Scriptable met één tik op je klembord.
// Eén regel; widget/start.js zet daarna zelf het laadscript neer.
const WIDGET_LINE = "await eval(await new Request('https://bergop.cc/widget/start.js').loadString())";
function partWidget() {
  const msg = h('p', { class: 'link-msg ok', role: 'status', hidden: true });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(WIDGET_LINE);
      msg.textContent = 'Gekopieerd. Plak het nu in Scriptable.'; msg.className = 'link-msg ok';
    } catch {
      msg.textContent = 'Kopiëren lukte niet. Houd de regel hieronder ingedrukt en kies Kopieer.'; msg.className = 'link-msg bad';
    }
    msg.hidden = false;
  };
  const android = /Android/i.test(navigator.userAgent);
  return [
    h('p', {}, `Handig, maar niet nodig: Bergop werkt ook zonder. Het is een klusje van een paar minuten.${hasLink() ? '' : ' Je hebt er een koppeling met intervals.icu voor nodig, die is gratis.'}`),
    h('details', { class: 'more', open: !android }, h('summary', {}, 'iPhone'),
    h('ol', { class: 'link-steps' },
      h('li', {}, h('p', { class: 'strong' }, 'Installeer Scriptable'),
        h('p', { class: 'muted small' }, 'Gratis, uit de App Store.'),
        h('a', { class: 'btn', href: 'https://apps.apple.com/app/scriptable/id1405459188', target: '_blank', rel: 'noopener' }, 'Scriptable in de App Store')),
      h('li', {}, h('p', { class: 'strong' }, 'Kopieer deze regel'),
        h('p', { class: 'code-line' }, WIDGET_LINE),
        h('button', { type: 'button', class: 'btn primary', onclick: copy }, 'Kopieer de regel'), msg),
      h('li', {}, h('p', { class: 'strong' }, 'Plak het in Scriptable'),
        h('p', { class: 'muted small' }, 'Tik op + voor een nieuw script, of open je bestaande script en haal de oude tekst weg. Houd het lege scherm ingedrukt, kies Plakken, noem het script Bergop en tik op afspelen.')),
      h('li', {}, h('p', { class: 'strong' }, 'Log in met intervals.icu'),
        h('p', { class: 'muted small' }, 'Scriptable vraagt er zelf om en opent Safari. Geef toestemming en ga terug naar Scriptable. Dit hoeft maar één keer. Je tocht en de datum haalt de widget uit je plan.')),
      h('li', {}, h('p', { class: 'strong' }, 'Zet de widget neer'),
        h('p', { class: 'muted small' }, 'Houd je beginscherm ingedrukt, tik op +, kies Scriptable en een formaat. Tik op de widget en kies bij Script "Bergop". Op het toegangsscherm gaat het net zo, via Pas aan.')),
      h('li', {}, h('p', { class: 'strong' }, 'Tik op de widget om Bergop te openen'),
        h('p', { class: 'muted small' }, 'Bergop opent dan in je browser. Daar log je misschien één keer opnieuw in, want de browser en de app op je beginscherm delen je inlog niet. Liever de app zelf? Tik op het icoon op je beginscherm.')))),

    h('details', { class: 'more', open: android }, h('summary', {}, 'Android'),
    h('ol', { class: 'link-steps' },
      h('li', {}, h('p', { class: 'strong' }, 'Kopieer je agenda-link op intervals.icu'),
        h('p', { class: 'muted small' }, 'Open je kalender op intervals.icu, tik op Options en kies de export van je kalender. Kopieer de link die je krijgt.'),
        h('a', { class: 'btn', href: 'https://intervals.icu/calendar', target: '_blank', rel: 'noopener' }, 'Kalender openen')),
      h('li', {}, h('p', { class: 'strong' }, 'Volg die link in Google Agenda'),
        h('p', { class: 'muted small' }, 'Dit gaat alleen in de browser, niet in de app: open Google Agenda, kies bij Andere agenda\'s het plusje, dan Via URL, en plak de link.'),
        h('a', { class: 'btn', href: 'https://calendar.google.com/calendar/u/0/r/settings/addbyurl', target: '_blank', rel: 'noopener' }, 'Google Agenda openen')),
      h('li', {}, h('p', { class: 'strong' }, 'Zet de agendawidget neer'),
        h('p', { class: 'muted small' }, 'Houd je startscherm ingedrukt, kies Widgets en dan Google Agenda. Je trainingen staan erin, met naam en duur. Zie je ze niet? Zet de nieuwe agenda aan bij de agenda\'s die de app laat zien.'))),
    kwgtGuide()),
  ];
}

// Android: een eigen widget in KWGT (gratis, zelf in elkaar zetten). Hij leest de agenda-link
// van intervals.icu, dus zonder sleutel. Nog niet op een echte Android-telefoon getest.
function kwgtGuide() {
  const g = state.settings;
  const [y, m, d] = (g.eventDate || '2027-09-05').split('-');
  const top = g.summitName ? `de ${g.summitName}` : g.eventShort || 'de tocht';
  // Het blok van één dag: de eerste afspraak op die datum die geen gym, mat of notitie is.
  const day = (when) => `$tc(reg, wg(gv(agenda), raw), "(?s)(?:.*?BEGIN:VEVENT(?=(?:(?!END:VEVENT).)*?DTSTART;VALUE=DATE:" + df(yyyyMMdd${when}) + ")(?:(?!END:VEVENT).)*?SUMMARY:((?![^\\r\\n]*(?:Gym|Mat:|Matoefeningen|Coach|instellingen))[^\\r\\n]+))?.*", "$1")$`;
  const clean = (v) => `tc(reg, gv(${v}), "^[A-Za-z]+: *", "")`;
  const F = [
    ['Global "vandaag" (tekst)', day('')],
    ['Global "morgen" (tekst)', day(', a1d')],
    ['Tekst: aftellen', `$mu(ceil, (df(S, ${y}y${m}M${d}d) - df(S)) / 86400)$ dagen tot ${top}`],
    ['Tekst: training (groot, vet)', `$if(gv(vandaag) = "", "Rustdag", ${clean('vandaag')})$`],
    ['Tekst: eronder (klein)', `$if(gv(vandaag) = "", if(gv(morgen) = "", "Morgen ook rust", "Morgen: " + ${clean('morgen')}), "Vandaag op het programma")$`],
  ];
  const copyRow = ([label, text]) => {
    const msg = h('span', { class: 'copied', role: 'status' });
    return h('div', { class: 'formula' },
      h('div', { class: 'formula-h' }, h('span', { class: 'strong small' }, label),
        h('button', { type: 'button', class: 'btn small-btn', onclick: async () => {
          try { await navigator.clipboard.writeText(text); msg.textContent = 'Gekopieerd'; } catch { msg.textContent = 'Kopiëren lukte niet'; }
          setTimeout(() => { msg.textContent = ''; }, 2500);
        }, 'aria-label': `Kopieer: ${label}` }, 'Kopieer'), msg),
      h('code', {}, text));
  };
  return h('details', { class: 'more kwgt' },
    h('summary', {}, 'Mooier: een eigen widget met KWGT (gratis)'),
    h('p', { class: 'small muted' }, 'Met de gratis app KWGT bouw je een widget in de stijl van Bergop: wit met donkere letters, en de naam en duur van je training en het aftellen. Een kant-en-klaar ontwerp importeren kan alleen met KWGT Pro, daarom zet je hem zelf in elkaar met de formules hieronder. Het profiel met de gekleurde blokken kan KWGT niet tekenen.'),
    h('p', { class: 'small muted' }, 'Let op: deze widget is nog niet getest op een Android-telefoon. Werkt een formule niet, laat het weten.'),
    h('ol', { class: 'kwgt-steps' },
      h('li', {}, 'Installeer KWGT uit de Play Store en zet een lege KWGT-widget (bijvoorbeeld 4x2) op je startscherm. Tik erop om hem te bewerken.'),
      h('li', {}, 'Ga naar het tabblad Globals, tik op + en maak een tekst-global "agenda". Plak daarin je agenda-link van intervals.icu (stap 1 hierboven).'),
      h('li', {}, 'Maak nog twee tekst-globals, "vandaag" en "morgen", en plak daarin de formules hieronder.'),
      h('li', {}, 'Achtergrond: Background, kies als kleur #FBFBFA, hoeken 22.'),
      h('li', {}, 'Voeg drie of vier tekstitems toe, onder elkaar. Bovenaan "Bergop" in #1C1C1C, vet, 12. Rechts daarvan het aftellen in #5C5C5C. Dan de training in #1C1C1C, vet, 22. Daaronder de kleine regel in #5C5C5C, 13.'),
      h('li', {}, 'Bij Touch van de hele widget: Open link, met de link van Bergop. Sla op met het diskette-icoon.'),
      h('li', {}, 'KWGT ververst zelf, standaard elk half uur tot uur (instelbaar bij KWGT-instellingen, Update interval). intervals.icu ververst de agenda-link elke 15 minuten.')),
    F.map(copyRow));
}

// Een kaart met een uitlegknop naast de titel.


// Met een uitlegknop staat die naast het label, niet erin: anders opent een tik op de naam de uitleg.
let fieldN = 0;
const sField = (label, input, hint, key) => {
  const small = hint ? h('small', { class: 'muted' }, hint) : null;
  if (!key) return h('label', { class: 'field' }, h('span', {}, label), input, small);
  input.id ||= `veld-${++fieldN}`;
  return h('div', { class: 'field' }, h('span', { class: 'field-l' }, h('label', { for: input.id }, label), infoBtn(key)), input, small);
};

// Wat voorbij is, blijft zoals het was: andere uren, gymdagen of een koppeling veranderen alleen vandaag en later.
// Pas je na 12 uur iets aan, dan komt er vandaag geen training meer bij: de rest van de week wordt zonder vandaag
// ingedeeld. Op maandag blijft vandaag de hele dag zoals het was, ook als je training zou veranderen of vervallen.
// Op zondag blijft vandaag staan en gaat de vraag over morgen: begint je nieuwe week dan al, of een week later?
// Een regel in beeld (lateLine) zegt vanaf wanneer je wijziging geldt, met een knop om hem eerder te laten ingaan.
// state.late onthoudt wat er stond vóór je eerste wijziging. Wat je vandaag zelf koos (een aanpassing op de dag),
// blijft altijd staan. Bij elke tik wordt opnieuw gekeken: draai je je wijziging terug, dan verdwijnt de regel.
const LATE = 12;
// Vandaag houden: state.late.held is wat Bergop zelf vasthield, note de regel in beeld, free en now zijn jouw keuze.
const DAY_KEYS = ['avail', 'perWeek', 'spare', 'busyOwn', 'busyWeeks', 'kidsMode', 'holidays', 'holidayTrain', 'gymMode', 'gymDays', 'matDays', 'runOn', 'runDays'];
const WEEK_KEYS = DAY_KEYS.filter((k) => !/^holiday/.test(k)); // een feestdag kies je per datum: die geldt meteen, ook in een week die nog je vorige indeling houdt
const edge = (t) => dow(t) === 6 || dow(t) === 0;
const lateNow = () => clockHour() >= LATE || edge(today());
// Zonder de bijsturing uit de analyse: die komt er bij het tekenen weer overheen.
const specsOn = (d) => { const w = weekFor(weeks(), d); return Object.fromEntries((w ? basePlan(w).days.find((x) => x.date === d).sessions : []).filter((x) => x.spec.fn !== 'event').map((x) => [x.slot, x.spec])); };
const todaySpecs = () => specsOn(today());
const sameSpecs = (a, b) => ['ride', 'gym'].every((x) => a[x]?.fn === b[x]?.fn && a[x]?.min === b[x]?.min);
function noteToday() { if (lateNow() && state.late?.date !== today()) {
  const t = today(); const next = addDays(t, 1); state.late = { date: t, had: todaySpecs() };
  if (dow(t) === 6) Object.assign(state.late, { kids: weekFor(weeks(), next)?.kids, keys: structuredClone(Object.fromEntries(WEEK_KEYS.map((k) => [k, state.settings[k] ?? null]))) });
} }
// Laat los wat Bergop zelf vasthield; koos je intussen iets anders voor vandaag, dan blijft dat.
function letGo(L) {
  const t = L.date; const s = state.settings; const o = state.overrides[t];
  if (s.lateDays?.includes(t)) { s.lateDays = s.lateDays.filter((d) => d !== t); cache.key = ''; }
  if (o && L.held) {
    for (const x of L.held) if (JSON.stringify(o[x] ?? null) === JSON.stringify(L.had[x] || null)) delete o[x];
    if (!L.frozen) delete o.frozen;
    if (!Object.keys(o).some((k) => k !== 'frozen')) delete state.overrides[t];
  }
  L.held = null; L.note = null;
}
function guardToday(ask, old) {
  const t = today(); const L = state.late; if (!lateNow() || L?.date !== t) return;
  const s = state.settings; const sunday = dow(t) === 6;
  if (ask) L.ask = true;
  const moved = (keys) => ask && keys.some((k) => JSON.stringify(old[k]) !== JSON.stringify(s[k]));
  if (moved(DAY_KEYS)) L.days = true;
  if (moved(WEEK_KEYS)) L.week = true;
  if (sunday && L.week) holdWeek(t, L);
  if (L.free) return;
  letGo(L);
  const now = todaySpecs(); const mine = state.overrides[t] || {}; const slots = ['ride', 'gym'].filter((x) => !(x in mine));
  const add = slots.filter((x) => now[x] && !L.had[x]);
  // Alleen een andere week telt: een blessure of een andere app mag je training van vandaag altijd aanpassen.
  const other = L.days && edge(t) ? slots.filter((x) => L.had[x] && (now[x]?.fn !== L.had[x].fn || now[x]?.min !== L.had[x].min)) : [];
  if (!add.length && !other.length) return;
  const min = add.reduce((n, x) => n + (now[x].min || dayPlan(t).sessions.find((y) => y.slot === x)?.minutes || 0), 0);
  if (add.includes('ride')) { s.lateDays = [...(s.lateDays || []).filter((d) => d > addDays(t, -400)), t]; cache.key = ''; }
  L.held = [...add, ...other]; L.frozen = !!mine.frozen;
  state.overrides[t] = { frozen: true, ...mine, ...Object.fromEntries(L.held.map((x) => [x, L.had[x] || null])) };
  if (L.ask && !sunday) L.note = { min: other.length ? 0 : min, same: !!other.length };
}
// Op zondag: verandert je maandag, dan houdt de komende week je vorige indeling, tot je zegt dat het morgen al mag.
function holdWeek(t, L) {
  const s = state.settings; const start = addDays(t, 1);
  if (L.now || !L.keys || !weekFor(weeks(), addDays(t, 8))) return;
  if (s.weekWas?.start === start) { s.weekWas = null; cache.key = ''; }
  const neu = specsOn(start);
  s.weekWas = { start, kids: !!(s.busyWeeks?.[start] ?? L.kids), keys: L.keys }; cache.key = '';
  // Gaat je wijziging meteen in, dan hoort hij bij je indeling: een volgende wijziging van vandaag draait hem niet terug.
  if (sameSpecs(neu, specsOn(start))) { s.weekWas = null; cache.key = ''; L.keys = structuredClone(Object.fromEntries(WEEK_KEYS.map((k) => [k, s[k] ?? null]))); }
}
// Wat er anders is aan de week die later begint: `was` is je vorige indeling. Extra dagen gaan voor tijden, tijden voor kracht.
function weekWith(was, s) {
  const days = (x) => (x?.avail?.free || []).map((m) => Number(m) || 0); const [a, b] = [days(was), days(s)]; const n = b.filter(Boolean).length - a.filter(Boolean).length;
  const other = (keys) => keys.some((k) => JSON.stringify(was?.[k] ?? null) !== JSON.stringify(s[k] ?? null));
  const what = n > 0 ? `extra trainingsdag${n > 1 ? 'en' : ''}` : n < 0 ? (n < -1 ? 'minder trainingsdagen' : 'een trainingsdag minder')
    : b.some((m, i) => !m !== !a[i]) ? 'andere trainingsdagen' : b.some((m, i) => m !== a[i]) ? 'andere trainingstijden' : other(['gymMode', 'gymDays', 'matDays']) ? 'andere kracht' : other(['runOn', 'runDays']) ? 'andere loopdagen' : '';
  return what ? `Je week met ${what}` : 'Je aangepaste week';
}
// De regel die zegt vanaf wanneer je wijziging geldt: bij de instellingen van je week en bovenaan Week.
function lateLine(cls = '', week = true) {
  if (state.demo || state.setup || otherPlan()) return null;
  const t = today(); const s = state.settings; const L = state.late?.date === t ? state.late : null; const held = s.weekWas;
  const line = (text, label, fn) => h('div', { class: `late-line ${cls}`, role: 'status' }, h('p', {}, text), h('button', { type: 'button', class: 'btn', onclick: () => {
    fn(); settingsChanged();
    const head = $main.querySelector('.set-head h2, .weeknav h1, .weeknav h2'); if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); } // de knop is weg: niet je plek kwijtraken
  } }, label));
  // Koos je zelf al iets voor vandaag, of is je training gedaan, dan is er niets meer te kiezen.
  const open = L?.note && !L.free && L.held.some((x) => JSON.stringify(state.overrides[t]?.[x] ?? null) === JSON.stringify(L.had[x] || null)) && !dayPlan(t).sessions.some((x) => statusOf(t, x)[0] === 'gedaan');
  if (open) {
    return line([h('b', {}, 'Je wijziging geldt vanaf morgen.'), L.note.same ? ' Vandaag blijft zoals het was.' : L.note.min ? ` Vandaag kan er nog ${fmtHours(r5(L.note.min))} bij.` : ' Vandaag kan er nog een training bij.'], 'Ook vandaag', () => {
      letGo(L); L.free = true; toast('Je wijziging geldt vandaag al');
    });
  }
  if (!week || !held || addDays(held.start, 7) <= t) return null;
  const soon = held.start > t;
  return line([h('b', {}, `${weekWith(held.keys, s)} begint ${dateFull(addDays(held.start, 7)).replaceAll(' ', '\u00a0')}.`), ` ${soon ? 'De komende' : 'Deze'} week blijft zoals hij was.`], soon ? 'Toch morgen al' : 'Toch deze week', () => {
    if (L) L.now = true; s.weekWas = null; toast(soon ? 'Je aangepaste week begint morgen' : 'Je aanpassing geldt nu ook deze week');
  });
}
let asDrawn = null; // je instellingen zoals ze bij de laatste keer tekenen waren
function keepPast(was, ask = true) {
  if (!was || state.demo || state.setup || !state.wizardDone || otherPlan() || state.settings.example) return;
  const now = state.settings; const old = JSON.parse(was); const t = today();
  if (JSON.stringify(now) === was || !old.planStart || old.planStart !== now.planStart || old.planBy === 'other' || old.example || !old.eventDate) return;
  state.settings = old; cache.key = '';
  try {
    noteToday();
    for (const w of weeks()) {
      if (w.start > t) break;
      for (const day of weekPlan(w).days) {
        if ((day.date >= t && !day.sessions.some((x) => statusOf(day.date, x)[0] === 'gedaan')) || state.overrides[day.date] || day.sessions.some((x) => x.spec.fn === 'event')) continue;
        const of = (slot) => day.sessions.find((x) => x.slot === slot)?.spec || null;
        state.overrides[day.date] = { ride: of('ride'), gym: of('gym'), frozen: true };
      }
    }
  } finally { state.settings = now; cache.key = ''; }
  guardToday(ask, old);
}
function settingsChanged() {
  pinRest(asDrawn); keepPast(asDrawn); asDrawn = null;
  updateRest(); updateFit(); updateReady(); save(); cache.key = ''; const what = tab === 'instellingen' && SET_PAGES[setPage] ? `${pageName(SET_PAGES[setPage])} aangepast` : 'Instellingen aangepast';
  if (!state.setup && !(state.log[0]?.type === 'instellingen' && state.log[0].date === today() && state.log[0].text === what)) log('instellingen', what); render(); syncLater();
}

const sInp = (key, type = 'text', extra = {}) => h('input', {
  type, value: String(state.settings[key] ?? ''), ...extra,
  onchange: (e) => { state.settings[key] = type === 'number' ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value; if (key === 'weight') state.settings.weightAt = e.target.value ? today() : null; if (key.startsWith('event') && state.settings.example) { state.settings.mids = []; delete state.settings.example; } settingsChanged(); },
});

// Koppelen met intervals.icu: inloggen met één knop (OAuth, zie oauth.js). De app controleert de
// toegang meteen en zegt met je naam dat het gelukt is.
let linkMsg = null; // { text, bad }
let planFirst = false; // eerst een plan gemaakt, daarna pas ingelogd

const LOGIN_FAIL = {
  denied: 'Je hebt geen toestemming gegeven. Probeer het opnieuw als je wilt koppelen.',
  state: 'Het inloggen is verlopen. Probeer het nog een keer.',
  token: 'intervals.icu gaf geen toegang. Probeer het nog een keer.',
  network: 'intervals.icu is niet bereikbaar. Controleer je internet en probeer het zo nog eens.',
  gate: 'Inloggen bij Bergop lukt nu even niet. Controleer je internet en probeer het later nog een keer.',
  blocked: 'Dit account heeft geen toegang tot Bergop. Denk je dat dit niet klopt? Vraag het de maker.',
  failed: 'Inloggen bij intervals.icu lukte niet. Probeer het nog een keer.',
};

async function loginReturn() {
  const r = await finishLogin();
  if (!r) return false;
  if (r.wipe) { await emptyAccount(r.wipe); return true; }
  setTab('instellingen'); setPage = 'link';
  if (r.error) { linkMsg = { text: LOGIN_FAIL[r.error] || LOGIN_FAIL.failed, bad: true }; if (state.setup) startSetup(state.setup.step); else render(); return false; }
  planFirst = !state.keyGone && !hasLink() && realPlan(state.settings) && !state.setup;
  const ok = await linkWith(r.token);
  // Had je al een plan, dan is je horloge koppelen de volgende stap: die uitleg staat hier. Anders naar Vandaag.
  if (state.setup && !wiz) { setTab('vandaag'); if (ok) toast(linkMsg.text); startSetup(state.setup.step); } // midden in de wizard: daar ga je verder
  else if (ok && !wiz && !planFirst) { setTab('vandaag'); toast(linkMsg.text); render(); }
  renderWizard();
  return ok;
}

function login() {
  linkMsg = { text: 'Je gaat naar intervals.icu…' }; render();
  startLogin();
}

async function linkWith(token) {
  linkMsg = { text: 'Even controleren bij intervals.icu…' }; render();
  try {
    const who = await new IntervalsApi(token).athlete();
    // Een ander account op dit apparaat: begin schoon, zodat de gegevens van de vorige
    // gebruiker niet in jouw account belanden. Jouw eigen stand komt daarna uit intervals.icu.
    const prevId = state.athleteIcu || null;
    // Koppelde je eerst met een sleutel, dan is dit hetzelfde plan: niets te kiezen.
    const sameOld = state.keyGone && !prevId && state.athleteName && who?.name === state.athleteName;
    const other = (prevId && who?.id && prevId !== who.id) || (!prevId && (hasLink() || state.keyGone) && state.athleteName && who?.name && who.name !== state.athleteName);
    if (other) {
      clearTimeout(pushTimer);
      setState({ ...freshState(), wizardDone: true });
      setViewWeek(null); setOpenDay(null);
    }
    const changedAt = state.updatedAt;
    state.apiToken = token; delete state.keyGone; delete state.settings.athleteId;
    state.athleteName = who?.name || ''; state.athleteIcu = who?.id || null;
    if (other || (prevId !== state.athleteIcu && !sameOld)) { state.cloudSeen = false; state.cloudId = null; }
    // Ingelogd vanuit de demo: het voorbeeld is niet jouw plan.
    if (state.settings.example) dropExample();
    state.demo = false; save();
    linkMsg = { text: `Gelukt! Gekoppeld${state.athleteName ? ` als ${state.athleteName}` : ''}.` };
    log('systeem', 'Gekoppeld met intervals.icu');
    // Inloggen is geen wijziging van je plan: het nieuwste plan wint, ook als dat in je account staat.
    clearTimeout(pushTimer);
    state.updatedAt = changedAt; store();
    setLastAutoSync(0); cache.key = '';
    loadData();
    return true;
  } catch (e) {
    linkMsg = {
      bad: true,
      text: e.status === 401 || e.status === 403
        ? LOGIN_FAIL.token
        : 'intervals.icu is niet bereikbaar. Controleer je internet en probeer het zo nog eens.',
    };
    render();
    return false;
  }
}

// Je horloge, fietscomputer en trainerapp koppel je bij intervals.icu, allemaal op één pagina
// (bekeken op 23 december 2026). Per dienst zijn de vinkjes anders; een eigen link per dienst is er niet.
const CONNECT_URL = 'https://intervals.icu/settings/connections';
const T_ACT = 'Download activiteiten'; const T_WELL = 'Download gezondheid-gegevens'; const T_PLAN = 'Geplande workouts uploaden';
const CONNECT = {
  garmin: { name: 'Garmin', group: 'dev', ticks: [T_ACT, T_WELL, T_PLAN] },
  wahoo: { name: 'Wahoo', group: 'dev', ticks: [T_ACT, T_PLAN] },
  karoo: { name: 'Hammerhead Karoo', group: 'dev', steps: ['Klik bij Hammerhead op Verbinden. Je gaat naar hammerhead.io.', 'Log daar in, zoek Intervals.icu bij je gekoppelde accounts en klik op Connect.'] },
  polar: { name: 'Polar', group: 'dev', ticks: [T_ACT, T_WELL], note: 'Polar kan geen geplande trainingen ontvangen.' },
  suunto: { name: 'Suunto', group: 'dev', ticks: [T_ACT, T_WELL, T_PLAN] },
  coros: { name: 'Coros', group: 'dev', ticks: [T_ACT, T_WELL, T_PLAN] },
  zwift: { name: 'Zwift', group: 'app', ticks: [T_ACT, T_PLAN] },
  mywhoosh: { name: 'MyWhoosh', group: 'app', steps: ['Klik op MyWhoosh en log in met je MyWhoosh-account.', 'Geef toestemming voor je activiteiten en je agenda.'] },
  rouvy: { name: 'ROUVY', group: 'app', steps: ['Klik op ROUVY en log in met je ROUVY-account.', 'Geef toestemming voor je activiteiten en je agenda.'] },
  strava: { name: 'Strava', group: 'rest', note: 'Liever niet: Strava staat niet toe dat intervals.icu je ritten doorgeeft aan andere apps, dus Bergop ziet ze niet goed. Koppel het horloge of de fietscomputer waarmee je opneemt.' },
};
let connPick = null; // gekozen dienst
function connectHelp() {
  const pick = connPick ?? detectedHead() ?? '';
  const c = CONNECT[pick];
  const opts = (g) => Object.entries(CONNECT).filter(([, x]) => x.group === g).map(([k, x]) => h('option', { value: k, selected: k === pick }, x.name));
  const ticks = (c?.ticks || []).filter((x) => x !== T_PLAN || !otherPlan());
  const steps = c?.steps || (ticks.length ? [`Zoek ${c.name} op de pagina.`, ['Zet aan: ', ticks.map((x, i) => [i ? (i === ticks.length - 1 ? ' en ' : ', ') : '', h('b', {}, x)]), '.'], `Log in met je ${c.name}-account en geef toestemming.`] : null);
  const none = hasLink() && !state.demo && data.loadedAt && !data.error && !data.acts.length;
  return h('section', { class: 'conn' },
    h('h3', {}, 'Koppel je horloge en trainerapp'),
    h('p', { class: none ? 'banner' : 'muted small' }, `${none ? 'Er komen nog geen ritten of lopen binnen. ' : ''}Koppelen doe je bij intervals.icu, één keer per apparaat of app. Daarna ${otherPlan() ? 'komen je ritten en lopen vanzelf binnen.' : 'komen je ritten en lopen vanzelf binnen, en gaan je trainingen naar je apparaat.'}`),
    h('label', { class: 'field' }, h('span', {}, 'Wat wil je koppelen?'),
      h('select', { onchange: (e) => { connPick = e.target.value; render(); } },
        h('option', { value: '' }, 'Kies een apparaat of app'),
        h('optgroup', { label: 'Horloge of fietscomputer' }, opts('dev')),
        h('optgroup', { label: 'Trainerapp' }, opts('app')),
        h('optgroup', { label: 'Overig' }, opts('rest')))),
    steps ? h('ol', { class: 'conn-steps' }, h('li', {}, 'Open de pagina met koppelingen en log zo nodig in bij intervals.icu.'), steps.map((x) => h('li', {}, x))) : null,
    c?.note ? h('p', { class: 'small' }, c.note) : null,
    steps ? h('a', { class: 'btn', href: CONNECT_URL, target: '_blank', rel: 'noopener' }, `${c.name} koppelen bij intervals.icu`) : null);
}

function partLink() {
  const linked = hasLink() && !state.demo;
  const msg = linkMsg ? h('p', { class: `link-msg${linkMsg.bad ? ' bad' : ' ok'}`, role: 'status' }, linkMsg.text) : null;

  if (linked) {
    return [
      h('div', { class: 'linked' },
        svgEl('svg', { viewBox: '0 0 24 24', width: 28, height: 28, 'aria-hidden': 'true' },
          svgEl('circle', { cx: 12, cy: 12, r: 11, fill: 'currentColor' }),
          svgEl('path', { d: 'M7 12.5l3.2 3.2L17 9', fill: 'none', stroke: '#fff', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })),
        h('div', {}, h('p', { class: 'strong' }, `Gekoppeld${state.athleteName ? ` als ${state.athleteName}` : ''}`),
          h('p', { class: 'muted small' }, `${data.acts.length ? 'Je activiteiten (ritten en lopen) komen binnen. ' : ''}${otherPlan() || state.settings.autoSync === false ? '' : 'Je trainingen staan in je kalender. '}Je instellingen bewaart de app in je eigen intervals.icu-account, zodat je ze op al je apparaten hebt: daar log je ook in met intervals.icu.`),
          state.gold && !otherPlan() ? h('p', { class: 'small gold-line' }, h('strong', {}, 'Goud staat aan. '), goldStart(state.gold) > today() ? `Vanaf ${dateNice(goldStart(state.gold))} staan er gouden trainingen in je schema.` : 'Er staan gouden trainingen in je schema.', ' De naam van je training gaat mee naar je kalender en MyWhoosh, en kan zo ook op Strava komen.') : null)),
      msg,
      connectHelp(), oldRides(),
      h('p', { class: 'muted small' }, 'Een ander account gebruiken? Log hier uit en ook op intervals.icu, en log daarna opnieuw in.'),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn', onclick: (e) => { e.currentTarget.disabled = true; logout(); } }, 'Uitloggen'),
        data.error ? h('button', { class: 'btn', onclick: login }, 'Opnieuw inloggen') : null,
        h('button', { class: 'btn', onclick: () => { if (!hasGoal()) { useExample(); return; } state.demo = true; save(); loadData(); } }, 'Bekijk de demo')),
    ];
  }

  // Eén knop. Een account maak je op de inlogpagina van intervals.icu, dus dat hoeft hier niet apart.
  return [
    state.keyGone ? h('p', { class: 'banner' }, KEY_GONE) : null,
    h('div', { class: 'login-one' },
      h('button', { class: 'btn primary big', onclick: login }, 'Inloggen met intervals.icu'),
      h('p', { class: 'muted small' }, 'Nog geen account? Op de inlogpagina maak je er gratis een. Na het inloggen laat de app zien hoe je je Garmin, Wahoo of trainerapp koppelt.'),
      h('p', { class: 'muted small' }, 'Je geeft de app toegang tot je activiteiten, herstel en kalender. Intrekken kan altijd, op intervals.icu bij Settings.'),
      gateUrl() ? h('p', { class: 'muted small' }, 'De maker van Bergop ziet je naam en accountnummer van intervals.icu, en wanneer je de app voor het eerst en het laatst gebruikte. ', h('a', { href: 'privacy.html' }, 'Meer over privacy')) : null),
    msg,
    state.demo ? null : h('div', { class: 'row wrap' },
      h('button', { class: 'btn', onclick: () => { if (!hasGoal()) { useExample(); toast('Demo staat aan, met een voorbeelddoel'); return; } state.demo = true; save(); loadData(); toast('Demo staat aan'); } }, 'Eerst de demo')),
  ];
}

// Wie maakt je trainingen: Bergop, of een app die je al hebt. Met erbij wat er dan wel en niet kan.
const OTHER_APPS = ['JOIN', 'TrainingPeaks', 'TrainerRoad'];
let otherName = false; // 'Andere app' gekozen, nog zonder naam
function partPlanner() {
  const s = state.settings;
  const other = otherPlan();
  const own = otherName || (!!s.otherApp && !OTHER_APPS.includes(s.otherApp));
  const app = planApp();
  const opt = (v, title, text) => h('button', {
    type: 'button', class: `who${(v === 'other') === other ? ' on' : ''}`, role: 'radio', 'aria-checked': (v === 'other') === other ? 'true' : 'false',
    onclick: () => { if (s.planBy !== v) { s.planBy = v; setViewWeek(null); setOpenDay(null); setLastAutoSync(0); settingsChanged(); } },
  }, h('b', { class: 'who-t' }, title), h('span', { class: 'who-s' }, text));
  const names = OTHER_APPS.flatMap((n, i) => [i === 0 ? '' : i === OTHER_APPS.length - 1 ? ' of ' : ', ', h('b', { class: 'app-n' }, n)]);
  const chip2 = (name, on, pick) => h('button', { type: 'button', class: `app-c${on ? ' on' : ''}`, role: 'radio', 'aria-checked': on ? 'true' : 'false', onclick: pick }, name);
  const list = (title, cls, items) => h('div', { class: `can ${cls}` }, h('h3', {}, title), h('ul', {}, items.map((x) => h('li', {}, x))));
  return [
    h('div', { class: 'whos', role: 'radiogroup', 'aria-label': 'Wie maakt je trainingen?' },
      opt('bergop', 'Bergop maakt mijn plan', 'Een schema tot je doel, in je kalender, aangepast op hoe het met je gaat.'),
      opt('other', 'Ik gebruik een andere app', ['Zoals ', names, '. Bergop laat dan zien hoe je ervoor staat. Daarvoor koppel je intervals.icu, gratis.'])),
    other ? h('div', { class: 'field' }, h('span', { id: 'app-q' }, 'Welke app?'),
      h('div', { class: 'app-cs', role: 'radiogroup', 'aria-labelledby': 'app-q' },
        OTHER_APPS.map((n) => chip2(n, !own && s.otherApp === n, () => { otherName = false; s.otherApp = n; settingsChanged(); })),
        chip2('Andere app', own, () => { if (!own) { otherName = true; s.otherApp = ''; settingsChanged(); } }))) : null,
    other && own ? sField('Naam van de app', h('input', { type: 'text', maxlength: 24, value: s.otherApp || '', onchange: (e) => { s.otherApp = e.target.value.trim(); otherName = !s.otherApp; settingsChanged(); } })) : null,
    other ? h('div', { class: 'cans' },
      list('Dit zie je in Bergop', 'yes', [
        'De berg naar je doel, met de dagen die je nog hebt',
        'Je ritten en lopen, je conditie en je herstel',
        'Een seintje als je beter rustig aan kunt doen',
      ]),
      list('Dit kan dan niet', 'no', [
        `Zien of aanpassen wat ${app} voor je plant`,
        'Trainingen naar je kalender, trainerapp of widget sturen',
      ])) : null,
    other ? h('p', { class: 'hint' }, 'Je ritten en lopen komen binnen via intervals.icu. ', h('a', { href: CONNECT_URL, target: '_blank', rel: 'noopener' }, 'Koppel daar je Garmin, Wahoo of andere apparaat'), '.') : null,
    other && !state.setup ? h('p', { class: 'hint' }, 'Zette Bergop al trainingen in je kalender, dan gaan die er vanaf vandaag uit. Kies je later weer voor Bergop, dan komen ze terug.') : null,
  ];
}

function partInjury() {
  const s = state.settings;
  const injS = { on: false, kind: 'rug', name: '', ...(s.injury || {}), ...(demoRug() ? { on: true, kind: 'rug' } : {}) };
  const setInj = (patch) => { s.injury = { ...injS, ...patch }; s.injuryAsked = true; settingsChanged(); };
  const on = injS.on !== false;
  return [
    h('div', { class: 'field' }, h('span', { id: 'inj-q' }, 'Heb je een blessure waar de coach rekening mee moet houden?'),
      h('div', { class: 'seg3 seg2', role: 'radiogroup', 'aria-labelledby': 'inj-q' }, [[true, 'Ja'], [false, 'Nee']].map(([v, l]) => h('button', {
        class: `segb${on === v ? ' on' : ''}`, role: 'radio', 'aria-checked': on === v ? 'true' : 'false',
        onclick: () => { if (on !== v || !s.injuryAsked) setInj({ on: v, ...(v && !(s.injuryAsked && s.injury?.kind) && !demoRug() ? { kind: '' } : {}) }); },
      }, h('span', { class: 'segl' }, l)))),
      h('small', { class: 'muted' }, on
        ? otherPlan() ? `Op Vandaag geef je aan hoe het gaat. Bergop zegt wanneer je beter rustig aan doet. Je training in ${planApp()} pas je zelf aan.`
        : 'Op Vandaag geef je aan hoe het gaat, en de coach past je training daarop aan.'
        : 'Geen blessure: de coach let op hoe fris je bent en hoe je sliep.')),
    on ? sField('Welke blessure', h('select', { class: 'inj-pick', onchange: (e) => setInj({ kind: e.target.value }) },
      injS.kind ? null : h('option', { value: '', selected: true, disabled: true }, 'Kies je blessure'), injuryKinds(s).map((k) => h('option', { value: k, selected: injS.kind === k }, k === 'anders' ? 'Iets anders' : cap(k))))) : null,
    on && injS.kind === 'anders' ? sField('Hoe noem je het?', h('input', { type: 'text', value: injS.name || '', placeholder: 'Bijvoorbeeld hamstring', onchange: (e) => setInj({ name: e.target.value }) })) : null,
    on ? h('p', { class: 'hint' }, 'Bergop is geen arts of fysiotherapeut. Bij pijn die blijft of erger wordt: laat het nakijken.') : null,
  ];
}

// Kies een bekende tocht in twee stappen: eerst de tocht, dan de afstand. Heeft een tocht
// maar één route, dan is hij meteen gekozen. Vult naam, datum, afstand, hoogtemeters en de
// top in; daarna blijft alles met de hand aan te passen.
const routeText = (r) => [r.label ? `${r.label}, ${kmText(r.km)} km` : `${kmText(r.km)} km`, r.hm ? `${r.hm.toLocaleString('nl-NL')} hm` : ''].filter(Boolean).join(', ');
const evDate = (ev) => `${dateNice(ev.date)}${ev.confirmed ? '' : ', datum nog niet zeker'}`;
const pickOpen = { goal: -1, mid: -1 }; // welke tocht staat open om een afstand te kiezen

// show(x): false = niet tonen, een tekst = tonen met die opmerking erachter.
// cur: de tocht die al gekozen is; die blijft in de lijst staan, met zijn afstand.
function eventPicker(slot, onPick, show = () => true, cur = null, sport = 'Ride') {
  if (!EVENTS.some((x) => show(x))) return h('p', { class: `hint pick-${slot}` }, sport === 'Run' ? 'Er staat nog geen andere loop in de lijst.' : 'Er staat geen andere tocht in de lijst.');
  const i = pickOpen[slot] >= 0 ? pickOpen[slot] : EVENTS.findIndex((x) => x.name === cur?.name);
  const ev = EVENTS[i];
  const choose = (e2, r) => { pickOpen[slot] = -1; onPick(e2, r); };
  // Een iPhone kan de keuzelijst open laten staan als het veld tijdens het kiezen vervangen wordt.
  // Daar dus eerst het veld loslaten, dan pas opnieuw tekenen.
  const settle = (e, fn) => { if (!touch()) return fn(); e.target.blur(); setTimeout(fn, 80); };
  const now = ev && ev.name === cur?.name ? ev.routes.findIndex((r) => r.km === Number(cur.km)) : -1;
  // Gekozen: de lijsten gaan dicht en je ziet alleen je tocht. pickOpen -2 = je tikte op Wijzig.
  if (now >= 0 && (pickOpen[slot] ?? -1) === -1) {
    return h('div', { class: `pick-done pick-${slot}` },
      h('p', {}, h('b', {}, ev.name), h('span', { class: 'muted small' }, `${evDate(ev)}, ${routeText(ev.routes[now])}`)),
      h('button', { type: 'button', class: 'btn', 'aria-label': `Andere ${runGoal() ? 'loop' : 'tocht'} of afstand`, onclick: () => { pickOpen[slot] = -2; render(); } }, runGoal() ? 'Andere loop' : 'Andere tocht'));
  }
  const tocht = h('select', {
    'aria-label': sport === 'Run' ? 'Loop' : 'Tocht',
    onchange: (e) => settle(e, () => {
      const n = e.target.value === '' ? -1 : Number(e.target.value);
      const chosen = EVENTS[n];
      if (!chosen) { pickOpen[slot] = -1; render(); return; }
      if (chosen.routes.length === 1) return choose(chosen, chosen.routes[0]);
      pickOpen[slot] = n; render();
      if (!touch()) requestAnimationFrame(() => document.querySelector(`.pick-${slot} .pick-route`)?.focus());
    }),
  },
  h('option', { value: '' }, sport === 'Run' ? 'Kies een loop uit de lijst' : 'Kies een tocht uit de lijst'),
  EVENTS.map((x, n) => { const v = show(x); return v ? h('option', { value: String(n), selected: n === i }, `${x.name}, ${dateNice(x.date)}${typeof v === 'string' ? `, ${v}` : ''}`) : null; }));
  const afstand = ev && (now < 0 || ev.routes.length > 1) ? h('select', {
    class: 'pick-route', 'aria-label': `Afstand bij ${ev.name}`,
  },
  h('option', { value: '' }, 'Kies de afstand'),
  ev.routes.map((r, n) => h('option', { value: String(n), selected: n === now }, routeText(r)))) : null;
  if (afstand) careful(afstand, 'Kies deze afstand', (v) => settle({ target: afstand }, () => { const r = ev.routes[Number(v)]; if (r) choose(ev, r); }));
  return h('div', { class: `pick pick-${slot}` }, tocht, afstand);
}

// Schakelaar Fietsen / Hardlopen: filtert de lijst met tochten.
const sportSeg = (label, cur, onPick) => h('div', { class: 'field' }, h('span', {}, label),
  h('div', { class: 'seg3 seg2', role: 'radiogroup', 'aria-label': label }, [['Ride', 'Fietsen'], ['Run', 'Hardlopen']].map(([v, l]) => h('button', {
    type: 'button', class: `segb${cur === v ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === v ? 'true' : 'false',
    onclick: () => { if (cur !== v) onPick(v); },
  }, h('span', { class: 'segl' }, l)))));
// Korte uitleg bij de keuze voor je einddoel.
const SPORT_WHY = {
  Ride: 'Fietsen gaat voor: lange ritten en intervallen naar je tocht toe. Lopen kan erbij.',
  Run: 'Lopen gaat voor: een lange duurloop, een pittige loop en rustige lopen. Of je ook fietst, kies je bij je uren.',
};
const listSport = { goal: null, mid: null }; // gekozen filter; null = de sport van je einddoel

const GOAL_KEYS = ['eventName', 'eventShort', 'eventDate', 'eventKm', 'eventHm', 'summitName', 'summitAlt', 'goalMin'];
// Je doeltijd als "2:00 op 21,1 km".
const raceTime = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
const raceWords = () => { const s = state.settings; return racePace(s) ? `${s.goalMin < 60 ? `${s.goalMin} min` : raceTime(s.goalMin)} op ${kmText(s.eventKm)} km` : ''; };
// Hoe snel wil je lopen? Alleen bij een loopdoel, en leeg mag. Je schema wordt er niet zwaarder van.
function goalTimeField() {
  const s = state.settings; const min = Number(s.goalMin) || 0; const p = racePace(s);
  const inp = (label, value, max, set) => h('label', { class: 'gt' }, h('input', { type: 'number', inputmode: 'numeric', min: 0, max, value, placeholder: '0', 'aria-label': `Doeltijd, ${label}`, onchange: (e) => { set(Math.max(0, Math.min(max, Math.round(Number(e.target.value) || 0)))); settingsChanged(); } }), h('span', { 'aria-hidden': 'true' }, label));
  return h('div', { class: 'field goal-time' }, h('span', {}, 'Je doeltijd'),
    h('div', { class: 'gt-row' }, inp('uur', min ? Math.floor(min / 60) : '', 12, (v) => { s.goalMin = v * 60 + (min % 60) || null; }), inp('min', min ? min % 60 : '', 719, (v) => { s.goalMin = Math.floor(min / 60) * 60 + v || null; }) /* 90 minuten wordt vanzelf 1 uur en 30 minuten */),
    h('small', { class: 'muted' }, p ? ['Dat is ', h('b', {}, `${paceText(p)} per km`), '. Je ziet het bij je trainingen op wedstrijdtempo.'] : min ? `Klopt je tijd? Voor ${kmText(s.eventKm)} km past hij niet.` : 'Leeg mag. Vul je hem in, dan staat je tempo per km bij je trainingen op wedstrijdtempo.'));
}
const goalOf = (s) => Object.fromEntries(['eventSport', ...GOAL_KEYS].map((k) => [k, s[k]]));
const clearGoal = (s) => { for (const k of GOAL_KEYS) s[k] = ''; };
// In de wizard hoort bij elke sport een eigen doel: wissel je, dan begint de andere sport leeg.
// Wissel je terug, dan staat je eerdere keuze er weer.
function wizardSport(v) {
  const s = state.settings;
  const cur = s.eventSport || 'Ride';
  if (v === cur) return;
  wiz.goals = { ...wiz.goals, [cur]: goalOf(s) };
  clearGoal(s);
  Object.assign(s, wiz.goals[v] || {}, { eventSport: v });
  if (s.example) { s.mids = []; delete s.example; }
  listSport.goal = null; listSport.mid = null; pickOpen.goal = -1;
  settingsChanged();
}

// Een tocht of loop uit de lijst staat in de wizard vast: naam, datum en afstand zijn dan grijs.
// Bij Instellen kun je ze daarna wel aanpassen.
const fixedEvent = (name, date, km) => (wiz ? EVENTS.find((e) => e.name === name && e.date === date && e.routes.some((r) => r.km === Number(km))) : null);

// Je schema als berg, dezelfde als op de voorpagina. Verandert mee met je tocht, afstand en startdatum.
let peakWas = null; // hoe hoog de berg stond, zodat hij van daar naar zijn nieuwe hoogte beweegt
function goalPeak({ finale = false, live = false } = {}) {
  const s = state.settings;
  if (otherPlan() || !hasGoal() || !s.planStart || s.eventDate <= s.planStart || !weeks().length) return null;
  const mins = weeks().map((w) => ({ ...w, min: weekMin(w) }));
  // Meer uren, hogere berg. Zonder oordeel: ook met weinig uren is het een klim.
  const rise = live ? 0.3 + 0.7 * Math.min(1, Math.max(...mins.map((w) => w.min)) / 600) : 1;
  const mt = drawMountain({ t: today(), plan: mins, s, midShort, rise, trim: live });
  if (live) {
    const el = h('div', { class: `wiz-peak live${s.daysOpen ? ' faint' : ''}` }, mt.svg, h('p', { class: 'hint' }, s.daysOpen ? 'Tik je dagen aan, dan zie je hier je eigen berg.' : 'Meer uren, hogere berg.'));
    const key = `${rise.toFixed(3)} ${s.daysOpen}`; if (peakWas && peakWas.key !== key) { el.style.setProperty('--from', (peakWas.rise / rise).toFixed(3)); el.classList.add('move'); } peakWas = { key, rise };
    return el;
  }
  if (finale) return h('div', { class: `wiz-peak${wiz?.drawn ? '' : ' go'}` }, mt.svg);
  return h('div', { class: 'wiz-peak' }, mt.svg, mt.hours ? h('p', { class: 'hint' }, `De cijfers zijn je trainingsuren per week${noGym(s) ? '' : ', met kracht erbij'}.${state.setup && s.daysOpen ? ' Dit is een voorbeeld, je eigen dagen kies je straks.' : ''}`) : null);
}

function partGoal() {
  const s = state.settings;
  const fixed = fixedEvent(s.eventName, s.eventDate, s.eventKm);
  const lock = fixed ? { disabled: true } : {};
  const noHm = fixed && fixed.routes.find((r) => r.km === Number(s.eventKm)).hm == null; // niet gepubliceerd: zelf invullen
  const goalSport = s.eventSport || 'Ride';
  const shown = listSport.goal || goalSport;
  const setSport = (v) => { s.eventSport = v; if (v === 'Run' && !(Number(s.eventKm) <= 60)) s.eventKm = 42.2; };
  const picked = EVENTS.find((ev) => ev.name === s.eventName);
  const run = runGoal();
  return [
    // Bij een tocht uit de lijst verandert de schakelaar alleen de lijst, tot je iets anders kiest.
    sportSeg('Waar train je voor?', shown, (v) => {
      if (wiz) { wizardSport(v); return; }
      if (picked) { listSport.goal = v; pickOpen.goal = v === goalSport ? -1 : -2; render(); return; }
      setSport(v); settingsChanged();
    }),
    otherPlan() ? null : h('p', { class: 'hint sport-why' }, SPORT_WHY[shown]),
    picked && shown !== goalSport ? h('div', {}, h('p', { class: 'hint' }, `Je doel blijft ${s.eventName}, tot je hieronder iets anders kiest.`),
      h('button', { type: 'button', class: 'linkbtn', onclick: () => {
        Object.assign(s, { eventName: '', eventShort: '', eventHm: '', summitName: '', summitAlt: null });
        setSport(shown); listSport.goal = null; pickOpen.goal = -1; settingsChanged();
      } }, `Eigen ${shown === 'Run' ? 'loop' : 'tocht'} invullen`)) : null,
    wiz?.own && !fixed ? h('button', { type: 'button', class: 'linkbtn', onclick: () => { wiz.own = false; pickOpen.goal = -2; if (wiz.prev) { Object.assign(s, wiz.prev); wiz.prev = null; settingsChanged(); } else render(); } }, `Toch een ${run ? 'loop' : 'tocht'} uit de lijst`) : sField(`${picked && shown === goalSport && pickOpen.goal === -1 ? 'Je' : 'Kies een'} ${shown === 'Run' ? 'loop' : 'tocht'}`, eventPicker('goal', (ev, r) => {
      listSport.goal = null; listSport.mid = null;
      Object.assign(s, {
        eventName: ev.name, eventShort: ev.short, eventSport: ev.sport || 'Ride', eventDate: ev.date, eventKm: r.km, eventHm: r.hm ?? '',
        summitName: r.summit?.name ?? ev.summit?.name ?? '', summitAlt: r.summit?.alt ?? ev.summit?.alt ?? null, ...(Number(s.eventKm) === Number(r.km) ? {} : { goalMin: null }), // een andere afstand vraagt een andere tijd
      });
      if (s.example) { s.mids = []; delete s.example; } // het voorbeeld gaat weg, ook zijn tussendoel
      settingsChanged();
      if (r.hm == null && ev.sport !== 'Run') toast('De organisatie noemt geen hoogtemeters. Vul ze zelf in.');
    }, (x) => (x.sport || 'Ride') === shown && x.date > today(), shown === goalSport ? { name: s.eventName, km: s.eventKm } : null, shown), picked && shown === goalSport && !picked.confirmed ? `De datum voor ${picked.date.slice(0, 4)} is nog niet bevestigd door de organisatie. Controleer hem later.` : null),

    run && hasGoal() && shown === goalSport && !otherPlan() ? goalTimeField() : null,
    // In de wizard: een tocht uit de lijst is klaar, dus geen grijze velden. Zelf invullen kan met één tik.
    wiz && (fixed || (!hasGoal() && !wiz.own)) ? h('button', { type: 'button', class: 'linkbtn', onclick: () => { wiz.own = true; if (fixed) { wiz.prev = goalOf(s); clearGoal(s); } pickOpen.goal = -1; settingsChanged(); } }, `Staat ${run ? 'je loop' : 'je tocht'} er niet bij? Vul hem zelf in`) : null,
    wiz && noHm && !run ? sField('Hoogtemeters', sInp('eventHm', 'number', { inputmode: 'numeric' }), 'Niet bekendgemaakt. Weet je ze, vul ze dan in. Leeg mag.') : null,
    ...(wiz && (fixed || (!hasGoal() && !wiz.own)) ? [] : [picked && !wiz].map((shut) => { const parts = [
    sField('Naam', sInp('eventName', 'text', lock)),
    sField(run ? 'Datum van de loop' : 'Datum van de tocht', sInp('eventDate', 'date', lock), fixed ? null : 'Weet je hem nog niet precies? Vul een schatting in, aanpassen kan altijd.'),
    run ? sField('Afstand in km', sInp('eventKm', 'number', { inputmode: 'decimal', step: 'any', ...lock })) : h('div', { class: 'two' },
      sField('Afstand in km', sInp('eventKm', 'number', { inputmode: 'numeric', ...lock })),
      sField('Hoogtemeters', sInp('eventHm', 'number', { inputmode: 'numeric', ...(noHm ? {} : lock) }), noHm ? 'Niet bekendgemaakt. Weet je ze, vul ze dan in.' : null)),
    h('details', { class: 'more' }, h('summary', {}, run ? 'Korte naam' : 'Korte naam en de top'),
      sField('Korte naam', sInp('eventShort', 'text', lock), 'Voor op je berg. Leeg mag.'), run ? null : h('div', { class: 'two' },
      sField('De top', sInp('summitName', 'text', lock), fixed ? null : 'Waar je naartoe rijdt. Leeg mag.'),
      sField('Hoogte van de top in m', sInp('summitAlt', 'number', { inputmode: 'numeric', ...lock }))))];
    return shut ? h('details', { class: 'more' }, h('summary', {}, `Naam, datum en afstand aanpassen`), parts) : parts; })),
    otherPlan() || wiz ? null : run ? h('p', { class: 'hint' }, !wiz && s.planStart < today() ? 'Lopen komt eerst. Je lange duurloop wordt langzaam langer.' : `Lopen komt eerst. Het schema begint met een lange duurloop van ${fmtHours(longRunMin({ idx: 0, total: 20, phase: 'opbouw' }, s))}. Lukt dat nu nog niet achter elkaar, wissel dan lopen en wandelen af.`)
    : null,
    otherPlan() || (wiz && !hasGoal()) ? null : sField('Start van het plan', sInp('planStart', 'date'), null, 'planStart'),
    otherPlan() || (wiz && !hasGoal()) ? null : planSummary(),
    !wiz && !otherPlan() && wideSet() && shown === goalSport ? ((list) => (list.length ? h('div', { class: 'set-course' }, h('h3', {}, 'Zo ziet je tocht eruit'), h('button', { type: 'button', class: 'btn course-btn', onclick: () => openCourse(list[0]) }, courseChart(list[0].course, true), h('span', {}, 'Bekijk je tochtkaart', chevron('M9 5l7 7-7 7')))) : null))(dayGoals(today()).filter((g) => g.date === s.eventDate)) : null,
    wiz && shown === goalSport && !wideWiz() ? goalPeak() : null, // eerst wat je kiest, dan hoe dat eruitziet
  ];
}

// Begin je later dan het beste is, dan hoor je dat één keer, zonder oordeel. Ben je op tijd, dan staat hier niets.
let startSaid = ''; // welke datum je al las, dan komt hij in de laatste stap niet nog eens
function startNote(measured = false) {
  const s = state.settings; if (state.demo || s.example || otherPlan() || !hasGoal() || tooSoon() || !s.planStart || s.planStart < weekStart(today())) return null;
  const b = bestStart(s); if (!b?.late || (measured && (!b.data || b.date === startSaid))) return null;
  const ws = season(s); if (!ws.some((w) => w.phase === 'opbouw') || (isRunGoal(s) && Number(s.eventKm) > 30 && ws[0].total < 14)) return null; // dan staat er al dat het kort is
  if (!measured) startSaid = b.date;
  const day = new Date(`${b.date}T12:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
  return h('p', { class: 'hint start-note' }, `Je plan is gemaakt voor de weken die je hebt. ${b.data ? `Met wat je nu al ${runGoal() ? 'loopt' : 'rijdt'}, ${b.date > today() ? 'is' : 'was'} rond ${day} een goed moment om te beginnen.` : `Ideaal ${b.date > today() ? 'is' : 'was'} een start rond ${day}.`}`);
}
// Wat het schema met deze start en dit doel wordt: hoeveel weken per fase, of een waarschuwing.
function planSummary() {
  const s = state.settings;
  if (!s.planStart || !s.eventDate) return null;
  const thisWeek = weekStart(today());
  const nm = nextMonday(today());
  const later = !state.demo && s.planStart < thisWeek && nm < s.eventDate
    ? h('button', { type: 'button', class: 'linkbtn', onclick: () => askSheet('Opnieuw beginnen?', `Week 1 begint dan op ${dateFull(nm)}. De weken die al voorbij zijn, vallen uit je plan. Je begon op ${dateFull(s.planStart)}; die datum kun je hier later weer invullen.`, 'Begin opnieuw', () => { s.planStart = nm; settingsChanged(); toast('Je plan begint opnieuw'); }) }, `Begin opnieuw op ${dateFull(nm)}`) : null;
  if (s.eventDate <= s.planStart) {
    return h('div', { class: 'plan-sum bad' }, h('p', {}, s.eventDate < today() ? 'Deze datum is al geweest. Kies een datum die nog komt.' : 'Je doel valt vóór de start van je plan. Zet de start eerder, of kies een later doel.'), later);
  }
  const ws = season(s);
  const count = {};
  for (const w of ws) count[w.phase] = (count[w.phase] || 0) + 1;
  const note = !count.specifiek ? ' Erg kort: alleen nog de afbouw en de dag zelf.'
    : !count.opbouw ? ' Kort: je begint meteen met de specifieke weken, zonder basis en opbouw.'
      : '';
  const runNote = isRunGoal(s) && Number(s.eventKm) > 30 && ws[0].total < 14
    ? ' Kort voor een marathon: de lange duurlopen worden niet lang genoeg als je nu nog weinig loopt. Kies anders de halve.' : '';
  const ago = Math.floor(daysBetween(weekStart(s.planStart), thisWeek) / 7);
  const past = ago > 0 && !state.demo ? ` Je plan loopt al ${ago} ${ago === 1 ? 'week' : 'weken'}.` : '';
  return h('div', { class: 'plan-sum' },
    h('p', {}, h('b', {}, ((n) => `${n} ${n === 1 ? 'week' : 'weken'}`)(ws.length - (ws.length > 1 && dow(s.eventDate) === 0 ? 1 : 0))), `, van ${dateFull(weekStart(s.planStart))} tot ${dateFull(planEnd(ws))}.${note}${runNote}${past}`),
    startNote(), later);
}

function partBody() {
  const wtLine = () => h('span', { class: 'wt-check' }, wtCheckText());
  // Komt de waarde uit intervals.icu, dan staat hij hier grijs: aanpassen doe je daar.
  const icuFtp = ftpFromAthlete(data.athlete);
  const wt = weightNow();
  const icuWt = wt && !wt.own && !wt.old ? wt : null;
  const fromIcu = (v, unit) => h('input', { type: 'text', value: `${num(v, unit === 'kg' ? 1 : 0)} ${unit}`, disabled: true, class: 'from-icu' });
  return [
    h('div', { class: 'two' },
      icuFtp ? sField('FTP in watt', fromIcu(icuFtp, 'W'), state.demo ? 'Uit de demo.' : 'Uit intervals.icu. Pas hem daar aan.', 'ftp')
        : sField('FTP in watt', sInp('ftp', 'number', { inputmode: 'numeric', placeholder: 'Bijv. 220' }), 'Weet je hem niet, laat hem dan leeg.', 'ftp'),
      icuWt ? sField('Gewicht in kg', fromIcu(icuWt.value, 'kg'), state.demo ? 'Uit de demo.' : ['Uit intervals.icu, ', dateNice(icuWt.date), '. ', wtLine()])
        : sField('Gewicht in kg', sInp('weight', 'number', { inputmode: 'decimal', placeholder: wt?.old ? num(wt.value, 1) : 'Bijvoorbeeld 80', ...(wt?.old ? { value: '' } : {}) }),
          wt?.old ? `De app gebruikt nu ${num(wt.value, 1)} kg van ${dateNice(wt.date)}, uit intervals.icu. Weeg je opnieuw of vul hier je gewicht van nu in.` : [wt?.own && wt.date ? `Zelf ingevuld op ${dateNice(wt.date)}. ` : 'Ongeveer is goed genoeg. ', 'Een latere meting in intervals.icu gaat voor. ', wtLine()])),
    // Drempelhartslag: alleen uit intervals.icu. Daarmee rekent de app de hartslag van buitenritten en de back-up.
    lthr() ? h('div', { class: 'two' }, sField('Drempelhartslag', fromIcu(lthr(), 'slagen'), state.demo ? 'Uit de demo.' : 'Uit intervals.icu. Hiermee rekent de app je hartslag.'))
      : data.athlete && !state.demo ? h('p', { class: 'hint' }, 'Je drempelhartslag staat niet in intervals.icu. Zet hem daar bij Settings, onder fietsen, dan kloppen de hartslagen in je trainingen.') : null,
  ];
}

let midOpen = null; // het tussendoel dat openstaat om aan te passen
function partMids() {
  const s = state.settings;
  if (!Array.isArray(s.mids)) s.mids = [];
  const midField = (g, key, label, type = 'text', hint) => sField(label, h('input', {
    type, value: String(g[key] ?? ''), ...(fixedEvent(g.name, g.date, g.km) ? { disabled: true } : {}), ...(key === 'name' ? { placeholder: g.sport === 'Run' ? 'Bijvoorbeeld Singelloop Utrecht' : 'Bijvoorbeeld Limburgs Mooiste' } : {}), ...(key === 'hm' ? { min: 0, max: 12000, step: 'any', inputmode: 'numeric' } : type === 'number' ? { min: 5, max: 400, step: 'any', inputmode: 'decimal' } : {}),
    onchange: (e) => { g[key] = type === 'number' ? Number(e.target.value) : e.target.value; if (key === 'name' && g.name.trim()) delete g.draft; settingsChanged(); },
  }), hint);
  const goalSport = s.eventSport || 'Ride';
  const shown = listSport.mid || goalSport;
  // Wat je moet weten over de dag of de sport van dit tussendoel.
  const midHint = (g) => {
    const run = g.sport === 'Run'; const out = [];
    const gap = g.date && s.eventDate ? daysBetween(s.eventDate, g.date) : null;
    const place = midPlace(s, g.date); const n = Math.abs(gap); const dagen = `${n} ${n === 1 ? 'dag' : 'dagen'}`;
    if (place === 'niet') return gap > 6 ? 'Dit is meer dan 8 weken na je einddoel, dus hij telt niet mee. Maak er na je einddoel een nieuw doel van.' : 'Dit is in dezelfde week als je einddoel, dus hij telt niet mee in het plan.';
    if (run && midSoon(Number(g.km), g.date)) out.push('Dit is te vroeg voor jou: je begint net met lopen en je kans op een blessure is dan groot. Kies liever een kortere afstand, of een loop later in het jaar.');
    if (place === 'na') out.push(`Dit is ${dagen} na je einddoel. Je plan loopt door tot die dag: de week na je einddoel is herstel, met alleen korte, rustige trainingen.${run && goalSport === 'Ride' ? ' Vooraf komen er twee rustige loopjes per week in, van hooguit een uur. Je zware fietstrainingen blijven staan.' : ''}${n < 14 ? ' Je bent dan nog niet hersteld: neem een korte afstand en rijd of loop hem rustig.' : ''}`);
    else if (gap != null && gap > -14) out.push(`Dit is ${dagen} voor je einddoel. Doe hem rustig aan, anders sta je vermoeid aan de start.`);
    else if (run && goalSport === 'Ride') out.push(`In de weken ervoor komt er een langere loop in je week, en een rustige loop als je dagen dat toelaten.${crossTop(g)} Je houdt dan één zware fietstraining over.`);
    else if (!run && goalSport === 'Run') out.push('In de 6 weken ervoor wordt één rustige rit per week langer, als je tijd dat toelaat. Lopen blijft voorgaan.');
    if (g.date && Number(g.km) > 0 && place !== 'na' && !(gap > -14)) out.push(Number(g.km) <= (run ? 15 : 100) ? (dow(g.date) >= 4 ? `${run ? 'De loop' : 'De tocht'} komt dat weekend in de plaats van je lange ${goalSport === 'Run' ? 'duurloop' : 'rit'}.` : 'De rest van die week traint je gewoon door.') : 'Die week is licht, zodat je fris start.');
    if (!plusWeeks().length && !s.noExtra && !s.longFit && !(run && goalSport === 'Ride') && season({ ...s, mids: s.mids.filter((x) => x !== g) }).some((w) => w.plus)) out.push('De extra minuten in je laatste maanden vervallen, want deze dag telt als lange training.');
    if (run && goalSport === 'Ride' && g.km > 30) out.push('Voor een hele marathon loop je zo te weinig: de langste loop is hooguit 2 uur. Kies de marathon liever als einddoel.');
    return out.join(' ') || null;
  };
  const byDate = (a, b) => ((a.date || '9') < (b.date || '9') ? -1 : 1);
  const sorted = [...s.mids].sort(byDate);
  // Je tussendoelen als haltes op weg naar je einddoel: datum links, kilometers rechts.
  const main = hasGoal() ? { name: mainGoal().short, date: s.eventDate, km: mainGoal().km, sport: s.eventSport } : null;
  const route = [...sorted, main].filter(Boolean).sort(byDate);
  const when = (d) => {
    const n = daysBetween(today(), d);
    return n < 0 ? 'geweest' : n === 0 ? 'vandaag' : n < 14 ? `over ${n} ${n === 1 ? 'dag' : 'dagen'}` : `over ${Math.round(n / 7)} weken`;
  };
  const stop = (g, ...more) => {
    const [day, month] = g.date ? dateNice(g.date).split(' ') : ['?', ''];
    const head = [
      h('span', { class: 'mid-date' }, h('b', {}, day), h('small', {}, month.slice(0, 3))),
      h('span', { class: 'mid-main' },
        h('span', { class: 'mid-name' }, g.name || 'Naam invullen'),
        h('span', { class: 'mid-meta' }, [g === main ? 'Einddoel' : g.sport === 'Run' ? 'Hardlopen' : 'Fietsen', g.date ? when(g.date) : null, g.draft ? 'telt mee zodra je een naam invult' : null].filter(Boolean).join(', '))),
      g.km ? h('span', { class: 'mid-km' }, h('b', {}, kmText(g.km)), h('small', {}, 'km')) : null];
    const open = midOpen === g;
    return h('li', { class: `mid-item${g === main ? ' main' : ''}${open ? ' open' : ''}` },
      g === main ? h('div', { class: 'mid-top' }, head)
        : h('button', { class: 'mid-top', 'aria-expanded': String(open), onclick: () => { midOpen = open ? null : g; render(); } }, head, chevron('M6 9l6 6 6-6')),
      ...more);
  };
  return [
    sorted.length ? null : h('p', { class: 'hint' }, 'Nog geen tussendoel. Kies er hieronder een, of voeg er zelf een toe.'),
    route.length > 1 || sorted.length ? h('ol', { class: 'mids' }, route.map((g) => (g === main ? stop(g) : stop(g,
      midHint(g) && !otherPlan() ? h('p', { class: `hint${g.sport === 'Run' && midSoon(Number(g.km), g.date) ? ' warn-t' : ''}` }, midHint(g)) : null,
      midOpen === g ? h('div', { class: 'mid-edit' },
      midField(g, 'name', 'Naam'),
      h('div', { class: 'two' },
        midField(g, 'date', 'Datum', 'date'),
        midField(g, 'km', 'Afstand in km', 'number', !g.km ? '' : g.sport === 'Run' ? '' : `ongeveer ${fmtHours(Math.round(((g.km / 25) * 60) / 15) * 15)}`)),
      goalSport === 'Ride' && g.sport !== 'Run' && !otherPlan() && !(fixedEvent(g.name, g.date, g.km) && knownHm(g.name, g.km)) ? midField(g, 'hm', 'Hoogtemeters', 'number', 'Dan lijkt je zware training in de 6 weken ervoor op deze tocht. Leeg mag.') : null,
      h('button', { class: 'linkbtn mid-del', onclick: () => {
        askSheet(`${g.name || 'Dit tussendoel'} weghalen?`, 'Je schema past zich meteen aan.', 'Weghalen', () => { s.mids = s.mids.filter((x) => x !== g); settingsChanged(); }, 'Niets veranderen', true);
      } }, 'Weghalen')) : null)))) : null,
    sportSeg('Tussendoel toevoegen', shown, (v) => { listSport.mid = v; pickOpen.mid = -1; render(); }),
    sField(shown === 'Run' ? 'Kies een bekende loop' : 'Kies een bekende tocht', eventPicker('mid', (ev, r) => {
      s.mids.push({ name: ev.name, date: ev.date, km: r.km, ...(r.hm ? { hm: r.hm } : {}), ...(ev.sport ? { sport: ev.sport } : {}) });
      settingsChanged();
      if (!(ev.sport === 'Run' && midSoon(r.km, ev.date))) toast(`${ev.name} toegevoegd`); // de waarschuwing staat bij het tussendoel zelf
    }, (x) => (x.name === s.eventName || x.date <= today() || (x.sport || 'Ride') !== shown ? false : x.sport === 'Run' && x.routes.every((r) => midSoon(r.km, x.date)) ? 'te vroeg voor jou' : x.sport === 'Run' && x.routes.every((r) => midShortRun(r.km, x.date)) ? 'weinig tijd om op te bouwen'
      : { voor: true, na: wiz ? false : 'na je einddoel', niet: false }[midPlace(s, x.date)]), null, shown)),
    h('button', { class: 'btn mid-add', onclick: () => {
      const last = sorted[sorted.length - 1];
      midOpen = { draft: true, name: '', date: addDays(weekStart(last?.date ? addDays(last.date, 42) : addDays(today(), 56)), 6), // een zondag: dan zijn de meeste tochten
        km: shown === 'Run' ? 21.1 : 150, ...(shown === 'Run' ? { sport: 'Run' } : {}) };
      s.mids.push(midOpen);
      settingsChanged();
      requestAnimationFrame(() => [...document.querySelectorAll('.mid-edit')].pop()?.querySelector('input')?.focus());
    } }, shown === 'Run' ? '+ Eigen loop toevoegen' : '+ Eigen tocht toevoegen'),
  ];
}

// Heb je een fietstrainer? Zonder staat elke rit buiten. Bij Instellen is niets kiezen hetzelfde als ja.
function trainerField() {
  const s = state.settings; const on = s.trainer ?? (wiz ? null : true);
  return h('div', { class: 'field' }, h('span', { id: 'tr-q' }, 'Heb je een fietstrainer?'),
    h('div', { class: 'seg3 seg2', role: 'radiogroup', 'aria-labelledby': 'tr-q' }, [[true, 'Ja'], [false, 'Nee']].map(([v, l]) => h('button', {
      class: `segb${on === v ? ' on' : ''}`, role: 'radio', 'aria-checked': on === v ? 'true' : 'false',
      onclick: () => { if (s.trainer !== v) { s.trainer = v; settingsChanged(); setLastAutoSync(0); autoSync(); } },
    }, h('span', { class: 'segl' }, l)))),
    on == null ? null : h('small', { class: 'muted' }, on
      ? 'In de winter rijd je doordeweeks binnen, en je lange rit buiten.'
      : 'Al je ritten staan buiten, ook in de winter.'));
}

// Hoe lang houd je het binnen vol? Zolang je niets kiest, is dat anderhalf uur.
// Ritten die je al naar binnen haalde, gaan mee met een nieuwe grens.
function trimInside(max) {
  for (const [d, ov] of Object.entries(state.overrides)) {
    if (d < today() || !ov?.ride?.indoor || !ov.ride.out || isSwapped(ov.ride)) continue;
    ov.ride = { ...ov.ride, min: max ? Math.min(max, ov.ride.out) : ov.ride.wasLong ? ov.ride.min : ov.ride.out };
    if (ov.why) ov.why = `${make(ov.ride).name}: binnen, ${fmtHours(make(ov.ride).minutes)}`;
  }
}
function indoorField() {
  const s = state.settings; const now = indoorLimit(s);
  return h('div', { class: 'field' }, h('span', { id: 'in-q' }, 'Hoe lang wil je hooguit binnen fietsen?'),
    h('div', { class: 'seg3 seg4', role: 'radiogroup', 'aria-labelledby': 'in-q' }, [[60, '1 uur'], [90, '1,5 uur'], [120, '2 uur'], [0, 'Geen grens']].map(([v, l]) => h('button', {
      type: 'button', class: `segb${now === v ? ' on' : ''}`, role: 'radio', 'aria-checked': now === v ? 'true' : 'false',
      onclick: () => { if (now !== v) { s.indoorMax = v; trimInside(v); settingsChanged(); setLastAutoSync(0); autoSync(); } },
    }, h('span', { class: 'segl' }, l)))),
    h('small', { class: 'muted' }, now ? 'Geen binnenrit duurt langer. Alleen een test houdt zijn eigen duur.' : 'Een rit die je naar binnen haalt, blijft even lang.'));
}

// Meet je fiets vermogen? Dan kunnen intervallen buiten op watt, en zonder trainer ook de FTP-test.
function powerField() {
  const s = state.settings; const on = wiz && s.powerOpen ? null : !!s.outdoorPower;
  return h('div', { class: 'field' }, h('span', { id: 'pm-q' }, 'Heeft je fiets een vermogensmeter?'),
    h('div', { class: 'seg3 seg2', role: 'radiogroup', 'aria-labelledby': 'pm-q' }, [[true, 'Ja'], [false, 'Nee']].map(([v, l]) => h('button', {
      class: `segb${on === v ? ' on' : ''}`, role: 'radio', 'aria-checked': on === v ? 'true' : 'false',
      onclick: () => { if (on !== v) { s.outdoorPower = v; s.powerOpen = false; settingsChanged(); setLastAutoSync(0); autoSync(); } },
    }, h('span', { class: 'segl' }, l)))),
    on == null ? null : h('small', { class: 'muted' }, wiz && s.trainer == null ? (on ? 'Dan kun je ook buiten op watt rijden.' : 'Buiten rijd je dan op hartslag en gevoel.') : on
      ? (inside() ? 'Intervallen kunnen ook buiten, op watt.' : 'Intervallen rijd je buiten op watt, en de FTP-test ook.')
      : inside() ? 'Intervallen rijd je binnen, op de watts van je trainer. Buiten rijd je op hartslag.' : 'Intervallen rijd je op hartslag en gevoel. Een test op vermogen krijg je dan niet.'));
}

function partTrainer() {
  const s = state.settings;
  const appSeg = h('div', { class: 'seg3 seg4', role: 'radiogroup', 'aria-label': 'Trainerapp' }, [['mywhoosh', 'MyWhoosh'], ['zwift', 'Zwift'], ['rouvy', 'ROUVY'], ['geen', 'Geen']].map(([k, l]) => h('button', {
    class: `segb${s.trainerApp === k ? ' on' : ''}`, role: 'radio', 'aria-checked': s.trainerApp === k ? 'true' : 'false',
    onclick: () => { if (s.trainerApp !== k) { s.trainerApp = k; settingsChanged(); setLastAutoSync(0); autoSync(); } },
  }, h('span', { class: 'segl' }, l))));
  const foot = runOnly() && !wiz;
  return [
    wiz || foot ? null : trainerField(),
    wiz || foot || !inside() ? null : indoorField(),
    foot || !inside() ? null : h('div', { class: 'field' }, h('span', {}, 'Trainerapp'), appSeg,
      h('small', { class: 'muted' }, !hasLink() && !state.demo && s.trainerApp !== 'geen' ? `Koppel je intervals.icu, dan zet Bergop je trainingen klaar voor ${TRAINER_APPS[s.trainerApp]}.` : s.trainerApp === 'mywhoosh'
        ? 'Zet in intervals.icu het versturen naar MyWhoosh aan. Je trainingen van de komende 7 dagen staan dan klaar.'
        : s.trainerApp === 'zwift'
          ? 'Koppel Zwift in intervals.icu. In Zwift staan je trainingen bij Workouts, Custom. Vul in Zwift dezelfde FTP in als hier.'
        : s.trainerApp === 'rouvy'
          ? 'Geef ROUVY in intervals.icu toegang tot je kalender. ROUVY haalt de training van vandaag op als je de ROUVY-app opent. Je vindt hem bij Workouts, in de tegel van intervals.icu.'
          : `De trainingen staan alleen in je intervals.icu-kalender en op je ${headName()}.`)),
    !foot && inside() && s.trainerApp !== 'rouvy' ? h('div', { class: 'field' },
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!s.rouvyToo, onchange: (e) => { s.rouvyToo = e.target.checked; settingsChanged(); } }), ' Af en toe een rit ruilen voor ROUVY'),
      s.rouvyToo ? h('small', { class: 'muted' }, `Bij je ritten staat nu de knop "Ruil voor ROUVY". ${s.trainerApp === 'geen' ? 'Verder verandert er niets.' : `Al je andere trainingen blijven naar ${TRAINER_APPS[s.trainerApp]} gaan.`} Geef je ROUVY in intervals.icu toegang tot je kalender, dan staat je binnenrit daar op de dag zelf ook bij Workouts.`) : null) : null,
    wiz || foot ? null : powerField(),
  ];
}
// Je horloge of fietscomputer, en of je trainingen vanzelf in je kalender komen.
function partWatch() {
  const s = state.settings; const ls = state.lastSync; const foot = runOnly() && !wiz; const watch = runGoal() && !wiz;
  return [
    watch ? h('p', {}, hasLink() || state.demo ? 'Zet in intervals.icu bij Garmin of Wahoo het versturen van geplande trainingen aan. Je trainingen staan dan op je horloge.' : 'Koppel eerst intervals.icu, dan komen je trainingen op je horloge.') : null,
    watch && !hasLink() && !state.demo ? h('button', { type: 'button', class: 'btn', onclick: openLink }, 'Koppel intervals.icu') : null,
    foot ? null : headField(),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.autoSync !== false, onchange: (e) => { s.autoSync = e.target.checked; settingsChanged(); } }), ' Zet mijn trainingen vanzelf klaar'),
    h('p', { class: 'hint' }, 'Ze komen in je kalender van intervals.icu. Die stuurt ze door naar je Garmin, Wahoo of trainer-app, als je die daar koppelde.'),
    ls ? h('p', { class: `hint${ls.error ? ' bad' : ''}` }, ls.error
      ? `Bijwerken lukte niet op ${new Date(ls.at).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' })}: ${ls.error}`
      : `Bijgewerkt op ${new Date(ls.at).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' })}.`) : null,
  ];
}

// Gym is extra: hoeveel er per week boven op je uren komt, uit een gewone week van je schema.
function gymExtra(step = false) {
  if (otherPlan() || state.settings.gymMode === 'none' || !hasGoal()) return null;
  const plain = weeks().filter((x) => !x.recovery && !x.mid && !x.after && !x.kids && x.phase !== 'race'); const w = plain.find((x) => x.end >= today()) || plain[0] || weeks()[0]; if (!w) return null; // een gewone week vanaf nu, dan klopt het met wat je in Week ziet
  const list = weekPlan(w).days.flatMap((d) => materialize(d)).filter((x) => x.slot === 'gym'); const min = list.reduce((n, x) => n + x.minutes, 0);
  if (step === true) return min ? h('div', { class: 'facts gym-facts' }, fact(list.every((x) => x.kind === 'mat') ? 'Matoefeningen' : 'Kracht', `+ ${fmtHours(min)} per week`, 'Komt boven op de tijd die je net koos.')) : null;
  if (!step) return min ? fact(list.every((x) => x.kind === 'mat') ? 'Matoefeningen' : 'Kracht', `+ ${fmtHours(min)} per week`, step === '' ? 'Komt boven op je uren bij Week en tijd.' : 'Komt boven op deze uren.') : null;
}
// Hoe lang wordt je lange rit echt, als hij langer mag dan de tijd van die dag? Uit je eigen schema gerekend.
let longMemo = {};
function longWhen(most) {
  const s = { ...state.settings, longFit: false, holidays: state.settings.holidays ?? true }; const key = JSON.stringify([s, most]);
  if (longMemo.key !== key) {
    const all = hasGoal() ? season(s).filter((w) => w.phase !== 'race' && w.end >= today()).map((w) => Math.max(0, ...generateWeek(w, s, 1).days.flatMap((d) => d.sessions).filter((x) => x.spec.fn === (runGoal() ? 'runlong' : 'long')).map((x) => make(x.spec).minutes))) : [];
    longMemo = { key, top: Math.max(0, ...all), weeks: all.filter((m) => m > most).length };
  }
  return longMemo;
}
function longWords(most) {
  const { top, weeks: n } = longWhen(most); const fit = state.settings.longFit; const weken = n === 1 ? 'één week' : `${n} weken`;
  const run = runGoal(); const now = fit && (run ? longest(longList()) : reach({ ...state.settings, holidays: state.settings.holidays ?? true }, today())?.best);
  return fit ? `${now ? `Nu wordt je langste ${run ? 'loop' : 'rit'} ${fmtHours(now)}` : 'Nu blijft hij binnen die tijd'}. Vink je dit aan, dan wordt hij in ${weken} langer, tot ${fmtHours(top)}.`
    : `In ${weken} duurt hij langer dan ${fmtHours(most)}, tot ${fmtHours(top)}.`;
}
// Je dagen: tik ze aan, dan staat er meteen een tijd die je zelf aanpast. Bergop telt de uren op.
// De dag van je lange rit of loop: in het weekend de langste dag, bij gelijke tijd de laatste.
const longDayOf = (free) => (free[5] || free[6] ? (free[5] > free[6] ? 5 : 6) : free.lastIndexOf(Math.max(...free)));
const busyMin = (i, m) => Math.min(m, i < 5 ? 75 : 360, Math.max(30, Math.round((m * (i < 5 ? 0.7 : 0.55)) / 15) * 15)); // in een drukke week
// Wat je schema in een gewone week met je dagen doet: hoe vaak je hooguit traint, en of een dag meestal meedoet.
function weekUse() {
  const list = hasGoal() ? weeks().filter((w) => !w.recovery && !w.mid && !w.after && !w.kids && w.phase !== 'race').map((w) => weekPlan(w).days).filter((x) => !x.some((d) => d.free)).map((x) => x.map((d) => d.sessions.some((y) => y.slot === 'ride'))) : [];
  return { most: Math.max(0, ...list.map((x) => x.filter(Boolean).length)), often: (i) => list.filter((x) => x[i]).length > list.length / 2 };
}
// Dagen aantikken: overal hetzelfde vakje.
const dayChips = (label, on, pick) => h('div', { class: 'daychips', role: 'group', 'aria-label': label }, dayNames.map((dn, i) => h('button', {
  type: 'button', class: `daychip${on.includes(i) ? ' on' : ''}`, 'aria-pressed': String(on.includes(i)), 'aria-label': dayLong(addDays('2027-01-04', i)),
  onclick: () => { pick(on.includes(i) ? on.filter((x) => x !== i) : [...on, i].sort()); settingsChanged(); },
}, h('span', { class: 'dc-d' }, dn))));
// Je weekend is één vak: zaterdag of zondag, of beide dagen. Tik je de gekozen nog eens aan, dan valt je weekend weg.
const WEEKEND = [['one', 'Zaterdag of zondag'], ['both', 'Beide dagen']];
const weekendOf = (list) => (list[5] && list[6] ? 'both' : list[5] || list[6] ? 'one' : null);
const weekendChips = (cur, pick, any) => h('div', { class: 'daychips we-chips' }, [...WEEKEND, [null, 'Geen']].map(([k, l]) => { const on = k ? cur === k : any && !cur;
  return h('button', { type: 'button', class: `daychip${on ? ' on' : ''}`, 'aria-pressed': String(!!on), 'aria-label': k === 'both' ? 'Beide dagen, zaterdag en zondag' : k ? l : 'Geen weekend', onclick: () => { if (k || cur) pick(cur === k ? null : k); } }, h('span', { class: 'dc-d' }, l)); }));
const DAY_TIMES = [30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 210, 240, 270, 300, 330, 360];
const timeFields = (list, put, more = '') => h('div', { class: 'day-times' }, list.map((m, i) => { if (!m) return null;
  const day = i > 4 && weekendOf(list) === 'one' ? 'zaterdag of zondag' : dayLong(addDays('2027-01-04', i));
  return h('label', {}, h('span', {}, cap(day)), h('select', { 'aria-label': `Tijd op ${day}${more}`, onchange: (e) => put(i, Number(e.target.value)) },
    [...new Set([...DAY_TIMES, m])].sort((a, b) => a - b).map((x) => h('option', { value: x, selected: x === m }, fmtHours(x)))));
}));
function dayField() {
  const s = state.settings; const run = runGoal(); const none = Array(7).fill(0); const full = (i) => dayLong(addDays('2027-01-04', i));
  const now = s.avail.free.map((m) => Number(m) || 0); const free = s.daysOpen ? none : now.map((m, i) => m || (i > 4 && now[11 - i] ? 0 : Number(s.spare?.[i])) || 0); // alle dagen dat je kunt; naast je weekenddag telt de andere niet als reserve
  const on = free.map((m, i) => (m ? i : -1)).filter((i) => i >= 0); const used = s.daysOpen ? [] : on.filter((i) => now[i]);
  // can: tijd per dag dat je kunt. per: hoe vaak je wilt trainen.
  const set = (can, per) => {
    const all = can.filter(Boolean).length; s.perWeek = per && per < all ? per : null; s.daysOpen = !all; 
    if (!all) { s.avail = structuredClone(DEFAULT_SETTINGS.avail); s.spare = null; s.busyOwn = false; settingsChanged(); return; }
    const pick = pickDays(can, s.perWeek, !!can[5] && !!can[6]); const old = s.avail.kids.map((x) => Number(x) || 0);
    const kids = s.busyOwn ? s.avail.kids : can.map((m, i) => (!pick.includes(i) ? 0 : !used.includes(i) || old[i] === busyMin(i, now[i]) ? busyMin(i, m) : Math.min(old[i], m)));
    s.avail = { free: can.map((m, i) => (pick.includes(i) ? m : 0)), kids }; s.spare = s.perWeek ? can.map((m, i) => (pick.includes(i) ? 0 : m)) : null; settingsChanged();
  };
  const put = (i, m) => {
    if (!m && on.length === 1 && !state.setup) { toast('Eén dag heb je minstens nodig', true); return; }
    if (!m) dayWas[i] = free[i]; set(free.map((x, d) => (d === i ? m : x)), s.perWeek ? used.length : null);
  };
  // Doordeweeks een uur. In het weekend twee uur, of drie als je al langere ritten rijdt, en anderhalf voor een loper of een tweede weekenddag.
  const idea = (i) => dayWas[i] || (i < 5 ? 60 : run || free[11 - i] ? 90 : (s.rideNow || fitAt(s, {})?.rideBest || 0) >= 180 ? 180 : 120);
  const wk = weekendOf(free); const wd = on.filter((i) => i < 5); const wdUsed = used.filter((i) => i < 5).length;
  const weekend = (to) => {
    const next = [...free]; const per = s.perWeek; const keep = longDayOf(free);
    if (!to) {
      if (on.every((i) => i > 4) && !state.setup) { toast('Eén dag heb je minstens nodig', true); return; }
      for (const i of [5, 6]) { if (free[i]) dayWas[i] = free[i]; next[i] = 0; }
      set(next, per ? used.filter((i) => i < 5).length : null);
    } else if (to === 'both') {
      if (wk) next[11 - keep] = Math.min(idea(11 - keep), free[keep]); else { next[6] = idea(6); next[5] = Math.min(dayWas[5] || 90, next[6]); }
      set(next, per ? per + (wk ? 1 : 2) : null); // je weekend komt er altijd bij
    } else if (wk) { dayWas[11 - keep] = free[11 - keep]; next[11 - keep] = 0; set(next, per ? per - 1 : null); }
    else { next[6] = idea(6); set(next, per ? per + 1 : null); }
  };
  // Staat je lange rit liever altijd op de andere weekenddag? Dan verhuist je tijd mee.
  const flip = () => { for (const list of [s.avail.free, s.busyOwn ? null : s.avail.kids, s.spare]) if (list) [list[5], list[6]] = [list[6], list[5]]; settingsChanged(); };
  const plan = free.map((m, i) => (used.includes(i) ? m : 0)); const [sa, so] = plan.slice(5); const what = run ? 'duurloop' : 'rit'; const long = longDayOf(plan);
  const use = on.length ? weekUse() : null; const most = use?.most && used.length > use.most ? used.filter(use.often) : []; const real = most.length ? most : used;
  const rest = real.length > 1 && real.every((d, i) => (real[(i + 1) % real.length] - d + 7) % 7 !== 1);
  const spareSat = sa && so && !use?.often(11 - long);
  const long1 = !on.length ? 0 : longWhen(plan[long]).weeks; const names = (list) => { const x = list.map(full); return x.length > 1 ? `${x.slice(0, -1).join(', ')} en ${x.at(-1)}` : x[0]; };
  return h('div', { class: 'field day-pick', role: 'group', 'aria-labelledby': 'days-q' }, h('span', { id: 'days-q' }, 'Op welke dagen kun je trainen?'),
    h('div', { class: 'day-group' }, h('small', { class: 'muted' }, 'Doordeweeks'), h('div', { class: 'daychips' }, [0, 1, 2, 3, 4].map((i) => h('button', { type: 'button', class: `daychip${free[i] ? ' on' : ''}${free[i] && !used.includes(i) ? ' spare' : ''}`, 'aria-pressed': String(!!free[i]), 'aria-label': `${full(i)}${free[i] && !used.includes(i) ? ', reserve' : ''}`, onclick: () => put(i, free[i] ? 0 : idea(i)) },
      h('span', { class: 'dc-d' }, dayNames[i]))))),
    h('div', { class: 'day-group' }, h('small', { class: 'muted' }, 'Weekend'), weekendChips(wk, weekend, on.length > 0)),
    on.length ? timeFields(free, put) : null,
    // Hoe vaak gaat over doordeweeks: je weekend koos je hierboven al, en dat telt altijd mee.
    wd.length > 1 ? h('div', { class: 'field per-week' }, h('span', { id: 'per-q' }, 'Hoe vaak wil je doordeweeks trainen?'), h('div', { class: 'seg3 per-seg', role: 'radiogroup', 'aria-labelledby': 'per-q' }, wd.map((_, k) => k + 1).map((n) => h('button', {
      type: 'button', class: `segb${wdUsed === n ? ' on' : ''}`, role: 'radio', 'aria-checked': String(wdUsed === n), 'aria-label': `${n} keer doordeweeks`, onclick: () => { if (wdUsed !== n) set(free, n + on.length - wd.length); },
    }, h('span', { class: 'segl' }, `${n}x`)))), wk ? h('small', { class: 'muted' }, wk === 'both' ? (spareSat ? `Je weekend komt erbij, meestal alleen ${full(long)}.` : 'Je weekend komt erbij: zaterdag en zondag.') : 'Je weekend komt erbij: één dag.') : null) : null,
    // Alles wat uit je dagen volgt, staat in één lijst: links wat, rechts hoeveel. Meer weten kan met het knopje.
    on.length ? h('div', { class: 'facts' },
      fact('Samen', `${fmtHours(plan.reduce((a, b) => a + b, 0))} per week`, plusWeeks().length ? `Je maximum, op ${extraWeeks(plusWeeks().length)} na.` : 'Dat is je maximum.',
        [used.length < on.length ? `Je traint ${most.length ? 'meestal ' : ''}op ${names(real)}${rest ? ', zo zit er rust tussen' : ''}. ${cap(names(on.filter((i) => !real.includes(i))))} ${on.length - real.length > 1 ? 'zijn' : 'is'} reserve.` : null,
          use?.most && used.length > use.most ? (run ? `Bergop plant hooguit ${use.most} lopen per week, want je benen hebben rust nodig.${(s.bikeMode || 'auto') === 'none' ? ' Wil je vaker trainen? Zet er dan hieronder fietsen bij.' : ''}` : `Je schema gebruikt hooguit ${use.most} van deze dagen per week.`) : null]),
      fact(`Lange ${what}`, full(long), null,
        [`Je lange ${what} komt op ${full(long)}${sa && so && sa !== so ? ', want daar heb je de meeste tijd' : ''}.${sa && so ? ` ${use?.often(11 - long) ? `Op ${full(11 - long)} komt meestal een kortere training.` : wd.length > 1 ? '' : `${cap(full(11 - long))} blijft meestal vrij.`}` : ''}`,
          wk === 'one' ? h('button', { type: 'button', class: 'linkbtn', onclick: flip }, `Altijd op ${full(11 - long)}`) : null]),
      long1 ? h('div', { class: 'fact' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !s.longFit, onchange: (e) => { s.longFit = !e.target.checked; settingsChanged(); } }), h('span', {}, `Mag langer duren dan ${fmtHours(plan[long])}`, h('small', {}, `${s.longFit ? 'Dan wordt' : 'Zo wordt'} je langste ${what} ${fmtHours(longWhen(plan[long]).top)}.`)))) : null,
      plusHint(), gymExtra())
      : h('small', { class: 'muted' }, 'Tik je dagen aan. Je krijgt per dag een voorstel voor de tijd, en die pas je zelf aan.'));
}

// Bij een loopdoel: hoeveel je nu loopt. Wie net begint krijgt eerst alleen rustige lopen, zonder test.
const RUN_LEVELS = [
  ['new', 'Nog niet, of nauwelijks', 'Je begint met lopen en wandelen om en om.', 'Je begint net met lopen'],
  ['some', 'Af en toe', 'Een halfuur lukt. Je begint rustig, af en toe met een korte versnelling, en zonder test.', 'Je loopt af en toe'],
  ['weekly', 'Elke week', 'Past het in je dagen, dan begin je met een test van 45 minuten. Zo weet je bij welke hartslag je traint.', 'Je loopt elke week'],
];
// Wat je activiteiten al zeggen: dan hoef je het niet zelf te weten.
function ranLine() {
  const r = state.settings.ran; const b = state.settings.rode;
  if (!runGoal()) return b?.real >= 40 ? `Je verste rit: ${farText(b, 0)}.` : '';
  return r?.real >= 10 ? `Je langste loop: ${farText(r, 1)}.` : '';
}
// "152 km, op 17 apr", met het jaar erbij als het niet dit jaar was.
const farText = (r, dec) => `${num(r.real, dec)} km, op ${dateNice(r.date)}${r.date.slice(0, 4) === today().slice(0, 4) ? '' : ` ${r.date.slice(0, 4)}`}`;
// Hoe zwaar een oudere loop of rit telt.
const farWeight = (r) => { const w = r.real ? r.km / r.real : 1; return w > 0.9 ? '' : ` Dat is langer dan ${w > 0.6 ? 'een jaar' : 'twee jaar'} geleden en telt voor ${w > 0.6 ? 'driekwart' : 'de helft'}.`; };
function runBaseField() {
  // Je gegevens vullen het antwoord in; daarna kun je het zelf veranderen. Zonder gegevens vul je het zelf in.
  const s = state.settings; const own = !!s.runOwn; const v = fitAt(s, {})?.runWeek || 0;
  const found = !v ? null : v < 60 ? 'some' : 'weekly'; const cur = (own || !found ? s.runBase : found) || (state.setup ? null : 'weekly');
  return h('div', { class: 'field' }, h('span', { id: 'base-q' }, 'Hoeveel loop je nu?'),
    h('div', { class: 'whos', role: 'radiogroup', 'aria-labelledby': 'base-q' }, RUN_LEVELS.map(([k, t, x]) => h('button', {
      type: 'button', class: `who${cur === k ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === k ? 'true' : 'false',
      onclick: () => { if (cur !== k) { s.runBase = k; s.runOwn = !!found && k !== found; settingsChanged();
        if (tooSoon()) document.querySelector('#wizard .reach')?.scrollIntoView({ block: 'center' }); } }, // de waarschuwing staat onder het beeld
    }, h('b', { class: 'who-t' }, t), !wiz && s.planStart < today() ? null : h('span', { class: 'who-s' }, x)))),
    found ? h('p', { class: 'hint' }, own ? `Zelf gekozen. Volgens je gegevens loop je zo'n ${fmtHours(r5(v))} per week.` : `Ingevuld op basis van je gegevens: zo'n ${fmtHours(r5(v))} per week. Klopt het niet, kies dan zelf.`) : null,
    cur === 'new' ? null : runKmField(),
    soonNote());
}
// Je langste loop: Bergop vult hem in uit je activiteiten, en je kunt hem zelf veranderen.
const ranSpan = () => (!state.settings.ranNow && state.settings.ran?.real ? '3 jaar' : '6 weken'); // een lopend plan van voor deze vraag rekent met 3 jaar
const runKmField = () => kmField({ q: `Je langste loop van de laatste ${ranSpan()}?`, key: 'runKm', got: state.settings.ranNow || state.settings.ran, kms: RUN_KMS, step: kmStep, dec: 1, unit: true, none: 'Je lange duurloop begint daar.', does: 'loopt' });
const rideKmField = () => kmField({ q: 'Je verste rit van de laatste 3 jaar, in km?', key: 'rideKm', got: state.settings.rode, kms: RIDE_KMS, step: rideStep, dec: 0, none: 'Je lange ritten sluiten daarop aan.', does: 'rijdt' });
// Mist er een verre rit? Zeg tot waar Bergop terugkijkt, en wat je kunt doen.
function seenNote() {
  const s0 = state.settings; const got = runGoal() ? s0.ran : s0.rode; const what = runGoal() ? 'loop' : 'rit';
  if (!hasLink() || state.demo || !got?.at || (!got.from && !got.strava) || (runGoal() && s0.ranNow && !(got.strava > 3))) return null; // zes weken terug staat er altijd
  const go = h('a', { href: CONNECT_URL, target: '_blank', rel: 'noopener' }, 'Naar intervals.icu');
  if (got.strava > 3) return h('p', { class: 'hint' }, `${got.strava} van je trainingen komen via Strava. Die mag Bergop niet lezen, dus een verre ${what} kan ontbreken. Haal ze op via je horloge of fietscomputer, of kies je verste ${what} zelf. `, go);
  if (got.from > addDays(today(), -700)) return h('p', { class: 'hint' }, `Bergop ziet je trainingen vanaf ${dateNice(got.from)} ${got.from.slice(0, 4)}. Deed je eerder een verdere ${what}? Kies hem zelf, of haal je oude trainingen op met "Download oude gegevens". `, go);
  return null;
}
function kmField({ q, key, got, kms, step, dec, unit, none, does }) {
  const s = state.settings; const found = step(got?.real); const cur = s[key] || found;
  return h('div', { class: 'run-km' }, h('span', { id: 'km-q' }, q),
    h('div', { class: 'seg3 seg5', role: 'radiogroup', 'aria-labelledby': 'km-q' }, kms.map((k) => h('button', {
      type: 'button', class: `segb${cur === k ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === k ? 'true' : 'false',
      onclick: () => { if (cur !== k) { s[key] = k === found ? null : k; settingsChanged(); } },
    }, h('span', { class: 'segl' }, unit ? `${k} km` : `${k}`)))),
    h('p', { class: 'hint' }, found ? `${s[key] ? 'Zelf gekozen. Volgens je gegevens' : 'Ingevuld op basis van je gegevens'}: ${farText(got, dec)}.${s[key] ? '' : `${got?.real > found ? ` Daarom staat ${found} aan: dat haal je zeker.` : ''}${farWeight(got)} Klopt het niet, kies dan zelf.`}`
      : `Kies wat je zeker haalde. Weet je het niet, sla deze dan over. ${hasLink() ? none : `Koppel je straks je ${does === 'loopt' ? 'horloge' : 'horloge of fietscomputer'}, dan kijkt Bergop zelf wat je al ${does}.`}`), seenNote());
}
// Je niveau op de fiets, op dezelfde manier: ingevuld uit je weekvolume en regelmaat, en zelf aan te passen.
const RIDE_LEVELS = [
  ['starter', 'Beginner', 'Minder dan 2 uur per week. Je lange rit begint bij hooguit anderhalf uur, met één zwaardere training per week.'],
  ['regular', 'Regelmatig', 'Zo\'n 2 tot 6 uur per week. Je lange ritten groeien rustig naar je doel.'],
  ['strong', 'Ervaren', 'Vanaf 6 uur, bijna elke week. Je lange ritten beginnen een halfuur langer.'],
];
// Hetzelfde voor een schema dat stap voor stap opbouwt: daar bepaalt je langste rit van nu waar je begint.
const RIDE_NOW = {
  starter: ['Tot 2 uur', 'Je begint rustig. Daarna één zwaardere training per week, later twee.'],
  regular: ['2 tot 6 uur', 'Je begint met een paar stevige trainingen, en de rest rustig.'],
  strong: ['Meer dan 6 uur', 'Fiets je ook bijna elke week, dan beginnen je intervallen een stap zwaarder.'],
};
function rideBaseField() {
  const s = state.settings; const f = fitAt(s, {}); const v = (s.grow ? f?.sport : f?.rideWeek) || 0;
  const found = v ? rideTier({ ...s, rideOwn: false }, {}) : null; const cur = rideTier(s, {}) || (state.setup ? null : 'regular'); const own = !!found && s.rideOwn;
  return h('div', { class: 'field' }, h('span', { id: 'ride-q' }, s.grow ? 'Hoeveel uur sport je nu per week?' : 'Hoeveel fiets je nu?'), s.grow ? h('p', { class: 'hint q-hint' }, 'Alles telt mee: fietsen, lopen, gym of een andere sport.') : null,
    h('div', { class: 'whos', role: 'radiogroup', 'aria-labelledby': 'ride-q' }, RIDE_LEVELS.map(([k, t, x]) => h('button', {
      type: 'button', class: `who${cur === k ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === k ? 'true' : 'false',
      onclick: () => { if (cur !== k) { s.rideBase = k; s.rideOwn = !!found && k !== found; settingsChanged(); } },
    }, h('b', { class: 'who-t' }, s.grow ? RIDE_NOW[k][0] : t), (wiz ? cur !== k : s.planStart < today()) && s.grow ? null : h('span', { class: 'who-s' }, s.grow ? RIDE_NOW[k][1] : x)))), // in de wizard: uitleg bij wat je koos
    found ? h('p', { class: 'hint' }, own ? `Zelf gekozen. Volgens je gegevens ${s.grow ? 'sport' : 'fiets'} je zo'n ${fmtHours(r5(v))} per week.`
      : `Ingevuld op basis van je gegevens: zo'n ${fmtHours(r5(v))} per week, in ${f.rideSteady || 0} van de laatste 8 weken minstens twee ritten. Klopt het niet, kies dan zelf.`) : null,
    s.grow ? nowField() : null, wiz && !s.rideKm && !s.rode?.real ? null : rideKmField()); // in de wizard staat hij onder 'Meer vertellen'
}
// Je langste rit van de laatste zes weken: daar begint je lange rit. Uit je ritten, of zelf gekozen.
const NOW_MINS = [[45, 'Tot 1'], [75, '1 tot 2'], [135, '2 tot 3'], [195, '3 tot 4'], [240, '4+']];
const nowStep = (m) => (m > 0 ? NOW_MINS[m < 60 ? 0 : m < 120 ? 1 : m < 180 ? 2 : m < 235 ? 3 : 4][0] : null);
function nowField() {
  const s = state.settings; const real = fitAt(s, {})?.rideBest || 0; const found = nowStep(real); const cur = s.rideNow || found;
  return h('div', { class: 'run-km' }, h('span', { id: 'now-q' }, 'Je langste rit van de laatste 6 weken, in uren?'),
    h('div', { class: 'seg3 seg5', role: 'radiogroup', 'aria-labelledby': 'now-q' }, NOW_MINS.map(([m, l]) => h('button', {
      type: 'button', class: `segb${cur === m ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === m ? 'true' : 'false',
      onclick: () => { if (cur !== m) { s.rideNow = m === found ? null : m; settingsChanged(); } },
    }, h('span', { class: 'segl' }, l)))),
    h('p', { class: 'hint' }, found ? (s.rideNow ? `Zelf gekozen. In je ritten staat ${fmtHours(real)}.` : `Uit je ritten: ${fmtHours(real)}.`) : wiz ? 'Reed je niet, kies dan het eerste vak.' : 'Je lange ritten beginnen niet langer dan dit, en passen in de tijd die je opgeeft. Reed je niet, kies dan het eerste vak.'));
}
// Lag je er net een tijd uit? Dan begint je schema rustiger.
function pauseField() {
  const s = state.settings; const found = !!fitAt(s, {})?.ease?.length; const cur = s.paused ?? (found ? true : null);
  return h('div', { class: 'field' }, h('span', { id: 'pause-q' }, 'Lag je er de laatste weken uit, bijvoorbeeld door ziekte of drukte?'),
    h('div', { class: 'seg3 seg2', role: 'radiogroup', 'aria-labelledby': 'pause-q' }, [[true, 'Ja'], [false, 'Nee']].map(([v, l]) => h('button', {
      type: 'button', class: `segb${cur === v ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === v ? 'true' : 'false',
      onclick: () => { if (cur !== v) { s.paused = v; settingsChanged(); } },
    }, h('span', { class: 'segl' }, l)))),
    cur ? h('p', { class: 'hint' }, `${s.paused == null ? 'Bergop zag een pauze in je activiteiten. ' : ''}Je eerste weken zijn dan korter. Daarna bouw je weer op.`) : null);
}
// Weet Bergop genoeg uit je activiteiten om de vragen zelf te beantwoorden?
const fitKnown = () => { const f = fitAt(state.settings, {}); return hasLink() && !state.demo && !!(runGoal() ? f?.runWeek : f?.sport && f.long); };
const fitReady = () => { const s = state.settings; return fitKnown() || (runGoal() ? !!(s.runBase || fitAt(s, {})?.runWeek) : !!((s.rideBase || fitAt(s, {})?.sport) && (s.rideNow || fitAt(s, {})?.long))); };
// De stap 'Hoe fit ben je nu?': gekoppeld vult Bergop het in, met erbij waar het vandaan komt. Anders vul je het zelf in.
function partFit() {
  const s = state.settings; const run = runGoal(); const f = fitAt(s, {}) || {}; const linked = hasLink() && !state.demo;
  const km = !run && !s.rideKm && !s.rode?.real; const calm = pauseField();
  const fields = [run ? runBaseField() : rideBaseField(), run && s.runBase === 'new' ? null
    : s.paused == null && !fitAt(s, {})?.ease?.length ? h('details', { class: 'more tell-more', ontoggle: (e) => { if (e.target.open) e.target.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }, h('summary', {}, 'Meer vertellen, mag ook later'), h('div', { class: 'fine' }, km ? rideKmField() : null, calm)) : [km ? rideKmField() : null, calm]];
  const busy = linked && (data.loading || (!data.loadedAt && !data.error));
  if (!linked) {
    return [
      h('details', { class: 'more fit-link', open: !!linkMsg?.bad }, h('summary', { class: 'as-btn' }, 'Garmin of Wahoo? Laat Bergop dit invullen'),
        h('p', {}, 'Dat gaat via intervals.icu, een gratis dienst die je ritten en lopen verzamelt. Heb je daar nog geen account, dan maak je er bij het inloggen een.'),
        h('button', { type: 'button', class: 'btn', onclick: login }, 'Inloggen met intervals.icu'),
        gateUrl() ? h('p', { class: 'hint' }, 'De maker van Bergop ziet je naam, je accountnummer en je eerste en laatste bezoek. ', h('a', { href: 'privacy.html' }, 'Meer over privacy')) : null,
        linkMsg?.bad ? h('p', { class: 'link-msg bad', role: 'status' }, linkMsg.text) : null),
      fields];
  }
  if (busy) return [h('p', { class: 'muted', role: 'status' }, 'Bergop leest je ritten en lopen…')];
  const own = 'zelf ingevuld'; const from = run ? 'uit je lopen' : 'uit je ritten';
  const row = (name, val, src) => (val ? [h('dt', {}, name), h('dd', {}, h('b', {}, val), src)] : null);
  const far = run ? s.ranNow || s.ran : s.rode; const kmOwn = run ? s.runKm : s.rideKm;
  if (!fitKnown()) return [oldRides(), fields];
  return [
    h('dl', { class: 'wiz-facts fit-facts' },
      row(run ? 'Lopen per week' : 'Sporten per week, nu', fmtHours(r5(run ? f.runWeek : f.sport)), run ? from : 'alles samen, uit je activiteiten'),
      row(run ? 'Een loop die je nu aankunt' : 'Langste rit van de laatste 6 weken', run ? (f.run ? fmtHours(f.run) : null) : s.rideNow ? `${NOW_MINS.find(([m]) => m === s.rideNow)[1].toLowerCase().replace('4+', '4 of meer')} uur` : fmtHours(f.long), !run && s.rideNow ? own : from),
      row(run ? `Langste loop van de laatste ${ranSpan()}` : 'Verste rit van de laatste 3 jaar', kmOwn ? `${kmOwn} km` : far?.real ? `${num(far.real, run ? 1 : 0)} km` : null, kmOwn ? own : `${from}, ${far?.date ? `${dateNice(far.date)} ${far.date.slice(0, 4)}` : ''}`),
      row('Regelmaat', `${(run ? f.steady : f.rideSteady) || 0} van de 8 weken`, `minstens twee ${run ? 'lopen' : 'ritten'} per week, ${from}`),
      !run && ftp() ? row('FTP', `${ftp()} W`, ftpFromAthlete(data.athlete) ? 'uit intervals.icu' : own) : null),
    seenNote() ? h('p', { class: 'hint' }, `Mist er een verre ${run ? 'loop' : 'rit'}? Kijk bij "Klopt er iets niet?".`) : null, pauseField(),
    h('details', { class: 'more' }, h('summary', {}, 'Klopt er iets niet?'), h('div', { class: 'fine' }, run ? runBaseField() : rideBaseField()))];
}

// ---------------------------------------------------------------- oude ritten ophalen
// Een nieuw account bij intervals.icu begint leeg. Oude ritten ophalen kan alleen daar, met een knop die geen eigen
// adres heeft. Bergop brengt je naar die pagina en kijkt daarna zelf of er ritten bij komen.
const FEW = 4; // minder trainingen dan dit zegt nog niets
let conns = null; let connsAt = 0; // wat er gekoppeld is, of null als Bergop dat niet kan zien
async function checkConns() {
  if (state.demo || !api?.connections || Date.now() - connsAt < 60e3) return;
  connsAt = Date.now(); const from = api;
  try { const c = await api.connections(); if (from === api) { const was = JSON.stringify(conns); conns = c && typeof c === 'object' ? c : null; if (JSON.stringify(conns) !== was) render(); } } catch { /* dan tonen we gewoon beide wegen */ }
}
const fewActs = () => hasLink() && !state.demo && !!data.loadedAt && !data.error && data.acts.filter((a) => isRideAct(a) || isRunAct(a)).length < FEW;
function oldRides() {
  if (!fewActs()) return null;
  const garmin = conns?.garmin_health_connected; const wahoo = conns?.wahoo_connected; const any = conns && Object.entries(conns).some(([k, v]) => k.endsWith('_connected') && v === true && !/strava/.test(k));
  const n = data.acts.filter((a) => isRideAct(a) || isRunAct(a)).length;
  return h('section', { class: 'old-rides' },
    h('h3', {}, 'Haal je oude ritten op'),
    h('p', {}, `${n ? `Bergop ziet nog maar ${n} ${n === 1 ? 'training' : 'trainingen'}.` : 'Er staan nog geen ritten of lopen in intervals.icu.'} Je oude trainingen haal je één keer op bij intervals.icu. Daarna ${wiz ? 'vult Bergop dit vanzelf aan' : 'past je schema zich vanzelf aan'}.`),
    h('ol', { class: 'conn-steps' },
      conns && !any ? h('li', {}, 'Koppel eerst je horloge of fietscomputer op de pagina die opent.') : !conns ? h('li', {}, 'Is je horloge of fietscomputer nog niet gekoppeld, doe dat dan eerst.') : null,
      h('li', {}, garmin ? 'Zoek Garmin Connect.' : wahoo ? 'Zoek Wahoo.' : 'Zoek je merk, bijvoorbeeld Garmin of Wahoo.'),
      h('li', {}, 'Tik onder Download activiteiten op ', h('b', {}, 'Download oude gegevens'), wahoo && !garmin ? ', als die knop er staat.' : '.')),
    h('div', { class: 'old-pic', 'aria-hidden': 'true' }, h('span', {}, 'Download activiteiten'), h('b', {}, 'Download oude gegevens')),
    h('a', { class: 'btn primary', href: CONNECT_URL, target: '_blank', rel: 'noopener' }, 'Naar intervals.icu'),
    h('p', { class: 'hint' }, `Het kan even duren, soms langer dan een dag. Je hoeft niet te wachten${wiz ? ': vul het hieronder zelf in en ga door' : ', Bergop kijkt vanzelf of er iets bij komt'}.`));
}
// Komen er nog weinig trainingen binnen, dan kijkt de app elke minuut zolang je hem openhebt, en meteen als je terugkomt.
let actsAt = 0;
async function lookForActs(force = false) {
  if (document.visibilityState !== 'visible' || !fewActs() || !api || data.loading || Date.now() - actsAt < (force ? 10e3 : 55e3)) return;
  actsAt = Date.now(); const from = api; const before = data.acts.length;
  try {
    const list = await from.activities(addDays(today(), -120), today());
    if (from !== api || leaving || signedOut || !Array.isArray(list) || list.length === before) return;
    await loadData();
    if (!fewActs()) toast(state.setup ? 'Je ritten zijn binnen. Bergop heeft je antwoorden ingevuld.' : 'Je oude ritten zijn binnen. Je schema past zich vanaf maandag aan.');
  } catch { /* een volgende keer weer */ }
}

const pageName = (p) => (typeof p.title === 'function' ? p.title() : p.title);
// Een loper die er niet naast fietst: dan gaan de fietsvelden naar de achtergrond.
const runOnly = () => runGoal() && state.settings.bikeMode === 'none';
// Van niets naar een hele of halve marathon kost tijd. Dat zeggen we vooraf.
function tooSoon(km = Number(state.settings.eventKm) || 0) {
  const s = state.settings; const n = weeks()[0]?.total || 0;
  if (!runGoal() || s.runBase !== 'new' || !n) return null;
  if (km > 30 && n < 30) return `In ${n} weken van niet lopen naar een hele marathon is te snel: je kans op een blessure is dan groot. Kies liever ${n < 16 ? 'een 10 km' : 'een halve of een 10 km'}.`;
  if (km > 15 && n < 16) return `${n} weken is kort voor een eerste halve marathon. Kies liever een kortere afstand, of een loop later in het jaar.`;
  return null;
}

// Hetzelfde voor een loop onderweg: begin je net, dan is een lange loop na een paar weken te vroeg.
// Hoe lang je langste loop wordt op weg naar een loop, voor een fietser. Na die loop telt niet mee.
function crossTop(g) {
  const s = state.settings; if (!s.planStart) return '';
  const top = Math.max(0, ...season(s).filter((w) => w.toCross && w.end < g.date && daysBetween(w.start, g.date) < 63).flatMap((w) => generateWeek(w, s, 1).days).flatMap((d) => d.sessions).filter((x) => isRunFn(x.spec.fn)).map((x) => x.spec.min || 0));
  return top ? ` Je langste loop wordt ${fmtHours(top)}.${top < Number(g.km) * 6.25 * 0.5 ? ' Dat is kort voor deze afstand: loop hem rustig, of kies een loop later in het jaar.' : ''}` : '';
}
// Een fietser van wie Bergop geen lopen kent, begint met een halfuur: dan is een halve over een maand erg snel.
function midShortRun(km, date) {
  const s = state.settings; if (runGoal() || (s.runKm || (s.ranNow || s.ran)?.km || 0) >= 5 || !date) return false;
  return Math.floor(daysBetween(s.planStart > today() ? s.planStart : today(), date) / 7) < (km > 30 ? 16 : km > 15 ? 8 : km > 8 ? 4 : 0);
}
function midSoon(km, date) {
  const s = state.settings; if (s.runBase !== 'new' || !date || !(km > 0)) return false;
  const n = Math.floor(daysBetween(s.planStart > today() ? s.planStart : today(), date) / 7);
  return n < (km > 30 ? 30 : km > 15 ? 16 : km > 8 ? 8 : 0);
}

// Je drukke week heeft eigen dagen en tijden. Zolang je hier niets kiest, volgt hij je gewone week.
function busyField() {
  const s = state.settings; const run = runGoal(); const list = s.avail.kids.map((m) => Number(m) || 0); const free = s.avail.free.map((m) => Number(m) || 0); const wk = weekendOf(list);
  const save1 = (next) => { s.avail.kids = next; s.busyOwn = true; settingsChanged(); };
  const put = (i, m) => save1(list.map((x, d) => (d === i ? m : x))); const main = longDayOf(free) > 4 ? longDayOf(free) : 6;
  const weekend = (to) => { const next = [...list]; const keep = list[5] || list[6] ? longDayOf(list) : main; const m = list[keep] || busyMin(keep, free[keep] || 120); next[5] = next[6] = 0;
    if (to) next[keep] = m; if (to === 'both') next[11 - keep] = Math.min(m, 60); save1(next); };
  const total = list.reduce((a, b) => a + b, 0);
  return h('div', { class: 'field day-pick busy-pick', role: 'group', 'aria-labelledby': 'busy-q' }, h('span', { id: 'busy-q' }, `Je dagen in een drukke week${run || !inside() ? '' : ' (binnen)'}`),
    h('div', { class: 'day-group' }, h('small', { class: 'muted' }, 'Doordeweeks'), h('div', { class: 'daychips' }, [0, 1, 2, 3, 4].map((i) => h('button', { type: 'button', class: `daychip${list[i] ? ' on' : ''}`, 'aria-pressed': String(!!list[i]), 'aria-label': `${dayLong(addDays('2027-01-04', i))} in een drukke week`, onclick: () => put(i, list[i] ? 0 : busyMin(i, free[i] || 60)) }, h('span', { class: 'dc-d' }, dayNames[i]))))),
    h('div', { class: 'day-group' }, h('small', { class: 'muted' }, 'Weekend'), weekendChips(wk, weekend, true)),
    total ? timeFields(list, put, ' in een drukke week') : null,
    total ? h('p', { class: 'day-sum' }, h('b', {}, `Samen ${fmtHours(total)}.`), ` Naast je lange ${run ? 'loop' : 'rit'} zijn hooguit twee trainingen zwaar, de rest is rustig.`) : h('p', { class: 'hint' }, 'In een drukke week staat er nu geen training klaar.'),
    s.busyOwn ? h('button', { type: 'button', class: 'linkbtn', onclick: () => { s.busyOwn = false; s.avail.kids = free.map((m, i) => (m ? busyMin(i, m) : 0)); settingsChanged(); } }, 'Volg weer mijn gewone week') : null);
}
// Is het krap en is er een voorstel, dan is dat samen één blok.
function weekTalk() {
  const tight = tightLine(); const note = timeNote();
  if (tight && note?.matches('div.time-note')) { note.prepend(h('p', { class: 'tight' }, tight.textContent)); return h('div', { class: 'week-talk' }, note); }
  return h('div', { class: 'week-talk' }, tight, note);
}
function partWeek(must = []) { // kracht heeft een eigen stap in de wizard, en een eigen regel bij Instellen
  const s = state.settings;
  const kidsSel = h('select', { onchange: (e) => { s.kidsMode = e.target.value; settingsChanged(); } },
    [['never', 'Zelf aanwijzen in Week'], ['alternate', 'Om de week'], ['always', 'Altijd']].map(([v, l]) => h('option', { value: v, selected: s.kidsMode === v }, l)));
  const busy = () => (s.daysOpen ? null : busyField());
  const plainWeeks = wiz && s.kidsMode === 'never'; // in de wizard geen drukke weken, tenzij je die al had
  // Eerst de grote lijn; de rest staat onder één regel, voor wie dat wil. In de wizard en bij Instellen hetzelfde.
  return [
    dayField(), s.daysOpen ? null : weekTalk(), runGoal() ? bikeField() : wiz ? null : runField(), wiz ? null : must,
    plainWeeks && runGoal() ? null : h('details', { class: 'more' }, h('summary', {}, plainWeeks ? 'Ook hardlopen in je week?' : 'Drukke weken'),
      h('div', { class: 'fine' },
        plainWeeks ? null : busy(),
        plainWeeks ? null : sField('Wanneer is een week druk?', kidsSel, `Een drukke week heeft minder tijd${runGoal() || !inside() ? '' : ' en je traint binnen'}. In Week kun je elke week zelf omzetten.`),
        s.kidsMode === 'alternate' ? sField('Een maandag waarop een drukke week begint', sInp('kidsAnchor', 'date')) : null,
        runGoal() || !wiz ? null : runField(),
        wiz ? null : hoursOverview())),
    wiz ? must : null,
  ];
}

// Fietscomputer: automatisch uit je ritten, of zelf kiezen. Bij een Wahoo gaan oplopende
// blokken als trapjes, want Wahoo kent ze niet.
function headField() {
  const s = state.settings;
  const mode = s.headUnit || 'auto';
  const det = detectedHead();
  const detName = HEADS.find(([k]) => k === det)?.[1];
  const seg = h('div', { class: 'seg3 seg4', role: 'radiogroup', 'aria-label': 'Fietscomputer' },
    [['auto', 'Auto'], ['garmin', 'Garmin'], ['wahoo', 'Wahoo'], ['anders', 'Anders']].map(([k, l]) => h('button', {
      class: `segb${mode === k ? ' on' : ''}`, role: 'radio', 'aria-checked': mode === k ? 'true' : 'false',
      onclick: () => { if (mode !== k) { s.headUnit = k; settingsChanged(); setLastAutoSync(0); autoSync(); } },
    }, h('span', { class: 'segl' }, l))));
  const cur = headUnit();
  const how = !hasLink() && !state.demo ? 'Koppel eerst intervals.icu. Daarna leest je fietscomputer je trainingen uit je kalender daar.' : cur === 'wahoo'
    ? 'Koppel Wahoo in intervals.icu en zet "Upload planned workouts" aan. Dan staan je trainingen op je ELEMNT.'
    : cur === 'garmin'
      ? 'Zet in intervals.icu bij Garmin het versturen van geplande trainingen aan. Dan staan ze op je toestel.'
      : cur === 'karoo'
        ? 'Koppel je Karoo in intervals.icu, dan staan je trainingen erop.'
        : 'Je trainingen staan in je intervals.icu-kalender. Bij Settings, Connections zie je of je toestel ze kan ophalen.';
  return h('div', { class: 'field' }, h('span', {}, 'Fietscomputer'), seg,
    h('small', { class: 'muted' }, mode === 'auto'
      ? (detName ? `Herkend uit je ritten: ${detName}. ${how}` : hasLink() ? 'Na je eerste rit weet Bergop welke je hebt. Kiezen mag ook.' : 'Koppel eerst intervals.icu, dan herkent Bergop je fietscomputer.')
      : how));
}

// Kracht en core naast het fietsen: in de sportschool, thuis alleen de matoefeningen, of niet.
const GYM_MODES = [
  ['gym', 'Gym', 'Een krachtrondje langs de apparaten in de sportschool. Daarna 10 minuten matoefeningen voor buik, rug en billen. Dat helpt als het lang wordt.'],
  ['mat', 'Thuis', 'Alleen matoefeningen voor buik, rug en billen, een kwartier. In elke training staat hoe je ze doet.'],
  ['mix', 'Beide', 'De ene dag naar de gym, de andere thuis op de mat.'],
  ['none', 'Geen', 'Geen krachttraining of matoefeningen in je schema.'],
];
// Bij "Beide": per dag een knop die wisselt tussen niets, sportschool (gymDays) en thuis (matDays).
function mixDays() {
  const s = state.settings;
  if (!Array.isArray(s.matDays)) s.matDays = [];
  const stateOf = (i) => (s.gymDays.includes(i) ? 'gym' : s.matDays.includes(i) ? 'mat' : '');
  const next = { '': 'gym', gym: 'mat', mat: '' };
  const label = { '': 'niets', gym: 'Gym', mat: 'Thuis' };
  return h('div', { class: 'daychips' }, dayNames.map((dn, i) => {
    const cur = stateOf(i);
    return h('button', {
      class: `daychip${cur ? ` on ${cur}` : ''}`, 'aria-label': `${dayLong(addDays('2027-01-04', i))}: ${label[cur]}. Tik om te wisselen.`,
      onclick: () => {
        const n = next[cur];
        s.gymDays = s.gymDays.filter((x) => x !== i);
        s.matDays = s.matDays.filter((x) => x !== i);
        if (n === 'gym') s.gymDays = [...s.gymDays, i].sort();
        if (n === 'mat') s.matDays = [...s.matDays, i].sort();
        settingsChanged();
      },
    }, h('span', { class: 'dc-d' }, dn), h('span', { class: 'dc-w' }, cur === 'gym' ? 'Gym' : cur === 'mat' ? 'Thuis' : '–'));
  }));
}
// Op welke dagen kracht in een gewone week staat.
function gymLands() {
  const s = state.settings; if (!hasGoal() || otherPlan() || !s.gymDays?.length) return null;
  const w = weeks().find((x) => (state.demo ? x.end >= today() : x.start > today()) && !x.recovery && !x.mid && !x.after && !x.kids && !['race', 'taper'].includes(x.phase) && ![0, 1, 2, 3, 4, 5, 6].some((i) => freeDay(addDays(x.start, i)))); if (!w) return null;
  const on = weekPlan(w).days.filter((d) => d.sessions.some((x) => x.slot === 'gym')).map((d) => dow(d.date));
  return on;
}
// Vanaf nu kies je je krachtdagen zelf. Wie al een schema had, houdt de dagen waarop kracht meestal stond, vanaf volgende week.
function ownGym() {
  const s = state.settings; if (s.gymFix || state.demo || state.setup || !state.wizardDone || otherPlan() || !hasGoal()) return;
  if (!gymOwn() && ['gym', 'mat'].includes(s.gymMode)) return; // nog niets gekozen: dan blijft Bergop de beste dag zoeken
  const from = addDays(weekStart(today()), 7); const was = JSON.stringify(s);
  if (s.gymMode === 'none') { if (!s.gymPicked) { s.gymDays = []; s.matDays = []; } } else {
    const w = weeks().find((x) => x.start >= from && !x.recovery && !x.mid && !x.after && !x.kids && !['race', 'taper'].includes(x.phase) && ![0, 1, 2, 3, 4, 5, 6].some((i) => freeDay(addDays(x.start, i))));
    const on = (fn) => generateWeek(w, s, 1).days.filter((d) => d.sessions.some((x) => x.slot === 'gym' && (!fn || x.spec.fn === fn))).map((d) => d.d);
    if (w && s.gymMode === 'mix') [s.gymDays, s.matDays] = [on('gym'), on('mat')]; else if (w) s.gymDays = on();
  }
  s.gymFix = from; s.gymPicked = true; keepPast(was, false); cache.key = ''; store();
}
function gymField() {
  const s = state.settings; const landed = gymOwn() ? null : gymLands(); const days = landed?.length ? landed : s.gymDays; // nog niets gekozen: toon waar kracht echt komt
  const mode = s.gymOpen ? '' : s.gymMode || 'gym';
  const seg = h('div', { class: 'seg3 seg4', role: 'radiogroup', 'aria-labelledby': 'gym-q' }, GYM_MODES.map(([k, l]) => h('button', {
    class: `segb${mode === k ? ' on' : ''}`, role: 'radio', 'aria-checked': mode === k ? 'true' : 'false',
    onclick: () => { if (mode === k) return; if (landed?.length) s.gymDays = [...landed]; s.gymMode = k; s.gymOpen = false; s.gymFix ||= addDays(weekStart(today()), 7);
      // Beide: begin met van elk één, daarna wissel je zelf.
      if (k === 'mix' && !s.matDays?.length && s.gymDays?.length > 1) { s.matDays = s.gymDays.slice(1); s.gymDays = s.gymDays.slice(0, 1); }
      settingsChanged(); },
  }, h('span', { class: 'segl' }, l))));
  return [
    h('div', { class: 'field' }, h('span', { id: 'gym-q' }, 'Kracht en matoefeningen'), seg,
      mode ? h('small', { class: 'muted' }, GYM_MODES.find(([k]) => k === mode)?.[2]) : null),
    mode && mode !== 'none' && !s.daysOpen ? h('p', { class: 'hint gym-with' }, `Tip: kies liever niet de dag voor je lange ${runGoal() ? 'loop' : 'rit'} of een zware training.`) : null,
    mode === 'mix' ? h('div', { class: 'field' }, h('span', {}, 'Tik een dag: gym, thuis of niets'), mixDays(), h('small', { class: 'muted' }, s.gymDays.length || s.matDays?.length ? 'Eén of twee dagen is genoeg. Meer mag.' : `Tik de dagen aan die jou passen, één of twee is genoeg.${state.setup ? '' : ' Kies je niets, dan komt er geen kracht in je schema.'}`)) : null,
    !mode || mode === 'none' || mode === 'mix' ? null : h('div', { class: 'field' }, h('span', {}, mode === 'mat' ? 'Op welke dagen' : 'Gymdagen'),
      dayChips(mode === 'mat' ? 'Dagen voor matoefeningen' : 'Gymdagen', days, (x) => { s.gymDays = x; s.gymPicked = true; if (!state.setup) s.gymFix ||= addDays(weekStart(today()), 7); }), h('small', { class: 'muted' }, landed?.length && !state.setup ? 'Bergop zoekt nu elke week de beste dagen. Tik je zelf een dag aan of uit, dan blijven jouw dagen vast staan.' : days.length ? 'Jij kiest, elke dag mag. Het blijft extra: sla je een keer over, dan telt dat niet als gemist.' : `Tik de dagen aan die jou passen, één of twee is genoeg.${state.setup ? '' : ' Kies je niets, dan komt er geen kracht in je schema.'}`)),
  ];
}

// Fietsen naast een loopdoel: niet, op de dagen die overblijven, of op dagen die je zelf kiest.
function bikeField() {
  const s = state.settings;
  const mode = s.bikeMode || 'auto';
  const picked = s.bikeDays || [];
  const usable = s.avail[s.kidsMode === 'always' ? 'kids' : 'free'].flatMap((m, i) => (Number(m) >= 30 ? [i] : []));
  const fewRuns = usable.length > 2 && usable.some((i) => picked.includes(i)) && usable.filter((i) => !picked.includes(i)).length < 3;
  const weekendGone = [5, 6].every((i) => picked.includes(i) || !(Number(s.avail.free[i]) >= 30)) && [5, 6].some((i) => picked.includes(i));
  return [
    h('div', { class: 'field' }, h('span', {}, 'Wil je ook fietsen?'),
      h('div', { class: 'seg3', role: 'radiogroup', 'aria-label': 'Wil je ook fietsen?' }, [['none', 'Nee'], ['auto', 'Bergop kiest'], ['days', 'Ik kies']].map(([v, l]) => h('button', {
        class: `segb${mode === v ? ' on' : ''}`, role: 'radio', 'aria-checked': mode === v ? 'true' : 'false',
        onclick: () => { if (mode !== v) { s.bikeMode = v; settingsChanged(); } },
      }, h('span', { class: 'segl' }, l)))),
      h('small', { class: 'muted' }, {
        none: 'Alleen lopen; de andere dagen zijn rust. Heb je een fietstocht als tussendoel, dan komt er in de weken ervoor wel één rit per week bij. Los ruilen kan altijd: kies bij een loop "Liever fietsen".',
        auto: 'Bergop kiest de dagen: je krijgt een rustige rit erbij, of in plaats van een rustige loop. Zo bouw je conditie op zonder extra klappen.',
        days: 'Je fietst rustig op de dagen die je kiest. Lopen gaat voor: er blijven altijd minstens twee loopdagen over.',
      }[mode])),
    mode === 'days' ? h('div', { class: 'field' }, h('span', {}, 'Op welke dagen fiets je?'),
      dayChips('Fietsdagen', picked, (x) => { s.bikeDays = x; }),
      !picked.length ? h('small', { class: 'muted' }, 'Kies minstens één dag, anders staat er alleen lopen in je plan.')
        : weekendGone ? h('small', { class: 'muted' }, 'Je lange duurloop heeft een weekenddag nodig. Op die dag loop je, ook al koos je hem als fietsdag.')
          : fewRuns ? h('small', { class: 'muted' }, 'Zo houd je twee loopdagen over en valt je tempoloop vaak weg. Kies een fietsdag minder, of vul hierboven bij een extra dag minuten in.') : null) : null,
  ];
}

// Hardlopen: vaste loopdagen, waarop een rustige loop de rustige rit vervangt.
function runField() {
  const s = state.settings;
  const on = !!s.runOn;
  const seg = (label, opts, cur, pick) => h('div', { class: `seg3${opts.length === 2 ? ' seg2' : ''}`, role: 'radiogroup', 'aria-label': label }, opts.map(([v, l]) => h('button', {
    class: `segb${cur === v ? ' on' : ''}`, role: 'radio', 'aria-checked': cur === v ? 'true' : 'false',
    onclick: () => { if (cur !== v) { pick(v); settingsChanged(); } },
  }, h('span', { class: 'segl' }, l))));
  return [
    h('div', { class: 'field' }, h('span', {}, 'Vaste loopdagen'),
      seg('Vaste loopdagen', [[true, 'Ja'], [false, 'Nee']], on, (v) => { s.runOn = v; }),
      h('small', { class: 'muted' }, on
        ? 'Een rustige loop komt in de plaats van een rustige rit. Je traint dus niet vaker. Staat er die dag geen rustige rit, dan schuift hij naar een dag waar dat wel zo is, of vervalt hij die week.'
        : 'Af en toe lopen kan altijd: kies bij een training "Liever lopen".')),
    on ? h('div', { class: 'field' }, h('span', {}, 'Op welke dagen'),
      dayChips('Loopdagen', s.runDays, (x) => { s.runDays = x; })) : null,
    on ? h('div', { class: 'field' }, h('span', {}, 'Hoe lang'),
      seg('Hoe lang', RUN_MINS.map((m) => [m, `${m} min`]), Number(s.runMin) || 30, (v) => { s.runMin = v; })) : null,
    on && inj() ? h('p', { class: 'hint' }, `Let op met je ${inj()}: lopen geeft meer klappen dan fietsen. Loop alleen als het zonder pijn gaat.`) : null,
  ];
}

// Week omzetten naar druk of vrij. Wijkt het af van je ritme, dan bewaart de app het per week.
function setBusy(w, busy) {
  const s = state.settings; const was = JSON.stringify(s);
  if (busy === w.kids) return;
  const held = s.weekWas?.start === w.start;
  // Wissel je halverwege de week, dan blijven de dagen die al voorbij zijn zoals ze waren:
  // die leggen we vast, zodat alleen vandaag en later meeveranderen.
  const t = today();
  for (const day of weekPlan(w).days) {
    if ((day.date >= t && !day.sessions.some((x) => statusOf(day.date, x)[0] === 'gedaan')) || state.overrides[day.date]) continue;
    const of = (slot) => day.sessions.find((x) => x.slot === slot)?.spec || null;
    state.overrides[day.date] = { ride: of('ride'), gym: of('gym'), frozen: true };
  }
  s.busyWeeks = { ...(s.busyWeeks || {}) };
  const base = season({ ...s, busyWeeks: {} }).find((x) => x.start === w.start)?.kids ?? false;
  if (busy === base) delete s.busyWeeks[w.start]; else s.busyWeeks[w.start] = busy;
  if (held) { s.weekWas = null; if (state.late) state.late.now = true; } // je kiest nu zelf hoe deze week wordt
  pinRest(was); if (w.start <= t) keepPast(was);
  save(); cache.key = '';
  if (busy) toast(busyGrows(w) ? 'Deze week volgt je eigen drukke dagen.' : busyLess(weekFor(weeks(), w.start)) || s.kidsMode === 'always' ? `Minder uren deze week${runGoal() || !inside() ? '' : ', en binnen'}${w.idx < 4 || runGoal() || w.recovery ? '' : ', soms wat feller'}` : `Deze week is al kort. Er verandert ${runGoal() || !inside() ? 'bijna niets' : 'weinig, je ritten zijn wel binnen'}.`); log('week', `Week ${w.number}: ${busy ? 'drukke week' : 'gewone week'}`);
  render(); setLastAutoSync(0); autoSync();
}
// Koos je zelf je drukke dagen, dan kan zo'n week ook even lang of langer zijn dan een gewone.
function busyGrows(w) {
  if (!state.settings.busyOwn) return false;
  const sum = (kids) => generateWeek({ ...w, kids }, state.settings, levelFor(w)).days.reduce((n, d) => n + d.sessions.filter((y) => y.slot === 'ride' && y.spec.fn !== 'event').reduce((a, y) => a + make(y.spec).minutes, 0), 0);
  return sum(true) >= sum(false);
}
// De dagen van een drukke week zoals ze in een gewone week zouden zijn, met herstel en extra's van dan.
function calmDays(w) {
  const gone = season({ ...state.settings, weekWas: null, busyWeeks: { ...state.settings.busyWeeks, [w.start]: false } }).find((x) => x.start === w.start) || w;
  return generateWeek(gone, state.settings, levelFor(gone)).days;
}
// Hoeveel korter je drukke week is dan dezelfde week zonder drukte.
function busyLess(w) {
  if (!w.kids || state.settings.kidsMode === 'always') return null;
  const sum = (x) => weekPlan(x).days.reduce((n, d) => n + d.sessions.filter((y) => y.slot === 'ride' && y.spec.fn !== 'event').reduce((a, y) => a + make(y.spec).minutes, 0), 0);
  const plain = calmDays(w).reduce((n, d) => n + d.sessions.filter((y) => y.slot === 'ride' && y.spec.fn !== 'event').reduce((a, y) => a + make(y.spec).minutes, 0), 0);
  const less = r5(plain - sum(w)); return less >= 15 ? h('p', { class: 'small muted busy-less' }, `${fmtHours(less)} minder dan in een gewone week.`) : null;
}
// Wat je tussendoel met deze week doet, in één zin.
function midLine(w) {
  const next = addDays(w.midGoal.date, 1); const nw = weekFor(weeks(), next); const nd = nw && weekPlan(nw).days.find((x) => x.date === next);
  const after = `De dag erna is ${nd?.sessions.some((x) => x.slot === 'ride') ? 'actief herstel' : 'rustig'}.`;
  if (!w.swap) return dow(w.midGoal.date) < 2 ? `${after.replace('erna', 'na je tussendoel')} Daarna ga je rustig verder.` : `Lichte week, zodat je fris start. ${after}`;
  const long = runGoal() ? 'lange duurloop' : 'lange rit'; const name = w.midGoal.name;
  if (w.recovery) return `${name} valt in je herstelweek. ${after}`;
  return dow(w.midGoal.date) >= 4 ? `${name} komt in de plaats van je ${long}. ${after}` : after.replace('erna', `na ${name}`);
}
// Op weg naar een halve marathon staat er soms een lange loop op de plek van je lange rit.
function longLoop(w) {
  if (runGoal() || !w.toCross) return 0;
  const all = weekPlan(w).days.flatMap((d) => d.sessions).map((x) => x.spec);
  return all.some((x) => x.fn === 'long') ? 0 : Math.max(0, ...all.filter((x) => x.fn === 'runlong').map((x) => x.min || 0));
}
// Met goud: in de zwaarste weken staat kracht er één keer in, en één keer zijn zaterdag en zondag allebei stevig.
const ONE_GYM = 'Eén keer kracht, dan blijven je benen fris. Vaker mag.';
function oneGymText(w) {
  const { days } = weekPlan(w); const duo = days.some((d) => d.sessions.some((x) => x.spec.duo && x.spec.fn === 'sweetspot'));
  const gym = days.some((d) => d.matGym) ? 'Deze week matoefeningen in plaats van gewichten. Zo houd je frisse benen voor je lange rit. Toch naar de gym mag altijd.' : days.some((d) => d.oneGym) ? ONE_GYM : days.some((d) => d.tipGym) && w.start <= today() ? 'Tip: één keer kracht is deze week genoeg. Een keer overslaan mag gerust.' : '';
  return [duo ? 'Zaterdag en zondag zijn allebei stevig: zo leer je rijden op vermoeide benen.' : '', gym].filter(Boolean).join(' ');
}
// Na een zwaar tussendoel is de week soms lichter, en soms alleen het begin ervan. Zeg wat er echt staat.
function afterText(w, all, i) {
  const sum = (x) => weekPlan(x).days.flatMap((d) => d.sessions).reduce((n, y) => n + (y.slot === 'ride' && y.spec.fn !== 'event' ? y.spec.min || 0 : 0), 0);
  const usual = Math.max(0, ...all.slice(Math.max(0, i - 5), i - 1).filter((x) => !x.mid && !x.recovery).map(sum)); const what = all[i - 1].midGoal.sport === 'Run' ? 'loop' : 'tocht';
  // Kracht haalt Bergop niet weg: de tip zegt dat één keer genoeg is, overslaan doe je zelf.
  const gym = weekPlan(w).days.filter((d) => d.sessions.some((x) => x.spec.fn === 'gym')); const own = gym.filter((d) => d.date < addDays(w.start, 2));
  const light = gym.length > 1 ? ` Tip: één keer kracht is deze week genoeg.${own.length ? ` Die van ${dayLong(own[0].date)} kun je het best overslaan.` : ' Een keer overslaan mag gerust.'}` : own.length ? ` Houd je kracht op ${dayLong(own[0].date)} licht.` : '';
  if (w.phase === 'race') return `Rustig aan deze week, na je ${what}. Zo sta je zo fris mogelijk aan de start.`;
  const hard = weekPlan(w).days.some((d) => d.sessions.some((x) => x.slot === 'ride' && !isLongFn(x.spec.fn) && x.spec.fn !== 'event' && hardFn(x.spec.fn, x.spec.phase)));
  return sum(w) <= usual * 0.9 && !hard ? `Deze week is rustiger, na je ${what}.${['taper', 'race'].includes(all[i + 1]?.phase) ? '' : ' Daarna bouw je weer op.'}` : `Tot woensdag doe je rustig aan, na je ${what}. Daarna volgt je gewone week.${light}`;
}
function crossName(w) {
  const g = midGoals(state.settings).filter((m) => m.sport === 'Run' && m.date > w.end).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  return g ? `, op weg naar je loop op ${dateNice(g.date)}` : '';
}
// De klim van je week: elke dag stijgt zoveel als je traint, en je ruit staat bij wat je al deed. Vink je iets af, dan rijdt hij verder.
let slopeWas = null; let weekTick = 0;
function weekSlope(w, mins7, share) { // share: per dag het deel dat je deed; een dag die je oversloeg blijft bleek
  const big = innerWidth >= 1000; const W = big ? 960 : 362; const H = big ? 104 : 58; const x0 = big ? 0 : 10; const base = H - 3; const sum = mins7.reduce((a, b) => a + b, 0) || 1; const dx = (W - 2 * x0) / 7; const y = (f) => base - 8 - f * (H - 26);
  let n = 0; const P = [[x0, 0], ...mins7.map((m, i) => [x0 + (i + 1) * dx, (n += m) / sum])]; const at = (x) => { const i = Math.max(1, P.findIndex((q) => q[0] >= x)); const [a, b] = [P[i - 1], P[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); };
  const last = share.findLastIndex((v) => v > 0); const to = last < 0 ? x0 : x0 + (last + share[last]) * dx; // je ruit staat bij het laatste wat je deed
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'wk-slope', 'aria-hidden': 'true' });
  const fills = () => mins7.map((m, i) => { const [a, b] = [P[i], P[i + 1]]; return svgEl('path', { class: `mtn-w w${!m ? 1 : m < 50 ? 2 : m < 80 ? 3 : m < 150 ? 4 : 5}`, d: `M${a[0].toFixed(1)} ${base}V${y(a[1]).toFixed(1)}L${b[0].toFixed(1)} ${y(b[1]).toFixed(1)}V${base}Z` }); });
  const did = share.map((v, i) => [i, v]).filter(([, v]) => v > 0).map(([i, v]) => ({ a: x0 + i * dx, b: x0 + (i + v) * dx, box: svgEl('rect', { x: x0 + i * dx, y: 0, height: H, width: 0 }) })); const line = (from, to) => `M${from.toFixed(1)} ${y(at(from)).toFixed(1)}${P.filter((q) => q[0] > from && q[0] < to).map((q) => `L${q[0].toFixed(1)} ${y(q[1]).toFixed(1)}`).join('')}L${to.toFixed(1)} ${y(at(to)).toFixed(1)}`;
  const done = svgEl('path', { class: 'wk-line done' }); const me = svgEl('path', { class: 'mtn-me', d: 'M0 -8L8 0L0 8L-8 0Z' });
  svg.append(svgEl('clipPath', { id: 'wk-upto' }, ...did.map((q) => q.box)), svgEl('g', { class: 'wk-todo' }, ...fills()), svgEl('g', { 'clip-path': 'url(#wk-upto)' }, ...fills()), svgEl('path', { class: 'wk-line', d: line(x0, W - x0) }), done, me);
  const put = (x) => { const on = did.map((q) => [q, Math.min(q.b, x)]).filter(([q, b]) => b > q.a + 0.05); did.forEach((q) => q.box.setAttribute('width', Math.max(0, Math.min(q.b, x) - q.a))); done.setAttribute('d', on.map(([q, b]) => line(q.a, b)).join('')); me.setAttribute('transform', `translate(${x.toFixed(1)} ${y(at(x)).toFixed(1)})`); };
  const now = Date.now(); const ticked = now - weekTick < 1500; weekTick = 0;
  if (slopeWas?.week !== w.start) slopeWas = { week: w.start, from: to, to, at: 0 }; else if (Math.abs(slopeWas.to - to) > 0.5) slopeWas = { week: w.start, from: to > slopeWas.to ? slopeWas.to : to, to, at: now + (ticked ? 350 : 0) };
  if (ticked) requestAnimationFrame(() => { const box = svg.closest('.wk-sum'); if (box && box.getBoundingClientRect().top < 0) scrollTo({ top: box.getBoundingClientRect().top + scrollY - 70, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }); // vinkte je onderaan iets af, dan zie je je ruit toch rijden
  const run = slopeWas; const part = () => Math.max(0, Math.min(1, (Date.now() - run.at) / CHEER));
  if (part() < 1 && run.from !== to && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const step = () => { const q = part(); put(run.from + (to - run.from) * (1 - (1 - q) ** 3)); if (q < 1) requestAnimationFrame(step); }; step(); setTimeout(() => put(to), CHEER + 420);
  } else put(to);
  if (w.start > today() || last < 0) me.remove(); // nog niets gedaan: dan sta je nog nergens op deze klim
  return svg;
}
function busyToggle(w) {
  const brief = (w.kids ? calmDays(w) : weekPlan(w).days).some((d) => d.sessions.some((x) => x.spec.fn === 'long' && x.spec.min < 60)); // onder een uur heet hij geen lange rit
  return h('div', { class: 'seg3 seg2 busy', role: 'radiogroup', 'aria-label': 'Soort week' },
    [[false, 'Gewone week', w.mid || w.recovery || (brief && !runGoal() && !longLoop(w)) ? 'je gewone tijd' : runGoal() ? 'tijd voor een lange duurloop' : longLoop(w) ? 'tijd voor een lange loop' : 'tijd voor een lange rit'], [true, 'Drukke week', busyGrows(w) ? 'je eigen drukke dagen' : `korter${runGoal() || !inside() ? '' : ', binnen'}${w.idx < 4 || runGoal() || w.recovery ? '' : ', soms feller'}`]].map(([v, l, hint]) => h('button', {
      class: `segb${w.kids === v ? ' on' : ''}`, role: 'radio', 'aria-checked': w.kids === v ? 'true' : 'false', onclick: () => setBusy(w, v),
    }, h('span', { class: 'segl' }, l), h('span', { class: 'segh' }, hint))));
}

// Hoeveel uur je per fase traint, uit het echte plan: zo zie je waar de uren vandaan komen.
function hoursOverview() {
  const all = weeks();
  if (!all.length) return null;
  const rows = {};
  let gym = 0; let gymWeeks = 0; let run = 0; // run: de tweede sport, dus fietsen bij een loopdoel
  for (const w of all) {
    if (w.recovery || w.mid || w.after || w.phase === 'race' || w.end < today() || weekPlan(w).days.some((d) => d.free)) continue; // voorbije weken hadden misschien andere uren, en feestweken staan er apart onder
    let min = 0; let g = 0;
    for (const day of weekPlan(w).days) for (const x of materialize(day)) {
      if (x.slot === 'ride' && x.kind !== 'event' && (x.sport === 'Run') !== runGoal()) run += x.minutes;
      else if (x.slot === 'ride' && x.kind !== 'event') min += x.minutes;
      else if (x.kind === 'gym' || x.kind === 'mat') g += x.minutes;
    }
    gym += g; gymWeeks++;
    (rows[w.phase] ||= { kids: [], free: [] })[w.kids ? 'kids' : 'free'].push(min);
  }
  const gymAvg = gymWeeks ? Math.round(gym / gymWeeks / 15) * 15 : 0;
  const runAvg = gymWeeks ? Math.round(run / gymWeeks / 5) * 5 : 0;
  const hasMid = all.some((w) => w.toMid);
  const hasBusy = all.some((w) => w.kids);
  if (!gymWeeks) return null;
  const span = (arr) => {
    if (!arr.length) return '–';
    const lo = r5(Math.min(...arr)); const hi = r5(Math.max(...arr));
    return lo === hi ? fmtHours(lo) : `${fmtHours(lo)} tot ${fmtHours(hi)}`;
  };
  const s = state.settings;
  return h('div', { class: 'hours' },
    h('div', { class: 'sec-h' }, h('h3', {}, runGoal() ? 'Zo veel loop je per week' : 'Zo veel fiets je per week'), infoBtn('hours')),
    h('table', { class: 'hours-t' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Fase'), hasBusy ? h('th', {}, 'Drukke week') : null, s.kidsMode !== 'always' ? h('th', {}, 'Gewone week') : null)),
      h('tbody', {}, Object.keys(PHASES).filter((p) => rows[p]).map((p) => h('tr', {},
        h('td', {}, h('i', { class: `ph-dot ph-${p}`, 'aria-hidden': 'true' }), PHASES[p].name),
        hasBusy ? h('td', {}, span(rows[p].kids)) : null,
        s.kidsMode !== 'always' ? h('td', {}, span(rows[p].free)) : null)))),
    h('p', { class: 'hint' }, [
      runAvg ? `${runGoal() ? 'Fietsen' : 'Hardlopen'}: gemiddeld ${fmtHours(runAvg)} per week. ` : '',
      hasMid && !runGoal() ? 'De hoogste waarde in een fase komt vaak uit de weken voor een tussendoel: dan groeit de lange rit naar die tocht toe. ' : '',
      'Herstelweken tellen hier niet mee. In een week met feestdagen train je minder.'].join('')));
}

// Instellen is een kort menu; elk onderwerp heeft een eigen scherm. Achter elk onderwerp
// staat je keuze van nu, zodat je niet hoeft te openen om te kijken.
let setPage = null; // het open onderwerp, of null voor het menu
let menuY = 0;

const TRAINER_APPS = { mywhoosh: 'MyWhoosh', zwift: 'Zwift', rouvy: 'ROUVY' };
const weekSum = () => {
  const s = state.settings;
  const total = (type) => fmtHours(s.avail[type].reduce((a, b) => a + (Number(b) || 0), 0));
  const gym = noGym(s) ? '' : s.gymMode === 'mat' ? ', matoefeningen komen erbij' : ', kracht komt erbij';
  return (s.kidsMode === 'alternate' ? `Gewone week ${total('free')}, drukke week ${total('kids')}` : `${total(s.kidsMode === 'always' ? 'kids' : 'free')} per week`) + gym;
};
// Alle feestdagen van het komende jaar, op volgorde: aangevinkt is vrij.
function holidayList() {
  const s = state.settings; const t = today(); const train = s.holidayTrain || []; const seen = new Set();
  const days = [...Array(400).keys()].map((i) => addDays(t, i)).map((d) => ({ d, name: freeDay(d)?.name })).filter((x) => x.name && !seen.has(x.name) && seen.add(x.name));
  return h('div', { class: 'holi-list', role: 'group', 'aria-label': 'Op welke feestdagen ben je vrij?' }, days.map(({ d, name }) => h('label', { class: 'check' },
    h('input', { type: 'checkbox', checked: !train.includes(name), onchange: (e) => setHolidays(true, e.target.checked ? train.filter((x) => x !== name) : [...train, name]) }), h('span', {}, `${cap(name)} `, h('small', { class: 'muted' }, dateFull(d), train.includes(name) ? `, ${dayHas(d)}` : null)))));
}
// Wat er op een feestdag komt als je gewoon traint. Staat er niets, dan zeggen we dat ook.
function dayHas(d) {
  const min = weekFor(weeks(), d) ? dayPlan(d).sessions.reduce((n, x) => n + (x.minutes || x.spec?.min || 0), 0) : 0;
  return min ? `${fmtHours(min)} training` : 'geen training in je schema';
}
function partFeest() {
  const s = state.settings;
  return [otherPlan() ? null : [
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.holidays === true, onchange: (e) => setHolidays(e.target.checked) }), ' Houd feestdagen vrij'),
    h('p', { class: 'hint' }, 'Op deze dagen staat er dan niets in je schema. Een tocht of wedstrijd die je koos, blijft staan.'),
    s.holidays ? h('details', { class: 'more' }, h('summary', {}, 'Kies je vrije dagen'), h('p', { class: 'small muted' }, 'Haal het vinkje weg bij een dag waarop je gewoon wilt trainen.'), holidayList(), h('p', { class: 'small muted' }, 'Ben je vrij met Pasen of Pinksteren, dan kun je zelf een extra rit of loop toevoegen.')) : null],
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.feest !== false, onchange: (e) => { s.feest = e.target.checked; settingsChanged(); } }), ' Kleur mee met feestdagen'),
    h('p', { class: 'hint' }, 'Met kerst, oud en nieuw en Pasen krijgt de bovenkant van Vandaag een feestelijke tint en een groet.')];
}
const SET_PAGES = {
  planner: { title: 'Wie maakt je trainingen', body: partPlanner, sum: () => (otherPlan() ? cap(planApp()) : 'Bergop') },
  goal: { title: 'Doel', info: 'goal', body: partGoal,
    sum: () => (hasGoal() ? `${mainGoal().short}, ${dateNice(state.settings.eventDate)}` : 'Nog niet gekozen') },
  mids: { title: 'Tussendoelen', info: 'mids', body: partMids,
    sum: () => (state.settings.mids || []).filter((g) => g.name).map((g) => (g.km ? `${g.name} ${kmText(g.km)} km` : g.name)).join(', ') || 'Geen' },
  week: { title: 'Week en tijd', info: 'week', body: partWeek, sum: weekSum },
  gym: { title: 'Kracht', info: 'gym', body: () => [((x) => (x ? h('div', { class: 'facts gym-facts' }, x) : null))(gymExtra('')), gymField()],
    sum: () => { const s = state.settings; const n = new Set([...((gymOwn() ? null : gymLands()) || s.gymDays || []), ...(s.gymMode === 'mix' ? s.matDays || [] : [])]).size;
      return noGym(s) || !n ? 'Geen' : `${{ gym: 'Gym', mat: 'Thuis', mix: 'Gym en thuis' }[s.gymMode]}, ${n} keer per week`; } },
  fit: { title: 'Hoe fit je nu bent', body: () => [runGoal() ? runBaseField() : rideBaseField(), state.settings.grow ? pauseField() : null], sum: () => (runGoal() ? RUN_LEVELS.find(([k]) => k === state.settings.runBase)?.[3] || 'Hoeveel je nu loopt' : state.settings.grow ? (RIDE_NOW[state.settings.rideBase] ? `${RIDE_NOW[state.settings.rideBase][0]} sport per week` : 'Hoeveel je nu sport, en je langste rit') : RIDE_LEVELS.find(([k]) => k === state.settings.rideBase)?.[1] || 'Hoeveel je nu fietst') },
  injury: { title: 'Blessure', info: 'injury', body: partInjury, sum: () => Inj() || 'Geen' },
  watch: { title: 'Horloge en kalender', body: partWatch, sum: () => (!hasLink() && !state.demo ? 'Je trainingen op je horloge' : state.settings.autoSync === false ? 'Kalender staat uit' : 'Je trainingen komen vanzelf in je kalender') },
  trainer: { title: 'Je fiets en trainer', info: 'trainer', body: partTrainer,
    sum: () => !inside() ? 'Zonder trainer, alles buiten' : [TRAINER_APPS[state.settings.trainerApp] || 'Geen trainerapp', state.settings.rouvyToo && state.settings.trainerApp !== 'rouvy' ? 'ook ROUVY' : null].filter(Boolean).join(', ') },
  link: { title: 'Koppeling met intervals.icu', info: 'link', body: partLink, open: true,
    sum: () => (state.demo ? 'Demo staat aan' : hasLink() ? `Gekoppeld${state.athleteName ? ` als ${state.athleteName}` : ''}` : state.keyGone ? 'Log opnieuw in' : 'Nog niet gekoppeld') },
  body: { title: () => (runGoal() ? 'Gewicht en FTP' : 'FTP en gewicht'), info: 'ftp', body: partBody, sum: () => (runGoal() ? (weightNow() ? `${num(weightNow().value, 1)} kg` : 'Mag leeg blijven') : ftp() ? `FTP ${ftp()} W` : 'FTP nog niet bekend') },
  name: { title: 'Hoe de coach je noemt', body: partName, sum: () => callName() || 'Nog geen naam' },
  feest: { title: 'Feestdagen', body: partFeest, sum: () => [state.settings.holidays && !otherPlan() ? ((n) => (n ? `Vrij, behalve ${n} ${n === 1 ? 'dag' : 'dagen'}` : 'Vrij in je schema'))((state.settings.holidayTrain || []).length) : null, state.settings.feest === false ? null : 'feestkleuren aan'].filter(Boolean).join(', ').replace(/^f/, 'F') || 'Uit' },
  widget: { title: 'Widget op je telefoon', info: 'widget', body: partWidget, sum: () => 'Je training op je beginscherm' },
  rules: { title: 'Regels van de coach', body: partRules, open: true, sum: () => 'Zo past de coach je plan aan' },
  backup: { title: 'Kopie van je gegevens', body: partBackup, sum: () => 'Bewaren of terugzetten' },
  wipe: { title: 'Alles wissen', body: partWipe, sum: () => 'Opnieuw beginnen' },
};

// Een onderwerp staat in de geschiedenis van de browser: terugvegen brengt je naar het menu.
function openSet(key) {
  menuY = window.scrollY;
  // Ging je via de onderbalk weg uit een ander onderwerp, dan staat dat er nog: neem die plek over, anders brengt "terug" je daarheen.
  if (history.state?.set) { setHere({ ...history.state, tab, set: key }); history.replaceState(here, ''); } else pushHere({ tab, set: key });
  showSet(key);
}
function closeSet() {
  if (history.state?.set) history.back(); else showSet(null);
}
function showSet(key) {
  const from = setPage;
  document.activeElement?.blur?.(); // een veld waar je nog in stond, bewaart zo eerst zijn waarde
  setPage = key; render();
  if (key) $main.querySelector('.set-head h2')?.focus({ preventScroll: true });
  else { window.scrollTo(0, menuY); $main.querySelector(`[data-set="${from}"]`)?.focus({ preventScroll: true }); }
}
// Een open venster en elke stap in de wizard zijn ook een plek in de geschiedenis: "terug" sluit het venster of brengt je naar de vorige vraag.
// Sloot je het venster zelf, dan staat die plek er nog; daar gaat "terug" vanzelf aan voorbij.
function pushHere(x) { setHere(x); history.pushState(x, ''); }
const pushOver = () => pushHere({ tab, ...(setPage ? { set: setPage } : {}), over: true });
function modal(d) { d.showModal(); pushOver(); }

const chevron = (d) => svgEl('svg', { viewBox: '0 0 24 24', width: 20, height: 20, 'aria-hidden': 'true' },
  svgEl('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
const SET_ICONS = {
  planner: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', mids: 'M6 21V4M6 5h11l-2.5 3.5L17 12H6', week: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', gym: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12', feest: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.700 19.400l1.200-6L3.400 9.300l6-.7z',
  rules: 'M5 4h14v16H5zM8.500 9h7M8.500 13h7M8.500 17h4', again: 'M5 12a7 7 0 1 0 2.200-5.100M5 4v4h4', fit: 'M3 12h4l2.500-6 4 12 2.500-6h5', body: 'M13 3L5 14h6l-1 7 8-11h-6z', injury: 'M4.700 13l8.300-8.300a4.450 4.450 0 0 1 6.300 6.300L11 19.300A4.450 4.450 0 0 1 4.700 13zM8.800 8.900l6.300 6.300', name: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500',
  link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.700 5.700L12 17', trainer: 'M6 20a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M18 20a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M6 16.500L10 9h5l3 7.500M10 9l3.500 7.500M15 9l-.5-3H17', watch: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M9 7.500L9.500 3h5l.5 4.500M9 16.500l.5 4.500h5l.5-4.500M12 10v2.200l1.500 1',
  widget: 'M7 3h10v18H7zM10 7h4v4h-4zM11 18h2', backup: 'M12 4v10M8 10l4 4 4-4M5 19h14', wipe: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', goal: 'M6 21V4M6 5h11v7H6',
}; // klein tekentje voor elke regel, zodat je hem sneller terugvindt
const setIcon = (key) => (SET_ICONS[key] ? svgEl('svg', { viewBox: '0 0 24 24', class: 'set-i', 'aria-hidden': 'true' }, svgEl('path', { d: SET_ICONS[key], fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) : null);
const setRow = (title, sum, attrs, icon = attrs['data-set']) => h('button', { class: 'set-row', ...attrs }, setIcon(icon),
  h('span', { class: 'set-t' }, title), h('span', { class: 'set-s' }, sum), chevron('M9 5l7 7-7 7'));
const setGroup = (title, ...rows) => h('section', { class: 'sec set-group' }, h('h2', {}, title), h('div', { class: 'set-list' }, rows));

// Op een laptop staan het menu en het onderwerp naast elkaar.
const wideSet = () => innerWidth >= 1180;
function viewSettings() {
  if (wideSet()) { setPage ||= otherPlan() ? 'planner' : 'goal'; return [h('div', { class: 'set-split' }, h('div', { class: 'set-menu' }, setMenu()), h('div', { class: 'set-pane' }, viewSetPage(setPage)))]; }
  return setPage ? viewSetPage(setPage) : setMenu();
}
function setMenu() {
  const row = (key) => setRow(pageName(SET_PAGES[key]), SET_PAGES[key].sum(), { 'data-set': key, ...(wideSet() && setPage === key ? { 'aria-current': 'page' } : {}), onclick: () => openSet(key) });
  const inst = installBar({ always: true, cls: 'plain' }); const s = state.settings;
  const sign = !otherPlan() && hasGoal() ? h('button', { type: 'button', class: 'goal-sign', 'data-set': 'goal', ...(wideSet() && setPage === 'goal' ? { 'aria-current': 'page' } : {}), 'aria-label': `Doel: ${s.eventName}, ${SET_PAGES.goal.sum()}`, onclick: () => openSet('goal') },
    goalBoardArt(), h('span', { class: 'set-t' }, 'Doel'), h('b', {}, mainGoal().short), h('span', {}, [dateNice(s.eventDate), s.eventKm ? `${kmText(s.eventKm)} km` : null].filter(Boolean).join(', ')), chevron('M9 5l7 7-7 7')) : null; // je doel als het bord dat ook op je berg staat
  return [
    sign, setGroup('Je plan', otherPlan() ? row('planner') : null, sign ? null : row('goal'), otherPlan() ? null : [row('week'), row('gym')], row('mids'), row('feest'), otherPlan() ? null : [row('rules'), row('planner')],
      state.demo ? null : setRow('Loop de vragen opnieuw door', 'Korte stappen, met uitleg', { onclick: openWizard }, 'again')),
    setGroup('Over jou', otherPlan() ? null : row('fit'), row('body'), row('injury'), row('name')),
    setGroup('App en account', row('link'), otherPlan() ? null : [runOnly() ? null : row('trainer'), row('watch'), row('widget')], state.demo ? null : [row('backup'), row('wipe')]),
    inst ? card('Op je beginscherm', inst) : null,
    state.demo ? card('Demo', sField('Doe alsof het vandaag is', h('input', { type: 'date', value: state.demoToday, onchange: (e) => { state.demoToday = e.target.value; save(); loadData(); } }))) : null,
    h('p', { class: 'muted small center' }, data.loadedAt ? `Bijgewerkt ${data.loadedAt.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}` : ''),
  ];
}

function viewSetPage(key) {
  const p = SET_PAGES[key];
  const body = h('div', { class: 'set-body' }, p.body());
  // In de demo staan de instellingen vast (grijs, niet aan te klikken); de koppeling
  // blijft open, want koppelen is ook een weg uit de demo.
  const locked = state.demo && !p.open;
  if (locked) { body.inert = true; body.classList.add('demo-lock'); }
  return [
    wideSet() ? null : h('button', { class: 'set-back', onclick: closeSet }, chevron('M15 5l-7 7 7 7'), 'Instellen'),
    h('section', { class: 'sec set-page' },
      h('div', { class: 'sec-h set-head' }, h('h2', { tabindex: '-1' }, pageName(p)), p.info ? infoBtn(p.info) : null),
      locked ? h('p', { class: 'hint' }, key === 'injury' ? 'In de demo is dit een voorbeeld. Onderaan Vandaag kun je goed, matig en slecht uitproberen.' : key === 'mids' ? 'In de demo kun je hier niets veranderen.' : 'In de demo staan deze instellingen vast.') : null,
      body),
    ['week', 'gym', 'feest'].includes(key) ? lateLine('stick', key === 'week') : null,
  ];
}

function partName() {
  return [sField('Je naam of bijnaam', h('input', { type: 'text', maxlength: 20, autocomplete: 'nickname', value: state.settings.callName || '', placeholder: callName(),
    onchange: (e) => { state.settings.callName = e.target.value.trim(); save(); toast(callName() ? `Hoi ${callName()}!` : 'Bewaard'); } }),
  'Zo begroet de coach je op Vandaag. Laat je het leeg, dan gebruikt hij je voornaam uit intervals.icu.')];
}

function partRules() {
  return [
    h('h3', {}, 'Zwaar en rust'), h('ul', {},
      h('li', {}, h('b', {}, 'Zwaar: '), 'nooit twee dagen achter elkaar, tenzij je zelf schuift.'),
      state.settings.gymMode === 'none' ? null : h('li', {}, state.settings.gymMode === 'mat' ? [h('b', {}, 'Matoefeningen: '), 'licht en kort, dus op elke dag goed.'] : [h('b', {}, 'Kracht: '), 'op de dagen die jij kiest. Koos je niets, dan zoekt Bergop de beste dagen.'])),
    inj() ? h('h3', {}, `Je ${inj()}`) : null, inj() ? h('ul', {},
      h('li', {}, h('b', {}, 'Matig: '), `alleen rustig${['gym', 'mix', undefined].includes(state.settings.gymMode) ? ', met matoefeningen in plaats van gym' : ''}.`),
      h('li', {}, h('b', {}, 'Slecht: '), `niet ${runGoal() ? 'lopen' : state.settings.runOn ? 'fietsen of lopen' : 'fietsen'}, hooguit matoefeningen.`),
      inj() === 'rug' && !runOnly() ? h('li', {}, 'Klim zittend op een licht verzet en houd je onderrug recht.') : null) : null,
    h('h3', {}, 'Slaap en herstel'), h('ul', {},
      h('li', {}, h('b', {}, 'Eén signaal: '), 'een rustigere training. Kort geslapen, erg moe of een lage HRV.'),
      h('li', {}, h('b', {}, 'Twee signalen: '), 'een hersteldag.')),
    h('p', { class: 'hint' }, 'HRV is de variatie tussen je hartslagen. Je horloge meet die in je slaap.'),
    h('h3', {}, 'Na elke week'), h('ul', {},
      h('li', {}, h('b', {}, 'Veel minder gedaan: '), `de volgende week wordt lichter.${inj() ? ` Ook als je ${inj()} onrustig was.` : ''}`),
      h('li', {}, h('b', {}, 'Gedaan wat er stond: '), 'de zwaarte blijft gelijk.'),
      h('li', {}, h('b', {}, 'Meer gedaan en het ging goed: '), 'iets zwaarder.')),
  ];
}

function partWipe() {
  return [
      hasLink() ? h('ul', { class: 'wipe-l' },
        h('li', {}, h('b', {}, 'Weg: '), 'je plan, instellingen, check-ins en logboek, hier en in je intervals.icu-account. Ook de geplande trainingen vanaf vandaag en je plek op de gebruikerslijst.'),
        h('li', {}, h('b', {}, 'Blijft: '), 'al je activiteiten.'),
        h('li', {}, h('b', {}, 'Alleen uitloggen? '), 'Dat kan bij Koppeling met intervals.icu. Dan blijft je plan bewaard.'))
        : h('p', { class: 'small muted' }, 'Wist je plan, instellingen, check-ins en logboek op dit apparaat. Daarna begin je opnieuw.'),
      h('button', { class: 'btn danger', onclick: async (e) => {
        const b = e.currentTarget;
        if (!confirm(hasLink() ? 'Je hele plan wissen, ook uit je intervals.icu-account? Dit kan niet ongedaan worden gemaakt.' : 'Alles in deze app wissen? Dit kan niet ongedaan worden gemaakt.')) return;
        b.disabled = true; b.textContent = 'Bezig met wissen…';
        const again = () => { b.disabled = false; b.textContent = 'Alles wissen'; };
        try { if (!await wipeAll()) again(); } catch (err) {
          again(); setApi(makeApi());
          toast(`Wissen lukte niet helemaal. ${errorText(err.message)} Probeer het opnieuw.`, true);
        }
      } }, 'Alles wissen'),
  ];
}

// Een ander bestand kan deze waarden niet zelf zetten, dus dat gaat hierlangs.
const setAsDrawn = (v) => { asDrawn = v; };
const setConnsAt = (v) => { connsAt = v; };
const setLinkMsg = (v) => { linkMsg = v; };
const setMidOpen = (v) => { midOpen = v; };
const setSetPage = (v) => { setPage = v; };
const setWeekTick = (v) => { weekTick = v; };

export {
  CONNECT_URL, FEW, INFO, LOGIN_FAIL, NOW_MINS, ONE_GYM, SET_PAGES, TRAINER_APPS, afterText, busyLess, busyToggle, checkConns, chevron, clearGoal,
  crossName, fewActs, fitKnown, fitReady, goalOf, goalPeak, gymExtra, gymField, infoBtn, infoDialog, infoIcon, keepPast, lateLine, linkWith, listSport,
  login, loginReturn, longDayOf, longLoop, longWhen, lookForActs, midLine, midOpen, modal, oneGymText, ownGym, partBody, partFit, partGoal, partInjury,
  partMids, partPlanner, partTrainer, partWatch, partWeek, pickOpen, planFirst, powerField, pushHere, pushOver, raceWords, ranLine, sField, setAsDrawn,
  setBusy, setConnsAt, setLinkMsg, setMidOpen, setPage, setSetPage, setWeekTick, settingsChanged, showSet, startNote, tooSoon, trainerField,
  viewSettings, weekSlope,
};
