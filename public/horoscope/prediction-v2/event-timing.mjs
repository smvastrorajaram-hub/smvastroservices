/**
 * Event-specific timing candidates for Prediction Engine V2.
 *
 * A reportable time window is emitted only when a topic-related Vimshottari
 * period and a relevant transit window overlap. Periods are treated as
 * half-open intervals when exact UTC bounds exist. Date-only fallback uses
 * the same half-open Dasha end convention conservatively.
 *
 * This is an evidence-convergence filter, not an outcome-calibrated forecast.
 */
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const DAY_MS = 86400000;
const LEVEL_RANK = Object.freeze({PD:3, AD:2, 'MD/AD':1, MD:0});

function validDate(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const stamp = Date.parse(value + 'T00:00:00.000Z');
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10) === value;
}

function validUtc(value) {
  if (typeof value !== 'string' || !UTC_RE.test(value)) return null;
  const stamp = Date.parse(value);
  return Number.isFinite(stamp) ? stamp : null;
}

function dateAtUtc(stamp) {
  return new Date(stamp).toISOString().slice(0,10);
}

function addDays(date, count) {
  return dateAtUtc(Date.parse(date + 'T00:00:00.000Z') + count * DAY_MS);
}

function maxDate(...values) {
  return values.filter(Boolean).sort().at(-1) || null;
}

function minDate(...values) {
  return values.filter(Boolean).sort()[0] || null;
}

function overlap(dasha, transit, referenceDate) {
  const ds = validUtc(dasha.startUtc);
  const de = validUtc(dasha.endUtc);
  const ts = validUtc(transit.startUtc);
  const te = validUtc(transit.endUtc);
  const exact = ds !== null && de !== null && ts !== null && te !== null;

  if (exact) {
    const referenceStart = validDate(referenceDate)
      ? Date.parse(referenceDate + 'T00:00:00.000Z')
      : Number.NEGATIVE_INFINITY;
    const startMs = Math.max(ds, ts, referenceStart);
    const endMs = Math.min(de, te);
    if (!(startMs < endMs)) return null;
    return {
      start: dateAtUtc(startMs),
      end: dateAtUtc(endMs - 1),
      precision: 'exact-utc-overlap',
      startUtc: new Date(startMs).toISOString(),
      endUtcExclusive: new Date(endMs).toISOString()
    };
  }

  if (!validDate(dasha.start) || !validDate(dasha.end) ||
      !validDate(transit.start) || !validDate(transit.end)) return null;

  // V2 Vimshottari periods use start-inclusive/end-exclusive boundaries.
  const dashaLastActiveDate = addDays(dasha.end, -1);
  const start = maxDate(dasha.start, transit.start, validDate(referenceDate) ? referenceDate : null);
  const end = minDate(dashaLastActiveDate, transit.end);
  if (!start || !end || start > end) return null;
  return {start, end, precision:'date-only-conservative', startUtc:null, endUtcExclusive:null};
}

function relevantPlanetsForEvent(input, rule, domain) {
  const relevant = new Set(domain.karakas || []);
  const topicHouses = new Set(rule.houses || []);
  for (const house of input.chart?.houses || []) {
    if (!topicHouses.has(house.number)) continue;
    if (house.lord) relevant.add(house.lord);
    for (const occupant of house.occupants || []) relevant.add(occupant);
  }
  for (const planet of input.chart?.planets || []) {
    if (planet.house && topicHouses.has(planet.house)) relevant.add(planet.name);
  }
  return relevant;
}

function dashaMatches(period, relevantPlanets) {
  const lords = [...new Set([period.lord, ...(period.relatedLords || [])].filter(Boolean))];
  const matchedLords = lords.filter(lord => relevantPlanets.has(lord));
  return matchedLords.length ? matchedLords : null;
}

function transitMatches(transit, relevantPlanets, rule) {
  const byPlanet = Boolean(transit.planet && relevantPlanets.has(transit.planet));
  const byHouse = Number.isInteger(transit.house) && (rule.houses || []).includes(transit.house);
  return byPlanet || byHouse ? {byPlanet, byHouse} : null;
}

function activationSignature(pair) {
  return [
    pair.dashaLevel, pair.dashaLord, pair.mdLord || '', pair.adLord || '',
    pair.pdLord || '', pair.transitPlanet, pair.transitHouse ?? '', pair.transitSign || ''
  ].join('|');
}

function activationPriority(pair) {
  return (LEVEL_RANK[pair.dashaLevel] ?? 0) * 10 +
    (pair.transitMatchedByPlanet ? 3 : 0) +
    (pair.transitMatchedByHouse ? 1 : 0) +
    (pair.matchedDashaLords?.length > 1 ? 1 : 0);
}

/**
 * Return only the overlapping date windows for a single event rule.
 * Non-overlapping Dasha and transit periods are retained in the internal
 * audit but are never passed off as combined event timing.
 */
export function buildEventSpecificTiming(input, rule, domain) {
  const referenceDate = input.referenceDate;
  const relevantPlanets = relevantPlanetsForEvent(input, rule, domain);
  if (!validDate(referenceDate)) {
    return {
      timeWindows:[],
      audit:{
        status:'reference-date-unavailable',
        relatedPlanetNames:[...relevantPlanets].sort(),
        relatedDashaPeriodCount:0,
        relatedTransitWindowCount:0,
        candidateIntersectionCount:0,
        distinctIntersectionWindowCount:0,
        selectedWindowCount:0,
        precision:'not-available',
        selectedWindows:[]
      }
    };
  }
  const relatedDashas = (input.dashas || []).flatMap(period => {
    const matchedDashaLords = dashaMatches(period, relevantPlanets);
    return matchedDashaLords ? [{period, matchedDashaLords}] : [];
  });
  const relatedTransits = (input.transits || []).flatMap(transit => {
    const match = transitMatches(transit, relevantPlanets, rule);
    return match ? [{transit, match}] : [];
  });

  const grouped = new Map();
  let candidateIntersectionCount = 0;
  for (const {period, matchedDashaLords} of relatedDashas) {
    for (const {transit, match} of relatedTransits) {
      const range = overlap(period, transit, referenceDate);
      if (!range) continue;
      candidateIntersectionCount += 1;
      const pair = {
        dashaLevel: period.level || 'MD',
        dashaLord: period.lord || null,
        mdLord: period.mdLord || null,
        adLord: period.adLord || null,
        pdLord: period.pdLord || null,
        matchedDashaLords,
        transitPlanet: transit.planet || null,
        transitHouse: transit.house ?? null,
        transitSign: transit.sign || null,
        transitMatchedByPlanet: match.byPlanet,
        transitMatchedByHouse: match.byHouse,
        ashtakavarga: transit.ashtakavarga || null,
        source: transit.source || null
      };
      const key = range.start + '|' + range.end;
      if (!grouped.has(key)) {
        grouped.set(key, {...range, activationPairs:[], _rank:-1});
      }
      const group = grouped.get(key);
      if (!group.activationPairs.some(item => activationSignature(item) === activationSignature(pair))) {
        group.activationPairs.push(pair);
      }
      group._rank = Math.max(group._rank, activationPriority(pair));
    }
  }

  const candidates = [...grouped.values()]
    .map(item => ({
      ...item,
      activationPairs: item.activationPairs.sort((a,b) => activationPriority(b)-activationPriority(a)),
      activationCount: item.activationPairs.length
    }))
    .sort((a,b) =>
      b._rank-a._rank ||
      a.start.localeCompare(b.start) ||
      a.end.localeCompare(b.end)
    );

  const selected = candidates.slice(0,4).map(({_rank,...item}) => item);
  const selectedPrecision = [...new Set(selected.map(item => item.precision))];
  const status = selected.length
    ? 'convergent-dasha-transit'
    : relatedDashas.length && relatedTransits.length
      ? 'no-overlapping-window'
      : relatedDashas.length
        ? 'related-dasha-only'
        : relatedTransits.length
          ? 'related-transit-only'
          : 'no-related-timing-input';

  return {
    timeWindows: selected.map(({start,end}) => ({start,end})),
    audit: {
      status,
      relatedPlanetNames: [...relevantPlanets].sort(),
      relatedDashaPeriodCount: relatedDashas.length,
      relatedTransitWindowCount: relatedTransits.length,
      candidateIntersectionCount,
      distinctIntersectionWindowCount: candidates.length,
      selectedWindowCount: selected.length,
      precision: selectedPrecision.length === 1 ? selectedPrecision[0] : selectedPrecision.length ? 'mixed' : 'not-available',
      selectedWindows: selected
    }
  };
}
