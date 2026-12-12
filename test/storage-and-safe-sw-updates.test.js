'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('main site does not clear origin-wide local/session storage or all Cache API entries', () => {
  const html = read('public/index.html');
  assert.doesNotMatch(html, /localStorage\.clear\s*\(/);
  assert.doesNotMatch(html, /sessionStorage\.clear\s*\(/);
  assert.doesNotMatch(html, /caches\.keys\(\)\.then\(keys=>Promise\.all\(keys\.map\(k=>caches\.delete\(k\)\)\)\)/);
  assert.match(html, /smv-v223-scoped-storage-policy/);
});

test('main Service Worker does not force-reload open tabs and preserves offline place cache', () => {
  const sw = read('public/sw.js');
  assert.doesNotMatch(sw, /client\.navigate\s*\(\s*client\.url\s*\)/);
  assert.match(sw, /SMV_LOCATION_CACHE='smv-shared-india-places'/);
  assert.match(sw, /k!==SMV_LOCATION_CACHE/);
  assert.match(sw, /await self\.clients\.claim\(\)/);
});

test('Horoscope Service Worker does not force-reload open report/form tabs and preserves offline cache', () => {
  const sw = read('public/horoscope/sw.js');
  assert.doesNotMatch(sw, /client\.navigate\s*\(\s*client\.url\s*\)/);
  assert.match(sw, /OFFLINE_CACHE='smv-horoscope-offline-v1'/);
  assert.match(sw, /const retained=new Set\(\[OFFLINE_CACHE,SHELL_CACHE\]\)/);
  assert.match(sw, /name\.startsWith\('smv-horoscope-'\)&&!retained\.has\(name\)/);
  assert.match(sw, /await self\.clients\.claim\(\)/);
});


test('main SMV ASTRO caches only the offline UI shell while leaving online-only routes and Horoscope scope isolated', () => {
  const sw = read('public/sw.js');
  assert.ok(sw.includes("APP_SHELL_CACHE='smv-astro-shell-'+SMV_CACHE_RELEASE"));
  assert.match(sw, /SMV_CACHE_RELEASE\s*=\s*IS_PAGES_DEV_HOST\s*\?\s*'[^']+'\s*:\s*'[^']+'/);
  assert.ok(sw.includes('APP_SHELL_FILES'));
  for (const icon of ['./assets/pwa-astro-192.svg','./assets/pwa-astro-512.png','./assets/pwa-astro-maskable-192.svg','./assets/pwa-astro-maskable.svg','./assets/favicon-astro.png','./assets/favicon-astro.ico']) {
    assert.ok(sw.includes(icon), 'SMV ASTRO must precache its manifest icon/favicon: '+icon);
  }
  assert.ok(sw.includes("'./main-location-search.js'"));
  assert.ok(sw.includes("'./horoscope/offline/places/india-manifest.json'"));
  assert.ok(sw.includes("SMV_LOCATION_CACHE='smv-shared-india-places'"));
  assert.ok(sw.includes('prefetchIndiaPlaceShards'));
  assert.ok(sw.includes('isOfflinePlaceAsset(new URL(request.url))?await caches.open(SMV_LOCATION_CACHE):cache'));
  assert.ok(sw.includes('isOnlineOnlyRequest'));
  assert.ok(sw.includes('if(!isStaticPresentationRequest(req,url))return;'));
  assert.ok(sw.includes("if(p==='/horoscope'||p.startsWith('/horoscope/'))return false"));
  assert.ok(sw.includes('k!==SMV_LOCATION_CACHE&&k!==APP_SHELL_CACHE'));
  assert.ok(sw.includes("if(isOfflinePlaceAsset(url))"));
  assert.ok(sw.includes("if(req.mode==='navigate')"));
});

test('Horoscope precaches its UI and required local calculation/WASM assets without caching online services', () => {
  const sw = read('public/horoscope/sw.js');
  assert.ok(sw.includes("SHELL_CACHE='smv-horoscope-shell-'+SMV_CACHE_RELEASE"));
  assert.match(sw, /SMV_CACHE_RELEASE\s*=\s*IS_PAGES_DEV_HOST\s*\?\s*'[^']+'\s*:\s*'[^']+'/);
  assert.ok(sw.includes("OFFLINE_CACHE='smv-horoscope-offline-v1'"));
  assert.ok(sw.includes("LOCATION_CACHE='smv-shared-india-places'"));
  for (const asset of [
    './assets/pwa-horoscope-192.svg','./assets/pwa-horoscope-512.png','./assets/pwa-horoscope-maskable-192.svg','./assets/pwa-horoscope-maskable.svg',
    './assets/favicon-horoscope.png','./assets/favicon-horoscope.ico','./assets/smv-horoscope-header-logo.png',
    './assets/android-app-icon-horoscope-source.png','./android-apk-download.mjs','./android-apk-icons.css',
    './index.html','./boot.mjs','./horoscope.js','./marriage-matching.js',
    './marriage-basic-report.mjs','./matching-timeline.mjs','./d1-15-year-reading.mjs',
    './offline/offline-engine.mjs','./offline/server-wrapper.browser.mjs',
    './offline/swiss_vedic.browser.mjs','./offline/wasm-provider.mjs',
    './offline/transit_panchang.browser.mjs','./offline/astro_advanced.browser.mjs',
    './offline/dasa_engine.browser.mjs','./offline/pvr-longevity-sodhya-timing.browser.mjs',
    './offline/cg-rajan-ayurdaya-pinda.browser.mjs',
    './offline/bv-raman-ayurdaya-report.browser.mjs',
    './offline/vendor/smv-swisseph-local.mjs',
    './offline/vendor/wasm/swisseph.wasm','./offline/vendor/wasm/swisseph.data',
    './offline/places/timezone.mjs','./offline/places/tz-boundary-lookup.mjs'
  ]) assert.ok(sw.includes(asset), 'Missing offline core asset: '+asset);
  assert.ok(sw.includes('const retained=new Set([OFFLINE_CACHE,SHELL_CACHE])'));
  assert.ok(sw.includes('await preservePreviousOfflineCore(await caches.open(OFFLINE_CACHE))'));
  assert.ok(sw.includes("if(exactSaved?.ok&&path.startsWith('./offline/')&&/\\.(?:se1|wasm|data)$/i.test(new URL(request.url).pathname))continue;"), 'Exact cached Swiss binary assets are retained without a repeat network download.');
  assert.ok(sw.includes('isOnlineOnlyRequest'));
  assert.ok(sw.includes('if(!isStaticPresentationRequest(req,url))return;'));
});

test('Horoscope activates its small shell first and defers the complete offline core until idle', () => {
  const sw = read('public/horoscope/sw.js');
  const pwa = read('public/horoscope/pwa.js');
  assert.ok(sw.includes("event.waitUntil(cacheShell(4).then(()=>self.skipWaiting()))"),
    'Service Worker activation must wait only for the small UI shell.');
  assert.ok(sw.includes("const SHELL_CORE=[") && sw.includes("const REQUIRED_SHELL=new Set(['./index.html','./horoscope.css'])"));
  assert.ok(sw.includes("await cacheCore(2);"), 'The complete offline calculation cache must still run in the background.');
  assert.ok(sw.includes("SMV_HOROSCOPE_PREFETCH_OFFLINE_CORE"));
  assert.ok(sw.includes("__smv_horoscope_offline_core_ready__"), 'A completed background prefetch must not restart on every page view.');
  assert.ok(pwa.includes("requestIdleCallback(start,{timeout:12000})") ||
    pwa.includes("window.setTimeout(start,10000)"), 'Offline core prefetch must be delayed until browser idle.');
  assert.ok(pwa.includes("worker.postMessage({type:'SMV_HOROSCOPE_PREFETCH_OFFLINE_CORE'})"));
});

test('Horoscope prioritizes the visible header logo and lazy-loads repeated tiny brand marks', () => {
  const html = read('public/horoscope/index.html');
  assert.ok(html.includes('rel="preload" as="image" href="./assets/smv-horoscope-header-logo.png'));
  const cssLink = html.indexOf('rel="stylesheet" href="horoscope.css?v=20261201-bhava-bala-upagraha-v1"');
  const firstHeadScript = html.indexOf('<script');
  assert.ok(cssLink >= 0 && cssLink < firstHeadScript, 'The main Horoscope CSS must start before early inline scripts.');
  assert.match(html, /horoscope\.css\?v=20261201-bhava-bala-upagraha-v1" fetchpriority="high"/);
  assert.match(html, /smv-horoscope-header-logo\.png[^>]+loading="eager"[^>]+fetchpriority="high"/);
  assert.ok((html.match(/class="smv-brand-symbol"[^>]+loading="lazy"/g) || []).length >= 2);
});

test('Horoscope login keeps optimized Firebase flow without temporary diagnostics', () => {
  const auth = read('public/horoscope/horoscope-auth.mjs');
  assert.ok(auth.includes("Promise.all([\n   import('https://www.gstatic.com/firebasejs/12.1.0/firebase-app.js')"));
  assert.ok(auth.includes("state.backend+'/account/role'"));
  assert.ok(auth.includes("authorization.success!==true"));
  assert.ok(auth.includes("!['customer','astrologer','admin'].includes(role)"));
  assert.ok(auth.includes("{reload:false,forceRefresh:false}"),
    'Fresh Firebase sign-in must reuse its valid token without a redundant reload or forced refresh.');
  assert.ok(auth.includes("if(options.reload!==false)") && auth.includes("options.forceRefresh!==false"),
    'Restored sessions must retain existing reload and forced-refresh checks.');
  for (const marker of ["smv-auth-timing", "smvAuthTimingPanel", "recordAuthTiming", "__SMV_HOROSCOPE_AUTH_TIMINGS__"]) {
    assert.ok(!auth.includes(marker), 'Temporary auth diagnostics must be removed: '+marker);
  }
});

test('Calendar keeps its offline UI/WASM precache and India shard migration while bypassing online-only API routes', () => {
  const horoscopeSw = read('public/horoscope/sw.js');
  assert.ok(horoscopeSw.includes("'./calendar/calendar-rasi-palan.mjs','./calendar/calendar-rasi-palan.css'"),
    'The /horoscope/ controller must cache the Calendar forecast assets because it may be the active controller for the Calendar route.');
  const sw = read('public/horoscope/calendar/sw.js');
  assert.ok(sw.includes("const CACHE='smv-calendar-forecast-assets-'+SMV_CACHE_RELEASE"));
  assert.match(sw, /SMV_CACHE_RELEASE\s*=\s*IS_PAGES_DEV_HOST\s*\?\s*'[^']+'\s*:\s*'[^']+'/);
  assert.ok(sw.includes('const REQUIRED_CORE = new Set(['));
  assert.ok(sw.includes('await preserveCachedIndiaPlaces(target)'));
  assert.ok(sw.includes('await preservePreviousOfflineCore(await caches.open(OFFLINE_CACHE))'));
  assert.ok(sw.includes('if(exactSaved?.ok&&/\\.(?:se1|wasm|data)$/i.test(new URL(url).pathname))continue;'), 'Exact cached Calendar Swiss binary assets are reused across releases.');
  assert.ok(sw.includes("LOCATION_CACHE='smv-shared-india-places'"));
  assert.ok(sw.includes("OFFLINE_CACHE='smv-horoscope-offline-v1'"),
    'Swiss .se1/WASM data must remain in the shared offline cache; Calendar runtime JavaScript is isolated so stale Horoscope module entries cannot shadow the Calendar build.');
  assert.ok(sw.includes("const RUNTIME_CACHE='smv-calendar-runtime-'+SMV_CACHE_RELEASE"));
  assert.ok(sw.includes('function isCalendarRuntimeModule(url)'));
  assert.ok(sw.includes('isCalendarRuntimeModule(new URL(url))?await caches.open(RUNTIME_CACHE):await caches.open(OFFLINE_CACHE)'));
  assert.ok(sw.includes('placeAsset?LOCATION_CACHE:(runtimeModule?RUNTIME_CACHE:OFFLINE_CACHE)'));
  assert.ok(horoscopeSw.includes("OFFLINE_CACHE='smv-horoscope-offline-v1'"), 'Horoscope cache namespace remains unchanged.');
  for (const asset of [
    './offline/true-bphs-de441-engine.browser.mjs','./offline/true-bphs-swiss-engine.browser.mjs',
    './offline/bphs-shadbala-assembly.browser.mjs','./de441-bphs/de441-horizons-provider.browser.mjs',
    './de441-bphs/de441-unified-bphs-cheshta.mjs'
  ]) assert.ok(horoscopeSw.includes(asset), 'Horoscope must precache the active DE441/Swiss BPHS provider dependency: '+asset);
  assert.ok(sw.includes("new URL('../offline/',self.registration.scope).pathname"),
    'The same existing offline source folder must resolve from both Pages.dev and the custom Calendar host scope.');
  assert.ok(sw.includes('if(isSharedOfflineAsset(u))'),
    'Calendar worker must intercept shared /offline assets even though they are outside the Calendar scope path.');
  assert.ok(sw.includes("isIndiaPlaceCachePath(path)?await caches.open(LOCATION_CACHE):(path.includes('/offline/')?(isCalendarRuntimeModule(new URL(url))?await caches.open(RUNTIME_CACHE):await caches.open(OFFLINE_CACHE)):c)"),
    'India place assets use the shared place cache, Calendar runtime JavaScript uses its release-scoped cache, and Swiss binary data remains in the shared Horoscope offline cache.');
  assert.ok(sw.includes("url.pathname.endsWith('/offline/places/india-manifest.json')"),
    'The India place cache must be limited to the manifest and India shard data.');
   assert.ok(sw.includes("const RASI_PALAN_PERIODS_ASSET='./rasi-palan-periods.mjs'"),
     'The Rasi Palan periods module must resolve from inside the Calendar Service Worker scope.');
  for (const asset of [
    '../offline/wasm-provider.mjs','../offline/swiss_vedic.browser.mjs','../offline/swiss-solar-events.browser.mjs',
    '../offline/transit_panchang.browser.mjs','../offline/rasi-mana.browser.mjs',
    '../offline/vendor/smv-swisseph-local.mjs','../offline/vendor/wasm/swisseph.mjs',
    '../offline/vendor/wasm/swisseph.js','../offline/vendor/wasm/swisseph.wasm','../offline/vendor/wasm/swisseph.data'
  ]) assert.ok(sw.includes(asset), 'Missing required shared Calendar calculation dependency: '+asset);
  assert.ok(sw.includes('prefetchIndiaPlaceShards'));
  for (const asset of [
    '../assets/pwa-calendar-192.svg','../assets/pwa-calendar-512.png','../assets/pwa-calendar-maskable-192.svg','../assets/pwa-calendar-maskable.svg',
    '../assets/favicon-calendar.png','../assets/favicon-calendar.ico',
    '../assets/android-app-icon-calendar-source.png','../android-apk-download.mjs','../android-apk-icons.css'
  ]) assert.ok(sw.includes(asset), 'SMV CALENDAR must require and precache its manifest icon/favicon: '+asset);
  assert.ok(sw.includes("'../offline/places/timezone.mjs'"));
  assert.ok(sw.includes("'../offline/places/tz-boundary-lookup.mjs'"));
  assert.ok(sw.includes("'../offline/places/place-display.mjs'"));
  assert.ok(sw.includes("'../location-search-online-offline.js'"));
  assert.ok(sw.includes('isOnlineOnlyRequest'));
  assert.ok(sw.includes('if(!isStaticPresentationRequest(e.request,u))return;'));
});

test('All three app Service Workers serve cached UI and calculation files before slow-network revalidation', () => {
  const astro = read('public/sw.js');
  const horoscope = read('public/horoscope/sw.js');
  const calendar = read('public/horoscope/calendar/sw.js');
  for (const [name, source] of [['SMV ASTRO', astro], ['SMV HOROSCOPE', horoscope], ['SMV CALENDAR', calendar]]) {
    assert.ok(source.includes('refreshCachedAssetInBackground'), name + ' must refresh cached files without delaying the response.');
    assert.ok(source.includes('backgroundRefreshes'), name + ' must coalesce duplicate background refreshes.');
    assert.ok(source.includes('event.waitUntil(task)'), name + ' must keep background cache refresh alive without blocking the response.');
    assert.ok(source.includes('cache.match'), name + ' must read previously downloaded assets from Cache Storage.');
    assert.ok(source.includes('async function fetchWithTimeout(request,timeoutMs=1800)') && /await fetchWithTimeout\(request,[^)]+\)/.test(source), name + ' install refresh must be time-bounded on a slow connection.');
    assert.ok(source.includes('caches.match(request,{ignoreSearch:true})') || source.includes('caches.match(url,{ignoreSearch:true})'), name + ' must reuse a prior release asset rather than discard a working offline copy.');
  }
  assert.ok(astro.includes('await preservePreviousAppShell(current)'), 'ASTRO must migrate old cached website files before retiring its previous shell.');
  assert.ok(horoscope.includes('await preservePreviousHoroscopeShell(current)'), 'HOROSCOPE must migrate old cached website files before retiring its previous shell.');
  assert.ok(calendar.includes('await preservePreviousCalendarAssets(target)'), 'CALENDAR must migrate old cached website files before retiring its previous shell.');
  assert.ok(astro.includes('if(!isStaticPresentationRequest(req,url))return;'));
  assert.ok(horoscope.includes('if(!isStaticPresentationRequest(req,url))return;'));
  assert.ok(calendar.includes('if(!isStaticPresentationRequest(e.request,u))return;'));
});

test('Horoscope place search runs GeoNames and the offline India index concurrently', () => {
  const location = read('public/horoscope/location-search-online-offline.js');
  const engine = read('public/horoscope/offline/places/location-search.mjs');
  assert.ok(location.includes('module.searchLocationSuggestions(q,'), 'The browser adapter must call the shared search engine.');
  assert.ok(location.includes('onUpdate'), 'The browser adapter must expose incremental result updates.');
  assert.ok(engine.includes("new URL('/api/locations/search',backend)"), 'Worldwide GeoNames must remain available.');
  assert.ok(engine.includes("globalThis.navigator?.onLine===false"), 'Online requests must be skipped when offline.');
  assert.ok(engine.includes('searchOfflinePlaces(q,max)'), 'Offline India results must be searched independently of the online request.');
  assert.ok(engine.includes('const onlineTask=' ) && engine.includes('const offlineTask='), 'Both providers must start independently.');
  assert.ok(location.includes("api('/api/locations/timezone'"), 'Selected-place timezone verification must remain available.');
});


test('All three app workers use independent host-specific cache releases and app-scoped namespaces', () => {
  const workers = [
    read('public/sw.js'),
    read('public/horoscope/sw.js'),
    read('public/horoscope/calendar/sw.js')
  ];
  const releases = workers.map(source => {
    const match = /const SMV_CACHE_RELEASE\s*=\s*IS_PAGES_DEV_HOST\s*\?\s*'([^']+)'\s*:\s*'([^']+)'/.exec(source);
    assert.ok(match, 'Every app worker must select a host-specific SMV_CACHE_RELEASE');
    return { pages: match[1], production: match[2] };
  });
  assert.ok(releases.every(item => item.pages && item.production), 'Every app has Pages.dev and production release IDs.');
  assert.ok(workers[0].includes("APP_SHELL_CACHE='smv-astro-shell-'+SMV_CACHE_RELEASE"));
  assert.ok(workers[0].includes("'./assets/android-app-icon-astro-source.png'"), 'ASTRO directly precaches its launcher PNG');
  assert.ok(workers[1].includes("'./android-apk-icons.css'") && workers[1].includes("'./android-apk-download.mjs'"));
  assert.ok(workers[2].includes("'../android-apk-icons.css'") && workers[2].includes("'../android-apk-download.mjs'"));
  assert.ok(workers[1].includes("SHELL_CACHE='smv-horoscope-shell-'+SMV_CACHE_RELEASE"));
  assert.ok(workers[2].includes("CACHE='smv-calendar-forecast-assets-'+SMV_CACHE_RELEASE"));
  assert.ok(workers[0].includes("SMV_LOCATION_CACHE='smv-shared-india-places'"));
  assert.ok(workers[1].includes("OFFLINE_CACHE='smv-horoscope-offline-v1'"));
  assert.ok(workers[2].includes("OFFLINE_CACHE='smv-horoscope-offline-v1'"));
  const releaseSyncScript = read('scripts/sync-offline-cache-release.mjs');
  const releaseVerifyScript = read('scripts/verify-offline-cache-bump.mjs');
  assert.ok(releaseSyncScript.includes('function isCalendarAsset(path)'), 'Calendar release scope must follow Calendar dependencies.');
  assert.ok(releaseVerifyScript.includes('appSourceChanged'), 'Verification must preserve releases for unaffected apps.');
});


test('SMV ASTRO checks the root Service Worker update on every app entry', () => {
  const html = read('public/index.html');
  assert.match(html, /navigator\.serviceWorker\.register\('\.\/sw\.js',\{scope:'\.\/',updateViaCache:'none'\}\)\.then\(function\(reg\)/);
  assert.match(html, /reg\.update\(\)\.catch\(function\(\)\{\}\)/);
});


test('Private Chat availability refreshes when the Astrologer List returns and price stays in the Question Form', () => {
  const source = read('public/public-content.mjs');
  assert.match(source, /function refreshPrivateChatAvailability\(\)[\s\S]*loadPrivateChatSettings\(true\)/);
  assert.match(source, /function openAstrologerList\(\)[\s\S]*refreshPrivateChatAvailability\(\)/);
  assert.match(source, /const privateChatButtonLabel='PRIVATE CHAT'/);
  assert.doesNotMatch(source, /PRIVATE CHAT ₹['+]/);
  assert.match(source, /Private Chat Price: \$\{priceLabel\}/);
  assert.match(source, /data-live-action="chat"[\s\S]*data-reviews/);
  const actionStart = source.indexOf('smv-astro-booking-actions');
  const reviewsStart = source.indexOf('smv-inline-reviews hidden', actionStart);
  assert.ok(actionStart >= 0 && reviewsStart > actionStart);
  assert.doesNotMatch(source.slice(actionStart, reviewsStart), /data-reviews/);
  const admin = read('public/index.html');
  assert.match(admin, /id="privateChatAstrologerCommissionPercent"/);
  assert.match(admin, /id="privateChatAdminCommissionPercent"/);
  assert.match(admin, /Private Chat commission is separate from Live \/ Booking commission[\s\S]*100%/);
});


test('Private Chat Admin approval, allocation and refund controls are wired to the Admin queue', () => {
  const app = read('public/smvastro.mjs');
  const html = read('public/index.html');
  assert.match(app, /privateChatAssignmentMode/);
  assert.match(app, /\/admin\/private-chat\/approve-question/);
  assert.match(app, /\/admin\/private-chat\/reject-question/);
  assert.match(app, /\/admin\/private-chat\/approve-answer/);
  assert.match(app, /\/admin\/private-chat\/reject-answer/);
  assert.match(app, /\/admin\/private-chat\/retry-refund/);
  assert.match(app, /\/admin\/private-chat\/sync-refund/);
  assert.doesNotMatch(app, /\/astrologer\/private-chat\/claim/);
  assert.doesNotMatch(app, /data-private-chat-claim/);
  assert.match(app, /direct_selected/);
  assert.match(html, /id="privateChatAssignmentMode"/);
  assert.match(html, /Customer-selected Astrologer/);
  assert.match(html, /Private Chat questions are never shown to all Astrologers/);
  assert.match(app, /Waiting for Admin approval before Customer can view it/);
});

test('Private Chat Answer editor restores Submit at the Admin word count and keeps its heading badge white', () => {
  const app = read('public/smvastro.mjs');
  const css = read('public/smvastro.css');
  assert.match(app, /smv-private-chat-answer-modal/);
  assert.doesNotMatch(app, /smvPrivateChatAnswerClose/);
  assert.match(app, /Minimum words set by Admin/);
  assert.match(app, /submit\.textContent=ready\?'SUBMIT ANSWER'/);
  assert.match(app, /\['input','keyup','change','compositionend','blur'\]/);
  assert.match(app, /\/submit-answer/);
  assert.match(css, /#modal #smvPrivateChatAnswerText\{[^}]*color:#241b16!important/);
  assert.match(css, /#modal #smvPrivateChatAnswerText::placeholder/);
  assert.match(css, /#modal \.smv-private-chat-answer-heading \.badge\{[^}]*color:#fff!important/);
});

test('Private Chat 24-hour reallocation, Customer Review flow and workflow timestamps are wired', () => {
  const app = read('public/smvastro.mjs');
  const backend = read('cloudflare/backend-api/src/private-chat-routes.mjs');
  const review = read('cloudflare/backend-api/src/legacy-business-routes.mjs');
  assert.match(backend, /POST \/admin\/private-chat\/reallocate/);
  assert.match(backend, /24\*60\*60\*1000/);
  assert.match(app, /data-private-chat-admin-action="reallocate"/);
  assert.match(app, /canReallocate/);
  assert.match(app, /data-private-chat-review-form/);
  assert.match(app, /\/customer\/submit-review/);
  assert.match(review, /PRIVATE_CHAT_ANSWER_NOT_VIEWED/);
  assert.match(app, /Razorpay Refund ID/);
  assert.match(app, /Admin rejected answer — refund requested/);
  assert.match(app, /\['Requested',w\.createdAt\|\|w\.requestedAt\],\['Processing',w\.processingAt\]/);
  assert.match(app, /saveEditedReview/);
  assert.match(app, /data-review-edit/);
});

test('Reviews stays inside the Live Chat controls with matching button dimensions', () => {
  const source = read('public/public-content.mjs');
  const chat = source.indexOf('data-live-action="chat"');
  const reviews = source.indexOf('data-reviews', chat);
  const booking = source.indexOf('smv-astro-booking-actions', chat);
  assert.ok(chat >= 0 && reviews > chat && (booking < 0 || reviews < booking));
  assert.match(source, /data-reviews[^>]*height:44px/);
  assert.match(source, /data-live-action="chat"[^>]*height:44px/);
});


test('Customer Question Admin Control uses ON for approval and OFF for open questions and direct answers', () => {
  const admin = read('smvastro.mjs');
  assert.match(admin, /const adminControlOn=!allowWithoutAdminApproval/);
  assert.match(admin, /ADMIN CONTROL ON/);
  assert.match(admin, /ADMIN CONTROL OFF/);
  assert.match(admin, /allowWithoutAdminApproval:nextAllowWithoutAdminApproval/);
  assert.match(admin, /Refunds remain Admin-controlled in both modes/);
});

test('Live Call, Live Chat and Reviews share one equal-size row with Reviews to the right of Chat', () => {
  const source = read('public/public-content.mjs');
  const actions = source.indexOf('smv-live-service-actions');
  const call = source.indexOf('data-live-action="call"', actions);
  const chat = source.indexOf('data-live-action="chat"', call);
  const reviews = source.indexOf('data-reviews', chat);
  assert.ok(actions >= 0 && call > actions && chat > call && reviews > chat);
  assert.match(source, /data-live-action="call"[^>]*height:44px/);
  assert.match(source, /data-live-action="chat"[^>]*height:44px/);
  assert.match(source, /data-reviews[^>]*height:44px/);
});

test('Live review UI hides reviews for failed or non-billable terminal reasons', () => {
  const app = read('public/smvastro.mjs');
  const start = app.indexOf('async function smvLiveLoadDashboard(role)');
  const end = app.indexOf('function smvLiveBindDashboard(role)', start);
  assert.ok(start >= 0 && end > start);
  const dashboard = app.slice(start, end);
  assert.ok(dashboard.includes('reviewBlockedEndReasons.includes(endReason)'));
  assert.ok(dashboard.includes("s.origin==='accepted_booking'"), 'Accepted Live bookings are labeled as Booked Call / Chat');
});
