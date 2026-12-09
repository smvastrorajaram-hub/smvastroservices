import { DOMAIN_DEFINITIONS } from './domains.mjs';
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const localized = (pair, language) => pair && typeof pair === 'object' ? String(pair[language] ?? pair.en ?? pair.ta ?? '').trim() : '';

/** Render authored customer-facing copy only; omit private chart evidence and audit fields. */
export function buildPredictionV2ReportHtml(result, language = 'ta') {
  if (!result || result.ok !== true || !Array.isArray(result.domains)) throw new TypeError('A completed Prediction Engine V2 result is required.');
  const lang = language === 'en' ? 'en' : 'ta';
  const summaries = new Map((result.domainNarrative || []).map(item => [item.domain,item]));
  const events = new Map();
  for (const item of result.narrative || []) { if (!events.has(item.domain)) events.set(item.domain,[]); events.get(item.domain).push(item); }
  const groups = DOMAIN_DEFINITIONS.map(domain => ({domain,summary:summaries.get(domain.id),rows:events.get(domain.id) || []}))
    .filter(group => Boolean(group.summary) || group.rows.length > 0);
  const body = groups.map(group => {
    const title = escapeHtml(group.domain[lang] || group.domain.en);
    let html = '<article class="smv-pv2-domain"><h4>' + title + '</h4>';
    if (group.summary) {
      html += '<p>' + escapeHtml(localized(group.summary.prediction,lang)) + '</p>';
      if (group.summary.practicalGuidance) html += '<p class="smv-pv2-guidance"><strong>' +
        (lang === 'ta' ? 'நடைமுறை வழிகாட்டல்' : 'Practical guidance') + ':</strong> ' + escapeHtml(localized(group.summary.practicalGuidance,lang)) + '</p>';
    }
    if (group.rows.length) {
      html += '<div class="smv-pv2-events"><h5>' + (lang === 'ta' ? 'நிகழ்வு சார்ந்த பலன்கள்' : 'Event-specific predictions') + '</h5>';
      for (const item of group.rows) {
        html += '<article class="smv-pv2-event"><h6>' + escapeHtml(localized(item.title,lang)) + '</h6><p>' + escapeHtml(localized(item.prediction,lang)) + '</p>';
        if (item.practicalGuidance) html += '<p class="smv-pv2-guidance"><strong>' + (lang === 'ta' ? 'நடைமுறை வழிகாட்டல்' : 'Practical guidance') + ':</strong> ' + escapeHtml(localized(item.practicalGuidance,lang)) + '</p>';
        const windows = Array.isArray(item.timeWindows) ? item.timeWindows : [];
        if (windows.length) html += '<p class="smv-pv2-timing"><strong>' + (lang === 'ta' ? 'காலவாய்ப்பு' : 'Time window') + ':</strong> ' + windows.map(w => escapeHtml(w.start) + ' – ' + escapeHtml(w.end)).join('; ') + '</p>';
        html += '</article>';
      }
      html += '</div>';
    }
    return html + '</article>';
  }).join('');
  const empty = lang === 'ta' ? 'இந்த அறிக்கைக்கான தனிப்பட்ட பலன் இம்முறை உருவாக்கப்படவில்லை.' : 'No individual prediction was generated for this report.';
  const disclaimer = lang === 'ta'
    ? 'இது சோதனை முன்னோட்டம் மட்டுமே. குறிப்பிடப்படும் நிகழ்வுகள் உறுதி செய்யப்பட்டவை அல்ல; காட்டப்படும் காலங்கள் உறுதியான நிகழ்வு தேதிகளோ சதவீத நிகழ்தகவுகளோ அல்ல.'
    : 'This is a test preview. Events are not guaranteed, and displayed periods are not guaranteed event dates or calibrated probabilities.';
  return '<section class="smv-prediction-v2-report" data-smv-prediction-v2-ready="1" aria-label="' +
    (lang === 'ta' ? 'புதிய வாழ்க்கைப் பலன் முன்னோட்டம்' : 'New life prediction preview') +
    '"><header class="smv-pv2-header"><p class="smv-pv2-kicker">SMV ASTRO · ' + (lang === 'ta' ? 'முன்னோட்டம்' : 'PREVIEW') + ' · V2</p><h3>' +
    (lang === 'ta' ? 'வாழ்க்கைப் பலன் — புதிய முன்னோட்டம்' : 'Life Predictions — New Preview') +
    '</h3><p class="smv-pv2-disclaimer">' + escapeHtml(disclaimer) + '</p></header><div class="smv-pv2-domain-list">' +
    (body || '<p class="smv-pv2-empty">' + escapeHtml(empty) + '</p>') + '</div></section>';
}
