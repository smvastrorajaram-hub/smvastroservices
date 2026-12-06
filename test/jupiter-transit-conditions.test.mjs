import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { C } from '../public/horoscope/offline/wasm-provider.mjs';
import { classifyJupiterTransitHouse, calculateJupiterTransitEvents, calculateJupiterFavourablePeriods } from '../public/horoscope/offline/jupiter-transit.browser.mjs';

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
  globalThis.__SMV_TEST_JUPITER_SPEED__=null;
  globalThis.__SMV_CREATE_SWEPH_WASM__=async()=>({
    setSiderealLahiri(){},
    siderealSpeedFlags(){return 0;},
    ayanamsa(){return 0;},
    houses(){return {};},
    housesTropical(){return {};},
    utcToJd(y,m,d,h,min,s){return {et:Date.UTC(y,m-1,d,h,min,s)/86400000+2440587.5};},
    async ensureEphemerisFilesForDate(){},
    calc(jd,body){
      const speed=typeof globalThis.__SMV_TEST_JUPITER_SPEED__==='function'?globalThis.__SMV_TEST_JUPITER_SPEED__(jd,body):(body===C.JUPITER?0.05:0);
      return {longitude:body===C.JUPITER?45:200,speed,retFlag:2};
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
  globalThis.__SMV_TEST_JUPITER_SPEED__=(jd,body)=>{
    const speed=body===C.JUPITER?(jd-jdStart)*(jd-jdEnd)*1e-6:0;
    if(body===C.JUPITER)observed.push({jd,speed});
    return speed;
  };
  const result=await calculateJupiterTransitEvents({startTimestamp:start,endTimestamp:end,janmaRasiIndex:0});
  const begin=result.events.find(item=>item.type==='வக்கிரத் தொடக்கம்');
  const finish=result.events.find(item=>item.type==='மார்கி ஸ்தம்பனம்');
  assert.ok(begin&&finish,'both Jupiter station events must be found');
  assert.ok(Math.abs(begin.timestamp-retroStart)<=1000);
  assert.ok(Math.abs(finish.timestamp-retroEnd)<=1000);
  const before=observed.filter(item=>item.jd<jdStart).sort((a,b)=>b.jd-a.jd)[0];
  const after=observed.filter(item=>item.jd>jdStart).sort((a,b)=>a.jd-b.jd)[0];
  assert.ok(before?.speed>0&&after?.speed<0,'Jupiter speed must change direct to retrograde');
  globalThis.__SMV_TEST_JUPITER_SPEED__=null;
});
test('Jupiter favourable periods are independent of Saturn and return only the current and next window',async()=>{
  const now=Date.UTC(2030,0,1),day=86400000;
  globalThis.__SMV_CREATE_SWEPH_WASM__=async()=>({
    setSiderealLahiri(){},siderealSpeedFlags(){return 0;},ayanamsa(){return 0;},houses(){return {};},housesTropical(){return {};},
    utcToJd(y,m,d,h,min,s){return {et:Date.UTC(y,m-1,d,h,min,s)/86400000+2440587.5};},async ensureEphemerisFilesForDate(){},
    calc(jd,body){return {longitude:body===C.JUPITER?45:200,speed:body===C.JUPITER?0.05:0,retFlag:2};}
  });
  globalThis.__SMV_TEST_JUPITER_LONGITUDE__=timestamp=>timestamp<now+5*day?45:timestamp<now+10*day?75:timestamp<now+20*day?135:165;
  const result=await calculateJupiterFavourablePeriods({nowTimestamp:now,janmaRasiIndex:0,lookAheadDays:30});
  assert.equal(result.current.house,2);
  assert.ok(result.current.startTimestamp<=now&&result.current.endTimestamp>now);
  assert.equal(result.next.house,5);
  assert.ok(result.next.startTimestamp>now);
  assert.equal(Object.hasOwn(result,'previous'),false,'completed favourable periods are not returned');
  globalThis.__SMV_TEST_JUPITER_LONGITUDE__=null;
});

test('when Jupiter has no current favourable period, only the next upcoming favourable period is returned',async()=>{
  const now=Date.UTC(2031,0,1),day=86400000;
  globalThis.__SMV_TEST_JUPITER_LONGITUDE__=timestamp=>timestamp<now-5*day?45:timestamp<now+5*day?75:timestamp<now+10*day?135:165;
  const result=await calculateJupiterFavourablePeriods({nowTimestamp:now,janmaRasiIndex:0,lookAheadDays:30});
  assert.equal(result.current,null);
  assert.equal(result.next.house,5);
  assert.ok(result.next.startTimestamp>now);
  assert.equal(Object.hasOwn(result,'previous'),false);
  globalThis.__SMV_TEST_JUPITER_LONGITUDE__=null;
});
test('Jupiter output is independent of Saturn, has Dasha colour and cached offline',async()=>{
  const ui=await readFile(new URL('../public/horoscope/horoscope.js',import.meta.url),'utf8');
  const sw=await readFile(new URL('../public/horoscope/sw.js',import.meta.url),'utf8');
  assert.match(ui,/if\(currentPeriod&&Number\.isFinite\(Number\(currentPeriod\.startTimestamp\)\)/);
  assert.ok(ui.includes("currentHtml=currentHtml.replace('</article>',saturnEventDetails+'</article>')"));
  assert.ok(ui.includes('jupiterEventDetails+'));
  assert.ok(ui.includes('smv-jupiter-transit-layer'));
  assert.ok(ui.includes('jupiterMahadasha'));
  assert.ok(ui.includes('jupiterBhukti'));
  const css=await readFile(new URL('../public/horoscope/horoscope.css',import.meta.url),'utf8');
  assert.match(css,/\.smv-jupiter-favourable\{color:#16803c/);
  assert.match(css,/\.smv-jupiter-favourable-strong\{color:#075b2a/);
  assert.match(css,/\.smv-jupiter-transit-layer\{[^}]*background:#fbfffb/);
  assert.ok(ui.indexOf("'சனி கோச்சார நிகழ்வு நிலைகள்'") < ui.indexOf("'குரு கோச்சாரச் சிறப்பு நிலைகள்'"));
  assert.match(ui,/jupiter-transit\.browser\.mjs\?v=20261206-jupiter-events-v2/);
  assert.ok(ui.includes('calculateJupiterFavourablePeriods'));
  assert.ok(ui.includes('No favourable Jupiter transit period is active currently.'));
  assert.ok(ui.includes('Next favourable Jupiter transit'));
  assert.ok(ui.indexOf('calculateJupiterFavourablePeriods')>ui.indexOf('if(currentPeriod&&Number.isFinite'));
  assert.ok(ui.includes('jupiterPeriods.current'));
  assert.ok(ui.includes('jupiterPeriods.next'));
  assert.match(sw,/jupiter-transit\.browser\.mjs\?v=20261206-jupiter-events-v2/);
  assert.match(sw,/v357-independent-jupiter-periods-20261206/);
});
