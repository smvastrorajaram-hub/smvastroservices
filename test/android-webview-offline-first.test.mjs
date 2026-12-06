import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('SMV HOROSCOPE cached Calendar runtime modules are returned before any network refresh', async () => {
  const worker = await read('public/horoscope/sw.js');
  const start = worker.indexOf('if(isCalendarRuntimeAsset(url)){');
  const end = worker.indexOf('// Local astronomy/WASM and place-index files', start);
  assert.ok(start >= 0 && end > start, 'Calendar runtime request handler must exist');
  const handler = worker.slice(start, end);
  const cacheHit = handler.indexOf('const saved=await cache.match(req)');
  const backgroundRefresh = handler.indexOf('refreshCachedAssetInBackground(event,req,cache,url');
  const networkFetch = handler.indexOf('fetch(req,{cache:\'no-store\'})');
  assert.ok(cacheHit >= 0, 'The runtime handler must look up the previously cached module');
  assert.ok(backgroundRefresh > cacheHit && backgroundRefresh < networkFetch,
    'A cache hit must be returned while refresh runs in the background');
  assert.ok(handler.indexOf('return saved;') > backgroundRefresh,
    'The saved module must be returned without awaiting network refresh');
});

test('SMV CALENDAR cached runtime modules are returned before any network refresh', async () => {
  const worker = await read('public/horoscope/calendar/sw.js');
  const start = worker.indexOf('if(isCalendarRuntimeAsset(u)){');
  const end = worker.indexOf('if(!isStaticPresentationRequest(e.request,u))return;', start);
  assert.ok(start >= 0 && end > start, 'Calendar runtime request handler must exist');
  const handler = worker.slice(start, end);
  const cacheHit = handler.indexOf('const saved=await cache.match(e.request)');
  const backgroundRefresh = handler.indexOf('refreshCachedAssetInBackground(e,e.request,cache,u,CACHE,cacheKey)');
  const networkFetch = handler.indexOf('fetch(e.request,{cache:\'no-store\'})');
  assert.ok(cacheHit >= 0, 'The runtime handler must look up the previously cached module');
  assert.ok(backgroundRefresh > cacheHit && backgroundRefresh < networkFetch,
    'A cache hit must be returned while refresh runs in the background');
  assert.ok(handler.indexOf('return fixed(u.href,saved);') > backgroundRefresh,
    'The saved module must be returned without awaiting network refresh');
});

test('SMV CALENDAR begins deferred offline/WASM prefetch as soon as the page has loaded', async () => {
  const pwa = await read('public/horoscope/calendar/calendar-pwa.mjs');
  const start = pwa.indexOf('function scheduleCalendarOfflinePrefetch(registrationPromise){');
  const end = pwa.indexOf('\n}', start);
  assert.ok(start >= 0 && end > start, 'Calendar offline prefetch scheduler must exist');
  const scheduler = pwa.slice(start, end);
  assert.ok(scheduler.includes('requestIdleCallback(send,{timeout:1000})'),
    'Offline prefetch should start at the first idle opportunity after load');
  assert.ok(!scheduler.includes('15000'),
    'The first offline prefetch must not be delayed by the former 15-second timer');
  assert.ok(scheduler.includes("worker?.postMessage({type:'SMV_CALENDAR_PREFETCH_OFFLINE'})"),
    'The Calendar worker must receive the offline-pack prefetch request');
});

test('Offline-first runtime handling leaves online-only account and payment requests outside static cache routing', async () => {
  const workers = [
    await read('public/horoscope/sw.js'),
    await read('public/horoscope/calendar/sw.js')
  ];
  for (const worker of workers) {
    assert.ok(worker.includes('function isOnlineOnlyRequest(url)'));
    assert.ok(worker.includes("if(!isStaticPresentationRequest(req,url))return;") ||
      worker.includes('if(!isStaticPresentationRequest(e.request,u))return;'));
    assert.match(worker, /'api','auth','wallet','payment','payments','razorpay'/);
  }
});


test('SMV ASTRO and SMV HOROSCOPE request deferred offline place packs after Service Worker readiness', async () => {
  const astroPage = await read('public/index.html');
  const horoscopePage = await read('public/horoscope/index.html');
  const astroWorker = await read('public/sw.js');
  const horoscopeWorker = await read('public/horoscope/sw.js');
  assert.ok(astroPage.includes("worker.postMessage({type:'SMV_ASTRO_PREFETCH_OFFLINE_PLACES'})"));
  assert.ok(horoscopePage.includes("worker.postMessage({type:'SMV_HOROSCOPE_PREFETCH_OFFLINE_PLACES'})"));
  assert.ok(astroWorker.includes("event.data?.type!=='SMV_ASTRO_PREFETCH_OFFLINE_PLACES'"));
  assert.ok(horoscopeWorker.includes("event.data?.type!=='SMV_HOROSCOPE_PREFETCH_OFFLINE_PLACES'"));
  assert.ok(astroWorker.includes("event.waitUntil((async()=>prefetchIndiaPlaceShards("),
    'ASTRO deferred prefetch event must be valid async JavaScript');
  assert.ok(horoscopeWorker.includes("event.waitUntil((async()=>prefetchIndiaPlaceShards("),
    'HOROSCOPE deferred prefetch event must be valid async JavaScript');
});
