// Browser and A4 Print QA: all 3 styles, real two-person Swiss/Varga/BAV data.
import assert from 'node:assert/strict';
import {mkdir,writeFile,stat,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
function assertNoSparsePrintPages(pdfPath,label){
 // A disclaimer-only page is technically valid PDF, but a layout regression.
 // Inspect text from the actual Chromium PDF, not just the source DOM.
 const extracted=execFileSync('pdftotext',['-layout',pdfPath,'-'],{encoding:'utf8',maxBuffer:64*1024*1024});
 const pages=extracted.split('\f');
 if(pages.length && !pages.at(-1).trim()) pages.pop();
 const sparse=[];
 for(let i=1;i<pages.length;i++){
  const compact=pages[i].replace(/\s/gu,'');
  if(compact.length<140)sparse.push({page:i+1,characters:compact.length,preview:pages[i].trim().replace(/\s+/gu,' ').slice(0,180)});
 }
 assert.equal(sparse.length,0,label+': near-empty/orphaned PDF page(s): '+JSON.stringify(sparse));
 return pages.length;
}

import {full} from '../public/horoscope/offline/offline-engine.mjs';
import {transit} from '../public/horoscope/offline/transit_panchang.browser.mjs';
import {renderBasicMatching} from '../public/horoscope/marriage-basic-report.mjs';
const root=new URL('../public/horoscope/',import.meta.url),output=new URL('../marriage-print-smoke-output/',import.meta.url);
const rootPath=resolve(fileURLToPath(root));
await mkdir(output,{recursive:true});
// Serve the fixtures over a same-origin loopback HTTP server. A file:// page
// can report a CSS FontFace as loaded while Chromium refuses to embed its local
// WOFF2 resource in the printed PDF; production uses ordinary HTTP(S).
const mimeTypes={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url||'/', 'http://127.0.0.1').pathname);
  const filePath=resolve(rootPath,'.'+pathname);
  if(filePath!==rootPath&&!filePath.startsWith(rootPath+sep)){res.writeHead(403);res.end('Forbidden');return;}
  const bytes=await readFile(filePath);
  res.writeHead(200,{'Content-Type':mimeTypes[extname(filePath)]||'application/octet-stream','Cache-Control':'no-store'});
  res.end(bytes);
 }catch(_){res.writeHead(404);res.end('Not found');}
});
await new Promise((resolvePromise,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolvePromise);});
const origin=`http://127.0.0.1:${server.address().port}/`;
const people=[];
for(const [name,date,time,lat,lon,zone,utc] of [
 ['Bride audit','1992-07-31','22:05',11.232,78.88,'Asia/Kolkata',330],
 ['Groom audit','1994-06-15','13:03',51.5074,-.1278,'Europe/London',60]]){
 const r=await full({name,date,time,lat,lon,utcOffsetMinutes:utc,language:'ta'});
 assert.ok(r.ok&&r.advanced,'complete Swiss natal and classical calculations');
 Object.assign(r.chart,{advanced:r.advanced,birthName:name,birthDate:date,birthTime:time,birthPlace:name,birthLat:lat,birthLon:lon,birthTimezone:zone,birthOffsetMinutes:utc});
 people.push(r.chart);
}
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
const results=[];
try{
 const page=await browser.newPage();
 for(const [style,groomStyle] of [['south','south'],['north','north'],['east','east'],['north','east']]){
  const testName=style===groomStyle?style:style+'-'+groomStyle;
  const html=await renderBasicMatching(people[0],people[1],{
   language:'ta',brideStyle:style,groomStyle,reviewDate:'2026-10-16',
   transitFn:input=>transit(input),poruthamRows:[['தினம்',true,''],['ரஜ்ஜு',false,'']]
  });
  assert.ok(html.includes('அந்தரம்')&&html.includes('மகாதசை')&&html.includes('புக்தி'), 'Native report HTML contains Mahadasha/Bhukti/Antaram rows: '+testName);
  assert.ok(!html.includes('Uttara Kalamrita இடைக்காலக் கூறுகள்')&&!html.includes('யுத்தம் (UK)'), 'No foreign-method note or separate Yuddha column: '+testName);
  assert.ok(html.includes('mm-base-shad-components')&&html.includes('மொத்த ஷட்பலம் (விரூபம்)')&&html.includes('மொத்த ரூபா')&&html.includes('தேவையான ரூபா')&&html.includes('விகிதம்')&&html.includes('தரவரிசை'),
   'Six Bala components, final total, Rupa, required Rupa, rank and strength status render in Tamil: '+testName);
  assert.ok(html.includes('smv-shadbala-section'),'Shadbala heading and table are inside one print-break wrapper: '+testName);
  assert.ok(!html.includes('smv-shadbala-method-note'),'Matching print output omits the internal Shadbala validation note: '+testName);
  assert.ok(!/(?:smv-cg-rajan-ayurdaya|smv-bv-raman-ayurdaya|Matched horoscope rules for longevity categories|Average Ayurdaya|ஆயுர்த்தாயம்|அஷ்டகவர்க்க ஆயுர்த்தாயம்|Chapter XIV)/iu.test(html),
   'Matching native report excludes the requested Ayurdaya and matched longevity-category appendices: '+testName);
  assert.ok(html.includes('பின்னாஷ்டகவர்க்கம்')&&html.includes('மொத்த ஷட்பலம் (விரூபம்)'),
   'Ordinary Ashtakavarga and Shadbala remain in the Matching report: '+testName);
  const fixture=new URL('__matching_print_smoke_temp.html',root);
  const document='<html lang="ta"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="horoscope.css?v=20261019-ayurdaya-selected-total-v251"><link rel="stylesheet" href="chart-style.css"><link rel="stylesheet" href="marriage-basic-report.css?v=20261121-bilingual-report-longevity-removal-v2"><link rel="stylesheet" href="horoscope-readings.css"><link rel="stylesheet" href="smv-ui.css"><link rel="stylesheet" href="header-layout.css"><link rel="stylesheet" href="v358-result-layout.css"><link rel="stylesheet" href="v359-symmetric-gutters.css"><link rel="stylesheet" href="report-print.css" media="print"></head><body class="smv-v12-theme"><div id="smvMarriageMatching"><main class="mm-full-results mm-v281-results mm-v308-results" id="printReport">'+html+'</main></div></body></html>';
  await writeFile(fixture,document);
  await page.setViewport({width:360,height:800,deviceScaleFactor:1});
  await page.goto(new URL('__matching_print_smoke_temp.html',origin).href,{waitUntil:'load'});
  const mobile=await page.evaluate(()=>{
   const charts=[...document.querySelectorAll('.mm-base-chart')];
   const tables=[...document.querySelectorAll('.mm-base-table')];
   const first=charts[0],groom=charts[4],rectangle=first?.getBoundingClientRect();
   const cell0=first?.querySelector('.mm-base-pos-0')?.getBoundingClientRect();
   const cell11=first?.querySelector('.mm-base-pos-11')?.getBoundingClientRect();
   const wrap=document.querySelector('.mm-base-shad-components')?.closest('.mm-base-scroll');
   const shadTable=document.querySelector('.mm-base-shad-components');
   const td=document.querySelector('.mm-base-shad-components td');
   const extra=charts.map(c=>c.innerText).join(' ');
   const allPlanets=[...document.querySelectorAll('.mm-base-planet')].map(c=>c.textContent);
   return {
    charts:charts.length,tables:tables.length,firstStyle:first?.dataset.chartStyle,groomStyle:groom?.dataset.chartStyle,
    rectWidth:rectangle?.width||0,
    firstCell:{left:cell0?.left-rectangle?.left,top:cell0?.top-rectangle?.top},
    lastCell:{left:cell11?.left-rectangle?.left,top:cell11?.top-rectangle?.top},
    whiteSpace:td&&getComputedStyle(td).whiteSpace,
    scrollWidth:wrap?.scrollWidth,clientWidth:wrap?.clientWidth,
    shadbalaHeaders:[...(shadTable?.querySelectorAll('thead th')||[])].map(th=>th.textContent.trim()),
    lineCount:allPlanets.length,
    splitNames:/மேஷம்|ரிஷபம்|மிதுனம்|கடகம்|சிம்மம்|கன்னி|துலாம்|விருச்சிகம்|தனுசு|மகரம்|கும்பம்|மீனம்/.test(extra),
    longPlanet:allPlanets.some(x=>x.length>5),
    svgPath:first?.querySelector('.mm-base-geometry path')?.getAttribute('d')||''
   };
  });
  assert.equal(mobile.firstStyle,style,'Incorrect bride selected style: '+style);
  assert.equal(mobile.groomStyle,groomStyle,'Incorrect groom selected style: '+groomStyle);
  assert.ok(mobile.charts===8,'D1/D9/Bhava/Gochara for both users: '+style);
  assert.ok(mobile.tables>=20,'Full technical tables for both users: '+style);
  assert.ok(mobile.rectWidth>=250&&mobile.rectWidth<=360,'Chart mobile size: '+style);
  assert.equal(mobile.whiteSpace,'nowrap','No split words in Shadbala mobile table: '+style);
  assert.ok(mobile.scrollWidth>mobile.clientWidth,'Wide tables must scroll on mobile: '+style);
  assert.ok(mobile.shadbalaHeaders.length===12&&mobile.shadbalaHeaders.some(x=>x.includes('மொத்த ஷட்பலம்'))&&mobile.shadbalaHeaders.includes('தரவரிசை'),
    'Scrollable Tamil Matching Shadbala has all twelve columns: '+style);
  assert.ok(!mobile.splitNames&&!mobile.longPlanet,'Charts must contain only short planet codes without sign names: '+style);
  assert.ok(mobile.lineCount>25,'All planet codes present: '+style);
  if(style==='south'){
   assert.ok(mobile.lastCell.left<5&&mobile.lastCell.top<5,'Pisces sign remains top-left in South chart');
   assert.ok(mobile.firstCell.top<5&&mobile.firstCell.left>mobile.rectWidth*.2,'Aries is at top second cell');
   assert.ok(mobile.svgPath.includes('M0 50H25'),'True blank central South box exists');
  }else if(style==='north'){
   assert.ok(mobile.svgPath.includes('M0 0L100 100'),'North diamond chart geometry');
  }else{
   assert.ok(mobile.svgPath.includes('M33.333 0V100'),'East Bengal style geometry');
  }
  await page.screenshot({path:fileURLToPath(new URL('matching-mobile-'+testName+'.png',output)),fullPage:true});
  await page.emulateMediaType('print');
  const pdfPath=new URL('matching-print-'+testName+'.pdf',output);
  await page.pdf({path:fileURLToPath(pdfPath),format:'A4',printBackground:true,preferCSSPageSize:true});
  const {size}=await stat(pdfPath);
  assert.ok(size>25000,'PDF is not empty: '+style);
  const pageCount=assertNoSparsePrintPages(fileURLToPath(pdfPath),'Matching '+testName);
  assert.ok(pageCount>=2,'Matching report should paginate to multiple pages: '+testName);
  const print=await page.evaluate(async()=>{
   const first=document.querySelector('.mm-base-chart'),groom=document.querySelectorAll('.mm-base-chart')[4],css=getComputedStyle(first),rect=first.getBoundingClientRect();
   const shadbalaSection=document.querySelector('.smv-shadbala-section');
   const shadbalaBreakInside=shadbalaSection?getComputedStyle(shadbalaSection).breakInside:'missing';
   await document.fonts.ready;
   const tamilFonts=await document.fonts.load('8pt SMVTamil','ஷட்பலத்தின் அடிப்படையில் தேர்வு');
   const tamilFontReady=tamilFonts.some(face=>face.family.replace(/["']/g,'').includes('SMVTamil'))&&document.fonts.check('8pt SMVTamil','ஷட்பலத்தின் அடிப்படையில் தேர்வு');
   return {style:first.dataset.chartStyle,groomStyle:groom.dataset.chartStyle,width:rect.width,height:rect.height,display:css.display,planets:[...first.querySelectorAll('.mm-base-planet')].length,tamilFontReady,shadbalaBreakInside};
  });
  assert.ok(print.width>180&&print.height>180,'Print chart not blank: '+style);
  assert.equal(print.style,style,'Print bride style changed unexpectedly');
  assert.equal(print.groomStyle,groomStyle,'Print groom style changed unexpectedly');
  assert.equal(print.tamilFontReady,true,'Noto Tamil font is loaded for native PDF rendering: '+style);
  assert.equal(print.shadbalaBreakInside,'avoid','Shadbala heading and full table stay together in PDF: '+style);
  const printText=await page.evaluate(()=>document.querySelector('#printReport')?.innerText||'');
  assert.ok(printText.includes('அந்தரம்')&&!/(?:smv-cg-rajan-ayurdaya|smv-bv-raman-ayurdaya|Matched horoscope rules for longevity categories|Average Ayurdaya|ஆயுர்த்தாயம்|அஷ்டகவர்க்க ஆயுர்த்தாயம்)/iu.test(printText), 'Native Matching PDF preserves Antaram while omitting Ayurdaya and longevity-category appendices: '+style);
  results.push({style:testName,pdfBytes:size,mobile,print});
  await page.emulateMediaType('screen');
 }
 // Verify the real Saved/Print cover CSS, not just a calculation-only PDF.
 // The matching emblem must have zero shifted X offset while Horoscope keeps
 // its previously approved V331 layout. Both use the same Print-page stylesheet.
 const coverFile=new URL('__matching_cover_print_smoke_temp.html',root);
 const coverHtml=matching=>'<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="report-print.css"></head><body><section id="smvPrintCover" class="smv-print-cover smv-vector-cover smv-cover-v19'+(matching?' smv-cover-matching':'')+'"><div class="smv-cover-frame"><div class="smv-cover-emblem"><img src="'+(matching?'assets/smv-marriage-shiva-parvati.webp':'assets/smv-ganesha-approved.webp')+'"></div></div></section></body></html>';
 const coverMeasurements=[];
 for(const matching of [true,false]){
  await writeFile(coverFile,coverHtml(matching));
  await page.setViewport({width:390,height:830,deviceScaleFactor:1});
  await page.goto(new URL('__matching_cover_print_smoke_temp.html',origin).href,{waitUntil:'load'});
  await page.emulateMediaType('print');
  const m=await page.evaluate(()=>{
    const cover=document.querySelector('#smvPrintCover'),
      frame=cover.querySelector('.smv-cover-frame'),
      emblem=cover.querySelector('.smv-cover-emblem'),
      img=emblem.querySelector('img');
    const box=e=>e.getBoundingClientRect();
    const b=box(emblem),i=box(img),p=box(frame);
    return {
      loaded:img.complete&&img.naturalWidth>0,
      coverMatching:cover.classList.contains('smv-cover-matching'),
      frameCenter:p.left+p.width/2,
      emblemCenter:b.left+b.width/2,
      imageCenter:i.left+i.width/2,
      imageTransform:getComputedStyle(img).transform,
      imageTranslate:getComputedStyle(img).translate
    };
  });
  console.log('COVER_GEOMETRY',JSON.stringify(m));
  assert.equal(m.loaded,true,'Actual cover image must load');
  if(matching)assert.ok(Math.abs(m.imageCenter-m.emblemCenter)<1.5,'Matching cover image centered within its container');
  assert.ok(Math.abs(m.emblemCenter-m.frameCenter)<1.5,'Emblem centered on the A4 cover frame');
  if(matching)assert.equal(m.imageTransform,'none','Matching cover photo must not have horizontal V331 offset');
  else assert.notEqual(m.imageTransform,'none','Horoscope cover keeps previous V331 offset');
  if(matching){
   const coverPdf=new URL('matching-cover-centered.pdf',output);
   await page.pdf({path:fileURLToPath(coverPdf),format:'A4',printBackground:true,preferCSSPageSize:true});
   assert.ok((await stat(coverPdf)).size>10000,'Matching cover PDF created');
   await page.screenshot({path:fileURLToPath(new URL('matching-cover-centered.png',output)),fullPage:false});
  }
  coverMeasurements.push(m);
 }
 // Both Nakshatra form modes and both user fieldsets share one layer.
 const inputFile=new URL('__matching_input_layer_smoke_temp.html',root);
 const inputHtml='<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="smv-ui.css"></head><body class="smv-v12-theme"><div id="smvMarriageMatching"><div id="mmPublicChoice">Mode</div><div id="mmFullEntry"><div class="mm-grid mm-birth-grid"><fieldset><legend>Bride</legend><label>Date<input type="date"></label></fieldset><fieldset><legend>Groom</legend><label>Date<input type="date"></label></fieldset></div></div><div id="mmManualEntry"><div class="mm-grid mm-birth-grid"><fieldset><legend>Bride</legend><label>Rasi<select><option>Aries</option></select></label></fieldset><fieldset><legend>Groom</legend><label>Rasi<select><option>Taurus</option></select></label></fieldset></div></div></div></body></html>';
 await writeFile(inputFile,inputHtml);
 await page.goto(new URL('__matching_input_layer_smoke_temp.html',origin).href,{waitUntil:'load'});
 await page.emulateMediaType('screen');
 const form=await page.evaluate(()=>[...document.querySelectorAll('#mmFullEntry fieldset,#mmManualEntry fieldset')].map(x=>{
    const c=getComputedStyle(x);
    return {border:c.borderTopWidth,shadow:c.boxShadow,background:c.backgroundColor};
 }));
 assert.equal(form.length,4,'Two DOB and two Rasi/Nakshatra fieldsets present');
 assert.ok(form.every(x=>x.border==='0px'&&x.shadow==='none'),'No nested fieldset cards in either Nakshatra mode');

 // End-to-end standalone Horoscope snapshot -> report-print.html -> Chromium PDF.
 // This exercises the same cached-core renderer and saved-report printer used by
 // customer Horoscope, not a hand-written duplicate Shadbala table.
 const sameOrigin=new URL(origin).origin;
 const horoscopePageErrors=[],horoscopeConsoleErrors=[],horoscopeFailedRequests=[];
 page.on('pageerror',error=>horoscopePageErrors.push(String(error?.stack||error)));
 page.on('console',msg=>{if(msg.type()==='error')horoscopeConsoleErrors.push(msg.text());});
 page.on('requestfailed',req=>{if(req.url().startsWith(sameOrigin))horoscopeFailedRequests.push(req.url()+': '+(req.failure()?.errorText||'failed'));});
 await page.setRequestInterception(true);
 page.on('request',req=>{
  try{if(new URL(req.url()).origin===sameOrigin)req.continue();else req.abort();}
  catch{req.abort();}
 });
 const actualIndexHtml=await readFile(new URL('index.html',root),'utf8');
 const rendererOnlyHtml=actualIndexHtml.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi,(block,attrs)=>
  /\bsrc=["'][^"']*horoscope\.js(?:\?[^"']*)?["']/i.test(attrs)?block:'');
 const rendererFixture=new URL('__horoscope_pdf_smoke_temp.html',root);
 await writeFile(rendererFixture,rendererOnlyHtml,'utf8');
 await page.goto(new URL('__horoscope_pdf_smoke_temp.html',origin).href,{waitUntil:'domcontentloaded',timeout:30000});
 await page.waitForFunction(()=>typeof window.__smvRenderCachedCore==='function',{timeout:15000}).catch(async error=>{
  const dom=await page.evaluate(()=>({url:location.href,readyState:document.readyState,hook:typeof window.__smvRenderCachedCore,
   scriptLoads:[...document.scripts].map(x=>({src:x.src,readyState:x.readyState})).filter(x=>x.src.includes('horoscope.js')),
   resultExists:!!document.getElementById('tamilHoroscopeResult')}));
  throw new Error('Primary Horoscope renderer hook unavailable: '+JSON.stringify({dom,pageErrors:horoscopePageErrors.slice(-6),consoleErrors:horoscopeConsoleErrors.slice(-8),failedRequests:horoscopeFailedRequests.slice(-8)})+'; cause='+error.message);
 });
 const horoscopeChart={...people[0]};
 delete horoscopeChart.advanced;
 const horoscopeRender=await page.evaluate(data=>{
  document.documentElement.lang='ta';
  try{localStorage.setItem('smvLanguage','ta');}catch{}
  const name=document.getElementById('tamilAstroName');if(name)name.value='B.V. Raman Horoscope PDF QA';
  const place=document.getElementById('tamilBirthPlace');if(place)place.value='Perambalur';
  window.__smvRenderCachedCore(data);
  const root=document.getElementById('tamilHoroscopeResult');
  const rows=[...root.querySelectorAll('.phase3-shadbala-table.smv-shadbala-table:not(.smv-shadbala-subtable) tbody tr')].map(tr=>({
   name:tr.cells[0]?.innerText.trim(),components:[...tr.cells].slice(1,7).map(td=>td.innerText.trim()),
   total:tr.cells[7]?.innerText.trim(),rupa:tr.cells[8]?.innerText.trim(),
   required:tr.cells[9]?.innerText.trim(),ratio:tr.cells[10]?.innerText.trim(),rank:tr.cells[11]?.innerText.trim()
  }));
  return {html:root.innerHTML,rows,expected:data.planets.filter(p=>p?.strength6?.available&&p.strength6.components).map(p=>({name:p.name,total:Number.isFinite(p.strength6.totalVirupa)?p.strength6.totalVirupa:null}))};
 },horoscopeChart);
 assert.ok(horoscopeRender.html.includes('மொத்த ஷட்பலம் (விரூபம்)')&&horoscopeRender.html.includes('சேஷ்டா பலம்')&&horoscopeRender.html.includes('த்ரிக் பலம்'),
  'Primary Horoscope renderer creates all six Bala columns in Tamil');
 assert.equal(horoscopeRender.rows.length,7,'Primary Horoscope renderer produces seven graha rows');
 for(const row of horoscopeRender.rows){
  const expected=horoscopeRender.expected.find(p=>p.name===row.name);
  assert.ok(expected&&expected.total!==null,'Primary Horoscope row has live strength6 total: '+row.name);
  assert.equal(row.total,Number(expected.total).toFixed(1),'Primary Horoscope printed Virupa matches strength6: '+row.name);
 }
 const horoscopeReportKey='smv-strength6-horoscope-pdf-smoke';
 const horoscopeSelection={key:horoscopeReportKey,owner:'smv-pdf-smoke-user',language:'ta',mode:'view',createdAt:Date.now()};
 await page.evaluate(async({html,selection,birth})=>{
  const db=await new Promise((resolve,reject)=>{
   const q=indexedDB.open('smv-reports-v2',3);
   q.onupgradeneeded=()=>{
    const d=q.result;
    let st;
    if(!d.objectStoreNames.contains('reports'))st=d.createObjectStore('reports',{keyPath:'key'});
    else st=q.transaction.objectStore('reports');
    if(!st.indexNames.contains('owner'))st.createIndex('owner','owner',{unique:false});
    if(!st.indexNames.contains('updatedAt'))st.createIndex('updatedAt','updatedAt',{unique:false});
   };
   q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
  });
  await new Promise((resolve,reject)=>{
   const tx=db.transaction('reports','readwrite');
   tx.objectStore('reports').put({
    key:selection.key,owner:selection.owner,feature:'advanced_analysis',name:'B.V. Raman Horoscope PDF QA',
    language:'ta',html,views:{ta:html},identity:{date:birth?.date||'1992-07-31',time:birth?.time||'22:05',birthPlace:'Perambalur'},
    calculation:{birth:birth||{},birthPlace:'Perambalur'},cover:{person:{name:'B.V. Raman Horoscope PDF QA',place:'Perambalur'}},
    createdAt:Date.now(),updatedAt:Date.now(),deleted:false
   });
   tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });
  db.close();
  sessionStorage.setItem('smv-print-report',JSON.stringify(selection));
 },{html:horoscopeRender.html,selection:horoscopeSelection,birth:horoscopeChart.birth||{}});
 await page.goto(new URL('report-print.html?mode=view',origin).href,{waitUntil:'load',timeout:45000});
 await page.waitForFunction(()=>document.querySelectorAll('#printReport .phase3-shadbala-table.smv-shadbala-table:not(.smv-shadbala-subtable) tbody tr').length===7,{timeout:30000});
 await page.emulateMediaType('print');
 const horoscopePrint=await page.evaluate(async()=>{
  await document.fonts.ready;
  const root=document.getElementById('printReport'),table=root.querySelector('.phase3-shadbala-table.smv-shadbala-table:not(.smv-shadbala-subtable)'),section=table?.closest('.smv-shadbala-section');
  const rootWidth=root.getBoundingClientRect().width,tables=[...root.querySelectorAll('table')];
  return {
   rootWidth,tableCount:tables.length,
   overflowTables:tables.filter(t=>t.getBoundingClientRect().width>rootWidth+1||t.scrollWidth>t.clientWidth+1)
    .map(t=>({className:t.className,width:t.getBoundingClientRect().width,clientWidth:t.clientWidth,scrollWidth:t.scrollWidth,minWidth:getComputedStyle(t).minWidth})),
   rows:[...table.querySelectorAll('tbody tr')].map(tr=>({name:tr.cells[0]?.innerText.trim(),total:tr.cells[7]?.innerText.trim()})),
   headers:[...table.querySelectorAll('thead th')].map(th=>th.innerText.trim()),
   shadbalaBreakInside:section?getComputedStyle(section).breakInside:'missing',
   headingInsideSameSection:!!section?.querySelector('.base-shadbala'),
   tableRowsInSection:table?.querySelectorAll('tbody tr').length||0,
   tamilFontReady:document.fonts.check('8pt SMVTamil','சராசரி ஆயுர்த்தாயம்'),
   title:document.title,ready:document.getElementById('printStatus')?.innerText||''
  };
 });
 assert.equal(horoscopePrint.rows.length,7,'Saved Horoscope print DOM preserves all seven Shadbala rows');
 assert.ok(horoscopePrint.tableCount>0,'Tamil Horoscope print contains calculation tables');
 assert.equal(horoscopePrint.overflowTables.length,0,'Tamil Horoscope tables fit the printable report width without horizontal overflow: '+JSON.stringify(horoscopePrint.overflowTables));
 assert.equal(horoscopePrint.shadbalaBreakInside,'avoid','Horoscope Shadbala title and table are kept together during pagination');
 assert.equal(horoscopePrint.headingInsideSameSection,true,'Horoscope Shadbala heading and table share a pagination wrapper');
 assert.equal(horoscopePrint.tableRowsInSection,7,'Pagination wrapper contains all seven final Shadbala rows');
 assert.ok(horoscopePrint.headers.includes('ஸ்தான பலம்')&&horoscopePrint.headers.includes('திக் பலம்')&&horoscopePrint.headers.includes('கால பலம்')&&horoscopePrint.headers.includes('சேஷ்டா பலம்')&&horoscopePrint.headers.includes('நைசர்கிக பலம்')&&horoscopePrint.headers.includes('த்ரிக் பலம்')&&horoscopePrint.headers.includes('மொத்த ஷட்பலம் (விரூபம்)'),
  'Saved Horoscope print DOM preserves all six Bala columns and final total');
 assert.equal(horoscopePrint.tamilFontReady,true,'Saved Horoscope print DOM loads embedded Tamil font');
 for(const row of horoscopePrint.rows){
  const expected=horoscopeRender.rows.find(p=>p.name===row.name);
  assert.equal(row.total,expected.total,'Saved Horoscope print total matches visible Horoscope result: '+row.name);
 }
 const horoscopePdf=new URL('horoscope-print-strength6.pdf',output);
 await page.pdf({path:fileURLToPath(horoscopePdf),format:'A4',printBackground:true,preferCSSPageSize:true});
 assert.ok((await stat(horoscopePdf)).size>25000,'Standalone Horoscope Shadbala PDF is generated');
 const horoscopePdfPages=assertNoSparsePrintPages(fileURLToPath(horoscopePdf),'Standalone Horoscope');
 assert.ok(horoscopePdfPages>=2,'Standalone Horoscope should paginate to multiple pages');
 await page.screenshot({path:fileURLToPath(new URL('horoscope-print-strength6.png',output)),fullPage:false});

 // English Saved Horoscope PDF uses the same report-print route. Assert that
 // no calculation table exceeds the printable report column in either language.
 await page.goto(new URL('__horoscope_pdf_smoke_temp.html',origin).href,{waitUntil:'domcontentloaded',timeout:30000});
 await page.waitForFunction(()=>typeof window.__smvRenderCachedCore==='function',{timeout:15000});
 const englishHoroscopeHtml=await page.evaluate(data=>{
  document.documentElement.lang='en';
  try{localStorage.setItem('smvLanguage','en');}catch{}
  window.__smvRenderCachedCore(data);
  return document.getElementById('tamilHoroscopeResult').innerHTML;
 },horoscopeChart);
 const englishSelection={...horoscopeSelection,key:'smv-strength6-horoscope-pdf-smoke-en',language:'en'};
 await page.evaluate(async({html,selection,birth})=>{
  const db=await new Promise((resolve,reject)=>{
   const q=indexedDB.open('smv-reports-v2',3);
   q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
  });
  await new Promise((resolve,reject)=>{
   const tx=db.transaction('reports','readwrite');
   tx.objectStore('reports').put({
    key:selection.key,owner:selection.owner,feature:'advanced_analysis',name:'B.V. Raman Horoscope PDF QA',
    language:'en',html,views:{en:html},identity:{date:birth?.date||'1992-07-31',time:birth?.time||'22:05',birthPlace:'Perambalur'},
    calculation:{birth:birth||{},birthPlace:'Perambalur'},cover:{person:{name:'B.V. Raman Horoscope PDF QA',place:'Perambalur'}},
    createdAt:Date.now(),updatedAt:Date.now(),deleted:false
   });
   tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });
  db.close();
  sessionStorage.setItem('smv-print-report',JSON.stringify(selection));
 },{html:englishHoroscopeHtml,selection:englishSelection,birth:horoscopeChart.birth||{}});
 await page.goto(new URL('report-print.html?mode=view',origin).href,{waitUntil:'load',timeout:45000});
 await page.waitForFunction(()=>document.querySelectorAll('#printReport .phase3-shadbala-table.smv-shadbala-table:not(.smv-shadbala-subtable) tbody tr').length===7,{timeout:30000});
 await page.emulateMediaType('print');
 const englishFit=await page.evaluate(()=>{
  const root=document.getElementById('printReport'),rootWidth=root.getBoundingClientRect().width;
  const tables=[...root.querySelectorAll('table')];
  return {
   rootWidth,tables:tables.length,
   overflow:tables.filter(table=>table.getBoundingClientRect().width>rootWidth+1||table.scrollWidth>table.clientWidth+1)
    .map(table=>({className:table.className,width:table.getBoundingClientRect().width,clientWidth:table.clientWidth,scrollWidth:table.scrollWidth,minWidth:getComputedStyle(table).minWidth})),
   language:document.documentElement.lang
  };
 });
 assert.equal(englishFit.language,'en','English print language is selected');
 assert.ok(englishFit.tables>0,'English Horoscope print contains calculation tables');
 assert.equal(englishFit.overflow.length,0,'English Horoscope tables fit the printable report width without horizontal overflow: '+JSON.stringify(englishFit.overflow));
 const englishPdf=new URL('horoscope-print-strength6-en.pdf',output);
 await page.pdf({path:fileURLToPath(englishPdf),format:'A4',printBackground:true,preferCSSPageSize:true});
 assert.ok((await stat(englishPdf)).size>25000,'English Horoscope PDF is generated');
 assert.ok(assertNoSparsePrintPages(fileURLToPath(englishPdf),'Standalone English Horoscope')>=2,'English Horoscope report paginates across A4 pages');
 console.log('HOROSCOPE_PRINT_FIT',JSON.stringify({tamil:'generated',english:englishFit}));

 // Full 43-area Predictions: create the real detached Save/Print snapshots and
 // exercise the actual report-print.html + IndexedDB route for both languages.
 async function make43PredictionSnapshot(language){
  await page.goto(new URL('__horoscope_pdf_smoke_temp.html',origin).href,{waitUntil:'domcontentloaded',timeout:30000});
  await page.waitForFunction(()=>typeof window.__smvRenderCachedCore==='function',{timeout:15000});
  await page.addScriptTag({url:new URL('smv-deep-ui.js',origin).href});
  await page.waitForFunction(()=>typeof window.SMVDeepUI?.createFullPredictionSnapshot==='function',{timeout:15000});
  return await page.evaluate(async({data,language})=>{
   document.documentElement.lang=language;
   try{localStorage.setItem('smvLanguage',language);}catch{}
   const name=document.getElementById(language==='en'?'englishAstroName':'tamilAstroName');
   if(name)name.value='B.V. Raman Horoscope PDF QA';
   window.__smvRenderCachedCore(data);
   const reportRoot=document.getElementById('tamilHoroscopeResult');
   if(!reportRoot)throw new Error('The Horoscope test result root was not created.');
   // The cached-core renderer intentionally covers the basic chart only. Add
   // the same Advanced Astrology / Life Predictions slot that the full UI
   // creates, then exercise the actual 43-area mount and snapshot renderer.
   reportRoot.__smvBirthChart=data;
   reportRoot.dataset.resultLanguage=language;
   let advancedRoot=reportRoot.querySelector('#tamilAdvancedAstrology');
   if(!advancedRoot){advancedRoot=document.createElement('section');advancedRoot.id='tamilAdvancedAstrology';reportRoot.appendChild(advancedRoot);}
   let lifePart=advancedRoot.querySelector('.smv-advanced-part.life-predictions');
   if(!lifePart){lifePart=document.createElement('section');lifePart.className='smv-advanced-part life-predictions';advancedRoot.appendChild(lifePart);}
   let lifeContent=lifePart.querySelector('.smv-advanced-part-content');
   if(!lifeContent){lifeContent=document.createElement('div');lifeContent.className='smv-advanced-part-content';lifePart.appendChild(lifeContent);}
   const snapshot=await window.SMVDeepUI.createFullPredictionSnapshot(reportRoot,language);
   const panel=snapshot.querySelector('#smvDeepPredictions');
   const areas=[...(panel?.querySelectorAll('.smv-deep-area[data-area-id]')||[])];
   const text=panel?.innerText||'';
   const hasTamil=Array.from(text).some(ch=>{const n=ch.codePointAt(0);return n>=0x0B80&&n<=0x0BFF;});
   return {html:snapshot.innerHTML,areas:areas.length,ready:areas.filter(x=>x.dataset.smvAreaReady==='1').length,
    first:areas[0]?.dataset.areaId,last:areas.at(-1)?.dataset.areaId,hasTamil,textLength:text.length};
  },{data:horoscopeChart,language});
 }
 async function store43AndPrint(result,language){
  assert.equal(result.areas,43,language+' detached Save snapshot has 43 areas');
  assert.equal(result.ready,43,language+' detached Save snapshot has 43 completed areas');
  assert.ok(result.textLength>5000,language+' predictions have full narrative content');
  if(language==='en')assert.equal(result.hasTamil,false,'Native English 43-area report contains no Tamil script');
  const key='smv-43-area-horoscope-pdf-smoke-'+language;
  const selection={key,owner:'smv-pdf-smoke-user',language,mode:'view',createdAt:Date.now()};
  await page.evaluate(async({html,selection,birth})=>{
   const db=await new Promise((resolve,reject)=>{
    const q=indexedDB.open('smv-reports-v2',3);
    q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
   });
   await new Promise((resolve,reject)=>{
    const tx=db.transaction('reports','readwrite');
    tx.objectStore('reports').put({
     key:selection.key,owner:selection.owner,feature:'advanced_analysis',name:'B.V. Raman Horoscope PDF QA',
     language:selection.language,html,views:{[selection.language]:html},
     identity:{date:birth?.date||'1992-07-31',time:birth?.time||'22:05',birthPlace:'Perambalur'},
     calculation:{birth:birth||{},birthPlace:'Perambalur'},
     cover:{person:{name:'B.V. Raman Horoscope PDF QA',place:'Perambalur'}},
     createdAt:Date.now(),updatedAt:Date.now(),deleted:false
    });
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
   });
   db.close();sessionStorage.setItem('smv-print-report',JSON.stringify(selection));
  },{html:result.html,selection,birth:horoscopeChart.birth||{}});
  await page.goto(new URL('report-print.html?mode=view',origin).href,{waitUntil:'load',timeout:45000});
  await page.waitForFunction(()=>document.querySelectorAll('#printReport .smv-deep-area[data-area-id]').length===43,{timeout:30000});
  await page.emulateMediaType('print');
  const fit=await page.evaluate(()=>({
   language:document.documentElement.lang,
   areaCount:document.querySelectorAll('#printReport .smv-deep-area[data-area-id]').length,
   readyCount:document.querySelectorAll('#printReport .smv-deep-area[data-area-id][data-smv-area-ready="1"]').length,
   title:document.title,
   reportText:document.querySelector('#printReport')?.innerText.length||0
  }));
  assert.equal(fit.areaCount,43,language+' actual print DOM contains all 43 areas');
  assert.equal(fit.readyCount,43,language+' actual print DOM contains all 43 completed areas');
  assert.ok(fit.reportText>5000,language+' print DOM contains complete prediction narratives');
  const pdf=new URL('horoscope-43-areas-'+language+'.pdf',output);
  await page.pdf({path:fileURLToPath(pdf),format:'A4',printBackground:true,preferCSSPageSize:true});
  const pdfBytes=(await stat(pdf)).size;
  assert.ok(pdfBytes>50000,language+' full 43-area PDF is generated');
  const pages=assertNoSparsePrintPages(fileURLToPath(pdf),'Full 43-area '+language+' Horoscope');
  assert.ok(pages>=3,language+' full Predictions PDF paginates across multiple pages');
  await page.emulateMediaType('screen');
  return {language,pdfBytes,pages,areas:fit.areaCount,ready:fit.readyCount};
 }
 const tamil43=await make43PredictionSnapshot('ta');
 const tamil43Print=await store43AndPrint(tamil43,'ta');
 const english43=await make43PredictionSnapshot('en');
 const english43Print=await store43AndPrint(english43,'en');
 console.log('HOROSCOPE_43_AREA_SAVE_PRINT',JSON.stringify({tamil:tamil43Print,english:english43Print}));

 // Browser exercise of the exact ZIP v4 Matching engine assets: the UI must
 // decode the shipped gzip files, compose a couple report and render all three
 // new 15-year Dasa sections without replacing the legacy Matching chapters.
 await page.goto(new URL('__horoscope_pdf_smoke_temp.html',origin).href,{waitUntil:'domcontentloaded',timeout:30000});
 await page.addScriptTag({url:new URL('smv-deep-matching-ui.js',origin).href});
 const matchingSmoke=await page.evaluate(async chart=>{
  document.documentElement.lang='ta';
  const root=document.createElement('div');root.id='smvMarriageMatching';root.dataset.resultLanguage='ta';
  document.body.appendChild(root);
  const detail={feature:'marriage_matching',root,calculation:{bride:chart,groom:chart}};
  window.dispatchEvent(new CustomEvent('smv:report-ready',{detail}));
  if(!root.__smvDeepMatchingPromise)throw new Error('Matching UI did not register its Save/Print promise.');
  await root.__smvDeepMatchingPromise;
  const text=root.querySelector('#smvDeepMatching .out')?.textContent||'';
  const ids=['f15_overview','f15_years','f15_dasha'];
  const sections=ids.map(id=>({id,present:!!root.querySelector('#smvDeepMatching [data-section-id="'+id+'"], #smvDeepMatching .smv-deep-sec')})); 
  // This detached render is the same path used when Save starts in English
  // and the bilingual snapshot separately creates its Tamil version.
  const detached=document.createElement('div');detached.dataset.resultLanguage='ta';
  await window.SMVDeepMatchingUI.run({root:detached,calculation:{bride:chart,groom:chart}});
  const detachedText=detached.querySelector('#smvDeepMatching .out')?.textContent||'';
  return {textLength:text.length,text,detachedTextLength:detachedText.length,detachedText,
   engine:typeof window.SMVDeep?.matching?.compose,html:root.querySelector('#smvDeepMatching .out')?.innerHTML||''};
 },horoscopeChart);
 assert.equal(matchingSmoke.engine,'function','ZIP v4 matching engine decompresses and initialises in Chromium');
 assert.ok(matchingSmoke.textLength>5000,'New deep couple Matching has full narrative content');
 assert.ok(matchingSmoke.detachedTextLength>5000,'Detached Tamil Matching snapshot has the full narrative content used by bilingual Save');
 assert.match(matchingSmoke.detachedText,/15 ஆண்டுக் கண்ணோட்டம்|15 ஆண்டு/,'Detached Tamil save snapshot includes the new 15-year overview');
 assert.match(matchingSmoke.text,/15 ஆண்டுக் கண்ணோட்டம்|15 ஆண்டு/,'New matching output includes the 15-year overview');
 assert.match(matchingSmoke.text,/ஆண்டு/,'New matching output includes year-by-year forecast');
 assert.match(matchingSmoke.text,/தசா|புக்தி/,'New matching output includes Dasa–Bhukti forecast');
 console.log('ZIP_V4_MARRIAGE_MATCHING_BROWSER',JSON.stringify({textLength:matchingSmoke.textLength,engine:matchingSmoke.engine}));

 // V1: English Special Dasa must not leak Tamil source values into late-rendered or expanded rows.
 const englishDasaFixture=new URL('__horoscope_english_dasa_language_temp.html',root);
 await writeFile(englishDasaFixture,rendererOnlyHtml,'utf8');
 await page.goto(new URL('__horoscope_english_dasa_language_temp.html',origin).href,{waitUntil:'load',timeout:45000});
 await page.waitForFunction(()=>typeof window.__smvRenderPhase4Dasa==='function',{timeout:30000});
 const englishDasaInitial=await page.evaluate(()=>{
  document.documentElement.lang='en';
  const root=document.createElement('div');
  root.id='tamilAdvancedAstrology';
  root.innerHTML='<div id="smvPhase4DasaSlot"></div>';
  document.body.appendChild(root);
  window.__smvRenderPhase4Dasa({narayana:{available:true,sequence:[
   {rasi:'மேஷம்',lord:'சனி',years:1,start:'2026-01-01',end:'2026-12-31',antardasas:[
    {rasi:'விருச்சிகம்',lord:'செவ்வாய்',start:'2026-01-01',end:'2026-02-01'},
    {lord:'செவ்வாய்',start:'2026-02-01',end:'2026-03-01'}
   ]},
   {lord:'சனி',years:1,start:'2027-01-01',end:'2027-12-31'}
  ]}},'en','tamilAdvancedAstrology');
  return root.innerText;
 });
 const containsTamilText=value=>Array.from(String(value||'')).some(ch=>{const n=ch.codePointAt(0);return n>=0x0B80&&n<=0x0BFF;});
 assert.ok(englishDasaInitial.includes('Aries')&&englishDasaInitial.includes('Saturn'),'English Special Dasa initial rows translate Tamil Rasi and planet names');
 assert.equal(containsTamilText(englishDasaInitial),false,'English Special Dasa initial report contains no Tamil script');
 await page.click('#smvPhase4DasaSlot .smv-dasa-expand');
 await page.waitForFunction(()=>document.querySelector('#smvPhase4DasaSlot .smv-dasa-sub')?.textContent.includes('Mars'),{timeout:10000});
 const englishDasaExpanded=await page.$eval('#smvPhase4DasaSlot',el=>el.innerText);
 assert.ok(englishDasaExpanded.includes('Scorpio')&&englishDasaExpanded.includes('Mars'),'Expanded English Antardasa rows translate Tamil Rasi and planet names');
 assert.equal(containsTamilText(englishDasaExpanded),false,'Expanded English Special Dasa contains no Tamil script');

 console.log(JSON.stringify({pass:true,styles:results.map(x=>x.style),pdfBytes:results.map(x=>x.pdfBytes),charts:8,tables:results[0].mobile.tables,mobileAndPrint:true,coverCenters:coverMeasurements,formLayers:form.length,horoscopePdf:true,horoscopePdfRows:horoscopePrint.rows.length,horoscopePdfHeaders:horoscopePrint.headers,tamilFontReady:horoscopePrint.tamilFontReady}));

}finally{await browser.close();await new Promise(resolvePromise=>server.close(resolvePromise));}
