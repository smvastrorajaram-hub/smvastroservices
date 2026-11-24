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
    model: 'Surya Siddhanta Saura-paksha with Burgess/Bentley Bija-corrected Mahayuga revolutions',
    meanMotionProfile: 'Sun 4320000; Mars 2296832; Mercury 17937044; Jupiter 364212; Venus 7022364; Saturn 146580',
    mapping: 'All five planets: own Bija-corrected Saura mean orbit as Mean. Sheeghroccheya remains a separately exposed provisional Saura input: Mars/Jupiter/Saturn use Sun mean under the outer-planet conjunction convention; Mercury/Venus use own mean under the inner-planet conjunction convention.',
    authority: 'Burgess/Bentley historical Saura mean-motion source; the inner/outer role mapping is an external classical convention, not established by BPHS I Chapter 27 verses 24–25.',
    sourceValidation: 'Burgess printed 1 January 1860 mean positions; maximum reconstruction residual 0.9674 arcsecond; broader 1800–2399 arbitrary-date Shadbala chain remains provisional.',
    status: 'provisional-source-backed-not-bphs-numerical-rule; same-planet Mean rule applied; Sheeghroccheya selector still requires independent classical source adjudication'
  }),
  currentTrueLongitude: Object.freeze({
    method: 'Swiss Ephemeris 2.10.03 SWIEPH|SPEED|TRUEPOS geocentric tropical ecliptic-of-date',
    frameRelation: 'Swiss tropical TRUEPOS is rotated into the existing same-epoch Effective Lahiri frame; the Saura-source Mean and Sheeghroccheya values are transferred into that same frame using the existing Burgess-1860 / IAU76 source offset and date-specific Lahiri offset.',
    authority: 'Swiss Ephemeris position provider; BPHS supplies the Cheshta arithmetic, not this numerical ephemeris algorithm',
    status: 'current-input; BPHS numerical algorithm not prescribed'
  }),
  canCertifyFivePlanetCheshtaFromBphsAlone: false,
  canCertifySevenPlanetTotalsFromBphsAlone: false
});

export function auditBphsCheshtaInputs() {
  return BPHS_CHESHTA_INPUT_CONTRACT;
}
