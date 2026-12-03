import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateLocalGowriNallaNeram} from '../public/horoscope/calendar-local-gowri-neram.mjs';
import {parsePrintedWindow,formatWindow} from '../public/horoscope/calendar-muhurtham-local-pushkara.mjs';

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
