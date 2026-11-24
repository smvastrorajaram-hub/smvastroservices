/**
 * Bīja-corrected Saura-paksha mean motions for BPHS Cheshta inputs.
 *
 * Mean revolutions follow Burgess (1860) / Bentley's Bīja-corrected
 * Mahāyuga counts reconstructed in research/saura-bija. The inner/outer
 * Mean–Śīghroccheya role selector remains an external classical convention,
 * not a numerical rule prescribed by BPHS.
 * BPHS I Ch27 vv24–25 requires each planet's mean longitude, true longitude,
 * and its Seeghrocha/apogee, but does not define this selector or its numerical
 * ephemeris. Do NOT describe this mapping as a BPHS-prescribed rule.
 * The planetary mean-motion constants are Bīja-corrected Surya Siddhanta
 * model inputs. The independent printed 1 Jan 1860 source reconstruction
 * matches within 0.9674 arcsecond; the wider arbitrary-date chain is still
 * provisional and is not a BPHS-only certification.
 *
 * Epoch: Kali beginning, Julian day 588465.5; civil days/mahayuga 1577917828.
 * Mean-place arguments use the Ujjain meridian 75°46' E (Lanka/Ujjain
 * reference); days at a UTC Julian instant are converted to local mean time.
 * Numerical source check: Burgess's printed 1 Jan 1860 positions, with the
 * same Kali epoch and Ujjain meridian. The independent research ledger records
 * the maximum residual as 0.9674 arcsecond.
 *
 * Note: The classical mean reference frame is NOT the Swiss Lahiri or modern
 * heliocentric/osculating system.  No live Cheshta Bala substitution is made.
 * Reference: Burgess (1860), Surya Siddhanta mean-motion tables and Bīja
 * corrections; research/saura-bija/README.md Phase A.
 *
 * No code or tables copied from AGPL PyJHora.
 */
const YUGA_CIVIL_DAYS=1577917828;
const KALI_EPOCH_JD_UT=588465.5;
const UJJAIN_MERIDIAN_DEGREES=75+46/60;
const REVOLUTIONS=Object.freeze({
  Sun:4320000, Mars:2296832, Mercury:17937044,
  Jupiter:364212, Venus:7022364, Saturn:146580
});
const FIVE=Object.freeze(['Mars','Mercury','Jupiter','Venus','Saturn']);
const INNER=new Set(['Mercury','Venus']);
const TAMIL=Object.freeze({
  'செவ்வாய்':'Mars','புதன்':'Mercury','குரு':'Jupiter',
  'சுக்கிரன்':'Venus','சனி':'Saturn'
});
const has=Object.prototype.hasOwnProperty;
const norm360=x=>((x%360)+360)%360;
function knownBody(body) {
  const key=TAMIL[body]||body;
  if(!has.call(REVOLUTIONS,key))
    throw new RangeError('Classical Saura mean motion supports only Sun, Mars, Mercury, Jupiter, Venus, Saturn');
  return key;
}
function validJulian(jdUt){
  // The mathematical mahayuga-cycle regression intentionally evaluates one
  // FULL canonical cycle after a modern date (JD > 1.5 billion); the old
  // 5-million limit rejected this legitimate cycle test. Allow at most one
  // mahayuga plus a 5-million-day margin, not unbounded Number inputs.
  if(!Number.isFinite(jdUt)||jdUt<0||
     jdUt>KALI_EPOCH_JD_UT+YUGA_CIVIL_DAYS+5000000)
    throw new RangeError('Finite UTC Julian day in supported civil-date range required');
}
/** Traditional angular mean daily velocity, degrees per civil day. */
export function sauraMeanDailyMotion(body){
  return REVOLUTIONS[knownBody(body)]*360/YUGA_CIVIL_DAYS;
}
/** Distinct mean-longitude orbit, including Mercury/Venus SIGHROCCA orbits. */
export function sauraMeanOrbitalLongitude(jdUt,body){
  validJulian(jdUt);
  const key=knownBody(body);
  const days=jdUt-KALI_EPOCH_JD_UT+UJJAIN_MERIDIAN_DEGREES/360;
  const turns=days*REVOLUTIONS[key]/YUGA_CIVIL_DAYS;
  return norm360((turns%1)*360);
}
/**
 * Provisional classical selector; BPHS specifies the inputs, not this selector.
 * Current astronomical convention mapping:
 *   Mars/Jupiter/Saturn: own mean orbit; Sun mean as Sheeghrocha.
 *   Mercury/Venus: Sun mean; own mean orbit as Sheeghrocha.
 * The inner/outer role assignment follows the classical Saura/Burgess
 * conjunction convention; BPHS I Ch27 vv24–25 does not prescribe it.
 * No true geocentric planet longitude is generated or injected here.
 */
export function sauraFivePlanetCheshtaInputs(jdUt,planet){
  validJulian(jdUt);
  const key=knownBody(planet);
  if(!FIVE.includes(key)) throw new RangeError('Only five planets eligible');
  const meanSun=sauraMeanOrbitalLongitude(jdUt,'Sun');
  const ownMeanOrbit=sauraMeanOrbitalLongitude(jdUt,key);
  return Object.freeze({
    planet:key, jdUt,
    meanSunLongitude:meanSun,
    meanLongitude:INNER.has(key)?meanSun:ownMeanOrbit,
    sheeghrocha:INNER.has(key)?ownMeanOrbit:meanSun,
    ownMeanOrbitLongitude:ownMeanOrbit,
    isInnerPlanet:INNER.has(key),
    model:'Saura-paksha Surya Siddhanta with Burgess/Bentley Bija-corrected revolutions; Ujjain mean-meridian',
    bijaProfile:'BURGESS_BENTLEY_CORRECTED_REVOLUTIONS',
    meanSourceValidation:'Burgess printed 1 Jan 1860 source positions; maximum residual 0.9674 arcsecond',
    frame:'traditional-Saura-nirayana',
    trueLongitudeAvailable:false,
    liveCheshtaEligible:false,
    fullShadbalaNumericallyCertified:false
  });
}
export const SAURA_MEAN_MOTION_METADATA=Object.freeze({
  epochJdUt:KALI_EPOCH_JD_UT,
  civilDaysPerMahayuga:YUGA_CIVIL_DAYS,
  referenceMeridianDegrees:UJJAIN_MERIDIAN_DEGREES,
  orbitalRevolutions:REVOLUTIONS,
  source:'Surya Siddhanta Saura-paksha mean motions with Burgess/Bentley Bija-corrected Mahayuga revolutions',
  independentReference:'Burgess (1860), printed 1 January 1860 mean positions; maximum source-reconstruction residual 0.9674 arcsecond',
  bphsInputSelection:'BPHS I Ch27 vv24-25 specifies Mean, True and Sheeghroccheya inputs but not their numerical ephemeris; classical Saura inner/outer selector remains an external convention.',
  bijaProfile:'BURGESS_BENTLEY_CORRECTED_REVOLUTIONS',
  sourceValidationWindow:Object.freeze([1800,2399]),
  modernSwissOrbitalElementsEquivalent:false,
  liveCheshtaEligible:false
});
