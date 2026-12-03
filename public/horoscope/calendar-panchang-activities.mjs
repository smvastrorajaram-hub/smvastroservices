import {TITHI_KARYANGAL,AMAVASAI_KARYANGAL,YOGA_KARYANGAL,KARANA_KARYANGAL,NAKSHATRA_KARYANGAL,karanaKeyFromNumber} from './calendar-karyangal-data.mjs';
const WEEKDAYS=[
{ta:'ஞாயிறு',en:'Sunday',taWork:'அரசு மற்றும் அரசியல் சார்ந்த குறிப்பிட்ட பணிகள்',enWork:'Specific government and political activities'},
{ta:'திங்கள்',en:'Monday',taWork:'வளர்பிறையில் சுபகாரியங்கள்',enWork:'Auspicious activities during the waxing fortnight'},
{ta:'செவ்வாய்',en:'Tuesday',taWork:'துணிச்சலை வெளிப்படுத்தும் குறிப்பிட்ட செயல்கள்',enWork:'Specific activities requiring the display of courage'},
{ta:'புதன்',en:'Wednesday',taWork:'சுபகாரியங்கள்',enWork:'Auspicious activities'},
{ta:'வியாழன்',en:'Thursday',taWork:'சுபகாரியங்கள்',enWork:'Auspicious activities'},
{ta:'வெள்ளி',en:'Friday',taWork:'சுபகாரியங்கள்',enWork:'Auspicious activities'},
{ta:'சனி',en:'Saturday',taWork:'சில தொழில் சார்ந்த பணிகள், சாந்தி பூஜை',enWork:'Certain business-related activities and Shanti puja'}
];
const FORBIDDEN=/(வதம்|யுத்தம்|போர்|பகை|ஆயுத|சிறை|அழித்தல்|விஷ(?!்ணு)|மாரணம்|சண்டை|குரூர|பந்தனம்|சத்ரு|மித்ரபேதம்|மல்யுத்தம்|கொலை|விரட்டுதல்|அவமானம்)/i;
const NEGATIVE=/(கூடாது|தீமை|பின்னமாகும்|தவிர மற்ற|நீங்கலாக)/i;
function cleanActivity(value){return String(value||'').split(/[;,.।]/).map(x=>x.trim()).filter(x=>x&&!FORBIDDEN.test(x)&&!NEGATIVE.test(x)).join(' · ');}
function rangeOf(factor){return [factor?.start,factor?.end].filter(Boolean).join(' – ');}
function card(label,name,activity,range){return '<article class="cal-panchang-activity-item"><div class="cal-panchang-activity-head"><strong>'+label+'</strong><span>'+name+'</span></div><p>'+activity+'</p>'+(range?'<small>'+range+'</small>':'')+'</article>';}
export function renderPanchangActivities({date,time,p,tamil=true}={}){
if(!p||!date)return '';
const selectedClock=String(time||'').match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i),sunriseClock=String(p.sunrise||'').match(/^(\d{1,2}):(\d{2})/);
const selectedHour=selectedClock?Number(selectedClock[1])%12+(String(selectedClock[3]||'').toUpperCase()==='PM'?12:0):null;
let varaDate=date;if(selectedClock&&sunriseClock&&(selectedHour*60+Number(selectedClock[2]))<(Number(sunriseClock[1])*60+Number(sunriseClock[2]))){const prev=new Date(date+'T12:00:00Z');prev.setUTCDate(prev.getUTCDate()-1);varaDate=prev.toISOString().slice(0,10);}
const weekday=new Date(varaDate+'T12:00:00Z').getUTCDay(),day=WEEKDAYS[weekday];
const tn=Number(p.tithi?.number),tr=tn===30?AMAVASAI_KARYANGAL:TITHI_KARYANGAL[((tn-1)%15+15)%15];
const tithiText=tn===30?'முன்னோர் வழிபாடு, தர்ப்பணம்':cleanActivity(tr?.text);
const weekdayText=weekday===1&&String(p.tithi?.half||'').toLowerCase().includes('krishna')?'':(tamil?day.taWork:day.enWork);
const nn=Number(p.nakshatra?.number),yn=Number(p.yoga?.number),kn=Number(p.karana?.number);
const nakText=cleanActivity(NAKSHATRA_KARYANGAL[nn]||'');
const yogaRule=YOGA_KARYANGAL[yn-1],karanaRule=KARANA_KARYANGAL[karanaKeyFromNumber(kn)];
const parts=String(date).split('-'),dateLabel=parts.length===3?parts[2]+'/'+parts[1]+'/'+parts[0]:date;
const items=[
card(tamil?'வாரம்':'Weekday',tamil?day.ta:day.en,weekdayText,''),
card(tamil?'திதி':'Tithi',p.tithi?.name||'—',tithiText,rangeOf(p.tithi)),
card(tamil?'நட்சத்திரம்':'Nakshatra',p.nakshatra?.name||'—',nakText,rangeOf(p.nakshatra)),
card(tamil?'யோகம்':'Yoga',p.yoga?.name||'—',cleanActivity(yogaRule?.text),rangeOf(p.yoga)),
card(tamil?'கரணம்':'Karana',p.karana?.name||'—',cleanActivity(karanaRule?.text),rangeOf(p.karana))
].join('');
return '<section class="cal-panchang-activities" aria-live="polite"><h3>'+(tamil?'இன்றைய பஞ்சாங்க விஷயங்கள்':'Today’s Panchang Activities')+'</h3><div class="cal-panchang-activities-date">'+dateLabel+(time?' · '+time:'')+'</div><div class="cal-panchang-activities-grid">'+items+'</div></section>';
}
