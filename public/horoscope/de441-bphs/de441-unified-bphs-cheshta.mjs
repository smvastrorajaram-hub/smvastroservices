import { transformDe441IcrfVectorToFrame } from './de441-horizons-provider.browser.mjs';

/**
 * Shared DE441 Shadbala astronomical-input builder.
 *
 * The proxy returns simultaneous Sun-centred heliocentric DE441 state vectors
 * for Earth, Moon and the five planetary centres. State vectors are transformed
 * into one selected mean-ecliptic-of-date frame before reaching this module.
 * True longitudes are geocentric (body minus Earth). For the five non-luminaries
 * the Mean direction is built consistently from circularized heliocentric
 * mean-anomaly vectors (planet minus Earth); Śīghroccheya uses that same
 * planet's heliocentric osculating aphelion direction as a modern physical
 * moving-apogee input. No inner/outer role swap is used.
 *
 * BPHS midpoint/Kendra arithmetic is performed by the shared BPHS assembler.
 */
const RAD=Math.PI/180, DEG=180/Math.PI, TAU=2*Math.PI;
const norm360=x=>((x%360)+360)%360;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a), add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
const scale=(a,s)=>a.map(x=>x*s), longitude=v=>norm360(Math.atan2(v[1],v[0])*DEG);
function validateState(s,n){
 if(!s||!vec(s.positionAu)||!vec(s.velocityAuPerDay)||
    !vec(s.icrfPositionAu)||!vec(s.icrfVelocityAuPerDay)||
    !vec(s.coordinateVelocityAuPerDay))
  throw new TypeError(n+' DE441 state requires ICRF position/velocity and selected-frame position/velocity derivatives');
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
function orbitalPlaneVector(elements,x,y){
 const O=elements.ascendingNodeRad,w=elements.argumentPeriapsisRad,i=elements.inclinationRad;
 const cO=Math.cos(O),sO=Math.sin(O),cw=Math.cos(w),sw=Math.sin(w),ci=Math.cos(i),si=Math.sin(i);
 return [
  (cO*cw-sO*sw*ci)*x+(-cO*sw-sO*cw*ci)*y,
  (sO*cw+cO*sw*ci)*x+(-sO*sw+cO*cw*ci)*y,
  (sw*si)*x+(cw*si)*y
 ];
}
function heliocentricMeanDirection(elements){
 if(!elements||![elements.aAu,elements.meanAnomalyRad,elements.inclinationRad,
   elements.ascendingNodeRad,elements.argumentPeriapsisRad].every(finite)||elements.aAu<=0)
  throw new TypeError('Complete DE441 osculating elements are required for a mean direction');
 const M=elements.meanAnomalyRad;
 return orbitalPlaneVector(elements,elements.aAu*Math.cos(M),elements.aAu*Math.sin(M));
}
function heliocentricAphelionDirection(elements){
 if(!elements||![elements.aAu,elements.eccentricity,elements.inclinationRad,
   elements.ascendingNodeRad,elements.argumentPeriapsisRad].every(finite)||
   elements.aAu<=0||elements.eccentricity<0||elements.eccentricity>=1)
  throw new TypeError('Complete elliptic DE441 elements are required for the own-aphelion vector');
 return orbitalPlaneVector(elements,-elements.aAu*(1+elements.eccentricity),0);
}
export function calculateDe441CheshtaInputs({
 states,muSunAu3Day2,lahiriAyanamsaDegrees,epochTdbJd,
 meanObliquityRadians,frameModel
}){
 if(!states||!finite(epochTdbJd)||!finite(muSunAu3Day2)||
    !finite(lahiriAyanamsaDegrees)||!finite(meanObliquityRadians)||
    !['IAU_1976','OWEN_1990'].includes(frameModel))
  throw new TypeError('DE441 epoch, heliocentric states, solar GM, Lahiri offset and frame metadata are required');
 for(const body of ['Earth','Moon','Mercury','Venus','Mars','Jupiter','Saturn'])validateState(states[body],body);

 const earth=states.Earth;
 // Osculating elements are derived from the physical inertial ICRF state.
 // Only their resulting mean/aphelion direction vectors are then rotated
 // into the selected mean-ecliptic-of-date coordinates.
 const earthElements=osculatingElements(
  earth.icrfPositionAu,earth.icrfVelocityAuPerDay,muSunAu3Day2
 );
 const earthMeanVector=transformDe441IcrfVectorToFrame(
  heliocentricMeanDirection(earthElements),epochTdbJd,frameModel
 );
 const sunGeo=scale(earth.positionAu,-1);
 const moonGeo=sub(states.Moon.positionAu,earth.positionAu);
 const sunTrueLongitude=sidereal(sunGeo,lahiriAyanamsaDegrees);
 const moonTrueLongitude=sidereal(moonGeo,lahiriAyanamsaDegrees);
 const sunDeclinationDegrees=sunDeclinationFromEclipticVector(sunGeo,meanObliquityRadians);
 const luminaries=Object.freeze({
  Sun:Object.freeze({planet:'Sun',trueLongitude:sunTrueLongitude,
   declinationDegrees:sunDeclinationDegrees,
   method:'BPHS Ch.27 v.18: DE441 geometric Sun declination -> Ayana Bala reused as Cheshta Bala'}),
  Moon:Object.freeze({planet:'Moon',trueLongitude:moonTrueLongitude,
   elongationDegrees:norm360(moonTrueLongitude-sunTrueLongitude),
   method:'BPHS Ch.27 v.18: DE441 geometric Sun/Moon elongation -> Paksha Bala reused as Cheshta Bala'})
 });
 const rows={};
 for(const body of ['Mercury','Venus','Mars','Jupiter','Saturn']){
  const state=states[body];
  const elements=osculatingElements(
   state.icrfPositionAu,state.icrfVelocityAuPerDay,muSunAu3Day2
  );
  const trueGeo=sub(state.positionAu,earth.positionAu);
  const trueLongitude=sidereal(trueGeo,lahiriAyanamsaDegrees);
  const planetMeanVector=transformDe441IcrfVectorToFrame(
   heliocentricMeanDirection(elements),epochTdbJd,frameModel
  );
  const geocentricMeanVector=sub(planetMeanVector,earthMeanVector);
  if(norm(geocentricMeanVector)<=1e-14)
    throw new RangeError(body+' geocentric DE441 mean vector is degenerate');
  const meanLongitude=sidereal(geocentricMeanVector,lahiriAyanamsaDegrees);
  const aphelionVector=transformDe441IcrfVectorToFrame(
   heliocentricAphelionDirection(elements),epochTdbJd,frameModel
  );
  const sheeghroccheya=sidereal(aphelionVector,lahiriAyanamsaDegrees);
  rows[body]=Object.freeze({
   planet:body,meanLongitude,trueLongitude,sheeghroccheya,
   meanTrueMidpoint:norm360((meanLongitude+trueLongitude)/2),
   planetHeliocentricMeanLongitude:elements.meanLongitudeDegrees,
   meanSunLongitude:sidereal(scale(earthMeanVector,-1),lahiriAyanamsaDegrees),
   role:'same-planet geocentric Mean / geometric True / own-planet osculating aphelion',
   meanLongitudeMethod:'DE441 physical ICRF heliocentric osculating mean-anomaly vectors; planet minus Earth circularized mean-orbit vector, then transformed into the selected same-epoch Lahiri frame',
   meanLongitudeModel:'DE441-derived geocentric mean direction using one consistent mean-anomaly-vector subtraction method for all five planets',
   trueLongitudeMethod:'JPL DE441 geometric heliocentric planet state minus same-epoch Earth heliocentric state; no light-time or aberration',
   sheeghroccheyaMethod:'Same-planet heliocentric osculating aphelion direction derived in inertial ICRF, then transformed into the selected Lahiri frame as a modern moving-apogee input',
   osculatingElements:elements,
   source:'JPL DE441 geometric state vectors',
   inputStatus:'DE441_SAME_PLANET_MEAN_TRUE_APHELION',
  });
 }
 return Object.freeze({
  epochTdbJd,ephemeris:'JPL DE441',
  frame:'Lahiri Nirayana / '+(frameModel==='IAU_1976'?'IAU-1976 mean ecliptic of date':'Owen 1990 mean ecliptic of date'),
  frameModel,meanObliquityRadians,
  geometricTruePosition:true,lightTimeCorrection:false,aberrationCorrection:false,
  meanModel:'One consistent DE441 circularized heliocentric mean-anomaly vector difference: planet minus Earth',
  sheeghrochaModel:'Same planet heliocentric osculating aphelion direction',
  midpointRule:'Arithmetic average of same-planet Mean and True longitudes; folded Kendra divided by 3 in shared BPHS assembler',
  luminaries,rows:Object.freeze(rows),productionEligible:true
 });
}
export const DE441_BPHs_ENGINE_METADATA=Object.freeze({
 id:'DE441_UNIFIED_BPHS_SHADBALA_PRODUCTION_V1',
 requestedYears:[600,2999],supportedFrameYears:[600,2999],
 frameSelection:'IAU-1976 for 1799–2202 inclusive; Owen 1990 long-term precession and obliquity outside that interval',
 ephemeris:'JPL DE441 geometric state vectors',
 frame:'Lahiri Nirayana',
 trueLongitude:'Geometric geocentric DE441: heliocentric body vector minus Earth vector',
 meanLongitude:'Same-planet DE441 heliocentric mean-anomaly vector minus Earth heliocentric mean-anomaly vector',
 sheeghrocca:'Same-planet heliocentric osculating aphelion direction',
 inputRole:'Same-planet Mean / True / own aphelion input for Mars, Mercury, Jupiter, Venus and Saturn',
 cheshtaBala:'Shared BPHS I Ch.27 v.24–25 arithmetic midpoint and folded Kendra divided by 3',
 productionIntegrationAllowed:true
});
