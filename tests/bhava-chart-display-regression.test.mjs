import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const horoscope = readFileSync(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
const charts = readFileSync(new URL('../public/horoscope/chart-style.js', import.meta.url), 'utf8');
const publicIndex = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const rootIndex = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('Tamil Bhava keeps ல and English Bhava shows As in South and alternate layouts', () => {
  assert.match(horoscope, /chartLang==='en'\?'As':'ல'/);
  assert.match(charts, /mark\.textContent=ta\?'ல':'As'/);
  assert.match(charts, /const expectedMarker=ta\?'ல':'As'/);
  assert.match(charts, /textContent\.trim\(\)===expectedMarker/);
});

test('North Bhava shows only Bhava-I Madhya Rasi as one Devanagari number', () => {
  assert.match(charts, /function addNorthBhavaLagnaSignNumber\(chart\)/);
  assert.match(charts, /\.smv-v342-cell\[data-house="1"\]/);
  assert.match(charts, /label\.textContent=DEVANAGARI_SIGNS\[sign-1\]/);
  assert.match(charts, /if\(style==='north'&&kind==='bhava'\)addNorthBhavaLagnaSignNumber\(chart\)/);
  assert.doesNotMatch(charts, /\['d1','d9','transit','bhava'\]\.includes\(kind\)\)addNorthSignNumbers/);
});

test('Bhava Table removes only the dedicated Rasi column in Tamil and English', () => {
  assert.doesNotMatch(horoscope, /<th>\$\{ta\?'ராசி':'Sign'\}<\/th>/);
  assert.doesNotMatch(horoscope, /<td>\$\{esc\(b\.rasi\|\|'—'\)\}<\/td>/);
  assert.match(horoscope, /<th>\$\{ta\?'முடிவு':'End'\}<\/th><th>\$\{ta\?'கிரகங்கள்':'Planets'\}<\/th>/);
  assert.match(horoscope, /data-bhava-madhya-rasi-index="\$\{madhyaRasiIndex\}"/);
  assert.match(charts, /row\.dataset\.bhavaMadhyaRasiIndex/);
  assert.match(charts, /const hasRasiColumn=td\.length>=6/);
  assert.match(charts, /td\[hasRasiColumn\?5:4\]/);
  assert.match(publicIndex, /const names=\['House','Start','Middle','End','Planets'\]/);
  assert.match(rootIndex, /const names=\['House','Start','Middle','End','Planets'\]/);
});
