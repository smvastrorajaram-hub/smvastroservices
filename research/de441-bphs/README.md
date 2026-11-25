# DE441 Unified BPHS Cheshta — Preview only

This research engine is isolated from production. Current branch: `preview/de441-unified-bphs-cheshta`.

## Five implementation steps

1. **DE441 geometric state provider:** `de441-horizons-provider.browser.mjs` requests simultaneous barycentric state vectors for Sun, Earth, Mercury, Venus, Mars-system barycentre, Jupiter-system barycentre and Saturn-system barycentre from JPL Horizons. Each response must explicitly identify `source: DE441`, geometric cartesian states, ICRF, AU-D, and `VEC_CORR=NONE`.
2. **Frame/time conversion:** ICRF vectors are transformed to IAU-1976 mean ecliptic-of-date axes. The velocity transform includes the finite-difference derivative of the moving frame. The preview uses the existing Swiss WASM adapter only for UTC→TDB conversion and same-epoch Lahiri ayanamsa; no planetary position is taken from Swiss.
3. **BPHS input construction:** geometric True longitude is planet barycentric position minus Earth barycentric position. Planet mean longitude is derived from the DE441 heliocentric osculating elements. Mean Sun is derived from Earth's heliocentric osculating mean longitude + 180 degrees. Inner/outer Sheeghrocca role mapping follows the repository's existing research convention.
4. **Five-planet browser preview:** `public/horoscope/de441-cheshta-preview.html` preloads the user's stored birth date/time and requests the seven DE441 state vectors online, then displays Mean, True, Sheeghrocca, Kendra and Cheshta Virupa for Mercury, Venus, Mars, Jupiter and Saturn.
5. **Review/safety:** all outputs remain experimental. No production imports, routes, cache changes, PR, merge, deployment, or regression tests.

## Fixed requirements
- Ephemeris: JPL DE441 only for planetary state vectors.
- Supported target years: 600–2999, subject to Horizons availability and a valid UTC/TT/TDB time-scale conversion for the date.
- Frame: Lahiri Nirayana, using same-epoch Lahiri ayanamsa.
- True longitude: geometric geocentric DE441 position; no light-time or aberration.
- Mean longitude: DE441-derived heliocentric osculating mean longitude / mean Sun.
- Cheshta arithmetic: smaller angular separation from midpoint of Mean and True to Sheeghrocca, divided by 3 Virupas.

## Scientific qualifications
- BPHS specifies the Cheshta inputs/arithmetic, but does not uniquely prescribe this modern DE441 numerical construction. DE441 osculating mean elements are a modern numerical interpretation, not a direct reproduction of a classical Saura/Bija mean-motion table.
- The inner/outer role mapping (Mercury/Venus versus Mars/Jupiter/Saturn) is retained from the repository's existing BPHS research adapter and needs final textual-source review before production use.
- The reference transformation is IAU-1976 mean precession/obliquity. It does not apply nutation or apparent-place corrections.
- The preview's Swiss WASM dependency is restricted to time-scale conversion and Lahiri ayanamsa calibration. It must never be used to replace DE441 planet states.
- JPL Horizons is online-only. No complete DE441 SPK kernel is bundled in this repository, so this preview is not offline-capable.
- Full local offline coverage would require a separate DE441 kernel distribution/storage design; DE441's two full SPK parts are very large.

## Browser preview
Open `public/horoscope/de441-cheshta-preview.html` through the repository's development/static server. Directly opening the file with `file://` may block ES module imports or network calls. The page requires internet access to JPL Horizons and the existing local Swiss WASM assets for time-scale/Lahiri calculations.

## Safety boundary
- No production Shadbala engine or Horoscope/Calendar module changed.
- No production import or route integration.
- No cache-version changes.
- No regression tests run, as requested.
- No PR, merge or production deployment.
