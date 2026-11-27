/* Shared manual birth date/time format for SMV HOROSCOPE.
   User date input is day/month/year. Time accepts 24-hour HH:MM:SS
   or 12-hour hh:mm:ss AM/PM; all calculation paths receive 24-hour HH:MM:SS.
   ISO conversion is an internal calculation boundary, never an accepted UI date format. */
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
  const raw=String(value??'').trim().toUpperCase();
  const ampm=/^(\d{1,2}):([0-5]\d):([0-5]\d)\s*(AM|PM)$/.exec(raw);
  if(ampm){
    const hour=Number(ampm[1]);
    if(hour<1||hour>12)return '';
    const converted=(hour%12)+(ampm[4]==='PM'?12:0);
    return String(converted).padStart(2,'0')+':'+ampm[2]+':'+ampm[3];
  }
  const clock=/^(\d{2}):([0-5]\d):([0-5]\d)$/.exec(raw);
  if(!clock||Number(clock[1])>23)return '';
  return raw;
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
  const raw=String(value??'').toUpperCase();
  const suffixMatch=/([AP]M?)\s*$/.exec(raw);
  const suffix=suffixMatch?suffixMatch[1]:'';
  const timePart=(suffix?raw.slice(0,suffixMatch.index):raw).trimEnd();
  if(/[^0-9:]/.test(timePart))return raw;
  let formatted=timePart;
  if(!timePart.includes(':')){
    const digits=timePart.slice(0,6);
    formatted=digits;
    if(digits.length>2&&digits.length<=4)formatted=digits.slice(0,2)+':'+digits.slice(2);
    else if(digits.length>4)formatted=digits.slice(0,2)+':'+digits.slice(2,4)+':'+digits.slice(4);
  }
  if(suffix)formatted+=' '+suffix;
  return formatted;
}
