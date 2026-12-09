# Prediction Engine V2 — PR #765 / #766 with V1-only Preview checkpoint

**Source baseline:** V2 code as merged through PR #766 (`7ea2b788265f98f2c7ffaf52e1e37b85d2c847b3`)
**Catalogue:** 19 life domains / 38 event classes
**Status:** Cloudflare Preview only; this PR must remain unmerged until owner approval.

## Current Preview behaviour

- Section X currently displays only the complete existing SMV ASTRO V1 reading, including its computed 15-year Dasha/transit timeline.
- The V1/V2 comparison panel is not shown.
- The V2 engine and report renderer remain in the branch for the later review stage, but the Horoscope Section-X path does not invoke V2 or render V2 output at this checkpoint.
- Existing V1 chart calculation, V1 divisional charts, Ashtakavarga/Jaimini results and the V1 15-year Swiss transit calculation remain the source of the displayed V1 reading.
- Save/Print continues to wait for the completed V1 12-house report and 15-year timeline.

## Deferred V2 review items

After the owner has reviewed the V1-only result, a separate preview-only pass can address:
1. Avoiding repeated meaning between parent/domain summaries and event-specific predictions.
2. Showing only event-specific, validated date windows rather than repeated broad periods.
3. Omitting unsupported event classes instead of inserting generic filler.

These are not part of the current V1-only checkpoint.

## Preserved release boundary

No Firebase, authentication, payment, quota, profile, booking or admin flow is changed. No other Horoscope section is routed through V2. Internal chart evidence, planet/house traces, scores, rule IDs and interpretation audit are not rendered as customer prose.

The V1 source files at the PR #766 merge baseline were byte-identical to the corresponding main-branch files before this preview integration. This PR changes only the Section-X presentation handoff, the V1 date-only transit bridge, preview styling, service-worker precaching and regression tests. The current Section-X presentation is gated to V1-only output.

## Verification

The original PR #765 Actions run passed 34/34 test cases. The PR #766 merge-candidate Actions run passed 53/53 test cases. This PR reruns the restored 19/38 suite with V1 integration, transit-validation, rendering, fallback and V1-only presentation checks.

Passing software tests validates code behaviour only. The interpretation rules remain provisional and are not claims of calibrated predictive accuracy. This preview is not a production release. Merge and customer activation require separate explicit owner approval.
