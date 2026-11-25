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

function solveKepler(meanAnomalyDegrees,eccentricity){
  const M=meanAnomalyDegrees*RAD;
  let E=M;
  for(let i=0;i<20;i++){
    const f=E-eccentricity*Math.sin(E)-M;
    const d=1-eccentricity*Math.cos(E);
    const step=f/d;
    E-=step;
    if(Math.abs(step)<1e-14)return E;
  }
  if(Math.abs(E-eccentricity*Math.sin(E)-M)>1e-11)
    throw new Error('Swiss mean-orbit Kepler equation did not converge');
  return E;
}
function heliocentricMeanVector(elements){
  const {semiMajorAxisAU:a,eccentricity:e,inclinationDegrees:i,
    ascendingNodeDegrees:node,argumentOfPeriapsisDegrees:arg,
    meanAnomalyDegrees:M}=elements||{};
  if(![a,e,i,node,arg,M].every(finite)||a<=0||e<0||e>=1)
    throw new TypeError('Incomplete or invalid Swiss osculating orbital elements');
  const E=solveKepler(M,e);
  const x=a*(Math.cos(E)-e), y=a*Math.sqrt(1-e*e)*Math.sin(E);
  const O=node*RAD,w=arg*RAD,inc=i*RAD;
  const cO=Math.cos(O),sO=Math.sin(O),cw=Math.cos(w),sw=Math.sin(w),ci=Math.cos(inc),si=Math.sin(inc);
  return [
    (cO*cw-sO*sw*ci)*x+(-cO*sw-sO*cw*ci)*y,
    (sO*cw+cO*sw*ci)*x+(-sO*sw+cO*cw*ci)*y,
    (sw*si)*x+(cw*si)*y
  ];
}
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
function subtract(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]];}
function negate(a){return [-a[0],-a[1],-a[2]];}

export function swissMeanCheshtaLongitudes(swe,body,englishPlanet,jdTt,effectiveLahiriOffsetDegrees){
  if(!swe||typeof swe.orbitalElements!=='function'||
     !finite(jdTt)||!finite(effectiveLahiriOffsetDegrees))
    throw new TypeError('Swiss orbital-elements provider, TT epoch and Lahiri offset required');
  const earthElements=swe.orbitalElements(jdTt,14);
  const planetElements=swe.orbitalElements(jdTt,body);
  const earthJ2000=heliocentricMeanVector(earthElements);
  const planetJ2000=heliocentricMeanVector(planetElements);
  const geocentricMeanJ2000=subtract(planetJ2000,earthJ2000);
  const geocentricSunJ2000=negate(earthJ2000);
  const earthDate=eclipticJ2000ToDate(earthJ2000,jdTt);
  const planetDate=eclipticJ2000ToDate(planetJ2000,jdTt);
  const geocentricMeanDate=eclipticJ2000ToDate(geocentricMeanJ2000,jdTt);
  const meanSunDate=eclipticJ2000ToDate(geocentricSunJ2000,jdTt);
  const meanPlanetHeliocentricDate=subtract(planetDate,[0,0,0]);
  const meanLongitude=norm(longitude(geocentricMeanDate)-effectiveLahiriOffsetDegrees);
  const meanSunLongitude=norm(longitude(meanSunDate)-effectiveLahiriOffsetDegrees);
  const ownHeliocentricMeanLongitude=norm(longitude(meanPlanetHeliocentricDate)-effectiveLahiriOffsetDegrees);
  // Traditional role selector: outer planets reference mean Sun; inner
  // planets reference their own heliocentric mean orbit as Śīghroccheya.
  const sheeghroccheyaLongitude=INNER.has(englishPlanet)
    ?ownHeliocentricMeanLongitude:meanSunLongitude;
  return Object.freeze({
    meanLongitude,meanSunLongitude,ownHeliocentricMeanLongitude,
    sheeghroccheyaLongitude,
    meanLongitudeMethod:'Swiss SWIEPH osculating Kepler mean-orbit vectors: planet minus Earth; J2000 mean ecliptic precessed to ecliptic-of-date, then Effective Lahiri',
    sheeghroccheyaMethod:INNER.has(englishPlanet)
      ?'Swiss SWIEPH own-planet heliocentric mean-orbit longitude; J2000-to-date precession and Effective Lahiri'
      :'Swiss SWIEPH Earth mean-orbit vector reversed to geocentric mean Sun; J2000-to-date precession and Effective Lahiri',
    meanLongitudeModel:'modern Swiss osculating two-body mean-orbit geometry; not a classical BPHS/Siddhanta mean-motion table',
    frame:'Effective Lahiri sidereal ecliptic-of-date',
    frameConversion:'J2000 mean-ecliptic vector -> J2000 equatorial -> IAU-1976 precession -> mean ecliptic of date -> subtract same-epoch Swiss Effective Lahiri offset',
    epochJdTt:jdTt,
    earthElements,planetElements
  });
}
