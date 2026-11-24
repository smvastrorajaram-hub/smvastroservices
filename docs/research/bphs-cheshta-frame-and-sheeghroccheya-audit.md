# BPHS Ch.27 vv.24–25 — frame and Seeghroccheya audit

**Status:** research conclusion; do not change production Shadbala totals.

## 1. Scope and BPHS contract

BPHS I, Ch.27 vv.24–25 (R. Santhanam, printed p.285) describes the Cheshta Kendra as the planet's own moving ucca/apogee minus the midpoint of mean and true longitude, folded at 180 degrees, then divided by three. The Sanskrit at 27.24 contains **svasva-chalocchakam** (own/each one's moving ucca). The verse gives the input roles and arithmetic; it does not define a numerical ephemeris, a zero-epoch ayanamsha, a precession model, or a modern orbital-elements algorithm.

Consequently, a numerical source may be evaluated for compatibility, but must not be labelled BPHS-prescribed merely because it can produce an angle.

## 2. Saura-to-Lahiri frame: what the repository already does

The main branch already contains `effective-lahiri-frame.browser.mjs` and the production engine already calls it. Its transfer is:

```
Saura longitude in native frame
+ Saura native offset at the birth epoch
- Swiss Effective Lahiri offset at the same epoch
= transferred longitude in Effective Lahiri frame
```

The native offset is anchored to the **Burgess 1 Jan 1860 Hindu-sphere origin** (18°05′08.25″ east of the vernal equinox) and propagated with IAU-1976 precession. The Effective Lahiri offset is computed at the same TT epoch from the Swiss tropical and Lahiri-sidereal solar longitudes.

This is a mathematically explicit frame rotation. It is not, by itself, independent proof that the Burgess 1860 reconstruction is the unique or exact zero point intended by the extant Saura-paksha mean-motion constants.

### Historical ambiguity

Burgess's 1860 translation describes the Hindu-sphere origin as 18°05′08″ east of the 1860 vernal equinox and compares it with the Kali epoch. This is a nineteenth-century reconstruction of the Hindu sphere, not a direct modern Lahiri calibration.

Swiss Ephemeris's own sidereal documentation explains that the Sūryasiddhānta zero can be reconstructed in more than one way around Kali 3600 / 499 CE: setting the mean Sun at zero Aries on the mean equinox gives one result; setting it against the true Sun gives another. It also lists distinct star-based anchors (Revati and Citra) and notes inconsistencies among the star positions in the text. Therefore “Saura nirayana” does not uniquely imply “Lahiri” without an explicitly chosen historical anchor.

### Audit of the existing regression

`tests/true-bphs-saura-frame-transfer-regression.mjs` verifies:
- the Burgess offset reproduces its own hard-coded 1860 anchor;
- the IAU76 implementation reproduces a hard-coded 2020 offset;
- the transfer helper performs the stated addition/subtraction.

It does **not** independently validate the Burgess anchor against a primary Saura-paksha epoch table, nor compare the converted five-planet Mean longitudes with an independent Lahiri/Swiss reference dataset. Its arithmetic assertion is principally an implementation self-check. The conversion should therefore be labelled **implemented, historically model-dependent, independently unvalidated**—not “proven BPHS”.

### Important input-selection conflict: “own Mean” versus the classical inner-planet model

The repository's existing Saura selector does **not** currently use the planet's own revolution as the Mean input for all five planets. It selects:
- Mars/Jupiter/Saturn: own planetary mean revolution as Mean; mean Sun as śīghrocca.
- Mercury/Venus: mean Sun as Mean; own planetary mean revolution as śīghrocca.

This is the conventional superior/inferior-planet division in the Sūryasiddhānta epicycle model. It is not the same as the literal BPHS verse's “the planet's mean longitude” if that is interpreted as each planet's own orbital mean. The current selector is therefore a classical-model interpretation, not a BPHS-only textual certainty. The user's requested “each planet's own Mean” must be kept as a separate candidate until the exact intended BPHS interpretation is established; do not silently switch the live selector.

## 3. Swiss Mean Perihelion / Aphelion: semantic result

The corrected Swiss call now follows the documented API signature:
`swe_nod_aps(tjd_et, ipl, iflag, method, xnasc, xndsc, xperi, xaphe, serr)`,
with `SE_NODBIT_MEAN = 1` and four six-double output arrays.

Swiss documentation defines these outputs as planetary orbital nodes and apsides. Its planetary-apsides discussion defines perihelion/aphelion as the two points on a planet's orbit nearest to / farthest from the Sun; mean planetary nodes and apsides are derived from VSOP87. For geocentric charts, these orbital points may be transformed from heliocenter to geocenter. These are modern orbital apsides, not automatically the classical geocentric epicycle's fast apex.

The classical Sūryasiddhānta model's śīghrocca has a different role:
- superior planets (Mars, Jupiter, Saturn): the mean Sun is the śīghrocca;
- inferior planets (Mercury, Venus): the planet's own mean orbital revolution supplies the śīghrocca.

That is the geometry of the classical geocentric epicycle model. It is not a VSOP87 heliocentric perihelion/aphelion. Thus Swiss Mean Perihelion and Mean Aphelion are **not accepted as BPHS Seeghroccheya inputs** on the evidence presently available. Returning them diagnostically is useful, but substituting either would be a category error absent a primary-text/commentarial bridge.

## 4. Decision

| Question | Audit result | Production decision |
|---|---|---|
| Can Saura longitude be numerically rotated into the same Lahiri date frame? | Yes, using the repository's Burgess/IAU76 offset and same-epoch Swiss Lahiri offset. | Existing transfer remains research/model-dependent; no new claim of historical uniqueness. |
| Is that exact native Saura zero point independently validated? | No. The 1860 Burgess anchor is a historical reconstruction; SS zero-epoch interpretations differ. | Do not certify the transfer as BPHS-exact yet. |
| Is Swiss Mean Perihelion or Mean Aphelion the classical śīghrocca? | No equivalence established; their astronomical definitions differ. | Reject both as direct Seeghroccheya substitutes. Keep them diagnostic only. |
| Can Cheshta arithmetic / totals be recalculated from this audit? | No. The Seeghroccheya mapping and the exact BPHS-to-Saura input convention remain to be resolved. | Keep all existing Shadbala totals unchanged. |

## 5. Evidence required before any production change

1. Select and document the exact Saura zero-point tradition to be used (Burgess 1860 reconstruction versus a specified Kali-3600/499 CE or star-anchor interpretation); do not mix these.
2. Compare all five transferred Mean longitudes against independent printed Saura-paksha mean-longitude tables at several epochs, not just against the same formula's own anchor.
3. Establish from the BPHS Sanskrit and its accepted commentary what “svasva-chalocchaka” means for each of the five planets. Distinguish BPHS's wording from the Sūryasiddhānta śīghrocca model.
4. If the chosen interpretation is the classical Sūryasiddhānta śīghrocca, derive it from the classical mean-motion system (mean Sun for superior planets; own revolution for inferior planets) and transform that value with exactly the same epoch-dependent frame offset as the other inputs. Do not substitute Swiss orbital perihelia/aphelia.
5. Only after independent validation and explicit review should a separate change propose any Shadbala arithmetic or totals update.

## Sources

- BPHS I, Ch.27 vv.24–25, R. Santhanam translation, printed p.285 (repository source contract).
- Burgess, *Translation of the Sûrya-Siddhânta* (1860), discussion of the Hindu-sphere origin at 1 Jan 1860 and comparison with the Kali epoch.
- Swiss Ephemeris Programmer's Manual 2.10, §§6.1–6.2: `swe_nod_aps` signature, method flag and output arrays.
- Swiss Ephemeris General Documentation, §2.2.5: definitions and source of planetary mean nodes/apsides.
- Swiss Ephemeris General Documentation, §2.8.4–2.8.5: alternative Sūryasiddhānta epoch reconstructions and Lahiri/Chitra anchor.
- *Planetary Theory: Mean and True Motion*, §7.3: classical śīghrocca roles for superior and inferior planets.

No production engine, Shadbala totals, cache versions, horoscope/calendar assets, or deployment settings are changed by this audit.


## 6. Follow-up source check: Mercury/Venus parameter semantics and common-frame inspector

A peer-reviewed 2024 study of the Saura-paksha parameters (Cidambi, Montelle & Plofker, *Journal for the History of Astronomy* 55(4), DOI 10.1177/00218286241241812) explicitly distinguishes the geocentric mean positions from the śīghra-apogees. In the classical model, Mercury's and Venus's mean positions coincide with the mean Sun; their own revolution parameters are assigned to the apogees of their śīghra circles. The study's Table 1 labels the Saura Mercury and Venus revolution counts as śīghra-apogee parameters.

This means the helper `sauraMeanOrbitalLongitude(jd, 'Mercury'/'Venus')` returns the classical śīghra-apogee parameter, not an independent geocentric mean longitude for those planets. The research inspector must therefore show:
- the model-selected classical Mean (mean Sun for Mercury/Venus; own mean revolution for Mars/Jupiter/Saturn);
- the Mercury/Venus own revolution parameter separately, explicitly labelled śīghra-apogee;
- the selected classical śīghroccheya candidate separately.

The inspector now applies the repository's existing Burgess/IAU76 Saura-to-Effective-Lahiri transfer to Saura values and reads Swiss geocentric True and Swiss mean apsides in Lahiri sidereal coordinates. It reports that the numerical coordinates are aligned under the stated historical model, while explicitly retaining `historicalZeroPointIndependentlyValidated=false`, `bphsInputSemanticsEstablished=false`, and `eligibleForCheshtaArithmetic=false`. This is a coordinate-frame comparison only, not approval to combine the inputs into Cheshta Bala.

Source: Cidambi, Sahana; Montelle, Clemency; Plofker, Kim (2024), “Astronomical handbooks in 16th-century South Asia: Analysis of mean planetary motions in the 1520 Graha-lāghava of Gaṇeśa Daivajña,” *Journal for the History of Astronomy* 55(4), especially lines/sections on planetary mean motions and Table 1, DOI: https://doi.org/10.1177/00218286241241812.


### Printed Saura mean-table cross-check at the Burgess epoch

Burgess's 1860 translation prints the uncorrected Sūrya-Siddhānta mean places for 1 January 1860 midnight at Ujjayinī. Re-evaluating the repository's revolution counts at that same Ujjain local-mean-time instant reproduces the printed five-planet values to approximately the nearest arcsecond:

| Body | Printed Saura mean place | Current formula reproduction |
|---|---:|---:|
| Mars | 5 signs 24°17′36″ | 5 signs 24°17′35.84″ |
| Mercury | 4 signs 15°13′08″ | 4 signs 15°13′07.82″ |
| Jupiter | 2 signs 26°00′07″ | 2 signs 26°00′07.19″ |
| Venus | 10 signs 21°08′59″ | 10 signs 21°08′59.97″ |
| Saturn | 3 signs 20°11′12″ | 3 signs 20°11′11.93″ |

This is a useful printed-table reproduction check for the Saura revolution constants and Ujjain meridian-time adjustment. It is **not** an independent validation of the Burgess-to-Lahiri frame rotation, because the Burgess table and the Saura mean-motion constants belong to the same historical source tradition. It also does not settle BPHS's exact input interpretation or the Seeghroccheya mapping.


## 7. User-directed correction: keep native frames separate

The earlier proposal to transfer every Saura value into the Effective Lahiri frame is withdrawn. The research inspector no longer calls the Burgess/IAU76 Saura offset or the Saura-to-Lahiri transfer helper.

The inspector now keeps two independent result groups:
- **Saura group:** classical Saura Mean, own revolution parameter, and provisional śīghroccheya candidate remain in the native traditional Saura-nirayana / Ujjain mean-meridian frame. No Lahiri label is applied.
- **Swiss group:** Swiss geocentric True longitude and Swiss mean perihelion/aphelion remain in the Swiss Lahiri sidereal ecliptic-of-date coordinates returned by the Swiss provider.

The output explicitly states `commonFrameConversionPerformed=false`, `crossFrameArithmeticPermitted=false`, and `eligibleForCheshtaArithmetic=false`. Values from the two groups must not be directly compared, subtracted, added, or used together in Cheshta Bala until a valid BPHS-consistent frame relationship is independently established.

This supersedes the common-frame inspector description above. The earlier Saura-to-Lahiri helper and its regression test remain in the repository but are not used by this inspector; no claim is made here that the helper is required or validated for the current task. Production Shadbala and totals remain unchanged.
