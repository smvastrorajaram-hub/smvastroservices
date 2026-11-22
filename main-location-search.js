/* SMV ASTRO V187 — Ask Now + Private Consultation local place search.
   Uses the existing bundled India place database. No Firebase/API polling and no MutationObserver. */
(function(){
  'use strict';
  if(window.__SMV_MAIN_LOCATION_SEARCH_V187__) return;
  window.__SMV_MAIN_LOCATION_SEARCH_V187__=true;

  const BASE='./horoscope/offline/places/';
  let manifest=null,manifestFlight=null;
  let formatterFlight=null;
  const formatter=()=>formatterFlight||(formatterFlight=import(new URL(BASE+'place-display.mjs',document.baseURI).href));
  const shardCache=new Map();
  const shardFlights=new Map();
  const aliasCache=new WeakMap();
  const searchState=new Map();
  const resultCache=new Map();
  const norm=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  async function getJson(url){
    try{const r=await fetch(url,{cache:'default'});if(r.ok)return await r.json();throw new Error('HTTP '+r.status);}
    catch(error){if(typeof caches!=='undefined'){try{const hit=await caches.match(url instanceof URL?url.href:String(url));if(hit?.ok)return await hit.json();}catch(_){}}throw error;}
  }
  async function getManifest(){
    if(manifest) return manifest;
    if(manifestFlight) return manifestFlight;
    manifestFlight=getJson(BASE+'india-manifest.json').then(x=>(manifest=x));
    try{return await manifestFlight;}finally{manifestFlight=null;}
  }
  function keyFor(n){
    const c=n[0]||'';
    if(c>='a'&&c<='z') return c;
    if(/[\u0B80-\u0BFF]/u.test(c)) return 'ta';
    return 'other';
  }
  async function getShard(k){
    if(shardCache.has(k)) return shardCache.get(k);
    if(shardFlights.has(k)) return shardFlights.get(k);
    const flight=(async()=>{
      const m=await getManifest();
      const meta=m?.shards?.[k];
      if(!meta) return [];
      const url=new URL(BASE+'india/'+encodeURIComponent(meta.file),document.baseURI);
      url.searchParams.set('v',String(m.version||1));
      const rows=await getJson(url);
      shardCache.set(k,rows);
      return rows;
    })();
    shardFlights.set(k,flight);
    try{return await flight;}finally{shardFlights.delete(k);}
  }
  function aliasesFor(row){
    let cached=aliasCache.get(row);
    if(cached) return cached;
    cached=(row[8]||[]).map(norm).filter(Boolean);
    aliasCache.set(row,cached);
    return cached;
  }
  async function offlineSearchPlaces(q,limit){
    const n=norm(q);
    if(n.length<2) return [];
    const max=Math.max(1,Math.min(50,Number(limit)||8));
    const language=/^ta(?:-|$)/i.test(document.documentElement.lang||'')?'ta':'en';
    const cacheKey=n+'|'+max+'|'+language;
    if(resultCache.has(cacheKey)) return resultCache.get(cacheKey);
    const key=keyFor(n),rows=await getShard(key);
    const prior=searchState.get(key);
    const source=prior&&n.startsWith(prior.query)&&n.length>prior.query.length?prior.rows:rows;
    const out=[];
    for(const x of source){
      let best=99;
      for(const a of aliasesFor(x)){
        if(a===n){best=0;break;}
        if(a.startsWith(n)) best=Math.min(best,1);
        else if(a.includes(' '+n)) best=Math.min(best,2);
        else if(a.includes(n)) best=Math.min(best,3);
      }
      if(best<99) out.push({x,score:best});
    }
    searchState.set(key,{query:n,rows:out.map(v=>v.x)});
    out.sort((a,b)=>a.score-b.score||(Number(b.x[7])||0)-(Number(a.x[7])||0)||String(a.x[1]||'').localeCompare(String(b.x[1]||'')));
    const {formatOfflineIndiaPlace}=await formatter();
    const result=out.slice(0,max).map(({x})=>({
      place:formatOfflineIndiaPlace(x,language).place,
      lat:x[4], lon:x[5], timezone:x[6]||'Asia/Kolkata'
    }));
    resultCache.set(cacheKey,result);
    if(resultCache.size>80) resultCache.delete(resultCache.keys().next().value);
    return result;
  }


  // GeoNames worldwide search through the configured Cloudflare Worker proxy. India records
  // stay available as a fallback when offline or the provider is unavailable.
  async function searchWorldwide(q,limit){
    if(navigator.onLine===false)return [];
    if(typeof window.__smvSearchPlacesOnlineOffline==='function'){
      try{
        const rows=await window.__smvSearchPlacesOnlineOffline(q,limit);
        return rows.map(x=>({...x,lat:x.latitude??x.lat,lon:x.longitude??x.lon}));
      }catch(e){if(e?.name==='AbortError')throw e;}
    }
    try{
      const url=new URL('https://smvastroservices.astroservices.workers.dev/api/locations/search');
      url.searchParams.set('q',q);
      url.searchParams.set('limit',String(Math.max(1,Math.min(70,Number(limit)||70))));
      url.searchParams.set('lang',/^ta(?:-|$)/i.test(document.documentElement.lang||'')?'ta':'en');
      const response=await fetch(url.toString(),{headers:{Accept:'application/json'}});
      if(!response.ok)return [];
      const body=await response.json();
      if(body?.ok!==true||!Array.isArray(body.rows))return [];
      return body.rows.filter(x=>Number.isFinite(Number(x.latitude))&&Number.isFinite(Number(x.longitude)))
        .map(x=>({...x,lat:Number(x.latitude),lon:Number(x.longitude)}));
    }catch{return [];}
  }
  let fastSearchModulePromise=null;
  async function searchPlaces(q,limit,signal,onUpdate){
    if(String(q||'').trim().length<2)return [];
    if(!fastSearchModulePromise)fastSearchModulePromise=import('./public/horoscope/offline/places/location-search.mjs');
    const module=await fastSearchModulePromise;
    return module.searchLocationSuggestions(q,{limit:Math.max(1,Math.min(70,Number(limit)||70)),signal,onUpdate,backend:'https://smvastroservices.astroservices.workers.dev',lang:/^ta(?:-|$)/i.test(document.documentElement.lang||'')?'ta':'en'});
  }
  
  function bind(inputId){
    const input=document.getElementById(inputId);
    if(!input||input.dataset.smvPlaceSearch==='1') return;
    input.dataset.smvPlaceSearch='1';
    input.autocomplete='off';
    const host=input.parentElement||input;
    host.classList?.add('smv-main-place-host');
    const box=document.createElement('div');
    box.className='smv-main-place-results';
    box.id=inputId+'SearchResults';
    box.setAttribute('role','listbox');
    input.insertAdjacentElement('afterend',box);
    let timer=0, seq=0, controller=null;

    const close=()=>{box.classList.remove('smv-open');box.innerHTML='';};
    const note=(msg,error)=>{box.innerHTML='<div class="smv-main-place-note'+(error?' smv-error':'')+'">'+esc(msg)+'</div>';box.classList.add('smv-open');};
    const render=(rows,query)=>{
      if(!rows.length){note('No matching place found.',false);return;}
      box.innerHTML=rows.map((x,i)=>'<button type="button" class="smv-main-place-row" role="option" data-i="'+i+'">'+esc(x.place||query)+'</button>').join('');
      box.classList.add('smv-open');
      box.querySelectorAll('.smv-main-place-row').forEach(btn=>{
        btn.addEventListener('click',()=>{
          const x=rows[Number(btn.dataset.i)]||{};
          input.value=x.place||query;
          input.dataset.latitude=String(x.lat??'');
          input.dataset.longitude=String(x.lon??'');
          input.dataset.timezone=String(x.timezone||'');
          input.dataset.timezoneSource=String(x.timezoneSource||(x.timezone?'offline-india':'unverified'));
          if(!x.timezone&&Number.isFinite(Number(x.lat))&&Number.isFinite(Number(x.lon))){
            const chosen=input.value;
            const url=new URL('https://smvastroservices.astroservices.workers.dev/api/locations/timezone');
            url.searchParams.set('lat',String(x.lat));
            url.searchParams.set('lng',String(x.lon));
            fetch(url.toString(),{headers:{Accept:'application/json'}})
              .then(r=>r.ok?r.json():null)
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
      });
    };

    input.addEventListener('input',()=>{
      controller?.abort();clearTimeout(timer);
      input.dataset.latitude='';input.dataset.longitude='';input.dataset.timezone='';
      const q=input.value.trim();
      if(q.length<2){seq+=1;close();return;}
      const mine=++seq;
      timer=setTimeout(async()=>{
        note('Searching location…',false);controller=new AbortController();const active=controller;
        const update=rows=>{if(mine===seq&&!active.signal.aborted&&input.value.trim()===q)render(rows,q);};
        try{const rows=await searchPlaces(q,70,active.signal,update);update(rows);}
        catch(err){if(mine===seq&&!active.signal.aborted)note('Location search data is unavailable right now. You can still type the place manually.',true);}
      },65);
    });
    input.addEventListener('keydown',e=>{if(e.key==='Escape') close();});
    box.__smvClose=close;
    input.__smvPlaceBox=box;
  }

  function init(){
    bind('birthPlace');
    bind('privateConsultBirthPlace');
    if(!document.documentElement.dataset.smvPlaceOutsideBound){
      document.documentElement.dataset.smvPlaceOutsideBound='1';
      document.addEventListener('pointerdown',e=>{
        document.querySelectorAll('.smv-main-place-results.smv-open').forEach(box=>{
          const input=box.previousElementSibling;
          if(e.target!==input&&!box.contains(e.target)) box.__smvClose?.();
        });
      },{passive:true});
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();
