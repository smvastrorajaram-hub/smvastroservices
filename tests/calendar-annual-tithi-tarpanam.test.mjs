import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAnnualTithiTarpanam } from '../public/horoscope/calendar-annual-tithi-tarpanam.mjs';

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