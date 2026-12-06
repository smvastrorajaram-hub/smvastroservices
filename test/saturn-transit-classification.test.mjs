import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SATURN_SPECIAL_HOUSES,
  classifySaturnTransitHouse,
  getSpecialSaturnJanmaRasis,
  assembleSaturnTransitPeriods,
  getSaturnTransitCurrentPeriodIndex,
  getSaturnDashaTransitOverlap,
  selectSaturnSpecialTransitPeriods
} from '../public/horoscope/offline/saturn-transit.browser.mjs';

test('SMV supports only the six approved Saturn houses in the agreed order', () => {
  assert.deepEqual(SATURN_SPECIAL_HOUSES, [12, 1, 2, 4, 7, 8]);
});

test('each approved house maps to its intended Shani Gochar name', () => {
  assert.deepEqual(
    SATURN_SPECIAL_HOUSES.map(house => classifySaturnTransitHouse(house)?.key),
    ['vyaya', 'janma', 'paadha', 'arthashtama', 'kantaka', 'ashtama']
  );
  assert.equal(classifySaturnTransitHouse(7)?.tamil, 'கண்டகச் சனி');
});

test('no other house is classified as one of the six special periods', () => {
  for (const house of [3, 5, 6, 9, 10, 11]) {
    assert.equal(classifySaturnTransitHouse(house), null);
  }
});

test('affected Janma Rasis are derived correctly from Saturn transit sign', () => {
  const rows = getSpecialSaturnJanmaRasis(0);
  assert.deepEqual(rows.map(row => [row.house, row.janmaRasiIndex]), [
    [12, 1], [1, 0], [2, 11], [4, 9], [7, 6], [8, 5]
  ]);
});

test('invalid transit signs do not produce affected Janma Rasis', () => {
  assert.deepEqual(getSpecialSaturnJanmaRasis(-1), []);
  assert.deepEqual(getSpecialSaturnJanmaRasis(12), []);
});

test('Pisces Janma Rasi timeline is exactly six past, current Janma Sani, and six future periods', () => {
  const pastBoundaries=[700,600,500,400,300,200,100];
  const pastSigns=[11,10,9,8,7,6,5];
  const futureBoundaries=[800,900,1000,1100,1200,1300,1400];
  const futureSigns=[11,0,1,2,3,4,5];
  const periods=assembleSaturnTransitPeriods({
    pastBoundaries,pastSigns,futureBoundaries,futureSigns,janmaRasiIndex:11
  });
  assert.equal(periods.length,13);
  assert.equal(periods.filter(item=>item.isCurrent).length,1);
  assert.deepEqual(periods.slice(0,6).map(item=>item.isCurrent),Array(6).fill(false));
  assert.equal(periods[6].isCurrent,true);
  assert.equal(periods[6].rasiIndex,11);
  assert.equal(periods[6].houseFromMoon,1);
  assert.equal(periods[6].classification?.key,'janma');
  assert.deepEqual(periods.slice(7).map(item=>item.isCurrent),Array(6).fill(false));
  assert.ok(periods.every((item,index)=>index===0||periods[index-1].endTimestamp===item.startTimestamp));
});

test('HOROSCOPE Shani warnings are restricted to Saturn Mahadasha and Bhukti overlap', async () => {
  const { readFile } = await import('node:fs/promises');
  const horoscope = await readFile(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/horoscope/horoscope.css', import.meta.url), 'utf8');
  assert.match(horoscope, /mahadasha:contains\(curMd\)&&isSaturnLord\(curMd\?\.lord\)\?/);
  assert.match(horoscope, /bhukti:contains\(curBi\)&&isSaturnLord\(curBi\?\.lord\)\?/);
  assert.match(horoscope, /saturnDashaState\?\.mahadasha/);
  assert.match(horoscope, /saturnDashaState\?\.bhukti/);
  assert.doesNotMatch(horoscope, /saturnDashaState\?\.antara/);
  assert.match(horoscope, /கவனம் தேவை/);
  assert.match(horoscope, /அதிக கவனம் தேவை/);
  assert.match(horoscope, /வீடு, சொத்து, வாகனம்/);
  assert.match(horoscope, /திருமண வாழ்க்கை, துணைவர்/);
  assert.match(css, /\.smv-shani-gochara-horoscope\.is-dasha-both/);
});

test('HOROSCOPE Shani timeline reuses the page Swiss provider without a second Worker/WASM instance', async () => {
  const { readFile } = await import('node:fs/promises');
  const horoscope = await readFile(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
  const transit = await readFile(new URL('../public/horoscope/offline/saturn-transit.browser.mjs', import.meta.url), 'utf8');
  const serviceWorker = await readFile(new URL('../public/horoscope/sw.js', import.meta.url), 'utf8');
  assert.match(horoscope, /import\('\.\/offline\/saturn-transit\.browser\.mjs\?v=20261206-shani-timeline-v1'\)/);
  const rendererStart=horoscope.indexOf('function renderHoroscopeShaniGochara');
  const rendererEnd=horoscope.indexOf('async function loadPhase4Dasa',rendererStart);
  const renderer=horoscope.slice(rendererStart,rendererEnd);
  assert.doesNotMatch(renderer, /new Worker\(/);
  assert.doesNotMatch(horoscope, /30000|watchdog=setTimeout/);
  assert.match(transit, /import \{ getSwe, C \} from '\.\/wasm-provider\.mjs'/);
  assert.match(transit, /periods:timeline/);
  assert.match(transit, /await new Promise\(resolve => setTimeout\(resolve, 0\)\)/);
  assert.match(serviceWorker, /saturn-transit\.browser\.mjs\?v=20261206-shani-timeline-v1/);
  assert.doesNotMatch(serviceWorker, /saturn-transit-worker\.mjs/);
});


test('current period index is derived from the one flagged current row, not a hard-coded sixth slot', () => {
  const pastBoundaries=[700,600,500,400,300,200,100],pastSigns=[11,10,9,8,7,6,5];
  const futureBoundaries=[800,900,1000,1100,1200,1300,1400],futureSigns=[11,0,1,2,3,4,5];
  const full=assembleSaturnTransitPeriods({pastBoundaries,pastSigns,futureBoundaries,futureSigns,janmaRasiIndex:11});
  assert.equal(getSaturnTransitCurrentPeriodIndex(full),6);
  assert.throws(()=>getSaturnTransitCurrentPeriodIndex(full.map((item,index)=>({...item,isCurrent:index===0||index===6}))),/காலம் ஒன்றே/);
  assert.throws(()=>getSaturnTransitCurrentPeriodIndex(full.map((item,index)=>index===6?{...item,startTimestamp:699}:item)),/தொடர்ச்சியாக/);
});

test('the present Saturn period remains available at the lower and upper supported-range edges', () => {
  const lower=assembleSaturnTransitPeriods({pastBoundaries:[],pastSigns:[11],futureBoundaries:[200,300,400,500,600,700,800],futureSigns:[11,0,1,2,3,4,5,6],janmaRasiIndex:11});
  assert.equal(lower.length,7);
  assert.equal(getSaturnTransitCurrentPeriodIndex(lower),0);
  assert.equal(lower[0].startTimestamp,null);
  assert.equal(lower[0].endTimestamp,200);
  const upper=assembleSaturnTransitPeriods({pastBoundaries:[700,600,500,400,300,200,100],pastSigns:[11,10,9,8,7,6,5,4],futureBoundaries:[],futureSigns:[11],janmaRasiIndex:11});
  assert.equal(upper.length,7);
  assert.equal(getSaturnTransitCurrentPeriodIndex(upper),6);
  assert.equal(upper[6].startTimestamp,700);
  assert.equal(upper[6].endTimestamp,null);
});

test('special-period selection returns six previous and next approved Shani periods and only a special current period', () => {
  const build=(currentSign)=>{
    const janmaRasiIndex=0;
    const pastBoundaries=Array.from({length:13},(_,i)=>1300-i*100);
    const pastSigns=Array.from({length:13},(_,i)=>((currentSign-i)%12+12)%12);
    const futureBoundaries=Array.from({length:13},(_,i)=>1400+i*100);
    const futureSigns=Array.from({length:13},(_,i)=>(currentSign+i)%12);
    const periods=assembleSaturnTransitPeriods({pastBoundaries,pastSigns,futureBoundaries,futureSigns,janmaRasiIndex});
    const currentIndex=getSaturnTransitCurrentPeriodIndex(periods);
    return {periods,currentIndex,selected:selectSaturnSpecialTransitPeriods(periods,currentIndex)};
  };
  const nonSpecial=build(2); // House 3 from Janma Rasi.
  assert.equal(nonSpecial.periods.length,25);
  assert.equal(nonSpecial.currentIndex,12);
  assert.equal(nonSpecial.selected.previous.length,6);
  assert.equal(nonSpecial.selected.current,null);
  assert.equal(nonSpecial.selected.next.length,6);
  assert.ok(nonSpecial.selected.previous.every(item=>item.classification&&SATURN_SPECIAL_HOUSES.includes(item.houseFromMoon)));
  assert.ok(nonSpecial.selected.next.every(item=>item.classification&&SATURN_SPECIAL_HOUSES.includes(item.houseFromMoon)));
  const special=build(0); // House 1: Janma Sani.
  assert.equal(special.selected.current?.classification?.key,'janma');
  assert.equal(special.selected.previous.length,6);
  assert.equal(special.selected.next.length,6);
});

test('Saturn Dasha overlap uses inclusive calendar dates and rejects non-overlap', () => {
  const transit={start:{date:'2026-01-15'},end:{date:'2026-03-10'}};
  assert.deepEqual(getSaturnDashaTransitOverlap(transit,{start:'2026-01-01',end:'2026-02-01'}),{start:'2026-01-15',end:'2026-02-01'});
  assert.deepEqual(getSaturnDashaTransitOverlap(transit,{start:'2026-02-01',end:'2026-03-10'}),{start:'2026-02-01',end:'2026-03-10'});
  assert.equal(getSaturnDashaTransitOverlap(transit,{start:'2026-03-11',end:'2026-04-01'}),null);
  assert.equal(getSaturnDashaTransitOverlap(transit,{start:'invalid',end:'2026-04-01'}),null);
});

test('Shani section removes only the outer layer and enlarges the no-special-period message', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../public/horoscope/horoscope.css', import.meta.url), 'utf8');
  const horoscope = await readFile(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
  const rules=css.slice(css.lastIndexOf('/* Shani card layout: remove only the outer container; keep each period box. */'));
  assert.match(rules,/\.smv-shani-gochara-horoscope\{[\s\S]*?border:0;[\s\S]*?background:transparent;/);
  assert.match(rules,/\.smv-shani-gochara-horoscope\.is-dasha-overlap,[\s\S]*?border:0;/);
  assert.match(css,/\.smv-shani-gochara-horoscope \.smv-shani-gochara-status strong\{[\s\S]*?font-size:15px;[\s\S]*?font-weight:700;[\s\S]*?color:#000;/);
  assert.match(css,/\.smv-shani-gochara-horoscope h4\{margin:0 0 10px;/);
  assert.match(horoscope,/<p class="smv-shani-gochara-status"><strong>'\+noCurrentSpecial\+'<\/strong><\/p>/);
  assert.doesNotMatch(horoscope,/smv-shani-gochara-status small/);
  assert.match(css,/\.smv-shani-period-row\{[^}]*border:1px solid/);
});

test('HOROSCOPE renderer validates the timeline and uses the shared overlap helper', async () => {
  const { readFile } = await import('node:fs/promises');
  const horoscope = await readFile(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
  const transit = await readFile(new URL('../public/horoscope/offline/saturn-transit.browser.mjs', import.meta.url), 'utf8');
  assert.match(horoscope,/transitModule\.getSaturnTransitCurrentPeriodIndex\(periods\)/);
  assert.match(horoscope,/transitModule\.selectSaturnSpecialTransitPeriods\(periods,currentIndex\)/);
  assert.doesNotMatch(horoscope,/const past=periods\.slice\(0,currentIndex\)/);
  assert.doesNotMatch(horoscope,/const future=periods\.slice\(currentIndex\+1\)/);
  assert.match(horoscope,/transitModule\.getSaturnDashaTransitOverlap\(period,saturnDashaState\?\.mahadasha\)/);
  assert.match(horoscope,/transitModule\.getSaturnDashaTransitOverlap\(period,saturnDashaState\?\.bhukti\)/);
  assert.doesNotMatch(horoscope,/result\.currentPeriodIndex\)\?result\.currentPeriodIndex:6/);
  assert.match(transit,/export function getSaturnTransitCurrentPeriodIndex/);
  assert.match(transit,/export function getSaturnDashaTransitOverlap/);
  assert.match(transit,/export function selectSaturnSpecialTransitPeriods/);
});


test('English Horoscope preserves the live Shani slot node when transferring the core result', async () => {
  const { readFile } = await import('node:fs/promises');
  const form = await readFile(new URL('../public/horoscope/horoscope-form.js', import.meta.url), 'utf8');
  assert.equal((form.match(/target\.replaceChildren\(\.\.\.Array\.from\(source\.childNodes\)\)/g)||[]).length,2);
  assert.doesNotMatch(form,/target\.innerHTML\s*=\s*source\.innerHTML/);
  assert.doesNotMatch(form,/source\.innerHTML\s*=\s*''/);
});
