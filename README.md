# Bergop

Een eigen, gratis trainingsapp die je naar de Kitzbüheler Radmarathon brengt. Het plan past zich aan je rug, je herstel en wat je echt gereden hebt aan, zoals adaptieve trainingsapps dat doen, maar met jouw rugregels als uitgangspunt.

- Draait als webpagina, gratis op GitHub Pages. Op telefoon en tablet wijst de app hoe je hem op je beginscherm zet; vanaf daar opent hij schermvullend, zonder adresbalk.
- Haalt je data rechtstreeks uit intervals.icu en zet workouts in je intervals.icu-kalender. Van daaruit gaan ze naar je trainerapp (MyWhoosh, Zwift of Rouvy) en je Garmin.
- Je inlog van intervals.icu staat alleen in de browser van je telefoon. Hij staat niet in deze code. Bij het inloggen gaat hij één keer door de inlogpoort (zie onder), die hem niet bewaart.
- Er staan geen medische gegevens in deze code, alleen algemene trainingsregels.

## Wat de coach doet

**Het seizoen.** Vanaf de startdatum tot de tocht: basis, opbouw, specifiek, afbouw en de doelweek. Elke 4e week is een herstelweek. Drukke weken (korter, binnen op de trainer) kun je om de week laten terugkomen of per week zelf aanwijzen. De tijd per dag stel je zelf in.

**Afwisseling en cadans.** Rustige ritten hebben wisselende vormen, zware blokken ook, met ongeveer dezelfde belasting. Naar een heuveltocht toe komt de Heuvelronde terug, elke keer iets langer; voor de bergen zijn er klimblokken met een zwaar verzet. Een blok kan een cadans hebben (`90rpm`), altijd als één getal en ook in woorden. Ook lopen heeft vormen (rustig, tempo, intervallen, lange duurloop), alleen voor wie al gewend is aan lopen en zonder blessure. Toont je horloge de stapjes niet goed, dan stuur je met één tik een eenvoudige versie: één blok, met de wissels in woorden.

**Vandaag.** De berg toont je hele plan; het vak van deze week klapt open tot je training van vandaag. Daaronder één zin van de coach en twee knoppen: "Bekijk de stappen" en "Vandaag anders" (korter, rustiger, ruilen, druk of een blessure). Slaap, herstel en vorm staan er in één woord, met een balkje en het getal klein eronder. Tik op het aftellen voor je doelen en de tochtkaart.

**Nieuw in Bergop.** Na een grote verandering zie je één keer wat er nieuw is, in hooguit drie punten (`LOG` in `js/version.js`). Miste je een eerdere keer, dan staat dat eronder. Teruglezen kan door onderaan op de versie te tikken.

**Feestdagen.** Met kerst, oud en nieuw en Pasen kleurt de bovenkant van Vandaag mee, met een groet. Je schema houdt feestdagen vrij: kerst, van oudjaar tot en met 2 januari, Goede Vrijdag, Pasen, Koningsdag, Hemelvaart en de dag erna, en Pinksteren. De belangrijkste training schuift zo mogelijk naar een andere dag, de rest vervalt. Met Pasen en Pinksteren kun je zelf een extra rit of loop toevoegen. Wie al een schema had, krijgt eerst de vraag. Allebei uit te zetten bij Instellen.

**De week.** Per week een lange rit in het weekend, één of twee kwaliteitstrainingen en rustige ritten op de overige dagen. Twee keer gym (krachtrondje en matoefeningen). In de eerste gewone week van basis, opbouw en specifiek een FTP-test (de allereerste een week later, na een aanloop op je eigen dagen: een mixrit, korte prikkels en een oefenrit met dezelfde trapjes tot 93% van je FTP; met te weinig dagen vraagt de app één keer om hooguit twee ritten van 45 minuten extra; staat er een rustige rit vlak voor een test, dan wordt die 40 minuten met korte versnellingen), en een extra als er meer dan 10 weken tussen twee tests zitten (met goud ook een late test voor een bergtocht, minstens 5 weken ervoor, behalve als de Horn-test er al staat). Een latere test schuift liefst naar de week na een herstelweek, als je benen fris zijn. Een test vervalt als een rit van de laatste vier weken (minstens 8 minuten voluit) je FTP al bevestigt. De lange rit groeit in kleine stappen: in basis en opbouw meestal een kwartier per gewone week, teruggerekend vanaf de lange ritten in de laatste maanden. De langste is de generale repetitie, daarna wordt hij korter. Is je tocht heel lang, dan vallen in de laatste weken rustige ritten weg om de lange rit langer te maken, tot 5 uur bij 6 uur per week, en blijft er één stevige training over. Voor een heuveltocht komen er korte steile blokken, voor de bergen lange klimblokken. Bij lopen worden de blokken op wedstrijdtempo steeds langer. Mag hij langer duren dan de tijd van die dag, dan groeit hij in de zomer in vrije weken naar 6 uur, als je weekuren dat toelaten; in zo'n week blijft er maar één intervaltraining over. Bij lopen groeit de lange duurloop na een rustige week verder waar hij was, zonder dubbele stap.

**Herstelweek eerder.** Op zondag of maandag vergelijkt de app je laatste zeven dagen met je eigen vier weken daarvoor (`lessRested` in `js/analysis.js`): je hart (HRV 8% lager, of anders je rusthartslag 4 slagen hoger), je slaap (40 minuten korter, een slaapscore 7 punten lager of een Body Battery 10 punten lager) en je trainingen (minder watt per hartslag, of ze voelden vaak zwaar). Bij twee van de drie komt een herstelweek die volgende week zou komen nu al. Nooit later en nooit twee op rij, en met "Houd het plan" bij Week blijft alles zoals het was. Een eerdere herstelweek telt niet mee in je gewone waarde. Wie altijd kort slaapt krijgt hier niets, want je wordt met jezelf vergeleken. De grenzen zijn een inschatting. Sturen op herstel hielp in [een klein onderzoek met 30 recreatieve lopers](https://www.jyu.fi/en/news/recreational-runners-benefit-from-adjusting-their-training-based-on-recovery-status).

**De methode.** Basis en opbouw zijn piramidaal: veel rustig, een deel rond je drempel. In de laatste weken voor je doel wordt het gepolariseerd (minder rond je drempel, meer erboven) als je dat aankunt; [die volgorde werkte het best](https://pubmed.ncbi.nlm.nih.gov/34792817/) in een onderzoek met 60 goed getrainde lopers. Je kunt het aan als je in 9 van de laatste 12 weken minstens twee keer trainde, geen blessure hebt die opspeelt, en je lichaam het bijhoudt: herstel (HRV of rusthartslag, slaap, vorm), hoe trainingen voelden, watt per hartslag (in zone 2 als intervals.icu die geeft) tegenover je eigen gewone waarde en hoe ver je hartslag op lange ritten wegloopt. Nooit op één getal, en wat onbekend is telt niet mee. De grenzen zijn vuistregels, geen uitkomst van onderzoek. Elke week kijkt de app opnieuw. Het zware werk in de lange rit staat aan het eind, op vermoeide benen.

**Naar je doel.** Hoogtemeters per kilometer bepalen hoe je zware training eruitziet. Bergen (vanaf 16 m per km): om de week een klimblok, met blokken die groeien naar 30 minuten. Heuvels (8 tot 16): om de drie weken een klimblok en korte en een paar langere klimmen aan het eind van de lange rit. Vlak (onder 8): lang stevig doorrijden. In de 6 weken voor een fietstocht als tussendoel lijkt je zware training op die tocht; in de laatste 8 weken gaat je einddoel voor. Zonder hoogtemeters blijft het schema algemeen. Drie of vier weken voor je doel is een lange rit je generale repetitie. De grenzen en termijnen zijn een inschatting, geen uitkomst van onderzoek.

**Terug na een pauze.** Deed je tien dagen of langer niets, dan begint je lange training op 75% en dan 90% van wat hij was; na drie weken of meer op 60, 75 en 90%. Zolang hij op 75% of lager staat is alles rustig, en schuift een test naar de eerstvolgende gewone week. Voor een loopdoel telt alleen lopen: wie door een blessure een tijd fietste, begint met lopen ook weer rustig. Liep je drie weken of langer niet, dan wissel je de eerste week lopen en wandelen af, met een lange loop van hooguit een uur. De app ziet dat zelf aan je activiteiten.

**Elke ochtend.** Je geeft aan hoe je rug is: goed, matig of slecht. Is de blessure over, dan zet je hem uit met de schakelaar ernaast; na vijf goede dagen vraagt de app er zelf naar. Samen met je HRV, slaap en vorm uit intervals.icu geeft de app een advies:

| Signaal | Gevolg |
|---|---|
| Uitstraling, krachtverlies of doof gevoel in het zadelgebied | Niet trainen; hulp zoeken (zadelgebied: direct naar de SEH) |
| Rug slecht | Geen rit, hooguit matoefeningen |
| Rug matig | Intervallen worden rustige Z2, gym wordt matoefeningen |
| In het hardere blok: drie rustige trainingen op rij meer dan 5% minder watt per hartslag | De zware training van vandaag wordt rustig |
| HRV verder onder je gemiddelde dan bij jou gewoon is, een slechte nacht (minder dan 6 uur, slaapscore onder 60, een Body Battery onder je eigen bandbreedte (pas na 14 gemeten nachten) of onder de 50, of zelf slecht ingevuld als je horloge geen score geeft), of vorm onder −20 | Rustiger aan; twee van die signalen of vorm onder −30: herstel |

Jij beslist. Bij een streng advies kies je uit drie: overslaan, kort en rustig, of toch rijden zoals gepland. Moet je stoppen, dan is er geen korte versie.

**Klopt de meting?** (`js/check.js`) Alles gaat uit van je eigen cijfers, per gebruiker berekend.

- *De grens.* Je rusthartslag en HRV waarschuwen als ze verder afwijken dan op 9 van je 10 dagen in de laatste zes weken (rusthartslag tussen 4 en 8 slagen, HRV tussen 10 en 25%). Tot 14 metingen gelden 5 slagen en 15%.
- *De vraag.* Waarschuwt je slaap, dan vraagt de coach of dat klopt; zo niet, dan telt die meting die dag niet mee. Bij een hoge rusthartslag of lage HRV vraagt hij naar de oorzaak. Ziek is rust.
- *De proef.* Bij één lichte waarschuwing voor een zware rit krijg je watts en een hartslag om in je warming-up na te gaan, uit minstens drie van je eigen rustige ritten.
- *Het oordeel.* Na de rit vergelijkt hij je blokken vanaf 8 minuten met eerdere blokken van ongeveer dezelfde lengte en watts, uit minstens drie ritten, binnen met binnen. 5% minder watt per hartslag is vermoeid: de volgende van die soort wordt lichter.
- *Niet elke dag.* Eén lichte waarschuwing noemt de coach alleen als er een zware of lange training staat, en hooguit om de drie dagen. Je plan is dan de standaardkeuze. Pijn, ziekte en meerdere signalen tegelijk noemt hij altijd.
- *Je eigen stap.* Waarschuwt een meting op minstens 8 dagen vaak te vroeg, dan stelt de coach een ruimere grens voor. Jij beslist, en bij Voortgang zet je hem terug.

**Gemist of geen tijd.** Een gemiste zware training wordt verplaatst naar een dag waar hij past zonder twee zware dagen achter elkaar; anders vervalt hij. Een gemiste rustige rit hoeft niet ingehaald te worden. Per dag kun je een training overslaan, inkorten, rustig maken, verplaatsen of binnen/buiten wisselen.

**Elke week.** Na afloop van een week kijkt de app terug en stelt het niveau voor de volgende week bij:

| Wat er gebeurde | Volgende week |
|---|---|
| Rode vlaggen voor je rug | ×0,80 |
| Rug die week vooral matig of slecht | ×0,85 |
| Minder dan 60% van het plan gereden | ×0,85 |
| 60–85% gereden | ×0,95 |
| Meer dan 110% gereden en rug rustig | ×1,05 |
| Fitheid steeg meer dan 7 punten in een week | ×0,90 |

Het niveau blijft tussen 0,75 en 1,15.

**Vaste regels.** Nooit twee zware dagen achter elkaar. Gym nooit op de dag vóór een zware training of lange rit. Klimmen zittend op een licht verzet met een neutrale onderrug.

## Bijhouden wat de app doet

1. **Logboek in de app.** Elke beslissing en elke aanpassing, met de reden. Een kopie van al je gegevens bewaar je onderaan Voortgang.
2. **Notities in intervals.icu.** Elke aanpassing komt ook als notitie in je kalender, zodat je (en Claude bij een check-in) het later terugziet.
3. **Tab Voortgang.** Fitheid, vermoeidheid en vorm, uren gepland tegenover gedaan, FTP, gewicht, W/kg, rugscore en de terugblik per week.
4. **CHANGELOG.md.** Wijzigingen aan de app zelf.

De app wijzigt of verwijdert in intervals.icu alleen workouts die hij zelf heeft gemaakt (herkenbaar aan `#kbm` in de beschrijving). Workouts die je zelf invoert blijven staan.

## Instellen

1. Maak een account op intervals.icu en koppel Garmin Connect en je trainerapp, zoals MyWhoosh, Zwift of Rouvy (Settings → Connections). Zet het uploaden van geplande workouts aan.
2. Zet in MyWhoosh je Quarq als vermogensbron, zodat binnen en buiten dezelfde watts zijn.
3. Open de app, ga naar Instellen en tik op Inloggen met intervals.icu.
4. Controleer de datum van de tocht, de startdatum, de drukke weken en je tijd per dag.
5. Klaar: de app zet de komende 14 dagen vanzelf in je intervals.icu-kalender, bij elk openen en na een wijziging. Staat "Automatisch bijwerken" uit, dan doe je het zelf met de knop onderaan Week.

## Ontwikkelen

- `js/engine.js`: seizoen, weekplanning, advies, gemiste trainingen en de terugblik. Puur rekenwerk.
- `js/workouts.js`: de workoutbibliotheek (% FTP) en het tekstformaat van intervals.icu.
- `js/exercises.js`: kracht- en matoefeningen, met tekeningen en video.
- `js/api.js`: intervals.icu en de demo met verzonnen data.
- `js/app.js`: opslag (localStorage), de kalendersynchronisatie en wat de schermen delen.
- `js/view-*.js`: de schermen, één bestand per tab of onderdeel. `js/wizard.js`: je plan maken.
- `test/`: tests van de regels. Start `tools/serve.ps1` en open http://localhost:8765/test/index.html.
- `tools/make-icons.ps1`: maakt de PNG-iconen opnieuw.

Zonder koppeling draait de app in demo-modus met verzonnen data.

## Op al je apparaten

Bergop bewaart je instellingen en voortgang in je eigen intervals.icu-account, als notitie op 1 januari 2000 ("instellingen (niet weghalen)"). Log je op je laptop of een nieuwe telefoon in met hetzelfde account, dan haalt de app alles op. Wie het laatst iets veranderde, wint. Je inlog zelf blijft alleen op het apparaat. Log je in met een ander account, dan begint de app schoon en neemt hij niets mee van de vorige gebruiker.

## Hardlopen

Bij elke rit kun je "Ik wil hardlopen" kiezen: 30, 45 of 60 minuten rustig, in plaats van de rit. Bij intervallen en lange ritten zegt de app erbij dat je een belangrijke training mist. Bij Instellingen kun je ook vaste loopdagen aanzetten: daar vervangt een loop de rustige rit, nooit een zware training of de lange rit. De loop staat als hardlooptraining (Run) in je intervals.icu-kalender, in procenten van je drempelhartslag bij lopen.

Is je doel een hardloopwedstrijd, zoals de Enschede Marathon, dan maakt de app een loopschema: elke week een lange duurloop, een tempo- of intervaltraining en een of twee rustige lopen, met rustig fietsen op de dagen die overblijven. Bij "Wil je ook fietsen?" kies je zelf de fietsdagen, of alleen lopen. Bij een loop ruil je met "Ik wil fietsen". Alles staat in hartslag. De regels staan in `generateRunWeek` in `js/engine.js`, de trainingen in `RUN` in `js/workouts.js`.

Uitloggen (Instellen, Koppeling met intervals.icu) wist alleen dit apparaat; je plan blijft in je account. Alles wissen haalt ook het plan en de geplande Bergop-trainingen vanaf vandaag uit intervals.icu, en haalt je van de lijst bij de inlogpoort. In de notitie blijft dan alleen een markering staan, zodat je andere apparaten het oude plan niet terugzetten.

## Widget op je iPhone

Met de gratis app Scriptable zet je Bergop op je beginscherm en je toegangsscherm. De opbouw is dezelfde als op Vandaag: hoeveel dagen het nog is, je training met naam, duur en profiel, en groen als hij gedaan is. Reed of liep je iets buiten je schema, dan staat dat erboven, met de soort op je hartslag. Na je training, op een gymdag en op een rustdag zie je ook je eerstvolgende training, met de dag op een zwart bordje. Op een vrije feestdag staat de naam van de dag er. Op de dag van je doel wordt hij geel, met je kilometers en hoogtemeters groot. Heeft de coach iets aangepast, dan staat dat erbij. Tik erop en Bergop opent.

1. Installeer Scriptable uit de App Store.
2. Maak een nieuw script, noem het Bergop en plak er deze regel in: `await eval(await new Request('https://bergop.cc/widget/start.js').loadString())`. Bij de eerste keer afspelen vervangt `widget/start.js` die regel door het laadscript (`widget/bergop-loader.js`). Dat haalt de widget steeds zelf op, dus verbeteringen komen vanzelf binnen, en het werkt ook zonder internet.
3. Tik op afspelen en log in met intervals.icu. Dat gaat via Safari; `widget/index.html` brengt je terug naar Scriptable. De toegang blijft in de sleutelhanger van Scriptable.
4. Je tocht en de datum haalt de widget uit je Bergop-plan. Je hoeft niets in te vullen.
5. Beginscherm: zet een Scriptable-widget neer (klein, middel of groot), tik erop en kies het script Bergop.
6. Toegangsscherm: houd het toegangsscherm ingedrukt, tik op Pas aan en op het vak met widgets, kies Scriptable en daarna het script Bergop.

Tik je op de widget, dan opent Bergop in je browser. De app op je beginscherm open je met het icoon: iOS laat een widget van Scriptable die niet openen. Vul je bij Parameter de naam van een opdracht uit Opdrachten in, dan start een tik die opdracht.

iOS bepaalt zelf wanneer de widget ververst, meestal een paar keer per uur. Zonder internet blijft je plan tot een week staan, met erbij van wanneer het is.

## De inlogpoort

`worker/poort-worker.js` is een kleine Cloudflare Worker. Inloggen loopt erlangs, en wie al is ingelogd meldt zich bij het openen van de app (de widget eens per zes uur). De Worker houdt een lijst bij van naam, accountnummer en eerste en laatste dag, en weigert geblokkeerde accounts. Alles wissen in de app haalt je van de lijst af (`/wis`): de Worker vraagt met jouw inlog aan intervals.icu wie je bent en verwijdert alleen die regel. Ligt de Worker eruit, dan werkt de app gewoon door voor wie al is ingelogd; alleen nieuw inloggen lukt dan even niet.

Eenmalig instellen in Cloudflare:

1. Maak bij Storage & Databases, KV een namespace, bijvoorbeeld `bergop-gebruikers`.
2. Maak bij Workers een Worker, bijvoorbeeld `bergop-poort`, en plak de code uit `worker/poort-worker.js` erin.
3. Voeg bij de Worker een KV-binding toe met de naam `LIJST`, naar die namespace.
4. Voeg een Secret toe met de naam `CLIENT_SECRET`: het geheim van de Bergop-app bij intervals.icu. Zet het nergens anders neer.
5. Zet het adres van de Worker in `GATE_URL` (`js/gate.js`), `GATE` (`widget/bergop-widget.js`) en `connect-src` (`index.html`). Een test controleert of ze gelijk zijn.
6. Werkt inloggen via de poort, zet dan bij intervals.icu "Openbare Client" uit. Vanaf dan kan niemand meer buiten de poort om inloggen.

Verandert `worker/poort-worker.js`, plak de code dan opnieuw in de Worker en kies Deploy. De instellingen blijven staan.

ROUVY-ritten om voor te ruilen staan niet in deze code. Zet ze in de KV-lijst onder de sleutel `ritten:rouvy`, als `[{"naam":"Voorbeeldrit","soort":"sweetspot","min":60,"tss":55,"id":123}]`. `soort` is kort, sweetspot, drempel, heuvels, klimmen of rustig; `tss` en `id` (het nummer in het adres van de workout) mogen weg. Alleen wie is ingelogd kan de lijst ophalen, en de ruilknop staat er alleen bij wie ROUVY als trainerapp koos of bij Trainer "Af en toe een rit ruilen voor ROUVY" aanvinkte.

Iemand blokkeren: zoek in de KV-lijst het nummer op (`gebruiker:i123`) en zet het nummer in de sleutel `blok`. Dat is één lijst met één nummer per regel. Zet er liever geen naam bij, want na Alles wissen mag alleen het nummer blijven staan. Bestaat de sleutel nog niet, voeg hem dan toe. Wat er achter het nummer staat, bepaalt wat er gebeurt:

- `i123 wis`: opent diegene Bergop, dan haalt de app het plan en de geplande trainingen van Bergop vanaf vandaag uit het intervals.icu-account en maakt het apparaat leeg. Wie is uitgelogd, kan daarvoor nog één keer inloggen. Daarna is er geen toegang meer. Is het gelukt, dan komt er een sleutel `gewist:i123` met de datum bij, en gaat de naam van de lijst. Lukt het niet, dan probeert de app het de volgende keer opnieuw. Dit is niet terug te draaien, dus controleer het nummer.
- alleen `i123`: alleen blokkeren. Het plan blijft in het intervals.icu-account staan.

Iemand goud geven: zet het nummer in de sleutel `goud`, ook één nummer per regel. Vanaf de maandag na de eerste keer openen krijgt diegene gouden trainingen, op de fiets en bij het lopen (`GOLD_LIB` en `GOLD_RUN` in `js/workouts.js`), met even veel uren en even veel zware dagen (alleen voor een bergtocht in de basis elke paar weken een tweede stevige training, binnen dezelfde uren). De naam bij de groet staat in goud, en in de kalender krijgt de training zijn eigen naam in plaats van "Fietsen 50 min". Die naam gaat mee naar MyWhoosh en kan zo ook op Strava komen. De dag waarop het inging, zet de Worker zelf bij `gebruiker:i123`. Haal de regel weg en het gewone schema komt terug. De Worker schrijft nooit in de lijsten `blok` en `goud`: wat jij daar neerzet, blijft staan. Het is geen slot: deze code is openbaar.

Het kan een minuut duren voor het werkt, en een app die openstaat vraagt het hooguit eens per uur. De widget wist niets, maar gaat wel dicht. Haal de regel weg om iemand weer toe te laten.

## De bordjes op de voorpagina

Elke tocht en loop uit `js/events.js` hangt op de voorpagina als verweerd klimbordje. Hoe een bordje eruitziet, staat in `js/signs.js`; een test controleert dat geen tocht zonder bordje zit. De roest en krassen (`img/land/roest.png` en `kras.png`) komen uit `tools/make-roest.pl`.

## Een nieuwe versie publiceren

1. Verhoog het nummer in `js/version.js` en `sw.js`.
2. Draai `sh tools/stamp.sh`. Dat zet in `sw.js` van elk app-bestand een controlegetal. GitHub bewaart bestanden tot tien minuten, dus vlak na het publiceren kan een telefoon oude en nieuwe bestanden door elkaar krijgen. Klopt een getal niet, dan houdt de app de oude versie en probeert hij het later opnieuw.
3. Open `test/index.html`: een test controleert het nummer en de controlegetallen.

## De tochtkaart

Voor de Kitzbüheler Radmarathon en alle afstanden van de Amstel Gold Race toerversie rekent Bergop uit hoe laat je ongeveer waar bent, of je de tijdslimieten haalt, welk tempo daarbij hoort en wat je eet. De parcoursen staan in `js/courses.js`, het rekenmodel in `js/dayplan.js`.

- Kitzbühel: route en limieten van echtsteil.at (editie 2027). Amstel: routes van 2025 van de routemaker van de organisatie. Eén keer per jaar nakijken.
- Per klim staan lengte, gemiddelde helling, de steilste 100 meter uit de GPX en je klimtijd, met een tabel voor 2 tot 3,5 W/kg.
- Het model is getoetst aan de uitslag van Kitzbühel 2026 en stelt zichzelf bij op je eigen buitenritten van twee uur en langer, vanaf drie ritten.
- Eten: 60 tot 90 gram koolhydraten per uur bij lange inspanning (pubmed.ncbi.nlm.nih.gov/24791914). Drinken: 0,4 tot 0,8 liter per uur, naar dorst en weer (ACSM 2007, pubmed.ncbi.nlm.nih.gov/17277604).
