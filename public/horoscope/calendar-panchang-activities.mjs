import {TITHI_KARYANGAL,AMAVASAI_KARYANGAL,YOGA_KARYANGAL,KARANA_KARYANGAL,NAKSHATRA_KARYANGAL,karanaKeyFromNumber} from './calendar-karyangal-data.mjs';
const WEEKDAYS=[
{ta:'ஞாயிறு',en:'Sunday',taWork:'அரசு மற்றும் அதிகாரம் சார்ந்த பணிகள், நிர்வாகப் பொறுப்புகள், தலைமைப் பணிகள்',enWork:'Government and authority matters, administration and leadership'},
{ta:'திங்கள்',en:'Monday',taWork:'திருமணம், குடும்ப நிகழ்வுகள், பயணம், நீர் மற்றும் விவசாயம் சார்ந்த பணிகள்',enWork:'Marriage and family occasions, travel, water-related and agricultural work'},
{ta:'செவ்வாய்',en:'Tuesday',taWork:'நிலம், வீடு மற்றும் கட்டுமானம் சார்ந்த பணிகள், உடற்பயிற்சி மற்றும் தொழில்நுட்பப் பணிகள்',enWork:'Land, property and construction matters, physical training and technical work'},
{ta:'புதன்',en:'Wednesday',taWork:'கல்வி, எழுத்து, கணக்கு, வணிகம், ஒப்பந்தம் மற்றும் தகவல் தொடர்புப் பணிகள்',enWork:'Education, writing, accounts, trade, agreements and communication'},
{ta:'வியாழன்',en:'Thursday',taWork:'கல்வி, குரு வழிபாடு, ஆன்மிகம், தானம், ஆலோசனை மற்றும் அறிவு சார்ந்த பணிகள்',enWork:'Education, spiritual matters, charity, counsel and knowledge-related work'},
{ta:'வெள்ளி',en:'Friday',taWork:'திருமணம், ஆடை மற்றும் ஆபரணம், கலை, அழகு, குடும்ப மற்றும் இல்லம் சார்ந்த சுபகாரியங்கள்',enWork:'Marriage, clothing and jewellery, arts, beauty, family and household auspicious activities'},
{ta:'சனி',en:'Saturday',taWork:'விவசாயம், நிலையான கட்டுமானப் பணிகள், இயந்திரம் மற்றும் உலோகப் பொருட்கள் சார்ந்த பணிகள்',enWork:'Agriculture, durable construction, machinery and metal-related work'}
];
const FORBIDDEN=/(வதம்|யுத்தம்|போர்|பகை|ஆயுத|சிறை|அழித்தல்|விஷ|மாரணம்|சண்டை|குரூர|பந்தனம்|சத்ரு|மித்ரபேதம்|மல்யுத்தம்|கொலை|விரட்டுதல்|அவமானம்)/i;
const NEGATIVE=/(கூடாது|தீமை|பின்னமாகும்|தவிர மற்ற|நீங்கலாக)/i;
function cleanActivity(value){return String(value||'').split(/[;,।]/).map(x=>x.trim()).filter(x=>x&&!FORBIDDEN.test(x)&&!NEGATIVE.test(x)).join(' · ');}
function rangeOf(factor){return [factor?.start,factor?.end].filter(Boolean).join(' – ');}
function card(label,name,activity,range){return '<article class="cal-panchang-activity-item"><div class="cal-panchang-activity-head"><strong>'+label+'</strong><span>'+name+'</span></div><p>'+activity+'</p>'+(range?'<small>'+range+'</small>':'')+'</article>';}
export function renderPanchangActivities({date,time,p,tamil=true}={}){
if(!p||!date)return '';
const weekday=new Date(date+'T12:00:00Z').getUTCDay(),day=WEEKDAYS[weekday];
const tn=Number(p.tithi?.number),tr=tn===30?AMAVASAI_KARYANGAL:TITHI_KARYANGAL[((tn-1)%15+15)%15];
const tithiText=tn===30?'முன்னோர் வழிபாடு, தர்ப்பணம்':cleanActivity(tr?.text);
const nn=Number(p.nakshatra?.number),yn=Number(p.yoga?.number),kn=Number(p.karana?.number);
const nakText=cleanActivity(NAKSHATRA_KARYANGAL[nn]||'');
const yogaRule=YOGA_KARYANGAL[yn-1],karanaRule=KARANA_KARYANGAL[karanaKeyFromNumber(kn)];
const parts=String(date).split('-'),dateLabel=parts.length===3?parts[2]+'/'+parts[1]+'/'+parts[0]:date;
const items=[
card(tamil?'வாரம்':'Weekday',tamil?day.ta:day.en,tamil?day.taWork:day.enWork,''),
card(tamil?'திதி':'Tithi',p.tithi?.name||'—',tithiText,rangeOf(p.tithi)),
card(tamil?'நட்சத்திரம்':'Nakshatra',p.nakshatra?.name||'—',nakText,rangeOf(p.nakshatra)),
card(tamil?'யோகம்':'Yoga',p.yoga?.name||'—',cleanActivity(yogaRule?.text),rangeOf(p.yoga)),
card(tamil?'கரணம்':'Karana',p.karana?.name||'—',cleanActivity(karanaRule?.text),rangeOf(p.karana))
].join('');
return '<section class="cal-panchang-activities" aria-live="polite"><h3>'+(tamil?'இன்றைய பஞ்சாங்க விஷயங்கள்':'Today’s Panchang Activities')+'</h3><div class="cal-panchang-activities-date">'+dateLabel+(time?' · '+time:'')+'</div><div class="cal-panchang-activities-grid">'+items+'</div></section>';
}
