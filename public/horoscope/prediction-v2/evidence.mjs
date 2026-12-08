import { DOMAIN_DEFINITIONS } from './domains.mjs';
import { EVENT_RULES } from './event-catalog.mjs';

const BASE_WEIGHT = Object.freeze({
  'house-lord': 1.4,
  'house-occupant': 1,
  aspect: 1,
  'varga-house-lord': 1.2,
  'varga-occupant': 0.9,
  'transit-window': 1,
  'dasha-period': 1.1,
  'explicit-domain-evidence': 1
});

function makeItem(domain, source, reference, polarity = 'neutral', weight, details = {}) {
  return {
    domain,
    source,
    reference: reference || 'unspecified calculated factor',
    polarity: ['support', 'pressure', 'mixed'].includes(polarity) ? polarity : 'neutral',
    weight: Number.isFinite(weight) ? Math.max(0, Math.min(5, weight)) : (BASE_WEIGHT[source] ?? 1),
    ...details
  };
}

function planetByName(chart, name) {
  return chart.planets.find(planet => planet.name === name) || null;
}

function chartEvidenceForDomain(domain, chart, chartName) {
  const out = [];
  const houseSet = new Set(domain.houses);
  const relevantPlanets = new Set(domain.karakas);

  for (const house of chart.houses) {
    if (!houseSet.has(house.number)) continue;
    if (house.lord) {
      relevantPlanets.add(house.lord);
      out.push(makeItem(domain.id, chartName === 'D1' ? 'house-lord' : 'varga-house-lord', house.lord, house.polarity, undefined, {
        chart: chartName, house: house.number, relation: 'lord-of-relevant-house', placementHouse: house.lordHouse
      }));
    }
    for (const occupant of house.occupants) {
      relevantPlanets.add(occupant);
      out.push(makeItem(domain.id, chartName === 'D1' ? 'house-occupant' : 'varga-occupant', occupant, house.polarity, undefined, {
        chart: chartName, house: house.number, relation: 'occupies-relevant-house'
      }));
    }
  }

  for (const aspect of chart.aspects) {
    const hitsHouse = aspect.targetHouse !== null && houseSet.has(aspect.targetHouse);
    const hitsPlanet = aspect.toPlanet && relevantPlanets.has(aspect.toPlanet);
    if (!hitsHouse && !hitsPlanet) continue;
    out.push(makeItem(domain.id, 'aspect', aspect.from, aspect.polarity, Number.isFinite(aspect.fraction) ? BASE_WEIGHT.aspect * aspect.fraction : undefined, {
      chart: chartName,
      targetHouse: aspect.targetHouse,
      targetPlanet: aspect.toPlanet,
      aspectType: aspect.type,
      sourceRuleId: aspect.sourceRuleId || null,
      targetRelation: hitsHouse ? 'relevant-house' : 'relevant-planet'
    }));
  }

  // Dignity and raw strength are retained as metadata only; they are not silently
  // converted into favourable/adverse signals without a reviewed source rule.
  for (const name of relevantPlanets) {
    const planet = planetByName(chart, name);
    if (!planet) continue;
    if (planet.dignity || planet.strength !== null || planet.retrograde !== null || planet.combust !== null) {
      out.push(makeItem(domain.id, 'planet-condition-metadata', name, planet.polarity, 0, {
        chart: chartName, dignity: planet.dignity, strength: planet.strength,
        retrograde: planet.retrograde, combust: planet.combust
      }));
    }
  }
  return out;
}

export function buildDomainEvidence(input) {
  const all = [];
  for (const domain of DOMAIN_DEFINITIONS) {
    const eventRules = EVENT_RULES.filter(rule => rule.domain === domain.id);
    const eventHouseSet = new Set(eventRules.flatMap(rule => rule.houses));
    const evidenceDomain = {
      ...domain,
      houses: [...new Set([...domain.houses, ...eventHouseSet])]
    };
    const eventVargaSet = new Set(eventRules.map(rule => rule.varga));
    const requiredVargas = [...new Set([...domain.vargas, ...eventVargaSet])];

    all.push(...chartEvidenceForDomain(evidenceDomain, input.chart, 'D1'));
    for (const vargaName of requiredVargas) {
      const varga = input.vargas[vargaName];
      if (varga) all.push(...chartEvidenceForDomain(evidenceDomain, varga, vargaName));
    }

    const d1 = input.chart;
    const relevantHouseLords = new Set(d1.houses.filter(h => evidenceDomain.houses.includes(h.number) && h.lord).map(h => h.lord));
    const relevantOccupants = new Set(d1.houses.filter(h => evidenceDomain.houses.includes(h.number)).flatMap(h => h.occupants));
    const relevantPlanets = new Set([...domain.karakas, ...relevantHouseLords, ...relevantOccupants]);

    for (const period of input.dashas) {
      if (!relevantPlanets.has(period.lord) && !(period.relatedLords || []).some(lord => relevantPlanets.has(lord))) continue;
      all.push(makeItem(domain.id, 'dasha-period', period.lord, period.polarity, undefined, {
        level: period.level, start: period.start, end: period.end,
        mdLord: period.mdLord, adLord: period.adLord, pdLord: period.pdLord
      }));
    }
    for (const transit of input.transits) {
      if ((transit.house !== null && evidenceDomain.houses.includes(transit.house)) || relevantPlanets.has(transit.planet)) {
        all.push(makeItem(domain.id, 'transit-window', transit.planet, transit.polarity, undefined, {
          start: transit.start, end: transit.end, house: transit.house, sign: transit.sign,
          bhinnaBindus:transit.ashtakavarga?.bhinnaBindus ?? null,
          sarvaBindus:transit.ashtakavarga?.sarvaBindus ?? null
        }));
      }
    }
  }

  for (const item of input.domainEvidence) {
    if (!DOMAIN_DEFINITIONS.some(domain => domain.id === item.domain)) continue;
    all.push(makeItem(item.domain, 'explicit-domain-evidence', item.reference || item.source, item.polarity, item.weight, {
      start: item.start, end: item.end, date: item.date, sourceLabel: item.source
    }));
  }

  return all;
}
