/** Bridges the real V1 horoscope evidence shape into the isolated V2 input contract. */
const SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const V1_ALIAS={turning:'turningpoints',debt:'debtcompetition',travel:'foreigntravel',spiritual:'spirituality'};
const arr=x=>Array.isArray(x)?x:[];
const canonicalId=x=>{const k=typeof x==='string'?x.toLowerCase().replace(/[^a-z]/g,''):'';return V1_ALIAS[k]||k;};
const state=x=>({support:'support',supportive:'support',pressure:'pressure',challenging:'pressure',mixed:'mixed',neutral:'neutral'}[String(x||'').toLowerCase()]||'neutral');
export function adaptV1EvidenceForPredictionV2(e) {
 if(!e||typeof e!=='object'||Array.isArray(e)) throw new TypeError('V1 evidence must be an object.');
 if(e.chart&&typeof e.chart==='object') return e;
 const houseMap=new Map();
 const ensure=n=>{n=Number(n);if(!Number.isInteger(n)||n<1||n>12)return null;if(!houseMap.has(n))houseMap.set(n,{number:n,occupants:[],supportAspects:[],pressureAspects:[],lord:null,lordHouse:null,polarity:'neutral'});return houseMap.get(n);};
 const planets=arr(e.positions).map(p=>{
  const sign=Number.isInteger(p?.signIndex)&&p.signIndex>=0&&p.signIndex<12?SIGNS[p.signIndex]:p?.sign;
  const planet={name:p?.planet,sign,house:p?.house,longitude:p?.longitude,dignity:p?.dignity,strength:p?.strength,retrograde:p?.retrograde,combust:p?.combust,polarity:p?.polarity??p?.signal??p?.quality};
  const h=ensure(p?.house);if(h&&p?.planet)h.occupants.push(p.planet);
  return planet;
 }).filter(p=>p.name);
 for(const h of arr(e.houses)){
  const x=ensure(h?.house??h?.number??h?.houseNumber);if(!x)continue;
  x.lord=h.lord??h.lordPlanet??x.lord;x.lordHouse=h.lordHouse??x.lordHouse;
  x.occupants.push(...arr(h.occupants),...arr(h.planets));
  x.supportAspects.push(...arr(h.supportAspects));x.pressureAspects.push(...arr(h.pressureAspects));
  x.polarity=h.polarity??h.signal??h.quality??h.state??x.polarity;
 }
 const legacyDomains=arr(e.domains).map(d=>{
  const id=canonicalId(d?.id??d?.domain??d?.domainId);if(!id)return null;
  const h=ensure(d?.house);if(h){h.lord=d?.lord??h.lord;h.lordHouse=d?.lordHouse??h.lordHouse;h.occupants.push(...arr(d?.occupants));}
  const best=d?.timing?.best??d?.timing??null;
  return {id,v1Id:d?.id??d?.domain??id,state:state(d?.state),house:Number.isInteger(Number(d?.house))?Number(d.house):null,lord:d?.lord??null,lordHouse:d?.lordHouse??null,timingStart:best?.start??null,timingEnd:best?.end??null};
 }).filter(Boolean);
 const aspects=[];
 for(const h of houseMap.values()){
  for(const p of new Set(h.supportAspects))aspects.push({from:p,targetHouse:h.number,polarity:'support',source:'v1-support-aspect'});
  for(const p of new Set(h.pressureAspects))aspects.push({from:p,targetHouse:h.number,polarity:'pressure',source:'v1-pressure-aspect'});
 }
 const houses=[...houseMap.values()].map(h=>({number:h.number,lord:h.lord,lordHouse:h.lordHouse,occupants:[...new Set(h.occupants)],polarity:h.polarity}));
 const rawDashas=arr(e.dashas?.periods??e.dashas);
 const dashas=rawDashas.flatMap(x=>{
  if(x?.md&&x?.ad&&x?.start&&x?.end){
   const relatedLords=[x.md,x.ad,x.pd].filter(Boolean);
   return [{level:'MD/AD',lord:x.md,relatedLords,start:x.start,end:x.end,mdLord:x.md,adLord:x.ad,pdLord:x.pd??null,source:'v1-md-ad-overlap-window'}];
  }
  return [x];
 });
 const domainWindows=legacyDomains.filter(d=>d.timingStart&&d.timingEnd).map(d=>({domain:d.id,start:d.timingStart,end:d.timingEnd,source:'v1-domain-dasha-window',v1DomainId:d.v1Id}));
 const cp=e.currentPeriod;
 if(cp)for(const [level,x] of [['MD',cp.mahadasha],['AD',cp.antardasha],['PD',cp.pratyantardasha]])if(x?.lord&&x?.start&&x?.end)dashas.push({level,lord:x.lord,start:x.start,end:x.end,mdLord:cp.mahadasha?.lord,adLord:cp.antardasha?.lord,source:'v1-current-period'});
 return {referenceDate:e.referenceDate??cp?.referenceDate,birthDate:e.birthDate??e.context?.birthDate,context:e.context,chart:{planets,houses,aspects},vargas:e.vargas??e.divisionalCharts,dashas,transits:e.transits,domainEvidence:[],domainWindows,legacyDomains};
}
