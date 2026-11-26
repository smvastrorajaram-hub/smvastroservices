/**
 * BPHS I, R. Santhanam, Chapter 27, verses 24–25:
 * shared input contract used by the online DE441 and offline Swiss providers.
 *
 * BPHS requires each five-planet Cheshta input to use that planet's Mean
 * Longitude, True Longitude and own Śīghroccheya (glossed as apogee), then
 * applies the arithmetic midpoint/Kendra rule. Numerical ephemeris algorithms
 * are selected by SMV ASTRO and are not represented as BPHS numerical tables.
 */
export const BPHS_CHESHTA_INPUT_CONTRACT = Object.freeze({
  source:'BPHS I (R. Santhanam), Chapter 27, verses 24–25; printed p.285',
  requiredInputs:Object.freeze([
    Object.freeze({key:'meanLongitude',rule:'the same planet geocentric mean longitude',sourceStatus:'explicit input; numerical model selected by SMV ASTRO'}),
    Object.freeze({key:'trueLongitude',rule:'the same planet geocentric true longitude',sourceStatus:'explicit input; numerical model selected by SMV ASTRO'}),
    Object.freeze({key:'sheeghroccheya',rule:'the same planet own Śīghroccheya (glossed as apogee)',sourceStatus:'explicit input; numerical model selected by SMV ASTRO'})
  ]),
  numericalEphemeris:Object.freeze({
    meanLongitudeAlgorithm:'same-planet and Earth heliocentric circularized mean-anomaly vectors; their difference supplies geocentric Mean Longitude',
    trueLongitudeAlgorithm:'geometric geocentric target-system-centre minus Earth state vector',
    sheeghroccheyaSelectionAlgorithm:'same planet heliocentric osculating aphelion direction',
    epochAndFrame:'same natal epoch; Lahiri Nirayana; IAU-1976 mean ecliptic of date for 1799–2202 inclusive; Owen 1990 outside that interval'
  }),
  providerSelection:Object.freeze({
    online:'JPL DE441 geometric state vectors requested from JPL Horizons',
    offline:'local Swiss Ephemeris .se1 geometric positions and Swiss osculating orbital elements using the same input-construction rules',
    providerFallback:'when offline or the DE441 provider cannot be reached, use local Swiss .se1; no alternate Cheshta formula or inner/outer role switch'
  }),
  mandocca:Object.freeze({
    requiredByThisShadbalaVerse:false,
    usedByCurrentFiveGrahaCheshtaInput:false,
    sourceStatus:'BPHS I Chapter 27 verses 24–25 requires Mean, True and Śīghroccheya; no separate Mandocca input is specified.'
  }),
  currentFivePlanetRule:Object.freeze({
    mean:'derive planet and Earth heliocentric osculating elements, circularize at mean anomaly in each orbital plane, subtract Earth mean vector from planet mean vector, then convert to the shared Lahiri mean ecliptic-of-date',
    true:'geometric geocentric longitude of the same planet from the selected provider',
    sheeghroccheya:'same planet own heliocentric osculating aphelion direction, converted to the shared Lahiri mean ecliptic-of-date',
    midpoint:'arithmetic average of the same planet Mean and True longitudes; fold Kendra greater than 180 degrees from 360 degrees; divide by 3 Virupas'
  }),
  currentTrueLongitude:Object.freeze({
    de441:'JPL DE441 geometric target-system-centre minus Earth; no light-time or aberration correction',
    swiss:'Swiss Ephemeris .se1 geometric geocentric true position with TRUEPOS|NONUT flags',
    relationship:'both providers supply the same geometric geocentric input concept; provider source is recorded in result metadata'
  }),
  sharedAssembly:Object.freeze({
    module:'offline/bphs-shadbala-assembly.browser.mjs',
    providers:['DE441 online','Swiss .se1 offline fallback'],
    output:'seven grahas × six Bala components, pre-war totals, post-assembly Graha Yuddha adjustment, Total Virupa, Total Rupa, Required Rupa, Ratio and Rank'
  }),
  classicalCertificationRequired:false,
  numericalEquivalenceToClassicalTablesClaimed:false
});

export function auditBphsCheshtaInputs(){
  return BPHS_CHESHTA_INPUT_CONTRACT;
}
