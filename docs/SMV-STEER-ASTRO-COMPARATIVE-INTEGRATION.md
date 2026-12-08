# SMV HOROSCOPE — Steer Astro comparative integration

## Decision

This is a **comparison-first** integration for all SMV HOROSCOPE prediction domains. SMV remains the sole production calculation and prediction engine. Steer Astro is an independent reference, not a production dependency and not an authority that silently overwrites SMV output.

## Repository baseline

At the audited `main` revision, SMV already has:
- a deterministic prediction rule engine (`public/horoscope/prediction-rule-engine.js`);
- a bilingual deterministic narrative synthesis module (`public/horoscope/prediction-synthesis.js`);
- an online/offline prediction response layer (`public/horoscope/prediction-online.js`);
- published-rule regression coverage (`tests/prediction-rules-published-regression.mjs`).

The current prediction synthesis explicitly describes itself as non-AI and uses calculated evidence. This integration must preserve that contract unless a separately reviewed product decision changes it.

## Steer access boundary

The connected Steer Astro capability currently exposes the connected user's own profile birth chart with current Vimshottari periods and today's transits, plus Panchang for the user's location/date. It is **not** a documented public API for arbitrary SMV customer charts. Do not automate customer birth-data uploads, scrape the app, reuse the connected user's profile for another person, or add guessed API endpoints.

Steer's public product documentation describes Swiss Ephemeris-based Vedic calculations and Lahiri sidereal settings. That is useful context, not proof that its internal output schema, calculation settings, or API contract match SMV. Any reference snapshot must record provenance and be explicitly supplied by an authorized test operator.

## Comparison contract added in this PR

`public/horoscope/steer-comparison.mjs` accepts two caller-supplied canonical snapshots:
- `source.id`: exactly `smv` or `steer`;
- identical birth date, local time, coordinates and timezone;
- optional ayanamsa, ascendant, nine graha longitudes/signs/nakshatra/pada/house/retrograde state, and Dasha labels.

It reports field-level matches, mismatches, and unavailable fields. Longitude comparison uses circular angular distance with a default tolerance of one arcminute. The tolerance is a diagnostic setting, not an accuracy score or a claim that either system is correct. Birth-input mismatch blocks comparison entirely. Missing fields are never treated as matches.

The result always declares `comparisonOnly: true` and `predictionImpact: "none"`. It cannot publish rules, rewrite customer narratives, recalculate charts, or affect the live report.

## All prediction domains in scope

The later evidence-review phase must cover: general life/personality, career/job change, business, income/wealth, education/skills, marriage/partnership, relationships, children, health, property, foreign travel/settlement, spirituality, period timing, and remedies. Each domain must cite the actual SMV chart evidence and source-backed Jyotisha rule used. A Steer narrative disagreement is a review signal, not a reason to automatically change a rule.

## Protected systems

This PR must not edit or import:
- Swiss/DE441/SMV astronomical calculation engines;
- Firebase Authentication, Firestore, customer profiles, or authorization;
- SMV CALENDAR and its workers/data;
- Pancha Pakshi;
- Shadbala or Bhava Bala;
- production backend prediction routes or customer-facing report output.

No new runtime network request, secret, environment variable, or external service is introduced.

## Next gated steps

1. Run isolated unit tests for the canonical comparison contract.
2. Obtain an authorized, same-input Steer reference snapshot with provenance and settings recorded. Never use an unrelated customer's data.
3. Validate chart calculation parity separately from prediction interpretation parity.
4. Build domain-by-domain evidence matrices for all prediction domains; include disagreements, missing evidence, source citations, and human review status.
5. Only after review, propose a separate prediction-rule enhancement PR with its own regression fixtures. Do not let this comparison adapter publish or activate those rules.

## Acceptance criteria

- No production UI or report change in this PR.
- No changes to protected subsystems listed above.
- Different birth inputs yield `identity-mismatch` and zero comparisons.
- Missing evidence is `not-comparable`.
- All differences are surfaced, not reconciled automatically.
- Unit tests pass under the repository's supported Node.js runtime.
