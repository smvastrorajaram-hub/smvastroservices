import assert from "node:assert/strict";
import test from "node:test";
import { compareSnapshots, DEFAULT_LONGITUDE_TOLERANCE_DEGREES } from "../public/horoscope/steer-comparison.mjs";

const make = (source, patch = {}) => ({
  schemaVersion: 1,
  source: { id: source },
  birth: { date: "1992-07-31", time: "22:05:25", latitude: 11.23, longitude: 78.88, timezone: "Asia/Kolkata" },
  ayanamsa: { name: "Lahiri", longitude: 23.7 },
  ascendant: { longitude: 210.2, sign: "Libra" },
  planets: {
    Sun: { longitude: 105.1, sign: "Cancer", nakshatra: "Pushya", pada: 2, house: 10, retrograde: false },
    Moon: { longitude: 45.2, sign: "Taurus", nakshatra: "Rohini", pada: 1, house: 5, retrograde: false }
  },
  dasha: { mahadasha: "Jupiter", antardasha: "Saturn", pratyantardasha: "Mercury" },
  ...patch
});

test("matching canonical snapshots compare without making a prediction verdict", () => {
  const result = compareSnapshots(make("smv"), make("steer"));
  assert.equal(result.status, "compared-no-differences-found");
  assert.equal(result.predictionImpact, "none");
  assert.equal(result.comparisonOnly, true);
  assert.ok(result.summary.match > 0);
});

test("longitude comparison uses circular distance across 0/360", () => {
  const smv = make("smv", { ascendant: { longitude: 359.999, sign: "Pisces" } });
  const steer = make("steer", { ascendant: { longitude: 0.001, sign: "Aries" } });
  const result = compareSnapshots(smv, steer);
  const asc = result.compared.find(x => x.path === "ascendant.longitude");
  assert.equal(asc.status, "match");
});

test("birth identity mismatch blocks all chart comparison", () => {
  const result = compareSnapshots(make("smv"), make("steer", {
    birth: { date: "1992-08-01", time: "22:05:25", latitude: 11.23, longitude: 78.88, timezone: "Asia/Kolkata" }
  }));
  assert.equal(result.status, "identity-mismatch");
  assert.equal(result.compared.length, 0);
});

test("missing fields remain not-comparable rather than becoming matches", () => {
  const result = compareSnapshots(make("smv"), make("steer", { planets: {} }));
  assert.ok(result.summary.notComparable > 0);
});

test("unknown source and malformed coordinates fail closed", () => {
  assert.throws(() => compareSnapshots(make("other"), make("steer")), /source/);
  assert.throws(() => compareSnapshots(make("smv"), make("steer", {
    birth: { date: "1992-07-31", time: "22:05:25", latitude: 120, longitude: 78.88 }
  })), /latitude/);
});

test("configurable tolerance is bounded", () => {
  assert.equal(DEFAULT_LONGITUDE_TOLERANCE_DEGREES, 1 / 60);
  assert.throws(() => compareSnapshots(make("smv"), make("steer"), { longitudeToleranceDegrees: 9 }), /between 0 and 5/);
});

test("planetary position disagreement is reported, never silently reconciled", () => {
  const result = compareSnapshots(make("smv"), make("steer", {
    planets: { Sun: { longitude: 105.5, sign: "Cancer" } }
  }));
  assert.equal(result.status, "differences-found");
  assert.equal(result.compared.find(x => x.path === "planets.Sun.longitude").status, "mismatch");
});
