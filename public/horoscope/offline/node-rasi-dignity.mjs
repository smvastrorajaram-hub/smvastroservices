// Shared Rasi dignity model for Rahu and Ketu.
// Scheme: BPHS Ch. 47, vv. 35-37. When a node has more than one
// traditional designation in a sign (Ketu in Scorpio: exalted + own),
// expose one primary status using this precedence:
// Exaltation > Moolatrikona > Own sign > sign-lord relationship.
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
    exaltedSign: 1,       // Taurus
    moolatrikonaSign: 2,  // Gemini
    ownSigns: Object.freeze([10]), // Aquarius
    friends: Object.freeze(['குரு', 'சுக்கிரன்', 'சனி']),
    enemies: Object.freeze(['சூரியன்', 'சந்திரன்', 'செவ்வாய்'])
  }),
  'கேது': Object.freeze({
    exaltedSign: 7,       // Scorpio
    moolatrikonaSign: 8,  // Sagittarius
    ownSigns: Object.freeze([7]), // Scorpio (BPHS also names Scorpio as exaltation)
    friends: Object.freeze(['செவ்வாய்', 'சுக்கிரன்', 'சனி']),
    enemies: Object.freeze(['சூரியன்', 'சந்திரன்'])
  })
});

export function classifyNodeRasiDignity(planetName, longitude) {
  const name = NODE_ALIASES[String(planetName || '').trim()];
  const rule = NODE_RULES[name];
  if (!rule || longitude === null || longitude === undefined || longitude === '') return null;

  const value = Number(longitude);
  if (!Number.isFinite(value)) return null;

  const normalized = ((value % 360) + 360) % 360;
  const signIndex = Math.floor(normalized / 30);
  const signLord = SIGN_LORDS[signIndex];

  let relationship = 'நடுநிலை';
  if (rule.friends.includes(signLord)) relationship = 'நட்பு';
  else if (rule.enemies.includes(signLord)) relationship = 'பகை';

  const exalted = signIndex === rule.exaltedSign;
  const moolatrikona = signIndex === rule.moolatrikonaSign;
  const ownSign = rule.ownSigns.includes(signIndex);

  // One primary Rasi-status label only. In Scorpio, Ketu is also a
  // BPHS own-sign placement, but the single displayed label is "உச்சம்".
  const dignity = exalted ? 'உச்ச ராசி'
    : moolatrikona ? 'மூலத்திரிகோணம்'
    : ownSign ? 'சுய ராசி'
    : 'நடுநிலை';

  const primaryStatus = exalted ? 'உச்சம்'
    : moolatrikona ? 'மூலத்திரிகோணம்'
    : ownSign ? 'ஆட்சி'
    : relationship;

  return {
    signIndex,
    signLord,
    dignity,
    relationship,
    primaryStatus,
    exalted,
    ownSign,
    moolatrikona
  };
}
