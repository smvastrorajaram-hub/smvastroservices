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
    model: 'Swiss heliocentric osculating Mean Longitude for each planet; legacy Saura/Bīja Sheeghroccheya candidate retained separately',
    meanMotionProfile: 'Swiss Ephemeris 2.10.03 SWIEPH swe_get_orbital_elements; each of Mars, Mercury, Jupiter, Venus and Saturn uses its own heliocentric osculating mean longitude',
    mapping: 'Mean Longitude: each planet own Swiss heliocentric osculating mean longitude. Sheeghroccheya: legacy Burgess/Bentley Saura/Bīja outer-inner selector, transferred into the same Effective Lahiri frame; it is not yet Swiss-derived.',
    authority: 'Swiss Ephemeris supplies the modern osculating orbital elements; this is an explicit numerical model choice, not a classical BPHS mean-motion rule. BPHS I Chapter 27 verses 24–25 do not specify the numerical ephemeris.',
    sourceValidation: 'Swiss SWIEPH orbitalElements is independently regression-checked against Swiss Moshier references; this does not certify equivalence to classical BPHS/Siddhantic mean motion.',
    status: 'provisional-modern-swiss-osculating-mean-legacy-saura-sheeghroccheya'
  }),
  currentTrueLongitude: Object.freeze({
    method: 'Swiss Ephemeris 2.10.03 SWIEPH|SPEED|TRUEPOS geocentric tropical ecliptic-of-date',
    frameRelation: 'Swiss tropical True is converted with the same-epoch Effective Lahiri offset, matching the Swiss osculating Mean Longitude frame.',
    authority: 'Swiss Ephemeris position provider; BPHS supplies the Cheshta arithmetic, not this numerical ephemeris algorithm',
    status: 'current-input; BPHS numerical algorithm not prescribed'
  }),
  canCertifyFivePlanetCheshtaFromBphsAlone: false,
  canCertifySevenPlanetTotalsFromBphsAlone: false
});

export function auditBphsCheshtaInputs() {
  return BPHS_CHESHTA_INPUT_CONTRACT;
}
