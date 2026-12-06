const TA_TO_EN = Object.freeze({
  'வக்கிர ஸ்தம்பனம் · வக்கிரத் தொடக்கம்': 'Vakra-stambhana · Retrograde Start',
  'மார்கி ஸ்தம்பனம் · வக்கிர முடிவு': 'Margi-stambhana · Retrograde End',
  'அதிவக்கிரம் · அதிகபட்ச பின்னோக்கிய வேகம்': 'Ativakra · Maximum Retrograde Speed',
  'அஸ்தமனம் தொடக்கம்': 'Combustion Start',
  'அஸ்தமனம் முடிவு': 'Combustion End',
  'அதிசாரத் தொடக்கம்': 'Atichara Start',
  'அதிசார முடிவு': 'Atichara End',
  'வக்கிரத் தொடக்கம்': 'Retrograde Start',
  'வக்கிர முடிவு': 'Retrograde End',
  'மார்கி ஸ்தம்பனம்': 'Margi-stambhana',
  'வக்கிர ஸ்தம்பனம்': 'Vakra-stambhana',
  'சுப கோச்சாரம் தொடக்கம்': 'Favourable Transit Start',
  'சுப கோச்சாரம் முடிவு': 'Favourable Transit End'
});
const EN_TO_TA = Object.freeze(Object.fromEntries(
  Object.entries(TA_TO_EN).map(([tamil, english]) => [english, tamil])
));

export function localizeTransitEventLabel(value, language = 'en') {
  const label = String(value ?? '').trim();
  if (language === 'ta') {
    if (EN_TO_TA[label]) return EN_TO_TA[label];
    return label
      .replace(/அதி\\s*Retrograde/gi, 'அதிவக்கிரம்')
      .replace(/\\bAtivakra\\b/gi, 'அதிவக்கிரம்')
      .replace(/\\bAtichara\\b/gi, 'அதிசாரம்')
      .replace(/\\bCombustion\\b/gi, 'அஸ்தமனம்')
      .replace(/\\bRetrograde\\b/gi, 'வக்கிரம்')
      .replace(/\\bStart\\b/gi, 'தொடக்கம்')
      .replace(/\\bEnd\\b/gi, 'முடிவு')
      .replace(/\\bFavourable Transit\\b/gi, 'சுப கோச்சாரம்')
      .replace(/\\bHouse\\b/gi, 'இடம்');
  }
  if (TA_TO_EN[label]) return TA_TO_EN[label];
  return label
    .replace(/அதி\\s*Retrograde/gi, 'Ativakra')
    .replace(/அதிவக்கிரம்/gi, 'Ativakra')
    .replace(/அதிகபட்ச பின்னோக்கிய வேகம்/gi, 'Maximum Retrograde Speed')
    .replace(/அதிசார\\s*(தொடக்கம்|முடிவு|Start|End)/gi, (_, edge) => 'Atichara ' + (edge === 'தொடக்கம்' || edge === 'Start' ? 'Start' : 'End'))
    .replace(/அஸ்தமனம்\\s*(தொடக்கம்|முடிவு|Start|End)/gi, (_, edge) => 'Combustion ' + (edge === 'தொடக்கம்' || edge === 'Start' ? 'Start' : 'End'))
    .replace(/வக்கிர ஸ்தம்பனம்/gi, 'Vakra-stambhana')
    .replace(/மார்கி ஸ்தம்பனம்/gi, 'Margi-stambhana')
    .replace(/வக்கிரத் தொடக்கம்/gi, 'Retrograde Start')
    .replace(/வக்கிர முடிவு/gi, 'Retrograde End')
    .replace(/சுப கோச்சாரம்\\s*(தொடக்கம்|முடிவு|Start|End)/gi, (_, edge) => 'Favourable Transit ' + (edge === 'தொடக்கம்' || edge === 'Start' ? 'Start' : 'End'))
    .replace(/அதிசாரம்/gi, 'Atichara')
    .replace(/அஸ்தமனம்/gi, 'Combustion')
    .replace(/வக்கிரம்/gi, 'Retrograde');
}

export function sortTransitEvents(events) {
  return (Array.isArray(events) ? events : [])
    .map((event, index) => ({ event, index }))
    .sort((a, b) => {
      const delta = Number(a.event?.timestamp) - Number(b.event?.timestamp);
      return Number.isFinite(delta) && delta !== 0 ? delta : a.index - b.index;
    })
    .map(entry => entry.event);
}
