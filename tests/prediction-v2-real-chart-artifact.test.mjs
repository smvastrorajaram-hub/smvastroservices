import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPredictionV2, DOMAIN_DEFINITIONS, EVENT_RULES } from '../public/horoscope/prediction-v2/index.mjs';
import { findCurrentDashaWindows } from '../public/horoscope/prediction-v2/timing.mjs';
import fixture from './fixtures/prediction-v2-real-chart-fixture.json' with { type: 'json' };

const input = fixture.input;
const result = buildPredictionV2(input);
const referenceDate = input.referenceDate;

function uniqueBy(items, keyFn) {
  return [...new Map(items.map(item => [keyFn(item), item])).values()];
}

function activeDasha(windows) {
  return findCurrentDashaWindows(windows, referenceDate);
}

function assessmentArtifact() {
  const allEvents = result.domains.flatMap(domain => domain.eventPredictions || []);
  const requiredVargas = [...new Set(EVENT_RULES.map(rule => rule.varga))].sort();
  const availableVargas = result.inputCoverage.vargas.slice().sort();
  const missingVargas = requiredVargas.filter(name => !availableVargas.includes(name));
  const eventRulesPresentVarga = EVENT_RULES.filter(rule => availableVargas.includes(rule.varga));
  const eventRulesMissingVarga = EVENT_RULES.filter(rule => !availableVargas.includes(rule.varga));
  const activeDashaWindows = uniqueBy(
    result.timing.dasha.flatMap(row => row.windows).filter(window => activeDasha([window]).length),
    window => [window.level, window.lord, window.start, window.end].join('|')
  );
  const activeTransitWindows = uniqueBy(
    result.timing.transit.flatMap(row => row.windows)
      .filter(window => window.start <= referenceDate && referenceDate <= window.end),
    window => [window.planet, window.start, window.end, window.source || ''].join('|')
  );
  const allDashaWindows = uniqueBy(
    result.timing.dasha.flatMap(row => row.windows),
    window => [window.level, window.lord, window.start, window.end].join('|')
  );
  const allTransitWindows = uniqueBy(
    result.timing.transit.flatMap(row => row.windows),
    window => [window.planet, window.start, window.end, window.source || ''].join('|')
  );
  const duplicateNarrativeCount = result.narrative.length -
    new Set(result.narrative.map(item => JSON.stringify(item))).size;

  return {
    artifactVersion: 'smv-real-chart-qa-artifact-v1',
    generatedAt: new Date().toISOString(),
    classification: fixture._provenance.classification,
    source: fixture._provenance.source,
    referenceDate,
    engine: result.engine,
    mode: result.mode,
    productionActivated: result.productionActivated,
    chartCoverage: {
      d1PlanetCount: result.inputCoverage.natalPlanets,
      d1HouseCount: result.inputCoverage.natalHouses,
      availableVargas,
      requiredVargas,
      missingRequiredVargas: missingVargas,
      ruleCountWithSuppliedVarga: eventRulesPresentVarga.length,
      ruleCountMissingVarga: eventRulesMissingVarga.length
    },
    eventAudit: {
      domainsEvaluated: DOMAIN_DEFINITIONS.length,
      eventClassCount: EVENT_RULES.length,
      generatedEventCount: allEvents.length,
      customerNarrativeCount: result.narrative.length,
      duplicateNarrativeCount,
      directionalSignals: {
        supportiveOrChallengingD1: result.evidence.filter(item =>
          item.chart === 'D1' &&
          ['support','pressure'].includes(item.polarity) &&
          ['house-lord','house-occupant'].includes(item.source)
        ).length,
        supportiveOrChallengingVarga: result.evidence.filter(item =>
          item.chart && item.chart !== 'D1' &&
          ['support','pressure'].includes(item.polarity) &&
          ['varga-house-lord','varga-occupant'].includes(item.source)
        ).length
      },
      perDomain: DOMAIN_DEFINITIONS.map(domain => {
        const rules = EVENT_RULES.filter(rule => rule.domain === domain.id);
        const generated = result.domains.find(item => item.domain === domain.id)?.eventPredictions || [];
        return {
          domain: domain.id,
          eventClasses: rules.map(rule => rule.id),
          requiredVargas: [...new Set(rules.map(rule => rule.varga))],
          availableRequiredVargas: [...new Set(rules.map(rule => rule.varga).filter(name => availableVargas.includes(name)))],
          missingRequiredVargas: [...new Set(rules.map(rule => rule.varga).filter(name => !availableVargas.includes(name)))],
          generatedEvents: generated.map(event => event.eventId),
          generatedCount: generated.length
        };
      })
    },
    duplicationAudit: {
      duplicateNarrativeCount,
      status: duplicateNarrativeCount === 0 ? 'PASS' : 'FAIL',
      note: 'No customer claims were rendered in this run; duplicate check is vacuously clear.'
    },
    dashaTransitAudit: {
      suppliedDashaPeriodCount: result.inputCoverage.dashaPeriods,
      uniqueDashaWindowCount: allDashaWindows.length,
      activeDashaWindows: activeDashaWindows.map(({level,lord,start,end}) => ({level,lord,start,end})),
      suppliedTransitWindowCount: result.inputCoverage.transitWindows,
      uniqueTransitWindowCount: allTransitWindows.length,
      activeTransitWindows: activeTransitWindows.map(({planet,sign,start,end,source}) => ({
        planet, sign:sign || null, start, end, source:source || null
      })),
      generatedEventTimingLinks: allEvents.reduce((sum,event) => sum + event.timeWindows.length,0),
      status: allEvents.length ? 'EVENT_LINKS_REVIEW_REQUIRED' : 'DATE_WINDOWS_PARSED_BUT_EVENT_LINKING_NOT_ASSESSABLE'
    },
    bilingualAudit: {
      tamilNarrativeCount: result.narrative.length,
      englishNarrativeCount: result.narrative.length,
      semanticParityStatus: result.narrative.length ? 'REQUIRES_HUMAN_REVIEW' : 'NOT_ASSESSABLE_NO_GENERATED_CLAIMS',
      note: 'Tamil/English semantic parity cannot be judged when no customer prediction text was generated.'
    },
    outcome: {
      generatedPredictionClaims: 0,
      reportCanBePublished: false,
      reason: 'This reconstructed chart payload has only D1/D9/D20, no validated directional house states, and lacks the divisional charts required by most event classes. Do not infer or fabricate predictions.'
    },
    sourceLimitations: fixture._provenance.limitations
  };
}

test('PDF-derived chart fixture is evaluated directly by V2 and emits a durable QA artifact', async () => {
  assert.equal(result.ok, true);
  assert.equal(result.mode, 'shadow-only');
  assert.equal(result.productionActivated, false);
  assert.equal(result.inputCoverage.natalPlanets, 9);
  assert.equal(result.inputCoverage.natalHouses, 12);
  assert.deepEqual(result.inputCoverage.vargas.slice().sort(), ['D20','D9']);
  assert.equal(EVENT_RULES.length, 62);
  assert.equal(DOMAIN_DEFINITIONS.length, 41);
  assert.ok(result.domains.every(domain => domain.eventPredictions.length === 0));
  assert.deepEqual(result.narrative, []);

  const artifact = assessmentArtifact();
  assert.equal(artifact.eventAudit.generatedEventCount, 0);
  assert.equal(artifact.eventAudit.customerNarrativeCount, 0);
  assert.equal(artifact.duplicationAudit.status, 'PASS');
  assert.equal(artifact.bilingualAudit.semanticParityStatus, 'NOT_ASSESSABLE_NO_GENERATED_CLAIMS');
  assert.equal(artifact.chartCoverage.ruleCountMissingVarga, EVENT_RULES.length - artifact.chartCoverage.ruleCountWithSuppliedVarga);
  assert.ok(artifact.chartCoverage.missingRequiredVargas.includes('D10'));
  assert.ok(artifact.chartCoverage.missingRequiredVargas.includes('D24'));
  assert.ok(artifact.dashaTransitAudit.activeDashaWindows.length > 0);
  assert.ok(artifact.dashaTransitAudit.activeTransitWindows.length > 0);
  assert.equal(artifact.outcome.reportCanBePublished, false);

  const root = fileURLToPath(new URL('../', import.meta.url));
  const outputDir = join(root, 'artifacts', 'prediction-v2-real-chart');
  await mkdir(outputDir, { recursive: true });
  await writeFile(join(outputDir, 'assessment.json'), JSON.stringify(artifact, null, 2) + '\n', 'utf8');
  const reportLines = [
    '# Prediction Engine V2 — Real Chart QA Artifact',
    '',
    '- Reference date: ' + referenceDate,
    '- Classification: ' + artifact.classification,
    '- Engine: ' + artifact.engine,
    '- Evaluated life domains: ' + artifact.eventAudit.domainsEvaluated,
    '- Event classes inspected: ' + artifact.eventAudit.eventClassCount,
    '- Generated event predictions: ' + artifact.eventAudit.generatedEventCount,
    '- Available divisional charts: ' + artifact.chartCoverage.availableVargas.join(', '),
    '- Missing required divisional charts: ' + artifact.chartCoverage.missingRequiredVargas.join(', '),
    '- Current Dasha windows parsed: ' + artifact.dashaTransitAudit.activeDashaWindows.length,
    '- Current Transit windows parsed: ' + artifact.dashaTransitAudit.activeTransitWindows.length,
    '',
    'No customer-facing prediction was emitted. This is intentional: the supplied reconstruction does not contain validated directional house states and does not include most required divisional charts.',
    '',
    'This artifact validates input handling, omission safety, de-duplication, and date-window parsing only. It does not validate astrological accuracy or Tamil/English semantic equivalence.'
  ];
  await writeFile(join(outputDir, 'README.md'), reportLines.join('\n') + '\n', 'utf8');

  console.log('PREDICTION_V2_REAL_CHART_ARTIFACT ' + JSON.stringify(artifact));
});
