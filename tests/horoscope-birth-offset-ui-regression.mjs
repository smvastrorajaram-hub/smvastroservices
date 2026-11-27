// Run: node tests/horoscope-birth-offset-ui-regression.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calculatedOffsetHours,bindBirthOffsetUI} from '../public/horoscope/birth-offset-live.mjs';
import {normalizeBirthDate,normalizeBirthTime,formatBirthDateEntry,formatBirthTimeEntry} from '../public/horoscope/birth-input-format.mjs';

const languageListeners=new Map();
globalThis.window={addEventListener(type,listener){languageListeners.set(type,listener)}};
let assertions=0;
function eq(actual,expected,note){assert.equal(actual,expected,note);assertions++;}
function contains(value,fragment,note){assert.ok(String(value).includes(fragment),note);assertions++;}
eq(normalizeBirthDate('31/07/1992'),'1992-07-31','DD/MM/YYYY manual date normalizes to internal ISO');
eq(normalizeBirthDate('01/01/600'),'600-01-01','DD/MM/YYY keeps the three-digit year without zero-padding');
eq(normalizeBirthDate('600/15/15'),'','Year-first slash input is rejected; the required order is DD/MM/YYY or DD/MM/YYYY');
eq(normalizeBirthDate('31/12/999'),'999-12-31','Three-digit year 999 is accepted');
eq(normalizeBirthDate('01/01/1000'),'1000-01-01','Four-digit year 1000 is accepted');
eq(normalizeBirthDate('01/01/0600'),'600-01-01','Four-digit year 0600 is accepted and normalized internally');
eq(normalizeBirthDate('31/12/2999'),'2999-12-31','Four-digit ISO year is preserved for year 2999');
eq(normalizeBirthDate('31-07-1992'),'','DD-MM-YYYY is rejected; only slash-separated DD/MM/YYYY is accepted');
eq(normalizeBirthDate('1992-07-31'),'','ISO date is not accepted as user input');
eq(normalizeBirthDate('31/02/1992'),'','Invalid calendar date is rejected');
eq(normalizeBirthDate('01/01/599'),'','Year 599 is rejected');
eq(normalizeBirthDate('01/01/3000'),'','Year 3000 is rejected');
eq(normalizeBirthTime('22:05:30'),'22:05:30','24-hour HH:MM:SS time is accepted');
eq(normalizeBirthTime('22:05:34'),'22:05:34','24-hour HH:MM:SS with the reported seconds is accepted');
eq(normalizeBirthTime('10:05:34','12','PM'),'22:05:34','Explicit AM/PM selector converts PM to 24-hour calculation time');
eq(normalizeBirthTime('10:05:34','12','AM'),'10:05:34','Explicit AM/PM selector preserves AM time');
eq(normalizeBirthTime('12:05:34','12','AM'),'00:05:34','Explicit 12 AM selector converts to midnight');
eq(normalizeBirthTime('12:05:34','12','PM'),'12:05:34','Explicit 12 PM selector converts to noon');
eq(normalizeBirthTime('22:05:34','12','PM'),'','12-hour mode rejects 24-hour values');
eq(normalizeBirthTime('10:05:30 PM'),'22:05:30','12-hour PM time converts to 24-hour HH:MM:SS');
eq(normalizeBirthTime('10:05:34 PM'),'22:05:34','Reported birth time in PM format converts to 22:05:34');
eq(normalizeBirthTime('1:05:34 PM'),'13:05:34','One-digit 12-hour input with AM/PM is accepted');
eq(normalizeBirthTime('10:05:30 AM'),'10:05:30','12-hour AM time remains morning in 24-hour HH:MM:SS');
eq(normalizeBirthTime('12:05:30 AM'),'00:05:30','12 AM converts to midnight');
eq(normalizeBirthTime('12:05:30 PM'),'12:05:30','12 PM remains noon');
eq(normalizeBirthTime('10:05:30 pm'),'22:05:30','Lowercase am/pm is accepted');
eq(normalizeBirthTime('13:05:30 PM'),'','12-hour PM input rejects hour 13');
eq(normalizeBirthTime('00:05:30 AM'),'','12-hour AM input rejects hour 00');
eq(normalizeBirthTime('25:05:30'),'','Invalid hour is rejected');
eq(normalizeBirthTime('22:05'),'','Minutes-only time is rejected');
 eq(normalizeBirthTime('2:05:30'),'','Single-digit hour is rejected; HH must have two digits');
eq(normalizeBirthTime('22:05:61'),'','Invalid seconds are rejected');
eq(formatBirthDateEntry('0101600'),'01/01/600','Numeric date entry formats DD/MM/YYY with a three-digit year');
eq(formatBirthDateEntry('01011800'),'01/01/1800','Numeric date entry accepts a four-digit year');
eq(formatBirthDateEntry('31071992'),'31/07/1992','Numeric date entry inserts DD/MM/YYYY separators');
eq(formatBirthTimeEntry('220530'),'22:05:30','Numeric 24-hour time entry inserts HH:MM:SS separators');
eq(formatBirthTimeEntry('100534PM'),'10:05:34 PM','Numeric 12-hour time entry preserves AM/PM suffix');
eq(formatBirthTimeEntry('100534am'),'10:05:34 AM','Numeric 12-hour time entry normalizes AM suffix');
eq(formatBirthTimeEntry('100534 PM'),'10:05:34 PM','Numeric time with a space before AM/PM is formatted');
eq(formatBirthTimeEntry('1:05:34 PM'),'1:05:34 PM','One-digit 12-hour input with separators is preserved');
eq(formatBirthTimeEntry('10:05:34 PM'),'10:05:34 PM','Already formatted AM/PM entry remains readable');
eq(calculatedOffsetHours('Europe/London','15/01/2026','12:00:00'),0,'Manual DD/MM/YYYY entry resolves historical London winter offset');
eq(calculatedOffsetHours('Asia/Kolkata','31/07/1992','10:05:34 PM'),5.5,'IANA timezone resolution accepts and normalizes AM/PM birth time');
const ancientOffset=calculatedOffsetHours('Asia/Kolkata','01/01/600','12:00:00');
assert.ok(Number.isFinite(ancientOffset),'600 CE IANA offset is calculated without a manual override');assertions++;
const farFutureOffset=calculatedOffsetHours('Asia/Kolkata','15/07/2999','12:00:00');
assert.ok(Number.isFinite(farFutureOffset),'2999 CE IANA offset is calculated without a manual override');assertions++;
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
fill('english','15/01/2026','12:00:00','Europe/London');
eq(out.value,'0','London January uses GMT +0, not India +5.5');
eq(out.dataset.offsetVerified,'1','London offset verified');
root.documentElement.lang='ta';
languageListeners.get('smv-language')();
eq(out.value,'0','Switch to Tamil keeps the computed London UTC offset');
contains(nodes.smvBirthOffsetStatus.textContent,'வரலாற்று DST','Tamil status updates without another calculation');
root.documentElement.lang='en';
languageListeners.get('smv-language')();
eq(out.value,'0','Switch back to English preserves UTC offset');
contains(nodes.smvBirthOffsetStatus.textContent,'historical DST','English status restores on language change');
nodes.englishDob.value='15/07/2026';nodes.englishDob.emit('change');
eq(out.value,'1','London summer British Summer Time +1');
nodes.englishTob.value='10:05:30';nodes.englishTob.emit('input');
eq(out.value,'1','Changing birth time recomputes offset');
nodes.englishDob.value='29/03/2026';
nodes.englishTob.value='01:30:00';
nodes.englishDob.emit('change');
eq(out.value,'','Nonexistent DST-forward London local time must not show an offset');
eq(out.dataset.offsetVerified,'0','DST gap not marked verified');
contains(nodes.smvBirthOffsetStatus.textContent,'did not exist','DST gap error visible');
nodes.englishDob.value='25/10/2026';
nodes.englishTob.value='01:30:00';
nodes.englishDob.emit('change');
eq(out.value,'1','London repeated local hour chooses first occurrence');
fill('english','15/01/2025','12:00:00','America/New_York');
eq(out.value,'-5','New York winter EST');
nodes.englishDob.value='15/07/2025';nodes.englishDob.emit('input');
eq(out.value,'-4','New York summer EDT');
fill('tamil','15/01/2025','12:00:00','Australia/Sydney');
eq(out.value,'11','Tamil form Sydney summer DST');
nodes.tamilDob.value='15/07/2025';nodes.tamilDob.emit('change');
eq(out.value,'10','Tamil form Sydney winter non-DST');
root.documentElement.lang='ta';
fill('tamil','31/07/1992','22:05:00','Asia/Kolkata');
eq(out.value,'5.5','India historical fixed +5:30');
fill('tamil','15/07/2025','12:00:00','Asia/Kathmandu');
eq(out.value,'5.75','Nepal quarter-hour zone');
fill('english','15/07/2025','12:00:00','Asia/Dubai');
eq(out.value,'4','Dubai UTC +4');
fill('english','15/07/2025','12:00:00','Australia/Lord_Howe');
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
contains(html,'birth-offset-live.mjs?v=20261127-dmy-ampm-v2','Live IANA offset module uses the shared AM/PM parser');
contains(html,'600–2999 ஆண்டுகளுக்கு கிடைக்கக்கூடிய IANA நேர மண்டல விதிகளைப் பயன்படுத்தி தானாகக் கணக்கிடப்படும்.','Tamil form says IANA offsets are automatic throughout the supported year range');
assert.ok(!html.includes('600–1799 மற்றும் 2400–2999 ஆண்டுகளுக்கு பிறந்த இடத்திற்கான சரியான வரலாற்று UTC offset-ஐ உள்ளிடவும்.'),'No manual offset requirement remains for older or far-future years');assertions++;
contains(html,'id="birthUtcOffset" type="number" min="-14" max="14" step="any" value=""','No India default hidden in HTML');
contains(html,'id="smvBirthOffsetStatus"','Live error status included');
contains(html,'id="englishDob" type="text" inputmode="numeric"','English Date of Birth is a text field, not a picker');
contains(html,'id="tamilDob" type="text" inputmode="numeric"','Tamil Date of Birth is a text field, not a picker');
contains(html,'placeholder="DD/MM/YYY or DD/MM/YYYY"','Date entry explicitly shows the three- or four-digit year format');
contains(html,'aria-label="Date of Birth (DD/MM/YYY or DD/MM/YYYY)"','English accessible label states the exact date format');
contains(html,'aria-label="பிறந்த தேதி (DD/MM/YYY அல்லது DD/MM/YYYY)"','Tamil accessible label states the exact date format');
contains(html,'horoscope-form.js?v=20261127-iana-600-2999-v6','Corrected Horoscope form is cache-versioned');
const serviceWorker=file('public/horoscope/sw.js');
contains(serviceWorker,'smv-de441-bphs-production-600-2999-20261127-v55-prod','Horoscope shell cache release is bumped for the explicit time-format selector');
contains(html,'data-time-mode="AM"','AM selector button is shown below the English time input');
contains(html,'data-time-mode="PM"','PM selector button is shown below the English time input');
contains(html,'data-time-mode="24"','24-HR selector button is shown below the English time input');
contains(html,'data-time-prefix="tamil" data-time-mode="AM"','Tamil AM selector button is shown below the time input');
contains(html,'data-time-prefix="tamil" data-time-mode="PM"','Tamil PM selector button is shown below the time input');
contains(html,'data-time-prefix="tamil" data-time-mode="24"','Tamil 24-HR selector button is shown below the time input');
contains(html,'.smv-birth-time-controls{display:grid;grid-template-columns:minmax(0,1fr);','Birth time input occupies a full-width row above the selectors');
const tzSource=file('public/horoscope/offline/places/timezone.mjs');
contains(tzSource,'600–2999','IANA offset parser documents supported year range');
contains(tzSource,'DD/MM/YYY or DD/MM/YYYY','IANA offset parser accepts day-first birth dates');
const de441=file('public/horoscope/offline/true-bphs-de441-engine.browser.mjs');
const swissBphs=file('public/horoscope/offline/true-bphs-swiss-engine.browser.mjs');
contains(de441,'const clock=/^(\\d{2}):([0-5]\\d):([0-5]\\d)$/;','DE441 provider accepts HH:MM:SS');
contains(de441,'offset=offsetMinutesAt(timeZone,String(year).padStart(year<1000?3:4,\'0\')+\'-\'+String(month).padStart(2,\'0\')+\'-\'+String(day).padStart(2,\'0\'),normalizedTime);','DE441 provider normalizes day-first date before IANA timezone resolution');
contains(de441,'DD/MM/YYY or DD/MM/YYYY','DE441 accepts day-first birth dates');
contains(de441,'Date.UTC(year,month-1,day,hour,minute,second)','DE441 provider preserves birth seconds');
contains(swissBphs,'const clock = /^(\\d{2}):([0-5]\\d):([0-5]\\d)$/;','Swiss BPHS fallback accepts HH:MM:SS');
contains(swissBphs,'offset = offsetMinutesAt(timeZone,String(year).padStart(year<1000?3:4,\'0\')+\'-\'+String(month).padStart(2,\'0\')+\'-\'+String(day).padStart(2,\'0\'),normalizedTime);','Swiss BPHS normalizes day-first date before IANA timezone resolution');
contains(swissBphs,'DD/MM/YYY or DD/MM/YYYY','Swiss BPHS accepts day-first birth dates');
contains(swissBphs,'Date.UTC(year,month-1,day,hour,minute,second,0)','Swiss BPHS fallback preserves birth seconds');
contains(de441,'600–2999','DE441 engine keeps the supported year range');
contains(swissBphs,'600–2999','Swiss BPHS engine keeps the supported year range');
const components=file('public/horoscope/offline/true-bphs-components.browser.mjs');
contains(components,'/^(\\d{3,4})-(\\d{2})-(\\d{2})$/','Ahargana date parsers accept three- and four-digit years');
const swissEngine=file('public/horoscope/offline/true-bphs-swiss-engine.browser.mjs');
contains(swissEngine,'true-bphs-components.browser.mjs?v=20261127-ahargana-3or4digit-v1','Swiss engine loads corrected Ahargana module');
const de441Engine=file('public/horoscope/offline/true-bphs-de441-engine.browser.mjs');
contains(de441Engine,'true-bphs-components.browser.mjs?v=20261127-ahargana-3or4digit-v1','DE441 engine loads corrected Ahargana module');
const swiss=file('public/horoscope/offline/swiss_vedic.browser.mjs');
contains(swiss,'const m=ts.match(/^(\\d{2}):([0-5]\\d):([0-5]\\d)$/);','Swiss core safely accepts HH:MM:SS');
contains(swiss,'if(!m)throw new Error(\'பிறந்த நேரத்தை HH:MM:SS வடிவில் சரியாக உள்ளிடவும்.\');','Swiss core guards the regex before reading capture groups');
contains(swiss,'const utcTotalSeconds=localTotalSeconds-utcOffsetSeconds;','Swiss UTC conversion carries birth seconds and second-level offsets');
contains(swiss,'traditionalTamilMaandi(date,maandiTime','The established Maandi method keeps its original minute-level input');
const horoscope=file('public/horoscope/horoscope.js');
contains(horoscope,'const dailyTime=/^\\\\d{2}:[0-5]\\\\d:[0-5]\\\\d$/.test(cachedClock)?cachedClock:', 'Advanced daily Panchang normalizes cached clock values to HH:MM:SS');
contains(horoscope,'pad(now.getSeconds())','Advanced daily Panchang includes current seconds instead of passing HH:MM');
contains(horoscope,'padStart(2,\'0\')}:${String(local.getUTCSeconds()).padStart(2,\'0\')}`','Basic daily Panchang and Transit include seconds');
const transit=file('public/horoscope/offline/transit_panchang.browser.mjs');
contains(transit,"'./swiss_vedic.browser.mjs?v=20261127-dmy-hms-strict-v1'",'Transit and natal chart share the same Swiss WASM singleton module URL');
const engine=file('public/horoscope/offline/offline-engine.mjs');
const dasa=file('public/horoscope/offline/dasa_engine.browser.mjs');
contains(engine,'chart.birthDate=birthDate','Full calculation restores birth date on reusable precomputed charts before Phase-4');
contains(engine,'dasa_engine.browser.mjs?v=20261127-phase4-birth-date-v1','Full calculation loads the corrected Phase-4 Dasa module');
contains(dasa,"rawDate.match(/^(\\d{3,4})-(\\d{2})-(\\d{2})$/)",'Phase-4 accepts internal ISO dates with three- or four-digit years');
contains(dasa,'Date.UTC(year,month-1,day)','Phase-4 validates ancient dates without Date.parse string parsing');
contains(tamil,'dasa_engine.browser.mjs?v=20261127-phase4-birth-date-v1','Direct Phase-4 fallback also loads the corrected module');
contains(engine,'transit_panchang.browser.mjs?v=20261127-dmy-hms-strict-v1','Offline engine loads the corrected three-digit civil-date Panchang module');
contains(transit,'function parseCivilDate(date)','Panchang parses three- and four-digit Gregorian civil dates explicitly');
contains(transit,'let match=raw.match(/^(' ,'Panchang first parses dates in day/month/year order');
contains(transit,'function displayCivilDate(year,month,day)','Panchang formats user-visible dates as DD/MM/YYYY');
contains(transit,'const date=canonicalCivilDate(input.date)','Solar ingress and Tamil solar-date calculations accept day-first civil dates');
contains(transit,'requested:{date:(()=>{const p=parseCivilDate(input.date)','Panchang birth date result is rendered in DD/MM/YYYY order');
contains(transit,'year>3000','Panchang permits the derived 3000-01-01 next-day boundary while birth-date validation remains capped at 2999');
contains(transit,'function civilDateUtcMillis(date,hour=0,minute=0,second=0)','Panchang date arithmetic uses numeric UTC components instead of Date.parse');
contains(transit,'const nextDate=addDaysLocal(String(input.date),1);','Nakshatra intervals advance the local date without Date.parse');
contains(transit,'const nextDate=addDaysLocal(String(date),1);','Hora windows advance the local date without Date.parse');
assert.ok(!transit.includes('Date.parse('),'Panchang/Transit module no longer parses three-digit ISO years through Date.parse');assertions++;
const wrapper=file('public/horoscope/offline/server-wrapper.browser.mjs');
contains(wrapper,'600–2999','Server wrapper keeps the supported year range');
const form=file('public/horoscope/horoscope-form.js');
contains(form,'normalizeBirthDate(rawDate)','Horoscope generation normalizes the entered date');
contains(form,'const birthYear=Number(/^(\\d{3,4})-/.exec(date)?.[1]);','Generate validation extracts both three- and four-digit years');
contains(form,'normalizeBirthTime(rawTime)','Horoscope generation normalizes the entered time');
contains(form,'birth-input-format.mjs?v=20261127-time-mode-v1','English Generate uses the shared AM/PM parser');
contains(form,'window.__smvUpdateBirthOffset?.(prefix)','Location selection recalculates live offset');
contains(form,"resolveBirthUtcOffsetMinutes(birthZone,date,normalizedTime,'english')",'Birth-time calculation recomputes the exact IANA offset');
const tamil=file('public/horoscope/horoscope.js');
contains(tamil,'const normalizedTime=time;','Tamil Horoscope passes only the shared normalized HH:MM:SS time into calculation');
contains(tamil,'உதாரணம்: 22:05:30 அல்லது 10:05:30 PM.','Tamil error example documents 24-hour and AM/PM input');
contains(tamil,"normalizeBirthTime(rawTime)",'Tamil Horoscope uses the shared AM/PM and 24-hour time parser');
contains(tamil,"window.__smvResolveBirthUtcOffsetMinutes(zone,date,normalizedTime,'tamil')",'Tamil birth-time calculation resolves the exact IANA offset');
const translations=file('public/horoscope/horoscope-language.js');
for(const key of [
  'Birth Time Zone (IANA)',
  'Calculated UTC Offset (hours)',
  'Automatically calculates historical DST from your birth date and local birth time.',
  'Calculated automatically for a valid IANA zone.'
])contains(translations,key,'New UTC/DST label is translated: '+key);
contains(translations,'கணக்கிடப்பட்ட UTC நேர வேறுபாடு (மணி)','Tamil UTC offset label exists');
contains(html,'.smv-utc-help{display:block','DST helper and status have separated lines');
console.log(JSON.stringify({pass:true,assertions,liveInput:true,seasonalDST:true,bilingualTimezoneLabels:true,threeAndFourDigitYears:true}));
