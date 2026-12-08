# SMV ASTRO Prediction Engine V2

V2 is an isolated, deterministic, read-only shadow engine. It is not imported by V1, Horoscope boot, customer output, or admin publication. `productionActivated` is always false.

## Entry point

```js
import { buildPredictionV2, buildPredictionV2FromV1Evidence, comparePredictionV1V2 } from './public/horoscope/prediction-v2/index.mjs';
const v1 = require('./prediction-synthesis').synthesize('horoscope', evidence);
const v2 = buildPredictionV2FromV1Evidence(evidence);
const comparison = comparePredictionV1V2(v1, v2, evidence);
```

The V1 evidence contract contains already-calculated `positions`, `houses`, `domains`, `dashas`, `transits`, optional `vargas`, and context/date fields. The adapter keeps the V1 domain states as a separate comparison baseline; it does not feed the existing V1 state back into V2 scoring. It also preserves V1 domain date windows separately from exact Dasha and transit periods.

The caller supplies already-calculated chart evidence. V2 does not calculate charts, vargas, Dasha periods, or transits and does not call Firebase or an external model.

## Coverage and evidence

19 domains are defined in `domains.mjs`. Domain house/karaka links indicate relevance, not good or bad outcomes. D1 and only supplied vargas are consumed. V1 planet placements are also added to their respective house occupancy lists when the V1 payload does not repeat the occupants. V1 house support/pressure aspects become explicit directional evidence. MD/AD overlap lords are retained as a linked period rather than converted into invented individual date boundaries.

Dignity and strength remain metadata unless a reviewed rule explicitly classifies them. Support and pressure are stored separately; contradictions remain mixed.

## Timing and confidence

Only validated source-supplied MD/AD/PD and transit dates are used. V1's pre-evaluated domain-specific timing windows are exposed as a distinct `V1 domain timing` channel; they are not presented as raw Dasha period boundaries. Missing windows are not extrapolated. Strong/Moderate/Insufficient describe evidence coverage only; they are not event probabilities or empirically measured accuracy.

## V1 bridge and comparison

`buildPredictionV2FromV1Evidence` adapts V1's calculated evidence payload, not generated V1 prose. The comparison helper maps the four known V1 domain aliases (`turning`, `debt`, `travel`, `spiritual`) to V2 canonical IDs. It compares V1's explicit domain state to V2's evidence direction when available, measures report narrative coverage, and keeps unmatched titles unmapped. It does not guess direction from prose.

## Tests

Run `node --test tests/prediction-v2-*.test.mjs`. The integration test loads the actual root `prediction-synthesis.js` v262 CommonJS module, passes a fixture in its V1 evidence shape, generates both V1 and V2 reports, and checks all 19 domain mappings plus the V1 timing adapter. The fixture is synthetic and verifies software integration, not real-chart predictive accuracy.

A reviewed chart corpus, verified outcomes, and astrologer review are still required for accuracy evaluation. The branch-scoped GitHub Actions workflow runs the same V2 tests on pushes to this feature branch.

Production activation requires separate review and explicit approval. This branch does not change V1 production files.
