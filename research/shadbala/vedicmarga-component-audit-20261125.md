# AstroSage vs SMV ASTRO — BPHS Shadbala component audit (PR #615)

## Scope and decision rule

The user has selected **AstroSage as the comparison reference** and explicitly excluded VedicMarga from this audit. This note therefore does not use VedicMarga values or conclusions.

BPHS (Brihat Parashara Hora Shastra), Chapter 27, is the authority for deciding whether a formula is classical. AstroSage is a numerical/structural comparison only. Its published report confirms that it prints the six Shadbala groups and the familiar subcomponents, but the report does not publish enough implementation detail to prove every internal formula or convention.

No calculation formula, UI, birth input, ephemeris, cache, service worker, Horoscope/Calendar code, Android app, or production configuration is changed by this documentation update.

## AstroSage evidence and limits

AstroSage's published Brihat Horoscope report contains a section titled **“Shad Bala & Bhav Bala Tables”** and displays:
- Uchcha/Ochha, Saptavargaja, Ojayugma, Kendra, Drekkana, and Total Sthana;
- Dig Bala;
- Nathonnatha, Paksha, Tribhaga, Abda, Masa, Vara, Hora, Ayana, Yuddha and Total Kala;
- Total Cheshta, Naisargika and Drik;
- Total Shad Bala, Rupas, minimum requirements and relative rank.

This establishes that AstroSage publishes the traditional six-fold Shadbala structure and the expected subcomponent labels. It does **not** establish that its undisclosed implementation follows every BPHS computational detail exactly. Its public sample report is an output example, not a formula specification.

Sources:
- AstroSage Brihat Horoscope PDF, Shad Bala tables, printed pp. 121–122: https://www.astrosage.com/pdf/brihat-horoscope.pdf
- AstroSage Vedic report PDF: https://www.astrosage.com/pdf/vedic-report-en.pdf
- BPHS Chapter 27, verse-by-verse translation: https://www.vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-27
- BPHS Chapter 27 full translation: https://vedic-astro.s3.amazonaws.com/books/bhrihat_parasara_hora_shastra.pdf

## BPHS component-by-component audit

Status meanings:
- **Text-supported**: the component and its core rule are explicitly described in BPHS Chapter 27.
- **Partly specified**: BPHS gives the component/rule, but a calculation convention, input, or interpretation still needs to be checked.
- **Not established from AstroSage output**: matching labels/numbers alone cannot reveal its internal formula.

| Shadbala component | BPHS Chapter 27 basis | AstroSage evidence | Audit status / next check |
|---|---|---|---|
| Uchcha Bala | vv.1–2: distance from deep debilitation, folded at 180°, converted to degrees and divided by 3 | “Ochha Bala” row is present | **Text-supported.** Verify exaltation/debilitation reference points and exact longitude frame in SMV. |
| Saptavargaja Bala | vv.2–4: dignity points across Rasi, Hora, Drekkana, Saptamsa, Navamsa, Dvadasamsa and Trimsamsa | “Saptavargaja Bala” row is present | **Text-supported.** Verify seven divisional charts, dignity relationship table, Moolatrikona handling and rounding. |
| Ojhayugma Rasyamsa Bala | v.5: Moon/Venus in even signs and others in odd signs; corresponding Navamsa condition | “Ojayugmarasyamsa Bala” row is present | **Text-supported.** Verify both Rasi and Navamsa conditions and planet-specific parity. |
| Kendradi Bala | v.5: Kendra full, Panaphara half, Apoklima quarter | “Kendra Bala” row is present | **Text-supported.** Verify house classification and whether Bhava/whole-sign house assignment matches the chosen BPHS reading. |
| Drekkana Bala | v.6: first/second/third decanate and male/female/neuter planet class | “Drekkana Bala” row is present | **Text-supported.** Verify the gender-class mapping and boundary handling at 0°, 10°, 20°. |
| Dig Bala | vv.7–8: reference angle/house for each planet, fold at 180°, divide by 3 | “Total Dig Bala” row is present | **Text-supported.** Verify reference points and house/cusp longitudes; AstroSage's output alone does not disclose them. |
| Nathonnatha Bala | vv.8–9: day/night (nata/unnata) calculation; Mercury receives full value | Component row is present | **Text-supported.** Verify apparent sunrise/sunset, local time correction, midnight reference and the exact day/night convention. |
| Paksha Bala | vv.10–11: Moon–Sun elongation, fold at 180°, divide by 3; benefic and malefic planet treatment | Component row is present | **Text-supported.** Verify elongation, waxing/waning classification, and the 60-minus rule for malefics. |
| Tribhaga Bala | Chapter 27 Kala Bala section: day/night divided into three portions with assigned planetary rulers | Component row is present | **Partly specified.** Verify day/night segmentation and which planet receives each third. |
| Abda / Masa / Vara / Hora Bala | Chapter 27 Kala Bala section: year, month, weekday and planetary-hour lords | All four rows are present | **Partly specified.** Verify the year/month lord convention, Hindu weekday boundary, sunrise-based day and hora sequence. |
| Ayana Bala | Chapter 27 Kala Bala section: equinoctial/declination strength | “Ayana Bala” row is present | **Partly specified.** Verify declination source, tropical/sidereal conversion, sign convention and scaling. |
| Yuddha Bala | Chapter 27 Kala Bala section: correction for planetary war | “Yuddha Bala” row is present | **Text-supported in principle.** Verify conjunction eligibility, latitude/visibility rule, victor determination and transfer of strength. |
| Cheshta Bala | vv.21–25: eight motion states; for Mars onward, Cheshta Kendra from moving apex and mean/true longitude, then divide by 3 | Only “Total Chesta Bala” is shown in the supplied AstroSage table | **Partly specified.** The Sun/Moon special rules and the five other planets' classical mean/true/Sheeghrocca inputs must be verified independently. |
| Naisargika Bala | Chapter 27 fixed natural-strength scale | “Total Naisargeka Bala” row is present | **Text-supported.** AstroSage values supplied match the familiar fixed sequence to rounding; verify the implementation constants. |
| Drik Bala | Chapter 27 aspectual rule: quarter benefic aspect added, quarter malefic aspect deducted; Mercury/Jupiter aspect treatment is separately stated | “Total Drik Bala” row is present | **Text-supported in principle; interpretation needs audit.** Verify Sputa Drishti, aspector classification, special Mars/Jupiter/Saturn aspects, and the Mercury/Jupiter full-aspect addition against the exact verse/translation used. |

## Numerical consistency check on the AstroSage values pasted by the user

The supplied table's **Total Shad Bala values do add up** from the six displayed totals (within rounding). However, the five Sthana subcomponents as pasted do **not** add up to the pasted Total Sthana Bala:

| Planet | Sum of 5 pasted Sthana rows | Pasted Total Sthana | Difference (total − sum) |
|---|---:|---:|---:|
| Sun | 216.85 | 215.85 | -1.00 |
| Moon | 159.37 | 158.37 | -1.00 |
| Mars | 150.90 | 164.90 | +14.00 |
| Mercury | 158.47 | 172.47 | +14.00 |
| Jupiter | 210.57 | 209.57 | -1.00 |
| Venus | 149.99 | 163.99 | +14.00 |
| Saturn | 156.01 | 155.00 | -1.01 |

This is an arithmetic inconsistency in the pasted component set. It may be a transcription/copying issue or a mismatch between component and total rows. Do not silently alter the values or use the subcomponent rows to reconstruct totals until the original AstroSage output is checked.

## AstroSage vs current SMV figures supplied in this conversation

This is a comparison of displayed values only, not a claim that AstroSage is the BPHS oracle.

| Component | AstroSage | SMV table | Observation |
|---|---|---|---|
| Dig Bala | 10.71, 40.39, 11.09, 18.70, 7.82, 44.88, 17.64 | 10.7, 40.4, 11.1, 18.7, 7.8, 44.9, 17.6 | Very close across all seven planets. |
| Naisargika | 60.00, 51.42, 17.16, 25.74, 34.26, 42.84, 8.58 | 60.0, 51.4, 17.1, 25.7, 34.3, 42.9, 8.6 | Same fixed scale to rounding. |
| Kala Bala | 213.30, 177.69, 156.26, 180.61, 117.74, 113.22, 150.40 | 213.7, 149.9, 155.4, 216.9, 119.0, 115.2, 151.7 | Sun/Mars/Jupiter/Venus/Saturn are relatively close; Moon and Mercury need subcomponent audit. |
| Cheshta Bala | 47.10, 8.90, 30.00, 53.15, 13.08, 9.83, 57.41 | 106.3, 17.8, 29.6, 56.8, 13.4, 8.7, 56.8 | Mars/Jupiter/Venus/Saturn are relatively close; Sun/Moon and Mercury require rule/input review. |
| Drik Bala | -16.65, -27.27, +2.46, -19.44, -25.32, -22.62, +1.52 | -16.6, -27.3, +63.6, -19.4, -24.7, -22.6, +42.1 | Sun/Moon/Mercury/Jupiter/Venus are close; Mars and Saturn are major outliers and need per-aspector trace. |
| Sthana Bala | 215.85, 158.37, 164.90, 172.47, 209.57, 163.99, 155.00 | 198.4, 169.1, 160.1, 165.2, 224.6, 156.6, 162.4 | Differences vary by planet; audit inputs and each of five subcomponents. |

Planet order in the rows above: Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn. The AstroSage values are exactly those supplied by the user in this conversation. The SMV values are the displayed comparison table supplied immediately before the AstroSage table.

## Highest-priority discrepancies to resolve

1. **Sthana Bala**: first resolve the arithmetic mismatch in the pasted AstroSage component rows. Then compare Uchcha, Saptavargaja, Ojhayugma, Kendra and Drekkana individually using identical planetary positions and divisional charts.
2. **Moon and Mercury Kala Bala**: compare every Kala subcomponent, not only the total. In particular Paksha, Tribhaga, Abda/Masa/Vara/Hora lord assignments and Ayana.
3. **Sun and Moon Cheshta Bala**: check the BPHS special treatment for the luminaries and the exact relation between Sun Ayana / Moon Paksha and their reported Cheshta values. The supplied AstroSage table's Sun Cheshta (47.10) does not equal its Sun Ayana (105.88); its Moon Cheshta (8.90) does not equal its Moon Paksha (51.10). This needs direct source/implementation verification, not an assumed correction.
4. **Mars and Saturn Drik Bala**: create a per-aspector trace with exact longitude, angle, Sputa Drishti, special aspect, benefic/malefic sign, quarter contribution, and Mercury/Jupiter full-aspect term. Do not remove the full Mercury/Jupiter term merely to match a displayed total.
5. **Exact ephemeris inputs**: compare identical epoch, location, ayanamsa and planetary longitudes. A calculator comparison is not meaningful if the astronomical inputs differ.

## Existing source-audit findings retained

The earlier source inspection of current main found:
- pakshaBala() in public/horoscope/offline/true-bphs-components.browser.mjs computes the folded Moon–Sun arc, divides by 3, and doubles the Moon figure.
- true-bphs-swiss-engine.browser.mjs reuses the Moon Paksha value as Moon Cheshta.
- bphs-shadbala-rectification.browser.mjs adds the signed quarter Drik term and a full Mercury/Jupiter aspect term.
- bphs-sputa-drishti.browser.mjs computes ordinary aspect and special Mars/Jupiter/Saturn additions.

These are source observations, not a new browser execution or a certification that all inputs/interpretations are correct. The source-level basis should be checked against the exact BPHS recension/translation selected for this project before any formula is changed.

## Work status and safety

- This PR remains a **research/documentation audit**.
- No Shadbala formula or production source code changed.
- No birth details or ephemeris files changed.
- No UI, cache, service-worker, Horoscope/Calendar or Android files changed.
- No tests, exact SWIEPH browser run, APK build, merge or production deployment are claimed.
- VedicMarga is excluded as a comparison reference per the user's instruction.
- AstroSage is a comparison reference only; BPHS Chapter 27 remains the authority for formula decisions.
