/**
 * V2-owned divisional-chart transformations.
 * D2/D3/D4/D7/D9/D10/D12/D16/D20/D24/D27/D30/D40/D45/D60 follow the
 * independently tested SMV Parashari mapping table. D6 is an explicitly
 * labelled Narasimha Rao convention; it is not part of BPHS Shodasa Varga.
 */
export const VARGA_DIVISIONS = Object.freeze([2,3,4,6,7,9,10,12,16,20,24,27,30,40,45,60]);

export const VARGA_NAMES = Object.freeze({
  1: 'Rasi', 2: 'Hora', 3: 'Drekkana', 4: 'Chaturthamsa',
  6: 'Shashtamsa', 7: 'Saptamsa', 9: 'Navamsa', 10: 'Dasamsa',
  12: 'Dwadasamsa', 16: 'Shodasamsa', 20: 'Vimsamsa',
  24: 'Chaturvimsamsa', 27: 'Bhamsa', 30: 'Trimsamsa',
  40: 'Khavedamsa', 45: 'Akshavedamsa', 60: 'Shashtiamsa'
});

export const VARGA_METHODS = Object.freeze({
  parashari: 'BPHS I, Chapter 6 mapping; independently regression-tested against the repository Varga boundary oracle',
  D6: 'Narasimha Rao Shashtamsa convention: six 5-degree slices; odd signs count from Aries and even signs from Libra. This is a separate school convention, not one of the BPHS sixteen Vargas.'
});

const SIGN_NAMES = Object.freeze([
  'Aries','Taurus','Gemini','Cancer','Leo','Virgo',
  'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'
]);
const SIGN_LORDS = Object.freeze([
  'Mars','Venus','Mercury','Moon','Sun','Mercury',
  'Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'
]);
const mod12 = value => ((value % 12) + 12) % 12;
const norm360 = value => ((value % 360) + 360) % 360;

function splitLongitude(longitude) {
  const value = Number(longitude);
  if (!Number.isFinite(value) || value < 0 || value >= 360) {
    throw new RangeError('Varga calculation requires a sidereal longitude in [0, 360).');
  }
  const sign = Math.floor(value / 30);
  return { value, sign, degree: value - sign * 30, odd: sign % 2 === 0 };
}

function trimsamsaSegment(sign, degree) {
  const odd = sign % 2 === 0;
  const parts = odd
    ? [{end:5, sign:0}, {end:10, sign:10}, {end:18, sign:8}, {end:25, sign:2}, {end:30, sign:6}]
    : [{end:5, sign:1}, {end:12, sign:5}, {end:20, sign:11}, {end:25, sign:9}, {end:30, sign:7}];
  let start = 0;
  for (const part of parts) {
    if (degree < part.end) {
      const width = part.end - start;
      return {sign: part.sign, start, width};
    }
    start = part.end;
  }
  throw new RangeError('Trimsamsa degree is outside the natal sign.');
}

export function vargaSign(longitude, division) {
  const {sign:r, degree:x, odd} = splitLongitude(longitude);
  const d = Number(division);
  if (d === 1) return r;
  if (!VARGA_DIVISIONS.includes(d)) throw new RangeError('Unsupported Varga D' + d + '.');

  if (d === 2) return (odd ? [4,3] : [3,4])[Math.min(1, Math.floor(x / 15))];
  if (d === 3) return mod12(r + [0,4,8][Math.min(2, Math.floor(x / 10))]);
  if (d === 4) return mod12(r + [0,3,6,9][Math.min(3, Math.floor(x / 7.5))]);
  if (d === 6) {
    const part = Math.min(5, Math.floor(x / 5));
    return mod12((odd ? 0 : 6) + part);
  }
  if (d === 7) {
    const part = Math.min(6, Math.floor(x / (30 / 7)));
    return mod12((odd ? r : r + 6) + part);
  }
  if (d === 9) {
    const part = Math.min(8, Math.floor(x / (30 / 9)));
    const start = r % 3 === 0 ? r : r % 3 === 1 ? mod12(r + 8) : mod12(r + 4);
    return mod12(start + part);
  }
  if (d === 10) {
    const part = Math.min(9, Math.floor(x / 3));
    return mod12((odd ? r : mod12(r + 8)) + part);
  }
  if (d === 12) return mod12(r + Math.min(11, Math.floor(x / 2.5)));
  if (d === 16) {
    const part = Math.min(15, Math.floor(x / (30 / 16)));
    return mod12([0,4,8][r % 3] + part);
  }
  if (d === 20) {
    const part = Math.min(19, Math.floor(x / 1.5));
    return mod12([0,8,4,0][r % 4] + part);
  }
  if (d === 24) {
    const part = Math.min(23, Math.floor(x / 1.25));
    return mod12((odd ? 4 : 3) + part);
  }
  if (d === 27) {
    const part = Math.min(26, Math.floor(x / (30 / 27)));
    return mod12([0,3,6,9][r % 4] + part);
  }
  if (d === 30) return trimsamsaSegment(r, x).sign;
  if (d === 40) {
    const part = Math.min(39, Math.floor(x / 0.75));
    return mod12((odd ? 0 : 6) + part);
  }
  if (d === 45) {
    const part = Math.min(44, Math.floor(x / (2 / 3)));
    return mod12([0,4,8][r % 3] + part);
  }
  if (d === 60) {
    const part = Math.min(59, Math.floor(x / 0.5));
    return mod12(r + part);
  }
  return r;
}

export function vargaLongitude(longitude, division) {
  const {value, sign:r, degree:x} = splitLongitude(longitude);
  const d = Number(division);
  if (d === 1) return value;
  const targetSign = vargaSign(value, d);

  if (d === 30) {
    const segment = trimsamsaSegment(r, x);
    const local = ((x - segment.start) / segment.width) * 30;
    return norm360(segment.sign * 30 + local);
  }
  if (d === 6) {
    const part = Math.min(5, Math.floor(x / 5));
    const local = (x - part * 5) * 6;
    return norm360(targetSign * 30 + local);
  }

  const partSize = 30 / d;
  const part = Math.min(d - 1, Math.floor(x / partSize));
  const local = (x - part * partSize) * d;
  return norm360(targetSign * 30 + local);
}

export function buildVargaChart(natalPlanets, natalAscendantLongitude, division) {
  const d = Number(division);
  if (!VARGA_DIVISIONS.includes(d)) throw new RangeError('Unsupported Varga D' + d + '.');
  const lagnaLongitude = vargaLongitude(natalAscendantLongitude, d);
  const lagnaSign = vargaSign(natalAscendantLongitude, d);
  const planets = natalPlanets.map(planet => {
    const longitude = vargaLongitude(planet.longitude, d);
    const signIndex = vargaSign(planet.longitude, d);
    return {
      name: planet.name,
      longitude: Number(longitude.toFixed(8)),
      sign: SIGN_NAMES[signIndex],
      signIndex,
      house: mod12(signIndex - lagnaSign) + 1,
      natalLongitude: planet.longitude,
      speed: planet.speed ?? null,
      retrograde: planet.retrograde ?? null,
      polarity: 'neutral'
    };
  });

  const houses = Array.from({length:12}, (_, index) => {
    const number = index + 1;
    const signIndex = mod12(lagnaSign + index);
    const lord = SIGN_LORDS[signIndex];
    const lordPlanet = planets.find(planet => planet.name === lord);
    const occupants = planets.filter(planet => planet.house === number).map(planet => planet.name);
    return {
      number,
      sign: SIGN_NAMES[signIndex],
      lord,
      lordHouse: lordPlanet?.house ?? null,
      occupants,
      polarity: 'neutral'
    };
  });

  return {
    division: 'D' + d,
    name: VARGA_NAMES[d],
    method: d === 6 ? VARGA_METHODS.D6 : VARGA_METHODS.parashari,
    lagna: {
      longitude: Number(lagnaLongitude.toFixed(8)),
      sign: SIGN_NAMES[lagnaSign],
      signIndex: lagnaSign,
      house: 1
    },
    planets,
    houses,
    aspects: []
  };
}
