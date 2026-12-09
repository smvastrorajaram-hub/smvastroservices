import { DOMAIN_BY_ID } from './domains.mjs';
import { EVENT_RULES, EVENT_CATALOG_VERSION } from './event-catalog.mjs';
import { MIXED_EVENT_NARRATIVES } from './event-narrative-copy.mjs';
import { DOMAIN_NARRATIVE_COPY } from './domain-narrative-copy.mjs';
import { buildEventSpecificTiming } from './event-timing.mjs';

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

function selectContextFocus(domain, rule, d1Support, d1Pressure, direction) {
  const profile = DOMAIN_NARRATIVE_COPY[domain.id];
  if (!profile?.focus) return null;
  const directionalSignals = direction === 'support'
    ? d1Support
    : direction === 'pressure'
      ? d1Pressure
      : [...d1Support, ...d1Pressure];
  const ordered = [...directionalSignals]
    .filter(item => (rule.houses || []).includes(item.house))
    .sort((a,b) => (b.weight ?? 0) - (a.weight ?? 0) || a.house - b.house);
  for (const item of ordered) {
    const copy = profile.focus[item.house];
    if (copy?.ta && copy?.en) return {house:item.house,copy};
  }
  return null;
}

function appendContextFocus(prediction, focus) {
  if (!focus) return prediction;
  return {
    ta: prediction.ta + ' ' + focus.copy.ta,
    en: prediction.en + ' ' + focus.copy.en
  };
}

function buildStrengthContext(input, domain, rule) {
  const strengths = input.strengths;
  const alignment = strengths?.chartAlignment;
  if (!strengths || alignment?.aligned !== true) {
    return {
      available:false,
      status:strengths ? 'independent-chart-not-aligned' : 'not-calculated',
      alignment:alignment || null,
      affectsEventDirection:false,
      note:'Strength totals are not used when the independently calculated BPHS sidecar does not align with the V2 D1 chart.'
    };
  }
  const planetNames = new Set(domain.karakas || []);
  for (const house of input.chart.houses || []) {
    if (!rule.houses.includes(house.number)) continue;
    if (house.lord) planetNames.add(house.lord);
    for (const occupant of house.occupants || []) planetNames.add(occupant);
  }
  const planets = Object.fromEntries([...planetNames]
    .filter(name => strengths.shadbala?.[name])
    .map(name => {
      const row = strengths.shadbala[name];
      return [name, {
        available:row.available === true,
        totalVirupa:row.totalVirupa ?? null,
        requiredVirupa:row.requiredVirupa ?? null,
        ratio:row.ratio ?? null,
        rank:row.rank ?? null,
        isStrong:row.isStrong ?? null,
        status:row.available !== true ? 'unresolved'
          : row.isStrong === true ? 'meets-reference-minimum'
          : row.isStrong === false ? 'below-reference-minimum'
          : 'not-classified'
      }];
    }));
  const houses = (strengths.bhavaBala?.rows || [])
    .filter(row => rule.houses.includes(row.house))
    .map(row => ({
      house:row.house,
      available:row.available === true,
      totalVirupa:row.totalVirupa ?? null,
      totalRupa:row.totalRupa ?? null,
      lord:row.lord || null
    }));
  return {
    available:Object.values(planets).some(row=>row.available) || houses.some(row=>row.available),
    status:'same-chart-aligned-draft-strength-context',
    chartAlignment:alignment,
    shadbala:planets,
    bhavaBala:houses,
    affectsEventDirection:false,
    affectsEventPublicationGate:false,
    note:'Strength is a separate capacity/context measure. It neither creates supportive/pressuring evidence nor changes the D1 + topic-varga event gate.'
  };
}

function buildEventChartAnalysis(input, domain, rule, d1Signals, vargaSignals, eventTimingAudit) {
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
      startUtc:transit.startUtc ?? null,endUtc:transit.endUtc ?? null,
      ashtakavarga:transit.ashtakavarga || null
    })),
    eventSpecific:eventTimingAudit
  };
  return {
    D1:buildChartFacts(input.chart),
    [rule.varga]:buildChartFacts(input.vargas[rule.varga]),
    signalHouses:{
      D1:d1Signals.map(item=>item.house),
      [rule.varga]:vargaSignals.map(item=>item.house)
    },
    ashtakavarga,
    timingEvidence,
    strengthContext:buildStrengthContext(input,domain,rule)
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

  const basePrediction = direction === 'support'
    ? rule.positive
    : direction === 'pressure'
      ? rule.pressure
      : MIXED_EVENT_NARRATIVES[rule.id];
  // A mixed result must have its own event-authored wording. Never stitch
  // two generic paragraphs together with a repeated stock connector.
  if (!basePrediction) return null;

  // Add one evidence-selected topic focus sentence. This remains authored
  // human-readable copy; the selected house is retained only in the private audit.
  const contextFocus = selectContextFocus(domain, rule, d1Support, d1Pressure, direction);
  const prediction = appendContextFocus(basePrediction, contextFocus);
  const eventTiming = buildEventSpecificTiming(input, rule, domain);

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
    timeWindows: eventTiming.timeWindows,
    practicalGuidance: rule.guidance,
    internalAssessment: {
      requiredVarga: rule.varga,
      personalization: {
        mode: contextFocus ? 'evidence-selected-domain-focus' : 'event-catalogue-copy-only',
        focusHouse: contextFocus?.house ?? null
      },
      eventTiming: eventTiming.audit,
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
        [...vargaSupport,...vargaPressure],
        eventTiming.audit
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
/**
 * Explain each of the 38 event gates without lowering the publication threshold.
 * Counts refer to distinct structural houses, not raw evidence-row totals.
 */
export function auditEventCoverage(input, evidence) {
  return EVENT_RULES.map(rule => {
    const domain = DOMAIN_BY_ID.get(rule.domain);
    if (!domain) return {eventId:rule.id,domain:rule.domain,status:'invalid-domain',generated:false};
    if (!input.vargas?.[rule.varga]) {
      return {
        eventId:rule.id,domain:rule.domain,requiredVarga:rule.varga,
        status:'required-varga-missing',generated:false
      };
    }
    const d1Support = houseSignals(evidence,'D1',rule,'support');
    const d1Pressure = houseSignals(evidence,'D1',rule,'pressure');
    const vargaSupport = houseSignals(evidence,rule.varga,rule,'support');
    const vargaPressure = houseSignals(evidence,rule.varga,rule,'pressure');
    const supportReady = d1Support.length >= rule.minD1Signals && vargaSupport.length >= rule.minVargaSignals;
    const pressureReady = d1Pressure.length >= rule.minD1Signals && vargaPressure.length >= rule.minVargaSignals;
    const hasSupport = d1Support.length > 0 || vargaSupport.length > 0;
    const hasPressure = d1Pressure.length > 0 || vargaPressure.length > 0;
    const ready = supportReady || pressureReady;
    let status = 'insufficient-directional-evidence';
    if (supportReady && (pressureReady || hasPressure)) status = 'ready-mixed';
    else if (pressureReady && hasSupport) status = 'ready-mixed';
    else if (supportReady) status = 'ready-support';
    else if (pressureReady) status = 'ready-pressure';
    else if (d1Support.length < rule.minD1Signals && d1Pressure.length < rule.minD1Signals) {
      status = 'insufficient-distinct-d1-houses';
    } else if (vargaSupport.length < rule.minVargaSignals && vargaPressure.length < rule.minVargaSignals) {
      status = 'missing-topic-varga-confirmation';
    }
    return {
      eventId:rule.id,domain:rule.domain,subdomain:rule.subdomain,
      requiredVarga:rule.varga,status,ready,generated:false,
      requiredD1Houses:rule.minD1Signals,requiredVargaHouses:rule.minVargaSignals,
      d1SupportHouses:d1Support.map(item=>item.house),
      d1PressureHouses:d1Pressure.map(item=>item.house),
      vargaSupportHouses:vargaSupport.map(item=>item.house),
      vargaPressureHouses:vargaPressure.map(item=>item.house),
      publicationGate:'D1 distinct-house evidence plus same-direction topic-varga confirmation',
      gateThresholdChanged:false
    };
  });
}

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
