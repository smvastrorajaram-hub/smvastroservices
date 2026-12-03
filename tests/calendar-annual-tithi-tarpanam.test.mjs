import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAnnualTithiTarpanam } from '../public/horoscope/calendar-annual-tithi-tarpanam.mjs';

test('annual tithi result uses the selected local death date and time and refuses unresolved lunar months', async () => {
  const input = {
    date: '2026-12-03', time: '22:05:25',
    lat: 11.23, lon: 78.88, timezone: '', utcOffsetMinutes: 330
  };
  const result = await calculateAnnualTithiTarpanam(input, {
    calculateSunMoon: async () => ({ sunLongitude: 0, moonLongitude: 48 }),
    solarNoaa: () => '06:00'
  });
  assert.equal(result.id, 'tithiTarpanam');
  assert.equal(result.details.status, 'not-classified');
  assert.equal(result.details.tithiNumber, 5);
  assert.equal(result.details.deathTithiName, 'பஞ்சமி');
  assert.equal(result.details.paksha, 'shukla');
  assert.equal(result.details.selectedTs, Date.UTC(2026, 11, 3, 22, 5, 25) - 330 * 60000);
});
