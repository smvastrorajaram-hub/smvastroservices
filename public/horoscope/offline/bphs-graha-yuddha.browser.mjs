/**
 * BPHS-only Graha Yuddha eligibility and winner resolution.
 *
 * BPHS II, Chapter 79, verse 9 (R. Santhanam, printed pp.950–951):
 * - Mars, Mercury, Jupiter, Venus and Saturn are in war when together
 *   within one degree of each other.
 * - Venus conquers whether north or south.
 * - Among the other four, the northern planet conquers the southern planet.
 *
 * BPHS I, Chapter 27, verse 20 supplies the magnitude: the difference
 * between the two pre-war Shadbala totals.
 *
 * Conservative handling:
 * - Same-Bhava and same-degree/minute restrictions are not added.
 * - A same-hemisphere or zero-latitude pair has no winner under this verse.
 * - Overlapping pairwise wars are withheld rather than inventing a multi-war
 *   total rule that the quoted BPHS verses do not specify.
 */
const ELIGIBLE=Object.freeze(['செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி']);
const VENUS='சுக்கிரன்';
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const norm360=value=>((value%360)+360)%360;
const signedAngle=(a,b)=>((a-b+540)%360)-180;
const circularDistance=(a,b)=>Math.abs(signedAngle(a,b));
const pairKey=row=>[row.planetA,row.planetB].sort().join('|');

export const BPHS_GRAHA_YUDDHA_SOURCE=Object.freeze({
  eligibility:'BPHS II Chapter 79 verse 9: five non-luminary grahas together within one degree',
  venusWinner:'BPHS II Chapter 79 verse 9: Venus conquers whether north or south',
  northSouthWinner:'BPHS II Chapter 79 verse 9: among Mars, Mercury, Jupiter and Saturn, north conquers south',
  magnitude:'BPHS I Chapter 27 verse 20: difference between the two pre-war Shadbala totals'
});

export function resolveBphsGrahaYuddha(planetRows){
  if(!Array.isArray(planetRows))throw new TypeError('BPHS Graha Yuddha needs the planetary position rows');
  const byName=new Map();
  for(const row of planetRows){
    if(!row||typeof row.name!=='string')continue;
    if(byName.has(row.name))throw new RangeError('Duplicate BPHS Yuddha graha row: '+row.name);
    if(ELIGIBLE.includes(row.name))byName.set(row.name,row);
  }
  if(ELIGIBLE.some(name=>!byName.has(name))){
    throw new RangeError('BPHS Chapter 79 verse 9 requires Mars, Mercury, Jupiter, Venus and Saturn');
  }

  const candidates=[],noWar=[],ambiguous=[];
  for(let i=0;i<ELIGIBLE.length;i++){
    for(let j=i+1;j<ELIGIBLE.length;j++){
      const a=byName.get(ELIGIBLE[i]),b=byName.get(ELIGIBLE[j]);
      if(!finite(a.longitude)||!finite(b.longitude)){
        throw new RangeError('Missing finite longitude for BPHS Yuddha pair '+a.name+'/'+b.name);
      }
      const separation=circularDistance(norm360(a.longitude),norm360(b.longitude));
      if(separation>1+1e-9){
        noWar.push({
          planetA:a.name,planetB:b.name,separationDegrees:separation,
          reason:'separation-exceeds-one-degree'
        });
        continue;
      }

      let winner=null,loser=null,reason=null;
      if(a.name===VENUS||b.name===VENUS){
        winner=VENUS;
        loser=a.name===VENUS?b.name:a.name;
      }else if(!finite(a.eclipticLatitude)||!finite(b.eclipticLatitude)){
        reason='missing-ecliptic-latitude';
      }else if(a.eclipticLatitude>0&&b.eclipticLatitude<0){
        winner=a.name;loser=b.name;
      }else if(b.eclipticLatitude>0&&a.eclipticLatitude<0){
        winner=b.name;loser=a.name;
      }else if(a.eclipticLatitude===0||b.eclipticLatitude===0){
        reason='zero-latitude-has-no-north-south-winner-in-bphs-verse-9';
      }else{
        reason='both-planets-have-the-same-north-south-latitude-sign';
      }

      const pair={
        planetA:a.name,planetB:b.name,separationDegrees:separation,
        latitudeA:finite(a.eclipticLatitude)?a.eclipticLatitude:null,
        latitudeB:finite(b.eclipticLatitude)?b.eclipticLatitude:null,
        source:'BPHS II Chapter 79 verse 9'
      };
      if(reason)ambiguous.push({...pair,reason});
      else candidates.push({...pair,winner,loser});
    }
  }

  // Count every within-one-degree pair, including pairs whose winner is
  // ambiguous. A graha involved in overlapping wars makes all its related
  // pairs unresolved, rather than silently dropping a connected candidate.
  const participation=new Map();
  for(const row of [...candidates,...ambiguous]){
    for(const name of [row.planetA,row.planetB]){
      participation.set(name,(participation.get(name)||0)+1);
    }
  }
  const unresolvedByPair=new Map(ambiguous.map(row=>[pairKey(row),row]));
  for(const row of candidates){
    if((participation.get(row.planetA)||0)>1||(participation.get(row.planetB)||0)>1){
      unresolvedByPair.set(pairKey(row),{
        ...row,reason:'overlapping-pairwise-wars-not-resolved-by-bphs-pair-rule'
      });
    }
  }
  const unresolvedRows=[...unresolvedByPair.values()];
  const unresolvedGrahas=new Set();
  for(const row of unresolvedRows){
    unresolvedGrahas.add(row.planetA);unresolvedGrahas.add(row.planetB);
  }
  const resolved=candidates.filter(row=>
    !unresolvedGrahas.has(row.planetA)&&!unresolvedGrahas.has(row.planetB)
  );

  const pairs=[
    ...noWar.map(row=>({...row,status:'NO_WAR',winner:null,loser:null})),
    ...unresolvedRows.map(row=>({...row,status:'UNRESOLVED',winner:null,loser:null})),
    ...resolved.map(row=>({...row,status:'WAR'}))
  ];
  return Object.freeze({
    reviewed:true,
    resolved:unresolvedRows.length===0,
    encounters:Object.freeze(resolved.map(({winner,loser})=>Object.freeze({winner,loser}))),
    unresolved:Object.freeze(unresolvedRows),
    unresolvedGrahas:Object.freeze([...unresolvedGrahas]),
    pairs:Object.freeze(pairs),
    evaluatedPairs:pairs.length,
    eligibilityRule:'Pairwise separation <=1 degree; Venus always wins; among other four north latitude defeats south latitude',
    eligibilitySource:'BPHS II Chapter 79 verse 9',
    magnitudeRule:'BPHS I Chapter 27 verse 20: difference of the two pre-war Shadbala totals'
  });
}
