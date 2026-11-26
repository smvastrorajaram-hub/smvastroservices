/**
 * DE441-derived BPHS Cheshta input engine used by the production Shadbala path.
 *
 * The input triples now preserve the BPHS wording planet-by-planet:
 *   - same planet's Mean Longitude;
 *   - same planet's True Longitude;
 *   - same planet's own moving-apogee candidate.
 *
 * DE441 True Longitude is the geometric planet-system-centre minus Earth
 * vector. The geocentric Mean Longitude is a modern DE441-derived mean-orbit
 * direction: circularized orbital mean-anomaly vectors for planet and Earth
 * are formed in the same ecliptic-of-date frame, then differenced.
 *
 * The own moving-apogee input is the heliocentric osculating aphelion direction
 * derived from that planet's own DE441 state vector. This is the selected
 * modern numerical input source for this BPHS implementation. No inner/outer
 * role swapping or mean-Sun substitution is performed; no classical numerical
 * certification is claimed.
 *
 * BPHS I Ch.27 vv.24–25 arithmetic is applied literally: arithmetic mean of
 * Mean and True longitudes, subtract from own apogee, fold above 180 degrees,
 * divide by 3. The calculation is enabled in the production DE441 path.
 */
import { transformDe441IcrfVectorToFrame } from './de441-horizons-provider.browser.mjs';

const RAD=Math.PI/180, DEG=180/Math.PI, TAU=2*Math.PI;
const norm360=x=>((x%360)+360)%360;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a), sub=(a,b)=>a.map((x,i)=>x-b[i]);
const scale=(a,s)=>a.map(x=>x*s), longitude=v=>norm360(Math.atan2(v[1],v[0])*DEG);
function validateState(s,n){
 if(!s||!vec(s.positionAu)||!vec(s.velocityAuPerDay)||
    !vec(s.icrfPositionAu)||!vec(s.icrfVelocityAuPerDay)||
    !vec(s.coordinateVelocityAuPerDay))
  throw new TypeError(n+' DE441 state requires inertial ICRF vectors and moving-frame coordinate velocity');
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
function orbitalPlaneVector(elements,x,y){
 const O=elements.ascendingNodeRad,w=elements.argumentPeriapsisRad,i=elements.inclinationRad;
 const cO=Math.cos(O),sO=Math.sin(O),cw=Math.cos(w),sw=Math.sin(w),ci=Math.cos(i),si=Math.sin(i);
 return [
  (cO*cw-sO*sw*ci)*x+(-cO*sw-sO*cw*ci)*y,
  (sO*cw+cO*sw*ci)*x+(-sO*sw+cO*cw*ci)*y,
  (sw*si)*x+(cw*si)*y
 ];
}
/** Circularized orbital vector at mean anomaly; used only to construct a geocentric mean direction. */
function heliocentricMeanDirection(elements){
 if(!elements||![elements.aAu,elements.meanAnomalyRad,elements.inclinationRad,
   elements.ascendingNodeRad,elements.argumentPeriapsisRad].every(finite)||elements.aAu<=0)
  throw new TypeError('Complete DE441 osculating elements are required for a mean-direction vector');
 const M=elements.meanAnomalyRad;
 return orbitalPlaneVector(elements,elements.aAu*Math.cos(M),elements.aAu*Math.sin(M));
}
/** Physical osculating aphelion direction of this planet's own heliocentric orbit. */
function heliocentricAphelionDirection(elements){
 if(!elements||![elements.aAu,elements.eccentricity,elements.inclinationRad,
   elements.ascendingNodeRad,elements.argumentPeriapsisRad].every(finite)||
   elements.aAu<=0||elements.eccentricity<0||elements.eccentricity>=1)
  throw new TypeError('Complete elliptic DE441 elements are required for the own-aphelion vector');
 return orbitalPlaneVector(elements,-elements.aAu*(1+elements.eccentricity),0);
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
export function bphsCheshtaArithmetic(meanLongitude,trueLongitude,sheeghroccheya){
 const midpoint=norm360((meanLongitude+trueLongitude)/2);
 const raw=norm360(sheeghroccheya-midpoint);
 const kendra=raw>180?360-raw:raw;
 return {meanTrueMidpoint:midpoint,rawKendraDegrees:raw,cheshtaKendraDegrees:kendra,cheshtaVirupa:kendra/3};
}
/**
 * states contains barycentric DE441 position/velocity for Sun, Earth, Moon
 * and the five planet-system barycentres, all in identical mean ecliptic-
 * of-date axes. ICRF state vectors are retained for osculating-element work;
 * selected-frame vectors are used for geocentric longitudes. muSunAu3Day2 is
 * the DE441 solar GM in AU^3/day^2.
 */
export function calculateDe441CheshtaInputs({states,muSunAu3Day2,lahiriAyanamsaDegrees,epochTdbJd,meanObliquityRadians,frameModel}){
 if(!states||!finite(epochTdbJd)||!finite(muSunAu3Day2)||!finite(lahiriAyanamsaDegrees)||
    !finite(meanObliquityRadians)||!['IAU_1976','OWEN_1990'].includes(frameModel))
  throw new TypeError('DE441 epoch, states, solar GM, same-epoch Lahiri ayanamsa and selected frame model/obliquity are required');
 for(const b of ['Sun','Earth','Moon','Mercury','Venus','Mars','Jupiter','Saturn'])validateState(states[b],b);
 const sun=states.Sun,earth=states.Earth;
 const sunGeo=sub(sun.positionAu,earth.positionAu);
 const moonGeo=sub(states.Moon.positionAu,earth.positionAu);
 const sunTrueLongitude=sidereal(sunGeo,lahiriAyanamsaDegrees);
 const moonTrueLongitude=sidereal(moonGeo,lahiriAyanamsaDegrees);
 const sunDeclinationDegrees=sunDeclinationFromEclipticVector(sunGeo,meanObliquityRadians);
 const luminaries=Object.freeze({
  Sun:Object.freeze({planet:'Sun',method:'BPHS Ch.27 v.18: Ayana Bala reused as Cheshta Bala',
   trueLongitude:sunTrueLongitude,declinationDegrees:sunDeclinationDegrees,
   cheshtaVirupa:sunAyanaCheshta(sunDeclinationDegrees),status:'PRODUCTION_METHOD_IN_USE'}),
  Moon:Object.freeze({planet:'Moon',method:'BPHS Ch.27 v.18: Paksha Bala reused as Cheshta Bala',
   trueLongitude:moonTrueLongitude,elongationDegrees:norm360(moonTrueLongitude-sunTrueLongitude),
   cheshtaVirupa:moonPakshaCheshta(sunTrueLongitude,moonTrueLongitude),status:'PRODUCTION_METHOD_IN_USE'})
 });
 // Derive orbital elements from physical inertial ICRF heliocentric states.
 // Transform the constructed mean direction only after the orbital geometry
 // is complete, so moving-ecliptic frame rotation is not mistaken for velocity.
 const earthElements=osculatingElements(
  sub(earth.icrfPositionAu,sun.icrfPositionAu),
  sub(earth.icrfVelocityAuPerDay,sun.icrfVelocityAuPerDay),
  muSunAu3Day2
 );
 const earthMeanVector=transformDe441IcrfVectorToFrame(
  heliocentricMeanDirection(earthElements),epochTdbJd,frameModel
 );
 const rows={};
 for(const body of ['Mercury','Venus','Mars','Jupiter','Saturn']){
  const p=states[body];
  const heliocentricPosition=sub(p.icrfPositionAu,sun.icrfPositionAu);
  const heliocentricVelocity=sub(p.icrfVelocityAuPerDay,sun.icrfVelocityAuPerDay);
  const el=osculatingElements(heliocentricPosition,heliocentricVelocity,muSunAu3Day2);
  const trueGeo=sub(p.positionAu,earth.positionAu);
  const trueLongitude=sidereal(trueGeo,lahiriAyanamsaDegrees);
  const planetMeanVector=transformDe441IcrfVectorToFrame(
   heliocentricMeanDirection(el),epochTdbJd,frameModel
  );
  const geocentricMeanVector=sub(planetMeanVector,earthMeanVector);
  if(norm(geocentricMeanVector)<=1e-14)throw new RangeError(body+' geocentric DE441 mean vector is degenerate');
  const meanLongitude=sidereal(geocentricMeanVector,lahiriAyanamsaDegrees);
  const aphelionVector=transformDe441IcrfVectorToFrame(
   heliocentricAphelionDirection(el),epochTdbJd,frameModel
  );
  const sheeghroccheya=sidereal(aphelionVector,lahiriAyanamsaDegrees);
  const arithmetic=bphsCheshtaArithmetic(meanLongitude,trueLongitude,sheeghroccheya);
  rows[body]=Object.freeze({
   meanLongitude,trueLongitude,sheeghroccheya,
   planetHeliocentricMeanLongitude:el.meanLongitudeDegrees,
   meanSunLongitude:sidereal(scale(earthMeanVector,-1),lahiriAyanamsaDegrees),
   role:'same-planet mean / same-planet true / same-planet heliocentric osculating aphelion proxy',
   meanTrueMidpoint:arithmetic.meanTrueMidpoint,
   rawKendraDegrees:arithmetic.rawKendraDegrees,
   cheshtaKendraDegrees:arithmetic.cheshtaKendraDegrees,
   cheshtaVirupa:arithmetic.cheshtaVirupa,
   osculatingElements:el,
   inputStatus:'DE441_SAME_PLANET_OSCULATING_APHELION_INPUT',
   status:'PRODUCTION_METHOD_IN_USE'
  });
 }
 return Object.freeze({epochTdbJd,ephemeris:'JPL DE441',
  frame:'Lahiri Nirayana / '+(frameModel==='IAU_1976'?'IAU-1976 mean ecliptic of date':'Owen 1990 mean ecliptic of date'),
  frameModel,meanObliquityRadians,
  geometricTruePosition:true,lightTimeCorrection:false,aberrationCorrection:false,
  meanModel:'DE441 planet and Earth circularized heliocentric osculating mean-anomaly vectors differenced to form geocentric mean longitude',
  sheeghrochaModel:'Same-planet heliocentric osculating aphelion direction; modern proxy for BPHS own moving apogee, not historically calibrated',
  midpointRule:'arithmetic average of the same planet Mean and True longitudes, per BPHS I Ch.27 v.24',
  luminaries,rows:Object.freeze(rows),productionEligible:true});
}
export const DE441_BPHs_ENGINE_METADATA=Object.freeze({id:'DE441_UNIFIED_BPHS_CHESHTA_PRODUCTION_V1',
 requestedYears:[600,2999],supportedFrameYears:[600,2999],
 frameSelection:'IAU-1976 for 1799–2202 inclusive; Owen 1990 long-term precession and obliquity outside that interval',
 ephemeris:'JPL DE441 only',frame:'Lahiri Nirayana',
 trueLongitude:'Geometric geocentric DE441 vector; includes Sun and Moon special Cheshta inputs',sunCheshta:'BPHS Ch.27 v.18 Ayana Bala',moonCheshta:'BPHS Ch.27 v.18 Paksha Bala',meanLongitude:'Same-planet DE441 heliocentric mean-anomaly vectors, planet minus Earth, producing a geocentric mean direction',
 sheeghrocca:'Same-planet DE441 heliocentric osculating aphelion direction as a provisional moving-apogee proxy; not BPHS-certified',
 inputRole:'Same planet Mean / True / own aphelion proxy; no inner/outer role swap',
 cheshtaBala:'Arithmetic midpoint per BPHS I Ch.27 v.24; fold Kendra above 180 degrees; divide by 3 per v.25',
 productionIntegrationAllowed:true,regressionTestsRun:false});
