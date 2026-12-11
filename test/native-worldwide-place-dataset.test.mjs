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

test('worldwide full location records are stored once; alternate names use reference-only search entries', () => {
  const records = [
    {id:'1',name:'London',asciiName:'London',aliases:[],country:'United Kingdom',admin1:'England',latitude:51,longitude:0,timezone:'Europe/London',population:1000,countryCode:'GB'},
    {id:'2',name:'東京',asciiName:'Tokyo',aliases:[],country:'Japan',admin1:'',latitude:35,longitude:139,timezone:'Asia/Tokyo',population:1000,countryCode:'JP'},
    {id:'3',name:'Cologne',asciiName:'Cologne',aliases:['Köln'],country:'Germany',admin1:'North Rhine-Westphalia',latitude:50,longitude:6,timezone:'Europe/Berlin',population:1000,countryCode:'DE'}
  ];
  const {masterShards, indexShards, adminShards} = buildWorldPlaceShards(records);
  const masterRows = [...masterShards.values()].flat();
  assert.equal(masterRows.length, records.length, 'each full location row must occur exactly once');
  assert.equal(new Set(masterRows.map(row => row[0])).size, records.length, 'master IDs must be unique');

  const masterFor = id => {
    for (const [key, rows] of masterShards) {
      const index = rows.findIndex(row => row[0] === id);
      if (index >= 0) return {key, index, row:rows[index]};
    }
    return null;
  };
  const cologne = masterFor('3');
  assert.equal(cologne.key, 'c');
  assert.deepEqual(cologne.row[3], [], 'full alternate-name lists are kept in the search index only');
  assert.equal(cologne.row[6], 50);
  assert.equal(cologne.row[7], 6);

  const findIndex = (initial, term) => (indexShards.get(initial) || []).find(row =>
    row[3].includes(term));
  const aliasReference = findIndex('k', 'koln');
  assert.ok(aliasReference, 'alternate-name search must have its own initial-letter index');
  assert.equal(aliasReference[0], 'c', 'alternate-name index points to canonical master shard');
  assert.equal(aliasReference[1], cologne.index, 'alternate-name index points to the one master row');
  assert.equal(findIndex('c', 'cologne')[0], 'c');
  assert.equal(findIndex('t', 'tokyo')[0], 'other', 'ASCII names point to a non-Latin canonical master record');
  assert.equal(findIndex('other', '東京')[0], 'other');

  assert.equal(aliasReference.length, 4);
  assert.equal(aliasReference.some(value => value === 50 || value === 6 || value === 'Europe/Berlin'), false);
  assert.ok(aliasReference[3].includes('koln'));
  assert.equal(masterFor('3').row[4], 'Germany', 'country remains present in the full master record');
  assert.equal(masterFor('3').row[5], 'North Rhine-Westphalia', 'state remains present in the full master record');
  assert.equal(findIndex('u', 'united kingdom'), undefined,
    'country/state labels are not copied into each name search entry');
  const findAdmin = (initial, term) => (adminShards.get(initial) || []).find(row => row[0] === term);
  const unitedKingdom = findAdmin('u', 'united kingdom');
  assert.ok(unitedKingdom, 'country remains searchable through the grouped lower-priority index');
  assert.equal(unitedKingdom[1], 5);
  const londonReference = unitedKingdom[3].find(reference =>
    reference[0] === 'l' && reference[1] === 0);
  assert.ok(londonReference,
    'country index points to London master row instead of repeating the full location record');
  const kingdomSuffix = findAdmin('k', 'kingdom');
  assert.ok(kingdomSuffix && kingdomSuffix[2] === true,
    'country suffix remains searchable without requiring the full country name');
  const northRhine = findAdmin('n', 'north rhine westphalia');
  assert.ok(northRhine, 'state/admin-area names remain searchable');
  assert.equal(northRhine[1], 4);
  assert.ok(northRhine[3].some(reference => reference[0] === 'c'),
    'state/admin-area index points to the canonical Cologne master row');
  assert.equal(chooseWorldShardKey('München'), 'm');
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
