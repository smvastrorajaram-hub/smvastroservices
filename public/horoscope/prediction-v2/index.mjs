import { normalizePredictionInput, PREDICTION_V2_VERSION } from './input.mjs';
import { DOMAIN_DEFINITIONS } from './domains.mjs';
import { buildDomainEvidence } from './evidence.mjs';
import { buildDashaWindows, buildTransitWindows, buildDomainWindows, findCurrentWindows, findCurrentDashaWindows } from './timing.mjs';
import { scoreDomainEvidence, summarizeAssessment } from './scoring.mjs';
import { buildBilingualNarrative, buildBilingualDomainNarrative } from './narrative.mjs';
import { buildDomainNarratives } from './domain-narrative.mjs';
import { buildEventPredictions, auditEventCoverage, EVENT_CATALOG_VERSION, EVENT_RULES } from './events.mjs';
import { comparePredictionVersions } from './compare.mjs';
import { adaptV1EvidenceForPredictionV2 } from './adapter.mjs';
import { calculatePredictionV2Input } from './calculation.mjs';
import { applyJyotishaInterpretation, JYOTISHA_INTERPRETATION_VERSION, JYOTISHA_RULE_REGISTRY, EVENT_INTERPRETATION_REGISTRY } from './jyotisha-interpretation.mjs';
import { buildAshtakavarga } from './ashtakavarga.mjs';
import { buildJaiminiSupplementaryAnalysis } from './jaimini.mjs';
import { adaptSMVWebsiteFullResultForPredictionV2 } from './website-adapter.mjs';

/** Read-only V2 shadow evaluator; never calls or changes V1 or production state. */
export function buildPredictionV2(rawInput) {
  const input = normalizePredictionInput(rawInput);
  let ashtakavarga = input.ashtakavarga || null;
  if (!ashtakavarga) {
    try {
      ashtakavarga = buildAshtakavarga(input.chart);
    } catch (error) {
      input.warnings.push('Ashtakavarga was not calculated: ' + error.message);
    }
  }
  input.ashtakavarga = ashtakavarga;
  const interpretationAudit = applyJyotishaInterpretation(input);
  let jaiminiAudit = input.jaiminiAudit || null;
  if (!jaiminiAudit) {
    try {
      jaiminiAudit = buildJaiminiSupplementaryAnalysis(input.chart);
    } catch (error) {
      input.warnings.push('Jaimini supplementary audit was not calculated: ' + error.message);
    }
  }
  const evidence = buildDomainEvidence(input);
  const dasha = buildDashaWindows(input);
  const transit = buildTransitWindows(input);
  const domainTiming = buildDomainWindows(input);
  const timing = { dasha, transit, domain: domainTiming };
  const current = new Map();
  for (const [kind, collection] of [['dasha', dasha], ['transit', transit], ['domain', domainTiming]]) {
    for (const item of collection) {
      const matches = kind === 'dasha'
        ? findCurrentDashaWindows(item.windows, input.referenceDate)
        : findCurrentWindows(item.windows, input.referenceDate);
      if (!current.has(item.domain)) current.set(item.domain, { dasha: 0, transit: 0, domain: 0 });
      current.get(item.domain)[kind] += matches.length;
    }
  }
  const assessments = scoreDomainEvidence(evidence);
  const eventAssessments = buildEventPredictions(input, evidence, assessments);
  const generatedEventIds = new Set(eventAssessments.flatMap(item=>item.eventPredictions.map(event=>event.eventId)));
  const eventCoverageAudit = auditEventCoverage(input,evidence).map(item=>({
    ...item,
    generated:generatedEventIds.has(item.eventId),
    status:generatedEventIds.has(item.eventId) ? item.status.replace(/^ready-/, 'generated-') : item.status
  }));
  const domains = eventAssessments.map(item => ({
    ...item,
    timing: {
      dashaWindowCount: (dasha.find(x => x.domain === item.domain)?.windows || []).length,
      transitWindowCount: (transit.find(x => x.domain === item.domain)?.windows || []).length,
      domainWindowCount: (domainTiming.find(x => x.domain === item.domain)?.windows || []).length,
      currentDashaWindowCount: current.get(item.domain)?.dasha || 0,
      currentTransitWindowCount: current.get(item.domain)?.transit || 0,
      currentDomainWindowCount: current.get(item.domain)?.domain || 0
    }
  }));
  const narrative = buildBilingualNarrative(domains);
  const domainNarrativeBuild = buildDomainNarratives(input, domains);
  const domainNarrative = buildBilingualDomainNarrative(domainNarrativeBuild.narratives);
  return {
    ok: true,
    engine: PREDICTION_V2_VERSION,
    eventCatalog: EVENT_CATALOG_VERSION,
    nonAI: true,
    mode: 'shadow-only',
    productionActivated: false,
    referenceDate: input.referenceDate,
    birthDate: input.birthDate,
    domains,
    domainNarrative,
    narrative,
    eventCoverageAudit,
    strengths:input.strengths || null,
    domainNarrativeAudit: domainNarrativeBuild.audit,
    jaiminiAudit,
    ...(input.websiteEvidence ? {
      sourceMode: 'website-calculation-reuse',
      websiteEvidence: input.websiteEvidence
    } : {}),
    interpretationAudit: {
      ...interpretationAudit,
      eventCatalogVersion: EVENT_CATALOG_VERSION,
      eventRuleReview: EVENT_INTERPRETATION_REGISTRY.map(rule => ({
        eventRuleId: rule.eventRuleId,
        domain: rule.domain,
        status: rule.status,
        reviewRequired: rule.reviewRequired
      })),
      domainEventAudit: domains.map(item => ({
        domain: item.domain,
        generatedEventCount: item.eventPredictions.length,
        eventRuleIds: item.eventPredictions.map(event => event.eventId)
      })),
      generatedEventCount: domains.reduce((count,item) => count + item.eventPredictions.length, 0),
      generatedDomainCount: domains.filter(item => item.eventPredictions.length > 0).length,
      eventCoverageAudit,
      eventCoverageStatusCounts:eventCoverageAudit.reduce((out,item)=>{out[item.status]=(out[item.status]||0)+1;return out;},{}),
      strengthContext:{
        available:Boolean(input.strengths?.available),
        chartAligned:Boolean(input.strengths?.chartAlignment?.aligned),
        strengthCreatesEventPolarity:false,
        strengthChangesPublicationGate:false
      }
    },
    interpretedChart: { D1: input.chart, vargas: input.vargas },
    ashtakavarga,
    evidence,
    timing,
    legacyDomains: input.legacyDomains,
    summary: summarizeAssessment(domains),
    inputCoverage: input.coverage,
    warnings: input.warnings,
    policy: {
      noChartRecalculation: true,
      noMissingVargaInference: true,
      noDashaOrTransitExtrapolation: true,
      confidenceIsEvidenceCoverageOnly: true,
      customerOutputNotConnected: true,
      ...(input.websiteEvidence ? {
        websiteCalculationReused: true,
        websiteShadbalaRecalculated: false,
        websiteBhavaBalaRecalculated: false,
        websiteAshtakavargaRecalculated: false,
        websiteVargasRecalculated: false,
        websiteJaiminiRecalculated: false,
        websiteDashaSystemsRecalculated: false,
        websiteTajakaRecalculated: false
      } : {})
    }
  };
}

/**
 * Full V2 birth-data entry point. This is asynchronous because it initializes
 * the local Swiss Ephemeris WASM provider and independently computes D1,
 * divisional charts, Vimshottari periods and dated transit windows.
 */
export async function buildPredictionV2FromBirthData(rawInput) {
  const calculated = await calculatePredictionV2Input(rawInput);
  const result = buildPredictionV2(calculated.input);
  return {
    ...result,
    policy: {
      ...result.policy,
      noChartRecalculation: false,
      independentChartCalculation: true,
      jyotishaInterpretationApplied: result.interpretationAudit.applied,
      interpretationExpertReviewRequired: true,
      shadbalaBhavaBalaCalculated:Boolean(calculated.strengths?.available),
      strengthChartAligned:Boolean(calculated.strengths?.chartAlignment?.aligned),
      strengthCreatesEventPolarity:false,
      customerReportApproved: false
    },
    calculation: calculated.metadata,
    strengths:calculated.strengths || null,
    calculatedChart: {
      D1: calculated.input.chart,
      vargas: calculated.input.vargas
    }
  };
}

export function buildPredictionV2FromWebsiteFullResult(fullResult, options = {}) {
  const adapted = adaptSMVWebsiteFullResultForPredictionV2(fullResult, options);
  const result = buildPredictionV2(adapted.input);
  return {
    ...result,
    mode: 'shadow-only',
    sourceMode: 'website-calculation-reuse',
    productionActivated: false,
    websiteSourceCoverage: adapted.coverage,
    policy: {
      ...result.policy,
      websiteCalculationReused: true,
      websiteShadbalaRecalculated: false,
      websiteBhavaBalaRecalculated: false,
      websiteAshtakavargaRecalculated: false,
      websiteVargasRecalculated: false,
      websiteJaiminiRecalculated: false,
      websiteDashaSystemsRecalculated: false,
      websiteTajakaRecalculated: false,
      customerReportApproved: false
    }
  };
}

export function buildPredictionV2FromV1Evidence(v1Evidence) {
  return buildPredictionV2(adaptV1EvidenceForPredictionV2(v1Evidence));
}

export function comparePredictionV1V2(v1Result, v2Result, v1Evidence = null) {
  return comparePredictionVersions(v1Result, v2Result, v1Evidence);
}

export { DOMAIN_DEFINITIONS, PREDICTION_V2_VERSION, EVENT_CATALOG_VERSION, EVENT_RULES };
export { buildDomainNarratives } from './domain-narrative.mjs';
export { buildBilingualNarrative, buildBilingualDomainNarrative } from './narrative.mjs';
export { buildAshtakavarga, getAshtakavargaTransitStrength, ASHTAKAVARGA_CONTRIBUTORS, ASHTAKAVARGA_SIGN_NAMES } from './ashtakavarga.mjs';
export { buildJaiminiCharaKarakas, buildJaiminiRashiDrishti, buildJaiminiSupplementaryAnalysis } from './jaimini.mjs';
export { normalizePredictionInput } from './input.mjs';
export { calculatePredictionV2Input } from './calculation.mjs';
export { VARGA_DIVISIONS, VARGA_NAMES, VARGA_METHODS, vargaSign, vargaLongitude } from './varga.mjs';
export { buildVimshottariPeriods } from './dasha.mjs';
export { buildSwissTransitWindows } from './transit.mjs';
export { adaptV1EvidenceForPredictionV2 } from './adapter.mjs';
export { adaptSMVWebsiteFullResultForPredictionV2 } from './website-adapter.mjs';
export { applyJyotishaInterpretation, classifyFunctionalLordship, classifyPlanetaryDignity, classifyPlanetaryInfluence, buildGrahaDrishti, JYOTISHA_INTERPRETATION_VERSION, JYOTISHA_RULE_REGISTRY, EVENT_INTERPRETATION_REGISTRY, PLANETARY_FACT_REGISTRY, COMBUSTION_ORBS_DEGREES } from './jyotisha-interpretation.mjs';
