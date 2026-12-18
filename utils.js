/** Small, dependency-free helpers shared across modules. */

/** Escape a value for safe interpolation into an HTML string. */
export function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

const pad2 = (n) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD (never UTC, so it matches the user's day). */
export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Monday 00:00 (local) of the week containing `date`. */
export function mondayOf(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/** Key identifying a training week, e.g. "2026-12-14" (its Monday). */
export function weekKey(date = new Date()) {
  return dateKey(mondayOf(date));
}

/** Monday = 0 … Sunday = 6. */
export function weekdayIndex(date = new Date()) {
  return (date.getDay() + 6) % 7;
}

/** mm:ss */
export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
}

export function formatDate(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Date(value).toLocaleDateString(undefined, options);
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return 'Late night training?';
  if (h < 12) return 'Good morning.';
  if (h < 18) return 'Good afternoon.';
  return 'Good evening.';
}

/**
 * Parse a user-entered weight such as "65.5" or "65,5".
 * @returns {number|null} kilograms rounded to 0.1, or null when invalid.
 */
export function parseWeight(text, { min = 20, max = 300 } = {}) {
  const n = Number(String(text).trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return Math.round(n * 10) / 10;
}

export const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
