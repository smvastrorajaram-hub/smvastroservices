import './offline-engine.mjs?v=20261121-p2-yoga-localization-v3';
const full=globalThis.SMVOfflineEngine?.full;

self.addEventListener('message',async event=>{
  const data=event?.data||{},id=Number(data.id);
  if(!Number.isSafeInteger(id)||!data.body)return;
  try{
    if(typeof full!=='function')throw new Error('The offline Horoscope engine did not initialize in the worker.');
    const result=await full(data.body);
    if(result?.ok===true&&result?.meta?.complete===true){
      result.__smvPrecomputedLanguage=data.body.language==='en'?'en':'ta';
      self.postMessage({id,ok:true,result});
    }else{
      self.postMessage({id,ok:false,error:result?.error||'Full Horoscope calculation did not complete.'});
    }
  }catch(error){
    self.postMessage({id,ok:false,error:String(error?.message||error||'Full Horoscope worker failed.')});
  }
});
