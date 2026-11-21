import assert from 'node:assert/strict';
import http from 'node:http';
import {createReadStream,existsSync,statSync} from 'node:fs';
import {resolve,sep,extname} from 'node:path';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const publicRoot=resolve(process.cwd(),'public');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.wasm':'application/wasm','.bin':'application/octet-stream','.data':'application/octet-stream'};
const smokeHtml='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><h1>SMV Horoscope worker smoke</h1></body></html>';
const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url||'/', 'http://127.0.0.1').pathname);
  if(pathname==='/worker-smoke.html'){res.writeHead(200,{'content-type':mime['.html']});res.end(smokeHtml);return;}
  const file=resolve(publicRoot,'.'+pathname);
  if(!file.startsWith(publicRoot+sep)||!existsSync(file)||!statSync(file).isFile()){res.writeHead(404);res.end('Not found');return;}
  res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream','cache-control':'no-store'});
  createReadStream(file).pipe(res);
});
await new Promise((resolveListen,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolveListen);});
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
  browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
  const page=await browser.newPage();
  await page.goto(origin+'/worker-smoke.html',{waitUntil:'load'});
  const results=await page.evaluate(async({workerUrl})=>{
    const worker=new Worker(workerUrl,{type:'module'});
    const body={date:'1992-06-15',time:'10:30',lat:11.23,lon:78.88,height:0,utcOffsetMinutes:330,houseSystem:'S',name:'SMV QA',birthPlace:'Perambalur',timezone:'Asia/Kolkata',dailyDate:'2026-11-22',dailyTime:'12:00',tajakaYear:2026};
    const run=(id,language)=>new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(new Error('Full Horoscope worker timed out for '+language)),120000);
      const handler=event=>{
        if(Number(event.data?.id)!==id)return;
        worker.removeEventListener('message',handler);clearTimeout(timeout);
        if(event.data?.ok!==true)reject(new Error(event.data?.error||'Worker failed for '+language));
        else resolve(event.data.result);
      };
      worker.addEventListener('message',handler);
      worker.postMessage({id,body:{...body,language}});
    });
    try{
      const ta=await run(1,'ta');
      const en=await run(2,'en');
      return {ta:{ok:ta?.ok,complete:ta?.meta?.complete,language:ta?.__smvPrecomputedLanguage,planetCount:ta?.chart?.planets?.length,lagna:ta?.chart?.lagna?.longitude,phase4:!!ta?.phase4,advanced:Object.keys(ta?.advanced||{})},en:{ok:en?.ok,complete:en?.meta?.complete,language:en?.__smvPrecomputedLanguage,planetCount:en?.chart?.planets?.length,lagna:en?.chart?.lagna?.longitude,phase4:!!en?.phase4,advanced:Object.keys(en?.advanced||{})}};
    }finally{worker.terminate();}
  },{workerUrl:origin+'/horoscope/offline/horoscope-precompute.worker.mjs?v=20261122-full-precompute-v1'});
  const required=['ashtakavarga','vargas','avastha','avakhada','kota','sudarshana','sarvatobhadra','planetRelations','remedies','phase2','tajaka'];
  for(const lang of ['ta','en']){
    const row=results[lang];
    assert.equal(row.ok,true,lang+' worker returned ok');
    assert.equal(row.complete,true,lang+' worker returned a complete Full Horoscope');
    assert.equal(row.language,lang,lang+' worker preserved report language');
    assert.equal(row.planetCount,9,lang+' Full Horoscope includes all nine grahas');
    assert.ok(Number.isFinite(row.lagna),lang+' Full Horoscope includes a numeric Lagna');
    assert.equal(row.phase4,true,lang+' Full Horoscope includes the complete Dasa payload');
    for(const key of required)assert.ok(row.advanced.includes(key),lang+' Full Horoscope contains '+key);
  }
  console.log(JSON.stringify({pass:true,languages:['ta','en'],fullAdvancedSections:required,worker:'module Web Worker + canonical offline engine'}));
}finally{
  if(browser)await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
