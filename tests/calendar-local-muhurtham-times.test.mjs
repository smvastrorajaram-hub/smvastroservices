import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateLocalGowriNallaNeram} from '../public/horoscope/calendar-local-gowri-neram.mjs';
import {parsePrintedWindow,formatWindow,shiftPrintedPushkaraWindow,calculateLagnaIntervals} from '../public/horoscope/calendar-muhurtham-local-pushkara.mjs';
import {getPushkaraMuhurtham,getPushkaraMuhurthamDates} from '../public/horoscope/calendar-muhurtham-pushkara-2026-2027.mjs';
import {classifySubhaMuhurtham} from '../public/horoscope/calendar-muhurta-classification.mjs';
import {readFile} from 'node:fs/promises';
import {renderMuhurthamEventCatalog} from '../public/horoscope/calendar-muhurtham-event-catalog.mjs';

test('Gowri Nalla Neram uses the selected place sunrise-to-sunset span',()=>{
 const sunrise=Date.parse('2026-12-03T00:30:00Z');
 const sunset=Date.parse('2026-12-03T12:30:00Z');
 const result=calculateLocalGowriNallaNeram({sunriseTs:sunrise,sunsetTs:sunset,weekday:4,bad:[]});
 assert.equal(result.available,true);
 assert.equal(result.windows.length,2);
 assert.deepEqual(result.windows.map(item=>item.period),['Dhanam','Amirdham']);
 assert.equal(result.windows[0].startTs,sunrise);
 assert.equal(result.windows[1].startTs,sunrise+4*90*60000);
});

test('Gowri Nalla Neram subtracts Rahu/Yamagandam/Gulikai intervals before choosing the first good period',()=>{
 const sunrise=Date.parse('2026-12-03T00:30:00Z');
 const sunset=Date.parse('2026-12-03T12:30:00Z');
 const result=calculateLocalGowriNallaNeram({
  sunriseTs:sunrise,sunsetTs:sunset,weekday:4,
  bad:[[sunrise,sunrise+15*60000]]
 });
 assert.equal(result.windows[0].startTs,sunrise+15*60000);
 assert.equal(result.windows[0].endTs,sunrise+90*60000);
});

test('printed Pushkara windows preserve parentheses and reject missing or malformed times',()=>{
 assert.deepEqual(parsePrintedWindow('07:00–07:10'),{startMinutes:420,endMinutes:430,parenthesised:false});
 assert.deepEqual(parsePrintedWindow('(08:45–08:55)'),{startMinutes:525,endMinutes:535,parenthesised:true});
 assert.equal(parsePrintedWindow('—'),null);
 assert.equal(parsePrintedWindow('08:55–08:45'),null);
 assert.equal(formatWindow(525,535,true),'(08:45–08:55)');
});

test('selected-date local timings stay beneath the Subha verdict when the lagna card rerenders',async()=>{
 const html=renderMuhurthamEventCatalog({date:'2026-12-03',tamil:true});
 assert.doesNotMatch(html,/id="calMuhurthamLocalTimes"/);
 const daily=await readFile(new URL('../public/horoscope/daily-calendar.mjs',import.meta.url),'utf8');
 const catalog=await readFile(new URL('../public/horoscope/calendar-muhurtham-event-catalog.mjs',import.meta.url),'utf8');
 assert.match(daily,/Subha Muhurtham day[\s\S]*?id="calMuhurthamLocalTimes"/);
 assert.ok(daily.includes("const localTimesHtml=target.querySelector('#calMuhurthamLocalTimes')?.innerHTML||'';"));
 assert.match(catalog,/const getLocalTimes = \(\) => root\.ownerDocument\.querySelector\('#calMuhurthamLocalTimes'\)/);
 assert.match(catalog,/const localTimes = getLocalTimes\(\)/);
 assert.doesNotMatch(catalog,/const localTimes = root\.ownerDocument\.querySelector/);
});

test('Calendar worker attaches local Nalla Neram and local Pushkara results to the selected date',async()=>{
 const source=await readFile(new URL('../public/horoscope/calendar-worker.mjs',import.meta.url),'utf8');
 assert.match(source,/localNallaNeram:context\.localNallaNeram/);
 assert.match(source,/pushkara:localPushkaraForDate\(input\)/);
 assert.match(source,/shiftPrintedPushkaraWindow/);
});


test('Gowri Nalla Neram title changes without altering its existing periods or intervals',async()=>{
 const catalog=await readFile(new URL('../public/horoscope/calendar-muhurtham-event-catalog.mjs',import.meta.url),'utf8');
 assert.ok(catalog.includes("tamil ? 'கௌரி நல்ல நேரம்' : 'Gowri Nalla Neram'"));
 assert.ok(!catalog.includes("tamil ? 'உள்ளூர் நல்ல நேரம்' : 'Local Nalla Neram'"));
 assert.ok(catalog.includes("item.periodLabel?.[tamil ? 1 : 0] || item.period"));
 const source=await readFile(new URL('../public/horoscope/calendar-muhurta-day.mjs',import.meta.url),'utf8');
 assert.ok(source.includes('calculateLocalGowriNallaNeram({sunriseTs,sunsetTs,weekday,bad:[rahu,yama,gulikai].filter(Boolean)})'));
});

test('2027 Chithirai–Margazhi Pushkara times match the PDF and only attach to published Subha dates',()=>{
 const expected=[
  ['2027-04-18','08:38–08:50'],['2027-04-23','08:20–08:30'],['2027-04-26','09:45–09:58'],
  ['2027-05-09','07:17–07:28'],['2027-05-12','05:33–05:43'],['2027-05-16','09:11–09:22'],
  ['2027-05-17','06:44–06:54'],['2027-05-19','06:36–06:46'],['2027-05-26','06:09–06:19'],
  ['2027-05-27','09:55–10:05'],['2027-06-07','(07:00–07:10)'],['2027-06-10','09:00–09:12'],
  ['2027-06-13','07:21–07:32'],['2027-06-17','(10:40–10:50)'],['2027-06-24','08:05–08:15'],
  ['2027-06-25','06:34–06:44'],['2027-07-09','10:07–10:18'],['2027-07-14','06:47–07:00'],
  ['2027-08-23','07:10–07:23'],['2027-08-27','06:54–07:04'],['2027-08-29','06:48–06:58'],
  ['2027-09-03','06:27–06:37'],['2027-09-05','06:19–06:30'],['2027-09-12','05:52–06:00'],
  ['2027-09-13','10:08–10:18'],['2027-10-20','07:12–07:24'],['2027-10-22','07:04–07:16'],
  ['2027-10-27','07:12–07:24'],['2027-11-08','06:25–06:37'],['2027-11-10','06:18–06:30'],
  ['2027-11-11','07:56–08:08'],['2027-11-12','10:15–10:27'],['2027-11-18','09:52–10:00'],
  ['2027-11-25','05:18–05:30'],['2027-12-02','08:56–09:08'],['2027-12-08','10:07–10:19'],
  ['2027-12-09','08:29–08:42'],['2027-12-10','10:00–10:10']
 ];
 const addedDates=getPushkaraMuhurthamDates().filter(date=>date>='2027-04-18');
 assert.deepEqual(addedDates,expected.map(([date])=>date));
 for(const [date,time] of expected){
  const row=getPushkaraMuhurtham(date,true);
  assert.equal(row?.thaliTime,time,date);
  assert.equal(classifySubhaMuhurtham({date}).isSubhaMuhurtham,true,date+' remains a published Subha day');
  assert.deepEqual(row?.sourcePages,date>='2027-06-17'?[30]:[29],date+' source pages');
 }
 assert.equal(getPushkaraMuhurtham('2027-04-18',false),null);
 assert.deepEqual(getPushkaraMuhurtham('2027-04-11',true)?.sourcePages,[28,29]);
});

test('selected-place Lagna crossings shift the final printed Pushkara interval without using sunrise',()=>{
 const minute=60000;
 const referenceStart=Date.parse('2027-04-18T02:00:00Z');
 const referenceLagnaAt=ts=>((20+((ts-referenceStart)/minute)*0.25)%360+360)%360;
 const localLagnaAt=ts=>referenceLagnaAt(ts-6*minute);
 const result=shiftPrintedPushkaraWindow({
  referenceLagnaAt,localLagnaAt,
  printedStartTs:referenceStart+minute,
  printedEndTs:referenceStart+13*minute
 });
 assert.equal(result.available,true);
 assert.equal(result.startShiftMinutes,6);
 assert.equal(result.endShiftMinutes,6);
});

test('local sunrise-anchored Lagna cycle returns all 12 full sign intervals to one-second precision',()=>{
 const sunriseTs=Date.parse('2026-04-20T00:30:00Z');
 const day=86400000;
 const norm=value=>((value%360)+360)%360;
 const lagnaAt=ts=>norm(45+361*(ts-sunriseTs)/day);
 const result=calculateLagnaIntervals({lagnaAt,sunriseTs});
 assert.equal(result.available,true);
 assert.equal(result.intervals.length,12);
 assert.deepEqual(result.intervals.map(item=>item.signIndex),[1,2,3,4,5,6,7,8,9,10,11,0]);
 assert.ok(result.intervals[0].startTs<sunriseTs);
 assert.ok(result.intervals[0].endTs>sunriseTs);
 for(let i=0;i<result.intervals.length;i++){
  const item=result.intervals[i];
  assert.equal(item.startTs%1000,0);
  assert.equal(item.endTs%1000,0);
  assert.ok(item.endTs>item.startTs);
  assert.ok(Math.abs(norm(lagnaAt(item.endTs))-((item.signIndex+1)%12)*30)<0.01);
 }
});

test('PDF final-column Lagna signs are available independently of the printed thali window',()=>{
 assert.equal(getPushkaraMuhurtham('2026-06-24',true)?.thaliTime,null);
 assert.equal(getPushkaraMuhurtham('2026-06-24',true)?.lagnaIndex,3);
 assert.equal(getPushkaraMuhurtham('2026-04-20',true)?.lagnaIndex,0);
 assert.equal(getPushkaraMuhurtham('2027-11-25',true)?.lagnaIndex,6);
});

test('Calendar displays the 12 local Lagna intervals with a live outline and the PDF Lagna below Gowri',async()=>{
 const daily=await readFile(new URL('../public/horoscope/daily-calendar.mjs',import.meta.url),'utf8');
 const catalog=await readFile(new URL('../public/horoscope/calendar-muhurtham-event-catalog.mjs',import.meta.url),'utf8');
 const worker=await readFile(new URL('../public/horoscope/calendar-worker.mjs',import.meta.url),'utf8');
 const css=await readFile(new URL('../public/horoscope/calendar-theme.css',import.meta.url),'utf8');
 assert.ok(daily.includes("L('Lagna Times','லக்ன நேரங்கள்')"));
 assert.ok(daily.includes('class="cal-lagna-time-row'));
 assert.ok(daily.includes('currentLocalKey>=intervalStart&&currentLocalKey<intervalEnd'));
 assert.ok(worker.includes('localLagnaCycleForDate(input,p.sunrise)'));
 assert.ok(worker.includes('previousSunset,lagnaIntervals'));
 assert.ok(catalog.includes('pdfLagna.startTime + '–' + pdfLagna.endTime'));
 assert.ok(css.includes('.cal-lagna-time-row.is-current'));
});
