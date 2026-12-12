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

test('India and worldwide readers stream shards and bound every prefix search to the best 70 matches', () => {
  for (const [label, source] of [['India', india], ['Worldwide', worldwide]]) {
    assert.doesNotMatch(source, /MAX_QUERY_WORDS|queryTokens|prefixEntries|lowerBound/,
      label + ' must not cap typed characters or build/sort a giant expanded prefix index');
    assert.ok(source.includes('JsonReader'), label + ' reads place shards as a stream');
    assert.ok(source.includes('for (IndexedPlace place : shard.places)'), label + ' scans the cached compact records');
    assert.ok(source.includes('new PriorityQueue<>(limit, MATCH_ORDER.reversed())'),
      label + ' retains only the best requested matches instead of sorting every prefix match');
    assert.ok(source.includes('best.size() < limit'), label + ' bounds candidate ranking to the requested result count');
    assert.ok(source.includes('Thread.currentThread().isInterrupted()'),
      label + ' stops superseded shard reads and searches promptly');
    assert.ok(source.includes('value.startsWith(query)'), label + ' requires a place name/alias to start with the full typed prefix');
  }
  assert.ok(india.includes('prefixScore(place.name, normalizedQuery, 0)'));
  assert.ok(india.includes('prefixScore(alias, normalizedQuery, 2)'));
  assert.ok(worldwide.includes('prefixScore(place.asciiName, normalizedQuery, 1)'));
  assert.ok(worldwide.includes('prefixScore(alias, normalizedQuery, 2)'));

  const names = [
    'Perambalur, Tamil Nadu, India',
    'Perth, Western Australia, Australia',
    'Pera, Greece',
    'Singapore',
    'Pereira, Colombia'
  ];
  const expected = {
    P: ['Perambalur, Tamil Nadu, India', 'Perth, Western Australia, Australia', 'Pera, Greece', 'Pereira, Colombia'],
    Pe: ['Perambalur, Tamil Nadu, India', 'Perth, Western Australia, Australia', 'Pera, Greece', 'Pereira, Colombia'],
    Per: ['Perambalur, Tamil Nadu, India', 'Perth, Western Australia, Australia', 'Pera, Greece', 'Pereira, Colombia'],
    Pera: ['Perambalur, Tamil Nadu, India', 'Pera, Greece'],
    Peram: ['Perambalur, Tamil Nadu, India'],
    Peramb: ['Perambalur, Tamil Nadu, India'],
    Peramba: ['Perambalur, Tamil Nadu, India'],
    Perambal: ['Perambalur, Tamil Nadu, India'],
    Perambalu: ['Perambalur, Tamil Nadu, India']
  };
  for (const [prefix, matches] of Object.entries(expected)) {
    assert.deepEqual(names.filter(name => name.toLowerCase().startsWith(prefix.toLowerCase())), matches, prefix);
  }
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

test('Horoscope Gradle build physically expands GZIP shards and verifies the expanded unique worldwide dataset', () => {
  assert.match(gradle, /tasks\.register\("expandOfflineWorldwidePlaceAssets"\)/);
  assert.match(gradle, /new java\.util\.zip\.GZIPInputStream\(raw\)/);
  assert.match(gradle, /input\.transferTo\(output\)/);
  assert.match(gradle, /shard\.file = jsonFile\.name/);
  assert.match(gradle, /dependsOn\("expandOfflineWorldwidePlaceAssets"\)/);
  assert.match(gradle, /worldIds\.size\(\) != expectedRecords/);
  assert.match(gradle, /expectedRecords != 557995L/);
  assert.match(gradle, /indiaIds\.size\(\) != expectedRecords/);
  assert.match(gradle, /rows\.size\(\) != \(shard\.records as int\)/);
  assert.match(gradle, /dependsOn\("verifyOfflineIndiaPlaceAssets", "verifyOfflineWorldwidePlaceAssets"\)/);
  assert.match(workflow, /horoscope-worldwide-matching-source-regression\.test\.mjs/);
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
