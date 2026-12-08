import { DOMAIN_BY_ID } from './domains.mjs';
import { EVENT_RULES, EVENT_CATALOG_VERSION } from './event-catalog.mjs';
import { MIXED_EVENT_NARRATIVES } from './event-narrative-copy.mjs';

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

function buildEventChartAnalysis(input, domain, rule, d1Signals, vargaSignals) {
  const houseNumbers = new Set(rule.houses);
  const planetNames = new Set(domain.karakas);
  for (const house of input.chart.houses) {
    if (!houseNumbers.has(house.number)) continue;
    if (house.lord) planetNames.add(house.lord);
    for (const occupant of house.occupants || []) planetNames.add(occupant);
  }
  const buildChartFacts = chart => {
    if (!chart) return {houses:[],planets:[],aspects:[]};
    const houses = chart.houses.filter(house=>houseNumbers.has(house.number)).map(house=>({
      number:house.number,
      sign:house.sign,
      lord:house.lord,
      lordHouse:house.lordHouse ?? null,
      polarity:house.polarity,
      occupants:[...(house.occupants || [])],
      conjunctionCount:(house.occupants || []).length,
      disposition:house.interpretation?.disposition || null,
      supportScore:house.interpretation?.supportScore ?? null,
      pressureScore:house.interpretation?.pressureScore ?? null,
      aspects:(chart.aspects || []).filter(aspect=>aspect.targetHouse===house.number).map(aspect=>({
        from:aspect.from,type:aspect.type,fraction:aspect.fraction,polarity:aspect.polarity
      }))
    }));
    const planets = chart.planets.filter(planet=>planetNames.has(planet.name)).map(planet=>({
      name:planet.name,sign:planet.sign,longitude:planet.longitude,house:planet.house,
      dignity:planet.dignity || null,functionalNature:planet.functionalNature || null,
      naturalNature:planet.naturalNature || null,retrograde:planet.retrograde ?? null,
      combust:planet.combust ?? null,
      solarSeparationDegrees:planet.solarSeparationDegrees ?? null,
      combustionOrbDegrees:planet.combustionOrbDegrees ?? null
    }));
    const aspects = (chart.aspects || []).filter(aspect=>houseNumbers.has(aspect.targetHouse)).map(aspect=>({
      from:aspect.from,targetHouse:aspect.targetHouse,targetSign:aspect.targetSign,
      type:aspect.type,fraction:aspect.fraction,polarity:aspect.polarity,
      sourceRuleId:aspect.sourceRuleId || null
    }));
    const conjunctions=(chart.conjunctions || []).filter(item=>
      item.planets.some(name=>planetNames.has(name))
    );
    return {houses,planets,aspects,conjunctions};
  };
  const relevantD1Signs = [...new Set((input.chart.houses || [])
    .filter(house=>houseNumbers.has(house.number))
    .map(house=>house.sign)
    .filter(Boolean))];
  const ashtakavarga = input.ashtakavarga ? {
    planetTotals:input.ashtakavarga.planetTotals,
    relevantSigns:relevantD1Signs.map(sign=>({
      sign,
      sarvashtakavargaBindus:input.ashtakavarga.sarvashtakavarga?.[input.ashtakavarga.signNames.indexOf(sign)] ?? null,
      bhinna: Object.fromEntries([...planetNames].filter(name=>input.ashtakavarga.bhinna?.[name])
        .map(name=>[name,input.ashtakavarga.bhinna[name][input.ashtakavarga.signNames.indexOf(sign)]]))
    }))
  } : null;
  const timingEvidence = {
    relatedDashaPeriods:(input.dashas || []).filter(period=>
      planetNames.has(period.lord) ||
      (period.relatedLords || []).some(lord=>planetNames.has(lord))
    ).map(period=>({
      level:period.level,lord:period.lord,start:period.start,end:period.end,
      mdLord:period.mdLord,adLord:period.adLord,pdLord:period.pdLord
    })),
    relatedTransits:(input.transits || []).filter(transit=>
      planetNames.has(transit.planet) ||
      (transit.house !== null && rule.houses.includes(transit.house))
    ).map(transit=>({
      planet:transit.planet,sign:transit.sign,house:transit.house,
      start:transit.start,end:transit.end,
      ashtakavarga:transit.ashtakavarga || null
    }))
  };
  return {
    D1:buildChartFacts(input.chart),
    [rule.varga]:buildChartFacts(input.vargas[rule.varga]),
    signalHouses:{
      D1:d1Signals.map(item=>item.house),
      [rule.varga]:vargaSignals.map(item=>item.house)
    },
    ashtakavarga,
    timingEvidence
  };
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
      : MIXED_EVENT_NARRATIVES[rule.id];
  // A mixed result must have its own event-authored wording. Never stitch
  // two generic paragraphs together with a repeated stock connector.
  if (!prediction) return null;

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
      chartAnalysis: buildEventChartAnalysis(
        input, domain, rule,
        [...d1Support,...d1Pressure],
        [...vargaSupport,...vargaPressure]
      ),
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
