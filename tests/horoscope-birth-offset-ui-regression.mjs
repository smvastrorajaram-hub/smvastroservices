// Run: node tests/horoscope-birth-offset-ui-regression.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calculatedOffsetHours,bindBirthOffsetUI} from '../public/horoscope/birth-offset-live.mjs';

const languageListeners=new Map();
globalThis.window={addEventListener(type,listener){languageListeners.set(type,listener)}};
let assertions=0;
function eq(actual,expected,note){assert.equal(actual,expected,note);assertions++;}
function contains(value,fragment,note){assert.ok(String(value).includes(fragment),note);assertions++;}
class FakeNode{
  constructor(value=''){this.value=value;this.dataset={};this.listeners={};this.textContent='';}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  emit(type){for(const fn of this.listeners[type]||[])fn();}
}
const ids=[
  'birthUtcOffset','smvBirthOffsetStatus',
  ...['english','tamil'].flatMap(p=>[p+'Dob',p+'Tob',p+'BirthTimezone',p+'BirthPlace']),
  'clearEnglishHoroscope','clearTamilHoroscope'
];
const nodes=Object.fromEntries(ids.map(k=>[k,new FakeNode()]));
const root={documentElement:{lang:'en'},getElementById:k=>nodes[k]??null};
const ui=bindBirthOffsetUI(root);
const out=nodes.birthUtcOffset;
eq(out.value,'','No misleading India default on incomplete form');
eq(out.dataset.offsetVerified,'0','No false verification on incomplete form');
function fill(prefix,date,time,zone){
  for(const [suffix,value] of [['Dob',date],['Tob',time],['BirthTimezone',zone]]){
    nodes[prefix+suffix].value=value;
    nodes[prefix+suffix].emit('input');
  }
}
fill('english','2026-01-15','12:00','Europe/London');
eq(out.value,'0','London January uses GMT +0, not India +5.5');
eq(out.dataset.offsetVerified,'1','London offset verified');
root.documentElement.lang='ta';
languageListeners.get('smv-language')();
eq(out.value,'0','Switch to Tamil keeps the computed London UTC offset');
contains(nodes.smvBirthOffsetStatus.textContent,'தேர்ந்தெடுத்த பிறந்த தேதி','Tamil status updates without another calculation');
root.documentElement.lang='en';
languageListeners.get('smv-language')();
eq(out.value,'0','Switch back to English preserves UTC offset');
contains(nodes.smvBirthOffsetStatus.textContent,'Calculated for the selected birth date and time','English status remains neutral');
nodes.englishDob.value='2026-07-15';nodes.englishDob.emit('change');
eq(out.value,'1','London summer British Summer Time +1');
nodes.englishTob.value='10:05';nodes.englishTob.emit('input');
eq(out.value,'1','Changing birth time recomputes offset');
nodes.englishDob.value='2026-03-29';
nodes.englishTob.value='01:30';
nodes.englishDob.emit('change');
eq(out.value,'','Nonexistent DST-forward London local time must not show an offset');
eq(out.dataset.offsetVerified,'0','DST gap not marked verified');
contains(nodes.smvBirthOffsetStatus.textContent,'did not exist','DST gap error visible');
nodes.englishDob.value='2026-10-25';
nodes.englishTob.value='01:30';
nodes.englishDob.emit('change');
eq(out.value,'1','London repeated local hour chooses first occurrence');
fill('english','2025-01-15','12:00','America/New_York');
eq(out.value,'-5','New York winter EST');
nodes.englishDob.value='2025-07-15';nodes.englishDob.emit('input');
eq(out.value,'-4','New York summer EDT');
fill('english','0675-07-15','12:00','America/New_York');
eq(out.value,String(-296.03333333333336/60),"Pre-1800 dates use the selected IANA zone's historical local-mean offset");
assert.doesNotMatch(nodes.smvBirthOffsetStatus.textContent,/standard UTC offset|seasonal.*DST|historical DST/i,'No explanatory range/DST note is displayed');
fill('english','2400-01-15','12:00','America/New_York');
eq(out.value,'-5','New York winter IANA offset is applied in 2400');
fill('english','2400-07-15','12:00','America/New_York');
eq(out.value,'-4','New York summer IANA DST is applied in 2400');
fill('english','2999-07-15','12:00','America/New_York');
eq(out.value,'-4','New York summer IANA DST is applied in 2999');
fill('english','2400-01-15','12:00','Australia/Sydney');
eq(out.value,'11','Sydney summer IANA DST is applied in 2400');
fill('english','2400-07-15','12:00','Australia/Sydney');
eq(out.value,'10','Sydney winter IANA offset is applied in 2400');
fill('tamil','2025-01-15','12:00','Australia/Sydney');
eq(out.value,'11','Tamil form Sydney summer DST');
nodes.tamilDob.value='2025-07-15';nodes.tamilDob.emit('change');
eq(out.value,'10','Tamil form Sydney winter non-DST');
root.documentElement.lang='ta';
fill('tamil','1992-07-31','22:05','Asia/Kolkata');
eq(out.value,'5.5','India historical fixed +5:30');
fill('tamil','2025-07-15','12:00','Asia/Kathmandu');
eq(out.value,'5.75','Nepal quarter-hour zone');
fill('english','2025-07-15','12:00','Asia/Dubai');
eq(out.value,'4','Dubai UTC +4');
fill('english','2025-07-15','12:00','Australia/Lord_Howe');
eq(out.value,'10.5','Lord Howe winter +10:30');
nodes.englishBirthTimezone.value='';
nodes.englishBirthTimezone.emit('change');
eq(out.value,'','Clearing IANA zone clears previously displayed value');
eq(out.dataset.offsetVerified,'0','No stale verified state after clearing zone');
nodes.englishBirthTimezone.value='Invalid/Zone';
nodes.englishBirthTimezone.emit('input');
eq(out.value,'','Invalid IANA zone cannot display old offset');
nodes.clearEnglishHoroscope.emit('click');
eq(out.value,'','Clear button resets calculated offset');
const file=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=file('public/horoscope/index.html');
contains(html,'src="./birth-offset-live.mjs?v=20261201-iana-dst-range-v1"','UI module included');
contains(html,'id="birthUtcOffset" type="number" min="-14" max="14" step="any" value=""','No India default hidden in HTML');
contains(html,'id="smvBirthOffsetStatus"','Live error status included');
const form=file('public/horoscope/horoscope-form.js');
contains(html,'id="englishDobDisplay" type="text"','English birth date remains a text DMY field');
contains(html,'placeholder="DD/MM/YYYY (year 1–4 digits)"','Visible birth date accepts one- through four-digit years');
contains(html,'placeholder="HH:MM:SS"','Visible birth time uses strict 24-hour HH:MM:SS');
contains(form,"match(/^(\\\\d{2})\\\\/(\\\\d{2})\\\\/(\\\\d{1,4})$/)",'DMY parser accepts one- through four-digit birth years');
contains(form,"match(/^([01]\\\\d|2[0-3]):([0-5]\\\\d):([0-5]\\\\d)$/)",'Visible time parser accepts strict 24-hour HH:MM:SS');
contains(form,'const parseBirthTime=value=>','Birth time parser no longer depends on AM/PM');
contains(form,'window.__smvUpdateBirthOffset?.(prefix)','Location selection recalculates live offset');
contains(form,"const offsetResult=await resolveBirthUtcOffsetMinutes(birthZone,date,normalizedTime,'english')",'English birth-time calculation resolves its exact offset through the shared resolver');
contains(form,'utcOffsetManual:offsetResult.manual','English generation preserves manual historical-offset provenance');
const tamil=file('public/horoscope/horoscope.js');
contains(tamil,"window.__smvResolveBirthUtcOffsetMinutes(zone,date,normalizedTime,'tamil')",'Tamil birth-time calculation uses the shared historical-offset resolver');
const translations=file('public/horoscope/horoscope-language.js');
for(const key of [
  'Birth Time Zone (IANA)',
  'Calculated automatically for a valid IANA zone.'
])contains(translations,key,'New UTC/DST label is translated: '+key);
contains(translations,'பிறந்த இட நேர மண்டலம் (IANA)','Tamil UTC offset label exists');
contains(html,'.smv-utc-help{display:block','DST helper and status have separated lines');
const calendarInput=await import('../public/horoscope/calendar-input-format.mjs');
for(const spelling of ['0','00','000','0000'])eq(calendarInput.parseCalendarDate('01/01/'+spelling),'0000-01-01','Calendar website normalizes year spelling '+spelling+' to 0000');
for(const spelling of ['6','06','006','0006'])eq(calendarInput.parseCalendarDate('01/01/'+spelling),'0006-01-01','Calendar website normalizes year spelling '+spelling+' to 0006');
eq(calendarInput.parseCalendarDate('31/12/3000'),'3000-12-31','Calendar website accepts inclusive year 3000');
eq(calendarInput.parseCalendarDate('01/01/3001'),null,'Calendar website rejects year 3001');
eq(calendarInput.parseCalendarTime('00:00:00'),'00:00:00','Calendar website accepts 00:00:00');
eq(calendarInput.parseCalendarTime('23:59:59'),'23:59:59','Calendar website accepts 23:59:59');
eq(calendarInput.parseCalendarTime('12:00:00 AM'),null,'Calendar website rejects AM/PM input');
contains(form,'year<0||year>3000','Horoscope UI enforces year range 0000–3000');
console.log(JSON.stringify({pass:true,assertions,liveInput:true,seasonalDST:true,bilingualTimezoneLabels:true,yearRange:'0000–3000',timeFormat:'HH:MM:SS'}));
