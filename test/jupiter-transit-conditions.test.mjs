import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { classifyJupiterTransitHouse, calculateJupiterTransitEvents } from '../public/horoscope/offline/jupiter-transit.browser.mjs';

test('Jupiter transit houses 2, 5, 7, 9 and 11 from natal Moon are favourable',()=>{
  for(const house of [2,5,7,9,11]){
    const longitude=((house-1)*30)+1;
    assert.deepEqual(classifyJupiterTransitHouse(longitude,0),{house,favorable:true});
  }
  for(const house of [1,3,4,6,8,10,12]){
    const longitude=((house-1)*30)+1;
    assert.equal(classifyJupiterTransitHouse(longitude,0).favorable,false);
  }
});

test('Jupiter calculator uses the shared Lahiri provider and returns an in-period current state',async()=>{
  globalThis.__SMV_CREATE_SWEPH_WASM__=async()=>({
    setSiderealLahiri(){},
    siderealSpeedFlags(){return 0;},
    ayanamsa(){return 0;},
    houses(){return {};},
    housesTropical(){return {};},
    utcToJd(y,m,d,h,min,s){return {et:Date.UTC(y,m-1,d,h,min,s)/86400000+2440587.5};},
    async ensureEphemerisFilesForDate(){},
    calc(jd,body){
      return {longitude:body===5?45:200,speed:body===5?0.05:0,retFlag:2};
    }
  });
  const start=Date.UTC(2026,0,1),end=start+DAY;
  const result=await calculateJupiterTransitEvents({startTimestamp:start,endTimestamp:end,janmaRasiIndex:0});
  assert.equal(result.available,true);
  assert.equal(result.engine,'Swiss Ephemeris SWIEPH · Lahiri');
  assert.equal(result.house.house,2);
  assert.equal(result.house.favorable,true);
  assert.ok(result.current.timestamp>=start&&result.current.timestamp<=end);
});
const DAY=86_400_000;

test('Jupiter output is attached only to the current special Saturn row and cached offline',async()=>{
  const ui=await readFile(new URL('../public/horoscope/horoscope.js',import.meta.url),'utf8');
  const sw=await readFile(new URL('../public/horoscope/sw.js',import.meta.url),'utf8');
  assert.match(ui,/if\(currentPeriod&&Number\.isFinite\(Number\(currentPeriod\.startTimestamp\)\)/);
  assert.ok(ui.includes("currentHtml=currentHtml.replace('</article>',saturnEventDetails+jupiterEventDetails+'</article>')"));\n  assert.ok(ui.indexOf(\"'சனி கோச்சார நிகழ்வு நிலைகள்'\") < ui.indexOf(\"'குரு கோச்சாரச் சிறப்பு நிலைகள்'\"));
  assert.match(ui,/jupiter-transit\.browser\.mjs\?v=20261206-jupiter-events-v1/);
  assert.match(sw,/jupiter-transit\.browser\.mjs\?v=20261206-jupiter-events-v1/);
  assert.match(sw,/v356-shani-jupiter-events-20261206/);
});
