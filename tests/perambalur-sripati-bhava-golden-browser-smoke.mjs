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
  'Golden birth case preserves Gemini II/III and Sagittarius VIII/IX Madhya mapping.');

const horoscopeSource=await readFile(new URL('../public/horoscope/horoscope.js',import.meta.url),'utf8');
const startMarker="const bhChart=result.querySelector('#bhavaChart');";
const endMarker="const dashaTree=result.querySelector('#dashaTree');";
const start=horoscopeSource.indexOf(startMarker);
const end=horoscopeSource.indexOf(endMarker,start);
assert.ok(start>=0&&end>start,'The production Horoscope render(d) Bhava Chart block must remain locatable.');
const productionBhavaRenderer=horoscopeSource.slice(start,end).trim();
assert.ok(productionBhavaRenderer.includes('si===bhavaSignByHouse[1]'),
  'The actual production renderer marks only Bhava-I Madhya Rasi.');
assert.ok(productionBhavaRenderer.includes('const chartLang=getHoroscopeLang()')&&productionBhavaRenderer.includes("chartLang==='en'?'As':'ல'"),
  'The production renderer keeps Tamil ல and uses As for English.');
assert.ok(horoscopeSource.includes('data-bhava-madhya-rasi-index="${madhyaRasiIndex}"'),
  'The Bhava table retains Madhya-Rasi mapping as hidden row metadata.');
assert.doesNotMatch(productionBhavaRenderer,/bhava-house-no|bhava-cusp|romanHouse|houseLabels/,
  'The actual production renderer must not create Bhava house-number labels.');

const zodiac=['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];
const shortNames={Sun:'சூ',Moon:'சந்',Mars:'செ',Mercury:'பு',Jupiter:'கு',Venus:'சு',Saturn:'ச',Rahu:'ரா',Ketu:'கே'};
const tamilNames={Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது'};
const goldenData={bhavas:golden.bhavas,planets:golden.planets.map(p=>({...p,bhava:Number(p.bhava??p.house),name:tamilNames[p.name]||p.name}))};
const bhavaNode={innerHTML:''};
const fakeResult={querySelector(selector){assert.equal(selector,'#bhavaChart');return bhavaNode;}};
new Function('d','result','rasiIndex','getHoroscopeLang','shortPlanetName','esc',productionBhavaRenderer)(
  goldenData,fakeResult,sign=>zodiac.indexOf(sign),()=>'ta',
  name=>shortNames[Object.keys(tamilNames).find(key=>tamilNames[key]===name)]||name,
  value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))
);
assert.ok(bhavaNode.innerHTML,'The production render(d) Bhava Chart renderer must produce HTML.');
assert.equal((bhavaNode.innerHTML.match(/class="lagna">ல/g)||[]).length,1,
  'The production South Bhava source contains exactly one Tamil Lagna marker.');
assert.doesNotMatch(bhavaNode.innerHTML,/bhava-house-no|bhava-cusp|romanHouse|houseLabels|dynamic-rasi-number/,
  'The production South Bhava source contains no house or sign numbers.');
for(const planet of goldenData.planets){
  const count=(bhavaNode.innerHTML.match(new RegExp('data-bhava-house="'+Number(planet.bhava)+'"','g'))||[]).length;
  assert.ok(count>=1,'Planet '+planet.name+' keeps its original Bhava assignment metadata.');
}

const bhavaRows=golden.bhavas.map(b=>{
  const names=goldenData.planets.filter(p=>Number(p.bhava)===Number(b.house)).map(p=>p.name).join(', ');
  return '<tr data-bhava-madhya-rasi-index="'+Number(b.rasiIndex)+'"><td>'+b.house+'</td><td>'+b.arambha+'</td><td>'+b.madhya+'</td><td>'+b.antya+'</td><td>'+(names||'—')+'</td></tr>';
}).join('');
const outputDir=fileURLToPath(new URL('../perambalur-sripati-golden-output/',import.meta.url));
const fixture=new URL('../public/horoscope/__perambalur_sripati_golden_fixture.html',import.meta.url);
await mkdir(outputDir,{recursive:true});
const html=[
  '<!doctype html><html lang="ta"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<link rel="stylesheet" href="horoscope.css"><link rel="stylesheet" href="chart-style.css">',
  '<script defer src="chart-style.js"></script></head><body class="smv-v12-theme"><main>',
  '<section id="tamilHoroscopeResult"><h3>Bhava Chart</h3>',
  '<div id="bhavaChart" class="south-indian-chart bhava-chart">'+bhavaNode.innerHTML+'</div>',
  '<table class="data-table bhava-table"><thead><tr><th>பாவம்</th><th>ஆரம்பம்</th><th>மத்தியம்</th><th>முடிவு</th><th>கிரகங்கள்</th></tr></thead><tbody>'+bhavaRows+'</tbody></table>',
  '</section></main></body></html>'
].join('');
await writeFile(fixture,html,'utf8');

const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try{
  const report={input:golden.input,utc:golden.utc,checks:[]};
  const expectedSign=Number(golden.bhavas[0].rasiIndex);
  const devanagari=['१','२','३','४','५','६','७','८','९','१०','११','१२'];
  const tableBefore=bhavaRows;
  const expectedPlanets=goldenData.planets.map(p=>({name:shortNames[Object.keys(tamilNames).find(key=>tamilNames[key]===p.name)]||p.name,house:Number(p.bhava??p.house),sign:Number(golden.bhavas.find(b=>Number(b.house)===Number(p.bhava??p.house)).rasiIndex)})).sort((a,b)=>a.house-b.house||a.name.localeCompare(b.name));
  for(const width of [390,768,1280]){
    const page=await browser.newPage();
    await page.setViewport({width,height:1000,deviceScaleFactor:1});
    await page.goto(fixture.href,{waitUntil:'load'});
    await page.waitForFunction(()=>!!window.SMVChartPresentationV342);
    for(const style of ['south','north','east']){
      await page.evaluate(value=>window.SMVChartPresentationV342.setStyle(value),style);
      await page.waitForFunction(()=>document.querySelector('#bhavaChart')?.children.length>=12||document.querySelector('#bhavaChart')?.querySelectorAll(':scope > .south-rasi-cell').length===12);
      const state=await page.evaluate(style=>{
        const chart=document.querySelector('#bhavaChart');
        const cells=[...chart.querySelectorAll(style==='south'?':scope > .south-rasi-cell':':scope > .smv-v342-cell')];
        const markers=[...chart.querySelectorAll(style==='south'?'.south-rasi-cell .lagna':'.smv-v342-cell .smv-v342-asc')].map(node=>{
          const cell=node.closest(style==='south'?'.south-rasi-cell':'.smv-v342-cell');
          return {text:node.textContent.trim(),sign:style==='south'?[11,0,1,2,10,3,9,4,8,7,6,5][cells.indexOf(cell)]:Number(cell.dataset.sign)-1};
        });
        const numeric=chart.querySelectorAll('.bhava-house-no,.bhava-cusp,.smv-v342-house-number,.smv-v342-rasi-number,.smv-v342-sign-number,.dynamic-rasi-number').length;
        const rasiNumbers=[...chart.querySelectorAll('.smv-v342-rasi-number')].map(node=>{const cell=node.closest('.smv-v342-cell');return {text:node.textContent.trim(),house:Number(cell.dataset.house),sign:Number(cell.dataset.sign)};});
        const planets=cells.flatMap(cell=>{
          const sign=style==='south'?[11,0,1,2,10,3,9,4,8,7,6,5][cells.indexOf(cell)]:Number(cell.dataset.sign)-1;
          return [...cell.querySelectorAll('.planet-line[data-bhava-house]')].map(line=>({
            name:line.querySelector('.planet-glyph')?.textContent.trim()||'',
            house:Number(line.dataset.bhavaHouse),sign
          }));
        }).sort((a,b)=>a.house-b.house||a.name.localeCompare(b.name));
        return {cellCount:cells.length,markers,numeric,rasiNumbers,planets,table:document.querySelector('.bhava-table tbody').innerHTML};
      },style);
      assert.equal(state.cellCount,12,style+' '+width+'px retains all twelve Rasi compartments.');
      assert.deepEqual(state.markers,[{text:'ல',sign:expectedSign}],style+' '+width+'px shows exactly one Lagna marker in Bhava-I Madhya Rasi.');
      assert.equal(state.numeric,style==='north'?1:0,style+' '+width+'px shows only the Bhava-I Madhya sign number in North.');
      assert.deepEqual(state.rasiNumbers,style==='north'?[{text:devanagari[expectedSign],house:1,sign:expectedSign+1}]:[],style+' '+width+'px shows no Bhava sign number except Bhava-I Madhya in North.');
      assert.deepEqual(state.planets,expectedPlanets,style+' '+width+'px preserves every planet and its calculated Bhava/Madhya-Rasi placement.');
      assert.equal(state.table,tableBefore,style+' '+width+'px does not alter the Bhava Table.');
      await page.evaluate(()=>{
        const root=document.querySelector('#tamilHoroscopeResult');
        root.classList.add('english-horoscope');
        window.dispatchEvent(new CustomEvent('smv-language',{detail:{language:'en'}}));
      });
      const englishState=await page.evaluate(style=>{
        const chart=document.querySelector('#bhavaChart');
        const markers=[...chart.querySelectorAll(style==='south'?'.south-rasi-cell .lagna':'.smv-v342-cell .smv-v342-asc')].map(node=>node.textContent.trim());
        const cells=[...chart.querySelectorAll(style==='south'?':scope > .south-rasi-cell':':scope > .smv-v342-cell')];
        const planets=cells.flatMap(cell=>[...cell.querySelectorAll('.planet-line[data-bhava-house]')].map(line=>({
          name:line.querySelector('.planet-glyph')?.textContent.trim()||'',
          house:Number(line.dataset.bhavaHouse)
        }))).sort((a,b)=>a.house-b.house||a.name.localeCompare(b.name));
        return {markers,planets,center:chart.querySelector('.smv-v342-east-center')?.textContent.trim()||''};
      },style);
      assert.deepEqual(englishState.markers,['As'],style+' '+width+'px shows As only for the English selector.');
      const englishNameMap={சூரியன்:'Sun',சந்திரன்:'Moon',செவ்வாய்:'Mars',புதன்:'Mercury',குரு:'Jupiter',சுக்கிரன்:'Venus',சனி:'Saturn',ராகு:'Rahu',கேது:'Ketu',மாந்தி:'Maandi'};
      const expectedEnglish=goldenData.planets.map(p=>({name:englishNameMap[p.name]||p.name,house:Number(p.bhava??p.house)})).sort((a,b)=>a.house-b.house||a.name.localeCompare(b.name));
      assert.deepEqual(englishState.planets,expectedEnglish,style+' '+width+'px renders English planet names without changing Bhava assignments.');
      assert.equal(englishState.center,style==='east'?'Bhava':'',style+' '+width+'px keeps the East-center label in English.');
      await page.evaluate(()=>{
        const root=document.querySelector('#tamilHoroscopeResult');
        root.classList.remove('english-horoscope');
        window.dispatchEvent(new CustomEvent('smv-language',{detail:{language:'ta'}}));
      });
      const tamilState=await page.evaluate(style=>{
        const chart=document.querySelector('#bhavaChart');
        const markers=[...chart.querySelectorAll(style==='south'?'.south-rasi-cell .lagna':'.smv-v342-cell .smv-v342-asc')].map(node=>node.textContent.trim());
        const center=chart.querySelector('.smv-v342-east-center')?.textContent.trim()||'';
        return {markers,center};
      },style);
      assert.deepEqual(tamilState.markers,['ல'],style+' '+width+'px restores ல for the Tamil selector.');
      assert.equal(tamilState.center,style==='east'?'பாவம்':'',style+' '+width+'px restores the East-center Tamil label.');
      report.checks.push({viewport:width,style,oneLagna:true,northBhavaFirstMadhyaDigit:style==='north',noOtherBhavaNumbers:true,planetAssignmentsPreserved:true,bhavaTableUnchanged:true});
      await page.screenshot({path:join(outputDir,'perambalur-bhava-'+style+'-'+width+'.png'),fullPage:true});
    }
    await page.close();
  }
  await writeFile(join(outputDir,'perambalur-sripati-golden-report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
console.log('Perambalur Sripati Golden Case + production Bhava renderer + South/North/East Lagna-only browser regression: PASS');
