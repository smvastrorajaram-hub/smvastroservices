import { DOMAIN_DEFINITIONS } from './domains.mjs';
import { EVENT_RULES } from './event-catalog.mjs';

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[char]);
const localized = (pair, language) => {
  if (!pair || typeof pair !== 'object') return '';
  return String(pair[language] ?? pair.en ?? pair.ta ?? '').trim();
};

/** Build the public bilingual Section-X view; internal chart evidence never leaves this function. */
export function buildPredictionV2ReportHtml(result, language = 'ta') {
  if (!result || result.ok !== true || !Array.isArray(result.domains)) {
    throw new TypeError('A completed Prediction Engine V2 result is required.');
  }
  const lang = language === 'en' ? 'en' : 'ta';
  const summaries = new Map((result.domainNarrative || []).map(item => [item.domain,item]));
  const events = new Map();
  for (const item of result.narrative || []) {
    if (!events.has(item.domain)) events.set(item.domain,[]);
    events.get(item.domain).push(item);
  }
  const domainHtml = DOMAIN_DEFINITIONS.flatMap(domain => {
    const title = escapeHtml(domain[lang] || domain.en);
    const rows = events.get(domain.id) || [];
    // Event-level copy replaces the broader parent summary to avoid repetition.
    const summary = rows.length ? null : summaries.get(domain.id);
    if (!summary && !rows.length) return [];
    let summaryHtml = '';
    if (summary) {
      summaryHtml += '<div class="smv-pv2-domain-summary"><p>' +
        escapeHtml(localized(summary.prediction,lang)) + '</p>';
      if (summary.practicalGuidance) {
        summaryHtml += '<p class="smv-pv2-guidance"><strong>' +
          (lang === 'ta' ? 'நடைமுறை வழிகாட்டல்' : 'Practical guidance') +
          ':</strong> ' + escapeHtml(localized(summary.practicalGuidance,lang)) + '</p>';
      }
      summaryHtml += '</div>';
    }
    let eventHtml = '';
    if (rows.length) {
      eventHtml += '<div class="smv-pv2-events"><h5>' +
        (lang === 'ta' ? 'நிகழ்வு சார்ந்த கணிப்புகள்' : 'Event-specific assessments') +
        '</h5>';
      for (const item of rows) {
        const windows = Array.isArray(item.timeWindows) ? item.timeWindows : [];
        let timing = '';
        if (windows.length) {
          timing = '<p class="smv-pv2-timing"><strong>' +
            (lang === 'ta' ? 'தசா–கோச்சார ஒத்திசைவு காலம்' : 'Dasha–transit overlap') +
            ':</strong> ' + windows.map(w => escapeHtml(w.start) + ' – ' + escapeHtml(w.end)).join('; ') + '</p>';
        }
        eventHtml += '<article class="smv-pv2-event"><h6>' +
          escapeHtml(localized(item.title,lang)) + '</h6><p>' +
          escapeHtml(localized(item.prediction,lang)) + '</p>';
        if (item.practicalGuidance) {
          eventHtml += '<p class="smv-pv2-guidance"><strong>' +
            (lang === 'ta' ? 'நடைமுறை வழிகாட்டல்' : 'Practical guidance') +
            ':</strong> ' + escapeHtml(localized(item.practicalGuidance,lang)) + '</p>';
        }
        // Show only validated, event-specific Dasha/transit intersections.
        eventHtml += timing + '</article>';
      }
      eventHtml += '</div>';
    }
    return ['<article class="smv-pv2-domain" data-domain="' + escapeHtml(domain.id) + '">' +
      '<h4>' + title + '</h4>' + summaryHtml + eventHtml + '</article>'];
  }).join('');

  return '<section class="smv-prediction-v2-report" data-smv-prediction-v2-ready="1" aria-label="' +
    (lang === 'ta' ? 'வாழ்க்கைப் பலன் அறிக்கை' : 'Life prediction report') + '">' +
    '<div class="smv-pv2-domain-list">' + domainHtml + '</div></section>';
}
