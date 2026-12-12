import test from 'node:test';
import assert from 'node:assert/strict';
import { swissEphemerisFilesForDate } from '../public/horoscope/offline/vendor/smv-swisseph-local.mjs';

test('Swiss Ephemeris selects only the pair covering the requested 600-year period', () => {
  for (const [date, suffix] of [
    ['0600-01-01','06'], ['1199-12-31','06'],
    ['1200-01-01','12'], ['1799-12-31','12'],
    ['1800-01-01','18'], ['2399-12-31','18'],
    ['2400-01-01','24'], ['2999-12-31','24']
  ]) {
    assert.deepEqual(swissEphemerisFilesForDate(date), [
      'sepl_'+suffix+'.se1',
      'semo_'+suffix+'.se1'
    ], date+' must select the matching Swiss Ephemeris pair');
  }
});

test('Swiss Ephemeris refuses dates outside the Calendar supported range', () => {
  assert.throws(() => swissEphemerisFilesForDate('0599-12-31'), RangeError);
  assert.throws(() => swissEphemerisFilesForDate('3000-01-01'), RangeError);
  assert.throws(() => swissEphemerisFilesForDate('1800-02-30'), RangeError);
  assert.throws(() => swissEphemerisFilesForDate('not-a-date'), RangeError);
});

test('Calendar does not block on a stale loaded-file status snapshot and still forbids alternate ephemeris results', async () => {
  const [swissVedic, localProvider] = await Promise.all([
    (await import('node:fs/promises')).readFile(new URL('../public/horoscope/offline/swiss_vedic.browser.mjs', import.meta.url), 'utf8'),
    (await import('node:fs/promises')).readFile(new URL('../public/horoscope/offline/vendor/smv-swisseph-local.mjs', import.meta.url), 'utf8')
  ]);
  assert.ok(swissVedic.includes("return required.length===2&&typeof swe?.calc==='function';"),
    'the cached loadedEphemerisFiles status must not veto the real Swiss calculation');
  assert.ok(!swissVedic.includes('swe?.loadedEphemerisFiles?.includes(name)'),
    'the stale loaded-file status is not used as a hard calculation gate');
  assert.ok(localProvider.includes("alternate ephemeris fallback is forbidden"),
    'the provider must still reject Moshier or any non-SWIEPH result');
});

test('Calendar release-keys Swiss runtime code inside the shared offline cache', async () => {
  const fs = await import('node:fs/promises');
  const sw = await fs.readFile(new URL('../public/horoscope/calendar/sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes('function isCalendarSwissRuntimeCode(url)'),
    'the Calendar service worker explicitly identifies Swiss runtime JavaScript');
  assert.ok(sw.includes('function calendarSwissRuntimeCacheRequest(url)'),
    'Swiss runtime modules receive a Calendar-release-specific key');
  assert.ok(sw.includes("const target=isIndiaPlaceCachePath(path)?await caches.open(LOCATION_CACHE):(path.includes('/offline/')?await caches.open(OFFLINE_CACHE):c);"),
    'Swiss JavaScript remains in the existing shared offline cache');
  assert.ok(sw.includes('versionedSwissCode?calendarSwissRuntimeCacheRequest(url):new Request(url'),
    'the install prefetch stores Swiss JavaScript under its current release key');
  assert.ok(sw.includes('const target=await caches.open(placeAsset?LOCATION_CACHE:OFFLINE_CACHE);'),
    'the existing shared offline-cache boundary is preserved');
  assert.ok(sw.includes('const hit=versionedSwissCode?await target.match(swissRuntimeKey):'),
    'Calendar never reuses an unversioned stale Swiss module from an earlier release');
  for (const file of [
    'wasm-provider.mjs',
    'swiss_vedic.browser.mjs',
    'swiss-solar-events.browser.mjs',
    'node-rasi-dignity.mjs',
    'transit_panchang.browser.mjs',
    'vendor/smv-swisseph-local.mjs',
    'vendor/wasm/swisseph.mjs',
    'vendor/wasm/swisseph.js'
  ]) assert.ok(sw.includes('../offline/'+file), file+' is release-keyed for Calendar');
});
