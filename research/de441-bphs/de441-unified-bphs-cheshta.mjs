/**
 * Experimental DE441-derived BPHS Cheshta input engine.
 * PREVIEW ONLY; never imported by production.
 * Input vectors: barycentric DE441 position/velocity in common ecliptic-of-date
 * axes, AU and AU/day. No light-time or aberration corrections.
 *
 * True: geometric planet-minus-Earth vector.
 * Mean: planet/Earth circular mean-place vectors from heliocentric osculating
 * elements. Sheeghrocca candidate: geocentric direction to osculating
 * heliocentric aphelion. The latter two are research interpretations, not
 * numerical algorithms prescribed by BPHS itself.
 */
const RAD=Math.PI/180, DEG=180/Math.PI, TAU=2*Math.PI;
const norm360=x=>((x%360)+360)%360;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a), add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
const scale=(a,s)=>a.map(x=>x*s), longitude=v=>norm360(Math.atan2(v[1],v[0])*DEG);
function validateState(s,n){if(!s||!vec(s.positionAu)||!vec(s.velocityAuPerDay))throw new TypeError(n+' DE441 state requires positionAu and velocityAuPerDay vectors');}
function meanPlaceVector(e){
 const {aAu:a,inclinationRad:i,ascendingNodeRad:O,argumentPeriapsisRad:w,meanAnomalyRad:M}=e;
 const u=w+M,cu=Math.cos(u),su=Math.sin(u),cO=Math.cos(O),sO=Math.sin(O),ci=Math.cos(i),si=Math.sin(i);
 return [a*(cO*cu-sO*su*ci),a*(sO*cu+cO*su*ci),a*su*si];
}
function aphelionVector(e){
 const {aAu:a,eccentricity:ecc,inclinationRad:i,ascendingNodeRad:O,argumentPeriapsisRad:w}=e;
 const r=a*(1+ecc),u=w+Math.PI,cu=Math.cos(u),su=Math.sin(u),cO=Math.cos(O),sO=Math.sin(O),ci=Math.cos(i),si=Math.sin(i);
 return [r*(cO*cu-sO*su*ci),r*(sO*cu+cO*su*ci),r*su*si];
}
/** Derive elliptic heliocentric osculating elements from simultaneous state vectors. */
export function osculatingElements(position,velocity,mu){
 if(!vec(position)||!vec(velocity)||!finite(mu)||mu<=0)throw new TypeError('Valid state vectors and solar GM required');
 const r=norm(position),h=cross(position,velocity),hn=norm(h),v2=dot(velocity,velocity);
 if(!(r>0&&hn>0))throw new RangeError('Degenerate orbital state');
 const ev=sub(scale(cross(velocity,h),1/mu),scale(position,1/r)),ecc=norm(ev),energy=v2/2-mu/r;
 if(!(ecc<1&&energy<0))throw new RangeError('Elliptic orbit required');
 const a=-mu/(2*energy),nv=[-h[1],h[0],0],nn=norm(nv),inc=Math.acos(Math.max(-1,Math.min(1,h[2]/hn)));
 const O=nn>1e-14?Math.atan2(nv[1],nv[0]):0;
 let w=0,nu=0;
 if(nn>1e-14&&ecc>1e-14)w=Math.atan2(dot(cross(nv,ev),h)/(nn*ecc*hn),dot(nv,ev)/(nn*ecc));
 else if(ecc>1e-14)w=Math.atan2(ev[1],ev[0])-O;
 if(ecc>1e-14)nu=Math.atan2(dot(cross(ev,position),h)/(ecc*r*hn),dot(ev,position)/(ecc*r));
 const E=2*Math.atan2(Math.sqrt(1-ecc)*Math.sin(nu/2),Math.sqrt(1+ecc)*Math.cos(nu/2));
 const M=E-ecc*Math.sin(E);
 return Object.freeze({aAu:a,eccentricity:ecc,inclinationRad:inc,ascendingNodeRad:(O%TAU+TAU)%TAU,
  argumentPeriapsisRad:(w%TAU+TAU)%TAU,meanAnomalyRad:(M%TAU+TAU)%TAU,
  meanLongitudeDegrees:norm360((M+w+O)*DEG)});
}
function sidereal(v,ayan){if(!vec(v)||!finite(ayan))throw new TypeError('Same-epoch Lahiri ayanamsa and vector required');return norm360(longitude(v)-ayan);}
/**
 * states contains barycentric Sun, Earth and five planet DE441 states in
 * identical ecliptic-of-date axes. muSun is AU^3/day^2. Frame conversion and
 * DE441 state acquisition are deliberately delegated to the DE441 adapter.
 */
export function calculateDe441CheshtaInputs({states,muSunAu3Day2,lahiriAyanamsaDegrees,epochTdbJd}){
 if(!states||!finite(epochTdbJd)||!finite(muSunAu3Day2)||!finite(lahiriAyanamsaDegrees))throw new TypeError('DE441 epoch, states, solar GM and Lahiri ayanamsa required');
 for(const b of ['Sun','Earth','Mercury','Venus','Mars','Jupiter','Saturn'])validateState(states[b],b);
 const sun=states.Sun,earth=states.Earth;
 const earthEl=osculatingElements(sub(earth.positionAu,sun.positionAu),sub(earth.velocityAuPerDay,sun.velocityAuPerDay),muSunAu3Day2);
 const earthMean=meanPlaceVector(earthEl),rows={};
 for(const body of ['Mercury','Venus','Mars','Jupiter','Saturn']){
  const p=states[body],el=osculatingElements(sub(p.positionAu,sun.positionAu),sub(p.velocityAuPerDay,sun.velocityAuPerDay),muSunAu3Day2);
  const trueGeo=sub(p.positionAu,earth.positionAu),meanGeo=sub(meanPlaceVector(el),earthMean),aphelionGeo=sub(aphelionVector(el),earthMean);
  const meanLongitude=sidereal(meanGeo,lahiriAyanamsaDegrees),trueLongitude=sidereal(trueGeo,lahiriAyanamsaDegrees),sheeghrocha=sidereal(aphelionGeo,lahiriAyanamsaDegrees);
  const delta=((trueLongitude-meanLongitude+540)%360)-180,mid=norm360(meanLongitude+delta/2),angle=norm360(sheeghrocha-mid),kendra=Math.min(angle,360-angle);
  rows[body]=Object.freeze({meanLongitude,trueLongitude,sheeghrocha,meanTrueMidpoint:mid,cheshtaKendraDegrees:kendra,cheshtaVirupa:kendra/3,osculatingElements:el,status:'EXPERIMENTAL_REVIEW_REQUIRED'});
 }
 return Object.freeze({epochTdbJd,ephemeris:'JPL DE441',frame:'Lahiri Nirayana',geometricTruePosition:true,
  lightTimeCorrection:false,aberrationCorrection:false,
  meanModel:'Geocentric difference of heliocentric circular mean-place vectors',
  sheeghrochaModel:'Geocentric direction to heliocentric osculating aphelion point',
  rows:Object.freeze(rows),productionEligible:false});
}
export const DE441_BPHs_ENGINE_METADATA=Object.freeze({id:'DE441_UNIFIED_BPHS_CHESHTA_PREVIEW_V1',
 supportedYears:[600,2999],ephemeris:'JPL DE441 only',frame:'Lahiri Nirayana',
 trueLongitude:'Geometric geocentric DE441 vector',meanLongitude:'DE441-derived heliocentric osculating mean-place vectors',
 sheeghrocha:'Candidate geocentric aphelion reference; requires BPHS interpretation review',
 cheshtaBala:'Folded angular kendra divided by 3',productionIntegrationAllowed:false,regressionTestsRun:false});
