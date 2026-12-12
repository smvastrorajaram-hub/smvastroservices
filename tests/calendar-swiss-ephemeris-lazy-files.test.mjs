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

test('Calendar release-keys Swiss runtime code in both nested and parent app service workers', async () => {
  const fs = await import('node:fs/promises');
  const calendarSw = await fs.readFile(new URL('../public/horoscope/calendar/sw.js', import.meta.url), 'utf8');
  const parentSw = await fs.readFile(new URL('../public/horoscope/sw.js', import.meta.url), 'utf8');
  const pwa = await fs.readFile(new URL('../public/horoscope/calendar/calendar-pwa.mjs', import.meta.url), 'utf8');

  // The Calendar-scoped worker must not reuse an unversioned shared Swiss module.
  assert.ok(calendarSw.includes('function calendarSwissRuntimeCacheRequest(url)'));
  assert.ok(calendarSw.includes("const target=await caches.open(placeAsset?LOCATION_CACHE:OFFLINE_CACHE);"),
    'the nested Calendar worker preserves the existing shared offline-cache boundary');
  assert.ok(calendarSw.includes('const hit=versionedSwissCode?await target.match(swissRuntimeKey):'),
    'the nested worker requires its versioned Swiss code entry');

  // The parent Horoscope scope can control Calendar before its nested worker
  // activates. It must apply the same release guard, not return the old entry.
  assert.ok(parentSw.includes("const CALENDAR_RUNTIME_REVISION='smv-calendar-swiss-runtime-20261212-v2';"));
  assert.ok(parentSw.includes('function calendarRuntimeCacheRequest(url)'));
  assert.ok(parentSw.includes("'./calendar/index.html'") &&
    parentSw.includes("'./calendar/calendar-pwa.mjs'"),
    'the parent worker installs the Calendar HTML and its PWA bootstrap as versioned runtime assets');
  assert.ok(parentSw.includes('const versionedCalendarRuntime=isCalendarRuntimeAsset(assetUrl);'),
    'the parent install cache stores Calendar modules with the revision key');
  assert.ok(parentSw.includes('const saved=await cache.match(cacheKey);'),
    'the parent fetch handler requires the revision key and never falls back to an unversioned Calendar entry');
  assert.ok(parentSw.includes('refreshCachedAssetInBackground(event,req,cache,url,offlineAsset?OFFLINE_CACHE:SHELL_CACHE,cacheKey);'),
    'background refreshes preserve the same revision key');
  assert.ok(pwa.includes("navigator.serviceWorker.register('../sw.js',{scope:'../',updateViaCache:'none'})"),
    'opening Calendar also triggers an update check for its parent Horoscope worker');
  assert.ok(pwa.includes("const reloadKey='smv-calendar-controller-reload-v221';")&&
    pwa.includes("const parentHoroscopeWorker=url.includes('/horoscope/sw.js');"),
    'Calendar reloads once when the updated parent worker takes control so already-imported stale modules are discarded');

  for (const file of [
    'wasm-provider.mjs',
    'swiss_vedic.browser.mjs',
    'swiss-solar-events.browser.mjs',
    'node-rasi-dignity.mjs',
    'transit_panchang.browser.mjs',
    'vendor/smv-swisseph-local.mjs',
    'vendor/wasm/swisseph.mjs',
    'vendor/wasm/swisseph.js'
  ]) {
    assert.ok(calendarSw.includes('../offline/'+file), file+' is release-keyed by Calendar worker');
    assert.ok(parentSw.includes('./offline/'+file), file+' is release-keyed by parent Horoscope worker');
  }
});
