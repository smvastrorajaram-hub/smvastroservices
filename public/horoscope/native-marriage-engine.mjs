// SMV HOROSCOPE - native Marriage Matching calculation API (Android JavaScript sandbox).
//
// This module reuses the same programmed engines as the website Marriage Matching page:
//   * Nakshatra / Tamil Porutham: native-marriage-porutham.mjs (tables copied from marriage-matching.js)
//   * Deep Marriage Matching Analysis + 15-year Dasa-Bhukti couple forecast: SMVDeep.matching
//   * Life results for the marriage-relevant areas of the 43 Deep Prediction areas: SMVDeep.engine.predict
// It returns plain JSON only. It has no screen, storage or network code and never changes a chart.
import './native-deep-prelude.mjs';
import './smv-deep-core.js';
import './smv-deep-common.js';
import './smv-deep-ingress.js';
import './smv-deep-bank.js';
import './smv-deep-domains.js';
import './smv-deep-engine.js';
import './smv-deep-hooks.js';
import './smv-deep-timing.js';
import './smv-deep-predict.js';
import './smv-deep-english.js';
// Generated at build time from smv-deep-matching-engine-01..12.txt (gzip + base64 parts).
import installMatchingEngine from 'smv-deep-matching-engine-source';
import {
  poruthamReport, manualMoonLongitude, isManualSelectionValid,
  STAR_NAMES_TA, STAR_NAMES_EN, SIGN_NAMES_TA, SIGN_NAMES_EN
} from './native-marriage-porutham.mjs';

// The marriage-relevant areas out of the 43 Deep Prediction areas, in reading order.
// Ids are the keys of SMVDeep.domains.byId. Each is read separately for the bride and the groom.
export const MARRIAGE_LIFE_AREAS = Object.freeze([
  'marriage', 'spouse', 'love', 'doshas', 'children', 'family', 'finance',
  'property', 'health', 'mind', 'personality', 'foreign', 'career', 'parents'
]);

const MOON = 'சந்திரன்';
const CHART_CACHE_LIMIT = 6;
const LIFE_CACHE_LIMIT = 40;
const chartCache = new Map();
const lifeCache = new Map();
let matchingInstalled = false;

function deep() {
  const ns = globalThis.SMVDeep;
  if (!ns || !ns.core || !ns.domains || !ns.engine || !ns.timing || !ns.hooks) {
    throw new Error('Deep Marriage engine modules are not loaded.');
  }
  return ns;
}

function ensureMatchingEngine() {
  if (matchingInstalled) return;
  const ns = deep();
  const range = ns.domains.byId && ns.domains.byId.marriage && ns.domains.byId.marriage.age;
  const minAge = Number.isFinite(Number(range && range[0])) ? Number(range[0]) : 18;
  const maxAge = Number.isFinite(Number(range && range[1])) ? Number(range[1]) : 50;
  const inMarriageAge = value => Number.isFinite(Number(value)) && Number(value) >= minAge && Number(value) <= maxAge;
  installMatchingEngine.call(globalThis, inMarriageAge);
  if (!ns.matching || typeof ns.matching.compose !== 'function') {
    throw new Error('Deep Marriage Matching API is not available.');
  }
  matchingInstalled = true;
}

const clone = value => JSON.parse(JSON.stringify(value));
const isLang = value => (String(value || 'ta').toLowerCase().startsWith('en') ? 'en' : 'ta');

function requireText(value, label) {
  const text = String(value == null ? '' : value).trim();
  if (!text) throw new RangeError(label + ' is required.');
  return text;
}

function normalizePerson(person, label) {
  if (!person || typeof person !== 'object') throw new TypeError(label + ' details are required.');
  const date = requireText(person.date, label + ' birth date');
  let time = requireText(person.time, label + ' birth time');
  if (/^\d{2}:\d{2}$/.test(time)) time += ':00';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new RangeError(label + ' birth date must be YYYY-MM-DD.');
  if (!/^\d{2}:\d{2}:\d{2}$/.test(time)) throw new RangeError(label + ' birth time must be HH:MM:SS.');
  const latitude = Number(person.latitude != null ? person.latitude : person.lat);
  const longitude = Number(person.longitude != null ? person.longitude : (person.lon != null ? person.lon : person.lng));
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90) throw new RangeError(label + ' latitude is invalid.');
  if (!Number.isFinite(longitude) || Math.abs(longitude) > 180) throw new RangeError(label + ' longitude is invalid.');
  const timezone = requireText(person.timezone || person.timeZone, label + ' timezone');
  return {
    name: String(person.name || '').trim(), date, time, latitude, longitude, timezone,
    place: String(person.place || '').trim()
  };
}

function personKey(p) {
  return [p.date, p.time, p.latitude, p.longitude, p.timezone].join('|');
}

/** Calculates (or re-uses) one partner's full natal chart exactly as the website matching page does. */
async function chartFor(person, calculate) {
  const key = personKey(person);
  const cached = chartCache.get(key);
  if (cached) {
    cached.birthName = person.name;
    cached.birthPlace = person.place;
    return cached;
  }
  const result = await calculate({
    name: person.name, date: person.date, time: person.time,
    lat: person.latitude, lon: person.longitude, latitude: person.latitude, longitude: person.longitude,
    timezone: person.timezone, language: 'ta', matchingOnly: true
  });
  const chart = clone(result.chart);
  const valid = v => v !== null && v !== undefined && String(v).trim() !== '' && Number.isFinite(Number(v));
  const moon = (chart.planets || []).find(p => p.name === MOON);
  if (!valid(chart.lagna && chart.lagna.longitude) || !moon || !valid(moon.longitude)) {
    throw new Error('Incomplete Swiss chart data: Lagna or Moon longitude is missing.');
  }
  chart.birthName = person.name;
  chart.birthDate = person.date;
  chart.birthTime = person.time;
  chart.birthPlace = person.place;
  chart.birthLat = person.latitude;
  chart.birthLon = person.longitude;
  chart.birthOffsetMinutes = result.utcContext && result.utcContext.utcOffsetMinutes != null
    ? result.utcContext.utcOffsetMinutes
    : (chart.birth ? chart.birth.utcOffsetMinutes : undefined);
  chart.birthTimezone = person.timezone;
  if (result.advanced && !chart.advanced) chart.advanced = clone(result.advanced);
  if (result.phase4 && !chart.dashas) chart.dashas = clone(result.phase4.dashas || result.phase4.vimshottari || result.phase4);
  chartCache.set(key, chart);
  while (chartCache.size > CHART_CACHE_LIMIT) chartCache.delete(chartCache.keys().next().value);
  return chart;
}

function moonLongitude(chart) {
  return Number((chart.planets || []).find(p => p.name === MOON).longitude);
}

function summarize(chart, language, role) {
  const en = language === 'en';
  const moon = moonLongitude(chart);
  const nakshatraIndex = Math.floor((((moon % 360) + 360) % 360) / (360 / 27));
  const rasiIndex = Math.floor((((moon % 360) + 360) % 360) / 30);
  const pada = Math.floor(((((moon % 360) + 360) % 360) - nakshatraIndex * (360 / 27)) / (360 / 108)) + 1;
  const lagnaLon = Number(chart.lagna.longitude);
  const lagnaIndex = Math.floor((((lagnaLon % 360) + 360) % 360) / 30);
  return {
    role,
    name: chart.birthName || '',
    date: chart.birthDate,
    time: chart.birthTime,
    place: chart.birthPlace || '',
    timezone: chart.birthTimezone || '',
    lagna: (en ? SIGN_NAMES_EN : SIGN_NAMES_TA)[lagnaIndex],
    moonRasi: (en ? SIGN_NAMES_EN : SIGN_NAMES_TA)[rasiIndex],
    nakshatra: (en ? STAR_NAMES_EN : STAR_NAMES_TA)[nakshatraIndex],
    pada,
    nakshatraIndex,
    rasiIndex
  };
}

/** The website wraps the Mars-dosha helper to add the Tamil ablative phrase; do the same here. */
function composeDeep(bride, groom, options) {
  const ns = deep();
  const hooks = ns.hooks;
  const base = hooks.mangal;
  if (typeof base !== 'function') throw new Error('Marriage matching Dosha helper is unavailable.');
  const ablative = {'லக்னம்': 'லக்னத்திலிருந்து', 'சந்திரன்': 'சந்திரனிலிருந்து', 'சுக்கிரன்': 'சுக்கிரனிலிருந்து'};
  hooks.mangal = function patchedMangal(model) {
    const result = base(model);
    return {...result, hits: ((result && result.hits) || []).map(hit => ({...hit, abl: hit.abl || ablative[hit.fr] || ''}))};
  };
  try {
    return ns.matching.compose(bride, groom, options);
  } finally {
    hooks.mangal = base;
  }
}

function plainReport(report) {
  return {
    id: report.id,
    language: report.language,
    title: report.title,
    verdict: report.verdict,
    pillars: (report.pillars || []).map(p => ({id: p.id, name: p.name, score: p.score})),
    sections: (report.sections || []).map(s => ({id: s.id, title: s.title, paragraphs: s.paragraphs.slice()})),
    years15: report.years15 || [],
    flags: report.flags || [],
    meta: report.meta || {}
  };
}

function poruthamFromCharts(brideChart, groomChart, language) {
  return poruthamReport({
    brideMoonLongitude: moonLongitude(brideChart), groomMoonLongitude: moonLongitude(groomChart), language
  });
}

/**
 * input: {
 *   mode: 'full' | 'star',
 *   language: 'ta' | 'en',
 *   bride / groom: {name, date, time, latitude, longitude, timezone, place}  // mode 'full'
 *                  {rasi, star}                                              // mode 'star' (0-based)
 *   refMs: reference instant (default now), startMs: optional 15-year forecast start (wedding date)
 * }
 */
export async function matchMarriage(input, helpers) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Marriage Matching input must be a JSON object.');
  }
  const language = isLang(input.language);
  if (input.mode === 'star') {
    for (const [role, value] of [['Bride', input.bride], ['Groom', input.groom]]) {
      if (!value || !isManualSelectionValid(value.rasi, value.star)) {
        throw new RangeError(role + ': the selected Rasi and Nakshatra cannot occur together.');
      }
    }
    return {
      ok: true, mode: 'star', language,
      porutham: poruthamReport({
        brideMoonLongitude: manualMoonLongitude(input.bride.rasi, input.bride.star),
        groomMoonLongitude: manualMoonLongitude(input.groom.rasi, input.groom.star),
        language
      })
    };
  }
  if (input.mode === 'basicBirth') {
    if (!helpers || typeof helpers.calculate !== 'function') throw new Error('Chart calculation helper is missing.');
    const bridePerson = normalizePerson(input.bride, 'Bride');
    const groomPerson = normalizePerson(input.groom, 'Groom');
    if (!bridePerson.name) bridePerson.name = language === 'en' ? 'Bride' : 'மணமகள்';
    if (!groomPerson.name) groomPerson.name = language === 'en' ? 'Groom' : 'மணமகன்';
    const brideChart = await chartFor(bridePerson, helpers.calculate);
    const groomChart = await chartFor(groomPerson, helpers.calculate);
    let deepSummary = null;
    if (input.includeDeepSummary === true) {
      ensureMatchingEngine();
      const refMs = Number.isFinite(Number(input.refMs)) ? Number(input.refMs) : Date.now();
      const report = composeDeep(brideChart, groomChart, {
        refMs, language,
        names: {B: bridePerson.name, G: groomPerson.name}
      });
      deepSummary = {
        verdict: report.verdict || null,
        pillars: (report.pillars || []).map(p => ({id: p.id, name: p.name, score: p.score})),
        sections: (report.sections || [])
          .filter(section => section.id === 'summary' || section.id === 'porutham')
          .map(section => ({
            id: section.id,
            title: section.title,
            paragraphs: (section.paragraphs || []).slice()
          }))
      };
    }
    return {
      ok: true, mode: 'basicBirth', language,
      bride: summarize(brideChart, language, 'bride'),
      groom: summarize(groomChart, language, 'groom'),
      porutham: poruthamFromCharts(brideChart, groomChart, language),
      ...(deepSummary ? {deepSummary} : {})
    };
  }
  if (!helpers || typeof helpers.calculate !== 'function') throw new Error('Chart calculation helper is missing.');
  const requestedRefMs = Number(input.refMs);
  const refMs = Number.isFinite(requestedRefMs) && requestedRefMs > 0 ? requestedRefMs : Date.now();
  const startMs = input.startMs == null ? undefined : Number(input.startMs);
  if (input.startMs != null && (!Number.isFinite(startMs) || startMs <= 0)) {
    throw new RangeError('The 15-year forecast start date is invalid.');
  }
  if (startMs != null && Math.floor(startMs / 86400000) < Math.floor(refMs / 86400000)) {
    throw new RangeError('The 15-year forecast start date cannot be earlier than the reference date.');
  }
  const bridePerson = normalizePerson(input.bride, 'Bride');
  const groomPerson = normalizePerson(input.groom, 'Groom');
  if (!bridePerson.name) bridePerson.name = language === 'en' ? 'Bride' : 'மணமகள்';
  if (!groomPerson.name) groomPerson.name = language === 'en' ? 'Groom' : 'மணமகன்';
  const brideChart = await chartFor(bridePerson, helpers.calculate);
  const groomChart = await chartFor(groomPerson, helpers.calculate);
  ensureMatchingEngine();
  const report = composeDeep(brideChart, groomChart, {
    refMs, startMs, language,
    names: {B: bridePerson.name, G: groomPerson.name}
  });
  return {
    ok: true, mode: 'full', language, refMs, startMs: startMs == null ? null : startMs,
    bride: summarize(brideChart, language, 'bride'),
    groom: summarize(groomChart, language, 'groom'),
    porutham: poruthamFromCharts(brideChart, groomChart, language),
    deep: plainReport(report),
    lifeAreaIds: MARRIAGE_LIFE_AREAS.slice()
  };
}

/**
 * Marriage-relevant life results for ONE partner (the bride or the groom), taken from the same
 * 43-area Deep Prediction engine used by the Horoscope Predictions section.
 * input: {side:'bride'|'groom', bride, groom, language, refMs, areas?: ['marriage', ...]}
 * `areas` limits the call to some of MARRIAGE_LIFE_AREAS so each JSON result stays small.
 */
export async function marriageLifeResults(input, helpers) {
  if (!input || typeof input !== 'object') throw new TypeError('Life results input must be a JSON object.');
  const side = input.side === 'groom' ? 'groom' : 'bride';
  const language = isLang(input.language);
  const person = normalizePerson(input[side], side === 'groom' ? 'Groom' : 'Bride');
  if (!person.name) person.name = side === 'groom' ? (language === 'en' ? 'Groom' : 'மணமகன்') : (language === 'en' ? 'Bride' : 'மணமகள்');
  const refMs = Number.isFinite(Number(input.refMs)) ? Number(input.refMs) : Date.now();
  const wanted = Array.isArray(input.areas) && input.areas.length
    ? MARRIAGE_LIFE_AREAS.filter(id => input.areas.indexOf(id) >= 0)
    : MARRIAGE_LIFE_AREAS.slice();
  const chart = await chartFor(person, helpers.calculate);
  const ns = deep();
  const day = Math.floor(refMs / 86400000);
  const areas = [];
  for (const id of wanted) {
    if (!ns.domains.byId[id]) continue;
    const cacheKey = [side, personKey(person), person.name, language, day, id].join('#');
    let area = lifeCache.get(cacheKey);
    if (!area) {
      const report = ns.engine.predict(chart, id, {
        refMs, name: person.name, language, gender: side === 'groom' ? 'M' : 'F'
      });
      area = {
        id, title: report.title, band: report.band, bandIdx: report.bandIdx, score: report.score,
        sections: report.sections.map(s => ({id: s.id, title: s.title, paragraphs: s.paragraphs.slice()}))
      };
      if (lifeCache.size >= LIFE_CACHE_LIMIT) lifeCache.delete(lifeCache.keys().next().value);
      lifeCache.set(cacheKey, area);
    }
    areas.push(area);
  }
  return {ok: true, side, language, name: person.name, refMs, areas};
}
