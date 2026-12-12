// SMV CALENDAR — date-specific Muhurtham event selector and results UI.
// The catalogue groups the Sarva Muhurtha activities into four fixed categories.
// Date, place and astronomical windows are calculated by the Calendar worker.

export const MUHURTHAM_SUPPORTED_YEARS = Object.freeze({ min: 600, max: 2999 });

export const MUHURTHAM_EVENT_CATEGORIES = Object.freeze([
  { id: 'subha', ta: 'சுப நிகழ்ச்சிகள்', en: 'Auspicious events' },
  { id: 'daily', ta: 'பொது / வாழ்வியல் காரியங்கள்', en: 'General and everyday activities' },
  { id: 'asubha', ta: 'அசுபம் / பித்ரு காரியங்கள்', en: 'Inauspicious and ancestral observances' },
  { id: 'caution', ta: 'தடை / கவன விதிகள்', en: 'Restrictions and cautions' }
]);

// notes intentionally describe only the source table's printed notes.
// They are not presented as a completed date/time calculation.
export const MUHURTHAM_EVENTS = Object.freeze([
  { id: 'vivaham', category: 'subha', ta: 'திருமணம்', en: 'Marriage', noteTa: 'மூல அட்டவணை: திதி, நட்சத்திரம், லக்னம், கிரக அஸ்தமனம் மற்றும் 7/8ம் இடச் சுத்தி பார்க்கப்பட வேண்டும். இந்த ZIP விதிப்பட்டியலில் ஆடி, புரட்டாசி, மார்கழி, மாசி மாதங்கள் தவிர்க்கப்பட்டுள்ளன.' },
  { id: 'mangalyam', category: 'subha', ta: 'மாங்கல்யம் செய்தல்', en: 'Preparing the Mangalya (thali)', noteTa: 'இது மாங்கல்யம் தயாரிப்பதற்கான விதி; திருமண நாளில் தாலி கட்டும் துல்லிய நேரம் இதனால் கணக்கிடப்படாது.' },
  { id: 'kumbabhishekam', category: 'subha', ta: 'கோயில் கும்பாபிஷேகம்', en: 'Temple Kumbhabhishekam', noteTa: 'மூல அட்டவணையில் சித்திரை, வைகாசி, ஆனி, தை, பங்குனி மாதங்கள்; குரு/சுக்கிர அஸ்தமனம், லக்னம் மற்றும் 8/12ம் இடச் சுத்தி குறிப்பிடப்பட்டுள்ளன.' },
  { id: 'grihaArambam', category: 'subha', ta: 'புதுமனை கட்டத் தொடங்குதல்', en: 'Starting house construction', noteTa: 'மூல அட்டவணையில் நட்சத்திரம், திதி, லக்னம் மற்றும் 8/12ம் இடச் சுத்தி பார்க்கப்படுகின்றன. தனிப்பட்ட நான்கு மாத விலக்கு குறிப்பிடப்படவில்லை.' },
  { id: 'grihaPravesam', category: 'subha', ta: 'புதுமனை புகுதல் / கிரகப்பிரவேசம்', en: 'Housewarming (Grihapravesam)', noteTa: 'குரு/சுக்கிர அஸ்தமனம், வீட்டின் உரிமையாளரின் ஜன்ம நட்சத்திரம், லக்னம் மற்றும் மாத விதிகள் தனியாகச் சரிபார்க்கப்படுகின்றன.' },
  { id: 'upanayanam', category: 'subha', ta: 'உபநயனம்', en: 'Upanayanam', noteTa: 'மூல அட்டவணையில் தை முதல் ஆனி வரையிலான குறிப்பிட்ட தமிழ் மாதங்கள் மற்றும் 8ம் இடச் சுத்தி குறிப்பிடப்பட்டுள்ளன; வேதப் பிரிவின்படி கிரக அஸ்தமனக் குறிப்புகளும் உள்ளன.' },
  { id: 'seemantham', category: 'subha', ta: 'சீமந்தம்', en: 'Seemantham', noteTa: 'மூல அட்டவணையில் 8/9ம் இடச் சுத்தி மற்றும் பகல் 12 மணிக்குள் நிறைவு செய்ய வேண்டும் என்று குறிப்பிடப்பட்டுள்ளது.' },
  { id: 'nishekam', category: 'subha', ta: 'நிஷேகம்', en: 'Nishekam (Garbhadhana)', noteTa: 'மூல அட்டவணையில் ஜன்ம நட்சத்திர விலக்கு, சுபர் தொடர்புள்ள லக்னம் மற்றும் 1/7/8ம் இடச் சுத்தி குறிப்பிடப்பட்டுள்ளது.' },
  { id: 'pumsavanam', category: 'subha', ta: 'பும்சவனம்', en: 'Pumsavanam', noteTa: 'மூல அட்டவணையில் கர்ப்பத்தின் 3ம் மாதம் மற்றும் 8ம் இடச் சுத்தி குறிப்பிடப்பட்டுள்ளது.' },
  { id: 'thottil', category: 'subha', ta: 'குழந்தையைத் தொட்டிலில் இடுதல்', en: 'Placing a child in the cradle', noteTa: 'மூல அட்டவணையில் சுபர் பார்வையுள்ள லக்னம் மற்றும் 8ம் இடச் சுத்தி குறிப்பிடப்பட்டுள்ளது.' },
  { id: 'kaadhukuththa', category: 'subha', ta: 'காது குத்துதல்', en: 'Ear piercing', noteTa: 'மூல அட்டவணையில் 8ம் இடச் சுத்தி, சுபர் பார்வையுள்ள லக்னம்; ஒரே பகலில் இரண்டு திதி மற்றும் இரண்டு நட்சத்திரங்கள் சேரும் நாளைத் தவிர்க்கும் குறிப்பு உள்ளது.' },
  { id: 'vidyarambam', category: 'subha', ta: 'வித்தியாரம்பம்', en: 'Beginning education', noteTa: 'மூல அட்டவணையில் 4/8ம் இடச் சுத்தி குறிப்பிடப்பட்டுள்ளது.' },
  { id: 'pudhuvahanam', category: 'subha', ta: 'புதிய வாகனத்தில் முதன்முறையாக ஏறுதல்', en: 'First ride in a new vehicle', noteTa: 'மூல அட்டவணை: சூரிய உதய நேரத்தில் ஏறுதல் நன்று.' },
  { id: 'aabaranam', category: 'subha', ta: 'புதிய ஆபரணம் அணிதல்', en: 'Wearing new jewellery', noteTa: 'மூல அட்டவணை: சனிக்கிழமை நன்று; பெண்களுக்கு விசேஷக் குறிப்பு உள்ளது.' },
  { id: 'kodi', category: 'subha', ta: 'புதிய ஆடை அணிதல்', en: 'Wearing new clothes', noteTa: 'மூல அட்டவணையில் 8ம் இடச் சுத்தி குறிப்பிடப்பட்டுள்ளது.' },
  { id: 'thozhil', category: 'subha', ta: 'தொழில் / வியாபாரம் தொடங்குதல்', en: 'Starting a business or occupation', noteTa: 'மூல அட்டவணையில் ஜன்ம வாரம் தவிர்ப்பு மற்றும் 4/10ம் இடச் சுத்தி குறிப்பிடப்பட்டுள்ளது.' },

  { id: 'uzhavu', category: 'daily', ta: 'உழவு ஆரம்பித்தல்', en: 'Starting ploughing', noteTa: 'மூல அட்டவணை: ஆகாச–பாதாள யோகினி தவிர்க்கப்பட வேண்டும்.' },
  { id: 'eruvida', category: 'daily', ta: 'எருவிடுதல்', en: 'Applying manure', noteTa: 'மூல அட்டவணை: செவ்வாய்க்கிழமை நன்று.' },
  { id: 'vidhai', category: 'daily', ta: 'விதை விதைத்தல்', en: 'Sowing seeds', noteTa: 'மூல அட்டவணையில் ஜன்ம நட்சத்திரம், ஆகாச–பாதாள யோகினி விலக்கு மற்றும் 8ம் இடச் சுத்தி குறிப்பிடப்பட்டுள்ளன.' },
  { id: 'kathirarukka', category: 'daily', ta: 'கதிரறுத்தல்', en: 'Harvesting', noteTa: 'மூல அட்டவணை: சனிக்கிழமை நன்று என்று குறிப்பிடப்பட்டுள்ளது.' },
  { id: 'dhaniyamKalanjiyam', category: 'daily', ta: 'தானியத்தை களஞ்சியத்தில் சேமித்தல்', en: 'Storing grain in a granary' },
  { id: 'dhaniyamSelavida', category: 'daily', ta: 'களஞ்சியத்திலிருந்து தானியம் எடுத்தல்', en: 'Taking grain out for use', noteTa: 'மூல அட்டவணை: சனிக்கிழமை நன்று; வெள்ளிக்கிழமை கூடாது.' },
  { id: 'maadu', category: 'daily', ta: 'மாடு முதலான கால்நடைகள் வாங்குதல் / கொடுத்தல்', en: 'Buying or giving cattle', noteTa: 'மூல அட்டவணையில் 8ம் இடச் சுத்தி; மாடு கொடுத்தலுக்கு புதன்/வெள்ளி தவிர்ப்பு குறிப்பிடப்பட்டுள்ளது.' },
  { id: 'marundunnal', category: 'daily', ta: 'நோயாளி மருந்து தொடங்குதல்', en: 'Patient starting medicine', noteTa: 'மூல அட்டவணை: ஞாயிறு நன்று; 8ம் இடச் சுத்தி.' },
  { id: 'kulithal', category: 'daily', ta: 'நோயாளி நீராடுதல்', en: 'Patient taking a bath', noteTa: 'மூல அட்டவணை: பகல் நேரம்; செவ்வாய், புதன், வியாழன் நன்று.' },
  { id: 'prayanam', category: 'daily', ta: 'பயணம் தொடங்குதல்', en: 'Starting a journey', noteTa: 'மூல அட்டவணை: சூலம்/யோகினி தவிர்ப்பு; புதன், வியாழன், வெள்ளி நன்று.' },
  { id: 'kadan', category: 'daily', ta: 'கடன் தீர்த்தல்', en: 'Repaying a debt', noteTa: 'மூல அட்டவணையில் செவ்வாய்/ஞாயிறு/சனி, மேஷம்/விருச்சிகம், விஷ்டி மற்றும் சர லக்னம் தொடர்பான தனி குறிப்புகள் உள்ளன.' },

  { id: 'dhanishtaPanchami', category: 'asubha', ta: 'தனிஷ்டா பஞ்சமி', en: 'Dhanishta Panchami', stageNote: true },
  { id: 'theettu', category: 'asubha', ta: 'தீட்டு / அசௌச விவரம்', en: 'Theettu / ritual-impurity period', stageNote: true },
  { id: 'tithiTarpanam', category: 'asubha', ta: 'திதி தர்ப்பணம்', en: 'Tithi Tarpanam', stageNote: true },

  { id: 'mrutaNakshatra', category: 'caution', ta: 'ம்ருத நட்சத்திரம்', en: 'Mruta Nakshatra', noteTa: 'சூரியன் இருக்கும் நட்சத்திரம், அதற்கு முந்தைய நட்சத்திரம், அடுத்த நட்சத்திரம் ஆகிய மூன்றிலும் சுபகாரியங்களைத் தவிர்க்க வேண்டும். சூரியன் திருவாதிரையில் பிரவேசித்த பின் 10 நாட்களும் சுபகாரியங்களுக்கு உகந்தவை அல்ல.' , noteEn: 'Avoid auspicious activities on the Sun’s current nakshatra and the immediately preceding and following nakshatras. Also avoid the 10 days after the Sun enters Ardra.' },
  { id: 'noLendingNakshatra', category: 'caution', ta: 'கடன் கொடுக்க / வாங்கத் தவிர்க்க வேண்டிய நட்சத்திரங்கள்', en: 'Nakshatras to avoid for lending or borrowing', noteTa: 'பரணி, கிருத்திகை, திருவாதிரை, ஆயில்யம், மகம், பூரம், சித்திரை, சுவாதி, விசாகம், கேட்டை, பூராடம், பூரட்டாதி ஆகிய 12 நட்சத்திரங்களில் கடன் கொடுக்கவும் வாங்கவும் கூடாது. இந்த நட்சத்திரங்களில் கடன் கொடுத்தால் திரும்பப் பெறுவது கடினம்; கடன் வாங்கினால் திரும்பச் செலுத்துவது கடினம் என்று நூல் குறிப்பிடுகிறது.', noteEn: 'Do not lend or borrow on Bharani, Krittika, Ardra, Ashlesha, Magha, Purva Phalguni, Chitra, Swati, Vishakha, Jyeshtha, Purva Ashadha or Purva Bhadrapada.' },
  { id: 'urdhvaMukhaNakshatras', category: 'caution', ta: 'மேல் நோக்கு நட்சத்திரங்கள்', en: 'Upward-looking nakshatras', noteTa: 'ரோகிணி, திருவாதிரை, பூசம், உத்திரம், உத்திராடம், திருவோணம், அவிட்டம், சதயம், உத்திரட்டாதி ஆகியவை மேல் நோக்கு நட்சத்திரங்கள். கோபுரம், மாடம், மதில், வாசல், கிணறு, குளம் போன்றவற்றை அமைத்தல் மற்றும் உயரமான கட்டுமானப் பணிகளுக்கு இவை உகந்தவை.', noteEn: 'Rohini, Ardra, Pushya, Uttara Phalguni, Uttara Ashadha, Shravana, Dhanishta, Shatabhisha and Uttara Bhadrapada are upward-looking stars, suitable for elevated structures and related works.' },
  { id: 'adhomukhaNakshatras', category: 'caution', ta: 'கீழ் நோக்கு நட்சத்திரங்கள்', en: 'Downward-looking nakshatras', noteTa: 'பரணி, கிருத்திகை, ஆயில்யம், மகம், பூரம், விசாகம், மூலம், பூராடம், பூரட்டாதி ஆகியவை கீழ் நோக்கு நட்சத்திரங்கள். குளம், கிணறு, புதையல், தானியக் களஞ்சியம், வேலி போன்ற நிலத்தடி அல்லது தரை சார்ந்த பணிகளுக்கு இவை உகந்தவை.', noteEn: 'Bharani, Krittika, Ashlesha, Magha, Purva Phalguni, Vishakha, Mula, Purva Ashadha and Purva Bhadrapada are downward-looking stars, suitable for wells, ponds, buried stores and ground-related works.' },
  { id: 'samamukhaNakshatras', category: 'caution', ta: 'சம நோக்கு நட்சத்திரங்கள்', en: 'Level-looking nakshatras', noteTa: 'அசுவினி, மிருகசீரிடம், புனர்பூசம், ஹஸ்தம், சித்திரை, சுவாதி, அனுஷம், கேட்டை, ரேவதி ஆகியவை சம நோக்கு நட்சத்திரங்கள். உழவு, பயிர் வளர்ப்பு, வாசற்கால் வைத்தல், கால்வாய் வெட்டுதல் போன்ற தரை மட்டப் பணிகளுக்கு இவை உகந்தவை.', noteEn: 'Ashwini, Mrigashirsha, Punarvasu, Hasta, Chitra, Swati, Anuradha, Jyeshtha and Revati are level-looking stars, suitable for cultivation and level-ground works.' }
]);

const CATEGORY_BY_ID = new Map(MUHURTHAM_EVENT_CATEGORIES.map(category => [category.id, category]));
const DERIVED_EVENTS = Object.freeze([
  { id: 'thaliKnot', category: 'subha', ta: 'தாலி முடிச்சிடும் புஷ்கர நேரம்', en: 'Thali-knot Pushkara window' }
]);
const COMPUTED_EVENT_IDS = new Set([
  'kumbabhishekam', 'mangalyam', 'vivaham', 'nishekam', 'pumsavanam',
  'seemantham', 'thottil', 'kaadhukuththa', 'vidyarambam', 'upanayanam',
  'pudhuvahanam', 'uzhavu', 'eruvida', 'vidhai', 'kathirarukka',
  'dhaniyamKalanjiyam', 'dhaniyamSelavida', 'maadu', 'aabaranam', 'kodi',
  'grihaArambam', 'grihaPravesam', 'marundunnal', 'kulithal',
  'prayanam', 'kadan', 'thozhil', 'dhanishtaPanchami', 'tithiTarpanam',
  'mrutaNakshatra', 'noLendingNakshatra', 'urdhvaMukhaNakshatras',
  'adhomukhaNakshatras', 'samamukhaNakshatras'
]);
export const EVENT_PROFILE_SPECS = Object.freeze({
  kumbabhishekam: {
    titleTa: 'யஜமானர் மற்றும் தெய்வ விவரங்கள்', titleEn: 'Yajamana and deity details',
    noteTa: 'யஜமானரின் ஜன்ம நட்சத்திரத்திலிருந்து தாராபலம் பார்க்கப்படும். உபய லக்னம் பெண் தெய்வங்களுக்கு மட்டுமே அனுமதி.',
    noteEn: 'Tara Bala is checked from the Yajamana’s birth star. Dual-sign ascendants are allowed only for a female deity.',
    fields: [
      { id: 'yajamanaStar', type: 'star', ta: 'யஜமானரின் ஜன்ம நட்சத்திரம்', en: 'Yajamana birth Nakshatra' },
      { id: 'deityGender', type: 'choice', ta: 'தெய்வ வகை', en: 'Deity type', options: [
        { value: 'male', ta: 'ஆண் தெய்வம்', en: 'Male deity' },
        { value: 'female', ta: 'பெண் தெய்வம்', en: 'Female deity' }
      ]}
    ]
  },
  nishekam: {
    titleTa: 'சம்பந்தப்பட்டவரின் ஜன்ம விவரம்', titleEn: 'Participant birth detail',
    noteTa: 'ஜன்ம நட்சத்திரம் நிகழ்ச்சி நேர நட்சத்திரமாக வரக்கூடாது.',
    noteEn: 'The participant’s Janma Nakshatra must not be the event-time Nakshatra.',
    fields: [{ id: 'personStar', type: 'star', ta: 'ஜன்ம நட்சத்திரம்', en: 'Birth Nakshatra' }]
  },
  pumsavanam: {
    titleTa: 'கர்ப்ப மாத விவரம்', titleEn: 'Pregnancy month',
    noteTa: 'மூன்றாம் கர்ப்ப மாதத்தில் மட்டுமே இந்த நிகழ்ச்சி விதி பொருந்தும்.',
    noteEn: 'This event rule applies only in the third month of pregnancy.',
    fields: [{ id: 'pregnancyMonth', type: 'month', ta: 'கர்ப்பத்தின் எத்தனையாவது மாதம்?', en: 'Which month of pregnancy?' }]
  },
  upanayanam: {
    titleTa: 'வேதப் பிரிவு', titleEn: 'Vedic branch',
    noteTa: 'சாம, ரிக் அல்லது யஜுர் வேதப் பிரிவுக்குரிய கிரகம் அஸ்தமனம் / நீசம் உள்ளதா எனச் சரிபார்க்கப்படும்.',
    noteEn: 'The planet assigned to the selected Veda is checked for combustion or debilitation.',
    fields: [{ id: 'veda', type: 'choice', ta: 'வேதப் பிரிவு', en: 'Veda', options: [
      { value: 'sama', ta: 'சாம வேதம்', en: 'Sama Veda' },
      { value: 'rig', ta: 'ரிக் வேதம்', en: 'Rig Veda' },
      { value: 'yajur', ta: 'யஜுர் வேதம்', en: 'Yajur Veda' }
    ]}]
  },
  vidhai: {
    titleTa: 'விதை விதைப்பவர் விவரம்', titleEn: 'Sower birth detail',
    noteTa: 'விதை விதைப்பவரின் ஜன்ம நட்சத்திரம் தவிர்க்கப்படும்.',
    noteEn: 'The sower’s Janma Nakshatra is excluded.',
    fields: [{ id: 'farmerStar', type: 'star', ta: 'விதை விதைப்பவரின் ஜன்ம நட்சத்திரம்', en: 'Sower birth Nakshatra' }]
  },
  maadu: {
    titleTa: 'கால்நடை பரிவர்த்தனை', titleEn: 'Cattle transaction',
    noteTa: 'மாடு கொடுத்தலுக்கு புதன் / வெள்ளிக்கிழமை தடை. வாங்குதல் மற்றும் கொடுத்தல் தனித்தனியாகச் சரிபார்க்கப்படும்.',
    noteEn: 'Giving cattle is prohibited on Wednesday and Friday; buying and giving are checked separately.',
    fields: [{ id: 'transactionType', type: 'choice', ta: 'செயல்', en: 'Transaction', options: [
      { value: 'buy', ta: 'மாடு வாங்குதல்', en: 'Buying cattle' },
      { value: 'give', ta: 'மாடு கொடுத்தல்', en: 'Giving cattle' }
    ]}]
  },
  aabaranam: {
    titleTa: 'ஆபரணம் அணிபவர்', titleEn: 'Jewellery wearer',
    noteTa: 'மூல விதி பெண்களுக்கு விசேஷமானது.',
    noteEn: 'The source rule is specifically for women.',
    fields: [{ id: 'wearerGender', type: 'choice', ta: 'அணிபவர்', en: 'Wearer', options: [
      { value: 'female', ta: 'பெண்', en: 'Woman' },
      { value: 'male', ta: 'ஆண்', en: 'Man' }
    ]}]
  },
  kathirarukka: {
    titleTa: 'அறுவடைச் சடங்கு ஏற்பாடு', titleEn: 'Harvest ritual arrangement',
    noteTa: 'சுமங்கலி அல்லது கன்னி முன்னிலையில் இருப்பது அவசியம்.',
    noteEn: 'A Sumangali or a maiden must be present.',
    fields: [{ id: 'ritualWitnessPresent', type: 'checkbox', ta: 'சுமங்கலி அல்லது கன்னி முன்னிலையில் இருப்பார்', en: 'A Sumangali or maiden will be present' }]
  },
  prayanam: {
    titleTa: 'பயணத் திசை', titleEn: 'Travel direction',
    noteTa: 'பயணத் திசைக்கு ஏற்ப வார சூலம் மற்றும் திதி யோகினி கணக்கிடப்படும். மூலைத் திசைகளுக்கான விதி உறுதியாக வகைப்படுத்தப்படாததால் நான்கு முதன்மைத் திசைகள் மட்டும் தேர்ந்தெடுக்கப்படுகின்றன.',
    noteEn: 'Weekday Shoola and Tithi Yogini are checked against the travel direction. Only the four cardinal directions are classified reliably.',
    fields: [{ id: 'travelDirection', type: 'choice', ta: 'பயணம் செல்லும் திசை', en: 'Direction of travel', options: [
      { value: 'north', ta: 'வடக்கு', en: 'North' },
      { value: 'east', ta: 'கிழக்கு', en: 'East' },
      { value: 'south', ta: 'தெற்கு', en: 'South' },
      { value: 'west', ta: 'மேற்கு', en: 'West' }
    ]}]
  },
  thozhil: {
    titleTa: 'தொழில் தொடங்குபவரின் ஜன்ம வாரம்', titleEn: 'Business owner birth weekday',
    noteTa: 'ஜன்ம வாரத்தில் தொழில் தொடங்கும் நேரம் தவிர்க்கப்படும்.',
    noteEn: 'A start time on the business owner’s birth weekday is excluded.',
    fields: [{ id: 'birthWeekday', type: 'weekday', ta: 'ஜன்ம வாரம்', en: 'Birth weekday' }]
  },
  grihaPravesam: {
    titleTa: 'வீட்டு உரிமையாளர் விவரம்', titleEn: 'House owner birth detail',
    noteTa: 'வீட்டு உரிமையாளரின் ஜன்ம நட்சத்திரத்திலிருந்து 22வது ம்ருத நட்சத்திரம் தவிர்க்கப்படும்.',
    noteEn: 'The 22nd Mrityu Nakshatra counted from the house owner’s birth star is excluded.',
    fields: [{ id: 'homeOwnerStar', type: 'star', ta: 'வீட்டு உரிமையாளரின் ஜன்ம நட்சத்திரம்', en: 'House owner birth Nakshatra' }]
  }
});
const EVENT_PROFILE_IDS = new Set(Object.keys(EVENT_PROFILE_SPECS));
// Shared with the native SMV CALENDAR report (no DOM): same catalogue, same eligibility.
export { COMPUTED_EVENT_IDS, EVENT_PROFILE_IDS, DERIVED_EVENTS, CATEGORY_BY_ID };


function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

function validMuhurthamDate(value) {
  const date = String(value ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const year = Number(date.slice(0, 4));
  if (year < MUHURTHAM_SUPPORTED_YEARS.min || year > MUHURTHAM_SUPPORTED_YEARS.max) return false;
  const parsed = new Date(date + 'T12:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function eligibleMuhurthamEvents(results, weddingProfile = null) {
  const byId = new Map((Array.isArray(results) ? results : []).map(item => [item.id, item]));
  const eligible = [];
  for (const event of MUHURTHAM_EVENTS) {
    if (!COMPUTED_EVENT_IDS.has(event.id)) continue;
    if (event.id === 'vivaham' && weddingProfile?.scope !== 'vivaham') continue;
    const result = byId.get(event.id);
    if (event.id === 'dhanishtaPanchami') {
      if (result?.details && typeof result.details === 'object') eligible.push({ ...event, details: result.details });
      continue;
    }
    if (event.id === 'tithiTarpanam') {
      if (['calculated', 'not-classified'].includes(result?.details?.status)) {
        eligible.push({ ...event, details: result.details });
      }
      continue;
    }
    if (event.category === 'caution') {
      eligible.push({ ...event, details: { kind: 'source-rule' } });
      continue;
    }
    if (result?.status === 'not-classified') {
      eligible.push({ ...event, notClassified: true, reasons: result.reasons || [], windows: [] });
      continue;
    }
    if (EVENT_PROFILE_IDS.has(event.id)) {
      if (weddingProfile?.scope !== event.id) {
        eligible.push({ ...event, needsProfile: true, windows: [] });
        continue;
      }
      if (result?.status === 'not-classified') {
        eligible.push({ ...event, notClassified: true, reasons: result.reasons || [], windows: [] });
        continue;
      }
      const windows = Array.isArray(result?.windows) ? result.windows : [];
      eligible.push({ ...event, noWindows: !windows.length, reasons: result?.reasons || [], windows });
      continue;
    }
    const windows = Array.isArray(result?.windows) ? result.windows : [];
    if (windows.length) eligible.push({ ...event, windows });
  }
  const marriage = byId.get('vivaham');
  const pushkaraWindows = weddingProfile?.scope === 'vivaham' && Array.isArray(marriage?.windows)
    ? marriage.windows.filter(window => Array.isArray(window.tags) && window.tags.some(tag => tag.code === 'pushkaraNavamsa'))
    : [];
  if (pushkaraWindows.length) {
    eligible.push({ ...DERIVED_EVENTS[0], windows: pushkaraWindows });
  }
  return eligible;
}

function formatLocal(timestamp, timezone, utcOffsetMinutes, tamil) {
  const date = new Date(Number(timestamp));
  if (!Number.isFinite(date.getTime())) return '—';
  let parts;
  if (timezone) {
    try {
      const values = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
      }).formatToParts(date);
      parts = Object.fromEntries(values.filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
    } catch (_) {}
  }
  if (!parts) {
    const local = new Date(date.getTime() + Number(utcOffsetMinutes || 0) * 60000);
    const pad = value => String(value).padStart(2, '0');
    parts = {
      year: String(local.getUTCFullYear()),
      month: pad(local.getUTCMonth() + 1),
      day: pad(local.getUTCDate()),
      hour: pad(local.getUTCHours()),
      minute: pad(local.getUTCMinutes())
    };
  }
  const dateText = [parts.day, parts.month, parts.year].join('/');
  const timeText = parts.hour + ':' + parts.minute;
  return { date: dateText, time: timeText };
}

function optionList(items, tamil, selected = '') {
  return items.map((item, index) => {
    const label = Array.isArray(item) ? item[tamil ? 1 : 0] : item;
    return '<option value="' + index + '"' + (String(index) === String(selected) ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
  }).join('');
}

export function renderMuhurthamEventCatalog({
  date, time = '', tamil = true, signs = [], stars = [], results = null, loading = true,
  error = '', timezone = '', utcOffsetMinutes = 0, weddingProfile = null, contextKey = ''
} = {}) {
  const title = tamil ? 'முகூர்த்தத் தேர்வு' : 'Muhurtham selection';
  if (!validMuhurthamDate(date)) {
    return '<div class="cal-muhurtham-panel"><header class="cal-muhurtham-heading"><h3>' + title + '</h3></header><p class="cal-muhurtham-range-note">' +
      (tamil ? '600–2999 ஆண்டுகளுக்குள் உள்ள தேதிகளைத் தேர்ந்தெடுக்கவும்.' : 'Select a date between 600 and 2999.') +
      '</p></div>';
  }
  const dateLabel = String(date).split('-').reverse().join('/');
  const timeMatch = String(time || '').match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
  const timeLabel = timeMatch ? (() => {
    const hour = Number(timeMatch[1]);
    return String(hour % 12 || 12).padStart(2, '0') + ':' + timeMatch[2] + ':' + (timeMatch[3] || '00') + (hour >= 12 ? ' pm' : ' am');
  })() : '—';
  const categories = MUHURTHAM_EVENT_CATEGORIES.map(category =>
    '<option value="' + category.id + '">' + escapeHtml(tamil ? category.ta : category.en) + '</option>'
  ).join('');
  const profileValues = weddingProfile || {};
  const brideStar = Number.isInteger(profileValues.stars?.[0]) ? profileValues.stars[0] - 1 : '';
  const groomStar = Number.isInteger(profileValues.stars?.[1]) ? profileValues.stars[1] - 1 : '';
  const profileField = (id, label, items, selected = '') =>
    '<label><span>' + escapeHtml(label) + '</span><select id="' + id + '"><option value="">' +
    (tamil ? 'தேர்ந்தெடுக்கவும்' : 'Select') + '</option>' + optionList(items, tamil, selected) + '</select></label>';
  const status = error
    ? escapeHtml(error)
    : loading
      ? (tamil ? 'தேர்ந்தெடுத்த நாளுக்கான முகூர்த்த நேரங்கள் கணக்கிடப்படுகின்றன…' : 'Calculating Muhurtham times for the selected date…')
      : '';
  return `
    <div class="cal-muhurtham-panel" data-muhurtham-date="${date}" data-muhurtham-context="${escapeHtml(contextKey)}" data-muhurtham-selected-event="${escapeHtml(profileValues.scope || '')}">
      <header class="cal-muhurtham-heading">
        <h3>${title}</h3>
        <strong class="cal-muhurtham-date">${escapeHtml(tamil ? 'தேர்ந்தெடுக்கப்பட்ட தேதி மற்றும் நேரம்' : 'Selected date and time')}: ${escapeHtml(dateLabel)} ; ${escapeHtml(timeLabel)}</strong>
      </header>
      <div class="cal-muhurtham-controls">
        <label><span>${tamil ? 'நிகழ்ச்சி வகை' : 'Event category'}</span><select id="calMuhurthamCategory">${categories}</select></label>
        <label><span>${tamil ? 'துணை நிகழ்ச்சி' : 'Sub-category'}</span><select id="calMuhurthamSubcategory"></select></label>
      </div>
      <details class="cal-muhurtham-profile" id="calMuhurthamWeddingProfile" hidden>
        <summary>${tamil ? 'மணமகன் / மணமகள் ஜாதக விவரங்கள்' : 'Bride / groom birth details'}</summary>
        <div class="cal-muhurtham-profile-grid">
          <section>
            <h4>${tamil ? 'மணமகள்' : 'Bride'}</h4>
            ${profileField('calMuhurthamBrideRasi', tamil ? 'ஜன்ம ராசி' : 'Birth Rasi', signs, profileValues.rasis?.[0] ?? '')}
            ${profileField('calMuhurthamBrideLagna', tamil ? 'ஜன்ம லக்னம்' : 'Birth Lagna', signs, profileValues.lagnas?.[0] ?? '')}
            ${profileField('calMuhurthamBrideStar', tamil ? 'ஜன்ம நட்சத்திரம்' : 'Birth Nakshatra', stars, brideStar)}
            <label class="cal-muhurtham-eldest"><input id="calMuhurthamBrideEldest" type="checkbox" ${profileValues.eldestStars?.includes(profileValues.stars?.[0]) ? 'checked' : ''}><span>${tamil ? 'மூத்த புத்திரி' : 'Eldest daughter'}</span></label>
          </section>
          <section>
            <h4>${tamil ? 'மணமகன்' : 'Groom'}</h4>
            ${profileField('calMuhurthamGroomRasi', tamil ? 'ஜன்ம ராசி' : 'Birth Rasi', signs, profileValues.rasis?.[1] ?? '')}
            ${profileField('calMuhurthamGroomLagna', tamil ? 'ஜன்ம லக்னம்' : 'Birth Lagna', signs, profileValues.lagnas?.[1] ?? '')}
            ${profileField('calMuhurthamGroomStar', tamil ? 'ஜன்ம நட்சத்திரம்' : 'Birth Nakshatra', stars, groomStar)}
            <label class="cal-muhurtham-eldest"><input id="calMuhurthamGroomEldest" type="checkbox" ${profileValues.eldestStars?.includes(profileValues.stars?.[1]) ? 'checked' : ''}><span>${tamil ? 'மூத்த புத்திரன்' : 'Eldest son'}</span></label>
          </section>
        </div>
      </details>
      <details class="cal-muhurtham-profile" id="calMuhurthamEventProfile" hidden>
        <summary id="calMuhurthamEventProfileSummary"></summary>
        <div class="cal-muhurtham-profile-grid" id="calMuhurthamEventProfileFields"></div>
      </details>
      <p class="cal-muhurtham-count" id="calMuhurthamCount" aria-live="polite">${status}</p>
      <div class="cal-muhurtham-event-list" id="calMuhurthamEventList"></div>
      <div class="cal-muhurtham-result" id="calMuhurthamResult" aria-live="polite"></div>
    </div>`;
}

export function bindMuhurthamEventCatalog(root, tamil = true, options = {}) {
  if (!root) return;
  const categoryInput = root.querySelector('#calMuhurthamCategory');
  const subcategoryInput = root.querySelector('#calMuhurthamSubcategory');
  const weddingDetails = root.querySelector('#calMuhurthamWeddingProfile');
  const eventDetails = root.querySelector('#calMuhurthamEventProfile');
  const eventProfileSummary = root.querySelector('#calMuhurthamEventProfileSummary');
  const eventProfileFields = root.querySelector('#calMuhurthamEventProfileFields');
  const count = root.querySelector('#calMuhurthamCount');
  const getLocalTimes = () => root.ownerDocument.querySelector('#calMuhurthamLocalTimes');
  const list = root.querySelector('#calMuhurthamEventList');
  const detail = root.querySelector('#calMuhurthamResult');
  if (!categoryInput || !subcategoryInput || !weddingDetails || !eventDetails || !eventProfileSummary || !eventProfileFields || !count || !list || !detail) return;
  const {
    signs = [], stars = [], timezone = '',
    utcOffsetMinutes = 0, weddingProfile = null, pdfLagna = null
  } = options;
  let currentResults = Array.isArray(options.results) ? options.results : [];
  let selectedEventId = subcategoryInput.value || root.querySelector('.cal-muhurtham-panel')?.dataset.muhurthamSelectedEvent || weddingProfile?.scope || '';
  let activeProfile = weddingProfile;
  let request = 0;
  let hasLoaded = Array.isArray(options.results);
  let calculationError = '';
  const panel = root.querySelector('.cal-muhurtham-panel');
  const panelDate = panel?.dataset.muhurthamDate || '';
  const panelContext = panel?.dataset.muhurthamContext || '';
  const isCurrentPanel = () => root.isConnected &&
    root.querySelector('.cal-muhurtham-panel')?.dataset.muhurthamDate === panelDate &&
    root.querySelector('.cal-muhurtham-panel')?.dataset.muhurthamContext === panelContext;

  const inputValue = id => root.querySelector('#' + id)?.value ?? '';
  const readWeddingProfile = () => {
    const fields = [
      Number(inputValue('calMuhurthamBrideRasi')),
      Number(inputValue('calMuhurthamBrideLagna')),
      Number(inputValue('calMuhurthamBrideStar')),
      Number(inputValue('calMuhurthamGroomRasi')),
      Number(inputValue('calMuhurthamGroomLagna')),
      Number(inputValue('calMuhurthamGroomStar'))
    ];
    if (fields.some((value, index) => {
      const max = [11, 11, 26, 11, 11, 26][index];
      return inputValue([
        'calMuhurthamBrideRasi','calMuhurthamBrideLagna','calMuhurthamBrideStar',
        'calMuhurthamGroomRasi','calMuhurthamGroomLagna','calMuhurthamGroomStar'
      ][index]) === '' || !Number.isInteger(value) || value < 0 || value > max;
    })) return null;
    const brideEldest = Boolean(root.querySelector('#calMuhurthamBrideEldest')?.checked);
    const groomEldest = Boolean(root.querySelector('#calMuhurthamGroomEldest')?.checked);
    const starsOneBased = [fields[2] + 1, fields[5] + 1];
    return {
      scope: 'vivaham',
      rasis: [fields[0], fields[3]],
      lagnas: [fields[1], fields[4]],
      stars: starsOneBased,
      eldestStars: [brideEldest ? starsOneBased[0] : null, groomEldest ? starsOneBased[1] : null].filter(Number.isInteger),
      eldest: brideEldest || groomEldest
    };
  };

  const eventProfileDrafts = Object.create(null);
  const savedProfile = weddingProfile;
  const draftFromProfile = profile => {
    if (!profile || !EVENT_PROFILE_IDS.has(profile.scope)) return null;
    switch (profile.scope) {
      case 'kumbabhishekam': return { yajamanaStar: Number(profile.yajamanaStar) - 1, deityGender: profile.deityGender || '' };
      case 'nishekam': return { personStar: Number(profile.stars?.[0]) - 1 };
      case 'pumsavanam': return { pregnancyMonth: String(profile.pregnancyMonth || '') };
      case 'upanayanam': return { veda: profile.veda || '' };
      case 'vidhai': return { farmerStar: Number(profile.stars?.[0]) - 1 };
      case 'maadu': return { transactionType: profile.transactionType || '' };
      case 'aabaranam': return { wearerGender: profile.wearerGender || '' };
      case 'kathirarukka': return { ritualWitnessPresent: profile.ritualWitnessPresent === true };
      case 'prayanam': return { travelDirection: profile.travelDirection || '' };
      case 'thozhil': return { birthWeekday: String(profile.weekdays?.[0] ?? '') };
      case 'grihaPravesam': return { homeOwnerStar: Number(profile.homeOwnerStar) - 1 };
      default: return null;
    }
  };
  if (savedProfile && EVENT_PROFILE_IDS.has(savedProfile.scope)) {
    eventProfileDrafts[savedProfile.scope] = draftFromProfile(savedProfile) || {};
  }
  const weekdays = [
    ['Sunday','ஞாயிறு'],['Monday','திங்கள்'],['Tuesday','செவ்வாய்'],
    ['Wednesday','புதன்'],['Thursday','வியாழன்'],['Friday','வெள்ளி'],['Saturday','சனி']
  ];
  const profileFieldHtml = (field, draft = {}) => {
    const label = tamil ? field.ta : field.en;
    if (field.type === 'checkbox') {
      return '<label class="cal-muhurtham-eldest"><input type="checkbox" id="calEventProfile_' + field.id + '" data-event-profile-field="' + field.id + '" ' +
        (draft[field.id] ? 'checked' : '') + '><span>' + escapeHtml(label) + '</span></label>';
    }
    let items = [];
    if (field.type === 'star') {
      items = stars.map((item, index) => ({ value: String(index), label: String(item?.[tamil ? 1 : 0] || item?.[0] || index + 1) }));
    } else if (field.type === 'month') {
      items = Array.from({ length: 9 }, (_, index) => ({ value: String(index + 1), label: tamil ? (index + 1) + 'ம் மாதம்' : 'Month ' + (index + 1) }));
    } else if (field.type === 'weekday') {
      items = weekdays.map((item, index) => ({ value: String(index), label: item[tamil ? 1 : 0] }));
    } else if (field.type === 'choice') {
      items = field.options.map(item => ({ value: item.value, label: item[tamil ? 'ta' : 'en'] }));
    }
    return '<label><span>' + escapeHtml(label) + '</span><select id="calEventProfile_' + field.id + '" data-event-profile-field="' + field.id + '"><option value="">' +
      (tamil ? 'தேர்ந்தெடுக்கவும்' : 'Select') + '</option>' +
      items.map(item => '<option value="' + escapeHtml(item.value) + '"' + (String(draft[field.id] ?? '') === String(item.value) ? ' selected' : '') + '>' + escapeHtml(item.label) + '</option>').join('') +
      '</select></label>';
  };
  const refreshEventProfile = () => {
    const spec = EVENT_PROFILE_SPECS[selectedEventId];
    eventDetails.hidden = !spec;
    if (!spec) {
      eventDetails.open = false;
      eventProfileFields.innerHTML = '';
      eventProfileSummary.textContent = '';
      return;
    }
    eventDetails.open = true;
    eventProfileSummary.textContent = tamil ? spec.titleTa : spec.titleEn;
    const draft = eventProfileDrafts[selectedEventId] || {};
    eventProfileFields.innerHTML = spec.fields.map(field => profileFieldHtml(field, draft)).join('') +
      '<p class="cal-muhurtham-profile-note">' + escapeHtml(tamil ? spec.noteTa : spec.noteEn) + '</p>';
    eventProfileFields.querySelectorAll('[data-event-profile-field]').forEach(field =>
      field.addEventListener('change', onEventProfileChange)
    );
  };
  const readEventProfile = () => {
    const scope = selectedEventId;
    if (!EVENT_PROFILE_IDS.has(scope)) return null;
    const spec = EVENT_PROFILE_SPECS[scope];
    const values = {};
    for (const field of spec.fields) {
      const control = root.querySelector('[data-event-profile-field="' + field.id + '"]');
      if (field.type === 'checkbox') values[field.id] = Boolean(control?.checked);
      else {
        const value = control?.value ?? '';
        if (value === '') return null;
        values[field.id] = value;
      }
    }
    switch (scope) {
      case 'kumbabhishekam':
        return { scope, yajamanaStar: Number(values.yajamanaStar) + 1, deityGender: values.deityGender };
      case 'nishekam':
        return { scope, stars: [Number(values.personStar) + 1] };
      case 'pumsavanam':
        return { scope, pregnancyMonth: Number(values.pregnancyMonth) };
      case 'upanayanam':
        return { scope, veda: values.veda };
      case 'vidhai':
        return { scope, stars: [Number(values.farmerStar) + 1] };
      case 'maadu':
        return { scope, transactionType: values.transactionType };
      case 'aabaranam':
        return { scope, wearerGender: values.wearerGender };
      case 'kathirarukka':
        return { scope, ritualWitnessPresent: values.ritualWitnessPresent };
      case 'prayanam':
        return { scope, travelDirection: values.travelDirection };
      case 'thozhil':
        return { scope, weekdays: [Number(values.birthWeekday)] };
      case 'grihaPravesam':
        return { scope, homeOwnerStar: Number(values.homeOwnerStar) + 1 };
      default:
        return null;
    }
  };

  if (selectedEventId) {
    const savedEvent = MUHURTHAM_EVENTS.find(event => event.id === selectedEventId);
    if (savedEvent) categoryInput.value = savedEvent.category;
  }

  const windowHtml = item => {
    const start = formatLocal(item.startTs, timezone, utcOffsetMinutes, tamil);
    const end = formatLocal(item.endTs, timezone, utcOffsetMinutes, tamil);
    if (!start || !end || typeof start === 'string' || typeof end === 'string') return '';
    const dateLabel = start.date === end.date
      ? start.date
      : start.date + ' – ' + end.date;
    const lagna = Number(item.lagna);
    const lagnaName = signs[lagna]?.[tamil ? 1 : 0] || signs[lagna]?.[0] || '—';
    const starNumber = Number(item.nak);
    const starName = stars[starNumber - 1]?.[tamil ? 1 : 0] || stars[starNumber - 1]?.[0] || String(starNumber);
    const pushkara = Array.isArray(item.tags) && item.tags.some(tag => tag.code === 'pushkaraNavamsa');
    return '<article class="cal-muhurtham-window">' +
      '<strong>' + escapeHtml(dateLabel) + ' · ' + escapeHtml(start.time) + '–' + escapeHtml(end.time) + '</strong>' +
      '<span>' + (tamil ? 'திதி ' : 'Tithi ') + escapeHtml(item.tithi) + ' · ' + escapeHtml(starName) + ' · ' +
        (tamil ? 'லக்னம் ' : 'Lagna ') + escapeHtml(lagnaName) + '</span>' +
      (pushkara ? '<small>' + (tamil ? 'புஷ்கர நவாம்சம்' : 'Pushkara Navamsa') + '</small>' : '') +
    '</article>';
  };

  const categoryEvents = () => MUHURTHAM_EVENTS.filter(event =>
    event.category === categoryInput.value && COMPUTED_EVENT_IDS.has(event.id));
  const refreshSubcategories = () => {
    const events = categoryEvents();
    if (!events.some(event => event.id === selectedEventId)) selectedEventId = '';
    subcategoryInput.innerHTML = '<option value="">' +
      (tamil ? 'துணை நிகழ்ச்சியைத் தேர்ந்தெடுக்கவும்' : 'Select a sub-category') +
      '</option>' + events.map(event =>
      '<option value="' + event.id + '">' + escapeHtml(tamil ? event.ta : event.en) + '</option>'
    ).join('');
    subcategoryInput.value = selectedEventId;
    weddingDetails.hidden = selectedEventId !== 'vivaham';
    if (selectedEventId !== 'vivaham') { weddingDetails.open = false; }
    refreshEventProfile();
  };
  const visibleEvents = () => {
    const selected = eligibleMuhurthamEvents(currentResults, activeProfile).find(event => event.id === selectedEventId);
    return selected ? [selected] : [];
  };
  const eventReasonText = code => ({
    profile: tamil ? 'இந்த நிகழ்ச்சிக்குத் தேவையான நபர் / நிகழ்ச்சி விவரங்களை நிரப்பவும்.' : 'Enter the required participant or event details.',
    yajamanaTara: tamil ? 'யஜமானருக்கான தாராபலம் அனுகூலமாக இல்லை.' : 'Tara Bala is not favourable for the Yajamana.',
    janmaStar: tamil ? 'ஜன்ம நட்சத்திரம் இந்நிகழ்ச்சிக்கு விலக்கப்பட்டுள்ளது.' : 'The participant’s Janma Nakshatra is excluded for this event.',
    akashaPatalaYogini: tamil ? 'ஆகாச / பாதாள நிலை காரணமாக இந்த நேரம் விலக்கப்படுகிறது.' : 'This time is excluded because Agni-vasa is Akasha or Patala.',
    soolam: tamil ? 'தேர்ந்தெடுத்த பயணத் திசைக்கு வார சூலம் பொருந்துகிறது.' : 'Weekday Shoola blocks the selected travel direction.',
    yogini: tamil ? 'யோகினி முன் அல்லது இடப்புறத் திசையில் இருப்பதால் பயணம் விலக்கப்படுகிறது.' : 'The Yogini is ahead or to the left of the travel direction.',
    yoginiUnresolved: tamil ? 'இந்தத் திதிக்கான மூலைத் திசை யோகினி விதி வகைப்படுத்தப்படவில்லை.' : 'The diagonal Yogini direction is not classified for this tithi.',
    weekday: tamil ? 'இந்த வாரநாள் இந்நிகழ்ச்சிக்கு விலக்கப்பட்டுள்ளது.' : 'This weekday is excluded for this event.',
    janmaVara: tamil ? 'ஜன்ம வாரத்தில் தொழில் தொடங்குவது விலக்கப்பட்டுள்ளது.' : 'Starting work on the owner’s birth weekday is excluded.',
    weekdayGive: tamil ? 'மாடு கொடுத்தலுக்கு புதன் மற்றும் வெள்ளி விலக்கப்பட்டுள்ளன.' : 'Giving cattle is excluded on Wednesday and Friday.',
    pregnancyMonth: tamil ? 'பும்சவனம் மூன்றாம் கர்ப்ப மாதத்தில் மட்டுமே செய்யப்பட வேண்டும்.' : 'Pumsavanam must be performed in the third month of pregnancy.',
    vedaGraha: tamil ? 'தேர்ந்தெடுத்த வேதப் பிரிவுக்குரிய கிரகம் அஸ்தமனம் அல்லது நீசத்தில் உள்ளது.' : 'The planet for the selected Veda is combust or debilitated.',
    wearerGender: tamil ? 'இந்த ஆபரண விதி பெண்களுக்கானது.' : 'This jewellery rule is specific to women.',
    ritualWitness: tamil ? 'சுமங்கலி அல்லது கன்னி முன்னிலையில் ஏற்பாடு செய்யப்படவில்லை.' : 'A Sumangali or maiden is not confirmed as present.',
    houseOwnerMruta: tamil ? 'வீட்டு உரிமையாளரின் 22வது ம்ருத நட்சத்திரம் இந்நேரத்தில் உள்ளது.' : 'The house owner’s 22nd Mrityu Nakshatra is active.',
    venusRetrograde: tamil ? 'சுக்கிரன் வக்ர நிலையில் இருப்பதால் கிரகப்பிரவேச நேரம் விலக்கப்படுகிறது.' : 'Griha Pravesam is excluded while Venus is retrograde.',
    planetStateUnavailable: tamil ? 'சுக்கிரனின் நேரநிலை உறுதியாகக் கணக்கிடப்படவில்லை; இந்த நேரம் வகைப்படுத்தப்படவில்லை.' : 'Venus motion could not be verified; this time is not classified.',
    astaDataUnavailable: tamil ? 'இந்தத் தேதிக்கான குரு / சுக்கிர அஸ்தமன ஆதாரத் தரவு கிடைக்கவில்லை; இந்த நிகழ்ச்சிக்கு நேரம் வகைப்படுத்தப்படவில்லை.' : 'Jupiter / Venus combustion source data is unavailable for this date; this event cannot be classified.',
    lunarMonth: tamil ? 'இந்த நிகழ்ச்சிக்கு ஏற்ற அமாந்த சந்திர மாதம் இல்லை.' : 'The Amanta lunar month is not permitted for this event.',
    adhikaLunarMonth: tamil ? 'அதிக சந்திர மாதம் என்பதால் நேரம் வகைப்படுத்தப்படவில்லை.' : 'An Adhika lunar month is not classified for this event.',
    month: tamil ? 'இந்த நிகழ்ச்சிக்கான சூரிய மாத விதி பொருந்தவில்லை.' : 'The solar-month rule for this event is not satisfied.'
  })[code] || (tamil ? 'குறிப்பிட்ட விதி காரணமாக நேரம் தகுதியற்றது.' : 'This time does not satisfy the event rule.');

  const render = () => {
    // renderMuhurtaLagna() may replace its card after async Rasi Mana results;
    // always resolve the live panel instead of retaining a detached DOM node.
    const localTimes = getLocalTimes();
    const dayTimes = currentResults.find(item => item?.id === 'localSelectedDayTimes');
    if (dayTimes && localTimes) {
      const nalla = dayTimes.localNallaNeram?.windows || [];
      const nallaHtml = nalla.length ? nalla.map(item => {
        const start = formatLocal(item.startTs, timezone, utcOffsetMinutes, tamil);
        const end = formatLocal(item.endTs, timezone, utcOffsetMinutes, tamil);
        const range = start && end && typeof start !== 'string' && typeof end !== 'string' ? start.time + '–' + end.time : '—';
        const half = item.half === 'morning' ? (tamil ? 'காலை' : 'Morning') : (tamil ? 'பிற்பகல்' : 'Afternoon');
        return '<span>' + escapeHtml(half + ' · ' + (item.periodLabel?.[tamil ? 1 : 0] || item.period)) + ': ' + escapeHtml(range) + '</span>';
      }).join('') : '<span>' + (tamil ? 'இந்த நாளில் தடைக்காலங்களை நீக்கிய பின் நல்ல நேரம் கிடைக்கவில்லை.' : 'No favourable Gowri interval remains after exclusions.') + '</span>';
      const pdfLagnaHtml = pdfLagna && pdfLagna.startTime && pdfLagna.endTime
        ? '<article class="cal-pdf-lagna-time"><strong>' + (tamil ? 'லக்ன நேரம் · ' : 'Lagna time · ') + escapeHtml(pdfLagna.lagnaName || '—') + '</strong><span>' + escapeHtml(pdfLagna.startTime + '–' + pdfLagna.endTime) + '</span></article>'
        : '';
      const pushkara = dayTimes.pushkara;
      const pushkaraHtml = pushkara ? (pushkara.available
        ? '<article><strong>' + (tamil ? 'தாலி முடிச்சிடும் புஷ்கர நவாம்ச நேரம்' : 'Thali-tying Pushkara Navamsa') + '</strong><span>' + escapeHtml(pushkara.localTime) + '</span></article>'
        : '<article><strong>' + (tamil ? 'தாலி முடிச்சிடும் புஷ்கர நவாம்ச நேரம்' : 'Thali-tying Pushkara Navamsa') + '</strong><span>' + escapeHtml(pushkara.printedTime || '—') + (tamil ? ' · சேலம் அச்சு நேரம்; உள்ளூர் லக்ன மாற்றம் உறுதிப்படுத்தப்படவில்லை.' : ' · Salem printed time; local ascendant adjustment was not verified.') + '</span></article>') : '';
      localTimes.innerHTML = '<h4>' + (tamil ? 'தேர்ந்தெடுத்த நாளின் உள்ளூர் நேரங்கள்' : 'Selected date local timings') + '</h4><article><strong>' + (tamil ? 'கௌரி நல்ல நேரம்' : 'Gowri Nalla Neram') + '</strong>' + nallaHtml + '</article>' + pdfLagnaHtml + pushkaraHtml;
    } else { localTimes.replaceChildren(); }
    const visible = visibleEvents();
    count.textContent = calculationError
      ? ''
      : !hasLoaded
        ? (tamil ? 'கணக்கீடு நடைபெறுகிறது…' : 'Calculation in progress…')
        : categoryInput.value === 'caution'
          ? (selectedEventId ? (tamil ? 'கவன விதி' : 'Caution rule') : (tamil ? categoryEvents().length + ' கவன விதிகள்' : categoryEvents().length + ' caution rules'))
          : (tamil ? visible.length + ' தகுதியான நிகழ்ச்சிகள்' : visible.length + ' eligible events');
    list.innerHTML = visible.map(event => {
      const label = tamil ? event.ta : event.en;
      const selected = event.id === selectedEventId;
      return '<button type="button" class="cal-muhurtham-event-choice' + (selected ? ' is-selected' : '') +
        '" data-event-id="' + event.id + '" aria-pressed="' + String(selected) + '">' +
        '<strong>' + escapeHtml(label) + '</strong>' +
        '<span>' + escapeHtml(tamil ? CATEGORY_BY_ID.get(event.category)?.ta : CATEGORY_BY_ID.get(event.category)?.en) + '</span>' +
      '</button>';
    }).join('');
    if (calculationError) {
      list.innerHTML = '<p class="cal-muhurtham-empty is-error">' +
        (tamil ? 'கணக்கீடு தோல்வியடைந்தது: ' : 'Calculation failed: ') +
        escapeHtml(calculationError) + '</p>';
      detail.replaceChildren();
      return;
    }
    if (!visible.length) {
      list.innerHTML = '<p class="cal-muhurtham-empty">' +
        (hasLoaded
          ? (categoryInput.value === 'caution'
            ? (tamil ? 'தடை / கவன விதிகளில் ஒன்றைத் தேர்ந்தெடுக்கவும்.' : 'Select one of the restriction and caution rules.')
            : (tamil ? 'இந்தத் தேதிக்கு பொருந்தும் நிகழ்ச்சிகள் இல்லை.' : 'No eligible events for this date.'))
          : (tamil ? 'கணக்கீடு நடைபெறுகிறது…' : 'Calculating…')) +
      '</p>';
      detail.replaceChildren();
      selectedEventId = '';
      return;
    }
    if (!visible.some(event => event.id === selectedEventId)) selectedEventId = visible[0].id;
    const selected = visible.find(event => event.id === selectedEventId);
    if (selected.needsProfile) {
      detail.innerHTML = '<h4>' + escapeHtml(tamil ? selected.ta : selected.en) + '</h4><p class="cal-muhurtham-empty">' +
        (tamil ? 'இந்த நிகழ்ச்சிக்கான தனிப்பட்ட உள்ளீடுகளை மேலே நிரப்பிய பிறகே நேரம் கணக்கிடப்படும்.' : 'Enter the event-specific details above before calculating eligible times.') + '</p>';
    } else if (selected.notClassified) {
      const reasons = (selected.reasons || []).map(item => item?.code).filter(Boolean);
      const message = reasons.length ? [...new Set(reasons)].map(eventReasonText).join(' ') :
        (tamil ? 'ஒரு முக்கிய விதியின் பொருள் / கணித முறை உறுதிப்படுத்தப்படாததால் இந்த நிகழ்ச்சிக்கு சுப நேரம் வகைப்படுத்தப்படவில்லை.' : 'A required rule could not be interpreted reliably, so no auspicious time is classified for this event.');
      detail.innerHTML = '<h4>' + escapeHtml(tamil ? selected.ta : selected.en) + '</h4><p class="cal-muhurtham-empty">' +
        escapeHtml(message) + '</p>';
    } else if (selected.noWindows) {
      const reasons = (selected.reasons || []).map(item => item?.code).filter(Boolean);
      const message = reasons.length ? [...new Set(reasons)].map(eventReasonText).join(' ') :
        (tamil ? 'இந்தத் தேதியில் விதிகளுக்கு ஏற்ற நேரம் இல்லை.' : 'No time on this date satisfies the event rules.');
      detail.innerHTML = '<h4>' + escapeHtml(tamil ? selected.ta : selected.en) + '</h4><p class="cal-muhurtham-empty">' +
        escapeHtml(message) + '</p>';
    } else if (selected.id === 'dhanishtaPanchami' && selected.details?.nakshatraNumber) {
      const item = selected.details;
      const selectedAt = formatLocal(item.selectedTs, timezone, utcOffsetMinutes, tamil);
      const starEnd = formatLocal(item.nakshatraEndTs, timezone, utcOffsetMinutes, tamil);
      const periodEnd = item.applies ? formatLocal(item.periodEndTs, timezone, utcOffsetMinutes, tamil) : null;
      const starName = stars[item.nakshatraNumber - 1]?.[tamil ? 1 : 0] || stars[item.nakshatraNumber - 1]?.[0] || String(item.nakshatraNumber);
      const selectedLabel = selectedAt && typeof selectedAt !== 'string' ? selectedAt.date + ' · ' + selectedAt.time : '—';
      const starEndLabel = starEnd && typeof starEnd !== 'string' ? starEnd.date + ' · ' + starEnd.time : '—';
      const periodEndLabel = periodEnd && typeof periodEnd !== 'string' ? periodEnd.date + ' · ' + periodEnd.time : '—';
      const body = item.applies
        ? '<span>' + (tamil ? 'தோஷக் காலம்' : 'Dosha period') + ': ' + escapeHtml(item.durationMonths) + (tamil ? ' மாதங்கள்' : ' months') + '</span>' +
          '<strong>' + (tamil ? 'தோஷக் காலம் முடியும் நாள்' : 'Period ends') + ': ' + escapeHtml(periodEndLabel) + '</strong>'
        : '<strong>' + (tamil ? 'தனிஷ்டா பஞ்சமி தோஷம் இல்லை' : 'No Dhanishta Panchami Dosha') + '</strong>';
      detail.innerHTML = '<h4>' + escapeHtml(tamil ? selected.ta : selected.en) + '</h4>' +
        '<div class="cal-muhurtham-window-list"><article class="cal-muhurtham-window">' +
        '<strong>' + (tamil ? 'தேர்ந்தெடுத்த மரண நேரம்' : 'Selected death date and time') + ': ' + escapeHtml(selectedLabel) + '</strong>' +
        '<span>' + (tamil ? 'நட்சத்திரம்' : 'Nakshatra') + ': ' + escapeHtml(starName) + ' · ' +
          (tamil ? 'நட்சத்திரம் முடியும் நேரம்' : 'Nakshatra ends') + ': ' + escapeHtml(starEndLabel) + '</span>' + body + '</article></div>';
    } else if (selected.category === 'caution') {
      detail.innerHTML = '<h4>' + escapeHtml(tamil ? selected.ta : selected.en) + '</h4>' +
        '<div class="cal-muhurtham-window-list"><article class="cal-muhurtham-window"><span>' +
        escapeHtml(tamil ? (selected.noteTa || 'இந்த விதிக்கான விவரம் மூல நூலில் குறிப்பிடப்பட்டுள்ளது.') : (selected.noteEn || 'See the source rule for this restriction.')) +
        '</span></article></div>';
    } else if (selected.id === 'tithiTarpanam' && selected.details) {
      const item = selected.details;
      const deathAt = formatLocal(item.selectedTs, timezone, utcOffsetMinutes, tamil);
      const pakshaLabel = item.paksha === 'shukla' ? (tamil ? 'சுக்ல பட்சம்' : 'Shukla Paksha') : (tamil ? 'கிருஷ்ண பட்சம்' : 'Krishna Paksha');
      const deathYearLabel = Number(item.deathYear || 0);
      const observances = Array.isArray(item.observances) ? item.observances.slice(0, 2) : [];
      const observanceHtml = observances.map(observance => {
        const chosen = observance.chosen;
        const yearLabel = Number(observance.year || 0);
        const roleLabel = observance.role === 'last-completed'
          ? (tamil ? 'கடைசியாக முடிந்த வருடாந்திரத் திதி' : 'Last completed annual tithi')
          : observance.role === 'first-annual'
            ? (tamil ? 'முதல் வருடாந்திரத் திதி' : 'First annual tithi')
            : (tamil ? 'அடுத்த வருடாந்திரத் திதி' : 'Next annual tithi');
        if (!chosen || observance.status !== 'calculated') {
          return '<article class="cal-muhurtham-window"><strong>' + escapeHtml(roleLabel + ' · ' + yearLabel) + '</strong>' +
            '<span>' + escapeHtml(tamil ? 'இந்த ஆண்டிற்கான திதி தர்ப்பண நாளை ஆதாரங்களுடன் வகைப்படுத்த முடியவில்லை.' : 'The annual tithi date could not be classified from the available rules.') + '</span></article>';
        }
        const tithiStartAt = formatLocal(chosen.tithiStartTs, timezone, utcOffsetMinutes, tamil);
        const tithiEndAt = formatLocal(chosen.tithiEndTs, timezone, utcOffsetMinutes, tamil);
        const tithiSpan = tithiStartAt && tithiEndAt && typeof tithiStartAt !== 'string' && typeof tithiEndAt !== 'string' ? tithiStartAt.time + '–' + tithiEndAt.time : '—';
        const aparahnaStartAt = formatLocal(chosen.aparahnaStartTs, timezone, utcOffsetMinutes, tamil);
        const aparahnaEndAt = formatLocal(chosen.aparahnaEndTs, timezone, utcOffsetMinutes, tamil);
        const aparahnaSpan = aparahnaStartAt && aparahnaEndAt && typeof aparahnaStartAt !== 'string' && typeof aparahnaEndAt !== 'string' ? aparahnaStartAt.time + '–' + aparahnaEndAt.time : '—';
        const kutapaStartAt = formatLocal(chosen.kutapaStartTs, timezone, utcOffsetMinutes, tamil);
        const kutapaEndAt = formatLocal(chosen.kutapaEndTs, timezone, utcOffsetMinutes, tamil);
        const kutapaSpan = kutapaStartAt && kutapaEndAt && typeof kutapaStartAt !== 'string' && typeof kutapaEndAt !== 'string' ? kutapaStartAt.time + '–' + kutapaEndAt.time : '—';
        const dateLabel = chosen.date.split('-').reverse().join('/');
        const durationHours = (chosen.tithiOverlapMs / 3600000).toFixed(2);
        const selectionText = observance.selectionRule === 'kutapa-to-aparahna-end'
          ? (tamil ? 'குடப காலம் முதல் அபராஹ்ணம் முடிவு வரை திதி நிலைத்திருந்ததால் தேர்வு.' : 'Tithi spans Kutapa through Aparahna end.')
          : (tamil ? 'அபராஹ்ணத்தில் திதி நிலை அடிப்படையில் தேர்வு.' : 'Selected by tithi pervasion during Aparahna.');
        return '<article class="cal-muhurtham-window">' +
          '<strong>' + escapeHtml(roleLabel + ' · ' + yearLabel + ': ' + dateLabel) + '</strong>' +
          '<span>' + (tamil ? 'குடபம்' : 'Kutapa') + ': ' + escapeHtml(kutapaSpan) + ' · ' + (tamil ? 'அபராஹ்ணம்' : 'Aparahna') + ': ' + escapeHtml(aparahnaSpan) + '</span>' +
          '<span>' + (tamil ? 'அபராஹ்ணத்தில் திதி நேரம்' : 'Tithi during Aparahna') + ': ' + escapeHtml(tithiSpan) + ' · ' +
            (tamil ? 'நீடிப்பு' : 'Overlap') + ': ' + escapeHtml(durationHours) + (tamil ? ' மணி' : ' h') + '</span>' +
          '<small>' + escapeHtml(selectionText) + '</small></article>';
      }).join('');
      detail.innerHTML = '<h4>' + escapeHtml(tamil ? selected.ta : selected.en) + '</h4>' +
        '<div class="cal-muhurtham-window-list">' +
        '<article class="cal-muhurtham-window"><strong>' + (tamil ? 'இறந்த தேதி மற்றும் நேரம்' : 'Date and time of death') + ': ' +
        escapeHtml(deathAt && typeof deathAt !== 'string' ? deathAt.date + ' · ' + deathAt.time : '—') + '</strong>' +
        '<span>' + (tamil ? 'இறந்த நேரத் திதி' : 'Tithi at death') + ': ' + escapeHtml(item.deathTithiName || item.deathTithiNumber) + ' · ' +
        escapeHtml(pakshaLabel) + ' · ' + (tamil ? 'அமாந்த மாதம்' : 'Amanta month') + ': ' +
        escapeHtml(item.lunarMonthTa || item.lunarMonthNumber || '—') + '</span></article>' +
        observanceHtml + '</div>';
    } else {
      detail.innerHTML = '<h4>' + escapeHtml(tamil ? selected.ta : selected.en) + '</h4>' +
        '<div class="cal-muhurtham-window-list">' + selected.windows.map(windowHtml).join('') + '</div>';
    }
    list.querySelectorAll('[data-event-id]').forEach(button => {
      button.addEventListener('click', () => {
        selectedEventId = button.dataset.eventId;
        subcategoryInput.value = selectedEventId;
        refreshSubcategories();
        render();
      });
    });
  };

  const calculate = async profile => {
    const ticket = ++request;
    count.textContent = tamil ? 'தேர்ந்தெடுத்த நாளுக்கான நேரங்கள் கணக்கிடப்படுகின்றன…' : 'Calculating times for this date…';
    hasLoaded = false;
    render();
    try {
      const result = await options.calculate(profile);
      if (ticket !== request || !isCurrentPanel()) return;
      currentResults = Array.isArray(result) ? result : [];
      activeProfile = profile;
      calculationError = '';
      hasLoaded = true;
      render();
    } catch (error) {
      if (ticket !== request || !isCurrentPanel()) return;
      currentResults = [];
      activeProfile = profile;
      calculationError = String(error?.message || error);
      hasLoaded = true;
      render();
    }
  };

  let previousEventProfileKey = EVENT_PROFILE_IDS.has(weddingProfile?.scope) ? JSON.stringify(weddingProfile) : '';
  const onEventProfileChange = () => {
    const next = readEventProfile();
    const key = next ? JSON.stringify(next) : '';
    if (key === previousEventProfileKey) return;
    if (!next && !previousEventProfileKey) return;
    previousEventProfileKey = key;
    if (next) void calculate(next);
    else if (activeProfile) void calculate(null);
    else {
      render();
      count.textContent = tamil ? 'நிகழ்ச்சிக்குத் தேவையான உள்ளீடுகளைத் தேர்ந்தெடுக்கவும்.' : 'Complete the required event details.';
    }
  };

  const profileControls = [
    'calMuhurthamBrideRasi','calMuhurthamBrideLagna','calMuhurthamBrideStar',
    'calMuhurthamGroomRasi','calMuhurthamGroomLagna','calMuhurthamGroomStar'
  ];
  let previousProfileKey = '';
  const onProfileChange = () => {
    const next = readWeddingProfile();
    const key = next ? JSON.stringify(next) : '';
    if (key === previousProfileKey) return;
    if (!next && !previousProfileKey) return;
    previousProfileKey = key;
    if (next) void calculate(next);
    else if (activeProfile) void calculate(null);
  };
  for (const id of profileControls) root.querySelector('#' + id)?.addEventListener('change', onProfileChange);
  root.querySelector('#calMuhurthamBrideEldest')?.addEventListener('change', onProfileChange);
  root.querySelector('#calMuhurthamGroomEldest')?.addEventListener('change', onProfileChange);
  categoryInput.addEventListener('change', () => {
    selectedEventId = '';
    previousProfileKey = '';
    previousEventProfileKey = '';
    refreshSubcategories();
    if (activeProfile) void calculate(null);
    else render();
  });
  subcategoryInput.addEventListener('change', () => {
    selectedEventId = subcategoryInput.value;
    previousProfileKey = '';
    previousEventProfileKey = '';
    refreshSubcategories();
    if (selectedEventId === 'vivaham') {
      weddingDetails.open = true;
      const profile = readWeddingProfile();
      if (profile) { previousProfileKey = JSON.stringify(profile); void calculate(profile); }
      else {
        currentResults = []; activeProfile = null; hasLoaded = false; calculationError = '';
        render();
        count.textContent = tamil ? 'திருமணத்திற்கு மணமகள் / மணமகன் விவரங்களைத் தேர்ந்தெடுக்கவும்.' : 'Enter bride and groom details for marriage.';
      }
    } else if (EVENT_PROFILE_IDS.has(selectedEventId)) {
      weddingDetails.open = false;
      const profile = readEventProfile();
      if (profile) { previousEventProfileKey = JSON.stringify(profile); void calculate(profile); }
      else if (activeProfile) void calculate(null);
      else {
        render();
        count.textContent = tamil ? 'நிகழ்ச்சிக்குத் தேவையான உள்ளீடுகளைத் தேர்ந்தெடுக்கவும்.' : 'Complete the required event details.';
      }
    } else {
      weddingDetails.open = false;
      if (activeProfile) void calculate(null); else render();
    }
  });
  refreshSubcategories();
  if (options.initialResults) {
    currentResults = options.initialResults;
    hasLoaded = true;
    activeProfile = options.initialProfile || weddingProfile || null;
    render();
  } else {
    render();
    void calculate(weddingProfile || null);
  }
  return { recalculate: profile => calculate(profile) };
}
