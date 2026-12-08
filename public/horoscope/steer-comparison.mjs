/**
 * SMV HOROSCOPE — isolated Steer Astro comparison contract.
 *
 * This module is deliberately read-only and has no network, storage, Firebase,
 * ephemeris, Calendar, Pancha Pakshi, or Shadbala dependencies.
 * It compares two caller-supplied canonical snapshots; it never calculates
 * charts, requests a Steer profile, or changes customer-facing predictions.
 */
export const VERSION = "smv-steer-comparison-v1";
export const DEFAULT_LONGITUDE_TOLERANCE_DEGREES = 1 / 60;

const PLANETS = Object.freeze([
  "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"
]);
const SOURCES = new Set(["smv", "steer"]);
const DOMAINS = Object.freeze([
  "general", "personality", "career", "business", "finance", "education",
  "marriage", "relationships", "children", "health", "property",
  "foreign-travel", "spirituality", "timing", "remedies"
]);

const finite = value => value !== null && value !== undefined &&
  value !== "" && Number.isFinite(Number(value));
const normLongitude = value => {
  if (!finite(value)) return null;
  const n = Number(value) % 360;
  return (n + 360) % 360;
};
const angularDistance = (a, b) => {
  const delta = Math.abs(normLongitude(a) - normLongitude(b));
  return Math.min(delta, 360 - delta);
};
const cleanText = value => typeof value === "string" ? value.trim() : "";

function validateSnapshot(snapshot, expectedSource) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    throw new TypeError("A comparison snapshot object is required.");
  }
  if (snapshot.schemaVersion !== 1) throw new TypeError("Unsupported snapshot schemaVersion.");
  if (!SOURCES.has(snapshot.source?.id) || snapshot.source.id !== expectedSource) {
    throw new TypeError(`Snapshot source must be "${expectedSource}".`);
  }
  if (!snapshot.birth || typeof snapshot.birth !== "object") {
    throw new TypeError("Birth identity is required for a safe chart comparison.");
  }
  const date = cleanText(snapshot.birth.date);
  const time = cleanText(snapshot.birth.time);
  if (!date || !time) throw new TypeError("Birth date and time are required.");
  const lat = Number(snapshot.birth.latitude);
  const lon = Number(snapshot.birth.longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 ||
      !Number.isFinite(lon) || lon < -180 || lon > 180) {
    throw new TypeError("Valid birth latitude and longitude are required.");
  }
  return snapshot;
}

function identity(snapshot) {
  const b = snapshot.birth;
  return [
    cleanText(b.date), cleanText(b.time),
    Number(b.latitude).toFixed(5), Number(b.longitude).toFixed(5),
    cleanText(b.timezone)
  ].join("|");
}

function compareLongitude(path, a, b, tolerance) {
  if (!finite(a) || !finite(b)) return { path, status: "not-comparable", smv: a ?? null, steer: b ?? null };
  const difference = angularDistance(a, b);
  return {
    path, status: difference <= tolerance ? "match" : "mismatch",
    smv: normLongitude(a), steer: normLongitude(b),
    differenceDegrees: Number(difference.toFixed(8)),
    toleranceDegrees: tolerance
  };
}

function compareText(path, a, b) {
  if (!cleanText(a) || !cleanText(b)) return { path, status: "not-comparable", smv: a ?? null, steer: b ?? null };
  return { path, status: cleanText(a) === cleanText(b) ? "match" : "mismatch", smv: a, steer: b };
}

/**
 * Compare SMV and Steer snapshots that have already been mapped to the
 * documented canonical schema. No prediction conclusion is inferred here.
 */
export function compareSnapshots(smvInput, steerInput, options = {}) {
  const smv = validateSnapshot(smvInput, "smv");
  const steer = validateSnapshot(steerInput, "steer");
  const tolerance = options.longitudeToleranceDegrees === undefined
    ? DEFAULT_LONGITUDE_TOLERANCE_DEGREES
    : Number(options.longitudeToleranceDegrees);
  if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance > 5) {
    throw new RangeError("longitudeToleranceDegrees must be between 0 and 5.");
  }

  if (identity(smv) !== identity(steer)) {
    return {
      version: VERSION, status: "identity-mismatch",
      message: "Birth inputs differ; chart values must not be compared.",
      compared: [], summary: { match: 0, mismatch: 0, notComparable: 0 }
    };
  }

  const compared = [];
  const add = value => compared.push(value);
  add(compareText("ayanamsa.name", smv.ayanamsa?.name, steer.ayanamsa?.name));
  add(compareLongitude("ayanamsa.longitude", smv.ayanamsa?.longitude, steer.ayanamsa?.longitude, tolerance));
  add(compareLongitude("ascendant.longitude", smv.ascendant?.longitude, steer.ascendant?.longitude, tolerance));
  add(compareText("ascendant.sign", smv.ascendant?.sign, steer.ascendant?.sign));

  for (const planet of PLANETS) {
    const a = smv.planets?.[planet] || {};
    const b = steer.planets?.[planet] || {};
    const prefix = `planets.${planet}`;
    add(compareLongitude(`${prefix}.longitude`, a.longitude, b.longitude, tolerance));
    for (const field of ["sign", "nakshatra", "pada", "house", "retrograde"]) {
      const av = a[field];
      const bv = b[field];
      if (field === "retrograde" && typeof av === "boolean" && typeof bv === "boolean") {
        add({ path: `${prefix}.${field}`, status: av === bv ? "match" : "mismatch", smv: av, steer: bv });
      } else if (av !== undefined || bv !== undefined) {
        add(compareText(`${prefix}.${field}`, String(av ?? ""), String(bv ?? "")));
      }
    }
  }

  for (const key of ["mahadasha", "antardasha", "pratyantardasha"]) {
    add(compareText(`dasha.${key}`, smv.dasha?.[key], steer.dasha?.[key]));
  }

  const summary = compared.reduce((out, item) => {
    if (item.status === "match") out.match++;
    else if (item.status === "mismatch") out.mismatch++;
    else out.notComparable++;
    return out;
  }, { match: 0, mismatch: 0, notComparable: 0 });

  return {
    version: VERSION,
    status: summary.mismatch ? "differences-found" :
      summary.match ? "compared-no-differences-found" : "insufficient-data",
    comparisonOnly: true,
    predictionImpact: "none",
    tolerance: { longitudeDegrees: tolerance },
    domainsForLaterEvidenceReview: [...DOMAINS],
    compared,
    summary
  };
}

export const comparisonSchema = Object.freeze({
  schemaVersion: 1,
  required: ["source.id", "birth.date", "birth.time", "birth.latitude", "birth.longitude"],
  optional: ["birth.timezone", "ayanamsa", "ascendant", "planets", "dasha", "transits"],
  planets: PLANETS,
  domains: DOMAINS
});
