/**
 * Swiss-derived mean-orbit geometry for BPHS Cheshta inputs.
 *
 * Swiss swe_get_orbital_elements returns osculating Kepler elements referred
 * to mean ecliptic J2000. We solve Kepler's equation at the natal TT epoch,
 * construct heliocentric mean-orbit vectors, subtract Earth's vector for the
 * geocentric mean longitude, precess J2000 ecliptic vectors to ecliptic of
 * date (IAU 1976), then rotate into the same-epoch Effective Lahiri frame.
 *
 * This is an explicit modern Swiss osculating mean-orbit model. It is NOT
 * represented as a classical BPHS/Siddhanta mean-motion table.
 */
const PI=Math.PI, RAD=PI/180, DEG=180/PI, ARCSEC=PI/(180*3600);
const norm=x=>((x%360)+360)%360;
const finite=Number.isFinite;
const EPSILON_J2000=23.439291111*RAD;
const INNER=new Set(['Mercury','Venus']);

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
function meanLongitudeVector(degrees,jdTt){
  if(!finite(degrees))throw new TypeError('Swiss orbital mean longitude is unavailable');
  const a=degrees*RAD;
  return eclipticJ2000ToDate([Math.cos(a),Math.sin(a),0],jdTt);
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
    frameConversion:'Swiss J2000 heliocentric mean-longitude directions -> IAU-1976 precession -> mean ecliptic of date -> subtract same-epoch Effective Lahiri offset',
    epochJdTt:jdTt,
    earthElements,planetElements
  });
}
