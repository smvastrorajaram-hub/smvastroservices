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
  const audit = new Map((result.domainNarrativeAudit || []).map(item => [item.domain,item]));
  const summaryCount = DOMAIN_DEFINITIONS.filter(domain => summaries.has(domain.id) && !(events.get(domain.id) || []).length).length;
  const eventCount = (result.narrative || []).length;
  const eventTotal = Array.isArray(result.interpretationAudit?.eventRuleReview)
    ? result.interpretationAudit.eventRuleReview.length : EVENT_RULES.length;
  const coverageText = lang === 'ta'
    ? DOMAIN_DEFINITIONS.length + ' வாழ்க்கைப் பிரிவுகள் ஆய்வு செய்யப்பட்டன; ' + summaryCount + ' பிரிவுகளுக்கு தனிப்பட்ட சுருக்கம் வெளியிடப்பட்டது; ' + eventCount + '/' + eventTotal + ' நிகழ்வு வகைகளுக்கு V2 விதி-ஆதார gate அனுமதி அளித்தது.'
    : DOMAIN_DEFINITIONS.length + ' life domains were assessed; ' + summaryCount + ' received a domain summary; ' + eventCount + ' of ' + eventTotal + ' event classes passed the V2 evidence gate.';
  const disclaimer = lang === 'ta'
    ? 'V2 விதிகள் இன்னும் நிபுணர் மதிப்பாய்வு மற்றும் நிகழ்வு-விளைவு சரிபார்ப்புக்காக காத்திருக்கின்றன. இவை நிகழ்வு உறுதி, probability அல்லது மருத்துவ/சட்ட/நிதி ஆலோசனை அல்ல. போதுமான D1 + தேவையான Varga ஆதாரம் இல்லாத இடங்களில் V2 கணிப்பை வெளியிடாது.'
    : 'V2 rules still require qualified review and outcome-based validation. These statements are not event guarantees, calibrated probabilities, or medical, legal or financial advice. V2 withholds predictions when required D1 and Varga evidence is insufficient.';
  const timingNote = lang === 'ta'
    ? 'காட்டப்படும் தேதிகள், கிடைத்த V1 Swiss transit timeline மற்றும் உண்மையான தசா காலங்களின் date-level overlap மட்டுமே; அவை நிகழ்வு நடைபெறும் உறுதியான தேதிகள் அல்ல.'
    : 'Displayed dates are date-level overlaps between the supplied V1 Swiss transit timeline and available Dasha periods; they are not guaranteed event dates.';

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
    (lang === 'ta' ? 'Prediction Engine V2 அறிக்கை' : 'Prediction Engine V2 report') + '">' +
    '<header class="smv-pv2-header"><p class="smv-pv2-kicker">SMV ASTRO · ' +
    (lang === 'ta' ? 'முன்னோட்டம்' : 'PREVIEW') + ' · V2</p><h3>' +
    (lang === 'ta' ? 'ஆழமான வாழ்க்கைப் பலன் — Prediction Engine V2' : 'Deep Life Predictions — Prediction Engine V2') +
    '</h3><p>' + escapeHtml(coverageText) + '</p><p class="smv-pv2-disclaimer">' +
    escapeHtml(disclaimer) + '</p><p class="smv-pv2-timing-note">' +
    escapeHtml(timingNote) + '</p></header><div class="smv-pv2-domain-list">' +
    domainHtml + '</div></section>';
}
