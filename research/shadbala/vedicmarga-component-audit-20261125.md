# VedicMarga vs SMV ASTRO — BPHS Shadbala component audit (PR #615)

## Scope and safety

This is a source-audit and reconciliation note. It does not alter Shadbala formulas, natal inputs, totals, minimum thresholds, horoscope/calendar calculations, cache releases, or production settings. No test suite, browser runtime, APK build, merge, or deployment is claimed.

The comparison reference is the VedicMarga component table supplied by the user. Its figures are comparison data, not proof that VedicMarga implements BPHS correctly.

## Reference figures under review

| Component | VedicMarga | Earlier SMV preview | Initial observation |
|---|---:|---:|---|
| Moon Kala Bala | 288.79 | 209.9 | Difference 78.89 virupa |
| Moon Cheshta Bala | 102.20 | 17.8 | Difference 84.40 virupa |
| Mars Drig Bala | 0.18 | 54.5 | Difference 54.32 virupa |
| Saturn Drig Bala | -27.66 | -74.7 | Difference 47.04 virupa |

Earlier SMV figures are historical user-supplied preview values. They are not asserted to be the current post-PR-614 runtime output.

## Finding A — Moon Paksha Bala explains the paired Kala / Cheshta discrepancy

### BPHS source rule

BPHS I, Chapter 27, verses 10–11: subtract the Sun's longitude from the Moon's; if the result exceeds six signs (180°), subtract it from twelve signs (360°); convert the resulting arc to degrees and divide by three. This gives the benefic Paksha figure. The Moon's figure is doubled; verse 18 says the Moon's Paksha Bala is itself her sixfold Cheshta Bala.

Sources:
- Sanskrit and English BPHS 27.10–11: https://www.vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-27
- BPHS 27.18–19 translation: https://vedic-astro.s3.amazonaws.com/books/bhrihat_parasara_hora_shastra.pdf
- Santhanam translation excerpt for verses 18–19: https://www.scribd.com/document/823635347/BPHS-1-RSanthanam

### Current main-branch implementation

In `public/horoscope/offline/true-bphs-components.browser.mjs`, `pakshaBala()`:
1. Computes `norm360(Moon longitude − Sun longitude)`.
2. Folds values above 180° using `360 − distance`.
3. Divides the folded arc by 3.
4. Returns twice that figure for the Moon (maximum 120 virupa).

In `public/horoscope/offline/true-bphs-swiss-engine.browser.mjs`, the same Moon Paksha value is included in Kala Bala and reused as Moon Cheshta Bala. This matches the explicit BPHS cross-component instruction; it is not accidental double counting.

### Numerical reconciliation

- VedicMarga Moon Paksha / Cheshta = 102.20 implies a folded Moon–Sun arc of **153.30°** because (102.20 = 2 × (153.30 ÷ 3)).
- Earlier SMV Moon Cheshta = 17.8 implies a folded arc of **26.70°** because (17.8 = 2 × (26.70 ÷ 3)).
- These imply materially different Moon–Sun separations at the same epoch. They cannot both arise from the same geocentric Moon and Sun longitudes.

The natal date under discussion is 1992-07-31. NASA's 1992 phase table places the July New Moon at 1992-07-28 19:41 UT; independent phase listings describe July 31 as a waxing crescent, not a near-full Moon:
- NASA phase table: https://ntrs.nasa.gov/api/citations/19870004786/downloads/19870004786.pdf
- July 31, 1992 phase listing: https://theskylive.com/moon/1992-07-31

This external phase evidence is a plausibility cross-check, not a substitute for the exact Swiss natal-epoch longitude calculation.

### Adjudication

The **formula structure currently in main is consistent with the BPHS verses**. Do not change it to force 102.20. The remaining required verification is to run the exact birth instant through the current main engine and record its raw Sun longitude, Moon longitude, folded arc, Paksha value, and duplicated Cheshta value. Then request/compare VedicMarga's Sun and Moon longitudes or its intermediate Paksha arc. Until those inputs are available, the VedicMarga 102.20 value is not accepted as a BPHS-correct oracle.

The Kala total difference is not wholly attributable to Paksha alone: VedicMarga Kala 288.79 minus earlier SMV Kala 209.9 is 78.89, while the reported Paksha/Cheshta difference is 84.40. The remaining 5.51 virupa net difference must be reconciled from Natonnatha, Tribhaga, Abda, Masa, Vara, Hora and Ayana rows individually.

## Finding B — Drig Bala: BPHS text supports the current additive Mercury/Jupiter term

### BPHS source rule

BPHS I, Chapter 27, verse 19 states: subtract one-fourth of the signed Drishti Pinda for malefic aspects, add one-fourth for benefic aspects, and **super-add the entire aspect of Mercury and Jupiter** to obtain net Graha strength.

Sources:
- Sanskrit verse and English translation: https://www.siva.sh/brihat-parashara-hora-shastra/27/19
- Santhanam Chapter 27 verse 19 excerpt: https://www.scribd.com/document/823635347/BPHS-1-RSanthanam
- Full Chapter 27 translation: https://divyachadhava.com/en/sanatan-sahitya/bphs-chapter-27-evaluation-of-strengths

### Current main-branch implementation

- `public/horoscope/offline/bphs-shadbala-rectification.browser.mjs`: `bphsDrigBalaFromAspects()` computes the signed quarter-Pinda plus the full measured Mercury/Jupiter aspect as a separate additive term.
- `public/horoscope/offline/true-bphs-components.browser.mjs`: `drikBalaClassical()` builds each aspect from recipient-minus-aspector longitude and the benefic/malefic classification.
- `public/horoscope/offline/bphs-sputa-drishti.browser.mjs`: `bphsSputaDrishtiVirupa()` computes the ordinary continuous aspect and the printed special Mars/Jupiter/Saturn additions.

### Adjudication

The full Mercury/Jupiter additive term is explicitly supported by the BPHS verse. It must not be removed merely because the VedicMarga totals are closer to a quarter-Pinda-only result.

However, the present comparison does **not yet isolate** whether the Mars and Saturn differences arise from:
1. different Swiss/ephemeris planetary longitudes or epochs;
2. aspect geometry / special-aspect intervals;
3. benefic/malefic classification (especially Moon and Mercury);
4. inclusion or omission of the full Mercury/Jupiter term; or
5. a different definition/aggregation of Drishti Pinda.

To resolve these, a same-epoch per-recipient trace is required for Mars and Saturn: all six aspectors, recipient-minus-aspector angle, ordinary aspect Virupa, special addition, benefic/malefic sign, signed quarter-Pinda contribution, full Mercury/Jupiter contribution, and final Drig Bala. VedicMarga's intermediate aspect trace (if available) should be compared field by field. No Drig formula change is justified before that trace.

## Work still required in this PR

1. Run the current main engine at the exact unchanged natal input and capture raw astronomical inputs plus full component precision.
2. Reconcile Moon Paksha arc against VedicMarga's underlying Moon/Sun longitudes.
3. Produce the Mars and Saturn Drig per-aspector trace from the exact same chart.
4. Audit Kala subcomponents individually to explain the remaining net 5.51 virupa difference.
5. Only after those checks, make any BPHS-text-supported source correction. A numerical match to VedicMarga alone is not an acceptance criterion.

## Explicitly not done

- No Shadbala formula or total changed.
- No birth details changed.
- No VedicMarga output treated as the BPHS authority.
- No UI, cache, service-worker, Horoscope/Calendar, or Android app changes.
- No test pass, browser verification, APK build, PR merge, or production deployment is claimed.
