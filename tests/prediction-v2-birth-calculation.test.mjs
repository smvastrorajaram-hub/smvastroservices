import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildPredictionV2FromBirthData,
  DOMAIN_DEFINITIONS,
  EVENT_RULES,
  VARGA_DIVISIONS,
  vargaSign,
  vargaLongitude
} from '../public/horoscope/prediction-v2/index.mjs';
import {
  vargaSign as referenceVargaSign,
  vargaLongitude as referenceVargaLongitude
} from '../public/horoscope/offline/astro_advanced.browser.mjs';

const birthInput = Object.freeze({
  birthDate: '1994-06-15',
  birthTime: '13:03:00',
  latitude: 11.23,
  longitude: 78.88,
  timezone: 'Asia/Kolkata',
  birthPlace: 'Perambalur, Tamil Nadu, India',
  referenceDate: '2026-12-08',
  language: 'ta',
  transitHorizonDays: 90
});

test('V2 Parashari Varga transforms match the independently maintained repository boundary oracle', () => {
  const commonDivisions = [2,3,4,7,9,10,12,16,20,24,27,30,40,45,60];
  let assertions = 0;
  for (let sign = 0; sign < 12; sign++) {
    for (const division of commonDivisions) {
      const boundaries = division === 30
        ? (sign % 2 === 0 ? [0,5,10,18,25,30] : [0,5,12,20,25,30])
        : Array.from({length:division + 1}, (_,index) => index * 30 / division);
      const degrees = new Set([0.00001, 29.99999]);
      for (const boundary of boundaries) {
        for (const delta of [-0.00001,0,0.00001]) {
          // Non-integer mathematical boundaries can round one ULP below
          // the intended boundary when natalSign * 30 + degree is formed.
          // Compare both sides; only test the exact point when representable.
          if (delta === 0 && !Number.isInteger(boundary)) continue;
          const degree = boundary + delta;
          if (degree >= 0 && degree < 30) degrees.add(degree);
        }
      }
      for (const degree of degrees) {
        const longitude = sign * 30 + degree;
        assert.equal(
          vargaSign(longitude, division),
          referenceVargaSign(longitude, division),
          'D' + division + ' sign mapping at natal sign ' + sign + ' degree ' + degree
        );
        assert.ok(
          Math.abs(vargaLongitude(longitude, division) - referenceVargaLongitude(longitude, division)) < 1e-7,
          'D' + division + ' transformed longitude at natal sign ' + sign + ' degree ' + degree
        );
        assertions += 2;
      }
    }
  }
  assert.ok(assertions > 10000);
});

test('D6 uses the explicitly selected Narasimha Rao six-part convention', () => {
  // Mercury at 11° Gemini: third five-degree division counted from Aries = Gemini.
  assert.equal(vargaSign(2 * 30 + 11, 6), 2);
  // Jupiter at 19° Scorpio: fourth five-degree division counted from Libra = Capricorn.
  assert.equal(vargaSign(7 * 30 + 19, 6), 9);
  assert.equal(Math.floor(vargaLongitude(2 * 30 + 11, 6) / 30), 2);
  assert.equal(Math.floor(vargaLongitude(7 * 30 + 19, 6) / 30), 9);
});

test('Swiss Ephemeris independently calculates D1, 15 BPHS Vargas plus separate D6, Dasha and Transit', async () => {
  const result = await buildPredictionV2FromBirthData(birthInput);
  assert.equal(result.ok, true);
  assert.equal(result.mode, 'shadow-only');
  assert.equal(result.productionActivated, false);
  assert.equal(result.calculation.independentlyCalculatedByV2, true);
  assert.equal(result.calculation.usesV1CalculationOrNarrative, false);
  assert.equal(result.calculation.ephemeris, 'SWIEPH local .se1');
  assert.equal(result.calculation.siderealMode, 'Lahiri');
  assert.equal(result.calculation.houseSystem, 'Sripati');
  assert.equal(result.calculation.nodeModel, 'Mean Rahu; Ketu exactly opposite');

  const d1 = result.calculatedChart.D1;
  const vargas = result.calculatedChart.vargas;
  assert.equal(d1.planets.length, 9);
  assert.equal(d1.houses.length, 12);
  assert.ok(Number.isFinite(d1.lagna.longitude));
  assert.ok(Number.isFinite(result.calculation.ayanamsaDegrees));
  assert.equal(result.ashtakavarga.totalBindus,337);
  assert.deepEqual(result.ashtakavarga.planetTotals,{
    Sun:48,Moon:49,Mars:39,Mercury:54,Jupiter:56,Venus:52,Saturn:39
  });
  assert.equal(result.calculation.ashtakavarga.totalBindus,337);
  assert.equal(result.calculation.ashtakavarga.sarvashtakavarga.reduce((sum,value)=>sum+value,0),337);
  assert.equal(Object.keys(vargas).length, VARGA_DIVISIONS.length);
  assert.deepEqual(
    Object.keys(vargas).sort(),
    VARGA_DIVISIONS.map(value => 'D' + value).sort()
  );

  for (const division of VARGA_DIVISIONS) {
    const chart = vargas['D' + division];
    assert.ok(chart, 'Missing D' + division);
    assert.equal(chart.planets.length, 9, 'D' + division + ' planet count');
    assert.equal(chart.houses.length, 12, 'D' + division + ' house count');
    assert.ok(Number.isFinite(chart.lagna.longitude), 'D' + division + ' Lagna longitude');
    assert.ok(chart.planets.every(planet =>
      Number.isFinite(planet.longitude) &&
      planet.longitude >= 0 && planet.longitude < 360 &&
      Number.isInteger(planet.house) && planet.house >= 1 && planet.house <= 12
    ), 'D' + division + ' positions and houses');
  }

  assert.equal(result.inputCoverage.natalPlanets, 9);
  assert.equal(result.inputCoverage.natalHouses, 12);
  assert.deepEqual(result.inputCoverage.vargas.slice().sort(), Object.keys(vargas).sort());
  assert.ok(result.inputCoverage.dashaPeriods >= 800, 'full MD/AD/PD hierarchy is present');
  assert.ok(result.inputCoverage.transitWindows >= 18, 'daily sampled transit sign windows are present');

  const allDasha = [...new Map(result.timing.dasha.flatMap(row => row.windows).map(window => [
    [window.level,window.lord,window.start,window.end].join('|'), window
  ])).values()];
  const activeDasha = allDasha.filter(window =>
    window.start <= birthInput.referenceDate && birthInput.referenceDate < window.end
  );
  assert.ok(activeDasha.some(window => window.level === 'MD'));
  assert.ok(activeDasha.some(window => window.level === 'AD'));
  assert.ok(activeDasha.some(window => window.level === 'PD'));

  const allTransit = [...new Map(result.timing.transit.flatMap(row => row.windows).map(window => [
    [window.planet,window.sign,window.start,window.end,window.source].join('|'), window
  ])).values()];
  const activeTransit = allTransit.filter(window =>
    window.start <= birthInput.referenceDate && birthInput.referenceDate <= window.end
  );
  assert.equal(activeTransit.length, 9, 'one unique active transit sign window per classical body/node');
  const rahuWindows = allTransit.filter(window => window.planet === 'Rahu');
  const ketuWindows = allTransit.filter(window => window.planet === 'Ketu');
  assert.equal(rahuWindows.length, ketuWindows.length, 'Ketu windows must track every Rahu window');
  for (const rahuWindow of rahuWindows) {
    assert.ok(ketuWindows.some(ketuWindow =>
      ketuWindow.start === rahuWindow.start &&
      ketuWindow.end === rahuWindow.end &&
      ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'][
        (['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'].indexOf(rahuWindow.sign) + 6) % 12
      ] === ketuWindow.sign
    ), 'Ketu must remain exactly opposite Rahu for every dated sign window');
  }
  assert.ok(rahuWindows.length > 0 && ketuWindows.length > 0);
  for(const window of allTransit){
    assert.ok(window.ashtakavarga,window.planet+' transit should include BAV/SAV audit');
    assert.ok(Number.isInteger(window.ashtakavarga.sarvaBindus));
    if(['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'].includes(window.planet)){
      assert.ok(Number.isInteger(window.ashtakavarga.bhinnaBindus));
    }else{
      assert.equal(window.ashtakavarga.bhinnaBindus,null);
    }
  }

  // V2 interpretation is now applied, but remains a draft ruleset requiring expert review.
  assert.equal(DOMAIN_DEFINITIONS.length, 19);
  assert.equal(EVENT_RULES.length, 38);
  assert.equal(result.interpretationAudit.applied, true);
  assert.equal(result.interpretationAudit.version, 'smv-jyotisha-interpretation-v2.3.0-draft.1');
  assert.equal(result.interpretationAudit.ruleCount, 5);
  assert.equal(result.interpretationAudit.eventRuleCount, 38);
  assert.equal(result.interpretationAudit.eventRulesReviewed, false);
  assert.equal(result.interpretationAudit.customerReportApproved, false);
  assert.equal(result.interpretationAudit.planetaryConditionAudit.d1ConjunctionCount,result.interpretedChart.D1.conjunctions.length);
  assert.equal(result.interpretationAudit.planetaryConditionAudit.sourceRuleRegistry.length,2);
  assert.ok(result.interpretationAudit.planetaryConditionAudit.combustionByPlanet.Mercury);
  assert.equal(result.interpretationAudit.planetaryConditionAudit.combustionIsFactOnlyNotAnEventVote,true);
  assert.equal(result.interpretationAudit.charts.length, 17);
  assert.equal(result.jaiminiAudit.system,'Jaimini');
  assert.equal(result.jaiminiAudit.separateFromParashari,true);
  assert.equal(result.jaiminiAudit.charaKarakas.rows.length,8);
  assert.equal(result.jaiminiAudit.rashiDrishti.length,12);
  assert.equal(result.jaiminiAudit.rashiDrishtiCount,36);
  assert.equal(result.jaiminiAudit.customerNarrativeApproved,false);
  assert.ok(result.interpretationAudit.charts.every(item => item.status === 'interpreted-draft'));
  assert.ok(result.interpretationAudit.charts.every(item => item.aspects === 49));
  assert.equal(result.interpretationAudit.domainEventAudit.length, 19);
  assert.equal(result.interpretationAudit.generatedEventCount, result.domains.reduce((count,domain) => count + domain.eventPredictions.length,0));
  assert.equal(result.interpretationAudit.generatedDomainCount, result.domains.filter(domain => domain.eventPredictions.length > 0).length);
  assert.ok(result.interpretationAudit.generatedEventCount > 0, 'the real chart should exercise at least one complete D1 + Varga event path');
  assert.ok(result.narrative.length > 0);
  assert.equal(result.domainNarrativeAudit.length,19,'every life domain must be audited');
  assert.ok(result.domainNarrative.length>0,'the real chart should exercise the separate domain-summary path');
  assert.ok(result.domainNarrative.every(item=>item.prediction.ta&&item.prediction.en));
  assert.ok(result.domainNarrative.every(item=>!/அழுத்தம்|மனஅழுத்தம்|this domain|this sector|\\bpressure\\b|\\bconfidence\\b/i.test(JSON.stringify(item))));
  assert.ok(result.narrative.every(item => item.timeWindows.every(window => window.start >= birthInput.referenceDate)), 'rendered event windows must not begin before the report reference date');
  assert.ok(result.narrative.every(item => !/At the same time, [A-Z]/.test(item.prediction.en)), 'mixed English narratives must remain grammatical');
  assert.ok(result.domains.flatMap(domain => domain.eventPredictions).every(event => event.readyForReport === true));
  assert.ok(result.interpretationAudit.eventRuleReview.every(rule => rule.reviewRequired === true));

  const artifact = {
    artifactVersion: 'smv-prediction-v2-swiss-calculation-qa-v1',
    generatedAt: new Date().toISOString(),
    classification: 'de-identified natal-chart calculation QA; branch-only shadow execution',
    calculation: result.calculation,
    chartCoverage: {
      d1Planets: d1.planets.length,
      d1Houses: d1.houses.length,
      vargaDivisions: Object.keys(vargas).sort(),
      planetsInEveryChart: 9,
      housesInEveryVarga: 12
    },
    dashaAudit: {
      parsedPeriods: result.inputCoverage.dashaPeriods,
      uniquePeriods: allDasha.length,
      activeWindows: activeDasha.map(({level,lord,start,end}) => ({level,lord,start,end}))
    },
    transitAudit: {
      windows: result.inputCoverage.transitWindows,
      uniqueWindows: allTransit.length,
      horizonDays: result.calculation.transit.horizonDays,
      activeWindows: activeTransit.map(({planet,sign,house,start,end}) => ({planet,sign,house,start,end})),
      rahuWindows: rahuWindows.length,
      ketuWindows: ketuWindows.length
    },
    predictionAudit: {
      lifeDomains: result.domains.length,
      eventClasses: EVENT_RULES.length,
      generatedEvents: result.interpretationAudit.generatedEventCount,
      generatedDomains: result.interpretationAudit.generatedDomainCount,
      renderedNarratives: result.narrative.length,
      generatedDomainNarratives:result.domainNarrative.length,
      generatedEventIds: result.domains.flatMap(domain => domain.eventPredictions.map(event => event.eventId)),
      outcome: 'Draft source-tagged V2 interpretation rules generated shadow-only event candidates. These are not expert-reviewed or outcome-validated predictions.',
      reportConnected: false,
      customerReportApproved: result.interpretationAudit.customerReportApproved
    },
    ashtakavarga: result.ashtakavarga,
    jaiminiAudit:result.jaiminiAudit,
    domainNarratives:result.domainNarrative,
    domainNarrativeAudit:result.domainNarrativeAudit,
    interpretationAudit: result.interpretationAudit,
    shadowCandidateNarratives: result.narrative,
    eventInternalAudits: result.domains.flatMap(domain => domain.eventPredictions.map(event => ({
      domain: domain.domain,
      eventId: event.eventId,
      direction: event.direction,
      readyForReport: event.readyForReport,
      timeWindows: event.timeWindows,
      assessment: event.internalAssessment
    }))),
    interpretedChart: result.interpretedChart,
    calculatedChart: result.calculatedChart
  };

  const root = fileURLToPath(new URL('../', import.meta.url));
  const outputDir = join(root, 'artifacts', 'prediction-v2-birth-calculation');
  await mkdir(outputDir, {recursive:true});
  await writeFile(join(outputDir, 'assessment.json'), JSON.stringify(artifact, null, 2) + '\n', 'utf8');
  await writeFile(join(outputDir, 'chart.json'), JSON.stringify({calculatedChart:result.calculatedChart,interpretedChart:result.interpretedChart}, null, 2) + '\n', 'utf8');

  console.log('PREDICTION_V2_SWISS_CALCULATION_QA ' + JSON.stringify({
    engine: result.calculation.engine,
    ayanamsaDegrees: result.calculation.ayanamsaDegrees,
    ephemerisFiles: result.calculation.ephemerisFiles,
    D1Planets: d1.planets.length,
    D1Houses: d1.houses.length,
    vargas: Object.keys(vargas).length,
    dashaPeriods: result.inputCoverage.dashaPeriods,
    transitWindows: result.inputCoverage.transitWindows,
    activeDasha: activeDasha.map(({level,lord,start,end}) => ({level,lord,start,end})),
    uniqueDashaPeriods: allDasha.length,
    activeDasha: activeDasha.map(({level,lord,start,end}) => ({level,lord,start,end})),
    uniqueTransitWindows: allTransit.length,
    activeTransitCount: activeTransit.length,
    ashtakavargaTotalBindus: result.ashtakavarga.totalBindus,
    generatedDomainNarratives: result.domainNarrative.length,
    generatedEvents: artifact.predictionAudit.generatedEvents
  }));
});
