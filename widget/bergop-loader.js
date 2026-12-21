// Bergop-widget: laadscript voor Scriptable.
// Plak dit één keer in Scriptable. Bij elke verversing haalt het de nieuwste widget van internet,
// dus verbeteringen komen vanzelf binnen. Zonder internet draait de laatst opgehaalde versie.
// Eigen tocht? Vul hieronder je datum en je doel in.
const MIJN = {
  eventDate: '2027-09-05',
  countdownTo: 'de Horn',
};

const BRON = 'https://raymondkettering-nl.github.io/bergop/widget/bergop-widget.js';
// De opgehaalde code staat in de eigen opslag van Scriptable, los van waar dit script staat.
const fm = FileManager.local();
const opslag = fm.joinPath(fm.libraryDirectory(), 'bergop-widget-code.js');

let code = null;
try {
  const req = new Request(`${BRON}?v=${Math.floor(Date.now() / 36e5)}`); // hooguit een uur oud
  req.timeoutInterval = 10;
  const nieuw = await req.loadString();
  if (req.response.statusCode === 200 && nieuw.includes('module.exports = main')) {
    code = nieuw;
    fm.writeString(opslag, nieuw);
  }
} catch (e) { /* geen internet: de vorige versie gebruiken */ }
if (!code && fm.fileExists(opslag)) code = fm.readString(opslag);

if (!code) {
  const w = new ListWidget();
  const t = w.addText('Bergop kon de widget niet ophalen. Controleer je internet en probeer het zo nog eens.');
  t.textColor = Color.gray();
  if (config.runsInWidget) Script.setWidget(w); else await w.presentMedium();
  Script.complete();
} else {
  const mod = {};
  new Function('module', code)(mod);
  await mod.exports(MIJN);
}
