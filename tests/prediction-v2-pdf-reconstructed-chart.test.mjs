import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  buildPredictionV2FromV1Evidence,
  comparePredictionV1V2,
  DOMAIN_DEFINITIONS
} from '../public/horoscope/prediction-v2/index.mjs';
import { findCurrentDashaWindows } from '../public/horoscope/prediction-v2/timing.mjs';

const require = createRequire(import.meta.url);
const V1 = require('../prediction-synthesis.js');

// Reconstructed only from the chart tables in the supplied PDF.
// Identity, exact birth data, birthplace, contact data and report prose are excluded.
const evidence = {
  referenceDate: '2026-12-08',
  context: { language: 'en' },

  positions: [
    { planet:'Sun',     signIndex:3, sign:'Cancer',      degreeInSign:14.94805556, longitude:104.94805556, signHouse:5,  house:5,  basis:'calculated-bhava', ownedHouses:[6],     dignity:'Friend',    strength:572.3, retrograde:false, combust:false },
    { planet:'Moon',    signIndex:4, sign:'Leo',         degreeInSign:11.64944444, longitude:131.64944444, signHouse:6,  house:6,  basis:'calculated-bhava', ownedHouses:[5],     dignity:'Friend',    strength:461.4, retrograde:false, combust:false },
    { planet:'Mars',    signIndex:1, sign:'Taurus',      degreeInSign:9.56694444,  longitude:39.56694444,  signHouse:3,  house:3,  basis:'calculated-bhava', ownedHouses:[2,9],   dignity:'Neutral',   strength:439.8, retrograde:false, combust:false },
    { planet:'Mercury', signIndex:3, sign:'Cancer',      degreeInSign:18.66,       longitude:108.66,      signHouse:5,  house:5,  basis:'calculated-bhava', ownedHouses:[4,7],   dignity:'Enemy',     strength:390.5, retrograde:true,  combust:true  },
    { planet:'Jupiter', signIndex:4, sign:'Leo',         degreeInSign:21.32694444, longitude:141.32694444, signHouse:6,  house:6,  basis:'calculated-bhava', ownedHouses:[1,10],  dignity:'Friend',    strength:371.5, retrograde:false, combust:false },
    { planet:'Venus',   signIndex:3, sign:'Cancer',      degreeInSign:28.1625,     longitude:118.1625,     signHouse:5,  house:5,  basis:'calculated-bhava', ownedHouses:[3,8],   dignity:'Enemy',     strength:393.4, retrograde:false, combust:false },
    { planet:'Saturn',  signIndex:9, sign:'Capricorn',   degreeInSign:21.87555556, longitude:291.87555556, signHouse:11, house:11, basis:'calculated-bhava', ownedHouses:[11,12], dignity:'Own Sign',  strength:397.2, retrograde:true,  combust:false },
    { planet:'Rahu',    signIndex:8, sign:'Sagittarius', degreeInSign:4.78555556,  longitude:244.78555556, signHouse:10, house:10, basis:'calculated-bhava', ownedHouses:[],      dignity:'Neutral',   retrograde:true,  combust:false },
    { planet:'Ketu',    signIndex:2, sign:'Gemini',      degreeInSign:4.78555556,  longitude:64.78555556,  signHouse:4,  house:4,  basis:'calculated-bhava', ownedHouses:[],      dignity:'Neutral',   retrograde:true,  combust:false }
  ],

  houses: [
    {house:1,  signName:'Pisces',      lord:'Jupiter', lordHouse:6,  occupants:[],                      supportAspects:[], pressureAspects:[]},
    {house:2,  signName:'Aries',       lord:'Mars',    lordHouse:3,  occupants:[],                      supportAspects:[], pressureAspects:[]},
    {house:3,  signName:'Taurus',      lord:'Venus',   lordHouse:5,  occupants:['Mars'],                supportAspects:[], pressureAspects:[]},
    {house:4,  signName:'Gemini',      lord:'Mercury', lordHouse:5,  occupants:['Ketu'],                supportAspects:[], pressureAspects:[]},
    {house:5,  signName:'Cancer',      lord:'Moon',    lordHouse:6,  occupants:['Sun','Mercury','Venus'],supportAspects:[], pressureAspects:[]},
    {house:6,  signName:'Leo',         lord:'Sun',     lordHouse:5,  occupants:['Moon','Jupiter'],      supportAspects:[], pressureAspects:[]},
    {house:7,  signName:'Virgo',       lord:'Mercury', lordHouse:5,  occupants:[],                      supportAspects:[], pressureAspects:[]},
    {house:8,  signName:'Libra',       lord:'Venus',   lordHouse:5,  occupants:[],                      supportAspects:[], pressureAspects:[]},
    {house:9,  signName:'Scorpio',     lord:'Mars',    lordHouse:3,  occupants:[],                      supportAspects:[], pressureAspects:[]},
    {house:10, signName:'Sagittarius', lord:'Jupiter', lordHouse:6,  occupants:['Rahu'],                supportAspects:[], pressureAspects:[]},
    {house:11, signName:'Capricorn',   lord:'Saturn',  lordHouse:11, occupants:['Saturn'],               supportAspects:[], pressureAspects:[]},
    {house:12, signName:'Aquarius',    lord:'Saturn',  lordHouse:11, occupants:[],                      supportAspects:[], pressureAspects:[]}
  ],

  dashas: [
    { md:'Moon', ad:'Ketu', pd:'Mars', start:'2026-09-18', end:'2027-04-19', priorities:[] }
  ],
  currentPeriod: {
    referenceDate:'2026-12-08',
    mahadasha:      {lord:'Moon', start:'2019-06-19', end:'2029-06-19'},
    antardasha:     {lord:'Ketu', start:'2026-09-18', end:'2027-04-19'},
    pratyantardasha:{lord:'Mars', start:'2026-12-04', end:'2026-12-16'}
  },

  // Snapshot on 2026-12-08 17:47. The PDF transit chart has its own Taurus
  // Ascendant and does not provide a natal-Bhava overlay. Preserve only the
  // supplied transit sign and snapshot date; do not invent natal transit houses.
  transits: [
    {planet:'Sun',     sign:'Scorpio', start:'2026-12-08', end:'2026-12-08'},
    {planet:'Moon',    sign:'Scorpio', start:'2026-12-08', end:'2026-12-08'},
    {planet:'Mars',    sign:'Leo', start:'2026-12-08', end:'2026-12-08'},
    {planet:'Mercury', sign:'Scorpio', start:'2026-12-08', end:'2026-12-08'},
    {planet:'Jupiter', sign:'Leo', start:'2026-12-08', end:'2026-12-08'},
    {planet:'Venus',   sign:'Libra', start:'2026-12-08', end:'2026-12-08'},
    {planet:'Saturn',  sign:'Pisces', start:'2026-12-08', end:'2026-12-08'},
    {planet:'Rahu',    sign:'Capricorn', start:'2026-12-08', end:'2026-12-08'},
    {planet:'Ketu',    sign:'Cancer', start:'2026-12-08', end:'2026-12-08'},
    {planet:'Saturn',  sign:'Pisces', start:'2025-03-29', end:'2027-06-03', source:'pdf-Ashtama-Shani-from-natal-Moon'},
    {planet:'Jupiter',                 start:'2027-11-26', end:'2028-02-28', source:'pdf-favourable-transit-house-2-from-natal-Moon'}
  ],

  vargas: {
    D9: {
      planets: [
        {name:'Sun',     sign:'Aries',       house:1},
        {name:'Ketu',    sign:'Aries',       house:1},
        {name:'Mercury', sign:'Taurus',      house:2},
        {name:'Mars',    sign:'Leo',         house:5},
        {name:'Venus',   sign:'Leo',         house:5},
        {name:'Rahu',    sign:'Libra',       house:7},
        {name:'Moon',    sign:'Sagittarius', house:9},
        {name:'Saturn',  sign:'Sagittarius', house:9},
        {name:'Jupiter', sign:'Pisces',      house:12}
      ],
      houses: [
        {number:1,  lord:'Mars',    lordHouse:5,  occupants:['Sun','Ketu']},
        {number:2,  lord:'Venus',   lordHouse:5,  occupants:['Mercury']},
        {number:3,  lord:'Mercury', lordHouse:2,  occupants:[]},
        {number:4,  lord:'Moon',    lordHouse:9,  occupants:[]},
        {number:5,  lord:'Sun',     lordHouse:1,  occupants:['Mars','Venus']},
        {number:6,  lord:'Mercury', lordHouse:2,  occupants:[]},
        {number:7,  lord:'Venus',   lordHouse:5,  occupants:['Rahu']},
        {number:8,  lord:'Mars',    lordHouse:5,  occupants:[]},
        {number:9,  lord:'Jupiter', lordHouse:12, occupants:['Moon','Saturn']},
        {number:10, lord:'Saturn',  lordHouse:9,  occupants:[]},
        {number:11, lord:'Saturn',  lordHouse:9,  occupants:[]},
        {number:12, lord:'Jupiter', lordHouse:12, occupants:['Jupiter']}
      ]
    },
    D20: {
      lagna:'Taurus',
      planets: [
        {name:'Mars', house:2, sign:'Gemini'},
        {name:'Saturn',house:2, sign:'Gemini'}
      ],
      houses: [
        {number:2, lord:'Mercury', occupants:['Mars','Saturn']},
        {number:4, lord:'Sun',     occupants:[]},
        {number:5, lord:'Mercury', occupants:[]}
      ]
    }
  }
};

test('PDF-derived reconstructed chart is passed through V1 v262 and isolated V2', () => {
  assert.equal(V1.VERSION, 'smv-deterministic-synthesis-v262');

  const v1 = V1.synthesize('horoscope', evidence);
  const v2 = buildPredictionV2FromV1Evidence(evidence);
  const comparison = comparePredictionV1V2(v1, v2, evidence);

  assert.equal(v1.ok, true);
  assert.equal(v2.ok, true);
  assert.equal(v2.mode, 'shadow-only');
  assert.equal(v2.productionActivated, false);
  assert.equal(v2.domains.length, 19);
  assert.equal(DOMAIN_DEFINITIONS.length, 19);

  assert.equal(v2.inputCoverage.natalPlanets, 9);
  assert.equal(v2.inputCoverage.natalHouses, 12);
  assert.deepEqual(v2.inputCoverage.vargas, ['D9','D20']);
  assert.equal(v2.inputCoverage.transitWindows, 11);
  assert.equal(v2.inputCoverage.legacyDomainAssessments, 0);
  assert.equal(v2.inputCoverage.domainTimingWindows, 0);

  const levels = new Set(v2.timing.dasha.flatMap(row => row.windows.map(w => w.level)));
  for (const level of ['MD','AD','PD']) assert.ok(levels.has(level), 'missing Dasha level ' + level);
  assert.ok(v2.timing.dasha.some(row => row.windows.some(w =>
    w.lord === 'Mars' && w.start === '2026-12-04' && w.end === '2026-12-16'
  )), 'current Mars Pratyantardasha dates must be retained');
  assert.ok(v2.timing.dasha.some(row => row.windows.some(w =>
    w.lord === 'Ketu' && w.start === '2026-09-18' && w.end === '2027-04-19'
  )), 'current Ketu Antardasha dates must be retained');
  assert.ok(v2.timing.transit.some(row => row.windows.some(w =>
    w.planet === 'Saturn' && w.start === '2025-03-29' && w.end === '2027-06-03'
  )), 'the PDF Ashtama Shani window from natal Moon must be retained without a natal house assignment');
  assert.ok(v2.timing.transit.some(row => row.windows.some(w =>
    w.planet === 'Jupiter' && w.start === '2027-11-26' && w.end === '2028-02-28'
  )), 'the PDF future favourable Jupiter window from natal Moon must be retained without inventing a zodiac sign or natal house');

  assert.ok(v1.en.timing.areas.some(row =>
    row.id === 'active-md-ad-pd' &&
    row.paragraphs.join(' ').includes('2026-12-04')
  ), 'V1 current MD/AD/PD narrative should use the supplied active period');
  assert.equal(v1.ta.life.length, 12, 'the supplied D1 Bhava table should produce 12 house chapters');

  assert.ok(v2.evidence.some(item => item.source === 'planet-condition-metadata'));
  assert.ok(v2.domains.every(item =>
    item.direction === 'unresolved' &&
    item.supportScore === 0 &&
    item.pressureScore === 0 &&
    item.confidence === 'Insufficient evidence'
  ));

  // V1 v262 renders 12 house chapters from this payload, not the missing
  // machine-readable 19-domain assessment rows. Do not relabel those chapters
  // as domain matches and do not infer states or timing from their prose.
  assert.equal(comparison.comparableDomains, 0);
  assert.equal(comparison.domainsWithStateComparison, 0);
  assert.ok(comparison.comparisons.every(row => !row.comparable));
  assert.ok(comparison.comparisons.every(row => row.stateAgreement === 'not-available'));
  assert.equal(v2.productionActivated, false);

  const refDate = v2.referenceDate;
  const dashaRows = [...new Map(v2.timing.dasha.flatMap(row => row.windows)
    .filter(w => ['MD','AD','PD'].includes(w.level) && w.start <= refDate && refDate < w.end)
    .map(w => [`${w.level}|${w.lord}|${w.start}|${w.end}`, {
      level:w.level, lord:w.lord, start:w.start, end:w.end
    }])).values()];
  const transitRows = [...new Map(v2.timing.transit.flatMap(row => row.windows)
    .map(w => [`${w.planet}|${w.start}|${w.end}|${w.source || ''}`, {
      planet:w.planet, sign:w.sign || null, start:w.start, end:w.end, source:w.source || null
    }])).values()];
  console.log('PDF_RECONSTRUCTION_RESULT ' + JSON.stringify({
    classification: 'PDF-derived reconstructed chart; not original UI evidence payload',
    referenceDate: refDate,
    v1: {
      engine: v1.engine,
      houseChapterCount: v1.ta.life.length,
      currentMDADPDNarrative: v1.en.timing.areas.some(row => row.id === 'active-md-ad-pd'),
      raw19DomainRowsAvailable: false,
      comparableDomains: comparison.comparableDomains,
      stateComparisons: comparison.domainsWithStateComparison
    },
    v2: {
      engine: v2.engine,
      mode: v2.mode,
      productionActivated: v2.productionActivated,
      inputCoverage: v2.inputCoverage,
      activeDashaWindows: dashaRows,
      transitWindows: transitRows,
      domains: v2.domains.map(row => ({
        domain: row.domain,
        support: row.supportScore,
        pressure: row.pressureScore,
        balance: row.balance,
        direction: row.direction,
        confidence: row.confidence,
        evidenceCount: row.evidenceCount,
        dashaWindowCount: row.timing.dashaWindowCount,
        currentDashaWindowCount: row.timing.currentDashaWindowCount,
        transitWindowCount: row.timing.transitWindowCount,
        currentTransitWindowCount: row.timing.currentTransitWindowCount
      }))
    }
  }));
});


test('V2 active Dasha boundary matches V1: end is exclusive and next sub-period starts inclusively', () => {
  const boundaryDate = '2026-12-16';
  const dashaWindows = [
    { level: 'PD', lord: 'Mars', start: '2026-12-04', end: '2026-12-16' },
    { level: 'PD', lord: 'Rahu', start: '2026-12-16', end: '2027-01-17' }
  ];

  const active = findCurrentDashaWindows(dashaWindows, boundaryDate);
  assert.deepEqual(active.map(window => window.lord), ['Rahu']);

  const boundaryEvidence = {
    ...evidence,
    referenceDate: boundaryDate,
    currentPeriod: {
      ...evidence.currentPeriod,
      referenceDate: boundaryDate
    }
  };
  const v1 = V1.synthesize('horoscope', boundaryEvidence);
  assert.equal(
    v1.ta.timing.areas.some(item => item.id === 'active-md-ad-pd'),
    false,
    'V1 must not keep the ending Mars Pratyantardasha active on its end date'
  );
});


test('V1 house.state is preserved as V2 directional house evidence', () => {
  const makeResult = state => buildPredictionV2FromV1Evidence({
    referenceDate: '2026-12-08',
    positions: [{ planet: 'Sun', house: 10 }],
    houses: [{ house: 10, lord: 'Sun', lordHouse: 10, occupants: ['Sun'], state }]
  });
  const signals = result => result.evidence.filter(item =>
    item.domain === 'career' &&
    item.chart === 'D1' &&
    ['house-lord', 'house-occupant'].includes(item.source)
  );

  const supportive = makeResult('support');
  assert.ok(signals(supportive).length > 0);
  assert.ok(signals(supportive).every(item => item.polarity === 'support'));
  assert.ok(supportive.domains.find(item => item.domain === 'career').supportScore > 0);

  const challenging = makeResult('pressure');
  assert.ok(signals(challenging).every(item => item.polarity === 'pressure'));
  assert.ok(challenging.domains.find(item => item.domain === 'career').pressureScore > 0);

  const mixed = makeResult('mixed');
  assert.ok(signals(mixed).every(item => item.polarity === 'mixed'));

  const unspecified = makeResult(undefined);
  assert.ok(signals(unspecified).every(item => item.polarity === 'neutral'));
});
