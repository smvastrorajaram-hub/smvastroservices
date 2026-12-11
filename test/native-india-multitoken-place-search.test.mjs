import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  buildIndiaSearchIndex,
  chooseIndiaSearchShardKey
} from '../scripts/build-native-india-multitoken-index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function indiaRow({
  id, name, state, district, aliases = [], population = 10000,
  latitude = 13.08, longitude = 80.27, timezone = 'Asia/Kolkata'
}) {
  return [
    String(id), name, state, district, latitude, longitude,
    timezone, population, aliases
  ];
}

function hasId(shards, key, id) {
  return (shards.get(key) || []).some(entry => String(entry[7]) === String(id));
}

test('India native index finds locations through later name words, aliases, districts and states', () => {
  const newDelhi = indiaRow({
    id:'101',
    name:'New Delhi',
    state:'NCT Delhi',
    district:'Central Delhi',
    aliases:['Dilli', 'Old Delhi']
  });
  const chennai = indiaRow({
    id:'102',
    name:'Chennai',
    state:'Tamil Nadu',
    district:'Chennai',
    aliases:['Madras']
  });
  const records = buildIndiaSearchIndex([
    {shard:'n', rows:[newDelhi]},
    {shard:'d', rows:[newDelhi]},
    {shard:'c', rows:[chennai]},
    {shard:'m', rows:[chennai]}
  ]);

  assert.equal(records.records, 2);
  assert.equal(records.sourceRowAppearances, 4);
  assert.equal(records.duplicateRecordAppearances, 2);

  assert.ok(hasId(records.indexShards, 'd', '101'),
    'Delhi must be searchable from the second word of New Delhi');
  assert.ok(hasId(records.indexShards, 'c', '101'),
    'Central must be searchable through the district');
  assert.ok(hasId(records.indexShards, 'o', '101'),
    'Old Delhi must be searchable through an alternate name');
  assert.ok(hasId(records.indexShards, 't', '102'),
    'Tamil must be searchable through the state name');
  assert.ok(hasId(records.indexShards, 'n', '102'),
    'Nadu must be searchable through the second state word');
  assert.ok(hasId(records.indexShards, 'm', '102'),
    'Madras must be searchable through an alternate name');

  const delhiEntry = records.indexShards.get('d').find(entry => String(entry[7]) === '101');
  assert.equal(delhiEntry[0], 'n',
    'Index references must point to the canonical source shard, not duplicate alias shards');
  assert.equal(delhiEntry[1], 0);
  assert.deepEqual(delhiEntry[3], ['delhi'],
    'The d-shard stores only name tokens beginning with d.');
  assert.deepEqual(delhiEntry[4], ['dilli', 'delhi'],
    'The d-shard stores only alias tokens beginning with d.');
  const oldAliasEntry = records.indexShards.get('o').find(entry => String(entry[7]) === '101');
  assert.deepEqual(oldAliasEntry[4], ['old']);
  assert.equal(chooseIndiaSearchShardKey('Tamil'), 't');
});

test('India index rejects conflicting duplicate GeoNames IDs rather than discarding a different place row', () => {
  const first = indiaRow({id:'201',name:'One Place',state:'State A',district:'District A'});
  const conflict = indiaRow({id:'201',name:'Different Place',state:'State B',district:'District B'});
  assert.throws(() => buildIndiaSearchIndex([
    {shard:'o',rows:[first]},
    {shard:'d',rows:[conflict]}
  ]), /Conflicting source rows for India GeoNames ID 201/);
});

test('Native India reader supports up to four meaningful words without editing the original source data', async () => {
  const reader = await readFile(path.join(root,
    'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeIndiaPlaceSearch.java'), 'utf8');
  const gradle = await readFile(path.join(root, 'smvhoroscopeproduction/build.gradle'), 'utf8');
  const script = await readFile(path.join(root, 'scripts/build-native-india-multitoken-index.mjs'), 'utf8');

  assert.match(reader, /MAX_QUERY_WORDS = 4/);
  assert.match(reader, /queryWords\(normalizedQuery\)/);
  assert.match(reader, /if \(words\.size\(\) == MAX_QUERY_WORDS\) break/);
  assert.match(reader, /scorePlaceWord\(place, word\)/);
  assert.match(reader, /commonMatches/);
  assert.match(reader, /INDEX_CACHE_LIMIT = 4/);
  assert.match(reader, /INDEX_ROOT = "native\/places\/india-search\//);
  assert.match(reader, /ASSET_ROOT = "native\/places\/india\//);
  assert.match(reader, /loadMasterShard\(context, place\.masterShardKey\)/);
  assert.match(reader, /"offline-india"/);
  assert.match(gradle, /build-native-india-multitoken-index\.mjs/);
  assert.match(gradle, /verifyOfflineIndiaPlaceAssets/);
  assert.match(script, /writeFile\(path\.join\(originalRoot, filename\), raw\)/,
    'Original source shard bytes must be copied unchanged into native APK assets.');
  assert.match(script, /maxQueryWords: 4/);
  assert.match(script, /rows\.map\(row => row\.slice\(0, 7\)\)/);
});
