# DE441 Unified BPHS Cheshta — Preview only

This research engine is isolated from production. Current branch: `preview/de441-unified-bphs-cheshta`.

## Five implementation steps

1. **DE441 geometric state provider:** `de441-horizons-provider.browser.mjs` requests simultaneous barycentric state vectors for Sun, Earth, Moon, Mercury, Venus, Mars-system barycentre, Jupiter-system barycentre and Saturn-system barycentre from JPL Horizons. Each response must explicitly identify `source: DE441`, geometric cartesian states, ICRF, AU-D, and `VEC_CORR=NONE`.
2. **Frame/time conversion:** ICRF vectors are transformed to IAU-1976 mean ecliptic-of-date axes. The velocity transform includes the finite-difference derivative of the moving frame. The preview uses the existing Swiss WASM adapter only for UTC→TDB conversion and same-epoch Lahiri ayanamsa; no planetary position is taken from Swiss.
3. **BPHS input construction:** Sun and Moon use the special Cheshta rules in BPHS I Ch.27 v.18: Sun reuses Ayana Bala, Moon reuses Paksha Bala. Their geometric geocentric longitudes are calculated from DE441 Sun/Moon minus Earth vectors; Sun declination is derived from the DE441 geometric vector. The five non-luminaries use geometric True longitude from planet barycentric position minus Earth barycentric position. Planet mean longitude is derived from the DE441 heliocentric osculating elements. Mean Sun is derived from Earth's heliocentric osculating mean longitude + 180 degrees. Inner/outer Sheeghrocca role mapping follows the repository's existing research convention.
4. **Seven-planet browser comparison:** `public/horoscope/de441-cheshta-preview.html` requests eight DE441 state vectors (Sun, Earth, Moon and five planet-system centres), calculates Cheshta for all seven grahas using their respective BPHS rules, and compares each result with the user's supplied reference values. Sun/Moon do not receive invented Mean/Śīghrocca values.
5. **Review/safety:** all outputs remain experimental. No production imports, routes, cache changes, merge, production deployment, or regression tests. PR #619 is opened solely for the Cloudflare Pages Preview review.

## Fixed requirements
- Ephemeris: JPL DE441 only for planetary state vectors.
- Requested target years: 600–2999. **Current preview frame validation is only 1799–2202** because IAU-1976 precession is not suitable outside its published ~200-year range around J2000. The provider blocks other years until the JPL long-term Owen precession/obliquity model is implemented. DE441 itself covers the much longer span.
- Frame: Lahiri Nirayana, using same-epoch Lahiri ayanamsa.
- True longitude: geometric geocentric DE441 position; no light-time or aberration.
- Mean longitude: DE441-derived heliocentric osculating mean longitude / mean Sun.
- Cheshta arithmetic: smaller angular separation from midpoint of Mean and True to Sheeghrocca, divided by 3 Virupas.

## Scientific qualifications
- BPHS specifies the Cheshta inputs/arithmetic, but does not uniquely prescribe this modern DE441 numerical construction. DE441 osculating mean elements are a modern numerical interpretation, not a direct reproduction of a classical Saura/Bija mean-motion table.
- The inner/outer role mapping (Mercury/Venus versus Mars/Jupiter/Saturn) is retained from the repository's existing BPHS research adapter and needs final textual-source review before production use.
- The reference transformation is IAU-1976 mean precession/obliquity. It does not apply nutation or apparent-place corrections. JPL documents the IAU-1976 Lieske model as valid for approximately 1799–2202 and uses the long-term Owen model outside that range; this preview deliberately blocks out-of-range epochs rather than silently extrapolating IAU-1976.
- The preview's Swiss WASM dependency is restricted to time-scale conversion and Lahiri ayanamsa calibration. It must never be used to replace DE441 planet states.
- JPL Horizons is online-only. No complete DE441 SPK kernel is bundled in this repository, so this preview is not offline-capable.
- Full local offline coverage would require a separate DE441 kernel distribution/storage design; DE441's two full SPK parts are very large.

## Verified birth-time diagnostic snapshot (experimental)\n\nFor the stored birth instant 1992-07-31 22:05:52 IST (UTC+05:30), the JPL Horizons requests returned eight simultaneous states explicitly marked `source: DE441`, geometric, ICRF, AU-D, and `VEC_CORR=NONE`. Swiss WASM was used only for UTC→TDB and same-epoch Lahiri calibration (23°45′12.4496″). Under the current experimental osculating-mean / inner-outer role mapping, the the previous five-planet candidate values were: Mercury 56.0979, Venus 8.2222, Mars 30.0853, Jupiter 12.5086, Saturn 57.3908. The current preview additionally calculates Sun Ayana-based and Moon Paksha-based Cheshta directly from DE441; those two values must be freshly retrieved in the browser and are not prefilled as verified results. These are diagnostic candidate outputs, not BPHS-certified or production values.\n\n## Browser preview
Cloudflare Pages serves the `public/` directory as its asset root. The browser page imports its DE441 modules from `public/horoscope/de441-bphs/`, so all required modules remain inside the published asset root. Open `/horoscope/de441-cheshta-preview.html` on the PR's Cloudflare Pages Preview deployment. Directly opening the file with `file://` may block ES module imports or network calls. The page requires internet access to JPL Horizons and the existing local Swiss WASM assets for time-scale/Lahiri calculations.

## Safety boundary
- No production Shadbala engine or Horoscope/Calendar module changed.
- No production import or route integration.
- No cache-version changes.
- No regression tests run, as requested.
- PR #619 is open and unmerged for Preview review only.
- No production deployment.
