import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const audit=JSON.parse(await readFile(new URL('../artifacts/sripati-bhava-20k-audit.json',import.meta.url),'utf8'));
const golden=audit.goldenCase;
assert.ok(golden?.pass,'Perambalur Sripati numerical Golden Case must pass before chart presentation is tested.');
assert.deepEqual(golden.bhavas.map(row=>row.rasiIndex),[1,2,2,3,4,6,7,8,8,9,10,0],
  'Golden birth case preserves the calculated Bhava Mid-point Rasi mapping.');

const horoscopeSource=await readFile(new URL('../public/horoscope/horoscope.js',import.meta.url),'utf8');
const startMarker="const bhChart=result.querySelector('#bhavaChart');";
const endMarker="const dashaTree=result.querySelector('#dashaTree');";
const start=horoscopeSource.indexOf(startMarker),end=horoscopeSource.indexOf(endMarker,start);
assert.ok(start>=0&&end>start,'The production Horoscope render(d) Bhava Chart block must remain locatable.');
const productionBhavaRenderer=horoscopeSource.slice(start,end).trim();
assert.ok(productionBhavaRenderer.includes('bhavaHouseBySign[si].map(n=>')&&productionBhavaRenderer.includes('bhava-house-meta'),
  'Production retains hidden Bhava-to-Rasi metadata for chart-style conversion.');
assert.ok(productionBhavaRenderer.includes('bhava-lagna-marker')&&productionBhavaRenderer.includes('bhavaSignByHouse[1]'),
  'Production renders a single marker only at the first Bhava Mid-point Rasi.');

const roman=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
const zodiac=['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];
const devanagari=['१','२','३','४','५','६','७','८','९','१०','११','१२'];
const shortTa={'சூரியன்':'சூ','சந்திரன்':'சந்','செவ்வாய்':'செ','புதன்':'பு','குரு':'கு','சுக்கிரன்':'சு','சனி':'ச','ராகு':'ரா','கேது':'கே','மாந்தி':'மா'};
const shortEn={'Sun':'Su','Moon':'Mo','Mars':'Ma','Mercury':'Me','Jupiter':'Ju','Venus':'Ve','Saturn':'Sa','Rahu':'Ra','Ketu':'Ke','Maandi':'Md'};
const signIndex=value=>{
  const raw=String(value??'').trim();
  const ta=zodiac.indexOf(raw);
  if(ta>=0)return ta;
  const en=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  return en.findIndex(s=>s.toLowerCase()===raw.toLowerCase());
};
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const outputDir=fileURLToPath(new URL('../perambalur-sripati-golden-output/',import.meta.url));
await mkdir(outputDir,{recursive:true});
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try{
 for(const language of ['ta','en']){
  const isTamil=language==='ta',rootId=isTamil?'tamilHoroscopeResult':'englishHoroscopeResult';
  const planets=golden.planets.map(p=>({...p}));
  const bhavaRows=golden.bhavas.map(b=>{
   const names=planets.filter(p=>Number(p.house??p.bhava)===Number(b.house)).map(p=>p.name).join(', ');
   return '<tr><td>'+b.house+'</td><td>'+esc(b.arambha)+'</td><td>'+esc(b.madhya)+'</td><td>'+esc(b.antya)+'</td><td>'+esc(names||'—')+'</td></tr>';
  }).join('');
  const bhavaNode={innerHTML:''};
  const fakeResult={querySelector(selector){assert.equal(selector,'#bhavaChart');return bhavaNode;}};
  const executeProductionRenderer=new Function('d','result','rasiIndex','romanHouse','getHoroscopeLang','shortPlanetName','esc',productionBhavaRenderer);
  executeProductionRenderer(
   {bhavas:golden.bhavas,planets},
   fakeResult,
   signIndex,
   house=>roman[Number(house)-1]||'—',
   ()=>language,
   name=>(isTamil?shortTa[name]:shortEn[name])||name,
   esc
  );
  assert.ok(bhavaNode.innerHTML,'The production Bhava renderer must produce chart cells.');
  const html=[
   '<!doctype html><html lang="'+language+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
   '<link rel="stylesheet" href="horoscope.css"><link rel="stylesheet" href="chart-style.css">',
   '<script defer src="chart-style.js"></script></head><body><main><section id="'+rootId+'">',
   '<div id="bhavaChart" class="south-indian-chart bhava-chart">'+bhavaNode.innerHTML+'</div>',
   '<table class="data-table bhava-table"><thead><tr><th>House</th><th>Start</th><th>Middle</th><th>End</th><th>Planets</th></tr></thead><tbody>'+bhavaRows+'</tbody></table>',
   '</section></main></body></html>'
  ].join('');
  const fixture=new URL('../public/horoscope/__perambalur_sripati_golden_fixture.html',import.meta.url);
  await writeFile(fixture,html,'utf8');
  const page=await browser.newPage();
  for(const width of [390,768,1280]){
   await page.setViewport({width,height:1000,deviceScaleFactor:1});
   await page.goto(fixture.href,{waitUntil:'load'});
   await page.waitForFunction(()=>!!window.SMVChartPresentationV342);
   const south=await page.evaluate(()=>{
    const chart=document.querySelector('#bhavaChart');
    const marker=chart.querySelector('.bhava-lagna-marker');
    const glyph=chart.querySelector('.planet-glyph');
    return {markers:[...chart.querySelectorAll('.bhava-lagna-marker')].map(x=>x.textContent.trim()),
     markerFont:marker?parseFloat(getComputedStyle(marker).fontSize):0,
     markerColor:marker?getComputedStyle(marker).color:'',
     planetFont:glyph?parseFloat(getComputedStyle(glyph).fontSize):0,
     visibleNumbers:chart.querySelectorAll('.bhava-house-no,.bhava-cusp .bhava-house-number').length,
     metadata:chart.querySelectorAll('.bhava-house-meta').length,
     cells:chart.querySelectorAll(':scope > .south-rasi-cell').length,
     tableHead:document.querySelector('.bhava-table thead tr').cells.length,
     tableCells:document.querySelector('.bhava-table tbody tr').cells.length};
   });
   assert.equal(south.cells,12,language+' South Bhava retains twelve Rasi compartments.');
   assert.deepEqual(south.markers,[isTamil?'ல':'As'],language+' South Bhava shows only one first-Madhya marker.');
   assert.equal(south.markerColor,'rgb(255, 20, 147)',language+' South Bhava Lagna marker is pink.');
   assert.ok(south.markerFont>south.planetFont,language+' South Bhava Lagna marker is larger than the planet names.');
   assert.equal(south.visibleNumbers,0,language+' South Bhava displays no Bhava house numbers.');
   assert.ok(south.metadata>=12,language+' South Bhava retains hidden mapping metadata for all houses.');
   assert.equal(south.tableHead,5,language+' Bhava Table has five columns after removing Rasi.');
   assert.equal(south.tableCells,5,language+' Bhava Table keeps the remaining columns.');

   await page.evaluate(()=>window.SMVChartPresentationV342.setStyle('north'));
   await page.waitForFunction(()=>document.querySelectorAll('#bhavaChart > .smv-v342-cell[data-house]').length===12);
   const north=await page.evaluate(()=>{
    const chart=document.querySelector('#bhavaChart'),cells=[...chart.querySelectorAll(':scope > .smv-v342-cell[data-house]')];
    const digit=chart.querySelector('.smv-v342-rasi-number'),glyph=chart.querySelector('.smv-v342-planets .planet-glyph');
    const marker=chart.querySelector('.smv-v342-bhava-lagna');
    const line=glyph?.closest('.planet-line');
    const cell=marker?.closest('.smv-v342-cell');
    return {digits:chart.querySelectorAll('.smv-v342-rasi-number').length,digit:digit?.textContent.trim(),
     markers:chart.querySelectorAll('.smv-v342-bhava-lagna,.smv-v342-asc').length,
     houseNumbers:chart.querySelectorAll('.smv-v342-house-number,.bhava-house-no').length,
     markerFont:marker?parseFloat(getComputedStyle(marker).fontSize):0,
     markerBaseFont:cell?parseFloat(getComputedStyle(cell).fontSize):0,
     markerColor:marker?getComputedStyle(marker).color:'',
     numberFont:digit?parseFloat(getComputedStyle(digit).fontSize):0,
     numberColor:digit?getComputedStyle(digit).color:'',
     planetFont:glyph?parseFloat(getComputedStyle(glyph).fontSize):0,
     planetBaseFont:line?parseFloat(getComputedStyle(line).fontSize):0,
     cells:cells.length};
   });
   assert.equal(north.cells,12,language+' North Bhava retains twelve house compartments.');
   assert.equal(north.digits,1,language+' North Bhava shows only one Hindi Rasi number.');
   assert.equal(north.digit,devanagari[golden.bhavas[0].rasiIndex],language+' North Bhava Hindi number matches Bhava-I Madhya Rasi.');
   assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#bhavaChart .smv-v342-bhava-lagna')].map(x=>x.textContent.trim())),[isTamil?'ல':'As'],language+' North Bhava retains its single Lagna marker.');
   assert.equal(north.houseNumbers,0,language+' North Bhava displays no Bhava house numbers.');
   assert.ok(north.planetFont/north.planetBaseFont>1.1,language+' North Bhava planet names are enlarged without changing Rasi/Navamsa.');
   assert.ok(north.markerFont/north.markerBaseFont>1.1,language+' North Bhava Lagna marker receives the same proportional enlargement.');
   assert.equal(north.markerColor,'rgb(255, 20, 147)',language+' North Bhava Lagna marker is pink.');
   assert.ok(north.numberFont>0,language+' North Bhava Madhya Rasi digit remains visible.');
   assert.equal(north.numberColor,'rgb(0, 191, 255)',language+' North Bhava Hindi Rasi digit is bright sky blue.');

   await page.evaluate(()=>window.SMVChartPresentationV342.setStyle('east'));
   await page.waitForFunction(()=>document.querySelectorAll('#bhavaChart > .smv-v342-cell[data-sign]').length===12);
   const east=await page.evaluate(()=>{
    const chart=document.querySelector('#bhavaChart');
    return {markers:[...chart.querySelectorAll('.smv-v342-bhava-lagna')].map(x=>x.textContent.trim()),
     digits:chart.querySelectorAll('.smv-v342-rasi-number,.smv-v342-house-number').length,
     cells:chart.querySelectorAll(':scope > .smv-v342-cell[data-sign]').length};
   });
   assert.equal(east.cells,12,language+' East Bhava retains twelve sign compartments.');
   assert.deepEqual(east.markers,[isTamil?'ல':'As'],language+' East Bhava shows only one first-Madhya marker.');
   assert.equal(east.digits,0,language+' East Bhava displays no Bhava numbers.');
   await page.screenshot({path:join(outputDir,'perambalur-bhava-'+language+'-'+width+'.png'),fullPage:true});
   await page.evaluate(()=>window.SMVChartPresentationV342.setStyle('south'));
  }
  await page.close();
 }
 console.log('Perambalur Sripati Bhava first-marker-only South/North/East browser regression: PASS');
}finally{
 await browser.close();
}
