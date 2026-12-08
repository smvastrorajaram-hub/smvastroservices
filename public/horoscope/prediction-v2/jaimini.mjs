/**
 * Jaimini supplementary chart facts, separate from Parashari interpretation.
 *
 * Implemented here:
 * - 8-Chara-Karaka ranking (Sun–Saturn plus Rahu; Rahu degree is reversed
 *   from 30 degrees, BPHS ch.32).
 * - Jaimini Rashi Drishti (movable/fixed/dual sign aspects).
 *
 * Deliberately not implemented here:
 * - seven-karaka role mapping (the text and commentarial traditions differ),
 * - Arudha Pada exceptions (BPHS and Jaimini readings have variants),
 * - Argala/Virodhargala, Upapada, Karakamsha and Chara Dasha.
 *
 * This module emits auditable chart facts only; it does not cast predictions.
 */
const SIGNS=Object.freeze([
  'Aries','Taurus','Gemini','Cancer','Leo','Virgo',
  'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'
]);
const GRAHAS=Object.freeze(['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn']);
const ROLE_NAMES=Object.freeze([
  'Atmakaraka','Amatyakaraka','Bhratrikaraka','Matrikaraka',
  'Pitrukaraka','Putrakaraka','Gnatikaraka','Darakaraka'
]);
const mod12=n=>((n%12)+12)%12;
const MOVABLE=new Set([0,3,6,9]);
const FIXED=new Set([1,4,7,10]);
const DUAL=new Set([2,5,8,11]);

function signIndexOf(value){
  if(value?.sign&&SIGNS.includes(value.sign)) return SIGNS.indexOf(value.sign);
  if(Number.isFinite(value?.longitude)&&value.longitude>=0&&value.longitude<360){
    return Math.floor(value.longitude/30);
  }
  return null;
}
function lagnaSignIndex(chart){
  if(Number.isInteger(chart?.lagna?.signIndex)&&chart.lagna.signIndex>=0&&chart.lagna.signIndex<12) return chart.lagna.signIndex;
  return signIndexOf(chart?.lagna||{});
}
function degreeWithinSign(planet){
  if(!Number.isFinite(planet?.longitude)||planet.longitude<0||planet.longitude>=360) return null;
  const degree=planet.longitude%30;
  return planet.name==='Rahu'?30-degree:degree;
}

export function buildJaiminiRashiDrishti(chart){
  const lagna=lagnaSignIndex(chart);
  if(lagna===null) throw new RangeError('Jaimini Rashi Drishti requires a valid natal Lagna sign.');
  const planets=Array.isArray(chart?.planets)?chart.planets:[];
  const placements=planets.map(planet=>({
    planet:planet.name,
    sign:planet.sign||SIGNS[signIndexOf(planet)],
    signIndex:signIndexOf(planet)
  })).filter(item=>item.planet&&item.signIndex!==null);
  const out=[];
  for(let source=0;source<12;source++){
    let offsets=[];
    if(MOVABLE.has(source)) offsets=[4,7,10];
    else if(FIXED.has(source)) offsets=[2,5,8];
    else if(DUAL.has(source)) offsets=[3,6,9];
    const sourcePlanets=placements.filter(item=>item.signIndex===source).map(item=>item.planet);
    const targets=offsets.map(offset=>{
      const targetSign=mod12(source+offset);
      return {
        targetSign:SIGNS[targetSign],
        targetSignIndex:targetSign,
        targetHouse:mod12(targetSign-lagna)+1,
        planets:placements.filter(item=>item.signIndex===targetSign).map(item=>item.planet)
      };
    });
    out.push({
      sourceSign:SIGNS[source],
      sourceSignIndex:source,
      sourceNature:MOVABLE.has(source)?'movable':FIXED.has(source)?'fixed':'dual',
      sourceHouse:mod12(source-lagna)+1,
      sourcePlanets,
      targets,
      ruleId:'JAIMINI-RASHI-DRISHTI',
      status:'supplementary-draft'
    });
  }
  return out;
}

/**
 * BPHS ch.32 8-karaka ranking. Rahu's traversed degrees are counted from
 * the end of its sign (30° - longitude-within-sign). Ties are preserved;
 * no tied role is silently resolved by planetary order.
 */
export function buildJaiminiCharaKarakas(chart){
  if(!Array.isArray(chart?.planets)) throw new TypeError('Jaimini Chara Karaka requires natal planetary positions.');
  const required=[...GRAHAS,'Rahu'];
  const rows=required.map(name=>{
    const planet=chart.planets.find(item=>item.name===name);
    if(!planet) throw new RangeError('Jaimini Chara Karaka requires '+name+'.');
    const traversed=degreeWithinSign(planet);
    if(!Number.isFinite(traversed)) throw new RangeError('Jaimini Chara Karaka requires a valid longitude for '+name+'.');
    return {
      planet:name,
      sign:planet.sign||SIGNS[signIndexOf(planet)],
      longitude:Number(planet.longitude.toFixed(8)),
      degreeWithinSign:Number((planet.longitude%30).toFixed(8)),
      karakaDegree:Number(traversed.toFixed(8)),
      retrograde:planet.retrograde??null,
      calculation:name==='Rahu'?'30° minus traversed longitude (retrograde node rule)':'traversed longitude within sign'
    };
  }).sort((a,b)=>b.karakaDegree-a.karakaDegree||a.planet.localeCompare(b.planet));
  const tieGroups=[];
  let i=0;
  while(i<rows.length){
    let j=i+1;
    while(j<rows.length&&Math.abs(rows[j].karakaDegree-rows[i].karakaDegree)<1e-7) j++;
    const tied=rows.slice(i,j);
    if(tied.length>1) tieGroups.push({
      rank:i+1,
      karakaDegree:rows[i].karakaDegree,
      planets:tied.map(item=>item.planet),
      resolutionRequired:true
    });
    for(const item of tied){
      item.rank=i+1;
      item.karaka=tied.length>1?ROLE_NAMES[i]+' (tied)':ROLE_NAMES[i];
      item.tied=tied.length>1;
    }
    i=j;
  }
  return {
    scheme:'eight-karaka-with-rahu',
    roles:[...ROLE_NAMES],
    rows,
    tieGroups,
    tieResolutionRequired:tieGroups.length>0,
    sourceRuleId:'BPHS-32-CHARA-KARAKA',
    status:'supplementary-draft',
    limitations:[
      'Seven-karaka role mapping is not selected; classical/commentarial variants differ.',
      'A tie requires the selected fixed-karaka convention before role-specific prediction.',
      'Karaka placement alone does not create an event prediction.'
    ]
  };
}

export function buildJaiminiSupplementaryAnalysis(chart){
  const charaKarakas=buildJaiminiCharaKarakas(chart);
  const rashiDrishti=buildJaiminiRashiDrishti(chart);
  return {
    system:'Jaimini',
    separateFromParashari:true,
    status:'supplementary-draft',
    charaKarakas,
    rashiDrishti,
    rashiDrishtiCount:rashiDrishti.reduce((sum,item)=>sum+item.targets.length,0),
    implemented:['8-karaka ranking with Rahu reversal','Jaimini Rashi Drishti'],
    notImplemented:['seven-karaka alternative','Arudha Padas','Upapada','Argala/Virodhargala','Karakamsha interpretation','Chara Dasha'],
    customerNarrativeApproved:false
  };
}
