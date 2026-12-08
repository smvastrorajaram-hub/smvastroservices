/**
 * V2-owned Vimshottari Dasha sequence.
 * Periods are generated from the calculated sidereal Moon longitude, not
 * imported from V1 or from a previously rendered report.
 */
export const VIMSHOTTARI_ORDER = Object.freeze([
  'Ketu','Venus','Sun','Moon','Mars','Rahu','Jupiter','Saturn','Mercury'
]);
export const VIMSHOTTARI_YEARS = Object.freeze({
  Ketu:7, Venus:20, Sun:6, Moon:10, Mars:7, Rahu:18, Jupiter:16, Saturn:19, Mercury:17
});
const NAKSHATRA_SPAN = 360 / 27;
const YEAR_DAYS = 365.2422;
const DAY_MS = 86400000;

function isoDate(milliseconds) {
  return new Date(milliseconds).toISOString().slice(0,10);
}
function isoDateTime(milliseconds) {
  return new Date(milliseconds).toISOString();
}
function sequenceFrom(lord) {
  const index = VIMSHOTTARI_ORDER.indexOf(lord);
  if (index < 0) throw new RangeError('Unknown Vimshottari Dasha lord: ' + lord);
  return VIMSHOTTARI_ORDER.slice(index).concat(VIMSHOTTARI_ORDER.slice(0,index));
}

function subPeriods(parentLord, startMs, endMs, level, inherited) {
  const totalMs = endMs - startMs;
  if (!(totalMs > 0)) return [];
  let cursor = startMs;
  return sequenceFrom(parentLord).map(lord => {
    const duration = totalMs * (VIMSHOTTARI_YEARS[lord] / 120);
    const end = cursor + duration;
    const row = {
      level,
      lord,
      start: isoDate(cursor),
      end: isoDate(end),
      startUtc:isoDateTime(cursor),
      endUtc:isoDateTime(end),
      source: 'v2-swiss-moon-vimshottari',
      mdLord: inherited.mdLord,
      adLord: level === 'AD' ? lord : inherited.adLord
    };
    if (level === 'AD') {
      row.children = subPeriods(lord, cursor, end, 'PD', {
        mdLord: inherited.mdLord,
        adLord: lord
      });
    }
    cursor = end;
    return row;
  });
}

export function buildVimshottariPeriods({moonLongitude, birthUtcMilliseconds}) {
  const moon = Number(moonLongitude);
  const birthMs = Number(birthUtcMilliseconds);
  if (!Number.isFinite(moon) || moon < 0 || moon >= 360) {
    throw new RangeError('Vimshottari calculation requires the sidereal Moon longitude.');
  }
  if (!Number.isFinite(birthMs)) throw new RangeError('Vimshottari calculation requires the resolved UTC birth instant.');

  const normalizedMoon = ((moon % 360) + 360) % 360;
  const nakshatraIndex = Math.floor(normalizedMoon / NAKSHATRA_SPAN);
  const withinNakshatra = normalizedMoon - nakshatraIndex * NAKSHATRA_SPAN;
  const elapsedFraction = withinNakshatra / NAKSHATRA_SPAN;
  const firstLord = VIMSHOTTARI_ORDER[nakshatraIndex % 9];
  const firstBalanceYears = VIMSHOTTARI_YEARS[firstLord] * (1 - elapsedFraction);
  let cursor = birthMs;
  const periods = [];

  for (const lord of sequenceFrom(firstLord)) {
    const durationYears = lord === firstLord ? firstBalanceYears : VIMSHOTTARI_YEARS[lord];
    const end = cursor + durationYears * YEAR_DAYS * DAY_MS;
    const children = subPeriods(lord, cursor, end, 'AD', {mdLord:lord, adLord:null});
    periods.push({
      level: 'MD',
      lord,
      start: isoDate(cursor),
      end: isoDate(end),
      startUtc:isoDateTime(cursor),
      endUtc:isoDateTime(end),
      source: 'v2-swiss-moon-vimshottari',
      durationYears,
      children
    });
    cursor = end;
  }

  return {
    periods,
    metadata: {
      method: 'Vimshottari from sidereal Moon nakshatra and within-nakshatra balance',
      yearConventionDays: YEAR_DAYS,
      nakshatraIndex: nakshatraIndex + 1,
      elapsedFraction,
      startingMahadashaLord: firstLord,
      firstMahadashaBalanceYears: firstBalanceYears,
      totalMahadashaRows: periods.length,
      totalAntardashaRows: periods.reduce((n,row) => n + row.children.length, 0),
      totalPratyantardashaRows: periods.reduce((n,row) => n + row.children.reduce((m,child) => m + (child.children?.length || 0), 0), 0)
    }
  };
}
