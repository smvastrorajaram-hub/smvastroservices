import { DOMAIN_DEFINITIONS } from './domains.mjs';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const INTERNAL_META_RE = /(?:அழுத்தம்|மனஅழுத்தம்|இந்தத்? துறை|இந்தத்? பகுதியில்|இந்தத்? துறையில்|ஆதாரம்|ஆதாரங்கள்|ஆதார விளக்கம்|சான்று|கிடைத்த ஆதார|வழங்கப்பட்ட ஆதார|தகவல் போதவில்லை|தகவல் இல்லை|ஆதரவு சுட்டிகள்|சவால் சுட்டிகள்|கலப்பு அமைப்பு|கிரகம்|பாவம்|தசா|கோச்சாரம்|நவாம்சம்|தசாம்சம்|ராசி|லக்னம்|நட்சத்திரம்|evidence|confidence|supportive signals|pressure signals|rule\s*id|score formula|provenance|v1 domain|no validated|not supplied|not available|insufficient evidence|insufficient data|missing data|no data|data unavailable|not enough (?:data|information)|planetary justification|house justification|\b(?:pressure|this domain|this sector|this field|sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu|planet|house|bhava|rasi|lagna|nakshatra|dasha|antardasha|pratyantardasha|mahadasha|transit|varga|navamsa|dasamsa|shadbala|ashtakavarga)\b|\bD(?:1|2|3|4|7|9|10|12|20|24|30)\b)/i;

function cleanText(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text || INTERNAL_META_RE.test(text)) return null;
  return text;
}

function localizedPair(value) {
  if (!value || typeof value !== 'object') return null;
  const ta = cleanText(value.ta);
  const en = cleanText(value.en);
  return ta && en ? { ta, en } : null;
}

function validDate(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function publicTimeWindows(windows) {
  if (!Array.isArray(windows)) return [];
  return windows.flatMap(window => {
    if (!window || !validDate(window.start) || !validDate(window.end) || window.start > window.end) return [];
    const result = { start: window.start, end: window.end };
    const label = localizedPair(window.label);
    if (label) result.label = label;
    return [result];
  });
}

/**
 * Render parent-level domain summaries separately from individual events.
 * Domain summaries are also gated and allow-listed; internal chart analysis
 * and evidence are never copied into this customer-facing object.
 */
export function buildBilingualDomainNarrative(items = []) {
  if (!Array.isArray(items)) return [];
  const out = [];
  const seen = new Set();
  for (const item of items) {
    const domain = DOMAIN_DEFINITIONS.find(value=>value.id===item?.domain);
    if (!domain) continue;
    const prediction = localizedPair(item.prediction);
    if (!prediction) continue;
    const practicalGuidance = localizedPair(item.practicalGuidance);
    const signature = [domain.id,prediction.ta,prediction.en].join('|').toLocaleLowerCase();
    if (seen.has(signature)) continue;
    seen.add(signature);
    const entry = {
      domain:domain.id,
      domainTitle:{ta:domain.ta,en:domain.en},
      title:{ta:domain.ta,en:domain.en},
      prediction
    };
    if (practicalGuidance) entry.practicalGuidance = practicalGuidance;
    out.push(entry);
  }
  return out;
}

/**
 * Render only event-specific predictions that have explicitly passed the
 * internal publication gate. Domain scores, evidence and general timing
 * windows are intentionally not translated into customer-facing prose.
 *
 * Expected internal event shape:
 * {
 *   readyForReport: true,
 *   title: { ta, en },
 *   prediction: { ta, en },
 *   timeWindows?: [{ start, end, label?: { ta, en } }],
 *   practicalGuidance?: { ta, en },
 *   ...internal fields (never copied to the returned object)
 * }
 */
export function buildBilingualNarrative(assessments = []) {
  if (!Array.isArray(assessments)) return [];

  const rows = [];
  const seenClaims = new Set();
  for (const assessment of assessments) {
    const domain = DOMAIN_DEFINITIONS.find(item => item.id === assessment?.domain);
    if (!domain || !Array.isArray(assessment.eventPredictions)) continue;

    for (const event of assessment.eventPredictions) {
      if (!event || event.readyForReport !== true) continue;

      const title = localizedPair(event.title);
      const prediction = localizedPair(event.prediction);
      if (!title || !prediction) continue;

      const timeWindows = publicTimeWindows(event.timeWindows);
      const signature = [
        title.ta, title.en, prediction.ta, prediction.en,
        timeWindows.map(window => window.start + '|' + window.end).join(',')
      ].join('|').toLocaleLowerCase();
      if (seenClaims.has(signature)) continue;
      seenClaims.add(signature);

      const entry = {
        domain: domain.id,
        domainTitle: { ta: domain.ta, en: domain.en },
        title,
        prediction
      };
      if (timeWindows.length) entry.timeWindows = timeWindows;

      const practicalGuidance = localizedPair(event.practicalGuidance);
      if (practicalGuidance) entry.practicalGuidance = practicalGuidance;

      rows.push(entry);
    }
  }

  return rows;
}
