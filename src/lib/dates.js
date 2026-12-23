// All day boundaries follow the gym's local calendar (India, UTC+05:30, no daylight saving),
// whatever timezone the server runs in.
export const TIMEZONE = 'Asia/Kolkata';
const OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const shift = (date) => new Date(new Date(date).getTime() + OFFSET_MS);
/** Local calendar parts -> the UTC instant of that local midnight. */
const localMidnight = (y, m, d) => new Date(Date.UTC(y, m, d) - OFFSET_MS);

export const dayKey = (date = new Date()) => shift(date).toISOString().slice(0, 10);
export const monthKey = (date = new Date()) => dayKey(date).slice(0, 7);
export const timeKey = (date = new Date()) => shift(date).toISOString().slice(11, 16);

export const isDayKey = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(`${value}T00:00:00Z`); // 30 Feb rolls over, month 13 is invalid
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

export const startOfDay = (value = new Date()) => {
  const [y, m, d] = (isDayKey(value) ? value : dayKey(value)).split('-').map(Number);
  return localMidnight(y, m - 1, d);
};
export const endOfDay = (value) => new Date(startOfDay(value).getTime() + DAY_MS - 1);
export const addDays = (date, days) => new Date(new Date(date).getTime() + days * DAY_MS);

export const startOfMonth = (date = new Date(), offset = 0) => {
  const s = shift(date);
  return localMidnight(s.getUTCFullYear(), s.getUTCMonth() + offset, 1);
};

/** Adds calendar months to a local day; 31 Jan + 1 month lands on the last day of February. */
export function addMonths(date, months) {
  const s = shift(date);
  const y = s.getUTCFullYear();
  const m = s.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return localMidnight(y, m, Math.min(s.getUTCDate(), lastDay));
}

export const formatDate = (date) =>
  date
    ? new Intl.DateTimeFormat('en-IN', { timeZone: TIMEZONE, day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(date))
    : '-';
export const formatDateTime = (date) =>
  date
    ? new Intl.DateTimeFormat('en-IN', {
        timeZone: TIMEZONE, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
      }).format(new Date(date))
    : '-';
