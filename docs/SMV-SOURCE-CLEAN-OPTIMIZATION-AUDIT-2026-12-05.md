# SMV ASTRO · SMV HOROSCOPE · SMV CALENDAR
## Source-level clean optimization and performance audit

**Audit date:** 5 December 2026  
**Repository:** `smvastrorajaram-hub/smvastroservices`  
**Baseline:** `main` after Calendar PR #703 merge (`33de28d27fd208985bf1b4a6ab1cb8e234445208`).

## Scope and safety boundary

This pass reviews the remaining Calendar source graph and the SMV ASTRO and SMV HOROSCOPE first-load graphs. It does not change Firebase authentication or role checks, Firestore rules/data, Render/Cloudflare routing, wallet/payment flows, astrology calculation algorithms, offline Swiss Ephemeris files, saved reports, or shared browser storage.

No broad file deletion, CSS purge, or calculation-engine rewrite is justified by raw file size alone. Existing offline/PWA assets remain in their caches.

## Calendar — post-#703 remaining audit

PR #703 already delivered the high-confidence Calendar changes: on-demand annual Graha period data, Muhurtham-only worker imports, removal of duplicate Rasi preflight requests, lazy Muhurtham engine imports, and removal of two proven unreachable Calendar modules. The remaining stylesheet review found repeated selector families that differ by media-query/breakpoint scope; these are not exact duplicate rules and must not be collapsed mechanically.

The main Calendar worker now keeps core Swiss/timezone/Panchang dependencies static and imports the event-specific Muhurtham modules only for the `muhurta-day` request. The worker bootstrap itself is a small dynamic import boundary. This audit found no further Calendar file that could safely be deleted without a deeper consumer/build-artifact analysis. Existing offline data and WASM assets are retained.

## SMV ASTRO — findings

- The root shell is a large document (`public/index.html`, about 95 KB) and its primary application module is large (`public/smvastro.mjs`, about 466 KB raw). The module also owns Firebase auth, Firestore, role-specific dashboards and several routed workflows. Splitting it without a dependency/permission map risks changing auth timing, dashboard state, or payment/live-session routing.
- The first view already uses a dedicated lazy consultation/content loader. Below-the-fold product/topic images use native lazy loading and explicit dimensions; the main logo is correctly left eager.
- The root stylesheet is about 609 KB raw. An existing safe-duplicate regression checks exact identical leaf rules in the same cascade scope. The remaining repeated rules are not sufficient evidence for deleting responsive overrides or overlapping component rules.
- No SMV ASTRO authentication, navigation, API-routing, storage, or CSS-cascade rewrite was made in this pass. These require separate measured and behavior-scoped work rather than a blind cleanup.

## SMV HOROSCOPE — root causes corrected in this pass

### 1. Matching stylesheet was render-blocking before Matching was needed

`marriage-matching.js` already loaded only when the Matching section approached the viewport (or its deep link was opened), but `marriage-basic-report.css` was still linked in the document head. The stylesheet is 15,751 bytes raw and its selectors are scoped to the Matching report. The initial page therefore fetched a feature-only stylesheet before the user opened that feature.

**Correction:** remove the eager stylesheet link and load the stylesheet together with the existing on-demand Matching module. The stylesheet load is awaited before the matching renderer executes. The Service Worker cache entry is intentionally retained so offline Matching remains available.

### 2. Admin-only editors were fetched on every public Horoscope visit

`prediction-admin.mjs` (28,413 bytes) and `prediction-admin-workbench.mjs` (43,209 bytes) were module script tags on the public page, despite their functionality being gated behind the explicit Admin Tools action.

**Correction:** remove both module tags from the first-load graph. On the first Admin Tools click, the existing calculation-engine lazy gate completes first; the Admin editor is then imported before the personal workbench listener, and the original button action is replayed. Failed imports reset the pending state and allow retry. `prediction-rules-sync.mjs`, published rules, auth, offline engines, and Service Worker precache entries remain intact.

The above removes approximately 71.6 KB of Admin module source from the ordinary initial module request graph (raw source bytes; not a measured compressed transfer saving).

### 3. Production HTTP Smoke used the wrong custom-host asset path

The Pages Worker serves `horoscope.smvastroservices.in/` internally from `/horoscope/` and prepends `<base href="/horoscope/">` to the returned HTML. Therefore the actual custom-host module URL is `https://horoscope.smvastroservices.in/horoscope/prediction-admin-workbench.mjs`, not the root-level `/prediction-admin-workbench.mjs`.

**Correction:** both production smoke assertions now use the real `/horoscope/` asset path. The Worker routing and public application URL are unchanged.

## Verification added / retained

- Extend the Horoscope defer/lazy-load regression to assert that Admin modules are absent from the initial script graph and Matching CSS is not linked in the initial head, while the explicit on-demand loaders remain present.
- Add a targeted regression for the custom-host `/horoscope/` base-path contract and the Production Smoke URL.
- Keep existing calculation, report, offline-cache, Matching, and Calendar regression suites unchanged.

Browser performance/Lighthouse runs and astrology calculation suites are intentionally not re-run by this source-only pass. No live speed score or percentage improvement is claimed; final performance measurement should be taken after deployment on the same device/network and page state.
