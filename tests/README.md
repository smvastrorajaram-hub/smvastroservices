# SMV ASTRO regression test map

The active test set follows the calculation and UI paths currently used by SMV ASTRO, SMV HOROSCOPE and SMV CALENDAR. Alternative historical research engines are not treated as production regression dependencies.

## Active production regression gates

### Main website, identity and service platform

- `.github/workflows/main-website-content-regression.yml`: public homepage FAQ, sitemap HTML/XML, Privacy Policy and Terms content.
- `.github/workflows/css-safe-duplicate-cleanup-pass2.yml`: consolidated safe CSS duplicate regression for ASTRO, HOROSCOPE and CALENDAR stylesheets, including the preserved first-pass ASTRO selector/canonical-block guards.
- `.github/workflows/pages-dev-origin-independence.yml`: main-site and app routing, Pages.dev/.in separation, Firebase Auth/Verify domain preservation, navigation, all three app-scoped Service Workers and origin-storage safety.
- `.github/workflows/api-security-tests.yml`: API request policy, CORS, request-size/rate-limit behavior, HMAC checks and verification-email HTTP integration.
- `.github/workflows/firebase-email-action-handler.yml`: browser-side Firebase email verification/reset action routing and safety.
- `.github/workflows/astrologer-registration-rates-qa.yml`: Customer/Astrologer registration, approval, Dashboard and Admin profile/rate behavior.
- `.github/workflows/wallet-core-tests.yml`: Wallet domain, Razorpay runtime/checkout, Firestore routing, financial API routing, Live Session billing and related service tests.

### Horoscope, matching and calculation services

- `.github/workflows/horoscope-matching-dst-qa.yml`: Horoscope and Marriage Matching calculations, Dasa, report/save/print behavior, published prediction rules, location search, timezone/DST, Bhava/Varga, Ashtakavarga and current customer-visible result rules.
- `.github/workflows/true-bphs-de441-provider-regression.yml`: JPL DE441 BPHS provider, shared BPHS Shadbala assembly, Effective Lahiri frame selection, BPHS Ch.27 Cheshta input contract and Swiss .se1 offline/provider-failure fallback.
- `.github/workflows/horoscope-benefits-export-policy-qa.yml`: feature entitlement, paid login/unlock, no-export policy and integration checks for Saved Reports and Marriage Matching.
- `.github/workflows/horoscope-four-chart-planet-presentation.yml` and `.github/workflows/horoscope-result-layout-browser-smoke.yml`: current D1/D9/Bhava/transit chart presentation and responsive result layout.
- `.github/workflows/marriage-print-browser-smoke.yml`: native Marriage Matching and Horoscope print/PDF behavior.
- `.github/workflows/sripati-bhava-20000-qa.yml`: 20,000 synthetic India/world Sripati Bhava cases and the Perambalur production-renderer golden case.
- `.github/workflows/full-website-150-horoscope-150-matching-source-audit.yml`: Horoscope/Marriage Matching integration audit with 150 synthetic Horoscope profiles and 150 distinct Matching pairs. This is not a whole-site deployment test or a claim of predictive certification.
- `.github/workflows/cg-rajan-ayurdaya-research-qa.yml` and `.github/workflows/bv-raman-ashtakavarga-ayurdaya-qa.yml`: separate Ayurdaya/report feature and source checks; they do not select an alternative production Shadbala engine.

### Calendar, offline and performance

- `.github/workflows/calendar-rasi-palan-qa.yml`: Calendar date/time input, Panchang, Rasi Palan, multi-latitude Rasi Mana, Chandrashtama/Tara Bala, Tamil holiday/observance separation, Calendar Admin/source contracts, Graha periods and lazy-load browser smoke.
- `.github/workflows/storage-and-safe-sw-updates.yml`: shared storage safety, synchronized ASTRO/HOROSCOPE/CALENDAR cache releases, offline assets, India place shards and Service Worker update behavior.
- `.github/workflows/location-search-performance-qa.yml`: online/offline place search and the location-search performance target.
- `.github/workflows/horoscope-lazy-engine-load.yml` and `.github/workflows/horoscope-defer-script-regression.yml`: Horoscope calculation-engine lazy loading and non-blocking script loading.
- `.github/workflows/browser-performance-baseline.yml`: separately triggered Lighthouse mobile performance measurement; lab measurements are not calculation-correctness tests.

The workflows are intentionally scoped so a calculation or UI change runs its owning regression suite. Shared cache/storage checks run in the storage workflow instead of being repeated in unrelated registration and entitlement workflows. Specialized research suites remain separate from ordinary production feature coverage.

## Provider contract retained

The online calculation path uses JPL DE441 geometric state vectors. When the browser is offline or the DE441 provider is unavailable, the wrapper selects the local Swiss Ephemeris `.se1` fallback. Both paths use the same BPHS Shadbala assembly. The provider-specific checks are:

- `tests/de441-bphs-ch27-cheshta-source-contract.mjs`
- `tests/de441-owen-frame-regression.mjs`
- `tests/true-bphs-swiss-lahiri-mean-longitude-regression.mjs`
- `tests/swiss-mean-cheshta-frame-selection.mjs`

## Retired from the production regression gate

Standalone NAELOS DE440, B.V. Raman legacy Shadbala, Saura/Bīja/Burgess, Uttara Kalamrita six-Bala, and C.G. Rajan alternate-Shadbala workflows/tests were removed from the active regression set. Their checked-in certificates, historical audits, and source fixtures are not deleted by this cleanup; they remain archival evidence and are not production-engine selectors. Separate Ayurdaya/report regressions remain where they cover current report features. The orphaned `tests/v365-saura-mean-motion-official-panchang-regression.mjs` was removed from the core workflow because it asserted an isolated research model and was not an active production Panchang path. The NAELOS-specific test fetch shim was also removed from current tests because the NAELOS data directory and loader are no longer part of the active runtime.

## Running focused tests locally

Run a focused provider test from the repository root, for example:

```sh
node tests/de441-bphs-ch27-cheshta-source-contract.mjs
node tests/de441-owen-frame-regression.mjs
node tests/true-bphs-swiss-lahiri-mean-longitude-regression.mjs
node tests/swiss-mean-cheshta-frame-selection.mjs
```

Automated test output proves only the assertions executed by that test. It does not certify human prediction quality, arbitrary classical-source equivalence, live deployment availability, or external account/payment behavior.
