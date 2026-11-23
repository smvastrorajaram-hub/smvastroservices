/* SMV ASTRO — fast shared online/offline place suggestions for homepage forms. */
const SMV_BACKEND_BASE = String(window.SMV_LOCATION_BACKEND || (["smv-astro-phase1-browser-staging.onrender.com","smv-astro-phase1-browser-isolated.onrender.com","fix-cloudflare-live-booking.smvastroservices.pages.dev"].includes(location.hostname)
  ? "https://smv-astro-phase1-staging.onrender.com" : "https://smvastroservices.astroservices.workers.dev")).replace(/\/+$/,'');
(function(){
  'use strict';
  if(window.__SMV_MAIN_LOCATION_SEARCH_V187__)return;
  window.__SMV_MAIN_LOCATION_SEARCH_V187__=true;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let locationSearchModulePromise=null;
  async function searchPlaces(q,limit,signal,onUpdate){
    if(String(q||'').trim().length===1)return [];
    if(!locationSearchModulePromise)locationSearchModulePromise=import('./horoscope/offline/places/location-search.mjs');
    const module=await locationSearchModulePromise;
    return module.searchLocationSuggestions(q,{
      limit:Math.max(1,Math.min(String(q||'').trim()?70:300,Number(limit)||(String(q||'').trim()?70:300))),signal,onUpdate,
      backend:SMV_BACKEND_BASE,
      lang:/^ta(?:-|$)/i.test(document.documentElement.lang||'')?'ta':'en'
    });
  }

  function bind(inputId){
    const input=document.getElementById(inputId);
    if(!input||input.dataset.smvPlaceSearch==='1')return;
    input.dataset.smvPlaceSearch='1';
    input.autocomplete='off';
    const host=input.parentElement||input;
    host.classList?.add('smv-main-place-host');
    const box=document.createElement('div');
    box.className='smv-main-place-results';
    box.id=inputId+'SearchResults';
    box.setAttribute('role','listbox');
    input.insertAdjacentElement('afterend',box);
    let timer=0,seq=0,controller=null;
    const close=()=>{box.classList.remove('smv-open');box.replaceChildren();};
    const note=(msg,error)=>{
      box.innerHTML='<div class="smv-main-place-note'+(error?' smv-error':'')+'">'+esc(msg)+'</div>';
      box.classList.add('smv-open');
    };
    const render=(rows,query)=>{
      if(!rows.length){note('No matching place found.',false);return;}
      box.replaceChildren();
      const fragment=document.createDocumentFragment();
      rows.forEach((x,index)=>{
        const button=document.createElement('button');
        button.type='button';
        button.className='smv-main-place-row';
        button.setAttribute('role','option');
        button.dataset.index=String(index);
        button.textContent=x.place||query;
        if(x.selectable===false)button.disabled=true;
        button.addEventListener('click',()=>{
          const selected=rows[Number(button.dataset.index)]||{};
          const lat=selected.latitude??selected.lat;
          const lon=selected.longitude??selected.lon;
          input.value=selected.place||query;
          input.dataset.latitude=String(lat??'');
          input.dataset.longitude=String(lon??'');
          input.dataset.timezone=String(selected.timezone||'');
          input.dataset.timezoneSource=String(selected.timezoneSource||(selected.timezone?'offline-india':'unverified'));
          if(!selected.timezone&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lon))){
            const chosen=input.value;
            const url=new URL('/api/locations/timezone',SMV_BACKEND_BASE);
            url.searchParams.set('lat',String(lat));
            url.searchParams.set('lng',String(lon));
            fetch(url.toString(),{headers:{Accept:'application/json'}})
              .then(response=>response.ok?response.json():null)
              .then(data=>{
                if(input.value!==chosen||!data?.ok||!data.timezoneId)return;
                try{new Intl.DateTimeFormat('en',{timeZone:data.timezoneId});}catch{return;}
                input.dataset.timezone=String(data.timezoneId);
                input.dataset.timezoneSource='geonames-timezoneJSON';
                input.dispatchEvent(new Event('change',{bubbles:true}));
              }).catch(()=>{});
          }
          close();
          input.dispatchEvent(new Event('change',{bubbles:true}));
        });
        fragment.append(button);
      });
      box.append(fragment);
      box.classList.add('smv-open');
    };
    input.addEventListener('input',()=>{
      controller?.abort();
      clearTimeout(timer);
      input.dataset.latitude='';
      input.dataset.longitude='';
      input.dataset.timezone='';
      const query=input.value.trim();
      if(query.length===1){seq+=1;close();return;}
      const mine=++seq;
      timer=setTimeout(async()=>{
        note('Searching location…',false);
        controller=new AbortController();
        const active=controller;
        const update=rows=>{
          if(mine===seq&&!active.signal.aborted&&input.value.trim()===query)render(rows,query);
        };
        try{
          const rows=await searchPlaces(query,70,active.signal,update);
          update(rows);
        }catch(error){
          if(mine===seq&&!active.signal.aborted)note('Location search data is unavailable right now. You can still type the place manually.',true);
        }
      },65);
    });
    input.addEventListener('focus',()=>{if(!input.value.trim())input.dispatchEvent(new Event('input'));});
    input.addEventListener('keydown',event=>{if(event.key==='Escape')close();});
    box.__smvClose=close;
    input.__smvPlaceBox=box;
  }

  function wireHeaderCalendar(){
    const menu=document.querySelector('#smvPremiumHeaderV9 .smv9-menu');
    if(!menu)return;
    const media=[...menu.querySelectorAll('a')].find(a=>(a.textContent||'').trim()==='Media'||a.getAttribute('href')==='#publicMedia');
    if(!media)return;
    media.textContent='Calendar';media.href='horoscope/calendar/';media.target='_blank';media.rel='noopener';media.removeAttribute('aria-current');
  }
  function init(){
    wireHeaderCalendar();bind('birthPlace');bind('privateConsultBirthPlace');
    if(!document.documentElement.dataset.smvPlaceOutsideBound){
      document.documentElement.dataset.smvPlaceOutsideBound='1';
      document.addEventListener('pointerdown',event=>{
        document.querySelectorAll('.smv-main-place-results.smv-open').forEach(box=>{
          const input=box.previousElementSibling;
          if(event.target!==input&&!box.contains(event.target))box.__smvClose?.();
        });
      },{passive:true});
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
