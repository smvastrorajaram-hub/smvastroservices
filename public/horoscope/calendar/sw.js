const IS_PAGES_DEV_HOST = self.location.hostname === 'smvastroservices.pages.dev' || self.location.hostname.endsWith('.smvastroservices.pages.dev') || self.location.hostname === 'localhost' || self.location.hostname === '127.0.0.1';
const SMV_CACHE_RELEASE = IS_PAGES_DEV_HOST ? 'smv-20261212-calendar-graha-600-2999-v1' : 'smv-20261212-calendar-graha-600-2999-prod-v1';
const CACHE='smv-calendar-forecast-assets-'+SMV_CACHE_RELEASE;
const OFFLINE_CACHE='smv-horoscope-offline-v1';
const LOCATION_CACHE='smv-shared-india-places';
const PAGES_DEV_HELPER_FILES=IS_PAGES_DEV_HOST?['../../pages-dev-host-independence.js','../../pages-dev-apk-pwa-icons.js']:[];
const RASI_PALAN_PERIODS_ASSET='./rasi-palan-periods.mjs';
const CORE=[
 './','./index.html','./admin.html','./calendar-rasi-palan.mjs','./calendar-rasi-palan.css','../calendar-pancha-pakshi.css',...PAGES_DEV_HELPER_FILES,RASI_PALAN_PERIODS_ASSET,'../calendar-rasi-palan-manual.json','./calendar-pwa.mjs','./manifest-en.webmanifest','./manifest-ta.webmanifest',
 '../assets/favicon-calendar.png','../assets/favicon-calendar.ico',

 '../daily-calendar.mjs?v=20261205-calendar-lazy-modules-v2','../calendar-lunar-month.mjs?v=20261202-user-chandramasa-names-v3','../calendar-pancha-pakshi.mjs','../calendar-pancha-pakshi-panel.mjs?v=20261203-pancha-current-bird-v1','../calendar-input-format.mjs','../calendar-graha-periods-data.mjs','../calendar-graha-asta-data.mjs?v=20261212-calendar-graha-600-2999-v1','../calendar-chandrashtama.mjs','../calendar-muhurta-classification.mjs','../calendar-muhurtham-pushkara-2026-2027.mjs?v=20261203-lagna-times-v1','../calendar-muhurtham-local-pushkara.mjs?v=20261203-lagna-times-v1','../calendar-local-gowri-neram.mjs?v=20261203-local-gowri-v1','../calendar-muhurtham-event-catalog.mjs?v=20261205-after-first-annual-v1','../calendar-karyangal-data.mjs','../calendar-panchang-activities.mjs?v=20261203-english-activities-v1','../calendar-muhurta-day.mjs?v=20261203-local-gowri-v1','../calendar-muhurta-engine.mjs?v=20261203-muhurtham-event-rules-v2','../tamil-day-classifications.mjs','../daily-calendar.css?v=20261205-responsive-css-clean-v1','../calendar-rasi-palan.mjs','../calendar-rasi-palan.css','../calendar-rasi-palan-rules.mjs','../calendar-theme.css?v=20261205-responsive-css-clean-v1','../calendar-data.mjs','../calendar-worker.mjs?v=20261205-calendar-lazy-modules-v2','../calendar-annual-tithi-tarpanam.mjs?v=20261205-after-first-annual-v1','../calendar-worker-bootstrap.mjs?v=20261205-calendar-lazy-modules-v2','../calendar-daily-renderer.mjs?v=20261205-calendar-renderer-v1','../calendar-renderer.css?v=20261205-calendar-renderer-css-v2','../location-search-online-offline.js',
 '../assets/pwa-calendar-192.svg','../assets/pwa-calendar-512.png','../assets/pwa-calendar-maskable-192.svg','../assets/pwa-calendar-maskable.svg',
 '../assets/android-app-icon-calendar.svg','../assets/android-app-icon-calendar-source.png',
 '../android-apk-download.mjs','../android-apk-icons.css',
 '../offline/wasm-provider.mjs','../offline/saturn-transit.browser.mjs?v=20261205-shani-gochara-v1','../offline/swiss_vedic.browser.mjs','../offline/node-rasi-dignity.mjs','../offline/swiss-solar-events.browser.mjs','../offline/transit_panchang.browser.mjs?v=20261203-yoga-karana-names-v1','../offline/rasi-mana.browser.mjs',
 
 '../offline/bphs-shadbala-rectification.browser.mjs','../offline/bphs-sputa-drishti.browser.mjs',
 '../offline/bphs-swiss-solar-cheshta.browser.mjs',
 '../offline/saura-classical-mean-motion.browser.mjs',
 
 '../offline/vendor/smv-swisseph-local.mjs','../offline/vendor/wasm/swisseph.mjs',
 '../offline/vendor/wasm/swisseph.js','../offline/vendor/wasm/swisseph.wasm','../offline/vendor/wasm/swisseph.data',
 '../offline/ephe/sepl_06.se1',
 '../offline/ephe/semo_06.se1',
 '../offline/ephe/sepl_12.se1',
 '../offline/ephe/semo_12.se1',
 '../offline/ephe/sepl_18.se1',
 '../offline/ephe/semo_18.se1',
 '../offline/ephe/sepl_24.se1',
 '../offline/ephe/semo_24.se1',
 '../offline/places/place-search.mjs','../offline/places/location-search.mjs','../offline/places/place-display.mjs','../offline/places/tamil-transliteration.mjs','../offline/places/timezone.mjs','../offline/places/tz-boundary-lookup.mjs','../offline/places/india-manifest.json'];
function fixed(url,r){const h=new Headers(r.headers),p=new URL(url,self.location.origin).pathname.toLowerCase();if(/\.m?js$/.test(p))h.set('Content-Type','text/javascript; charset=utf-8');if(/\.webmanifest$/.test(p))h.set('Content-Type','application/manifest+json; charset=utf-8');if(/\.json$/.test(p))h.set('Content-Type','application/json; charset=utf-8');if(/\.wasm$/.test(p))h.set('Content-Type','application/wasm');if(/\.data$/.test(p))h.set('Content-Type','application/octet-stream');return new Response(r.clone().body,{status:r.status,statusText:r.statusText,headers:h});}
const REQUIRED_CORE = new Set([
 ...PAGES_DEV_HELPER_FILES,'./index.html','./admin.html','./calendar-pwa.mjs','./calendar-rasi-palan.mjs','./calendar-rasi-palan.css',
 '../assets/pwa-calendar-192.svg','../assets/pwa-calendar-512.png','../assets/pwa-calendar-maskable-192.svg','../assets/pwa-calendar-maskable.svg',
 '../assets/android-app-icon-calendar.svg','../assets/android-app-icon-calendar-source.png',
 '../android-apk-download.mjs','../android-apk-icons.css',
 '../assets/favicon-calendar.png','../assets/favicon-calendar.ico',

 RASI_PALAN_PERIODS_ASSET,'../daily-calendar.mjs?v=20261205-calendar-lazy-modules-v2','../calendar-daily-renderer.mjs?v=20261205-calendar-renderer-v1','../calendar-renderer.css?v=20261205-calendar-renderer-css-v2','../calendar-worker-bootstrap.mjs?v=20261205-calendar-lazy-modules-v2','../calendar-worker.mjs?v=20261205-calendar-lazy-modules-v2','../calendar-lunar-month.mjs?v=20261202-user-chandramasa-names-v3','../calendar-input-format.mjs','../calendar-graha-periods-data.mjs','../calendar-graha-asta-data.mjs?v=20261212-calendar-graha-600-2999-v1','../calendar-chandrashtama.mjs','../calendar-muhurta-classification.mjs','../calendar-muhurtham-pushkara-2026-2027.mjs?v=20261203-lagna-times-v1','../calendar-muhurtham-local-pushkara.mjs?v=20261203-lagna-times-v1','../calendar-local-gowri-neram.mjs?v=20261203-local-gowri-v1','../calendar-muhurtham-event-catalog.mjs?v=20261205-after-first-annual-v1','../calendar-karyangal-data.mjs','../calendar-panchang-activities.mjs?v=20261203-english-activities-v1','../calendar-muhurta-day.mjs?v=20261203-local-gowri-v1','../calendar-muhurta-engine.mjs?v=20261203-muhurtham-event-rules-v2','../tamil-day-classifications.mjs','../calendar-rasi-palan.mjs',
 '../calendar-rasi-palan.css','../calendar-rasi-palan-rules.mjs','../daily-calendar.css?v=20261205-responsive-css-clean-v1','../calendar-theme.css?v=20261205-responsive-css-clean-v1','./calendar-pancha-pakshi.css',
 '../calendar-data.mjs','../calendar-worker.mjs?v=20261205-calendar-lazy-modules-v2','../calendar-annual-tithi-tarpanam.mjs?v=20261205-after-first-annual-v1','../calendar-rasi-palan-manual.json',
 '../offline/rasi-mana.browser.mjs','../offline/wasm-provider.mjs','../offline/saturn-transit.browser.mjs?v=20261205-shani-gochara-v1','../offline/swiss_vedic.browser.mjs','../offline/swiss-solar-events.browser.mjs',
 '../offline/transit_panchang.browser.mjs?v=20261203-yoga-karana-names-v1',
 '../offline/bphs-shadbala-rectification.browser.mjs',
 '../offline/bphs-sputa-drishti.browser.mjs',
 '../offline/bphs-swiss-solar-cheshta.browser.mjs','../offline/saura-classical-mean-motion.browser.mjs',
 
 '../offline/places/timezone.mjs','../offline/places/tz-boundary-lookup.mjs',
 '../offline/places/place-search.mjs','../offline/places/location-search.mjs','../offline/places/place-display.mjs','../offline/places/tamil-transliteration.mjs','../offline/places/india-manifest.json',
 '../offline/vendor/smv-swisseph-local.mjs','../offline/vendor/wasm/swisseph.mjs',
 '../offline/vendor/wasm/swisseph.js','../offline/vendor/wasm/swisseph.wasm','../offline/vendor/wasm/swisseph.data',
 '../offline/ephe/sepl_06.se1',
 '../offline/ephe/semo_06.se1',
 '../offline/ephe/sepl_12.se1',
 '../offline/ephe/semo_12.se1',
 '../offline/ephe/sepl_18.se1',
 '../offline/ephe/semo_18.se1',
 '../offline/ephe/sepl_24.se1',
 '../offline/ephe/semo_24.se1',
 '../location-search-online-offline.js']);
const DEFERRED_ASSETS = new Set([
  '../assets/pwa-calendar-192.svg','../assets/android-app-icon-calendar-source.png',
  '../offline/vendor/wasm/swisseph.wasm','../offline/vendor/wasm/swisseph.data',
  '../offline/ephe/sepl_06.se1','../offline/ephe/semo_06.se1',
  '../offline/ephe/sepl_12.se1','../offline/ephe/semo_12.se1',
  '../offline/ephe/sepl_18.se1','../offline/ephe/semo_18.se1',
  '../offline/ephe/sepl_24.se1','../offline/ephe/semo_24.se1'
]);
// Keep Swiss JavaScript runtime modules aligned with this Calendar release.
 // The large .se1/WASM binaries remain in the shared offline cache.
const CALENDAR_SWISS_RUNTIME_CODE = new Set([
 '../offline/wasm-provider.mjs',
 '../offline/swiss_vedic.browser.mjs',
 '../offline/swiss-solar-events.browser.mjs',
 '../offline/node-rasi-dignity.mjs',
 '../offline/transit_panchang.browser.mjs',
 '../offline/vendor/smv-swisseph-local.mjs',
 '../offline/vendor/wasm/swisseph.mjs',
 '../offline/vendor/wasm/swisseph.js'
].map(path => new URL(path, self.registration.scope).pathname));
function isCalendarSwissRuntimeCode(url){
 return url.origin===self.location.origin&&CALENDAR_SWISS_RUNTIME_CODE.has(url.pathname);
}
function calendarSwissRuntimeCacheRequest(url){
 const key=new URL(url);
 key.searchParams.set('smv-calendar-runtime',SMV_CACHE_RELEASE);
 return new Request(key.href);
}
const cacheURL = path => new URL(path, self.registration.scope).href;
const backgroundRefreshes=new Set();
function refreshCachedAssetInBackground(event,request,cache,url,cacheName,cacheKey){
 const identity=cacheName+'|'+url.pathname;
 if(backgroundRefreshes.has(identity))return;
 const key=cacheKey||new Request(new URL(url.pathname,self.location.origin).href);
 const task=fetch(request,{cache:'no-store'})
  .then(async response=>{if(response?.ok)await cache.put(key,fixed(key.url,response));})
  .catch(()=>{})
  .finally(()=>backgroundRefreshes.delete(identity));
 backgroundRefreshes.add(identity);
 try{event.waitUntil(task);}catch(_){}
}
async function fetchWithTimeout(request,timeoutMs=1800){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{return await fetch(request,{cache:'no-store',signal:controller.signal});}
 finally{clearTimeout(timer);}
}
async function preservePreviousCalendarAssets(target){
 const names=(await caches.keys()).filter(name=>name.startsWith('smv-calendar-')&&name!==CACHE);
 for(const name of names){
  const source=await caches.open(name);
  for(const request of await source.keys()){
   if(request.method!=='GET')continue;
   const url=new URL(request.url);
   if(isSharedOfflineAsset(url)||!isStaticPresentationRequest(request,url))continue;
   if(await target.match(request))continue;
   const response=await source.match(request);
   if(response?.ok)await target.put(request,response.clone());
  }
 }
}
const ONLINE_ONLY_ROOTS=new Set([
 'api','auth','wallet','payment','payments','razorpay','session','sessions',
 'booking','bookings','consultation','consultations','notification','notifications',
 'email','account','profile','firebase','firestore','functions'
]);
function isOnlineOnlyRequest(url){
 const scopePath=new URL(self.registration.scope).pathname;
 const relative=url.pathname.startsWith(scopePath)?url.pathname.slice(scopePath.length):url.pathname;
 const first=relative.toLowerCase().split('/').filter(Boolean)[0]||'';
 if(ONLINE_ONLY_ROOTS.has(first))return true;
 return [...url.searchParams.keys()].some(key=>/^(?:token|access_token|id_token|auth|uid|userid|sessionid|bookingid|paymentid|orderid|customerid|wallet|email|phone)$/i.test(key));
}
function sharedOfflineRoot(){return new URL('../offline/',self.registration.scope).pathname;}
function isSharedOfflineAsset(url){return url.origin===self.location.origin&&url.pathname.startsWith(sharedOfflineRoot());}
function isIndiaPlaceAsset(url){
 return isSharedOfflineAsset(url)&&(
  /\/offline\/places\/india\//.test(url.pathname)||
  url.pathname.endsWith('/offline/places/india-manifest.json')
 );
}
function isIndiaPlaceCachePath(path){
 return /\/offline\/places\/india\//.test(path)||
  path.endsWith('/offline/places/india-manifest.json');
}

function isStaticPresentationRequest(req,url){
 if(url.origin!==self.location.origin||isOnlineOnlyRequest(url))return false;
 if(req.mode==='navigate')return true;
 return /\.(?:html?|css|js|mjs|json|webmanifest|png|jpe?g|webp|gif|svg|ico|avif|woff2?|ttf|otf|wasm|data)$/.test(url.pathname.toLowerCase());
}
function isCalendarRuntimeAsset(url){
 if(url.origin!==self.location.origin)return false;
 const scope=new URL(self.registration.scope);
 return [
  new URL('../daily-calendar.mjs?v=20261205-calendar-lazy-modules-v2',scope).pathname,
  new URL('../calendar-input-format.mjs',scope).pathname,
  new URL('../calendar-worker.mjs?v=20261205-calendar-lazy-modules-v2',scope).pathname,
  new URL('../calendar-worker-bootstrap.mjs?v=20261205-calendar-lazy-modules-v2',scope).pathname,
  new URL(scope).pathname
 ].includes(url.pathname);
}
async function prefetchIndiaPlaceShards(target,manifestPath,shardDirectory){
  const manifestUrl=new URL(manifestPath,self.registration.scope).href;
  let response=await target.match(manifestUrl);
  if(!response){
    response=await fetch(new Request(manifestUrl,{cache:'reload'}),{cache:'no-store'});
    if(!response?.ok)throw new Error('India offline location manifest could not be downloaded.');
    await target.put(manifestUrl,response.clone());
  }
  const manifest=await response.json();
  const entries=Object.entries(manifest?.shards||{});
  if(entries.length!==28)throw new Error('Expected 28 India location shards; found '+entries.length);
  const version=encodeURIComponent(String(manifest.version||1));
  let next=0;const failures=[];
  async function worker(){
    while(next<entries.length){
      const [key,metadata]=entries[next++];
      const file=String(metadata?.file||'');
      if(!/^[a-z]+\.json$/.test(file)){failures.push(String(key)+': invalid shard filename');continue;}
      const url=new URL(shardDirectory+encodeURIComponent(file)+'?v='+version,self.registration.scope).href;
      const request=new Request(url,{cache:'reload'});
      const current=await target.match(request).catch(()=>null);
      if(current?.ok)continue;
      let saved=false,lastError=null;
      for(let attempt=0;attempt<2&&!saved;attempt++){
        try{
          const result=await fetch(request,{cache:'no-store'});
          if(!result?.ok)throw new Error('HTTP '+(result?.status||'unavailable'));
          await target.put(request,result.clone());
          const verified=await target.match(request);
          if(!verified?.ok)throw new Error('Cache Storage verification failed');
          saved=true;
        }catch(error){lastError=error;}
      }
      if(!saved)failures.push(file+' ('+String(lastError?.message||lastError||'download failed')+')');
    }
  }
  await Promise.all([worker(),worker()]);
  if(failures.length)throw new Error('India offline location pack incomplete: '+failures.length+' shards failed: '+failures.slice(0,8).join(', '));
  const records=Number(manifest?.records);
  if(!Number.isSafeInteger(records)||records!==557995)throw new Error('Unexpected India place count in manifest: '+records);
  console.info('SMV India offline place pack verified:',records,'records,',entries.length,'shards.');
}

async function cacheDeferredAssets(concurrency=4){
 const cache=await caches.open(CACHE),offline=await caches.open(OFFLINE_CACHE);
 const paths=[...DEFERRED_ASSETS];let i=0;const failures=[];
 const worker=async()=>{while(i<paths.length){
  const path=paths[i++],url=cacheURL(path),request=new Request(url,{cache:'reload'});
  const target=path.includes('/offline/')?offline:cache;
  const saved=await target.match(request)||await target.match(url,{ignoreSearch:true})||await caches.match(url,{ignoreSearch:true});
  if(saved?.ok){await target.put(url,fixed(url,saved));continue;}
  try{
   const response=await fetchWithTimeout(request,path.endsWith('.se1')?25000:12000);
   if(response?.ok)await target.put(url,fixed(url,response));
   else failures.push(path+' (HTTP '+(response?.status||'unknown')+')');
  }catch(error){failures.push(path+' ('+String(error?.message||error)+')');}
 }};
 await Promise.all(Array.from({length:Math.min(concurrency,paths.length)},worker));
 if(failures.length)throw new Error('Deferred Calendar offline assets failed: '+failures.join(', '));
}
let deferredOfflinePrefetchPromise=null;
function prefetchDeferredOfflinePack(){
 if(deferredOfflinePrefetchPromise)return deferredOfflinePrefetchPromise;
 deferredOfflinePrefetchPromise=(async()=>{
  await cacheDeferredAssets(4);
  await prefetchIndiaPlaceShards(await caches.open(LOCATION_CACHE),'../offline/places/india-manifest.json','../offline/places/india/');
 })().finally(()=>{deferredOfflinePrefetchPromise=null;});
 return deferredOfflinePrefetchPromise;
}
self.addEventListener('message',event=>{
 if(event.data?.type!=='SMV_CALENDAR_PREFETCH_OFFLINE')return;
 event.waitUntil(prefetchDeferredOfflinePack().catch(error=>{
  console.warn('SMV Calendar background offline pack is incomplete; it will retry on a later visit.',error);
 }));
});
async function preservePreviousOfflineCore(target){
  const names=(await caches.keys()).filter(name=>name.startsWith('smv-horoscope-offline-')&&name!==OFFLINE_CACHE).reverse();
  for(const name of names){
    const source=await caches.open(name);
    for(const request of await source.keys()){
      if(request.method!=='GET')continue;
      const url=new URL(request.url);
      if(!/\.(?:se1|wasm|data)$/i.test(url.pathname))continue;
      if(await target.match(request))continue;
      const response=await source.match(request);
      if(response?.ok)await target.put(request,response.clone());
    }
  }
}

async function cacheCore(concurrency=6,{skipDeferred=false}={}){
 await preservePreviousOfflineCore(await caches.open(OFFLINE_CACHE));
 const c=await caches.open(CACHE);let i=0;const failures=[];
 const job=async()=>{while(i<CORE.length){
  const path=CORE[i++];if(skipDeferred&&DEFERRED_ASSETS.has(path))continue;const url=cacheURL(path);
  const versionedSwissCode=isCalendarSwissRuntimeCode(new URL(url));
  const request=versionedSwissCode?calendarSwissRuntimeCacheRequest(url):new Request(url,{cache:'reload'});
  const cacheKey=request.url;
  const target=isIndiaPlaceCachePath(path)?await caches.open(LOCATION_CACHE):(path.includes('/offline/')?await caches.open(OFFLINE_CACHE):c);
  const canReusePriorShellAsset=!path.includes('/offline/')&&!versionedSwissCode;
  const exactSaved=await target.match(request);
  let saved=exactSaved||(versionedSwissCode?null:await target.match(url,{ignoreSearch:true}))||
   (canReusePriorShellAsset?await caches.match(url,{ignoreSearch:true}):null);
  if(saved?.ok)await target.put(cacheKey,fixed(cacheKey,saved));
  if(exactSaved?.ok&&/\.(?:se1|wasm|data)$/i.test(new URL(url).pathname))continue;
  try{
   const response=await fetchWithTimeout(request,path.endsWith('.se1')?25000:(path.includes('/offline/')?12000:10000));
   if(response?.ok)await target.put(cacheKey,fixed(cacheKey,response));
   else if(REQUIRED_CORE.has(path)&&!saved)failures.push(path+' (HTTP '+(response?.status||'unknown')+')');
  }catch(error){
   // Keep the complete cached shell/calculation set when online refresh is slow.
   if(REQUIRED_CORE.has(path)&&!saved)failures.push(path+' ('+String(error?.message||error)+')');
  }
 }};
 await Promise.all(Array.from({length:Math.min(concurrency,CORE.length)},job));
 if(failures.length)throw new Error('Required Calendar offline assets failed to cache: '+failures.join(', '));
}
self.addEventListener('install',e=>e.waitUntil(cacheCore(6,{skipDeferred:true}).then(()=>self.skipWaiting())));
async function preserveCachedIndiaPlaces(target){
 const locationTarget=await caches.open(LOCATION_CACHE);
 const oldNames=(await caches.keys()).filter(name=>name.startsWith('smv-calendar-')&&name!==CACHE);
 for(const name of oldNames){
  const source=await caches.open(name);
  for(const request of await source.keys()){
   const pathname=new URL(request.url).pathname;
   if(!/\/offline\/places\/india\/[^/]+\.json$/.test(pathname))continue;
   if(await locationTarget.match(request))continue;
   const response=await source.match(request);
   if(response)await locationTarget.put(request,response);
  }
 }
}
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const target=await caches.open(CACHE);
 // Copy previously downloaded Calendar screens before retiring the old shell.
 // Current release assets already in CACHE take precedence over migrated files.
 await preservePreviousCalendarAssets(target);
 // Keep India place shards in their dedicated shared cache across releases.
 await preserveCachedIndiaPlaces(target);
 for(const k of await caches.keys())if(k.startsWith('smv-calendar-')&&k!==CACHE)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const u=new URL(e.request.url);
 if(u.origin!==self.location.origin)return;
 // Astronomy/WASM and shared place assets always use their dedicated cache
 // before attempting any network refresh.
 if(isSharedOfflineAsset(u)){
  e.respondWith((async()=>{
   const placeAsset=isIndiaPlaceAsset(u);
   const versionedSwissCode=isCalendarSwissRuntimeCode(u);
   const target=await caches.open(placeAsset?LOCATION_CACHE:OFFLINE_CACHE);
   const swissRuntimeKey=versionedSwissCode?calendarSwissRuntimeCacheRequest(u):null;
   const versionedShard=/\/offline\/places\/india\/[^/]+\.json$/i.test(u.pathname)&&u.searchParams.has('v');
   const hit=versionedSwissCode?await target.match(swissRuntimeKey):
    await target.match(e.request)||(!versionedShard?
     await target.match(e.request,{ignoreSearch:true})||await target.match(u.pathname,{ignoreSearch:true}):null);
   if(hit){
    if(!versionedShard)refreshCachedAssetInBackground(e,e.request,target,u,placeAsset?LOCATION_CACHE:OFFLINE_CACHE,swissRuntimeKey);
    return fixed(u.href,hit);
   }
   try{
    const response=await fetch(e.request,{cache:'no-store'});
    if(response?.ok){
     const cacheKey=swissRuntimeKey||(versionedShard?e.request:new Request(u.origin+u.pathname));
     await target.put(cacheKey,fixed(cacheKey.url,response));
     return fixed(u.href,response);
    }
    return response||new Response('Shared SMV offline calculation asset is not cached.',{status:503});
   }catch(_){
    return new Response('Shared SMV offline calculation asset is not cached. Reconnect once to complete the first download.',{
     status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}
    });
   }
  })());
  return;
 }
 // Account, authentication, wallet, booking, consultation and payment APIs
 // remain online-only and are never returned from a static offline cache.
 if(isCalendarRuntimeAsset(u)){
  e.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   const cacheKey=new Request(u.origin+u.pathname);
   const saved=await cache.match(e.request)||await cache.match(cacheKey,{ignoreSearch:true})||await caches.match(cacheKey,{ignoreSearch:true});
   if(saved){
    refreshCachedAssetInBackground(e,e.request,cache,u,CACHE,cacheKey);
    return fixed(u.href,saved);
   }
   try{
    const network=await fetch(e.request,{cache:'no-store'});
    if(network?.ok){
     const fresh=fixed(u.href,network);
     await cache.put(cacheKey,fresh.clone());
     return fresh;
    }
    if(network)return network;
   }catch(_){}
   return new Response('SMV CALENDAR runtime module is unavailable.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  })());
  return;
 }
 if(!isStaticPresentationRequest(e.request,u))return;
 if(e.request.mode==='navigate'){
  const scopePath=new URL(self.registration.scope).pathname;
  if(!u.pathname.startsWith(scopePath))return;
  const requestedPath=u.pathname.slice(scopePath.length).replace(/^\/+/, '');
  const relativePath=!requestedPath?'index.html':
   (requestedPath==='admin'||requestedPath==='admin/'?'admin.html':
    (requestedPath==='index'||requestedPath==='index/'?'index.html':requestedPath));
  const cacheKey=cacheURL('./'+relativePath);
  e.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   // Serve the last verified Calendar shell immediately. Refresh it in the
   // background so slow/offline networks never hold up Calendar navigation.
   const hit=await cache.match(cacheKey);
   if(hit){
    refreshCachedAssetInBackground(e,e.request,cache,u,CACHE,new Request(cacheKey));
    return fixed(u.href,hit);
   }
   try{
    const response=await fetchWithTimeout(e.request,1800);
    if(response?.ok){
     const fresh=fixed(u.href,response);
     await cache.put(cacheKey,fresh.clone());
     return fresh;
    }
    if(response)return response;
   }catch(_){}
   return new Response(relativePath==='admin.html'?'SMV CALENDAR Admin page is not cached. Reconnect once to update Calendar offline files.':'SMV CALENDAR offline page is not cached.',{
    status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}
   });
  })());
  return;
 }
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const versionedShard=/\/offline\/places\/india\/[^/]+\.json$/i.test(u.pathname)&&u.searchParams.has('v');
  const hit=await cache.match(e.request)||(!versionedShard?
   await cache.match(e.request,{ignoreSearch:true})||await caches.match(e.request,{ignoreSearch:true}):await caches.match(e.request));
  if(hit){
   if(!versionedShard)refreshCachedAssetInBackground(e,e.request,cache,u,CACHE);
   return fixed(u.href,hit);
  }
  try{
   const response=await fetch(e.request,{cache:'no-store'});
   if(response?.ok){
    await cache.put(versionedShard?e.request:new Request(u.origin+u.pathname),fixed(u.href,response));
    return fixed(u.href,response);
   }
   if(response)return response;
  }catch(_){}
  return new Response('SMV CALENDAR offline asset is not cached.',{
   status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}
  });
 })());
});
