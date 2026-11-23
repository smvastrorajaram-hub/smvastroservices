import {searchPlaces as searchOfflinePlaces} from './place-search.mjs';
import {searchGlobalPlaces,listGlobalCountries} from './global-place-search.mjs';

const DEFAULT_BACKEND='https://smvastroservices.astroservices.workers.dev';
const STAGING_HOSTS=new Set([
  'smv-astro-phase1-browser-staging.onrender.com',
  'smv-astro-phase1-browser-isolated.onrender.com',
  'fix-cloudflare-live-booking.smvastroservices.pages.dev'
]);
const STAGING_BACKEND='https://smv-astro-phase1-staging.onrender.com';
const REMOTE_TIMEOUT_MS=1500;
const REMOTE_CACHE_TTL_MS=60_000;
const remoteCache=new Map();

const norm=value=>String(value??'').normalize('NFKD').toLowerCase()
  .replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();

function currentLanguage(){
  return /^ta(?:-|$)/i.test(globalThis.document?.documentElement?.lang||'')?'ta':'en';
}

export function locationSearchBackend(){
  const host=globalThis.location?.hostname||'';
  return STAGING_HOSTS.has(host)?STAGING_BACKEND:DEFAULT_BACKEND;
}

function validCoordinates(latitude,longitude){
  return Number.isFinite(Number(latitude))&&Number.isFinite(Number(longitude))&&
    Math.abs(Number(latitude))<=90&&Math.abs(Number(longitude))<=180;
}

function normalizeRows(rows){
  return (Array.isArray(rows)?rows:[]).filter(row=>{
    const lat=Number(row?.latitude??row?.lat);
    const lon=Number(row?.longitude??row?.lon);
    return Boolean(row?.place)&&validCoordinates(lat,lon);
  }).map(row=>{
    const latitude=Number(row.latitude??row.lat);
    const longitude=Number(row.longitude??row.lon);
    return {...row,latitude,longitude,lat:latitude,lon:longitude};
  });
}

function mergeRows(online,offline,global,limit){
  const seen=new Set();
  const combined=[];
  for(const row of [...online,...offline,...global]){
    const id=row.geonameId??row.geonameID??row.id;
    const name=norm(row.name||row.place);
    const key=id!=null&&id!==''?'id:'+id:
      name+'|'+Number(row.latitude).toFixed(5)+'|'+Number(row.longitude).toFixed(5);
    if(seen.has(key))continue;
    seen.add(key);
    combined.push(row);
  }
  return combined.slice(0,Math.min(140,limit*2));
}

async function fetchOnline(query,limit,language,backend,signal){
  if(typeof globalThis.fetch!=='function'||globalThis.navigator?.onLine===false)return [];
  const key=[backend,language,norm(query),limit].join('|');
  const cached=remoteCache.get(key);
  if(cached&&cached.expiresAt>Date.now())return cached.rows;

  const controller=new AbortController();
  const relayAbort=()=>controller.abort();
  if(signal?.aborted)controller.abort();
  else signal?.addEventListener('abort',relayAbort,{once:true});
  const timeout=setTimeout(()=>controller.abort(),REMOTE_TIMEOUT_MS);
  try{
    const url=new URL('/api/locations/search',backend);
    url.searchParams.set('q',query);
    url.searchParams.set('limit',String(limit));
    url.searchParams.set('lang',language);
    const response=await fetch(url.toString(),{
      signal:controller.signal,
      headers:{Accept:'application/json'}
    });
    if(!response.ok)return [];
    const body=await response.json();
    if(body?.ok!==true||!Array.isArray(body.rows))return [];
    const rows=normalizeRows(body.rows).slice(0,limit).map(row=>({
      ...row,
      timezone:row.timezone||'',
      timezoneSource:row.timezoneSource||(row.timezone?'geonames-timezoneJSON':'geonames-pending'),
      locationSource:'online'
    }));
    remoteCache.set(key,{expiresAt:Date.now()+REMOTE_CACHE_TTL_MS,rows});
    if(remoteCache.size>160)remoteCache.delete(remoteCache.keys().next().value);
    return rows;
  }catch(error){
    if(error?.name==='AbortError')return [];
    return [];
  }finally{
    clearTimeout(timeout);
    signal?.removeEventListener('abort',relayAbort);
  }
}

/*
 * Start online GeoNames, the comprehensive India index and the compact worldwide
 * offline index together. Any provider can deliver first; later providers update
 * the same suggestion list. Online latency never blocks either offline source. Each source can contribute up to max unique suggestions.
 */
export function searchLocationSuggestions(query,{
  limit=70,
  signal,
  onUpdate,
  backend=locationSearchBackend(),
  lang=currentLanguage()
}={}){
  const q=String(query??'').trim();
  const max=Math.max(1,Math.min(q?70:300,Math.trunc(Number(limit)||(q?70:300))));
  if(!q)return listGlobalCountries(max).then(rows=>{
    if(!signal?.aborted){try{onUpdate?.(rows,{source:'offline-countries',countryCount:rows.length});}catch(error){console.error('Country list update callback failed:',error);}}
    return signal?.aborted?[]:rows;
  });
  if(q.length<2)return Promise.resolve([]);
  const language=lang==='ta'?'ta':'en';

  return new Promise(resolve=>{
    let onlineRows=[],offlineRows=[],globalRows=[],settled=0,firstDelivered=false,lastSignature='';
    const publish=(source)=>{
      if(signal?.aborted){
        if(!firstDelivered){firstDelivered=true;resolve([]);}
        return;
      }
      const rows=mergeRows(onlineRows,offlineRows,globalRows,max);
      if(!rows.length&&settled<3)return;
      const signature=rows.map(row=>row.geonameId||row.place).join('\u001f');
      if(signature!==lastSignature){
        lastSignature=signature;
        try{onUpdate?.(rows,{source,onlineCount:onlineRows.length,offlineCount:offlineRows.length,globalCount:globalRows.length});}
        catch(error){console.error('Location search update callback failed:',error);}
      }
      if(!firstDelivered){firstDelivered=true;resolve(rows);}
    };
    const finish=(source,rows)=>{
      if(source==='online')onlineRows=rows;
      else if(source==='global')globalRows=rows.map(row=>({...row,locationSource:'offline-global'}));
      else offlineRows=rows.map(row=>({...row,locationSource:'offline'}));
      settled+=1;
      publish(source);
    };
    const onAbort=()=>{
      if(!firstDelivered){firstDelivered=true;resolve([]);}
    };
    if(signal?.aborted){onAbort();return;}
    signal?.addEventListener('abort',onAbort,{once:true});

    // Neither provider waits for the other. Offline work is local and remains
    // available even when the online request times out or is aborted.
    const offlineTask=Promise.resolve().then(()=>searchOfflinePlaces(q,max))
      .then(rows=>finish('offline',normalizeRows(rows)))
      .catch(()=>finish('offline',[]));
    const onlineTask=fetchOnline(q,max,language,backend,signal)
      .then(rows=>finish('online',rows))
      .catch(()=>finish('online',[]));
    const globalTask=Promise.resolve().then(()=>searchGlobalPlaces(q,max))
      .then(rows=>finish('global',normalizeRows(rows)))
      .catch(()=>finish('global',[]));

    Promise.allSettled([offlineTask,onlineTask,globalTask]).then(()=>{
      signal?.removeEventListener('abort',onAbort);
    });
  });
}
