// Calendar-specific copy of the shared Daily Panchang / Transit renderer.
// Kept byte-for-byte equivalent to horoscope.js renderTransitPanchang; only its
// required formatter helper is local so SMV CALENDAR does not download the full
// 299 KB Horoscope application script.
const formatAyanamsa=v=>{if(v==null||String(v).trim()==='')return '—';const n=Number(v);return Number.isFinite(n)?n.toFixed(6):String(v)};

export function renderTransitPanchang(t,p,lang,rootId,horaOverride=null){
    const box=document.getElementById(rootId); if(!box)return;
    const ta=lang==='ta';
    const rmap={மேஷம்:'Aries',ரிஷபம்:'Taurus',மிதுனம்:'Gemini',கடகம்:'Cancer',சிம்மம்:'Leo',கன்னி:'Virgo',துலாம்:'Libra',விருச்சிகம்:'Scorpio',தனுசு:'Sagittarius',மகரம்:'Capricorn',கும்பம்:'Aquarius',மீனம்:'Pisces'};
    const pmap={சூரியன்:'Sun',சந்திரன்:'Moon',செவ்வாய்:'Mars',புதன்:'Mercury',குரு:'Jupiter',சுக்கிரன்:'Venus',சனி:'Saturn',ராகு:'Rahu',கேது:'Ketu',Maandi:'Maandi',மாந்தி:'Maandi'};
    const nmap={அஸ்வினி:'Ashwini',அசுவினி:'Ashwini',பரணி:'Bharani',கார்த்திகை:'Krittika',கிருத்திகை:'Krittika',ரோகிணி:'Rohini',மிருகசீரிஷம்:'Mrigashira',மிருகசீரிடம்:'Mrigashira',மிருகசீரிடம்‌:'Mrigashira',திருவாதிரை:'Ardra',ஆதிரை:'Ardra',புனர்பூசம்:'Punarvasu',புனர்வசு:'Punarvasu',பூசம்:'Pushya',புஷ்யம்:'Pushya',ஆயில்யம்:'Ashlesha',ஆசிலேஷா:'Ashlesha',மகம்:'Magha',மகா:'Magha',பூரம்:'Purva Phalguni',பூர்வபல்குனி:'Purva Phalguni',உத்திரம்:'Uttara Phalguni',உத்தரபல்குனி:'Uttara Phalguni',ஹஸ்தம்:'Hasta',அஸ்தம்:'Hasta',சித்திரை:'Chitra',சித்ரா:'Chitra',சுவாதி:'Swati',ஸ்வாதி:'Swati',விசாகம்:'Vishakha',விசாகா:'Vishakha',அனுஷம்:'Anuradha',அனுராதா:'Anuradha',கேட்டை:'Jyeshtha',ஜ்யேஷ்டா:'Jyeshtha',மூலம்:'Mula',மூலா:'Mula',பூராடம்:'Purva Ashadha',பூர்வாஷாடா:'Purva Ashadha',உத்திராடம்:'Uttara Ashadha',உத்தராஷாடா:'Uttara Ashadha',திருவோணம்:'Shravana',ஸ்ரவணம்:'Shravana',அவிட்டம்:'Dhanishtha',தனிஷ்டா:'Dhanishtha',சதயம்:'Shatabhisha',சதபிஷா:'Shatabhisha',பூரட்டாதி:'Purva Bhadrapada',பூர்வபாத்ரபதா:'Purva Bhadrapada',உத்திரட்டாதி:'Uttara Bhadrapada',உத்தரபாத்ரபதா:'Uttara Bhadrapada',ரேவதி:'Revati'};
    // English-only normalization for the Transit table. Backend Tamil spellings/variants
    // are canonicalized here without changing any horoscope calculation.
    const transitKey=v=>String(v??'').normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g,'').trim();
    const transitPlanetEn=v=>{const q=transitKey(v);return pmap[q]||({Surya:'Sun',Chandra:'Moon',Kuja:'Mars',Budha:'Mercury',Guru:'Jupiter',Shukra:'Venus',Sukra:'Venus',Shani:'Saturn',Maandi:'Maandi'}[q])||q||'—';};
    const transitRasiEn=v=>{const q=transitKey(v);return rmap[q]||({Mesha:'Aries',Vrishabha:'Taurus',Rishabha:'Taurus',Mithuna:'Gemini',Karka:'Cancer',Kataka:'Cancer',Simha:'Leo',Kanya:'Virgo',Tula:'Libra',Vrischika:'Scorpio',Dhanu:'Sagittarius',Dhanus:'Sagittarius',Makara:'Capricorn',Kumbha:'Aquarius',Meena:'Pisces'}[q])||q||'—';};
    const transitNakEn=v=>{const q=transitKey(v);return nmap[q]||q||'—';};
    const varamap={ஞாயிறு:'Sunday',திங்கள்:'Monday',செவ்வாய்:'Tuesday',புதன்:'Wednesday',வியாழன்:'Thursday',வெள்ளி:'Friday',சனி:'Saturday'};
    const yogamap={விஷ்கம்பம்:'Vishkambha',ப்ரீதி:'Priti',ஆயுஷ்மான்:'Ayushman',சௌபாக்யம்:'Saubhagya',சோபனம்:'Shobhana',அதிகண்டம்:'Atiganda',சுகர்மம்:'Sukarma',திருதி:'Dhruti',சூலம்:'Shula',கண்டம்:'Ganda',விருத்தி:'Vriddhi',துருவம்:'Dhruva',வியாகாதம்:'Vyaghata',ஹர்ஷணம்:'Harshana',வஜ்ரம்:'Vajra',சித்தி:'Siddhi',வ்யதீபாதம்:'Vyatipata',வரீயான்:'Variyan',பரிகம்:'Parigha',சிவம்:'Shiva',சித்தம்:'Siddha',சாத்யம்:'Sadhya',சுபம்:'Shubha',சுப்பிரம்:'Shukra',பிராம்யம்:'Brahmya',ஐந்திரம்:'Aindra',வைதிருதி:'Vaidhriti'};
    const karanamap={கிம்ஸ்துக்னம்:'Kimstughna',பவம்:'Bava',பாலவம்:'Balava',கௌலவம்:'Kaulava',தைதுலை:'Taitula',கரசை:'Karasai',வணிசை:'Vanisai',பத்திரை:'Bhadra',சகுனி:'Shakuni',சதுஷ்பாதம்:'Chatushpada',நாகவம்:'Naga'};
    const esc2=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const splitDateTime=v=>{const raw=String(v??'—').trim();const m=raw.match(/^(\d{3,4})-(\d{2})-(\d{2})[ T](\d{2}):([0-5]\d)(?::([0-5]\d))?/);if(m)return {date:String(Number(m[3])).padStart(2,'0')+'/'+m[2]+'/'+m[1],time:m[4]+':'+m[5]+':'+(m[6]||'00')};const legacy=raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{3,4})[, T]+(\d{1,2}):([0-5]\d)(?::([0-5]\d))?/);return legacy?{date:String(Number(legacy[1])).padStart(2,'0')+'/'+String(Number(legacy[2])).padStart(2,'0')+'/'+legacy[3],time:legacy[4]+':'+legacy[5]+':'+(legacy[6]||'00')}:{date:raw,time:''};};
    const calendarPresentation = rootId === 'calDaily';
    const eventDateClass=calendarPresentation?'event-date smv-calendar-neutral-date-time':'event-date';
    const eventTimeClass=calendarPresentation?'event-time smv-calendar-neutral-date-time':'event-time';
    const eventDateStyle=calendarPresentation?'':' style="color:#00BFFF!important;-webkit-text-fill-color:#00BFFF!important"';
    const eventTimeStyle=calendarPresentation?'':' style="color:#FF1493!important;-webkit-text-fill-color:#FF1493!important"';
    const eventConnectorClass=calendarPresentation?'event-to smv-calendar-normal-connector':'event-to';
    const compactCalendarDate=v=>{const m=String(v??'—').match(/^(\d{1,2})\/(\d{1,2})\/(\d{3,4})$/);return m?String(Number(m[1])).padStart(2,'0')+'/'+String(Number(m[2])).padStart(2,'0'):String(v??'—');};
    const compactCalendarTime=value=>{const match=String(value??'').match(/^(\d{2}:\d{2})(?::\d{2})?$/);return match?match[1]:String(value??'—');};
    const compactCalendarBoundary=(point,rangeEnd=false)=>'<span class="smv-calendar-event-boundary">'+(rangeEnd?'<strong class="smv-calendar-range-separator">-</strong>':'')+'<span class="smv-calendar-event-time">'+esc2(compactCalendarTime(point.time))+'</span><span class="smv-calendar-event-date">('+esc2(compactCalendarDate(point.date))+')</span></span>';
    const eventRangeHtml=o=>{const a=splitDateTime(o?.start),b=splitDateTime(o?.end);if(calendarPresentation)return '<small class="panchang-event-range smv-calendar-event-range">'+compactCalendarBoundary(a)+compactCalendarBoundary(b,true)+'</small>';return '<small class="panchang-event-range"><span class="'+eventDateClass+'"'+eventDateStyle+'>'+esc2(a.date)+'</span> <span class="'+eventTimeClass+'"'+eventTimeStyle+'>'+esc2(a.time)+'</span> <strong class="'+eventConnectorClass+'">to</strong> <span class="'+eventDateClass+'"'+eventDateStyle+'>'+esc2(b.date)+'</span> <span class="'+eventTimeClass+'"'+eventTimeStyle+'>'+esc2(b.time)+'</span></small>';};
    const yogaTaByEn=Object.fromEntries(Object.entries(yogamap).map(([taName,enName])=>[enName,taName])); const karanaTaByEn=Object.fromEntries(Object.entries(karanamap).map(([taName,enName])=>[enName,taName])); const fmt=v=>{if(v&&typeof v==='object')v=v.name??v.label??v.value??v.rasi??v.planet??v.nakshatra??'';if(ta)return yogaTaByEn[v]||karanaTaByEn[v]||String(v??'');return pmap[v]||rmap[v]||nmap[v]||varamap[v]||yogamap[v]||karanamap[v]||String(v??'')}; const horaNames=ta?{Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி'}:{Sun:'Sun',Moon:'Moon',Mars:'Mars',Mercury:'Mercury',Jupiter:'Jupiter',Venus:'Venus',Saturn:'Saturn'};
    const horaClass={Sun:'hora-sun',Moon:'hora-moon',Mars:'hora-mars',Mercury:'hora-mercury',Jupiter:'hora-jupiter',Venus:'hora-venus',Saturn:'hora-saturn'};
    const currentClock=String(t?.requested?.time||p?.requested?.time||'');
    const clockMinutes=v=>{const m=String(v||'').match(/(\d{1,2}):(\d{2})/);return m?(Number(m[1])*60+Number(m[2])):null;};
    // Current Hora must follow the visitor/device clock, not the horoscope/birth requested time.
    const deviceNow=new Date();
    const nowMinutes=(deviceNow.getHours()*60)+deviceNow.getMinutes();
    const isCurrentHora=h=>{const parts=String(h?.range||'').split('-').map(x=>clockMinutes(x.trim()));if(parts.length!==2||parts.some(x=>x==null)||nowMinutes==null)return false;let [a,b]=parts,n=nowMinutes;if(b<=a)b+=1440;if(n<a)n+=1440;return n>=a&&n<b;};
    // Hora indication: waxing Moon/Mercury/Jupiter/Venus = green; waning Moon/Sun/Mars/Saturn = red.
    // The weekday's own Hora is shown brighter. Only the TIME result is coloured.
    const horaP=horaOverride&&Array.isArray(horaOverride.hora)&&horaOverride.hora.length?horaOverride:p;
    const phaseText=String(horaP?.tithi?.half||horaP?.tithi?.paksha||horaP?.tithi?.group||'').toLowerCase();
    const waxingMoon=/shukla|waxing|வளர்பிறை|சுக்ல/.test(phaseText);
    const waningMoon=/krishna|waning|தேய்பிறை|கிருஷ்ண/.test(phaseText);
    const varaEn=varamap[horaP?.vara]||String(horaP?.vara||'');
    const weekdayLord={Sunday:'Sun',Monday:'Moon',Tuesday:'Mars',Wednesday:'Mercury',Thursday:'Jupiter',Friday:'Venus',Saturday:'Saturn'}[varaEn]||'';
    const horaNature=planet=>planet==='Moon'?(waxingMoon?'green':(waningMoon?'red':'')):(['Mercury','Jupiter','Venus'].includes(planet)?'green':(['Sun','Mars','Saturn'].includes(planet)?'red':''));
    const horaTimeClass=h=>{const nature=horaNature(h?.planetEn);if(!nature)return '';const own=h?.planetEn===weekdayLord;const current=isCurrentHora(h);if(own)return nature==='green'?' smv-hora-bright-green':' smv-hora-bright-red';if(current)return nature==='green'?' smv-hora-current-green':' smv-hora-current-red';return '';};
    const horaBlock=(items,title)=>`<div class="hora-vertical-block"><div class="hora-band">${title}</div><div class="hora-table-wrap"><table class="data-table hora-table hora-vertical"><thead><tr><th>${ta?'எண்':'No.'}</th><th>${ta?'கிரகம்':'Planet'}</th><th>${ta?'நேரம்':'Time'}</th></tr></thead><tbody>${items.map(h=>`<tr><td>${esc2(h.number)}</td><td class="${horaClass[h.planetEn]||''}"><b>${esc2(horaNames[h.planetEn]||h.planetEn||'—')}</b></td><td class="hora-time${horaTimeClass(h)}">${esc2(h.range||'—')}</td></tr>`).join('')}</tbody></table></div></div>`;
    const horaHtml=Array.isArray(horaP?.hora)&&horaP.hora.length?`${horaBlock(horaP.hora.slice(0,12),ta?'பகல் ஹோரா (1 - 12)':'Day Hora (1 - 12)')}${horaBlock(horaP.hora.slice(12,24),ta?'இரவு ஹோரா (13 - 24)':'Night Hora (13 - 24)')}`:'—';
    const planets=[...(Array.isArray(t?.planets)?t.planets:[])];if(t?.maandi&&Number.isFinite(Number(t.maandi.longitude)))planets.push({...t.maandi,name:'Maandi'});
    const dailyTamilDate=(()=>{const v=String(p?.requested?.date||t?.requested?.date||'');const m=v.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return '—';const y=+m[1],mi=+m[2]-1,d=+m[3];const en=['January','February','March','April','May','June','July','August','September','October','November','December'];const taM=['ஜனவரி','பிப்ரவரி','மார்ச்','ஏப்ரல்','மே','ஜூன்','ஜூலை','ஆகஸ்ட்','செப்டம்பர்','அக்டோபர்','நவம்பர்','டிசம்பர்'];const ts=p?.tamilSolar;if(ts?.monthTa&&Number.isFinite(Number(ts.day)))return ta?`${ts.monthTa} - ${ts.day}, ${taM[mi]} ${d}, ${y}`:`${ts.monthEn}-${ts.day}, ${en[mi]} ${d}, ${y}`;return '—';})();
    const calendarNeutralTimeClass=rootId==='calDaily'?' smv-calendar-neutral-time':'';
    const calendarBrightRedTimeClass=rootId==='calDaily'?' smv-calendar-bright-red-time':'';
    const calendarQuality=(kind,number)=>{
      const n=Number(number);if(!Number.isInteger(n))return '';
      const tag=(tone,en,taText)=>' <small class="smv-calendar-quality-tag '+tone+'">'+(ta?taText:en)+'</small>';
      const auspicious=isGood=>tag(isGood?'is-auspicious':'is-inauspicious',isGood?'Auspicious':'Inauspicious',isGood?'சுபம்':'அசுபம்');
      if(kind==='yoga')return auspicious([2,3,4,5,7,11,14,15,16,18,20,21,22,23,24,25,26].includes(n));
      if(kind==='karana'){const ordinal=n===1||n>=57?1:((n-2)%7)+2;return auspicious([2,3,4,5,6].includes(ordinal));}
      if(kind==='tithi'){
        const base=n>15?n-15:n;
        const isAuspicious=n===15||n!==30&&([2,3,5,7,10,11,13].includes(base)||[6,12].includes(base));
        return auspicious(isAuspicious);
      }
      if(kind==='nakshatra'){
        if([4,5,7,8,12,13,15,17,21,22,27].includes(n))return tag('is-uttama','Excellent','உத்தமம்');
        if([1,14,19,23,24,26].includes(n))return tag('is-madhyama','Moderate','மத்திமம்');
        return tag('is-adhama','Poor','அதமம்');
      }
      return '';
    };
    const dailyRows=[
      [ta?'தேதி':'Date',dailyTamilDate],
      [ta?'சூரிய ராசி':'Sun Sign',fmt(p?.solarSign)], [ta?'சந்திர ராசி':'Moon Sign',fmt(p?.moonSign)], [ta?'வாரம்':'Vara',fmt(p?.vara||'—')],
      [ta?'திதி':'Tithi',`${fmt(p?.tithi?.name||p?.tithi?.group||'')}${calendarPresentation?calendarQuality('tithi',p?.tithi?.number):' · '+fmt(p?.tithi?.half||'')}${calendarPresentation?' · '+fmt(p?.tithi?.half||''):''}${eventRangeHtml(p?.tithi)}`],
      [ta?'நட்சத்திரம்':'Nakshatra',`${fmt(p?.nakshatra?.name)}${calendarPresentation?calendarQuality('nakshatra',p?.nakshatra?.number):''} · ${esc2(p?.nakshatra?.pada||'')}${eventRangeHtml(p?.nakshatra)}`],
      [ta?'யோகம்':'Yoga',`${fmt(p?.yoga?.name||'—')}${calendarPresentation?calendarQuality('yoga',p?.yoga?.number):''}${eventRangeHtml(p?.yoga)}`], [ta?'கரணம்':'Karana',`${fmt(p?.karana?.name||'—')}${calendarPresentation?calendarQuality('karana',p?.karana?.number):''}${eventRangeHtml(p?.karana)}`],
      ...(p?.moonrise!==undefined||p?.moonset!==undefined?[
        [ta?'சந்திர உதயம்':'Moonrise',`<span class="panchang-time-result${calendarNeutralTimeClass}">${esc2(p?.moonrise||'—')}</span>`],
        [ta?'சந்திர அஸ்தமனம்':'Moonset',`<span class="panchang-time-result${calendarNeutralTimeClass}">${esc2(p?.moonset||'—')}</span>`]
      ]:[]),
      [ta?'சூரிய உதயம்':'Sunrise',`<span class="panchang-time-result${calendarNeutralTimeClass}">${esc2(p?.sunrise||'—')}</span>`], [ta?'சூரிய அஸ்தமனம்':'Sunset',`<span class="panchang-time-result${calendarNeutralTimeClass}">${esc2(p?.sunset||'—')}</span>`],
      [ta?'அயனாம்சம்':'Ayanamsa',esc2(formatAyanamsa(p?.ayanamsa))], [ta?'ராகு காலம்':'Rahu Kalam',`<span class="panchang-time-result${calendarBrightRedTimeClass}">${esc2(p?.rahuKalam||'—')}</span>`],
      [ta?'எமகண்டம்':'Yamagandam',`<span class="panchang-time-result${calendarBrightRedTimeClass}">${esc2(p?.yamagandam||'—')}</span>`], [ta?'குளிகை':'Gulikai',`<span class="panchang-time-result${calendarNeutralTimeClass}">${esc2(p?.gulikai||'—')}</span>`],
      [ta?'நல்ல நேரம்':'Nalla Neram',`<span class="nalla-neram-time">${Array.isArray(p?.nallaNeram)?p.nallaNeram.map(esc2).join(' · '):esc2(p?.nallaNeram||'—')}</span>`]
    ];
    const dailyTable=`<div class="adv-table-wrap"><table class="data-table panchang-data-table"><thead><tr><th>${ta?'விவரம்':'Details'}</th><th>${ta?'முடிவு':'Result'}</th></tr></thead><tbody>${dailyRows.map((r,i)=>`<tr${rootId==='calDaily'&&i<=11?' class="smv-calendar-primary-result-row"':''}><td><b>${r[0]}</b></td><td>${r[1]}</td></tr>`).join('')}</tbody></table></div>`;
    const calendarPanchangSlot=calendarPresentation?document.getElementById('calPanchangSource'):null;
    if(calendarPanchangSlot)calendarPanchangSlot.innerHTML=dailyTable;
    let h='';
    if(calendarPresentation)h+='<div class="hora-card" data-smv-screen-only="daily-hora"><h3 class="cal-centered-heading">🕐 '+(ta?'தினசரி ஹோரா':'Daily Hora')+'</h3><div class="hora-section">'+horaHtml+'</div></div>';
    const signIndex=v=>{const en=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];const taR=['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];let i=en.indexOf(String(v));return i>=0?i:taR.indexOf(String(v));};
    const short={Sun:'Su',Moon:'Mo',Mars:'Ma',Mercury:'Me',Jupiter:'Ju',Venus:'Ve',Saturn:'Sa',Rahu:'Ra',Ketu:'Ke',Maandi:'Md','மாந்தி':'மா','சூரியன்':'சூ','சந்திரன்':'சந்','செவ்வாய்':'செ','புதன்':'பு','குரு':'கு','சுக்கிரன்':'சு','சனி':'ச','ராகு':'ரா','கேது':'கே'};
    const bySign=Array.from({length:12},()=>[]); planets.forEach(x=>{const i=signIndex(x.rasi);if(i>=0)bySign[i].push(x);});
    const planetRank={Sun:0,Moon:1,Mars:2,Mercury:3,Jupiter:4,Venus:5,Saturn:6,Rahu:7,Ketu:8,Maandi:9};
    bySign.forEach(list=>list.sort((a,b)=>(planetRank[transitPlanetEn(a.name)]??99)-(planetRank[transitPlanetEn(b.name)]??99)));
    const maxPlanetsPerSign=Math.max(0,...bySign.map(list=>list.length));
    const transitChartDensity=maxPlanetsPerSign>=4?' transit-chart-dense transit-chart-dense-4plus':maxPlanetsPerSign>=3?' transit-chart-dense':'';
    const lagnaIndex=signIndex(t?.lagna?.rasi); const order=[11,0,1,2,10,null,null,3,9,null,null,4,8,7,6,5];
    let transitChart=''; order.forEach((si,pos)=>{if(si===null){if(pos===5)transitChart+=`<div class="south-chart-center">${ta?'கோச்சாரம்':'Transit'}</div>`;return;}const isLagna=si===lagnaIndex;const houseNo=lagnaIndex>=0?((si-lagnaIndex+12)%12)+1:null;const ps=bySign[si].map(x=>{const enName=transitPlanetEn(x.name);const nm=ta?(enName==='Maandi'?'மா':(short[x.name]||short[fmt(x.name)]||esc2(fmt(x.name)))):(short[enName]||esc2(enName));const isCombust=Boolean(x?.combustion??x?.strength?.combustion);const c=isCombust?`<span class="rasi-status-marker status-c">(${calendarPresentation&&ta?'அ':'C'})</span>`:'';const isNode=['Rahu','Ketu'].includes(enName);const isRetrograde=Boolean(x.retrograde||isNode);const r=isRetrograde?`<span class="rasi-status-marker status-r">(${calendarPresentation&&ta?'வ':'R'})</span>`:'';const lon=Number(x.longitude??x.lon??x.degreeLongitude);let deg='';if(Number.isFinite(lon)){const d=((lon%30)+30)%30,dd=Math.floor(d);deg=`<span class="rasi-degree transit-degree">${dd}°</span>`;}else if(x.degree!=null&&String(x.degree).trim()){deg=`<span class="rasi-degree transit-degree">${esc2(x.degree)}</span>`;}return `<div class="planet-line"><span class="planet-glyph"><span class="planet-short">${nm}</span>${c?'<span class="planet-status-slot">'+c+'</span>':''}${r?'<span class="planet-status-slot">'+r+'</span>':''}${deg}</span></div>`;}).join('');const transitPlanetCount=bySign[si].length;const compactPlanetCell=transitPlanetCount>=3;transitChart+=`<div class="south-rasi-cell${compactPlanetCell?' south-rasi-cell-compact smv-chart-cell-compact':''}" data-transit-planet-count="${transitPlanetCount}" data-chart-planet-count="${transitPlanetCount}"><div class="dynamic-rasi-number">${isLagna?'':(houseNo??'')}</div><div class="transit-cell-planets${compactPlanetCell?' transit-cell-planets-compact':''}">${isLagna?'<div class="planet-line transit-lagna-line"><span class="planet-glyph"><span class="planet-short" data-transit-lagna="true">'+(document.documentElement.lang==='ta'?'ல':'As')+'</span></span></div>':''}${ps}</div></div>`;});
    const dms=v=>{const n=Number(v);if(!Number.isFinite(n))return esc2(v??'—');let d=((n%30)+30)%30,dd=Math.floor(d),mf=(d-dd)*60,mm=Math.floor(mf),ss=Math.round((mf-mm)*60);if(ss>=60){ss=0;mm+=1}if(mm>=60){mm=0;dd=(dd+1)%30}return `${String(dd).padStart(2,'0')}° ${String(mm).padStart(2,'0')}′ ${String(ss).padStart(2,'0')}″`;};
    const transitRows=[];
    if(t?.lagna){const ll=Number(t.lagna.longitude??t.lagna.lon??t.lagna.degreeLongitude??t.lagna.degree);transitRows.push({rank:-1,name:ta?'லக்னம்':'Ascendant',rasi:transitRasiEn(t.lagna.rasi),degree:dms(ll),nak:transitNakEn(t.lagna.nakshatra?.name||t.lagna.nakshatra),pada:t.lagna.nakshatra?.pada||t.lagna.pada||'—'});}
    planets.forEach(x=>{const enName=transitPlanetEn(x.name);const isNode=['Rahu','Ketu'].includes(enName);const isRetrograde=Boolean(x.retrograde||isNode);const isCombust=Boolean(x?.combustion??x?.strength?.combustion);const lon=Number(x.longitude??x.lon??x.degreeLongitude??x.degree);const enRasi=transitRasiEn(x.rasi);const rawNak=x.nakshatra?.name||x.nakshatra||'—';const enNak=transitNakEn(rawNak);const fullPlanetTamil={Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது',Maandi:'மாந்தி'};const planetLabel=ta?(fullPlanetTamil[enName]||String(x.name||enName)):enName;const combustionMarker=calendarPresentation&&isCombust?(ta?'(அ)':'(C)'):'';const retroMarker=isRetrograde?(calendarPresentation&&ta?'(வ)':'(R)'):'';const name=calendarPresentation?planetLabel+combustionMarker+retroMarker:planetLabel+retroMarker;transitRows.push({rank:planetRank[enName]??99,name,rasi:enRasi,degree:dms(lon),nak:enNak,pada:x.nakshatra?.pada||x.pada||'—',status:isRetrograde?'Retrograde':'Direct'});});
    transitRows.sort((a,b)=>a.rank-b.rank);
    const transitHeaderCells=calendarPresentation?`<th>${ta?'கிரகங்கள்':'Planets'}</th><th>${ta?'ராசி':'Rasi'}</th><th>${ta?'பாகை':'Degree'}</th><th>${ta?'நட்சத்திரம்':'Nakshatra'}</th><th>${ta?'பாதம்':'Pada'}</th>`:'<th>Planet</th><th>Rasi</th><th>Degree</th><th>Nakshatra</th><th>Pada</th><th>Status</th>';
    const transitBodyRows=transitRows.map(r=>`<tr><td><b>${esc2(r.name)}</b></td><td>${esc2(r.rasi)}</td><td class="transit-table-degree${rootId==='calDaily'?' smv-calendar-degree-normal':''}">${r.degree}</td><td>${esc2(r.nak)}</td><td>${esc2(r.pada)}</td>${calendarPresentation?'':`<td>${esc2(r.status||'—')}</td>`}</tr>`).join('');
    const transitTable=`<section class="transit-table-card"><h3 class="cal-centered-heading">🪐 ${ta?'கோச்சார கிரக நிலைகள்':'Transit Planetary Positions'}</h3><div class="adv-scroll"><table class="data-table transit-position-table"><thead><tr>${transitHeaderCells}</tr></thead><tbody>${transitBodyRows}</tbody></table></div></section>`;
    h+=`<div class="${calendarPresentation?'transit-card':'card transit-card'}"><h3 class="cal-centered-heading">🪐 ${ta?'கோச்சாரக் கட்டம்':'Transit Chart'}</h3><div class="south-indian-chart transit-chart${transitChartDensity}">${transitChart}</div><p class="small">${calendarPresentation&&ta?'கோச்சார தேதி/நேரம்:':ta?'Transit தேதி/நேரம்:':'Transit date/time:'} ${esc2(t?.requested?.date||'')} ${esc2(t?.requested?.time||'')}</p>${transitTable}</div></div>`;
    // IMPORTANT: replace the slot instead of appending. The Daily Panchang
    // response can arrive before Transit; appending both versions created
    // duplicate Daily Panchang / Planetary Transit cards on mobile.
    box.innerHTML=h;
    // Calendar Daily Panchang is integrated from its hidden source slot; Daily Hora
    // is rendered only for Calendar. Keep Transit before Vimsottari Dasa in both reports.
    const reportHost=box.closest('.horoscope-result')||box.parentElement;
    const transitTarget=reportHost?.querySelector?.('.transit-before-vimsottari');
    const transitCard=box.querySelector('.transit-card');
    if(transitTarget&&transitCard) transitTarget.replaceChildren(transitCard);
  }
