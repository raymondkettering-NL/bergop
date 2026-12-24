// Het logo: de B van Bergop, met een weg die door de twee buiken van de letter naar de top slingert.
// In een kop staat hij als eerste letter van het woord. Dezelfde B staat in icon.svg en de iconen
// (tools/make-logo.ps1).
import { h, s as svg } from './ui.js';

export const B = 'M0 0H36C61 0 74 13 74 34C74 46 68 54 58 58C71 62 79 72 79 86C79 109 64 120 38 120H0ZM39 120C41 111 61 106 61 90C61 74 33 71 33 60C33 50 57 47 57 33C57 22 40 17 31 11Q28 9 26.500 11.500T28 16C35 21 49 25 49 33C49 42 20 45 20 61C20 77 46 78 46 90C46 101 17 103 17 120Z';
export const brandB = () => svg('svg', { viewBox: '0 0 79 120', class: 'brand-b', 'aria-hidden': 'true' }, svg('path', { d: B, 'fill-rule': 'evenodd' }));
// Een schermlezer hoort "Bergop"; wie de tekst uitleest (zoekmachines) krijgt ook gewoon het hele woord.
export const wordmark = () => h('span', { class: 'brand', role: 'img', 'aria-label': 'Bergop' }, h('span', { class: 'sr' }, 'B'), brandB(), 'ergop');
