import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildIndiaTokenShards,chooseIndiaPlaceShardKey} from '../scripts/build-native-india-place-tokens.mjs';
import {buildWorldPlaceShards} from '../scripts/build-native-worldwide-places.mjs';

test('India token index supports second and later words in place/admin/alias names',()=>{
 const rows=[['1','New York','New York State','Kings County',40.7,-74,'America/New_York',1000,['New York','York City']]];
 const shards=buildIndiaTokenShards(rows);
 for(const key of ['n','y','k'])assert.ok(shards.get(key).some(row=>row[0]==='1'));
 assert.equal(chooseIndiaPlaceShardKey('வாரணாசி'),'ta');
});
test('Worldwide token index supports second city words, aliases and country/admin words',()=>{
 const rows=[{id:'2',name:'Los Angeles',asciiName:'Los Angeles',aliases:['City of Angels'],
 country:'United States',admin1:'California',latitude:34.05,longitude:-118.24,
 timezone:'America/Los_Angeles',population:1000000,countryCode:'US'}];
 const shards=buildWorldPlaceShards(rows);
 for(const key of ['l','a','c','u','s'])assert.ok(shards.get(key).some(row=>row[0]==='2'),'missing token shard '+key);
});
test('Native Horoscope merges token shards and keeps room for both offline data sources',async()=>{
 const base=new URL('../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/',import.meta.url);
 const [india,world,activity]=await Promise.all([
  readFile(new URL('NativeIndiaPlaceSearch.java',base),'utf8'),
  readFile(new URL('NativeWorldwidePlaceSearch.java',base),'utf8'),
  readFile(new URL('NativeHoroscopeActivity.java',base),'utf8')]);
 assert.match(india,/for \(String key : keys[.]keySet\(\)\)/);
 assert.match(world,/for \(String key : keys[.]keySet\(\)\)/);
 assert.match(activity,/addUniqueLocationRows\(merged, indiaRows, 35\)/);
 assert.match(activity,/addUniqueLocationRows\(merged, worldwideRows, 35\)/);
});
