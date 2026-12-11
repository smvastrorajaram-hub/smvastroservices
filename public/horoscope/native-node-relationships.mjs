// Native Android HOROSCOPE relationship convention for Rahu and Ketu.
// Based on the separate node note in the Santhanam BPHS edition.
// Keep this native-only so the website/PWA calculation path is unchanged.
const SIGN_LORDS = Object.freeze([
  'செவ்வாய்', 'சுக்கிரன்', 'புதன்', 'சந்திரன்',
  'சூரியன்', 'புதன்', 'சுக்கிரன்', 'செவ்வாய்',
  'குரு', 'சனி', 'சனி', 'குரு'
]);

const NODE_RELATIONSHIPS = Object.freeze({
  'ராகு': Object.freeze({
    friends: Object.freeze(['குரு', 'சுக்கிரன்', 'சனி']),
    enemies: Object.freeze(['சூரியன்', 'சந்திரன்', 'செவ்வாய்'])
  }),
  'கேது': Object.freeze({
    friends: Object.freeze(['செவ்வாய்', 'சுக்கிரன்', 'சனி']),
    enemies: Object.freeze(['சூரியன்', 'சந்திரன்'])
  })
});

export function classifyNativeNodeRelationship(planetName, longitude) {
  const rule = NODE_RELATIONSHIPS[planetName];
  if (!rule || longitude === null || longitude === undefined || longitude === '') return null;

  const value = Number(longitude);
  if (!Number.isFinite(value)) return null;

  const normalized = ((value % 360) + 360) % 360;
  const signIndex = Math.floor(normalized / 30);
  const signLord = SIGN_LORDS[signIndex];

  if (rule.friends.includes(signLord)) return 'நட்பு';
  if (rule.enemies.includes(signLord)) return 'பகை';
  return 'நடுநிலை';
}

export function applyNativeNodeRelationships(chart) {
  if (!chart || !Array.isArray(chart.planets)) return chart;

  for (const planet of chart.planets) {
    if (!planet || typeof planet !== 'object') continue;
    const relationship = classifyNativeNodeRelationship(planet.name, planet.longitude);
    if (relationship === null) continue;

    const previousStrength = planet.strength && typeof planet.strength === 'object'
      ? planet.strength
      : {};
    planet.strength = {...previousStrength, relationship};
  }
  return chart;
}
