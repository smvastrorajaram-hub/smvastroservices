# DE441 Unified BPHS Cheshta — Preview only

This research engine is isolated from production.

## Fixed requirements
- Ephemeris: JPL DE441 only
- Frame: Lahiri Nirayana
- True longitude: geometric geocentric DE441 position
- Mean longitude: independently derived from heliocentric osculating elements
- Sheeghrocca: independently derived candidate apsidal reference
- Cheshta arithmetic: folded angular kendra divided by 3

## Current experimental definitions
1. The DE441 adapter supplies simultaneous barycentric position and velocity vectors for Sun, Earth, Mercury, Venus, Mars, Jupiter and Saturn.
2. All vectors must first be expressed in the same mean ecliptic-of-date axes, in AU and AU/day. The adapter must use geometric states, with no light-time or aberration corrections.
3. Heliocentric osculating elements are derived from each body's planet-minus-Sun state using the DE441-compatible solar GM.
4. Mean place is constructed from a circular orbit with the osculating semimajor axis and orientation, at mean anomaly M. Earth mean place is subtracted to obtain a geocentric mean direction.
5. Candidate Sheeghrocca is constructed as the geocentric direction to the planet's heliocentric osculating aphelion point, subtracting Earth's mean place.
6. True, mean and candidate Sheeghrocca longitudes are each reduced by the same-epoch Lahiri ayanamsa.
7. Cheshta kendra is the smaller angular separation between Sheeghrocca and the circular midpoint of mean and true longitude. Virupas = kendra / 3.

## Important scientific qualification
BPHS specifies the required inputs and Cheshta arithmetic, but does not prescribe this modern DE441 numerical construction. In particular, the candidate Sheeghrocca definition must be reviewed against the intended BPHS/Raman interpretation before this engine can be considered production-ready. The preview labels outputs experimental; it must not silently replace the active production engine.

## Data limitation
The repository currently has DE441 annual reference fixtures and an online Horizons research adapter, but no complete locally bundled DE441 SPK kernel. This module therefore defines the computation contract and requires a separately implemented DE441 state-vector provider. A real birth-chart result must not be fabricated from annual fixtures or substituted Swiss/Saura data.

## Safety boundary
- No production import or route integration.
- No cache-version changes.
- No regression tests run by request.
- No merge or production deployment.
