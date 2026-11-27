/* SMV HOROSCOPE strict browser-only calculation boot.
   Horoscope/Advanced/Marriage/Transit/Panchang/Place Search never probe a server.
   Login/Register/Logout remains a separate online authentication concern.
   Every startup import is labelled so the original failing module is observable. */
const SMV_ENGINE_IMPORTS=[
  {stage:'offline-engine',url:'./offline/offline-engine.mjs?v=20261128-precomputed-chart-reuse-v1'},
  {stage:'place-search',url:'./offline/places/place-search.mjs'},
  {stage:'swiss-vedic',url:'./offline/swiss_vedic.browser.mjs?v=20261128-dmy-hms-swiss-runtime-v6'},
  {stage:'transit-panchang',url:'./offline/transit_panchang.browser.mjs?v=20261128-dmy-hms-panchang-v5'}
];
async function importEngineModule(entry){
  const resolvedUrl=new URL(entry.url,import.meta.url).href;
  try{return await import(entry.url);}
  catch(cause){
    const detail={stage:entry.stage,requestedUrl:resolvedUrl,errorName:String(cause?.name||'Error'),errorMessage:String(cause?.message||cause||'Unknown module import failure'),causeStack:String(cause?.stack||'')};
    window.__SMV_ENGINE_BOOT_FAILURE__=detail;
    console.error('SMV HOROSCOPE engine module import failed:',detail,cause);
    const failure=new Error('SMV HOROSCOPE engine bootstrap failed at '+entry.stage+' ('+resolvedUrl+'): '+detail.errorName+': '+detail.errorMessage);
    failure.name='SMVEngineBootstrapError';failure.stage=entry.stage;failure.url=resolvedUrl;failure.cause=cause;
    throw failure;
  }
}
window.__SMV_ENGINE_BOOT_FAILURE__=null;
window.SMVEngineReady=(async()=>{
  const engine=await importEngineModule(SMV_ENGINE_IMPORTS[0]);
  const places=await importEngineModule(SMV_ENGINE_IMPORTS[1]);
  const swiss=await importEngineModule(SMV_ENGINE_IMPORTS[2]);
  try{
    if(typeof swiss.initializeSwissEphemeris!=='function')throw new Error('Swiss Ephemeris module does not expose initializeSwissEphemeris().');
    await swiss.initializeSwissEphemeris();
  }catch(cause){
    const entry=SMV_ENGINE_IMPORTS[2],resolvedUrl=new URL(entry.url,import.meta.url).href;
    const detail={stage:'swiss-wasm-initialize',requestedUrl:resolvedUrl,errorName:String(cause?.name||'Error'),errorMessage:String(cause?.message||cause||'Unknown Swiss WASM initialization failure'),causeStack:String(cause?.stack||'')};
    window.__SMV_ENGINE_BOOT_FAILURE__=detail;
    console.error('SMV HOROSCOPE Swiss WASM initialization failed:',detail,cause);
    const failure=new Error('SMV HOROSCOPE engine bootstrap failed at swiss-wasm-initialize ('+resolvedUrl+'): '+detail.errorName+': '+detail.errorMessage);
    failure.name='SMVEngineBootstrapError';failure.stage=detail.stage;failure.url=resolvedUrl;failure.cause=cause;
    throw failure;
  }
  const tp=await importEngineModule(SMV_ENGINE_IMPORTS[3]);
  window.SMVOffline={full:engine.full,searchPlaces:places.searchPlaces,calculateSwiss:swiss.calculateSwiss,panchang:tp.panchang,transit:tp.transit};
  window.__SMV_ENGINE_MODE__='offline';
  window.dispatchEvent(new CustomEvent('smv:engine-mode',{detail:{mode:'offline'}}));
  return 'offline';
})();
