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
- Requested target years: 600–2999. The provider accepts this interval and selects the mean reference frame by civil year: IAU-1976 Lieske precession/obliquity for 1799–2202 inclusive, and Owen 1990 long-term precession/obliquity outside that interval. The IAU-1976 polynomial is not extrapolated beyond its short-term interval. DE441 itself covers the much longer span.
- Owen frame: implemented as an independent browser module using the Owen 1990 Chebyshev coefficient series and invariable-plane precession matrix. The selected same-epoch mean obliquity is passed into the Sun-declination / Ayana-Cheshta calculation; it is not recomputed with IAU-1976 when Owen is selected.
- Frame: Lahiri Nirayana, using same-epoch Lahiri ayanamsa.
- True longitude: geometric geocentric DE441 position; no light-time or aberration.
- Mean longitude: DE441-derived heliocentric osculating mean longitude / mean Sun.
- Cheshta arithmetic: smaller angular separation from midpoint of Mean and True to Sheeghrocca, divided by 3 Virupas.

## Scientific qualifications
- BPHS specifies the Cheshta inputs/arithmetic, but does not uniquely prescribe this modern DE441 numerical construction. DE441 osculating mean elements are a modern numerical interpretation, not a direct reproduction of a classical Saura/Bija mean-motion table.
- The inner/outer role mapping (Mercury/Venus versus Mars/Jupiter/Saturn) is retained from the repository's existing BPHS research adapter and needs final textual-source review before production use.
- The reference transformation is mean ecliptic-of-date: IAU-1976 for 1799–2202 inclusive and Owen 1990 outside that interval. It does not apply nutation or apparent-place corrections. The Owen module supports the 600–2999 Shadbala target interval; this does not imply that the online Horizons provider is offline-capable.
- Frame-bias qualification: the preview currently treats Horizons ICRF axes as J2000-aligned and does not apply a separate ICRF-to-J2000 frame-bias matrix. Provider output explicitly records `frameBiasApplied:false` and `nutationApplied:false`. This must be included in the final independent numerical comparison before any production certification.
- The preview's Swiss WASM dependency is restricted to time-scale conversion and Lahiri ayanamsa calibration. It must never be used to replace DE441 planet states.
- JPL Horizons is online-only. No complete DE441 SPK kernel is bundled in this repository, so this preview is not offline-capable.
- Full local offline coverage would require a separate DE441 kernel distribution/storage design; DE441's two full SPK parts are very large.

## Verified birth-time diagnostic snapshot (experimental)\n\nFor the stored birth instant 1992-07-31 22:05:52 IST (UTC+05:30), the JPL Horizons requests returned eight simultaneous states explicitly marked `source: DE441`, geometric, ICRF, AU-D, and `VEC_CORR=NONE`. Swiss WASM was used only for UTC→TDB and same-epoch Lahiri calibration (23°45′12.4496″). Under the current experimental osculating-mean / inner-outer role mapping, the the previous five-planet candidate values were: Mercury 56.0979, Venus 8.2222, Mars 30.0853, Jupiter 12.5086, Saturn 57.3908. The current preview additionally calculates Sun Ayana-based and Moon Paksha-based Cheshta directly from DE441; those two values must be freshly retrieved in the browser and are not prefilled as verified results. These are diagnostic candidate outputs, not BPHS-certified or production values.\n\n## Browser preview
Cloudflare Pages serves the `public/` directory as its asset root. The browser page imports its DE441 modules from `public/horoscope/de441-bphs/`, so all required modules remain inside the published asset root. Open `/horoscope/de441-cheshta-preview.html` on the PR's Cloudflare Pages Preview deployment. Directly opening the file with `file://` may block ES module imports or network calls. The page requires internet access to JPL Horizons and the existing local Swiss WASM assets for time-scale/Lahiri calculations.

## Safety boundary
- No production Shadbala engine or Horoscope/Calendar module changed. The Owen frame change remains confined to the DE441 preview provider and preview arithmetic.
- Current production wiring audit: `server-wrapper.browser.mjs` calls `createTrueBphsShadbalaSwissEngine()` from `true-bphs-swiss-engine.browser.mjs`. The production-loaded ephemeris files (`public/horoscope/offline/ephe/sepl_*.se1` and `public/horoscope/offline/ephe/semo_*.se1`) have Git blob hashes identical to the corresponding files in the current official `aloistr/swisseph` repository. That upstream repository states its .se1 planetary data files were rebuilt with JPL DE441 on 14 April 2026. Therefore the installed planetary data are DE441-derived, but production currently obtains positions through Swiss Ephemeris SWIEPH—not the direct geometric Horizons vector adapter used by this preview.
- Production five-planet Mean Longitude / Śīghroccheya still uses Swiss `swe_get_orbital_elements` osculating elements and a documented modern inner/outer role convention. This is not a BPHS-classical mean-motion table and is not certified as a BPHS numerical reconstruction. The production frame conversion is also not yet switched to this preview's explicit IAU-1976/Owen 1990 selector.
- The DE441 Horizons adapter remains online-only. The Owen work in this branch does not create an offline raw-DE441 kernel or replace the production runtime. Production integration must wait until the desired frame and BPHS Mean/Śīghroccheya input definitions are verified and an offline-capable data path is available.
- No production import or route integration.
- Cache release markers are synchronized across SMV ASTRO, SMV HOROSCOPE and SMV CALENDAR (`smv-de441-owen-600-2999-20261125-v16-dev` / `...-v16-prod`). No origin-wide storage clearing or user-data deletion is part of this change.
- No regression tests run, as requested. Owen frame numerical comparison and IAU/Owen boundary continuity remain pending.
- This branch is a preview-only source change; it does not merge or deploy production.
- No production deployment.
