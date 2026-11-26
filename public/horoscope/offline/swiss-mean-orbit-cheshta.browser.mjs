/**
 * Swiss-derived same-planet mean-orbit geometry for the offline BPHS path.
 *
 * It mirrors the production DE441 input contract:
 * - derive osculating elements for Earth and the requested planet;
 * - form circularized mean-anomaly vectors in their own heliocentric orbital planes;
 * - subtract Earth from the planet mean vector for geocentric Mean Longitude;
 * - use the same planet's own heliocentric osculating aphelion direction for
 *   the Śīghroccheya numerical input.
 *
 * Only the ephemeris provider changes online/offline. The input construction
 * and BPHS midpoint/Kendra arithmetic remain the same.
 */
import { transformIcrfVectorToOwenMeanEclipticOfDate, owenMeanObliquityRadians } from '../de441-bphs/owen-long-term-precession.browser.mjs';

const PI=Math.PI,RAD=PI/180,DEG=180/PI;
const norm=x=>((x%360)+360)%360;
const finite=Number.isFinite;
const EPSILON_J2000=23.439291111*RAD;
const ARCSEC=RAD/3600;

function precessEquatorialIau76(v,fromJd,toJd){
 const T=(fromJd-2451545)/36525,t=(toJd-fromJd)/36525;
 const zeta=((2306.2181+1.39656*T-0.000139*T*T)*t+(0.30188-0.000344*T)*t*t+0.017998*t*t*t)*ARCSEC;
 const z=((2306.2181+1.39656*T-0.000139*T*T)*t+(1.09468+0.000066*T)*t*t+0.018203*t*t*t)*ARCSEC;
 const theta=((2004.3109-0.85330*T-0.000217*T*T)*t-(0.42665+0.000217*T)*t*t-0.041833*t*t*t)*ARCSEC;
 const [x,y,zz]=v,r=Math.hypot(x,y,zz),ra=Math.atan2(y,x),dec=Math.asin(zz/r);
 const A=Math.cos(dec)*Math.sin(ra+zeta);
 const B=Math.cos(theta)*Math.cos(dec)*Math.cos(ra+zeta)-Math.sin(theta)*Math.sin(dec);
 const C=Math.sin(theta)*Math.cos(dec)*Math.cos(ra+zeta)+Math.cos(theta)*Math.sin(dec);
 const ra2=Math.atan2(A,B)+z,dec2=Math.asin(Math.max(-1,Math.min(1,C)));
 return [r*Math.cos(dec2)*Math.cos(ra2),r*Math.cos(dec2)*Math.sin(ra2),r*Math.sin(dec2)];
}
function meanObliquityIau76(jdTt){
 const T=(jdTt-2451545)/36525;
 return (84381.448-46.8150*T-0.00059*T*T+0.001813*T*T*T)*ARCSEC;
}
function eclipticJ2000ToDate(v,jdTt){
 const [x,y,z]=v;
 const equatorialJ2000=[x,y*Math.cos(EPSILON_J2000)-z*Math.sin(EPSILON_J2000),
  y*Math.sin(EPSILON_J2000)+z*Math.cos(EPSILON_J2000)];
 const equatorialDate=precessEquatorialIau76(equatorialJ2000,2451545,jdTt);
 const T=(jdTt-2451545)/36525,eps=(84381.448-46.8150*T-0.00059*T*T+0.001813*T*T*T)*ARCSEC;
 const [a,b,c]=equatorialDate;
 return [a,b*Math.cos(eps)+c*Math.sin(eps),-b*Math.sin(eps)+c*Math.cos(eps)];
}
export function selectSwissMeanCheshtaFrameModel(jdTt,civilYear=null){
 const year=Number.isInteger(civilYear)?civilYear:new Date((jdTt-2440587.5)*86400000).getUTCFullYear();
 if(year<600||year>2999)throw new RangeError('Swiss Shadbala frame selection supports civil years 600–2999');
 return year>=1799&&year<=2202?'IAU_1976':'OWEN_1990';
}
export function swissSelectedFrameObliquityRadians(jdTt,frameModel=selectSwissMeanCheshtaFrameModel(jdTt)){
 if(frameModel==='IAU_1976')return meanObliquityIau76(jdTt);
 if(frameModel==='OWEN_1990')return owenMeanObliquityRadians(jdTt);
 throw new RangeError('Unsupported Swiss selected frame model: '+frameModel);
}
export function transformSwissJ2000EclipticVectorToDate(v,jdTt,frameModel=selectSwissMeanCheshtaFrameModel(jdTt)){
 if(!Array.isArray(v)||v.length!==3||!v.every(finite)||!finite(jdTt))
  throw new TypeError('Finite J2000 ecliptic vector and TT epoch required');
 if(frameModel==='IAU_1976')return eclipticJ2000ToDate(v,jdTt);
 if(frameModel!=='OWEN_1990')throw new RangeError('Unsupported Swiss selected frame model: '+frameModel);
 const [x,y,z]=v;
 const equatorial=[x,y*Math.cos(EPSILON_J2000)-z*Math.sin(EPSILON_J2000),
  y*Math.sin(EPSILON_J2000)+z*Math.cos(EPSILON_J2000)];
 return transformIcrfVectorToOwenMeanEclipticOfDate(equatorial,jdTt);
}
function transformEclipticJ2000ToDate(v,jdTt,frameModel=selectSwissMeanCheshtaFrameModel(jdTt)){
 return transformSwissJ2000EclipticVectorToDate(v,jdTt,frameModel);
}
function longitude(v){return norm(Math.atan2(v[1],v[0])*DEG);}
function subtract(a,b){return a.map((x,i)=>x-b[i]);}
function orbitalPlaneVector(elements,x,y){
 const O=elements.ascendingNodeDegrees*RAD,w=elements.argumentOfPeriapsisDegrees*RAD,
  i=elements.inclinationDegrees*RAD,cO=Math.cos(O),sO=Math.sin(O),
  cw=Math.cos(w),sw=Math.sin(w),ci=Math.cos(i),si=Math.sin(i);
 return [
  (cO*cw-sO*sw*ci)*x+(-cO*sw-sO*cw*ci)*y,
  (sO*cw+cO*sw*ci)*x+(-sO*sw+cO*cw*ci)*y,
  sw*si*x+cw*si*y
 ];
}
function meanAnomalyVector(elements){
 if(!elements||![elements.semiMajorAxisAU,elements.eccentricity,elements.meanAnomalyDegrees,
  elements.inclinationDegrees,elements.ascendingNodeDegrees,elements.argumentOfPeriapsisDegrees].every(finite)||
  elements.semiMajorAxisAU<=0||elements.eccentricity<0||elements.eccentricity>=1)
  throw new TypeError('Complete elliptic orbital elements are required for the mean-anomaly vector');
 const M=elements.meanAnomalyDegrees*RAD,a=elements.semiMajorAxisAU;
 return orbitalPlaneVector(elements,a*Math.cos(M),a*Math.sin(M));
}
function aphelionVector(elements){
 if(!elements||![elements.semiMajorAxisAU,elements.eccentricity,elements.inclinationDegrees,
  elements.ascendingNodeDegrees,elements.argumentOfPeriapsisDegrees].every(finite)||
  elements.semiMajorAxisAU<=0||elements.eccentricity<0||elements.eccentricity>=1)
  throw new TypeError('Complete elliptic orbital elements are required for the own-aphelion vector');
 return orbitalPlaneVector(elements,-elements.semiMajorAxisAU*(1+elements.eccentricity),0);
}
export function swissMeanCheshtaLongitudes(swe,body,englishPlanet,jdTt,effectiveLahiriOffsetDegrees,civilYear=null){
 if(!swe||typeof swe.orbitalElements!=='function'||!finite(jdTt)||!finite(effectiveLahiriOffsetDegrees))
  throw new TypeError('Swiss orbital-elements provider, TT epoch and Lahiri offset required');
 const earthElements=swe.orbitalElements(jdTt,14),planetElements=swe.orbitalElements(jdTt,body);
 for(const [label,e] of [['Earth',earthElements],[englishPlanet,planetElements]]){
  if(!e||![e.semiMajorAxisAU,e.eccentricity,e.meanAnomalyDegrees,e.inclinationDegrees,
   e.ascendingNodeDegrees,e.argumentOfPeriapsisDegrees].every(finite))
   throw new TypeError('Swiss complete osculating orbital elements unavailable for '+label);
 }
 const frameModel=selectSwissMeanCheshtaFrameModel(jdTt,civilYear);
 const earthMean=transformEclipticJ2000ToDate(meanAnomalyVector(earthElements),jdTt,frameModel);
 const planetMean=transformEclipticJ2000ToDate(meanAnomalyVector(planetElements),jdTt,frameModel);
 const geocentricMean=subtract(planetMean,earthMean);
 if(Math.hypot(...geocentricMean)<=1e-14)throw new RangeError('Swiss geocentric mean-orbit vector is degenerate for '+englishPlanet);
 const aphelion=transformEclipticJ2000ToDate(aphelionVector(planetElements),jdTt,frameModel);
 const meanLongitude=norm(longitude(geocentricMean)-effectiveLahiriOffsetDegrees);
 const sheeghroccheyaLongitude=norm(longitude(aphelion)-effectiveLahiriOffsetDegrees);
 const meanSunLongitude=norm(longitude(earthMean.map(x=>-x))-effectiveLahiriOffsetDegrees);
 const ownHeliocentricMeanLongitude=norm(longitude(planetMean)-effectiveLahiriOffsetDegrees);
 return Object.freeze({
  meanLongitude,meanSunLongitude,ownHeliocentricMeanLongitude,sheeghroccheyaLongitude,
  meanLongitudeMethod:'Swiss swe_get_orbital_elements(); same-planet/Earth circularized mean-anomaly vectors differenced to form geocentric mean longitude; J2000 mean ecliptic precessed to date; Effective Lahiri',
  sheeghroccheyaMethod:'Same planet own heliocentric osculating aphelion direction from Swiss orbital elements; J2000 mean ecliptic precessed to date; Effective Lahiri',
  meanLongitudeModel:'Same-planet and Earth mean-anomaly vectors; geocentric vector difference; same construction as the DE441 production input method',
  roleConvention:'same planet Mean / same planet True / same planet own heliocentric osculating aphelion input',
  frame:'Effective Lahiri sidereal mean ecliptic-of-date',frameModel,
  frameConversion:frameModel==='IAU_1976'
   ?'Swiss J2000 mean-ecliptic orbital vectors -> IAU-1976 precession -> mean ecliptic of date -> subtract same-epoch Effective Lahiri offset'
   :'Swiss J2000 mean-ecliptic orbital vectors -> Owen 1990 long-term precession/obliquity -> mean ecliptic of date -> subtract same-epoch Effective Lahiri offset',
  epochJdTt:jdTt,earthElements,planetElements
 });
}
