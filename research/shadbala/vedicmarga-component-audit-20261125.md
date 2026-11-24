# BPHS Shadbala — final source-level audit (PR #615)

## Scope

This is a source-code audit against the Brihat Parashara Hora Shastra (BPHS) text only. No astrology website, calculator, or other software output is used as a comparison oracle.

The user’s Cheshta input decision is fixed for this audit:
- For Mars, Mercury, Jupiter, Venus and Saturn, use the documented Mean Longitude, True Longitude and Sheeghroccheya inputs required by BPHS I, Chapter 27, verses 24–25.
- Mandocca is not an input to this Shadbala Cheshta formula and must not be added.
- Keep the distinction between the BPHS arithmetic and the external ephemeris/source convention used to supply the longitude inputs. Do not present an external input-source convention as a BPHS-prescribed rule.

This audit inspects current `main` source statically. It does not execute the browser engine or certify a particular birth-chart result.

## Final finding

**The current Shadbala implementation is not yet fully BPHS-correct.** Most core arithmetic blocks are consistent with the cited BPHS rules, but the Kala Bala source contains three concrete issues that must be corrected before the complete result can be called book-formula compliant:

1. The Varsha/Abda, Masa and Dina lord lookup uses the Hora-planet sequence instead of the weekday sequence.
2. Hora Bala divides daytime into 12 unequal Horas and nighttime into another 12 unequal Horas. BPHS describes 24 equal Horas from sunrise to the next sunrise.
3. Paksha Bala does not classify a waning/dark-half Moon as a malefic when deciding whether Mercury is conjunct a malefic.

These are source-level findings, not merely numerical differences. No source formula has been changed in this PR.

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
| Paksha Bala | `pakshaBala` | Fold Moon–Sun elongation at 180°, divide by 3; benefics receive the value, malefics receive 60 minus it; Moon is always doubled | **One confirmed classification defect:** Mercury's `joinedMalefic` check omits the Moon when the Moon is in the dark half. BPHS explicitly says the dark-half Moon is malefic and Mercury is malefic when conjunct a malefic. This must be represented in the Mercury classification. The exact conjunction convention and any node-association extension should remain explicitly documented rather than silently attributed to the verse. |
| Tribhaga Bala | `TRIBHAGA_DAY`, `TRIBHAGA_NIGHT`, `calculateTemporalContext` | Day thirds: Mercury, Sun, Saturn; night thirds: Moon, Venus, Mars; Jupiter receives 60 at all times | **Lord sequence and day/night third structure consistent.** Day/night lengths are separately divided into thirds. |
| Varsha / Abda, Masa, Dina Bala | `traditionalAharganaLords` | BPHS gives the Ahargana arithmetic and maps remainders 1–7 to Sunday through Saturday; Dina is sunrise-to-sunrise | **Confirmed lookup defect:** `VARA_LORDS` is currently `Sun, Venus, Mercury, Moon, Saturn, Jupiter, Mars`, which is the Hora order, not weekday order. The BPHS remainder mapping must be Sunday Sun, Monday Moon, Tuesday Mars, Wednesday Mercury, Thursday Jupiter, Friday Venus, Saturday Saturn. The current lookup therefore misassigns Abda, Masa and Dina lords. The Ahargana quotient/remainder arithmetic itself follows the stated method, subject to the source epoch/table convention. |
| Hora Bala | `calculateTemporalContext`, `HORA_ORDER` | BPHS says each sunrise-to-next-sunrise day is divided into 24 equal Horas; first Hora belongs to weekday lord, then follows the Chaldean/Hora sequence | **Confirmed interval defect:** current code divides daylight into 12 Horas and night into 12 Horas separately. This makes unequal day/night Horas and is not the stated 24-equal-part rule. The Hora order array itself is the correct planetary-hour sequence, but its start lord is affected by the incorrect weekday lookup above. |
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

- This is a static source-level audit of current `main`; it is not a browser execution, birth-chart recalculation, or independent numerical certification.
- No calculation source, birth data, ephemeris, UI, cache, service worker, Horoscope/Calendar, Android or production configuration was changed.
- The three confirmed Kala Bala defects are documented for correction. No code fix is included in this audit commit.
- The five-planet Cheshta formula remains Mean + True + Sheeghroccheya only. **Do not add Mandocca.**
- No external website/software comparison is part of this audit.
- PR remains Draft and unmerged; no production deployment is requested or claimed.
