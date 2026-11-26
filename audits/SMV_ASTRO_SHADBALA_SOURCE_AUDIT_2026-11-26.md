# SMV ASTRO — Full Shadbala Source Audit (2026-11-26)

## Scope and method

Read-only source audit of the current `main` implementation, covering the seven-graha Shadbala assembly, its six component helpers, five-planet Cheshta inputs, Kala time inputs, Drig geometry, Graha Yuddha adjustment, and the DE441 research/preview path.

Primary textual reference used: R. Santhanam, *Brihat Parashara Hora Sastra*, Vol. I, Chapter 27 (printed pp. 264–288), and Vol. II, Chapter 79 verse 9. The chapter text was checked against the repository's source-linked helper comments and runtime call paths.

No regression tests, browser tests, or production deployments were run. This matches the existing instruction not to consume the exhausted GitHub Actions quota or run regression suites without a changed request.

## Executive result

**The current customer-facing seven-graha totals cannot be certified as fully correct.** The six-bala arithmetic is largely source-aligned, but the active five-planet Cheshta input model is not source-certified and its frame-consistency assertion is stronger than the underlying transformation evidence. Because Cheshta is part of the total, this blocks certification of Total Virupa, Rupa, Ratio, Strong/Weak status, and Rank.

The live production path remains `TRUE_BPHS_SHADBALA_SWISS_EPHE`. The DE441 implementation under `public/horoscope/de441-bphs/` is a separate research/preview path and is not called by `server-wrapper.browser.mjs`.

## Component findings

| Area | Source audit result | Status |
|---|---|---|
| Sthana Bala | The implementation structurally follows Uchcha + seven-varga dignity + Ojayugma Rasi/Navamsa + Kendradi + Drekkana. The seven vargas and the 45/30/20/15/10/4/2 dignity ladder align with Santhanam Ch.27 notes. Compound friendship is taken from the Rasi chart, as the notes require. | Formula structure aligned; independent arbitrary-natal numeric certification not performed |
| Dig Bala | The active formula measures the shortest angular distance from each planet's maximum-strength cusp and computes 60 − distance/3. This is mathematically equivalent to the book's zero-strength cusp subtraction and divide-by-3 rule. Ideal cusps are Sun/Mars 10th, Jupiter/Mercury 1st, Moon/Venus 4th, Saturn 7th. | Formula structure aligned |
| Kala Bala | Natonnatha groups, Paksha, day/night Tribhaga allocation, Jupiter's all-time Tribhaga, Varsha/Masa/Dina/Hora awards, Ayana and Yuddha inclusion are represented. The Ahargana anchor 65142 through 1983-12-31 is confirmed by the printed table (1984 January 0); this anchor should not be changed as a presumed bug. | Formula structure aligned; year/month lord epoch semantics are not independently certified beyond the cited anchor |
| Sun/Moon Cheshta | Sun reuses Ayana Bala and Moon reuses Paksha Bala, matching Ch.27 verse 18. | Source-aligned |
| Five-planet Cheshta | The midpoint / Śīghroccheya Kendra / divide-by-3 arithmetic matches Ch.27 verses 24–25. However, the active Swiss adapter supplies modern osculating mean-orbit candidates and an inner/outer role selector. The BPHS verses identify the required same-planet Mean, True and Seeghroccheya terms but do not prescribe this numerical model or selector. The repository's own `bphs-cheshta-input-audit.browser.mjs` correctly records that it is not classically certified. | **Blocking: numerical inputs not BPHS-certified** |
| Naisargika Bala | Values are exact multiples of 60/7 in Saturn-to-Sun order. | Source-aligned |
| Drig Bala | The implementation aggregates one-fourth of the signed Drishti Pinda and superadds the full Mercury/Jupiter aspect, following the literal R. Santhanam Ch.27 verse 19 reading. The angular source helper uses Ch.26 Sputa Drishti intervals. | Source-aligned to the selected edition/reading; edition interpretation remains explicit |
| Graha Yuddha | Eligibility/winner uses Ch.79 v.9 (five non-luminary planets within one degree; Venus wins; otherwise northern latitude wins); Ch.27 v.20 transfers the pre-war Shadbala difference to the victor and subtracts it from the defeated planet. Ambiguous same-hemisphere and overlapping cases are withheld instead of guessed. | Source-aligned conservative implementation |

## Blocking production issues

### 1. Current five-planet Cheshta source model is not a BPHS numerical method

The live path calls `swissMeanCheshtaLongitudes()`. It reads heliocentric Swiss `orbitalElements().meanLongitude`, precesses J2000 directions, and applies a chosen role mapping:
- Mars/Jupiter/Saturn: own-planet mean as Mean; mean Sun as Śīghroccheya.
- Mercury/Venus: mean Sun as Mean; own-planet mean as Śīghroccheya.

The source audit module itself says BPHS does not specify that numerical selector. Therefore these values must remain explicitly provisional; they must not be described as BPHS-certified numerical Mean / Śīghroccheya values.

### 2. Frame identity is not proof of frame equivalence

`assertCoreInputs()` checks that all Cheshta inputs carry the same `FRAME_ID`. But the current data path describes:
- True longitude: Swiss apparent geocentric tropical ecliptic-of-date.
- Mean / Śīghroccheya: Swiss heliocentric osculating mean-longitude directions transformed from mean ecliptic J2000 to mean ecliptic of date.

The string identifier does not demonstrate that the apparent true position and transformed mean direction have identical equinox, nutation, precession, and origin definitions. No independent numerical frame-equivalence demonstration was found in the active source. A shared label is not a sufficient assertion.

### 3. DE441 is not the active production Shadbala provider

`server-wrapper.browser.mjs` imports and calls `createTrueBphsShadbalaSwissEngine()`. The DE441 modules are called by `de441-cheshta-preview.html`, not by the active chart Shadbala path.

The DE441 provider currently obtains state vectors from the JPL Horizons HTTP API and declares `offlineAvailable:false`. The DE441 candidate engine also sets `productionEligible:false` and retains an unresolved input-role interpretation. It therefore cannot yet replace the offline-capable production engine without resolving its data-availability and model-provenance constraints.

### 4. Supported date range is not aligned with the latest Shadbala scope decision

The active Swiss Shadbala engine and DE441 preview metadata still expose 600–2999. The latest Shadbala scope decision was to retain the IAU-1976 Lahiri-frame validity range 1799–2202 and not target 600–2999 for Shadbala. This range mismatch remains in source and requires a controlled, dependency-aware correction; it should not be fixed by changing only a UI label.

## Safe conclusion

- Do not certify current Shadbala totals as fully correct.
- Do not change the already source-aligned Sthana, Dig, Kala, Naisargika, Drig, or Graha Yuddha arithmetic without a specific source-level discrepancy.
- Keep the five-planet Cheshta and any dependent total explicitly provisional until its inputs and common frame are demonstrably correct.
- Integrate DE441 into production only after a coherent Mean / True / Śīghroccheya model and the offline/online data strategy are resolved.
- Do not merge this audit branch or deploy production as part of this audit.

## Primary source locations

- R. Santhanam BPHS Vol. I, Ch.27: printed pages 264–288 (Uchcha, Saptavargaja, Ojayugma, Kendradi, Drekkana, Dig, Kala, Naisargika, Ayana, Sun/Moon Cheshta, Drig, Yuddha, five-planet Cheshta, required Virupas).
- R. Santhanam BPHS Vol. II, Ch.79 v.9: planetary-war eligibility and winner.
- Repository source: `public/horoscope/offline/true-bphs-swiss-engine.browser.mjs`
- Repository source: `public/horoscope/offline/true-bphs-components.browser.mjs`
- Repository source: `public/horoscope/offline/swiss-mean-orbit-cheshta.browser.mjs`
- Repository source: `public/horoscope/offline/bphs-cheshta-input-audit.browser.mjs`
- Repository source: `public/horoscope/offline/bphs-sputa-drishti.browser.mjs`
- Repository source: `public/horoscope/offline/bphs-shadbala-rectification.browser.mjs`
- Repository source: `public/horoscope/offline/bphs-graha-yuddha.browser.mjs`
- Repository source: `public/horoscope/de441-bphs/de441-horizons-provider.browser.mjs`
- Repository source: `public/horoscope/de441-bphs/de441-unified-bphs-cheshta.mjs`
- Repository source: `public/horoscope/offline/server-wrapper.browser.mjs`
