// Bergop als app op het beginscherm: schermvullend, zonder adresbalk.
// Een website mag dat niet zelf aanzetten. Op Android kan het met één tik, op de iPhone via Deel.

import { h } from './ui.js';

const LATER = 'bergop.install';
let ask = null; // het installatievenster van Android, als de browser het aanbiedt
let steps = false; // uitleg opengeklapt; blijft open als het scherm opnieuw getekend wordt
const bars = new Set();
const redraw = (done) => bars.forEach((b) => { if (b.el.isConnected) b.draw(done); else bars.delete(b); });

// iPadOS doet zich voor als een Mac; die heeft geen aanraakscherm.
export function phoneOf(ua, touch = 0) {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return 'ios';
  return /Android/.test(ua) ? 'android' : null;
}
export const fullScreen = () => navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const phone = () => phoneOf(navigator.userAgent, navigator.maxTouchPoints);

addEventListener('beforeinstallprompt', (e) => { if (!phone()) return; e.preventDefault(); ask = e; redraw(); });
addEventListener('appinstalled', () => { ask = null; redraw(true); });

const later = () => { try { return !!localStorage.getItem(LATER); } catch { return false; } };

function howTo() {
  const li = phone() === 'ios'
    ? ['Tik op het deelteken: een vierkantje met een pijl omhoog. Zie je het niet, kijk dan achter de drie puntjes.',
      'Kies "Zet op beginscherm". Zie je "Open als webapp", zet dat dan aan. Tik op "Voeg toe".',
      'Open Bergop voortaan met dat icoon. De app begint daar leeg: heb je al een plan, log dan één keer in en alles komt terug.']
    : ['Open het menu van je browser, de drie puntjes.', 'Kies "Toevoegen aan startscherm" of "App installeren".', 'Open Bergop voortaan met dat icoon.'];
  return h('ol', { class: 'install-steps' }, li.map((x) => h('li', {}, x)));
}

// De melding. `always`: in Instellingen, zonder "Niet nu". Geeft null op een computer of als de app al schermvullend is.
export function installBar({ always = false, cls = '' } = {}) {
  if (!phone() || fullScreen() || (!always && later())) return null;
  const el = h('div', { class: `install ${cls}` });
  const draw = (done) => {
    if (done) { el.replaceChildren(h('p', {}, 'Bergop staat op je startscherm. Open hem voortaan met dat icoon.')); return; }
    el.replaceChildren(
      h('p', {}, 'Bergop schermvullend, zonder adresbalk? Zet hem op je beginscherm.'),
      h('div', { class: 'install-b' },
        ask
          ? h('button', { class: 'btn', onclick: async () => { const e = ask; ask = null; await e.prompt(); const r = await e.userChoice; if (r?.outcome !== 'accepted') redraw(); } }, 'Zet op beginscherm')
          : h('button', { class: 'btn', 'aria-expanded': String(steps), onclick: () => { steps = !steps; redraw(); el.querySelector('button')?.focus({ preventScroll: true }); } }, steps ? 'Sluit uitleg' : 'Zo doe je dat'),
        always ? null : h('button', { class: 'linkbtn', onclick: () => { try { localStorage.setItem(LATER, 'later'); } catch { /* privémodus */ } const up = [...document.querySelectorAll('main h1, main h2, main h3')].filter((x) => x.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).pop(); el.remove(); if (up) { up.tabIndex = -1; up.focus({ preventScroll: true }); } } }, 'Niet nu')),
      steps && !ask ? howTo() : '');
  };
  bars.add({ el, draw }); draw();
  return el;
}
