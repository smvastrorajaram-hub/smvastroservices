/* SMV HOROSCOPE strict browser-only calculation boot.
   Horoscope/Advanced/Marriage/Transit/Panchang/Place Search never probe a server.
   Login/Register/Logout remains a separate online authentication concern.
   Every startup import is labelled so the original failing module is observable. */
const SMV_ENGINE_IMPORTS=[
  {stage:'offline-engine',url:'./offline/offline-engine.mjs?v=20261201-maandi-midpoint-upagraha-solar-seconds-v1'},
  {stage:'place-search',url:'./offline/places/place-search.mjs'},
  {stage:'swiss-vedic',url:'./offline/swiss_vedic.browser.mjs'},
  {stage:'transit-panchang',url:'./offline/transit_panchang.browser.mjs'}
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
  // These entry modules have independent roots and share their transitive ESM
  // dependencies through the browser module registry. Start them together so
  // network/parse work overlaps; publish the public API only when all are ready.
  const [engine,places,swiss,tp]=await Promise.all(
    SMV_ENGINE_IMPORTS.map(importEngineModule)
  );
  window.SMVOffline={full:engine.full,searchPlaces:places.searchPlaces,calculateSwiss:swiss.calculateSwiss,panchang:tp.panchang,transit:tp.transit};
  window.__SMV_ENGINE_MODE__='offline';
  window.dispatchEvent(new CustomEvent('smv:engine-mode',{detail:{mode:'offline'}}));
  return 'offline';
})();
