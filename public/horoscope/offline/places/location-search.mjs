import {searchPlaces as searchOfflinePlaces} from './place-search.mjs';

const DEFAULT_BACKEND='https://smvastroservices.astroservices.workers.dev';
const STAGING_HOSTS=new Set([
  'smv-astro-phase1-browser-staging.onrender.com',
  'smv-astro-phase1-browser-isolated.onrender.com',
  'fix-cloudflare-live-booking.smvastroservices.pages.dev'
]);
const STAGING_BACKEND='https://smv-astro-phase1-staging.onrender.com';
// GeoNames Worker allows up to 8.5 s upstream; leave room for browser/network overhead.
const REMOTE_TIMEOUT_MS=10_000;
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

function mergeRows(online,offline,limit){
  const seen=new Set();
  const combined=[];
  // India offline records are always ranked before worldwide GeoNames results.
  for(const row of [...offline,...online]){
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
 * Start online GeoNames and the 557,995-record offline India search together.
 * The first available provider is delivered immediately; the later provider
 * triggers a second callback with the merged list. The returned Promise resolves
 * on the first available result, so a slow GeoNames request never blocks India
 * results. Each source can contribute up to max unique suggestions.
 */
export function searchLocationSuggestions(query,{
  limit=70,
  signal,
  onUpdate,
  backend=locationSearchBackend(),
  lang=currentLanguage()
}={}){
  const q=String(query??'').trim();
  if(q.length<2)return Promise.resolve([]);
  const max=Math.max(1,Math.min(70,Math.trunc(Number(limit)||70)));
  const language=lang==='ta'?'ta':'en';

  return new Promise(resolve=>{
    let onlineRows=[],offlineRows=[],settled=0,offlineSettled=false,firstDelivered=false,lastSignature='';
    const publish=(source)=>{
      if(signal?.aborted){
        if(!firstDelivered){firstDelivered=true;resolve([]);}
        return;
      }
      // India Offline is the primary source. Even if GeoNames responds first,
      // hold its first render until the local India lookup has completed so
      // online-only rows can never jump ahead of India matches.
      if(!offlineSettled)return;
      const rows=mergeRows(onlineRows,offlineRows,max);
      if(!rows.length&&settled<2)return;
      const signature=rows.map(row=>row.geonameId||row.place).join('\u001f');
      if(signature!==lastSignature){
        lastSignature=signature;
        try{onUpdate?.(rows,{source,onlineCount:onlineRows.length,offlineCount:offlineRows.length});}
        catch(error){console.error('Location search update callback failed:',error);}
      }
      if(!firstDelivered){firstDelivered=true;resolve(rows);}
    };
    const finish=(source,rows)=>{
      if(source==='online')onlineRows=rows;
      else {
        offlineRows=rows.map(row=>({...row,locationSource:'offline'}));
        offlineSettled=true;
      }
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

    Promise.allSettled([offlineTask,onlineTask]).then(()=>{
      signal?.removeEventListener('abort',onAbort);
    });
  });
}
