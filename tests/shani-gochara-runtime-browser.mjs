// Real Chromium/WASM runtime smoke for HOROSCOPE Shani Gochar.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const publicRoot=resolve(fileURLToPath(new URL('../public/',import.meta.url)));
const fixturePath=resolve(publicRoot,'__shani-gochara-runtime-smoke.html');
const outputDir=resolve(fileURLToPath(new URL('../shani-gochara-runtime-output/',import.meta.url)));
const resultPath=resolve(outputDir,'result.json');
const screenshotPath=resolve(outputDir,'runtime.png');
const html=[
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Shani Runtime Smoke</title></head>',
  '<body data-status="loading"><pre id="result">Loading Swiss Ephemeris…</pre>',
  '<script type="module">',
  '(async()=>{try{',
  'const source=document.createElement("div"),target=document.createElement("div");document.body.append(source,target);',
  'const liveSlot=document.createElement("div");liveSlot.id="smvShaniGocharaHoroscope";liveSlot.dataset.request="1";liveSlot.textContent="Calculating Saturn transit periods…";source.appendChild(liveSlot);',
  'const pendingUiUpdate=new Promise(resolve=>setTimeout(()=>{const preserved=liveSlot.isConnected&&target.querySelector("#smvShaniGocharaHoroscope")===liveSlot;if(preserved)liveSlot.textContent="special Saturn periods rendered";resolve({preserved,text:liveSlot.textContent});},0));',
  'target.replaceChildren(...Array.from(source.childNodes));',
  'const domTransfer=await pendingUiUpdate;if(!domTransfer.preserved)throw new Error("English result transfer disconnected the live Shani DOM slot.");',
  'const swiss=await import("/horoscope/offline/swiss_vedic.browser.mjs");',
  'const context=await swiss.calculateLahiriContextAt({date:"2026-12-06",time:"12:00:00",utcOffsetMinutes:330});',
  'const provider=await import("/horoscope/offline/wasm-provider.mjs");',
  'const originalInstance=provider.getSweSync();if(!originalInstance)throw new Error("Swiss provider did not initialize.");',
  'const transit=await import("/horoscope/offline/saturn-transit.browser.mjs?v=20261206-shani-timeline-v1");',
  'const result=await transit.calculateSaturnTransitWindow({date:"2026-12-06",time:"12:00:00",timezone:"Asia/Kolkata",utcOffsetMinutes:330,janmaRasiIndex:11});',
  'const currentIndex=transit.getSaturnTransitCurrentPeriodIndex(result.periods);',
  'const selected=transit.selectSaturnSpecialTransitPeriods(result.periods,currentIndex);',
  'const jupiterModule=await import("/horoscope/offline/jupiter-transit.browser.mjs?v=20261206-jupiter-events-v1");',
  'const jupiter=await jupiterModule.calculateJupiterTransitEvents({startTimestamp:result.periods[currentIndex].startTimestamp,endTimestamp:result.periods[currentIndex].endTimestamp,janmaRasiIndex:11});',
  'const saturnEventsModule=await import("/horoscope/offline/saturn-transit-events.browser.mjs?v=20261206-shani-events-v1");',
  'const saturnEvents=await saturnEventsModule.calculateSaturnTransitEvents({startTimestamp:result.periods[currentIndex].startTimestamp,endTimestamp:result.periods[currentIndex].endTimestamp});',
  'const stationSwe=provider.getSweSync();stationSwe.setSiderealLahiri();const stationFlags=2|256|65536;',
  'const stationSpeedAt=(timestamp,body)=>{const d=new Date(timestamp);const jd=stationSwe.utcToJd(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate(),d.getUTCHours(),d.getUTCMinutes(),d.getUTCSeconds()+d.getUTCMilliseconds()/1000);return Number(stationSwe.calc(jd.et,body,stationFlags).speed);};',
  'const stationChecks=(events,body)=>{const seen=new Set();return events.filter(e=>String(e.type).includes("ஸ்தம்பனம்")||String(e.type).includes("வக்கிரத் தொடக்கம்")).filter(e=>{if(seen.has(e.timestamp))return false;seen.add(e.timestamp);return true;}).map(e=>{const before=stationSpeedAt(e.timestamp-3600000,body),at=stationSpeedAt(e.timestamp,body),after=stationSpeedAt(e.timestamp+3600000,body);const startsRetrograde=String(e.type).includes("வக்கிரத் தொடக்கம்")||String(e.type).includes("வக்கிர ஸ்தம்பனம்");return {timestamp:e.timestamp,type:e.type,before,at,after,directionValid:startsRetrograde?before>0&&after<0:before<0&&after>0};});};',
  'const saturnStationChecks=stationChecks(saturnEvents.events,provider.C.SATURN),jupiterStationChecks=stationChecks(jupiter.events,provider.C.JUPITER);',
  'const reference=Date.parse("2026-12-06T06:30:00Z");',
  'const payload={available:result.available,engine:result.engine,ayanamsaDegrees:context.ayanamsaDegrees,providerReused:originalInstance===provider.getSweSync(),jupiterAvailable:jupiter.available,jupiterEngine:jupiter.engine,jupiterEventCount:jupiter.events.length,jupiterHouse:jupiter.house,saturnEventsAvailable:saturnEvents.available,saturnEventsEngine:saturnEvents.engine,saturnEventCount:saturnEvents.events.length,saturnStationChecks,jupiterStationChecks,saturnAstaOrbDegrees:saturnEvents.astaOrbDegrees,saturnAticharaThreshold:saturnEvents.aticharaThresholdDegreesPerDay,domTransferPreserved:domTransfer.preserved,domTransferText:domTransfer.text,periodCount:result.periods.length,currentIndex:currentIndex,pastCount:result.periods.slice(0,currentIndex).length,futureCount:result.periods.length-currentIndex-1,specialPreviousCount:selected.previous.length,specialCurrentKey:selected.current?.classification?.key||null,specialNextCount:selected.next.length,transitRasi:result.transitRasiEnglish,houseFromMoon:result.houseFromMoon,longitude:result.longitude,currentPeriod:result.periods[currentIndex],continuous:result.periods.every((p,i)=>i===0||result.periods[i-1].endTimestamp===p.startTimestamp),referenceInside:result.periods[currentIndex].startTimestamp<=reference&&reference<result.periods[currentIndex].endTimestamp};',
  'window.__smvShaniRuntimeResult=payload;document.getElementById("result").textContent=JSON.stringify(payload,null,2);document.body.dataset.status="ok";',
  '}catch(error){document.getElementById("result").textContent=String(error&&error.stack||error);document.body.dataset.status="error";}})();',
  '</script></body></html>'
].join('\n');
await mkdir(outputDir,{recursive:true});
await writeFile(fixturePath,html,'utf8');
const mimeFor=path=>({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.wasm':'application/wasm','.png':'image/png','.se1':'application/octet-stream','.data':'application/octet-stream'}[extname(path).toLowerCase()]||'application/octet-stream');
const server=createServer(async(req,res)=>{
  let pathname;try{pathname=decodeURIComponent(new URL(req.url||'/', 'http://127.0.0.1').pathname);}catch(_){res.writeHead(400);res.end('Bad URL');return;}
  const target=resolve(publicRoot,'.'+pathname);
  if(target!==publicRoot&&!target.startsWith(publicRoot+sep)){res.writeHead(403);res.end('Forbidden');return;}
  try{const content=await readFile(target);res.writeHead(200,{'Content-Type':mimeFor(target),'Cache-Control':'no-store','Access-Control-Allow-Origin':'*'});res.end(content);}
  catch(_){res.writeHead(404);res.end('Not found');}
});
let browser;const pageErrors=[];
try{
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  const port=server.address().port;
  browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true,protocolTimeout:300000});
  const page=await browser.newPage();
  page.on('pageerror',error=>pageErrors.push(String(error?.stack||error)));
  page.on('console',message=>{if(message.type()==='error')pageErrors.push(message.text());});
  await page.goto('http://127.0.0.1:'+port+'/__shani-gochara-runtime-smoke.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.body.dataset.status==='ok'||document.body.dataset.status==='error',{timeout:300000});
  const status=await page.evaluate(()=>document.body.dataset.status);
  const payload=await page.evaluate(()=>window.__smvShaniRuntimeResult||null);
  const errorText=await page.$eval('#result',el=>el.textContent);
  if(status!=='ok')throw new Error('Chromium Shani runtime failed: '+errorText);
  assert.ok(payload);
  assert.equal(payload.available,true);
  assert.match(payload.engine,/Swiss Ephemeris SWIEPH.*Lahiri/);
  assert.ok(Number.isFinite(payload.ayanamsaDegrees));
  assert.equal(payload.providerReused,true);
  assert.equal(payload.jupiterAvailable,true);
  assert.match(payload.jupiterEngine,/Swiss Ephemeris SWIEPH.*Lahiri/);
  assert.ok(payload.jupiterEventCount>0);
  assert.ok(Number.isInteger(payload.jupiterHouse.house));
  assert.equal(payload.saturnEventsAvailable,true);
  assert.match(payload.saturnEventsEngine,/Swiss Ephemeris SWIEPH.*Lahiri/);
  assert.equal(payload.saturnAstaOrbDegrees,15);
  assert.ok(payload.saturnEventCount>0);
  assert.ok(payload.saturnStationChecks.length>=2,'real Saturn retrograde stations must be present in the active period');
  assert.ok(payload.jupiterStationChecks.length>=2,'real Jupiter retrograde stations must be present in the active period');
  for(const check of [...payload.saturnStationChecks,...payload.jupiterStationChecks]){
    assert.equal(check.directionValid,true,'station must reverse apparent geocentric longitude speed: '+JSON.stringify(check));
    assert.ok(Math.abs(check.at)<0.005,'speed at the refined station should be near zero: '+JSON.stringify(check));
  }
  assert.equal(payload.domTransferPreserved,true);
  assert.equal(payload.domTransferText,'special Saturn periods rendered');
  assert.ok(payload.periodCount<=97);
  assert.ok(payload.pastCount>=6&&payload.pastCount<=48);
  assert.ok(payload.futureCount>=6&&payload.futureCount<=48);
  assert.equal(payload.currentIndex,payload.pastCount);
  assert.equal(payload.periodCount,payload.pastCount+payload.futureCount+1);
  assert.equal(payload.specialPreviousCount,6);
  assert.equal(payload.specialNextCount,6);
  assert.ok(payload.specialCurrentKey===null||['vyaya','janma','paadha','arthashtama','kantaka','ashtama'].includes(payload.specialCurrentKey));
  assert.equal(payload.continuous,true);
  assert.equal(payload.referenceInside,true);
  assert.ok(Number.isFinite(payload.longitude));
  assert.equal(pageErrors.length,0,'Browser errors: '+pageErrors.join('\n'));
  await page.screenshot({path:screenshotPath,fullPage:true});
  await writeFile(resultPath,JSON.stringify({status:'passed',...payload},null,2)+'\n','utf8');
  process.stdout.write(JSON.stringify({status:'passed',periods:payload.periodCount,currentIndex:payload.currentIndex,pastTransitPeriods:payload.pastCount,futureTransitPeriods:payload.futureCount,previousSpecial:payload.specialPreviousCount,currentSpecial:payload.specialCurrentKey,nextSpecial:payload.specialNextCount,providerReused:payload.providerReused,domTransferPreserved:payload.domTransferPreserved,transitRasi:payload.transitRasi},null,2)+'\n');
}catch(error){
  try{await writeFile(resultPath,JSON.stringify({status:'failed',error:String(error?.stack||error),pageErrors},null,2)+'\n','utf8');}catch(_){}
  if(browser){try{const pages=await browser.pages();if(pages[0])await pages[0].screenshot({path:screenshotPath,fullPage:true});}catch(_){}}
  throw error;
}finally{
  if(browser)await browser.close();
  await new Promise(done=>server.close(done));
  await rm(fixturePath,{force:true});
}
