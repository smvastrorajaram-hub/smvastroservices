import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {deflateRawSync} from 'node:zlib';
import {
  buildWorldPlaceRecords,
  buildWorldPlaceShards,
  chooseWorldShardKey,
  readZipEntry
} from '../scripts/build-native-worldwide-places.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function geonameRow({
  id, name, asciiName = name, aliases = '', latitude = '0', longitude = '0',
  countryCode, admin1 = '', population = '1000', timezone, featureCode = 'PPL'
}) {
  const columns = [
    id, name, asciiName, aliases, latitude, longitude, 'P', featureCode,
    countryCode, '', admin1, '', '', '', population, '', '', timezone, '2026-12-11'
  ];
  return columns.join('\t');
}

test('worldwide GeoNames pack excludes India and preserves coordinates, IANA zones and country labels', () => {
  const source = [
    geonameRow({id:'1',name:'London',countryCode:'GB',admin1:'ENG',latitude:'51.5072',longitude:'-0.1276',timezone:'Europe/London'}),
    geonameRow({id:'2',name:'München',asciiName:'Munchen',aliases:'Munich,Muenchen',countryCode:'DE',admin1:'02',latitude:'48.1372',longitude:'11.5756',timezone:'Europe/Berlin'}),
    geonameRow({id:'3',name:'東京',asciiName:'Tokyo',countryCode:'JP',latitude:'35.6762',longitude:'139.6503',timezone:'Asia/Tokyo'}),
    geonameRow({id:'4',name:'Chennai',countryCode:'IN',latitude:'13.0827',longitude:'80.2707',timezone:'Asia/Kolkata'})
  ].join('\n');
  const countries = new Map([['GB','United Kingdom'],['DE','Germany'],['JP','Japan'],['IN','India']]);
  const admin1 = new Map([['GB.ENG','England'],['DE.02','Bavaria']]);
  const records = buildWorldPlaceRecords(source, countries, admin1);
  assert.equal(records.length, 3);
  const london = records.find(row => row.name === 'London');
  assert.equal(london.country, 'United Kingdom');
  assert.equal(london.admin1, 'England');
  assert.equal(london.timezone, 'Europe/London');
  const munich = records.find(row => row.name === 'München');
  assert.deepEqual(munich.aliases, ['Munich', 'Muenchen']);
  assert.equal(munich.country, 'Germany');
  const tokyo = records.find(row => row.name === '東京');
  assert.equal(tokyo.asciiName, 'Tokyo');
  assert.equal(tokyo.timezone, 'Asia/Tokyo');
});

test('worldwide GeoNames records are indexed by every searchable word and country/admin label', () => {
  const records = [
    {id:'1',name:'London',asciiName:'London',aliases:[],country:'United Kingdom',admin1:'England',latitude:51,longitude:0,timezone:'Europe/London',population:1000,countryCode:'GB'},
    {id:'2',name:'東京',asciiName:'Tokyo',aliases:[],country:'Japan',admin1:'',latitude:35,longitude:139,timezone:'Asia/Tokyo',population:1000,countryCode:'JP'},
    {id:'3',name:'Cologne',asciiName:'Cologne',aliases:['Köln'],country:'Germany',admin1:'North Rhine-Westphalia',latitude:50,longitude:6,timezone:'Europe/Berlin',population:1000,countryCode:'DE'},
    {id:'4',name:'New York City',asciiName:'New York City',aliases:['City of New York'],country:'United States',admin1:'New York',latitude:40.7,longitude:-74,timezone:'America/New_York',population:8000000,countryCode:'US'}
  ];
  const shards = buildWorldPlaceShards(records);
  const hasPlace = (key, name) => shards.get(key)?.some(row => row[1] === name) ?? false;

  assert.ok(hasPlace('l', 'London'), 'canonical first-word search remains available');
  assert.ok(hasPlace('n', 'New York City'), 'first-word search must route to the canonical name shard');
  assert.ok(hasPlace('y', 'New York City'), 'a later name word must be available from its own initial shard');
  assert.ok(hasPlace('c', 'New York City'), 'an alias word must be available from its own initial shard');
  assert.ok(hasPlace('u', 'London'), 'country-name search must be available from the country initial');
  assert.ok(hasPlace('u', 'New York City'), 'four-word search candidate must be indexed by its fourth country word');
  assert.ok(hasPlace('k', 'London'), 'every country-name word must be indexed');
  assert.ok(hasPlace('e', 'London'), 'administrative-area search must be available from the admin initial');
  assert.ok(hasPlace('g', 'Cologne'), 'country search must find Cologne through Germany');
  assert.ok(hasPlace('n', 'Cologne'), 'multi-word administrative-area search must find Cologne');
  assert.ok(hasPlace('y', 'New York City'), 'state search must find New York');
  assert.ok(hasPlace('g', 'London'), 'country-code lookup must find a GB place even when the code differs from the place initial');
  assert.ok(shards.get('other')?.some(row => row[1] === '東京'));
  assert.ok(shards.get('t')?.some(row => row[1] === '東京'));
  assert.equal(chooseWorldShardKey('München'), 'm');
  assert.ok(shards.get('k').some(row => row[1] === 'Cologne'), 'alternate name should be found from its own leading character');
  assert.ok(shards.get('c').some(row => row[1] === 'Cologne'));
  assert.equal(chooseWorldShardKey('東京'), 'other');
});

function makeDeflatedZipEntry(filename, value) {
  const name = Buffer.from(filename, 'utf8');
  const uncompressed = Buffer.from(value, 'utf8');
  const compressed = deflateRawSync(uncompressed);
  const local = Buffer.alloc(30 + name.length);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(compressed.length, 18);
  local.writeUInt32LE(uncompressed.length, 22);
  local.writeUInt16LE(name.length, 26);
  name.copy(local, 30);

  const central = Buffer.alloc(46 + name.length);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(compressed.length, 20);
  central.writeUInt32LE(uncompressed.length, 24);
  central.writeUInt16LE(name.length, 28);
  central.writeUInt32LE(0, 42);
  name.copy(central, 46);

  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(local.length + compressed.length, 16);
  return Buffer.concat([local, compressed, central, end]);
}

test('GeoNames ZIP reader extracts the compressed cities500 text entry', () => {
  const expected = 'sample cities500 payload';
  const archive = makeDeflatedZipEntry('cities500.txt', expected);
  assert.equal(readZipEntry(archive, 'cities500.txt').toString('utf8'), expected);
});

test('Native Worldwide offline search accepts up to four meaningful query words', async () => {
  const source = await readFile(path.join(root,
    'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeWorldwidePlaceSearch.java'), 'utf8');
  assert.match(source, /MAX_QUERY_WORDS = 4/);
  assert.match(source, /queryWords\(normalizedQuery\)/);
  assert.match(source, /if \(words\.size\(\) == MAX_QUERY_WORDS\) break/);
  assert.match(source, /scorePlace\(place, queryWords\)/);
  assert.match(source, /if \(wordScore >= 99\) return 99/);
  assert.match(source, /score\(place\.countryCode, word\)/);
});
