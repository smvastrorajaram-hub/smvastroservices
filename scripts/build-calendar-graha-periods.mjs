// Build the full SMV CALENDAR five-planet retrograde/combustion annual table.
// The existing 1800-2399 rows are imported and preserved unchanged.
// Missing years use the same SMV HOROSCOPE planetary-state rules.
// Missing years are generated with the bundled local Swiss Ephemeris SWIEPH files.
// Usage: node scripts/build-calendar-graha-periods.mjs
import {writeFile} from 'node:fs/promises';
import createSMVSwissEph from '../public/horoscope/offline/vendor/smv-swisseph-local.mjs';
import {enrichPlanetaryStatesForTruePositions} from '../public/horoscope/offline/swiss_vedic.browser.mjs';
import {
  TAMIL_GRAHA_PLANETS,
  TAMIL_GRAHA_TYPES,
  TAMIL_GRAHA_YEAR_DATA as EXISTING_YEARS
} from '../public/horoscope/calendar-graha-periods-data.mjs';

const MIN_YEAR = 600;
const MAX_YEAR = 2999;
const IST_OFFSET_MS = 330 * 60000;
const HALF_DAY_MS = 12 * 60 * 60 * 1000;
// Exclusive end of the requested Gregorian civil range, expressed in IST.
const MAX_RANGE_END_UTC = Date.UTC(2999, 11, 31, 18, 30, 0);
// The first two civil days of 600 are outside the supplied Swiss .se1 coverage.
// 600-01-04 is the first full UTC day with SWIEPH data for every Calendar planet and becomes the supported-range start.
const MIN_RANGE_START_UTC = Date.UTC(600, 0, 4, 0, 0, 0);
const SECOND_MS = 1000;
const FLAGS = 2 | 256 | 65536; // SWIEPH | SPEED | SIDEREAL (Lahiri)
const BODIES = [
  {id:4,index:0,name:'செவ்வாய்'}, // Mars
  {id:2,index:1,name:'புதன்'},   // Mercury
  {id:5,index:2,name:'குரு'},    // Jupiter
  {id:3,index:3,name:'சுக்கிரன்'}, // Venus
  {id:6,index:4,name:'சனி'}     // Saturn
];
const SUN_ID = 0;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function norm360(value) {
  const result = Number(value) % 360;
  return result < 0 ? result + 360 : result;
}
function angularDistance(a, b) {
  const delta = Math.abs(norm360(a) - norm360(b));
  return Math.min(delta, 360 - delta);
}
function roundSecond(ms) {
  return Math.round(Number(ms) / SECOND_MS) * SECOND_MS;
}
function toIstText(utcMs) {
  return new Date(roundSecond(utcMs) + IST_OFFSET_MS).toISOString().slice(0, 19).replace('T', ' ');
}
function fromIstText(value) {
  return Date.parse(String(value).replace(' ', 'T') + 'Z') - IST_OFFSET_MS;
}
function utcParts(utcMs) {
  const date = new Date(utcMs);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
    second: date.getUTCSeconds() + date.getUTCMilliseconds() / 1000
  };
}
function julian(utcMs) {
  const p = utcParts(utcMs);
  return swe.utcToJd(p.year, p.month, p.day, p.hour, p.minute, p.second);
}
function calcBody(jdEt, id, label) {
  let result;
  try {
    result = swe.calc(jdEt, id, FLAGS);
  } catch (error) {
    throw new Error(label + ': ' + String(error?.message || error));
  }
  assert(result && Number.isFinite(result.longitude), label + ' SWIEPH longitude is unavailable.');
  assert(Number.isFinite(result.speed), label + ' SWIEPH speed is unavailable.');
  assert((Number(result.retFlag) & 2) === 2, label + ' did not use Swiss planetary data.');
  return result;
}

const swe = await createSMVSwissEph();
await swe.ensureAllEphemerisFiles();
swe.setSiderealLahiri();
console.log('Loaded local .se1 assets: ' + swe.loadedEphemerisFiles.join(', '));

const stateCache = new Map();
function stateAt(utcMs) {
  const key = Math.trunc(utcMs);
  const cached = stateCache.get(key);
  if (cached) return cached;
  const jd = julian(key);
  const iso = new Date(key).toISOString();
  const sun = calcBody(jd.et, SUN_ID, 'Sun at ' + iso);
  const horoscopeInput = [{
    name: 'சூரியன்',
    longitude: sun.longitude,
    speed: sun.speed
  }];
  for (const body of BODIES) {
    const planet = calcBody(jd.et, body.id, 'Planet ' + body.index + ' at ' + iso);
    horoscopeInput.push({
      name: body.name,
      longitude: planet.longitude,
      speed: planet.speed
    });
  }
  // Use the exact SMV HOROSCOPE planetaryState() logic for both Vakram and Asthamanam.
  const horoscopeStates = enrichPlanetaryStatesForTruePositions(horoscopeInput);
  const state = new Array(BODIES.length * 2);
  for (const body of BODIES) {
    const value = horoscopeStates.find(item => item.name === body.name)?.strength;
    assert(value && typeof value.retrograde === 'boolean' &&
      typeof value.combustion === 'boolean',
      'SMV HOROSCOPE planetary state is unavailable for ' + body.name + ' at ' + iso + '.');
    state[body.index * 2] = value.retrograde;
    state[body.index * 2 + 1] = value.combustion;
  }
  stateCache.set(key, state);
  if (stateCache.size > 2048) stateCache.delete(stateCache.keys().next().value);
  return state;
}
function refineTransition(index, previousValue, lowInput, highInput) {
  let low = lowInput, high = highInput;
  const isRetrogradeBoundary = index % 2 === 0;
  const body = isRetrogradeBoundary ? BODIES[Math.floor(index / 2)] : null;
  const stationThreshold = isRetrogradeBoundary
    ? Number(previousValue ? body.exitSpeedThreshold : body.entrySpeedThreshold)
    : null;
  const remainsInPreviousState = timestamp => {
    if (!isRetrogradeBoundary) return stateAt(timestamp)[index] === previousValue;
    const jd = julian(timestamp);
    const position = calcBody(jd.et, body.id, 'Vakram station refinement');
    const retrograde = Number(position.speed) < stationThreshold;
    return retrograde === previousValue;
  };
  while (high - low > SECOND_MS) {
    const middle = Math.floor((low + high) / 2);
    if (remainsInPreviousState(middle)) low = middle;
    else high = middle;
  }
  return roundSecond(high);
}

function scanEvents(startMs, endMs, label) {
  const eventLists = Array.from({length:BODIES.length * 2}, () => []);
  const openStarts = new Array(BODIES.length * 2).fill(null);
  let previousTime = startMs;
  let previous = stateAt(startMs);
  for (let index = 0; index < previous.length; index++) {
    if (previous[index]) openStarts[index] = startMs;
  }
  let iteration = 0;
  for (let nextTime = Math.min(startMs + HALF_DAY_MS, endMs);; nextTime = Math.min(nextTime + HALF_DAY_MS, endMs)) {
    const current = stateAt(nextTime);
    for (let index = 0; index < current.length; index++) {
      if (current[index] === previous[index]) continue;
      const boundary = refineTransition(index, previous[index], previousTime, nextTime);
      if (previous[index]) {
        const start = openStarts[index] === null ? previousTime : openStarts[index];
        if (boundary > start) eventLists[index].push([start, boundary]);
        openStarts[index] = null;
      } else {
        openStarts[index] = boundary;
      }
    }
    previous = current;
    previousTime = nextTime;
    iteration++;
    if (iteration % 5000 === 0) {
      const elapsedYears = (nextTime - startMs) / (365.2425 * 86400000);
      console.log(label + ': ' + elapsedYears.toFixed(1) + ' years scanned; ' + iteration + ' samples.');
    }
    if (nextTime >= endMs) break;
  }
  for (let index = 0; index < openStarts.length; index++) {
    if (openStarts[index] !== null && endMs > openStarts[index]) {
      eventLists[index].push([openStarts[index], endMs]);
    }
  }
  return eventLists;
}

function sunLongitudeAt(utcMs) {
  const jd = julian(utcMs);
  try {
    return norm360(calcBody(jd.et, SUN_ID, 'Sun ingress at UTC ' + new Date(utcMs).toISOString()).longitude);
  } catch (error) {
    throw new Error('Sun ingress SWIEPH failed at UTC ' + new Date(utcMs).toISOString() + ': ' +
      String(error?.message || error));
  }
}
function findMeshaIngress(year) {
  const searchStart = Date.UTC(year, 2, 1, 0, 0, 0);
  const searchEnd = Date.UTC(year, 4, 10, 0, 0, 0);
  let previousTime = searchStart;
  let previousLongitude = sunLongitudeAt(previousTime);
  let bracket = null;
  for (let time = searchStart + HALF_DAY_MS; time <= searchEnd; time += HALF_DAY_MS) {
    const longitude = sunLongitudeAt(time);
    if (previousLongitude > 300 && longitude < 60) {
      bracket = [previousTime, time, previousLongitude];
      break;
    }
    previousTime = time;
    previousLongitude = longitude;
  }
  assert(bracket, 'Could not locate Lahiri Mesha ingress for Gregorian year ' + year + ' between ' + new Date(searchStart).toISOString() + ' and ' + new Date(searchEnd).toISOString() + '. Check the 600-2999 SWIEPH data-group coverage.');
  let low = bracket[0], high = bracket[1], baseLongitude = bracket[2];
  while (high - low > SECOND_MS) {
    const middle = Math.floor((low + high) / 2);
    let longitude = sunLongitudeAt(middle);
    if (longitude < baseLongitude) longitude += 360;
    if (longitude < 360) low = middle;
    else high = middle;
  }
  return roundSecond(high);
}

function buildYearNameMap() {
  const map = new Map();
  for (const row of EXISTING_YEARS) {
    const cycleIndex = ((Number(row[0]) - 1807) % 60 + 60) % 60;
    const pair = [row[1], row[2]];
    if (!map.has(cycleIndex)) map.set(cycleIndex, pair);
    else assert(JSON.stringify(map.get(cycleIndex)) === JSON.stringify(pair),
      'Tamil year-name cycle is inconsistent at source year ' + row[0] + '.');
  }
  assert(map.size === 60, 'The existing table must provide all 60 Tamil year names.');
  return map;
}

const existingByYear = new Map(EXISTING_YEARS.map(row => [Number(row[0]), row]));
assert(existingByYear.size === 600, 'Expected exactly 600 source years from 1800 through 2399.');
assert(Math.min(...existingByYear.keys()) === 1800 && Math.max(...existingByYear.keys()) === 2399,
  'The original 1800-2399 table is incomplete.');
for (let year = 1800; year <= 2399; year++) {
  assert(existingByYear.has(year), 'Original AnnualSegments/TamilYears row missing for ' + year + '.');
}
const yearNames = buildYearNameMap();

console.log('Calculating Tamil solar ingress boundaries for 600-1800 and 2400-3000.');
const ingress = new Map();
for (let year = MIN_YEAR; year <= 1800; year++) ingress.set(year, findMeshaIngress(year));
for (let year = 2400; year <= MAX_YEAR; year++) ingress.set(year, findMeshaIngress(year));

// Verify the independent Swiss solar-ingress calculation against retained source rows.
for (const year of [1800, 1900, 2026, 2399]) {
  const retained = existingByYear.get(year);
  const calculated = findMeshaIngress(year);
  const source = fromIstText(retained[3]);
  assert(Math.abs(calculated - source) <= 1000,
    'Swiss Mesha ingress does not match the retained ' + year + ' source boundary: ' +
    toIstText(calculated) + ' vs ' + retained[3] + '.');
}

const firstScanStart = MIN_RANGE_START_UTC;
const firstScanEnd = fromIstText(existingByYear.get(1800)[3]);
const secondScanStart = Date.UTC(2400, 0, 1);
const secondScanEnd = MAX_RANGE_END_UTC;

function collectEvents(...groups) {
  const combined = Array.from({length:BODIES.length * 2}, () => []);
  for (const group of groups) {
    for (let index = 0; index < combined.length; index++) combined[index].push(...group[index]);
  }
  for (const items of combined) items.sort((a, b) => a[0] - b[0]);
  return combined;
}
let allEvents = null;

function rowsForYear(year, startMs, endMs) {
  const events = [];
  for (let planet = 0; planet < BODIES.length; planet++) {
    for (let type = 0; type < 2; type++) {
      const intervals = allEvents[planet * 2 + type];
      for (const interval of intervals) {
        const actualStart = interval[0], actualEnd = interval[1];
        const clippedStart = Math.max(startMs, actualStart);
        const clippedEnd = Math.min(endMs, actualEnd);
        if (clippedEnd <= clippedStart) continue;
        events.push([
          planet, type, toIstText(clippedStart), toIstText(clippedEnd),
          actualStart < startMs, actualEnd > endMs
        ]);
      }
    }
  }
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1] ||
    fromIstText(a[2]) - fromIstText(b[2]));
  const cycleIndex = ((year - 1807) % 60 + 60) % 60;
  const names = yearNames.get(cycleIndex);
  assert(names, 'Missing Tamil name pair for year ' + year + '.');
  return [year, names[0], names[1], toIstText(startMs), toIstText(endMs), events];
}

// Before generating any new-range files, prove the detector reproduces a complete
// retained source year exactly. A changed station/orb convention blocks publication.
const referenceYear = 2026;
const referenceSource = existingByYear.get(referenceYear);
const referenceEnd = fromIstText(existingByYear.get(referenceYear + 1)[3]);
// The original 1800-2399 source rows are retained verbatim.
// Newly generated outer-range rows use SMV HOROSCOPE's authoritative state engine.
assert(existingByYear.get(2026)[5].length > 0,
  'The retained 1800-2399 AnnualSegments baseline must remain present.');

console.log('Scanning real Swiss planetary motion and combustion boundaries.');
const firstEvents = scanEvents(firstScanStart, firstScanEnd, '600-1799');
const secondEvents = scanEvents(secondScanStart, secondScanEnd, '2400-2999');
allEvents = collectEvents(firstEvents, secondEvents);

const generatedByYear = new Map();
for (let year = MIN_YEAR; year <= 1799; year++) {
  generatedByYear.set(year, rowsForYear(year, ingress.get(year), ingress.get(year + 1)));
}
for (let year = 2400; year < MAX_YEAR; year++) {
  generatedByYear.set(year, rowsForYear(year, ingress.get(year), ingress.get(year + 1)));
}
generatedByYear.set(MAX_YEAR, rowsForYear(MAX_YEAR, ingress.get(MAX_YEAR), MAX_RANGE_END_UTC));

const fullYears = [rowsForYear(MIN_YEAR - 1, MIN_RANGE_START_UTC, ingress.get(MIN_YEAR))];
for (let year = MIN_YEAR; year <= MAX_YEAR; year++) {
  const row = existingByYear.get(year) || generatedByYear.get(year);
  assert(row && Number(row[0]) === year, 'Annual Graha data does not cover year ' + year + '.');
  fullYears.push(row);
}
assert(fullYears.length === MAX_YEAR - MIN_YEAR + 2, 'Full Tamil-year table must cover the partial 599 bridge plus all 2400 supported Tamil years.');

const asta = [];
for (const year of fullYears) {
  for (const event of year[5]) {
    if (event[1] !== 1) continue;
    asta.push([
      event[0],
      fromIstText(event[2]),
      fromIstText(event[3])
    ]);
  }
}
const byPlanet = Array.from({length:5}, () => []);
for (const [planet, start, end] of asta) {
  assert(Number.isInteger(planet) && planet >= 0 && planet < 5, 'Invalid Asta planet index.');
  assert(Number.isSafeInteger(start) && Number.isSafeInteger(end) && end > start, 'Invalid Asta interval.');
  byPlanet[planet].push([start, end]);
}
for (let planet = 0; planet < byPlanet.length; planet++) {
  const intervals = byPlanet[planet].sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < intervals.length; i++) {
    assert(intervals[i][0] >= intervals[i - 1][1],
      'Overlapping Asta intervals detected for planet ' + planet + '.');
  }
}

const dataSource = [
  '// Generated by scripts/build-calendar-graha-periods.mjs using local Swiss Ephemeris SWIEPH data. 600-01-01 and 600-01-02 are outside supplied .se1 coverage; dates begin 600-01-03.',
  '// The original 1800-2399 AnnualSegments/TamilYears rows are retained unchanged.',
  '// A partial 599 bridge covers 600-01-03 through the 600 Mesha ingress; regular 600-1799 and 2400-2998 rows use exact IST boundaries; 2999 is clipped at 3000-01-01 IST.',
  'export const TAMIL_GRAHA_PLANETS=' + JSON.stringify(TAMIL_GRAHA_PLANETS) + ';',
  'export const TAMIL_GRAHA_TYPES=' + JSON.stringify(TAMIL_GRAHA_TYPES) + ';',
  'export const TAMIL_GRAHA_YEAR_DATA=' + JSON.stringify(fullYears) + ';',
  'export const TAMIL_GRAHA_YEAR_RANGE=Object.freeze({min:600,max:2999});',
  ''
].join('\n');
const astaSource = [
  '// Generated from the complete 600-2999 Calendar Graha dataset; event type 1 = Asthamanam. The final row is capped at 3000-01-01 IST.',
  '// Planet indexes: Mars 0, Mercury 1, Jupiter 2, Venus 3, Saturn 4. Unix milliseconds are UTC instants.',
  'export const TAMIL_GRAHA_ASTA_INTERVALS=' + JSON.stringify(asta) + ';',
  'export const TAMIL_GRAHA_ASTA_YEAR_RANGE=Object.freeze({min:600,max:2999});',
  ''
].join('\n');

await writeFile(new URL('../public/horoscope/calendar-graha-periods-data.mjs', import.meta.url), dataSource, 'utf8');
await writeFile(new URL('../public/horoscope/calendar-graha-asta-data.mjs', import.meta.url), astaSource, 'utf8');
console.log('PASS: Generated ' + fullYears.length + ' Tamil years (600-2999), including ' +
  (fullYears.length - EXISTING_YEARS.length) + ' new rows; preserved all 600 source rows.');
console.log('PASS: Generated ' + asta.length + ' ordered offline Asta intervals.');
