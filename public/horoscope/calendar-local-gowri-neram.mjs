// Local sunrise/sunset-based Gowri Nalla Neram for SMV CALENDAR.
// The eight Gowri periods divide the actual local daytime into eight equal parts.
// From each half-day, the first favourable period is retained after Rahu, Yamagandam
// and Gulikai are removed. This module does not use fixed clock-time tables.
const GOOD=new Set(['Amirdham','Dhanam','Uthi','Laabam','Sugam']);
const DAY=[
 ['Uthi','Amirdham','Rogam','Laabam','Dhanam','Sugam','Soram','Visham'],
 ['Amirdham','Visham','Rogam','Laabam','Dhanam','Sugam','Soram','Uthi'],
 ['Rogam','Laabam','Dhanam','Sugam','Soram','Uthi','Visham','Amirdham'],
 ['Laabam','Dhanam','Sugam','Soram','Visham','Uthi','Amirdham','Rogam'],
 ['Dhanam','Sugam','Soram','Uthi','Amirdham','Visham','Rogam','Laabam'],
 ['Sugam','Soram','Uthi','Visham','Amirdham','Rogam','Laabam','Dhanam'],
 ['Soram','Uthi','Visham','Amirdham','Rogam','Laabam','Dhanam','Sugam']
];
const LABELS={
 Amirdham:['Amirdham','அமிர்தம்'],Dhanam:['Dhanam','தனம்'],Uthi:['Uthi','உத்தி'],
 Laabam:['Laabam','லாபம்'],Sugam:['Sugam','சுகம்']
};
function subtractBad(startTs,endTs,bad){
 let pieces=[[startTs,endTs]];
 for(const interval of bad||[]){
  if(!Array.isArray(interval)||interval.length<2)continue;
  const [bs,be]=interval.map(Number);
  if(!Number.isFinite(bs)||!Number.isFinite(be)||be<=bs)continue;
  const next=[];
  for(const [a,b] of pieces){
   if(be<=a||bs>=b){next.push([a,b]);continue;}
   if(bs>a)next.push([a,Math.min(bs,b)]);
   if(be<b)next.push([Math.max(be,a),b]);
  }
  pieces=next;
 }
 return pieces.filter(([a,b])=>b-a>=2*60000);
}
export function calculateLocalGowriNallaNeram({sunriseTs,sunsetTs,weekday,bad=[]}={}){
 const day=DAY[Number(weekday)];
 const start=Number(sunriseTs),end=Number(sunsetTs);
 if(!day||!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return {available:false,windows:[]};
 const slot=(end-start)/8,windows=[];
 for(const [half,from,to] of [['morning',0,4],['afternoon',4,8]]){
  for(let index=from;index<to;index++){
   if(!GOOD.has(day[index]))continue;
   const a=Math.round(start+slot*index),b=Math.round(start+slot*(index+1));
   const available=subtractBad(a,b,bad);
   if(!available.length)continue;
   const [windowStart,windowEnd]=available[0];
   windows.push({half,period:day[index],periodLabel:LABELS[day[index]],startTs:windowStart,endTs:windowEnd});
   break;
  }
 }
 return {available:windows.length>0,windows};
}
