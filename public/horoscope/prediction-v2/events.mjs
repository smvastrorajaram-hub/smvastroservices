import { DOMAIN_BY_ID } from './domains.mjs';
import { EVENT_RULES, EVENT_CATALOG_VERSION } from './event-catalog.mjs';

const DIRECTIONAL = new Set(['support', 'pressure']);
const STRUCTURAL_SOURCES = new Set(['house-lord', 'house-occupant', 'varga-house-lord', 'varga-occupant']);

function houseSignals(evidence, chartName, rule, polarity) {
  const byHouse = new Map();
  for (const item of evidence) {
    if (item.chart !== chartName || item.polarity !== polarity) continue;
    if (!STRUCTURAL_SOURCES.has(item.source) || !rule.houses.includes(item.house)) continue;
    const current = byHouse.get(item.house);
    if (!current || item.weight > current.weight) byHouse.set(item.house, item);
  }
  return [...byHouse.values()].sort((a, b) => a.house - b.house);
}

function dateWindowIsUsable(window, referenceDate) {
  return window && typeof window.start === 'string' && typeof window.end === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(window.start) && /^\d{4}-\d{2}-\d{2}$/.test(window.end) &&
    window.start <= window.end && (!referenceDate || window.end >= referenceDate);
}

function collectEventTimeWindows(input, rule, domain) {
  const relevantPlanets = new Set(domain.karakas);
  for (const house of input.chart.houses) {
    if (!rule.houses.includes(house.number)) continue;
    if (house.lord) relevantPlanets.add(house.lord);
    for (const occupant of house.occupants) relevantPlanets.add(occupant);
  }
  for (const planet of input.chart.planets) {
    if (planet.house && rule.houses.includes(planet.house)) relevantPlanets.add(planet.name);
  }

  const windows = [];
  for (const period of input.dashas) {
    const related = relevantPlanets.has(period.lord) ||
      (period.relatedLords || []).some(lord => relevantPlanets.has(lord));
    if (related && dateWindowIsUsable(period, input.referenceDate)) {
      windows.push({
        start: input.referenceDate && period.start < input.referenceDate ? input.referenceDate : period.start,
        end: period.end,
        level: period.level
      });
    }
  }
  for (const transit of input.transits) {
    const related = relevantPlanets.has(transit.planet) ||
      (transit.house !== null && rule.houses.includes(transit.house));
    if (related && dateWindowIsUsable(transit, input.referenceDate)) {
      windows.push({start: transit.start, end: transit.end, level: 'TRANSIT'});
    }
  }

  const unique = new Map();
  for (const window of windows) {
    const key = window.start + '|' + window.end;
    const rank = ({PD: 0, AD: 1, 'MD/AD': 2, MD: 3, TRANSIT: 4})[window.level] ?? 5;
    const old = unique.get(key);
    if (!old || rank < old.rank) unique.set(key, {...window, rank});
  }
  return [...unique.values()]
    .sort((a, b) => a.start.localeCompare(b.start) || a.rank - b.rank || a.end.localeCompare(b.end))
    .slice(0, 4)
    .map(({start, end}) => ({start, end}));
}

function buildOneEvent(input, evidence, rule) {
  const domain = DOMAIN_BY_ID.get(rule.domain);
  if (!domain || !input.vargas[rule.varga]) return null;

  const d1Support = houseSignals(evidence, 'D1', rule, 'support');
  const d1Pressure = houseSignals(evidence, 'D1', rule, 'pressure');
  const vargaSupport = houseSignals(evidence, rule.varga, rule, 'support');
  const vargaPressure = houseSignals(evidence, rule.varga, rule, 'pressure');

  const supportReady = d1Support.length >= rule.minD1Signals && vargaSupport.length >= rule.minVargaSignals;
  const pressureReady = d1Pressure.length >= rule.minD1Signals && vargaPressure.length >= rule.minVargaSignals;
  const hasSupport = d1Support.length > 0 || vargaSupport.length > 0;
  const hasPressure = d1Pressure.length > 0 || vargaPressure.length > 0;

  let direction = null;
  if (supportReady && (pressureReady || hasPressure)) direction = 'mixed';
  else if (pressureReady && hasSupport) direction = 'mixed';
  else if (supportReady) direction = 'support';
  else if (pressureReady) direction = 'pressure';
  if (!direction) return null;

  const prediction = direction === 'support'
    ? rule.positive
    : direction === 'pressure'
      ? rule.pressure
      : {
          ta: rule.positive.ta + ' அதே நேரத்தில், ' + rule.pressure.ta,
          en: rule.positive.en + ' At the same time, ' + rule.pressure.en.charAt(0).toLocaleLowerCase('en-US') + rule.pressure.en.slice(1)
        };

  const trace = [...d1Support, ...d1Pressure, ...vargaSupport, ...vargaPressure].map(item => ({
    chart: item.chart,
    source: item.source,
    house: item.house,
    reference: item.reference,
    polarity: item.polarity,
    weight: item.weight
  }));

  return {
    eventId: rule.id,
    subdomain: rule.subdomain,
    ruleVersion: EVENT_CATALOG_VERSION,
    direction,
    readyForReport: true,
    title: rule.title,
    prediction,
    timeWindows: collectEventTimeWindows(input, rule, domain),
    practicalGuidance: rule.guidance,
    internalAssessment: {
      requiredVarga: rule.varga,
      support: {
        d1HouseCount: d1Support.length,
        vargaHouseCount: vargaSupport.length,
        score: [...d1Support, ...vargaSupport].reduce((sum, item) => sum + item.weight, 0)
      },
      pressure: {
        d1HouseCount: d1Pressure.length,
        vargaHouseCount: vargaPressure.length,
        score: [...d1Pressure, ...vargaPressure].reduce((sum, item) => sum + item.weight, 0)
      },
      trace
    }
  };
}

/**
 * Generate event-level assessments from V2-owned chart evidence.
 * V1 narrative, V1 domain states and V1 domain windows are never consulted.
 * A rule is silent unless D1 has at least two distinct directional houses
 * and its explicitly required varga independently confirms the same direction.
 */
export function buildEventPredictions(input, evidence, assessments) {
  const byDomain = new Map();
  for (const rule of EVENT_RULES) {
    const event = buildOneEvent(input, evidence, rule);
    if (!event) continue;
    if (!byDomain.has(rule.domain)) byDomain.set(rule.domain, []);
    byDomain.get(rule.domain).push(event);
  }

  return assessments.map(assessment => ({
    ...assessment,
    eventPredictions: byDomain.get(assessment.domain) || []
  }));
}

export { EVENT_CATALOG_VERSION, EVENT_RULES };
