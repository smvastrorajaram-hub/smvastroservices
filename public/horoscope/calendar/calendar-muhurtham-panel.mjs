import { CEREMONY_TYPES, INITIAL_RULE_CATALOG } from '../muhurtham/rule-based-engine.mjs?v=20261202-online-source-events-and-places-v2';
import { calculateMuhurthamForDate } from '../muhurtham/existing-panchanga-adapter.mjs?v=20261203-muhurtham-location-event-results-v1';
import { CEREMONY_RULE_CATALOGS, evaluateAnnaprashanaMonthRule } from '../muhurtham/ceremony-rule-catalogs.mjs?v=20261202-online-source-events-and-places-v2';
import { getCeremonyInputProfile, validateCeremonyInputs } from '../muhurtham/ceremony-input-schema.mjs?v=20261202-online-source-events-and-places-v2';
import { summarizeMuhurthamWindows } from '../muhurtham/simple-result-summary.mjs?v=20261202-simple-results-v1';

const root = document.getElementById('smvCalendarMuhurtham');
if (root) {
  const $ = selector => root.querySelector(selector);
  const language = () => document.documentElement.lang === 'ta' ? 'ta' : 'en';
  const L = (en, ta) => language() === 'ta' ? ta : en;
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const parseDisplayDate = value => {
    const match = /^(\d{1,2})\/(\d{1,2})\/(\d{3,4})$/.exec(String(value || '').trim());
    if (!match) return null;
    const day = Number(match[1]), month = Number(match[2]), year = Number(match[3]);
    if (year < 600 || year > 2999) return null;
    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return [String(year).padStart(4, '0'), String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
  };
  const formatDate = iso => {
    const [year, month, day] = String(iso).split('-');
    return [day, month, year].join('/');
  };
  const today = () => {
    const now = new Date();
    return [String(now.getFullYear()).padStart(4, '0'), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  };
  const saved = (() => {
    try { return JSON.parse(localStorage.getItem('smv-calendar-settings') || '{}'); }
    catch { return {}; }
  })();
  const defaults = {
    latitude: Number.isFinite(Number(saved.lat)) ? Number(saved.lat) : 11.2342,
    longitude: Number.isFinite(Number(saved.lon)) ? Number(saved.lon) : 78.8808,
    offset: Number.isFinite(Number(saved.offset)) ? Number(saved.offset) : 330
  };
  const catalog = Object.freeze({ ...INITIAL_RULE_CATALOG, ...CEREMONY_RULE_CATALOGS });
  const NAKSHATRA_OPTIONS = Object.freeze([
    [1, 'அஸ்வினி', 'Ashwini'],
    [2, 'பரணி', 'Bharani'],
    [3, 'கார்த்திகை', 'Krittika'],
    [4, 'ரோகிணி', 'Rohini'],
    [5, 'மிருகசீரிடம்', 'Mrigashira'],
    [6, 'திருவாதிரை', 'Ardra'],
    [7, 'புனர்பூசம்', 'Punarvasu'],
    [8, 'பூசம்', 'Pushya'],
    [9, 'ஆயில்யம்', 'Ashlesha'],
    [10, 'மகம்', 'Magha'],
    [11, 'பூரம்', 'Purva Phalguni'],
    [12, 'உத்திரம்', 'Uttara Phalguni'],
    [13, 'ஹஸ்தம்', 'Hasta'],
    [14, 'சித்திரை', 'Chitra'],
    [15, 'சுவாதி', 'Swati'],
    [16, 'விசாகம்', 'Vishakha'],
    [17, 'அனுஷம்', 'Anuradha'],
    [18, 'கேட்டை', 'Jyeshtha'],
    [19, 'மூலம்', 'Mula'],
    [20, 'பூராடம்', 'Purva Ashadha'],
    [21, 'உத்திராடம்', 'Uttara Ashadha'],
    [22, 'திருவோணம்', 'Shravana'],
    [23, 'அவிட்டம்', 'Dhanishtha'],
    [24, 'சதயம்', 'Shatabhisha'],
    [25, 'பூரட்டாதி', 'Purva Bhadrapada'],
    [26, 'உத்திரட்டாதி', 'Uttara Bhadrapada'],
    [27, 'ரேவதி', 'Revati']
  ]);
  const RASI_OPTIONS = Object.freeze([
    [1, 'மேஷம்', 'Aries'], [2, 'ரிஷபம்', 'Taurus'], [3, 'மிதுனம்', 'Gemini'],
    [4, 'கடகம்', 'Cancer'], [5, 'சிம்மம்', 'Leo'], [6, 'கன்னி', 'Virgo'],
    [7, 'துலாம்', 'Libra'], [8, 'விருச்சிகம்', 'Scorpio'], [9, 'தனுசு', 'Sagittarius'],
    [10, 'மகரம்', 'Capricorn'], [11, 'கும்பம்', 'Aquarius'], [12, 'மீனம்', 'Pisces']
  ]);
  const selectedPlaces = new Map();
  const locationSuggestions = new Map();
  const locationSearchControllers = new Map();
  const pendingLocationSelections = new Map();
  const fieldDefinitions = {
    'child.birthPlace': { type: 'location', label: 'குழந்தை பிறந்த இடம்', en: "Child's birth place" },
    'death.date': { type: 'date', label: 'இறந்த தேதி', en: 'Date of death' },
    'death.time': { type: 'time', label: 'இறந்த நேரம்', en: 'Time of death' },
    'death.place': { type: 'location', label: 'இறந்த இடம்', en: 'Place of death' },
    'ancestor.deathDate': { type: 'date', label: 'முன்னோர் இறந்த தேதி', en: "Ancestor's date of death" },

    'child.birthDate': { type: 'date', label: 'குழந்தையின் பிறந்த தேதி', en: "Child's birth date" },
    'child.birthTime': { type: 'time', label: 'குழந்தையின் பிறந்த நேரம்', en: "Child's birth time" },
    'child.birthNakshatra': { type: 'select', label: 'குழந்தையின் பிறந்த நட்சத்திரம்', en: "Child's birth nakshatra", options: NAKSHATRA_OPTIONS },
    'groom.isFirstBornSon': { type: 'select', label: 'மணமகன் முதற்பிறந்த ஆண் மகனா?', en: 'Is the groom the first-born son?', options: [
      ['yes','ஆம்','Yes'],['no','இல்லை','No']
    ] },
    'groom.birthNakshatra': { type: 'select', label: 'மணமகனின் பிறந்த நட்சத்திரம்', en: "Groom's birth nakshatra", options: NAKSHATRA_OPTIONS },
    'groom.birthRasi': { type: 'select', label: 'மணமகனின் பிறந்த ராசி', en: "Groom's birth Rasi", options: RASI_OPTIONS },
    'groom.birthLagna': { type: 'select', label: 'மணமகனின் பிறந்த லக்னம்', en: "Groom's birth Lagna", options: RASI_OPTIONS },
    'bride.isFirstBornDaughter': { type: 'select', label: 'மணமகள் முதற்பிறந்த பெண் மகளா?', en: 'Is the bride the first-born daughter?', options: [
      ['yes','ஆம்','Yes'],['no','இல்லை','No']
    ] },
    'bride.birthNakshatra': { type: 'select', label: 'மணமகளின் பிறந்த நட்சத்திரம்', en: "Bride's birth nakshatra", options: NAKSHATRA_OPTIONS },
    'bride.birthRasi': { type: 'select', label: 'மணமகளின் பிறந்த ராசி', en: "Bride's birth Rasi", options: RASI_OPTIONS },
    'bride.birthLagna': { type: 'select', label: 'மணமகளின் பிறந்த லக்னம்', en: "Bride's birth Lagna", options: RASI_OPTIONS },
    'tradition.monthParityConvention': { type: 'select', label: 'மாதக் கணக்கீட்டு மரபு', en: 'Month sequence branch', options: [
      ['boy-even-months-from-sixth', 'ஆண் குழந்தை: 6, 8, 10, 12', 'Boy: 6, 8, 10, 12'],
      ['girl-odd-months-from-fifth', 'பெண் குழந்தை: 5, 7, 9, 11', 'Girl: 5, 7, 9, 11']
    ] },
    'tradition.upanayanaMonthBranch': { type: 'select', label: 'காலப்பிரகாசிகை மாதக் கிளை', en: 'Kalaprakashika solar-month branch', options: [
      ['chaitra-vaishakha','சித்திரை / வைகாசி (மேஷம் / ரிஷபம்)','Chaitra / Vaishakha (Aries / Taurus)'],
      ['jyeshtha-ashadha','ஆனி / ஆடி (மிதுனம் / கடகம்)','Jyeshtha / Ashadha (Gemini / Cancer)'],
      ['aswayuja-krittika','ஐப்பசி / கார்த்திகை (துலாம் / விருச்சிகம்)','Aswayuja / Krittika (Libra / Scorpio)']
    ] },
    'tradition.upakarmaVeda': { type: 'select', label: 'வேத சாகை', en: 'Vedic branch', options: [
      ['yajur','யஜுர்வேதம்','Yajur Veda'],['rig','ரிக்வேதம்','Rig Veda'],['sama','சாமவேதம்','Sama Veda']
    ] },
    'tradition.upakarmaRegion': { type: 'select', label: 'நர்மதை ஆற்றின் அடிப்படையிலான பிராந்தியம்', en: 'Region relative to the Narmada', options: [
      ['south-of-narmada','நர்மதைக்கு தெற்கே','South of Narmada'],['north-of-narmada','நர்மதைக்கு வடக்கே','North of Narmada']
    ] },
    'property.facingDirection': { type: 'select', label: 'வீட்டின் வாசல் திசை', en: 'House entrance direction', options: [
      ['east','கிழக்கு','East'],['south','தெற்கு','South'],['west','மேற்கு','West'],['north','வடக்கு','North']
    ] },
    'property.condition': { type: 'select', label: 'வீட்டின் நிலை', en: 'Property condition', options: [
      ['new','புதிய வீடு','New'],['old','பழைய வீடு','Old'],['other','மற்ற நிலை','Other']
    ] },
    'householder.birthNakshatra': { type: 'select', label: 'வீட்டுத் தலைவரின் பிறந்த நட்சத்திரம்', en: "Householder's birth nakshatra", options: NAKSHATRA_OPTIONS },
    'deity.installationType': { type: 'text', label: 'பிரதிஷ்டை / நிறுவல் வகை', en: 'Installation type' },
    'event.description': { type: 'text', label: 'நிகழ்ச்சி விவரம்', en: 'Event description' }
  };
  const readField = (object, path) => path.split('.').reduce((node, key) => node?.[key], object);
  const writeField = (object, path, value) => {
    const keys = path.split('.');
    let node = object;
    for (const key of keys.slice(0, -1)) node = node[key] ||= {};
    node[keys.at(-1)] = value;
  };
  const fieldValue = (path, value) => {
    if (path.endsWith('birthDate') && value) return value;
    return value ?? '';
  };
  function renderFields(type) {
    const profile = getCeremonyInputProfile(type);
    const fields = (profile?.required || []).map(field => ({ ...field, definition: fieldDefinitions[field.path] }));
    const activePaths = new Set(fields.map(field => field.path));
    for (const path of [...selectedPlaces.keys()]) {
      if (path !== 'event.location' && !activePaths.has(path)) selectedPlaces.delete(path);
    }
    const safety = $('#smvMuhurthamSafetyNote');
    if (safety) {
      const notice = profile?.safetyTa || '';
      safety.textContent = notice ? L(profile?.safetyEn || notice, notice) : '';
      safety.hidden = !notice;
    }
    $('#smvMuhurthamCeremonyFields').innerHTML = fields.map(field => {
      const def = field.definition;
      if (!def) return '';
      const label = L(def.en, def.label);
      const id = 'smvMuhurthamField-' + field.path.replace(/[^a-z0-9]+/gi, '-');
      if (def.type === 'select') {
        return '<label class="smv-muhurtham-field" for="' + id + '"><span>' + escapeHtml(label) + '</span><select id="' + id + '" data-path="' + escapeHtml(field.path) + '" required><option value="">'+escapeHtml(L('Choose','தேர்வு செய்க'))+'</option>' +
          def.options.map(([value, ta, en]) => '<option value="' + escapeHtml(value) + '">' + escapeHtml(L(en, ta)) + '</option>').join('') +
          '</select></label>';
      }
      if (def.type === 'location') {
        return '<label class="smv-muhurtham-field" for="' + id + '"><span>' + escapeHtml(label) + '</span>' +
          '<input id="' + id + '" data-path="' + escapeHtml(field.path) + '" data-location-search="1" type="search" autocomplete="off" placeholder="' +
          escapeHtml(L('Search city, town or village','நகரம், ஊர் அல்லது கிராமத்தைத் தேடுங்கள்')) + '" required>' +
          '<div class="smv-muhurtham-location-results" data-location-results-for="' + escapeHtml(field.path) + '" hidden></div></label>';
      }
      const typeAttr = def.type;
      const step = def.step ? ' step="' + def.step + '"' : '';
      return '<label class="smv-muhurtham-field" for="' + id + '"><span>' + escapeHtml(label) + '</span><input id="' + id + '" data-path="' + escapeHtml(field.path) + '" type="' + typeAttr + '"'+step+' autocomplete="off" required></label>';
    }).join('');
  }
  const placeLabel = place => [
    place?.place || place?.name || place?.displayName,
    place?.adminName || place?.admin1,
    place?.countryName || place?.country
  ].filter(Boolean).join(', ');

  function offsetForTimezone(timeZone, dateValue, timeValue = '12:00:00') {
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateValue || ''));
    if (!dateMatch || !timeZone) throw new Error('Choose a date and a place with a resolved time zone.');
    const [year, month, day] = dateMatch.slice(1).map(Number);
    const [hour = 12, minute = 0, second = 0] = String(timeValue || '12:00:00').split(':').map(Number);
    const instant = Date.UTC(year, month - 1, day, hour, minute, second);
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date(instant));
    const values = Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]));
    const asUtc = Date.UTC(values.year, values.month - 1, values.day, values.hour, values.minute, values.second);
    return Math.round((asUtc - instant) / 60000);
  }

  function renderLocationSuggestions(path) {
    const panel = root.querySelector('[data-location-results-for="' + path.replace(/"/g, '\\"') + '"]');
    if (!panel) return;
    const rows = locationSuggestions.get(path) || [];
    panel.innerHTML = rows.length
      ? rows.map((place, index) => '<button type="button" class="smv-muhurtham-location-result" data-location-path="' +
          escapeHtml(path) + '" data-place-index="' + index + '"><strong>' +
          escapeHtml(placeLabel(place)) + '</strong></button>').join('')
      : '<p class="smv-muhurtham-location-empty">' + escapeHtml(L('No matching places found. Try another spelling.','இடம் கிடைக்கவில்லை. வேறு எழுத்து முறையில் தேடுங்கள்.')) + '</p>';
    panel.hidden = false;
  }

  async function resolveSelectedPlace(place, path) {
    let resolved = place;
    if (typeof window.__smvResolvePlaceTimezone === 'function') {
      resolved = await window.__smvResolvePlaceTimezone(place);
    }
    const timeZone = String(resolved?.timezone || '');
    if (!timeZone) throw new Error(L('Time zone could not be resolved for this place.','இந்த இடத்திற்கான நேர மண்டலத்தைத் தீர்மானிக்க முடியவில்லை.'));
    let date = $('#smvMuhurthamDate').value || today();
    let time = '12:00:00';
    if (path === 'child.birthPlace') {
      date = root.querySelector('[data-path="child.birthDate"]')?.value || date;
      time = root.querySelector('[data-path="child.birthTime"]')?.value || '12:00:00';
    } else if (path === 'death.place') {
      date = root.querySelector('[data-path="death.date"]')?.value || date;
      time = root.querySelector('[data-path="death.time"]')?.value || '12:00:00';
    }
    const offset = offsetForTimezone(timeZone, date, time);
    return {
      ...resolved,
      latitude: Number(resolved.latitude ?? resolved.lat),
      longitude: Number(resolved.longitude ?? resolved.lon),
      timezone: timeZone,
      utcOffsetMinutes: offset
    };
  }

  async function searchLocationInput(input) {
    const path = input.dataset.path || 'event.location';
    selectedPlaces.delete(path);
    if (path === 'event.location') {
      $('#smvMuhurthamLatitude').value = defaults.latitude;
      $('#smvMuhurthamLongitude').value = defaults.longitude;
      $('#smvMuhurthamOffset').value = defaults.offset;
    }
    const query = input.value.trim();
    const oldController = locationSearchControllers.get(path);
    oldController?.abort();
    const panel = root.querySelector('[data-location-results-for="' + path.replace(/"/g, '\\"') + '"]');
    if (query.length < 2) {
      panel && (panel.hidden = true);
      locationSuggestions.delete(path);
      return;
    }
    const controller = new AbortController();
    locationSearchControllers.set(path, controller);
    if (typeof window.__smvSearchPlacesOnlineOffline !== 'function') {
      showStatus(L('Location search is unavailable.','இடத் தேடல் வசதி கிடைக்கவில்லை.'), 'error');
      return;
    }
    const publish = rows => {
      if (controller.signal.aborted) return;
      locationSuggestions.set(path, Array.isArray(rows) ? rows : []);
      renderLocationSuggestions(path);
    };
    try {
      const rows = await window.__smvSearchPlacesOnlineOffline(query, 35, controller.signal, publish);
      publish(rows);
    } catch (error) {
      if (error?.name !== 'AbortError') showStatus(
        L('Location search failed: ','இடத் தேடல் தோல்வி: ') + String(error?.message || error).slice(0, 180),
        'error'
      );
    }
  }

  async function chooseLocation(path, place, input) {
    const latitude = Number(place?.latitude ?? place?.lat);
    const longitude = Number(place?.longitude ?? place?.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      showStatus(L('This search result has invalid coordinates. Choose another place.','இந்த இடத்தின் கோஆர்டினேட்கள் தவறானவை. வேறு இடத்தைத் தேர்ந்தெடுக்கவும்.'), 'error');
      return;
    }

    // Commit the selected result immediately. Time-zone lookup is supplemental:
    // a slow or unavailable timezone endpoint must never discard the place or
    // prevent the event latitude/longitude from being populated.
    const basePlace = { ...place, latitude, longitude };
    selectedPlaces.set(path, basePlace);
    if (input) input.value = placeLabel(basePlace);
    const list = root.querySelector('[data-location-results-for="' + path.replace(/"/g, '\\"') + '"]');
    if (list) list.hidden = true;
    if (path === 'event.location') {
      $('#smvMuhurthamLatitude').value = latitude;
      $('#smvMuhurthamLongitude').value = longitude;
    }

    try {
      let resolved;
      try {
        resolved = await resolveSelectedPlace(basePlace, path);
      } catch (timezoneError) {
        const country = String(place?.countryCode || place?.countryName || place?.country || '').toLowerCase();
        const isIndia = country === 'in' || country.includes('india') ||
          (latitude >= 6 && latitude <= 37 && longitude >= 68 && longitude <= 98);
        if (!isIndia) throw timezoneError;
        const date = path === 'child.birthPlace'
          ? (root.querySelector('[data-path="child.birthDate"]')?.value || $('#smvMuhurthamDate').value || today())
          : path === 'death.place'
            ? (root.querySelector('[data-path="death.date"]')?.value || $('#smvMuhurthamDate').value || today())
            : ($('#smvMuhurthamDate').value || today());
        const time = path === 'child.birthPlace'
          ? (root.querySelector('[data-path="child.birthTime"]')?.value || '12:00:00')
          : path === 'death.place'
            ? (root.querySelector('[data-path="death.time"]')?.value || '12:00:00')
            : '12:00:00';
        resolved = {
          ...basePlace,
          timezone: 'Asia/Kolkata',
          timezoneSource: 'india-standard-time-fallback',
          utcOffsetMinutes: offsetForTimezone('Asia/Kolkata', date, time)
        };
      }
      selectedPlaces.set(path, resolved);
      if (input) input.value = placeLabel(resolved);
      if (path === 'event.location') {
        $('#smvMuhurthamOffset').value = resolved.utcOffsetMinutes;
        showStatus(L('Event place selected: ','நிகழ்ச்சி இடம் தேர்ந்தெடுக்கப்பட்டது: ') + placeLabel(resolved));
      } else {
        showStatus(L('Place selected: ','இடம் தேர்ந்தெடுக்கப்பட்டது: ') + placeLabel(resolved));
      }
    } catch (error) {
      // Keep the place and coordinates selected even when timezone resolution
      // is unavailable; tell the user which supplemental value needs attention.
      showStatus(L('Place and coordinates selected, but time zone could not be resolved: ','இடமும் கோஆர்டினேட்களும் தேர்ந்தெடுக்கப்பட்டன; ஆனால் நேர மண்டலத்தைத் தீர்மானிக்க முடியவில்லை: ') + String(error?.message || error).slice(0, 220), 'error');
    }
  }

  function readCeremonyInputs(type) {
    const inputs = {};
    for (const control of $('#smvMuhurthamCeremonyFields').querySelectorAll('[data-path]')) {
      const path = control.dataset.path;
      let value = control.value.trim();
      if (control.dataset.locationSearch === '1') {
        const place = selectedPlaces.get(path);
        value = place ? { ...place } : '';
        if (place && path === 'child.birthPlace') {
          const date = readField(inputs, 'child.birthDate') || root.querySelector('[data-path="child.birthDate"]')?.value || '';
          const time = root.querySelector('[data-path="child.birthTime"]')?.value || '12:00:00';
          if (date) value.utcOffsetMinutes = offsetForTimezone(place.timezone, date, time);
          writeField(inputs, 'child.birthLatitude', value.latitude);
          writeField(inputs, 'child.birthLongitude', value.longitude);
          writeField(inputs, 'child.birthUtcOffsetMinutes', value.utcOffsetMinutes);
        }
        if (place && path === 'death.place') {
          const date = root.querySelector('[data-path="death.date"]')?.value || '';
          const time = root.querySelector('[data-path="death.time"]')?.value || '12:00:00';
          if (date) value.utcOffsetMinutes = offsetForTimezone(place.timezone, date, time);
        }
      } else if (control.type === 'number' && value !== '') {
        value = Number(value);
      }
      if (path.endsWith('birthDate') || path.endsWith('deathDate')) value = value || '';
      writeField(inputs, path, value);
    }
    return inputs;
  }
  function showStatus(message, kind = 'info') {
    const status = $('#smvMuhurthamStatus');
    status.className = 'smv-muhurtham-status is-' + kind;
    status.textContent = message;
  }
  function renderResult(result) {
    const output = $('#smvMuhurthamResults');
    const summary = summarizeMuhurthamWindows(result);
    const lines = [];
    const ceremony = CEREMONY_TYPES.find(item => item.id === result.ceremonyType);
    const ceremonyTitle = ceremony
      ? L(ceremony.en, ceremony.ta)
      : String(result.ceremonyType || L('Selected event','தேர்ந்தெடுத்த நிகழ்ச்சி'));
    const isAuspicious = result.eligible === true && result.status === 'eligible';
    const isInauspicious = result.eligible === false && result.status === 'rules-not-satisfied';
    const eventStatus = isAuspicious
      ? L('Auspicious','சுபம்')
      : isInauspicious
        ? L('Inauspicious','அசுபம்')
        : L('Event-related information · not finally classified','நிகழ்ச்சி தொடர்பான தகவல் · இறுதி சுப/அசுப வகைப்படுத்தல் இல்லை');
    lines.push('<h3>' + escapeHtml(ceremonyTitle) + '</h3>');
    if (result.eventContext?.eventDescription) {
      lines.push('<p><strong>' + escapeHtml(L('Event details','நிகழ்ச்சி விவரம்')) + ':</strong> ' + escapeHtml(result.eventContext.eventDescription) + '</p>');
    }
    lines.push('<p class="smv-muhurtham-pending"><strong>' + escapeHtml(eventStatus) + '</strong></p>');
    if (!isAuspicious && !isInauspicious) {
      lines.push('<p>' + escapeHtml(L(
        'A final auspicious/inauspicious decision is shown only when the selected event has a verified rule result. The details below are event-related Panchanga information, not an assumed verdict.',
        'தேர்ந்தெடுத்த நிகழ்ச்சிக்கான விதி முடிவு உறுதிப்படுத்தப்பட்டிருந்தால் மட்டுமே சுபம்/அசுபம் எனக் காட்டப்படும். கீழே உள்ளவை நிகழ்ச்சி தொடர்பான பஞ்சாங்கத் தகவல்கள்; ஊகத்தின் அடிப்படையிலான தீர்ப்பு அல்ல.'
      )) + '</p>');
    }

    const detailRows = [];
    const addDetail = (label, value) => {
      if (value === undefined || value === null || value === '') return;
      detailRows.push('<li><strong>' + escapeHtml(label) + ':</strong> ' + escapeHtml(value) + '</li>');
    };
    const panchanga = result.eventContext?.panchanga;
    const location = result.eventContext?.location;
    if (panchanga && typeof panchanga === 'object') {
      const namedValue = item => {
        if (!item || typeof item !== 'object') return item == null ? '' : String(item);
        const name = item.name || '';
        const number = item.number == null ? '' : String(item.number);
        return [name, number ? '(' + number + ')' : ''].filter(Boolean).join(' ');
      };
      const tithi = namedValue(panchanga.tithi);
      const nakshatra = namedValue(panchanga.nakshatra);
      const yoga = namedValue(panchanga.yoga);
      const karana = namedValue(panchanga.karana);
      addDetail(L('Date','தேதி'), result.eventContext.date);
      addDetail(L('Event-location coordinates','நிகழ்ச்சி இடக் கோஆர்டினேட்கள்'),
        location ? Number(location.latitude).toFixed(5) + ', ' + Number(location.longitude).toFixed(5) : '');
      addDetail(L('Tithi','திதி'), tithi
        ? tithi + (panchanga.tithi?.half ? ' · ' + panchanga.tithi.half : '') : '');
      addDetail(L('Nakshatra','நட்சத்திரம்'), nakshatra
        ? nakshatra + (panchanga.nakshatra?.pada ? ' · ' + L('Pada ','பாதம் ') + panchanga.nakshatra.pada : '') : '');
      addDetail(L('Yoga','யோகம்'), yoga);
      addDetail(L('Karana','கரணம்'), karana);
      addDetail(L('Sunrise – Sunset','சூரிய உதயம் – அஸ்தமனம்'),
        [panchanga.sunrise, panchanga.sunset].filter(Boolean).join(' – '));
      const lunarMonth = panchanga.lunarMonth;
      if (lunarMonth?.status === 'evaluated' && lunarMonth.monthNumber != null) {
        addDetail(L('Amanta lunar month number','அமாந்த சந்திர மாத எண்'), String(lunarMonth.monthNumber));
      } else if (lunarMonth?.status === 'adhika-month') {
        addDetail(L('Amanta lunar month','அமாந்த சந்திர மாதம்'), L('Adhika month','அதிக மாதம்'));
      } else if (lunarMonth?.status === 'kshaya-or-irregular-month') {
        addDetail(L('Amanta lunar month','அமாந்த சந்திர மாதம்'), L('Kshaya / irregular month · unresolved','க்ஷய / ஒழுங்கற்ற மாதம் · தீர்மானிக்கப்படவில்லை'));
      }
      if (detailRows.length) {
        lines.push('<h4>' + escapeHtml(L('Event-related Panchanga','நிகழ்ச்சி தொடர்பான பஞ்சாங்கம்')) + '</h4><ul class="smv-muhurtham-window-list">' +
          detailRows.join('') + '</ul>');
      }
    }

    const death = result.ceremonyCalculations?.deathReference;
    if (death) {
      const deathRows = [];
      const addDeath = (label, value) => {
        if (value === undefined || value === null || value === '') return;
        deathRows.push('<li><strong>' + escapeHtml(label) + ':</strong> ' + escapeHtml(value) + '</li>');
      };
      addDeath(L('Death date and time','இறந்த தேதி மற்றும் நேரம்'), [death.date, death.time].filter(Boolean).join(' · '));
      addDeath(L('Place coordinates','இறந்த இடக் கோஆர்டினேட்கள்'),
        Number.isFinite(Number(death.latitude)) && Number.isFinite(Number(death.longitude))
          ? Number(death.latitude).toFixed(5) + ', ' + Number(death.longitude).toFixed(5) : '');
      addDeath(L('Death-time tithi','இறந்த நேரத் திதி'),
        death.tithi?.number == null ? '' : String(death.tithi.number) + (death.tithi.half ? ' · ' + death.tithi.half : ''));
      addDeath(L('Death-time nakshatra','இறந்த நேர நட்சத்திரம்'),
        death.nakshatra?.name
          ? death.nakshatra.name + (death.nakshatra.pada ? ' · ' + L('Pada ','பாதம் ') + death.nakshatra.pada : '')
          : '');
      addDeath(L('Death-time yoga','இறந்த நேர யோகம்'), death.yoga?.number == null ? '' : String(death.yoga.number));
      addDeath(L('Death-time karana','இறந்த நேர கரணம்'), death.karana?.number == null ? '' : String(death.karana.number));
      addDeath(L('Death-time Lagna','இறந்த நேர லக்னம்'), death.lagna?.rasi || '');
      if (deathRows.length) {
        const deathHeading = result.ceremonyType === 'dhanishta-panchaka-review'
          ? L('Dhanishtha Panchaka · death-time details','தனிஷ்டா பஞ்சமி · இறந்த நேர விவரங்கள்')
          : L('Death-time Panchanga details','இறந்த நேரப் பஞ்சாங்க விவரங்கள்');
        lines.push('<h4>' + escapeHtml(deathHeading) + '</h4><ul class="smv-muhurtham-window-list">' +
          deathRows.join('') + '</ul>');
      }
    }

    const renderGroup = (title, items) => {
      if (!items.length) return;
      lines.push('<h4>' + escapeHtml(title) + '</h4><ol class="smv-muhurtham-window-list">' +
        items.map(item => '<li><strong>' + escapeHtml(item.start || '') + ' – ' +
          escapeHtml(item.end || '') + '</strong></li>').join('') + '</ol>');
    };
    renderGroup(L('Auspicious times','சுப நேரங்கள்'), summary.auspicious);
    renderGroup(L('Inauspicious times','அசுப நேரங்கள்'), summary.inauspicious);
    renderGroup(L('Not classified','இன்னும் வகைப்படுத்தப்படாத நேரங்கள்'), summary.unclassified);
    if (!summary.auspicious.length && !summary.inauspicious.length && !summary.unclassified.length) {
      lines.push('<p>' + escapeHtml(L('No time windows were returned for this date.','இந்தத் தேதிக்கான நேரச் சாளரங்கள் கிடைக்கவில்லை.')) + '</p>');
    }
    output.innerHTML = lines.join('');
    output.hidden = false;
  }
  root.innerHTML = `
    <div class="smv-muhurtham-card">
      <div class="smv-muhurtham-heading">
        <div><p class="smv-muhurtham-eyebrow">SMV ASTRO · 600–2999</p><h2>முகூர்த்தம் / Muhurtham</h2>
        <p>${escapeHtml(L('Independent ceremony-based rule engine using the existing Calendar astronomy.','Calendar-இன் ஏற்கெனவே உள்ள வானியல் கணக்கீட்டைப் பயன்படுத்தும் தனி நிகழ்ச்சி விதி இயந்திரம்.'))}</p></div>
      </div>
      <form id="smvMuhurthamForm" novalidate>
        <div class="smv-muhurtham-grid">
          <label class="smv-muhurtham-field"><span>${escapeHtml(L('Ceremony','நிகழ்ச்சி வகை'))}</span>
            <select id="smvMuhurthamCeremony">${(() => {
              const groups = new Map();
              for (const item of CEREMONY_TYPES) {
                const group = L(item.groupEn || 'Core ceremonies', item.groupTa || 'முக்கிய நிகழ்ச்சிகள்');
                if (!groups.has(group)) groups.set(group, []);
                groups.get(group).push(item);
              }
              return [...groups.entries()].map(([group, items]) =>
                '<optgroup label="' + escapeHtml(group) + '">' +
                items.map(item => '<option value="' + escapeHtml(item.id) + '">' +
                  escapeHtml(L(item.en, item.ta)) + '</option>').join('') + '</optgroup>'
              ).join('');
            })()}</select>
          </label>
          <label class="smv-muhurtham-field"><span>${escapeHtml(L('Event date (DD/MM/YYYY)','நிகழ்ச்சி தேதி (DD/MM/YYYY)'))}</span>
            <input id="smvMuhurthamDate" type="date" min="0600-01-01" max="2999-12-31" value="${escapeHtml(today())}" required>
          </label>
          <label class="smv-muhurtham-field"><span>${escapeHtml(L('Search event location','நிகழ்ச்சி நடைபெறும் இடத்தைத் தேடித் தேர்ந்தெடுக்கவும்'))}</span>
            <input id="smvMuhurthamEventPlace" type="search" data-location-search="1" data-path="event.location" autocomplete="off" placeholder="${escapeHtml(L('Search city, town or village','நகரம், ஊர் அல்லது கிராமத்தைத் தேடுங்கள்'))}">
            <div class="smv-muhurtham-location-results" data-location-results-for="event.location" hidden></div>
          </label>
          <label class="smv-muhurtham-field"><span>${escapeHtml(L('Latitude','அட்சரேகை'))}</span><input id="smvMuhurthamLatitude" type="number" step="any" value="${escapeHtml(defaults.latitude)}" required></label>
          <label class="smv-muhurtham-field"><span>${escapeHtml(L('Longitude','தீர்க்கரேகை'))}</span><input id="smvMuhurthamLongitude" type="number" step="any" value="${escapeHtml(defaults.longitude)}" required></label>
          <label class="smv-muhurtham-field"><span>${escapeHtml(L('UTC offset (minutes)','UTC வேறுபாடு (நிமிடம்)'))}</span><input id="smvMuhurthamOffset" type="number" step="1" value="${escapeHtml(defaults.offset)}" required></label>
        </div>
        <div id="smvMuhurthamCeremonyFields" class="smv-muhurtham-grid"></div>
        <p id="smvMuhurthamSafetyNote" class="smv-muhurtham-safety" hidden></p>
        <button class="smv-muhurtham-submit" type="submit">${escapeHtml(L('Calculate Muhurtham windows','முகூர்த்த நேரங்களைக் கணக்கிடு'))}</button>
      </form>
      <p id="smvMuhurthamStatus" class="smv-muhurtham-status" role="status" aria-live="polite">${escapeHtml(L('Choose a ceremony and date.','நிகழ்ச்சி வகை மற்றும் தேதியைத் தேர்ந்தெடுக்கவும்.'))}</p>
      <div id="smvMuhurthamResults" class="smv-muhurtham-results" hidden></div>
    </div>`;
  root.addEventListener('input', event => {
    if (event.target?.dataset?.locationSearch === '1') {
      searchLocationInput(event.target);
      return;
    }
    if (['smvMuhurthamLatitude','smvMuhurthamLongitude','smvMuhurthamOffset'].includes(event.target?.id)) {
      selectedPlaces.delete('event.location');
      const placeInput = $('#smvMuhurthamEventPlace');
      if (placeInput) placeInput.value = '';
    }
  });
  root.addEventListener('click', event => {
    const button = event.target?.closest?.('[data-location-path][data-place-index]');
    if (!button) return;
    const path = button.dataset.locationPath;
    const place = locationSuggestions.get(path)?.[Number(button.dataset.placeIndex)];
    if (!place) return;
    const input = [...root.querySelectorAll('[data-location-search="1"]')].find(item =>
      (item.dataset.path || 'event.location') === path);
    const selection = chooseLocation(path, place, input);
    pendingLocationSelections.set(path, selection);
    selection.then(() => {
      if (pendingLocationSelections.get(path) === selection) pendingLocationSelections.delete(path);
    }, () => {
      if (pendingLocationSelections.get(path) === selection) pendingLocationSelections.delete(path);
    });
  });
  renderFields($('#smvMuhurthamCeremony').value);
  $('#smvMuhurthamCeremony').addEventListener('change', () => {
    $('#smvMuhurthamResults').hidden = true;
    renderFields($('#smvMuhurthamCeremony').value);
  });
  $('#smvMuhurthamForm').addEventListener('submit', async event => {
    event.preventDefault();
    const ceremonyType = $('#smvMuhurthamCeremony').value;
    const date = $('#smvMuhurthamDate').value;
    const pendingSelections = ['event.location', 'death.place']
      .map(path => pendingLocationSelections.get(path)).filter(Boolean);
    if (pendingSelections.length) await Promise.all(pendingSelections);
    if (!date) {
      showStatus(L('Choose a valid date (year 0600–2999).','சரியான தேதியைத் தேர்ந்தெடுக்கவும் (ஆண்டு 0600–2999).'), 'error');
      return;
    }
    const rawLocation = [
      $('#smvMuhurthamLatitude').value.trim(),
      $('#smvMuhurthamLongitude').value.trim(),
      $('#smvMuhurthamOffset').value.trim()
    ];
    const selectedEventPlace = selectedPlaces.get('event.location');
    if (selectedEventPlace && !selectedEventPlace.timezone) {
      showStatus(L('The selected event place has no resolved time zone. Choose the place again or enter its coordinates and UTC offset manually.', 'தேர்ந்தெடுத்த நிகழ்ச்சி இடத்திற்கான நேர மண்டலம் கிடைக்கவில்லை. அந்த ஊரை மீண்டும் தேர்ந்தெடுக்கவும் அல்லது கோஆர்டினேட்கள் மற்றும் UTC வேறுபாட்டை கைமுறையாக உள்ளிடவும்.'), 'error');
      return;
    }
    const eventOffset = selectedEventPlace
      ? offsetForTimezone(selectedEventPlace.timezone, date, '12:00:00')
      : Number(rawLocation[2]);
    const latitude = selectedEventPlace ? selectedEventPlace.latitude : Number(rawLocation[0]);
    const longitude = selectedEventPlace ? selectedEventPlace.longitude : Number(rawLocation[1]);
    const utcOffsetMinutes = eventOffset;
    if (rawLocation.some(value => value === '') ||
        ![latitude, longitude, utcOffsetMinutes].every(Number.isFinite) ||
        Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || Math.abs(utcOffsetMinutes) > 900) {
      showStatus(L('Check the location coordinates and UTC offset.','இடக் கோஆர்டினேட்கள் மற்றும் UTC வேறுபாட்டைச் சரிபார்க்கவும்.'), 'error');
      return;
    }
    const selectedDeathPlace = selectedPlaces.get('death.place');
    if (selectedDeathPlace && (!selectedDeathPlace.timezone ||
        !Number.isFinite(Number(selectedDeathPlace.utcOffsetMinutes)))) {
      showStatus(L('The selected death place has no resolved time zone. Choose the place again.', 'தேர்ந்தெடுத்த இறந்த இடத்திற்கான நேர மண்டலம் கிடைக்கவில்லை. அந்த ஊரை மீண்டும் தேர்ந்தெடுக்கவும்.'), 'error');
      return;
    }
    const ceremonyInputs = readCeremonyInputs(ceremonyType);
    const validation = validateCeremonyInputs(ceremonyType, ceremonyInputs);
    if (!validation.valid) {
      const missing = validation.missing.map(item => item.labelTa).join(', ');
      showStatus(L('Complete the required ceremony details: ','தேவையான நிகழ்ச்சி விவரங்களை நிரப்பவும்: ') + missing, 'error');
      return;
    }
    const button = $('#smvMuhurthamForm button[type="submit"]');
    button.disabled = true;
    $('#smvMuhurthamResults').hidden = true;
    showStatus(L('Calculating with the existing Swiss Ephemeris and Thirukanitha Panchanga…','ஏற்கெனவே உள்ள Swiss Ephemeris மற்றும் திருக்கணித பஞ்சாங்கம் மூலம் கணக்கிடப்படுகிறது…'));
    try {
      const result = await calculateMuhurthamForDate({
        date, ceremonyType, latitude, longitude, utcOffsetMinutes,
        language: language(), ruleCatalog: catalog, ceremonyInputs
      });
      renderResult(result);
      showStatus(L('Calculation completed. Read the classification status carefully.','கணக்கீடு முடிந்தது. வகைப்படுத்தல் நிலையை கவனமாகப் பார்க்கவும்.'), 'success');
    } catch (error) {
      showStatus(L('Calculation could not be completed: ','கணக்கீட்டை முடிக்க முடியவில்லை: ') + String(error?.message || error).slice(0, 500), 'error');
    } finally {
      button.disabled = false;
    }
  });
  window.addEventListener('smv-language', () => {
    // Keep user-entered values and re-render labels/options in the active language.
    const type = $('#smvMuhurthamCeremony').value;
    const values = new Map([...$('#smvMuhurthamCeremonyFields').querySelectorAll('[data-path]')].map(input => [input.dataset.path, input.value]));
    renderFields(type);
    for (const input of $('#smvMuhurthamCeremonyFields').querySelectorAll('[data-path]')) {
      if (values.has(input.dataset.path)) input.value = values.get(input.dataset.path);
    }
  });
}
