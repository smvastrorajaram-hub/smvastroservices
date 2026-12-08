# Prediction Engine V2 — PDF-derived real-chart reconstruction

## Status

- Classification: **PDF-derived reconstruction, not the original UI evidence payload**.
- Source: one user-supplied 72-page Horoscope report; only chart measurements and dated period/transit facts were transcribed.
- Reference date: `2026-12-08`.
- V1: the branch's actual `prediction-synthesis.js` v262 CommonJS module.
- V2: the isolated `public/horoscope/prediction-v2` evaluator.
- Production activation: **false**. This fixture is test-only.
- No name, birth date, birth time, birth place, address, phone, email, account ID or personal narrative is stored in the fixture.

## Reconstructed D1 facts

The D1 planet signs/degrees are from the report's Planetary Positions table (PDF p. 5). The report's Bhava Table on p. 5 is used for the `house` field and `basis: calculated-bhava`. `signHouse` is retained separately as the whole-sign count from Pisces Lagna. This separation is intentional: e.g. Mercury's sign-house and calculated Bhava are distinct concepts even where they coincide in this chart.

Shadbala totals, dignity labels, retrograde and combustion flags are chart metadata from PDF p. 6. They are **not** converted into positive/negative V2 polarity. The report does not supply a reviewed polarity rule for these raw measurements.

D1 house lords follow the Pisces whole-sign sign-lord sequence; `lordHouse` is resolved from the planet's **calculated Bhava** in the same report. Occupants are taken from the Bhava Table.

## Reconstructed divisional chart facts

- D9: chart on PDF p. 4. Aries Navamsa Lagna; positions used only where sign/house placement is visible in that chart: Sun and Ketu in Aries/house 1; Mercury Taurus/2; Mars and Venus Leo/5; Rahu Libra/7; Moon and Saturn Sagittarius/9; Jupiter Pisces/12. D9 house rulers and lord-placement houses are derived from the displayed D9 signs and Aries Navamsa Lagna.
- D20: only the facts explicitly stated in the deity-method table on PDF p. 54 are retained: Taurus D20 Lagna; Mars and Saturn in D20 house 2 (Gemini); D20 houses 4 and 5 are stated empty. This is a **partial D20**; no other D20 placements are inferred.
- D2, D3, D4, D6, D7, D10, D12, D24 and D30 are not reconstructed because complete placements for those divisions are not present in the inspected report sections. V2 must not infer them.

## Dasha facts

PDF p. 7 supplies the current periods:
- Moon Mahadasha: 2019-06-19 to 2029-06-19.
- Ketu Antardasha: 2026-09-18 to 2027-04-19.
- Mars Pratyantardasha: 2026-12-04 to 2026-12-16.

The report's transit snapshot and reference date identify 2026-12-08 as the comparison date. The transit chart has its own Taurus Ascendant; it is not a natal-Bhava overlay. Therefore this fixture records only the transiting planet and sign for that snapshot, with a one-day marker date, and does not assign natal house numbers to transits. Two separately printed dated special-transit windows are also retained as planet/date windows with explicit source labels: Saturn Ashtama Shani from natal Moon (2025-03-29–2027-06-03), and the next favourable Jupiter transit, house 2 from natal Moon (2027-11-26–2028-02-28). Their Moon-relative house labels are preserved in the source text, not incorrectly inserted into the natal-house field. No other future transit spans are extrapolated.

## Transit snapshot

The transit planet signs/degrees and snapshot timestamp are from PDF pp. 6–7 (transit report timestamp 2026-12-08 17:47). The transit diagram has a separate Taurus Ascendant and does not provide natal-Bhava overlay houses. Accordingly the fixture does **not** invent transit-house numbers; it retains planet/sign and the one-day snapshot marker (start=end=2026-12-08), not future transit spans.

The separate PDF label “Pisces Ashtama Shani, House 8” is measured from natal Moon Leo. It remains a separately documented lunar-reference transit label and is not substituted for a natal-Lagna/Bhava transit house.

Transit polarity is left unspecified/neutral because the snapshot table and special-period labels do not supply a reviewed domain-specific support/pressure classification.

## What this test can and cannot compare

### It can test

- V1 v262 can consume the reconstructed D1 positions, Bhava houses, current Dasha and transit snapshot.
- V2 can adapt the same V1-shaped object and normalize 9 D1 planets, 12 D1 houses, partial D9/D20 data, the current MD/AD/PD windows, 9 point-in-time transit snapshots and 2 separately dated Moon-relative special-transit windows.
- The 19 V2 domain mappings receive only the evidence linked by the current V2 domain definitions.
- MD/AD/PD dates remain bounded by supplied dates; the current period can be checked against 2026-12-08.
- Dignity/Shadbala/retrograde/combustion metadata is retained without silently becoming positive/negative polarity.
- Missing domain-level V1 states and missing divisional charts remain missing.

### It cannot establish

- That the PDF is byte-for-byte or structurally identical to the original UI payload.
- The original V1 `domains[]` array, per-domain state values, per-domain best timing windows, full transit timeline, or the full V1 calculation provenance.
- A valid V1-vs-V2 agreement/disagreement score for all 19 domains. The PDF has 12 house-oriented narrative chapters; it does not expose the original 19 V1 raw domain assessments. The comparator must report those state comparisons as unavailable rather than infer a state from prose, translated titles or generic narrative.
- Full D9/D20 or other divisional coverage beyond the explicitly visible placements.

The test therefore labels this as a **real-chart reconstruction smoke/coverage validation**, not a pass for original-payload real-chart validation or prediction accuracy.

## Expected safe behaviour

Because the PDF does not classify each planet/house/transit as `support`, `pressure` or `mixed` in a machine-readable evidence contract, all such polarity inputs remain neutral. Consequently V2 should retain evidence counts and metadata but leave domain direction unresolved and confidence as insufficient evidence. This is preferable to inventing scores from dignities, Shadbala ranks or prose.

## Privacy

The fixture is intentionally limited to chart-derived numeric/astrological evidence and date windows needed for the isolated test. The source PDF itself, customer-facing PDF pages, identity data and descriptive narrative are not committed to the repository.


## V2 issues identified during this validation (not yet fixed)

1. **Comparison counter bug — corrected in branch commit `cc5a38f`.** The comparator previously counted an unmapped row with an absent `stateAgreement` as a state comparison because `undefined !== 'not-available'`. Unmapped rows now carry `stateAgreement: 'not-available'`, and the summary counts only explicit `agrees` or `differs` values. The PDF fixture asserts 0 state comparisons and 19 unmapped domains.
2. **House-state adapter gap — open.** V1 v262 house chapters read `house.state` (support/pressure/mixed), while the V2 V1 adapter currently maps only `polarity`, `signal` or `quality` from a house row and does not fall back to `state`. On a V1 payload where the house classification exists only as `state`, V2 will downgrade that directional classification to neutral. This can reduce support/pressure scoring and must be fixed and regression-tested before interpreting domain scores. It is not exercised as a directional score by this PDF fixture because the report's extracted Bhava table does not expose a machine-readable per-house state.
3. **Dasha end-boundary discrepancy — resolved in branch commits `abf2458` / `b08447f`.** V1 current-period validation uses a half-open interval: `start <= referenceDate < end`. V2 now uses the dedicated `findCurrentDashaWindows` helper with the same rule, while the inclusive helper remains available for date-window types that use inclusive ends. A boundary regression test verifies that on 2026-12-16 the ending Mars PD is inactive and the next Rahu PD is active. The supplied PDF reference date (2026-12-08) falls inside the Moon/Ketu/Mars periods.

Neither open issue has been changed in V1 or Production. No direction/scoring is derived from the PDF's Shadbala, dignity or transit snapshot in this fixture.
