/**
 * BPHS I, R. Santhanam, Chapter 27, verses 24–25:
 * source-contract audit for the five non-luminary Cheshta Bala inputs.
 *
 * The text explicitly requires each planet's mean longitude, true longitude,
 * and its own Seeghrocha (glossed as apogee). It specifies the arithmetic,
 * but does not prescribe numerical ephemeris algorithms, epoch constants,
 * planetary mean-motion tables, a separate Mandocca input, or how to derive
 * the Seeghrocha for each planet.
 *
 * Therefore a BPHS-only audit must not infer the current inner/outer selector
 * or certify the Surya Siddhanta/Burgess/IAU76 numerical inputs as BPHS rules.
 */
export const BPHS_CHESHTA_INPUT_CONTRACT = Object.freeze({
  source: 'BPHS I (R. Santhanam), Chapter 27, verses 24–25; printed p.285',
  requiredInputs: Object.freeze([
    Object.freeze({ key: 'meanLongitude', rule: 'the same planet’s mean longitude', sourceStatus: 'explicit' }),
    Object.freeze({ key: 'trueLongitude', rule: 'the same planet’s true longitude', sourceStatus: 'explicit' }),
    Object.freeze({ key: 'sheeghroccheya', rule: 'the same planet’s Seeghrocha (glossed as apogee)', sourceStatus: 'explicit term; numerical derivation unspecified' })
  ]),
  mandocca: Object.freeze({
    requiredByThisShadbalaVerse: false,
    sourceStatus: 'not specified in BPHS I Chapter 27 verses 24–25',
    currentUse: 'The current Surya Siddhanta true-longitude pipeline uses Mandocca as an astronomical calculation input; this is not a BPHS Shadbala input rule.'
  }),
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
    method: 'Surya Siddhanta II.39–45 four-pass Manda/Sighra',
    authority: 'Surya Siddhanta, not BPHS',
    status: 'provisional-unverified'
  }),
  currentMandocca: Object.freeze({
    method: 'published 2024 apsis anchor propagated with Surya Siddhanta I.41–42 rates',
    authority: 'external research anchor and Surya Siddhanta rates, not BPHS',
    status: 'provisional-unverified'
  }),
  canCertifyFivePlanetCheshtaFromBphsAlone: false,
  canCertifySevenPlanetTotalsFromBphsAlone: false
});

export function auditBphsCheshtaInputs() {
  return BPHS_CHESHTA_INPUT_CONTRACT;
}
