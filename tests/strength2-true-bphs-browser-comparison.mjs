#!/usr/bin/env node
/**
 * Real Chromium browser comparison of the legacy SMV strength2 composite
 * and the currently integrated TRUE_BPHS_SHADBALA_SWISS_EPHE engine.
 * Diagnostic-only: neither calculation nor chart UI is modified.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.wasm':'application/wasm','.se1':'application/octet-stream','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url||'/', 'http://127.0.0.1');
    if(url.pathname==='/favicon.ico'){res.writeHead(204).end();return;}
    if(url.pathname==='/__smv_strength2_browser_test__'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
      res.end('<!doctype html><html><head><meta charset="utf-8"><title>SMV Shadbala browser QA</title></head><body></body></html>');
      return;
    }
    const filename=path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if(filename!==root&&!filename.startsWith(root+path.sep)){res.writeHead(403).end('forbidden');return;}
    const bytes=await fs.readFile(filename);
    res.writeHead(200,{'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Access-Control-Allow-Origin':'*'});
    res.end(bytes);
  }catch(error){res.writeHead(error?.code==='ENOENT'?404:500).end(String(error?.message||error));}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const baseUrl='http://127.0.0.1:'+server.address().port;
let browser;
const browserErrors=[];
try{
  browser=await puppeteer.launch({args:chromium.args,defaultViewport:{width:1440,height:1000},executablePath:await chromium.executablePath(),headless:true});
  const page=await browser.newPage();
  page.setDefaultTimeout(120000);
  page.on('pageerror',error=>browserErrors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')browserErrors.push(message.text());});
  await page.goto(baseUrl+'/__smv_strength2_browser_test__',{waitUntil:'load'});
  const report=await page.evaluate(async()=>{
    const {calculateVedicChart}=await import('/public/horoscope/offline/server-wrapper.browser.mjs');
    const chart=await calculateVedicChart({name:'SMV strength2 vs TRUE BPHS browser comparison',date:'1992-06-17',time:'10:30',lat:11.232,lon:78.880,timezone:'Asia/Kolkata',timeZone:'Asia/Kolkata',utcOffsetMinutes:330});
    const names=['சூரியன்','சந்திரன்','செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி'];
    const rows=names.map(name=>{
      const planet=chart.planets.find(row=>row.name===name);
      if(!planet)throw new Error('Missing chart planet: '+name);
      const old=planet.strength2,current=planet.strength6,six=current?.components;
      if(!old?.available)throw new Error(name+' legacy strength2 unavailable: '+(old?.reason||'no result'));
      if(!current?.available)throw new Error(name+' TRUE BPHS Shadbala unavailable');
      const legacy={sthana:old.components.sthana,dig:old.components.dig,kala:old.components.kala,cheshta:old.components.cheshta,naisargika:old.components.naisargika,drik:old.components.drik};
      const bphs={sthana:six.sthana.total,dig:six.dig,kala:six.kala.total,cheshta:six.cheshta,naisargika:six.naisargika,drik:six.drik};
      const deltas=Object.fromEntries(Object.keys(legacy).map(key=>[key,Number((legacy[key]-bphs[key]).toFixed(3))]));
      return {name,longitude:planet.longitude,bhava:planet.bhava,legacyComponents:legacy,legacyTotal:old.total,legacyPercent:old.percent,legacyGrade:old.grade,bphsComponents:bphs,bphsTotalVirupa:current.totalVirupa,bphsTotalRupa:current.totalRupa,bphsRatio:current.ratio,deltas};
    });
    return {engine:chart.engine,engineVersion:chart.engineVersion,shadbalaMethod:chart.shadbalaMethod,referenceFrameId:chart.referenceFrameId,ayanamsaName:chart.ayanamsaName,ayanamsa:chart.ayanamsa,birth:{date:chart.birth.date,time:chart.birth.time,latitude:chart.birth.latitude,longitude:chart.birth.longitude,utcOffsetMinutes:chart.birth.utcOffsetMinutes},rows,nodes:chart.planets.filter(p=>p.name==='ராகு'||p.name==='கேது').map(p=>({name:p.name,strength2:p.strength2,strength6:p.strength6}))};
  });
  assert.equal(report.shadbalaMethod,'TRUE_BPHS_SHADBALA_SWISS_EPHE','current BPHS engine remains the active chart method');
  assert.equal(report.referenceFrameId,'SWISS_EPHEMERIS_TRUE_ECLIPTIC_OF_DATE_EFFECTIVE_LAHIRI_V1');
  assert.equal(report.ayanamsaName,'Effective Lahiri');
  assert.equal(report.rows.length,7);
  for(const row of report.rows){
    for(const key of ['sthana','dig','kala','cheshta','naisargika','drik']){
      assert.ok(Number.isFinite(row.legacyComponents[key]),row.name+' legacy '+key+' finite');
      assert.ok(Number.isFinite(row.bphsComponents[key]),row.name+' BPHS '+key+' finite');
      assert.ok(Number.isFinite(row.deltas[key]),row.name+' '+key+' delta finite');
    }
    assert.ok(Number.isFinite(row.legacyTotal),row.name+' legacy total finite');
    assert.ok(Number.isFinite(row.legacyPercent),row.name+' legacy percent finite');
  }
  assert.equal(report.nodes.length,2);
  for(const node of report.nodes){
    assert.equal(node.strength2?.available,false,node.name+' excluded from legacy seven-graha composite');
    assert.equal(node.strength6?.available,false,node.name+' excluded from BPHS seven-graha Shadbala');
  }
  assert.deepEqual(browserErrors,[],'Chromium must have no page or console errors');
  console.log('SMV ASTRO — REAL CHROMIUM SHADBALA COMPARISON');
  console.log('Birth: '+report.birth.date+' '+report.birth.time+' | '+report.birth.latitude+','+report.birth.longitude+' | UTC offset '+report.birth.utcOffsetMinutes);
  console.log('Frame: '+report.referenceFrameId+' | Ayanamsa: '+report.ayanamsaName+' '+report.ayanamsa);
  console.log('Active engine (unchanged): '+report.shadbalaMethod);
  console.log('Legacy engine: swiss_vedic.js strength2 (six-component composite; not classical BPHS Shadbala)');
  console.log('');
  console.log('Graha | strength2 total | strength2 % | BPHS Virupa | BPHS Rupa | Sthana Δ | Dig Δ | Kala Δ | Cheshta Δ | Naisargika Δ | Drik Δ');
  for(const row of report.rows){const d=row.deltas;console.log([row.name,row.legacyTotal,row.legacyPercent,row.bphsTotalVirupa,row.bphsTotalRupa,d.sthana,d.dig,d.kala,d.cheshta,d.naisargika,d.drik].join(' | '));}
  console.log('\nJSON_RESULT_BEGIN\n'+JSON.stringify(report,null,2)+'\nJSON_RESULT_END');
  console.log('PASS: both engines calculated independently for all seven grahas in real Chromium; current BPHS engine remains active; Rahu/Ketu excluded.');
}finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
