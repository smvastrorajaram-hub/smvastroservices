export function formatCalendarDate(value){
 const match=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
 return match?match[3]+'/'+match[2]+'/'+String(Number(match[1])).padStart(4,'0'):String(value||'');
}
export function parseCalendarDate(value){
 const match=String(value||'').trim().match(/^(\d{2})\/(\d{2})\/(\d{1,4})$/);
 if(!match)return null;
 const day=Number(match[1]),month=Number(match[2]),year=Number(match[3]);
 if(year<0||year>3000||month<1||month>12||day<1)return null;
 const leap=year%4===0&&(year%100!==0||year%400===0);
 const monthDays=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
 if(day>monthDays[month-1])return null;
 return String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
}
export function formatCalendarTime(value){
 const match=String(value||'').match(/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/);
 return match?match[1]+':'+match[2]+':'+(match[3]||'00'):'06:00:00';
}
export function parseCalendarTime(value){
 const match=String(value||'').trim().match(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/);
 return match?match[1]+':'+match[2]+':'+match[3]:null;
}

export function maskCalendarDate(value){
 const digits=String(value||'').replace(/\D/g,'').slice(0,8);
 return digits.slice(0,2)+(digits.length>2?'/'+digits.slice(2,4):'')+(digits.length>4?'/'+digits.slice(4,8):'');
}
export function maskCalendarTime(value){
 const digits=String(value||'').replace(/\D/g,'').slice(0,6);
 return digits.slice(0,2)+(digits.length>2?':'+digits.slice(2,4):'')+(digits.length>4?':'+digits.slice(4,6):'');
}

export function formatIsoCalendarDateParts(year,month,day){
 return String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
}
