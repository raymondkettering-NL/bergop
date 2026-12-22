// Bergop-widget: haalt zelf steeds de nieuwste versie op.
const f = FileManager.local(), p = f.joinPath(f.libraryDirectory(), 'bergop-widget-code.js'), m = {};
try { const t = await new Request('https://bergop.cc/widget/bergop-widget.js').loadString(); if (t.includes('module.exports = main')) f.writeString(p, t); } catch (e) {}
new Function('module', f.readString(p))(m); await m.exports();
