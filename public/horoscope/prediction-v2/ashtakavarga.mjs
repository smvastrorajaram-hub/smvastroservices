/**
 * V2-owned Parashari Bhinna and Sarvashtakavarga calculation.
 *
 * Eight contributors for each of the seven visible graha tables:
 * Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn and natal Lagna.
 * Rule positions are counted inclusively from each contributor's natal sign.
 *
 * Source anchors: Brihat Parashara Hora Shastra, Ashtakavarga section;
 * Phaladeepika ch. 23 (Ashtakavarga) and ch. 26 (transit use).
 *
 * This module computes raw BAV and SAV bindus only. It deliberately does not
 * claim to implement Trikona Shodhana, Ekadhipatya Shodhana, Sodhya Pinda,
 * Kakshya Vedha or school-specific predictive thresholds.
 */
const SIGN_NAMES = Object.freeze([
  'Aries','Taurus','Gemini','Cancer','Leo','Virgo',
  'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'
]);
const CONTRIBUTORS = Object.freeze([
  'Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Lagna'
]);
const PLANETS = Object.freeze([
  'Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'
]);
const mod12 = value => ((value % 12) + 12) % 12;

// Each row is one Bhinna-Ashtakavarga recipient; each column is one of the
// eight contributors. Values are inclusive house positions counted from
// that contributor's natal sign. Classical tables are cross-checked against
// BPHS / Phaladeepika and independent transcriptions.
const BAV_POSITIONS = Object.freeze({
  Sun: Object.freeze([
    [1,2,4,7,8,9,10,11],
    [3,6,10,11],
    [1,2,4,7,8,9,10,11],
    [3,5,6,9,10,11,12],
    [5,6,9,11],
    [6,7,12],
    [1,2,4,7,8,9,10,11],
    [3,4,6,10,11,12]
  ]),
  Moon: Object.freeze([
    [3,6,7,8,10,11],
    [1,3,6,7,10,11],
    [2,3,5,6,9,10,11],
    [1,3,4,5,7,8,10,11],
    [1,4,7,8,10,11,12],
    [3,4,5,7,9,10,11],
    [3,5,6,11],
    [3,6,10,11]
  ]),
  Mars: Object.freeze([
    [3,5,6,10,11],
    [3,6,11],
    [1,2,4,7,8,10,11],
    [3,5,6,11],
    [6,10,11,12],
    [6,8,11,12],
    [1,4,7,8,9,10,11],
    [1,3,6,10,11]
  ]),
  Mercury: Object.freeze([
    [5,6,9,11,12],
    [2,4,6,8,10,11],
    [1,2,4,7,8,9,10,11],
    [1,3,5,6,9,10,11,12],
    [6,8,11,12],
    [1,2,3,4,5,8,9,11],
    [1,2,4,7,8,9,10,11],
    [1,2,4,6,8,10,11]
  ]),
  Jupiter: Object.freeze([
    [1,2,3,4,7,8,9,10,11],
    [2,5,7,9,11],
    [1,2,4,7,8,10,11],
    [1,2,4,5,6,9,10,11],
    [1,2,3,4,7,8,10,11],
    [2,5,6,9,10,11],
    [3,5,6,12],
    [1,2,4,5,6,7,9,10,11]
  ]),
  Venus: Object.freeze([
    [8,11,12],
    [1,2,3,4,5,8,9,11,12],
    [3,5,6,9,11,12],
    [3,5,6,9,11],
    [5,8,9,10,11],
    [1,2,3,4,5,8,9,10,11],
    [3,4,5,8,9,10,11],
    [1,2,3,4,5,8,9,11]
  ]),
  Saturn: Object.freeze([
    [1,2,4,7,8,10,11],
    [3,6,11],
    [3,5,6,10,11,12],
    [6,8,9,10,11,12],
    [5,6,11,12],
    [6,11,12],
    [3,5,6,11],
    [1,3,4,6,10,11]
  ])
});

const EXPECTED_TOTALS = Object.freeze({
  Sun:48, Moon:49, Mars:39, Mercury:54, Jupiter:56, Venus:52, Saturn:39
});

function signIndexOfPlanet(chart, name) {
  const planet = chart?.planets?.find(item => item.name === name);
  if (!planet) throw new RangeError('Ashtakavarga requires natal ' + name + ' longitude.');
  if (planet.sign && SIGN_NAMES.includes(planet.sign)) return SIGN_NAMES.indexOf(planet.sign);
  if (Number.isFinite(planet.longitude) && planet.longitude >= 0 && planet.longitude < 360) {
    return Math.floor(planet.longitude / 30);
  }
  throw new RangeError('Ashtakavarga has no valid sidereal sign for ' + name + '.');
}

function lagnaSignIndex(chart) {
  if (Number.isInteger(chart?.lagna?.signIndex) &&
      chart.lagna.signIndex >= 0 && chart.lagna.signIndex < 12) return chart.lagna.signIndex;
  if (chart?.lagna?.sign && SIGN_NAMES.includes(chart.lagna.sign)) return SIGN_NAMES.indexOf(chart.lagna.sign);
  if (Number.isFinite(chart?.lagna?.longitude)) return Math.floor((((chart.lagna.longitude % 360) + 360) % 360) / 30);
  throw new RangeError('Ashtakavarga requires a valid natal Lagna sign.');
}

export function buildAshtakavarga(chart) {
  if (!chart || !Array.isArray(chart.planets)) throw new TypeError('A calculated natal chart is required for Ashtakavarga.');
  const signByContributor = {
    Sun:signIndexOfPlanet(chart,'Sun'),
    Moon:signIndexOfPlanet(chart,'Moon'),
    Mars:signIndexOfPlanet(chart,'Mars'),
    Mercury:signIndexOfPlanet(chart,'Mercury'),
    Jupiter:signIndexOfPlanet(chart,'Jupiter'),
    Venus:signIndexOfPlanet(chart,'Venus'),
    Saturn:signIndexOfPlanet(chart,'Saturn'),
    Lagna:lagnaSignIndex(chart)
  };

  const bhinna = {};
  const totals = {};
  for (const planet of PLANETS) {
    const points = Array(12).fill(0);
    const rows = BAV_POSITIONS[planet];
    if (rows.length !== CONTRIBUTORS.length) throw new Error('Invalid BAV contributor table for ' + planet + '.');
    for (let contributorIndex = 0; contributorIndex < CONTRIBUTORS.length; contributorIndex++) {
      const contributor = CONTRIBUTORS[contributorIndex];
      const origin = signByContributor[contributor];
      for (const housePosition of rows[contributorIndex]) {
        if (!Number.isInteger(housePosition) || housePosition < 1 || housePosition > 12) {
          throw new Error('Invalid Ashtakavarga house position for ' + planet + '/' + contributor + '.');
        }
        points[mod12(origin + housePosition - 1)] += 1;
      }
    }
    const total = points.reduce((sum,value)=>sum+value,0);
    if (total !== EXPECTED_TOTALS[planet]) {
      throw new Error('BAV invariant failed for ' + planet + ': expected ' + EXPECTED_TOTALS[planet] + ', got ' + total + '.');
    }
    bhinna[planet] = points;
    totals[planet] = total;
  }

  const sarva = Array.from({length:12},(_,signIndex)=>
    PLANETS.reduce((sum,planet)=>sum+bhinna[planet][signIndex],0)
  );
  const grandTotal = sarva.reduce((sum,value)=>sum+value,0);
  if (grandTotal !== 337) throw new Error('Sarvashtakavarga invariant failed: expected 337 total bindus, got ' + grandTotal + '.');

  return {
    method:'Parashari Bhinna-Ashtakavarga (7 grahas × 8 contributors) and Sarvashtakavarga',
    referenceSigns:{...signByContributor},
    contributors:[...CONTRIBUTORS],
    bhinna,
    planetTotals:totals,
    sarvashtakavarga:sarva,
    totalBindus:grandTotal,
    signNames:[...SIGN_NAMES],
    limitations:[
      'Raw BAV and SAV bindus only; no Trikona Shodhana or Ekadhipatya Shodhana.',
      'No Sodhya Pinda, Kakshya or Vedha reduction has been applied.',
      'Bindu counts are not standalone event verdicts or calibrated probabilities.'
    ]
  };
}

export function getAshtakavargaTransitStrength(ashtakavarga, planet, sign) {
  const signIndex = typeof sign === 'number'
    ? (Number.isInteger(sign) && sign >= 0 && sign < 12 ? sign : null)
    : SIGN_NAMES.indexOf(sign);
  if (signIndex === null || signIndex < 0) throw new RangeError('A valid transit sign is required.');
  const bhinna = ashtakavarga?.bhinna?.[planet];
  const bindus = Array.isArray(bhinna) ? bhinna[signIndex] : null;
  const sarvaBindus = ashtakavarga?.sarvashtakavarga?.[signIndex];
  return {
    planet,
    sign:SIGN_NAMES[signIndex],
    bhinnaBindus:Number.isInteger(bindus) ? bindus : null,
    sarvaBindus:Number.isInteger(sarvaBindus) ? sarvaBindus : null,
    source:'v2-parashari-ashtakavarga-raw'
  };
}

export { BAV_POSITIONS, EXPECTED_TOTALS, CONTRIBUTORS as ASHTAKAVARGA_CONTRIBUTORS, SIGN_NAMES as ASHTAKAVARGA_SIGN_NAMES };
