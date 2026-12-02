import test from 'node:test';
import assert from 'node:assert/strict';
import {findTithiStartsInInterval,selectTithiForSunriseDay} from '../public/horoscope/calendar-tithi-starts.mjs';
const HOUR=60*60*1000;
const startsAt=(initial,transitions)=>async timestamp=>{let value=initial;for(const [at,next] of transitions){if(timestamp>=at)value=next;else break;}return value;};
test('shows the tithi that starts on each sunrise day, not the tithi that ends',async()=>{
 const sample=startsAt(8,[[6*HOUR,9],[30*HOUR,10],[54*HOUR,11]]),days=[];
 for(let day=0;day<3;day++)days.push(await findTithiStartsInInterval(day*24*HOUR,(day+1)*24*HOUR,sample));
 assert.deepEqual(days,[[9],[10],[11]]);
});
test('does not repeat a tithi that continues through the next sunrise',async()=>{
 const sample=startsAt(9,[[27*HOUR,10]]);
 assert.deepEqual(await findTithiStartsInInterval(0,24*HOUR,sample),[]);
 assert.deepEqual(await findTithiStartsInInterval(24*HOUR,48*HOUR,sample),[10]);
});
test('includes a tithi beginning exactly at sunrise and excludes the next sunrise boundary',async()=>{
 const sample=startsAt(8,[[0,9],[24*HOUR,10]]);
 assert.deepEqual(await findTithiStartsInInterval(0,24*HOUR,sample),[9]);
 assert.deepEqual(await findTithiStartsInInterval(24*HOUR,48*HOUR,sample),[10]);
});
test('reports multiple tithi starts in one sunrise day',async()=>{
 const sample=startsAt(10,[[2*HOUR,11],[20*HOUR,12]]);
 assert.deepEqual(await findTithiStartsInInterval(0,24*HOUR,sample),[11,12]);
});
test('returns no label when no tithi begins during the sunrise day',async()=>{
 const sample=startsAt(7,[[30*HOUR,8]]);
 assert.deepEqual(await findTithiStartsInInterval(0,24*HOUR,sample),[]);
});

test('selects the Amanta prefix and calendar-day tithi label from the sunrise interval',()=>{
 assert.equal(selectTithiForSunriseDay(9,[10]),10);
 assert.equal(selectTithiForSunriseDay(10,[11,12]),12);
 assert.equal(selectTithiForSunriseDay(9,[]),9);
});
