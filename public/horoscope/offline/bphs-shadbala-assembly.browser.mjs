/**
 * Shared BPHS Shadbala assembly used by both DE441 online and Swiss offline
 * astronomical providers. Provider-specific state construction stops before
 * this boundary; all six Bala components and final totals are calculated here.
 */
import {
  SHADBALA_NATURAL, sthanaClassical, pakshaBala, ayanaBala, drikBalaClassical,
  bphsCh28UchchaKendraDegrees
} from './true-bphs-components.browser.mjs';
import { bphsCheshtaFromOrbitalElements } from './bphs-swiss-solar-cheshta.browser.mjs';
import { bphsGrahaYuddhaFromBaselines } from './bphs-shadbala-rectification.browser.mjs';
import { resolveBphsGrahaYuddha } from './bphs-graha-yuddha.browser.mjs';

const PLANETS=Object.freeze(['சூரியன்','சந்திரன்','செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி']);
const FIVE=Object.freeze(['செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி']);
const REQUIRED=Object.freeze({
 'சூரியன்':390,'சந்திரன்':360,'செவ்வாய்':300,'புதன்':420,
 'குரு':390,'சுக்கிரன்':330,'சனி':300
});
const DIG_IDEAL_HOUSE=Object.freeze({
 'சூரியன்':10,'செவ்வாய்':10,'சந்திரன்':4,'சுக்கிரன்':4,
 'குரு':1,'புதன்':1,'சனி':7
});
const DAYTIME_GRAHAS=new Set(['சூரியன்','குரு','சுக்கிரன்']);
const round3=x=>Math.round((x+Number.EPSILON)*1000)/1000;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const norm360=x=>((x%360)+360)%360;
const signedAngle=(a,b)=>((a-b+540)%360)-180;
const circularDistance=(a,b)=>Math.abs(signedAngle(a,b));

function fail(message){throw new Error('[BPHS_SHADBALA_ASSEMBLY] '+message);}
function validateProviderInputs({planetRows,bhavas,temporal,declinations,cheshtaInputs,frameId,epochJdUt}){
 if(!Array.isArray(planetRows)||!Array.isArray(bhavas)||bhavas.length!==12||
    !temporal||typeof frameId!=='string'||!frameId||!finite(epochJdUt)||
    temporal.epochJdUt!==epochJdUt||!finite(temporal.apparentSolarHour))
  fail('Incomplete same-epoch planetary, Bhava, temporal, or frame inputs');
 const byName=new Map();
 for(const row of planetRows){
  if(!row||typeof row.name!=='string'||byName.has(row.name))fail('Missing or duplicate planetary input row');
  for(const field of ['longitude','speed','eclipticLatitude'])
   if(!finite(row[field]))fail(row.name+' has non-finite '+field);
  if(row.referenceFrameId!==frameId||row.epochJdUt!==epochJdUt)
   fail(row.name+' planetary position frame/epoch mismatch');
  byName.set(row.name,row);
 }
 for(const name of PLANETS)if(!byName.has(name))fail('Missing required Shadbala graha '+name);
 for(const [index,bhava] of bhavas.entries()){
  if(bhava.house!==index+1||bhava.referenceFrameId!==frameId||
     bhava.epochJdUt!==epochJdUt||!finite(bhava.longitude))
   fail('Bhava Madhya '+(index+1)+' frame/epoch mismatch');
 }
 const declinationValues=declinations?.values||declinations;
 if(!declinationValues||typeof declinationValues!=='object')fail('Declination inputs are unavailable');
 if(declinations?.epochJdUt!==undefined&&declinations.epochJdUt!==epochJdUt)
  fail('Declination epoch does not match the natal epoch');
 for(const name of PLANETS)if(!finite(declinationValues[name]))
  fail('Missing finite declination for '+name);
 for(const name of FIVE){
  const input=cheshtaInputs?.[name];
  if(!input||input.epochJdUt!==epochJdUt||
     ![input.meanLongitude,input.truePlanetLongitude,input.sheeghroccheyaLongitude].every(finite))
   fail('Missing or mismatched same-planet Mean / True / Śīghroccheya input for '+name);
  for(const key of ['meanSunFrameId','meanPlanetFrameId','truePlanetFrameId','sheeghroccaFrameId'])
   if(input[key]!==frameId)fail(name+' '+key+' does not match the shared calculation frame');
 }
 return {byName,declinationValues};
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
 if(!finite(ayana))fail('Ayana Bala unavailable for '+planet);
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
function bphsCh28RasmiFromKendra(kendraDegrees){
 if(!finite(kendraDegrees)||kendraDegrees<0||kendraDegrees>=360)
  fail('BPHS Ch28 Rasmi requires a normalized Kendra in [0, 360) degrees');
 const folded=kendraDegrees>180?360-kendraDegrees:kendraDegrees;
 const signs=Math.floor(folded/30);
 const remainingDegrees=folded-signs*30;
 return 1+signs+(2*remainingDegrees/30);
}
function calculateIshtaKashta({planet,longitude,uchchaBala,sunLongitude,moonLongitude,
 sayanaSunLongitude,cheshtaInputs,frameId,epochJdUt,epochJdTt,epochJdTdb}){
 let kendra,source;
 if(planet==='சூரியன்'){
  if(!finite(sayanaSunLongitude))fail('BPHS Ch28 Sun Cheshta Kendra requires same-epoch Sayana Sun longitude');
  kendra=norm360(sayanaSunLongitude+90);
  source='BPHS I Ch28 vv3–4: same-epoch Sayana Sun + three Rasis';
 }else if(planet==='சந்திரன்'){
  const elongation=norm360(moonLongitude-sunLongitude);kendra=Math.min(elongation,360-elongation);
  source='BPHS I Ch28 v4: sidereal Moon minus sidereal Sun, folded at 180 degrees';
 }else{
  const input=cheshtaInputs[planet];
  kendra=bphsCheshtaFromOrbitalElements(input.meanLongitude,input.truePlanetLongitude,
   input.sheeghroccheyaLongitude).cheshtaKendraDegrees;
  source='BPHS I Ch27-defined Cheshta Kendra inputs for Mars through Saturn; Ch28 v3 Rasmi conversion';
 }
 const uchchaKendra=bphsCh28UchchaKendraDegrees(planet,longitude);
 const cheshtaForPhala=kendra/3;
 const uchchaRasmi=bphsCh28RasmiFromKendra(uchchaKendra);
 const cheshtaRasmi=bphsCh28RasmiFromKendra(kendra);
 const subhaRasmi=(uchchaRasmi+cheshtaRasmi)/2;
 const ishtaPhala=(((uchchaRasmi-1)*10)+((cheshtaRasmi-1)*10))/2;
 return Object.freeze({available:true,method:'TRUE_BPHS_CH28_RASMI_ISHTA_KASHTA',
  source:'Brihat Parashara Hora Shastra I, Chapter 28 verses 2–6',unit:'virupa',
  uchchaBala:round3(uchchaBala),uchchaKendraDegrees:round3(uchchaKendra),
  cheshtaForPhala:round3(cheshtaForPhala),cheshtaKendraDegrees:round3(kendra),
  uchchaRasmi:Number(uchchaRasmi.toFixed(6)),
  cheshtaRasmi:Number(cheshtaRasmi.toFixed(6)),subhaRasmi:Number(subhaRasmi.toFixed(6)),
  asubhaRasmi:Number((8-subhaRasmi).toFixed(6)),ishtaPhala:round3(ishtaPhala),
  kashtaPhala:round3(60-ishtaPhala),cheshtaKendraSource:source,
  rasmiRule:'Fold Kendra above 180 degrees; add one Rasi; double only the remaining degree/minute/second part',
  referenceFrameId:frameId,epochJdUt,epochJdTt,epochJdTdb,
  classicalCertified:false,provisional:false});
}
function rankRows(rows){
 // A graha with an unresolved BPHS Yuddha pair has no determined final
 // Shadbala total, so it must not receive a numeric rank from its pre-war
 // subtotal. Rank only the grahas whose final totals are source-determined.
 const all=Object.values(rows);
 const sorted=all.filter(x=>finite(x.ratio)&&x.warEvidence?.unresolvedGraha!==true)
  .sort((a,b)=>b.ratio-a.ratio||a.planet.localeCompare(b.planet));
 let prior=null,rank=0;
 sorted.forEach((row,index)=>{
  if(prior===null||Math.abs(row.ratio-prior)>1e-9)rank=index+1;
  rows[row.planet].rank=rank;
  rows[row.planet].rankDenominator=sorted.length;
  rows[row.planet].rankText=rank+' / '+sorted.length;
  prior=row.ratio;
 });
 for(const row of all){
  if(!finite(row.ratio)||row.warEvidence?.unresolvedGraha===true){
   row.rank=null;row.rankDenominator=null;row.rankText='—';
  }
 }
}
export function assembleBphsShadbala({
 planetRows,bhavas,temporal,declinations,cheshtaInputs,frameId,epochJdUt,
 epochJdTt=null,epochJdTdb=null,method='TRUE_BPHS_SHADBALA_PRODUCTION',
 source='Brihat Parashara Hora Shastra I, Chapter 27; Chapter 26 Sputa Drishti'
}={}){
 const {byName,declinationValues}=validateProviderInputs({
  planetRows,bhavas,temporal,declinations,cheshtaInputs,frameId,epochJdUt
 });
 const rasiPositions=Object.fromEntries(PLANETS.map(name=>[
  name,Math.floor(norm360(byName.get(name).longitude)/30)
 ]));
 const preWar={},rows={};
 for(const name of PLANETS){
  const planet=byName.get(name);
  if(!Number.isInteger(planet.bhava))fail('Sripati house placement unavailable for '+name);
  const sthana=sthanaClassical(name,planet.longitude,planet.bhava,rasiPositions);
  const dig=calculateDigBala(name,planet.longitude,bhavas.map(x=>x.longitude));
  const kala=calculateKalaBala(name,planetRows,temporal,declinationValues);
  const cheshta=calculateCheshtaBala(name,planetRows,declinationValues,cheshtaInputs);
  const naisargika=SHADBALA_NATURAL[name],drik=drikBalaClassical(name,planetRows);
  const sunRow=byName.get('சூரியன்');
  const sayanaSunLongitude=sunRow.tropicalGeometricTrueLongitude??sunRow.tropicalGeometricLongitude;
  const ishtaKashta=calculateIshtaKashta({planet:name,longitude:planet.longitude,uchchaBala:sthana.uccha,
   sunLongitude:sunRow.longitude,moonLongitude:byName.get('சந்திரன்').longitude,
   sayanaSunLongitude,cheshtaInputs,frameId,epochJdUt,epochJdTt,epochJdTdb});
  if(!finite(cheshta)||cheshta<0||cheshta>(name==='சூரியன்'||name==='சந்திரன்'?120:60))
   fail('Cheshta Bala outside its BPHS range for '+name);
  if(!finite(drik)||!finite(naisargika))fail('Drig/Naisargika Bala incomplete for '+name);
  const total=sthana.total+dig+kala.total+cheshta+naisargika+drik;
  preWar[name]=round3(total);
  rows[name]={available:true,planet:name,method,
   components:Object.freeze({sthana,dig,kala,cheshta:round3(cheshta),naisargika:round3(naisargika),drik:round3(drik)}),
   preWarTotalVirupa:round3(total),ishtaKashta,
   evidence:Object.freeze({
    epochJdUt,epochJdTdb,referenceFrameId:frameId,
    trueLongitudeSource:planet.positionSource||'Selected astronomical provider geocentric target centre minus Earth',
    meanLongitudeSource:cheshtaInputs[name]?.meanLongitudeMethod||'Sun/Moon use their BPHS special Cheshta rule',
    sheeghroccheyaSource:cheshtaInputs[name]?.sheeghroccheyaMethod||'Sun/Moon use their BPHS special Cheshta rule',
    solarTimeMethod:temporal.solarTimeMethod,
    cheshtaMethod:name==='சூரியன்'?'BPHS Ch27 v18: Sun Ayana Bala reused as Cheshta Bala'
     :name==='சந்திரன்'?'BPHS Ch27 v18: Moon Paksha Bala reused as Cheshta Bala'
     :'BPHS Ch27 vv24–25: same-planet Mean / geometric True / same-planet aphelion input; arithmetic midpoint and Kendra',
    cheshtaInputs:cheshtaInputs[name]||null
   })
  };
 }
 const yuddha=resolveBphsGrahaYuddha(planetRows);
 const adjustment=bphsGrahaYuddhaFromBaselines(yuddha.encounters,preWar);
 for(const name of PLANETS){
  const row=rows[name],war=adjustment.virupaByPlanet[name]??0;
  const unresolved=yuddha.unresolvedGrahas.includes(name);
  const preWarTotal=round3(row.preWarTotalVirupa+war);
  row.warAdjustmentVirupa=round3(war);
  // An unresolved Yuddha winner means the final BPHS total is unknown.
  // Keep the six-component pre-war subtotal visible, but do not mislabel it
  // as final Total/Rupa/Ratio or rank it.
  row.preWarTotalVirupa=round3(row.preWarTotalVirupa);
  row.totalVirupa=unresolved?null:preWarTotal;
  row.totalRupa=unresolved?null:round3(preWarTotal/60);
  row.requiredVirupa=REQUIRED[name];row.requiredRupa=round3(REQUIRED[name]/60);
  row.ratio=unresolved?null:row.totalRupa/row.requiredRupa;
  row.isStrong=unresolved?null:preWarTotal>=REQUIRED[name];
  row.warEvidence=Object.freeze({
   unresolvedGraha:unresolved,preWarTotalVirupa:row.preWarTotalVirupa,
   appliedAdjustmentVirupa:round3(war),postWarTotalVirupa:unresolved?null:preWarTotal,
   applicationStatus:unresolved?'NO_ADJUSTMENT_BPS_RULE_HAS_NO_DETERMINED_WINNER':'RESOLVED_ADJUSTMENT_APPLIED',
   rule:'BPHS I Chapter 27 verse 20: signed pre-war Shadbala difference is applied after the six Bala components when the BPHS II Chapter 79 verse 9 winner is determined'
  });
 }
 rankRows(rows);
 for(const row of Object.values(rows))Object.freeze(row);
 return Object.freeze({available:true,method,source,referenceFrameId:frameId,frameConsistent:true,
  epochJdUt,planets:Object.freeze(rows),preWarTotals:Object.freeze(preWar),
  yuddhaEvidence:yuddha,grahaYuddhaAdjustment:adjustment,
  finalTotalsComplete:Object.values(rows).every(x=>finite(x.totalVirupa)),
  unresolvedFinalTotalGrahas:Object.freeze([...yuddha.unresolvedGrahas]),
  classicalCertified:false,productionIntegrationAllowed:true,
  limitations:Object.freeze([
   'Provider supplies same-epoch geometric positions and declared frame metadata; the common BPHS assembly calculates all six components and final ranking.',
   'Five-planet Cheshta uses same-planet Mean / True / own heliocentric osculating aphelion inputs and BPHS I Chapter 27 verses 24–25 arithmetic.',
   'Sun/Moon special Cheshta values reuse Ayana/Paksha Bala per BPHS I Chapter 27 verse 18.',
   'Graha Yuddha is applied after the six component balances per BPHS I Chapter 27 verse 20.'
  ])});
}
