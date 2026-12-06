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
  return language === 'ta' ? (EN_TO_TA[label] || label) : (TA_TO_EN[label] || label);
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
