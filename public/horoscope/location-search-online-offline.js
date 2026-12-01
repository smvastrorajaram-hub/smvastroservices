/* Shared fast worldwide + offline India location search.
 * Results are delivered as soon as either source responds; slow GeoNames calls
 * never hold back the offline India pack. Later results merge into the same list.
 */
(()=>{
 'use strict';
 if(window.__smvSearchPlacesOnlineOffline)return;
 const scriptBase=new URL('.',document.currentScript?.src||new URL('./',location.href));
 const searchModuleUrl=new URL('offline/places/location-search.mjs?v=20261201-worldwide-location-india-first-v2',scriptBase).href;
 const defaultBackend='https://smvastroservices.astroservices.workers.dev';
 const backend=String(window.SMV_LOCATION_BACKEND||defaultBackend).replace(/\/+$/,'');
 let searchModulePromise=null;
 const searchModule=()=>searchModulePromise||(searchModulePromise=import(searchModuleUrl));
 const cache=new Map(),flight=new Map();

 async function api(path,params,signal){
  const url=new URL(backend+path);
  for(const [key,value] of Object.entries(params))url.searchParams.set(key,String(value));
  const response=await fetch(url.toString(),{signal,headers:{Accept:'application/json'}});
  const body=await response.json().catch(()=>null);
  if(!response.ok||body?.ok!==true)throw new Error(String(body?.error||'GeoNames service unavailable'));
  return body;
 }
 function validCoord(lat,lon){
  return lat!==null&&lat!==undefined&&lon!==null&&lon!==undefined&&String(lat).trim()!==''&&String(lon).trim()!==''&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lon))&&Math.abs(Number(lat))<=90&&Math.abs(Number(lon))<=180;
 }
 function validZone(zone){
  try{new Intl.DateTimeFormat('en-US',{timeZone:zone});return true}catch{return false}
 }
 window.__smvSearchPlacesOnlineOffline=function(q,limit=70,signal,onUpdate){
  q=String(q||'').trim();if(q.length<2)return Promise.resolve([]);
  return searchModule().then(module=>module.searchLocationSuggestions(q,{
   limit,signal,onUpdate,backend,
   lang:document.documentElement.lang==='ta'?'ta':'en'
  }));
 };
 window.__smvResolvePlaceTimezone=async function(place,signal){
  if(!place||!validCoord(place.latitude??place.lat,place.longitude??place.lon))throw new Error('Valid location coordinates required');
  if(place.timezone&&place.timezoneSource!=='geonames-pending'){
   if(!validZone(place.timezone))throw new Error('Invalid IANA timezone for this location');
   return {...place,timezoneSource:place.timezoneSource||'offline-india'};
  }
  const lat=Number(place.latitude??place.lat),lng=Number(place.longitude??place.lon),key=lat.toFixed(6)+'|'+lng.toFixed(6);
  if(cache.has(key))return {...place,...cache.get(key)};
  if(!flight.has(key)){
   const work=api('/api/locations/timezone',{lat,lng},signal).then(body=>{
    const zone=String(body.timezoneId||'').trim();
    if(!validZone(zone))throw new Error('GeoNames returned an invalid IANA timezoneId');
    const value={timezone:zone,timezoneSource:'geonames-timezoneJSON'};
    if(cache.size>250)cache.delete(cache.keys().next().value);
    cache.set(key,value);
    return value;
   });
   flight.set(key,work);
   work.finally(()=>flight.delete(key)).catch(()=>{});
  }
  return {...place,...await flight.get(key)};
 };
})();
