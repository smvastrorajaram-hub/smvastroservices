/**
 * BPHS I, R. Santhanam, Chapter 27, verses 24–25:
 * source-contract audit for the five non-luminary Cheshta Bala inputs.
 *
 * The text explicitly requires each planet's mean longitude, true longitude,
 * and its own Seeghrocha (glossed as apogee). It specifies the arithmetic,
 * but does not prescribe numerical ephemeris algorithms, epoch constants,
 * planetary mean-motion tables, or how to derive the Seeghrocha for each planet.
 *
 * Therefore a BPHS-only audit must not infer the current inner/outer selector
 * or certify the Saura/Swiss numerical inputs as BPHS rules.
 */
export const BPHS_CHESHTA_INPUT_CONTRACT = Object.freeze({
  source: 'BPHS I (R. Santhanam), Chapter 27, verses 24–25; printed p.285',
  requiredInputs: Object.freeze([
    Object.freeze({ key: 'meanLongitude', rule: 'the same planet’s mean longitude', sourceStatus: 'explicit' }),
    Object.freeze({ key: 'trueLongitude', rule: 'the same planet’s true longitude', sourceStatus: 'explicit' }),
    Object.freeze({ key: 'sheeghroccheya', rule: 'the same planet’s Seeghrocha (glossed as apogee)', sourceStatus: 'explicit term; numerical derivation unspecified' })
  ]),
  numericalEphemeris: Object.freeze({
    meanLongitudeAlgorithm: 'not specified by these BPHS verses',
    trueLongitudeAlgorithm: 'not specified by these BPHS verses',
    sheeghroccheyaSelectionAlgorithm: 'not specified by these BPHS verses',
    epochAndBijaCalibration: 'not specified by these BPHS verses'
  }),
  mandocca: Object.freeze({
    requiredByThisShadbalaVerse: false,
    usedByCurrentFiveGrahaCheshtaInput: false,
    sourceStatus: 'BPHS I Chapter 27 verses 24–25 requires Mean, True and Sheeghroccheya; no separate Mandocca input is specified.'
  }),
  currentSelector: Object.freeze({
    model: 'Swiss SWIEPH osculating Kepler mean-orbit geometry with J2000-to-date precession and Effective Lahiri conversion',
    meanMotionProfile: 'At natal TT epoch, solve each planet and Earth osculating Kepler orbit from Swiss swe_get_orbital_elements; subtract Earth heliocentric mean vector from planet heliocentric mean vector to obtain geocentric mean longitude.',
    mapping: 'Mean Longitude: each planet own geocentric mean-orbit vector (planet minus Earth). Śīghroccheya: Mars/Jupiter/Saturn use geocentric mean Sun (negative Earth vector); Mercury/Venus use own heliocentric mean-orbit longitude.',
    frame: 'Swiss mean-ecliptic J2000 vectors -> equatorial J2000 -> IAU-1976 precession -> mean ecliptic of date -> subtract same-epoch Swiss Effective Lahiri offset.',
    authority: 'Swiss Ephemeris 2.10.03 SWIEPH osculating elements are a modern two-body orbital model. BPHS I Chapter 27 verses 24–25 require Mean, True and Seeghrocha inputs but do not prescribe this numerical ephemeris or inner/outer selector.',
    sourceValidation: 'Source implementation is checked against Swiss element outputs and independent vector/frame regression tests; not a certification of equivalence to classical BPHS/Siddhantic mean motion.',
    status: 'modern-swiss-osculating-mean-orbit-model; BPHS-numerical-equivalence-not-certified'
  }),
  currentTrueLongitude: Object.freeze({
    method: 'Swiss Ephemeris 2.10.03 SWIEPH|SPEED|TRUEPOS geocentric tropical ecliptic-of-date',
    frameRelation: 'Swiss tropical geocentric TRUEPOS longitude is converted with the same-epoch Effective Lahiri offset; Mean is independently built from Swiss J2000 osculating mean-orbit vectors precessed to ecliptic of date.',
    authority: 'Swiss Ephemeris position provider; BPHS supplies the Cheshta arithmetic, not this numerical ephemeris algorithm',
    status: 'current-input; BPHS numerical algorithm not prescribed'
  }),
  canCertifyFivePlanetCheshtaFromBphsAlone: false,
  canCertifySevenPlanetTotalsFromBphsAlone: false
});

export function auditBphsCheshtaInputs() {
  return BPHS_CHESHTA_INPUT_CONTRACT;
}
