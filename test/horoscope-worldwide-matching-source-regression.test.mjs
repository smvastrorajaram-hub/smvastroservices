import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const marriage = read('public/horoscope/marriage-matching.js');
const india = read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeIndiaPlaceSearch.java');
const worldwide = read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeWorldwidePlaceSearch.java');
const gradle = read('smvhoroscopeproduction/build.gradle');
const activity = read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
const workflow = read('.github/workflows/build-smv-horoscope-production-apk.yml');
const compactBuilder = read('scripts/build-native-compact-place-database.py');
const placeDatabase = read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativePlaceDatabase.java');
const verifyDatabase = read('scripts/verify-native-place-database.py');

test('Dina porutham uses the modulo-9 pass set and restores 17/27 across all 729 pairs', () => {
  assert.match(marriage, /\[0,2,4,6,8\]\.includes\(d%9\)/);
  const expectedDistances = new Set([2,4,6,8,9,11,13,15,17,18,20,22,24,26,27]);
  const pairCounts = new Map();
  let inspected = 0;
  let passed = 0;
  for (let bride = 0; bride < 27; bride++) {
    for (let groom = 0; groom < 27; groom++) {
      const distance = ((groom - bride + 27) % 27) + 1;
      const actual = [0, 2, 4, 6, 8].includes(distance % 9);
      assert.equal(actual, expectedDistances.has(distance), 'distance ' + distance);
      inspected++;
      if (actual) passed++;
      pairCounts.set(distance, (pairCounts.get(distance) || 0) + 1);
    }
  }
  assert.equal(inspected, 729);
  assert.equal(passed, 405);
  assert.equal(pairCounts.get(17), 27);
  assert.equal(pairCounts.get(27), 27);
});

test('Tamil Yoni names and numerology guard are present without undefined planet labels', () => {
  assert.match(marriage, /const YONI_TA=\[/);
  assert.match(marriage, /function yoniName\(index\)/);
  assert.match(marriage, /\$\{yoniName\(bi\)\} \/ \$\{yoniName\(gi\)\}/);
  assert.match(marriage, /B\.name>0&&G\.name>0/);
  assert.match(marriage, /planetLabel\(a\)/);
  assert.match(marriage, /P\[english\]\|\|english/);
  assert.doesNotMatch(marriage, /\$\{NUM_PLAN\[a\]\}/);
  assert.doesNotMatch(marriage, /உள்ளது — functional-lord refinement/);
  assert.doesNotMatch(marriage, /பெண் functional-lord refinement|ஆண் functional-lord refinement/);
});

test('Native India and Worldwide search use one compact indexed SQLite database', () => {
  assert.ok(india.includes('NativePlaceDatabase.search(context, NativePlaceDatabase.INDIA'));
  assert.ok(worldwide.includes('NativePlaceDatabase.search(context, NativePlaceDatabase.WORLDWIDE'));
  assert.ok(placeDatabase.includes('quick_suggestions'));
  assert.ok(placeDatabase.includes('search_terms'));
  assert.ok(placeDatabase.includes('term GLOB ?'));
  assert.ok(placeDatabase.includes('codepoints <= 2'));
  assert.ok(placeDatabase.includes('MIN(t.score)'));
  assert.ok(placeDatabase.includes('NativePlaceDatabase.prepare(getApplicationContext())') === false,
    'The database reader must stay independent from the Activity lifecycle');
  assert.ok(compactBuilder.includes('CREATE TABLE places'));
  assert.ok(compactBuilder.includes('CREATE TABLE search_terms'));
  assert.ok(compactBuilder.includes('CREATE TABLE quick_suggestions'));
  assert.ok(compactBuilder.includes('557995'));
  assert.ok(compactBuilder.includes('CC BY 4.0'));
  assert.ok(gradle.includes('buildNativeCompactPlaceDatabase'));
  assert.ok(gradle.includes('build-native-compact-place-database.py'));
  assert.ok(gradle.includes('generatedOfflinePlaceDatabaseAssets'));
  assert.doesNotMatch(gradle, /buildNativePlacePrefixIndexes|generatedOfflinePlacePrefixAssets/);
  assert.ok(workflow.includes('verify-native-place-database.py'));
  assert.ok(verifyDatabase.includes('PRAGMA integrity_check'));
  assert.ok(verifyDatabase.includes('all 51 retained India IDs'));
});

test('HOROSCOPE location autocomplete starts from first character and merges India with worldwide', () => {
  assert.ok(activity.includes('if (query.isEmpty())'));
  assert.ok(!activity.includes('query.length() < 2'), 'offline lookup must not wait for two characters');
  assert.ok(activity.includes('if (query.length() >= 2)'), 'online fallback remains debounced');
  assert.ok(activity.includes('locationHandler.postDelayed(pendingLocationSearch, 120L)'),
    'offline autocomplete coalesces rapid key events');
  assert.ok(activity.includes('indiaOfflineSearchTask.cancel(true)'));
  assert.ok(activity.includes('worldwideOfflineSearchTask.cancel(true)'));
  assert.ok(activity.indexOf('locationResultsScroll = new LocationResultsScrollView(this)')
    < activity.indexOf('LinearLayout coordinatesRow = new LinearLayout(this)'),
    'location suggestions must render above Latitude/Longitude');
  assert.ok(activity.includes('addBalancedOfflineLocationRows(merged, offlineLocationResults, worldwideOfflineLocationResults)'));
  assert.ok(activity.includes('addUniqueLocationRow(target, indiaRows.get(indiaIndex++))'));
  assert.ok(activity.includes('addUniqueLocationRow(target, worldwideRows.get(worldwideIndex++))'));
});

test('Horoscope build generates prefix indexes and verifies their complete APK coverage', () => {
  assert.ok(gradle.includes('tasks.register("expandOfflineWorldwidePlaceAssets")'));
  assert.ok(gradle.includes('buildNativePlacePrefixIndexes'));
  assert.ok(gradle.includes('prepareIndiaPlaceFallbackAssets'));
  assert.ok(gradle.includes('prepareWorldwidePlaceFallbackAssets'));
  assert.ok(gradle.includes('assets.srcDir(generatedOfflinePlacePrefixAssets.get().asFile)'));
  assert.ok(workflow.includes('indexedUniqueRecords'));
  assert.ok(workflow.includes('source_records == 557995'));
  assert.ok(workflow.includes('source_records >= 100000'),
    'worldwide GeoNames data changes over time, so compare against its generated manifest');
  assert.ok(workflow.includes('Full India P shard should not be packaged'));
  assert.ok(workflow.includes('horoscope-worldwide-matching-source-regression.test.mjs'));
});
test('D9 V308 and V337 APIs remain available and distinguish missing from derived evidence', () => {
  const d9Source = read('public/horoscope/d9-reading.js');
  runInThisContext(d9Source, {filename:'d9-reading.js'});
  const v337 = globalThis.SMVClassicalEvidenceV337;
  const v308 = globalThis.SMVD9V308;
  assert.equal(v308.version, 308);
  assert.equal(v337.version, 337);
  const chart = {chart:{
    lagna:{longitude:0},
    planets:[
      {name:'Venus',longitude:210},
      {name:'Sun',longitude:120},
      {name:'Moon',longitude:40}
    ]
  }};
  const facts = v308.facts(chart);
  assert.equal(facts.available, true);
  assert.equal(facts.deep, true);
  assert.equal(facts.lag, 0);
  assert.equal(facts.lord, 'Venus');
  assert.equal(facts.lordSign, 3);
  assert.equal(facts.lordHouse, 4);
  const analysis = v337.analyse(chart);
  assert.equal(analysis.version, 337);
  assert.equal(analysis.divisions[9].available, true);
  assert.equal(analysis.divisions[9].lag, 0);
  const absent = v308.facts({});
  assert.equal(absent.available, false);
  assert.equal(absent.deep, false);
  assert.match(v308.narrative({}, 'ta')[0], /நம்பகமான நிலை கிடைக்காததால்/);
});

test('Native HOROSCOPE retains all 51 named India records without exclusions', () => {
  const ids = [
    "9035086","11205650","6695237","6695239","6695240","6695241",
    "6695470","6695471","13156827","9035039","13286464","9035133",
    "6692790","13546249","6618685","6619486","6620387","6639646",
    "6639651","6691812","6692902","6695442","6695472","8335332",
    "8335335","8335337","8335338","6690278","6692809","12519656",
    "8986756","9035253","9035300","9035303","9035305","13156837",
    "8990035","9035677","9035091","9035092","12503657","13546269",
    "13546270","13546271","13546272","13546273","13546274","13645543",
    "13645544","13645545","13645546"
  ];
  assert.equal(ids.length, 51);
  assert.ok(compactBuilder.includes('INDIA_COUNT = 557995') === false,
    'The builder must account for all canonical India rows, not filter this list');
  assert.ok(verifyDatabase.includes('RETAINED_INDIA_IDS'));
  for (const id of ids) assert.ok(verifyDatabase.includes('"' + id + '"'), 'missing retained ID ' + id);
  assert.ok(compactBuilder.includes('557995'));
  assert.ok(!compactBuilder.includes('EXCLUDED_INDIA_PLACES'));
});
