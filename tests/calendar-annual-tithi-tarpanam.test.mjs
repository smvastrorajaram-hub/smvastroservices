import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAnnualTithiTarpanam,
  calculateAparahnaWindow,
  calculateKutapaWindow,
  getAnnualTithiObservationYears,
  getAnnualTithiObservationRole,
  advanceAnnualTithiObservationYears,
  selectAnnualTithiCandidate
} from '../public/horoscope/calendar-annual-tithi-tarpanam.mjs';

test('older deaths show only last completed year and current year', () => {
  assert.deepEqual(getAnnualTithiObservationYears(2005, 2026), [2025, 2026]);
  assert.deepEqual(getAnnualTithiObservationYears(2023, 2026), [2025, 2026]);
});

test('death during the previous year shows only its first annual observance', () => {
  assert.deepEqual(getAnnualTithiObservationYears(2025, 2026), [2026]);
});

test('a completed first annual tithi rolls forward to the next annual observance', () => {
  const years = advanceAnnualTithiObservationYears(
    getAnnualTithiObservationYears(2025, 2026),
    2025, 2026, '2026-12-05', '2026-12-04'
  );
  assert.deepEqual(years, [2026, 2027]);
  assert.equal(getAnnualTithiObservationRole(2026, 2025, 2026, '2026-12-05', '2026-12-04'), 'last-completed');
  assert.equal(getAnnualTithiObservationRole(2027, 2025, 2026, '2026-12-05', '2027-12-04'), 'next');
});

test('the first annual tithi remains first-annual until its observance date has passed', () => {
  const years = advanceAnnualTithiObservationYears(
    getAnnualTithiObservationYears(2025, 2026),
    2025, 2026, '2026-12-04', '2026-12-04'
  );
  assert.deepEqual(years, [2026]);
  assert.equal(getAnnualTithiObservationRole(2026, 2025, 2026, '2026-12-04', '2026-12-04'), 'first-annual');
});

test('older death years preserve their existing two-year selection and labels', () => {
  assert.deepEqual(
    advanceAnnualTithiObservationYears([2025, 2026], 2005, 2026, '2026-12-05', '2025-12-04'),
    [2025, 2026]
  );
  assert.equal(getAnnualTithiObservationRole(2025, 2005, 2026, '2026-12-05', '2025-12-04'), 'last-completed');
  assert.equal(getAnnualTithiObservationRole(2026, 2005, 2026, '2026-12-05', '2026-12-04'), 'next');
});

test('death during current year shows only the first annual observance in next year', () => {
  assert.deepEqual(getAnnualTithiObservationYears(2026, 2026), [2027]);
});

test('deaths before the supported local year range are not expanded into a history', () => {
  assert.deepEqual(getAnnualTithiObservationYears(600, 2026), [2025, 2026]);
  assert.deepEqual(getAnnualTithiObservationYears(2999, 2026), []);
  assert.deepEqual(getAnnualTithiObservationYears(NaN, 2026), []);
});

test('death-time tithi is retained: 15/12/2005 at 21:30 is Shukla Pournami in the fixture', async () => {
  const input = {
    date: '2005-12-15', time: '21:30:00', currentYear: 2026,
    lat: 11.23, lon: 78.88, timezone: 'Asia/Kolkata', utcOffsetMinutes: 330
  };
  const result = await calculateAnnualTithiTarpanam(input, {
    calculateSunMoon: async () => ({ sunLongitude: 0, moonLongitude: 174 }),
    solarNoaa: () => '06:00',
    offsetMinutesAt: () => 330
  });
  assert.equal(result.id, 'tithiTarpanam');
  assert.equal(result.details.deathTithiNumber, 15);
  assert.equal(result.details.deathTithiName, 'பௌர்ணமி');
  assert.equal(result.details.paksha, 'shukla');
  assert.deepEqual(result.details.targetYears, [2025, 2026]);
});

test('death during 2025 does not show a tithi-tarpanam date in the death year', async () => {
  const input = {
    date: '2025-11-15', time: '21:30:00', currentYear: 2026,
    lat: 11.23, lon: 78.88, timezone: 'Asia/Kolkata', utcOffsetMinutes: 330
  };
  const result = await calculateAnnualTithiTarpanam(input, {
    calculateSunMoon: async () => ({ sunLongitude: 0, moonLongitude: 300 }),
    solarNoaa: () => '06:00',
    offsetMinutesAt: () => 330
  });
  assert.equal(result.details.deathTithiNumber, 26);
  assert.equal(result.details.deathTithiName, 'ஏகாதசி');
  assert.equal(result.details.paksha, 'krishna');
  assert.deepEqual(result.details.targetYears, [2026]);
});

test('Aparahna is the fourth of five equal parts from local sunrise to sunset', () => {
  const sunrise = Date.UTC(2026, 11, 14, 6, 22, 0);
  const sunset = Date.UTC(2026, 11, 14, 17, 44, 0);
  const aparahna = calculateAparahnaWindow(sunrise, sunset);
  assert.ok(aparahna);
  assert.equal(new Date(aparahna.startTs).toISOString().slice(11, 19), '13:11:12');
  assert.equal(new Date(aparahna.endTs).toISOString().slice(11, 19), '15:27:36');
});

test('Aparahna window rejects missing or reversed daylight boundaries', () => {
  assert.equal(calculateAparahnaWindow(null, 100), null);
  assert.equal(calculateAparahnaWindow(100, 100), null);
  assert.equal(calculateAparahnaWindow(200, 100), null);
});

test('Kutapa is the eighth of fifteen equal daylight muhurtas', () => {
  const sunrise = Date.UTC(2026, 11, 14, 6, 22, 0);
  const sunset = Date.UTC(2026, 11, 14, 17, 44, 0);
  const kutapa = calculateKutapaWindow(sunrise, sunset);
  assert.ok(kutapa);
  assert.equal(new Date(kutapa.startTs).toISOString().slice(11, 19), '11:40:16');
  assert.equal(new Date(kutapa.endTs).toISOString().slice(11, 19), '12:25:44');
});

test('annual tithi prefers full Kutapa-to-Aparahna-end pervasion over Aparahna-only overlap', () => {
  const preferred = { date: '2026-12-14', tithiOverlapMs: 2 * 60 * 60 * 1000, coversKutapaToAparahnaEnd: true };
  const longerPartial = { date: '2026-12-15', tithiOverlapMs: 3 * 60 * 60 * 1000, coversKutapaToAparahnaEnd: false };
  const result = selectAnnualTithiCandidate([longerPartial, preferred]);
  assert.equal(result.chosen, preferred);
  assert.equal(result.selectionRule, 'kutapa-to-aparahna-end');
});

test('annual tithi uses Aparahna-only when complete Kutapa-to-end span is absent', () => {
  const only = { date: '2026-12-14', tithiOverlapMs: 60 * 60 * 1000, coversKutapaToAparahnaEnd: false };
  const result = selectAnnualTithiCandidate([only]);
  assert.equal(result.chosen, only);
  assert.equal(result.selectionRule, 'aparahna-only');
});

test('annual tithi uses a unique longer Aparahna overlap but does not guess equal overlap rules', () => {
  const earlier = { date: '2026-12-14', tithiOverlapMs: 90 };
  const later = { date: '2026-12-15', tithiOverlapMs: 80 };
  assert.equal(selectAnnualTithiCandidate([earlier, later]).chosen, earlier);
  const equal = selectAnnualTithiCandidate([{ date: '2026-12-14', tithiOverlapMs: 90 }, { date: '2026-12-15', tithiOverlapMs: 90 }]);
  assert.equal(equal.chosen, null);
  assert.equal(equal.reason, 'equal-aparahna-overlap-requires-next-tithi-rule');
});

test('annual tithi does not guess when two days both cover Kutapa through Aparahna end', () => {
  const rows = [
    { date: '2026-12-14', tithiOverlapMs: 100, coversKutapaToAparahnaEnd: true },
    { date: '2026-12-15', tithiOverlapMs: 100, coversKutapaToAparahnaEnd: true }
  ];
  const result = selectAnnualTithiCandidate(rows);
  assert.equal(result.chosen, null);
  assert.equal(result.reason, 'multiple-full-kutapa-aparahna-days-require-tradition-specific-rule');
});


test('annual display roles distinguish completed, next, and first-annual cases', () => {
  const cases = [
    { death: 2005, current: 2026, years: [2025, 2026], roles: ['last-completed', 'next'] },
    { death: 2023, current: 2026, years: [2025, 2026], roles: ['last-completed', 'next'] },
    { death: 2025, current: 2026, years: [2026], roles: ['first-annual'] },
    { death: 2026, current: 2026, years: [2027], roles: ['first-annual'] }
  ];
  for (const item of cases) {
    const years = getAnnualTithiObservationYears(item.death, item.current);
    assert.deepEqual(years, item.years);
    const roles = years.map(year => year < item.current ? 'last-completed' : year === item.death + 1 ? 'first-annual' : 'next');
    assert.deepEqual(roles, item.roles);
  }
});