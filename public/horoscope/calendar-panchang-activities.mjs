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

const ENGLISH_TITHI_NAMES=[
 'Pratipada','Dvitiya','Tritiya','Chaturthi','Panchami','Shashthi','Saptami',
 'Ashtami','Navami','Dashami','Ekadashi','Dwadashi','Trayodashi','Chaturdashi','Purnima'
];
const ENGLISH_NAKSHATRA_NAMES=[
 'Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha',
 'Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha',
 'Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishta','Shatabhisha',
 'Purva Bhadrapada','Uttara Bhadrapada','Revati'
];
const ENGLISH_YOGA_NAMES=[
 'Vishkambha','Priti','Ayushman','Saubhagya','Shobhana','Atiganda','Sukarma','Dhriti','Shula',
 'Ganda','Vriddhi','Dhruva','Vyaghata','Harshana','Vajra','Siddhi','Vyatipata','Variyana',
 'Parigha','Shiva','Siddha','Sadhya','Shubha','Shukla','Brahma','Mahendra','Vaidhriti'
];
const ENGLISH_KARANA_NAMES=[
 'Bava','Balava','Kaulava','Taitila','Garaja','Vanija','Vishti (Bhadra)','Shakuni',
 'Chatushpada','Naga','Kimstughna'
];

/* Curated English equivalents of the Tamil activity tables. Inauspicious or violent
   activities are intentionally omitted in both languages. Array indexes follow the
   source tables in calendar-karyangal-data.mjs. */
const ENGLISH_TITHI_ACTIVITIES=[
 'Decorative work on metal, stone and wood, mat weaving, decorating beds and drawing.',
 'Ritual work involving sacred grass, marriage, travel, deity consecration, making or wearing ornaments, nourishing activities and house construction.',
 'Music, musical instruments, decorative arts, beginning house construction and housewarming, along with the activities listed for Dvitiya.',
 '',
 'Travel, Upanayanam, marriage, deity consecration, peace rites and nourishing activities. Work begun on this day is said to endure.',
 'Starting a job; buying or selling cattle, houses and vehicles; preparing or taking medicines.',
 'House construction, Upanayanam, marriage, deity consecration, relocation, agriculture and wearing ornaments, along with the activities listed for Dvitiya, Tritiya and Panchami.',
 'Grain-related work, Vastu, sculpture, and work involving women, gemstones and jewellery.',
 '',
 'Health and nourishment activities, auspicious ceremonies, travel, housewarming, water-related work, meeting important people and house-related matters.',
 'Marriage, agriculture, fasting, jewellery, Vastu Shanti and sculpture.',
 'Acquiring wealth and grain, auspicious spending and charitable or religious activities; other enduring and temporary undertakings are also mentioned, with a stated exception.',
 'Long-lasting auspicious ceremonies, dance, jewellery, vehicle training and writing.',
 'Dental care, oil massage, travel and auspicious ceremonies such as marriage during the waxing fortnight.',
 'Yajna, auspicious ceremonies, nourishing medicines, engagement, sculpture, jewellery and deity consecration.'
];
const ENGLISH_AMAVASAI_ACTIVITY='Ancestor worship and Tarpanam (ancestral offerings).';

const ENGLISH_YOGA_ACTIVITIES=[
 'Tonsure, sowing seeds, dental care and carpentry.',
 'Building friendships, applying fragrances, wearing new jewellery, depositing money in banks, applying for government jobs and uplifting activities.',
 'Sowing seeds, wearing new clothes, health-related activities, marriage and mediation.',
 'Buying and wearing new clothes and jewellery, purchasing fragrances, deity worship, yajna and drinking fruit juices.',
 'Buying land, marriage, wearing new clothes and jewellery, taking up a position and health-related activities.',
 '',
 'Drawing, house construction, marriage, land-related work, taking up a position and auspicious ceremonies.',
 'Building gateways, festooned arches, halls, temples and houses; tying an auspicious wrist thread; using a new vehicle.',
 '',
 'Constructing stepped wells and ponds, and service-related or traditional Kshatriya activities.',
 'Sowing seeds, accumulating wealth and grain, marriage, Raksha Bandhan, digging ponds and building dams.',
 'Digging ponds and wells, wearing new clothes and jewellery, collecting gemstones, building houses and dams.',
 '',
 'Buying new vehicles, making chariots, marriage and taking up a position.',
 'Wearing new clothes and jewellery, ploughing land and undertaking unusual or noteworthy activities.',
 'Education, marriage, beginning a vrata, performing yajna, taking up a new position, business and buying or wearing gemstones.',
 'Gold donations, ritual bathing and Shraddha rites.',
 'Buying and wearing gemstones, purchasing and using new vehicles, and buying cattle for farming.',
 'Auspicious activities are indicated for the latter half of Parigha Yoga.',
 'Marriage, travel, wearing new clothes, buying and wearing gemstones, and buying gold.',
 'House-related work, marriage, royal coronation and deity consecration.',
 'Guru worship, deity consecration, puja, homa, long-lasting undertakings and travel.',
 'Learning, energetic activities, sowing seeds, buying and wearing new jewellery, accumulating wealth and grain, and auspicious house-related work.',
 'Painting, decoration, meeting dignitaries, Kanyadaanam and festival celebrations.',
 'Tonsure, Upanayanam, peace and remedial rites, nourishing auspicious activities, cultivation, education and building dams.',
 'Kanyadaanam, using a new vehicle, activities intended to please women, buying and wearing gold or diamond jewellery, and learning literature, drama and music.',
 'Shraddha rites.'
];

const ENGLISH_KARANA_ACTIVITIES=[
 'Travel, long-lasting undertakings, deity-related activities, clothing, grain and mining-related work.',
 'Auspicious ceremonies, festivals, travel, house-related activities and royal coronation.',
 'Buying and using new vehicles, auspicious ceremonies, building friendships and mantra-related rituals.',
 'Reconciliation, starting a business and digging ponds or wells.',
 'Sowing seeds, cultivation, marriage and auspicious house-related ceremonies.',
 'Buying and selling metal and mineral products.',
 'Games and recreation.',
 'Peace and remedial rites, chanting root mantras, preparing medicines and deity worship.',
 'Cattle-related activities, feeding Brahmins, deity worship and preparing grassy areas.',
 '',
 'Eating newly harvested rice, wearing new jewellery, buying land and auspicious activities.'
];

const ENGLISH_NAKSHATRA_ACTIVITIES=[
 'Marriage, housewarming, beginning education, Upanayanam, taking up a position, buying grain, vehicles, jewellery or cattle, overseas travel, making a Mangalya, Pumsavanam, Shanti Muhurtham, sowing seeds and taking medicine.',
 'Bathing for a patient, harvesting, buying cattle, setting up a stove and storing grain.',
 'Homa, cooking, lighting a kiln, lending money and mining.',
 'Seemantham, Vishnu Bali, naming a child, feasting, Upanayanam, beginning education, starting temple work, housewarming, Kumbhabhishekam, yajna, Navagraha Shanti, business, publishing books or periodicals, borrowing, repaying debts, digging wells, taking up a position and marriage.',
 'Deity consecration, Seemantham, housewarming, naming a child, ear piercing, Upanayanam, taking up a position, marriage, buying grain, vehicles or cattle, digging ponds and wells, Nishekam, Pumsavanam, taking medicine and bathing for a patient.',
 'Ear piercing, Shiva puja, beginning education, placing a child in a cradle and kiln-related work.',
 'Seemantham, housewarming, Vastu puja, taking up a position, ear piercing, beginning education, Upanayanam, ploughing, using a vehicle, marriage, Nishekam, Pumsavanam, house construction, taking medicine, travel and overseas travel.',
 'Taking up a position, holding an assembly, Seemantham, buying cattle, Vastu Shanti, marriage, housewarming, wearing jewellery, bathing for a patient and travel.',
 'Navagraha Shanti, using a vehicle, Vastu puja, digging wells, making a Mangalya and mantra-related practices.',
 'Marriage, agriculture, using a vehicle, Vastu puja, digging wells and making a Mangalya.',
 'Graha Shanti, drawing or painting, buying cattle and bathing for a patient.',
 'Garbhadhana, hair dressing, Seemantham, Annaprasanam, Upanayanam, marriage, ear piercing, beginning education, Vedic studies, wearing jewellery, deity consecration, housewarming, making a Mangalya and sea travel.',
 'Seemantham, naming a child, Upanayanam, marriage, scriptural studies, Kumbhabhishekam, digging ponds or wells, housewarming, meeting dignitaries, taking medicine and Ritu Shanti.',
 'Housewarming, ear piercing, beginning education, Upanayanam, taking up a position, digging ponds or wells, agriculture, wearing jewellery, marriage, deity consecration, taking medicine, bathing and Garbhadhana.',
 'Nishekam, housewarming, beginning education, Upanayanam, taking up a position, agriculture, Vastu puja, taking medicine, starting a publication and Navagraha recitation.',
 'Harvesting, wearing new clothes and repairing wells.',
 'Ritu Shanti, hair dressing, naming a child, ear piercing, Upanayanam, wearing jewellery, taking up a position, using a vehicle, housewarming, laying a doorway threshold, deity consecration, borrowing, harvesting, marriage and Vastu puja.',
 'Buying cattle, chanting mantras, repaying debts, Vastu Shanti, digging ponds or wells and bathing for a patient.',
 'Nishekam, naming a child, marriage, Seemantham, Upanayanam, ear ornaments, sowing seeds and repaying debts.',
 'Studying mathematics, repaying debts, bathing for a patient and buying cattle.',
 'Garbhadhana, Seemantham, naming a child, ear piercing, deity consecration, marriage, housewarming, digging ponds or wells, long-distance travel and placing a child in a cradle.',
 'Ritu Shanti, hair dressing, Vishnu Bali, naming a child, marriage, Annaprasanam, ear piercing, Kumbhabhishekam at a Vishnu temple, house construction, Homa Shanti, agriculture and repaying debts.',
 'Hair dressing, naming a child, beginning education, overseas travel, making a Mangalya, taking medicine, settling a dispute and buying grain.',
 'Garbhadhana, hair dressing, naming a child, Annaprasanam, Upanayanam, beginning education, buying a horse, deity consecration, buying land, placing a child in a cradle and travel.',
 'Chanting mantras, peace rites, installing a water-lifting device and kiln-related work.',
 'Ritu Shanti, hair dressing, Seemantham, naming a child, beginning temple or tower construction, digging ponds or wells, ear piercing, beginning education, marriage, settling disputes, travel and taking medicine.',
 'Ritu Shanti, hair dressing, naming a child, ear piercing, Annaprasanam, Upanayanam, marriage, wearing jewellery, sowing seeds, travel, Kumbhabhishekam, house construction, taking medicine and digging ponds.'
];

const FORBIDDEN_TA=/(வதம்|யுத்தம்|போர்|பகை|ஆயுத|சிறை|அழித்தல்|விஷ(?!்ணு)|மாரணம்|சண்டை|குரூர|பந்தனம்|சத்ரு|மித்ரபேதம்|மல்யுத்தம்|கொலை|விரட்டுதல்|அவமானம்)/i;
const NEGATIVE_TA=/(கூடாது|தீமை|பின்னமாகும்|தவிர மற்ற|நீங்கலாக)/i;
const FORBIDDEN_EN=/\b(war|fighting|fight|weapon\w*|poison\w*|enemy|enemies|imprison\w*|destroy\w*|kill\w*|violent|violence|sorcery|harmful|duel|battle|combat)\b/i;
const NEGATIVE_EN=/\b(avoid|not suitable|should not|must not|inauspicious|not allowed)\b/i;
const HAS_TAMIL=/[\u0B80-\u0BFF]/;
function cleanActivity(value,tamil){
 const forbidden=tamil?FORBIDDEN_TA:FORBIDDEN_EN,negative=tamil?NEGATIVE_TA:NEGATIVE_EN;
 return String(value||'').split(/[;,.।]/).map(x=>x.trim()).filter(x=>x&&!forbidden.test(x)&&!negative.test(x)).join(' · ');
}
function rangeOf(factor){return [factor?.start,factor?.end].filter(Boolean).join(' – ');}
function localizedName(factor,number,names,kind,tamil){
 const name=String(factor?.name||'').trim();
 if(tamil)return name||'—';
 if(name&&!HAS_TAMIL.test(name))return name;
 const n=Number(number);
 if(kind==='tithi'){
  if(n===30)return 'Amavasya';
  if(!Number.isInteger(n)||n<1||n>29)return '—';
  const base=ENGLISH_TITHI_NAMES[(n-1)%15];
  const half=String(factor?.half||'').toLowerCase();
  return n>15||half.includes('krishna')||half.includes('கிருஷ்ண')?'Krishna Paksha '+base:half.includes('shukla')||half.includes('சுக்ல')?'Shukla Paksha '+base:base;
 }
 if(!Number.isInteger(n)||n<1||n>names.length)return '—';
 return names[n-1];
}
function card(label,name,activity,range){
 return '<article class="cal-panchang-activity-item"><div class="cal-panchang-activity-head"><strong>'+label+'</strong><span>'+name+'</span></div><p>'+activity+'</p>'+(range?'<small>'+range+'</small>':'')+'</article>';
}

export function renderPanchangActivities({date,time,p,tamil=true}={}){
 if(!p||!date)return '';
 const selectedClock=String(time||'').match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i),sunriseClock=String(p.sunrise||'').match(/^(\d{1,2}):(\d{2})/);
 const selectedHour=selectedClock?Number(selectedClock[1])%12+(String(selectedClock[3]||'').toUpperCase()==='PM'?12:0):null;
 let varaDate=date;
 if(selectedClock&&sunriseClock&&(selectedHour*60+Number(selectedClock[2]))<(Number(sunriseClock[1])*60+Number(sunriseClock[2]))){
  const prev=new Date(date+'T12:00:00Z');prev.setUTCDate(prev.getUTCDate()-1);varaDate=prev.toISOString().slice(0,10);
 }
 const weekday=new Date(varaDate+'T12:00:00Z').getUTCDay(),day=WEEKDAYS[weekday];
 const tn=Number(p.tithi?.number),tr=tn===30?AMAVASAI_KARYANGAL:TITHI_KARYANGAL[((tn-1)%15+15)%15];
 const tithiActivity=tn===30?(tamil?'முன்னோர் வழிபாடு, தர்ப்பணம்':ENGLISH_AMAVASAI_ACTIVITY):(tamil?tr?.text:ENGLISH_TITHI_ACTIVITIES[((tn-1)%15+15)%15]);
 const weekdayText=weekday===1&&tn>15&&tn<30?'':(tamil?day.taWork:day.enWork);
 const nn=Number(p.nakshatra?.number),yn=Number(p.yoga?.number),kn=Number(p.karana?.number);
 const nakText=tamil?NAKSHATRA_KARYANGAL[nn]:ENGLISH_NAKSHATRA_ACTIVITIES[nn-1];
 const yogaRule=YOGA_KARYANGAL[yn-1],karanaRule=KARANA_KARYANGAL[karanaKeyFromNumber(kn)];
 const yogaText=tamil?yogaRule?.text:ENGLISH_YOGA_ACTIVITIES[yn-1];
 const karanaText=tamil?karanaRule?.text:ENGLISH_KARANA_ACTIVITIES[karanaKeyFromNumber(kn)];
 const parts=String(date).split('-'),dateLabel=parts.length===3?parts[2]+'/'+parts[1]+'/'+parts[0]:date;
 const items=[
  card(tamil?'வாரம்':'Weekday',tamil?day.ta:day.en,weekdayText,''),
  card(tamil?'திதி':'Tithi',localizedName(p.tithi,tn,ENGLISH_TITHI_NAMES,'tithi',tamil),cleanActivity(tithiActivity,tamil),rangeOf(p.tithi)),
  card(tamil?'நட்சத்திரம்':'Nakshatra',localizedName(p.nakshatra,nn,ENGLISH_NAKSHATRA_NAMES,'nakshatra',tamil),cleanActivity(nakText,tamil),rangeOf(p.nakshatra)),
  card(tamil?'யோகம்':'Yoga',localizedName(p.yoga,yn,ENGLISH_YOGA_NAMES,'yoga',tamil),cleanActivity(yogaText,tamil),rangeOf(p.yoga)),
  card(tamil?'கரணம்':'Karana',localizedName(p.karana,kn,ENGLISH_KARANA_NAMES,'karana',tamil),cleanActivity(karanaText,tamil),rangeOf(p.karana))
 ].join('');
 return '<section class="cal-panchang-activities" aria-live="polite"><h3>'+(tamil?'இன்றைய பஞ்சாங்க விஷயங்கள்':'Today’s Panchang Activities')+'</h3><div class="cal-panchang-activities-date">'+dateLabel+(time?' · '+time:'')+'</div><div class="cal-panchang-activities-grid">'+items+'</div></section>';
}
