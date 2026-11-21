import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const horoscope = readFileSync(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
const charts = readFileSync(new URL('../public/horoscope/chart-style.js', import.meta.url), 'utf8');
const horoscopeCss = readFileSync(new URL('../public/horoscope/horoscope.css', import.meta.url), 'utf8');
const publicIndex = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const rootIndex = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('Tamil Bhava keeps ல and English Bhava shows As in South and alternate layouts', () => {
  assert.match(horoscope, /chartLang==='en'\?'As':'ல'/);
  assert.match(charts, /mark\.textContent=ta\?'ல':'As'/);
  assert.match(charts, /const expectedMarker=ta\?'ல':'As'/);
  assert.match(charts, /textContent\.trim\(\)===expectedMarker/);
  assert.match(charts, /const languageKey=ta\?'ta':'en'/);
  assert.match(charts, /dataset\.smvChartLang===languageKey/);
  assert.match(charts, /reportRoot\.classList\.contains\('english-horoscope'\)/);
  assert.match(charts, /nextPlanetByHouse\[house\]\+\+/);
  assert.match(horoscope, /const chartLang=getHoroscopeLang\(\)/);
  assert.match(charts, /if\(bhava\)render\(bhava,choice\)/);
  assert.match(charts, /updateEastCenterTitles\(root,ta\)/);
  assert.doesNotMatch(charts, /roots\(\)\.forEach\(root=>apply\(root,choice\)\)/);
  assert.match(horoscope, /new CustomEvent\('smv-language',\{detail:\{language:lang\}\}\)/);
  assert.match(horoscope, /const chartLang=getHoroscopeLang\(\)/);
});

test('North Bhava shows only Bhava-I Madhya Rasi as one Devanagari number', () => {
  assert.match(charts, /function addNorthBhavaLagnaSignNumber\(chart\)/);
  assert.match(charts, /\.smv-v342-cell\[data-house="1"\]/);
  assert.match(charts, /label\.textContent=DEVANAGARI_SIGNS\[sign-1\]/);
  assert.match(charts, /if\(style==='north'&&kind==='bhava'\)addNorthBhavaLagnaSignNumber\(chart\)/);
  assert.doesNotMatch(charts, /\['d1','d9','transit','bhava'\]\.includes\(kind\)\)addNorthSignNumbers/);
  assert.match(charts, /const SHORT_EN=\{'சூரியன்':'Sun','சந்திரன்':'Moon'/);
  assert.match(charts, /const SHORT_TA=\{'சூரியன்':'சூ'.*Sun:'சூ',Moon:'சந்'/);
  assert.match(charts, /bhavaPlanetsBySign\[sign\]\.push\(\.\.\.\(bhavaRows\[house\]\?\.planets\|\|\[\]\)\)/);
  assert.match(charts, /line\.dataset\.bhavaHouse=String\(h\)/);
  assert.match(charts, /nextPlanetByHouse\[house\]\+\+/);
  assert.match(charts, /title\.textContent=kind==='d9'\?\(ta\?'நவாம்சம்':'Navamsa'\):kind==='bhava'\?\(ta\?'பாவம்':'Bhava'\):kind==='transit'\?\(ta\?'கோச்சாரம்':'Transit'\):\(ta\?'ராசி':'Rasi'\)/);
  assert.match(horoscopeCss, /#bhavaChart\.smv-v342-north \.smv-v342-bhava-lagna-rasi-number/);
  assert.match(horoscopeCss, /font-size:clamp\(12px,1\.8vw,14px\)!important/);
  assert.doesNotMatch(horoscopeCss, /#bhavaChart\.smv-v342-north \.smv-v342-bhava-cell[^{}]*\.planet-line/);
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
