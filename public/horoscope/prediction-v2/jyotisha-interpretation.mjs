/**
 * V2-owned Parashari interpretation facts and conservative house disposition.
 *
 * Status: DRAFT / expert review required. This ruleset is not a claim of
 * predictive accuracy and must remain shadow-only until a blind outcome study.
 *
 * Classical source anchors:
 * - BPHS Ch. 26, graha drishti: https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-26
 * - BPHS Ch. 34, functional lordship and natural benefic/malefic nature:
 *   https://sanskritdocuments.org/doc_z_misc_sociology_astrology/horaashaastraEng34-45.html
 * - BPHS house evaluation: https://jyotisha.vedicreader.com/j/learn/bhavas
 * - BPHS dignity/friendship tables: https://jatakaveda.com/library/study/tables/
 *
 * Deliberate exclusions in this version: Shadbala, combustion, avasthas,
 * neecha-bhanga, planetary war, exact aspect virupas, Jaimini rasi drishti,
 * Rahu/Ketu aspects and node dignity. These are not silently approximated.
 */
import { DOMAIN_DEFINITIONS } from './domains.mjs';
import { EVENT_CATALOG_VERSION, EVENT_RULES } from './event-catalog.mjs';

export const JYOTISHA_INTERPRETATION_VERSION = 'smv-jyotisha-interpretation-v2.3.0-draft.1';
export const JYOTISHA_INTERPRETATION_STATUS = 'draft-needs-qualified-jyotisha-review';

export const JYOTISHA_RULE_REGISTRY = Object.freeze([
  {
    id: 'BPHS-26-GRAHA-DRISHTI',
    version: '1.1.0-draft',
    status: JYOTISHA_INTERPRETATION_STATUS,
    source: 'BPHS Chapter 26, verses 2-5',
    url: 'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-26',
    summary: 'Sign-based Parashari drishti uses quarter strengths on the 3rd/10th, half on the 5th/9th, three-quarters on the 4th/8th and full on the 7th; Mars, Jupiter and Saturn receive their respective special full aspects. Exact degree drishti remains out of scope.'
  },
  {
    id: 'BPHS-34-FUNCTIONAL-LORDSHIP',
    version: '1.1.0-draft',
    status: JYOTISHA_INTERPRETATION_STATUS,
    source: 'BPHS Chapter 34, verses 2-7 and 11-15',
    url: 'https://sanskritdocuments.org/doc_z_misc_sociology_astrology/horaashaastraEng34-45.html',
    summary: 'Trikona ownership, Trishadaya ownership and mixed ownership are kept distinct; simultaneous benefic/malefic lordships are not force-classified.'
  },
  {
    id: 'BPHS-34-NATURAL-NATURE',
    version: '1.1.0-draft',
    status: JYOTISHA_INTERPRETATION_STATUS,
    source: 'BPHS Chapter 34, verses 8-10',
    url: 'https://sanskritdocuments.org/doc_z_misc_sociology_astrology/horaashaastraEng34-45.html',
    summary: 'Jupiter and Venus are natural benefics; Sun, Mars and Saturn natural malefics; Moon varies by paksha; Mercury and nodes are not force-classified here.'
  },
  {
    id: 'BPHS-03-SIGN-DIGNITY',
    version: '1.0.0-draft',
    status: JYOTISHA_INTERPRETATION_STATUS,
    source: 'BPHS Chapter 3, verses 49-60; natural friendship tables',
    url: 'https://jatakaveda.com/library/study/tables/',
    summary: 'Exaltation, debilitation, own sign and natural friend/enemy sign are stored as separate dignity facts; dignity modifies but does not alone decide an event.'
  },
  {
    id: 'BPHS-14-18-HOUSE-ASSESSMENT',
    version: '1.1.0-draft',
    status: JYOTISHA_INTERPRETATION_STATUS,
    source: 'BPHS Chapters 14 and 18; house lord, occupants, aspects and dignity are considered together',
    url: 'https://jyotisha.vedicreader.com/j/learn/bhavas',
    summary: 'House disposition combines lordship, lord dignity, occupants and graha drishti; conflicting indications are retained as unresolved.'
  }
]);

export const PLANETARY_FACT_REGISTRY = Object.freeze([
  {
    id:'BPHS-92-SOLAR-COMBUSTION',
    version:'1.0.0-draft',
    status:JYOTISHA_INTERPRETATION_STATUS,
    source:'Brihat Parashara Hora Shastra, Chapter 92, verses 1-3',
    url:'https://learning.astro-fusion.com/en/books/brihat-parashara-hora-shastra/chapter/92',
    summary:'Stores planet-specific natal Sun-separation and combustion facts. A combustion fact alone never creates a favourable/adverse event vote.'
  },
  {
    id:'SARAVALI-31-RASI-YUTI',
    version:'1.0.0-draft',
    status:JYOTISHA_INTERPRETATION_STATUS,
    source:'Saravali, Chapter 31; Phaladeepika, Chapter 15',
    url:'https://indike.org/pramana/in.astro.hora.yavana.saravali.31',
    summary:'Records same-sign planetary conjunctions and exact longitude separation as chart facts. No universal conjunction orb is assumed by this draft.'
  }
]);

export const EVENT_INTERPRETATION_REGISTRY = Object.freeze(EVENT_RULES.map(rule => Object.freeze({
  eventRuleId: rule.id,
  domain: rule.domain,
  houses: [...rule.houses],
  varga: rule.varga,
  minD1Signals: rule.minD1Signals,
  minVargaSignals: rule.minVargaSignals,
  interpretationRuleIds: JYOTISHA_RULE_REGISTRY.map(item => item.id),
  eventCatalogVersion: EVENT_CATALOG_VERSION,
  status: JYOTISHA_INTERPRETATION_STATUS,
  reviewRequired: true
})));

const SIGN_NAMES = Object.freeze([
  'Aries','Taurus','Gemini','Cancer','Leo','Virgo',
  'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'
]);
const SIGN_LORDS = Object.freeze([
  'Mars','Venus','Mercury','Moon','Sun','Mercury',
  'Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'
]);
const EXALTATION = Object.freeze({
  Sun:'Aries', Moon:'Taurus', Mars:'Capricorn', Mercury:'Virgo',
  Jupiter:'Cancer', Venus:'Pisces', Saturn:'Libra'
});
const DEBILITATION = Object.freeze({
  Sun:'Libra', Moon:'Scorpio', Mars:'Cancer', Mercury:'Pisces',
  Jupiter:'Capricorn', Venus:'Virgo', Saturn:'Aries'
});
const OWN_SIGNS = Object.freeze({
  Sun:['Leo'], Moon:['Cancer'], Mars:['Aries','Scorpio'],
  Mercury:['Gemini','Virgo'], Jupiter:['Sagittarius','Pisces'],
  Venus:['Taurus','Libra'], Saturn:['Capricorn','Aquarius']
});
const NATURAL_FRIENDS = Object.freeze({
  Sun:['Moon','Mars','Jupiter'],
  Moon:['Sun','Mercury'],
  Mars:['Sun','Moon','Jupiter'],
  Mercury:['Sun','Venus'],
  Jupiter:['Sun','Moon','Mars'],
  Venus:['Mercury','Saturn'],
  Saturn:['Mercury','Venus']
});
const NATURAL_ENEMIES = Object.freeze({
  Sun:['Venus','Saturn'],
  Moon:[],
  Mars:['Mercury'],
  Mercury:['Moon'],
  Jupiter:['Mercury','Venus'],
  Venus:['Sun','Moon'],
  Saturn:['Sun','Moon','Mars']
});
export const COMBUSTION_ORBS_DEGREES = Object.freeze({
  Moon:{direct:12,retrograde:12},
  Mars:{direct:17,retrograde:17},
  Mercury:{direct:14,retrograde:12},
  Venus:{direct:10,retrograde:8},
  Jupiter:{direct:11,retrograde:11},
  Saturn:{direct:15,retrograde:15}
});

const VISIBLE_GRAHAS = new Set(['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn']);
const mod12 = n => ((n % 12) + 12) % 12;
const direction = value => value === 'support' || value === 'pressure' ? value : 'neutral';

function signIndexOf(planet) {
  if (planet?.sign && SIGN_NAMES.includes(planet.sign)) return SIGN_NAMES.indexOf(planet.sign);
  if (Number.isFinite(planet?.longitude) && planet.longitude >= 0 && planet.longitude < 360) {
    return Math.floor(planet.longitude / 30);
  }
  return null;
}

function angularSeparation(a,b) {
  const delta = Math.abs((((Number(a)-Number(b)) % 360) + 540) % 360 - 180);
  return Number(delta.toFixed(8));
}

function deriveNatalPlanetConditions(chart) {
  const sun = chart.planets.find(planet=>planet.name==='Sun');
  const conjunctions = [];
  for(let i=0;i<chart.planets.length;i++){
    for(let j=i+1;j<chart.planets.length;j++){
      const left=chart.planets[i],right=chart.planets[j];
      if(signIndexOf(left)===null || signIndexOf(right)===null) continue;
      if(signIndexOf(left)!==signIndexOf(right)) continue;
      conjunctions.push({
        planets:[left.name,right.name],
        sign:left.sign || SIGN_NAMES[signIndexOf(left)],
        sameRasi:true,
        orbDegrees:angularSeparation(left.longitude,right.longitude),
        sourceRuleId:'BPHS-PLANETARY-CONJUNCTION-FACT'
      });
    }
  }
  const planetConditions={};
  for(const planet of chart.planets){
    const orbTable=COMBUSTION_ORBS_DEGREES[planet.name] || null;
    const separation=sun && planet.name!=='Sun' && Number.isFinite(sun.longitude) && Number.isFinite(planet.longitude)
      ? angularSeparation(sun.longitude,planet.longitude)
      : null;
    const motion=planet.retrograde===true?'retrograde':'direct';
    const combustionOrb=orbTable ? orbTable[motion] : null;
    const combust=combustionOrb!==null && separation!==null ? separation<=combustionOrb : null;
    planet.solarSeparationDegrees=separation;
    planet.combustionOrbDegrees=combustionOrb;
    planet.combust=combust;
    planetConditions[planet.name]={
      combust,
      solarSeparationDegrees:separation,
      combustionOrbDegrees:combustionOrb,
      retrograde:planet.retrograde===true,
      dignity:classifyPlanetaryDignity(planet.name,planet.sign)
    };
  }
  chart.conjunctions=conjunctions;
  return {planetConditions,conjunctions};
}

function naturalNature(chart, planetName, natalMoonNature = null) {
  if (planetName === 'Jupiter' || planetName === 'Venus') return 'support';
  if (planetName === 'Sun' || planetName === 'Mars' || planetName === 'Saturn') return 'pressure';
  if (planetName === 'Moon') {
    // Paksha is a natal-chart property. Vargas inherit the D1 classification
    // rather than re-deriving it from transformed Sun/Moon longitudes.
    if (['support', 'pressure', 'neutral'].includes(natalMoonNature)) return natalMoonNature;
    const sun = chart.planets.find(item => item.name === 'Sun');
    const moon = chart.planets.find(item => item.name === 'Moon');
    if (!sun || !moon || !Number.isFinite(sun.longitude) || !Number.isFinite(moon.longitude)) return 'neutral';
    const elongation = ((moon.longitude - sun.longitude) % 360 + 360) % 360;
    return elongation <= 180 ? 'support' : 'pressure';
  }
  // Mercury depends on association; Rahu/Ketu follow context and have
  // disputed aspect/dignity conventions. They stay neutral in this ruleset.
  return 'neutral';
}

export function classifyFunctionalLordship(lagnaSignIndex) {
  if (!Number.isInteger(lagnaSignIndex) || lagnaSignIndex < 0 || lagnaSignIndex > 11) {
    throw new RangeError('A valid Varga Lagna sign index is required.');
  }
  const owned = Object.fromEntries([...VISIBLE_GRAHAS].map(name => [name, []]));
  for (let house = 1; house <= 12; house++) {
    const lord = SIGN_LORDS[mod12(lagnaSignIndex + house - 1)];
    if (owned[lord]) owned[lord].push(house);
  }
  const result = {};
  for (const [planet, houses] of Object.entries(owned)) {
    const hasTrikona = houses.some(house => [1,5,9].includes(house));
    const hasTrishadaya = houses.some(house => [3,6,11].includes(house));
    let nature = 'neutral';
    if (hasTrikona && hasTrishadaya) nature = 'mixed';
    else if (hasTrikona) nature = 'support';
    else if (hasTrishadaya) nature = 'pressure';
    result[planet] = { nature, ownedHouses: houses };
  }
  return result;
}

export function classifyPlanetaryDignity(planetName, signName) {
  if (!VISIBLE_GRAHAS.has(planetName) || !SIGN_NAMES.includes(signName)) return 'unclassified';
  if (EXALTATION[planetName] === signName) return 'exalted';
  if (DEBILITATION[planetName] === signName) return 'debilitated';
  if ((OWN_SIGNS[planetName] || []).includes(signName)) return 'own';
  const dispositor = SIGN_LORDS[SIGN_NAMES.indexOf(signName)];
  if ((NATURAL_FRIENDS[planetName] || []).includes(dispositor)) return 'friend';
  if ((NATURAL_ENEMIES[planetName] || []).includes(dispositor)) return 'enemy';
  return 'neutral';
}

function isKendraOnlyLordship(assessment) {
  const houses = assessment?.ownedHouses || [];
  return houses.length > 0 && houses.every(house => [4, 7, 10].includes(house));
}

export function classifyPlanetaryInfluence(chart, planetName, functional, natalMoonNature = null) {
  const assessment = functional[planetName] || { nature: 'neutral', ownedHouses: [] };
  const role = assessment.nature || 'neutral';
  // BPHS 34.2: a benefic Kendra-only lord is not promoted to a good vote
  // by natural beneficence alone; a malefic Kendra-only lord is not made
  // adverse by natural nature alone. Lagna (1st) remains distinct.
  if (isKendraOnlyLordship(assessment)) return 'neutral';
  const natural = naturalNature(chart, planetName, natalMoonNature);
  if (role === 'mixed') return 'mixed';
  if ((role === 'support' && natural === 'pressure') ||
      (role === 'pressure' && natural === 'support')) return 'mixed';
  return role === 'support' || role === 'pressure' ? role : natural;
}

export function buildGrahaDrishti(chart, functional = classifyFunctionalLordship(chart.lagna.signIndex), natalMoonNature = null) {
  const lagnaIndex = chart?.lagna?.signIndex;
  if (!Number.isInteger(lagnaIndex)) return [];
  const houseBySign = new Map();
  for (const house of chart.houses || []) {
    const signIndex = SIGN_NAMES.indexOf(house.sign);
    if (signIndex >= 0 && !houseBySign.has(signIndex)) houseBySign.set(signIndex, house.number);
  }
  const aspects = [];
  for (const planet of chart.planets || []) {
    if (!VISIBLE_GRAHAS.has(planet.name)) continue;
    const sourceSign = signIndexOf(planet);
    if (sourceSign === null) continue;
    const targets = [
      {offset:2, fraction:0.25, label:'third-quarter'},
      {offset:3, fraction:0.75, label:'fourth-three-quarter'},
      {offset:4, fraction:0.5, label:'fifth-half'},
      {offset:6, fraction:1, label:'seventh-full'},
      {offset:7, fraction:0.75, label:'eighth-three-quarter'},
      {offset:8, fraction:0.5, label:'ninth-half'},
      {offset:9, fraction:0.25, label:'tenth-quarter'}
    ];
    const specialFullOffsets = {
      Mars: new Set([3, 7]),
      Jupiter: new Set([4, 8]),
      Saturn: new Set([2, 9])
    }[planet.name] || new Set();
    for (const target of targets) {
      const targetSignIndex = mod12(sourceSign + target.offset);
      const targetHouse = houseBySign.get(targetSignIndex) ??
        (mod12(targetSignIndex - lagnaIndex) + 1);
      const specialFull = specialFullOffsets.has(target.offset);
      aspects.push({
        from:planet.name,
        targetHouse,
        targetSign:SIGN_NAMES[targetSignIndex],
        type:'graha-drishti:' + target.label + (specialFull ? '-special-full' : ''),
        fraction:specialFull ? 1 : target.fraction,
        polarity:classifyPlanetaryInfluence(chart, planet.name, functional, natalMoonNature),
        sourceRuleId:'BPHS-26-GRAHA-DRISHTI'
      });
    }
  }
  return aspects;
}

function dignityPolarity(dignity) {
  if (['exalted','own','friend'].includes(dignity)) return 'support';
  if (dignity === 'enemy') return 'pressure';
  // Debilitation is not used as a negative vote until neecha-bhanga
  // cancellation checks have been implemented and independently reviewed.
  return 'neutral';
}

function scoreHouseDisposition(chart, house, planetsByName, functional, aspects, natalMoonNature) {
  const votes = [];
  const lord = planetsByName.get(house.lord);
  const lordAssessment = functional[house.lord] || { nature: 'neutral', ownedHouses: [] };
  const lordRole = lordAssessment.nature || 'neutral';
  if (['support', 'pressure', 'mixed'].includes(lordRole)) {
    votes.push({source:'functional-lordship', polarity:lordRole, weight:2, ruleId:'BPHS-34-FUNCTIONAL-LORDSHIP'});
  }
  if (lord) {
    const kendraOnly = isKendraOnlyLordship(lordAssessment);
    const natural = kendraOnly ? 'neutral' : naturalNature(chart, lord.name, natalMoonNature);
    if (natural === 'support' || natural === 'pressure') {
      votes.push({source:'natural-lord-nature', polarity:natural, weight:1, ruleId:'BPHS-34-NATURAL-NATURE'});
    }
    const dignity = classifyPlanetaryDignity(lord.name, lord.sign);
    const dignityVote = kendraOnly ? 'neutral' : dignityPolarity(dignity);
    if (dignityVote !== 'neutral') {
      votes.push({source:'lord-dignity', polarity:dignityVote, weight:1, ruleId:'BPHS-03-SIGN-DIGNITY'});
    }
  }
  for (const occupantName of house.occupants || []) {
    const influence = classifyPlanetaryInfluence(chart, occupantName, functional, natalMoonNature);
    if (['support', 'pressure', 'mixed'].includes(influence)) {
      votes.push({source:'occupant:' + occupantName, polarity:influence, weight:1, ruleId:'BPHS-14-18-HOUSE-ASSESSMENT'});
    }
  }
  for (const aspect of aspects) {
    if (aspect.targetHouse !== house.number || !['support','pressure','mixed'].includes(aspect.polarity)) continue;
    votes.push({
      source:'aspect:' + aspect.from,
      polarity:aspect.polarity,
      weight:aspect.fraction,
      ruleId:'BPHS-26-GRAHA-DRISHTI'
    });
  }
  const supportScore = votes.filter(vote => vote.polarity === 'support').reduce((sum,vote) => sum + vote.weight, 0);
  const pressureScore = votes.filter(vote => vote.polarity === 'pressure').reduce((sum,vote) => sum + vote.weight, 0);
  const mixedCount = votes.filter(vote => vote.polarity === 'mixed').length;
  let polarity = 'neutral';
  // Mixed signals remain in the audit, while a clear weighted majority can
  // still resolve the house. If no majority emerges, the mixed evidence keeps
  // the house unresolved instead of being silently discarded.
  if (supportScore >= 2 && supportScore - pressureScore >= 2) polarity = 'support';
  else if (pressureScore >= 2 && pressureScore - supportScore >= 2) polarity = 'pressure';
  return {
    polarity,
    disposition:polarity === 'neutral'
      ? (mixedCount > 0 || (supportScore > 0 && pressureScore > 0) ? 'conflicting-or-unresolved' : 'below-directional-threshold')
      : 'directional-majority',
    supportScore:Number(supportScore.toFixed(2)),
    pressureScore:Number(pressureScore.toFixed(2)),
    margin:Number(Math.abs(supportScore - pressureScore).toFixed(2)),
    mixedCount,
    votes,
    sourceRuleIds:[...new Set(votes.map(vote => vote.ruleId))]
  };
}

function interpretChart(chart, chartName, natalMoonNature, natalConditions = {}) {
  if (!chart || !Number.isInteger(chart.lagna?.signIndex) ||
      !Array.isArray(chart.planets) || chart.planets.length < 7 ||
      !Array.isArray(chart.houses) || chart.houses.length !== 12) {
    return {chart:chartName, status:'skipped-incomplete-chart', aspects:0, houseDisposition:{support:0,pressure:0,neutral:0}};
  }
  const functional = classifyFunctionalLordship(chart.lagna.signIndex);
  const planetsByName = new Map(chart.planets.map(planet => [planet.name,planet]));
  for (const planet of chart.planets) {
    const dignity = classifyPlanetaryDignity(planet.name, planet.sign);
    const natalCondition = natalConditions.planetConditions?.[planet.name] || null;
    planet.dignity = dignity;
    planet.functionalNature = functional[planet.name]?.nature || 'neutral';
    planet.naturalNature = naturalNature(chart, planet.name, natalMoonNature);
    // Combustion is calculated once from the actual D1 birth longitudes and
    // inherited by the corresponding planet in every divisional chart.
    if(natalCondition){
      planet.combust = natalCondition.combust;
      planet.solarSeparationDegrees = natalCondition.solarSeparationDegrees;
      planet.combustionOrbDegrees = natalCondition.combustionOrbDegrees;
    }
    planet.polarity = classifyPlanetaryInfluence(chart, planet.name, functional, natalMoonNature);
  }
  const aspects = buildGrahaDrishti(chart, functional, natalMoonNature);
  chart.aspects = aspects;
  const counts = {support:0,pressure:0,neutral:0};
  for (const house of chart.houses) {
    const assessment = scoreHouseDisposition(chart, house, planetsByName, functional, aspects, natalMoonNature);
    house.polarity = assessment.polarity;
    house.interpretation = assessment;
    counts[assessment.polarity]++;
  }
  return {
    chart:chartName,
    status:'interpreted-draft',
    lagnaSign:chart.lagna.sign,
    functionalLordships:functional,
    aspects:aspects.length,
    houseDisposition:counts,
    houses:chart.houses.map(house => ({
      house:house.number, lord:house.lord, polarity:house.polarity,
      disposition:house.interpretation.disposition,
      supportScore:house.interpretation.supportScore,
      pressureScore:house.interpretation.pressureScore,
      margin:house.interpretation.margin,
      sourceRuleIds:house.interpretation.sourceRuleIds
    }))
  };
}

export function applyJyotishaInterpretation(input) {
  const charts = [];
  const natalMoonNature = naturalNature(input.chart, 'Moon');
  const natalConditions = deriveNatalPlanetConditions(input.chart);
  charts.push(interpretChart(input.chart, 'D1', natalMoonNature, natalConditions));
  for (const [name, chart] of Object.entries(input.vargas || {})) {
    if (name === 'D1') continue;
    charts.push(interpretChart(chart, name, natalMoonNature, natalConditions));
  }
  const interpreted = charts.filter(item => item.status === 'interpreted-draft').length;
  const skipped = charts.length - interpreted;
  return {
    version:JYOTISHA_INTERPRETATION_VERSION,
    status:JYOTISHA_INTERPRETATION_STATUS,
    applied:interpreted > 0,
    interpretedChartCount:interpreted,
    skippedChartCount:skipped,
    ruleCount:JYOTISHA_RULE_REGISTRY.length,
    ruleRegistry:JYOTISHA_RULE_REGISTRY,
    eventRuleCount:EVENT_INTERPRETATION_REGISTRY.length,
    planetaryConditionAudit:{
      combustionOrbsDegrees:COMBUSTION_ORBS_DEGREES,
      d1ConjunctionCount:natalConditions.conjunctions.length,
      d1Conjunctions:natalConditions.conjunctions,
      combustionByPlanet:natalConditions.planetConditions,
      sourceRuleRegistry:PLANETARY_FACT_REGISTRY,
      conjunctionsAreRasiAssociations:true,
      conjunctionOrbIsDescriptiveOnly:true,
      combustionIsFactOnlyNotAnEventVote:true
    },
    eventRulesReviewed:false,
    customerReportApproved:false,
    limitations:[
      'No Shadbala or calibrated planetary strength weighting',
      'Combustion is recorded from natal D1 solar separation as descriptive fact only; no avastha, planetary war or neecha-bhanga cancellation model is applied',
      'No Jaimini rasi drishti or Rahu/Ketu drishti/dignity',
      'No event-outcome backtest; this is a draft interpretation layer'
    ],
    charts
  };
}
