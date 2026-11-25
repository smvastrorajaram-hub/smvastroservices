/**
 * Experimental DE441-derived BPHS Cheshta Bala input engine.
 * PREVIEW ONLY; never imported by production.
 *
 * Inputs: simultaneous DE441 barycentric state vectors already transformed
 * to IAU-1976 mean ecliptic-of-date axes, AU and AU/day.
 *
 * True longitude: geometric planet-minus-Earth vector.
 * Planet mean longitude: heliocentric osculating mean longitude derived from
 * DE441 planet-minus-Sun state.
 * Mean Sun longitude: Earth heliocentric osculating mean longitude + 180 deg.
 * BPHS input-role candidate follows the traditional inner/outer role mapping
 * used in the repository's separate research adapter:
 *   Mars/Jupiter/Saturn: planet mean; mean Sun as Sheeghrocca.
 *   Mercury/Venus: mean Sun as mean; planet mean as Sheeghrocca.
 *
 * BPHS specifies the Cheshta arithmetic, but the exact numerical construction
 * of DE441-derived mean inputs and the role interpretation remain research
 * choices requiring source review. No production eligibility is asserted.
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
function sunDeclinationFromEclipticVector(v,meanObliquityRadians){
 if(!finite(meanObliquityRadians)||meanObliquityRadians<=0||meanObliquityRadians>=Math.PI/2)
  throw new RangeError('A valid same-epoch mean obliquity is required for Sun declination');
 const y=v[1],z=v[2],ze=y*Math.sin(meanObliquityRadians)+z*Math.cos(meanObliquityRadians);
 return Math.asin(Math.max(-1,Math.min(1,ze/norm(v))))*DEG;
}
function sunAyanaCheshta(declinationDegrees){
 const obliquity=23+27/60;
 return Math.max(0,Math.min(120,((obliquity+declinationDegrees)*60/(2*obliquity))*2));
}
function moonPakshaCheshta(sunLongitude,moonLongitude){
 const elongation=norm360(moonLongitude-sunLongitude);
 const distance=elongation>180?360-elongation:elongation;
 return Math.min(120,Math.min(60,distance/3)*2);
}
/**
 * states contains barycentric DE441 position/velocity for Sun, Earth and five
 * planet-system barycentres, all in identical mean ecliptic-of-date axes.
 * muSunAu3Day2 must be the DE441 solar GM converted to AU^3/day^2.
 */
export function calculateDe441CheshtaInputs({states,muSunAu3Day2,lahiriAyanamsaDegrees,epochTdbJd,meanObliquityRadians,frameModel}){
 if(!states||!finite(epochTdbJd)||!finite(muSunAu3Day2)||!finite(lahiriAyanamsaDegrees)||!finite(meanObliquityRadians)||!['IAU_1976','OWEN_1990'].includes(frameModel))throw new TypeError('DE441 epoch, states, solar GM, same-epoch Lahiri ayanamsa and selected frame model/obliquity are required');
 for(const b of ['Sun','Earth','Moon','Mercury','Venus','Mars','Jupiter','Saturn'])validateState(states[b],b);
 const sun=states.Sun,earth=states.Earth;
 const earthEl=osculatingElements(sub(earth.positionAu,sun.positionAu),sub(earth.velocityAuPerDay,sun.velocityAuPerDay),muSunAu3Day2);
 const meanSunLongitude=norm360(earthEl.meanLongitudeDegrees+180-lahiriAyanamsaDegrees),rows={};
 const sunGeo=sub(sun.positionAu,earth.positionAu);
 const moonGeo=sub(states.Moon.positionAu,earth.positionAu);
 const sunTrueLongitude=sidereal(sunGeo,lahiriAyanamsaDegrees);
 const moonTrueLongitude=sidereal(moonGeo,lahiriAyanamsaDegrees);
 const sunDeclinationDegrees=sunDeclinationFromEclipticVector(sunGeo,meanObliquityRadians);
 const luminaries=Object.freeze({
  Sun:Object.freeze({planet:'Sun',method:'BPHS Ch.27 v.18: Ayana Bala reused as Cheshta Bala',
   trueLongitude:sunTrueLongitude,declinationDegrees:sunDeclinationDegrees,
   cheshtaVirupa:sunAyanaCheshta(sunDeclinationDegrees),status:'EXPERIMENTAL_REVIEW_REQUIRED'}),
  Moon:Object.freeze({planet:'Moon',method:'BPHS Ch.27 v.18: Paksha Bala reused as Cheshta Bala',
   trueLongitude:moonTrueLongitude,elongationDegrees:norm360(moonTrueLongitude-sunTrueLongitude),
   cheshtaVirupa:moonPakshaCheshta(sunTrueLongitude,moonTrueLongitude),status:'EXPERIMENTAL_REVIEW_REQUIRED'})
 });
 for(const body of ['Mercury','Venus','Mars','Jupiter','Saturn']){
  const p=states[body],el=osculatingElements(sub(p.positionAu,sun.positionAu),sub(p.velocityAuPerDay,sun.velocityAuPerDay),muSunAu3Day2);
  const trueGeo=sub(p.positionAu,earth.positionAu);
  const trueLongitude=sidereal(trueGeo,lahiriAyanamsaDegrees);
  const planetMeanLongitude=norm360(el.meanLongitudeDegrees-lahiriAyanamsaDegrees);
  const outer=['Mars','Jupiter','Saturn'].includes(body);
  const meanLongitude=outer?planetMeanLongitude:meanSunLongitude;
  const sheeghrocha=outer?meanSunLongitude:planetMeanLongitude;
  const delta=((trueLongitude-meanLongitude+540)%360)-180;
  const midpoint=norm360(meanLongitude+delta/2);
  const angle=norm360(sheeghrocha-midpoint),kendra=Math.min(angle,360-angle);
  rows[body]=Object.freeze({meanLongitude,trueLongitude,sheeghrocha,planetMeanLongitude,meanSunLongitude,
   role:outer?'outer: planet mean / mean Sun Sheeghrocca':'inner: mean Sun / planet mean Sheeghrocca',
   meanTrueMidpoint:midpoint,cheshtaKendraDegrees:kendra,cheshtaVirupa:kendra/3,
   osculatingElements:el,status:'EXPERIMENTAL_REVIEW_REQUIRED'});
 }
 return Object.freeze({epochTdbJd,ephemeris:'JPL DE441',
  frame:'Lahiri Nirayana / '+(frameModel==='IAU_1976'?'IAU-1976 mean ecliptic of date':'Owen 1990 mean ecliptic of date'),
  frameModel,meanObliquityRadians,
  geometricTruePosition:true,lightTimeCorrection:false,aberrationCorrection:false,
  meanModel:'DE441 heliocentric osculating mean longitude; mean Sun from Earth osculating mean longitude + 180 deg',
  sheeghrochaModel:'Traditional inner/outer role mapping; DE441-derived osculating mean inputs',
  luminaries,rows:Object.freeze(rows),productionEligible:false});
}
export const DE441_BPHs_ENGINE_METADATA=Object.freeze({id:'DE441_UNIFIED_BPHS_CHESHTA_PREVIEW_V3',
 requestedYears:[600,2999],supportedFrameYears:[600,2999],
 frameSelection:'IAU-1976 for 1799–2202 inclusive; Owen 1990 long-term precession and obliquity outside that interval',
 ephemeris:'JPL DE441 only',frame:'Lahiri Nirayana',
 trueLongitude:'Geometric geocentric DE441 vector; includes Sun and Moon special Cheshta inputs',sunCheshta:'BPHS Ch.27 v.18 Ayana Bala',moonCheshta:'BPHS Ch.27 v.18 Paksha Bala',meanLongitude:'DE441-derived heliocentric osculating mean longitude and mean Sun',
 sheeghrocca:'Inner/outer role mapping; source interpretation still requires review',
 cheshtaBala:'Folded angular kendra divided by 3',productionIntegrationAllowed:false,regressionTestsRun:false});
