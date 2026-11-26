/**
 * BPHS I Chapter 27 verses 26–31: independent Bhava Bala assembly.
 * This module consumes the existing Sripati Bhava Madhya, planetary positions,
 * and already-calculated Shadbala totals. It never recalculates or mutates Shadbala.
 */
import { bphsSputaDrishtiVirupa } from './bphs-sputa-drishti.browser.mjs';

const SIGN_LORDS=Object.freeze([
 'செவ்வாய்','சுக்கிரன்','புதன்','சந்திரன்','சூரியன்','புதன்',
 'சுக்கிரன்','செவ்வாய்','குரு','சனி','சனி','குரு'
]);
const SEERSHODAYA=new Set([2,4,5,6,7,10]);
const PRISHTODAYA=new Set([0,1,3,8,9]);
const DUAL_COMMON=new Set([2,5,8,11]);
const OCCUPANT_PLUS=new Set(['குரு','புதன்']);
const OCCUPANT_MINUS=new Set(['சனி','செவ்வாய்','சூரியன்']);
const CLASSICAL=Object.freeze(['சூரியன்','சந்திரன்','செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி']);
const DAY_MS=86400000, TWILIGHT_MS=72*60000;
const norm360=x=>((x%360)+360)%360;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const round3=x=>Number.isFinite(x)?Number(x.toFixed(3)):null;

function beneficAspector(aspector,planets){
 if(['குரு','சுக்கிரன்'].includes(aspector.name))return true;
 const sun=planets.find(p=>p.name==='சூரியன்');
 const moon=planets.find(p=>p.name==='சந்திரன்');
 const elongation=sun&&moon?norm360(moon.longitude-sun.longitude):null;
 const waxing=elongation!==null&&elongation>0&&elongation<=180;
 if(aspector.name==='சந்திரன்')return waxing;
 if(aspector.name!=='புதன்')return false;
 const mercury=planets.find(p=>p.name==='புதன்');
 if(!mercury)return false;
 const sign=Math.floor(norm360(mercury.longitude)/30);
 const joinedMalefic=planets.some(p=>p.name!=='புதன்'&&
  (['சூரியன்','செவ்வாய்','சனி','ராகு','கேது'].includes(p.name)||
   (p.name==='சந்திரன்'&&!waxing))&&
  Math.floor(norm360(p.longitude)/30)===sign);
 return !joinedMalefic;
}
function bhavaDigReference(sign,degreeInSign,ascendant,midheaven){
 if([5,2,6,10].includes(sign)||(sign===8&&degreeInSign<15))
  return {name:'Descendant',longitude:norm360(ascendant+180)};
 if([0,1,4].includes(sign)||(sign===9&&degreeInSign<15)||(sign===8&&degreeInSign>=15))
  return {name:'Nadir',longitude:norm360(midheaven+180)};
 if([3,7].includes(sign))return {name:'Ascendant',longitude:norm360(ascendant)};
 if((sign===9&&degreeInSign>=15)||sign===11)
  return {name:'Meridian',longitude:norm360(midheaven)};
 throw new RangeError('BPHS Bhava Dig Bala sign quadrant is not classified');
}
function birthPeriod(solarTime,birthJdUt){
 const beforeRise=solarTime?.halfSunriseBeforeJdUt;
 const afterRise=solarTime?.halfSunriseAfterJdUt;
 const beforeSet=solarTime?.halfSunsetBeforeJdUt;
 const afterSet=solarTime?.halfSunsetAfterJdUt;
 const morning=finite(afterRise)&&birthJdUt>=afterRise-TWILIGHT_MS/DAY_MS&&birthJdUt<afterRise;
 const evening=finite(beforeSet)&&birthJdUt>beforeSet&&birthJdUt<=beforeSet+TWILIGHT_MS/DAY_MS;
 if(morning||evening)return Object.freeze({
  kind:'twilight',label:morning?'morning twilight':'evening twilight',
  source:'BPHS I Chapter 9 verse 14: three Nadikas (72 minutes) before half-disc sunrise or after half-disc sunset',
  halfDiscBoundary:morning?afterRise:beforeSet,
  windowStart:morning?afterRise-TWILIGHT_MS/DAY_MS:beforeSet,
  windowEnd:morning?afterRise:beforeSet+TWILIGHT_MS/DAY_MS
 });
 if(finite(beforeRise)&&finite(beforeSet)&&finite(afterSet)&&beforeRise>beforeSet&&birthJdUt>=beforeRise&&birthJdUt<afterSet)
  return Object.freeze({kind:'day',label:'day',source:'Geometric half-disc sunrise to half-disc sunset'});
 if(finite(beforeSet)&&finite(afterRise)&&birthJdUt>=beforeSet&&birthJdUt<afterRise)
  return Object.freeze({kind:'night',label:'night',source:'Outside geometric half-disc sunrise-to-sunset interval'});
 if(solarTime?.day===true)return Object.freeze({kind:'day',label:'day',source:'Existing provider sunrise/sunset day classification fallback'});
 if(solarTime?.night===true)return Object.freeze({kind:'night',label:'night',source:'Existing provider sunrise/sunset night classification fallback'});
 return Object.freeze({kind:'unavailable',label:'unavailable',source:'Provider day/night classification unavailable'});
}
function timeBonus(sign,period){
 if(period.kind==='day'&&SEERSHODAYA.has(sign))return 15;
 if(period.kind==='twilight'&&DUAL_COMMON.has(sign))return 15;
 if(period.kind==='night'&&PRISHTODAYA.has(sign))return 15;
 return 0;
}
export function calculateBphsBhavaBala({
 bhavas=[],planets=[],solarTime,birthJdUt,ascendant,midheaven,shadbalaRows={}
}={}){
 if(!Array.isArray(bhavas)||bhavas.length!==12||
    !Array.isArray(planets)||!finite(birthJdUt)||
    !finite(ascendant)||!finite(midheaven)||solarTime?.epochJdUt!==birthJdUt)
  return Object.freeze({available:false,reason:'Bhava Bala requires 12 Sripati Madhya values, same-epoch graha positions, and temporal/angle inputs.'});
 const frameId=bhavas[0]?.referenceFrameId;
 if(typeof frameId!=='string'||!frameId||
    bhavas.some(row=>row.referenceFrameId!==frameId)||
    !CLASSICAL.every(name=>planets.some(row=>row.name===name))||
    planets.some(row=>row.referenceFrameId!==frameId||row.epochJdUt!==birthJdUt))
  return Object.freeze({available:false,reason:'Bhava Bala withheld because the 12 Sripati Madhya and seven classical grahas do not share one verified frame and epoch.'});
 const period=birthPeriod(solarTime,birthJdUt);
 const rows=bhavas.map((bhava,index)=>{
  const house=index+1,madhya=Number(bhava.madhyaLongitude);
  if(bhava.house!==house||!finite(madhya))
   return Object.freeze({house,available:false,reason:'Sripati Bhava Madhya is missing or out of order.'});
  const sign=Math.floor(norm360(madhya)/30),degreeInSign=norm360(madhya)%30;
  const lord=SIGN_LORDS[sign];
  const reference=bhavaDigReference(sign,degreeInSign,ascendant,midheaven);
  let arc=norm360(madhya-reference.longitude);
  if(arc>180)arc=360-arc;
  const dig=arc/3;
  const aspects=[];
  for(const aspector of planets){
   if(!CLASSICAL.includes(aspector.name)||!finite(aspector.longitude))continue;
   const virupa=bphsSputaDrishtiVirupa(norm360(madhya-aspector.longitude),aspector.name);
   if(virupa>0)aspects.push(Object.freeze({
    planet:aspector.name,virupa:round3(virupa),benefic:beneficAspector(aspector,planets)
   }));
  }
  const hasBenefic=aspects.some(x=>x.benefic);
  const hasMalefic=aspects.some(x=>!x.benefic);
  // BPHS says add/reduce one-fourth for benefic/malefic aspect. Apply each
  // stated class once; where both classes aspect, the two quarter adjustments offset.
  const quarterAdjustment=dig*(hasBenefic?0.25:0)-dig*(hasMalefic?0.25:0);
  const specialAspects=aspects.filter(x=>['குரு','புதன்'].includes(x.planet));
  const specialDrik=specialAspects.reduce((sum,x)=>{
   const value=shadbalaRows[x.planet]?.components?.drik;
   return finite(value)?sum+value:NaN;
  },0);
  const lordShadbala=shadbalaRows[lord]?.totalVirupa;
  const occupants=planets.filter(p=>p.bhava===house&&CLASSICAL.includes(p.name));
  const occupantAdjustment=occupants.reduce((sum,p)=>
   sum+(OCCUPANT_PLUS.has(p.name)?60:OCCUPANT_MINUS.has(p.name)?-60:0),0);
  const specialTime=timeBonus(sign,period);
  const complete=finite(lordShadbala)&&finite(specialDrik)&&period.kind!=='unavailable';
  const total=complete?dig+quarterAdjustment+specialDrik+lordShadbala+occupantAdjustment+specialTime:null;
  return Object.freeze({
   house,available:complete,longitude:round3(norm360(madhya)),signIndex:sign,
   signName:['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'][sign],
   lord,digReference:reference.name,digReferenceLongitude:round3(reference.longitude),
   digBalaVirupa:round3(dig),beneficAspect:hasBenefic,maleficAspect:hasMalefic,
   aspectQuarterAdjustmentVirupa:round3(quarterAdjustment),aspects:Object.freeze(aspects),
   jupiterMercuryDrikBalaVirupa:round3(specialDrik),
   lordShadbalaVirupa:round3(lordShadbala),
   occupants:Object.freeze(occupants.map(p=>p.name)),
   occupantAdjustmentVirupa:round3(occupantAdjustment),
   birthPeriod:period.kind,timeBonusVirupa:specialTime,
   totalVirupa:round3(total),totalRupa:round3(total===null?null:total/60),
   reason:complete?null:period.kind==='unavailable'?'Birth period could not be classified from the half-disc solar events; the time bonus is not assumed to be zero.':'Bhava lord Shadbala or Jupiter/Mercury Drik Bala is unresolved; no total is invented.'
  });
 });
 return Object.freeze({
  available:rows.every(row=>row.available),method:'BPHS_CH27_V26_31_SRIPATI_BHAVA_MADHYA',
  source:'Brihat Parashara Hora Shastra I, Chapter 27 verses 26–31; twilight window BPHS I Chapter 9 verse 14',
  reference:'12 Sripati Bhava Madhya longitudes in the selected chart frame',
  birthPeriod:period,unit:'virupa',rows:Object.freeze(rows),
  limitations:Object.freeze([
   'The quarter aspect adjustment is applied once for each present class (benefic and/or malefic); simultaneous benefic and malefic classes offset.',
   'Jupiter/Mercury full Drik Bala is taken from the existing six-component Shadbala result; the Shadbala calculations are not modified.',
   'Twilight is 72 minutes before geometric half-disc sunrise or after geometric half-disc sunset; no civil/civil-twilight definition is substituted.'
  ])
 });
}
