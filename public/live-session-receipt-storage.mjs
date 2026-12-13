const DB_NAME='smv-astro-live-receipts';
const STORE_NAME='receipts';
const DB_VERSION=1;

function openReceiptDatabase(){
  return new Promise((resolve,reject)=>{
    if(typeof indexedDB==='undefined'){
      reject(new Error('IndexedDB is unavailable.'));
      return;
    }
    const request=indexedDB.open(DB_NAME,DB_VERSION);
    request.onupgradeneeded=()=>{
      const database=request.result;
      if(!database.objectStoreNames.contains(STORE_NAME)){
        database.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||new Error('Unable to open receipt storage.'));
    request.onblocked=()=>reject(new Error('Receipt storage upgrade is blocked.'));
  });
}

function validReceiptId(id){
  const value=String(id??'').trim();
  if(!/^[A-Za-z0-9_-]{1,180}$/.test(value))throw new Error('Invalid Live Session receipt ID.');
  return value;
}

export async function saveLiveReceipt(id,html,createdAtMs=Date.now()){
  const safeId=validReceiptId(id);
  if(typeof html!=='string'||!/^\\s*<html[\\s>]/i.test(html))throw new Error('Invalid Live Session receipt document.');
  const database=await openReceiptDatabase();
  return new Promise((resolve,reject)=>{
    const transaction=database.transaction(STORE_NAME,'readwrite');
    const store=transaction.objectStore(STORE_NAME);
    store.put({id:safeId,createdAtMs:Number(createdAtMs)||Date.now(),html},safeId);
    transaction.oncomplete=()=>{database.close();resolve(true);};
    transaction.onerror=()=>{const error=transaction.error;database.close();reject(error||new Error('Unable to save Live Session receipt.'));};
    transaction.onabort=()=>{const error=transaction.error;database.close();reject(error||new Error('Live Session receipt save was aborted.'));};
  });
}

export async function loadLiveReceipt(id){
  const safeId=validReceiptId(id);
  const database=await openReceiptDatabase();
  return new Promise((resolve,reject)=>{
    const transaction=database.transaction(STORE_NAME,'readonly');
    const request=transaction.objectStore(STORE_NAME).get(safeId);
    request.onsuccess=()=>resolve(request.result||null);
    request.onerror=()=>reject(request.error||new Error('Unable to read Live Session receipt.'));
    transaction.oncomplete=()=>database.close();
    transaction.onerror=()=>{const error=transaction.error;database.close();reject(error||new Error('Unable to read Live Session receipt.'));};
  });
}

export async function removeLiveReceipt(id){
  const safeId=validReceiptId(id);
  const database=await openReceiptDatabase();
  return new Promise((resolve,reject)=>{
    const transaction=database.transaction(STORE_NAME,'readwrite');
    transaction.objectStore(STORE_NAME).delete(safeId);
    transaction.oncomplete=()=>{database.close();resolve(true);};
    transaction.onerror=()=>{const error=transaction.error;database.close();reject(error||new Error('Unable to remove Live Session receipt.'));};
    transaction.onabort=()=>{const error=transaction.error;database.close();reject(error||new Error('Live Session receipt removal was aborted.'));};
  });
}
