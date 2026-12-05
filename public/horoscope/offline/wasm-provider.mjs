/* Phase 3B local-only Swiss Ephemeris provider boundary.
   Vendor files MUST be stored under ./vendor/. No CDN/network fallback exists. */
export const C={SUN:0,MOON:1,MERCURY:2,VENUS:3,MARS:4,JUPITER:5,SATURN:6,MEAN_NODE:10,EARTH:14};
export let ephemerisMode='LOCAL-WASM';
let instance=null;
let instancePromise=null;
let factoryPromise=null;

async function loadFactory(){
  if(typeof globalThis.__SMV_CREATE_SWEPH_WASM__==='function') return globalThis.__SMV_CREATE_SWEPH_WASM__;
  if(factoryPromise)return factoryPromise;
  factoryPromise=(async()=>{
    let mod;
    const vendorUrl=new URL('./vendor/smv-swisseph-local.mjs',import.meta.url).href;
    try{mod=await import(vendorUrl);}
    catch(firstError){
      try{mod=await import('./vendor/smv-swisseph-local.mjs');}
      catch(secondError){
        const e=new Error('SMV local Swiss Ephemeris module could not be loaded. Ensure offline/vendor and offline/vendor/wasm files are deployed.');
        e.cause=secondError||firstError;
        throw e;
      }
    }
    const f=mod.createSMVSwissEph||mod.default;
    if(typeof f!=='function')throw new Error('Swiss module loaded without factory export.');
    return f;
  })();
  return factoryPromise;
}

async function ensureRequestedEphemerisFiles(value,date){
  if(date)await value.ensureEphemerisFilesForDate?.(date);
  else await value.ensureAllEphemerisFiles?.();
  return value;
}
export async function getSwe(options=null){
  const date=typeof options==='string'?options:(options?.date?String(options.date):null);
  if(instance)return ensureRequestedEphemerisFiles(instance,date);
  if(instancePromise){
    const pending=await instancePromise;
    return ensureRequestedEphemerisFiles(pending,date);
  }
  instancePromise=(async()=>{
    const factory=await loadFactory();
    if(typeof factory!=='function')throw new Error('Invalid local Swiss Ephemeris factory.');
    const candidate=await factory(date?{initialDate:date}:{});
    const required=['utcToJd','setSiderealLahiri','siderealSpeedFlags','calc','ayanamsa','houses','housesTropical'];
    for(const k of required)if(typeof candidate?.[k]!=='function')throw new Error('Local WASM provider missing '+k);
    instance=candidate;
    ephemerisMode=instance.ephemerisMode||'LOCAL-SWIEPH-WASM';
    return instance;
  })();
  try{
    const value=await instancePromise;
    return await ensureRequestedEphemerisFiles(value,date);
  }catch(error){
    if(!instance)factoryPromise=null;
    throw error;
  }finally{
    instancePromise=null;
  }
}
// Synchronous access for already-initialized offline calculation modules.
export function getSweSync(){return instance;}
