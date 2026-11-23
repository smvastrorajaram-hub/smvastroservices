/* SMV HOROSCOPE service worker — offline-first UI + local calculation assets.
   Cached UI/core assets are served immediately; online refresh never blocks local calculations.
   Authentication, published Firestore refresh, account data and online services stay network-only.
   Location lookup keeps its existing GeoNames + India-offline behavior.
*/
const IS_PAGES_DEV_HOST = self.location.hostname === 'smvastroservices.pages.dev' || self.location.hostname.endsWith('.smvastroservices.pages.dev') || self.location.hostname === 'localhost' || self.location.hostname === '127.0.0.1';
const SMV_CACHE_RELEASE = IS_PAGES_DEV_HOST ? 'smv-55fa703f81ed9354' : 'smv-6df97f0c1d22f022';
const OFFLINE_CACHE='smv-horoscope-offline';
const LOCATION_CACHE='smv-shared-india-places';
const SHELL_CACHE='smv-horoscope-shell-'+SMV_CACHE_RELEASE;
const RUNTIME_REVISION = IS_PAGES_DEV_HOST ? 'v286-naelos-bphs-effective-lahiri-20261121' : 'v280-naelos-bphs-effective-lahiri-20261121';
const PAGES_DEV_HELPER_FILES=IS_PAGES_DEV_HOST?['../pages-dev-host-independence.js','../pages-dev-apk-pwa-icons.js']:[];

const CORE=[
  './','./index.html','./calendar/calendar-rasi-palan.mjs','./calendar/calendar-rasi-palan.css',
  './horoscope.css','./chart-style.css','./marriage-basic-report.css',
  './horoscope-readings.css','./smv-ui.css',
  './v358-result-layout.css','./v359-symmetric-gutters.css',
  './manifest-en.webmanifest','./manifest-ta.webmanifest',
  './assets/pwa-horoscope-192.svg','./assets/pwa-horoscope-512.png','./assets/pwa-horoscope-maskable-192.svg','./assets/pwa-horoscope-maskable.svg',
  './assets/android-app-icon-horoscope.svg','./assets/android-app-icon-horoscope-source.png',
  './assets/favicon-horoscope.png','./assets/favicon-horoscope.ico',
  './android-apk-download.mjs','./android-apk-icons.css',
  './assets/smv-horoscope-website.webp','./assets/smv-horoscope-header-logo.png',
  ...PAGES_DEV_HELPER_FILES,'./report-identity.js','./boot.mjs','./horoscope-auth.mjs','./report-store.mjs',
  './chart-style.js','./config.js','./d9-reading.js','./marriage-matching.js',
  './marriage-basic-report.mjs','./matching-timeline.mjs','./d1-15-year-reading.mjs',
  './report-print.js','./report-print.css','./report-cover-dynamic.js','./report-cover-professional.css',
  './saved-compat.mjs','./prediction-rules-published.js','./prediction-rule-engine.js',
  './prediction-rules-sync.mjs','./prediction-admin.mjs','./prediction-admin-workbench.mjs',
  './horoscope.js','./prediction-online.js','./horoscope-translations.js','./tamil-day-classifications.mjs',
  './horoscope-language.js','./location-search-online-offline.js',
  './horoscope-details.js','./horoscope-form.js','./birth-offset-live.mjs','./subha-janana.mjs',
  './android-apk-download.mjs','./pwa.js',
  './horoscope-life-engine.js','./horoscope-judgement-engine.js',
  './integrated.js','./d1-time-reading.js','./prediction-synthesis.js',
  './offline/offline-engine.mjs','./offline/server-wrapper.browser.mjs',
  './offline/true-bphs-naelos-engine.browser.bundle.mjs',
  './offline/naelos-data/manifest.json',
  './offline/naelos-data/ne-1700.bin','./offline/naelos-data/ne-1800.bin',
  './offline/naelos-data/ne-1900.bin','./offline/naelos-data/ne-2000.bin',
  './offline/naelos-data/ne-2100.bin','./offline/naelos-data/ne-2200.bin',
  './offline/naelos-data/ne-2300.bin','./offline/naelos-data/ne-2400.bin',
  './offline/swiss_vedic.browser.mjs','./offline/wasm-provider.mjs',
  './offline/transit_panchang.browser.mjs','./offline/astro_advanced.browser.mjs',
  './offline/dasa_engine.browser.mjs','./offline/pvr-longevity-sodhya-timing.browser.mjs',
  './offline/cg-rajan-ayurdaya-pinda.browser.mjs','./offline/cg-rajan-ayurdaya-research.browser.mjs',
  './offline/bv-raman-ayurdaya-report.browser.mjs','./offline/bv-raman-hpa-ayurdaya-combined.browser.mjs',
  './offline/bv-raman-ashtakavarga-ayurdaya.browser.mjs','./offline/bv-raman-ishta-kashta.browser.mjs',
  './offline/bv-raman-shadbala.browser.mjs','./offline/cg-rajan-jathaka-kanitham-shadbala.browser.mjs',
  './offline/bphs-cheshta-swiss-orbital-research.browser.mjs','./offline/bphs-shadbala-rectification.browser.mjs',
  './offline/bphs-sputa-drishti.browser.mjs','./offline/bphs-swiss-solar-cheshta.browser.mjs',
  './offline/classical-shodhana.browser.mjs','./offline/saura-classical-mean-motion.browser.mjs',
  './offline/saura-classical-tabular-jya.browser.mjs','./offline/saura-classical-true-longitude.browser.mjs',
  './offline/saura-natal-five-cheshta.browser.mjs','./offline/uttara-kalamrita-ayurdaya.browser.mjs',
  './offline/uttara-kalamrita-shadbala.browser.mjs','./offline/uttara-kalamrita-six-bala.browser.mjs',
  './offline/places/timezone.mjs','./offline/places/tz-boundary-lookup.mjs',
  './offline/vendor/smv-swisseph-local.mjs',
  './offline/vendor/wasm/swisseph.mjs','./offline/vendor/wasm/swisseph.js',
  './offline/vendor/wasm/swisseph.wasm','./offline/vendor/wasm/swisseph.data',
  './offline/places/place-search.mjs','./offline/places/location-search.mjs','./offline/places/global-place-search.mjs','./offline/places/global-manifest.json','./offline/places/global-countries.json','./offline/places/place-display.mjs','./offline/places/tamil-transliteration.mjs',
  './offline/places/india-manifest.json'
];

const REQUIRED_CORE=new Set([
  ...PAGES_DEV_HELPER_FILES,
  './index.html','./horoscope.css','./boot.mjs','./horoscope.js','./calendar/calendar-rasi-palan.mjs','./calendar/calendar-rasi-palan.css',
  './assets/pwa-horoscope-192.svg','./assets/pwa-horoscope-512.png','./assets/pwa-horoscope-maskable-192.svg','./assets/pwa-horoscope-maskable.svg',
  './assets/android-app-icon-horoscope.svg','./assets/android-app-icon-horoscope-source.png',
  './assets/favicon-horoscope.png','./assets/favicon-horoscope.ico',
  './android-apk-download.mjs','./android-apk-icons.css',
  './assets/smv-horoscope-website.webp','./assets/smv-horoscope-header-logo.png',
  './marriage-matching.js','./marriage-basic-report.mjs','./matching-timeline.mjs',
  './d1-15-year-reading.mjs',
  './offline/offline-engine.mjs','./offline/server-wrapper.browser.mjs',
  './offline/true-bphs-naelos-engine.browser.bundle.mjs',
  './offline/naelos-data/manifest.json',
  './offline/naelos-data/ne-1700.bin','./offline/naelos-data/ne-1800.bin',
  './offline/naelos-data/ne-1900.bin','./offline/naelos-data/ne-2000.bin',
  './offline/naelos-data/ne-2100.bin','./offline/naelos-data/ne-2200.bin',
  './offline/naelos-data/ne-2300.bin','./offline/naelos-data/ne-2400.bin',
  './offline/swiss_vedic.browser.mjs','./offline/wasm-provider.mjs',
  './offline/transit_panchang.browser.mjs','./offline/astro_advanced.browser.mjs',
  './offline/dasa_engine.browser.mjs','./offline/pvr-longevity-sodhya-timing.browser.mjs',
  './offline/cg-rajan-ayurdaya-pinda.browser.mjs','./offline/cg-rajan-ayurdaya-research.browser.mjs',
  './offline/bv-raman-ayurdaya-report.browser.mjs','./offline/bv-raman-hpa-ayurdaya-combined.browser.mjs',
  './offline/bv-raman-ashtakavarga-ayurdaya.browser.mjs','./offline/bv-raman-ishta-kashta.browser.mjs',
  './offline/bv-raman-shadbala.browser.mjs','./offline/cg-rajan-jathaka-kanitham-shadbala.browser.mjs',
  './offline/bphs-cheshta-swiss-orbital-research.browser.mjs','./offline/bphs-shadbala-rectification.browser.mjs',
  './offline/bphs-sputa-drishti.browser.mjs','./offline/bphs-swiss-solar-cheshta.browser.mjs',
  './offline/classical-shodhana.browser.mjs','./offline/saura-classical-mean-motion.browser.mjs',
  './offline/saura-classical-tabular-jya.browser.mjs','./offline/saura-classical-true-longitude.browser.mjs',
  './offline/saura-natal-five-cheshta.browser.mjs','./offline/uttara-kalamrita-ayurdaya.browser.mjs',
  './offline/uttara-kalamrita-shadbala.browser.mjs','./offline/uttara-kalamrita-six-bala.browser.mjs',
  './offline/places/timezone.mjs','./offline/places/tz-boundary-lookup.mjs',
  './location-search-online-offline.js','./offline/places/place-search.mjs','./offline/places/location-search.mjs','./offline/places/place-display.mjs','./offline/places/tamil-transliteration.mjs','./offline/places/india-manifest.json',
  './offline/vendor/smv-swisseph-local.mjs',
  './offline/vendor/wasm/swisseph.mjs','./offline/vendor/wasm/swisseph.wasm',
  './offline/vendor/wasm/swisseph.data'
]);

const ONLINE_ONLY_ROOTS=new Set([
  'api','auth','wallet','payment','payments','razorpay','session','sessions',
  'booking','bookings','consultation','consultations','notification','notifications',
  'email','account','profile','firebase','firestore','functions'
]);

function isOfflineAsset(url){
  if(url.origin!==self.location.origin)return false;
  const scopePath=new URL(self.registration.scope).pathname;
  return url.pathname.startsWith(scopePath+'offline/');
}

function isOnlineOnlyRequest(url){
  const scopePath=new URL(self.registration.scope).pathname;
  const relative=url.pathname.startsWith(scopePath)?url.pathname.slice(scopePath.length):url.pathname;
  const first=relative.toLowerCase().split('/').filter(Boolean)[0]||'';
  if(ONLINE_ONLY_ROOTS.has(first))return true;
  return [...url.searchParams.keys()].some(key=>/^(?:token|access_token|id_token|auth|uid|userid|sessionid|bookingid|paymentid|orderid|customerid|wallet|email|phone)$/i.test(key));
}

function isStaticPresentationRequest(req,url){
  if(url.origin!==self.location.origin||isOnlineOnlyRequest(url))return false;
  if(req.mode==='navigate')return true;
  return /\.(?:html?|css|js|mjs|json|webmanifest|png|jpe?g|webp|gif|svg|ico|avif|woff2?|ttf|otf|wasm|data)$/.test(url.pathname.toLowerCase());
}

const cacheURL=path=>new URL(path,self.registration.scope).href;
const backgroundRefreshes=new Set();
function refreshCachedAssetInBackground(event,request,cache,url,cacheName){
  const key=cacheName+'|'+url.pathname;
  if(backgroundRefreshes.has(key))return;
  const cacheKey=new Request(new URL(url.pathname,self.location.origin).href);
  const task=fetch(request,{cache:'no-store'})
    .then(async response=>{if(response?.ok)await cache.put(cacheKey,response.clone());})
    .catch(()=>{})
    .finally(()=>backgroundRefreshes.delete(key));
  backgroundRefreshes.add(key);
  try{event.waitUntil(task);}catch(_){}
}
async function fetchWithTimeout(request,timeoutMs=1800){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{return await fetch(request,{cache:'no-store',signal:controller.signal});}
  finally{clearTimeout(timer);}
}
async function preservePreviousHoroscopeShell(target){
  const retained=new Set([OFFLINE_CACHE,SHELL_CACHE,LOCATION_CACHE]);
  const names=(await caches.keys()).filter(name=>name.startsWith('smv-horoscope-')&&!retained.has(name));
  for(const name of names){
    const source=await caches.open(name);
    for(const request of await source.keys()){
      if(request.method!=='GET')continue;
      const url=new URL(request.url);
      if(!isStaticPresentationRequest(request,url)||isOfflineAsset(url))continue;
      if(await target.match(request))continue;
      const response=await source.match(request);
      if(response?.ok)await target.put(request,response.clone());
    }
  }
}

function isIndiaPlaceAsset(url){return url.origin===self.location.origin&&url.pathname.includes('/offline/places/');}

async function prefetchGlobalPlaceShards(target,manifestPath,shardDirectory,countriesPath){
 const manifestUrl=new URL(manifestPath,self.registration.scope).href;
 let response=null,freshManifest=false;
 try{const fresh=await fetch(new Request(manifestUrl,{cache:'reload'}),{cache:'no-store'});if(fresh?.ok){response=fresh;freshManifest=true;}}catch(_){}
 if(!response)response=await target.match(manifestUrl);
 if(!response?.ok)throw new Error('Global offline location manifest could not be downloaded or restored.');
 const manifest=await response.clone().json(),entries=Object.entries(manifest?.shards||{});
 if(entries.length<20||Number(manifest.records)<10000||Number(manifest.countries)<200)throw new Error('Global offline location manifest is incomplete.');
 const version=encodeURIComponent(String(manifest.version||''));
 let next=0;const failures=[];
 async function worker(){
  while(next<entries.length){
   const [key,metadata]=entries[next++],file=String(metadata?.file||'');
   if(!/^[a-z]+\.json$/.test(file)){failures.push(String(key)+': invalid global shard filename');continue;}
   const url=new URL(shardDirectory+encodeURIComponent(file)+'?v='+version,self.registration.scope).href;
   const request=new Request(url,{cache:'reload'}),current=await target.match(request).catch(()=>null);
   if(current?.ok)continue;
   let saved=false,lastError=null;
   for(let attempt=0;attempt<2&&!saved;attempt++){
    try{const result=await fetch(request,{cache:'no-store'});if(!result?.ok)throw new Error('HTTP '+(result?.status||'unavailable'));
     await target.put(request,result.clone());if(!(await target.match(request))?.ok)throw new Error('Cache Storage verification failed');saved=true;
    }catch(error){lastError=error;}
   }
   if(!saved)failures.push(file+' ('+String(lastError?.message||lastError||'download failed')+')');
  }
 }
 await Promise.all([worker(),worker()]);
 const countriesUrl=new URL(countriesPath,self.registration.scope).href;
 let countriesResponse=null,freshCountries=false;
 try{const fresh=await fetch(new Request(countriesUrl,{cache:'reload'}),{cache:'no-store'});if(fresh?.ok){countriesResponse=fresh;freshCountries=true;}}catch(_){}
 if(!countriesResponse)countriesResponse=await target.match(countriesUrl);
 if(!countriesResponse?.ok)failures.push('global-countries.json');
 if(failures.length)throw new Error('Global offline location pack incomplete: '+failures.length+' assets failed: '+failures.slice(0,8).join(', '));
 if(freshManifest)await target.put(manifestUrl,response.clone());
 if(freshCountries)await target.put(countriesUrl,countriesResponse.clone());
 console.info('SMV global offline place pack verified:',manifest.records,'places across',manifest.countries,'countries; compressed bytes:',manifest.compressedBytes);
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

async function cacheCore(concurrency=6){
  let index=0;
  const failures=[];
  const jobs=Array.from({length:Math.min(concurrency,CORE.length)},async()=>{
    while(index<CORE.length){
      const path=CORE[index++],request=new Request(cacheURL(path),{cache:'reload'});
      const target=path.startsWith('./offline/places/')?await caches.open(LOCATION_CACHE):await caches.open(path.startsWith('./offline/')?OFFLINE_CACHE:SHELL_CACHE);
      let saved=await target.match(request,{ignoreSearch:true})||await caches.match(request,{ignoreSearch:true});
      if(saved?.ok)await target.put(request,saved.clone());
      try{
        const response=await fetchWithTimeout(request,1800);
        if(response?.ok)await target.put(request,response.clone());
        else if(REQUIRED_CORE.has(path)&&!saved)failures.push(path+' (HTTP '+(response?.status||'unknown')+')');
      }catch(error){
        // Reuse already downloaded code/WASM if the online refresh is slow.
        if(REQUIRED_CORE.has(path)&&!saved)failures.push(path+' ('+String(error?.message||error)+')');
      }
    }
  });
  await Promise.all(jobs);
  if(failures.length)throw new Error('Required Horoscope offline UI/calculation assets failed to cache: '+failures.join(', '));
}

self.addEventListener('install',event=>{
  event.waitUntil(cacheCore(6).then(async()=>prefetchIndiaPlaceShards(await caches.open(LOCATION_CACHE),'./offline/places/india-manifest.json','./offline/places/india/')).then(async()=>prefetchGlobalPlaceShards(await caches.open(LOCATION_CACHE),'./offline/places/global-manifest.json','./offline/places/global/','./offline/places/global-countries.json')).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const current=await caches.open(SHELL_CACHE);
    // Retain lazy-loaded presentation assets across shell releases. The freshly
    // installed release wins for assets it already downloaded.
    await preservePreviousHoroscopeShell(current);
    const retained=new Set([OFFLINE_CACHE,SHELL_CACHE]);
    const keys=await caches.keys();
    await Promise.all(keys
      .filter(name=>name.startsWith('smv-horoscope-')&&!retained.has(name))
      .map(name=>caches.delete(name)));
    await self.clients.claim();
    // Do not reload open report/forms or disturb saved work during activation.
  })());
});

self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin)return;

  // Local astronomy/WASM and place-index files are returned from their
  // dedicated caches immediately. Versioned India shards stay exact-version.
  if(isOfflineAsset(url)){
    event.respondWith((async()=>{
      const locationAsset=isIndiaPlaceAsset(url);
      const cache=await caches.open(locationAsset?LOCATION_CACHE:OFFLINE_CACHE);
      const versionedShard=/\/offline\/places\/(?:india|global)\/[^/]+\.json$/i.test(url.pathname)&&url.searchParams.has('v');
      const saved=await cache.match(req)||(!versionedShard?
        await cache.match(req,{ignoreSearch:true})||await cache.match(url.pathname,{ignoreSearch:true}):null);
      if(saved){
        if(!versionedShard)refreshCachedAssetInBackground(event,req,cache,url,locationAsset?LOCATION_CACHE:OFFLINE_CACHE);
        return saved;
      }
      try{
        const network=await fetch(req,{cache:'no-store'});
        if(network?.ok){
          await cache.put(versionedShard?req:new Request(new URL(url.pathname,self.location.origin).href),network.clone());
          return network;
        }
        return network||new Response('Offline calculation asset is unavailable.',{status:503});
      }catch(_){
        return new Response('Offline calculation asset is unavailable.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
      }
    })());
    return;
  }

  // User-specific/authentication/account and finance requests stay network-only.
  // Previously downloaded screen files are cache-first; refresh does not hold
  // up navigation, JavaScript imports or offline calculation startup.
  if(!isStaticPresentationRequest(req,url))return;
  event.respondWith((async()=>{
    const cache=await caches.open(SHELL_CACHE);
    const saved=await cache.match(req,{ignoreSearch:true})||
      await cache.match(url.pathname,{ignoreSearch:true});
    if(saved){
      refreshCachedAssetInBackground(event,req,cache,url,SHELL_CACHE);
      return saved;
    }
    try{
      const network=await fetch(req,{cache:'no-store'});
      if(network?.ok){
        await cache.put(new Request(new URL(url.pathname,self.location.origin).href),network.clone());
        return network;
      }
      if(network)return network;
    }catch(_){}
    if(req.mode==='navigate'){
      const shell=await cache.match(cacheURL('./index.html'));
      if(shell)return shell;
    }
    return new Response('SMV HOROSCOPE offline screen asset is not cached. Reconnect once to complete the first load.',{
      status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}
    });
  })());
});
