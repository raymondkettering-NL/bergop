// Bekende tochten om uit te kiezen. Opgezocht op 21 december 2026 bij de organisaties.
// confirmed: false = de organisatie heeft de datum voor 2027 nog niet gepubliceerd;
// de datum is dan afgeleid van eerdere jaren. hm: null = niet gepubliceerd.
// Eén keer per jaar bijwerken.

export const EVENTS = {
  main: [
    { name: 'Mallorca 312', short: 'Mallorca', date: '2027-04-24', confirmed: true,
      routes: [{ label: '312 km', km: 312, hm: null }, { label: '226 km', km: 226, hm: null }, { label: '167 km', km: 167, hm: null }] },
    { name: 'Marmotte Granfondo Alpes', short: 'Marmotte', date: '2027-06-27', confirmed: true,
      summit: { name: 'Galibier', alt: 2645 },
      routes: [{ label: '177 km', km: 177, hm: 5000 }] },
    { name: 'Dreiländergiro', short: 'Dreiländergiro', date: '2027-06-27', confirmed: true,
      summit: { name: 'Stelvio', alt: 2757 },
      routes: [{ label: 'Stelvio Engadin', km: 168, hm: 3600 }, { label: 'Stelvio Vinschgau', km: 120, hm: 3000 }] },
    { name: 'Maratona dles Dolomites', short: 'Maratona', date: '2027-07-04', confirmed: true,
      summit: { name: 'Passo Sella', alt: 2244 },
      routes: [{ label: 'Maratona', km: 138, hm: 4230 }, { label: 'Medio', km: 106, hm: 3130 }] },
    { name: "L'Étape du Tour", short: 'Étape', date: '2027-07-11', confirmed: true,
      summit: { name: 'Les Saisies', alt: null },
      routes: [{ label: 'Cluses naar Les Saisies', km: 154, hm: 4850 }] },
    { name: 'Arlberg Giro', short: 'Arlberg', date: '2027-08-01', confirmed: true,
      summit: { name: 'Silvretta', alt: null },
      routes: [{ label: '150 km', km: 150, hm: 2500 }] },
    { name: 'Ötztaler Radmarathon', short: 'Ötztaler', date: '2027-08-29', confirmed: true,
      summit: { name: 'Timmelsjoch', alt: null },
      routes: [{ label: '227 km', km: 227, hm: 5500 }] },
    { name: 'Kitzbüheler Radmarathon', short: 'Kitzbühel', date: '2027-09-05', confirmed: true,
      routes: [{ label: 'Klassik, finish op de Horn', km: 216, hm: 4600, summit: { name: 'Alpenhaus, Horn', alt: 1670 } },
        { label: 'Kitz, finish in Kitzbühel', km: 209, hm: 3800, summit: { name: '', alt: null } }] },
  ],

  mids: [
    { name: 'Ronde van Vlaanderen Cyclo', short: 'Ronde', date: '2027-04-03', confirmed: true,
      routes: [{ label: 'vanaf Brugge', km: 240, hm: 2100 }, { label: '160 km', km: 160, hm: 1800 }, { label: '130 km', km: 130, hm: 1500 }] },
    { name: 'Paris-Roubaix Challenge', short: 'Roubaix', date: '2027-04-10', confirmed: true,
      routes: [{ label: '170 km', km: 170, hm: null }, { label: '145 km', km: 145, hm: null }] },
    { name: 'Amstel Gold Race toerversie', short: 'Amstel', date: '2027-04-17', confirmed: true,
      routes: [{ label: '240 km', km: 240, hm: null }, { label: '200 km', km: 200, hm: null }, { label: '150 km', km: 150, hm: null }, { label: '125 km', km: 125, hm: null }, { label: '100 km', km: 100, hm: null }] },
    { name: 'Luik-Bastenaken-Luik Challenge', short: 'LBL', date: '2027-04-24', confirmed: true,
      routes: [{ label: '250 km', km: 250, hm: null }, { label: '163 km', km: 163, hm: null }] },
    { name: 'Tecklenburg Rundfahrt', short: 'Tecklenburg', date: '2027-05-15', confirmed: false,
      routes: [{ label: '160 km', km: 160, hm: 1753 }, { label: '130 km', km: 130, hm: 1499 }, { label: '100 km', km: 100, hm: 1167 }] },
    { name: 'Limburgs Mooiste', short: 'Limburgs Mooiste', date: '2027-05-22', confirmed: true,
      routes: [{ label: '215 km', km: 215, hm: 3100 }, { label: '150 km', km: 150, hm: 2300 }, { label: '120 km', km: 120, hm: 1350 }] },
  ],
};
