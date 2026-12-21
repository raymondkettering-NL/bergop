// Bergop-widget: laadscript voor Scriptable.
// Plak dit één keer in Scriptable. Bij elke verversing haalt het de nieuwste widget van internet,
// dus verbeteringen komen vanzelf binnen. Zonder internet draait de laatst opgehaalde versie.
// Eigen tocht? Vul hieronder je datum en je doel in.
const MIJN = {
  eventDate: '2027-09-05',
  countdownTo: 'de Horn',
};

const URL = 'https://raymondkettering-nl.github.io/bergop/widget/bergop-widget.js';
const NAME = 'bergop-widget-code';
const fm = module.filename.includes('/Mobile Documents/') ? FileManager.iCloud() : FileManager.local();
const path = fm.joinPath(module.filename.replace(/\/[^/]*$/, ''), `${NAME}.js`);

try {
  const req = new Request(`${URL}?v=${Math.floor(Date.now() / 36e5)}`); // hooguit een uur oud
  req.timeoutInterval = 10;
  const code = await req.loadString();
  if (req.response.statusCode === 200 && code.includes('module.exports = main')) fm.writeString(path, code);
} catch (e) { /* geen internet: de vorige versie gebruiken */ }

if (!fm.fileExists(path)) {
  const w = new ListWidget();
  w.addText('Bergop kon de widget niet ophalen. Probeer het zo nog eens.').textColor = Color.gray();
  if (config.runsInWidget) Script.setWidget(w); else await w.presentMedium();
  Script.complete();
} else {
  if (fm.isFileStoredIniCloud(path) && !fm.isFileDownloaded(path)) await fm.downloadFileFromiCloud(path);
  const main = importModule(NAME);
  await main(MIJN);
}
