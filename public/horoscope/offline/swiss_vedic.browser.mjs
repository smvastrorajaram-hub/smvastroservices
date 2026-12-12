/* Full V10.7 browser port generated from authoritative SOURCE-swiss_vedic.js.
   Astrology formulas below are preserved; only Node sweph/fs/path bindings are replaced. */
import { getSwe, C as WC } from './wasm-provider.mjs';
import {initializeSwissSolarEvents,swissSolarEvents} from './swiss-solar-events.browser.mjs';
import {classifyNodeRasiDignity} from './node-rasi-dignity.mjs';
let swe=null;
const C={SE_SUN:WC.SUN,SE_MOON:WC.MOON,SE_MERCURY:WC.MERCURY,SE_VENUS:WC.VENUS,SE_MARS:WC.MARS,SE_JUPITER:WC.JUPITER,SE_SATURN:WC.SATURN,SE_MEAN_NODE:WC.MEAN_NODE,SE_GREG_CAL:1,SE_SIDM_LAHIRI:1,SEFLG_SWIEPH:2,SEFLG_SPEED:256,SEFLG_EQUATORIAL:2048,SEFLG_SIDEREAL:65536};
async function ensureSwe(date=null){
 const w=await getSwe(date?{date}:undefined);
 await initializeSwissSolarEvents(date);
 if(!swe){
  swe={
   get loadedEphemerisFiles(){return w.loadedEphemerisFiles||[];},
   ensureEphemerisFilesForDate(value){return w.ensureEphemerisFilesForDate?.(value)||Promise.resolve([]);},
   set_ephe_path(){return w.ephemerisPath||'/sweph';},
   set_sid_mode(){w.setSiderealLahiri();},
   utc_to_jd(y,mo,d,h,mi,sec){const r=w.utcToJd(y,mo,d,h,mi,sec);return {flag:0,error:null,data:[r.et,r.ut]};},
   calc(jd,id,flags){try{const r=w.calc(jd,id,flags);return {flag:r.retFlag,error:null,data:[r.longitude,r.latitude,r.distance,r.speed,r.latitudeSpeed,r.distanceSpeed]};}catch(e){return {flag:-1,error:e.message,data:[]};}},
   get_ayanamsa_ut(jd){return w.ayanamsa(jd);},
   houses_ex2(jd,flags,lat,lon,hs){try{const h=w.houses(jd,lat,lon,hs);return {flag:0,error:null,data:{houses:[0,...h.cusps],points:{ascendant:h.ascendant,mc:h.mc},ascmc:h.ascmc}};}catch(e){return {flag:-1,error:e.message,data:null};}}
  };
 }
 return swe;
}
const RASIS = ['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];
const NAKSHATRAS = ['அஸ்வினி','பரணி','கார்த்திகை','ரோகிணி','மிருகசீரிடம்','திருவாதிரை','புனர்பூசம்','பூசம்','ஆயில்யம்','மகம்','பூரம்','உத்திரம்','ஹஸ்தம்','சித்திரை','சுவாதி','விசாகம்','அனுஷம்','கேட்டை','மூலம்','பூராடம்','உத்திராடம்','திருவோணம்','அவிட்டம்','சதயம்','பூரட்டாதி','உத்திரட்டாதி','ரேவதி'];
const NAK_LORDS = ['கேது','சுக்கிரன்','சூரியன்','சந்திரன்','செவ்வாய்','ராகு','குரு','சனி','புதன்'];
const PLANETS = [
  ['சூரியன்', C.SE_SUN], ['சந்திரன்', C.SE_MOON], ['செவ்வாய்', C.SE_MARS], ['புதன்', C.SE_MERCURY],
  ['குரு', C.SE_JUPITER], ['சுக்கிரன்', C.SE_VENUS], ['சனி', C.SE_SATURN]
];
const nodeId = C.SE_MEAN_NODE;
function norm360(x){ x%=360; return x<0?x+360:x; }
function zodiac(lon){ const x=norm360(lon), i=Math.floor(x/30), d=x-i*30; return {index:i,sign:RASIS[i],degree:d}; }
function degText(x){ const z=zodiac(x), d=Math.floor(z.degree), m=Math.floor((z.degree-d)*60); return `${String(d).padStart(2,'0')}° ${String(m).padStart(2,'0')}′`; }
function degTextDms(x){ let v=((norm360(x)%30)+30)%30,total=Math.round(v*3600),d=Math.floor(total/3600),m=Math.floor(total%3600/60),s=total%60; if(s>=60){s=0;m++;} if(m>=60){m=0;d++;} return `${String(d).padStart(2,'0')}° ${String(m).padStart(2,'0')}′ ${String(s).padStart(2,'0')}″`; }
function nakshatra(lon){ const span=360/27, q=norm360(lon), i=Math.floor(q/span), within=q-i*span; return {index:i,name:NAKSHATRAS[i],pada:Math.floor(within/(span/4))+1,lord:NAK_LORDS[i%9]}; }
function navamsa(lon){
  const q=norm360(lon), r=Math.floor(q/30), part=Math.min(8,Math.floor((q%30)/(30/9)));
  const start=r%3===0?r:r%3===1?(r+8)%12:(r+4)%12;
  return {rasi:RASIS[(start+part)%12],pada:part+1};
}

// V156 Phase 1: planetary state and basic Vedic dignity.
// Longitudes are sidereal Lahiri values calculated above.
const EXALTATION = {
  'சூரியன்':{rasi:0,degree:10}, 'சந்திரன்':{rasi:1,degree:3},
  'செவ்வாய்':{rasi:9,degree:28}, 'புதன்':{rasi:5,degree:15},
  'குரு':{rasi:3,degree:5}, 'சுக்கிரன்':{rasi:11,degree:27},
  'சனி':{rasi:6,degree:20}
};
const DEBILITATION = {
  'சூரியன்':{rasi:6,degree:10}, 'சந்திரன்':{rasi:7,degree:3},
  'செவ்வாய்':{rasi:3,degree:28}, 'புதன்':{rasi:11,degree:15},
  'குரு':{rasi:9,degree:5}, 'சுக்கிரன்':{rasi:5,degree:27},
  'சனி':{rasi:0,degree:20}
};
const OWN_SIGNS = {
  'சூரியன்':[4], 'சந்திரன்':[3], 'செவ்வாய்':[0,7], 'புதன்':[2,5],
  'குரு':[8,11], 'சுக்கிரன்':[1,6], 'சனி':[9,10]
};
// Classical Moolatrikona spans, in degrees from the beginning of the sign.
const MOOLATRIKONA = {
  'சூரியன்':{rasi:4,from:0,to:20}, 'சந்திரன்':{rasi:1,from:3,to:30},
  'செவ்வாய்':{rasi:0,from:0,to:12}, 'புதன்':{rasi:5,from:15,to:20},
  'குரு':{rasi:8,from:0,to:10}, 'சுக்கிரன்':{rasi:6,from:0,to:15},
  'சனி':{rasi:10,from:0,to:20}
};
const NATURAL_RELATIONSHIPS = {
  'சூரியன்':{friends:['சந்திரன்','செவ்வாய்','குரு'],enemies:['சுக்கிரன்','சனி']},
  'சந்திரன்':{friends:['சூரியன்','புதன்'],enemies:[]},
  'செவ்வாய்':{friends:['சூரியன்','சந்திரன்','குரு'],enemies:['புதன்']},
  'புதன்':{friends:['சூரியன்','சுக்கிரன்'],enemies:['சந்திரன்']},
  'குரு':{friends:['சூரியன்','சந்திரன்','செவ்வாய்'],enemies:['புதன்','சுக்கிரன்']},
  'சுக்கிரன்':{friends:['புதன்','சனி'],enemies:['சூரியன்','சந்திரன்']},
  'சனி':{friends:['புதன்','சுக்கிரன்'],enemies:['சூரியன்','சந்திரன்','செவ்வாய்']}
};
// Standard Parashari/Vedic combustion thresholds measured from the Sun.
const COMBUSTION = {
  'சந்திரன்':null, 'செவ்வாய்':17, 'புதன்':{direct:14,retrograde:12},
  'குரு':11, 'சுக்கிரன்':{direct:10,retrograde:8}, 'சனி':15
};

function angularDistance(a,b){ const d=Math.abs(norm360(a)-norm360(b)); return Math.min(d,360-d); }
function planetaryState(name, lon, speed, sunLon){
  const z=zodiac(lon), r=z.index, retro=(name==='ராகு'||name==='கேது') ? true : Number(speed)<-1e-7;
  const ex=EXALTATION[name], deb=DEBILITATION[name], mt=MOOLATRIKONA[name];
  // BPHS Ch. 3, vv. 51–54: Taurus after the Moon's first 3° is
  // Moolatrikona; Mercury's Virgo spans are exaltation <15°, Moola 15°–20°,
  // and own sign 20°–30°. These ranges must override sign-only exaltation.
  const mtActive=!!(mt && r===mt.rasi && z.degree>=mt.from && z.degree<mt.to);
  const rel=NATURAL_RELATIONSHIPS[name]||{friends:[],enemies:[]};
  const signLord=[ 'செவ்வாய்','சுக்கிரன்','புதன்','சந்திரன்','சூரியன்','புதன்','சுக்கிரன்','செவ்வாய்','குரு','சனி','சனி','குரு' ][r];
  const nodeState=classifyNodeRasiDignity(name,lon);
  const ownSign=nodeState?nodeState.ownSign:(OWN_SIGNS[name]||[]).includes(r);
  const exalted=nodeState?nodeState.exalted:!!(ex&&r===ex.rasi&&
    !(name==='சந்திரன்'&&r===1&&z.degree>=3)&&
    !(name==='புதன்'&&r===5&&z.degree>=15));
  const debilitated=nodeState?nodeState.debilitated:!!(deb&&r===deb.rasi);
  const moolatrikona=nodeState?nodeState.moolatrikona:mtActive;
  let relationship=nodeState?.relationship??'சமம்';
  if(!nodeState){
    if(signLord===name) relationship='ஆட்சி';
    else if(rel.friends.includes(signLord)) relationship='நட்பு';
    else if(rel.enemies.includes(signLord)) relationship='பகை';
  }
  const dignity=nodeState?.dignity??(exalted?'உச்ச ராசி'
    :debilitated?'நீச ராசி'
    :moolatrikona?'மூலத்திரிகோணம்'
    :ownSign?'ஆட்சி'
    :'சமம்');
  const primaryStatus=nodeState?.primaryStatus??(exalted?'உச்சம்'
    :debilitated?'நீசம்'
    :moolatrikona?'மூலத்திரிகோணம்'
    :ownSign?'ஆட்சி'
    :relationship);
  const dist=angularDistance(lon,sunLon);
  let combustion=false, combustionLimit=null;
  const rule=COMBUSTION[name];
  if(rule!==null && rule!==undefined){ combustionLimit=typeof rule==='number'?rule:(retro?rule.retrograde:rule.direct); combustion=dist<=combustionLimit; }
  return {
    retrograde:retro, combustion, sunDistance:Number(dist.toFixed(6)),
    combustionLimit:combustionLimit, dignity, relationship, primaryStatus,
    exalted, debilitated, ownSign, moolatrikona, signLord,
    ...(nodeState?{scheme:nodeState.scheme,additionalStatuses:nodeState.additionalStatuses}:{})
  };
}
function enrichPlanetaryStates(planets){
  const sun=planets.find(p=>p.name==='சூரியன்');
  return planets.map(p=>({...p,strength:planetaryState(p.name,p.longitude,p.speed||0,sun?.longitude??p.longitude)}));
}


// V158 Phase 2: advanced planetary strength indicators.
// This is an SMV composite strength layer, not a claim of a classical
// six-bala Shadbala implementation. It keeps the underlying Lahiri/SWE
// longitudes untouched and exposes six transparent components for UI use.
const NATURAL_BALA = {
  'சூரியன்':60, 'சந்திரன்':51.43, 'செவ்வாய்':17.14, 'புதன்':25.71,
  'குரு':34.29, 'சுக்கிரன்':42.86, 'சனி':8.57
};
const DIG_IDEAL_HOUSE = {'சூரியன்':10,'செவ்வாய்':10,'சந்திரன்':4,'சுக்கிரன்':4,'குரு':1,'புதன்':1,'சனி':7};
const BENEFICS = new Set(['குரு','சுக்கிரன்','புதன்','சந்திரன்']);
const MALefics = new Set(['சூரியன்','செவ்வாய்','சனி','ராகு','கேது']);
function circularHouseDistance(h1,h2){
  const a=((Number(h1)-1+12)%12), b=((Number(h2)-1+12)%12);
  const d=Math.abs(a-b); return Math.min(d,12-d);
}
// V345: count houses forward from aspecting graha; do not change Dig Bala.
function directedHouseNumber(fromHouse,toHouse){
  const from=Number(fromHouse),to=Number(toHouse);
  if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||from>12||to<1||to>12)return null;
  return ((to-from+12)%12)+1;
}
const PHASE2_FULL_ASPECTS=Object.freeze({
  'செவ்வாய்':[4,7,8], 'குரு':[5,7,9], 'சனி':[3,7,10]
});
// Legacy SMV Phase-2 composite indicator, not BPHS Shadbala.
// It remains exposed as the separate strength2 field for compatibility;
// TRUE_BPHS_SHADBALA_SWISS_EPHE totals are assembled independently and never
// consume this speed/retrograde heuristic.
function phase2Strength(name, lon, house, speed, state, planets, jdUt){
  if(name==='ராகு'||name==='கேது') return {available:false,reason:'Nodes excluded from the seven-planet strength score'};
  if(!Number.isInteger(Number(house))||Number(house)<1||Number(house)>12){
    return {available:false,reason:'Bhava-dependent Phase-2 indicators are not assigned at an exact Bhava-Sandhi'};
  }
  const ideal=DIG_IDEAL_HOUSE[name]||1;
  const dig=Math.max(0,Math.min(60,60*(1-circularHouseDistance(house,ideal)/6)));
  const dignity=state?.exalted?60:state?.moolatrikona?50:state?.ownSign?45:state?.debilitated?10:30;
  const kendra=[1,4,7,10].includes(Number(house));
  const trikona=[1,5,9].includes(Number(house));
  const sthana=Math.max(0,Math.min(60,dignity+(kendra?5:0)+(trikona?5:0)-(state?.combustion?10:0)));
  const maxSpeed={
    'சந்திரன்':15.0,'சூரியன்':1.02,'செவ்வாய்':0.79,'புதன்':1.95,'குரு':0.23,'சுக்கிரன்':1.26,'சனி':0.09
  }[name]||1;
  const absSpeed=Math.abs(Number(speed)||0);
  let cheshta=Number.isFinite(absSpeed)?Math.min(60,(absSpeed/maxSpeed)*45):0;
  if(state?.retrograde) cheshta=Math.max(cheshta,45);
  if(state?.combustion) cheshta=Math.max(0,cheshta-5);
  // Day/night + weekday component kept deliberately transparent.
  const jdPart=Number.isFinite(Number(jdUt))?Number(jdUt):0;
  const weekday=((Math.floor(jdPart+1.5)%7)+7)%7; // 0 Sunday ... 6 Saturday
  const dayPlanet=['சூரியன்','சந்திரன்','செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி'][weekday];
  const kala=30+(dayPlanet===name?20:0)+(BENEFICS.has(name)?5:0);
  let drik=30;
  const targetLon=norm360(lon);
  for(const q of (planets||[])){
    if(q.name===name||q.name==='ராகு'||q.name==='கேது') continue;
    const qHouse=Number(q.bhava)||0;
    const aspectNumber=directedHouseNumber(qHouse,house);
    // Seventh aspect for seven grahas, plus special Parashari aspects.
    // Rahu/Ketu retain their existing exclusion from Phase 2.
    const fullAspects=PHASE2_FULL_ASPECTS[q.name]||[7];
    if(aspectNumber!==null&&fullAspects.includes(aspectNumber)){
      const w=BENEFICS.has(q.name)?4:-4;
      drik+=w; // only one contribution per graha / recipient house
    }
  }
  drik=Math.max(0,Math.min(60,drik));
  const components={sthana:Number(sthana.toFixed(2)),dig:Number(dig.toFixed(2)),kala:Number(kala.toFixed(2)),cheshta:Number(cheshta.toFixed(2)),naisargika:Number(NATURAL_BALA[name].toFixed(2)),drik:Number(drik.toFixed(2))};
  const total=Object.values(components).reduce((a,b)=>a+b,0);
  const percent=total/3.6;
  const grade=percent>=75?'Very Strong':percent>=60?'Strong':percent>=45?'Moderate':percent>=30?'Weak':'Very Weak';
  return {available:true,components,total:Number(total.toFixed(2)),percent:Number(percent.toFixed(1)),grade};
}
function enrichPhase2(planets,jdUt){
  return planets.map(p=>({...p,strength2:phase2Strength(p.name,p.longitude,p.bhava,p.speed,p.strength,planets,jdUt)}));
}



/* Swiss equatorial Sun adapter for apparent solar events and Upagraha calculations. */
function swissSunEquatorialAtUtcMs(utcMs){
  const d=new Date(utcMs);
  const r=swe.utc_to_jd(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate(),
    d.getUTCHours(),d.getUTCMinutes(),d.getUTCSeconds()+d.getUTCMilliseconds()/1000,
    C.SE_GREG_CAL);
  fail(r,'V363 Sun UT to Julian date');
  const q=swe.calc(r.data[0],C.SE_SUN,C.SEFLG_SWIEPH|C.SEFLG_EQUATORIAL);
  fail(q,'V363 Sun equatorial position');
  if(!Number.isFinite(q.data[1]))throw new RangeError('Swiss Sun declination missing');
  return {jdUt:r.data[1],rightAscensionDegrees:q.data[0],declinationDegrees:q.data[1]};
}

function setEphe(){ swe.set_ephe_path('/sweph'); return '/sweph'; }
function requiredSwissEpheFiles(date){
 const year=Number(String(date||'').slice(0,4));
 if(!Number.isInteger(year)||year<600||year>2999)return [];
 const suffix=['06','12','18','24'][Math.floor((year-600)/600)];
 return ['sepl_'+suffix+'.se1','semo_'+suffix+'.se1'];
}
function hasSwissEpheFiles(_ephe,date){
 const required=requiredSwissEpheFiles(date);
 return required.length===2&&required.every(name=>swe?.loadedEphemerisFiles?.includes(name));
}
function fail(result, what){
  if(!result) throw new Error(`${what}: Swiss Ephemeris returned no result`);
  if(result.error) throw new Error(`${what}: ${result.error}`);
  if(result.flag !== undefined && Number(result.flag) < 0) throw new Error(`${what}: Swiss Ephemeris calculation failed (flag ${result.flag})`);
  if(!Array.isArray(result.data) || !Number.isFinite(Number(result.data[0]))) throw new Error(`${what}: Swiss Ephemeris returned invalid data`);
}
function calcPlanetSafe(jdEt,id,flags,_fallbackFlags,name,useSwissFiles){
  if(!useSwissFiles)throw new Error('Swiss .se1 files for civil years 600–2999 are not loaded; no alternate ephemeris fallback is permitted.');
  const r=swe.calc(jdEt,id,flags);
  fail(r,name);
  if(id!==nodeId&&(Number(r.flag)&C.SEFLG_SWIEPH)!==C.SEFLG_SWIEPH)
    throw new Error(`${name}: Swiss planetary .se1 data was not used; alternate ephemeris fallback is forbidden.`);
  return {result:r,mode:'SWIEPH'};
}
function extractPoint(points, keyNames, index){
  for(const k of keyNames){ const v=points?.[k]; if(Array.isArray(v) && Number.isFinite(v[0])) return v[0]; if(Number.isFinite(v)) return v; }
  if(Array.isArray(points) && Number.isFinite(points[index])) return points[index];
  return null;
}
function houseCuspsFromResult(result,label='house calculation'){
  if(!result)throw new Error(`${label}: Swiss Ephemeris returned no result`);
  if(result.error)throw new Error(`${label}: ${result.error}`);
  if(result.flag!==undefined&&Number(result.flag)<0)throw new Error(`${label}: Swiss Ephemeris house calculation failed (flag ${result.flag})`);
  const data=result.data||{};
  if(!data||typeof data!=='object')throw new Error(`${label}: Swiss Ephemeris returned invalid house data`);
  const raw=data.houses||data.cusps||[];
  let values=[];
  if(Array.isArray(raw))values=raw;
  else if(raw&&typeof raw==='object'){
    if(Array.isArray(raw.houses))values=raw.houses;
    else if(Array.isArray(raw.cusps))values=raw.cusps;
    else values=Array.from({length:13},(_,i)=>raw[i]??raw[String(i)]);
  }
  const oneBased=values.length>=13;
  const cusps=Array.from({length:12},(_,i)=>norm360(Number(values[oneBased?i+1:i])));
  if(cusps.some(value=>!Number.isFinite(value)))throw new Error(`${label}: Swiss Ephemeris returned invalid house cusps`);
  return {data,cusps};
}
// Sripati Bhava-sandhi is an exact boundary, not the start of the next Bhava
// for phala assignment. This tolerance only absorbs 8-decimal numeric rounding;
// it is not an astrological orb.
const BHAVA_SANDHI_TOLERANCE_DEGREES = 1e-7;
function housePlacementFromCusps(lon,cusps){
  const value=Number(lon);
  if(!Number.isFinite(value)||!Array.isArray(cusps)||cusps.length!==12||
     cusps.some(c=>!Number.isFinite(Number(c)))){
    return {house:null,bhavaSandhi:null};
  }
  const x=norm360(value);
  const boundaries=cusps.map(c=>norm360(Number(c)));
  // Check every boundary before testing house intervals. Otherwise a point
  // just before the next cusp would already match the preceding interval and
  // could bypass the floating-point Sandhi tolerance.
  for(let i=0;i<12;i++){
    const a=boundaries[i],pos=norm360(x-a);
    if(Math.min(pos,360-pos)<=BHAVA_SANDHI_TOLERANCE_DEGREES){
      return {
        house:null,
        bhavaSandhi:{
          cuspIndex:i+1,
          longitude:Number(a.toFixed(8)),
          precedingHouse:i===0?12:i,
          followingHouse:i+1
        }
      };
    }
  }
  for(let i=0;i<12;i++){
    const a=boundaries[i],b=boundaries[(i+1)%12];
    const span=norm360(b-a),pos=norm360(x-a);
    if(pos < (span===0?360:span)) return {house:i+1,bhavaSandhi:null};
  }
  return {house:12,bhavaSandhi:null};
}
function houseFromCusps(lon,cusps){
  return housePlacementFromCusps(lon,cusps).house;
}
function midpointArc(a,b){
  return norm360(a + norm360(b-a)/2);
}
function bhavaDetails(arambhaCusps,madhyaCusps){
  if(!Array.isArray(arambhaCusps)||arambhaCusps.length!==12||
     !Array.isArray(madhyaCusps)||madhyaCusps.length!==12||
     [...arambhaCusps,...madhyaCusps].some(value=>!Number.isFinite(value))){
    throw new TypeError('Twelve finite Arambha and Madhya cusps are required');
  }
  // Swiss Ephemeris Sripati ('S') cusps are the shifted house boundaries:
  // S_i is the midpoint between Porphyry P_(i-1) and P_i.  Therefore P_i,
  // not midpoint(S_i,S_(i+1)), is the actual Bhava Madhya/Sphuta.
  // The next Sripati boundary remains this house's Antya.
  return arambhaCusps.map((c,i)=>{
    const next=arambhaCusps[(i+1)%12];
    const madhya=norm360(madhyaCusps[i]);
    const antya=next;
    const span=norm360(next-c);
    const offset=norm360(madhya-c);
    if(!(span>1e-8&&offset>1e-8&&offset<span-1e-8)){
      throw new RangeError(`Invalid Sripati Bhava geometry in house ${i+1}`);
    }
    const mz=zodiac(madhya);
    return {
      house:i+1,
      arambhaLongitude:Number(c.toFixed(8)),
      arambha:degText(c),
      longitude:Number(c.toFixed(8)),
      degree:degText(c),
      madhyaLongitude:Number(madhya.toFixed(8)),
      madhya:degText(madhya),
      // Bhava/Sphuta Rasi is the sign containing the Porphyry Madhya.
      rasi:mz.sign,
      rasiIndex:mz.index,
      nakshatra:nakshatra(madhya).name,
      antyaLongitude:Number(antya.toFixed(8)),
      antya:degText(antya)
    };
  });
}


// The legacy eight-part weekday ruler tables below are retained for the
// existing Gulika calculation only. Traditional Tamil Maandi now uses its
// weekday-specific 30-nazhigai fraction in traditionalTamilMaandi().
const UPAGRAHA_DAY = {
  0:['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn',null],
  1:['Moon','Mars','Mercury','Jupiter','Venus','Saturn',null,'Sun'],
  2:['Mars','Mercury','Jupiter','Venus','Saturn',null,'Sun','Moon'],
  3:['Mercury','Jupiter','Venus','Saturn',null,'Sun','Moon','Mars'],
  4:['Jupiter','Venus','Saturn',null,'Sun','Moon','Mars','Mercury'],
  5:['Venus','Saturn',null,'Sun','Moon','Mars','Mercury','Jupiter'],
  6:['Saturn',null,'Sun','Moon','Mars','Mercury','Jupiter','Venus']
};
const UPAGRAHA_NIGHT = {
  0:['Jupiter','Venus','Saturn',null,'Sun','Moon','Mars','Mercury'],
  1:['Venus','Saturn',null,'Sun','Moon','Mars','Mercury','Jupiter'],
  2:['Saturn',null,'Sun','Moon','Mars','Mercury','Jupiter','Venus'],
  3:['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn',null],
  4:['Moon','Mars','Mercury','Jupiter','Venus','Saturn',null,'Sun'],
  5:['Mars','Mercury','Jupiter','Venus','Saturn',null,'Sun','Moon'],
  6:['Mercury','Jupiter','Venus','Saturn','Sun','Moon','Mars',null]
};
const TA_TO_ID = {Sun:C.SE_SUN,Moon:C.SE_MOON,Mars:C.SE_MARS,Mercury:C.SE_MERCURY,Jupiter:C.SE_JUPITER,Venus:C.SE_VENUS,Saturn:C.SE_SATURN};
function upgUtcJd(date,time,offsetMinutes){
  const [y,mo,d]=String(date).split('-').map(Number), m=String(time).match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  // Convert seconds to fractional minutes. Adding the seconds integer
  // directly here shifts Swiss Ephemeris timestamps by up to 59 minutes.
  if(!m)return null; const local=Number(m[1])*60+Number(m[2])+Number(m[3]||0)/60; const utcTotal=local-offsetMinutes;
  const shift=Math.floor(utcTotal/1440), mins=((utcTotal%1440)+1440)%1440; const base=new Date(Date.UTC(y,mo-1,d)); base.setUTCDate(base.getUTCDate()+shift);
  const yy=base.getUTCFullYear(), mm=base.getUTCMonth()+1, dd=base.getUTCDate(), hh=Math.floor(mins/60), mi=Math.floor(mins%60), sec=(mins-Math.floor(mins))*60;
  const r=swe.utc_to_jd(yy,mm,dd,hh,mi,sec,C.SE_GREG_CAL); return r&&r.data?[r.data[1],r.data[0]]:null;
}
function upgSolarRiseSet(date,lat,lon,offsetMinutes){
  const events=upgAccurateSolarEvents(date,lat,lon,offsetMinutes);
  if(!events)return null;
  const toMinutes=value=>{const m=String(value||'').match(/^(\d{2}):(\d{2}):(\d{2})$/);return m?Number(m[1])*60+Number(m[2])+Number(m[3])/60:null;};
  const sunrise=toMinutes(events.sunrise),sunset=toMinutes(events.sunset);
  return sunrise==null||sunset==null?null:{sunrise,sunset,ephemerisBased:true,model:events.model};
}

const MAANDI_DAY_NAZHIGAI = [26,22,18,14,10,6,2];
const MAANDI_NIGHT_NAZHIGAI = [10,6,2,26,22,18,14];
const UPAGRAHA_SOLAR_EVENT_CACHE = new Map();
function upgAccurateSolarEvents(date,lat,lon,offsetMinutes){
  const key=[date,Number(lat).toFixed(6),Number(lon).toFixed(6),Number(offsetMinutes)].join('|');
  if(UPAGRAHA_SOLAR_EVENT_CACHE.has(key))return UPAGRAHA_SOLAR_EVENT_CACHE.get(key);
  const events=swissSolarEvents(date,Number(lat),Number(lon),Number(offsetMinutes));
  const toMinutes=value=>{
    const m=String(value||'').match(/^(\d{2}):(\d{2}):(\d{2})$/);
    return m?Number(m[1])*60+Number(m[2])+Number(m[3])/60:null;
  };
  // Keep the shared Swiss event timestamps, while exposing the minute fields
  // consumed by bookUpagrahas and the legacy solar-day calculations.
  const result=events?{...events,
    sunriseMinutes:toMinutes(events.sunrise),
    sunsetMinutes:toMinutes(events.sunset)
  }:null;
  UPAGRAHA_SOLAR_EVENT_CACHE.set(key,result);
  if(UPAGRAHA_SOLAR_EVENT_CACHE.size>96)UPAGRAHA_SOLAR_EVENT_CACHE.delete(UPAGRAHA_SOLAR_EVENT_CACHE.keys().next().value);
  return result;
}
function upgAddDateDays(date,days){
  const d=new Date(String(date)+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+Number(days));return d.toISOString().slice(0,10);
}
function upgLocalPartsFromUtcMs(utcMs,offsetMinutes){
  const d=new Date(Number(utcMs)+Number(offsetMinutes)*60000);
  return {date:d.toISOString().slice(0,10),
    time:String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0')+':'+String(d.getUTCSeconds()).padStart(2,'0')};
}
function traditionalTamilMaandi(date,time,lat,lon,offsetMinutes,houseSystem='S'){
  const m=String(time||'').match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
  if(!m||Number(m[1])>23)return null;
  const birthUtcMs=Date.parse(String(date)+'T00:00:00Z')+(Number(m[1])*3600+Number(m[2])*60+Number(m[3]||0))*1000-Number(offsetMinutes)*60000;
  const safeSolarEvents=day=>{try{return upgAccurateSolarEvents(day,lat,lon,offsetMinutes);}catch(_error){return null;}};
  const today=safeSolarEvents(date);
  if(!today||!Number.isFinite(birthUtcMs))return null;
  let start,end,solarDate,daytime;
  if(birthUtcMs<today.sunriseUtcMs){
    solarDate=upgAddDateDays(date,-1);
    const previous=safeSolarEvents(solarDate);
    if(!previous)return null;
    start=previous.sunsetUtcMs;end=today.sunriseUtcMs;daytime=false;
  }else if(birthUtcMs>=today.sunsetUtcMs){
    solarDate=String(date);
    const next=safeSolarEvents(upgAddDateDays(date,1));
    if(!next)return null;
    start=today.sunsetUtcMs;end=next.sunriseUtcMs;daytime=false;
  }else{
    solarDate=String(date);start=today.sunriseUtcMs;end=today.sunsetUtcMs;daytime=true;
  }
  if(!(Number.isFinite(start)&&Number.isFinite(end)&&end>start))return null;
  const weekday=new Date(solarDate+'T00:00:00Z').getUTCDay();
  const nazhigai=(daytime?MAANDI_DAY_NAZHIGAI:MAANDI_NIGHT_NAZHIGAI)[weekday];
  const instant=Math.round((start+(end-start)*nazhigai/30)/1000)*1000;
  const local=upgLocalPartsFromUtcMs(instant,offsetMinutes),jd=upgUtcJd(local.date,local.time,offsetMinutes);
  const ascLon=upgAscAtJd(jd,lat,lon,houseSystem);
  if(!Number.isFinite(ascLon))return null;
  return {longitude:ascLon,localTime:local.time,nazhigai,weekday,daytime,solarDate,
    solarIntervalStartUtcMs:start,solarIntervalEndUtcMs:end,
    method:'Traditional Tamil Maandi: weekday-specific '+nazhigai+'/30 of actual '+(daytime?'day':'night')+'; rising Lagna at that instant'};
}

function upgAscAtJd(jdUt,lat,lon,houseSystem='S'){
  if(!Array.isArray(jdUt))return null;
  const hs=houseSystem||'S'; const h=swe.houses_ex2(jdUt[0],C.SEFLG_SIDEREAL,Number(lat),Number(lon),hs); const pts=h?.data?.points||h?.data?.ascmc||{};
  const x=extractPoint(pts,['ascendant','ASC','asc'],0); return Number.isFinite(x)?norm360(x):null;
}
function bookUpagrahas(date,time,lat,lon,offsetMinutes,houseSystem='S'){
  const [Y,M,D]=String(date).split('-').map(Number);
  const m=String(time||'').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if(!m)return null;
  const birthSeconds=Number(m[1])*3600+Number(m[2])*60+Number(m[3]||0);
  const safeSolarEvents=dayDate=>{try{return upgAccurateSolarEvents(dayDate,lat,lon,offsetMinutes);}catch(_error){return null;}};
  const rs=safeSolarEvents(date);
  if(!rs)return null;
  const sunriseSecondsFloat=Number(rs.sunriseMinutes)*60,sunsetSecondsFloat=Number(rs.sunsetMinutes)*60;
  const day=birthSeconds>=sunriseSecondsFloat&&birthSeconds<=sunsetSecondsFloat;
  // The weekday for the Hindu day changes at sunrise. A pre-sunrise birth
  // belongs to the previous sunrise-day and its preceding sunset-to-sunrise span.
  const dt=new Date(Date.UTC(Y,M-1,D));
  let wd=dt.getUTCDay();
  if(!day&&birthSeconds<sunriseSecondsFloat)wd=(wd+6)%7;
  const rulers=(day?UPAGRAHA_DAY:UPAGRAHA_NIGHT)[wd];
  let solarAnchorDate=String(date),startSeconds,spanSeconds;
  if(day){
    startSeconds=sunriseSecondsFloat;
    spanSeconds=sunsetSecondsFloat-sunriseSecondsFloat;
  }else if(birthSeconds<sunriseSecondsFloat){
    solarAnchorDate=upgAddDateDays(date,-1);
    const previous=safeSolarEvents(solarAnchorDate);
    if(!previous)return null;
    startSeconds=Number(previous.sunsetMinutes)*60;
    spanSeconds=(86400+sunriseSecondsFloat)-startSeconds;
  }else{
    const next=safeSolarEvents(upgAddDateDays(date,1));
    if(!next)return null;
    startSeconds=sunsetSecondsFloat;
    spanSeconds=(86400+Number(next.sunriseMinutes)*60)-startSeconds;
  }
  if(!(Number.isFinite(startSeconds)&&Number.isFinite(spanSeconds)&&spanSeconds>0))return null;
  const partSeconds=spanSeconds/8,partMinutes=partSeconds/60;
  const make=(planet,offsetPart=0)=>{
    const partIndex=planet==='Gulika'?rulers.indexOf('Saturn'):rulers.indexOf(planet);
    if(partIndex<0)return null;
    const absoluteSeconds=startSeconds+partSeconds*(partIndex+offsetPart);
    const dayOffset=Math.floor(absoluteSeconds/86400);
    let baseDate=upgAddDateDays(solarAnchorDate,dayOffset);
    let localSeconds=Math.round(((absoluteSeconds%86400)+86400)%86400);
    if(localSeconds>=86400){
      localSeconds=0;
      baseDate=upgAddDateDays(baseDate,1);
    }
    const hh=Math.floor(localSeconds/3600),mm=Math.floor(localSeconds%3600/60),sec=localSeconds%60;
    const tm=String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0')+':'+String(sec).padStart(2,'0');
    const jd=upgUtcJd(baseDate,tm,offsetMinutes);
    const ascLon=upgAscAtJd(jd,lat,lon,houseSystem);
    return {localTime:tm,part:partIndex+1,longitude:ascLon};
  };
  // BPHS Ch.3 vv.66-70 name the planetary portions. Verse 70 explicitly
  // defines Gulika as the ascendant at the start of Saturn's part; apply that
  // same start-of-part ascendant rule to the other four Kala Vela portions.
  const kala=make('Sun'),mrityu=make('Mars'),yamagantaka=make('Jupiter'),ardhaprahara=make('Mercury');
  // Keep Gulika and Maandi independent: BPHS Gulika is the ascendant at
  // Saturn-part start; this project's BPHS Maandi convention is its midpoint.
  const gul=make('Gulika',0),maandi=make('Gulika',0.5);
  const fmt=(x,withSeconds=false)=>{
    if(!x||!Number.isFinite(x.longitude))return null;
    const z=zodiac(x.longitude),nk=nakshatra(x.longitude);
    return {longitude:Number(x.longitude.toFixed(8)),degree:withSeconds?degTextDms(x.longitude):degText(x.longitude),
      degreeDms:degTextDms(x.longitude),rasi:z.sign,nakshatra:nk.name,pada:nk.pada,
      localTime:x.localTime,part:x.part,nazhigai:x.nazhigai,method:x.method};
  };
  return {
    kala:fmt(kala),mrityu:fmt(mrityu),yamagantaka:fmt(yamagantaka),ardhaprahara:fmt(ardhaprahara),
    gulika:fmt(gul),maandi:fmt(maandi,true),daytime:day,weekday:wd,
    sunriseMinutes:rs.sunriseMinutes,sunsetMinutes:rs.sunsetMinutes,
    sunriseSeconds:Math.round(sunriseSecondsFloat),sunsetSeconds:Math.round(sunsetSecondsFloat),
    partMinutes,partSeconds,
    method:'BPHS Chapter 3 Kala Vela; Gulika at Saturn-part start; Maandi at Saturn-part midpoint'
  };
}
function specialLagnaSunriseReference(date,time,lat,lon,offsetMinutes,flags,moshierFlags,useSwissFiles){
  const m=String(time||'').match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?/);
  if(!m) return null;
  const birthMin=Number(m[1])*60+Number(m[2])+Number(m[3]||0)/60;
  const [Y,M,D]=String(date).split('-').map(Number);
  const same=upgSolarRiseSet(date,lat,lon,offsetMinutes);
  let riseDate=date, rise=same;
  // For a birth before sunrise, Chapter 5's sunrise reference belongs to the
  // previous sunrise, not the sunrise later on the civil birth date.
  if(birthMin<same.sunrise){
    const prev=new Date(Date.UTC(Y,M-1,D)); prev.setUTCDate(prev.getUTCDate()-1);
    riseDate=prev.toISOString().slice(0,10);
    rise=upgSolarRiseSet(riseDate,lat,lon,offsetMinutes);
  }
  const riseMinutes=Number(rise?.sunrise);
  if(!Number.isFinite(riseMinutes)) return null;
  let elapsed=birthMin-riseMinutes;
  if(riseDate!==date) elapsed=birthMin+1440-riseMinutes;
  const hh=Math.floor(riseMinutes/60), mm=Math.floor(riseMinutes%60), sec=(riseMinutes-Math.floor(riseMinutes))*60;
  const riseTime=`${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}:${String(Math.round(sec)).padStart(2,'0')}`;
  const jd=upgUtcJd(riseDate,riseTime,offsetMinutes);
  if(!jd) return null;
  const calc=calcPlanetSafe(jd[0],C.SE_SUN,flags,moshierFlags,'சூரியன்',useSwissFiles);
  const sunLon=norm360(calc.result.data[0]);
  return {sunriseDate:riseDate,sunriseMinutes:riseMinutes,sunriseLocalTime:riseTime,sunLongitudeAtSunrise:Number(sunLon.toFixed(8)),elapsedMinutes:Number(elapsed.toFixed(6)),approxSunrise:true};
}

function calculateSwissReady({date,time,lat,lon,height=0,houseSystem,timezone='Asia/Kolkata',utcOffsetMinutes=330,positionsOnly=false}){
  // positionsOnly: transit / return-search callers need planet positions, signs, speed and
  // combustion only. Skip the birth-only Shadbala/BPHS solar-event search, book Upagrahas and
  // special-Lagna sunrise work, which are by far the most expensive steps of this function.
  if(!swe) throw new Error('Swiss Ephemeris WASM is not initialized.');
  const ds=String(date||''); const ts=String(time||'');
  const m=ts.match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
  if(!m)throw new Error('பிறந்த நேரம் HH:MM:SS வடிவில் சரியாக உள்ளிடவும்.');
  const hh=Number(m[1]), mm=Number(m[2]), ss=Number(m[3]||0); if(hh>23) throw new Error('பிறந்த நேரம் சரியாக உள்ளிடவும்.');
  const rawLatitude=lat, rawLongitude=lon;
  if(rawLatitude===null||rawLatitude===undefined||String(rawLatitude).trim()===''||rawLongitude===null||rawLongitude===undefined||String(rawLongitude).trim()==='') throw new Error('Latitude / Longitude சரியாக உள்ளிடவும்.');
  const latitude=Number(rawLatitude), longitude=Number(rawLongitude); if(!Number.isFinite(latitude)||latitude<-90||latitude>90||!Number.isFinite(longitude)||longitude<-180||longitude>180) throw new Error('Latitude / Longitude சரியாக உள்ளிடவும்.');
  const [y,mo,d]=ds.split('-').map(Number);
  // Reject rollover dates (e.g. 2025-02-29 must not silently become March 1).
  const civilDate=new Date(0); civilDate.setUTCFullYear(y,mo-1,d);
  if(y<600||y>2999||!Number.isFinite(+civilDate)||civilDate.getUTCFullYear()!==y||civilDate.getUTCMonth()!==mo-1||civilDate.getUTCDate()!==d) throw new Error('Swiss Ephemeris கணக்கீட்டிற்கு Gregorian ஆண்டு 600–2999 வரம்புக்குள் இருக்க வேண்டும்; தேதி சரியாக உள்ளிடவும்.');
  const offsetMinutes=Number(utcOffsetMinutes);
  if(!Number.isFinite(offsetMinutes) || offsetMinutes < -720 || offsetMinutes > 840) throw new Error('UTC offset சரியாக உள்ளிடவும்.');
  const localTotalSeconds=hh*3600+mm*60+ss;
  const utcTotalSeconds=localTotalSeconds-offsetMinutes*60;
  const dayShift=Math.floor(utcTotalSeconds/86400);
  const normalizedSeconds=((utcTotalSeconds%86400)+86400)%86400;
  const utcBase=new Date(Date.UTC(y,mo-1,d));
  utcBase.setUTCDate(utcBase.getUTCDate()+dayShift);
  const uy=utcBase.getUTCFullYear(), umo=utcBase.getUTCMonth()+1, ud=utcBase.getUTCDate();
  const uhh=Math.floor(normalizedSeconds/3600), umm=Math.floor(normalizedSeconds%3600/60), uss=normalizedSeconds%60;
  const utc=swe.utc_to_jd(uy,umo,ud,uhh,umm,uss,C.SE_GREG_CAL); fail(utc,'UTC/JD');
  const [jdEt,jdUt]=utc.data;
  const ephePath=setEphe();
  if(typeof swe.set_sid_mode==='function' && C.SE_SIDM_LAHIRI!==undefined) swe.set_sid_mode(C.SE_SIDM_LAHIRI, 0, 0);
  const useSwissFiles=hasSwissEpheFiles(ephePath,ds);
  if(!useSwissFiles)throw new Error('Swiss Ephemeris .se1 files covering civil years 600–2999 are required. No alternate ephemeris fallback is permitted.');
  const flags=C.SEFLG_SWIEPH|C.SEFLG_SIDEREAL|C.SEFLG_SPEED;
  const moshierFlags=0;
  const planets=[];
  let calculationMode='SWIEPH';
  for(const [ta,id] of PLANETS){ const calc=calcPlanetSafe(jdEt,id,flags,moshierFlags,ta,useSwissFiles); const r=calc.result; calculationMode='SWIEPH'; const sid=norm360(r.data[0]); const z=zodiac(sid), nk=nakshatra(sid); planets.push({name:ta,longitude:Number(sid.toFixed(8)),degree:degText(sid),rasi:z.sign,nakshatra:nk.name,pada:nk.pada,lord:nk.lord,speed:Number((r.data[3]||0).toFixed(8)),eclipticLatitude:Number.isFinite(r.data[1])?Number(r.data[1].toFixed(8)):null,navamsa:navamsa(sid)}); }
  const nodeCalc=calcPlanetSafe(jdEt,nodeId,flags,moshierFlags,'ராகு',useSwissFiles); calculationMode='SWIEPH'; const rn=nodeCalc.result; const rahu=norm360(rn.data[0]), ketu=norm360(rahu+180);
  for(const [name,sid] of [['ராகு',rahu],['கேது',ketu]]){ const z=zodiac(sid), nk=nakshatra(sid); planets.push({name,longitude:Number(sid.toFixed(8)),degree:degText(sid),rasi:z.sign,nakshatra:nk.name,pada:nk.pada,lord:nk.lord,speed:0,navamsa:navamsa(sid)}); }
  // Numeric Lahiri ayanamsa for the UI. sweph returns {flag,error,data}.
  // Keep the label separate so the frontend can safely format the numeric value.
  // sweph 2.10.3-7 bindings may expose swe_get_ayanamsa_ut() as either
  // a numeric return value or an Ayanamsa result object { flag, error, data }.
  // Normalize both forms instead of assuming .data is always present.
  const ayRes = typeof swe.get_ayanamsa_ut === 'function' ? swe.get_ayanamsa_ut(jdUt) : null;
  let ayanamsaValue = null;
  if(Number.isFinite(Number(ayRes))){
    ayanamsaValue = Number(ayRes);
  } else if(ayRes && typeof ayRes === 'object'){
    if(ayRes.error) throw new Error(`அயனாம்சம்: ${ayRes.error}`);
    if(ayRes.flag !== undefined && Number(ayRes.flag) < 0) throw new Error(`அயனாம்சம்: Swiss Ephemeris failed (flag ${ayRes.flag})`);
    const rawAyan = Array.isArray(ayRes.data) ? ayRes.data[0] : ayRes.data;
    if(Number.isFinite(Number(rawAyan))) ayanamsaValue = Number(rawAyan);
  }
  if(!Number.isFinite(ayanamsaValue)){
    throw new Error('அயனாம்சம்: Swiss Ephemeris returned invalid data');
  }
  const hs=houseSystem || 'S';
  const hres=swe.houses_ex2(jdUt, C.SEFLG_SIDEREAL, latitude, longitude, hs);
  const {data:hd,cusps}=houseCuspsFromResult(hres,'பாவ/லக்னம்');
  const points=hd.points||hd.ascmc||{}; const asc=extractPoint(points,['ascendant','ASC','asc'],0); const mc=extractPoint(points,['mc','MC','mediumCoeli'],1);
  const ascLon=Number.isFinite(asc)?norm360(asc):cusps[0];
  const ascZ=zodiac(ascLon), ascNk=nakshatra(ascLon);

  // Lightweight Calendar position sampling needs only the nine geocentric
  // sidereal longitudes, their basic combustion state, and the Ascendant.
  // Return before the second Porphyry-cusp calculation, Bhava construction,
  // and Phase-2 enrichment. This keeps every astronomical input identical
  // while avoiding a full natal-chart build for each five-minute sample.
  if(positionsOnly){
    const positionPlanets=enrichPlanetaryStates(planets);
    const moon=positionPlanets.find(p=>p.name==='சந்திரன்');
    return {
      ok:true,engine:'Swiss Ephemeris',engineVersion:'sweph 2.10.3-7 / Swiss Ephemeris 2.10.03',
      ephemerisMode:calculationMode,ephemerisFilesPresent:useSwissFiles,
      zodiac:'Sidereal',ayanamsa:ayanamsaValue,ayanamsaName:'Lahiri',
      houseSystem:hs==='S'?'Sripati':hs==='P'?'Placidus':hs,
      ephemerisPath:'/sweph',
      lagna:{longitude:Number(ascLon.toFixed(8)),degree:degText(ascLon),rasi:ascZ.sign,nakshatra:ascNk.name,pada:ascNk.pada,mc:Number.isFinite(mc)?Number(norm360(mc).toFixed(8)):null},
      moonRasi:moon.rasi,moonNakshatra:moon.nakshatra,moonPada:moon.pada,
      planets:positionPlanets,
      upagrahas:null
    };
  }

  // Sripati ('S') returns the shifted Arambha boundaries. Swiss Ephemeris
  // defines each Bhava Madhya as the corresponding original Porphyry ('O') cusp.
  const madhyaCusps=hs==='S'
    ?houseCuspsFromResult(swe.houses_ex2(jdUt,C.SEFLG_SIDEREAL,latitude,longitude,'O'),'Sripati Porphyry Bhava Madhya').cusps
    :cusps.map((c,i)=>midpointArc(c,cusps[(i+1)%12]));
  const bhavas=bhavaDetails(cusps,madhyaCusps);
  const bookUpagraha=bookUpagrahas(date,time,latitude,longitude,offsetMinutes,hs);
  const specialLagnaReference=specialLagnaSunriseReference(date,time,latitude,longitude,offsetMinutes,flags,moshierFlags,useSwissFiles);
  const enriched0=enrichPlanetaryStates(planets.map(p=>{
    const placement=housePlacementFromCusps(p.longitude,cusps);
    return {...p,bhava:placement.house,bhavaSandhi:placement.bhavaSandhi};
  }));
  const enriched2=enrichPhase2(enriched0,jdUt);
  // TRUE_BPHS_SHADBALA_SWISS_EPHE is added by the server wrapper; no parallel calculator is used here.
  const enriched=enriched2;
  const d9Lagna=navamsa(ascLon);
  const moon=enriched.find(p=>p.name==='சந்திரன்');
  return {
    ok:true, engine:'Swiss Ephemeris', engineVersion:'sweph 2.10.3-7 / Swiss Ephemeris 2.10.03', ephemerisMode:calculationMode, ephemerisFilesPresent:useSwissFiles, zodiac:'Sidereal', ayanamsa:ayanamsaValue, ayanamsaName:'Lahiri', houseSystem:hs==='S'?'Sripati':hs==='P'?'Placidus':hs, ephemerisPath:'/sweph',
    birth:{date,time,timezone,utcOffsetMinutes:offsetMinutes,utcDate:`${uy}-${String(umo).padStart(2,'0')}-${String(ud).padStart(2,'0')}`,utcTime:`${String(uhh).padStart(2,'0')}:${String(umm).padStart(2,'0')}`,latitude,longitude,utc_jd:Number(jdUt.toFixed(8)),et_jd:Number(jdEt.toFixed(8))},
    lagna:{longitude:Number(ascLon.toFixed(8)),degree:degText(ascLon),rasi:ascZ.sign,nakshatra:ascNk.name,pada:ascNk.pada,mc:Number.isFinite(mc)?Number(norm360(mc).toFixed(8)):null},
    specialLagnaReference,
    moonRasi:moon.rasi,moonNakshatra:moon.nakshatra,moonPada:moon.pada,
    planets:enriched,
    upagrahas:bookUpagraha,
    bhavas,
    navamsa:{lagna:d9Lagna,planets:[{name:'லக்னம்',longitude:ascLon,degree:degText(ascLon),rasi:ascZ.sign,navamsa:d9Lagna,bhava:1},...enriched]},
    swissValidation:{latitude:Number(latitude.toFixed(8)),longitude:Number(longitude.toFixed(8)),utcJd:Number(jdUt.toFixed(8)),ayanamsaMode:'Lahiri',houseSystem:hs,timezone,utcOffsetMinutes:offsetMinutes,ephemerisPath:ephePath,ephemerisFilesPresent:useSwissFiles,ascendantSource:'Swiss Ephemeris houses_ex2()',houseCuspSource:'Swiss Ephemeris houses_ex2()'},
    calculatedAt:new Date().toISOString()
  };
}


export async function calculateSwiss(input){ await ensureSwe(input?.date); return calculateSwissReady(input); }
export function calculateSwissSync(input){ return calculateSwissReady(input); }
// Light variant for transit sampling: same planet positions, no birth-only strength work.
export function calculateSwissPositionsSync(input){ return calculateSwissReady({...input,positionsOnly:true}); }
export const __test=Object.freeze({houseFromCusps,housePlacementFromCusps,bhavaDetails,midpointArc,bhavaSandhiToleranceDegrees:BHAVA_SANDHI_TOLERANCE_DEGREES});

// Lightweight Lahiri epoch context for the Calendar's solar-ingress Rasi Mana.
// The Rasi Mana selection is the Sun's ingress sign; it does not need a local
// Ascendant, house calculation, or ARMC value.
export async function calculateLahiriContextAt({date,time,utcOffsetMinutes=330}){
  await ensureSwe(date);
  const requestedYear=Number(String(date||'').slice(0,4));
  if(!Number.isInteger(requestedYear)||requestedYear<600||requestedYear>2999)
    throw new RangeError('Swiss Ephemeris calendar range is 600–2999.');
  const offset=Number(utcOffsetMinutes);
  if(!Number.isFinite(offset)||offset < -720||offset > 840){
    throw new Error('சூரிய ராசி மானக் கணக்கீட்டிற்கு UTC offset சரியாக இல்லை.');
  }
  const jd=upgUtcJd(date,time,offset);
  if(!jd)throw new Error('சூரிய ராசி நுழைவு தேதி / நேரம் சரியாக இல்லை.');
  if(typeof swe.set_sid_mode==='function' && C.SE_SIDM_LAHIRI!==undefined){
    swe.set_sid_mode(C.SE_SIDM_LAHIRI,0,0);
  }
  const ayanamsaDegrees=Number(swe.get_ayanamsa_ut(jd[0]));
  if(!Number.isFinite(ayanamsaDegrees)){
    throw new Error('Swiss Ephemeris Lahiri ayanamsa is unavailable.');
  }
  return {
    ayanamsaDegrees:Number(ayanamsaDegrees.toFixed(8)),
    julianDayUt:Number(jd[0].toFixed(8)),
    inputLocalDate:String(date),
    inputLocalTime:String(time),
    utcOffsetMinutesUsed:offset
  };
}


// Fast astronomical sample for Panchang boundary searches. It follows the same
// UTC normalization, sidereal Lahiri flags, Swiss-only provider and longitude
// precision as calculateSwissReady(), without computing/enriching the other
// seven planets, houses, upagrahas, and vargas on hundreds of search samples.
export function calculateSunMoonSync({date,time,lat,lon,utcOffsetMinutes=330}){
  if(!swe) throw new Error('Swiss Ephemeris WASM is not initialized.');
  const ds=String(date||''), ts=String(time||'');
  const m=ts.match(/^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(ds)||!m) throw new Error('பஞ்சாங்க தேதி / நேரம் சரியாக உள்ளிடவும்.');
  const hh=Number(m[1]), mm=Number(m[2]), ss=Number(m[3]||0)+(m[4]?Number('0.'+m[4]):0);
  if(hh>23||mm>59||ss>=60) throw new Error('பஞ்சாங்க நேரம் சரியாக உள்ளிடவும்.');
  const latitude=Number(lat), longitude=Number(lon);
  if(!Number.isFinite(latitude)||latitude<-90||latitude>90||!Number.isFinite(longitude)||longitude<-180||longitude>180)
    throw new Error('Latitude / Longitude சரியாக உள்ளிடவும்.');
  const offsetMinutes=Number(utcOffsetMinutes);
  if(!Number.isFinite(offsetMinutes)||offsetMinutes < -720||offsetMinutes > 840) throw new Error('UTC offset சரியாக உள்ளிடவும்.');
  const [y,mo,d]=ds.split('-').map(Number);
  const civilDate=new Date(0); civilDate.setUTCFullYear(y,mo-1,d);
  if(y<600||y>2999||civilDate.getUTCFullYear()!==y||civilDate.getUTCMonth()!==mo-1||civilDate.getUTCDate()!==d)
    throw new Error('Swiss Ephemeris பஞ்சாங்கக் கணக்கீட்டிற்கு ஆண்டு 600–2999 வரம்புக்குள் இருக்க வேண்டும்; தேதி சரியாக உள்ளிடவும்.');
  const utcTotalSeconds=hh*3600+mm*60+ss-offsetMinutes*60;
  const dayShift=Math.floor(utcTotalSeconds/86400);
  const normalized=((utcTotalSeconds%86400)+86400)%86400;
  const utcDate=new Date(Date.UTC(y,mo-1,d));
  utcDate.setUTCDate(utcDate.getUTCDate()+dayShift);
  const utc=swe.utc_to_jd(utcDate.getUTCFullYear(),utcDate.getUTCMonth()+1,utcDate.getUTCDate(),
    Math.floor(normalized/3600),Math.floor(normalized%3600/60),normalized%60,C.SE_GREG_CAL);
  fail(utc,'Panchang UTC/JD');
  const [jdEt]=utc.data;
  const ephePath=setEphe();
  if(typeof swe.set_sid_mode==='function' && C.SE_SIDM_LAHIRI!==undefined) swe.set_sid_mode(C.SE_SIDM_LAHIRI,0,0);
  const useSwissFiles=hasSwissEpheFiles(ephePath,ds);
  if(!useSwissFiles)throw new Error('Swiss Ephemeris .se1 files covering civil years 600–2999 are required. No alternate ephemeris fallback is permitted.');
  const flags=C.SEFLG_SWIEPH|C.SEFLG_SIDEREAL|C.SEFLG_SPEED;
  const moshierFlags=0;
  const sun=calcPlanetSafe(jdEt,C.SE_SUN,flags,moshierFlags,'சூரியன்',useSwissFiles).result;
  const moon=calcPlanetSafe(jdEt,C.SE_MOON,flags,moshierFlags,'சந்திரன்',useSwissFiles).result;
  return {
    sunLongitude:Number(norm360(Number(sun.data[0])).toFixed(8)),
    moonLongitude:Number(norm360(Number(moon.data[0])).toFixed(8))
  };
}


// Async entry point initializes the local WASM provider once, then uses the light path.
export async function calculateSunMoon(input){
  await ensureSwe(input?.date);
  return calculateSunMoonSync(input);
}


/**
 * Minimal five-graha + Sun state used by the Calendar's extended 600–2999
 * annual retrograde/combustion engine. It deliberately shares this module's
 * Swiss-only flags and Parashari combustion thresholds with normal charts.
 */
const CALENDAR_GRAHA_PERIOD_BODIES = Object.freeze([
  ['செவ்வாய்','Mars',C.SE_MARS],
  ['புதன்','Mercury',C.SE_MERCURY],
  ['குரு','Jupiter',C.SE_JUPITER],
  ['சுக்கிரன்','Venus',C.SE_VENUS],
  ['சனி','Saturn',C.SE_SATURN]
]);
export async function calculateSwissGrahaPeriodState(input) {
  await ensureSwe(input?.date);
  return calculateSwissGrahaPeriodStateSync(input);
}
export function calculateSwissGrahaPeriodStateSync({date,time='00:00:00',utcOffsetMinutes=0}={}) {
  if(!swe) throw new Error('Swiss Ephemeris WASM is not initialized.');
  const ds=String(date||''), ts=String(time||'');
  if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(ds))
    throw new RangeError('Calendar Graha period calculation requires YYYY-MM-DD.');
  const [y,mo,d]=ds.split('-').map(Number);
  const civilDate=new Date(0); civilDate.setUTCFullYear(y,mo-1,d);
  if(y<600||y>2999||civilDate.getUTCFullYear()!==y||civilDate.getUTCMonth()!==mo-1||civilDate.getUTCDate()!==d)
    throw new RangeError('Swiss Ephemeris Graha period date must be within 600–2999.');
  const offset=Number(utcOffsetMinutes);
  if(!Number.isFinite(offset)||offset < -720||offset > 840)
    throw new RangeError('Swiss Ephemeris Graha period UTC offset is invalid.');
  const jd=upgUtcJd(ds,ts,offset);
  if(!jd) throw new RangeError('Swiss Ephemeris Graha period time must use HH:MM[:SS].');
  const jdUt=jd[0], jdEt=jd[1];
  const ephePath=setEphe();
  if(typeof swe.set_sid_mode==='function'&&C.SE_SIDM_LAHIRI!==undefined)
    swe.set_sid_mode(C.SE_SIDM_LAHIRI,0,0);
  const useSwissFiles=hasSwissEpheFiles(ephePath,ds);
  if(!useSwissFiles)
    throw new Error('Swiss Ephemeris .se1 files for the requested civil year are not loaded; no alternate ephemeris fallback is permitted.');
  const flags=C.SEFLG_SWIEPH|C.SEFLG_SIDEREAL|C.SEFLG_SPEED;
  const sun=calcPlanetSafe(jdEt,C.SE_SUN,flags,0,'சூரியன்',useSwissFiles).result;
  const sunLongitude=norm360(Number(sun.data[0]));
  const planets=CALENDAR_GRAHA_PERIOD_BODIES.map(([tamilName,name,id])=>{
    const result=calcPlanetSafe(jdEt,id,flags,0,tamilName,useSwissFiles).result;
    const longitude=norm360(Number(result.data[0]));
    const speed=Number(result.data[3]);
    if(!Number.isFinite(longitude)||!Number.isFinite(speed))
      throw new Error(name+': Swiss Ephemeris returned an invalid planetary state.');
    const strength=planetaryState(tamilName,longitude,speed,sunLongitude);
    return {
      name,tamilName,longitude:Number(longitude.toFixed(8)),speed:Number(speed.toFixed(10)),
      retrograde:strength.retrograde,combustion:strength.combustion,
      sunDistance:strength.sunDistance,combustionLimit:strength.combustionLimit
    };
  });
  return {
    date:ds,time:ts,utcOffsetMinutes:offset,
    julianDayUt:Number(jdUt.toFixed(8)),julianDayEt:Number(jdEt.toFixed(8)),
    sunLongitude:Number(sunLongitude.toFixed(8)),ephemerisMode:'SWIEPH',
    ephemerisFiles:requiredSwissEpheFiles(ds),planets
  };
}

// Shared post-position enrichment for source-verified alternate longitude providers.
export {enrichPlanetaryStates as enrichPlanetaryStatesForTruePositions,enrichPhase2 as enrichPhase2ForTruePositions};
