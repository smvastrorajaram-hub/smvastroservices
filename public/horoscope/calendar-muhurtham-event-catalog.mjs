// SMV CALENDAR — first-phase Muhurtham event catalogue.
// Event labels and the 27 Sarva Muhurtha entries are transcribed from
// public/assets/PANCHA MUHURAT.zip (calendar-karyangal-data.mjs).
// This file is catalogue-only: it deliberately does not calculate a Muhurtham
// verdict or time window. Date-specific rule evaluation is a later phase.

export const MUHURTHAM_SUPPORTED_YEARS = Object.freeze({ min: 1800, max: 2399 });

export const MUHURTHAM_EVENT_CATEGORIES = Object.freeze([
  { id: 'all', ta: 'அனைத்தும்', en: 'All events' },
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
  { id: 'grihaArambam', category: 'subha', ta: 'புதுமனை கட்டத் தொடங்குதல்', en: 'Starting house construction', noteTa: 'மூல அட்டவணையில் ஆனி, ஆடி, புரட்டாசி, மார்கழி மாதங்கள் தவிர்க்கப்பட்டு 8/12ம் இடச் சுத்தி குறிப்பிடப்பட்டுள்ளது.' },
  { id: 'grihaPravesam', category: 'subha', ta: 'புதுமனை புகுதல் / கிரகப்பிரவேசம்', en: 'Housewarming (Grihapravesam)', noteTa: 'மூல அட்டவணையில் ஆனி, ஆடி, புரட்டாசி, மார்கழி மாதங்கள் தவிர்க்கப்பட்டு குரு/சுக்கிர அஸ்தமனம் மற்றும் 8/12ம் இடச் சுத்தி பார்க்கப்படுகிறது.' },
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
  { id: 'maadu', category: 'daily', ta: 'மாடு முதலான கால்நடைகள் வாங்குதல் / விற்றல்', en: 'Buying or selling cattle', noteTa: 'மூல அட்டவணையில் 8ம் இடச் சுத்தி; மாடு கொடுத்தலுக்கு புதன்/வெள்ளி தவிர்ப்பு குறிப்பிடப்பட்டுள்ளது.' },
  { id: 'marundunnal', category: 'daily', ta: 'நோயாளி மருந்து தொடங்குதல்', en: 'Patient starting medicine', noteTa: 'மூல அட்டவணை: ஞாயிறு நன்று; 8ம் இடச் சுத்தி.' },
  { id: 'kulithal', category: 'daily', ta: 'நோயாளி நீராடுதல்', en: 'Patient taking a bath', noteTa: 'மூல அட்டவணை: பகல் நேரம்; செவ்வாய், புதன், வியாழன் நன்று.' },
  { id: 'prayanam', category: 'daily', ta: 'பயணம் தொடங்குதல்', en: 'Starting a journey', noteTa: 'மூல அட்டவணை: சூலம்/யோகினி தவிர்ப்பு; புதன், வியாழன், வெள்ளி நன்று.' },
  { id: 'kadan', category: 'daily', ta: 'கடன் தீர்த்தல்', en: 'Repaying a debt', noteTa: 'மூல அட்டவணையில் செவ்வாய்/ஞாயிறு/சனி, மேஷம்/விருச்சிகம், விஷ்டி மற்றும் சர லக்னம் தொடர்பான தனி குறிப்புகள் உள்ளன.' },

  { id: 'dhanishtaPanchami', category: 'asubha', ta: 'தனிஷ்டா பஞ்சமி', en: 'Dhanishta Panchami', stageNote: true },
  { id: 'theettu', category: 'asubha', ta: 'தீட்டு / அசௌச விவரம்', en: 'Theettu / ritual-impurity period', stageNote: true },
  { id: 'tithiTarpanam', category: 'asubha', ta: 'திதி தர்ப்பணம்', en: 'Tithi Tarpanam', stageNote: true },

  { id: 'mrutaNakshatra', category: 'caution', ta: 'ம்ருத நட்சத்திரம்', en: 'Mruta Nakshatra', noteTa: 'ZIP-இல் உள்ள நிலையான குறிப்பின்படி சூரியன் இருக்கும் நட்சத்திரம், அதற்கு முந்தையது, அடுத்தது ஆகியவை ம்ருத நட்சத்திரங்களாகக் கருதப்பட்டு சுபகாரியங்களுக்கு விலக்கப்படுகின்றன; திருவாதிரை பிரவேசத்திற்குப் பின் 10 நாட்கள் என்ற குறிப்பும் உள்ளது.' },
  { id: 'noLendingNakshatra', category: 'caution', ta: 'கடன் கொடுக்க / வாங்கத் தவிர்க்க வேண்டிய நட்சத்திரங்கள்', en: 'Nakshatras to avoid for lending or borrowing', noteTa: 'ZIP-இல் கடன் கொடுக்க/வாங்க, பயணம், அறுவைச் சிகிச்சை போன்றவற்றுக்கு விலக்கு எனக் குறிக்கப்பட்ட 12 நட்சத்திர எண்கள் உள்ளன.' }
]);

const EVENT_BY_ID = new Map(MUHURTHAM_EVENTS.map(event => [event.id, event]));
const CATEGORY_BY_ID = new Map(MUHURTHAM_EVENT_CATEGORIES.map(category => [category.id, category]));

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

export function renderMuhurthamEventCatalog({ date, tamil = true } = {}) {
  const title = tamil ? 'புதிய முகூர்த்தம்' : 'New Muhurtham';
  if (!validMuhurthamDate(date)) {
    return `<div class="cal-muhurtham-panel"><header class="cal-muhurtham-heading"><h3>${title}</h3></header><p class="cal-muhurtham-range-note">${tamil ? 'முகூர்த்தப் பகுதி 1800–2399 ஆண்டுகளுக்குள் தேர்ந்தெடுக்கப்பட்ட தேதிகளுக்கே கிடைக்கும்.' : 'The Muhurtham section supports selected dates from 1800 through 2399 only.'}</p></div>`;
  }
  const dateLabel = new Date(date + 'T12:00:00Z').toLocaleDateString(tamil ? 'ta-IN' : 'en-IN', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  });
  const categories = MUHURTHAM_EVENT_CATEGORIES.map(category =>
    `<option value="${category.id}">${escapeHtml(tamil ? category.ta : category.en)}</option>`
  ).join('');
  return `
    <div class="cal-muhurtham-panel" data-muhurtham-date="${date}">
      <header class="cal-muhurtham-heading">
        <div><p class="cal-muhurtham-eyebrow">${tamil ? 'தேர்ந்தெடுத்த நாள்' : 'Selected date'}</p><h3>${title}</h3></div>
        <strong class="cal-muhurtham-date">${escapeHtml(dateLabel)}</strong>
      </header>
      <div class="cal-muhurtham-controls">
        <label><span>${tamil ? 'நிகழ்ச்சி வகை' : 'Event category'}</span><select id="calMuhurthamCategory">${categories}</select></label>
        <label><span>${tamil ? 'நிகழ்ச்சியைத் தேடுக' : 'Search events'}</span><input id="calMuhurthamSearch" type="search" maxlength="80" placeholder="${tamil ? 'திருமணம், காது குத்த…' : 'Marriage, ear piercing…'}"></label>
      </div>
      <p class="cal-muhurtham-count" id="calMuhurthamCount" aria-live="polite"></p>
      <div class="cal-muhurtham-event-list" id="calMuhurthamEventList"></div>
      <p class="cal-muhurtham-phase-note">${tamil
        ? 'இது முதல் கட்டம்: ZIP-இல் உள்ள நிகழ்ச்சி வகைகள் மற்றும் நிலையான குறிப்புகளுடன், நீங்கள் குறிப்பிட்ட தனிஷ்டா பஞ்சமி, தீட்டு, திதி தர்ப்பணம் போன்ற அசுப/பித்ரு வகைகளும் பட்டியலாக மட்டும் காட்டப்படுகின்றன. தேர்ந்தெடுத்த தேதிக்கான சுப/அசுப முடிவு அல்லது நேரம் இன்னும் கணக்கிடப்படவில்லை.'
        : 'Phase 1: this view lists event types and fixed notes from the ZIP, plus the Dhanishta Panchami, Theettu and Tithi Tarpanam categories you named. A date-specific verdict or time window is not calculated yet.'}</p>
      <p class="cal-muhurtham-next-note">${tamil
        ? 'அடுத்த கட்டத்தில் நிகழ்ச்சிக்கேற்ப மணமகன்/மணமகள் ராசி, லக்னம், நட்சத்திரம் போன்ற உள்ளீடுகள்; தாலி கட்டும் நேரம் மற்றும் புஷ்கர நவாம்சம் உள்ளிட்ட நேரக் கணக்கீடுகள் தனித்தனியாக இணைக்கப்படும்.'
        : 'The next phase will add event-specific inputs (including bride/groom Rasi, Lagna and Nakshatra) and dedicated timing calculations such as thali-tying and Pushkara Navamsa.'}</p>
    </div>`;
}

export function bindMuhurthamEventCatalog(root, tamil = true) {
  if (!root) return;
  const categoryInput = root.querySelector('#calMuhurthamCategory');
  const searchInput = root.querySelector('#calMuhurthamSearch');
  const count = root.querySelector('#calMuhurthamCount');
  const list = root.querySelector('#calMuhurthamEventList');
  if (!categoryInput || !searchInput || !count || !list) return;

  const render = () => {
    const selectedCategory = categoryInput.value || 'all';
    const query = String(searchInput.value || '').trim().toLocaleLowerCase(tamil ? 'ta-IN' : 'en-IN');
    const visible = MUHURTHAM_EVENTS.filter(event => {
      if (selectedCategory !== 'all' && event.category !== selectedCategory) return false;
      const searchable = (event.ta + ' ' + event.en + ' ' + (event.noteTa || '')).toLocaleLowerCase(tamil ? 'ta-IN' : 'en-IN');
      return !query || searchable.includes(query);
    });
    count.textContent = tamil ? visible.length + ' நிகழ்ச்சி வகைகள்' : visible.length + ' event types';
    list.innerHTML = visible.map(event => {
      const category = CATEGORY_BY_ID.get(event.category);
      const label = tamil ? event.ta : event.en;
      const note = event.noteTa
        ? (tamil ? event.noteTa : 'Traditional rule note is available in Tamil in the source material.')
        : (tamil ? 'இந்த நிகழ்ச்சிக்கான தனிப்பட்ட விதிகள் அடுத்த கட்டத்தில் சரிபார்த்து இணைக்கப்படும்.' : 'Event-specific rules will be reviewed and added in the next phase.');
      const caution = event.stageNote
        ? (tamil ? 'இந்த நிகழ்ச்சி வகை மட்டும் சேர்க்கப்பட்டுள்ளது; காலம், கால அளவு மற்றும் பொருந்தும் நபர் விதிகள் இன்னும் நிர்ணயிக்கப்படவில்லை.' : 'The event type is listed only; its period, duration and person-specific rules are not defined yet.')
        : '';
      return `<article class="cal-muhurtham-event-card" data-category="${event.category}" data-event-id="${event.id}">
        <div class="cal-muhurtham-event-top"><strong>${escapeHtml(label)}</strong><span>${escapeHtml(tamil ? category.ta : category.en)}</span></div>
        <p>${escapeHtml(note)}</p>${caution ? `<small>${escapeHtml(caution)}</small>` : ''}
      </article>`;
    }).join('');
    if (!visible.length) list.innerHTML = `<p class="cal-muhurtham-empty">${tamil ? 'பொருந்தும் நிகழ்ச்சிகள் இல்லை.' : 'No matching event types.'}</p>`;
  };
  categoryInput.addEventListener('change', render);
  searchInput.addEventListener('input', render);
  render();
}
