import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorldPlaceRecords,
  buildWorldPlaceShards,
  chooseWorldShardKey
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

test('worldwide GeoNames records are sharded by searchable canonical and ASCII names', () => {
  const records = [
    {id:'1',name:'London',asciiName:'London',aliases:[],country:'United Kingdom',admin1:'England',latitude:51,longitude:0,timezone:'Europe/London',population:1000,countryCode:'GB'},
    {id:'2',name:'東京',asciiName:'Tokyo',aliases:[],country:'Japan',admin1:'',latitude:35,longitude:139,timezone:'Asia/Tokyo',population:1000,countryCode:'JP'}
  ];
  const shards = buildWorldPlaceShards(records);
  assert.ok(shards.get('l').some(row => row[1] === 'London'));
  assert.ok(shards.get('other').some(row => row[1] === '東京'));
  assert.ok(shards.get('t').some(row => row[1] === '東京'));
  assert.equal(chooseWorldShardKey('München'), 'm');
  assert.equal(chooseWorldShardKey('東京'), 'other');
});