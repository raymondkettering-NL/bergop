// Datums als 'YYYY-MM-DD'. Rekenen gebeurt in UTC, zodat zomertijd niets verschuift.
const pad = (n) => String(n).padStart(2, '0');

export const toD = (s) => new Date(`${s}T00:00:00Z`);
export const fmt = (d) => d.toISOString().slice(0, 10);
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
