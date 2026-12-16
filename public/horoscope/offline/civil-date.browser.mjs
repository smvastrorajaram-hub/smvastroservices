/** Proleptic-Gregorian civil-date helpers for astronomical years 0000–3000.
 * Date.UTC(year, ...) silently remaps years 0000–0099 to 1900–1999; these
 * helpers deliberately use setUTCFullYear so early-century calculations stay exact.
 */
export function utcDateFromParts(year, month, day, hour=0, minute=0, second=0, millisecond=0) {
  const value = new Date(0);
  value.setUTCHours(0, 0, 0, 0);
  value.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  value.setUTCHours(Number(hour), Number(minute), Number(second), Number(millisecond));
  return value;
}
export function utcMillisFromParts(year, month, day, hour=0, minute=0, second=0, millisecond=0) {
  return utcDateFromParts(year, month, day, hour, minute, second, millisecond).getTime();
}
export function isoDateFromDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new RangeError('A valid civil date is required.');
  const pad = number => String(number).padStart(2, '0');
  return String(date.getUTCFullYear()).padStart(4, '0') + '-' +
    pad(date.getUTCMonth() + 1) + '-' + pad(date.getUTCDate());
}
export function addIsoCalendarDays(date, days, hour=12) {
  const match = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(String(date || ''));
  if (!match) throw new RangeError('A YYYY-MM-DD civil date is required.');
  const value = utcDateFromParts(Number(match[1]), Number(match[2]), Number(match[3]), hour);
  value.setUTCDate(value.getUTCDate() + Number(days));
  return isoDateFromDate(value);
}
