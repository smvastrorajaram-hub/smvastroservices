import test from 'node:test';
import assert from 'node:assert/strict';
import {renderPanchangActivities} from '../public/horoscope/calendar-panchang-activities.mjs';
const base={vara:'Wednesday',tithi:{number:2,name:'துவிதியை',start:'03-12-2026 01:00:00',end:'03-12-2026 23:00:00'},nakshatra:{number:1,name:'அசுவினி',start:'03-12-2026 02:00:00',end:'03-12-2026 21:00:00'},yoga:{number:2,name:'ப்ரீதி',start:'03-12-2026 04:00:00',end:'03-12-2026 20:00:00'},karana:{number:2,name:'பாலவம்',start:'03-12-2026 05:00:00',end:'03-12-2026 17:00:00'}};
test('renders one heading and the five selected-day Panchang factors',()=>{
 const html=renderPanchangActivities({date:'2026-12-03',time:'10:05:25',p:base,tamil:true});
 assert.equal((html.match(/இன்றைய பஞ்சாங்க விஷயங்கள்/g)||[]).length,1);
 for(const label of ['வாரம்','திதி','நட்சத்திரம்','யோகம்','கரணம்'])assert.ok(html.includes(label));
 assert.ok(html.includes('03/12/2026 · 10:05:25'));
});

test('English selection renders every Panchang activity and factor name in English',()=>{
 const html=renderPanchangActivities({date:'2026-12-03',time:'10:05:25',p:base,tamil:false});
 assert.ok(html.includes('Today’s Panchang Activities'));
 for(const value of ['Weekday','Tithi','Dvitiya','Nakshatra','Ashwini','Yoga','Priti','Karana','Balava','Auspicious activities'])assert.ok(html.includes(value),value);
 assert.equal(/[\\u0B80-\\u0BFF]/.test(html),false,'English output must not contain Tamil characters');
 const amavasai=renderPanchangActivities({date:'2026-12-03',p:{...base,tithi:{number:30,name:'அமாவாசை'}},tamil:false});
 assert.ok(amavasai.includes('Amavasya'));
 assert.ok(amavasai.includes('Ancestor worship and Tarpanam'));
 assert.equal(/[\\u0B80-\\u0BFF]/.test(amavasai),false);
});

test('weekday is derived from selected date, not a seven-day forecast',()=>{
 const html=renderPanchangActivities({date:'2026-12-06',time:'09:00:00',p:base,tamil:true});
 assert.ok(html.includes('ஞாயிறு'));
 assert.equal((html.match(/cal-panchang-activity-item/g)||[]).length,5);
});
test('waxing and waning equivalents use the same 15-tithi rule',()=>{
 const waxing=renderPanchangActivities({date:'2026-12-03',p:{...base,tithi:{number:2,name:'துவிதியை'}}});
 const waning=renderPanchangActivities({date:'2026-12-03',p:{...base,tithi:{number:17,name:'துவிதியை'}}});
 assert.equal(waxing.match(/விவாகம்/g)?.length,waning.match(/விவாகம்/g)?.length);
});
test('Amavasai displays ancestor observance only and prohibited violent wording is removed',()=>{
 const html=renderPanchangActivities({date:'2026-12-03',p:{...base,tithi:{number:30,name:'அமாவாசை'},yoga:{number:7,name:'சுகர்மம்'},karana:{number:7,name:'பத்ரை'}}});
 assert.ok(html.includes('முன்னோர் வழிபாடு, தர்ப்பணம்'));
 for(const word of ['வதம்','யுத்தம்','போர்','பகை','ஆயுத','சிறை','விஷ'])assert.equal(html.includes(word),false);
});

test('weekday follows sunrise and selected AM/PM time',()=>{
 const before=renderPanchangActivities({date:'2026-12-03',time:'05:30:00 AM',p:{...base,sunrise:'06:00:00'},tamil:true});
 const after=renderPanchangActivities({date:'2026-12-03',time:'10:30:00 PM',p:{...base,sunrise:'06:00:00'},tamil:true});
 assert.ok(before.includes('புதன்'));
 assert.ok(after.includes('வியாழன்'));
});
test('Monday general auspicious activities are shown only in Shukla Paksha',()=>{
 const shukla=renderPanchangActivities({date:'2026-12-07',time:'10:00:00 AM',p:{...base,tithi:{...base.tithi,half:'Shukla Paksha'}}});
 const krishna=renderPanchangActivities({date:'2026-12-07',time:'10:00:00 AM',p:{...base,tithi:{...base.tithi,number:17,half:'Krishna Paksha'}}});
 assert.ok(shukla.includes('வளர்பிறையில் சுபகாரியங்கள்'));
 assert.equal(krishna.includes('வளர்பிறையில் சுபகாரியங்கள்'),false);
});
