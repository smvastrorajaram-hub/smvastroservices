import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateRawSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {
  buildIndiaPlaceRecords,
  buildWorldPlaceRecords,
  buildPlaceDatabase,
  DATABASE_FORMAT_VERSION,
  RETAINED_INDIA_SOURCE_IDS
} from '../scripts/build-native-worldwide-places.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

function geonameRow({id,name,asciiName=name,aliases='',lat='0',lon='0',country='GB',admin1='',population='1000',timezone='Europe/London'}) {
  return [id,name,asciiName,aliases,lat,lon,'P','PPL',country,'',admin1,'','','',population,'','',timezone,'2026-12-11'].join('\t');
}

function sourceIdsFromV3(database) {
  assert.equal(database.subarray(0,8).toString('latin1'),'SMVPLDB1');
  assert.equal(database.readUInt32LE(8),3);
  const count = database.readUInt32LE(12);
  const chunks = database.readUInt32LE(20);
  let cursor = database.readUInt32LE(40);
  const ids = [];
  for (let chunkIndex=0;chunkIndex<chunks;chunkIndex++) {
    const offset = database.readUInt32LE(cursor);
    const compressed = database.readUInt32LE(cursor+4);
    const fenceLength = database.readUInt16LE(cursor+16);
    const raw = inflateRawSync(database.subarray(offset,offset+compressed));
    const n = raw.readUInt16LE(0);
    const suffixBytes = raw.readUInt32LE(2);
    const sourceIdOffset = 6+n+suffixBytes+n*7;
    for(let row=0;row<n;row++) ids.push(raw.readUInt32LE(sourceIdOffset+row*4));
    cursor += 18+fenceLength;
  }
  assert.equal(ids.length,count);
  return ids;
}

test('SMVDB v3 stores every original India and Worldwide source ID in the binary place table', () => {
  assert.equal(DATABASE_FORMAT_VERSION,3);
  assert.equal(RETAINED_INDIA_SOURCE_IDS.length,51);
  const india = buildIndiaPlaceRecords([
    [9035086,'Perambalur','Tamil Nadu','Perambalur',11.2333,78.8833,'Asia/Kolkata',50000,['பெரம்பலூர்']],
    [11205650,'Mumbai','Maharashtra','Mumbai',19.0728,72.8826,'Asia/Kolkata',12000000,['Bombay','Bambai']]
  ]);
  const world = buildWorldPlaceRecords([
    geonameRow({id:'1001',name:'Perth',lat:'-31.95',lon:'115.86',country:'AU',admin1:'08',timezone:'Australia/Perth',population:'2000000'}),
    geonameRow({id:'1002',name:'東京',asciiName:'Tokyo',lat:'35.6762',lon:'139.6503',country:'JP',admin1:'13',timezone:'Asia/Tokyo',population:'9000000'})
  ].join('\n'),new Map([['AU','Australia'],['JP','Japan']]),new Map());
  const {database,stats} = buildPlaceDatabase(india,world);
  const ids = sourceIdsFromV3(database);
  assert.deepEqual(new Set(ids),new Set([9035086,11205650,1001,1002]));
  assert.equal(stats.sourceIdsPreserved,4);
  assert.equal(stats.indiaRecords,2);
  assert.equal(stats.worldRecords,2);
});

test('SMVDB builder rejects source records without a searchable name instead of silently dropping them', () => {
  assert.throws(() => buildPlaceDatabase([
    {id:'9035086',name:'',asciiName:'',aliases:[],country:'India',countryCode:'IN',admin1:'Tamil Nadu',admin2:'Perambalur',latitude:11.2,longitude:78.8,timezone:'Asia/Kolkata',population:0}
  ],[]),/no supported searchable name/);
});

test('Native Java reader and activity use the single chunk-compressed v3 database', () => {
  const base='smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/';
  const database=read(base+'NativePlaceDatabase.java');
  const search=read(base+'NativeOfflinePlaceSearch.java');
  const activity=read(base+'NativeHoroscopeActivity.java');
  assert.match(database,/FORMAT_VERSION = 3/);
  assert.match(database,/public final long sourceId/);
  assert.match(database,/Inflater\(true\)/);
  assert.match(search,/NativePlaceDatabase\.ASSET_PATH/);
  assert.match(search,/place\.sourceId/);
  assert.match(activity,/NativeOfflinePlaceSearch[.]search/);
  assert.doesNotMatch(activity,/NativeIndiaPlaceSearch[.]search|NativeWorldwidePlaceSearch[.]search/);
});

test('SMV HOROSCOPE packages and verifies the exact SMVDB asset without legacy JSON shards', () => {
  const gradle=read('smvhoroscopeproduction/build.gradle');
  const workflow=read('.github/workflows/build-smv-horoscope-production-apk.yml');
  const verifier=read('scripts/verify-native-smvdb.py');
  const builder=read('scripts/build-native-worldwide-places.mjs');
  assert.match(gradle,/noCompress\.add\("smvdb"\)/);
  assert.match(gradle,/verifyOfflinePlaceDatabase/);
  assert.match(gradle,/indiaRecords != 557995L/);
  assert.match(gradle,/sourceIdsPreserved != totalRecords/);
  assert.match(workflow,/verify-native-smvdb\.py --apk/);
  assert.match(verifier,/FORMAT_VERSION = 3/);
  assert.match(verifier,/557995/);
  assert.match(verifier,/RETAINED_INDIA_IDS/);
  assert.match(builder,/sourceIdsPreserved/);
  assert.match(builder,/557995/);
});