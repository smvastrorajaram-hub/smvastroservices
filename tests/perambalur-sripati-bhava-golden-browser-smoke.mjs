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
assert.ok(productionBhavaRenderer.includes('bhavaHouseBySign[si].map(n=>')&&productionBhavaRenderer.includes('${romanHouse(n)}'),
  'The actual render(d) block must create its Bhava house labels through romanHouse().');

const roman=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
const zodiac=['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];
const devanagari=['१','२','३','४','५','६','७','८','९','१०','११','१२'];
const normLongitude=value=>((Number(value)%360)+360)%360;
function intervalRasiIndices(bhava){
  const start=normLongitude(bhava.arambhaLongitude);
  const end=normLongitude(bhava.antyaLongitude);
  const span=(end-start+360)%360;
  if(span<=1e-8)return [Number(bhava.rasiIndex)];
  const stop=start+span,signs=[];
  for(let sign=0;sign<12;sign++){
    for(let wrap=0;wrap<=1;wrap++){
      const left=sign*30+wrap*360,right=left+30;
      if(Math.min(stop,right)-Math.max(start,left)>1e-8){signs.push(sign);break;}
    }
  }
  return signs.length?signs:[Number(bhava.rasiIndex)];
}
assert.deepEqual(intervalRasiIndices({arambhaLongitude:58,antyaLongitude:70,rasiIndex:2}),[1,2],
  'A Bhava from Taurus 28° to Gemini 10° appears in both signs.');
assert.deepEqual(intervalRasiIndices({arambhaLongitude:79,antyaLongitude:97,rasiIndex:2}),[2,3],
  'A Bhava extending beyond Gemini 28° also displays its number in Cancer.');
const shortNames={Sun:'சூ',Moon:'சந்',Mars:'செ',Mercury:'பு',Jupiter:'கு',Venus:'சு',Saturn:'ச',Rahu:'ரா',Ketu:'கே'};
const tamilNames={Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது'};
const planetByHouse=Array.from({length:13},()=>[]);
for(const planet of golden.planets)planetByHouse[planet.house].push(tamilNames[planet.name]||planet.name);
const goldenData={
  bhavas:golden.bhavas,
  planets:golden.planets.map(planet=>({...planet,name:tamilNames[planet.name]||planet.name}))
};
const bhavaNode={innerHTML:''};
const fakeResult={querySelector(selector){assert.equal(selector,'#bhavaChart');return bhavaNode;}};
const executeProductionRenderer=new Function(
  'd','result','rasiIndex','romanHouse','getHoroscopeLang','shortPlanetName','esc',
  productionBhavaRenderer
);
executeProductionRenderer(
  goldenData,fakeResult,
  sign=>zodiac.indexOf(sign),
  house=>roman[Number(house)-1]||'—',
  ()=>'ta',
  name=>shortNames[Object.keys(tamilNames).find(key=>tamilNames[key]===name)]||name,
  value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))
);
assert.ok(bhavaNode.innerHTML,'The production render(d) Bhava Chart renderer must produce HTML.');
for(let house=1;house<=12;house++){
  assert.ok(bhavaNode.innerHTML.includes('data-bhava-house="'+house+'"'),
    'Production Bhava HTML must retain data-bhava-house for house '+house+'.');
  const expectedSigns=intervalRasiIndices(golden.bhavas[house-1]).map(sign=>sign+1).join(',');
  assert.ok(bhavaNode.innerHTML.includes('data-bhava-signs="'+expectedSigns+'"'),
    'Production Bhava HTML preserves the complete Arambha–Antya sign arc for house '+house+'.');
  assert.ok(bhavaNode.innerHTML.includes('>'+roman[house-1]+'<'),
    'Production Bhava HTML must initially emit Roman numeral '+roman[house-1]+'.');
}
const bhavaRows=golden.bhavas.map(b=>{
  const names=planetByHouse[b.house].join(', ');
  return '<tr><td>'+b.house+'</td><td>'+b.arambha+'</td><td>'+b.madhya+'</td><td>'+b.antya+'</td><td>'+b.rasi+'</td><td>'+names+'</td></tr>';
}).join('');
const outputDir=fileURLToPath(new URL('../perambalur-sripati-golden-output/',import.meta.url));
const fixture=new URL('../public/horoscope/__perambalur_sripati_golden_fixture.html',import.meta.url);
await mkdir(outputDir,{recursive:true});
const html=[
  '<!doctype html><html lang="ta"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<link rel="stylesheet" href="horoscope.css">',
  '<link rel="stylesheet" href="chart-style.css">',
  '<script defer src="chart-style.js"></script>',
  '</head><body class="smv-v12-theme"><main>',
  '<section id="tamilHoroscopeResult"><h3>Bhava Chart</h3>',
  '<div id="bhavaChart" class="south-indian-chart bhava-chart">'+bhavaNode.innerHTML+'</div>',
  '<table class="data-table bhava-table"><thead><tr><th>பாவம்</th><th>ஆரம்பம்</th><th>மத்தியம்</th><th>முடிவு</th><th>ராசி</th><th>கிரகங்கள்</th></tr></thead><tbody>'+bhavaRows+'</tbody></table>',
  '</section></main></body></html>'
].join('');
await writeFile(fixture,html,'utf8');

const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try{
  const report={input:golden.input,utc:golden.utc,checks:[]};
  const expectedBySign=Array.from({length:12},()=>[]);
  const expectedSignsByHouse=Array.from({length:13},()=>[]);
  golden.bhavas.forEach(b=>{
    const signs=intervalRasiIndices(b);
    expectedSignsByHouse[b.house]=signs;
    for(const sign of signs)expectedBySign[sign].push(roman[b.house-1]);
  });
  const expectedLabelCount=expectedBySign.reduce((sum,labels)=>sum+labels.length,0);
  for(const width of [390,768,1280]){
    const page=await browser.newPage();
    await page.setViewport({width,height:1000,deviceScaleFactor:1});
    await page.goto(fixture.href,{waitUntil:'load'});
    await page.waitForFunction(()=>!!window.SMVChartPresentationV342);
    await page.waitForFunction(expected=>document.querySelectorAll('#tamilHoroscopeResult #bhavaChart .bhava-house-no').length===expected,{},expectedLabelCount);
    const south=await page.evaluate(()=>{
      const chart=document.querySelector('#tamilHoroscopeResult #bhavaChart');
      const cells=[...chart.querySelectorAll(':scope > .south-rasi-cell')];
      return cells.map((cell,index)=>({
        sign:[11,0,1,2,10,3,9,4,8,7,6,5][index],
        labels:[...cell.querySelectorAll('.bhava-house-no')].map(el=>el.textContent.trim())
      }));
    });
    const southLabels=south.flatMap(cell=>cell.labels);
    const uniqueSouthLabels=[...new Set(southLabels)];
    assert.deepEqual(uniqueSouthLabels.sort((a,b)=>roman.indexOf(a)-roman.indexOf(b)),roman,
      'Tamil South Bhava at '+width+'px retains all Roman houses I–XII.');
    assert.equal(southLabels.length,expectedLabelCount,
      'Tamil South Bhava at '+width+'px displays each house in every Arambha–Antya sign.');
    for(const cell of south){
      assert.deepEqual(cell.labels,expectedBySign[cell.sign],
        'Tamil South Bhava at '+width+'px keeps house labels grouped by actual Sripati Sphuta Rasi '+zodiac[cell.sign]+'.');
    }

    await page.evaluate(()=>window.SMVChartPresentationV342.setStyle('north'));
    await page.waitForFunction(()=>document.querySelectorAll('#tamilHoroscopeResult #bhavaChart > .smv-v342-cell[data-house]').length===12);
    const north=await page.evaluate(()=>{
      const chart=document.querySelector('#tamilHoroscopeResult #bhavaChart');
      return [...chart.querySelectorAll(':scope > .smv-v342-cell[data-house]')].map(cell=>{
        const label=cell.querySelector('.smv-v342-rasi-number');
        const firstPlanet=cell.querySelector('.smv-v342-planets .planet-glyph');
        const labelRect=label?.getBoundingClientRect(),planetRect=firstPlanet?.getBoundingClientRect();
        return {
          house:Number(cell.dataset.house),sign:Number(cell.dataset.sign),
          signs:String(cell.dataset.signs||cell.dataset.sign).split(',').map(Number),
          roman:cell.querySelector('.smv-v342-house-number')?.textContent.trim()||'',
          digit:label?.textContent.trim()||'',
          position:label?getComputedStyle(label).position:'',
          inFlow:!!label&&(!firstPlanet||labelRect.bottom<=planetRect.top+1)
        };
      }).sort((a,b)=>a.house-b.house);
    });
    assert.equal(north.length,12,'North Bhava retains twelve actual house compartments at '+width+'px.');
    assert.deepEqual(north.map(cell=>cell.sign),golden.bhavas.map(b=>b.rasiIndex+1),
      'North Bhava Devanagari sign labels follow actual Perambalur Bhava Madhya Rasi values at '+width+'px.');
    assert.deepEqual(north.map(cell=>cell.roman),roman,
      'North Bhava house compartments retain Roman labels I–XII at '+width+'px.');
    assert.deepEqual(north.map(cell=>cell.signs),golden.bhavas.map(b=>expectedSignsByHouse[b.house].map(sign=>sign+1)),
      'North Bhava includes every Rasi crossed by each Arambha–Antya interval at '+width+'px.');
    assert.deepEqual(north.map(cell=>cell.digit),golden.bhavas.map(b=>expectedSignsByHouse[b.house].map(sign=>devanagari[sign]).join(' / ')),
      'North Bhava renders all crossed Devanagari Rasi numbers inside each house cell at '+width+'px.');
    assert.ok(north.every(cell=>cell.position==='static'&&cell.inFlow),
      'North sign digits remain in normal layout above planets and do not cover planet names at '+width+'px.');
    assert.ok(await page.evaluate(()=>document.querySelectorAll('#tamilHoroscopeResult #bhavaChart > .smv-v342-sign-number-overlay').length===0),
      'North Bhava has no chart-level absolute sign overlays at '+width+'px.');

    await page.evaluate(()=>window.SMVChartPresentationV342.setStyle('south'));
    await page.waitForFunction(expected=>document.querySelectorAll('#tamilHoroscopeResult #bhavaChart .bhava-house-no').length===expected,{},expectedLabelCount);
    // Simulate late HTML restoration/legacy saved data re-inserting Arabic labels.
    await page.evaluate(()=>{
      for(const label of document.querySelectorAll('#tamilHoroscopeResult #bhavaChart .bhava-house-no')){
        label.textContent=label.dataset.bhavaHouse;
      }
      // This is the app's real notification for a language/result refresh.
      // The handler synchronously restores Roman I–XII in the Tamil South chart.
      window.dispatchEvent(new Event('smv-language'));
    });
    const recovered=await page.evaluate(()=>[...document.querySelectorAll('#tamilHoroscopeResult #bhavaChart .bhava-house-no')].map(el=>el.textContent.trim()));
    assert.equal(recovered.length,expectedLabelCount,
      'Tamil South Bhava retains one Roman label for every Arambha–Antya interval coverage after language refresh at '+width+'px.');
    assert.deepEqual([...new Set(recovered)].sort((a,b)=>roman.indexOf(a)-roman.indexOf(b)),roman,
      'Tamil South Bhava restores all distinct Roman house labels I–XII after the application language-refresh event at '+width+'px.');

    const screenshot=join(outputDir,'perambalur-sripati-bhava-'+width+'.png');
    await page.screenshot({path:screenshot,fullPage:true});
    report.checks.push({viewport:width,southRoman:true,fullArambhaAntyaCoverage:true,northInFlowDigits:true,lateRestoreRoman:true});
    await page.close();
  }
  await writeFile(join(outputDir,'perambalur-sripati-golden-report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
}finally{
  await browser.close();
}
console.log('Perambalur Sripati Golden Birth Case + production Bhava render + Tamil South Roman/North Sphuta browser smoke: PASS');
