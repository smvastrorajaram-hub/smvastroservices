/** Normalizes already-calculated chart evidence. No ephemeris or horoscope calculations occur here. */
export const PREDICTION_V2_VERSION = 'smv-prediction-engine-v2.0.0';
const PLANETS = new Map(Object.entries({sun:'Sun',சூரியன்:'Sun',சூரிய:'Sun',moon:'Moon',சந்திரன்:'Moon',சந்திர:'Moon',mars:'Mars',செவ்வாய்:'Mars',mercury:'Mercury',புதன்:'Mercury',jupiter:'Jupiter',குரு:'Jupiter',வியாழன்:'Jupiter',venus:'Venus',சுக்கிரன்:'Venus',saturn:'Saturn',சனி:'Saturn',rahu:'Rahu',ராகு:'Rahu',ketu:'Ketu',கேது:'Ketu'}));
const arr = value => Array.isArray(value) ? value : [];
const str = value => typeof value === 'string' && value.trim() ? value.trim() : null;
const num = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
const date = value => { const s=str(value); if(!s||!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null; const d=new Date(`${s}T00:00:00Z`); return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s?s:null; };
const instant = value => {
  const s=str(value);
  if(!s||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,3})?Z$/.test(s)) return null;
  const stamp=Date.parse(s);
  return Number.isFinite(stamp)?new Date(stamp).toISOString():null;
};
export const canonicalPlanet = value => { const s=str(value); return s ? (PLANETS.get(s.toLocaleLowerCase()) || s) : null; };
export function canonicalPolarity(value) {
  const s=str(value)?.toLocaleLowerCase();
  if(['support','supportive','positive','beneficial','good','favourable','favorable','ஆதரவு','நன்மை'].includes(s)) return 'support';
  if(['pressure','challenge','challenging','negative','adverse','difficult','bad','அழுத்தம்','தடை'].includes(s)) return 'pressure';
  if(['mixed','conflict','contradictory','கலப்பு','முரண்பாடு'].includes(s)) return 'mixed';
  return 'neutral';
}
function chart(raw) {
  raw=raw&&typeof raw==='object'?raw:{};
  const planets=arr(raw.planets??raw.grahas).map(p=>{
    if(typeof p==='string') return {name:canonicalPlanet(p),sign:null,house:null,longitude:null,polarity:'neutral',dignity:null,strength:null,retrograde:null,combust:null};
    if(!p||typeof p!=='object') return null;
    const house=num(p.house??p.houseNumber??p.bhava),longitude=num(p.longitude??p.longitudeDegrees??p.degree),name=canonicalPlanet(p.name??p.planet??p.graha??p.key);
    return name?{name,sign:str(p.sign??p.rasi??p.zodiac),house:Number.isInteger(house)&&house>=1&&house<=12?house:null,longitude:longitude!==null&&longitude>=0&&longitude<360?longitude:null,polarity:canonicalPolarity(p.polarity??p.signal??p.quality??p.state),dignity:str(p.dignity),strength:num(p.strength??p.shadbala??p.strengthScore),retrograde:typeof p.retrograde==='boolean'?p.retrograde:null,combust:typeof p.combust==='boolean'?p.combust:null}:null;
  }).filter(Boolean);
  const houses=arr(raw.houses??raw.bhavas).map((h,i)=>{
    if(!h||typeof h!=='object') return null;
    const n=num(h.number??h.house??h.houseNumber??i+1),lh=num(h.lordHouse??h.lordPlacementHouse);
    return Number.isInteger(n)&&n>=1&&n<=12?{number:n,sign:str(h.sign??h.rasi??h.zodiac),lord:canonicalPlanet(h.lord??h.lordPlanet??h.houseLord),lordHouse:Number.isInteger(lh)&&lh>=1&&lh<=12?lh:null,occupants:[...new Set(arr(h.occupants??h.planets??h.grahas).map(canonicalPlanet).filter(Boolean))],polarity:canonicalPolarity(h.polarity??h.signal??h.quality??h.state),source:str(h.source)}:null;
  }).filter(Boolean);
  const aspects=arr(raw.aspects??raw.drishti).map(a=>{
    if(!a||typeof a!=='object') return null;
    const from=canonicalPlanet(a.from??a.source??a.planet??a.fromPlanet),toPlanet=canonicalPlanet(a.toPlanet??a.targetPlanet??(typeof a.to==='string'?a.to:null)),h=num(a.targetHouse??a.toHouse??(typeof a.to==='number'?a.to:null));
    return from&&(toPlanet||(Number.isInteger(h)&&h>=1&&h<=12))?{from,toPlanet,targetHouse:Number.isInteger(h)&&h>=1&&h<=12?h:null,type:str(a.type??a.aspect??a.kind),polarity:canonicalPolarity(a.polarity??a.signal??a.quality??a.state),orb:num(a.orb),sourceRuleId:str(a.sourceRuleId)}:null;
  }).filter(Boolean);
  const lagnaRaw=raw.lagna&&typeof raw.lagna==='object'?raw.lagna:{};
  const lagnaLongitude=num(lagnaRaw.longitude??raw.ascendantLongitude);
  const lagnaSign=str(lagnaRaw.sign??lagnaRaw.rasi);
  return {planets,houses,aspects,lagna:{
    longitude:lagnaLongitude!==null&&lagnaLongitude>=0&&lagnaLongitude<360?lagnaLongitude:null,
    sign:lagnaSign,
    signIndex:Number.isInteger(num(lagnaRaw.signIndex))?num(lagnaRaw.signIndex):null,
    house:1
  }};
}
function vargas(raw,d1) {
  const out=Object.create(null); out.D1=d1;
  const entries=Array.isArray(raw)?raw.map(x=>[str(x?.key??x?.name??x?.varga??x?.division)?.toUpperCase(),x?.chart??x]):Object.entries(raw&&typeof raw==='object'?raw:{}).map(([k,v])=>[k.toUpperCase(),v?.chart??v]);
  for(const [key,value] of entries){ if(!/^D(?:[1-9]|[12][0-9]|30|40|45|60)$/.test(key||'')||key==='D1') continue; const c=chart(value); if(c.planets.length||c.houses.length) out[key]=c; }
  return out;
}
function period(raw,inherited={}) {
  if(!raw||typeof raw!=='object') return [];
  const lord=canonicalPlanet(raw.lord??raw.planet??raw.dasaLord??raw.dashaLord),rawLevel=str(raw.level??raw.type??raw.periodType)?.toUpperCase();
  const level=['MD','MAHADASHA','MAHA DASHA'].includes(rawLevel)?'MD':['MD/AD','MD+AD','MD_AD'].includes(rawLevel)?'MD/AD':['AD','BHUKTI','ANTARDASHA','ANTAR DASHA'].includes(rawLevel)?'AD':['PD','ANTARA','PRATYANTAR','PRATYANTARDASHA'].includes(rawLevel)?'PD':inherited.level||'MD';
  const start=date(raw.start??raw.from??raw.startDate),end=date(raw.end??raw.to??raw.endDate),startUtc=instant(raw.startUtc),endUtc=instant(raw.endUtc),out=[];
  if(lord&&start&&end&&start<=end) out.push({level,lord,relatedLords:[...new Set(arr(raw.relatedLords).map(canonicalPlanet).filter(Boolean))],start,end,startUtc,endUtc,mdLord:canonicalPlanet(raw.mdLord??inherited.mdLord??(level==='MD'?lord:null)),adLord:canonicalPlanet(raw.adLord??inherited.adLord??(level==='AD'?lord:null)),pdLord:canonicalPlanet(raw.pdLord??(level==='PD'?lord:null)),polarity:canonicalPolarity(raw.polarity??raw.signal??raw.quality),source:str(raw.source)||'calculated-dasha-period'});
  for(const child of arr(raw.children??raw.subPeriods??raw.periods??raw.antardashas??raw.pratyantardashas)) { const childLevel=level==='MD'?'AD':'PD'; out.push(...period(child,{level:childLevel,mdLord:level==='MD'?lord:inherited.mdLord,adLord:childLevel==='AD'?canonicalPlanet(child?.lord??child?.planet):(level==='AD'?lord:inherited.adLord)})); }
  return out;
}
function transit(raw) {
  if(!raw||typeof raw!=='object') return null;
  const planet=canonicalPlanet(raw.planet??raw.name??raw.graha),start=date(raw.start??raw.from??raw.date),end=date(raw.end??raw.to??raw.date),startUtc=instant(raw.startUtc),endUtc=instant(raw.endUtc),house=num(raw.house??raw.transitHouse??raw.houseNumber);
  const rawAshtaka=raw.ashtakavarga&&typeof raw.ashtakavarga==='object'?raw.ashtakavarga:{};
  const bhinnaBindus=num(rawAshtaka.bhinnaBindus);
  const sarvaBindus=num(rawAshtaka.sarvaBindus);
  return planet&&start&&end&&start<=end?{
    planet,start,end,startUtc,endUtc,
    house:Number.isInteger(house)&&house>=1&&house<=12?house:null,
    sign:str(raw.sign??raw.rasi),
    polarity:canonicalPolarity(raw.polarity??raw.signal??raw.quality),
    ashtakavarga:{
      bhinnaBindus:Number.isInteger(bhinnaBindus)&&bhinnaBindus>=0&&bhinnaBindus<=8?bhinnaBindus:null,
      sarvaBindus:Number.isInteger(sarvaBindus)&&sarvaBindus>=0&&sarvaBindus<=56?sarvaBindus:null,
      source:str(rawAshtaka.source)
    },
    source:str(raw.source)||'calculated-transit-window'
  }:null;
}
export function normalizePredictionInput(raw) {
  if(!raw||typeof raw!=='object'||Array.isArray(raw)) throw new TypeError('Prediction V2 input must be an object containing calculated chart evidence.');
  const d1=chart(raw.chart&&typeof raw.chart==='object'?raw.chart:raw),warnings=arr(raw.warnings).map(str).filter(Boolean);
  if(!d1.planets.length) warnings.push('Natal planet placements are missing or were not recognized.');
  if(!d1.houses.length) warnings.push('Natal house data is missing or was not recognized.');
  const rawD=raw.dashas?.periods??raw.chart?.dashas?.periods??raw.dashas??raw.periods;
  const dashas=arr(rawD).flatMap(x=>period(x));
  const transits=arr(raw.transits??raw.transitTimeline?.events??raw.chart?.transits).map(transit).filter(Boolean);
  const vs=vargas(raw.vargas??raw.divisionalCharts??raw.chart?.vargas,d1);
  const domainEvidence=arr(raw.domainEvidence??raw.evidence).map(x=>{
    if(!x||typeof x!=='object') return null; const domain=str(x.domain??x.domainId)?.toLowerCase(); if(!domain) return null;
    const w=num(x.weight); return {domain,source:str(x.source??x.kind)||'explicit-domain-evidence',reference:str(x.reference??x.planet??x.note),polarity:canonicalPolarity(x.polarity??x.signal??x.quality),weight:w===null?1:Math.max(0,Math.min(5,w)),date:date(x.date),start:date(x.start),end:date(x.end)};
  }).filter(Boolean);
  const domainWindows=arr(raw.domainWindows).map(x=>{
    const domain=str(x?.domain??x?.domainId)?.toLowerCase(),start=date(x?.start),end=date(x?.end);
    return domain&&start&&end&&start<=end?{domain,start,end,source:str(x.source)||'domain-specific-timing-window',v1DomainId:str(x.v1DomainId)}:null;
  }).filter(Boolean);
  const legacyDomains=arr(raw.legacyDomains??raw.v1Domains).map(x=>{
    const id=str(x?.id??x?.domainId)?.toLowerCase();if(!id)return null;
    const s=str(x.state)?.toLowerCase();
    return {id,v1Id:str(x.v1Id)||id,state:['support','pressure','mixed','neutral'].includes(s)?s:'neutral',house:num(x.house),lord:canonicalPlanet(x.lord),lordHouse:num(x.lordHouse),timingStart:date(x.timingStart),timingEnd:date(x.timingEnd)};
  }).filter(Boolean);
  const referenceDate=date(raw.referenceDate??raw.reportDate??raw.context?.referenceDate),birthDate=date(raw.birthDate??raw.birth?.date??raw.context?.birthDate??raw.chart?.birthDate);
  if((raw.referenceDate||raw.reportDate||raw.context?.referenceDate)&&!referenceDate) warnings.push('Reference date is invalid; current-period labelling is omitted.');
  if((raw.birthDate||raw.birth?.date||raw.context?.birthDate||raw.chart?.birthDate)&&!birthDate) warnings.push('Birth date is invalid; age-based context is omitted.');
  const ashtakavarga=raw.ashtakavarga&&typeof raw.ashtakavarga==='object'?raw.ashtakavarga:null;
  const jaiminiAudit=raw.jaiminiAudit&&typeof raw.jaiminiAudit==='object'?raw.jaiminiAudit:null;
  const websiteEvidence=raw.websiteEvidence&&typeof raw.websiteEvidence==='object'?raw.websiteEvidence:null;
  const strengths=raw.strengths&&typeof raw.strengths==='object'?raw.strengths:null;
  const suppliedVargas=Object.keys(vs).filter(k=>k!=='D1');
  if(!suppliedVargas.length) warnings.push('No divisional chart was supplied; V2 will not infer missing varga placements.');
  if(!dashas.length) warnings.push('No validated MD/AD/PD date windows were supplied; dasha timing is unavailable.');
  if(!transits.length) warnings.push('No dated transit windows were supplied; transit confirmation is unavailable.');
  return {version:PREDICTION_V2_VERSION,referenceDate,birthDate,context:raw.context&&typeof raw.context==='object'?{age:num(raw.context.age),language:str(raw.context.language)||'ta',birthPlace:str(raw.context.birthPlace??raw.context.place),currentResidence:str(raw.context.currentResidence)}:{},chart:d1,vargas:vs,dashas,transits,domainEvidence,domainWindows,legacyDomains,ashtakavarga,jaiminiAudit,websiteEvidence,strengths,warnings,coverage:{natalPlanets:d1.planets.length,natalHouses:d1.houses.length,vargas:suppliedVargas,dashaPeriods:dashas.length,transitWindows:transits.length,explicitDomainEvidence:domainEvidence.length,domainTimingWindows:domainWindows.length,legacyDomainAssessments:legacyDomains.length,websiteAshtakavarga:Boolean(ashtakavarga),websiteJaiminiAudit:Boolean(jaiminiAudit),websiteEvidence:Boolean(websiteEvidence),strengthsAvailable:Boolean(strengths?.available),strengthChartAligned:Boolean(strengths?.chartAlignment?.aligned)}};
}
