/**
 * Saura-native mean-input transfer into the Swiss Effective Lahiri frame.
 *
 * Saura mean / Sheeghroccheya values are produced in the traditional
 * Saura-nirayana frame. Their source zero point is Burgess's 1 Jan 1860
 * Hindu sidereal-sphere origin (18°05′08.25″), propagated with IAU 1976
 * precession in longitude. This is not the Lahiri ayanamsa itself.
 *
 * BPHS Cheshta inputs are finally expressed in one same-epoch Effective
 * Lahiri ecliptic-of-date frame:
 *   Saura longitude + Saura native offset - Swiss Effective Lahiri offset.
 */
const RADIAN_FLAGS = 2 | 256 | 16 | 64; // SWIEPH | SPEED | TRUEPOS | NONUT
const ARCSEC_TO_RAD = Math.PI / (180 * 3600);
const RAD_TO_DEG = 180 / Math.PI;
const BURGESS_SAURA_ZERO_POINT_1860 = 18 + 5 / 60 + 8.25 / 3600;
const BURGESS_FRAME_EPOCH_JD_UT = Date.UTC(1860, 0, 1) / 86400000 + 2440587.5;
const norm360 = value => ((value % 360) + 360) % 360;

export const TRUE_BPHS_LAHIRI_FRAME_ID =
  'SWISS_EPHEMERIS_TRUE_ECLIPTIC_OF_DATE_EFFECTIVE_LAHIRI_V1';

function meanObliquityIau76(jdUt) {
  const T = (jdUt - 2451545) / 36525;
  return (84381.448 - 46.8150 * T - 0.00059 * T * T + 0.001813 * T * T * T) * ARCSEC_TO_RAD;
}

function precessEquatorialIau76(vector, fromJdUt, toJdUt) {
  if (![fromJdUt, toJdUt, ...vector].every(Number.isFinite)) {
    throw new TypeError('Finite vector and Julian-day epochs are required for IAU76 precession');
  }
  const T = (fromJdUt - 2451545) / 36525;
  const t = (toJdUt - fromJdUt) / 36525;
  const zetaArcsec =
    (2306.2181 + 1.39656 * T - 0.000139 * T * T) * t +
    (0.30188 - 0.000344 * T) * t * t +
    0.017998 * t * t * t;
  const zArcsec =
    (2306.2181 + 1.39656 * T - 0.000139 * T * T) * t +
    (1.09468 + 0.000066 * T) * t * t +
    0.018203 * t * t * t;
  const thetaArcsec =
    (2004.3109 - 0.85330 * T - 0.000217 * T * T) * t -
    (0.42665 + 0.000217 * T) * t * t -
    0.041833 * t * t * t;
  const zeta = zetaArcsec * ARCSEC_TO_RAD;
  const z = zArcsec * ARCSEC_TO_RAD;
  const theta = thetaArcsec * ARCSEC_TO_RAD;
  const [x, y, zz] = vector;
  const radius = Math.hypot(x, y, zz);
  const ra = Math.atan2(y, x);
  const dec = Math.asin(zz / radius);
  const A = Math.cos(dec) * Math.sin(ra + zeta);
  const B = Math.cos(theta) * Math.cos(dec) * Math.cos(ra + zeta) - Math.sin(theta) * Math.sin(dec);
  const C = Math.sin(theta) * Math.cos(dec) * Math.cos(ra + zeta) + Math.cos(theta) * Math.sin(dec);
  const raDate = Math.atan2(A, B) + z;
  const decDate = Math.asin(Math.max(-1, Math.min(1, C)));
  return [
    radius * Math.cos(decDate) * Math.cos(raDate),
    radius * Math.cos(decDate) * Math.sin(raDate),
    radius * Math.sin(decDate)
  ];
}

function rotateEquatorialToEcliptic(vector, jdUt) {
  const epsilon = meanObliquityIau76(jdUt);
  const [x, y, z] = vector;
  return [
    x,
    y * Math.cos(epsilon) + z * Math.sin(epsilon),
    -y * Math.sin(epsilon) + z * Math.cos(epsilon)
  ];
}

/** Burgess 1860 Saura zero point propagated with IAU76 precession in longitude. */
export function sauraNativeOffsetDegreesFromBurgessIau76(jdUt) {
  if (!Number.isFinite(jdUt)) throw new TypeError('A finite UT Julian day is required for Saura frame conversion');
  const oldEquinoxInDateEquatorial = precessEquatorialIau76(
    [1, 0, 0], BURGESS_FRAME_EPOCH_JD_UT, jdUt
  );
  const oldEquinoxInDateEcliptic = rotateEquatorialToEcliptic(oldEquinoxInDateEquatorial, jdUt);
  const precessionLongitude = Math.atan2(
    oldEquinoxInDateEcliptic[1], oldEquinoxInDateEcliptic[0]
  ) * RAD_TO_DEG;
  return norm360(BURGESS_SAURA_ZERO_POINT_1860 + precessionLongitude);
}

export function effectiveLahiriSiderealOffsetDegrees(swe, jdTt) {
  if (!swe || !Number.isFinite(jdTt) || typeof swe.calc !== 'function' ||
      typeof swe.siderealSpeedFlags !== 'function') {
    throw new TypeError('Swiss Ephemeris and a finite TT epoch are required for Lahiri frame calibration');
  }
  const tropicalSun = swe.calc(jdTt, 0, RADIAN_FLAGS);
  const siderealSun = swe.calc(jdTt, 0, swe.siderealSpeedFlags() | 16 | 64);
  if (!Number.isFinite(tropicalSun?.longitude) || !Number.isFinite(siderealSun?.longitude)) {
    throw new Error('Effective Lahiri sidereal offset could not be computed from the same-epoch Sun');
  }
  return norm360(tropicalSun.longitude - siderealSun.longitude);
}

export function transferSauraMeanToEffectiveLahiri(longitude, sauraNativeOffsetDegrees, effectiveLahiriOffsetDegrees) {
  if (![longitude, sauraNativeOffsetDegrees, effectiveLahiriOffsetDegrees].every(Number.isFinite)) {
    throw new TypeError('Finite Saura longitude and both frame offsets are required');
  }
  return norm360(longitude + sauraNativeOffsetDegrees - effectiveLahiriOffsetDegrees);
}

export const TRUE_BPHS_LAHIRI_FRAME_METADATA = Object.freeze({
  frameId: TRUE_BPHS_LAHIRI_FRAME_ID,
  coordinateSystem: 'effective Lahiri sidereal ecliptic-of-date',
  calibration: 'same-epoch Swiss geometric mean-ecliptic Sun longitude minus Swiss Lahiri sidereal geometric mean-ecliptic Sun longitude (TRUEPOS|NONUT)',
  truePlanetPositionProvider: 'Swiss Ephemeris 2.10.03 SWIEPH .se1',
  meanSourceFrame: 'traditional Saura-nirayana',
  meanSourceZeroPoint: 'Burgess 1860 Hindu sidereal-sphere zero point, propagated with IAU76 precession in longitude',
  meanInputTransfer: 'Saura longitude + Burgess/IAU76 Saura native offset - same-epoch Effective Lahiri offset',
  sauraNativeFrameUsed: true,
  finalCalculationFrame: 'effective Lahiri sidereal ecliptic-of-date'
});
