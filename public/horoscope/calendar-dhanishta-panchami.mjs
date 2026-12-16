// PDF p.122 — death-nakshatra Dhanishta Panchami impurity periods.
// Nakshatra numbers are 1-based in the standard 27-star sequence.
import {utcDateFromParts} from './offline/civil-date.browser.mjs';
export const DHANISHTA_PANCHAMI_DURATION_MONTHS = Object.freeze({
  3: 3, 4: 4, 5: 2, 7: 2, 12: 3, 14: 2, 16: 2, 21: 2,
  23: 6, 24: 6, 25: 6, 26: 6, 27: 6
});

function addCalendarMonths(date, months) {
  const match = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) throw new TypeError('A valid YYYY-MM-DD date is required.');
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const source = utcDateFromParts(year, month, day, 12);
  if (source.getUTCFullYear() !== year || source.getUTCMonth() !== month - 1 || source.getUTCDate() !== day)
    throw new TypeError('A valid calendar date is required.');
  const targetMonth = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(targetMonth / 12);
  const targetMonthIndex = targetMonth - targetYear * 12;
  const lastDay = utcDateFromParts(targetYear, targetMonthIndex + 2, 0, 12).getUTCDate();
  const targetDay = Math.min(day, lastDay);
  return String(targetYear).padStart(4, '0') + '-' +
    String(targetMonthIndex + 1).padStart(2, '0') + '-' + String(targetDay).padStart(2, '0');
}

export function calculateDhanishtaPanchamiPeriod({ nakshatraNumber, date, time = '12:00:00' } = {}) {
  const number = Number(nakshatraNumber);
  const durationMonths = DHANISHTA_PANCHAMI_DURATION_MONTHS[number] || null;
  const clock = String(time).match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
  if (!clock) throw new TypeError('A valid local time is required.');
  const normalizedTime = String(clock[1]).padStart(2, '0') + ':' + clock[2] + ':' + (clock[3] || '00');
  return {
    applies: durationMonths !== null,
    nakshatraNumber: Number.isInteger(number) && number >= 1 && number <= 27 ? number : null,
    durationMonths,
    startDate: date,
    startTime: normalizedTime,
    endDate: durationMonths === null ? null : addCalendarMonths(date, durationMonths),
    endTime: durationMonths === null ? null : normalizedTime
  };
}
