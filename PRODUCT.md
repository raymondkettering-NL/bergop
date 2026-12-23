# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primair: Raymond, een recreatieve wielrenner die naar de Kitzbüheler Radmarathon (216 km, 4.600 hm, finish op de Horn) toewerkt met ongeveer zes uur per week, en daarbij rekening houdt met zijn rug. Hij gebruikt de app op zijn iPhone, als webapp op het beginscherm.

Secundair: vrienden en clubgenoten aan wie hij de link geeft. Een kleine kring, geen publiek product. Zij openen dezelfde website en koppelen hun eigen intervals.icu-account.

## Product Purpose

Een eigen, gratis trainingscoach. De app maakt een seizoensplan naar één tocht, zet de trainingen in intervals.icu (en daarmee in MyWhoosh en op de Garmin), en past het plan aan op hoe je rug is, je herstel (HRV, slaap, vorm) en wat je echt gereden hebt.

Geslaagd is de app als je fit en zonder terugval van je rug aan de start staat, en als je voor het dagelijks bijsturen niets anders nodig hebt dan deze app.

## Positioning

Adaptieve trainingsapps sturen op vermogen en vermoeidheid. Deze app stuurt eerst op je rug: de rugstand bepaalt of er vandaag intervallen, alleen rustig fietsen of helemaal geen rit in het plan staat. En hij is gratis, zonder abonnement of AI-dienst.

## Operating Context

- **'s Ochtends op de iPhone:** rugstand bekijken of aanpassen, het advies lezen, zien wat je vandaag rijdt.
- **Op de trainer of fiets:** het schema meelezen. De workout zelf loopt via MyWhoosh (binnen) of de Garmin (buiten), gevoed vanuit de intervals.icu-kalender.
- **Week plannen:** vooruitkijken, trainingen verschuiven, inkorten, overslaan of binnen/buiten wisselen.
- **Terugkijken:** voortgang (fitheid, uren, FTP, gewicht, rug), de wekelijkse terugblik en het logboek.
- Weken wisselen af tussen kidsweken (binnen op de trainer) en vrije weken (buiten).

## Capabilities and Constraints

- Statische webapp op GitHub Pages: HTML, CSS en JavaScript zonder framework of build-stap. Strikte CSP: alleen eigen bestanden, en verbinding met `https://intervals.icu`. Geen externe fonts, CDN's of trackers.
- Gegevens komen uit intervals.icu via inloggen met intervals.icu (OAuth). Die toegang en alle app-gegevens blijven in de browser van het eigen toestel. Eén kleine Cloudflare Worker (de inlogpoort) houdt bij wie de app gebruikt en kan accounts uitsluiten; trainingsgegevens komen daar niet.
- De rug kent drie standen: goed, matig, slecht. De stand blijft staan tot de gebruiker hem verandert.
- Vaste coachregels: nooit twee zware dagen achter elkaar; gym nooit op de dag vóór een zware training; matige rug betekent alleen rustig fietsen; slechte rug betekent geen rit.
- Demo-modus met verzonnen data als er geen koppeling is.
- Besloten: het hoofddoel is helemaal instelbaar (naam, korte naam, datum, afstand, hoogtemeters, de top en zijn hoogte). Kitzbühel is de standaard. De naam van de app is instelbaar; standaard Bergop.

## Brand Commitments

- Naam: Bergop (instelbaar per persoon). Taal: Nederlands, gewone zinnen, geen vaktaal waar dat niet hoeft.

## Evidence on Hand

- Geen echte gebruikersdata in de repo; alleen de demo-generator in `js/api.js`.
- Geen testimonials, cijfers of resultaten: niet verzinnen.

## Product Principles

1. **De rug gaat altijd voor.** Liever een training minder dan een terugval. De app duwt nooit door bij een matige of slechte rug.
2. **Gratis en zelfstandig.** Geen betaalde diensten, geen abonnement, en alles werkt zonder Claude of een andere AI.
3. **Geen medische details.** De repo is openbaar: geen diagnose, behandeling of medische geschiedenis in code, tekst of documentatie.
4. **Jouw gegevens blijven bij jou.** Toegang en gegevens alleen op het eigen toestel; de app wijzigt in intervals.icu alleen wat hij zelf heeft gemaakt.
5. **Uitleggen wat er verandert.** Elke aanpassing aan het plan krijgt een reden, in het logboek en als notitie in de kalender.

## Accessibility & Inclusion

Geen vastgestelde eisen. Uitgangspunt: goed leesbaar op een iPhone, ook kort en snel 's ochtends of op de fiets.
