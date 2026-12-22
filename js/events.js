// Bekende tochten om uit te kiezen, als einddoel of als tussendoel. Op datum.
// Opgezocht op 21 december 2026 bij de organisaties.
// confirmed: false = de organisatie heeft de datum voor 2027 nog niet gepubliceerd;
// de datum is dan afgeleid van eerdere jaren. hm: null = niet gepubliceerd.
// Een route met een label (zoals een kleur) toont dat label vóór de km.
// finish: waar de tocht eindigt (voor de vlag op de landingspagina); onbekend = een bekende helling.
// Eén keer per jaar bijwerken.

export const EVENTS = [
  { name: 'Ronde van Vlaanderen Cyclo', short: 'Ronde', date: '2027-04-03', confirmed: true,
    finish: 'Oudenaarde',
    routes: [{ label: 'vanaf Brugge', km: 240, hm: 2100 }, { km: 160, hm: 1800 }, { km: 130, hm: 1500 }, { km: 80, hm: 1025 }] },
  { name: 'Paris-Roubaix Challenge', short: 'Roubaix', date: '2027-04-10', confirmed: true,
    routes: [{ km: 170, hm: null }, { km: 145, hm: null }, { km: 70, hm: null }] },
  // Hardlopen: sport 'Run'. Dan maakt de app een loopschema, met fietsen als tweede sport.
  // Datum en afstanden: enschedemarathon.nl, opgezocht op 22 december 2026.
  { name: 'Enschede Marathon', short: 'Enschede', date: '2027-04-11', confirmed: true, sport: 'Run',
    finish: 'Enschede',
    routes: [{ label: 'Hele marathon', km: 42.2, hm: null }, { label: 'Halve marathon', km: 21.1, hm: null }, { label: 'CityRun', km: 10, hm: null }] },
  { name: 'Amstel Gold Race toerversie', short: 'Amstel', date: '2027-04-17', confirmed: true,
    finish: 'Cauberg', // finish toerversie niet gevonden; de bekendste helling
    summit: { name: 'Cauberg', alt: null },
    routes: [{ km: 240, hm: null }, { km: 200, hm: null }, { km: 150, hm: null }, { km: 125, hm: null }, { km: 100, hm: null }, { km: 65, hm: null }] },
  { name: 'Mallorca 312', short: 'Mallorca', date: '2027-04-24', confirmed: true,
    finish: 'Playa de Muro',
    routes: [{ km: 312, hm: null }, { km: 226, hm: null }, { km: 167, hm: null }] },
  { name: 'Luik-Bastenaken-Luik Challenge', short: 'LBL', date: '2027-04-24', confirmed: true,
    finish: 'Luik',
    routes: [{ km: 250, hm: null }, { km: 163, hm: null }, { km: 80, hm: null }] },
  { name: 'Tecklenburg Rundfahrt', short: 'Tecklenburg', date: '2027-05-15', confirmed: false,
    finish: 'Tecklenburg',
    routes: [{ km: 160, hm: 1753 }, { km: 130, hm: 1499 }, { km: 100, hm: 1167 }] },
  // Routes van 2026; die van 2027 zijn nog niet gepubliceerd.
  { name: 'Limburgs Mooiste', short: 'Limburgs Mooiste', date: '2027-05-22', confirmed: true,
    finish: 'Heerlen',
    routes: [{ label: 'Oranje', km: 215, hm: 3100 }, { label: 'Geel', km: 150, hm: 2300 }, { label: 'Rood', km: 150, hm: null },
      { label: 'Blauw', km: 120, hm: 1350 }, { label: 'Geel', km: 110, hm: null }, { label: 'Rood', km: 110, hm: null }, { label: 'Blauw', km: 90, hm: 950 }] },
  { name: 'Marmotte Granfondo Alpes', short: 'Marmotte', date: '2027-06-27', confirmed: true,
    finish: "Alpe d'Huez",
    summit: { name: 'Galibier', alt: 2645 },
    routes: [{ km: 177, hm: 5000 }] },
  { name: 'Dreiländergiro', short: 'Dreiländergiro', date: '2027-06-27', confirmed: true,
    finish: 'Nauders',
    summit: { name: 'Stelvio', alt: 2757 },
    routes: [{ label: 'Stelvio Engadin', km: 168, hm: 3600 }, { label: 'Stelvio Vinschgau', km: 120, hm: 3000 }] },
  { name: 'Maratona dles Dolomites', short: 'Maratona', date: '2027-07-04', confirmed: true,
    finish: 'Corvara',
    summit: { name: 'Passo Sella', alt: 2244 },
    routes: [{ label: 'Maratona', km: 138, hm: 4230 }, { label: 'Medio', km: 106, hm: 3130 }, { label: 'Sellaronda', km: 55, hm: 1780 }] },
  { name: "L'Étape du Tour", short: 'Étape', date: '2027-07-11', confirmed: true,
    finish: 'Les Saisies',
    summit: { name: 'Les Saisies', alt: null },
    routes: [{ km: 154, hm: 4850 }] },
  { name: 'Arlberg Giro', short: 'Arlberg', date: '2027-08-01', confirmed: true,
    finish: 'St. Anton',
    summit: { name: 'Silvretta', alt: null },
    routes: [{ km: 150, hm: 2500 }] },
  { name: 'Ötztaler Radmarathon', short: 'Ötztaler', date: '2027-08-29', confirmed: true,
    finish: 'Sölden',
    summit: { name: 'Timmelsjoch', alt: null },
    routes: [{ km: 227, hm: 5500 }] },
  // Volgens echtsteil.at (de organisator): 4.400 hm, finish bij het Alpenhaus op 1.670 m.
  { name: 'Kitzbüheler Radmarathon', short: 'Kitzbühel', date: '2027-09-05', confirmed: true,
    finish: 'Kitzbüheler Horn',
    summit: { name: 'Horn', alt: 1670 },
    routes: [{ km: 216, hm: 4400 }] },
  // WTC Neede, start ijsbaan De Kooweide. Gravel alleen met GPX, MTB met pijlen (fietssport.nl).
  { name: 'Vlearmoestocht', short: 'Vlearmoes', date: '2027-10-10', confirmed: true,
    finish: 'Needse Berg',
    routes: [{ label: 'Gravel', km: 85, hm: null }, { label: 'Gravel', km: 55, hm: null },
      { label: 'MTB', km: 55, hm: null }, { label: 'MTB', km: 40, hm: null }, { label: 'MTB', km: 20, hm: null }] },
];
