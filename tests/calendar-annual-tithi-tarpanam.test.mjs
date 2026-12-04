import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAnnualTithiTarpanam,
  calculateAparahnaWindow,
  calculateKutapaWindow,
  selectAnnualTithiCandidate
} from '../public/horoscope/calendar-annual-tithi-tarpanam.mjs';

test('an old death date resolves only the current-year target, while preserving the death-time tithi', async () => {
  const input = {
    date: '2004-12-15', time: '21:15:00', currentYear: 2026,
    lat: 13.0827, lon: 80.2707, timezone: 'Asia/Kolkata', utcOffsetMinutes: 330
  };
  const result = await calculateAnnualTithiTarpanam(input, {
    calculateSunMoon: async () => ({ sunLongitude: 0, moonLongitude: 48 }),
    solarNoaa: () => '06:00',
    offsetMinutesAt: () => 330
  });
  assert.equal(result.id, 'tithiTarpanam');
  assert.equal(result.details.status, 'not-classified');
  assert.equal(result.details.deathTithiNumber, 5);
  assert.equal(result.details.deathTithiName, 'பஞ்சமி');
  assert.equal(result.details.paksha, 'shukla');
  assert.equal(result.details.currentYear, 2026);
  assert.equal(result.details.targetYear, 2026);
  assert.equal(
    result.details.selectedTs,
    Date.UTC(2004, 11, 15, 21, 15, 0) - 330 * 60000
  );
});

test('a death during the current year is assigned its first annual observance in the following year', async () => {
  const input = {
    date: '2026-12-03', time: '22:05:25', currentYear: 2026,
    lat: 11.23, lon: 78.88, timezone: '', utcOffsetMinutes: 330
  };
  const result = await calculateAnnualTithiTarpanam(input, {
    calculateSunMoon: async () => ({ sunLongitude: 0, moonLongitude: 48 }),
    solarNoaa: () => '06:00'
  });
  assert.equal(result.details.currentYear, 2026);
  assert.equal(result.details.targetYear, 2027);
  assert.equal(result.details.deathTithiNumber, 5);
  assert.equal(result.details.paksha, 'shukla');
});

test('Aparahna is the fourth of five equal parts from local sunrise to sunset', () => {
  // Chennai reference day: sunrise 06:22, sunset 17:44 (local wall clock).
  const sunrise = Date.UTC(2026, 11, 14, 6, 22, 0);
  const sunset = Date.UTC(2026, 11, 14, 17, 44, 0);
  const aparahna = calculateAparahnaWindow(sunrise, sunset);
  assert.ok(aparahna);
  assert.equal(new Date(aparahna.startTs).toISOString().slice(11, 19), '13:11:12');
  assert.equal(new Date(aparahna.endTs).toISOString().slice(11, 19), '15:27:36');
  assert.equal(aparahna.startTs - sunrise, Math.round((sunset - sunrise) * 3 / 5));
  assert.equal(aparahna.endTs - sunrise, Math.round((sunset - sunrise) * 4 / 5));
});

test('Aparahna window rejects missing or reversed daylight boundaries', () => {
  assert.equal(calculateAparahnaWindow(null, 100), null);
  assert.equal(calculateAparahnaWindow(100, 100), null);
  assert.equal(calculateAparahnaWindow(200, 100), null);
});

test('Kutapa is the eighth of fifteen equal daylight muhurtas', () => {
  // Chennai reference day: sunrise 06:22, sunset 17:44 (local wall clock).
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
  const equal = selectAnnualTithiCandidate([{date:'2026-12-14',tithiOverlapMs:90},{date:'2026-12-15',tithiOverlapMs:90}]);
  assert.equal(equal.chosen, null);
  assert.equal(equal.reason, 'equal-aparahna-overlap-requires-next-tithi-rule');
});

test('annual tithi does not guess when two days both cover Kutapa through Aparahna end', () => {
  const rows = [
    {date:'2026-12-14',tithiOverlapMs:100,coversKutapaToAparahnaEnd:true},
    {date:'2026-12-15',tithiOverlapMs:100,coversKutapaToAparahnaEnd:true}
  ];
  const result = selectAnnualTithiCandidate(rows);
  assert.equal(result.chosen, null);
  assert.equal(result.reason, 'multiple-full-kutapa-aparahna-days-require-tradition-specific-rule');
});