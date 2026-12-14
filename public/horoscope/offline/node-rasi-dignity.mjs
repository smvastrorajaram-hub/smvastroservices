// Shared Rahu/Ketu Rasi dignity model for Website, PWA and Native Android.
// Convention: BPHS, Chapter 47, verses 35–37, with the node natural-friendship
// note in the Santhanam edition. Other classical texts preserve variant schemes;
// keep this selected convention explicit rather than blending incompatible lists.
const SIGN_LORDS = Object.freeze([
  'செவ்வாய்', 'சுக்கிரன்', 'புதன்', 'சந்திரன்',
  'சூரியன்', 'புதன்', 'சுக்கிரன்', 'செவ்வாய்',
  'குரு', 'சனி', 'சனி', 'குரு'
]);

const NODE_ALIASES = Object.freeze({
  'ராகு': 'ராகு', Rahu: 'ராகு',
  'கேது': 'கேது', Ketu: 'கேது'
});

const NODE_RULES = Object.freeze({
  'ராகு': Object.freeze({
    exaltedSign: 1,
    debilitatedSign: 7,
    moolatrikonaSign: 2,
    ownSigns: Object.freeze([10]),
    friends: Object.freeze(['குரு', 'சுக்கிரன்', 'சனி']),
    enemies: Object.freeze(['சூரியன்', 'சந்திரன்', 'செவ்வாய்'])
  }),
  'கேது': Object.freeze({
    exaltedSign: 7,
    debilitatedSign: 1,
    moolatrikonaSign: 8,
    ownSigns: Object.freeze([7]),
    friends: Object.freeze(['செவ்வாய்', 'சுக்கிரன்', 'சனி']),
    enemies: Object.freeze(['சூரியன்', 'சந்திரன்'])
  })
});

const CLASSICAL_GRAHAS = Object.freeze([
  'சூரியன்', 'சந்திரன்', 'செவ்வாய்', 'புதன்', 'குரு', 'சுக்கிரன்', 'சனி'
]);

/**
 * Directional natural friendship of Rahu/Ketu in the Santhanam BPHS
 * commentary. This is intentionally node -> classical graha only; it does
 * not invent the reverse classical-graha -> node relationship.
 */
export function nodeNaturalRelationships(planetName) {
  const name = NODE_ALIASES[String(planetName || '').trim()];
  const rule = NODE_RULES[name];
  if (!rule) return null;
  const relationships = {};
  for (const graha of CLASSICAL_GRAHAS) {
    relationships[graha] = rule.friends.includes(graha) ? 'friend'
      : rule.enemies.includes(graha) ? 'enemy' : 'neutral';
  }
  return relationships;
}

export function classifyNodeRasiDignity(planetName, longitude) {
  const name = NODE_ALIASES[String(planetName || '').trim()];
  const rule = NODE_RULES[name];
  if (!rule || longitude === null || longitude === undefined || longitude === '') return null;

  const value = Number(longitude);
  if (!Number.isFinite(value)) return null;

  const normalized = ((value % 360) + 360) % 360;
  const signIndex = Math.floor(normalized / 30);
  const signLord = SIGN_LORDS[signIndex];

  let relationship = 'சமம்';
  if (rule.friends.includes(signLord)) relationship = 'நட்பு';
  else if (rule.enemies.includes(signLord)) relationship = 'பகை';
  else if (rule.ownSigns.includes(signIndex)) relationship = 'ஆட்சி';

  const exalted = signIndex === rule.exaltedSign;
  const debilitated = signIndex === rule.debilitatedSign;
  const moolatrikona = signIndex === rule.moolatrikonaSign;
  const ownSign = rule.ownSigns.includes(signIndex);

  // Keep all independent flags. Ketu in Scorpio is both exalted and own;
  // the main report label is exaltation and the additional label is own sign.
  const dignity = exalted ? 'உச்ச ராசி'
    : debilitated ? 'நீச ராசி'
    : moolatrikona ? 'மூலத்திரிகோணம்'
    : ownSign ? 'ஆட்சி'
    : 'சமம்';

  const primaryStatus = exalted ? 'உச்சம்'
    : debilitated ? 'நீசம்'
    : moolatrikona ? 'மூலத்திரிகோணம்'
    : ownSign ? 'ஆட்சி'
    : relationship;

  const additionalStatuses = exalted && ownSign ? ['ஆட்சி'] : [];

  return {
    scheme: 'BPHS-Santhanam',
    signIndex,
    signLord,
    dignity,
    relationship,
    primaryStatus,
    additionalStatuses,
    exalted,
    debilitated,
    ownSign,
    moolatrikona
  };
}
