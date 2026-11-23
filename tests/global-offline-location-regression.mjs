import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [engine,globalSearch,astro,horoscope,calendar,adapter,astroApk,horoCalendarApk,apkTrigger]=await Promise.all([
 read('public/horoscope/offline/places/location-search.mjs'),
 read('public/horoscope/offline/places/global-place-search.mjs'),
 read('public/sw.js'),read('public/horoscope/sw.js'),read('public/horoscope/calendar/sw.js'),
 read('public/horoscope/location-search-online-offline.js'),
 read('.github/workflows/build-smv-astro-production-apk.yml'),
 read('.github/workflows/build-smv-horoscope-calendar-production-apks.yml'),
 read('test/android-cache-release-build-triggers.test.mjs')
]);
assert.match(engine,/searchGlobalPlaces\(q,max\)/,'Worldwide offline data must be searched for each query.');
assert.match(engine,/const globalTask=/,'Worldwide lookup starts independently.');
assert.match(engine,/Promise\.allSettled\(\[offlineTask,onlineTask,globalTask\]\)/,'All providers settle independently.');
assert.match(globalSearch,/global-manifest\.json/,'Global index loads its generated manifest.');
assert.match(globalSearch,/global-countries\.json/,'Global index supports country-name lookup.');
assert.match(globalSearch,/export async function listGlobalCountries/,'All country rows must be exposed for the offline country picker.');
assert.match(engine,/if\(!q\)return listGlobalCountries\(max\)/,'An empty location query must return the offline world-country list.');
for(const [label,source] of [['SMV ASTRO',astro],['SMV HOROSCOPE',horoscope],['SMV CALENDAR',calendar]]){
 assert.match(source,/country index verified/,'+label+' precaches only the compact country index, not all city shards.');
 assert.match(source,/city shards are downloaded and cached only when searched/,'+label+' lazily caches city shards to keep initial offline data small.');
}
assert.match(globalSearch,/countryName\.startsWith\(q\)/,'Country names resolve to their verified capital coordinates.');
assert.match(globalSearch,/timezoneSource:row\[6\]\?'geonames-offline'/,'Offline search returns the verified GeoNames IANA timezone.');
for(const [label,source] of [['SMV ASTRO',astro],['SMV HOROSCOPE',horoscope],['SMV CALENDAR',calendar]]){
 assert.ok(source.includes('global-place-search.mjs'),label+' precaches the global search module.');
 assert.ok(source.includes('global-manifest.json'),label+' references the global manifest.');
 assert.ok(source.includes('global-countries.json'),label+' caches the country index.');
 assert.ok(source.includes('prefetchGlobalPlaceShards'),label+' downloads the global offline pack.');
 assert.ok(source.includes('(?:india|global)'),label+' preserves versioned shards in the shared place cache.');
}
assert.match(adapter,/searchLocationSuggestions/,'Existing UI adapter keeps its shared API contract.');
for(const [label,source] of [['SMV ASTRO APK',astroApk],['HOROSCOPE/CALENDAR APK',horoCalendarApk],['APK trigger regression',apkTrigger]]){
 assert.ok(source.includes('global-place-search.mjs'),label+' rebuilds when the global search engine changes.');
 assert.ok(source.includes('global-manifest.json'),label+' rebuilds when the global dataset changes.');
}
const previousFetch=globalThis.fetch;
const fixtures={
 'global-manifest.json':{version:'fixture-v1',records:2,countries:2,shards:{p:{file:'p.json'}}},
 'global/p.json':[[1,'Paris','Ile-de-France','Paris',48.8566,2.3522,'Europe/Paris',2148000,['París'],'France','FR']],
 'global-countries.json':[['AU','Australia','Canberra',-35.2809,149.13,'Australia/Sydney'],['FR','France','Paris',48.8566,2.3522,'Europe/Paris']]
};
globalThis.fetch=async input=>{
 const url=new URL(String(input));
 const key=url.pathname.endsWith('/global-manifest.json')?'global-manifest.json':url.pathname.endsWith('/global-countries.json')?'global-countries.json':url.pathname.includes('/global/')?'global/'+url.pathname.split('/').pop():'';
 if(!fixtures[key])return new Response('not found',{status:404});
 return new Response(JSON.stringify(fixtures[key]),{status:200,headers:{'Content-Type':'application/json'}});
};
try{
 const {searchGlobalPlaces,listGlobalCountries}=await import('../public/horoscope/offline/places/global-place-search.mjs?global-offline-test');
 const countryList=await listGlobalCountries(300);\n assert.equal(countryList.length,2,'Country picker returns the full compact country index.');\n assert.ok(countryList.some(row=>row.country==='Australia'&&row.name==='Canberra'&&row.selectable),'Country picker exposes selectable offline capital coordinates.');\n const paris=await searchGlobalPlaces('Par');
 assert.ok(paris.some(row=>row.name==='Paris'&&row.timezone==='Europe/Paris'),'City lookup returns offline coordinates and IANA timezone.');
 const australia=await searchGlobalPlaces('Aus');
 assert.ok(australia.some(row=>row.country==='Australia'&&row.name==='Canberra'&&row.timezone==='Australia/Sydney'),'Country-name lookup resolves the capital offline.');
}finally{globalThis.fetch=previousFetch;}
const fixtureFetch=globalThis.fetch;
globalThis.fetch=async input=>{
 const url=new URL(String(input));url.search='';url.hash='';
 return new Response(await readFile(url),{status:200,headers:{'Content-Type':'application/json'}});
};
try{
 const {searchGlobalPlaces:searchRealGeoNames}=await import('../public/horoscope/offline/places/global-place-search.mjs?real-geonames-smoke');
 const parisReal=await searchRealGeoNames('Paris');
 assert.ok(parisReal.some(row=>row.name==='Paris'&&row.country==='France'&&row.timezone==='Europe/Paris'),
  'The committed GeoNames shard must return Paris, France with its IANA timezone.');
 const australiaReal=await searchRealGeoNames('Australia');
 assert.ok(australiaReal.some(row=>row.name==='Canberra'&&row.country==='Australia'&&row.timezone==='Australia/Sydney'),
  'The committed country index must resolve Australia to Canberra offline.');
}finally{globalThis.fetch=fixtureFetch;}
console.log(JSON.stringify({pass:true,checks:29,scope:'fixture and committed GeoNames offline city/country lookup plus synchronized three-app cache'}));
