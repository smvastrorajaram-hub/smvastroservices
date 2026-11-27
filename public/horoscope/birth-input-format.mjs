/* Shared strict manual birth date/time format for SMV HOROSCOPE.
   User input is day/month/year and 24-hour hour:minute:second only.
   ISO conversion is an internal calculation boundary, never an accepted UI format. */
export function normalizeBirthDate(value){
  const raw=String(value??'').trim();
  const m=/^(\d{2})\/(\d{2})\/(\d{3,4})$/.exec(raw);
  if(!m)return '';
  const day=Number(m[1]),month=Number(m[2]),year=Number(m[3]);
  if(!Number.isInteger(year)||year<600||year>2999)return '';
  const check=new Date(0);
  check.setUTCFullYear(year,month-1,day);
  if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)return '';
  return String(year)+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
}
export function normalizeBirthTime(value){
  const raw=String(value??'').trim();
  const m=/^(\d{2}):([0-5]\d):([0-5]\d)$/.exec(raw);
  if(!m)return '';
  const hour=Number(m[1]);
  return hour<=23?raw:'';
}
export function formatBirthDateEntry(value){
  const raw=String(value??'');
  if(/[^0-9/]/.test(raw))return raw;
  const digits=raw.replace(/\//g,'').slice(0,8);
  if(digits.length<=2)return digits;
  if(digits.length<=4)return digits.slice(0,2)+'/'+digits.slice(2);
  return digits.slice(0,2)+'/'+digits.slice(2,4)+'/'+digits.slice(4);
}
export function formatBirthTimeEntry(value){
  const raw=String(value??'');
  if(/[^0-9:]/.test(raw))return raw;
  const digits=raw.replace(/:/g,'').slice(0,6);
  if(digits.length<=2)return digits;
  if(digits.length<=4)return digits.slice(0,2)+':'+digits.slice(2);
  return digits.slice(0,2)+':'+digits.slice(2,4)+':'+digits.slice(4);
}
