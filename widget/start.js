// Bergop-widget, eerste keer. In Scriptable plak je alleen deze regel:
//   await eval(await new Request('https://bergop.cc/widget/start.js').loadString())
// Dit script zet het laadscript (bergop-loader.js) op de plek van die regel. Daardoor werkt de
// widget daarna ook zonder internet. Lukt dat niet, dan blijft de regel staan en gewoon werken.
(async () => {
  const get = (name) => new Request(`https://bergop.cc/widget/${name}`).loadString();
  const loader = await get('bergop-loader.js');
  try {
    const fm = module.filename.includes('iCloud') ? FileManager.iCloud() : FileManager.local();
    // Alleen als er echt niets anders in het script staat dan die ene regel.
    const own = fm.readString(module.filename).split('\n').filter((l) => l.trim() && !l.startsWith('//')).join('').trim();
    if (/^await eval\(.*widget\/start\.js.*\);?$/.test(own) && loader.includes('bergop-widget-code.js')) fm.writeString(module.filename, loader);
  } catch (e) { /* dan de volgende keer */ }
  const code = await get('bergop-widget.js');
  const m = {};
  new Function('module', code)(m);
  await m.exports();
})();
