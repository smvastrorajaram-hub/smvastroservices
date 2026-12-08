# Prediction Engine V2 — Real Chart QA

This is a branch-only QA example based on the de-identified chart-table reconstruction already recorded in tests/prediction-v2-pdf-reconstructed-chart.test.mjs.

## What is included

- The reconstructed D1 planet positions and 12-house table.
- The D9 and D20 tables present in the reconstruction.
- The dated Dasha and Transit windows recorded in that reconstruction.
- Direct invocation of buildPredictionV2(); this test does not call the V1 adapter or use V1 narrative.

## What this run can establish

The CI artifact reports which event classes can access their required Varga, whether any event was emitted, whether duplicate customer text exists, and which dated Dasha/Transit windows V2 can parse around 2026-12-08.

## Why this is not yet a customer prediction

The reconstructed source provides only D1, D9 and D20, while the 38-event catalogue also requires D2, D3, D4, D6, D7, D10, D12, D24 and D30. The source tables do not contain validated supportive/challenging polarity on the relevant houses. V2 deliberately does not translate dignity, strength, retrogression or combustion into a directional prediction without reviewed rules.

Therefore this fixture is expected to emit zero event claims. It must not be filled with guessed polarity, synthetic divisional charts or customer-facing "no prediction" text.

The Dasha and Transit windows are passed through from the reconstruction; this test does not recalculate them or establish event-specific timing. Tamil/English semantic equivalence cannot be assessed until genuine bilingual claims exist and are reviewed.

**Status:** shadow-only QA; no production activation; not an astrology accuracy certificate.
