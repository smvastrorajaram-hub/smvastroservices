import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { C } from '../public/horoscope/offline/wasm-provider.mjs';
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

test('Jupiter retrograde start and end stations are bisected at synthetic speed zero-crossings',async()=>{
  const start=Date.UTC(2028,0,1),end=Date.UTC(2028,0,20);
  const retroStart=Date.UTC(2028,0,5,12),retroEnd=Date.UTC(2028,0,12,12);
  const jdStart=retroStart/86400000+2440587.5,jdEnd=retroEnd/86400000+2440587.5;
  const observed=[];
  globalThis.__SMV_CREATE_SWEPH_WASM__=async()=>({
    setSiderealLahiri(){},siderealSpeedFlags(){return 0;},ayanamsa(){return 0;},houses(){return {};},housesTropical(){return {};},
    utcToJd(y,m,d,h,min,s){return {et:Date.UTC(y,m-1,d,h,min,s)/86400000+2440587.5};},
    async ensureEphemerisFilesForDate(){},
    calc(jd,body){
      const speed=body===C.JUPITER?(jd-jdStart)*(jd-jdEnd)*1e-6:0;
      if(body===C.JUPITER)observed.push({jd,speed});
      return {longitude:body===C.JUPITER?45:180,speed,retFlag:2};
    }
  });
  const result=await calculateJupiterTransitEvents({startTimestamp:start,endTimestamp:end,janmaRasiIndex:0});
  const begin=result.events.find(item=>item.type==='வக்கிரத் தொடக்கம்');
  const finish=result.events.find(item=>item.type==='மார்கி ஸ்தம்பனம்');
  assert.ok(begin&&finish,'both Jupiter station events must be found');
  assert.ok(Math.abs(begin.timestamp-retroStart)<=1000);
  assert.ok(Math.abs(finish.timestamp-retroEnd)<=1000);
  const before=observed.find(item=>Math.abs(item.jd-((retroStart-3600000)/86400000+2440587.5))<0.001);
  const after=observed.find(item=>Math.abs(item.jd-((retroStart+3600000)/86400000+2440587.5))<0.001);
  assert.ok(before?.speed>0&&after?.speed<0,'Jupiter speed must change direct to retrograde');
});
test('Jupiter output is a separate layer with independent Dasha colour and cached offline',async()=>{
  const ui=await readFile(new URL('../public/horoscope/horoscope.js',import.meta.url),'utf8');
  const sw=await readFile(new URL('../public/horoscope/sw.js',import.meta.url),'utf8');
  assert.match(ui,/if\(currentPeriod&&Number\.isFinite\(Number\(currentPeriod\.startTimestamp\)\)/);
  assert.ok(ui.includes("currentHtml=currentHtml.replace('</article>',saturnEventDetails+'</article>')"));
  assert.ok(ui.includes('jupiterEventDetails+'));
  assert.ok(ui.includes('smv-jupiter-transit-layer'));
  assert.ok(ui.includes('jupiterMahadasha'));
  assert.ok(ui.includes('jupiterBhukti'));
  const css=await readFile(new URL('../public/horoscope/horoscope.css',import.meta.url),'utf8');
  assert.match(css,/\\.smv-jupiter-favourable\\{color:#16803c/);
  assert.match(css,/\\.smv-jupiter-favourable-strong\\{color:#075b2a/);
  assert.match(css,/\\.smv-jupiter-transit-layer\\{[^}]*background:#fbfffb/);
  assert.ok(ui.indexOf("'சனி கோச்சார நிகழ்வு நிலைகள்'") < ui.indexOf("'குரு கோச்சாரச் சிறப்பு நிலைகள்'"));
  assert.match(ui,/jupiter-transit\.browser\.mjs\?v=20261206-jupiter-events-v1/);
  assert.match(sw,/jupiter-transit\.browser\.mjs\?v=20261206-jupiter-events-v1/);
  assert.match(sw,/v356-shani-jupiter-events-20261206/);
});
