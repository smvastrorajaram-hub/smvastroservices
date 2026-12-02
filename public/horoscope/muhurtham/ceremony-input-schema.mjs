import { ONLINE_CEREMONY_EVENT_TYPES } from './online-ceremony-event-catalog.mjs';
/**
 * Ceremony-specific input contract for SMV ASTRO Muhurtham.
 *
 * This describes data needed to apply source-located rules. It is not itself
 * an auspiciousness rule-set. A field is required only where the cited source
 * actually depends on it; unresolved textual readings remain conditional or
 * pending and must not be silently activated.
 */
export const CEREMONY_INPUT_PROFILES = Object.freeze({
  vivaha: {
    status: 'partial-source-coverage',
    labelTa: 'திருமணம்',
    required: [
      { path: 'groom.isFirstBornSon', labelTa: 'மணமகன் முதற்பிறந்த ஆண் மகனா?', purpose: 'காலப்பிரகாசிகை XIV மற்றும் முஹூர்த்த சிந்தாமணி 6.14 ஆகியவற்றின் முதற்பிறந்த மகன் காலவிதிக் கிளையைத் தீர்மானிக்க', sourceIds: ['kp-14-1-vivaha', 'mc-6-14-vivaha-firstborn'], allowedValues: ['yes', 'no'] },
      { path: 'groom.birthNakshatra', labelTa: 'மணமகனின் பிறந்த நட்சத்திரம்', purpose: 'முதற்பிறந்த மணமகனுக்கான ஜன்ம நட்சத்திரத் தடையை மட்டும் மதிப்பிட; ஜாதகப் பொருத்தக் கணக்கில் இதன் முடிவு பயன்படுத்தப்படாது', sourceIds: ['kp-14-1-vivaha', 'mc-6-14-vivaha-firstborn'] },
      { path: 'bride.isFirstBornDaughter', labelTa: 'மணமகள் முதற்பிறந்த பெண் மகளா?', purpose: 'முஹூர்த்த சிந்தாமணி 6.14-இன் முதற்பிறந்த மகள் காலவிதிக் கிளையைத் தீர்மானிக்க', sourceIds: ['mc-6-14-vivaha-firstborn'], allowedValues: ['yes', 'no'] },
      { path: 'bride.birthNakshatra', labelTa: 'மணமகளின் பிறந்த நட்சத்திரம்', purpose: 'முதற்பிறந்த மணமகளுக்கான ஜன்ம நட்சத்திரத் தடையை மட்டும் மதிப்பிட; ஜாதகப் பொருத்தக் கணக்கில் இதன் முடிவு பயன்படுத்தப்படாது', sourceIds: ['mc-6-14-vivaha-firstborn'] },
      { path: 'bride.birthRasi', labelTa: 'மணமகளின் பிறந்த ராசி', purpose: 'காலப்பிரகாசிகை XIV-இல் மணமகளின் ஜன்ம ராசியிலிருந்து குரு கோச்சார இடத்தையும் தர்மசிந்துவில் குரு பலத்தையும் கணக்கிட', sourceIds: ['kp-14-vivaha-election', 'ds-3-69-guru-ravi-bala'] },
      { path: 'groom.birthRasi', labelTa: 'மணமகனின் பிறந்த ராசி', purpose: 'தர்மசிந்துவில் மணமகனின் ஜன்ம ராசியிலிருந்து சூரிய பலத்தையும் மார்த்தாண்டம் 4.30–4.32 ஜன்ம ராசி விதியையும் கணக்கிட; இது ஜாதகப் பொருத்த முடிவு அல்ல', sourceIds: ['ds-3-69-guru-ravi-bala', 'mm-ch4-vivaha-election'] },
      { path: 'bride.birthLagna', labelTa: 'மணமகளின் பிறந்த லக்னம்', purpose: 'முஹூர்த்த சிந்தாமணி 6.46–48 மற்றும் மார்த்தாண்டம் 4.30–4.32 ஜன்ம லக்னத்திலிருந்து எட்டாம் இட விதிகளை மதிப்பிட', sourceIds: ['mc-6-46-48-vivaha-muhurta', 'mm-ch4-vivaha-election'] },
      { path: 'groom.birthLagna', labelTa: 'மணமகனின் பிறந்த லக்னம்', purpose: 'முஹூர்த்த சிந்தாமணி 6.46–48 மற்றும் மார்த்தாண்டம் 4.30–4.32 ஜன்ம லக்னத்திலிருந்து எட்டாம் இட விதிகளை மதிப்பிட', sourceIds: ['mc-6-46-48-vivaha-muhurta', 'mm-ch4-vivaha-election'] }
    ],
    conditional: [],
    horoscopeMatching: {
      domain: 'marriage-compatibility',
      sourceIds: ['mc-6-21-vivaha-ashtakuta', 'mc-6-31-32-vivaha-bhakuta', 'mc-6-34-vivaha-nadi'],
      inputs: ['bride.birthNakshatra', 'groom.birthNakshatra', 'bride.birthRasi', 'groom.birthRasi'],
      status: 'separate-calculation-domain',
      note: 'அஷ்டகூடம், நாடி, பகூடம், ராசி/நட்சத்திரப் பொருத்தம் ஆகியவை தனி கணக்கீடு. இவற்றின் முடிவுகள் முகூர்த்த நேரச் சாளர விதிகளுக்குள் செலுத்தப்படக்கூடாது.'
    },
    calculation: [
      'candidate Panchanga: tithi, weekday, nakshatra, lunar month and solar sign/month',
      'marriage month basis: Nirṇaya Sindhu 1949 explicitly prescribes solar-month reckoning; Kālaprakāśikā and Dharmasindhu lunar-month exclusions/branches are calculated separately, never substituted with the solar month',
      'candidate Lagna and planetary positions for each time window',
      'Jupiter transit from bride Janma Rasi (Kālaprakāśikā XIV)',
      'first-born bride/groom birth-month, birth-tithi and birth-star comparison (Muhūrtacintāmaṇi 6.14)',
      'planetary rise/combustion windows and source-specific Lagna conditions',
      'separate horoscope-matching calculation; never imported into time-window evaluation'
    ],
    pending: [
      'Birth-month and birth-tithi comparisons in Muhūrtacintāmaṇi 6.14 require the bride/groom birth Panchanga to be calculated from birth date, time, location and UTC offset; current UI collects only birth nakshatra.',
      'Kālaprakāśikā XIV first-born-son birth-month and birth-day comparisons require birth Panchanga and are not yet calculated.',
      'Kālaprakāśikā XIV bride-age year branch, Jupiter transit from Janma Rasi, Venus/Jupiter rise and combustion windows, and full planetary-house combinations remain pending.',
      'Dharmasindhu 1888 §69 bride-Jupiter/groom-Sun bala houses are calculated, but shubha/remedy-required/nindita grading and required pūjā/Graha-yajña confirmation are not yet used for final eligibility.',
      'Dharmasindhu 1888 §75 month branches, Ghāta-candra, graha-in-Lagna and 21 mahādoṣas remain pending.',
      'Muhūrtacintāmaṇi 6.13 month exceptions/Hari-śayana, 6.41 Gandānta, 6.46–48 Janma-Lagna conditions and 6.55–57 nakshatra-vedha remain pending.',
      'Muhūrta Mārtaṇḍa Chapter 4 is evaluated as one unified runtime source, not separate 1907/1910 engines. Active per-window rules include marriage-star selection; malefic-star association and marriage-only vedha; bride/groom Janma-star, Janma-Rāśi and Janma-Lagna exclusions; Sun 14th-star; planetary ingress; Vishti; tithi/nakshatra/yoga and seasonal junctions; computable Gandānta; daytime Yamardha/Kulika/Kāla/Kaṇṭaka/Yamaghanta and specified daytime Muhurta segments; scaled Nakshatra-viṣa; Moon-Rāśi/Lagna-Navāṃśa and the v.31 minimum-five-good-planets test; and v.28 Kartari from Lagna and Moon with cancellation checks; v.29 conditional Pāta calculation; v.32 Hora-Lagna longitude (2 × Lagna − Sun), daytime planetary Hora and the mutual Lagna/Navāṃśa lord checks for both partners; v.33 seventh-from-Lagna/Moon affliction and explicit cancellations; v.34 graded planetary aspects. Six-varga placements (Rāśi, Hora, Drekkāṇa, Navāṃśa, Dvādaśāṃśa, Trimśāṃśa) are now assessed for the Lagna against நூலில் கூறிய நட்பு/சுபக் கிரக விதிகள், with the required minimum of four good Vargas. Remaining source/input-dependent branches: v.13 first-born/Jyeṣṭha/birth-month; v.14 upcoming malefic-star approach with no source-defined numeric threshold; v.16 Malwa-only Latta; v.17 six-month eclipse-star restriction; v.18 eclipse/utpata/comet windows; v.19 Chandāyudha/Ekargala; vv.24–27 full placement/cancellation and Bhava-cusp evaluation;  v.30 Janma-aṣṭama/7th-sign and Navāṃśa friendship;  v.32 nighttime Hora; v.33 exact Moon–Lagna sine/200 and 54 step (source transcription unclear); vv.36–37 traditional Lagna-time method; v.38 Godhuli exception. Unknown inputs remain not classified.',
      'The exact 1910 Khemraj Darśinī scan/OCR and commentary readings are not yet collated. This is a source-witness verification gap only; it does not create a separate 1910 runtime source, calculation path or year-specific filter.',
      'Nirṇaya Sindhu 1949 marriage passages beyond the located Uttarayana, solar-month and Ratnamālā nakshatra/weekday rules remain pending.',
      'Chapter XIII / Ashtakoota horoscope matching is not a time-window filter and is evaluated separately.'
    ]
  },
  namakarana: {
    status: 'source-located',
    labelTa: 'நாமகரணம்',
    required: [
      { path: 'child.birthDate', labelTa: 'குழந்தையின் பிறந்த தேதி', purpose: '11/12-ஆம் நாளைக் கணக்கிட', sourceIds: ['mc-5-11-namakarana'] }
    ],
    conditional: [
      { path: 'child.birthNakshatraPada', labelTa: 'பிறந்த நட்சத்திரம் / பாதம்', purpose: 'பெயரின் முதல் எழுத்து தொடர்பான மாற்றுப் பாடத்தைத் தனியாக மதிப்பிட; இன்னும் ஒப்பீடு நிலுவை', sourceIds: [], status: 'alternate-reading-pending' }
    ],
    calculation: ['candidate Panchanga: tithi, weekday, nakshatra'],
    pending: ['1906 scan verse 11 gives day/tithi/star election; a separate e-text maps name letters from birth-star pada. Do not combine these readings until edition concordance is complete.']
  },
  annaprasana: {
    status: 'source-located',
    labelTa: 'அன்னப்பிராசனம்',
    required: [
      { path: 'child.birthDate', labelTa: 'குழந்தையின் பிறந்த தேதி', purpose: 'ஏற்கெனவே உள்ள தமிழ் சூரிய மாதக் கணக்கீட்டில் பிறந்த மாதத்தை நிர்ணயிக்க', sourceIds: ['mc-5-17-annaprashana'] },
      { path: 'child.birthTime', labelTa: 'குழந்தையின் பிறந்த நேரம்', purpose: 'சூரிய உதயத்திற்கு முன் பிறந்திருந்தால் சரியான தமிழ் சூரிய நாளைத் தேர்ந்தெடுக்க', sourceIds: ['mc-5-17-annaprashana'] },
      { path: 'child.birthPlace', labelTa: 'குழந்தை பிறந்த இடம்', purpose: 'பிறந்த இடத்தின் அட்சரேகை, தீர்க்கரேகை, IANA நேர மண்டலம் மற்றும் அந்நாளின் UTC வேறுபாட்டை இடத் தேடலில் இருந்து பெற', sourceIds: ['mc-5-17-annaprashana'] },
      { path: 'child.birthNakshatra', labelTa: 'குழந்தையின் பிறந்த நட்சத்திரம்', purpose: 'ஜன்ம நட்சத்திரத்திலிருந்து கணக்கிடப்படும் இடங்களைச் சரிபார்க்க', sourceIds: ['mc-5-17-annaprashana'] },
      { path: 'tradition.monthParityConvention', labelTa: 'மூல உரையின் மாத விதிக் கிளை', purpose: 'மூல உரைப்படி ஆண் குழந்தைக்கான ஆறாம் மாதம் முதல் இரட்டை மாதங்கள் அல்லது பெண் குழந்தைக்கான ஐந்தாம் மாதம் முதல் ஒற்றை மாதங்கள் என்ற கிளையைத் தேர்வு செய்ய; குழந்தையின் பாலினத் தகவலைச் சேமிக்காது', sourceIds: ['mc-5-17-annaprashana'], allowedValues: ['boy-even-months-from-sixth', 'girl-odd-months-from-fifth'] }
    ],
    conditional: [],
    calculation: ['candidate Panchanga: tithi, weekday, nakshatra', 'candidate Lagna and planetary positions: Lagna, 8th house, 10th house'],
    pending: ['SMV ASTRO implementation convention selected: use the existing Thirukanitha Tamil solar-date calculation (Chithirai through Panguni), including its exact Lahiri solar ingress and local sunrise-based civil-date assignment. Count the birth Tamil solar month as month 1; calculate the event month from the same existing function. Birth time, birth coordinates and birth UTC offset are required to resolve pre-sunrise birth dates correctly. This is the selected SMV ASTRO calculation convention, not a claim that Muhurtacintamani 5.17 itself names Tamil month labels.', 'Confirm the precise interpretation of the janma-lagna / eighth-house compound against the printed commentary before enabling those checks.']
  },
  chudakarana: {
    status: 'source-located',
    labelTa: 'சூடாகரணம்',
    required: [
      { path: 'child.birthDate', labelTa: 'குழந்தையின் பிறந்த தேதி', purpose: 'மூன்றாம் ஆண்டு / ஒற்றை ஆண்டு நிபந்தனைகளை மதிப்பிட', sourceIds: ['mc-5-29-chaula-nakshatra'] }
    ],
    conditional: [
      { path: 'child.birthNakshatra', labelTa: 'குழந்தையின் பிறந்த நட்சத்திரம்', purpose: 'விருப்பமாக வழங்கினால் தர்மசிந்துவின் ஜன்ம நட்சத்திர விலக்கு விதியை மதிப்பிட', sourceIds: ['ds-3-46-chudakarana'], status: 'optional-comparative-source-rule-input' }
    ],
    calculation: ['candidate Panchanga: tithi, weekday, nakshatra, paksha', 'candidate Lagna, Navamsha and planetary positions'],
    pending: ['Pregnancy-related exception in verse 31 is not collected or evaluated in this input profile.']
  },
  vidyarambha: {
    status: 'text-e-text-locator',
    labelTa: 'வித்யாரம்பம்',
    required: [
      { path: 'child.birthDate', labelTa: 'குழந்தையின் பிறந்த தேதி', purpose: 'ஐந்தாம் வயது நிபந்தனையை மதிப்பிட', sourceIds: ['mc-5-37-38-vidyarambha'] }
    ],
    conditional: [],
    calculation: ['candidate Panchanga: tithi, weekday, nakshatra, paksha', 'candidate Lagna and planetary positions: benefic placement and combustion status'],
    pending: ['Chapter 5 verses 37–38 are available in a machine-parsed e-text; printed scan and edition concordance not yet verified.']
  },
  upanayana: {
    status: 'partial-source-coverage',
    labelTa: 'உபநயனம்',
    required: [
      { path: 'child.birthDate', labelTa: 'குழந்தையின் பிறந்த தேதி', purpose: 'வயது / விருப்ப ஆண்டுக் கணக்கீடு', sourceIds: ['mc-5-39-43-upanayana', 'kp-7-upanayana'] },
      { path: 'tradition.upanayanaMonthBranch', labelTa: 'காலப்பிரகாசிகை மாதக் கிளை', purpose: 'மூலத்தில் வேறுபடுத்தப்பட்ட சூரிய மாதக் கிளைகளில் பொருத்தமானதைத் தேர்வு செய்ய; மூன்று கிளைகளையும் பொதுவான விதியாகக் கலக்கக்கூடாது', sourceIds: ['kp-7-upanayana'], allowedValues: ['chaitra-vaishakha', 'jyeshtha-ashadha', 'aswayuja-krittika'] }
    ],
    conditional: [
      { path: 'tradition.vedicShakha', labelTa: 'வேத சாகை', purpose: 'சாகாதிபதி வாரம் / கிரகபலம் / லக்னம் தொடர்பான மேம்பட்ட விதி; விருப்பத் தேர்வு', sourceIds: ['mc-5-39-43-upanayana'], status: 'advanced-rule-pending' }
    ],
    calculation: ['candidate Panchanga: tithi, weekday, nakshatra, ayana', 'candidate Lagna and planetary positions', 'child natal chart only if the selected shakha-specific rule requires it'],
    pending: ['Chapter 5 verses 39–43 are machine-parsed; exact printed-edition numbering and commentary concordance remain pending. No varna field is collected by default.', 'Kālaprakāśikā Chapter VII: the three solar-month branches are source-located and selected explicitly; the general Uttarayana preference, age/year branch, Veda-lord strength/combustion and planetary conditions remain pending.']
  },
  grihapravesha: {
    status: 'text-e-text-locator',
    labelTa: 'கிரகப்பிரவேசம்',
    required: [
      { path: 'property.facingDirection', labelTa: 'வீட்டின் வாசல் திசை', purpose: 'அத்தியாயம் 13-இல் திசை சார்ந்த திதி / சூரிய விதிகள்', sourceIds: ['mc-13-1-5-grihapravesha'] },
      { path: 'property.condition', labelTa: 'வீட்டின் நிலை', purpose: 'புதிய வீடு / பழைய வீடு / அவசர நுழைவு வேறுபாடு', sourceIds: ['mc-13-1-5-grihapravesha'] },
      { path: 'householder.birthNakshatra', labelTa: 'வீட்டுத் தலைவரின் பிறந்த நட்சத்திரம்', purpose: 'ஜன்ம நட்சத்திரத்திலிருந்து உபசய / மிருத்யு நட்சத்திரக் கணக்கீடு', sourceIds: ['mc-13-1-5-grihapravesha'] }
    ],
    conditional: [
      { path: 'event.isReturnFromJourney', labelTa: 'பயணத்திலிருந்து திரும்பிய பின் நுழைவா?', purpose: 'அத்தியாயம் 13.1-இன் சூழல்', sourceIds: ['mc-13-1-5-grihapravesha'] }
    ],
    calculation: ['candidate Panchanga: tithi, weekday, nakshatra, ayana', 'candidate Lagna and planetary positions'],
    pending: ['Chapter 13 e-text records unresolved readings and printed-page differences; no operational rule until collation.']
  },
  upakarma: {
    status: 'partial-source-coverage',
    labelTa: 'உபாகர்மம்',
    required: [
      { path: 'tradition.upakarmaVeda', labelTa: 'வேத சாகை', purpose: 'காலப்பிரகாசிகை அத்தியாயம் IX-இன் யஜுர் / ரிக் / சாம வேத தனித்தனி நாள் மற்றும் மாத விதிகளைத் தேர்வு செய்ய', sourceIds: ['kp-9-upakarma'], allowedValues: ['yajur', 'rig', 'sama'] },
      { path: 'tradition.upakarmaRegion', labelTa: 'நர்மதை ஆற்றின் அடிப்படையிலான பிராந்தியம்', purpose: 'மூலத்தில் கூறிய நர்மதைக்கு தெற்கு / வடக்கு சூரிய ராசி விதியைத் தேர்வு செய்ய', sourceIds: ['kp-9-upakarma'], allowedValues: ['south-of-narmada', 'north-of-narmada'] }
    ],
    conditional: [],
    calculation: ['Amanta lunar month at local sunrise and each time-window boundary', 'Veda-specific tithi and nakshatra branch', 'Narmada-region solar sign branch'],
    pending: ['Malai-masam (two-full-moon month) identification is not yet implemented; such cases must remain unclassified.', 'Eclipse, pre-midnight Sankranti, Veda-lord Moudhya, and the choose-the-fewer-adverse-factors exception remain pending; no automatic eligibility result is certified from the partial source subset.']
  },
  vastu: {
    status: 'text-e-text-locator',
    labelTa: 'வாஸ்து / பூமி பூஜை',
    required: [],
    conditional: [
      { path: 'property.ritualSubtype', labelTa: 'சடங்கு வகை', purpose: 'வாஸ்து அர்ச்சனை / பூதபலி / பூமி அமர்த்தல் ஆகியவற்றை வேறுபடுத்த', sourceIds: ['mc-5-21-bhumyupaveshana', 'mc-13-3-vastu'] }
    ],
    calculation: ['candidate Panchanga: tithi, weekday, nakshatra', 'candidate Lagna and planetary positions'],
    pending: ['Chapter 5 verse 21 and Chapter 13 verse 3 are e-text locators only; print collation required.']
  },
  pratishtha: {
    status: 'text-e-text-locator',
    labelTa: 'பிரதிஷ்டை',
    required: [
      { path: 'deity.installationType', labelTa: 'பிரதிஷ்டை வகை / தெய்வ வகை', purpose: 'சிலா / மூர்த்தி / கிரக / பிற நிறுவல் விதிகளை வேறுபடுத்த', sourceIds: ['mc-2-61-63-pratishtha'] }
    ],
    conditional: [],
    calculation: ['candidate Panchanga: tithi, weekday, nakshatra, paksha, ayana', 'Jupiter, Moon and Venus visibility / combustion and candidate planetary positions'],
    pending: ['Chapter 2 verses 61–63 are machine-parsed; printed plate and verse-boundary concordance required.']
  },
  'business-opening': {
    status: 'source-search-pending',
    labelTa: 'தொழில் தொடக்கம்',
    required: [],
    conditional: [{ path: 'event.businessType', labelTa: 'தொழில் வகை', purpose: 'பின்னர் உறுதிப்படுத்தப்படும் தனிப்பட்ட மூல விதிகளுக்கான சூழல்', sourceIds: [], status: 'not-yet-source-backed' }],
    calculation: ['candidate Panchanga and location/time'],
    pending: ['No ceremony-specific primary-text rule has yet been verified.']
  },
  'vehicle-purchase': {
    status: 'source-search-pending',
    labelTa: 'வாகனம் வாங்குதல்',
    required: [],
    conditional: [{ path: 'event.vehicleUse', labelTa: 'வாகனப் பயன்பாடு', purpose: 'பின்னர் உறுதிப்படுத்தப்படும் தனிப்பட்ட மூல விதிகளுக்கான சூழல்', sourceIds: [], status: 'not-yet-source-backed' }],
    calculation: ['candidate Panchanga and location/time'],
    pending: ['No ceremony-specific primary-text rule has yet been verified.']
  },
  'other-auspicious': {
    status: 'source-search-pending',
    labelTa: 'மற்ற சுபநிகழ்ச்சி',
    required: [{ path: 'event.description', labelTa: 'நிகழ்ச்சி விவரம்', purpose: 'சரியான நூல் விதியைத் தேர்ந்தெடுக்க' }],
    conditional: [],
    calculation: ['candidate Panchanga and location/time'],
    pending: ['A generic fallback rule is deliberately not supplied.']
  },
  ...Object.fromEntries(ONLINE_CEREMONY_EVENT_TYPES.map(item => {
    const deathInputs = ['antyeshti','dhanishta-panchaka-review','panchaka-shanti'].includes(item.id)
      ? [
          { path: 'death.date', labelTa: 'இறந்த தேதி', purpose: 'இறந்த நேரத்தில் இருந்த பஞ்சாங்க நிலையை அறிய' },
          { path: 'death.time', labelTa: 'இறந்த நேரம்', purpose: 'தனிஷ்டா பஞ்சமி மற்றும் திதி/நட்சத்திர நிலையை நேர அளவில் கணிக்க' },
          { path: 'death.place', labelTa: 'இறந்த இடம்', purpose: 'இறந்த இடத்தின் அட்சரேகை, தீர்க்கரேகை மற்றும் நேர மண்டலத்தைப் பெற' }
        ]
      : [];
    const ancestorInputs = [
      'ekoddishta-shraddha','masika-shraddha','sapindikarana','annual-shraddha',
      'parvana-shraddha','mahalaya-shraddha','mahalaya-amavasya-tarpana',
      'amavasya-tarpana','tripindi-shraddha','narayana-bali','pinda-dana',
      'gaya-shraddha','mahabharani-shraddha','yama-tarpana'
    ].includes(item.id)
      ? [{ path: 'ancestor.deathDate', labelTa: 'முன்னோர் இறந்த தேதி', purpose: 'மரணத் திதி / ஆண்டு சிராத்தக் கணக்கைத் தொடர்புபடுத்த' }]
      : [];
    return [item.id, {
      status: 'online-source-discovered-not-rule-audited',
      labelTa: item.ta,
      ...(item.safetyTa ? { safetyTa: item.safetyTa } : {}),
      ...(item.safetyEn ? { safetyEn: item.safetyEn } : {}),
      required: [...deathInputs, ...ancestorInputs],
      conditional: [],
      calculation: ['Existing Swiss Ephemeris / Thirukanitha Panchanga at the selected event location and local time.'],
      pending: [
        'இந்த நிகழ்ச்சி வகை பல்வேறு இணைய ஆதாரங்களில் கண்டறியப்பட்டுள்ளது. அந்த இணையப் பக்கங்கள் நிகழ்ச்சி இருப்பை உறுதிப்படுத்துகின்றன; அவை மட்டும் ஒரே மாதிரியான அல்லது எல்லா சமய மரபுகளுக்கும் பொருந்தும் சுப/அசுப விதியை நிறுவுவதில்லை.',
        'மரபு, பிராந்தியம், வேதசாகை மற்றும் குடும்பாசார வேறுபாடுகளைத் தனித்தனியாக ஆய்வு செய்து விதிகளை உறுதிப்படுத்திய பிறகே இறுதி வகைப்படுத்தல் செயல்படுத்தப்படும்.'
      ]
    }];
  }))
});

const own = (value, key) => Object.prototype.hasOwnProperty.call(Object(value), key);
function readPath(value, path) {
  return String(path).split('.').reduce((node, key) =>
    node != null && own(node, key) ? node[key] : undefined, value);
}

export function getCeremonyInputProfile(ceremonyType) {
  return CEREMONY_INPUT_PROFILES[ceremonyType] ?? null;
}

export function validateCeremonyInputs(ceremonyType, inputs = {}) {
  const profile = getCeremonyInputProfile(ceremonyType);
  if (!profile) return { valid: false, status: 'unknown-ceremony-type', missing: [], invalid: [] };
  const missing = profile.required
    .filter(field => readPath(inputs, field.path) === undefined ||
      readPath(inputs, field.path) === null || readPath(inputs, field.path) === '')
    .map(field => ({ path: field.path, labelTa: field.labelTa }));
  const invalid = profile.required
    .filter(field => field.allowedValues && readPath(inputs, field.path) != null &&
      !field.allowedValues.includes(readPath(inputs, field.path)))
    .map(field => ({ path: field.path, allowedValues: [...field.allowedValues] }));
  return {
    valid: missing.length === 0 && invalid.length === 0,
    status: missing.length || invalid.length ? 'required-inputs-missing-or-invalid' : 'inputs-valid',
    ceremonyType, sourceCoverage: profile.status, missing, invalid,
    pending: [...profile.pending]
  };
}
