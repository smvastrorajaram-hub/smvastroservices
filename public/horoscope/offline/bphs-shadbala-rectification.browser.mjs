/**
 * BPHS-only Shadbala arithmetic.
 *
 * BPHS I Chapter 27 verse 19 defines the Drig Bala aggregation.
 * BPHS I Chapter 27 verse 20 defines the Shadbala-difference adjustment
 * after a Graha Yuddha; BPHS II Chapter 79 verse 9 defines the war rule.
 */
export const BPHS_GRAHA_YUDDHA_REFERENCE='BPHS I (Santhanam), Chapter 27, sloka 20, printed p.284';
export const BPHS_DRIG_REFERENCE='BPHS I (Santhanam), Chapter 27, sloka 19, printed p.284';
const finite=x=>typeof x==='number'&&Number.isFinite(x);

/**
 * BPHS Ch27 v19: net Drig Bala gets one-fourth of the signed Drishti
 * Pinda, with the FULL measured Mercury/Jupiter aspect superadded.
 * Input is source-independent geometric aspect strengths (0..60).
 * Keep angular geometry separate from the BPHS signed aggregation.
 * The entire Mercury/Jupiter aspect is super-added as a separate term.
 */
export function bphsDrigBalaFromAspects(aspects){
  if(!Array.isArray(aspects))throw new TypeError('aspects must be an array');
  let signedPinda=0,mercuryJupiterFull=0;
  const trace=[];
  for(const x of aspects){
    if(!x||typeof x.name!=='string'||!finite(x.virupa)||x.virupa<0||x.virupa>60||typeof x.benefic!=='boolean')
      throw new RangeError('Each aspect needs name, strength 0..60 and benefic boolean');
    const sign=x.benefic?1:-1;
    signedPinda+=sign*x.virupa;
    const special=x.name==='குரு'||x.name==='புதன்';
    if(special)mercuryJupiterFull+=x.virupa;
    trace.push({name:x.name,virupa:x.virupa,benefic:x.benefic,special});
  }
  return {virupa:signedPinda/4+mercuryJupiterFull,quarterPinda:signedPinda/4,
    mercuryJupiterFull,trace,reference:BPHS_DRIG_REFERENCE,
    interpretationStatus:'PRIMARY_TEXT_LITERAL_READING_REVIEWED',
    interpretationNote:'R. Santhanam BPHS I Chapter 27 verse 19, printed p.284: apply one-fourth of the signed Drishti Pinda, then superadd the entire Mercury and Jupiter aspect. The implementation therefore retains signedPinda/4 plus the full Mercury/Jupiter aspect magnitude. This records the literal reading of this edition; translation and edition differences are not claimed resolved.'};
}

/**
 * BPHS Ch27 v20: apply the pre-war Shadbala difference (not a fixed 60).
 * Encounters are resolved only by BPHS II Ch79 v9. Compute all pair
 * differences from the SAME pre-war totals; do not apply recursively.
 */
export function bphsGrahaYuddhaFromBaselines(encounters,baselineByPlanet){
  if(!Array.isArray(encounters)||!baselineByPlanet||typeof baselineByPlanet!=='object')
    throw new TypeError('encounters and pre-war Shadbala mapping required');
  const virupaByPlanet={},trace=[],used=new Set();
  for(const pair of encounters){
    const winner=pair?.winner,loser=pair?.loser;
    if(!winner||!loser||winner===loser||used.has(winner)||used.has(loser))
      throw new RangeError('Each planet may participate in at most one resolved war');
    const w=baselineByPlanet[winner],l=baselineByPlanet[loser];
    if(!finite(w)||!finite(l))throw new RangeError('Missing finite pre-war Shadbala');
    used.add(winner);used.add(loser);
    const delta=Math.abs(w-l);
    virupaByPlanet[winner]=delta;
    virupaByPlanet[loser]=-delta;
    trace.push({winner,loser,preWarWinner:w,preWarLoser:l,differenceVirupa:delta,
      rule:'BPHS Ch27 v20 difference of two pre-war Shadbalas'});
  }
  return {virupaByPlanet,trace,reference:BPHS_GRAHA_YUDDHA_REFERENCE,
    winnerCriterion:'BPHS II Chapter 79 verse 9',
    magnitudeConvention:'bphs-pre-war-difference',certified:false};
}
