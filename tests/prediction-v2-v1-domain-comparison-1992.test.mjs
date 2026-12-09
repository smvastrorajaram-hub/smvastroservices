import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildPredictionV2FromBirthData,
  DOMAIN_DEFINITIONS,
  EVENT_RULES
} from '../public/horoscope/prediction-v2/index.mjs';

// This is a separate 1992 test. The 1994 birth fixture remains untouched.
const birthInput = Object.freeze({
  birthDate: '1992-07-31',
  birthTime: '22:05:28',
  latitude: 11.23,
  longitude: 78.88,
  timezone: 'Asia/Kolkata',
  birthPlace: 'Perambalur, Tamil Nadu, India',
  referenceDate: '2026-12-09',
  language: 'ta',
  transitHorizonDays: 365
});

// Source-derived V1 headings and topic anchors from the supplied report,
// pages 56–67. The V1 prediction text is not used as input to V2.
const V1_DOMAIN_BASELINE = Object.freeze([
  {
    v1Section: 1,
    title: 'Identity and personal character',
    sourcePage: 56,
    topics: [
      'body and everyday energy', 'emotional response', 'outward expression',
      'reliable conduct', 'reaction to challenges', 'decision-making',
      'temperament', 'body-care routine'
    ],
    keyThemes: [
      'Personal decisions are discussed in relation to practical responsibilities and commitments.',
      'Emotional response and family needs are included in the personal-character reading.',
      'The report treats extra effort, obligations or change as one factor, not as a guaranteed adverse outcome.'
    ],
    v2Domains: ['turningpoints', 'health', 'status', 'mind', 'stamina', 'leadership']
  },
  {
    v1Section: 2,
    title: 'Family finances and communication',
    sourcePage: 57,
    topics: [
      'wealth and savings', 'family duties', 'earnings through speech', 'tone of speech',
      'food routines', 'family after marriage', 'mouth and dental care',
      'personal choices around food or substances'
    ],
    keyThemes: [
      'Separate savings from household spending and family obligations.',
      'Clear speech, written records and explicit financial expectations are emphasized.',
      'Family support and disagreement over money may coexist.'
    ],
    v2Domains: ['finance', 'family', 'skills', 'income', 'investment', 'inheritance']
  },
  {
    v1Section: 3,
    title: 'Initiative, skills and siblings',
    sourcePage: 58,
    topics: [
      'practical initiative', 'writing and information', 'siblings', 'courage',
      'arms and movement', 'independent effort and skills',
      'siblings and close peers', 'writing and communications'
    ],
    keyThemes: [
      'Repeated practice can turn an individual skill into something useful.',
      'Changing the objective too often can leave efforts unfinished.',
      'Clear expectations help with sibling duties, shared tasks and communication.'
    ],
    v2Domains: ['skills', 'siblings', 'intellect', 'creativity', 'tech', 'friends', 'stamina']
  },
  {
    v1Section: 4,
    title: 'Home and family support',
    sourcePage: 59,
    topics: [
      'mother and caregiving', 'home comfort', 'property decisions', 'peace of mind',
      'foundational learning', 'home stability', 'mother and family support'
    ],
    keyThemes: [
      'Care duties can affect personal rest and household stability.',
      'Property ownership records, maintenance costs and documents require review.',
      'Family responsibilities may postpone personal plans.'
    ],
    v2Domains: ['property', 'family', 'parents', 'vehicles', 'inheritance', 'mind']
  },
  {
    v1Section: 5,
    title: 'Learning, creativity and children',
    sourcePage: 60,
    topics: [
      'education', 'memory', 'children and mentoring', 'creativity', 'planning',
      'learning and interests', 'children and mentoring'
    ],
    keyThemes: [
      'Sustained study and regular practice are preferred over repeatedly changing fields.',
      'Mentoring younger people is considered alongside avoiding rigid expectations for children.',
      'Creative work and planning benefit from measured, staged effort.'
    ],
    v2Domains: ['education', 'children', 'skills', 'intellect', 'creativity', 'research', 'tech']
  },
  {
    v1Section: 6,
    title: 'Work routines and competition',
    sourcePage: 61,
    topics: [
      'competitive work', 'discipline', 'loans and repayment', 'disputes',
      'wellbeing routines', 'workload and service', 'debt and obligations',
      'health routines'
    ],
    keyThemes: [
      'Handling demanding work in stages can build confidence and credibility.',
      'Tracking repayment dates and keeping written records are practical safeguards.',
      'Stable sleep, meals and daily routines support personal care.'
    ],
    v2Domains: ['debtcompetition', 'career', 'health', 'legal', 'rivals', 'stamina', 'mind', 'income']
  },
  {
    v1Section: 7,
    title: 'Partnership and cooperation',
    sourcePage: 62,
    topics: [
      'marital understanding', 'in-laws and family ties', 'business agreements',
      'affection and time', 'public cooperation', 'responsibilities in partnership',
      'joint agreements', 'time and boundaries'
    ],
    keyThemes: [
      'Open communication is used to address marital understanding and shared duties.',
      'Written roles and clear responsibilities help reduce partnership disputes.',
      'Work schedules, distance and boundaries can affect shared time.'
    ],
    v2Domains: ['marriage', 'business', 'love', 'spouse', 'harmony', 'legal']
  },
  {
    v1Section: 8,
    title: 'Security and restructuring',
    sourcePage: 63,
    topics: [
      'restructuring', 'shared finances', 'research', 'emotional resilience',
      'long-term physical care', 'shared financial security',
      'adapting to change', 'research and privacy'
    ],
    keyThemes: [
      'The report emphasizes records for shared money, inherited obligations and liabilities.',
      'Methodical verification is preferred over unverified suspicion.',
      'Preventive wellbeing is discussed without assigning a specific disease or lifespan.'
    ],
    v2Domains: ['turningpoints', 'finance', 'property', 'health', 'inheritance', 'investment', 'legal', 'rivals']
  },
  {
    v1Section: 9,
    title: 'Mentors and higher learning',
    sourcePage: 64,
    topics: [
      'parents and mentors', 'higher learning', 'principles',
      'long-distance opportunities', 'belief and service',
      'higher study and training', 'father and mentors', 'long-distance plans'
    ],
    keyThemes: [
      'Mentors and higher study may help frame a longer educational or personal plan.',
      'Specialist study is considered as a route to opportunities beyond a familiar role.',
      'Travel and remote opportunities require documentation and planning.'
    ],
    v2Domains: ['parents', 'education', 'fortune', 'foreigntravel', 'spirituality', 'foreign', 'research', 'dharma']
  },
  {
    v1Section: 10,
    title: 'Career and responsibilities',
    sourcePage: 65,
    topics: [
      'job skills', 'authority', 'career sustainability', 'execution',
      'professional standing', 'professional responsibility',
      'skill and advancement', 'reputation and public duty'
    ],
    keyThemes: [
      'Steady application of skills and reliable delivery are emphasized.',
      'Greater responsibility may develop, while recognition can lag behind effort.',
      'Workload, delegation and professional sustainability are considered together.'
    ],
    v2Domains: ['career', 'jobchange', 'status', 'govjob', 'income', 'leadership', 'fame', 'tech']
  },
  {
    v1Section: 11,
    title: 'Income and networks',
    sourcePage: 66,
    topics: [
      'income growth', 'clients', 'elder siblings', 'friendships', 'long-term aims',
      'stable income', 'friends and support'
    ],
    keyThemes: [
      'Reliable contacts may become paid work, but promised receipts may be delayed.',
      'Clear client terms help reduce disputed or delayed payments.',
      'Long-term goals benefit from staged planning and dependable relationships.'
    ],
    v2Domains: ['finance', 'business', 'status', 'siblings', 'income', 'investment', 'friends', 'fame']
  },
  {
    v1Section: 12,
    title: 'Expenses, distance and recovery',
    sourcePage: 67,
    topics: [
      'spending', 'sleep', 'overseas connections', 'private time',
      'voluntary service', 'expenses and limits', 'sleep and recovery',
      'distance and independent effort'
    ],
    keyThemes: [
      'Planned discretionary spending is considered alongside income and obligations.',
      'Regular sleep, recovery and private time are emphasized.',
      'Overseas connections and distance-related arrangements benefit from preparation.'
    ],
    v2Domains: ['finance', 'foreigntravel', 'health', 'spirituality', 'mind', 'dharma']
  }
]);

function publicEvent(event) {
  return {
    eventId: event.eventId,
    direction: event.direction,
    title: event.title,
    prediction: event.prediction,
    practicalGuidance: event.practicalGuidance,
    timeWindows: event.timeWindows
  };
}

test('1992 V1 twelve-domain baseline is compared with independently calculated V2 output', async () => {
  const result = await buildPredictionV2FromBirthData(birthInput);

  assert.equal(result.ok, true);
  assert.equal(result.mode, 'shadow-only');
  assert.equal(result.productionActivated, false);
  assert.equal(result.calculation.independentlyCalculatedByV2, true);
  assert.equal(result.calculation.usesV1CalculationOrNarrative, false);
  assert.equal(result.calculation.ephemeris, 'SWIEPH local .se1');
  assert.equal(result.calculation.siderealMode, 'Lahiri');
  assert.equal(result.calculation.houseSystem, 'Sripati');
  assert.equal(result.calculation.birthUtcDateTime, '1992-07-31T16:35:28.000Z');

  assert.equal(V1_DOMAIN_BASELINE.length, 12);
  assert.equal(DOMAIN_DEFINITIONS.length, 41);
  assert.equal(EVENT_RULES.length, 62);
  assert.equal(result.domains.length, 41);
  assert.equal(result.domainNarrativeAudit.length, 41);
  assert.equal(result.interpretationAudit.eventRuleCount, 62);
  assert.equal(result.interpretationAudit.customerReportApproved, false);

  const summaryByDomain = new Map(result.domainNarrative.map(item => [item.domain, item]));
  const eventsByDomain = new Map();
  for (const domain of result.domains) {
    eventsByDomain.set(
      domain.domain,
      (domain.eventPredictions || []).map(publicEvent)
    );
  }

  const availableDomainIds = new Set([
    ...summaryByDomain.keys(),
    ...[...eventsByDomain.entries()]
      .filter(([, events]) => events.length > 0)
      .map(([domain]) => domain)
  ]);

  const comparisons = V1_DOMAIN_BASELINE.map(v1 => {
    const linkedIds = v1.v2Domains;
    const generatedIds = linkedIds.filter(id => availableDomainIds.has(id));
    const summaries = linkedIds
      .map(id => summaryByDomain.get(id))
      .filter(Boolean);
    const events = linkedIds.flatMap(id =>
      (eventsByDomain.get(id) || []).map(event => ({ domain: id, ...event }))
    );

    return {
      v1Section: v1.v1Section,
      v1Title: v1.title,
      v1SourcePage: v1.sourcePage,
      v1Topics: [...v1.topics],
      v1KeyThemes: [...v1.keyThemes],
      mappedV2DomainIds: [...linkedIds],
      generatedV2DomainIds: generatedIds,
      generatedV2DomainCount: generatedIds.length,
      v2DomainSummaries: summaries,
      v2EventPredictions: events,
      coverageStatus: generatedIds.length === 0
        ? 'NOT_GENERATED'
        : generatedIds.length === linkedIds.length
          ? 'V2_OUTPUT_PRESENT_FOR_ALL_MAPPED_DOMAINS'
          : 'PARTIAL_V2_OUTPUT'
    };
  });

  const allEvents = result.domains.flatMap(domain =>
    (domain.eventPredictions || []).map(event => ({
      domain: domain.domain,
      ...publicEvent(event)
    }))
  );

  const report = {
    artifactVersion: 'smv-prediction-v2-v1-domain-comparison-1992-v2',
    generatedAt: new Date().toISOString(),
    classification: 'Publicly approved birth-data QA; V1 topic-coverage crosswalk against independent V2 shadow output',
    birthInput: {
      date: birthInput.birthDate,
      time: birthInput.birthTime,
      place: birthInput.birthPlace,
      latitude: birthInput.latitude,
      longitude: birthInput.longitude,
      timezone: birthInput.timezone,
      referenceDate: birthInput.referenceDate
    },
    v1Source: {
      description: 'User-provided V1 horoscope PDF; twelve numbered life-domain sections',
      pages: '56–67',
      originalPdfCommitted: false,
      v1PredictionsUsedAsV2Input: false
    },
    v2DomainCatalogue: DOMAIN_DEFINITIONS.map(domain => ({
      id: domain.id,
      ta: domain.ta,
      en: domain.en,
      houses: [...domain.houses],
      vargas: [...domain.vargas],
      karakas: [...domain.karakas]
    })),
    eventCatalogue: EVENT_RULES.map(rule => ({
      eventId: rule.id,
      domain: rule.domain,
      subdomain: rule.subdomain,
      title: rule.title,
      varga: rule.varga
    })),
    calculation: result.calculation,
    comparisonMethod: {
      description: 'Coverage crosswalk from each V1 life-domain section to relevant V2 domain IDs. It checks whether V2 actually emitted a domain summary or event for the mapped area.',
      statusDefinitions: {
        V2_OUTPUT_PRESENT_FOR_ALL_MAPPED_DOMAINS: 'Every mapped V2 domain emitted either a domain summary or at least one event.',
        PARTIAL_V2_OUTPUT: 'Some, but not all, mapped V2 domains emitted a domain summary or event.',
        NOT_GENERATED: 'No mapped V2 domain emitted a domain summary or event.'
      },
      limitation: 'Coverage is not a semantic equivalence judgement, astrological correctness claim or prediction-accuracy backtest. A generated V2 output is not automatically a match with the V1 prediction.'
    },
    summary: {
      v1DomainCount: V1_DOMAIN_BASELINE.length,
      v2DomainCount: DOMAIN_DEFINITIONS.length,
      v2EventClassCount: EVENT_RULES.length,
      v2GeneratedDomainSummaryCount: result.domainNarrative.length,
      v2GeneratedEventCount: allEvents.length,
      v1SectionsWithAnyV2Output: comparisons.filter(item => item.coverageStatus !== 'NOT_GENERATED').length,
      v1SectionsWithAllMappedV2Output: comparisons.filter(item => item.coverageStatus === 'V2_OUTPUT_PRESENT_FOR_ALL_MAPPED_DOMAINS').length,
      v1SectionsWithPartialV2Output: comparisons.filter(item => item.coverageStatus === 'PARTIAL_V2_OUTPUT').length,
      v1SectionsWithNoV2Output: comparisons.filter(item => item.coverageStatus === 'NOT_GENERATED').length
    },
    comparisons,
    allV2DomainSummaries: result.domainNarrative,
    allV2EventPredictions: allEvents,
    domainGenerationAudit: result.domainNarrativeAudit,
    internalEventAudit: result.domains.flatMap(domain =>
      (domain.eventPredictions || []).map(event => ({
        domain: domain.domain,
        eventId: event.eventId,
        direction: event.direction,
        readyForReport: event.readyForReport,
        requiredVarga: event.internalAssessment?.requiredVarga ?? null,
        support: event.internalAssessment?.support ?? null,
        pressure: event.internalAssessment?.pressure ?? null,
        selectedTimeWindows: event.timeWindows || [],
        timingEvidence: event.internalAssessment?.chartAnalysis?.timingEvidence ?? {
          relatedDashaPeriods: [],
          relatedTransits: []
        }
      }))
    ),
    releaseBoundary: {
      productionActivated: false,
      customerReportApproved: false,
      interpretationExpertReviewRequired: true,
      v2RulesReviewed: false
    }
  };

  const root = fileURLToPath(new URL('../', import.meta.url));
  const outputDir = join(root, 'artifacts', 'prediction-v2-v1-comparison-1992');
  await mkdir(outputDir, { recursive: true });
  await writeFile(join(outputDir, 'v1-v2-domain-comparison.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');

  console.log('PREDICTION_V2_V1_DOMAIN_COMPARISON_1992 ' + JSON.stringify({
    birthDate: birthInput.birthDate,
    birthTime: birthInput.birthTime,
    birthPlace: birthInput.birthPlace,
    v1Domains: report.summary.v1DomainCount,
    v2Domains: report.summary.v2DomainCount,
    v2EventClasses: report.summary.v2EventClassCount,
    generatedDomainSummaries: report.summary.v2GeneratedDomainSummaryCount,
    generatedEvents: report.summary.v2GeneratedEventCount,
    sectionsWithAnyOutput: report.summary.v1SectionsWithAnyV2Output,
    sectionsWithAllMappedOutput: report.summary.v1SectionsWithAllMappedV2Output,
    sectionsWithPartialOutput: report.summary.v1SectionsWithPartialV2Output,
    sectionsWithNoOutput: report.summary.v1SectionsWithNoV2Output
  }));
});
