import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateGrahaPeriodYear,
  CALENDAR_GRAHA_PERIODS_SUPPORTED_YEARS,
  CALENDAR_GRAHA_PERIODS_PLANETS
} from '../public/horoscope/calendar-graha-periods-engine.mjs';

const istTimestamp = (date, time) => Date.parse(date + 'T' + time + 'Z');
function mockPositions(input) {
  const instant = istTimestamp(input.date, input.time);
  const marsRetrograde = instant >= istTimestamp('0600-01-10', '12:00:00')
    && instant < istTimestamp('0600-01-20', '12:00:00');
  const jupiterCombust = instant >= istTimestamp('0600-03-02', '06:00:00')
    && instant < istTimestamp('0600-03-06', '18:00:00');
  return {
    planets: CALENDAR_GRAHA_PERIODS_PLANETS.map(graha => ({
      name: graha.tamil,
      longitude: 20,
      speed: graha.key === 'Mars' && marsRetrograde ? -0.1 : 0.1,
      strength: {
        retrograde: graha.key === 'Mars' && marsRetrograde,
        combustion: graha.key === 'Jupiter' && jupiterCombust
      }
    }))
  };
}

test('Calendar dynamic Graha periods support the complete 600–2999 civil-year range', () => {
  assert.deepEqual(CALENDAR_GRAHA_PERIODS_SUPPORTED_YEARS, {min: 600, max: 2999});
  assert.equal(calculateGrahaPeriodYear({date:'0600-01-01',lat:11.23,lon:78.88}, mockPositions).year, 600);
  assert.equal(calculateGrahaPeriodYear({date:'2999-12-31',lat:11.23,lon:78.88}, input => ({
    planets: CALENDAR_GRAHA_PERIODS_PLANETS.map(graha => ({
      name: graha.tamil, longitude: 10, speed: 0.1,
      strength: {retrograde:false,combustion:false}
    }))
  })).year, 2999);
  assert.throws(() => calculateGrahaPeriodYear({date:'0599-12-31',lat:0,lon:0}, mockPositions), /600–2999/);
  assert.throws(() => calculateGrahaPeriodYear({date:'3000-01-01',lat:0,lon:0}, mockPositions), /600–2999/);
});

test('dynamic Graha periods detect and refine retrograde and combustion start/end boundaries', () => {
  const progress = [];
  const result = calculateGrahaPeriodYear(
    {date:'0600-06-01',lat:11.23,lon:78.88},
    mockPositions,
    value => progress.push(value)
  );
  const mars = result.planets.find(planet => planet.key === 'Mars');
  const jupiter = result.planets.find(planet => planet.key === 'Jupiter');
  assert.equal(mars.retrograde.length, 1);
  assert.equal(mars.retrograde[0].start, '0600-01-10 12:00:00');
  assert.equal(mars.retrograde[0].end, '0600-01-20 12:00:00');
  assert.equal(jupiter.combustion.length, 1);
  assert.equal(jupiter.combustion[0].start, '0600-03-02 06:00:00');
  assert.equal(jupiter.combustion[0].end, '0600-03-06 18:00:00');
  assert.equal(result.source, 'Swiss Ephemeris · Sidereal Lahiri');
  assert.deepEqual(progress.at(-1), {completed:progress.at(-1).total,total:progress.at(-1).total});
});
