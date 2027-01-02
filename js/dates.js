// Datums als 'YYYY-MM-DD'. Rekenen gebeurt in UTC, zodat zomertijd niets verschuift.
const pad = (n) => String(n).padStart(2, '0');

export const toD = (s) => new Date(`${s}T00:00:00Z`);
export const fmt = (d) => d.toISOString().slice(0, 10);
// Bestaat deze dag echt? Zo niet, dan loopt rekenen ermee vast.
export const isDay = (s) => { const d = typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) ? toD(s) : null; return !!d && !Number.isNaN(d.getTime()) && fmt(d) === s; };
export const addDays = (s, n) => fmt(new Date(toD(s).getTime() + n * 864e5));
export const dow = (s) => (toD(s).getUTCDay() + 6) % 7; // maandag = 0
export const weekStart = (s) => addDays(s, -dow(s));
export const daysBetween = (a, b) => Math.round((toD(b) - toD(a)) / 864e5);
export const weeksBetween = (a, b) => Math.floor(daysBetween(weekStart(a), weekStart(b)) / 7);
export const month = (s) => toD(s).getUTCMonth() + 1;

export function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const DAYS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const DAYS_LONG = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

export const dayShort = (s) => DAYS[dow(s)];
export const dayLong = (s) => DAYS_LONG[dow(s)];
export const dayNames = DAYS;
export const dateNice = (s) => `${toD(s).getUTCDate()} ${MONTHS[month(s) - 1]}`;
export const dateFull = (s) => `${dayShort(s)} ${dateNice(s)}`;

// Eerste paasdag volgens de gregoriaanse kalender (de methode van Meeus, Jones en Butcher).
export function easter(year) {
  const a = year % 19; const b = Math.floor(year / 100); const c = year % 100;
  const g = Math.floor((8 * b + 13) / 25);
  const x = (19 * a + b - Math.floor(b / 4) - g + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - x - (c % 4)) % 7;
  const m = Math.floor((a + 11 * x + 22 * l) / 451);
  const n = x + l - 7 * m + 114;
  return `${year}-${pad(Math.floor(n / 31))}-${pad((n % 31) + 1)}`;
}

// De dagen waarop het schema leeg blijft als je je feestdagen vrij houdt: { name, extra }, anders null.
// extra: op Pasen en Pinksteren biedt de app een rit naar keuze aan.
const FIXED = { '12-25': 'eerste kerstdag', '12-26': 'tweede kerstdag', '12-31': 'oudjaarsdag', '01-01': 'nieuwjaarsdag', '01-02': 'de dag na nieuwjaar' };
const MOVING = { '-2': 'Goede Vrijdag', 0: 'eerste paasdag', 1: 'tweede paasdag', 39: 'Hemelvaartsdag', 40: 'de dag na Hemelvaart', 49: 'eerste pinksterdag', 50: 'tweede pinksterdag' };
const EXTRA = [0, 1, 49, 50];
export function freeDay(date) {
  const year = date.slice(0, 4); const day = date.slice(5);
  if (FIXED[day]) return { name: FIXED[day], extra: false };
  const n = daysBetween(easter(Number(year)), date);
  if (MOVING[n]) return { name: MOVING[n], extra: EXTRA.includes(n) };
  // Valt 27 april op zondag, dan is Koningsdag een dag eerder.
  if (date === (dow(`${year}-04-27`) === 6 ? `${year}-04-26` : `${year}-04-27`)) return { name: 'Koningsdag', extra: false };
  return null;
}
// Hetzelfde, maar met wat je zelf koos: feestdagen vrij of niet, en op welke dagen je toch gewoon traint (op naam, dus elk jaar).
export function freeFor(settings, date) {
  const day = settings.holidays ? freeDay(date) : null;
  return day && !(settings.holidayTrain || []).includes(day.name) ? day : null;
}
