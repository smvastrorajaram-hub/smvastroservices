import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { getMuhurthamSourceRuleSets } from '../public/horoscope/muhurtham/source-rule-sets.mjs';
import { CEREMONY_INPUT_PROFILES, getCeremonyInputProfile, validateCeremonyInputs } from '../public/horoscope/muhurtham/ceremony-input-schema.mjs';
import { ONLINE_CEREMONY_EVENT_TYPES } from '../public/horoscope/muhurtham/online-ceremony-event-catalog.mjs';
import {
  CEREMONY_TYPES, INITIAL_RULE_CATALOG, evaluateMuhurthamCandidate,
  evaluateMuhurthamRange, SUPPORTED_YEAR_MIN, SUPPORTED_YEAR_MAX
} from '../public/horoscope/muhurtham/rule-based-engine.mjs';

test('ceremony registry keeps each auspicious function in a separate rule set', () => {
  assert.ok(CEREMONY_TYPES.some(x => x.id === 'vivaha'));
  assert.ok(CEREMONY_TYPES.some(x => x.id === 'upanayana'));
  assert.notEqual(INITIAL_RULE_CATALOG.vivaha, INITIAL_RULE_CATALOG.annaprasana);
});

test('supports the declared 600–2999 date boundaries', () => {
  assert.equal(SUPPORTED_YEAR_MIN, 600);
  assert.equal(SUPPORTED_YEAR_MAX, 2999);
  const result = evaluateMuhurthamCandidate({
    date: '0600-01-01', ceremonyType: 'vivaha', panchanga: {}
  });
  assert.equal(result.status, 'source-verification-pending');
  assert.equal(result.year, 600);
});

test('rejects dates outside the supported range and malformed dates', () => {
  for (const date of ['0599-12-31', '3000-01-01', '2026-02-30', '26-01-01']) {
    const result = evaluateMuhurthamCandidate({
      date, ceremonyType: 'vivaha', panchanga: {}
    });
    assert.equal(result.available, false);
    assert.equal(result.eligible, null);
  }
});

test('does not claim eligibility while primary-text rule verification is pending', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-11-11', ceremonyType: 'vivaha', panchanga: {
      tithi: 5, nakshatra: 10, weekday: 3
    }
  });
  assert.equal(result.eligible, null);
  assert.equal(result.status, 'source-verification-pending');
});

test('requires panchanga inputs and rejects unknown ceremony types', () => {
  assert.equal(evaluateMuhurthamCandidate({
    date: '2026-01-01', ceremonyType: 'vivaha'
  }).status, 'panchanga-input-required');
  assert.equal(evaluateMuhurthamCandidate({
    date: '2026-01-01', ceremonyType: 'not-a-ceremony', panchanga: {}
  }).status, 'unknown-ceremony-type');
});

test('range evaluation is deterministic and includes both endpoints', () => {
  const result = evaluateMuhurthamRange({
    startDate: '2026-01-01', endDate: '2026-01-03',
    ceremonyType: 'vivaha',
    getCandidate: () => ({ panchanga: {}, timeWindows: [] })
  });
  assert.deepEqual(result.map(x => x.date), [
    '2026-01-01', '2026-01-02', '2026-01-03'
  ]);
});

test('rejects reversed or out-of-range ranges and missing candidate provider', () => {
  assert.throws(() => evaluateMuhurthamRange({
    startDate: '2027-01-02', endDate: '2027-01-01',
    ceremonyType: 'vivaha', getCandidate: () => ({})
  }), RangeError);
  assert.throws(() => evaluateMuhurthamRange({
    startDate: '0599-01-01', endDate: '0600-01-01',
    ceremonyType: 'vivaha', getCandidate: () => ({})
  }), RangeError);
  assert.throws(() => evaluateMuhurthamRange({
    startDate: '2026-01-01', endDate: '2026-01-01',
    ceremonyType: 'vivaha'
  }), TypeError);
});

import { createMuhurthamCandidateProvider, calculateMuhurthamRange, calculateAnnaprashanaSolarMonthNumber } from '../public/horoscope/muhurtham/existing-panchanga-adapter.mjs';

test('existing Swiss/Panchanga adapter maps calculated values without inventing auspicious status', async () => {
  const chartInputs = [], panchangaInputs = [];
  const provider = createMuhurthamCandidateProvider({
    calculateChart: async input => {
      chartInputs.push(input);
      return { engine: 'TEST-SWISS', ayanamsa: 23.5, lagna: { longitude: 120.5, rasi: 'சிம்மம்', nakshatra: 'மகம்', pada: 2 }, planets: [{ name: 'சூரியன்', longitude: 104.5, speed: 0.98, rasi: 'கடகம்', nakshatra: 'பூசம்', pada: 1, strength: { shadbala: 999 } }, { name: 'சந்திரன்', longitude: 164.5, speed: 13.2, rasi: 'கன்னி', nakshatra: 'ஹஸ்தம்', pada: 1 }] };
    },
    calculatePanchanga: (input, chart) => {
      panchangaInputs.push({ input, chart });
      return {
        ok: true, engine: 'TEST-PANCHANGA', calculationSystem: 'Thirukanitha / Swiss Ephemeris (sidereal Lahiri)',
        vara: 'செவ்வாய்', tithi: { number: 5, name: 'பஞ்சமி', half: 'சுக்ல பக்ஷம்', start: '06:00', end: '08:00' },
        nakshatra: { number: 10, name: 'மகம்', pada: 2, start: '07:00', end: '09:00' },
        yoga: { number: 3, name: 'ஆயுஷ்மான்', start: '05:00', end: '11:00' },
        karana: { number: 9, name: 'பவ', start: '06:00', end: '07:00' },
        sunrise: '06:12:00', sunset: '18:03:00', rahuKalam: '15:00 - 16:30',
        yamagandam: '09:00 - 10:30', gulikai: '12:00 - 13:30',
        hora: [{ number: 1, planet: 'Mars', start: 360, end: 420, range: '06:00 - 07:00' }]
      };
    }
  });
  const result = await provider({
    date: '2026-12-02', latitude: 11.23, longitude: 78.88, utcOffsetMinutes: 330
  });
  assert.ok(chartInputs.length > 100, 'daylight must be sampled repeatedly');
  assert.equal(chartInputs[1].time, '06:12:00', 'first sampled chart follows the noon reference chart');
  assert.equal(chartInputs[1].date, '2026-12-02');
  assert.ok(chartInputs.some(input => input.time === '18:02:59'));
  assert.equal(result.timeWindows.at(-1).start, '18:02:59');
  assert.equal(panchangaInputs.length, 2, 'Panchanga is evaluated for the noon date bounds and sunrise yoga origin');
  assert.equal(panchangaInputs[0].chart.engine, 'TEST-SWISS');
  assert.equal(panchangaInputs[1].input.time, '06:12:00', 'the second call anchors elapsed yoga ghatis at sunrise');
  assert.equal(result.panchanga.tithi.number, 5);
  assert.equal(result.panchanga.nakshatra.number, 10);
  assert.equal(result.panchanga.yoga.number, 3);
  assert.equal(result.panchanga.karana.number, 9);
  assert.equal(result.panchanga.vara.index, 3);
  assert.equal(result.panchanga.sunrise, '06:12:00');
  assert.equal(result.panchanga.daytimeSamplingIntervalMinutes, 5);
  assert.ok(result.panchanga.daytimeSampleCount > 100, 'coarse Swiss sampling still covers the full daylight interval');
  assert.ok(result.timeWindows.length > result.transitions.length + 1,
    'source-rule boundaries subdivide windows beyond the discrete Panchanga/Lagna transitions');
  assert.equal(result.panchanga.daytimeStateWindowCount, result.timeWindows.length);
  assert.equal(result.timeWindows[0].start, '06:12:00');
  assert.equal(result.timeWindows[0].panchanga.lagna.longitude, 120.5);
  assert.equal(result.timeWindows[0].panchanga.tithi.number, 6);
  assert.equal(result.timeWindows[0].panchanga.nakshatra.number, 13);
  assert.equal(result.timeWindows[0].panchanga.nakshatra.name, 'ஹஸ்தம்');
  assert.equal(result.panchanga.lagna.longitude, 120.5);
  assert.equal(result.panchanga.grahas[0].longitude, 104.5);
  assert.equal(Object.hasOwn(result.panchanga.grahas[0], 'strength'), false);
  assert.equal(result.timeWindows[0].type, 'astronomical-state-window');
  assert.equal(result.timeWindows[0].auspiciousness, 'not-classified');
  assert.equal(result.calculation.engine, 'EXISTING_SWISS_EPHEMERIS_AND_TRANSIT_PANCHANGA');
});

test('daylight state transitions are refined to the first second of the new Lagna sign', async () => {
  const chartInputs = [];
  const provider = createMuhurthamCandidateProvider({
    calculateChart: async input => {
      chartInputs.push(input);
      const changed = input.time >= '09:00:00';
      return {
        engine: 'TEST-SWISS',
        lagna: { longitude: changed ? 120 : 119.99, rasi: changed ? 'சிம்மம்' : 'கடகம்' },
        planets: [
          { name: 'சூரியன்', longitude: 100, speed: 1, rasi: 'கடகம்' },
          { name: 'சந்திரன்', longitude: 160, speed: 13, rasi: 'கன்னி', nakshatra: 'ஹஸ்தம்', pada: 1 }
        ]
      };
    },
    calculatePanchanga: () => ({
      ok: true, sunrise: '06:12:00', sunset: '18:03:00',
      tithi: { number: 6 }, nakshatra: { number: 13 }
    })
  });
  const result = await provider({
    date: '2026-12-02', latitude: 11.23, longitude: 78.88
  });
  assert.equal(result.transitions.length, 1);
  assert.equal(result.transitions[0].time, '09:00:00');
  assert.ok(result.timeWindows.length > 2, 'source-rule boundaries split the daylight windows');
  const lagnaBoundaryIndex = result.timeWindows.findIndex(window => window.end === '09:00:00');
  assert.ok(lagnaBoundaryIndex >= 0, 'the Lagna transition remains a window boundary');
  assert.equal(result.timeWindows[lagnaBoundaryIndex + 1]?.start, '09:00:00');
  assert.equal(result.timeWindows[lagnaBoundaryIndex + 1]?.panchanga.lagna.rasi, 'சிம்மம்');
  assert.ok(chartInputs.length > result.panchanga.daytimeSampleCount,
    'binary boundary refinement must make additional Swiss chart calls');
  assert.ok(result.timeWindows.every(window => window.auspiciousness === 'not-classified'));
  assert.equal(result.calculation.transitionPrecision, 'first-second-with-new-discrete-state');
});

test('existing Panchanga adapter rejects invalid date and location before calculations', async () => {
  let calls = 0;
  const provider = createMuhurthamCandidateProvider({
    calculateChart: async () => { calls++; return { planets: [] }; },
    calculatePanchanga: () => { calls++; return { ok: true }; }
  });
  await assert.rejects(provider({ date: '0600-02-30', latitude: 11, longitude: 78 }), RangeError);
  await assert.rejects(provider({ date: '0600-01-01', latitude: 91, longitude: 78 }), RangeError);
  assert.equal(calls, 0);
});

test('existing Panchanga adapter fails closed when Swiss chart or Panchanga is unavailable', async () => {
  const noChart = createMuhurthamCandidateProvider({
    calculateChart: async () => null,
    calculatePanchanga: () => ({ ok: true })
  });
  await assert.rejects(noChart({ date: '0600-01-01', latitude: 11, longitude: 78 }), /no planetary chart/);
  const noPanchanga = createMuhurthamCandidateProvider({
    calculateChart: async () => ({ planets: [] }),
    calculatePanchanga: () => ({ ok: false })
  });
  await assert.rejects(noPanchanga({ date: '0600-01-01', latitude: 11, longitude: 78 }), /valid noon reference/);
});

test('async Muhurtham range calculates every date inclusively and preserves pending rules', async () => {
  const requested = [];
  const result = await calculateMuhurthamRange({
    startDate: '0600-01-01', endDate: '0600-01-03',
    ceremonyType: 'vivaha', latitude: 11.23, longitude: 78.88,
    candidateProvider: async ({ date }) => {
      requested.push(date);
      return { panchanga: { tithi: { number: 5 } }, timeWindows: [] };
    }
  });
  assert.deepEqual(requested, ['0600-01-01', '0600-01-02', '0600-01-03']);
  assert.deepEqual(result.map(x => x.date), requested);
  assert.ok(result.every(x => x.status === 'source-verification-pending' && x.eligible === null));
});

test('Annaprashana range attaches the selected Tamil solar month to each date calculation', async () => {
  const result = await calculateMuhurthamRange({
    startDate: '2025-09-20', endDate: '2025-09-20',
    ceremonyType: 'annaprasana', latitude: 11.23, longitude: 78.88,
    ceremonyInputs: { child: {
      birthDate: '2025-04-20', birthTime: '05:30',
      birthLatitude: 11.23, birthLongitude: 78.88, birthUtcOffsetMinutes: 330
    } },
    calculateTamilSolarDate: input => {
      assert.equal(input.mode, 'birth', 'event Tamil solar month must be reused from candidate Panchanga');
      return { index: 0, referenceDate: '2025-04-20', monthStartDate: '2025-04-14' };
    },
    candidateProvider: async () => ({
      panchanga: { tamilSolar: { index: 5, referenceDate: '2025-09-20', monthStartDate: '2025-09-17' } },
      timeWindows: []
    })
  });
  assert.equal(result[0].ceremonyCalculations.annaprashanaSolarMonth.monthNumberFromBirth, 6);
  assert.equal(result[0].ceremonyCalculations.annaprashanaSolarMonth.monthSystem, 'tamil-solar-month');
  assert.equal(result[0].eligible, null, 'unverified ceremony rules must remain unclassified');
});

test('async Muhurtham range rejects reversed dates and invalid providers', async () => {
  await assert.rejects(calculateMuhurthamRange({
    startDate: '2027-01-02', endDate: '2027-01-01',
    ceremonyType: 'vivaha', latitude: 11.23, longitude: 78.88,
    candidateProvider: async () => ({ panchanga: {} })
  }), RangeError);
  await assert.rejects(calculateMuhurthamRange({
    startDate: '2027-01-01', endDate: '2027-01-01',
    ceremonyType: 'vivaha', latitude: 11.23, longitude: 78.88,
    candidateProvider: null
  }), TypeError);
});

import { MUHURTHAM_SOURCE_REGISTRY, listMuhurthamSources } from '../public/horoscope/muhurtham/source-registry.mjs';

test('primary-edition source registry keeps ceremony timing separate from marriage compatibility', () => {
  const namakarana = MUHURTHAM_SOURCE_REGISTRY.find(x => x.id === 'mc-5-11-namakarana');
  const annaprashana = MUHURTHAM_SOURCE_REGISTRY.find(x => x.id === 'mc-5-17-annaprashana');
  const marriageCompatibility = listMuhurthamSources({
    ceremonyType: 'vivaha', domain: 'marriage-compatibility'
  });
  assert.equal(namakarana.verificationStatus, 'primary-scan-locator-verified');
  assert.deepEqual(namakarana.printedPages, [60]);
  assert.equal(annaprashana.verificationStatus, 'primary-scan-locator-verified');
  assert.deepEqual(annaprashana.printedPages, [61]);
  assert.equal(marriageCompatibility.length, 3);
  assert.ok(marriageCompatibility.every(x => x.ruleStatus === 'compatibility-rule-extraction-pending'));
  assert.ok(MUHURTHAM_SOURCE_REGISTRY.every(x => x.edition && x.chapter && Array.isArray(x.verses) && x.verificationStatus));
  assert.ok(MUHURTHAM_SOURCE_REGISTRY.filter(x => x.verificationStatus === 'primary-scan-locator-verified').every(x => x.printedPages.length && x.scanLeaf));
  assert.ok(MUHURTHAM_SOURCE_REGISTRY.some(x => x.verificationStatus !== 'primary-scan-locator-verified' && x.printedPages.length > 0),
    'a printed-page locator from an e-text witness is not the same as primary-scan concordance');
  assert.equal(MUHURTHAM_SOURCE_REGISTRY.find(x => x.id === 'mc-5-29-chaula-nakshatra').printedPages[0], 64);
  assert.equal(MUHURTHAM_SOURCE_REGISTRY.find(x => x.id === 'mc-6-46-48-55-57-vivaha-muhurta').verificationStatus, 'machine-parsed-etext-with-edition-offset');
});




test('ceremony input profiles are independent and include source coverage status', () => {
  for (const type of CEREMONY_TYPES) {
    const profile = getCeremonyInputProfile(type.id);
    assert.ok(profile, 'missing input profile for ' + type.id);
    assert.equal(profile.labelTa, type.ta);
    assert.ok(Array.isArray(profile.required));
    assert.ok(Array.isArray(profile.conditional));
    assert.ok(Array.isArray(profile.calculation));
    assert.ok(Array.isArray(profile.pending));
  }
  assert.notEqual(CEREMONY_INPUT_PROFILES.vivaha, CEREMONY_INPUT_PROFILES.annaprasana);
});

test('Namakarana asks for birth date only; unresolved name-letter reading remains optional', () => {
  const profile = getCeremonyInputProfile('namakarana');
  assert.deepEqual(profile.required.map(x => x.path), ['child.birthDate']);
  assert.ok(profile.conditional.some(x => x.path === 'child.birthNakshatraPada' && x.status === 'alternate-reading-pending'));
  assert.equal(validateCeremonyInputs('namakarana', {}).valid, false);
  assert.equal(validateCeremonyInputs('namakarana', { child: { birthDate: '2026-11-22' } }).valid, true);
});

test('Annaprashana preserves the two sex-specific month branches stated in Muhurtacintamani 5.17 without storing child sex', () => {
  const missing = validateCeremonyInputs('annaprasana', {});
  assert.deepEqual(missing.missing.map(x => x.path), [
    'child.birthDate', 'child.birthTime', 'child.birthPlace',
    'child.birthNakshatra', 'tradition.monthParityConvention'
  ]);
  const boyBranch = validateCeremonyInputs('annaprasana', {
    child: { birthDate: '2026-06-01', birthTime: '10:00', birthPlace: 'Perambalur, Tamil Nadu, India', birthNakshatra: 'Rohini' },
    tradition: { monthParityConvention: 'boy-even-months-from-sixth' }
  });
  const girlBranch = validateCeremonyInputs('annaprasana', {
    child: { birthDate: '2026-06-01', birthTime: '10:00', birthPlace: 'Perambalur, Tamil Nadu, India', birthNakshatra: 'Rohini' },
    tradition: { monthParityConvention: 'girl-odd-months-from-fifth' }
  });
  assert.equal(boyBranch.valid, true);
  assert.equal(girlBranch.valid, true);
  assert.deepEqual(validateCeremonyInputs('annaprasana', {
    child: { birthDate: '2026-06-01', birthTime: '10:00', birthPlace: 'Perambalur, Tamil Nadu, India', birthNakshatra: 'Rohini' },
    tradition: { monthParityConvention: 'gender-neutral-even-odd' }
  }).invalid.map(x => x.path), ['tradition.monthParityConvention']);
  assert.equal(Object.hasOwn(boyBranch, 'childSex'), false);
  assert.ok(getCeremonyInputProfile('annaprasana').pending.some(item =>
    item.includes('existing Thirukanitha Tamil solar-date calculation') &&
    item.includes('Count the birth Tamil solar month as month 1')));
  assert.deepEqual(getCeremonyInputProfile('annaprasana').required.slice(0, 5).map(field => field.path), [
    'child.birthDate', 'child.birthTime', 'child.birthPlace',
    'child.birthNakshatra', 'tradition.monthParityConvention'
  ]);
});

import { evaluateAnnaprashanaMonthRule } from '../public/horoscope/muhurtham/ceremony-rule-catalogs.mjs';

test('Annaprashana age month reuses the existing Tamil solar calendar and counts birth month as month one', async () => {
  const calls = [];
  const calculateTamilSolarDate = input => {
    calls.push(input);
    if (input.mode === 'birth') {
      return { index: 0, referenceDate: '2025-04-20', monthTa: 'சித்திரை', monthStartDate: '2025-04-14' };
    }
    return { index: 5, referenceDate: '2025-09-20', monthTa: 'புரட்டாசி', monthStartDate: '2025-09-17' };
  };
  const result = await calculateAnnaprashanaSolarMonthNumber({
    birthDate: '2025-04-20', birthTime: '05:30',
    birthLatitude: 11.23, birthLongitude: 78.88, birthUtcOffsetMinutes: 330,
    eventDate: '2025-09-20', eventLatitude: 11.23, eventLongitude: 78.88,
    eventUtcOffsetMinutes: 330, calculateTamilSolarDate
  });
  assert.equal(result.status, 'evaluated');
  assert.equal(result.monthSystem, 'tamil-solar-month');
  assert.equal(result.countingConvention, 'birth-solar-month-is-month-1');
  assert.equal(result.monthNumberFromBirth, 6);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].mode, 'birth');
  assert.equal(calls[0].time, '05:30');
  assert.equal(calls[0].lat, 11.23);
  assert.equal(calls[1].mode, 'daily');
  assert.equal(calls[1].date, '2025-09-20');
});

test('Annaprashana Tamil solar month calculation handles the Tamil-year rollover and fails closed on missing birth context', async () => {
  const calculateTamilSolarDate = input => input.mode === 'birth'
    ? { index: 11, referenceDate: '2025-03-20', monthStartDate: '2025-03-14' }
    : { index: 0, referenceDate: '2025-04-20', monthStartDate: '2025-04-14' };
  const result = await calculateAnnaprashanaSolarMonthNumber({
    birthDate: '2025-03-20', birthTime: '06:00',
    birthLatitude: 11.23, birthLongitude: 78.88, birthUtcOffsetMinutes: 330,
    eventDate: '2025-04-20', eventLatitude: 11.23, eventLongitude: 78.88,
    calculateTamilSolarDate
  });
  assert.equal(result.monthNumberFromBirth, 2);
  const missingTime = await calculateAnnaprashanaSolarMonthNumber({
    birthDate: '2025-03-20', birthLatitude: 11.23, birthLongitude: 78.88,
    eventDate: '2025-04-20', eventLatitude: 11.23, eventLongitude: 78.88,
    calculateTamilSolarDate
  });
  assert.equal(missingTime.status, 'birth-time-required-or-invalid');
  assert.equal(missingTime.monthNumberFromBirth, null);
});

test('Annaprashana month rule follows the explicit 1906 commentary month lists in verse 5.17', () => {
  const boy = monthNumberFromBirth => evaluateAnnaprashanaMonthRule({
    monthNumberFromBirth, monthParityConvention: 'boy-even-months-from-sixth'
  }).eligible;
  const girl = monthNumberFromBirth => evaluateAnnaprashanaMonthRule({
    monthNumberFromBirth, monthParityConvention: 'girl-odd-months-from-fifth'
  }).eligible;
  assert.deepEqual([5, 6, 7, 8, 9, 10, 11, 12, 13].map(boy), [false, true, false, true, false, true, false, true, false]);
  assert.deepEqual([4, 5, 6, 7, 8, 9, 10, 11, 12].map(girl), [false, true, false, true, false, true, false, true, false]);
  assert.equal(evaluateAnnaprashanaMonthRule({ monthNumberFromBirth: 6 }).eligible, null);
  assert.equal(evaluateAnnaprashanaMonthRule({ monthNumberFromBirth: 0, monthParityConvention: 'boy-even-months-from-sixth' }).eligible, null);
  assert.equal(evaluateAnnaprashanaMonthRule({ monthNumberFromBirth: 6, monthParityConvention: 'toString' }).eligible, null);
});

test('Chudakarana, Vidyarambha and Upanayana require age source data, not generic sex or varna', () => {
  for (const type of ['chudakarana', 'vidyarambha', 'upanayana']) {
    assert.deepEqual(getCeremonyInputProfile(type).required.map(x => x.path), ['child.birthDate']);
  }
  assert.ok(getCeremonyInputProfile('chudakarana').conditional.some(x => x.path === 'child.birthNakshatra'));
  assert.ok(!getCeremonyInputProfile('upanayana').required.some(x => x.path.includes('varna')));
  assert.ok(getCeremonyInputProfile('upanayana').conditional.some(x => x.path === 'tradition.vedicShakha'));
});

test('Grihapravesha requires property direction and householder birth star', () => {
  assert.deepEqual(validateCeremonyInputs('grihapravesha', {}).missing.map(x => x.path), [
    'property.facingDirection', 'property.condition', 'householder.birthNakshatra'
  ]);
  assert.equal(validateCeremonyInputs('grihapravesha', {
    property: { facingDirection: 'east', condition: 'new' },
    householder: { birthNakshatra: 'Rohini' }
  }).valid, true);
});

test('Vastu and Pratishtha preserve distinct ceremony inputs', () => {
  assert.deepEqual(getCeremonyInputProfile('vastu').required, []);
  assert.deepEqual(getCeremonyInputProfile('pratishtha').required.map(x => x.path), ['deity.installationType']);
  assert.equal(validateCeremonyInputs('pratishtha', {}).valid, false);
  assert.equal(validateCeremonyInputs('pratishtha', { deity: { installationType: 'image' } }).valid, true);
});

test('unsupported business and vehicle rules do not acquire invented required astrology inputs', () => {
  assert.equal(getCeremonyInputProfile('business-opening').status, 'source-search-pending');
  assert.equal(getCeremonyInputProfile('vehicle-purchase').status, 'source-search-pending');
  assert.deepEqual(getCeremonyInputProfile('business-opening').required, []);
  assert.deepEqual(getCeremonyInputProfile('vehicle-purchase').required, []);
  assert.equal(validateCeremonyInputs('unknown', {}).status, 'unknown-ceremony-type');
});

import { CEREMONY_RULE_CATALOGS, getCeremonyRuleExplanations } from '../public/horoscope/muhurtham/ceremony-rule-catalogs.mjs';

test('Namakarana and Annaprashana have separate source-linked rule catalogues', () => {
  assert.notEqual(CEREMONY_RULE_CATALOGS.namakarana, CEREMONY_RULE_CATALOGS.annaprasana);
  assert.equal(CEREMONY_RULE_CATALOGS.namakarana.source.chapter, 5);
  assert.equal(CEREMONY_RULE_CATALOGS.namakarana.source.verse, 11);
  assert.equal(CEREMONY_RULE_CATALOGS.annaprasana.source.verse, 17);
  assert.ok(CEREMONY_RULE_CATALOGS.namakarana.rules.length > 0);
  assert.ok(CEREMONY_RULE_CATALOGS.annaprasana.rules.length > 0);
  for (const type of ['namakarana', 'annaprasana']) {
    const explanations = getCeremonyRuleExplanations(type);
    assert.ok(explanations.length > 0);
    assert.ok(explanations.every(rule => rule.work && rule.chapter && rule.verse &&
      rule.edition && rule.printedPage && rule.explanationTa && rule.sourceId));
  }
});

test('Chudakarana source locator is recorded without activating uncollated compound rules', () => {
  const catalog = CEREMONY_RULE_CATALOGS.chudakarana;
  assert.equal(catalog.source.chapter, 5);
  assert.equal(catalog.source.verse, 29);
  assert.equal(catalog.source.printedPage, 64);
  assert.equal(catalog.rules.length, 0);
  assert.match(catalog.noteTa, /முழு உரை/);
});


import { readFile } from 'node:fs/promises';

test('Muhurtham engine modules are included in the required offline horoscope shell', async () => {
  const serviceWorker = await readFile(new URL('../public/horoscope/sw.js', import.meta.url), 'utf8');
  for (const asset of [
    './muhurtham/rule-based-engine.mjs','./muhurtham/online-ceremony-event-catalog.mjs','./muhurtham/source-rule-sets.mjs',
    './muhurtham/ceremony-input-schema.mjs',
    './muhurtham/ceremony-rule-catalogs.mjs',
    './muhurtham/source-registry.mjs','./muhurtham/authority-books.mjs',
    './muhurtham/existing-panchanga-adapter.mjs'
  ]) {
    assert.ok(serviceWorker.includes("'" + asset + "'"), asset + ' must be precached');
  }
  const requiredCore = serviceWorker.slice(serviceWorker.indexOf('const REQUIRED_CORE'), serviceWorker.indexOf('const ONLINE_ONLY_ROOTS'));
  for (const asset of [
    './muhurtham/rule-based-engine.mjs','./muhurtham/source-rule-sets.mjs',
    './muhurtham/ceremony-input-schema.mjs',
    './muhurtham/ceremony-rule-catalogs.mjs',
    './muhurtham/source-registry.mjs','./muhurtham/authority-books.mjs',
    './muhurtham/existing-panchanga-adapter.mjs'
  ]) {
    assert.ok(requiredCore.includes("'" + asset + "'"), asset + ' must be required for offline shell readiness');
  }
});


test('Annaprashana solar-month calculator rejects an event date before the birth date', async () => {
  const result = await calculateAnnaprashanaSolarMonthNumber({
    birthDate: '2026-01-02',
    eventDate: '2026-01-01'
  });
  assert.equal(result.status, 'event-before-birth');
  assert.equal(result.monthNumberFromBirth, null);
});


test('Calendar Muhurtham panel is mounted and its calculation assets are required offline', async () => {
  const calendarIndex = await readFile(new URL('../public/horoscope/calendar/index.html', import.meta.url), 'utf8');
  const panel = await readFile(new URL('../public/horoscope/calendar/calendar-muhurtham-panel.mjs', import.meta.url), 'utf8');
  const calendarWorker = await readFile(new URL('../public/horoscope/calendar/sw.js', import.meta.url), 'utf8');
  assert.ok(calendarIndex.includes('id="smvCalendarMuhurtham"'), 'Calendar page must mount the separate Muhurtham section');
  assert.ok(calendarIndex.includes('calendar-muhurtham-panel.css'), 'Calendar page must load the Muhurtham stylesheet');
  assert.ok(calendarIndex.includes('calendar-muhurtham-panel.mjs'), 'Calendar page must load the Muhurtham panel module');
  assert.ok(panel.includes('calculateMuhurthamForDate'), 'Panel must call the existing Muhurtham date adapter');
  assert.ok(panel.includes('DD/MM/YYYY'), 'Panel must preserve the user-facing date format');
  assert.ok(panel.includes('Not classified'), 'Panel must not present pending windows as auspicious');
  const core = calendarWorker.slice(calendarWorker.indexOf('const CORE=['), calendarWorker.indexOf('];', calendarWorker.indexOf('const CORE=[')));
  const requiredCore = calendarWorker.slice(calendarWorker.indexOf('const REQUIRED_CORE = new Set(['), calendarWorker.indexOf(']);', calendarWorker.indexOf('const REQUIRED_CORE = new Set([')));
  for (const asset of [
    './calendar-muhurtham-panel.mjs',
    './calendar-muhurtham-panel.css',
    '../muhurtham/rule-based-engine.mjs','../muhurtham/online-ceremony-event-catalog.mjs','../muhurtham/source-rule-sets.mjs',
    '../muhurtham/ceremony-input-schema.mjs',
    '../muhurtham/ceremony-rule-catalogs.mjs',
    '../muhurtham/source-registry.mjs','../muhurtham/authority-books.mjs',
    '../muhurtham/existing-panchanga-adapter.mjs'
  ]) {
    assert.ok(core.includes("'" + asset + "'"), asset + ' must be in Calendar offline precache');
    assert.ok(requiredCore.includes("'" + asset + "'"), asset + ' must be required for Calendar offline readiness');
  }
});


import { MUHURTHAM_AUTHORITY_BOOKS, EXCLUDED_MUHURTA_SOURCES } from '../public/horoscope/muhurtham/authority-books.mjs';

test('the Muhurtham project is restricted to the five user-approved source books', () => {
  assert.deepEqual(MUHURTHAM_AUTHORITY_BOOKS.map(book => book.id), [
    'muhurta-cintamani', 'dharmasindhu', 'muhurta-martanda', 'kalaprakashika', 'nirnaya-sindhu'
  ]);
  assert.equal(MUHURTHAM_AUTHORITY_BOOKS[0].role, 'primary-rule-source');
  assert.equal(MUHURTHAM_AUTHORITY_BOOKS[1].knownLocators[0].printedPage, 135);
  assert.equal(MUHURTHAM_AUTHORITY_BOOKS[1].knownLocators[0].scanLeaf, 'n157');
  assert.equal(MUHURTHAM_AUTHORITY_BOOKS[2].knownLocators.length, 3);
  assert.equal(MUHURTHAM_AUTHORITY_BOOKS[2].knownLocators[0].printedPage, 3);
  assert.equal(MUHURTHAM_AUTHORITY_BOOKS[2].knownLocators[0].witness, 'Jagadīśvara Press, 1907');
  assert.equal(MUHURTHAM_AUTHORITY_BOOKS[2].knownLocators[1].printedPage, null);
  assert.match(MUHURTHAM_AUTHORITY_BOOKS[2].knownLocators[1].witness, /1907/);
  assert.equal(MUHURTHAM_AUTHORITY_BOOKS[2].knownLocators[2].printedPage, null);
  assert.match(MUHURTHAM_AUTHORITY_BOOKS[2].knownLocators[2].witness, /1910/);
  for (const book of MUHURTHAM_AUTHORITY_BOOKS.slice(3)) {
    assert.deepEqual(book.knownLocators, [], book.id + ' must not claim unverified page/verse locators');
  }
  assert.deepEqual(EXCLUDED_MUHURTA_SOURCES.map(source => source.work), ['Sarva Muhurta Chintamani']);
  assert.equal(EXCLUDED_MUHURTA_SOURCES[0].status, 'explicitly-excluded');
});

test('every daylight time window receives its own explicit source-pending evaluation', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'vivaha', panchanga: {},
    timeWindows: [
      { start: '06:00:00', end: '07:00:00', panchanga: { tithi: { number: 5 } } },
      { start: '07:00:00', end: '08:00:00', panchanga: { tithi: { number: 6 } } }
    ]
  });
  assert.equal(result.timeWindowEvaluations.length, 2);
  assert.deepEqual(result.timeWindowEvaluations.map(window => [window.start, window.end]), [
    ['06:00:00', '07:00:00'], ['07:00:00', '08:00:00']
  ]);
  assert.ok(result.timeWindowEvaluations.every(window =>
    window.status === 'source-verification-pending' && window.eligible === null
  ));
});


import { MUHURTHAM_SOURCE_RULE_SETS } from '../public/horoscope/muhurtham/source-rule-sets.mjs';

test('source-specific runtime rules remain separate and are evaluated for every daylight window', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'annaprasana',
    panchanga: { vara: { index: 3 }, annaprashanaMonthEligible: true },
    timeWindows: [
      { start: '06:00:00', end: '07:00:00', panchanga: {
        tithi: { number: 13 }, nakshatra: { number: 4 }, yoga: { number: 1 }, karana: { number: 1 }, lagna: { rasi: 'மிதுனம்' }
      } },
      { start: '07:00:00', end: '08:00:00', panchanga: {
        tithi: { number: 4 }, nakshatra: { number: 4 }, yoga: { number: 1 }, karana: { number: 1 }, lagna: { rasi: 'மிதுனம்' }
      } }
    ]
  });
  assert.equal(result.timeWindowEvaluations.length, 2);
  const first = result.timeWindowEvaluations[0].sourceRuleEvaluations;
  const second = result.timeWindowEvaluations[1].sourceRuleEvaluations;
  assert.deepEqual(first.map(source => source.sourceId), [
    'muhurta-cintamani', 'dharmasindhu', 'muhurta-martanda',
    'kalaprakashika', 'nirnaya-sindhu'
  ]);
  assert.equal(first[0].status, 'partial-rule-subset-satisfied');
  assert.equal(first[1].status, 'partial-rule-subset-satisfied');
  assert.equal(second[0].status, 'partial-rule-subset-not-satisfied');
  assert.equal(second[1].status, 'partial-rule-subset-not-satisfied');
  assert.ok(first.every(source => source.eligible === null && source.complete === false),
    'partial source coverage must never certify a complete ceremony');
  assert.equal(first[2].status, 'partial-rule-subset-satisfied');
  assert.ok(first.slice(3).every(source => source.status === 'source-rule-text-unavailable'));
  assert.equal(MUHURTHAM_SOURCE_RULE_SETS.annaprasana.length, 5);
});

test('Muhurtacintamani Namakarana rules are evaluated independently per time window', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'namakarana', panchanga: { dayOfLife: 11, vara: { index: 3 } },
    timeWindows: [
      { start: '06:00:00', end: '07:00:00', panchanga: {
        tithi: { number: 13 }, nakshatra: { number: 1 }
      } },
      { start: '07:00:00', end: '08:00:00', panchanga: {
        tithi: { number: 8 }, nakshatra: { number: 1 }
      } }
    ]
  });
  const sourceWindows = result.timeWindowEvaluations.map(window =>
    window.sourceRuleEvaluations.find(source => source.sourceId === 'muhurta-cintamani'));
  assert.deepEqual(sourceWindows.map(source => source.status), [
    'partial-rule-subset-satisfied', 'partial-rule-subset-not-satisfied'
  ]);
});


test('Namakarana day-of-life rule is derived inclusively from birth and event dates', async () => {
  const result = await calculateMuhurthamRange({
    startDate: '2026-12-02', endDate: '2026-12-02',
    ceremonyType: 'namakarana', latitude: 11.23, longitude: 78.88,
    ceremonyInputs: { child: { birthDate: '2026-11-21' } },
    candidateProvider: async () => ({
      panchanga: { vara: { index: 3 } },
      timeWindows: [{ start: '06:00:00', end: '07:00:00', panchanga: {
        tithi: { number: 2 }, nakshatra: { number: 1 }
      } }]
    })
  });
  assert.equal(result[0].ceremonyCalculations.namakaranaDayOfLife, 12);
  const mc = result[0].timeWindowEvaluations[0].sourceRuleEvaluations
    .find(source => source.sourceId === 'muhurta-cintamani');
  assert.equal(mc.reasons.find(reason => reason.ruleId === 'mc-nama-day-of-life').passed, true);
});

test('Annaprashana selected month branch is passed into each source-window evaluation', async () => {
  const result = await calculateMuhurthamRange({
    startDate: '2025-09-20', endDate: '2025-09-20',
    ceremonyType: 'annaprasana', latitude: 11.23, longitude: 78.88,
    ceremonyInputs: { child: {
      birthDate: '2025-04-20', birthTime: '05:30',
      birthLatitude: 11.23, birthLongitude: 78.88, birthUtcOffsetMinutes: 330
    }, tradition: { monthParityConvention: 'boy-even-months-from-sixth' } },
    calculateTamilSolarDate: input => input.mode === 'birth'
      ? { index: 0, referenceDate: '2025-04-20', monthStartDate: '2025-04-14' }
      : { index: 5, referenceDate: '2025-09-20', monthStartDate: '2025-09-17' },
    candidateProvider: async () => ({
      panchanga: { vara: { index: 3 } },
      timeWindows: [{ start: '06:00:00', end: '07:00:00', panchanga: {
        tithi: { number: 2 }, nakshatra: { number: 4 }, lagna: { rasi: 'மிதுனம்' }
      } }]
    })
  });
  assert.equal(result[0].ceremonyCalculations.annaprashanaMonthRule.eligible, true);
  const mc = result[0].timeWindowEvaluations[0].sourceRuleEvaluations
    .find(source => source.sourceId === 'muhurta-cintamani');
  assert.equal(mc.reasons.find(reason => reason.ruleId === 'mc-anna-month-branch').passed, true);
});


test('Muhūrta Mārtaṇḍa 1907 Vajra yoga restriction ends after nine ghatis', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'namakarana',
    panchanga: { dayOfLife: 11 },
    timeWindows: [
      { start: '06:00:00', end: '07:00:00', panchanga: {
        tithi: { number: 2 }, nakshatra: { number: 1 },
        yoga: { number: 15, elapsedGhatis: 8.99 }
      } },
      { start: '07:00:00', end: '08:00:00', panchanga: {
        tithi: { number: 2 }, nakshatra: { number: 1 },
        yoga: { number: 15, elapsedGhatis: 9 }
      } }
    ]
  });
  const martanda = result.timeWindowEvaluations.map(window =>
    window.sourceRuleEvaluations.find(source => source.sourceId === 'muhurta-martanda'));
  assert.deepEqual(martanda.map(source => source.status), [
    'partial-rule-subset-not-satisfied', 'partial-rule-subset-satisfied'
  ]);
  assert.equal(martanda[0].reasons[0].passed, false);
  assert.equal(martanda[1].reasons[0].passed, true);
});


test('Nirnaya Sindhu Pratishtha tithi and nakshatra rules are source-specific', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'pratishtha', panchanga: {},
    timeWindows: [
      { start: '06:00:00', end: '07:00:00', panchanga: {
        tithi: { number: 2 }, nakshatra: { number: 4 }
      } },
      { start: '07:00:00', end: '08:00:00', panchanga: {
        tithi: { number: 4 }, nakshatra: { number: 4 }
      } }
    ]
  });
  const source = result.timeWindowEvaluations.map(window =>
    window.sourceRuleEvaluations.find(item => item.sourceId === 'nirnaya-sindhu'));
  assert.deepEqual(source.map(item => item.status), [
    'partial-rule-subset-satisfied', 'partial-rule-subset-not-satisfied'
  ]);
  assert.equal(source[0].reasons.length, 2);
  assert.equal(source[0].eligible, null, 'partial passage coverage must not certify the entire Pratishtha election');
});


test('Kalaprakashika first-born groom birth-star rule is evaluated conditionally', async () => {
  const result = await calculateMuhurthamRange({
    startDate: '2026-12-02', endDate: '2026-12-02',
    ceremonyType: 'vivaha', latitude: 11.23, longitude: 78.88,
    ceremonyInputs: {
      groom: { isFirstBornSon: 'yes', birthNakshatra: 'Rohini' },
      bride: { isFirstBornDaughter: 'no' }
    },
    candidateProvider: async () => ({
      panchanga: { vara: { index: 3 }, lunarMonthNumber: 2, lagnaRasiNumber: 2 },
      timeWindows: [
        { start: '06:00:00', end: '07:00:00', panchanga: {
          tithi: { number: 2 }, nakshatra: { number: 4 }, yoga: { number: 1 }
        } },
        { start: '07:00:00', end: '08:00:00', panchanga: {
          tithi: { number: 2 }, nakshatra: { number: 5 }, yoga: { number: 1 }
        } }
      ]
    })
  });
  const kp = result[0].timeWindowEvaluations.map(window =>
    window.sourceRuleEvaluations.find(source => source.sourceId === 'kalaprakashika'));
  assert.deepEqual(kp.map(source => source.status), [
    'partial-rule-subset-not-satisfied', 'partial-rule-subset-satisfied'
  ]);
  assert.equal(kp[0].reasons[0].expected, 4);
  assert.equal(kp[1].reasons[0].expected, 4);
  const notFirstBorn = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'vivaha',
    panchanga: { groom: { isFirstBornSon: false, birthNakshatraNumber: 4 } },
    timeWindows: [{ start: '06:00:00', end: '07:00:00', panchanga: { nakshatra: { number: 4 } } }]
  });
  const skipped = notFirstBorn.timeWindowEvaluations[0].sourceRuleEvaluations
    .find(source => source.sourceId === 'kalaprakashika');
  const skippedFirstBornRule = skipped.reasons.find(reason => reason.ruleId === 'kp-vivaha-firstborn-son-janma-star-avoidance');
  assert.equal(skippedFirstBornRule.passed, true);
  assert.equal(skippedFirstBornRule.skipped, true);
});

test('Vivaha input profile requests the data required by the conditional Kalaprakashika rule', () => {
  const required = getCeremonyInputProfile('vivaha').required.map(field => field.path);
  assert.ok(required.includes('groom.isFirstBornSon'));
  assert.ok(required.includes('groom.birthNakshatra'));
});





test('Swiss/Thirukanitha adapter tracks elapsed ghatis from the yoga start timestamp', async () => {
  const yogaStartTimestamp = Date.UTC(2026, 11, 2, 0, 0, 0);
  const calculateChart = async input => ({
    engine: 'TEST_SWISS',
    planets: [
      { name: 'சூரியன்', longitude: 10, speed: 1 },
      { name: 'சந்திரன்', longitude: 20, speed: 13 }
    ],
    lagna: { longitude: 80, rasi: 'மிதுனம்' }
  });
  const calculatePanchanga = () => ({
    ok: true, sunrise: '06:00:00', sunset: '07:00:00',
    yoga: { number: 1, startTimestamp: yogaStartTimestamp }
  });
  const provider = createMuhurthamCandidateProvider({
    calculateChart, calculatePanchanga, sampleIntervalMinutes: 30
  });
  const result = await provider({
    date: '2026-12-02', latitude: 11.23, longitude: 78.88, utcOffsetMinutes: 330
  });
  assert.ok(result.timeWindows.length > 1, 'source-rule boundaries split the daylight interval');
  const sunriseWindow = result.timeWindows.find(window => window.start === '06:00:00');
  assert.ok(sunriseWindow, 'the first window begins at sunrise');
  assert.ok(Math.abs(sunriseWindow.panchanga.yoga.elapsedGhatis - 1.25) < 0.001);
});


test('Dharmasindhu Chudakarana excludes the child birth star from its auspicious list', async () => {
  const result = await calculateMuhurthamRange({
    startDate: '2026-12-02', endDate: '2026-12-02',
    ceremonyType: 'chudakarana', latitude: 11.23, longitude: 78.88,
    ceremonyInputs: { child: { birthDate: '2024-04-10', birthNakshatra: 'Rohini' } },
    candidateProvider: async () => ({
      panchanga: {},
      timeWindows: [
        { start: '06:00:00', end: '07:00:00', panchanga: { tithi: { number: 5 }, nakshatra: { number: 4 }, yoga: { number: 1 } } },
        { start: '07:00:00', end: '08:00:00', panchanga: { tithi: { number: 5 }, nakshatra: { number: 5 }, yoga: { number: 1 } } }
      ]
    })
  });
  const source = result[0].timeWindowEvaluations.map(window =>
    window.sourceRuleEvaluations.find(item => item.sourceId === 'dharmasindhu'));
  assert.deepEqual(source.map(item => item.status), [
    'partial-rule-subset-not-satisfied', 'partial-rule-subset-satisfied'
  ]);
  assert.equal(result[0].ceremonyCalculations.dharmasindhuBirthNakshatraNumber, 4);
  const conditional = getCeremonyInputProfile('chudakarana').conditional.map(field => field.path);
  assert.ok(conditional.includes('child.birthNakshatra'));
});


test('Muhurtacintamani Chudakarana tithi, weekday, star and Uttarayana checks run per window', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'chudakarana',
    panchanga: { vara: { index: 1 }, sunRasiNumber: 10, child: { birthNakshatraNumber: 4 } },
    timeWindows: [
      { start: '06:00:00', end: '07:00:00', panchanga: {
        tithi: { number: 2 }, nakshatra: { number: 5 }
      } },
      { start: '07:00:00', end: '08:00:00', panchanga: {
        tithi: { number: 4 }, nakshatra: { number: 5 }
      } }
    ]
  });
  const source = result.timeWindowEvaluations.map(window =>
    window.sourceRuleEvaluations.find(item => item.sourceId === 'muhurta-cintamani'));
  assert.deepEqual(source.map(item => item.status), [
    'partial-rule-subset-satisfied', 'partial-rule-subset-not-satisfied'
  ]);
});


test('Muhurtacintamani Vidyarambha transcribed rule subset is evaluated per window', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'vidyarambha',
    panchanga: { vara: { index: 3 }, sunRasiNumber: 10 },
    timeWindows: [
      { start: '06:00:00', end: '07:00:00', panchanga: {
        tithi: { number: 5 }, nakshatra: { number: 13 }
      } },
      { start: '07:00:00', end: '08:00:00', panchanga: {
        tithi: { number: 4 }, nakshatra: { number: 13 }
      } }
    ]
  });
  const source = result.timeWindowEvaluations.map(window =>
    window.sourceRuleEvaluations.find(item => item.sourceId === 'muhurta-cintamani'));
  assert.deepEqual(source.map(item => item.status), [
    'partial-rule-subset-satisfied', 'partial-rule-subset-not-satisfied'
  ]);
  assert.ok(source[0].reasons.every(reason => reason.sourceStatus === 'source-text-transcribed-edition-page-not-located'));
});


test('Muhurtacintamani Upanayana subset checks paksha tithi, weekday, nakshatra, Uttarayana and day period', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'upanayana',
    panchanga: { vara: { index: 3 }, sunRasiNumber: 10 },
    timeWindows: [
      { start: '11:00:00', end: '12:00:00', panchanga: {
        tithi: { number: 5 }, nakshatra: { number: 13 }, timestampMinutes: 660
      } },
      { start: '13:00:00', end: '14:00:00', panchanga: {
        tithi: { number: 5 }, nakshatra: { number: 13 }, timestampMinutes: 780
      } }
    ]
  });
  const source = result.timeWindowEvaluations.map(window =>
    window.sourceRuleEvaluations.find(item => item.sourceId === 'muhurta-cintamani'));
  assert.deepEqual(source.map(item => item.status), [
    'partial-rule-subset-satisfied', 'partial-rule-subset-not-satisfied'
  ]);
});


test('Muhurtacintamani marriage tithi, nakshatra and weekday subset is independent', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'vivaha',
    panchanga: {
      vara: { index: 3 }, sunRasiNumber: 1,
      groom: { isFirstBornSon: false }, bride: { isFirstBornDaughter: false }
    },
    timeWindows: [
      { start: '06:00:00', end: '07:00:00', panchanga: {
        tithi: { number: 13 }, nakshatra: { number: 13 }
      } },
      { start: '07:00:00', end: '08:00:00', panchanga: {
        tithi: { number: 4 }, nakshatra: { number: 13 }
      } }
    ]
  });
  const source = result.timeWindowEvaluations.map(window =>
    window.sourceRuleEvaluations.find(item => item.sourceId === 'muhurta-cintamani'));
  assert.deepEqual(source.map(item => item.status), [
    'partial-rule-subset-satisfied', 'partial-rule-subset-not-satisfied'
  ]);
});


test('Dharmasindhu Namakarana eleventh-day rule remains separate from Muhurtacintamani', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'namakarana',
    panchanga: { dayOfLife: 11 },
    timeWindows: [{ start: '06:00:00', end: '07:00:00', panchanga: {} }]
  });
  const sources = result.timeWindowEvaluations[0].sourceRuleEvaluations;
  const mc = sources.find(item => item.sourceId === 'muhurta-cintamani');
  const ds = sources.find(item => item.sourceId === 'dharmasindhu');
  assert.equal(mc.reasons.find(reason => reason.ruleId === 'mc-nama-day-of-life').passed, true);
  assert.equal(ds.reasons.find(reason => reason.ruleId === 'ds-nama-eleventh-day').passed, true);
  const twelfth = evaluateMuhurthamCandidate({
    date: '2026-12-03', ceremonyType: 'namakarana',
    panchanga: { dayOfLife: 12 },
    timeWindows: [{ start: '06:00:00', end: '07:00:00', panchanga: {} }]
  });
  const ds12 = twelfth.timeWindowEvaluations[0].sourceRuleEvaluations
    .find(item => item.sourceId === 'dharmasindhu');
  assert.equal(ds12.status, 'partial-rule-subset-not-satisfied');
});


test('Muhurtacintamani general weekday-tithi kuyoga and Yamaghanṭaka rules apply to every ceremony', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'grihapravesha',
    panchanga: { vara: { index: 3 } },
    timeWindows: [
      { start: '06:00:00', end: '07:00:00', panchanga: {
        tithi: { number: 2 }, nakshatra: { number: 1 }
      } },
      { start: '07:00:00', end: '08:00:00', panchanga: {
        tithi: { number: 13 }, nakshatra: { number: 1 }
      } },
      { start: '08:00:00', end: '09:00:00', panchanga: {
        tithi: { number: 13 }, nakshatra: { number: 19 }
      } }
    ]
  });
  const source = result.timeWindowEvaluations.map(window =>
    window.sourceRuleEvaluations.find(item => item.sourceId === 'muhurta-cintamani'));
  assert.deepEqual(source.map(item => item.status), [
    'partial-rule-subset-satisfied',
    'partial-rule-subset-satisfied',
    'partial-rule-subset-not-satisfied'
  ]);
  const regional = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'grihapravesha',
    panchanga: { vara: { index: 3 }, location: { kuyogaRegionApplicable: true } },
    timeWindows: [{ start: '06:00:00', end: '07:00:00', panchanga: {
      tithi: { number: 2 }, nakshatra: { number: 1 }
    } }]
  });
  const regionalSource = regional.timeWindowEvaluations[0].sourceRuleEvaluations
    .find(item => item.sourceId === 'muhurta-cintamani');
  assert.equal(regionalSource.status, 'partial-rule-subset-not-satisfied');
});


test('Muhurtacintamani 1.22 applies the ceremony-specific weekday-star exclusions', () => {
  const griha = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'grihapravesha',
    panchanga: { vara: { index: 2 } },
    timeWindows: [
      { start: '06:00:00', end: '07:00:00', panchanga: { tithi: { number: 13 }, nakshatra: { number: 1 } } },
      { start: '07:00:00', end: '08:00:00', panchanga: { tithi: { number: 13 }, nakshatra: { number: 2 } } }
    ]
  });
  const grihaSource = griha.timeWindowEvaluations.map(window =>
    window.sourceRuleEvaluations.find(item => item.sourceId === 'muhurta-cintamani'));
  assert.equal(grihaSource[0].reasons.find(reason => reason.ruleId === 'mc-grihapravesha-tuesday-ashwini-exclusion').passed, false);
  assert.equal(grihaSource[1].reasons.find(reason => reason.ruleId === 'mc-grihapravesha-tuesday-ashwini-exclusion').passed, true);

  const vivaha = evaluateMuhurthamCandidate({
    date: '2026-12-02', ceremonyType: 'vivaha',
    panchanga: { vara: { index: 4 } },
    timeWindows: [{ start: '06:00:00', end: '07:00:00', panchanga: {
      tithi: { number: 13 }, nakshatra: { number: 8 }
    } }]
  });
  const marriageSource = vivaha.timeWindowEvaluations[0].sourceRuleEvaluations
    .find(item => item.sourceId === 'muhurta-cintamani');
  assert.equal(marriageSource.reasons.find(reason => reason.ruleId === 'mc-vivaha-thursday-pushya-exclusion').passed, false);
});


test('adjacent internal intervals with the same Panchanga state and same source outcomes are coalesced', () => {
  const panchanga = {
    vara: { index: 3 },
    tithi: { number: 13, halfNumber: 1 },
    nakshatra: { number: 4, name: 'ரோகிணி' },
    yoga: { number: 2 },
    karana: { number: 48 },
    lagna: { rasi: 'மிதுனம்' }
  };
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02',
    ceremonyType: 'annaprasana',
    panchanga: { vara: { index: 3 } },
    timeWindows: [
      { start: '14:58:45', end: '14:58:46', panchanga: { ...panchanga, annaprashanaMonthEligible: true } },
      { start: '14:58:46', end: '14:58:48', panchanga: { ...panchanga, annaprashanaMonthEligible: true } },
      { start: '14:58:48', end: '15:30:59', panchanga: { ...panchanga, annaprashanaMonthEligible: true } }
    ]
  });
  assert.equal(result.timeWindows.length, 1);
  assert.equal(result.timeWindows[0].start, '14:58:45');
  assert.equal(result.timeWindows[0].end, '15:30:59');
  assert.equal(result.timeWindows[0].mergedWindowCount, 3);
  assert.equal(result.timeWindowEvaluations.length, 1);
  assert.equal(
    result.timeWindowEvaluations[0].sourceRuleEvaluations.find(source =>
      source.sourceId === 'muhurta-cintamani').status,
    'partial-rule-subset-satisfied'
  );
});

test('adjacent intervals are not merged when a source rule outcome changes even if displayed Panchanga fields do not', () => {
  const panchanga = {
    vara: { index: 3 },
    tithi: { number: 13, halfNumber: 1 },
    nakshatra: { number: 4, name: 'ரோகிணி' },
    yoga: { number: 2 },
    karana: { number: 48 },
    lagna: { rasi: 'மிதுனம்' }
  };
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02',
    ceremonyType: 'annaprasana',
    panchanga: { vara: { index: 3 } },
    timeWindows: [
      { start: '14:58:45', end: '14:59:00', panchanga: { ...panchanga, annaprashanaMonthEligible: true } },
      { start: '14:59:00', end: '15:00:00', panchanga: { ...panchanga, annaprashanaMonthEligible: false } }
    ]
  });
  assert.equal(result.timeWindows.length, 2);
  const first = result.timeWindowEvaluations[0].sourceRuleEvaluations.find(source =>
    source.sourceId === 'muhurta-cintamani');
  const second = result.timeWindowEvaluations[1].sourceRuleEvaluations.find(source =>
    source.sourceId === 'muhurta-cintamani');
  assert.notEqual(first.status, second.status);
});


test('repeated 5-minute sampling does not project the same rule boundary over and over', async () => {
  const provider = createMuhurthamCandidateProvider({
    sampleIntervalMinutes: 5,
    calculateChart: async input => {
      const time = String(input.time || '12:00:00');
      const [hour, minute, second] = time.split(':').map(Number);
      const elapsedDays = (hour * 3600 + minute * 60 + second - 6 * 3600) / 86400;
      return {
        engine: 'TEST-SWISS',
        ayanamsa: 23.5,
        lagna: { longitude: 120, rasi: 'சிம்மம்' },
        planets: [
          { name: 'சூரியன்', longitude: 100 + elapsedDays + 0.002 * elapsedDays * elapsedDays, speed: 1 + 0.004 * elapsedDays, rasi: 'கடகம்' },
          { name: 'சந்திரன்', longitude: 160 + elapsedDays * 13 + 0.05 * elapsedDays * elapsedDays, speed: 13 + 0.1 * elapsedDays, rasi: 'கன்னி' }
        ]
      };
    },
    calculatePanchanga: () => ({
      ok: true,
      sunrise: '06:00:00',
      sunset: '18:00:00',
      vara: 'புதன்',
      tithi: { number: 6 },
      nakshatra: { number: 13 },
      yoga: { number: 2 },
      karana: { number: 48 }
    })
  });
  const result = await provider({
    date: '2026-12-02', latitude: 11.23, longitude: 78.88, utcOffsetMinutes: 330
  });
  assert.ok(result.panchanga.daytimeSampleCount > 100, 'the five-minute astronomical sampling remains in place');
  assert.ok(result.timeWindows.length < 100,
    'same-state projected boundaries must not create hundreds of tiny adjacent windows');
  assert.ok(result.timeWindows.every(window => window.start < window.end));
});


test('online-source event directory expands the selector beyond the original ceremony list', () => {
  assert.ok(CEREMONY_TYPES.length >= 70);
  for (const id of [
    'garbhadhana','pumsavana','simantonnayana','jatakarma','nishkramana',
    'karnavedha','vedarambha','keshanta','samavartana','upakarma','utsarjana',
    'bhumi-pujan','shilanyas','well-borewell-opening','property-purchase',
    'office-opening','factory-opening','journey-start','ploughing-start','seed-sowing',
    'antyeshti','masika-shraddha','sapindikarana','mahalaya-shraddha',
    'mahalaya-amavasya-tarpana','tripindi-shraddha','narayana-bali',
    'dhanishta-panchaka-review','panchaka-shanti'
  ]) {
    assert.ok(CEREMONY_TYPES.some(item => item.id === id), id + ' must be selectable');
    assert.ok(getCeremonyInputProfile(id), id + ' must have an input/provenance profile');
    assert.ok(getMuhurthamSourceRuleSets(id).length > 0, id + ' must keep source provenance separate');
  }
  assert.ok(ONLINE_CEREMONY_EVENT_TYPES.length >= 60);
});

test('Annaprashana uses a selectable birth place rather than manual-only birth coordinates', () => {
  const profile = getCeremonyInputProfile('annaprasana');
  const required = profile.required.map(field => field.path);
  assert.ok(required.includes('child.birthPlace'));
  assert.ok(required.includes('child.birthDate'));
  assert.ok(required.includes('child.birthTime'));
  assert.equal(required.includes('child.birthLatitude'), false);
  assert.equal(required.includes('child.birthLongitude'), false);
  assert.equal(required.includes('child.birthUtcOffsetMinutes'), false);
  const invalid = validateCeremonyInputs('annaprasana', {
    child: { birthDate: '2024-02-01', birthTime: '08:15:00', birthNakshatra: 'Rohini' },
    tradition: { monthParityConvention: 'boy-even-months-from-sixth' }
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.missing.some(field => field.path === 'child.birthPlace'));
});

test('Dhanishtha Panchaka source rules check death moment and each candidate cremation window independently', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02',
    ceremonyType: 'dhanishta-panchaka-review',
    panchanga: {
      vara: { index: 3 },
      death: { nakshatra: { number: 23, pada: 4 } }
    },
    timeWindows: [
      { start: '06:00:00', end: '06:15:00', panchanga: { nakshatra: { number: 23, pada: 2 } } },
      { start: '06:15:00', end: '06:30:00', panchanga: { nakshatra: { number: 23, pada: 4 } } },
      { start: '06:30:00', end: '06:45:00', panchanga: { nakshatra: { number: 25, pada: 1 } } },
      { start: '06:45:00', end: '07:00:00', panchanga: { nakshatra: { number: 22, pada: 4 } } }
    ]
  });
  assert.equal(result.status, 'source-verification-pending');
  assert.equal(result.eligible, null);
  const sourceFor = window => window.sourceRuleEvaluations
    .find(source => source.sourceId === 'garuda-purana-preta-khanda-online');
  const deathRules = sourceFor(result.timeWindowEvaluations[0]).reasons;
  assert.equal(deathRules.find(rule => rule.ruleId === 'gp-dhanishta-death-last-two-padas').passed, false);
  assert.equal(deathRules.find(rule => rule.ruleId === 'gp-dhanishta-death-revathi-stars').passed, true);
  const windowRules = result.timeWindowEvaluations.map(window => sourceFor(window).reasons);
  assert.equal(windowRules[0].find(rule => rule.ruleId === 'gp-dhanishta-cremation-last-two-padas').passed, true);
  assert.equal(windowRules[1].find(rule => rule.ruleId === 'gp-dhanishta-cremation-last-two-padas').passed, false);
  assert.equal(windowRules[2].find(rule => rule.ruleId === 'gp-dhanishta-cremation-revathi-stars').passed, false);
  assert.equal(windowRules[3].find(rule => rule.ruleId === 'gp-dhanishta-cremation-revathi-stars').passed, true);
  assert.equal(
    result.sourceRuleCoverage.find(source => source.sourceId === 'garuda-purana-preta-khanda-online').sourceUrl,
    'https://vedicpeople.com/puranas/maha-puranas/garuda-purana/preta-khanda/read/as-is-translation/chapter-004/'
  );
});

test('Dhanishtha Panchaka review requires death date, time and selected death place', () => {
  const profile = getCeremonyInputProfile('dhanishta-panchaka-review');
  assert.deepEqual(profile.required.map(field => field.path), [
    'death.date','death.time','death.place'
  ]);
  const result = validateCeremonyInputs('dhanishta-panchaka-review', {
    death: { date: '2026-12-02', time: '14:15:00' }
  });
  assert.equal(result.valid, false);
  assert.ok(result.missing.some(field => field.path === 'death.place'));
});

test('online event sources remain provenance-only until their tradition-specific rules are audited', () => {
  const sources = getMuhurthamSourceRuleSets('bhumi-pujan');
  assert.ok(sources.length >= 2);
  assert.ok(sources.every(source => source.rules.length === 0));
  assert.ok(sources.every(source => /^https:\/\//.test(source.sourceUrl)));
});


test('expanded online event catalogue includes the additional purchase, health, temple and ritual occasions', () => {
  assert.ok(CEREMONY_TYPES.length >= 100);
  for (const id of [
    'gold-purchase','trading-market-entry','vehicle-booking-payment',
    'medical-treatment-start','surgery-start','patha-parayana','temple-seva',
    'festival-puja','health-ayushya-puja','children-milestone-ritual',
    'education-ritual','marriage-family-ritual','ayudha-puja','dhanteras-purchase'
  ]) {
    assert.ok(CEREMONY_TYPES.some(item => item.id === id), id + ' must be selectable');
    assert.ok(getCeremonyInputProfile(id), id + ' must have an input profile');
  }
  assert.equal(getCeremonyInputProfile('surgery-start').safetyTa.includes('தாமதிக்கவோ மாற்றவோ கூடாது'), true);
});

test('ShreeKundli vehicle purchase web rules evaluate but never certify a final eligible result', () => {
  const favourable = evaluateMuhurthamCandidate({
    date: '2026-12-02',
    ceremonyType: 'vehicle-purchase',
    panchanga: { vara: { index: 3 } },
    timeWindows: [{
      start: '09:00:00', end: '10:00:00',
      panchanga: {
        nakshatra: { number: 4 }, tithi: { number: 5 },
        vara: { index: 3 }, sunRasiNumber: 8
      }
    }]
  });
  const source = favourable.timeWindowEvaluations[0].sourceRuleEvaluations[0];
  assert.equal(source.sourceId, 'shreekundli-vehicle-purchase-muhurat');
  assert.equal(source.status, 'partial-rule-subset-satisfied');
  assert.ok(source.reasons.every(rule => rule.passed === true));
  assert.equal(favourable.eligible, null);
  assert.equal(favourable.status, 'source-verification-pending');
  assert.ok(favourable.sourceRuleCoverage.some(item =>
    item.sourceId === 'shreekundli-vehicle-purchase-muhurat' &&
    item.sourceUrl === 'https://www.shreekundli.com/muhurat/vehicle'));
});

test('ShreeKundli business-start web rules expose each exclusion separately', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-12-02',
    ceremonyType: 'business-opening',
    panchanga: { vara: { index: 2 } },
    timeWindows: [{
      start: '09:00:00', end: '10:00:00',
      panchanga: {
        nakshatra: { number: 19 }, tithi: { number: 4 }, vara: { index: 2 }
      }
    }]
  });
  const source = result.timeWindowEvaluations[0].sourceRuleEvaluations[0];
  assert.equal(source.sourceId, 'shreekundli-event-muhurats');
  assert.equal(source.status, 'partial-rule-subset-not-satisfied');
  assert.deepEqual(source.reasons.map(rule => rule.passed), [false,false,false]);
  assert.equal(result.eligible, null);
});

test('medical-event safety guidance is available to the Calendar panel', () => {
  const treatment = getCeremonyInputProfile('medical-treatment-start');
  const surgery = getCeremonyInputProfile('surgery-start');
  assert.ok(treatment.safetyTa);
  assert.ok(surgery.safetyTa);
  const panel = readFile(new URL('../public/horoscope/calendar/calendar-muhurtham-panel.mjs', import.meta.url), 'utf8');
  return panel.then(source => {
    assert.ok(source.includes('smvMuhurthamSafetyNote'));
    assert.ok(source.includes('profile?.safetyTa'));
  });
});


test('Calendar Muhurtham commits selected coordinates before optional timezone lookup', () => {
  const panel = readFileSync(new URL('../public/horoscope/calendar/calendar-muhurtham-panel.mjs', import.meta.url), 'utf8');
  const chooseStart = panel.indexOf('async function chooseLocation(path, place, input)');
  const chooseEnd = panel.indexOf('\n  function readCeremonyInputs', chooseStart);
  assert.ok(chooseStart >= 0 && chooseEnd > chooseStart);
  assert.ok(panel.includes(String.raw`const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/`), 'timezone date parser must accept YYYY-MM-DD dates');
  const choose = panel.slice(chooseStart, chooseEnd);
  const selected = choose.indexOf('selectedPlaces.set(path, basePlace)');
  const eventLatitude = choose.indexOf("$('#smvMuhurthamLatitude').value = latitude");
  const timezoneLookup = choose.indexOf('await resolveSelectedPlace(basePlace, path)');
  assert.ok(selected >= 0 && eventLatitude >= 0 && timezoneLookup >= 0);
  assert.ok(selected < timezoneLookup, 'place selection must not wait for timezone lookup');
  assert.ok(eventLatitude < timezoneLookup, 'event coordinates must fill before timezone lookup');
  assert.ok(choose.includes("timezone: 'Asia/Kolkata'"));
  assert.ok(choose.includes("timezoneSource: 'india-standard-time-fallback'"));
});
