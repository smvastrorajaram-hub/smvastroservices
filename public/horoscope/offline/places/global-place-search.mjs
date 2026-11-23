const norm=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
let manifest=null,manifestFlight=null,countries=null,countriesFlight=null;
const cache=new Map(),flights=new Map(),results=new Map(),prefixCandidates=new Map();
const aliases=row=>row[8]||[];
async function json(url,label){
 try{const response=await fetch(url);if(response.ok)return await response.json();throw new Error(label+' HTTP '+response.status);}
 catch(error){if(typeof caches!=='undefined'){try{const saved=await caches.match(url.href);if(saved?.ok)return await saved.json();}catch(_){}}throw error;}
}
async function loadManifest(){
 if(manifest)return manifest;
 if(manifestFlight)return manifestFlight;
 manifestFlight=(async()=>manifest=await json(new URL('./global-manifest.json',import.meta.url),'Global places manifest'))();
 try{return await manifestFlight;}finally{manifestFlight=null;}
}
async function loadCountries(){
 if(countries)return countries;
 if(countriesFlight)return countriesFlight;
 countriesFlight=(async()=>countries=await json(new URL('./global-countries.json',import.meta.url),'Global country index'))();
 try{return await countriesFlight;}finally{countriesFlight=null;}
}
function keyFor(query){const c=query.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()[0]||'';return /^[a-z]$/.test(c)?c:'other';}
async function shard(key){
 if(cache.has(key))return cache.get(key);
 if(flights.has(key))return flights.get(key);
 const task=(async()=>{
  const m=await loadManifest(),meta=m.shards?.[key];
  if(!meta)return[];
  const url=new URL('./global/'+meta.file,import.meta.url);
  url.searchParams.set('v',String(m.version));
  const rows=await json(url,'Global places shard '+meta.file);
  cache.set(key,rows);return rows;
 })();
 flights.set(key,task);
 try{return await task;}finally{flights.delete(key);}
}
export async function listGlobalCountries(limit=300){
 const rows=await loadCountries(),max=Math.max(1,Math.min(300,Math.trunc(Number(limit)||300)));
 return rows.slice(0,max).map(row=>{
  const latitude=row[3]!==null&&row[3]!==undefined&&row[3]!==''&&Number.isFinite(Number(row[3]))?Number(row[3]):null;
  const longitude=row[4]!==null&&row[4]!==undefined&&row[4]!==''&&Number.isFinite(Number(row[4]))?Number(row[4]):null;
  const timezone=String(row[5]||'');
  const selectable=latitude!==null&&longitude!==null&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180&&Boolean(timezone);
  const capital=String(row[2]||'').trim(),country=String(row[1]||'').trim();
  return {place:capital?capital+', '+country:country,name:capital||country,country,latitude,longitude,
   timezone,population:0,geonameId:'country:'+String(row[0]),countryCode:String(row[0]),
   timezoneSource:timezone?'geonames-offline-country':'unavailable',locationSource:'offline-global-country',
   selectable};
 });
}
export async function searchGlobalPlaces(query,limit=70){
 const q=norm(query);if(q.length<2)return[];
 const max=Math.max(1,Math.min(70,Number(limit)||70));
 const cacheKey=q+'|'+max;
 if(results.has(cacheKey))return results.get(cacheKey);
 const key=keyFor(q),rows=await shard(key),previous=prefixCandidates.get(key);
 const source=previous&&q.startsWith(previous.query)&&q.length>previous.query.length?previous.rows:rows;
 const matched=[],ranked=[];
 for(const row of source){
  let score=99;
  for(const alias of [row[1],...aliases(row)]){
   const candidate=norm(alias);
   if(candidate===q){score=0;break;}
   if(candidate.startsWith(q))score=Math.min(score,1);
   else if(candidate.includes(' '+q))score=Math.min(score,2);
   else if(candidate.includes(q))score=Math.min(score,3);
  }
  if(score<99){matched.push(row);ranked.push({row,score});}
 }
 prefixCandidates.set(key,{query:q,rows:matched});
 ranked.sort((a,b)=>a.score-b.score||b.row[7]-a.row[7]||String(a.row[1]).localeCompare(String(b.row[1])));
 const output=ranked.slice(0,max).map(({row})=>{
  const country=row[9]||row[10]||'';
  const place=[row[1],row[3],row[2],country].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(', ');
  return {place,name:row[1],admin1:row[2],admin2:row[3],country,latitude:row[4],longitude:row[5],
   timezone:row[6]||'',population:row[7],geonameId:row[0],countryCode:row[10]||'',
   timezoneSource:row[6]?'geonames-offline':'geonames-pending',locationSource:'offline-global'};
 });
 const countryRows=(await loadCountries()).filter(row=>{
  const countryName=norm(row[1]),capitalName=norm(row[2]);
  return countryName===q||countryName.startsWith(q)||capitalName===q||capitalName.startsWith(q);
 }).filter(row=>Number.isFinite(Number(row[3]))&&Number.isFinite(Number(row[4]))&&row[5]);
 for(const row of countryRows.slice(0,Math.max(0,max-output.length))){
  const capital=String(row[2]||row[1]),country=String(row[1]),countryId='country:'+row[0];
  output.push({place:capital+', '+country,name:capital,admin1:'',admin2:'',country,latitude:Number(row[3]),longitude:Number(row[4]),
   timezone:String(row[5]),population:0,geonameId:countryId,countryCode:String(row[0]),timezoneSource:'geonames-offline-country',locationSource:'offline-global'});
 }
 results.set(cacheKey,output);if(results.size>80)results.delete(results.keys().next().value);
 return output;
}
export async function globalPlacePackInfo(){
 const m=await loadManifest();
 return {records:m.records,countries:m.countries,compressedBytes:m.compressedBytes,version:m.version};
}
