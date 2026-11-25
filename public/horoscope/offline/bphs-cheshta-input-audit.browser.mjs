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
    model: 'Swiss swe_get_orbital_elements().meanLongitude; no Kepler equation is solved for the mean input.',
    meanMotionProfile: 'Read Swiss heliocentric osculating meanLongitude for Earth and the selected planet at the natal TT epoch. Convert the J2000 mean-ecliptic direction to mean ecliptic of date, then subtract the same-epoch Effective Lahiri offset.',
    mapping: 'One explicit role convention: Mars/Jupiter/Saturn use own planet mean as Mean and mean Sun (Earth mean longitude + 180 degrees) as Sheeghroccheya; Mercury/Venus use mean Sun as Mean and own planet mean as Sheeghroccheya.',
    frame: 'Swiss mean-ecliptic J2000 directions -> IAU-1976 precession for civil years 1799–2202; Owen 1990 long-term precession/obliquity outside that interval -> mean ecliptic of date -> same-epoch Effective Lahiri.',
    authority: 'Swiss Ephemeris 2.10.03 SWIEPH orbitalElements is a modern osculating mean-orbit model. BPHS I Chapter 27 verses 24–25 specify the required Mean, True and Seeghrocha inputs and arithmetic, but do not prescribe this numerical ephemeris or the inner/outer role selector.',
    sourceValidation: 'Production source calls this adapter for all five non-luminary grahas; the prior Kepler-vector mean construction is not used. IAU/Owen frame selection is explicit and separately guarded by tests; those tests have not been run in this change. Numerical equivalence to classical BPHS/Siddhantic mean-motion tables is not certified.',
    status: 'modern-swiss-osculating-mean-orbit-model; BPHS-numerical-equivalence-not-certified'
  }),
  currentTrueLongitude: Object.freeze({
    method: 'Swiss Ephemeris SWIEPH|SPEED apparent geocentric tropical ecliptic-of-date; no TRUEPOS flag. This is the same position definition used for the chart rows.',
    frameRelation: 'The chart rows and five-graha Cheshta use the same apparent geocentric true longitude at the same TT epoch, converted with the same Effective Lahiri offset. Mean inputs are independently constructed from Swiss J2000 mean-longitude directions.',
    authority: 'Swiss Ephemeris position provider; BPHS supplies the Cheshta arithmetic, not this numerical ephemeris algorithm.',
    status: 'same-apparent-position-definition-as-chart; BPHS numerical algorithm not prescribed'
  }),
  canCertifyFivePlanetCheshtaFromBphsAlone: false,
  canCertifySevenPlanetTotalsFromBphsAlone: false
});

export function auditBphsCheshtaInputs() {
  return BPHS_CHESHTA_INPUT_CONTRACT;
}
