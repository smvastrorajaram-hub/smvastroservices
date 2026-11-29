// SMV CALENDAR - one shared caller for calendar-muhurta-worker.mjs (created on first use).
let worker=null,seq=0;const pending=new Map();
function start(){
 worker=new Worker(new URL('./calendar-muhurta-worker.mjs',import.meta.url),{type:'module'});
 worker.onmessage=({data})=>{const p=pending.get(data.id);if(!p)return;pending.delete(data.id);data.error?p.reject(new Error(data.error)):p.resolve(data.result);};
 worker.onerror=()=>{for(const p of pending.values())p.reject(new Error('Calendar engine unavailable'));pending.clear();try{worker.terminate();}catch(error){/* ignore */}worker=null;};
}
export function sideWorkerCall(kind,input){
 return new Promise((resolve,reject)=>{
  if(!worker)start();
  const id=++seq;pending.set(id,{resolve,reject});
  worker.postMessage({id,kind,input});
 });
}
