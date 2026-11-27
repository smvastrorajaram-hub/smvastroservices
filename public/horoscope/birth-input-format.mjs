/* Shared manual birth date/time format for SMV HOROSCOPE.
   User date input is day/month/year. Time mode is explicitly selected as 24-HR
   or AM/PM; all calculation paths receive 24-hour HH:MM:SS.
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
  return String(day).padStart(2,'0')+'/'+String(month).padStart(2,'0')+'/'+String(year).padStart(year<1000?3:4,'0');
}
export function normalizeBirthTime(value,format='24',period='AM'){
  const raw=String(value??'').trim().toUpperCase();
  const legacy=/^(\d{1,2}):([0-5]\d):([0-5]\d)\s*(A\.?M\.?|P\.?M\.?)$/i.exec(raw);
  if(legacy){const hour=Number(legacy[1]),suffix=legacy[4].replace(/\./g,'').toUpperCase();if(hour<1||hour>12)return '';return String((hour%12)+(suffix==='PM'?12:0)).padStart(2,'0')+':'+legacy[2]+':'+legacy[3];}
  const clock=/^(\d{1,2}):([0-5]\d):([0-5]\d)$/.exec(raw);
  if(!clock)return '';
  const hour=Number(clock[1]);
  if(format==='12'){const suffix=String(period).replace(/\./g,'').toUpperCase();if(hour<1||hour>12||!['AM','PM'].includes(suffix))return '';return String((hour%12)+(suffix==='PM'?12:0)).padStart(2,'0')+':'+clock[2]+':'+clock[3];}
  if(clock[1].length!==2||hour>23)return '';
  return String(hour).padStart(2,'0')+':'+clock[2]+':'+clock[3];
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
  const suffixMatch=/([AP]\.?M\.?)\s*$/i.exec(raw);
  const suffix=suffixMatch?suffixMatch[1].replace(/\./g,'').toUpperCase():'';
  const timePart=(suffixMatch?raw.slice(0,suffixMatch.index):raw).trimEnd();
  if(/[^0-9:]/.test(timePart))return raw;
  // Strip typed separators and rebuild them progressively. This lets mobile
  // users enter six digits (HHMMSS) without the first inserted colon blocking
  // the second colon or preventing the seconds digits from being typed.
  const digits=timePart.replace(/:/g,'').slice(0,6);
  let formatted=digits;
  if(digits.length>2&&digits.length<=4)formatted=digits.slice(0,2)+':'+digits.slice(2);
  else if(digits.length>4)formatted=digits.slice(0,2)+':'+digits.slice(2,4)+':'+digits.slice(4);
  if(suffix)formatted+=' '+suffix;
  return formatted;
}
