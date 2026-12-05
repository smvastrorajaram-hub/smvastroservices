import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('Calendar first render is not held by offline binary, image, ads, or Firestore refresh work', async () => {
  const [worker, page, pwa, renderer, forecast] = await Promise.all([
    read('../public/horoscope/calendar/sw.js'),
    read('../public/horoscope/calendar/index.html'),
    read('../public/horoscope/calendar/calendar-pwa.mjs'),
    read('../public/horoscope/calendar-renderer.css'),
    read('../public/horoscope/calendar/calendar-rasi-palan.mjs')
  ]);

  assert.match(worker, /addEventListener\('install',e=>e\.waitUntil\(cacheCore\(6,\{skipDeferred:true\}\)\.then\(\(\)=>self\.skipWaiting\(\)\)\)\)/);
  assert.match(worker, /const DEFERRED_ASSETS = new Set\(\[/);
  for (const file of [
    'sepl_06.se1', 'semo_06.se1', 'sepl_12.se1', 'semo_12.se1',
    'sepl_18.se1', 'semo_18.se1', 'sepl_24.se1', 'semo_24.se1',
    'swisseph.wasm', 'swisseph.data'
  ]) assert.ok(worker.includes(file), file + ' remains in the deferred offline pack');
  assert.match(worker, /type!=='SMV_CALENDAR_PREFETCH_OFFLINE'/);
  assert.match(worker, /await prefetchIndiaPlaceShards\(/);

  assert.match(page, /setTimeout\(\(\)=>\{/);\n  assert.match(page, /requestIdleCallback\(load,\{timeout:5000\}\)/);
  assert.match(page, /data-src="\.\.\/assets\/pwa-calendar-192\.svg"/);
  assert.match(page, /data-src="\.\.\/assets\/android-app-icon-calendar-source\.png/);
  assert.match(page, /calendar-renderer\.css\?v=20261205-calendar-renderer-css-v2/);
  assert.doesNotMatch(page, /smvCalendarApkCardStyles|stylePromise/);

  assert.match(pwa, /scheduleCalendarOfflinePrefetch\(swReady\)/);
  assert.match(pwa, /type:'SMV_CALENDAR_PREFETCH_OFFLINE'/);
  assert.match(pwa, /ensureCalendarInstallIcon\(\)/);

  assert.match(renderer, /\.smv-android-apk-icon-wrap\{flex:0 0 72px;width:72px;height:72px/);
  assert.match(renderer, /\.smv-android-apk-icon-wrap,\.smv-android-apk-icon-wrap img\{width:64px;height:64px\}/);

  const bundledFetch = forecast.indexOf("fetch(url, { cache: 'no-store' })");
  const onlineImport = forecast.indexOf("import('https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js')");
  assert.ok(bundledFetch >= 0 && onlineImport > bundledFetch, 'bundled JSON loads before the optional Firestore refresh');
  assert.match(forecast, /schedulePublishedManualRefresh\(\)/);
  assert.match(forecast, /setTimeout\(\(\) => \{/);\n  assert.match(forecast, /requestIdleCallback\(refresh, \{ timeout: 3000 \}\)/);
});
