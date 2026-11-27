/* Shared manual birth date/time entry normalization for SMV HOROSCOPE. */
export function normalizeBirthDate(value){
  const raw=String(value??'').trim();
  let year,month,day,m;
  if((m=raw.match(/^(\d{4})-(\d{2})-(\d{2})$/))){
    year=Number(m[1]);month=Number(m[2]);day=Number(m[3]);
  }else if((m=raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/))){
    day=Number(m[1]);month=Number(m[2]);year=Number(m[3]);
  }else{
    return '';
  }
  if(!Number.isInteger(year)||year<600||year>2999||!Number.isInteger(month)||!Number.isInteger(day))return '';
  const check=new Date(Date.UTC(year,month-1,day));
  if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)return '';
  return String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
}
export function normalizeBirthTime(value){
  const raw=String(value??'').trim();
  let m=raw.match(/^(\d{1,2}):([0-5]\d):([0-5]\d)$/);
  if(m){
    const hour=Number(m[1]);
    return hour<=23?String(hour).padStart(2,'0')+':'+m[2]+':'+m[3]:'';
  }
  m=raw.match(/^(\d{1,2})[.:]([0-5]\d):([0-5]\d)\s*(AM|PM)$/i);
  if(!m)return '';
  let hour=Number(m[1]);
  if(hour<1||hour>12)return '';
  const ap=m[4].toUpperCase();
  if(ap==='AM')hour=hour===12?0:hour;
  else hour=hour===12?12:hour+12;
  return String(hour).padStart(2,'0')+':'+m[2]+':'+m[3];
}

export function formatBirthDateEntry(value){
  const raw=String(value??'').trim();
  if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw;
  const digits=raw.replace(/\D/g,'').slice(0,8);
  if(digits.length<=2)return digits;
  if(digits.length<=4)return digits.slice(0,2)+'/'+digits.slice(2);
  return digits.slice(0,2)+'/'+digits.slice(2,4)+'/'+digits.slice(4);
}
export function formatBirthTimeEntry(value){
  const raw=String(value??'').trim();
  if(/^\d{1,2}[.:]\d{2}:\d{2}\s*(?:AM|PM)$/i.test(raw))return raw.toUpperCase();
  const digits=raw.replace(/\D/g,'').slice(0,6);
  if(digits.length<=2)return digits;
  if(digits.length<=4)return digits.slice(0,2)+':'+digits.slice(2);
  return digits.slice(0,2)+':'+digits.slice(2,4)+':'+digits.slice(4);
}
