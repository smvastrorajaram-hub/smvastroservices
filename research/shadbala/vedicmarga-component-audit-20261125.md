# BPHS Shadbala — final source-level audit (PR #615)

## Scope

This is a source-code audit against the Brihat Parashara Hora Shastra (BPHS) text only. No astrology website, calculator, or other software output is used as a comparison oracle.

The user’s Cheshta input decision is fixed for this audit:
- For Mars, Mercury, Jupiter, Venus and Saturn, use the documented Mean Longitude, True Longitude and Sheeghroccheya inputs required by BPHS I, Chapter 27, verses 24–25.
- Mandocca is not an input to this Shadbala Cheshta formula and must not be added.
- Keep the distinction between the BPHS arithmetic and the external ephemeris/source convention used to supply the longitude inputs. Do not present an external input-source convention as a BPHS-prescribed rule.

This audit inspects current `main` source statically. It does not execute the browser engine or certify a particular birth-chart result.

## Final finding

**The requested source corrections have been applied in this PR branch.** A fresh comparison of the actual source with the BPHS rules also clarified one earlier audit statement:

1. **Abda / Masa / Dina weekday mapping:** the source already used Sunday–Saturday order for the remainder lookup. The previous audit incorrectly described that array as Hora order. I renamed it to the explicit `WEEKDAY_LORDS` constant and added seven weekday regression cases; this is a clarity/regression-guard change, not a change to numerical output.
2. **Hora Bala:** the active TRUE BPHS engine previously split daylight and nighttime into 12 separate Horas each. It now divides the entire last-sunrise-to-next-sunrise interval into 24 equal periods. Day/night splitting remains only for Tribhaga Bala.
3. **Mercury Paksha Bala:** the conjunction test now treats the Moon as a malefic when the Moon is in the dark half and is in the same sign as Mercury.

The Hora helper includes a narrow Julian-Date floating-point boundary allowance so an exact boundary is not moved into the preceding Hora by double-precision rounding. The source changes preserve the existing Hora sequence and the existing day/night Tribhaga calculation.

## Component-by-component source audit

| Component | Source inspected | BPHS rule check | Result |
|---|---|---|---|
| Uchcha Bala | `true-bphs-components.browser.mjs` — `ucchaBala` | Longitude from deep-debilitation point, folded at 180°, divided by 3; maximum 60 Virupas | **Formula consistent.** |
| Saptavargaja Bala | `vargaSign`, `vargaDignityPoints`, `compoundRelation`, `sthanaClassical` | Rasi, Hora, Drekkana, Saptamsa, Navamsa, Dvadasamsa, Trimsamsa; dignity scale 45/30/20/15/10/4/2; compound relationship determined from Rasi chart as described in Santhanam's note | **Core method consistent.** Exact varga-boundary and dignity-table regression still required; not numerically certified here. |
| Ojhayugma Rasyamsa Bala | `sthanaClassical` | Moon/Venus receive 15 in even Rasi and even Navamsa; the other five receive 15 in odd Rasi and odd Navamsa | **Formula consistent.** The neutral classification of Mercury/Saturn is correctly grouped with the “others” for this component. |
| Kendradi Bala | `sthanaClassical` | Kendra 60, Panaphara 30, Apoklima 15 | **Formula consistent**, provided the input Bhava placement is the intended BPHS house placement. |
| Drekkana Bala | `sthanaClassical` | Male first, female second, eunuch third Drekkana; 15 otherwise 0 | **Formula consistent.** |
| Dig Bala | `calculateDigBala`, `DIG_IDEAL_HOUSE` | Sun/Mars 10th; Moon/Venus 4th; Jupiter/Mercury 1st; Saturn 7th; linear angular distance divided by 3 | **Formula and ideal-house mapping consistent.** House-cusp provenance remains an astronomical/chart-input dependency. |
| Nathonnatha Bala | `calculateTemporalContext`, `natonnathaBala` | Apparent birth time relative to the midnight/noon axis; Mercury always 60; Sun/Jupiter/Venus and Moon/Mars/Saturn are complementary groups | **Core formula consistent.** Depends on the Swiss apparent-solar-time calculation; it is not a civil-clock calculation. |
| Paksha Bala | `pakshaBala` | Fold Moon–Sun elongation at 180°, divide by 3; benefics receive the value, malefics receive 60 minus it; Moon is always doubled | **Corrected in this PR:** a dark-half Moon is included in Mercury's same-sign malefic-conjunction test. Waxing Moon conjunction remains excluded from that malefic check; Moon's doubled Paksha value is unchanged. The exact conjunction convention and any node-association extension remain explicitly documented rather than silently attributed to the verse. |
| Tribhaga Bala | `TRIBHAGA_DAY`, `TRIBHAGA_NIGHT`, `calculateTemporalContext` | Day thirds: Mercury, Sun, Saturn; night thirds: Moon, Venus, Mars; Jupiter receives 60 at all times | **Lord sequence and day/night third structure consistent.** Day/night lengths are separately divided into thirds. |
| Varsha / Abda, Masa, Dina Bala | `traditionalAharganaLords` | BPHS gives the Ahargana arithmetic and maps remainders 1–7 to Sunday through Saturday; Dina is sunrise-to-sunrise | **Weekday mapping already correct in the inspected source.** The source explicitly names this sequence `WEEKDAY_LORDS`; regression coverage now checks all seven weekdays plus the Abda/Masa examples. No numerical lord remapping was needed. The Ahargana quotient/remainder arithmetic remains subject to its source epoch/table convention. |
| Hora Bala | `calculateTemporalContext`, `HORA_ORDER`, `bphsHoraIndexFromSunriseInterval` | BPHS says each sunrise-to-next-sunrise day is divided into 24 equal Horas; first Hora belongs to weekday lord, then follows the Hora sequence | **Corrected in this PR:** the active engine now selects one of 24 equal intervals over the full sunrise-to-next-sunrise span. Day/night lengths are not used to reset Hora slots. The first Hora still belongs to the weekday lord, followed by the existing planetary-hour sequence. |
| Ayana Bala | `ayanaBala`, Swiss equatorial declinations | Santhanam Ch.27 vv.15–17 note gives (23°27′ ± declination) × 60 / 46°54′; Moon/Saturn reverse sign, Sun/Mars/Jupiter/Venus use the stated direct sign, Mercury always adds; Sun is doubled | **Formula and sign handling consistent with that printed note.** Declination frame and epoch remain input-provenance requirements. |
| Yuddha Bala | `bphs-graha-yuddha.browser.mjs`, `bphs-shadbala-rectification.browser.mjs` | Five non-luminary grahas; within-one-degree eligibility and winner rule from BPHS II Ch.79 v.9; magnitude is the difference between the same pre-war Shadbala baselines per BPHS I Ch.27 v.20 | **Magnitude and conservative unresolved-pair handling are consistent with the cited rule.** No overlapping pair is silently resolved. |
| Cheshta Bala | `calculateCheshtaBala`, `bphsCheshtaFromOrbitalElements`, `saura-classical-mean-motion.browser.mjs` | Sun uses Ayana Bala; Moon uses Paksha Bala; five other planets use Sheeghroccheya minus half the sum of Mean and True, folded at 180° and divided by 3 | **BPHS arithmetic consistent. Mandocca is not used and must not be added.** The Mean/True/Sheeghroccheya source and frame are input conventions; BPHS supplies the arithmetic, not the external numerical ephemeris selector. |
| Naisargika Bala | `SHADBALA_NATURAL` | Fixed ascending sequence from Saturn to Sun in units of 60/7 | **Exact formula consistent.** |
| Drik Bala | `bphs-sputa-drishti.browser.mjs`, `drikBalaClassical`, `bphsDrigBalaFromAspects` | BPHS Ch.27 v.19: signed quarter of Drishti Pinda, with full Mercury/Jupiter aspect super-added; aspect geometry comes from Ch.26 | **Aggregation structure consistent with the verse.** The exact Sputa Drishti interval endpoints and special Mars/Jupiter/Saturn additions must be retained as their own Ch.26 source rules; no total-level numerical certification is claimed in this static audit. |
| Required Shadbala | `BPHS_REQUIRED_VIRUPA` | Sun 390, Moon 360, Mars 300, Mercury 420, Jupiter 390, Venus 330, Saturn 300 | **Values consistent.** |
| Final total | `assembleBphsShadbala` | Sum the six Bala groups after applying the resolved Yuddha difference | **Arithmetic assembly structure consistent.** Because Kala Bala has the confirmed lord/Hora/Paksha defects above, current final totals cannot yet be labelled fully BPHS-correct. |

## Exact BPHS source points used

R. Santhanam, *Brihat Parasara Hora Sastra*, Vol. I:
- Chapter 27, pp. 263–267: Sthana Bala, Dig Bala and the five positional subcomponents.
- Chapter 27, pp. 268–270: Nathonnatha, Paksha and Tribhaga Bala.
- Chapter 27, pp. 270–272: Varsha/Masa/Dina/Hora rules, including the weekday remainder mapping, sunrise-to-sunrise Dina boundary and 24 equal Horas.
- Chapter 27, pp. 277–279: Ayana Bala formula and declination signs.
- Chapter 27, p. 284: Sun/Moon special Cheshta and Drig Bala aggregation; Yuddha difference rule.
- Chapter 27, pp. 287–288: required Shadbala minima.
- Chapter 26, pp. 256–258: Sputa Drishti and special planetary aspects.
- Chapter 79, Vol. II, v.9: Graha Yuddha eligibility/winner rule used by the implementation.

## Scope boundary and implementation decision

- This is a source review against BPHS only; it is not, by itself, an independent numerical certification of any birth chart.
- The production TRUE BPHS engine's Hora selection and Mercury Paksha malefic association were changed in this PR. The weekday mapping was already in weekday order; its symbol was renamed and regression-guarded.
- A BPHS-only regression suite was extended for weekday mapping, all 24 Hora slots (including the sunset-crossing case), input bounds, and waxing/waning Moon conjunction behavior. GitHub Actions results must be green before merge.
- The five-planet Cheshta input contract and arithmetic were not changed. It remains Mean + True + Sheeghroccheya only. **Do not add Mandocca.**
- No astrology website/software comparison is part of this work.
- The service-worker cache release is synchronized across SMV ASTRO, SMV HOROSCOPE and SMV CALENDAR; no origin-wide cache or user-data clearing was introduced.
- No APK build/release or production deployment is claimed.


## Follow-up source correction — 2026-11-25

The production Swiss Cheshta adapter was corrected after identifying that its previous Kepler-solved vectors were not a clean Mean Longitude input. The production adapter now reads Swiss `orbitalElements().meanLongitude` directly and does not solve Kepler's equation for the Mean Longitude value. It precesses the J2000 mean-ecliptic direction to mean ecliptic of date, then applies the same-epoch Effective Lahiri offset.

The five-planet role convention is now uniform:
- Mars, Jupiter, Saturn: Mean = own planet mean; Śīghroccheya = Mean Sun.
- Mercury, Venus: Mean = Mean Sun; Śīghroccheya = own planet mean.

The five-planet True Longitude now uses the same Swiss apparent geocentric true ecliptic-of-date position definition as the chart rows, rather than mixing chart apparent positions with TRUEPOS.

**Important limitation:** Swiss `orbitalElements().meanLongitude` is a modern heliocentric osculating element, not a BPHS classical mean-motion table. This fixes the Kepler-vector/equation-of-centre contamination and makes the five-planet role selection consistent; it does not certify the numerical convention as BPHS classical.

Production status metadata now accurately says `PROVISIONAL_PRODUCTION`, `productionIntegrationAllowed:true`, `researchOnly:false`, while `classicalCertified:false` and `provisional:true` remain.

Two previously raised items are deliberately not numerically changed:
- **Abda/Masa/Dina:** the supplied R. Santhanam BPHS Ch.27 passage documents the Ahargana anchor 65142 through 1983-12-31. The implementation's existing date difference already counts 3135 days through 1992-07-31, yielding 68277; no +1 change is needed. For 68277, Varsha quotient 189 gives remainder 1 (Sun), Masa quotient 2275 gives remainder 1 (Sun), and Ahargana mod 7 gives remainder 6 (Venus). The live engine chooses `solarCalendarDay` from Swiss sunrise-to-next-sunrise bounds, including the previous civil date for pre-sunrise births. Runtime metadata now records the Santhanam anchor as documented.
- **Drig Bala:** the existing signed-quarter-Pinda plus full Mercury/Jupiter superaddition remains unchanged. Runtime metadata marks this as `PROVISIONAL_PRIMARY_TEXT_RECHECK_REQUIRED`; exact verse wording and sign convention need checking against the primary printed text before certification.

A source guard was added at `tests/swiss-cheshta-role-swap-ahargana-provenance.mjs`. It has **not** been run. No regression suite or browser preview was run, and no production deployment or merge was performed.
