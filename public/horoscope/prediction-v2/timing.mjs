import { DOMAIN_DEFINITIONS } from './domains.mjs';

function domainPlanetSet(domain, input) {
  const related = new Set(domain.karakas);
  for (const house of input.chart.houses) {
    if (!domain.houses.includes(house.number)) continue;
    if (house.lord) related.add(house.lord);
    for (const occupant of house.occupants) related.add(occupant);
  }
  return related;
}

/** Uses only supplied, dated Dasha periods. It does not calculate or extend periods. */
export function buildDashaWindows(input) {
  return DOMAIN_DEFINITIONS.map(domain => {
    const related = domainPlanetSet(domain, input);
    const windows = input.dashas.filter(period => related.has(period.lord) || (period.relatedLords || []).some(lord => related.has(lord))).map(period => ({
      level: period.level,
      lord: period.lord,
      relatedLords: period.relatedLords || [],
      start: period.start,
      end: period.end,
      startUtc:period.startUtc ?? null,
      endUtc:period.endUtc ?? null,
      mdLord: period.mdLord,
      adLord: period.adLord,
      pdLord: period.pdLord,
      polarity: period.polarity,
      source: period.source
    }));
    return { domain: domain.id, windows };
  }).filter(item => item.windows.length);
}

/** Transit windows are passed through as dated input; no future transit is extrapolated. */
export function buildTransitWindows(input) {
  return DOMAIN_DEFINITIONS.map(domain => {
    const related = domainPlanetSet(domain, input);
    const windows = input.transits.filter(event =>
      (event.house !== null && domain.houses.includes(event.house)) || related.has(event.planet)
    ).map(event => ({
      planet: event.planet,
      start: event.start,
      end: event.end,
      startUtc:event.startUtc ?? null,
      endUtc:event.endUtc ?? null,
      endIsHorizonCutoff:event.endIsHorizonCutoff === true,
      house: event.house,
      sign: event.sign,
      polarity: event.polarity,
      ashtakavarga:event.ashtakavarga || null,
      source: event.source
    }));
    return { domain: domain.id, windows };
  }).filter(item => item.windows.length);
}

/** V1's pre-evaluated domain windows are displayed separately from raw MD/AD/PD periods. */
export function buildDomainWindows(input) {
  return DOMAIN_DEFINITIONS.map(domain => ({
    domain: domain.id,
    windows: (input.domainWindows || []).filter(window => window.domain === domain.id).map(window => ({
      start: window.start, end: window.end, source: window.source, v1DomainId: window.v1DomainId
    }))
  })).filter(item => item.windows.length);
}

export function findCurrentWindows(windows, referenceDate) {
  if (!referenceDate) return [];
  return windows.filter(window => window.start <= referenceDate && referenceDate <= window.end);
}

/**
 * V1 v262 treats Vimshottari Dasha periods as half-open intervals:
 * start <= referenceDate < end. Keep this separate from transit/domain
 * windows, whose existing inclusive comparison is preserved.
 */
export function findCurrentDashaWindows(windows, referenceDate) {
  if (!referenceDate) return [];
  return windows.filter(window => window.start <= referenceDate && referenceDate < window.end);
}
