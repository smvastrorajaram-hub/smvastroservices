/* Turns browser date/time birth fields into typed DD/MM/YYYY (years 1-3599) and 24-hour HH:MM:SS text fields.
   input.value still reads and writes ISO YYYY-MM-DD / HH:MM[:SS], so the code using these fields is unchanged. */
(()=>{
  const DATE_IDS=['bDate','gDate','privateConsultBirthDate','birthDate','smvLiveBirthDate','smvCallBookingBirthDate','smvPrivateChatBirthDate','wbDate'];
  const TIME_IDS=['bTime','gTime','privateConsultBirthTime','birthTime','smvLiveBirthTime','smvCallBookingBirthTime','smvPrivateChatBirthTime','wbTime'];
  const native=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  const pad=(n,w=2)=>String(n).padStart(w,'0');
  const dateToIso=text=>{
    const m=String(text).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{1,4})$/);if(!m)return '';
    const d=Number(m[1]),mo=Number(m[2]),y=Number(m[3]),c=new Date(0);c.setUTCFullYear(y,mo-1,d);
    if(y<1||y>3599||c.getUTCFullYear()!==y||c.getUTCMonth()!==mo-1||c.getUTCDate()!==d)return '';
    return pad(y,4)+'-'+pad(mo)+'-'+pad(d);
  };
  const isoToDate=iso=>{const m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?m[3]+'/'+m[2]+'/'+m[1]:String(iso||'');};
  const timeToValue=text=>{
    const m=String(text).trim().match(/^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/);
    return m?pad(m[1])+':'+m[2]+(m[3]&&m[3]!=='00'?':'+m[3]:''):'';
  };
  const mask=(text,groups,separator)=>{
    let digits=text.replace(/\D/g,''),out='';
    for(const size of groups){if(!digits)break;out+=(out?separator:'')+digits.slice(0,size);digits=digits.slice(size);}
    return out;
  };
  function upgrade(input,isDate){
    if(!input||input.dataset.smvBirthInput)return;
    input.dataset.smvBirthInput='1';
    const initial=input.value;
    input.type='text';input.inputMode='numeric';input.autocomplete='off';
    input.removeAttribute('max');input.removeAttribute('min');
    input.placeholder=isDate?'DD/MM/YYYY':'HH:MM:SS (24 hrs)';
    input.maxLength=isDate?10:8;
    input.pattern=isDate?'\\d{1,2}/\\d{1,2}/\\d{1,4}':'([01]?\\d|2[0-3]):[0-5]\\d(:[0-5]\\d)?';
    Object.defineProperty(input,'value',{configurable:true,
      get(){const text=native.get.call(this);return isDate?dateToIso(text):timeToValue(text);},
      set(v){native.set.call(this,isDate?isoToDate(v):String(v||''));}});
    input.value=initial;
    input.addEventListener('input',event=>{
      if(String(event.inputType||'').startsWith('delete'))return;
      const text=native.get.call(input),next=mask(text,isDate?[2,2,4]:[2,2,2],isDate?'/':':');
      if(next!==text&&input.selectionStart===text.length)native.set.call(input,next);
    },true);
  }
  const scan=()=>{
    DATE_IDS.forEach(id=>upgrade(document.getElementById(id),true));
    TIME_IDS.forEach(id=>upgrade(document.getElementById(id),false));
  };
  new MutationObserver(scan).observe(document.documentElement,{childList:true,subtree:true});
  scan();
})();
