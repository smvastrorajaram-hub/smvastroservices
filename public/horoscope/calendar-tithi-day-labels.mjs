/**
 * SMV CALENDAR tithi number for each civil day (sunrise-to-next-sunrise Panchanga day).
 *
 * Goal: over a lunar month every tithi number appears once, in order -
 * no blank ("—") day and no repeated number.
 *
 * Plain "tithi at sunrise" cannot do that, because
 *   - vriddhi : the same tithi is running at two sunrises in a row (number repeats)
 *   - kshaya  : a tithi starts and ends between two sunrises (number is skipped)
 *
 * Rule used here (tithi numbers are 1..30, 30 -> 1 wraps):
 *   1. Normal day                    -> the tithi at sunrise.
 *   2. Day after a vriddhi repeat    -> the tithi that BEGINS after sunrise on that day
 *      (the "second part" of the day). This continues for the following days,
 *      each showing the tithi that begins after its own sunrise, until a kshaya day.
 *   3. Kshaya day while shifted      -> the tithi that begins after sunrise; this
 *      absorbs the skipped tithi and the next day returns to the sunrise tithi.
 *   4. Kshaya day while not shifted  -> both numbers, e.g. [11, 12].
 *
 * The module is pure: callers pass an async sunrise-tithi lookup, so it can be
 * tested without the ephemeris and reused by the Calendar worker.
 */

const wrap30 = n => (((n - 1) % 30) + 30) % 30 + 1;
const gap = (from, to) => (((to - from) % 30) + 30) % 30;
const isTithi = n => Number.isInteger(n) && n >= 1 && n <= 30;

/** Same tithi at two consecutive sunrises. */
export function isVriddhiDay(previousSunriseTithi, sunriseTithi) {
  return isTithi(previousSunriseTithi) && isTithi(sunriseTithi) && previousSunriseTithi === sunriseTithi;
}

/** One tithi begins and ends entirely inside this sunrise-to-sunrise day. */
export function isKshayaDay(sunriseTithi, nextSunriseTithi) {
  return isTithi(sunriseTithi) && isTithi(nextSunriseTithi) && gap(sunriseTithi, nextSunriseTithi) === 2;
}

/**
 * True when the day is in the "shifted" state: a vriddhi day happened and no
 * kshaya day has absorbed it yet.
 *
 * @param {string} date                 YYYY-MM-DD
 * @param {(date:string)=>Promise<number|null>} sunriseTithiOf
 * @param {(date:string, days:number)=>string} shiftDate
 */
export async function isShiftedDay(date, sunriseTithiOf, shiftDate, { maxLookbackDays = 75 } = {}) {
  let day = date;
  let current = await sunriseTithiOf(day);
  let next = await sunriseTithiOf(shiftDate(day, 1));
  for (let step = 0; step <= maxLookbackDays; step++) {
    const previous = await sunriseTithiOf(shiftDate(day, -1));
    if (!isTithi(current) || !isTithi(previous)) return false;
    // A kshaya on an EARLIER day already absorbed the shift for the days after it.
    if (step > 0 && isKshayaDay(current, next)) return false;
    if (isVriddhiDay(previous, current)) return true;
    day = shiftDate(day, -1);
    next = current;
    current = previous;
  }
  return false;
}

/**
 * Tithi number(s) to print on the calendar cell for one day.
 * Returns [] only when no sunrise tithi exists (e.g. polar day/night).
 */
export async function calendarTithiLabelsForDate(date, sunriseTithiOf, shiftDate, options = {}) {
  const current = await sunriseTithiOf(date);
  if (!isTithi(current)) return [];
  const next = await sunriseTithiOf(shiftDate(date, 1));
  const later = wrap30(current + 1);
  if (await isShiftedDay(date, sunriseTithiOf, shiftDate, options)) {
    // The tithi still running at next sunrise is the same one: nothing new begins, keep it.
    if (isTithi(next) && gap(current, next) === 0) return [current];
    return [later];
  }
  if (isKshayaDay(current, next)) return [current, later];
  return [current];
}

export function isValidCalendarTithiLabels(labels) {
  return Array.isArray(labels) && labels.length >= 1 && labels.length <= 2 && labels.every(isTithi);
}
