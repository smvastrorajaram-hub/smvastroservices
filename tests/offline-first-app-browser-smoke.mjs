// Browser-level offline smoke for the three production app scopes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const origin = process.env.SMV_OFFLINE_PREVIEW_ORIGIN || 'http://127.0.0.1:4173';
const workerSources = [
  readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'),
  readFileSync(new URL('../public/horoscope/sw.js', import.meta.url), 'utf8'),
  readFileSync(new URL('../public/horoscope/calendar/sw.js', import.meta.url), 'utf8')
];
const releases = workerSources.map(source => /const SMV_CACHE_RELEASE\s*=\s*IS_PAGES_DEV_HOST\s*\?\s*'([^']+)'\s*:\s*'([^']+)'/.exec(source));
assert.ok(releases.every(Boolean), 'All three app workers must declare generated host cache release IDs.');
assert.equal(new Set(releases.map(match => match[1])).size, 1, 'All three Pages.dev cache releases must be synchronized.');
assert.equal(new Set(releases.map(match => match[2])).size, 1, 'All three production cache releases must be synchronized.');
const release = releases[0][1];
const apps = [
  {
    name: 'SMV ASTRO',
    url: origin + '/',
    cacheName: 'smv-astro-shell-' + release,
    placeCacheName: 'smv-shared-india-places',
    requiredAssets: ['/smvastro.mjs','/assets/pwa-astro-192.svg','/assets/pwa-astro-512.png','/assets/pwa-astro-maskable-192.svg','/assets/pwa-astro-maskable.svg','/assets/smv-home-logo.webp','/assets/favicon-astro.png','/assets/favicon-astro.ico','/assets/android-app-icon-astro-source.png'],
    probeAsset: '/smvastro.mjs',
    locationMode: 'question'
  },
  {
    name: 'SMV HOROSCOPE',
    url: origin + '/horoscope/',
    cacheName: 'smv-horoscope-shell-' + release,
    placeCacheName: 'smv-shared-india-places',
    offlineCacheName: 'smv-horoscope-offline',
    requiredAssets: ['/horoscope/marriage-matching.js','/horoscope/assets/pwa-horoscope-192.svg','/horoscope/assets/pwa-horoscope-512.png','/horoscope/assets/pwa-horoscope-maskable-192.svg','/horoscope/assets/pwa-horoscope-maskable.svg','/horoscope/assets/smv-horoscope-website.webp','/horoscope/assets/smv-horoscope-header-logo.png','/horoscope/assets/favicon-horoscope.png','/horoscope/assets/favicon-horoscope.ico','/horoscope/assets/android-app-icon-horoscope-source.png','/horoscope/android-apk-download.mjs','/horoscope/android-apk-icons.css'],
    offlineAssets: [
      '/horoscope/offline/offline-engine.mjs',
      '/horoscope/offline/vendor/wasm/swisseph.wasm',
    ],
    probeAsset: '/horoscope/offline/offline-engine.mjs',
    locationMode: 'shared'
  },
  {
    name: 'SMV CALENDAR',
    url: origin + '/horoscope/calendar/',
    cacheName: 'smv-calendar-forecast-assets-' + release,
    placeCacheName: 'smv-shared-india-places',
    offlineCacheName: 'smv-horoscope-offline',
    offlineAssets: [
      '/horoscope/offline/wasm-provider.mjs',
      '/horoscope/offline/swiss_vedic.browser.mjs',
      '/horoscope/offline/transit_panchang.browser.mjs',
      '/horoscope/offline/rasi-mana.browser.mjs',
      '/horoscope/offline/bv-raman-shadbala.browser.mjs',
      '/horoscope/offline/uttara-kalamrita-six-bala.browser.mjs',
      '/horoscope/offline/bphs-shadbala-rectification.browser.mjs',
      '/horoscope/offline/bphs-sputa-drishti.browser.mjs',
      '/horoscope/offline/cg-rajan-jathaka-kanitham-shadbala.browser.mjs',
      '/horoscope/offline/bphs-swiss-solar-cheshta.browser.mjs',
      '/horoscope/offline/saura-classical-mean-motion.browser.mjs',
      '/horoscope/offline/bv-raman-ishta-kashta.browser.mjs',
      '/horoscope/offline/uttara-kalamrita-shadbala.browser.mjs',
      '/horoscope/offline/vendor/smv-swisseph-local.mjs',
      '/horoscope/offline/vendor/wasm/swisseph.mjs',
      '/horoscope/offline/vendor/wasm/swisseph.js',
      '/horoscope/offline/vendor/wasm/swisseph.wasm',
      '/horoscope/offline/vendor/wasm/swisseph.data',
    ],
    placeAssets: [
      '/horoscope/offline/places/timezone.mjs',
      '/horoscope/offline/places/tz-boundary-lookup.mjs'
    ],
    requiredAssets: [
      '/horoscope/calendar/calendar-rasi-palan.mjs',
      '/horoscope/calendar/calendar-rasi-palan.css',
      '/horoscope/calendar/rasi-palan-periods.mjs',
      '/horoscope/assets/pwa-calendar-192.svg',
      '/horoscope/assets/pwa-calendar-512.png',
      '/horoscope/assets/pwa-calendar-maskable-192.svg',
      '/horoscope/assets/pwa-calendar-maskable.svg',
      '/horoscope/assets/favicon-calendar.png',
      '/horoscope/assets/smv-calendar-website.webp',
      '/horoscope/assets/favicon-calendar.ico','/horoscope/assets/android-app-icon-calendar-source.png','/horoscope/android-apk-download.mjs','/horoscope/android-apk-icons.css'
    ],
    probeAsset: '/horoscope/calendar/calendar-rasi-palan.mjs',
    locationMode: 'shared'
  }
];

const launchBrowser = async () => puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
  // Reuse one persistent origin profile across the three scoped app workers.
  // This models the Pages origin where all three apps can share the verified
  // India place pack instead of downloading the same 60 MB dataset three times.
  userDataDir: process.env.SMV_OFFLINE_BROWSER_PROFILE || '/tmp/smv-offline-shared-browser-profile',
  // Long install waits are polled by Node; each Runtime.evaluate is short.
  protocolTimeout: 120000
});

async function evaluateAfterNavigation(page, fn, ...args) {
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      return await page.evaluate(fn, ...args);
    } catch (error) {
      const message = String(error?.message || error);
      if (!/Execution context was destroyed|Cannot find context with specified id/i.test(message) || attempt === 7) throw error;
      // A scoped Service Worker may issue its one-time clients.claim() reload
      // immediately after the offline navigation. Wait for the replacement
      // document and retry the short snapshot instead of treating that expected
      // navigation as an offline-cache failure.
      await page.waitForFunction(() => document.readyState === 'complete', { timeout: 15000 }).catch(() => {});
      await new Promise(resolve => setTimeout(resolve, 300));
    }
  }
  throw new Error('Page did not stabilize after Service Worker navigation.');
}

const results = [];
const sharedOrigin = new URL(apps[0].url).origin;
assert.ok(apps.every(app => new URL(app.url).origin === sharedOrigin),
  'All three apps must use one exact browser origin for the shared offline place cache.');
assert.ok(apps.every(app => app.placeCacheName === 'smv-shared-india-places'),
  'All three app scopes must use the same India location Cache Storage name.');
process.stdout.write('INFO: All three app paths share one origin and the smv-shared-india-places cache: ' + sharedOrigin + '\\n');

const browser = await launchBrowser();
try {
for (const app of apps) {
  process.stdout.write('START: ' + app.name + ' online cache install\\n');
  const page = await browser.newPage();
  try {
    page.setDefaultNavigationTimeout(120000);
    page.setDefaultTimeout(120000);

    await page.goto(app.url, { waitUntil: 'domcontentloaded', timeout: 90000 });
    // Do not hold a single CDP Runtime.callFunctionOn open while the worker
    // downloads/verifies the 557,995-record India place pack. Poll short snapshots.
    const expectedScope = new URL('./', app.url).href;
    const expectedScriptURL = new URL('sw.js', expectedScope).href;
    const activationDeadline = Date.now() + 12 * 60 * 1000;
    let activationState = null;
    let lastActivationLog = 0;
    while (Date.now() < activationDeadline) {
      try {
        activationState = await page.evaluate(async () => {
          const registration = await navigator.serviceWorker?.getRegistration();
          const controller = navigator.serviceWorker?.controller;
          return {
            scope: registration?.scope || '',
            scriptURL: registration?.active?.scriptURL || '',
            activeState: registration?.active?.state || '',
            installingState: registration?.installing?.state || '',
            waitingState: registration?.waiting?.state || '',
            controllerState: controller?.state || '',
            controllerScriptURL: controller?.scriptURL || ''
          };
        });
      } catch (error) {
        // The Calendar app intentionally reloads once when its own Service Worker
        // claims the first-load page. That navigation can destroy a short CDP
        // evaluation; retry the snapshot after the navigation instead of failing
        // the offline smoke because of the expected controllerchange reload.
        const message = String(error?.message || error);
        if (!/Execution context was destroyed|Cannot find context with specified id/i.test(message)) throw error;
        await new Promise(resolve => setTimeout(resolve, 250));
        continue;
      }
      // A broader-scope worker (for example, SMV ASTRO's root worker) can
      // control this page while the app-specific worker is still installing.
      // Do not inspect that app's cache until its exact scoped worker claims it.
      if (activationState.scope === expectedScope &&
          activationState.scriptURL === expectedScriptURL &&
          activationState.activeState === 'activated' &&
          activationState.controllerState === 'activated' &&
          activationState.controllerScriptURL === expectedScriptURL) break;
      if (Date.now() - lastActivationLog >= 20000) {
        process.stdout.write('WAIT: ' + app.name + ' expected worker ' + expectedScriptURL +
          ' install state ' + JSON.stringify(activationState) + '\\n');
        lastActivationLog = Date.now();
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    assert.equal(activationState?.scope, expectedScope,
      app.name + ' must register its own Service Worker scope: ' + JSON.stringify(activationState));
    assert.equal(activationState?.scriptURL, expectedScriptURL,
      app.name + ' must activate its own Service Worker script: ' + JSON.stringify(activationState));
    assert.equal(activationState?.activeState, 'activated',
      app.name + ' own Service Worker must be activated: ' + JSON.stringify(activationState));
    assert.equal(activationState?.controllerScriptURL, expectedScriptURL,
      app.name + ' page must be controlled by its own scoped Service Worker, not a broader app worker: ' + JSON.stringify(activationState));
    const registration = {
      scope: activationState.scope,
      scriptURL: activationState.scriptURL
    };

    const cacheState = await page.evaluate(async (cacheName, requiredAssets, placeCacheName, offlineCacheName, offlineAssets, placeAssets) => {
      const names = await caches.keys();
      const exists = names.includes(cacheName);
      const cache = exists ? await caches.open(cacheName) : null;
      const found = [];
      if (cache) {
        for (const path of requiredAssets) {
          const response = await cache.match(new URL(path, location.origin).href);
          found.push({ path, ok: Boolean(response?.ok), status: response?.status || 0 });
        }
      }
      const cachedUrls = [];
      for (const name of names) {
        const c = await caches.open(name);
        for (const request of await c.keys()) cachedUrls.push(new URL(request.url).pathname);
      }
      const onlineOnlyRoots = new Set(['api','auth','wallet','payment','payments','razorpay','session','sessions','booking','bookings','consultation','consultations','account','profile','firebase','firestore','functions']);
      const onlineOnlyCached = cachedUrls.filter(path => onlineOnlyRoots.has(path.split('/')[1] || ''));
      let offlineFound = [];
      if (offlineCacheName) {
        const offline = await caches.open(offlineCacheName);
        for (const path of offlineAssets || []) {
          const response = await offline.match(new URL(path, location.origin).href);
          offlineFound.push({ path, ok: Boolean(response?.ok), status: response?.status || 0 });
        }
      }
      let placeManifest = null, placeShards = null, placeAssetFound = [];
      if (placeCacheName) {
        const places = await caches.open(placeCacheName);
        for (const path of placeAssets || []) {
          const response = await places.match(new URL(path, location.origin).href);
          placeAssetFound.push({ path, ok: Boolean(response?.ok), status: response?.status || 0 });
        }
        const manifestUrl = new URL('/horoscope/offline/places/india-manifest.json', location.origin).href;
        const response = await places.match(manifestUrl);
        placeManifest = { ok: Boolean(response?.ok), status: response?.status || 0 };
        if (response?.ok) {
          const manifest = await response.clone().json();
          const entries = Object.values(manifest.shards || {});
          const missing = [];
          for (const metadata of entries) {
            const url = new URL('india/' + metadata.file, new URL('/horoscope/offline/places/', location.origin));
            url.searchParams.set('v', String(manifest.version || 1));
            if (!(await places.match(url.href))?.ok) missing.push(metadata.file);
          }
          placeShards = { expected: entries.length, found: entries.length - missing.length, missing, records: manifest.records };
        }
      }
      return { exists, found, offlineFound, placeAssetFound, onlineOnlyCached, placeManifest, placeShards, cacheNames: names };
    }, app.cacheName, app.requiredAssets, app.placeCacheName || null, app.offlineCacheName || null, app.offlineAssets || [], app.placeAssets || []);
    assert.ok(cacheState.exists, app.name + ' release cache must exist: ' + app.cacheName);
    for (const asset of cacheState.found) {
      assert.equal(asset.ok, true, app.name + ' required UI asset must be cached: ' + asset.path + ' (HTTP ' + asset.status + ')');
    }
    for (const asset of cacheState.offlineFound) {
      assert.equal(asset.ok, true, app.name + ' required calculation asset must be cached in its separate offline cache: ' + asset.path + ' (HTTP ' + asset.status + ')');
    }
    for (const asset of cacheState.placeAssetFound) {
      assert.equal(asset.ok, true, app.name + ' required location/time-zone asset must be cached in the shared offline location cache: ' + asset.path + ' (HTTP ' + asset.status + ')');
    }
    assert.deepEqual(cacheState.onlineOnlyCached, [], app.name + ' must not cache online account or financial API routes.');
    if (app.placeCacheName) {
      assert.equal(cacheState.placeManifest?.ok, true, app.name + ' India place manifest must exist in the shared offline cache.');
      assert.equal(cacheState.placeShards?.expected, 28, app.name + ' must cache all 28 India place shards.');
      assert.equal(cacheState.placeShards?.found, 28, app.name + ' must find all versioned place shards: ' + (cacheState.placeShards?.missing || []).join(', '));
      assert.equal(cacheState.placeShards?.records, 557995, app.name + ' must contain exactly 557,995 India place records.');
    }
    process.stdout.write('PASS: ' + app.name + ' release cache and ' + cacheState.found.length + ' core asset checks\\n');

    await page.evaluate(async () => {
      localStorage.setItem('smv-offline-preserve-local', 'keep-local');
      sessionStorage.setItem('smv-offline-preserve-session', 'keep-session');
      await new Promise((resolve, reject) => {
        const request = indexedDB.open('smv-offline-preservation-test', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('state');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('state', 'readwrite');
          tx.objectStore('state').put('keep-indexeddb', 'sentinel');
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = () => reject(tx.error);
        };
      });
    });

    // The full offline UI/calculation cache must also remain usable when the
    // device is technically online but the connection is extremely slow.
    // A 2.4 s network RTT intentionally exceeds the 2 s acceptance threshold.
    const slowNetwork = await page.createCDPSession();
    await slowNetwork.send('Network.enable');
    await slowNetwork.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 2400,
      downloadThroughput: 24 * 1024,
      uploadThroughput: 8 * 1024,
      connectionType: 'cellular3g'
    });
    // Bypass the Service Worker and browser cache for calibration only. This
    // proves the CDP network emulation is actually delaying a real origin fetch;
    // the Service Worker is re-enabled before testing the app's cached UI.
    await slowNetwork.send('Network.setBypassServiceWorker', { bypass: true });
    await slowNetwork.send('Network.setCacheDisabled', { cacheDisabled: true });
    const calibrationUrl = new URL('__smv-slow-network-calibration-' + Date.now() + '.json', app.url).href;
    const slowNetworkCalibrationMs = await page.evaluate(async url => {
      const started = performance.now();
      const response = await fetch(url, { cache: 'no-store' });
      return { elapsedMs: performance.now() - started, status: response.status };
    }, calibrationUrl);
    assert.ok(slowNetworkCalibrationMs.elapsedMs >= 1500,
      app.name + ' slow-network simulation must delay an uncached origin request; got ' + Math.round(slowNetworkCalibrationMs.elapsedMs) + ' ms.');
    await slowNetwork.send('Network.setBypassServiceWorker', { bypass: false });
    await slowNetwork.send('Network.setCacheDisabled', { cacheDisabled: false });

    const slowNavigationStarted = Date.now();
    const slowNavigation = await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 });
    const slowNavigationMs = Date.now() - slowNavigationStarted;
    assert.ok(slowNavigation && slowNavigation.status() === 200,
      app.name + ' cached website must stay available on a slow internet connection.');
    assert.ok(slowNavigationMs <= 2000,
      app.name + ' cached website navigation must not wait for slow network; got ' + slowNavigationMs + ' ms.');
    const slowCalculationAsset = await page.evaluate(async probeAsset => {
      const url = new URL(probeAsset, location.href);
      url.searchParams.set('smv-slow-network-cache-probe', String(Date.now()));
      const started = performance.now();
      const response = await fetch(url.href, { cache: 'no-store' });
      return { ok: response.ok, status: response.status, elapsedMs: performance.now() - started };
    }, app.probeAsset);
    assert.equal(slowCalculationAsset.ok, true,
      app.name + ' cached calculation/UI asset must load during slow internet (HTTP ' + slowCalculationAsset.status + ').');
    assert.ok(slowCalculationAsset.elapsedMs <= 2000,
      app.name + ' cached calculation/UI asset must not wait for slow network; got ' + Math.round(slowCalculationAsset.elapsedMs) + ' ms.');
    await slowNetwork.send('Network.emulateNetworkConditions', {
      offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1
    });
    await slowNetwork.detach();
    process.stdout.write('PASS: ' + app.name + ' slow-internet cache-first navigation ' +
      slowNavigationMs + ' ms; calculation asset ' + Math.round(slowCalculationAsset.elapsedMs) + ' ms\\\\n');

    process.stdout.write('INFO: ' + app.name + ' switching Chromium to offline mode\\\\n');
    await page.setOfflineMode(true);
    const offlineResponse = await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
    assert.ok(offlineResponse && offlineResponse.status() === 200, app.name + ' navigation must reload from the Service Worker cache while offline.');
    const offlineState = await evaluateAfterNavigation(page, async (probeAsset, locationMode) => {
      let indexed = '';
      await new Promise((resolve, reject) => {
        const request = indexedDB.open('smv-offline-preservation-test', 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('state', 'readonly');
          const get = tx.objectStore('state').get('sentinel');
          get.onsuccess = () => { indexed = get.result || ''; };
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = () => reject(tx.error);
        };
      });
      const response = await fetch(probeAsset, { cache: 'no-store' });
      let offlineLocations = [];
      if (locationMode === 'question') {
        const module = await import('/question-place-search.mjs');
        const wrapper = document.createElement('div');
        const input = document.createElement('input');
        wrapper.appendChild(input);
        document.body.appendChild(wrapper);
        module.bindQuestionPlaceSearch(input);
        input.value = 'Chennai';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 900));
        offlineLocations = [...wrapper.querySelectorAll('[role="option"]')].map(option => option.textContent || '');
      } else {
        if (typeof window.__smvSearchPlacesOnlineOffline !== 'function') {
          throw new Error('Shared GeoNames/India offline location loader was not cached in ' + locationMode + '.');
        }
        const places = await window.__smvSearchPlacesOnlineOffline('Chennai', 5);
        offlineLocations = places.map(place => place.place || '');
      }
      return {
        online: navigator.onLine,
        title: document.title,
        bodyTextLength: document.body?.innerText?.length || 0,
        local: localStorage.getItem('smv-offline-preserve-local'),
        session: sessionStorage.getItem('smv-offline-preserve-session'),
        indexed,
        probe: { ok: response.ok, status: response.status },
        offlineLocations
      };
    }, app.probeAsset, app.locationMode);
    assert.equal(offlineState.online, false, app.name + ' must be tested with the browser genuinely offline.');
    assert.ok(offlineState.title && offlineState.bodyTextLength > 0, app.name + ' static UI must remain visible offline.');
    assert.equal(offlineState.local, 'keep-local', app.name + ' localStorage must be preserved.');
    assert.equal(offlineState.session, 'keep-session', app.name + ' sessionStorage must be preserved.');
    assert.equal(offlineState.indexed, 'keep-indexeddb', app.name + ' IndexedDB data must be preserved.');
    assert.equal(offlineState.probe.ok, true, app.name + ' local calculation/UI asset must load offline: ' + app.probeAsset);
    assert.ok(offlineState.offlineLocations.some(place => /chennai/i.test(place)), app.name + ' must return a real Chennai India location result with the browser offline.');

    if (app.name === 'SMV CALENDAR') {
      const forecastChecks = await page.evaluate(async () => {
        const waitForResult = async label => {
          const button = document.getElementById('rpRun');
          const deadline = Date.now() + 180000;
          while (Date.now() < deadline) {
            if (!button?.disabled) {
              const status = document.getElementById('rpStatus')?.textContent || '';
              if (/Calculation could not be completed|கணக்கீடு முடிக்கப்படவில்லை/.test(status)) {
                throw new Error(label + ' failed offline: ' + status);
              }
              if (/Calculation completed|கணக்கீடு முடிந்தது|Sunrise unavailable|சூரிய உதயம் கிடைக்காததால்/.test(status)) {
                const text = document.getElementById('rpResults')?.textContent?.trim() || '';
                if (!text) throw new Error(label + ' returned no offline forecast content.');
                return { label, resultLength: text.length, status };
              }
            }
            await new Promise(resolve => setTimeout(resolve, 200));
          }
          throw new Error(label + ' timed out while calculating offline.');
        };
        const selectSection = section => {
          const tab = document.querySelector('[data-section="' + section + '"]');
          if (!tab) throw new Error('Missing Calendar forecast section: ' + section);
          tab.click();
        };
        const runPeriod = async period => {
          selectSection('period');
          const control = document.getElementById('rpPeriod');
          control.value = period;
          control.dispatchEvent(new Event('change', { bubbles: true }));
          document.getElementById('rpRun').click();
          return waitForResult('period:' + period);
        };
        const results = [];
        results.push(await runPeriod('daily'));
        results.push(await runPeriod('weekly'));
        results.push(await runPeriod('monthly'));
        for (const section of ['tamilNewYear', 'englishNewYear', 'ingress']) {
          selectSection(section);
          document.getElementById('rpRun').click();
          results.push(await waitForResult(section));
        }
        return results;
      });
      assert.deepEqual(forecastChecks.map(result => result.label), [
        'period:daily','period:weekly','period:monthly','tamilNewYear','englishNewYear','ingress'
      ], 'All Calendar Rasi Palan categories must calculate from the local Swiss Ephemeris while offline.');
    }

    results.push({
      app: app.name,
      scope: registration.scope,
      cache: app.cacheName,
      cachedAssets: cacheState.found.length,
      offlineNavigation: 'PASS',
      offlineAsset: app.probeAsset,
      slowNetworkCalibrationMs: Math.round(slowNetworkCalibrationMs.elapsedMs),
      slowInternetNavigationMs: slowNavigationMs,
      slowInternetCalculationAssetMs: Math.round(slowCalculationAsset.elapsedMs),
      browserStorage: 'PRESERVED'
    });
    process.stdout.write('PASS: ' + app.name + ' offline navigation, asset fetch and storage preservation\\n');
  } catch (error) {
    process.stderr.write('FAIL: ' + app.name + ' offline browser diagnostic: ' + (error?.stack || String(error)) + '\\n');
    throw error;
  } finally {
    try { await page.setOfflineMode(false); } catch (_) {}
    try { await page.close(); } catch (_) {}
  }
}
} finally {
  try { await browser.close(); } catch (_) {}
}

for (const result of results) process.stdout.write(JSON.stringify(result) + '\\n');
process.stdout.write('PASS: All three app scopes loaded their cached UI and core assets offline without clearing browser storage.\\n');
