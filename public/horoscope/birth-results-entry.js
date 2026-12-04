(()=> {
  'use strict';
  if(new URLSearchParams(location.search).get('view')!=='birth-results')return;
  const decode=()=>{
    const raw=location.hash.slice(1).split('&').find(part=>part.startsWith('birth='));
    if(!raw){let saved='';try{saved=sessionStorage.getItem('smvBirthDashboardPayload')||'';}catch(_){}if(saved)return JSON.parse(saved);throw new Error('Birth details were not passed to the results screen.');}
    const encoded=raw.slice(6).replace(/-/g,'+').replace(/_/g,'/');
    const binary=atob(encoded.padEnd(Math.ceil(encoded.length/4)*4,'='));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary,ch=>ch.charCodeAt(0))));
  };
  const $=id=>document.getElementById(id);
  const showError=message=>{const status=$('smvBirthDashboardStatus');if(status){status.textContent=message;status.dataset.error='1';}};
  let payload;
  try{payload=decode();try{sessionStorage.setItem('smvBirthDashboardPayload',JSON.stringify(payload));}catch(_){}try{history.replaceState(null,'',location.pathname+location.search);}catch(_){}}catch(error){document.addEventListener('DOMContentLoaded',()=>showError(error.message),{once:true});return;}
  const style=document.createElement('style');
  style.textContent='body.smv-birth-results-mode main>section:not(#smvHoroscopeControls):not(#smvBirthDashboardResults){display:none!important}'+
    'body.smv-birth-results-mode #smvHoroscopeAuth,body.smv-birth-results-mode #smvHoroscopeInstallArea{display:none!important}'+
    'body.smv-birth-results-mode #smvBirthDashboardResults{display:block!important}'+
    'body.smv-birth-results-mode #english-horoscope,body.smv-birth-results-mode #tamil-horoscope{display:none!important}'+
    '#smvBirthDashboardResults{max-width:1100px;margin:16px auto;padding:14px}'+
    '#smvBirthDashboardResults .smv-birth-result-section{margin:0 0 14px;padding:14px;border:1px solid var(--line,#d8c9b2);border-radius:12px;background:var(--card,#fff)}'+
    '#smvBirthDashboardResults .smv-birth-result-section>h2{margin:0 0 12px;text-align:center;font-size:1.05rem}'+
    '#smvBirthDashboardResults .smv-birth-result-section h3{margin-top:8px}'+
    '#smvBirthDashboardOutput{min-width:0}'+
    '#smvBirthDashboardOutput .hora-section,#smvBirthDashboardOutput .birth-pancha-pakshi-summary{display:none!important}';
  document.head.append(style);document.body.classList.add('smv-birth-results-mode');
  document.documentElement.lang=payload.language==='ta'?'ta':'en';
  window.__smvBirthDashboardMode=true;
  const dashboard=$('smvBirthDashboardResults'),host=$('smvBirthDashboardOutput'),result=$('englishHoroscopeResult');
  const back=$('smvBirthDashboardBack');if(back&&(location.hostname==='smvastroservices.pages.dev'||location.hostname.endsWith('.smvastroservices.pages.dev')))back.href='/';
  if(dashboard)dashboard.hidden=false;if(result&&host)host.append(result);
  const status=$('smvBirthDashboardStatus');
  if(status)status.textContent=payload.language==='ta'?'பிறப்பு ஜாதகக் கணக்கீடு நடைபெறுகிறது…':'Calculating birth chart offline…';
  const label=(en,ta)=>payload.language==='ta'?ta:en;
  const outputRoot=document.createElement('div');outputRoot.id='smvBirthDashboardSections';
  const section=(en,ta)=>{
    const card=document.createElement('section');card.className='smv-birth-result-section';
    const heading=document.createElement('h2');heading.textContent=label(en,ta);card.append(heading);outputRoot.append(card);return card;
  };
  const takeGroup=(root,id,count)=>{
    const start=root.querySelector('#'+id);if(!start)return [];
    const nodes=[];let node=start;
    for(let i=0;i<count&&node;i++){const next=node.nextElementSibling;nodes.push(node);node=next;}
    nodes.forEach(node=>node.remove());return nodes;
  };
  const append=(card,nodes)=>nodes.forEach(node=>{if(node)card.append(node);});
  const publish=()=>{
    if(!result||result.dataset.smvBirthDashboardPublished==='1')return;
    const root=result.querySelector('.horoscope-result')||result,missing=[];
    const panchang=root.querySelector('#smvBirthPanchangSection')||root.querySelector('.birth-time-panchang');
    if(panchang){panchang.querySelector('.hora-section')?.remove();panchang.querySelector('.birth-pancha-pakshi-summary')?.remove();}
    const groups=[
      ['Birth Panchang','பிறப்பு பஞ்சாங்கம்',panchang?[panchang]:[]],
      ['Rasi Chart (D-1)','ராசிக் கட்டம் (D-1)',takeGroup(root,'smvBirthRasiSection',2)],
      ['Navamsa Chart (D-9)','நவாம்சக் கட்டம் (D-9)',takeGroup(root,'smvBirthNavamsaSection',3)],
      ['Planetary Positions','கிரக நிலைகள்',takeGroup(root,'smvBirthPlanetPositionsSection',3)],
      ['Planetary Strength & Status','கிரக வலிமை மற்றும் நிலை',takeGroup(root,'smvBirthStrengthSection',3)],
      ['Bhava Chart','பாவகக் கட்டம்',takeGroup(root,'smvBirthBhavaChartSection',2)],
      ['Bhava Table','பாவ அட்டவணை',takeGroup(root,'smvBirthBhavaTableSection',2)],
      ['Vimshottari Dasha','விம்சோத்தரி தசை',takeGroup(root,'smvBirthVimshottariSection',5)],
      ['Shadbala','ஷட்பலம்',[root.querySelector('.smv-shadbala-section')].filter(Boolean)]
    ];
    const transit=root.querySelector('#smvBirthTransitChartSection')||root.querySelector('.transit-card');
    if(transit){
      const table=transit.querySelector('#smvBirthTransitPositionsSection')||transit.querySelector('.transit-table-card');
      if(table)table.remove();
      groups.push(['Transit Chart','கோச்சாரக் கட்டம்',[transit]]);
      groups.push(['Transit Planetary Positions','கோச்சார கிரக நிலைகள்',table?[table]:[]]);
    }else{
      groups.push(['Transit Chart','கோச்சாரக் கட்டம்',[]]);
      groups.push(['Transit Planetary Positions','கோச்சார கிரக நிலைகள்',[]]);
    }
    for(const [en,ta,nodes] of groups){
      const card=section(en,ta);
      if(nodes.length)append(card,nodes);
      else{missing.push(label(en,ta));const note=document.createElement('p');note.className='small';note.textContent=label('This result was not returned by the offline renderer.','இந்த முடிவை Offline கணக்கீட்டு இயந்திரம் வழங்கவில்லை.');card.append(note);}
    }
    result.replaceChildren(outputRoot);result.classList.remove('hidden');result.setAttribute('aria-busy','false');
    result.dataset.smvBirthDashboardPublished='1';
    if(status){status.textContent=missing.length?label('Calculation finished; missing sections: ','கணக்கீடு முடிந்தது; கிடைக்காத பகுதிகள்: ')+missing.join(', '):label('All 11 requested calculation results are ready.','கேட்ட 11 கணக்கீட்டு முடிவுகளும் தயாராக உள்ளன.');status.dataset.error=missing.length?'1':'0';}
    result.scrollIntoView({behavior:'auto',block:'start'});
  };
  const errorObserver=new MutationObserver(()=>{const warning=host?.querySelector('#smvHoroscopeGenerationError');if(warning)showError(warning.textContent.trim());});
  if(host)errorObserver.observe(host,{childList:true,subtree:true});
  window.addEventListener('smv:report-ready',event=>{if(event.detail?.root===result)publish();});
  const start=async()=>{
    if(!result||!dashboard||!host){showError('Results screen is not ready.');return;}
    $('englishAstroName').value=String(payload.name||'');
    document.querySelectorAll('input[name="englishBirthGender"]').forEach(input=>input.checked=input.value===payload.gender);
    $('englishDobDisplay').value=String(payload.date||'');$('englishTobClock').value=String(payload.time||'');
    $('englishTobMeridiem').value=payload.meridiem==='PM'?'PM':'AM';
    $('englishBirthPlace').value=String(payload.place||'');
    $('englishLat').value=String(payload.lat);$('englishLon').value=String(payload.lon);
    $('englishBirthTimezone').value=String(payload.timezone||'');$('englishChartStyle').value='south';
    const place=$('englishBirthPlace');place.dataset.locationSelected='1';
    place.dataset.latitude=String(payload.lat);place.dataset.longitude=String(payload.lon);
    place.dataset.timezone=String(payload.timezone||'');place.dataset.timezoneSource='home-birth-entry';
    window.__smvSyncBirthFields?.('english');
    try{
      if(window.SMVEngineReady)await window.SMVEngineReady;
      if(typeof window.__smvGenerateHoroscopeFromCurrentFields!=='function')throw new Error('Offline calculation entry point is unavailable.');
      window.__smvGenerateHoroscopeFromCurrentFields(payload.language==='ta'?'ta':'en',{fullReport:false});
    }catch(error){showError(String(error?.message||error));}
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(start,0),{once:true});
  else setTimeout(start,0);
})();