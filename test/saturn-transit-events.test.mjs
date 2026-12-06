import test from 'node:test';
import assert from 'node:assert/strict';
import { C } from '../public/horoscope/offline/wasm-provider.mjs';
import { calculateSaturnTransitEvents } from '../public/horoscope/offline/saturn-transit-events.browser.mjs';
import { localizeTransitEventLabel, sortTransitEvents } from '../public/horoscope/offline/transit-event-display.browser.mjs';

const DAY = 86_400_000;

test('Saturn event calculator uses shared SWIEPH/Lahiri provider and BPHS 92.2 15-degree Asta orb', async () => {
  globalThis.__SMV_CREATE_SWEPH_WASM__ = async () => ({
    setSiderealLahiri() {},
    siderealSpeedFlags() { return 0; },
    ayanamsa() { return 0; },
    houses() { return {}; },
    housesTropical() { return {}; },
    utcToJd(y, m, d, h, min, s) {
      return { et: Date.UTC(y, m - 1, d, h, min, s) / 86400000 + 2440587.5 };
    },
    async ensureEphemerisFilesForDate() {},
    calc(jd, body) {
      return {
        longitude: body === C.SATURN ? 210 : 180,
        speed: body === C.SATURN ? 0.02 : 0,
        retFlag: 2
      };
    }
  });
  const start = Date.UTC(2026, 0, 1);
  const result = await calculateSaturnTransitEvents({ startTimestamp: start, endTimestamp: start + DAY });
  assert.equal(result.available, true);
  assert.equal(result.engine, 'Swiss Ephemeris SWIEPH · Lahiri');
  assert.equal(result.astaOrbDegrees, 15);
  assert.ok(Math.abs(result.aticharaThresholdDegreesPerDay - 360 / (29.4571 * 365.2422)) < 1e-12);
  assert.deepEqual(result.events, []);
  assert.ok(result.current.timestamp >= start && result.current.timestamp <= start + DAY);
});

test('Saturn event calculator rejects invalid and out-of-range windows', async () => {
  await assert.rejects(
    calculateSaturnTransitEvents({ startTimestamp: 10, endTimestamp: 10 }),
    /கால எல்லை/
  );
  await assert.rejects(
    calculateSaturnTransitEvents({ startTimestamp: Date.UTC(599, 0, 1), endTimestamp: Date.UTC(599, 0, 2) }),
    /600–2999/
  );
});

test('Saturn events appear before Jupiter events, use Tamil labels, and stay in the current special Saturn row', async () => {
  const { readFile } = await import('node:fs/promises');
  const ui = await readFile(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
  const sw = await readFile(new URL('../public/horoscope/sw.js', import.meta.url), 'utf8');
  assert.match(ui, /if\(currentPeriod&&Number\.isFinite\(Number\(currentPeriod\.startTimestamp\)\)/);
  assert.match(ui, /saturn-transit-events\.browser\.mjs\?v=20261206-shani-events-v1/);
  assert.ok(ui.includes("currentHtml=currentHtml.replace('</article>',saturnEventDetails+jupiterEventDetails+'</article>')"));
  assert.ok(ui.indexOf("'சனி கோச்சார நிகழ்வு நிலைகள்'") < ui.indexOf("'குரு கோச்சாரச் சிறப்பு நிலைகள்'"));
  assert.match(ui,/transit-event-display\.browser\.mjs\?v=20261206-transit-display-v1/);
  assert.ok(ui.includes('localizeTransitEventLabel(item.type,language)'));
  assert.ok(ui.includes('class="smv-transit-event-item '));
  assert.match(sw, /saturn-transit-events\.browser\.mjs\?v=20261206-shani-events-v1/);
  assert.match(sw, /v356-shani-jupiter-events-20261206/);
  assert.doesNotMatch(sw, /localStorage\.clear\(|sessionStorage\.clear\(|caches\.delete\([^)]*smv-shared-india-places/);
});

test('transit event labels are fully localized and events are displayed chronologically', () => {
  assert.equal(localizeTransitEventLabel('அதிவக்கிரம் · அதிகபட்ச பின்னோக்கிய வேகம்', 'en'), 'Ativakra · Maximum Retrograde Speed');
  assert.equal(localizeTransitEventLabel('அஸ்தமனம் தொடக்கம்', 'en'), 'Combustion Start');
  assert.equal(localizeTransitEventLabel('அஸ்தமனம் முடிவு', 'en'), 'Combustion End');
  assert.equal(localizeTransitEventLabel('வக்கிர ஸ்தம்பனம் · வக்கிரத் தொடக்கம்', 'en'), 'Vakra-stambhana · Retrograde Start');
  assert.equal(localizeTransitEventLabel('அதிசாரத் தொடக்கம்', 'en'), 'Atichara Start');
  assert.equal(localizeTransitEventLabel('அதிசார End', 'en'), 'Atichara End');
  assert.equal(localizeTransitEventLabel('அதிRetrograde', 'en'), 'Ativakra');
  assert.equal(localizeTransitEventLabel('Combustion Start', 'ta'), 'அஸ்தமனம் தொடக்கம்');
  assert.equal(localizeTransitEventLabel('Combustion Start', 'ta'), 'அஸ்தமனம் தொடக்கம்');
  assert.equal(localizeTransitEventLabel('Ativakra · Maximum Retrograde Speed', 'ta'), 'அதிவக்கிரம் · அதிகபட்ச பின்னோக்கிய வேகம்');
  const events = [
    { type: 'later', timestamp: 300 },
    { type: 'first', timestamp: 100 },
    { type: 'same-time-second', timestamp: 100 },
    { type: 'middle', timestamp: 200 }
  ];
  assert.deepEqual(sortTransitEvents(events).map(event => event.type), [
    'first', 'same-time-second', 'middle', 'later'
  ]);
  assert.deepEqual(events.map(event => event.type), [
    'later', 'first', 'same-time-second', 'middle'
  ]);
});
