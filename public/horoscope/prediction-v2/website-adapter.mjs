/**
 * Read-only bridge from the existing SMV ASTRO full Horoscope result into V2.
 *
 * The website calculation remains the source of truth:
 *   SMVOfflineEngine.full() -> { chart, advanced, phase4, ... }
 *
 * This adapter only reshapes already-computed values. Varga sign/longitude
 * handling reuses the exact exported helper from astro_advanced.browser.mjs.
 * It does not run an ephemeris, recompute Shadbala/Bhava Bala, rebuild
 * Ashtakavarga, or calculate a replacement Dasha/Tajaka chart.
 */
import { canonicalPlanet } from './input.mjs';
import { vargaSign } from '../offline/astro_advanced.browser.mjs';

const SIGNS_EN = Object.freeze([
  'Aries','Taurus','Gemini','Cancer','Leo','Virgo',
  'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'
]);
const SIGNS_TA = Object.freeze([
  'மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி',
  'துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'
]);
const SIGN_LORDS = Object.freeze([
  'Mars','Venus','Mercury','Moon','Sun','Mercury',
  'Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'
]);
const mod12 = value => ((value % 12) + 12) % 12;
const arr = value => Array.isArray(value) ? value : [];
const finite = value => value !== null && value !== undefined &&
  value !== '' && Number.isFinite(Number(value));
const num = value => finite(value) ? Number(value) : null;
const intHouse = value => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : null;
};
const text = value => typeof value === 'string' && value.trim() ? value.trim() : null;
const enPlanet = value => canonicalPlanet(value) || text(value);

function signIndex(value, longitude = null) {
  const raw = text(value);
  if (raw) {
    const lower = raw.toLocaleLowerCase();
    const english = SIGNS_EN.findIndex(item => item.toLocaleLowerCase() === lower);
    if (english >= 0) return english;
    const tamil = SIGNS_TA.indexOf(raw);
    if (tamil >= 0) return tamil;
  }
  if (finite(longitude)) return mod12(Math.floor((((Number(longitude) % 360) + 360) % 360) / 30));
  return null;
}

function signName(index) {
  return Number.isInteger(index) && index >= 0 && index < 12 ? SIGNS_EN[index] : null;
}

function placementHouse(planet) {
  return intHouse(planet?.bhava ?? planet?.house ?? planet?.houseNumber);
}

function mapD1Planets(chart) {
  return arr(chart?.planets).map(planet => {
    const name = enPlanet(planet?.name ?? planet?.planet ?? planet?.graha);
    if (!name) return null;
    const dignity = text(
      planet?.dignity ??
      planet?.strength?.dignity ??
      planet?.strength?.relationship
    );
    const strength6 = planet?.strength6;
    return {
      name,
      sign: signName(signIndex(planet?.rasi ?? planet?.sign, planet?.longitude)),
      house: placementHouse(planet),
      longitude: num(planet?.longitude),
      polarity: 'neutral',
      dignity,
      // Raw Virupa is retained as metadata only; it is not converted into a
      // V2 support/adverse vote or a calibrated probability.
      strength: num(strength6?.totalVirupa),
      retrograde: typeof planet?.retrograde === 'boolean' ? planet.retrograde : null,
      combust: typeof planet?.strength?.combustion === 'boolean'
        ? planet.strength.combustion
        : typeof planet?.combust === 'boolean' ? planet.combust : null
    };
  }).filter(Boolean);
}

function buildD1Houses(chart, planets) {
  const source = arr(chart?.bhavas).length ? chart.bhavas : arr(chart?.houses);
  const byPlanet = new Map(planets.map(planet => [planet.name, planet]));
  return arr(source).map((bhava, index) => {
    const number = intHouse(bhava?.house ?? bhava?.number ?? bhava?.houseNumber ?? index + 1);
    if (!number) return null;
    const si = finite(bhava?.rasiIndex) &&
      Number.isInteger(Number(bhava.rasiIndex)) &&
      Number(bhava.rasiIndex) >= 0 && Number(bhava.rasiIndex) < 12
      ? Number(bhava.rasiIndex)
      : signIndex(bhava?.rasi ?? bhava?.sign, bhava?.madhyaLongitude ?? bhava?.longitude);
    const lord = enPlanet(bhava?.lord ?? bhava?.lordPlanet) ||
      (si === null ? null : SIGN_LORDS[si]);
    const occupants = planets.filter(planet => planet.house === number).map(planet => planet.name);
    return {
      number,
      sign: signName(si),
      lord,
      lordHouse: lord ? byPlanet.get(lord)?.house ?? null : null,
      occupants,
      polarity: 'neutral',
      source: 'SMV ASTRO chart.bhavas'
    };
  }).filter(Boolean);
}

function mapWebsiteGrahaDrishti(chart, advanced) {
  const supplied = arr(chart?.aspects ?? chart?.drishti);
  if (supplied.length) return supplied.map(item => ({
    from: enPlanet(item?.from ?? item?.source ?? item?.planet),
    toPlanet: enPlanet(item?.toPlanet ?? item?.targetPlanet),
    targetHouse: intHouse(item?.targetHouse ?? item?.toHouse),
    type: text(item?.type ?? item?.aspect ?? item?.kind),
    polarity: 'neutral',
    orb: num(item?.orb),
    sourceRuleId: 'SMV-ASTRO-CHART-ASPECT'
  })).filter(item => item.from && (item.toPlanet || item.targetHouse));

  const lagnaSign = signIndex(chart?.lagna?.rasi ?? chart?.lagna?.sign, chart?.lagna?.longitude);
  const rows = arr(advanced?.v5?.phase1?.grahaDrishti?.items);
  const out = [];
  for (const row of rows) {
    const from = enPlanet(row?.planet);
    if (!from) continue;
    for (const aspect of arr(row?.aspects)) {
      const targetSign = signIndex(aspect?.rasi ?? aspect?.sign);
      if (targetSign === null || lagnaSign === null) continue;
      out.push({
        from,
        targetHouse: mod12(targetSign - lagnaSign) + 1,
        type: 'SMV-Parashari-Graha-Drishti',
        offsetFromPlanet: num(aspect?.house),
        polarity: 'neutral',
        sourceRuleId: 'SMV-ASTRO-ADVANCED-PHASE1-GRAHA-DRISHTI'
      });
    }
  }
  return out;
}

function mapWebsiteVargas(chart, advanced) {
  const natalAscendant = num(chart?.lagna?.longitude);
  if (natalAscendant === null) return {};
  const entries = Array.isArray(advanced?.vargas)
    ? advanced.vargas
    : Object.entries(advanced?.vargas || {}).map(([division, value]) => ({ division, ...(value || {}) }));
  const out = {};
  for (const item of entries) {
    const match = /^D-?(\d+)$/.exec(String(item?.division ?? item?.key ?? item?.name ?? ''));
    if (!match) continue;
    const division = Number(match[1]);
    if (!Number.isInteger(division) || division === 1 || !Array.isArray(item?.planets)) continue;

    // Reuse the website's own varga-sign function for the natal Lagna.
    const lagnaSignIndex = vargaSign(natalAscendant, division);
    const planets = item.planets.map(planet => {
      const name = enPlanet(planet?.planet ?? planet?.name);
      if (!name) return null;
      const si = signIndex(planet?.rasi ?? planet?.sign, planet?.longitude);
      const house = intHouse(planet?.bhava ?? planet?.house) ??
        (si === null ? null : mod12(si - lagnaSignIndex) + 1);
      return {
        name,
        sign: signName(si),
        house,
        longitude: num(planet?.longitude),
        polarity: 'neutral',
        dignity: text(planet?.dignity),
        retrograde: typeof planet?.retrograde === 'boolean' ? planet.retrograde : null,
        combust: typeof planet?.combust === 'boolean' ? planet.combust : null
      };
    }).filter(Boolean);
    const byPlanet = new Map(planets.map(planet => [planet.name, planet]));
    const houses = Array.from({ length: 12 }, (_, index) => {
      const number = index + 1;
      const si = mod12(lagnaSignIndex + index);
      const lord = SIGN_LORDS[si];
      return {
        number,
        sign: signName(si),
        lord,
        lordHouse: byPlanet.get(lord)?.house ?? null,
        occupants: planets.filter(planet => planet.house === number).map(planet => planet.name),
        polarity: 'neutral',
        source: 'SMV ASTRO Varga sign placements + website vargaSign()'
      };
    });
    out['D' + division] = {
      lagna: { sign: signName(lagnaSignIndex), signIndex: lagnaSignIndex, house: 1 },
      planets,
      houses
    };
  }
  return out;
}

function normalizeWebsiteAshtakavarga(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new TypeError('SMV ASTRO full result is missing advanced.ashtakavarga.');
  }
  const rows = Array.isArray(raw.bhinna)
    ? raw.bhinna
    : Object.entries(raw.bhinna || {}).map(([planet, bindus]) => ({ planet, bindus }));
  const bhinna = {};
  const planetTotals = {};
  for (const row of rows) {
    const planet = enPlanet(row?.planet ?? row?.name);
    if (!planet || !Array.isArray(row?.bindus)) continue;
    bhinna[planet] = [...row.bindus];
    if (finite(row?.total)) planetTotals[planet] = Number(row.total);
  }
  const sav = arr(raw.sarva ?? raw.sarvashtakavarga);
  if (!sav.length || Object.keys(bhinna).length === 0) {
    throw new TypeError('SMV ASTRO Ashtakavarga payload is incomplete.');
  }
  return {
    method: text(raw.method) || 'SMV ASTRO website Ashtakavarga',
    source: 'SMV ASTRO advanced.ashtakavarga',
    referenceSigns: raw.referencePoints ?? null,
    contributors: raw.referencePoints ?? null,
    bhinna,
    planetTotals,
    sarvashtakavarga: [...sav],
    signNames: [...SIGNS_EN],
    totalBindus: num(raw.sarvaTotal ?? raw.totalBindus),
    kakshya: raw.kakshya ?? null,
    validation: raw.validation ?? null,
    // The website's complete source object is retained without modification.
    websiteRaw: raw
  };
}

function buildWebsiteJaiminiAudit(advanced) {
  const v5 = advanced?.v5 || {};
  const phase1 = v5.phase1 || {};
  const phase2 = advanced?.phase2 || {};
  const jaimini = v5.jaimini || {};
  if (!phase1.rasiDrishti && !phase1.argala && !phase2.charaKarakas && !jaimini.charaKarakas) return null;
  return {
    system: 'Jaimini',
    source: 'SMV ASTRO existing Advanced calculation',
    separateFromParashari: true,
    phase1: {
      rasiDrishti: phase1.rasiDrishti ?? null,
      argala: phase1.argala ?? null,
      arudhas: phase1.arudhas ?? null,
      grahaArudhas: phase1.grahaArudhas ?? null
    },
    phase2: {
      charaKarakas: phase2.charaKarakas ?? null,
      karakamsha: phase2.karakamsha ?? null,
      yogas: phase2.yogas ?? null
    },
    v5Jaimini: jaimini,
    conventionNotes: [
      'The website output is retained as-is; its Chara-Karaka convention and role count are not silently replaced by the V2 draft convention.',
      'Jaimini Rashi Drishti and Argala remain separate from Parashari Graha Drishti.'
    ]
  };
}


const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
function validIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const stamp = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10) === value;
}
function shiftIsoDate(value, days) {
  return new Date(Date.parse(value + 'T00:00:00Z') + days * 86400000).toISOString().slice(0,10);
}

/** Reuse only actual dated sign changes from the completed V1 Swiss timeline. */
export function buildWebsiteTransitWindows(lifeTimeline, referenceDate, natalAscSignIndex) {
  const timeline = lifeTimeline?.transitTimeline;
  const warnings = [];
  const empty = {windows:[],warnings,coverage:{available:false,windowCount:0,referenceDate:null,end:null,bodies:[]}};
  if (!timeline || !validIsoDate(referenceDate) || timeline.referenceDate !== referenceDate ||
      !validIsoDate(timeline.end) || !timeline.initialPositions ||
      !Number.isInteger(natalAscSignIndex) || natalAscSignIndex < 0 || natalAscSignIndex > 11) {
    warnings.push('The completed V1 15-year transit timeline is missing or does not match the V2 report date; V2 will not invent transit windows.');
    return empty;
  }
  const lastActiveDate = shiftIsoDate(timeline.end,-1);
  if (lastActiveDate < referenceDate) {
    warnings.push('The V1 transit timeline has no active forecast dates; V2 transit timing is unavailable.');
    return empty;
  }
  const windows = [];
  for (const planet of ['Jupiter','Saturn','Rahu','Ketu']) {
    const initialSign = Number(timeline.initialPositions[planet]?.sign);
    if (!Number.isInteger(initialSign) || initialSign < 0 || initialSign > 11) {
      warnings.push('The V1 transit timeline is missing an initial sidereal sign for ' + planet + '; that planet is not used for V2 timing.');
      continue;
    }
    const events = arr(timeline.events).filter(event => event?.planet === planet)
      .slice().sort((a,b) => String(a.date).localeCompare(String(b.date)));
    let sign = initialSign, cursor = referenceDate, valid = true;
    const seenDates = new Set(), bodyWindows = [];
    for (const event of events) {
      const date = event?.date, from = Number(event?.from), to = Number(event?.to);
      if (!validIsoDate(date) || date < referenceDate || date >= timeline.end ||
          seenDates.has(date) || !Number.isInteger(from) || from < 0 || from > 11 ||
          !Number.isInteger(to) || to < 0 || to > 11 || to === from || from !== sign) {
        valid = false; break;
      }
      seenDates.add(date);
      const previousEnd = shiftIsoDate(date,-1);
      if (cursor <= previousEnd) bodyWindows.push({
        planet,sign:signName(sign),house:mod12(sign-natalAscSignIndex)+1,
        start:cursor,end:previousEnd,polarity:'neutral',
        source:'SMV ASTRO V1 15-year Swiss transit timeline (date resolution)'
      });
      cursor = date; sign = to;
    }
    if (!valid) {
      warnings.push('The V1 transit sequence for ' + planet + ' failed continuity validation; its windows were withheld from V2.');
      continue;
    }
    if (cursor <= lastActiveDate) bodyWindows.push({
      planet,sign:signName(sign),house:mod12(sign-natalAscSignIndex)+1,
      start:cursor,end:lastActiveDate,polarity:'neutral',
      source:'SMV ASTRO V1 15-year Swiss transit timeline (date resolution)'
    });
    windows.push(...bodyWindows);
  }
  if (!windows.length) warnings.push('No validated V1 transit windows were available for V2 event timing.');
  return {
    windows,warnings,
    coverage:{available:windows.length>0,windowCount:windows.length,referenceDate,end:timeline.end,
      bodies:[...new Set(windows.map(item=>item.planet))]}
  };
}

/**
 * Adapt one completed full Horoscope run. The original result is also retained
 * under websiteEvidence.rawResult so methods not currently consumed by V2
 * (including specialist Dasha/Tajaka/lordship payloads) remain available.
 */
export function adaptSMVWebsiteFullResultForPredictionV2(full, options = {}) {
  if (!full || typeof full !== 'object' || full.ok !== true || full.meta?.complete !== true) {
    throw new TypeError('A completed SMVOfflineEngine.full() result is required.');
  }
  const chart = full.chart;
  const advanced = full.advanced;
  if (!chart || !Array.isArray(chart.planets) || !chart.lagna || !advanced) {
    throw new TypeError('The completed SMV ASTRO result must contain chart and advanced calculations.');
  }

  const planets = mapD1Planets(chart);
  const houses = buildD1Houses(chart, planets);
  const aspects = mapWebsiteGrahaDrishti(chart, advanced);
  const vargas = mapWebsiteVargas(chart, advanced);
  const ashtakavarga = normalizeWebsiteAshtakavarga(advanced.ashtakavarga);
  const jaiminiAudit = buildWebsiteJaiminiAudit(advanced);
  const birth = chart.birth || {};
  const birthDate = text(chart.birthDate ?? birth.date);
  const referenceDate = text(
    options.referenceDate ??
    full.referenceDate ??
    full.reportDate ??
    full.dailyPanchang?.date ??
    full.dailyPanchang?.localDate ??
    full.transit?.date
  );

  const dashaData = chart.dashas?.periods ??
    chart.dashas?.mahadashas ??
    chart.dashas ??
    [];
  // The website's 12-domain/15-year judgement report is assembled by the
  // separate SMVD1IntegratedV303 + d1-15-year-reading path after full().
  // Accept that already-computed report independently; never rebuild it here.
  const supplemental = options.supplementalEvidence ??
    full.supplementalEvidence ?? {};
  const lifeReport = options.lifeReport ?? full.lifeReport ??
    supplemental.lifeReport ?? null;
  const lifeTimeline = options.lifeTimeline ?? full.lifeTimeline ??
    supplemental.lifeTimeline ?? null;
  const specialistResults = options.specialistResults ??
    full.specialistResults ?? supplemental.specialistResults ?? null;
  const natalAscSignIndex = signIndex(chart.lagna.rasi ?? chart.lagna.sign, chart.lagna.longitude);
  const websiteTransits = buildWebsiteTransitWindows(lifeTimeline, referenceDate, natalAscSignIndex);
  const input = {
    referenceDate,
    birthDate,
    birth: {
      date: birthDate,
      time: text(chart.birthTime ?? birth.time),
      latitude: num(chart.birthLat ?? birth.latitude ?? birth.lat),
      longitude: num(chart.birthLon ?? birth.longitude ?? birth.lon),
      timezone: text(chart.birthTimezone ?? birth.timezone),
      utcOffsetMinutes: num(chart.birthOffsetMinutes ?? birth.utcOffsetMinutes)
    },
    context: {
      ...(options.context || {}),
      language: text(options.language ?? options.context?.language) || 'ta',
      birthPlace: text(options.birthPlace ?? chart.birthPlace ?? birth.place),
      currentResidence: text(options.currentResidence)
    },
    chart: {
      planets,
      houses,
      aspects,
      lagna: {
        longitude: num(chart.lagna.longitude),
        sign: signName(signIndex(chart.lagna.rasi ?? chart.lagna.sign, chart.lagna.longitude)),
        signIndex: signIndex(chart.lagna.rasi ?? chart.lagna.sign, chart.lagna.longitude)
      }
    },
    vargas,
    dashas: dashaData,
    transits: websiteTransits.windows,
    warnings: websiteTransits.warnings,
    ashtakavarga,
    jaiminiAudit,
    websiteEvidence: {
      source: {
        system: 'SMV ASTRO',
        entrypoint: 'SMVOfflineEngine.full()',
        resultVersion: full.meta.version || 'SMV-full',
        calculationPaths: {
          natalAndShadbala: 'public/horoscope/offline/server-wrapper.browser.mjs',
          bhavaBala: 'public/horoscope/offline/bphs-bhava-bala.browser.mjs',
          advanced: 'public/horoscope/offline/astro_advanced.browser.mjs',
          alternateDasha: 'public/horoscope/offline/dasa_engine.browser.mjs'
        }
      },
      natal: {
        shadbala: {
          method: chart.shadbalaMethod ?? null,
          classicalCertified: chart.classicalCertified ?? null,
          planets: chart.planets.map(planet => ({
            planet: enPlanet(planet?.name),
            strength6: planet?.strength6 ?? null
          }))
        },
        bhavaBala: chart.bhavaBala ?? null,
        ashtakavarga: advanced.ashtakavarga,
        balaadiAvastha: advanced.avastha ?? null,
        otherAvasthas: advanced.avastha154 ?? null,
        vargas: advanced.vargas ?? null,
        phase1: advanced.v5?.phase1 ?? null,
        phase2: advanced.phase2 ?? null,
        v5: advanced.v5 ?? null,
        planetRelations: advanced.planetRelations ?? null,
        tajakaAnnualChart: chart.tajakaAnnual ?? null
      },
      annual: {
        tajaka: advanced.tajaka ?? null,
        returnChart: chart.tajakaAnnual ?? null
      },
      // Keep the complete Advanced output as well as named projections above.
      advancedResult: advanced,
      dashaSystems: full.phase4 ?? null,
      // These are produced by the website's separate, already-calculated
      // judgement/timeline pipeline and are passed through without mutation.
      lifeReport,
      lifeTimeline,
      specialistResults,
      transitSnapshot: full.transit ?? null,
      transitTimeline: lifeTimeline?.transitTimeline ?? null,
      birthPanchang: full.birthPanchang ?? null,
      dailyPanchang: full.dailyPanchang ?? null,
      // Keep the entire completed website result by reference; no writes are
      // performed to it. This also retains future/specialist result fields.
      rawResult: full
    }
  };

  return {
    input,
    coverage: {
      natalPlanets: planets.length,
      natalHouses: houses.length,
      websiteVargas: Object.keys(vargas),
      dashaSourcePeriods: arr(dashaData).length,
      hasShadbala: chart.planets.some(planet => planet?.strength6?.available === true),
      hasBhavaBala: chart.bhavaBala?.available === true,
      hasAshtakavarga: true,
      hasJaimini: Boolean(jaiminiAudit),
      hasTajaka: Boolean(advanced.tajaka),
      hasAlternateDashaSystems: Boolean(full.phase4),
      hasLifeReport: Boolean(lifeReport),
      hasLifeTimeline: Boolean(lifeTimeline),
      hasSpecialistResults: Boolean(specialistResults),
      hasTransitTimeline: websiteTransits.coverage.available,
      transitWindowCount: websiteTransits.coverage.windowCount,
      transitTimelineCoverage: websiteTransits.coverage
    }
  };
}
