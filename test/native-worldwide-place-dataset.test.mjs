import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {
  buildWorldPlaceRecords,
  buildWorldPlaceShards,
  chooseWorldShardKey,
  readZipEntry
} from '../scripts/build-native-worldwide-places.mjs';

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

test('worldwide GeoNames records are indexed by every searchable word for up to four-word queries', () => {
  const records = [
    {id:'1',name:'London',asciiName:'London',aliases:[],country:'United Kingdom',admin1:'England',latitude:51,longitude:0,timezone:'Europe/London',population:1000,countryCode:'GB'},
    {id:'2',name:'東京',asciiName:'Tokyo',aliases:[],country:'Japan',admin1:'',latitude:35,longitude:139,timezone:'Asia/Tokyo',population:1000,countryCode:'JP'},
    {id:'3',name:'Cologne',asciiName:'Cologne',aliases:['Köln'],country:'Germany',admin1:'North Rhine-Westphalia',latitude:50,longitude:6,timezone:'Europe/Berlin',population:1000,countryCode:'DE'},
    {id:'4',name:'Los Angeles',asciiName:'Los Angeles',aliases:['City of Angels'],country:'United States',admin1:'California',latitude:34,longitude:-118,timezone:'America/Los_Angeles',population:1000000,countryCode:'US'}
  ];
  const shards = buildWorldPlaceShards(records);
  assert.ok(shards.get('l').some(row => row[1] === 'London'));
  assert.ok(shards.get('other').some(row => row[1] === '東京'));
  assert.ok(shards.get('t').some(row => row[1] === '東京'));
  assert.equal(chooseWorldShardKey('München'), 'm');
  assert.ok(shards.get('k').some(row => row[1] === 'Cologne'), 'alternate name should be found from its own leading character');
  assert.ok(shards.get('c').some(row => row[1] === 'Cologne'));
  assert.ok(shards.get('n').some(row => row[1] === 'Cologne'), 'second word in the admin area must have its own shard');
  assert.ok(shards.get('r').some(row => row[1] === 'Cologne'), 'later word in the admin area must have its own shard');
  assert.ok(shards.get('g').some(row => row[1] === 'Cologne'), 'country names must be searchable offline');
  for (const key of ['l', 'a', 'c', 'u']) {
    assert.ok(shards.get(key).some(row => row[1] === 'Los Angeles'),
      'Four-term query token should resolve back to Los Angeles through shard ' + key);
  }
  assert.ok(shards.get('o').some(row => row[1] === 'Los Angeles'), 'alias word should be indexed');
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
