/**
 * Production DE441-first BPHS Shadbala provider.
 *
 * Seven graha positions, solar track, declinations, five-planet Mean/True/
 * Śīghroccheya inputs, nodes, and all Shadbala outputs are assembled from one
 * natal epoch. Planetary vectors come only from JPL DE441. Swiss is used here
 * only for civil-time conversion and the same-epoch Lahiri offset calibration.
 * BPHS component formulas and totals are shared with the local Swiss fallback.
 */
import { getSwe } from './wasm-provider.mjs';
import { effectiveLahiriSiderealOffsetDegrees } from './effective-lahiri-frame.browser.mjs';
import { offsetMinutesAt } from './places/timezone.mjs';
import {
  bphsGmstDegrees,
  bphsApparentSolarHour,
  bphsSolarAltitudeDegrees
} from './bphs-swiss-solar-cheshta.browser.mjs';
import {
  bphsHoraIndexFromSunriseInterval,
  traditionalAharganaLords
} from './true-bphs-components.browser.mjs';
import { resolveBphsGrahaYuddha } from './bphs-graha-yuddha.browser.mjs';
import { assembleBphsShadbala } from './true-bphs-swiss-engine.browser.mjs';
import {
  calculateDe441CheshtaInputs
} from '../de441-bphs/de441-unified-bphs-cheshta.mjs';
import {
  fetchDe441HeliocentricStates,
  DE441_SOLAR_GM_AU3_DAY2
} from '../de441-bphs/de441-horizons-provider.browser.mjs';

const DAY_MS=86400000;
const JD_UNIX_EPOCH=2440587.5;
const RAD=Math.PI/180;
const DEG=180/Math.PI;
const FRAME_ID='DE441_LAHIRI_NIRAYANA_MEAN_ECLIPTIC_OF_DATE_V1';
const EQUATORIAL_FRAME_ID='DE441_MEAN_EQUATOR_OF_DATE_V1';
const HORIZON_DEGREES=-0.8333;
const BODY_ROWS=Object.freeze([
 ['சூரியன்','Sun'],['சந்திரன்','Moon'],['செவ்வாய்','Mars'],
 ['புதன்','Mercury'],['குரு','Jupiter'],['சுக்கிரன்','Venus'],['சனி','Saturn']
]);
const FIVE_ROWS=Object.freeze([
 ['செவ்வாய்','Mars'],['புதன்','Mercury'],['குரு','Jupiter'],
 ['சுக்கிரன்','Venus'],['சனி','Saturn']
]);
const BPHS_PLANETS=Object.freeze(BODY_ROWS.map(row=>row[0]));
const HORA_ORDER=Object.freeze(['சூரியன்','சுக்கிரன்','புதன்','சந்திரன்','சனி','குரு','செவ்வாய்']);
const TRIBHAGA_DAY=Object.freeze(['புதன்','சூரியன்','சனி']);
const TRIBHAGA_NIGHT=Object.freeze(['சந்திரன்','சுக்கிரன்','செவ்வாய்']);
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const norm360=value=>((value%360)+360)%360;
const signedAngle=(a,b)=>((a-b+540)%360)-180;
const circularDistance=(a,b)=>Math.abs(signedAngle(a,b));
const round3=value=>Math.round((value+Number.EPSILON)*1000)/1000;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[
 a[1]*b[2]-a[2]*b[1],
 a[2]*b[0]-a[0]*b[2],
 a[0]*b[1]-a[1]*b[0]
];
const norm=v=>Math.hypot(...v);
const sub=(a,b)=>a.map((value,index)=>value-b[index]);
const scale=(a,value)=>a.map(component=>component*value);
const add=(a,b)=>a.map((value,index)=>value+b[index]);

function fail(message){throw new Error('[TRUE_BPHS_DE441] '+message);}

function parseLocalClock(value){
 const match=/^(\d{1,2})[:.](\d{2})(?:\s*(AM|PM))?$/i.exec(String(value||'').trim());
 if(!match)throw new RangeError('Birth time must be HH:mm or h:mm AM/PM');
 let hour=Number(match[1]),minute=Number(match[2]);
 if(match[3]){
  if(hour<1||hour>12)throw new RangeError('12-hour birth time must use hour 1–12');
  const ap=match[3].toUpperCase();
  hour=ap==='AM'?(hour===12?0:hour):(hour===12?12:hour+12);
 }
 if(!Number.isInteger(hour)||hour<0||hour>23||!Number.isInteger(minute)||minute<0||minute>59)
  throw new RangeError('Birth time is outside the valid clock range');
 return {hour,minute};
}
function resolveBirthInput(input={}){
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(input.date||''));
 if(!match)throw new RangeError('Birth date YYYY-MM-DD is required');
 const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
 const clock=parseLocalClock(input.time);
 const check=new Date(Date.UTC(year,month-1,day));
 if(year<600||year>2999||check.getUTCFullYear()!==year||
    check.getUTCMonth()!==month-1||check.getUTCDate()!==day)
  throw new RangeError('DE441 Shadbala supports Gregorian birth years 600–2999');
 const latitude=Number(input.latitude),longitude=Number(input.longitude);
 if(!finite(latitude)||latitude < -90||latitude>90||
    !finite(longitude)||longitude < -180||longitude>180)
  throw new RangeError('Finite latitude and east-positive longitude are required');

 const timeZone=String(input.timeZone||input.timezone||'Asia/Kolkata');
 let utcOffsetMinutes=Number(input.utcOffsetMinutes);
 if(!finite(utcOffsetMinutes)){
  if(year>=1800&&year<=2399){
   utcOffsetMinutes=offsetMinutesAt(timeZone,String(input.date),
    String(clock.hour).padStart(2,'0')+':'+String(clock.minute).padStart(2,'0'));
  }else if(timeZone==='Asia/Kolkata'){
   utcOffsetMinutes=330;
  }else{
   throw new RangeError('Supply an exact UTC offset for dates outside the supported IANA timezone lookup interval');
  }
 }
 if(!finite(utcOffsetMinutes)||Math.abs(utcOffsetMinutes)>14*60)
  throw new RangeError('UTC offset is outside the supported civil-time range');

 const localMs=Date.UTC(year,month-1,day,clock.hour,clock.minute,0,0);
 const utcMs=localMs-utcOffsetMinutes*60000;
 if(!Number.isFinite(utcMs))throw new RangeError('Birth instant cannot be represented');
 return Object.freeze({
  year,date:String(input.date),
  time:String(clock.hour).padStart(2,'0')+':'+String(clock.minute).padStart(2,'0'),
  hour:clock.hour,minute:clock.minute,latitude,longitude,
  timeZone,utcOffsetMinutes,utcMs,
  jdUtc:utcMs/DAY_MS+JD_UNIX_EPOCH
 });
}
function tdbMinusTtSeconds(jdTt){
 const g=(357.53+0.9856003*(jdTt-2451545))*RAD;
 return 0.001657*Math.sin(g)+0.000022*Math.sin(2*g);
}
function julianDayFromUtc(swe,birth){
 const utc=new Date(birth.utcMs);
 const time=swe.utcToJd(
  utc.getUTCFullYear(),utc.getUTCMonth()+1,utc.getUTCDate(),
  utc.getUTCHours(),utc.getUTCMinutes(),
  utc.getUTCSeconds()+utc.getUTCMilliseconds()/1000
 );
 if(!finite(time?.ut)||!finite(time?.et))
  fail('UTC-to-UT1/TT conversion did not return finite Julian days');
 const jdTt=time.et;
 const tdbMinusTt=tdbMinusTtSeconds(jdTt);
 return Object.freeze({
  ...birth,jdUt:time.ut,jdTt,
  tdbMinusTtSeconds:tdbMinusTt,
  jdTdb:jdTt+tdbMinusTt/86400,
  deltaTSeconds:(time.et-time.ut)*86400,
  ut1MinusUtcSeconds:(time.ut-birth.jdUtc)*86400
 });
}
function meanObliquityToEquatorialDeclination(vector,epsilon){
 const radius=norm(vector);
 if(!(radius>0))throw new RangeError('DE441 geocentric vector has zero length');
 const ze=vector[1]*Math.sin(epsilon)+vector[2]*Math.cos(epsilon);
 return Math.asin(Math.max(-1,Math.min(1,ze/radius)))*DEG;
}
function geocentricState(bodyState,earthState){
 return {
  positionAu:sub(bodyState.positionAu,earthState.positionAu),
  velocityAuPerDay:sub(bodyState.velocityAuPerDay,earthState.velocityAuPerDay),
  coordinateVelocityAuPerDay:sub(
   bodyState.coordinateVelocityAuPerDay,earthState.coordinateVelocityAuPerDay
  )
 };
}
function angularSpeedDegrees(position,velocity){
 const denominator=position[0]*position[0]+position[1]*position[1];
 if(!(denominator>1e-20))throw new RangeError('DE441 ecliptic longitude is undefined at the pole');
 return ((position[0]*velocity[1]-position[1]*velocity[0])/denominator)*DEG;
}
function positionRow(tamilName,englishName,state,ayanamsa,ayanamsaRate,bhava,epochJdUt){
 const p=state.positionAu,v=state.coordinateVelocityAuPerDay||state.velocityAuPerDay,r=norm(p);
 if(!(r>0)||!finite(r))throw new RangeError('DE441 returned a zero geocentric distance for '+englishName);
 const longitude=norm360(Math.atan2(p[1],p[0])*DEG-ayanamsa);
 const eclipticLatitude=Math.asin(Math.max(-1,Math.min(1,p[2]/r)))*DEG;
 const speed=angularSpeedDegrees(p,v)-ayanamsaRate;
 return {
  name:tamilName,englishName,longitude,speed,eclipticLatitude,
  bhava,retrograde:speed<0,
  tropicalApparentLongitude:norm360(Math.atan2(p[1],p[0])*DEG),
  tropicalApparentLatitude:eclipticLatitude,
  referenceFrameId:FRAME_ID,longitudeFrameId:FRAME_ID,
  speedFrameId:FRAME_ID,eclipticLatitudeFrameId:FRAME_ID,
  epochJdUt,
  positionSource:'JPL DE441 geometric geocentric position (heliocentric body state minus Earth state); no light-time or aberration'
 };
}
function meanNodeRow(jdUt,ayanamsa,ayanamsaRate,epochJdUt){
 const T=(jdUt-2451545)/36525;
 const tropical=norm360(
  125.04452-1934.136261*T+0.0020708*T*T+
  T*T*T/450000-T*T*T*T/56250
 );
 const tropicalSpeed=(
  -1934.136261+0.0041416*T+3*T*T/450000-4*T*T*T/56250
 )/36525;
 const longitude=norm360(tropical-ayanamsa);
 const speed=tropicalSpeed-ayanamsaRate;
 const base={
  speed,eclipticLatitude:0,bhava:null,retrograde:speed<0,
  referenceFrameId:FRAME_ID,longitudeFrameId:FRAME_ID,
  speedFrameId:FRAME_ID,eclipticLatitudeFrameId:FRAME_ID,
  epochJdUt,referenceNodeModel:'Classical mean lunar-node polynomial; auxiliary only, outside seven-graha Shadbala',
  positionSource:'Mean lunar node polynomial in the same-epoch Lahiri frame; auxiliary to the seven DE441 grahas'
 };
 return [
  {name:'ராகு',englishName:'Mean Node',longitude,nodeModel:'MEAN_NODE',...base},
  {name:'கேது',englishName:'Mean South Node',longitude:norm360(longitude+180),
   nodeModel:'MEAN_NODE',...base}
 ];
}
function midpointArc(a,b){return norm360(a+norm360(b-a)/2);}
function createSripatiCusps(latitude,longitude,jdUt,meanObliquityRadians){
 const armc=norm360(bphsGmstDegrees(jdUt)+longitude)*RAD;
 const phi=latitude*RAD,eps=meanObliquityRadians;
 const ascendant=norm360(Math.atan2(
  Math.cos(armc),
  -(Math.sin(armc)*Math.cos(eps)+Math.tan(phi)*Math.sin(eps))
 )*DEG);
 const midheaven=norm360(Math.atan2(
  Math.sin(armc),Math.cos(armc)*Math.cos(eps)
 )*DEG);
 const madhya=Array(12);
 const asc=ascendant,mc=midheaven;
 const desc=norm360(asc+180),ic=norm360(mc+180);
 madhya[0]=asc;madhya[3]=ic;madhya[6]=desc;madhya[9]=mc;
 const divideQuadrant=(start,end,firstHouse)=>{
  const span=norm360(end-start);
  if(!(span>0&&span<180))throw new RangeError('Porphyry quadrant span is invalid');
  madhya[firstHouse%12]=norm360(start+span/3);
  madhya[(firstHouse+1)%12]=norm360(start+2*span/3);
 };
 // The houses between the four angles follow the ecliptic's increasing order.
 divideQuadrant(mc,asc,10);   // houses 11 and 12
 divideQuadrant(asc,ic,1);    // houses 2 and 3
 divideQuadrant(ic,desc,4);   // houses 5 and 6
 divideQuadrant(desc,mc,7);   // houses 8 and 9
 const arambha=madhya.map((current,index)=>midpointArc(madhya[(index+11)%12],current));
 return Object.freeze({
  madhya:Object.freeze(madhya),arambha:Object.freeze(arambha),
  ascendant,midheaven,armcDegrees:armc*DEG,vertex:null
 });
}
function housePlacement(longitude,arambha){
 const x=norm360(longitude);
 for(let i=0;i<12;i++)if(circularDistance(x,arambha[i])<=1e-7)return null;
 for(let i=0;i<12;i++){
  const start=arambha[i],end=arambha[(i+1)%12];
  const span=norm360(end-start),position=norm360(x-start);
  if(position<(span<1e-10?360:span))return i+1;
 }
 return null;
}
function solarCoordinatesAt(samples,jdTdb){
 if(jdTdb<samples[0].epochTdbJd||jdTdb>samples[samples.length-1].epochTdbJd)
  throw new RangeError('Solar track does not cover the requested event-search epoch');
 let lo=0,hi=samples.length-1;
 while(hi-lo>1){
  const mid=(lo+hi)>>1;
  if(samples[mid].epochTdbJd<=jdTdb)lo=mid;else hi=mid;
 }
 const a=samples[lo],b=samples[hi];
 const fraction=(jdTdb-a.epochTdbJd)/(b.epochTdbJd-a.epochTdbJd);
 const ra=norm360(a.rightAscensionDegrees+
  signedAngle(b.rightAscensionDegrees,a.rightAscensionDegrees)*fraction);
 const dec=a.declinationDegrees+(b.declinationDegrees-a.declinationDegrees)*fraction;
 return {rightAscensionDegrees:ra,declinationDegrees:dec};
}
function previousCivilDate(date){
 const [y,m,d]=date.split('-').map(Number);
 return new Date(Date.UTC(y,m-1,d)-DAY_MS).toISOString().slice(0,10);
}
function calculateTemporalContext(birth,earthTrack){
 const deltaTDays=birth.deltaTSeconds/86400;
 const tdbMinusTtDays=birth.tdbMinusTtSeconds/86400;
 const jdUtAtTdb=jdTdb=>jdTdb-deltaTDays-tdbMinusTtDays;
 const altitudeAt=jdTdb=>{
  const coordinates=solarCoordinatesAt(earthTrack,jdTdb);
  const jdUt=jdUtAtTdb(jdTdb);
  return bphsSolarAltitudeDegrees(
   jdUt,coordinates.rightAscensionDegrees,coordinates.declinationDegrees,
   birth.latitude,birth.longitude
  )-HORIZON_DEGREES;
 };
 const rootBetween=(start,end,rising)=>{
  let lo=start,hi=end;
  for(let step=0;step<34;step++){
   const middle=(lo+hi)/2,value=altitudeAt(middle);
   if((rising&&value>=0)||(!rising&&value<=0))hi=middle;
   else lo=middle;
  }
  return (lo+hi)/2;
 };
 const events=[];
 for(let index=1;index<earthTrack.length;index++){
  const previous=earthTrack[index-1],current=earthTrack[index];
  const before=altitudeAt(previous.epochTdbJd),after=altitudeAt(current.epochTdbJd);
  if(before<0&&after>=0){
   const jdTdb=rootBetween(previous.epochTdbJd,current.epochTdbJd,true);
   events.push({kind:'sunrise',jdTdb,jdUt:jdUtAtTdb(jdTdb)});
  }else if(before>0&&after<=0){
   const jdTdb=rootBetween(previous.epochTdbJd,current.epochTdbJd,false);
   events.push({kind:'sunset',jdTdb,jdUt:jdUtAtTdb(jdTdb)});
  }
 }
 events.sort((a,b)=>a.jdTdb-b.jdTdb);
 const lastRise=events.filter(row=>row.kind==='sunrise'&&row.jdTdb<=birth.jdTdb).at(-1);
 const nextRise=events.find(row=>row.kind==='sunrise'&&row.jdTdb>birth.jdTdb);
 if(!lastRise||!nextRise)
  throw new Error('DE441 solar track could not bracket the birth instant with consecutive sunrises');
 const sunset=events.find(row=>row.kind==='sunset'&&row.jdTdb>lastRise.jdTdb&&row.jdTdb<nextRise.jdTdb);
 if(!sunset)throw new Error('DE441 solar track could not find sunset between consecutive sunrises');
 const day=birth.jdUt>=lastRise.jdUt&&birth.jdUt<sunset.jdUt;
 const solarCalendarDay=day||birth.jdUt>=sunset.jdUt
  ?birth.date:previousCivilDate(birth.date);
 const owners=traditionalAharganaLords(solarCalendarDay);
 const horaStep=bphsHoraIndexFromSunriseInterval(
  birth.jdUt,lastRise.jdUt,nextRise.jdUt
 );
 let tribhagaIndex;
 if(day){
  tribhagaIndex=Math.max(0,Math.min(2,
   Math.floor(3*(birth.jdUt-lastRise.jdUt)/(sunset.jdUt-lastRise.jdUt))));
 }else{
  tribhagaIndex=Math.max(0,Math.min(2,
   Math.floor(3*(birth.jdUt-sunset.jdUt)/(nextRise.jdUt-sunset.jdUt))));
 }
 const horaLord=HORA_ORDER[(HORA_ORDER.indexOf(owners.dinaLord)+horaStep)%7];
 const tribhagaLord=(day?TRIBHAGA_DAY:TRIBHAGA_NIGHT)[tribhagaIndex];
 const birthSun=solarCoordinatesAt(earthTrack,birth.jdTdb);
 const apparentSolarHour=bphsApparentSolarHour(
  birth.jdUt,birthSun.rightAscensionDegrees,birth.longitude
 );
 return Object.freeze({
  solarCalendarDay,day,night:!day,tribhagaIndex,horaStep,
  apparentSolarHour,
  abdaLord:owners.abdaLord,masaLord:owners.masaLord,dinaLord:owners.dinaLord,
  abdaMasaEpochVerified:owners.abdaMasaEpochVerified,
  abdaMasaEpochStatus:owners.abdaMasaEpochStatus,
  aharganaEpochAnchor:owners.aharganaEpochAnchor,
  aharganaAnchorDate:owners.aharganaAnchorDate,
  horaLord,tribhagaLord,ahargana:owners.ahargana,
  sunriseJdUt:lastRise.jdUt,sunsetJdUt:sunset.jdUt,nextSunriseJdUt:nextRise.jdUt,
  sunriseApprox:true,
  solarTimeFrameId:EQUATORIAL_FRAME_ID,
  epochJdUt:birth.jdUt,
  solarTimeMethod:'JPL DE441 geometric Sun–Earth vector; ICRF transformed to same-frame mean-equator coordinates; interpolated RA/Dec with GMST and standard -0.8333° sea-level horizon',
  source:'JPL DE441 geometric Earth heliocentric state track / geometric Sun = -Earth',
  sunriseModelUncertainty:'Sea-level -0.8333° standard horizon; local elevation, pressure and weather are not modelled'
 });
}
function equatorialDeclination(position,epsilon){
 const radius=norm(position);
 const zEquatorial=position[1]*Math.sin(epsilon)+position[2]*Math.cos(epsilon);
 return Math.asin(Math.max(-1,Math.min(1,zEquatorial/radius)))*DEG;
}
function createGeocentricStates(states){
 const earth=states.Earth;
 return {
  Sun:{
   positionAu:scale(earth.positionAu,-1),
   velocityAuPerDay:scale(earth.velocityAuPerDay,-1),
   coordinateVelocityAuPerDay:scale(earth.coordinateVelocityAuPerDay,-1)
  },
  Moon:geocentricState(states.Moon,earth),
  Mercury:geocentricState(states.Mercury,earth),
  Venus:geocentricState(states.Venus,earth),
  Mars:geocentricState(states.Mars,earth),
  Jupiter:geocentricState(states.Jupiter,earth),
  Saturn:geocentricState(states.Saturn,earth)
 };
}
function createPlanetRows({geocentric,ayanamsa,ayanamsaRate,bhavas,birth}){
 const rows=BODY_ROWS.map(([tamil,english])=>{
  const row=positionRow(
   tamil,english,geocentric[english],ayanamsa,ayanamsaRate,null,birth.jdUt
  );
  const house=housePlacement(row.longitude,bhavas.arambha);
  if(!Number.isInteger(house))
   fail(row.name+' is exactly on a Sripati Arambha/Bhava Sandhi boundary; Sthana Bala is withheld');
  return {...row,bhava:house};
 });
 rows.push(...meanNodeRow(birth.jdUt,ayanamsa,ayanamsaRate,birth.jdUt));
 return rows;
}

export async function calculateTrueBphsShadbalaDe441(input={}){
 const birthInput=resolveBirthInput(input);
 const swe=await getSwe();
 swe.setSiderealLahiri();
 const birth=julianDayFromUtc(swe,birthInput);
 const lahiriAyanamsaDegrees=swe.ayanamsa(birth.jdTt);
 if(!finite(lahiriAyanamsaDegrees))fail('Same-epoch Lahiri ayanamsa is unavailable');
 const effectiveLahiriOffsetDegrees=effectiveLahiriSiderealOffsetDegrees(swe,birth.jdTt);
 const offsetBefore=effectiveLahiriSiderealOffsetDegrees(swe,birth.jdTt-0.5);
 const offsetAfter=effectiveLahiriSiderealOffsetDegrees(swe,birth.jdTt+0.5);
 const effectiveLahiriOffsetRate=signedAngle(offsetAfter,offsetBefore);

 // This is the only online boundary. Provider failures are handled by the
 // caller, which switches to the fully local Swiss engine. Calculation errors
 // after a valid DE441 payload are not silently converted to Swiss results.
 let de441;
 try{
  de441=await fetchDe441HeliocentricStates(birth.jdTdb,{civilYear:birth.year});
 }catch(cause){
  const error=new Error('DE441 ephemeris provider is unavailable');
  error.code='DE441_PROVIDER_UNAVAILABLE';
  error.cause=cause;
  throw error;
 }
 const meanObliquityRadians=de441.meanObliquityRadians;
 const cheshta=calculateDe441CheshtaInputs({
  states:de441.states,muSunAu3Day2:DE441_SOLAR_GM_AU3_DAY2,
  lahiriAyanamsaDegrees:effectiveLahiriOffsetDegrees,
  epochTdbJd:birth.jdTdb,meanObliquityRadians,frameModel:de441.frameModel
 });
 const bhava=createSripatiCusps(
  birth.latitude,birth.longitude,birth.jdUt,meanObliquityRadians
 );
 const geocentric=createGeocentricStates(de441.states);
 const planetRows=createPlanetRows({
  geocentric,ayanamsa:effectiveLahiriOffsetDegrees,
  ayanamsaRate:effectiveLahiriOffsetRate,bhavas:bhava,birth
 });
 const declinations={
  referenceFrameId:EQUATORIAL_FRAME_ID,epochJdUt:birth.jdUt,
  values:Object.fromEntries(BODY_ROWS.map(([tamil,english])=>[
   tamil,equatorialDeclination(geocentric[english].positionAu,meanObliquityRadians)
  ]))
 };
 const cheshtaInputs={};
 for(const [tamil,english] of FIVE_ROWS){
  const row=cheshta.rows[english];
  if(!row)fail('DE441 Mean/True/Śīghroccheya inputs are missing for '+english);
  cheshtaInputs[tamil]={
   meanLongitude:row.meanLongitude,
   truePlanetLongitude:row.trueLongitude,
   sheeghroccheyaLongitude:row.sheeghroccheya,
   meanSunFrameId:FRAME_ID,meanPlanetFrameId:FRAME_ID,
   truePlanetFrameId:FRAME_ID,sheeghroccaFrameId:FRAME_ID,
   epochJdUt:birth.jdUt,epochJdTdb:birth.jdTdb,
   meanLongitudeMethod:row.meanLongitudeMethod,
   meanLongitudeModel:row.meanLongitudeModel,
   trueLongitudeMethod:row.trueLongitudeMethod,
   sheeghroccheyaMethod:row.sheeghroccheyaMethod,
   source:Object.freeze({
    meanLongitude:row.meanLongitudeMethod,
    trueLongitude:row.trueLongitudeMethod,
    sheeghroccheya:row.sheeghroccheyaMethod,
    frameRelation:'All three same-planet longitudes use the same DE441 epoch and Lahiri mean-ecliptic-of-date frame'
   })
  };
 }
 const temporal=calculateTemporalContext(birth,de441.earthTrack);
 const yuddha=resolveBphsGrahaYuddha(planetRows);
 const bhavaRows=bhava.madhya.map((longitude,index)=>({
  house:index+1,longitude,referenceFrameId:FRAME_ID,epochJdUt:birth.jdUt,
  cuspKind:'DE441_LOCAL_SIDEREAL_SRIPATI_BHAVA_MADHYA'
 }));
 const assembled=assembleBphsShadbala({
  planetRows,bhavas:bhavaRows,temporal,declinations,cheshtaInputs,yuddha,
  engine:'TRUE_BPHS_SHADBALA_UNIFIED',
  sourceEphemeris:'JPL DE441 geometric heliocentric state vectors (Cloudflare Horizons proxy)',
  additionalLimitations:[
   'Swiss Ephemeris is used only for UTC-to-UT1/TT conversion and the same-epoch Lahiri offset calibration; no planetary position for the seven Shadbala grahas is taken from Swiss.',
   'Earth, Moon and five planet-system centres are obtained as simultaneous Sun-centred DE441 geometric state vectors; Mars/Jupiter/Saturn use their DE441 system barycentres.',
   'The Sun and Earth event track is derived from the DE441 Earth heliocentric vector; Sun geocentric direction is its negative.',
   'The five-planet mean direction is constructed from circularized DE441 heliocentric mean-anomaly vectors, subtracting Earth from each planet; the same planet own heliocentric osculating aphelion direction is the Śīghroccheya input.',
   'Lunar node positions are auxiliary mean-node polynomial values; the seven Shadbala graha positions remain exclusively DE441-derived.',
   'The reference axes use IAU-1976 for 1799–2202 inclusive and Owen 1990 outside that interval; no nutation or separate frame-bias correction is applied.'
  ]
 });
 const planetaryPositions=planetRows.map(row=>Object.freeze({...row}));
 const bhavaResult=Object.freeze({
  system:'Sripati',
  source:'DE441-derived Sun/Earth geometry, local mean sidereal time and Porphyry quadrant division; Arambha is the midpoint of adjacent Madhya cusps',
  madhya:bhava.madhya,arambha:bhava.arambha,
  ascendant:bhava.ascendant,midheaven:bhava.midheaven,
  vertex:null,referenceFrameId:FRAME_ID
 });
 const cheshtaResults=Object.freeze(Object.fromEntries(FIVE_ROWS.map(([tamil,english])=>{
  const row=cheshta.rows[english];
  const value={
   meanLongitude:row.meanLongitude,trueLongitude:row.trueLongitude,
   sheeghroccheya:row.sheeghroccheya,
   meanTrueMidpoint:row.meanTrueMidpoint,
   cheshtaKendraDegrees:norm360(row.sheeghroccheya-row.meanTrueMidpoint)>180
    ?360-norm360(row.sheeghroccheya-row.meanTrueMidpoint)
    :norm360(row.sheeghroccheya-row.meanTrueMidpoint),
   virupa:row.meanTrueMidpoint>=0?row.meanLongitude>=0?(
    Math.min(norm360(row.sheeghroccheya-row.meanTrueMidpoint),
      360-norm360(row.sheeghroccheya-row.meanTrueMidpoint))/3
   ):null:null,
   meanLongitudeMethod:row.meanLongitudeMethod,
   meanLongitudeModel:row.meanLongitudeModel,
   trueLongitudeMethod:row.trueLongitudeMethod,
   sheeghroccheyaMethod:row.sheeghroccheyaMethod,
   referenceFrameId:FRAME_ID,source:'BPHS I Ch.27 vv.24–25 arithmetic with same-planet DE441 inputs'
  };
  return [tamil,Object.freeze(value)];
 })));
 return Object.freeze({
  engine:'TRUE_BPHS_SHADBALA_UNIFIED',
  engineProvider:'JPL_DE441',
  version:'2.0.0-de441',
  status:'PROVISIONAL_PRODUCTION',
  productionIntegrationAllowed:true,
  available:true,classicalCertified:false,
  tableIntegrityVerified:assembled.finalTotalsComplete,
  birth:Object.freeze({
   date:birth.date,time:birth.time,timeZone:birth.timeZone,
   utcOffsetMinutes:birth.utcOffsetMinutes,latitude:birth.latitude,
   longitude:birth.longitude,utcJd:birth.jdUt,ttJd:birth.jdTt,
   tdbJd:birth.jdTdb,ut1MinusUtcSeconds:birth.ut1MinusUtcSeconds,
   deltaTSeconds:birth.deltaTSeconds
  }),
  astronomy:Object.freeze({
   ephemeris:'JPL DE441',
   source:'JPL DE441 geometric heliocentric state vectors via SMV Cloudflare backend',
   positionDefinition:'Geometric planet-system-centre minus Earth; no light-time or aberration',
   timeScale:'Local Swiss UTC-to-UT1/TT conversion; TDB−TT periodic correction for Horizons epoch',
   trueLongitudeFrame:'DE441 geometric heliocentric state vectors transformed to selected mean ecliptic of date and same-epoch Lahiri Nirayana',
   effectiveLahiriOffsetDegrees,
   effectiveLahiriOffsetRateDegreesPerDay:effectiveLahiriOffsetRate,
   lahiriAyanamsaDegrees,
   frameModel:de441.frameModel,
   meanObliquityRadians,
   frameBiasApplied:false,nutationApplied:false,
   provider:de441.provider,
   bodyIds:Object.freeze({
    Earth:'399',Moon:'301',Mercury:'199',Venus:'299',
    MarsSystemBarycentre:'4',JupiterSystemBarycentre:'5',SaturnSystemBarycentre:'6'
   })
  }),
  bhava:bhavaResult,
  solarTime:temporal,
  frame:Object.freeze({
   id:FRAME_ID,epochJdUt:birth.jdUt,
   coordinateSystem:'Lahiri Nirayana mean ecliptic-of-date',
   frameModel:de441.frameModel,
   trueLongitudeSource:'JPL DE441 geometric heliocentric body state minus Earth state',
   meanLongitudeSource:'Same-planet DE441 heliocentric mean-anomaly vector minus Earth mean-anomaly vector',
   sheeghroccheyaSource:'Same-planet heliocentric osculating aphelion direction',
   cheshtaCalculationFrameId:FRAME_ID,
   effectiveLahiriOnly:true
  }),
  planetaryPositions:Object.freeze(planetaryPositions),
  cheshtaInputs:Object.freeze(cheshtaInputs),
  cheshtaResults,
  ...assembled
 });
}

export const TRUE_BPHS_DE441_ENGINE_METADATA=Object.freeze({
 id:'TRUE_BPHS_SHADBALA_UNIFIED',
 provider:'JPL_DE441',
 fallbackProvider:'TRUE_BPHS_SHADBALA_SWISS_EPHE',
 supportedCivilYears:[600,2999],
 frameSelection:'IAU-1976 for 1799–2202 inclusive; Owen 1990 outside that interval',
 frame:'Lahiri Nirayana',
 shadbala:'Seven grahas × six BPHS Bala components',
 totals:['Total Virupa','Total Rupa','Required Rupa','Ratio','Rank'],
 cheshtaInputs:'Same-planet DE441 Mean / True / own aphelion input for each of the five non-luminaries',
 fallbackVisibleError:false
});
