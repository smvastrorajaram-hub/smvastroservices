import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import {readFile,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const publicRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public');
const onlineResults=[{
  place:'Perth, Western Australia, Australia',
  name:'Perth',admin1:'Western Australia',admin2:'',
  country:'Australia',latitude:-31.9523,longitude:115.8613,
  geonameId:2063523,timezone:'',timezoneSource:'geonames-pending'
}];
let onlineDelayMs=2800;
let onlineCalls=0;

const mime=new Map([
  ['.html','text/html; charset=utf-8'],['.js','text/javascript; charset=utf-8'],
  ['.mjs','text/javascript; charset=utf-8'],['.css','text/css; charset=utf-8'],
  ['.json','application/json; charset=utf-8'],['.wasm','application/wasm'],
  ['.svg','image/svg+xml'],['.png','image/png'],['.webp','image/webp']
]);

const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url||'/', 'http://127.0.0.1');
    if(url.pathname==='/__test/location-search.html'){
      const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Location Search Performance Fixture</title></head><body><label>Birth place <input id="birthPlace" autocomplete="off"></label><label>Consultation place <input id="privateConsultBirthPlace"></label><script>window.SMV_LOCATION_BACKEND=location.origin;</script><script src="/horoscope/location-search-online-offline.js"></script><script src="/main-location-search.js"></script></body></html>';
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
      res.end(html);return;
    }
    if(url.pathname==='/api/locations/search'){
      onlineCalls+=1;
      const delay=onlineDelayMs;
      const timer=setTimeout(()=>{
        if(res.destroyed)return;
        const body=JSON.stringify({ok:true,provider:'GeoNames-fixture',rows:onlineResults});
        res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
        res.end(body);
      },delay);
      res.on('close',()=>clearTimeout(timer));
      return;
    }
    if(url.pathname==='/api/locations/timezone'){
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify({ok:true,timezoneId:'Australia/Perth'}));return;
    }
    let pathname=decodeURIComponent(url.pathname);
    if(pathname==='/')pathname='/index.html';
    const file=path.resolve(publicRoot,'.'+pathname);
    if(file!==publicRoot&&!file.startsWith(publicRoot+path.sep)){
      res.writeHead(403);res.end('Forbidden');return;
    }
    const info=await stat(file);
    if(!info.isFile()){res.writeHead(404);res.end('Not found');return;}
    const body=await readFile(file);
    const headers={'Content-Type':mime.get(path.extname(file).toLowerCase())||'application/octet-stream','Cache-Control':'no-store','Vary':'Accept-Encoding'};
    if(path.extname(file).toLowerCase()==='.json'&&body.length>=1024&&/\bgzip\b/i.test(String(req.headers['accept-encoding']||''))){
      const compressed=gzipSync(body,{level:6});
      headers['Content-Encoding']='gzip';headers['Content-Length']=compressed.length;
      res.writeHead(200,headers);res.end(compressed);return;
    }
    headers['Content-Length']=body.length;
    res.writeHead(200,headers);res.end(body);
  }catch(error){
    if(!res.headersSent){res.writeHead(error?.code==='ENOENT'?404:500,{'Content-Type':'text/plain; charset=utf-8'});res.end('Location search test server error: '+String(error?.message||error));}
  }
});

await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
  browser=await puppeteer.launch({
    args:chromium.args,
    executablePath:await chromium.executablePath(),
    headless:true,
    protocolTimeout:120000
  });
  const page=await browser.newPage();
  await page.setViewport({width:390,height:844,deviceScaleFactor:1});
  page.setDefaultTimeout(15_000);
  await page.goto(origin+'/__test/location-search.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.__smvSearchPlacesOnlineOffline==='function');

  // Cold browser entry point: a slow GeoNames response must not block the
  // India offline P-shard result. Includes input debounce, shard fetch/parse,
  // alias matching, result formatting and visible DOM rendering.
  await page.evaluate(()=>{
    const input=document.querySelector('#birthPlace');
    window.__offlineStartedAt=performance.now();
    input.value='Per';
    input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await page.waitForFunction(()=>{
    return [...document.querySelectorAll('#birthPlaceSearchResults .smv-main-place-row')]
      .some(button=>/Perambalur/i.test(button.textContent));
  },{timeout:2000});
  const offlineFirst=await page.evaluate(()=>{
    const rows=[...document.querySelectorAll('#birthPlaceSearchResults .smv-main-place-row')].map(x=>x.textContent.trim());
    return {elapsedMs:performance.now()-window.__offlineStartedAt,rows:rows.slice(0,12)};
  });
  assert.ok(offlineFirst.elapsedMs<=2000,'Cold Offline "Per" must render within 2,000 ms; got '+Math.round(offlineFirst.elapsedMs)+' ms.');
  assert.ok(offlineFirst.rows.some(row=>/Perambalur/i.test(row)),'Offline results must include Perambalur.');

  // A worldwide-only query must survive GeoNames latency above the old 1.5 s
  // browser timeout. The production Worker permits up to 8.5 s upstream.
  onlineDelayMs=2800;
  const delayedWorldwide=await page.evaluate(async()=>{
    const started=performance.now();
    const rows=await window.__smvSearchPlacesOnlineOffline('Perth',70);
    return {elapsedMs:performance.now()-started,rows:rows.map(row=>row.place)};
  });
  assert.ok(delayedWorldwide.rows.some(row=>/Perth, Western Australia, Australia/i.test(row)),
    'Worldwide Perth must still appear when GeoNames takes 2,800 ms.');
  assert.ok(delayedWorldwide.elapsedMs>=2500&&delayedWorldwide.elapsedMs<4500,
    'The delayed worldwide result must arrive after the simulated 2,800 ms response; got '+Math.round(delayedWorldwide.elapsedMs)+' ms.');

  // Online and offline results should merge without waiting for the offline
  // lookup to repeat; assert provenance and both representative place matches.
  onlineDelayMs=120;
  const both=await page.evaluate(async()=>{
    const started=performance.now();
    let finish;
    const ready=new Promise(resolve=>{finish=resolve;});
    window.__smvBothSourcesState={done:false,rows:[]};
    const onUpdate=(rows,meta)=>{
      const hasOnline=rows.some(row=>row.locationSource==='online'&&/Perth/i.test(row.place));
      const hasOffline=rows.some(row=>row.locationSource==='offline'&&/Perambalur/i.test(row.place));
      window.__smvBothSourcesState={done:hasOnline&&hasOffline,rows:rows.map(row=>({place:row.place,source:row.locationSource})),meta};
      if(hasOnline&&hasOffline)finish(window.__smvBothSourcesState);
    };
    await window.__smvSearchPlacesOnlineOffline('Per',70,undefined,onUpdate);
    if(!window.__smvBothSourcesState.done){
      const timeout=setTimeout(()=>finish(window.__smvBothSourcesState),1900);
      const output=await ready;
      clearTimeout(timeout);
    }else{
      await ready;
    }
    return {elapsedMs:performance.now()-started,...window.__smvBothSourcesState};
  });
  assert.ok(both.done,'Both online Perth and offline Perambalur must appear in the merged result list.');
  const indiaIndex=both.rows.findIndex(row=>row.source==='offline'&&/Perambalur/i.test(row.place));
  const worldOnlineIndex=both.rows.findIndex(row=>row.source==='online'&&/Perth/i.test(row.place));
  assert.ok(indiaIndex>=0&&worldOnlineIndex>indiaIndex,
    'India Offline results must be displayed before worldwide GeoNames results.');
  assert.ok(both.elapsedMs<=2000,'Online+offline merged "Per" results must complete within 2,000 ms; got '+Math.round(both.elapsedMs)+' ms.');

  console.log(JSON.stringify({
    pass:true,
    thresholdMs:2000,
    offlineFirstMs:Math.round(offlineFirst.elapsedMs),
    onlineAndOfflineMergedMs:Math.round(both.elapsedMs),
    offlineExample:offlineFirst.rows.find(row=>/Perambalur/i.test(row)),
    onlineExample:both.rows.find(row=>row.source==='online'&&/Perth/i.test(row.place)),
    offlineExampleMerged:both.rows.find(row=>row.source==='offline'&&/Perambalur/i.test(row.place)),
    mockedOnlineCalls:onlineCalls
  }));
}finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
