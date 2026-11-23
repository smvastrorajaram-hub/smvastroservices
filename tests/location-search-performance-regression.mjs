import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [
  engine,offline,bridge,homepage,question,horoscope,calendar,admin,legacy,
  astroSw,horoscopeSw,calendarSw,astroApk,horoCalendarApk,apkTriggerTest
]=await Promise.all([
  read('public/horoscope/offline/places/location-search.mjs'),
  read('public/horoscope/offline/places/place-search.mjs'),
  read('public/horoscope/location-search-online-offline.js'),
  read('public/main-location-search.js'),
  read('public/question-place-search.mjs'),
  read('public/horoscope/horoscope-form.js'),
  read('public/horoscope/daily-calendar.mjs'),
  read('public/horoscope/prediction-admin-workbench.mjs'),
  read('main-location-search.js'),
  read('public/sw.js'),
  read('public/horoscope/sw.js'),
  read('public/horoscope/calendar/sw.js'),
  read('.github/workflows/build-smv-astro-production-apk.yml'),
  read('.github/workflows/build-smv-horoscope-calendar-production-apks.yml'),
  read('test/android-cache-release-build-triggers.test.mjs')
]);

assert.match(engine,/REMOTE_TIMEOUT_MS=1500/,'GeoNames must be bounded so it cannot hold up offline results.');
assert.match(engine,/searchOfflinePlaces\(q,max\)/,'Offline India data must be searched for each query.');
assert.match(engine,/searchGlobalPlaces\(q,max\)/,'Worldwide offline data must be searched for each query.');
assert.match(engine,/const globalTask=/,'Global offline lookup starts independently.');
assert.match(engine,/fetchOnline\(q,max,language,backend,signal\)/,'Worldwide GeoNames is also queried when online.');
assert.match(engine,/const offlineTask=/,'Offline lookup starts independently.');
assert.match(engine,/const onlineTask=/,'Online lookup starts independently.');
assert.match(engine,/Promise\.allSettled\(\[offlineTask,onlineTask,globalTask\]\)/,'All three providers settle independently.');
assert.match(engine,/onUpdate\?\.\(rows/,'Later provider results must refresh the visible list.');
assert.match(engine,/locationSource:'online'/,'Online results must identify their source.');
assert.match(engine,/locationSource:'offline'/,'Offline results must identify their source.');
assert.match(engine,/REMOTE_CACHE_TTL_MS=60_000/,'Repeated online prefixes should use a short-lived in-memory cache.');
assert.match(offline,/export async function searchPlaces\(q,limit=12\)/,'Existing offline India search remains the source of truth.');
assert.match(offline,/prefixCandidates/,'Offline prefix candidate narrowing remains enabled.');

assert.match(bridge,/searchLocationSuggestions\(q/,'Shared browser adapter must use the concurrent engine.');
assert.match(bridge,/onUpdate/,'Shared browser adapter exposes incremental updates.');
assert.match(bridge,/window\.__smvResolvePlaceTimezone/,'Selected-place timezone resolution remains available.');
assert.doesNotMatch(bridge,/nominatim\.openstreetmap\.org/i,'No public Nominatim autocomplete.');

const uiChecks=[
  ['SMV ASTRO homepage',homepage,/onUpdate/],
  ['Question and consultation forms',question,/onUpdate/],
  ['Horoscope birth place',horoscope,/const update=rows=>/],
  ['Calendar place',calendar,/const update=rows=>/],
  ['Admin prediction workbench',admin,/const update=places=>/],
  ['Legacy root homepage copy',legacy,/const update=rows=>/]
];
for(const [label,source,pattern] of uiChecks){
  assert.match(source,pattern,label+' must display provider results incrementally.');
  assert.match(source,/65\)/,label+' debounce must stay within 65 ms.');
}
assert.match(question,/searchLocationSuggestions/,'Question form must use the same shared search engine.');
assert.match(homepage,/location-search\.mjs/,'ASTRO homepage must use the same shared search engine.');
assert.match(legacy,/location-search\.mjs/,'Root homepage copy must use the same shared search engine.');

for(const [label,source,path] of [
  ['SMV ASTRO',astroSw,'./horoscope/offline/places/location-search.mjs'],
  ['SMV HOROSCOPE',horoscopeSw,'./offline/places/location-search.mjs'],
  ['SMV CALENDAR',calendarSw,'../offline/places/location-search.mjs']
]){
  assert.ok(source.includes(path),label+' service worker must cache the shared search engine.');
}
assert.match(astroApk,/public\/horoscope\/offline\/places\/location-search\.mjs/,'SMV ASTRO APK changes must include shared search changes.');
assert.match(horoCalendarApk,/public\/horoscope\/offline\/places\/location-search\.mjs/,'HOROSCOPE/CALENDAR APK changes must include shared search changes.');
assert.match(apkTriggerTest,/public\/horoscope\/offline\/places\/location-search\.mjs/,'APK trigger regression must track the shared search engine.');

console.log(JSON.stringify({pass:true,checks:uiChecks.length+29,scope:'all location-search entry points'}));
