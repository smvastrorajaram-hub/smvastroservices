import { loadLiveReceipt, removeLiveReceipt } from './live-session-receipt-storage.mjs?v=20261214-live-session-receipt-idb-v1';

const loading=document.getElementById('liveReceiptLoading');
const sessionId=String(new URLSearchParams(location.search).get('session')||'').trim();
const RECEIPT_TTL_MS=5*60*1000;
const isReceiptHtml=value=>typeof value==='string'&&/^\\s*<html[\\s>]/i.test(value);
const showError=message=>{
  if(loading)loading.innerHTML='<h1>SMV ASTRO Receipt</h1><p>'+message+'</p><p>Return to the Dashboard and open the ended Live Session again.</p>';
};

async function openReceipt(){
  if(!/^[A-Za-z0-9_-]{1,180}$/.test(sessionId)){
    showError('The Live Session receipt link is invalid or incomplete.');
    return;
  }
  const key='smv_live_receipt_'+sessionId;
  let receipt='';
  try{
    receipt=sessionStorage.getItem(key)||'';
    sessionStorage.removeItem(key);
  }catch(error){
    receipt='';
  }

  // IndexedDB is origin-scoped (unlike sessionStorage) and is the primary
  // handoff for the full-page navigation. Only this session's record is read.
  let indexedRecord=null;
  if(!isReceiptHtml(receipt)){
    try{
      indexedRecord=await loadLiveReceipt(sessionId);
      const age=Date.now()-Number(indexedRecord?.createdAtMs);
      if(Number.isFinite(age)&&age>=0&&age<=RECEIPT_TTL_MS&&isReceiptHtml(indexedRecord?.html)){
        receipt=indexedRecord.html;
      }else if(indexedRecord){
        await removeLiveReceipt(sessionId);
      }
    }catch(error){
      indexedRecord=null;
    }
  }

  // Backward-compatible receipt-scoped localStorage fallback for older app versions.
  if(!isReceiptHtml(receipt)){
    try{
      const raw=localStorage.getItem(key)||'';
      localStorage.removeItem(key);
      const saved=JSON.parse(raw);
      const age=Date.now()-Number(saved?.createdAtMs);
      if(Number.isFinite(age)&&age>=0&&age<=RECEIPT_TTL_MS&&isReceiptHtml(saved?.html)){
        receipt=saved.html;
      }
    }catch(error){
      receipt='';
    }
  }

  if(!isReceiptHtml(receipt)){
    showError('The receipt data is unavailable or has expired. Return to the Dashboard and open the ended Live Session again.');
    return;
  }

  try{sessionStorage.removeItem(key);}catch(error){}
  try{localStorage.removeItem(key);}catch(error){}
  try{await removeLiveReceipt(sessionId);}catch(error){}
  history.replaceState(null,'',location.pathname);
  document.open();
  document.write(receipt);
  document.close();
}

openReceipt().catch(()=>showError('The receipt data could not be opened. Return to the Dashboard and open the ended Live Session again.'));
