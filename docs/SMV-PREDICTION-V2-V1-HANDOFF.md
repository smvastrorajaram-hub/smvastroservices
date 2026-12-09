# Prediction Engine V2 — PR #765 / #766 with V1 Section X Preview

**Source baseline:** V2 code as merged through PR #766 (`7ea2b788265f98f2c7ffaf52e1e37b85d2c847b3`)
**Catalogue:** 19 life domains / 38 event classes
**Status:** Cloudflare Preview only; this PR must remain unmerged until owner approval.

## Preview behaviour

- Section X runs the existing SMV ASTRO V1 Horoscope calculation first.
- The original V1 result remains available in a collapsed comparison panel.
- The V2 report uses the already-completed V1 chart, V1 divisional charts, existing Ashtakavarga/Jaimini results, Dasha data and the exact V1 15-year transit timeline.
- The V2 path does not call its independent birth-data calculator and does not recalculate the natal chart.
- The transit adapter requires the report date to match the V1 timeline, uses its actual initial planetary signs, validates ingress continuity and withholds invalid planetary windows.
- If V2 cannot complete or validated transit data is unavailable, the full V1 Section-X report is restored.
- Save/Print readiness recognises a completed V2 preview while retaining the existing V1 readiness path.

## Preserved release boundary

No Firebase, authentication, payment, quota, profile, booking or admin flow is changed. No other Horoscope section is routed through V2. Internal chart evidence, planet/house traces, scores, rule IDs and interpretation audit are not rendered as customer prose.

The V1 source files at the PR #766 merge baseline were byte-identical to the corresponding main-branch files before this preview integration. This PR changes only the Section-X presentation handoff, the V1 date-only transit bridge, preview styling, service-worker precaching and regression tests.

## Verification

The original PR #765 Actions run passed 34/34 test cases. The PR #766 merge-candidate Actions run passed 53/53 test cases. This PR reruns the restored 19/38 suite with additional V1 integration, transit-validation, rendering and fallback tests.

Passing software tests validates code behaviour only. The interpretation rules remain provisional and are not claims of calibrated predictive accuracy. This preview is not a production release. Merge and customer activation require separate explicit owner approval.
