/**
 * V2 raw-birth BPHS strength sidecar.
 *
 * This sidecar calculates from the same raw civil birth input as V2. It does
 * not consume V1 chart objects, V1 report data, or V1 narrative. It reuses the
 * repository's standalone BPHS Shadbala/Bhava Bala formula modules as a
 * calculation library; results remain draft and are not event votes.
 */
import { createTrueBphsShadbalaSwissEngine } from '../offline/true-bphs-swiss-engine.browser.mjs';
import { calculateBphsBhavaBala } from '../offline/bphs-bhava-bala.browser.mjs';

const ENGLISH = Object.freeze({
  'சூரியன்':'Sun','சந்திரன்':'Moon','செவ்வாய்':'Mars','புதன்':'Mercury',
  'குரு':'Jupiter','சுக்கிரன்':'Venus','சனி':'Saturn','ராகு':'Rahu','கேது':'Ketu'
});
const round = value => Number.isFinite(value) ? Number(value.toFixed(3)) : null;
const norm360 = value => ((value % 360) + 360) % 360;
const separation = (a,b) => Math.abs(((a-b+540)%360)-180);
const finite = value => typeof value === 'number' && Number.isFinite(value);

let enginePromise = null;
async function getEngine() {
  if (!enginePromise) {
    enginePromise = createTrueBphsShadbalaSwissEngine().catch(error => {
      enginePromise = null;
      throw error;
    });
  }
  return enginePromise;
}

function validateInput(raw) {
  const birthDate = String(raw.birthDate ?? raw.date ?? '');
  const birthTime = String(raw.birthTime ?? raw.time ?? '');
  const latitude = Number(raw.latitude ?? raw.lat);
  const longitude = Number(raw.longitude ?? raw.lon);
  const timezone = String(raw.timezone ?? raw.timeZone ?? 'Asia/Kolkata');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) throw new RangeError('BPHS strength calculation requires YYYY-MM-DD birth date.');
  if (!/^\d{2}:[0-5]\d(?::[0-5]\d)?$/.test(birthTime)) throw new RangeError('BPHS strength calculation requires HH:MM or HH:MM:SS birth time.');
  if (!finite(latitude) || latitude < -90 || latitude > 90) throw new RangeError('BPHS strength latitude is outside range.');
  if (!finite(longitude) || longitude < -180 || longitude > 180) throw new RangeError('BPHS strength longitude is outside range.');
  if (!timezone.trim()) throw new RangeError('BPHS strength calculation requires an IANA timezone.');
  const request = {date:birthDate,time:birthTime,latitude,longitude,timeZone:timezone};
  const offset = raw.utcOffsetMinutes;
  if (offset !== null && offset !== undefined && offset !== '' && finite(Number(offset))) request.utcOffsetMinutes = Number(offset);
  return request;
}

function alignToV2Chart(result, v2Chart) {
  const v2Planets = new Map((v2Chart?.planets || []).map(planet => [planet.name,planet]));
  const sidecarPlanets = new Map((result.planetaryPositions || []).map(planet => [ENGLISH[planet.name],planet]));
  const differences = [];
  for (const name of ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn']) {
    const left = v2Planets.get(name), right = sidecarPlanets.get(name);
    if (!left || !right || !finite(left.longitude) || !finite(right.longitude)) {
      differences.push({planet:name,available:false,differenceDegrees:null});
      continue;
    }
    differences.push({planet:name,available:true,differenceDegrees:round(separation(left.longitude,right.longitude))});
  }
  const lagna = finite(v2Chart?.lagna?.longitude) && finite(result.bhava?.ascendant)
    ? round(separation(v2Chart.lagna.longitude,result.bhava.ascendant)) : null;
  const valid = differences.every(row => row.available) && lagna !== null;
  const maxPlanet = differences.reduce((max,row)=>Math.max(max,row.differenceDegrees ?? Infinity),0);
  const maxDelta = valid ? Math.max(maxPlanet,lagna) : null;
  // Strength may enrich event context only when both independently calculated
  // charts describe the same seven grahas and ascendant to within 0.01°.
  return {
    aligned: valid && maxDelta <= 0.01,
    toleranceDegrees:0.01,
    maxDifferenceDegrees:maxDelta,
    lagnaDifferenceDegrees:lagna,
    planetDifferences:differences
  };
}

export async function calculatePredictionV2Strength(rawBirthInput, v2Chart) {
  const request = validateInput(rawBirthInput || {});
  const engine = await getEngine();
  const result = await engine.calculate(request);
  if (result?.available !== true || result?.frameConsistent !== true ||
      result?.classicalCertified !== false || !result?.planets ||
      !Array.isArray(result?.planetaryPositions) || result.planetaryPositions.length < 7 ||
      !Array.isArray(result?.bhava?.madhya) || result.bhava.madhya.length !== 12) {
    throw new Error('BPHS strength sidecar returned an incomplete or non-frame-consistent result.');
  }
  const epochJdUt = result.birth?.utcJd;
  const frameId = result.referenceFrameId;
  if (!finite(epochJdUt) || typeof frameId !== 'string' || !frameId) {
    throw new Error('BPHS strength sidecar did not return a verified epoch/frame.');
  }
  const bhavas = result.bhava.madhya.map((madhyaLongitude,index)=>({
    house:index+1,madhyaLongitude,referenceFrameId:frameId,epochJdUt
  }));
  const bhavaBala = calculateBphsBhavaBala({
    bhavas,
    planets:result.planetaryPositions,
    solarTime:result.solarTime,
    birthJdUt:epochJdUt,
    ascendant:result.bhava.ascendant,
    midheaven:result.bhava.midheaven,
    shadbalaRows:result.planets
  });
  const shadbala = Object.fromEntries(Object.entries(result.planets).map(([tamil,row])=>[
    ENGLISH[tamil] || tamil,
    {
      available:row.available === true && finite(row.totalVirupa),
      totalVirupa:round(row.totalVirupa),
      totalRupa:round(row.totalRupa),
      requiredVirupa:round(row.requiredVirupa),
      requiredRupa:round(row.requiredRupa),
      ratio:round(row.ratio),
      rank:row.rank ?? null,
      rankDenominator:row.rankDenominator ?? null,
      isStrong:row.isStrong ?? null,
      components:row.components || null,
      warEvidence:row.warEvidence || null
    }
  ]));
  const houses = (bhavaBala.rows || []).map(row=>({
    house:row.house,
    available:row.available === true && finite(row.totalVirupa),
    signName:row.signName || null,
    lord:ENGLISH[row.lord] || row.lord || null,
    digBalaVirupa:round(row.digBalaVirupa),
    aspectQuarterAdjustmentVirupa:round(row.aspectQuarterAdjustmentVirupa),
    jupiterMercuryDrikBalaVirupa:round(row.jupiterMercuryDrikBalaVirupa),
    lordShadbalaVirupa:round(row.lordShadbalaVirupa),
    occupantAdjustmentVirupa:round(row.occupantAdjustmentVirupa),
    timeBonusVirupa:round(row.timeBonusVirupa),
    totalVirupa:round(row.totalVirupa),
    totalRupa:round(row.totalRupa),
    reason:row.reason || null
  }));
  const alignment = alignToV2Chart(result,v2Chart);
  return Object.freeze({
    available:Object.values(shadbala).some(row=>row.available),
    method:'BPHS_I_CH27_SHADBALA_AND_SEPARATE_BHAVA_BALA',
    authority:'Brihat Parashara Hora Shastra I, Chapter 27; Chapter 26 Sputa Drishti; Bhava Bala Chapters 27 verses 26–31',
    sourceEngine:result.engine,
    sourceVersion:result.version,
    ephemeris:result.astronomy?.ephemeris || 'Swiss Ephemeris .se1',
    referenceFrameId:frameId,
    epochJdUt,
    birthUtcJd:epochJdUt,
    shadbala,
    bhavaBala:{
      available:bhavaBala.available === true && houses.length === 12 && houses.every(row=>row.available),
      method:bhavaBala.method,
      unit:bhavaBala.unit,
      birthPeriod:bhavaBala.birthPeriod,
      rows:houses,
      limitations:bhavaBala.limitations || []
    },
    chartAlignment:alignment,
    interpretationPolicy:{
      strengthIsNotPolarity:true,
      strengthDoesNotCreateEventVote:true,
      belowRequiredShadbalaDoesNotMeanEventDenial:true,
      classicalCertified:false,
      expertReviewRequired:true
    },
    provenance:{
      rawBirthInputOnly:true,
      v1ChartOutputConsumed:false,
      v1PredictionTextConsumed:false,
      productionHoroscopePathCalled:false,
      standaloneFormulaLibraryReused:true
    },
    productionActivated:false
  });
}
