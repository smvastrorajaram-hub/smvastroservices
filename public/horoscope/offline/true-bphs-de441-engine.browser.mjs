/**
 * DE441 BPHS SHADBALA — production browser engine.
 *
 * Primary online path: JPL DE441 geometric barycentric state vectors.
 * Offline/provider-failure fallback is selected by server-wrapper and uses
 * the local Swiss .se1 engine. This module itself never falls back.
 *
 * The BPHS component assembly is identical in both engines. The astronomical
 * provider is the only selected-path difference.
 */
import { getSwe } from './wasm-provider.mjs';
import { offsetMinutesAt } from './places/timezone.mjs';
import { fetchDe441BarycentricStates } from '../de441-bphs/de441-horizons-provider.browser.mjs';
import { calculateDe441CheshtaInputs } from '../de441-bphs/de441-unified-bphs-cheshta.mjs';
import {
  SHADBALA_NATURAL, sthanaClassical, pakshaBala, ayanaBala,
  drikBalaClassical, traditionalAharganaLords,
  bphsHoraIndexFromSunriseInterval, BPHS_SHADBALA_REQUIRED_VIRUPA
} from './true-bphs-components.browser.mjs';
import { bphsCheshtaFromOrbitalElements, bphsGmstDegrees } from './bphs-swiss-solar-cheshta.browser.mjs';
import { bphsGrahaYuddhaFromBaselines } from './bphs-shadbala-rectification.browser.mjs';
import { resolveBphsGrahaYuddha } from './bphs-graha-yuddha.browser.mjs';
import { effectiveLahiriSiderealOffsetDegrees } from './effective-lahiri-frame.browser.mjs';

const FRAME_ID='DE441_GEOMETRIC_MEAN_ECLIPTIC_OF_DATE_EFFECTIVE_LAHIRI_V1';
const EQUATORIAL_FRAME_ID='DE441_GEOMETRIC_EQUATORIAL_OF_DATE_V1';
const YEAR_MIN=600,YEAR_MAX=2999,DAY_MS=86400000,JD_UNIX_EPOCH=2440587.5;
const RAD=Math.PI/180,DEG=180/Math.PI,SOLAR_HORIZON_DEGREES=-0.8333;
const BODY_ROWS=Object.freeze([
 ['சூரியன்','Sun'],['சந்திரன்','Moon'],['செவ்வாய்','Mars'],
 ['புதன்','Mercury'],['குரு','Jupiter'],['சுக்கிரன்','Venus'],['சனி','Saturn']
]);
const BPHS_PLANETS=Object.freeze(BODY_ROWS.map(x=>x[0]));
const REQUIRED=BPHS_SHADBALA_REQUIRED_VIRUPA;
const DIG_IDEAL_HOUSE=Object.freeze({
 'சூரியன்':10,'செவ்வாய்':10,'சந்திரன்':4,'சுக்கிரன்':4,
 'குரு':1,'புதன்':1,'சனி':7
});
const DAYTIME_GRAHAS=new Set(['சூரியன்','குரு','சுக்கிரன்']);
const HORA_ORDER=Object.freeze(['சூரியன்','சுக்கிரன்','புதன்','சந்திரன்','சனி','குரு','செவ்வாய்']);
const TRIBHAGA_DAY=Object.freeze(['புதன்','சூரியன்','சனி']);
const TRIBHAGA_NIGHT=Object.freeze(['சந்திரன்','சுக்கிரன்','செவ்வாய்']);
const norm360=x=>((x%360)+360)%360;
const norm24=x=>((x%24)+24)%24;
const signedAngle=(a,b)=>((a-b+540)%360)-180;
const circularDistance=(a,b)=>Math.abs(signedAngle(a,b));
const round3=x=>Math.round((x+Number.EPSILON)*1000)/1000;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const norm3=v=>Math.hypot(v[0],v[1],v[2]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const addScaled=(a,b,s)=>a.map((x,i)=>x+b[i]*s);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function fail(message){throw new Error('[DE441_BPHS_SHADBALA] '+message);}

function validateCivilInput({date,time,latitude,longitude,timeZone,utcOffsetMinutes}={}){
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date||''));
 const clock=/^(\d{2}):([0-5]\d)$/.exec(String(time||''));
 if(!match||!clock)throw new RangeError('Birth date YYYY-MM-DD and local time HH:mm are required');
 const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
 const hour=Number(clock[1]),minute=Number(clock[2]);
 const civil=new Date(Date.UTC(year,month-1,day));
 if(year<YEAR_MIN||year>YEAR_MAX||civil.getUTCFullYear()!==year||
    civil.getUTCMonth()!==month-1||civil.getUTCDate()!==day)
  throw new RangeError('DE441 BPHS Shadbala supports Gregorian civil years 600–2999');
 if(hour>23)throw new RangeError('Birth time hour must be 00–23');
 if(!finite(latitude)||latitude< -90||latitude>90||
    !finite(longitude)||longitude< -180||longitude>180)
  throw new RangeError('Finite latitude and east-positive longitude are required');
 let offset=utcOffsetMinutes;
 if(!finite(offset)){
  if(typeof timeZone!=='string'||!timeZone.trim())throw new TypeError('Supply an IANA timeZone or exact utcOffsetMinutes');
  offset=offsetMinutesAt(timeZone,date,time);
 }
 if(!finite(offset)||Math.abs(offset)>14*60)throw new RangeError('UTC offset is outside the supported civil-time range');
 const utcMs=Date.UTC(year,month-1,day,hour,minute)-offset*60000;
 return Object.freeze({year,date,time,hour,minute,latitude,longitude,timeZone:timeZone||null,
  utcOffsetMinutes:offset,utcMs,jdUtc:utcMs/DAY_MS+JD_UNIX_EPOCH});
}
function ttToTdb(jdTt){
 const t=(jdTt-2451545)/36525,g=(357.53+35999.05034*t)*RAD;
 return jdTt+(0.001657*Math.sin(g)+0.000022*Math.sin(2*g))/86400;
}
function previousCivilDate(date){
 const [y,m,d]=date.split('-').map(Number);
 return new Date(Date.UTC(y,m-1,d)-DAY_MS).toISOString().slice(0,10);
}
function vectorLongitude(v){return norm360(Math.atan2(v[1],v[0])*DEG);}
function vectorLatitude(v){
 const r=norm3(v);if(!(r>0))throw new RangeError('DE441 geocentric vector has zero length');
 return Math.asin(Math.max(-1,Math.min(1,v[2]/r)))*DEG;
}
function equatorialFromEcliptic(v,obliquity){
 const c=Math.cos(obliquity),s=Math.sin(obliquity);
 return [v[0],v[1]*c-v[2]*s,v[1]*s+v[2]*c];
}
function vectorDeclination(v,obliquity){
 const q=equatorialFromEcliptic(v,obliquity);
 return Math.atan2(q[2],Math.hypot(q[0],q[1]))*DEG;
}
function vectorRightAscension(v,obliquity){
 const q=equatorialFromEcliptic(v,obliquity);
 return norm360(Math.atan2(q[1],q[0])*DEG);
}
function longitudeSpeed(position,velocity){
 const den=position[0]*position[0]+position[1]*position[1];
 if(!(den>0))throw new RangeError('DE441 longitude speed has a singular projection');
 return (position[0]*velocity[1]-position[1]*velocity[0])/den*DEG;
}
function geocentricState(states,name){
 return {position:sub(states[name].positionAu,states.Earth.positionAu),
  velocity:sub(states[name].velocityAuPerDay,states.Earth.velocityAuPerDay)};
}
function nodeState(states,muSun){
 const moon=geocentricState(states,'Moon');
 const h=cross(moon.position,moon.velocity);
 const n=[-h[1],h[0],0],nLength=Math.hypot(n[0],n[1]);
 if(nLength<1e-16)throw new RangeError('DE441 lunar orbital node is degenerate');
 // Differentiate h=r×v with DE441's geocentric lunar acceleration.
 // Earth attraction plus the Sun's differential tidal acceleration.
 const muEarth=398600.435507*86400*86400/Math.pow(149597870.7,3);
 const earthHelio=sub(states.Earth.positionAu,states.Sun.positionAu);
 const moonHelio=sub(states.Moon.positionAu,states.Sun.positionAu);
 const r=moon.position,rl=norm3(r),re=norm3(earthHelio),rm=norm3(moonHelio);
 const earthAcc=r.map(x=>-muEarth*x/Math.pow(rl,3));
 const sunAcc=earthHelio.map((x,i)=>muSun*(x/Math.pow(re,3)-moonHelio[i]/Math.pow(rm,3)));
 const acceleration=earthAcc.map((x,i)=>x+sunAcc[i]);
 const hDot=cross(r,acceleration);
 const nDot=[-hDot[1],hDot[0],0];
 const speed=(n[0]*nDot[1]-n[1]*nDot[0])/(nLength*nLength)*DEG;
 return {longitude:vectorLongitude(n),speed,eclipticLatitude:0};
}
function createPlanetRows(states,ayanamsa,ayanamsaRate,epochJdUt,obliquity,muSun){
 const rows=BODY_ROWS.map(([name,english])=>{
  const state=geocentricState(states,english),tropical=vectorLongitude(state.position);
  const longitude=norm360(tropical-ayanamsa);
  const speed=longitudeSpeed(state.position,state.velocity)-ayanamsaRate;
  const latitude=vectorLatitude(state.position),declination=vectorDeclination(state.position,obliquity);
  return {name,englishName:english,longitude,speed,eclipticLatitude:latitude,bhava:null,
   retrograde:speed<0,tropicalGeometricTrueLongitude:tropical,tropicalGeometricLatitude:latitude,
   referenceFrameId:FRAME_ID,longitudeFrameId:FRAME_ID,speedFrameId:FRAME_ID,
   eclipticLatitudeFrameId:FRAME_ID,epochJdUt,epochJdTdb:states.epochTdbJd,
   positionSource:'JPL DE441 geometric barycentric state vector; planet-system centre minus Earth; no light-time or aberration'};
 });
 const node=nodeState(states,muSun),rahu=norm360(node.longitude-ayanamsa),rahuSpeed=node.speed-ayanamsaRate;
 rows.push({name:'ராகு',englishName:'Mean orbital node',longitude:rahu,speed:rahuSpeed,
  eclipticLatitude:0,bhava:null,retrograde:rahuSpeed<0,nodeModel:'DE441_LUNAR_ORBITAL_NODE',
  referenceFrameId:FRAME_ID,longitudeFrameId:FRAME_ID,speedFrameId:FRAME_ID,
  eclipticLatitudeFrameId:FRAME_ID,epochJdUt,epochJdTdb:states.epochTdbJd,
  positionSource:'DE441 geometric Moon/Earth state vectors; instantaneous lunar orbital-plane ascending node'});
 rows.push({name:'கேது',englishName:'Descending orbital node',longitude:norm360(rahu+180),
  speed:rahuSpeed,eclipticLatitude:0,bhava:null,retrograde:rahuSpeed<0,nodeModel:'DE441_LUNAR_ORBITAL_NODE',
  referenceFrameId:FRAME_ID,longitudeFrameId:FRAME_ID,speedFrameId:FRAME_ID,
  eclipticLatitudeFrameId:FRAME_ID,epochJdUt,epochJdTdb:states.epochTdbJd,
  positionSource:'DE441 ascending node + 180 degrees; same-epoch Lahiri frame'});
 return {rows,declinations:Object.fromEntries(BODY_ROWS.map(([name,english])=>{
  return [name,vectorDeclination(geocentricState(states,english).position,obliquity)];
 }))};
}
function midpointArc(a,b){return norm360(a+norm360(b-a)/2);}
function createSripatiCusps(madhya){
 if(!Array.isArray(madhya)||madhya.length!==12||madhya.some(x=>!finite(x)))
  throw new TypeError('DE441 Porphyry cusp construction requires twelve finite cusps');
 return {madhya:madhya.map(norm360),
  arambha:madhya.map((current,index)=>midpointArc(madhya[(index+11)%12],current))};
}
function createPorphyryCusps(ascendant,midheaven){
 const ic=norm360(midheaven+180),desc=norm360(ascendant+180);
 const third=(start,end,fraction)=>norm360(start+norm360(end-start)*fraction);
 return [ascendant,third(ascendant,ic,1/3),third(ascendant,ic,2/3),ic,
  third(ic,desc,1/3),third(ic,desc,2/3),desc,
  third(desc,midheaven,1/3),third(desc,midheaven,2/3),midheaven,
  third(midheaven,ascendant,1/3),third(midheaven,ascendant,2/3)];
}
function calculateAscendantAndMc(jdUt,latitude,longitude,obliquity,ayanamsa){
 const theta=norm360(bphsGmstDegrees(jdUt)+longitude)*RAD,phi=latitude*RAD;
 const ascTropical=norm360(Math.atan2(Math.cos(theta),
  -(Math.sin(theta)*Math.cos(obliquity)+Math.tan(phi)*Math.sin(obliquity)))*DEG);
 const mcTropical=norm360(Math.atan2(Math.sin(theta),Math.cos(theta)*Math.cos(obliquity))*DEG);
 return {ascendant:norm360(ascTropical-ayanamsa),midheaven:norm360(mcTropical-ayanamsa),
  tropicalAscendant:ascTropical,tropicalMidheaven:mcTropical};
}
function housePlacement(longitude,arambhaCusps){
 const x=norm360(longitude);
 for(let i=0;i<12;i++)if(circularDistance(x,arambhaCusps[i])<=1e-7)return null;
 for(let i=0;i<12;i++){
  const start=arambhaCusps[i],end=arambhaCusps[(i+1)%12];
  const span=norm360(end-start),position=norm360(x-start);
  if(position<(span<1e-10?360:span))return i+1;
 }
 return null;
}
function solarStateAt(jdUt,birthJdUt,sunState,obliquity){
 const delta=jdUt-birthJdUt;
 const position=addScaled(sunState.position,sunState.velocity,delta);
 return {rightAscension:vectorRightAscension(position,obliquity),
  declination:vectorDeclination(position,obliquity)};
}
function solarAltitude(jdUt,latitude,longitude,rightAscension,declination){
 const hourAngle=signedAngle(norm360(bphsGmstDegrees(jdUt)+longitude),rightAscension)*RAD;
 const phi=latitude*RAD,delta=declination*RAD;
 const sine=Math.sin(phi)*Math.sin(delta)+Math.cos(phi)*Math.cos(delta)*Math.cos(hourAngle);
 return Math.asin(Math.max(-1,Math.min(1,sine)))*DEG;
}
function rootSolarCrossing(a,b,rising,birth,sunState,obliquity){
 let lo=a,hi=b;
 for(let i=0;i<36;i++){
  const mid=(lo+hi)/2,sun=solarStateAt(mid,birth.jdUt,sunState,obliquity);
  const value=solarAltitude(mid,birth.latitude,birth.longitude,sun.rightAscension,sun.declination)-SOLAR_HORIZON_DEGREES;
  if((rising&&value>=0)||(!rising&&value<=0))hi=mid;else lo=mid;
 }
 return (lo+hi)/2;
}
function findSolarEvents(birth,sunState,obliquity){
 const start=birth.jdUt-1.55,stop=birth.jdUt+1.55,step=20/1440,events=[];
 let prevJd=start,prevSun=solarStateAt(start,birth.jdUt,sunState,obliquity);
 let prev=solarAltitude(start,birth.latitude,birth.longitude,prevSun.rightAscension,prevSun.declination)-SOLAR_HORIZON_DEGREES;
 for(let jd=start+step;jd<=stop+step/2;jd+=step){
  const currentJd=Math.min(jd,stop),sun=solarStateAt(currentJd,birth.jdUt,sunState,obliquity);
  const current=solarAltitude(currentJd,birth.latitude,birth.longitude,sun.rightAscension,sun.declination)-SOLAR_HORIZON_DEGREES;
  if(prev<0&&current>=0)events.push({kind:'sunrise',jdUt:rootSolarCrossing(prevJd,currentJd,true,birth,sunState,obliquity)});
  else if(prev>0&&current<=0)events.push({kind:'sunset',jdUt:rootSolarCrossing(prevJd,currentJd,false,birth,sunState,obliquity)});
  prevJd=currentJd;prev=current;if(currentJd>=stop)break;
 }
 return events.sort((a,b)=>a.jdUt-b.jdUt);
}
function calculateTemporalContext(birth,sunState,obliquity){
 const events=findSolarEvents(birth,sunState,obliquity);
 const rises=events.filter(x=>x.kind==='sunrise'),sets=events.filter(x=>x.kind==='sunset');
 const lastRise=rises.filter(x=>x.jdUt<=birth.jdUt).at(-1),nextRise=rises.find(x=>x.jdUt>birth.jdUt);
 if(!lastRise||!nextRise)fail('DE441 sunrise could not bracket the birth instant; polar no-rise dates are withheld');
 const sunset=sets.find(x=>x.jdUt>lastRise.jdUt&&x.jdUt<nextRise.jdUt);
 if(!sunset)fail('DE441 sunset could not be found between consecutive sunrises');
 const day=birth.jdUt>=lastRise.jdUt&&birth.jdUt<sunset.jdUt;
 const horaStep=bphsHoraIndexFromSunriseInterval(birth.jdUt,lastRise.jdUt,nextRise.jdUt);
 const solarCalendarDay=day||birth.jdUt>=sunset.jdUt?birth.date:previousCivilDate(birth.date);
 const owners=traditionalAharganaLords(solarCalendarDay);
 const tribhagaIndex=day
  ?Math.max(0,Math.min(2,Math.floor(3*(birth.jdUt-lastRise.jdUt)/(sunset.jdUt-lastRise.jdUt))))
  :Math.max(0,Math.min(2,Math.floor(3*(birth.jdUt-sunset.jdUt)/(nextRise.jdUt-sunset.jdUt))));
 const sun=solarStateAt(birth.jdUt,birth.jdUt,sunState,obliquity);
 const hourAngle=signedAngle(norm360(bphsGmstDegrees(birth.jdUt)+birth.longitude),sun.rightAscension);
 const apparentSolarHour=norm24(12+hourAngle/15);
 const horaLord=HORA_ORDER[(HORA_ORDER.indexOf(owners.dinaLord)+horaStep)%7];
 const tribhagaLord=(day?TRIBHAGA_DAY:TRIBHAGA_NIGHT)[tribhagaIndex];
 return Object.freeze({
  solarCalendarDay,day,night:!day,tribhagaIndex,horaStep,apparentSolarHour,
  abdaLord:owners.abdaLord,masaLord:owners.masaLord,dinaLord:owners.dinaLord,
  abdaMasaEpochVerified:owners.abdaMasaEpochVerified,abdaMasaEpochStatus:owners.abdaMasaEpochStatus,
  aharganaEpochAnchor:owners.aharganaEpochAnchor,aharganaAnchorDate:owners.aharganaAnchorDate,
  horaLord,tribhagaLord,ahargana:owners.ahargana,
  sunriseJdUt:lastRise.jdUt,sunsetJdUt:sunset.jdUt,nextSunriseJdUt:nextRise.jdUt,
  sunriseApprox:true,solarTimeFrameId:EQUATORIAL_FRAME_ID,epochJdUt:birth.jdUt,
  solarTimeMethod:'DE441 geometric Sun/Earth vectors; linear state propagation across local solar day; mean equator of date and GMST; standard -0.8333 degree horizon',
  source:'JPL DE441 geometric Sun/Earth state vectors',
  sunriseModelUncertainty:'Sun state is linearly propagated from the natal epoch during the local sunrise solve; elevation, pressure and weather are not modelled'
 });
}
function natonnathaBala(planet,apparentSolarHour){
 if(planet==='புதன்')return 60;
 const distance=Math.abs(12-apparentSolarHour)/12,dayStrength=60*(1-distance);
 return round3(DAYTIME_GRAHAS.has(planet)?dayStrength:60-dayStrength);
}
function calculateKalaBala(planet,planetRows,temporal,declinations){
 const sun=planetRows.find(x=>x.name==='சூரியன்'),moon=planetRows.find(x=>x.name==='சந்திரன்');
 const natonnatha=natonnathaBala(planet,temporal.apparentSolarHour);
 const paksha=pakshaBala(planet,sun.longitude,moon.longitude,planetRows);
 const tribhaga=planet==='குரு'||temporal.tribhagaLord===planet?60:0;
 const abda=temporal.abdaLord===planet?15:0,masa=temporal.masaLord===planet?30:0;
 const vara=temporal.dinaLord===planet?45:0,hora=temporal.horaLord===planet?60:0;
 const ayana=ayanaBala(declinations[planet],planet);
 if(!finite(ayana))fail('DE441 Ayana Bala unavailable for '+planet);
 const total=natonnatha+paksha+tribhaga+abda+masa+vara+hora+ayana;
 return Object.freeze({natonnatha:round3(natonnatha),paksha:round3(paksha),tribhaga,abda,masa,vara,hora,
  ayana:round3(ayana),yuddha:0,total:round3(total)});
}
function calculateCheshtaBala(planet,planetRows,declinations,cheshtaInputs){
 if(planet==='சூரியன்')return ayanaBala(declinations[planet],planet);
 const sun=planetRows.find(x=>x.name==='சூரியன்'),moon=planetRows.find(x=>x.name==='சந்திரன்');
 if(planet==='சந்திரன்')return pakshaBala(planet,sun.longitude,moon.longitude,planetRows);
 const input=cheshtaInputs[planet];
 return bphsCheshtaFromOrbitalElements(input.meanLongitude,input.truePlanetLongitude,
  input.sheeghroccheyaLongitude).virupa;
}
function calculateDigBala(planet,longitude,madhyaCusps){
 const idealLongitude=madhyaCusps[DIG_IDEAL_HOUSE[planet]-1];
 return round3(Math.max(0,Math.min(60,60-circularDistance(longitude,idealLongitude)/3)));
}
function calculateIshtaKashta({planet,uchchaBala,sunLongitude,moonLongitude,cheshtaInputs,epochJdTdb}){
 let kendra,source;
 if(planet==='சூரியன்'){kendra=90;source='BPHS I Ch28 vv3–4: Sayana Sun + three Rasis';}
 else if(planet==='சந்திரன்'){
  const elongation=norm360(moonLongitude-sunLongitude);kendra=Math.min(elongation,360-elongation);
  source='BPHS I Ch28 v4: DE441 Moon minus DE441 geocentric Sun';
 }else{
  const input=cheshtaInputs[planet];
  if(!input||![input.meanLongitude,input.truePlanetLongitude,input.sheeghroccheyaLongitude].every(finite))
   fail('DE441 Ishta/Kashta Cheshta inputs unavailable for '+planet);
  kendra=bphsCheshtaFromOrbitalElements(input.meanLongitude,input.truePlanetLongitude,
   input.sheeghroccheyaLongitude).cheshtaKendraDegrees;
  source='BPHS I Ch27 vv24–25 using the same DE441 Mean / True / own-aphelion input contract';
 }
 const cheshtaForPhala=kendra/3,uchchaRasmi=1+uchchaBala/10,cheshtaRasmi=1+cheshtaForPhala/10;
 const subhaRasmi=(uchchaRasmi+cheshtaRasmi)/2,ishtaPhala=(((uchchaRasmi-1)*10)+((cheshtaRasmi-1)*10))/2;
 return Object.freeze({available:true,method:'TRUE_BPHS_CH28_RASMI_ISHTA_KASHTA',
  source:'Brihat Parashara Hora Shastra I, Chapter 28 verses 2–6',unit:'virupa',
  uchchaBala:round3(uchchaBala),cheshtaForPhala:round3(cheshtaForPhala),
  cheshtaKendraDegrees:round3(kendra),uchchaRasmi:Number(uchchaRasmi.toFixed(6)),
  cheshtaRasmi:Number(cheshtaRasmi.toFixed(6)),subhaRasmi:Number(subhaRasmi.toFixed(6)),
  asubhaRasmi:Number((8-subhaRasmi).toFixed(6)),ishtaPhala:round3(ishtaPhala),
  kashtaPhala:round3(60-ishtaPhala),cheshtaKendraSource:source,
  referenceFrameId:FRAME_ID,epochJdTdb,classicalCertified:false,provisional:true});
}
function rankRows(rows){
 const sorted=Object.values(rows).filter(x=>finite(x.ratio)).sort((a,b)=>b.ratio-a.ratio||a.planet.localeCompare(b.planet));
 let prior=null,rank=0;
 sorted.forEach((row,index)=>{
  if(prior===null||Math.abs(row.ratio-prior)>1e-9)rank=index+1;
  rows[row.planet].rank=rank;rows[row.planet].rankText=rank+' / 7';prior=row.ratio;
 });
 for(const row of Object.values(rows))if(!finite(row.ratio)){row.rank=null;row.rankText='—';}
}
function assembleShadbala({planetRows,bhavas,temporal,declinations,cheshtaInputs,cheshtaResult}){
 const byName=new Map(planetRows.map(x=>[x.name,x]));
 for(const name of BPHS_PLANETS)if(!byName.has(name))fail('Missing DE441 graha '+name);
 const rasiPositions=Object.fromEntries(BPHS_PLANETS.map(name=>[name,Math.floor(norm360(byName.get(name).longitude)/30)]));
 const preWar={},rows={};
 for(const name of BPHS_PLANETS){
  const planet=byName.get(name);
  if(!Number.isInteger(planet.bhava))fail('DE441 Sripati house placement unavailable for '+name);
  const sthana=sthanaClassical(name,planet.longitude,planet.bhava,rasiPositions);
  const dig=calculateDigBala(name,planet.longitude,bhavas.map(x=>x.longitude));
  const kala=calculateKalaBala(name,planetRows,temporal,declinations);
  const cheshta=calculateCheshtaBala(name,planetRows,declinations,cheshtaInputs);
  const naisargika=SHADBALA_NATURAL[name],drik=drikBalaClassical(name,planetRows);
  const ishtaKashta=calculateIshtaKashta({planet:name,uchchaBala:sthana.uccha,
   sunLongitude:byName.get('சூரியன்').longitude,moonLongitude:byName.get('சந்திரன்').longitude,
   cheshtaInputs,epochJdTdb:cheshtaResult.epochTdbJd});
  if(!finite(cheshta)||cheshta<0||cheshta>(name==='சூரியன்'||name==='சந்திரன்'?120:60))
   fail('DE441 Cheshta Bala outside its BPHS range for '+name);
  if(!finite(drik)||!finite(naisargika))fail('DE441 Drig/Naisargika Bala incomplete for '+name);
  const total=sthana.total+dig+kala.total+cheshta+naisargika+drik;
  preWar[name]=round3(total);
  rows[name]={available:true,planet:name,method:'DE441_BPHS_SHADBALA_PRODUCTION',
   components:Object.freeze({sthana,dig,kala,cheshta:round3(cheshta),naisargika:round3(naisargika),drik:round3(drik)}),
   preWarTotalVirupa:round3(total),ishtaKashta,
   evidence:Object.freeze({epochJdTdb:cheshtaResult.epochTdbJd,epochJdUt:temporal.epochJdUt,
    ephemeris:'JPL DE441',referenceFrameId:FRAME_ID,
    trueLongitudeSource:'JPL DE441 geometric geocentric target-centre minus Earth state vector',
    meanLongitudeSource:cheshtaInputs[name]?.meanLongitudeMethod||'Sun/Moon use their BPHS special Cheshta rule',
    sheeghroccheyaSource:cheshtaInputs[name]?.sheeghroccheyaMethod||'Sun/Moon use their BPHS special Cheshta rule',
    solarTimeMethod:temporal.solarTimeMethod,
    cheshtaMethod:name==='சூரியன்'?'BPHS Ch27 v18: Sun Ayana Bala reused as Cheshta Bala'
     :name==='சந்திரன்'?'BPHS Ch27 v18: Moon Paksha Bala reused as Cheshta Bala'
     :'BPHS Ch27 vv24–25: same-planet DE441 Mean / True / own heliocentric osculating aphelion input; arithmetic midpoint/Kendra',
    cheshtaInputs:cheshtaInputs[name]||cheshtaResult.luminaries[name==='சூரியன்'?'Sun':'Moon']})};
 }
 const yuddha=resolveBphsGrahaYuddha(planetRows),adjustment=bphsGrahaYuddhaFromBaselines(yuddha.encounters,preWar);
 for(const name of BPHS_PLANETS){
  const row=rows[name],war=adjustment.virupaByPlanet[name]??0,unresolved=yuddha.unresolvedGrahas.includes(name);
  const total=round3(row.preWarTotalVirupa+war);
  row.warAdjustmentVirupa=round3(war);
  row.totalVirupa=unresolved?null:total;
  row.totalRupa=unresolved?null:round3(total/60);
  row.requiredVirupa=REQUIRED[name];row.requiredRupa=round3(REQUIRED[name]/60);
  row.ratio=unresolved?null:round3(total/REQUIRED[name]);
  row.isStrong=unresolved?null:total>=REQUIRED[name];
  row.warEvidence=Object.freeze({unresolvedGraha:unresolved,preWarTotalVirupa:row.preWarTotalVirupa,
   appliedAdjustmentVirupa:round3(war),postWarTotalVirupa:unresolved?null:total,
   rule:'BPHS I Chapter 27 verse 20: signed pre-war Shadbala difference is applied after the six Bala components'});
  Object.freeze(row);
 }
 rankRows(rows);
 return Object.freeze({available:true,method:'DE441_BPHS_SHADBALA_PRODUCTION',
  source:'Brihat Parashara Hora Shastra I, Chapter 27; Chapter 26 Sputa Drishti',
  referenceFrameId:FRAME_ID,frameConsistent:true,epochJdUt:temporal.epochJdUt,
  planets:Object.freeze(rows),yuddhaEvidence:yuddha,grahaYuddhaAdjustment:adjustment,
  preWarTotals:Object.freeze(preWar),finalTotalsComplete:Object.values(rows).every(x=>finite(x.totalVirupa)),
  classicalCertified:false,provisional:true,researchOnly:false,productionIntegrationAllowed:true,
  limitations:Object.freeze([
   'Online primary path: JPL DE441 geometric state vectors from Horizons.',
   'Five-planet Mean Longitude is derived from same-planet and Earth DE441 osculating mean-anomaly vectors; Śīghroccheya uses the same planet own heliocentric osculating aphelion direction.',
   'Sun/Moon special Cheshta values reuse Ayana/Paksha Bala per BPHS Chapter 27 verse 18.',
   'Solar rise/set uses DE441 Sun state linearly propagated over the local solar day with a standard sea-level -0.8333 degree horizon.',
   'Rahu/Ketu are the ascending/descending node of the DE441 geocentric lunar orbital plane and are not included in the seven-graha Shadbala total.',
   'A modern numerical ephemeris input method is used; no classical certification is claimed.'
  ])});
}

export async function createTrueBphsShadbalaDe441Engine(){
 const swe=await getSwe();
 swe.setSiderealLahiri();
 return Object.freeze({
  engine:'DE441_BPHS_SHADBALA_PRODUCTION',version:'1.0.0-de441',
  supportedCivilYears:Object.freeze([YEAR_MIN,YEAR_MAX]),
  sourceEphemeris:'JPL DE441 geometric vectors via Horizons API',
  productionIntegrationAllowed:true,researchOnly:false,
  async calculate(input={}){
   const civil=validateCivilInput(input),utcDate=new Date(civil.utcMs);
   const swissTime=swe.utcToJd(utcDate.getUTCFullYear(),utcDate.getUTCMonth()+1,utcDate.getUTCDate(),
    utcDate.getUTCHours(),utcDate.getUTCMinutes(),utcDate.getUTCSeconds()+utcDate.getUTCMilliseconds()/1000);
   if(!finite(swissTime?.ut)||!finite(swissTime?.et))fail('UTC-to-UT1/TT time conversion failed');
   const birth=Object.freeze({...civil,jdUt:swissTime.ut,jdTt:swissTime.et});
   const jdTdb=ttToTdb(birth.jdTt);
   const ayanamsa=effectiveLahiriSiderealOffsetDegrees(swe,jdTdb);
   if(!finite(ayanamsa))fail('Same-epoch Lahiri frame offset is unavailable');
   const ayanBefore=effectiveLahiriSiderealOffsetDegrees(swe,jdTdb-0.5);
   const ayanAfter=effectiveLahiriSiderealOffsetDegrees(swe,jdTdb+0.5);
   const ayanRate=signedAngle(ayanAfter,ayanBefore);
   let stateData;
   try{stateData=await fetchDe441BarycentricStates(jdTdb);}
   catch(error){
    const unavailable=new Error('DE441 provider could not supply the requested epoch');
    unavailable.name='DE441ProviderUnavailableError';unavailable.code='DE441_PROVIDER_UNAVAILABLE';unavailable.cause=error;
    throw unavailable;
   }
   const cheshtaResult=calculateDe441CheshtaInputs({
    states:stateData.states,muSunAu3Day2:stateData.solarGM_AU3_day2,
    lahiriAyanamsaDegrees:ayanamsa,epochTdbJd:stateData.epochTdbJd,
    meanObliquityRadians:stateData.meanObliquityRadians,frameModel:stateData.frameModel
   });
   const derived=createPlanetRows(stateData.states,ayanamsa,ayanRate,birth.jdUt,
    stateData.meanObliquityRadians,stateData.solarGM_AU3_day2);
   const ascMc=calculateAscendantAndMc(birth.jdUt,birth.latitude,birth.longitude,
    stateData.meanObliquityRadians,ayanamsa);
   const cusps=calculateAscendantAndMc(birth.jdUt,birth.latitude,birth.longitude,
    stateData.meanObliquityRadians,ayanamsa);
   const porphyry=createPorphyryCusps(cusps.ascendant,cusps.midheaven);
   const sripati=createSripatiCusps(porphyry);
   for(const row of derived.rows){
    row.bhava=housePlacement(row.longitude,sripati.arambha);
    if(!Number.isInteger(row.bhava)&&BPHS_PLANETS.includes(row.name))
     fail(row.name+' lies exactly on a Sripati Bhava Sandhi boundary');
   }
   const bhavas=sripati.madhya.map((longitude,index)=>({house:index+1,longitude,
    referenceFrameId:FRAME_ID,epochJdUt:birth.jdUt,cuspKind:'DE441_SRIPATI_BHAVA_MADHYA'}));
   const cheshtaInputs={};
   for(const [tamil,english] of BODY_ROWS.slice(2)){
    const row=cheshtaResult.rows[english];
    if(!row)fail('DE441 same-planet Cheshta input is missing for '+english);
    cheshtaInputs[tamil]=Object.freeze({
     meanLongitude:row.meanLongitude,truePlanetLongitude:row.trueLongitude,
     sheeghroccheyaLongitude:row.sheeghroccheya,
     meanSunFrameId:FRAME_ID,meanPlanetFrameId:FRAME_ID,truePlanetFrameId:FRAME_ID,
     sheeghroccaFrameId:FRAME_ID,epochJdUt:birth.jdUt,epochJdTt:birth.jdTt,epochJdTdb:jdTdb,
     meanLongitudeMethod:cheshtaResult.meanModel,
     sheeghroccheyaMethod:cheshtaResult.sheeghrochaModel,
     trueLongitudeMethod:'DE441 geometric geocentric target-system centre minus Earth',
     roleConvention:'same planet Mean / same planet True / same planet own heliocentric osculating aphelion proxy',
     source:Object.freeze({meanLongitude:cheshtaResult.meanModel,
      sheeghroccheya:cheshtaResult.sheeghrochaModel,
      trueLongitude:'JPL DE441 geometric geocentric target-system centre minus Earth'})
    });
   }
   const solarState=geocentricState(stateData.states,'Sun');
   const temporal=calculateTemporalContext(birth,solarState,stateData.meanObliquityRadians);
   const yuddha=resolveBphsGrahaYuddha(derived.rows);
   const result=assembleShadbala({planetRows:derived.rows,bhavas,temporal,
    declinations:derived.declinations,cheshtaInputs,cheshtaResult});
   return Object.freeze({
    engine:'DE441_BPHS_SHADBALA_PRODUCTION',version:'1.0.0-de441',
    available:true,status:'PROVISIONAL_PRODUCTION',researchOnly:false,productionIntegrationAllowed:true,
    classicalCertified:false,tableIntegrityVerified:true,
    birth:Object.freeze({date:birth.date,time:birth.time,timeZone:birth.timeZone,
     utcOffsetMinutes:birth.utcOffsetMinutes,latitude:birth.latitude,longitude:birth.longitude,
     utcJd:birth.jdUt,ttJd:birth.jdTt,tdbJd:jdTdb,ut1MinusUtcSeconds:(birth.jdUt-birth.jdUtc)*86400}),
    astronomy:Object.freeze({
     ephemeris:'JPL DE441',source:'JPL Horizons DE441 geometric state vectors',
     positionDefinition:'Geometric geocentric target-system centre minus Earth; no light-time, aberration or nutation corrections',
     timeScale:'Civil UTC resolved by the supplied IANA time zone/offset; Swiss UTC-to-UT1/TT conversion; TT-to-TDB approximation for Horizons epoch',
     effectiveLahiriOffsetDegrees:ayanamsa,lahiriAyanamsaDegrees:ayanamsa,
     effectiveLahiriOffsetRateDegreesPerDay:ayanRate,
     frameModel:stateData.frameModel,outputFrame:stateData.outputFrame,
     loadedEphemerisFiles:[],offlineAvailable:false
    }),
    bhava:Object.freeze({system:'Sripati',source:'DE441-derived tropical ascendant/MC and Porphyry trisectors; converted to same-epoch Lahiri',
     madhya:Object.freeze(sripati.madhya),arambha:Object.freeze(sripati.arambha),
     ascendant:ascMc.ascendant,midheaven:ascMc.midheaven,vertex:null,referenceFrameId:FRAME_ID}),
    solarTime:temporal,frame:Object.freeze({id:FRAME_ID,epochJdTdb:jdTdb,
     coordinateSystem:'DE441 geometric mean ecliptic-of-date, effective Lahiri sidereal',
     frameModel:stateData.frameModel,effectiveLahiriOnly:true}),
    planetaryPositions:Object.freeze(derived.rows.map(row=>Object.freeze({...row}))),
    cheshtaInputAudit:Object.freeze({method:'Same-planet DE441 Mean / True / own aphelion inputs',frame:FRAME_ID}),
    cheshtaInputs:Object.freeze(cheshtaInputs),cheshtaResults:Object.freeze(cheshtaResult.rows),
    ...result
   });
  }
 });
}
export const TRUE_BPHS_SHADBALA_DE441_METADATA=Object.freeze({
 engine:'DE441_BPHS_SHADBALA_PRODUCTION',version:'1.0.0-de441',
 ephemeris:'JPL DE441 geometric state vectors',onlineProvider:'JPL Horizons API',
 supportedCivilYears:[600,2999],frameSelection:'IAU-1976 for 1799–2202 inclusive; Owen 1990 outside',
 grahas:7,components:6,classicalCertification:false
});
