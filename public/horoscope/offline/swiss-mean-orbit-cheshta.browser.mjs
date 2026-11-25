/**
 * Swiss-derived mean-orbit geometry for BPHS Cheshta inputs.
 *
 * Swiss swe_get_orbital_elements returns heliocentric osculating mean
 * longitude elements referred to mean ecliptic J2000. The J2000 directions
 * are precessed to mean ecliptic of date, then converted to same-epoch
 * Effective Lahiri. No Kepler equation is solved for Mean Longitude.
 *
 * This is an explicit modern Swiss osculating mean-orbit model. It is NOT
 * represented as a classical BPHS/Siddhanta mean-motion table.
 */
import { transformIcrfVectorToOwenMeanEclipticOfDate } from '../de441-bphs/owen-long-term-precession.browser.mjs';

const PI=Math.PI, RAD=PI/180, DEG=180/PI, ARCSEC=PI/(180*3600);

const norm=x=>((x%360)+360)%360;
const finite=Number.isFinite;
const EPSILON_J2000=23.439291111*RAD;
const INNER=new Set(['Mercury','Venus']);

function precessEquatorialIau76(v,fromJd,toJd){
  const T=(fromJd-2451545)/36525,t=(toJd-fromJd)/36525;
  const zeta=((2306.2181+1.39656*T-0.000139*T*T)*t+
    (0.30188-0.000344*T)*t*t+0.017998*t*t*t)*ARCSEC;
  const z=((2306.2181+1.39656*T-0.000139*T*T)*t+
    (1.09468+0.000066*T)*t*t+0.018203*t*t*t)*ARCSEC;
  const theta=((2004.3109-0.85330*T-0.000217*T*T)*t-
    (0.42665+0.000217*T)*t*t-0.041833*t*t*t)*ARCSEC;
  const [x,y,zz]=v,r=Math.hypot(x,y,zz),ra=Math.atan2(y,x),dec=Math.asin(zz/r);
  const A=Math.cos(dec)*Math.sin(ra+zeta);
  const B=Math.cos(theta)*Math.cos(dec)*Math.cos(ra+zeta)-Math.sin(theta)*Math.sin(dec);
  const C=Math.sin(theta)*Math.cos(dec)*Math.cos(ra+zeta)+Math.cos(theta)*Math.sin(dec);
  const ra2=Math.atan2(A,B)+z,dec2=Math.asin(Math.max(-1,Math.min(1,C)));
  return [r*Math.cos(dec2)*Math.cos(ra2),r*Math.cos(dec2)*Math.sin(ra2),r*Math.sin(dec2)];
}
function eclipticJ2000ToDate(v,jdTt){
  const [x,y,z]=v;
  const equatorialJ2000=[x,y*Math.cos(EPSILON_J2000)-z*Math.sin(EPSILON_J2000),
    y*Math.sin(EPSILON_J2000)+z*Math.cos(EPSILON_J2000)];
  const equatorialDate=precessEquatorialIau76(equatorialJ2000,2451545,jdTt);
  const T=(jdTt-2451545)/36525;
  const eps=(84381.448-46.8150*T-0.00059*T*T+0.001813*T*T*T)*ARCSEC;
  const [a,b,c]=equatorialDate;
  return [a,b*Math.cos(eps)+c*Math.sin(eps),-b*Math.sin(eps)+c*Math.cos(eps)];
}
function longitude(v){return norm(Math.atan2(v[1],v[0])*DEG);}
export function selectSwissMeanCheshtaFrameModel(jdTt){
  const civilYear=new Date((jdTt-2440587.5)*86400000).getUTCFullYear();
  return civilYear>=1799&&civilYear<=2202?'IAU_1976':'OWEN_1990';
}
function meanLongitudeVector(degrees,jdTt){
  if(!finite(degrees))throw new TypeError('Swiss orbital mean longitude is unavailable');
  const a=degrees*RAD;
  const eclipticJ2000=[Math.cos(a),Math.sin(a),0];
  if(selectSwissMeanCheshtaFrameModel(jdTt)==='IAU_1976')
    return eclipticJ2000ToDate(eclipticJ2000,jdTt);
  // Owen's published transform accepts an equatorial J2000/ICRF vector.
  // Rotate the Swiss mean-ecliptic J2000 direction to equatorial J2000 first.
  const equatorialJ2000=[
    eclipticJ2000[0],
    eclipticJ2000[1]*Math.cos(EPSILON_J2000),
    eclipticJ2000[1]*Math.sin(EPSILON_J2000)
  ];
  return transformIcrfVectorToOwenMeanEclipticOfDate(equatorialJ2000,jdTt);
}

export function swissMeanCheshtaLongitudes(swe,body,englishPlanet,jdTt,effectiveLahiriOffsetDegrees){
  if(!swe||typeof swe.orbitalElements!=='function'||
     !finite(jdTt)||!finite(effectiveLahiriOffsetDegrees))
    throw new TypeError('Swiss orbital-elements provider, TT epoch and Lahiri offset required');
  const earthElements=swe.orbitalElements(jdTt,14);
  const planetElements=swe.orbitalElements(jdTt,body);
  if(!finite(earthElements.meanLongitude)||!finite(planetElements.meanLongitude))
    throw new TypeError('Swiss orbitalElements.meanLongitude is required for Cheshta');
  // Use the Swiss mean-longitude elements directly. Do not solve Kepler's
  // equation: doing so would reintroduce equation-of-centre displacement
  // into a value labelled Mean Longitude.
  const meanSunJ2000=norm(earthElements.meanLongitude+180);
  const planetMeanJ2000=norm(planetElements.meanLongitude);
  const frameModel=selectSwissMeanCheshtaFrameModel(jdTt);
  const meanSunDate=meanLongitudeVector(meanSunJ2000,jdTt);
  const planetMeanDate=meanLongitudeVector(planetMeanJ2000,jdTt);
  const meanSunLongitude=norm(longitude(meanSunDate)-effectiveLahiriOffsetDegrees);
  const ownHeliocentricMeanLongitude=norm(longitude(planetMeanDate)-effectiveLahiriOffsetDegrees);
  const inner=INNER.has(englishPlanet);
  // One role convention for all five planets:
  // Mars/Jupiter/Saturn: Mean=planet, Sheeghroccheya=mean Sun.
  // Mercury/Venus: Mean=mean Sun, Sheeghroccheya=planet mean.
  const meanLongitude=inner?meanSunLongitude:ownHeliocentricMeanLongitude;
  const sheeghroccheyaLongitude=inner?ownHeliocentricMeanLongitude:meanSunLongitude;
  return Object.freeze({
    meanLongitude,meanSunLongitude,ownHeliocentricMeanLongitude,
    sheeghroccheyaLongitude,
    meanLongitudeMethod:'Swiss swe_get_orbital_elements().meanLongitude; J2000 mean-ecliptic direction precessed to mean ecliptic of date, then Effective Lahiri; BPHS-classical mean motion not claimed',
    sheeghroccheyaMethod:inner
      ?'Swiss own-planet heliocentric osculating mean longitude; J2000 mean ecliptic precessed to date and Effective Lahiri'
      :'Swiss Earth heliocentric mean longitude + 180 degrees (mean Sun); J2000 mean ecliptic precessed to date and Effective Lahiri',
    meanLongitudeModel:'Swiss heliocentric osculating orbitalElements.meanLongitude with explicit inner/outer BPHS-role convention; not a classical BPHS/Siddhanta mean-motion table',
    roleConvention:inner?'Mercury/Venus: Mean=Mean Sun; Sheeghroccheya=planet mean':'Mars/Jupiter/Saturn: Mean=planet mean; Sheeghroccheya=Mean Sun',
    frame:'Effective Lahiri sidereal mean ecliptic-of-date',
    frameModel,
    frameConversion:frameModel==='IAU_1976'
      ?'Swiss J2000 mean-ecliptic directions -> IAU-1976 precession -> mean ecliptic of date -> subtract same-epoch Effective Lahiri offset'
      :'Swiss J2000 mean-ecliptic directions -> equatorial J2000 -> Owen 1990 long-term precession/obliquity -> mean ecliptic of date -> subtract same-epoch Effective Lahiri offset',
    epochJdTt:jdTt,
    earthElements,planetElements
  });
}
