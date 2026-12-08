import { DOMAIN_DEFINITIONS } from './domains.mjs';
import { EVENT_RULES } from './event-catalog.mjs';
import { DOMAIN_NARRATIVE_COPY } from './domain-narrative-copy.mjs';

const STRUCTURAL_SOURCES = new Set(['house-lord','house-occupant','varga-house-lord','varga-occupant']);
const DIRECTIONS = new Set(['support','pressure']);

function uniqueHouses(chart, relevantHouses, direction) {
  const byNumber = new Map();
  for (const house of chart?.houses || []) {
    if (!relevantHouses.has(house.number) || house.polarity !== direction) continue;
    const interpretation = house.interpretation || {};
    if (interpretation.disposition && interpretation.disposition !== 'directional-majority') continue;
    const previous = byNumber.get(house.number);
    const margin = Number.isFinite(interpretation.margin) ? interpretation.margin : 0;
    if (!previous || margin > previous.margin) {
      byNumber.set(house.number, {
        number: house.number,
        sign: house.sign || null,
        lord: house.lord || null,
        lordHouse: house.lordHouse ?? null,
        occupants: [...(house.occupants || [])],
        polarity: direction,
        margin,
        supportScore: interpretation.supportScore ?? null,
        pressureScore: interpretation.pressureScore ?? null
      });
    }
  }
  return [...byNumber.values()].sort((a,b)=>b.margin-a.margin || a.number-b.number);
}

function planetSummary(chart, names) {
  const selected = new Set(names);
  return (chart?.planets || [])
    .filter(planet => selected.has(planet.name))
    .map(planet => ({
      name: planet.name,
      sign: planet.sign || null,
      house: planet.house ?? null,
      dignity: planet.dignity || null,
      functionalNature: planet.functionalNature || null,
      naturalNature: planet.naturalNature || null,
      retrograde: typeof planet.retrograde === 'boolean' ? planet.retrograde : null,
      combust: typeof planet.combust === 'boolean' ? planet.combust : null,
      solarSeparationDegrees: planet.solarSeparationDegrees ?? null,
      combustionOrbDegrees: planet.combustionOrbDegrees ?? null
    }));
}

function houseFactors(chart, selectedHouses) {
  return (chart?.houses || [])
    .filter(house => selectedHouses.has(house.number))
    .map(house => {
      const aspects = (chart.aspects || [])
        .filter(aspect => aspect.targetHouse === house.number)
        .map(aspect => ({
          planet: aspect.from,
          type: aspect.type,
          fraction: aspect.fraction,
          polarity: aspect.polarity
        }));
      return {
        house: house.number,
        sign: house.sign || null,
        lord: house.lord || null,
        lordHouse: house.lordHouse ?? null,
        occupants: [...(house.occupants || [])],
        dignity: (chart.planets || []).find(planet => planet.name === house.lord)?.dignity || null,
        conjunctionCount: (house.occupants || []).length,
        aspects
      };
    });
}

function chartContext(input, domain, relevantHouses, vargaNames, d1Signals, vargaSignals, dominantHouse) {
  const relevantPlanets = new Set(domain.karakas);
  for (const house of input.chart.houses || []) {
    if (!relevantHouses.has(house.number)) continue;
    if (house.lord) relevantPlanets.add(house.lord);
    for (const planet of house.occupants || []) relevantPlanets.add(planet);
  }
  for (const planet of input.chart.planets || []) {
    if (planet.house && relevantHouses.has(planet.house)) relevantPlanets.add(planet.name);
  }
  const vargaContexts = {};
  for (const name of vargaNames) {
    const chart = input.vargas[name];
    if (!chart) continue;
    vargaContexts[name] = {
      houses: houseFactors(chart, relevantHouses),
      planets: planetSummary(chart, relevantPlanets)
    };
  }
  return {
    dominantD1House: dominantHouse?.number ?? null,
    natalHouses: houseFactors(input.chart, relevantHouses),
    natalPlanets: planetSummary(input.chart, relevantPlanets),
    natalConjunctions:(input.chart.conjunctions || []).filter(item=>item.planets.some(name=>relevantPlanets.has(name))),
    vargas: vargaContexts,
    directionalD1Houses: d1Signals.map(item => item.number),
    directionalVargaHouses: vargaSignals.map(item => item.number),
    aspectCount: (input.chart.aspects || []).filter(aspect => relevantHouses.has(aspect.targetHouse)).length
  };
}

function pickDirection(d1Support, d1Pressure, vargaSupport, vargaPressure, rule) {
  const supportReady = d1Support.length >= rule.minD1Signals && vargaSupport.length >= rule.minVargaSignals;
  const pressureReady = d1Pressure.length >= rule.minD1Signals && vargaPressure.length >= rule.minVargaSignals;
  const hasSupport = d1Support.length > 0 || vargaSupport.length > 0;
  const hasPressure = d1Pressure.length > 0 || vargaPressure.length > 0;
  if (supportReady && (pressureReady || hasPressure)) return 'mixed';
  if (pressureReady && hasSupport) return 'mixed';
  if (supportReady) return 'support';
  if (pressureReady) return 'pressure';
  return null;
}

/**
 * Create one parent-level life-area summary only when at least two distinct
 * D1 houses and one relevant Varga house independently point in the same
 * direction. This is intentionally separate from the 38 event predictions.
 */
export function buildDomainNarratives(input, assessments = []) {
  const narratives = [];
  const audits = [];

  for (const domain of DOMAIN_DEFINITIONS) {
    const profile = DOMAIN_NARRATIVE_COPY[domain.id];
    if (!profile) {
      audits.push({domain:domain.id,status:'no-domain-copy',generated:false});
      continue;
    }

    const rules = EVENT_RULES.filter(rule => rule.domain === domain.id);
    const relevantHouseList = [...new Set([
      ...domain.houses,
      ...rules.flatMap(rule => rule.houses)
    ])];
    const relevantHouses = new Set(relevantHouseList);
    const vargaNames = [...new Set([...domain.vargas, ...rules.map(rule=>rule.varga)])]
      .filter(name => Boolean(input.vargas?.[name]));

    if (!vargaNames.length) {
      audits.push({domain:domain.id,status:'required-varga-missing',generated:false});
      continue;
    }

    const d1Support = uniqueHouses(input.chart, relevantHouses, 'support');
    const d1Pressure = uniqueHouses(input.chart, relevantHouses, 'pressure');
    const vargaSupport = vargaNames.flatMap(name => uniqueHouses(input.vargas[name], relevantHouses, 'support')
      .map(item=>({...item,chart:name})));
    const vargaPressure = vargaNames.flatMap(name => uniqueHouses(input.vargas[name], relevantHouses, 'pressure')
      .map(item=>({...item,chart:name})));

    const minimumD1 = Math.max(2, ...rules.map(rule=>rule.minD1Signals));
    const minimumVarga = Math.max(1, ...rules.map(rule=>rule.minVargaSignals));
    const supportReady = d1Support.length >= minimumD1 && vargaSupport.length >= minimumVarga;
    const pressureReady = d1Pressure.length >= minimumD1 && vargaPressure.length >= minimumVarga;
    const hasSupport = d1Support.length > 0 || vargaSupport.length > 0;
    const hasPressure = d1Pressure.length > 0 || vargaPressure.length > 0;

    let direction = null;
    if (supportReady && (pressureReady || hasPressure)) direction = 'mixed';
    else if (pressureReady && hasSupport) direction = 'mixed';
    else if (supportReady) direction = 'support';
    else if (pressureReady) direction = 'pressure';

    if (!direction) {
      audits.push({
        domain:domain.id,status:'silently-omitted',generated:false,
        d1SupportHouses:d1Support.map(item=>item.number),
        d1ImpactHouses:d1Pressure.map(item=>item.number),
        vargaSupportCount:vargaSupport.length,
        vargaImpactCount:vargaPressure.length
      });
      continue;
    }

    const d1Signals = direction === 'support'
      ? d1Support
      : direction === 'pressure'
        ? d1Pressure
        : [...d1Support,...d1Pressure];
    const vargaSignals = direction === 'support'
      ? vargaSupport
      : direction === 'pressure'
        ? vargaPressure
        : [...vargaSupport,...vargaPressure];
    const dominantHouse = [...d1Signals].sort((a,b)=>b.margin-a.margin || a.number-b.number)[0] || null;
    const focus = dominantHouse ? profile.focus?.[dominantHouse.number] : null;

    const copyKey = direction === 'pressure' ? 'impact' : direction;
    let prediction = profile[copyKey];
    if (!prediction) throw new Error('Missing domain narrative copy for ' + domain.id + ' (' + copyKey + ').');
    if (focus) {
      prediction = {
        ta: prediction.ta + ' ' + focus.ta,
        en: prediction.en + ' ' + focus.en
      };
    }

    const context = chartContext(
      input, domain, relevantHouses, vargaNames,
      d1Signals, vargaSignals, dominantHouse
    );
    const eventIds = rules.map(rule=>rule.id);
    const assessment = assessments.find(item=>item.domain===domain.id);
    narratives.push({
      domain:domain.id,
      title:{ta:domain.ta,en:domain.en},
      prediction,
      practicalGuidance:profile.guidance,
      internalAssessment:{
        direction,
        d1SignalHouses:d1Signals.map(item=>item.number),
        vargaSignalHouses:vargaSignals.map(item=>({chart:item.chart,house:item.number})),
        dominantD1House:dominantHouse?.number ?? null,
        eventRuleIds:eventIds,
        evidenceCount:assessment?.evidenceCount ?? 0,
        chartContext:context
      }
    });
    audits.push({
      domain:domain.id,status:'generated-draft',generated:true,direction,
      d1SignalHouseCount:d1Signals.length,
      vargaSignalCount:vargaSignals.length,
      dominantD1House:dominantHouse?.number ?? null
    });
  }

  return {narratives,audit:audits};
}
