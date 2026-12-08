import { DOMAIN_DEFINITIONS } from './domains.mjs';

const round2 = value => Math.round(value * 100) / 100;
const distinct = values => new Set(values.filter(Boolean)).size;

function confidenceFor(items) {
  const directional = items.filter(item => ['support', 'pressure', 'mixed'].includes(item.polarity));
  const sourceCount = distinct(items.map(item => item.source));
  const chartCount = distinct(items.map(item => item.chart).filter(Boolean));
  // This is evidence coverage, not a calibrated event probability or accuracy score.
  if (directional.length >= 4 && sourceCount >= 3 && (chartCount >= 2 || sourceCount >= 4)) return 'Strong';
  if (directional.length >= 2 && sourceCount >= 2) return 'Moderate';
  return 'Insufficient evidence';
}

export function scoreDomainEvidence(evidence) {
  return DOMAIN_DEFINITIONS.map(domain => {
    const items = evidence.filter(item => item.domain === domain.id);
    const support = round2(items.filter(item => item.polarity === 'support').reduce((sum, item) => sum + item.weight, 0));
    const pressure = round2(items.filter(item => item.polarity === 'pressure').reduce((sum, item) => sum + item.weight, 0));
    const mixed = items.filter(item => item.polarity === 'mixed').length;
    const activation = items.filter(item => item.polarity === 'neutral' && item.weight > 0).length;
    const directionalCount = items.filter(item => ['support', 'pressure', 'mixed'].includes(item.polarity)).length;
    let direction = 'unresolved';
    if (support > 0 && pressure === 0 && mixed === 0) direction = 'supportive-signals';
    else if (pressure > 0 && support === 0 && mixed === 0) direction = 'challenging-signals';
    else if (support > 0 && pressure > 0) direction = 'mixed-signals';
    else if (mixed > 0) direction = 'mixed-signals';
    return {
      domain: domain.id,
      supportScore: support,
      pressureScore: pressure,
      balance: round2(support - pressure),
      activationCount: activation,
      evidenceCount: items.length,
      directionalEvidenceCount: directionalCount,
      confidence: confidenceFor(items),
      direction: direction,
      sources: [...new Set(items.map(item => item.source))],
      supporting: items.filter(item => item.polarity === 'support'),
      challenging: items.filter(item => item.polarity === 'pressure'),
      mixed: items.filter(item => item.polarity === 'mixed'),
      neutral: items.filter(item => item.polarity === 'neutral')
    };
  });
}

export function summarizeAssessment(assessments) {
  return {
    domainCount: assessments.length,
    domainsWithSomeEvidence: assessments.filter(item => item.evidenceCount > 0).length,
    strongEvidenceCoverage: assessments.filter(item => item.confidence === 'Strong').length,
    moderateEvidenceCoverage: assessments.filter(item => item.confidence === 'Moderate').length,
    insufficientEvidenceCoverage: assessments.filter(item => item.confidence === 'Insufficient evidence').length,
    note: 'Coverage labels describe the amount and diversity of supplied evidence; they are not event probabilities.'
  };
}
