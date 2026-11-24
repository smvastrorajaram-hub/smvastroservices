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

## Preliminary numerical trace — Swiss Moshier cross-check (not the SWIEPH engine run)

To make progress without mislabelling a fallback calculation as the production .se1 calculation, the natal instant was independently evaluated with the installed Swiss Ephemeris 2.10.03 **Moshier** mode. This is a useful same-library astronomical cross-check, but it is not the engine's configured SWIEPH .se1 mode. The following figures are therefore preliminary and must not be represented as exact production-engine output.

### Inputs and Moon longitude / Paksha trace

| Input | Value |
|---|---:|
| Civil birth date | 1992-07-31 |
| Civil birth time | 22:05 IST |
| UTC instant | 1992-07-31 16:35 |
| UT Julian Day (civil-time conversion) | 2448835.190972222 |
| Latitude | 11.23° N |
| Longitude | 78.88° E |
| Swiss mode used for this independent check | Moshier (not SWIEPH .se1) |

| Body | Tropical geocentric longitude |
|---|---:|
| Sun | 128.700774652° |
| Moon | 155.402814997° |

The Moon-minus-Sun arc is 26.7020403455°. It is below 180°, so no 360° fold is needed.

Moon Paksha = 2 × (26.7020403455 ÷ 3) = **17.8013602303 virupa**.

BPHS I Ch.27 vv.10–11 and v.18 therefore give Moon Kala Paksha = **17.801360** and Moon Cheshta = **17.801360** for these Moshier longitudes. The 102.20 reference figure would require a 153.30° folded arc, 126.60° away from this independently calculated separation. This strongly confirms that the VedicMarga Paksha intermediate or its underlying astronomical input must be inspected; it does not by itself certify the configured .se1 run.

### Moon Kala subcomponent trace using the current main-branch formulas

The Swiss Moshier solar-event cross-check gives sunrise approximately 06:02:15 IST and sunset approximately 18:39:19 IST on 31 July; the next sunrise is approximately 06:02:25 IST on 1 August. Birth is after sunset and lies in the first third of the night.

The current main code's Hora calculation divides the actual night into 12 equal Horas and continues the planetary Hora sequence from the weekday lord. For the Ahargana weekday lord Venus and the calculated night Hora index 15, the current code selects **Mercury Hora**, not Moon Hora.

| Moon Kala component | Current main formula, Moshier cross-check | VedicMarga supplied |
|---|---:|---:|
| Natonnatha | 48.684 | 48.69 |
| Paksha | 17.801 | 102.20 |
| Tribhaga | 60.000 | 60.00 |
| Abda | 0 | 0 |
| Masa | 0 | 0 |
| Vara | 0 | 0 |
| Hora | 0 (Hora Lord = Mercury) | 60.00 (Moon) |
| Ayana | 23.406 | 17.91 |
| **Kala total** | **149.891** | **288.79** |

This trace identifies three separate subcomponent disagreements, not one unexplained remainder:
1. Paksha differs by about 84.399 virupa because the implied Moon–Sun arc differs.
2. Hora ownership differs: the current code's actual-night 12-Hora sequence assigns Mercury; VedicMarga reports Moon.
3. Ayana differs by about 5.496 virupa in this Moshier cross-check and needs a separate formula/input audit.

The earlier SMV Kala total of 209.9 is consistent, to rounding, with the Moshier values above if Moon Hora were 60 rather than 0: 48.684 + 17.801 + 60 + 23.406 + 60 = 209.891. This is an arithmetic reconstruction, not proof of the historical preview's exact subcomponent values. It explains why the earlier preview was about 60 virupa above the current main-branch Moshier trace: the current main Hora selection differs.

### Mars and Saturn per-aspector Drig trace

The following table reproduces the current main source functions' geometry and signed aggregation using the same Moshier tropical longitudes. A common sidereal offset does not change any recipient-minus-aspector angle. Benefic classification in this trace is: waxing Moon, Jupiter and Venus benefic; Sun, Mars and Saturn malefic; Mercury malefic because it is in the same sidereal sign as the Sun.

Each row gives: aspector, normalized recipient-minus-aspector angle, ordinary Sputa Drishti, special addition, final aspect Virupa, benefic/malefic classification, signed quarter-Pinda contribution, and full Mercury/Jupiter addition.

**Mars as recipient**

| Aspector | Angle° | Ordinary | Special | Aspect Virupa | Nature | Signed quarter | Full M/J |
|---|---:|---:|---:|---:|---|---:|---:|
| Sun | 294.618806 | 2.690597 | 0 | 2.690597 | Malefic | -0.672649 | 0 |
| Moon | 267.916766 | 16.041617 | 0 | 16.041617 | Benefic | +4.010404 | 0 |
| Mercury | 290.898055 | 4.550972 | 0 | 4.550972 | Malefic | -1.137743 | 4.550972 |
| Jupiter | 258.241160 | 20.879420 | +30 | 50.879420 | Benefic | +12.719855 | 50.879420 |
| Venus | 281.410804 | 9.294598 | 0 | 9.294598 | Benefic | +2.323650 | 0 |
| Saturn | 107.681589 | 36.159205 | 0 | 36.159205 | Malefic | -9.039801 | 0 |
| **Total** | | | | | | **+8.203715** | **+55.430392** |

Current source aggregation result: **8.203715 + 55.430392 = +63.634107 virupa**.

**Saturn as recipient**

| Aspector | Angle° | Ordinary | Special | Aspect Virupa | Nature | Signed quarter | Full M/J |
|---|---:|---:|---:|---:|---|---:|---:|
| Sun | 186.937217 | 56.531392 | 0 | 56.531392 | Malefic | -14.132848 | 0 |
| Moon | 160.235177 | 20.470353 | 0 | 20.470353 | Benefic | +5.117588 | 0 |
| Mars | 252.318411 | 23.840795 | 0 | 23.840795 | Malefic | -5.960199 | 0 |
| Mercury | 183.216466 | 58.391767 | 0 | 58.391767 | Malefic | -14.597942 | 58.391767 |
| Jupiter | 150.559571 | 1.119141 | 0 | 1.119141 | Benefic | +0.279785 | 1.119141 |
| Venus | 173.729214 | 47.458429 | 0 | 47.458429 | Benefic | +11.864607 | 0 |
| **Total** | | | | | | **-17.429008** | **+59.510909** |

Current source aggregation result: **−17.429008 + 59.510909 = +42.081901 virupa**.

These preliminary results do not match the supplied VedicMarga Mars 0.18 / Saturn −27.66, and they do not match the older SMV preview Mars +54.5 / Saturn −74.7. In particular, the full Mercury/Jupiter term contributes +55.430392 to Mars and +59.510909 to Saturn under the literal BPHS Ch.27 v.19 aggregation used by main. The exact Moshier quarter-Pinda values alone (+8.203715 and −17.429008) also differ from VedicMarga. Therefore the remaining difference cannot responsibly be reduced to a single missing full-aspect term: VedicMarga's per-aspector inputs/geometry and the exact configured SWIEPH result still need comparison.

## Exact SWIEPH verification still outstanding

The browser automation attempt against the public site did not start because the browser automation wallet had insufficient balance. The repository's configured .se1 ephemeris files are present in GitHub, but this session could not load those binary files into the calculation runtime. Thus:
- the Moshier figures above are **not** asserted as the exact .se1 production-engine trace;
- no current website browser result was captured;
- no source formula has been changed.

To close the exact trace, run the existing engine with its configured .se1 files (or run the same calculation in a local browser/runtime with those files loaded) and capture: birth.utcJd, planetaryPositions tropical apparent longitudes, Moon Paksha, all Kala fields, and the full Mars/Saturn aspect rows. Then compare the VedicMarga's raw Moon/Sun longitudes and aspect pinda breakdown at the same epoch. Until that evidence exists, do not alter formula outputs to chase the reference totals.
