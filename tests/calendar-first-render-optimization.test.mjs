import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('Calendar first render is not held by offline binary, image, ads, or Firestore refresh work', async () => {
  const [worker, calendarWorker, page, pwa, renderer, forecast, ephemerisFactory, swissVedic] = await Promise.all([
    read('../public/horoscope/calendar/sw.js'),
    read('../public/horoscope/calendar-worker.mjs'),
    read('../public/horoscope/calendar/index.html'),
    read('../public/horoscope/calendar/calendar-pwa.mjs'),
    read('../public/horoscope/calendar-renderer.css'),
    read('../public/horoscope/calendar/calendar-rasi-palan.mjs'),
    read('../public/horoscope/offline/vendor/smv-swisseph-local.mjs'),
    read('../public/horoscope/offline/swiss_vedic.browser.mjs')
  ]);

  assert.match(worker, /addEventListener\('install',e=>e\.waitUntil\(cacheCore\(6,\{skipDeferred:true\}\)\.then\(\(\)=>self\.skipWaiting\(\)\)\)\)/);
  assert.match(worker, /const DEFERRED_ASSETS = new Set\(\[/);
  for (const file of [
    'sepl_00.se1', 'semo_00.se1', 'sepl_06.se1', 'semo_06.se1',
    'sepl_12.se1', 'semo_12.se1', 'sepl_18.se1', 'semo_18.se1',
    'sepl_24.se1', 'semo_24.se1', 'sepl_30.se1', 'semo_30.se1',
    'swisseph.wasm', 'swisseph.data'
  ]) assert.ok(worker.includes(file), file + ' remains in the deferred offline pack');
  assert.match(worker, /type!=='SMV_CALENDAR_PREFETCH_OFFLINE'/);
  assert.match(worker, /await prefetchIndiaPlaceShards\(/);
  assert.ok(calendarWorker.includes('getSwe({date:input.date})'), 'Moon rise/set calculations load the requested ephemeris period');
  assert.doesNotMatch(calendarWorker, /getSwe\(\s*\)/, 'Calendar worker never initializes the full ephemeris pack without a date');

  assert.match(page, /setTimeout\(\(\)=>\{/);
  assert.match(page, /requestIdleCallback\(load,\{timeout:5000\}\)/);
  assert.match(page, /data-src="\.\.\/assets\/pwa-calendar-192\.svg"/);
  assert.match(page, /data-src="\.\.\/assets\/android-app-icon-calendar-source\.png/);
  assert.match(page, /fonts\/noto-sans-tamil\.woff2/, 'Tamil font is preloaded before the renderer stylesheet');
  assert.match(page, /rootMargin:'0px'/, 'APK icon is fetched only when its section enters the viewport');
  assert.match(pwa, /smv-lh-production/, 'Local Lighthouse can mirror the production host install-banner policy');
  assert.match(page, /calendar-renderer\.css\?v=20261205-calendar-renderer-css-v2/);
  assert.doesNotMatch(page, /smvCalendarApkCardStyles|stylePromise/);

  assert.match(pwa, /scheduleCalendarOfflinePrefetch\(swReady\)/);
  assert.match(pwa, /type:'SMV_CALENDAR_PREFETCH_OFFLINE'/);
  assert.match(pwa, /ensureCalendarInstallIcon\(\)/);

  assert.match(renderer, /\.smv-android-apk-icon-wrap\{flex:0 0 72px;width:72px;height:72px/);
  assert.match(renderer, /\.smv-android-apk-icon-wrap,\.smv-android-apk-icon-wrap img\{width:64px;height:64px\}/);

  assert.doesNotMatch(forecast, /getSwe\\(\\)/, 'Calendar Rasi Palan does not load all ephemeris files through a date-less helper');
  assert.doesNotMatch(forecast, /getSwe\(\s*\)/, 'Calendar Rasi Palan does not initialize the complete ephemeris pack without a date');
  const bundledStart = forecast.indexOf('async function loadPublishedManual()');
  const bundledEnd = forecast.indexOf('const languageObserver', bundledStart);
  const bundledLoader = forecast.slice(bundledStart, bundledEnd);
  const onlineStart = forecast.indexOf('async function refreshPublishedManualOnline()');
  const onlineEnd = forecast.indexOf('function schedulePublishedManualRefresh()', onlineStart);
  const onlineRefresh = forecast.slice(onlineStart, onlineEnd);
  assert.ok(bundledStart >= 0 && bundledEnd > bundledStart, 'bundled manual loader is present');
  assert.ok(bundledLoader.indexOf("fetch(url, { cache: 'no-store' })") < bundledLoader.indexOf('acceptPublishedManual(await response.json())'));
  assert.ok(bundledLoader.indexOf('acceptPublishedManual(await response.json())') < bundledLoader.indexOf('schedulePublishedManualRefresh()'),
    'bundled JSON is applied before the optional refresh is scheduled');
  assert.doesNotMatch(bundledLoader, /firebase-firestore\.js/, 'Firestore is not imported by the initial bundled loader');
  assert.match(onlineRefresh, /if \(!navigator\.onLine\) return;/);
  assert.match(onlineRefresh, /firebase-firestore\.js/, 'Firestore import is isolated to the optional refresh function');
  assert.match(forecast, /schedulePublishedManualRefresh\(\)/);
  assert.match(forecast, /requestIdleCallback\(refresh, \{ timeout: 3000 \}\)/);
  assert.match(forecast, /},\s*15000\);/);
  assert.match(pwa, /requestIdleCallback\(send,\{timeout:1000\}\)/, 'offline full-pack prefetch starts at the first idle opportunity without blocking initial render');
  assert.doesNotMatch(pwa, /},15000\);/, 'offline full-pack prefetch is no longer delayed by 15 seconds');
  assert.match(page, /},15000\);/, 'AdSense is kept outside initial render');
  assert.match(ephemerisFactory, /export function swissEphemerisFilesForDate/);
  assert.match(ephemerisFactory, /ensureEphemerisFilesForDate/);
  assert.match(ephemerisFactory, /options\?\.initialDate/);
  assert.match(swissVedic, /function requiredSwissEpheFiles\(date\)/);
  assert.match(swissVedic, /hasSwissEpheFiles\(ephePath,ds\)/);
});
