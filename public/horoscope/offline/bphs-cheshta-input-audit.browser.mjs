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
  currentSelector: Object.freeze({
    model: 'Saura-paksha Surya Siddhanta mean motions',
    mapping: 'Outer planets use own mean orbit as mean and Sun mean as Sheeghrocha; Mercury/Venus use Sun mean as mean and own mean orbit as Sheeghrocha.',
    authority: 'external astronomical model convention; not established by BPHS I Chapter 27 verses 24–25',
    status: 'provisional-unverified'
  }),
  currentTrueLongitude: Object.freeze({
    method: 'Swiss Ephemeris 2.10.03 SWIEPH|SPEED|TRUEPOS geocentric tropical ecliptic-of-date',
    frameRelation: 'Swiss tropical True is related to the existing native Saura-nirayana / Ujjain mean-meridian frame using the Burgess-1860 / IAU76 Saura-native offset; no Effective Lahiri Cheshta frame is imposed.',
    authority: 'Swiss Ephemeris position provider; BPHS supplies the Cheshta arithmetic, not this numerical ephemeris algorithm',
    status: 'current-input; BPHS numerical algorithm not prescribed'
  }),
  canCertifyFivePlanetCheshtaFromBphsAlone: false,
  canCertifySevenPlanetTotalsFromBphsAlone: false
});

export function auditBphsCheshtaInputs() {
  return BPHS_CHESHTA_INPUT_CONTRACT;
}
