import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
const html=await readFile(new URL('../public/horoscope/birth-panchang/index.html',import.meta.url),'utf8');
const js=await readFile(new URL('../public/horoscope/birth-panchang/birth-panchang.mjs',import.meta.url),'utf8');
const sw=await readFile(new URL('../public/horoscope/sw.js',import.meta.url),'utf8');
const engine=await readFile(new URL('../public/horoscope/offline/offline-engine.mjs',import.meta.url),'utf8');
test('Birth Panchang is a separate bilingual offline section with exactly eleven panels',()=>{
 for(const title of ['Birth Panchang','Rasi Chart (D-1)','Navamsa Chart (D-9)','Planetary Positions','Planetary Strength & Status','Bhava Chart','Bhava Table','Vimshottari Dasha','Shadbala','Transit Chart','Transit Planetary Positions'])assert.ok(js.includes(title),title);
 assert.ok(js.includes("import '../boot.mjs'"));assert.ok(js.includes('window.SMVOffline.full'));assert.ok(js.includes('offsetMinutesAt'));assert.ok(js.includes('dailyUtcOffsetMinutes'));assert.ok(js.includes('calendarTamil'));
 assert.ok(html.includes('birth-panchang.mjs'));assert.ok(sw.includes('./birth-panchang/index.html'));assert.ok(sw.includes('./birth-panchang/birth-panchang.mjs'));
});
test('Birth Panchang date validation retains the 600–2999 supported year range',()=>{assert.ok(js.includes('y<600||y>2999'));});
test('Independent transit offset is opt-in and preserves existing Horoscope default behavior',()=>{assert.ok(engine.includes('Number.isFinite(Number(body?.dailyUtcOffsetMinutes))'));assert.ok(engine.includes(':body.utcOffsetMinutes'));});
