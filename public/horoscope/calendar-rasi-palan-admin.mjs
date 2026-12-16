import { RASI_PALAN_PLANETS, readingKey } from './calendar-rasi-palan-rules.mjs';
import { signs } from './calendar-data.mjs';
import { periodReference, currentWeek } from './calendar/rasi-palan-periods.mjs?v=20261201-rasi-period-selectors-v1';
import { formatCalendarDate, parseCalendarDate, maskCalendarDate } from './calendar-input-format.mjs';
import {utcDateFromParts,isoDateFromDate,utcMillisFromParts} from './offline/civil-date.browser.mjs';
import { getSwe, C as SWE } from './offline/wasm-provider.mjs';
import { solarNoaa } from './offline/transit_panchang.browser.mjs';
import { offsetMinutesAt } from './offline/places/timezone.mjs?v=20261201-iana-dst-range-v1';

const MODES = ['automatic', 'manual', 'hybrid'];
const TYPES = {
  daily: { kind: 'period', ta: 'தினசரி ராசி பலன்', en: 'Daily Rasi Palan' },
  weekly: { kind: 'period', ta: 'வார ராசி பலன்', en: 'Weekly Rasi Palan' },
  monthly: { kind: 'period', ta: 'மாத ராசி பலன்', en: 'Monthly Rasi Palan' },
  tamilNewYear: { kind: 'year', ta: 'தமிழ் வருடப் பிறப்பு ராசி பலன்கள்', en: 'Tamil New Year Rasi Palan' },
  englishNewYear: { kind: 'year', ta: 'ஆங்கில வருடப் பிறப்பு ராசி பலன்கள்', en: 'English New Year Rasi Palan' },
  jupiterTransit: { kind: 'transit', ta: 'குரு பெயர்ச்சி பலன்கள்', en: 'Jupiter Transit Predictions', planets: ['Jupiter'] },
  saturnTransit: { kind: 'transit', ta: 'சனி பெயர்ச்சி பலன்கள்', en: 'Saturn Transit Predictions', planets: ['Saturn'] },
  rahuKetuTransit: { kind: 'transit', ta: 'ராகு–கேது பெயர்ச்சி பலன்கள்', en: 'Rahu–Ketu Transit Predictions', planets: ['Rahu', 'Ketu'] }
};
const PLANET_TA = {
  Moon: 'சந்திரன்', Sun: 'சூரியன்', Mars: 'செவ்வாய்', Mercury: 'புதன்',
  Jupiter: 'குரு', Venus: 'சுக்கிரன்', Saturn: 'சனி', Rahu: 'ராகு', Ketu: 'கேது'
};
const DRAFT_KEY = 'smv-calendar-rasi-palan-admin-draft-v1';
const TAMIL_SOLAR_MONTH_LABELS = [
  ['Chithirai', 'சித்திரை'], ['Vaikasi', 'வைகாசி'], ['Aani', 'ஆனி'], ['Aadi', 'ஆடி'],
  ['Avani', 'ஆவணி'], ['Purattasi', 'புரட்டாசி'], ['Aippasi', 'ஐப்பசி'], ['Karthigai', 'கார்த்திகை'],
  ['Margazhi', 'மார்கழி'], ['Thai', 'தை'], ['Maasi', 'மாசி'], ['Panguni', 'பங்குனி']
];

function localToday() {
  let offset = 330;
  try {
    const settings = JSON.parse(localStorage.getItem('smv-calendar-settings') || '{}');
    if (Number.isFinite(Number(settings.offset))) offset = Number(settings.offset);
  } catch (_) {}
  return new Date(Date.now() + offset * 60000).toISOString().slice(0, 10);
}
function readDraft() {
  try {
    const value = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch (_) { return {}; }
}
function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const [year,month,day]=String(value).split('-').map(Number),d=utcDateFromParts(year,month,day,12);
  return year>=0&&year<=3000&&Number.isFinite(d.getTime())&&d.getUTCFullYear()===year&&d.getUTCMonth()===month-1&&d.getUTCDate()===day;
}
function normalizeAdminDate(value) {
  const raw = String(value || '').trim();
  if (validDate(raw)) return raw;
  const parsed = parseCalendarDate(raw);
  return parsed && validDate(parsed) ? parsed : '';
}
function addCivilDays(date, days) {
  const [year,month,day]=String(date).slice(0,10).split('-').map(Number),d=utcDateFromParts(year,month,day,12);
  d.setUTCDate(d.getUTCDate() + Number(days));
  return isoDateFromDate(d);
}
function addCivilMonths(date, months) {
  const parts = String(date).slice(0, 10).split('-').map(Number);
  return isoDateFromDate(utcDateFromParts(parts[0], parts[1] + Number(months), 1, 12));
}
function monthLabel(date, language) {
  const parts = String(date).slice(0, 10).split('-').map(Number);
  return utcDateFromParts(parts[0], parts[1], 15, 12).toLocaleDateString(language === 'ta' ? 'ta-IN' : 'en-IN', {
    month: 'long', year: 'numeric', timeZone: 'UTC'
  });
}
function getCalendarLocation() {
  try {
    const value = JSON.parse(localStorage.getItem('smv-calendar-settings') || '{}');
    return { lat: Number(value.lat ?? 11.2342), lon: Number(value.lon ?? 78.8808), offset: Number(value.offset ?? 330), timezone: String(value.timezone || '') };
  } catch (_) {
    return { lat: 11.2342, lon: 78.8808, offset: 330, timezone: '' };
  }
}
function offsetAt(location, date) {
  if (location.timezone) {
    try { return offsetMinutesAt(location.timezone, date, '12:00'); } catch (_) {}
  }
  return Number.isFinite(Number(location.offset)) ? Number(location.offset) : 330;
}
function signIndex(longitude) {
  return Math.floor((((Number(longitude) % 360) + 360) % 360) / 30);
}
async function sunSignAtSunrise(date, location) {
  const offset = offsetAt(location, date);
  const sunrise = solarNoaa(date, location.lat, location.lon, offset, true) || '12:00';
  const match = String(sunrise).match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
  if (!match) throw new Error('தமிழ் மாத எல்லைக்கான சூரிய உதயம் கிடைக்கவில்லை.');
  const localSeconds = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3] || 0);
  const utcSeconds = localSeconds - offset * 60;
  const dayShift = Math.floor(utcSeconds / 86400);
  const normalized = ((utcSeconds % 86400) + 86400) % 86400;
  const utcDate = utcDateFromParts(Number(date.slice(0, 4)), Number(date.slice(5, 7)), Number(date.slice(8, 10)), 12);
  utcDate.setUTCDate(utcDate.getUTCDate() + dayShift);
  const swe = await getSwe();
  swe.setSiderealLahiri();
  const jd = swe.utcToJd(utcDate.getUTCFullYear(), utcDate.getUTCMonth() + 1, utcDate.getUTCDate(),
    Math.floor(normalized / 3600), Math.floor(normalized % 3600 / 60), normalized % 60);
  if (!jd || !Number.isFinite(Number(jd.et))) throw new Error('தமிழ் மாதச் சூரிய உதய JD கணக்கிட முடியவில்லை.');
  const result = swe.calc(jd.et, SWE.SUN, swe.siderealSpeedFlags());
  const longitude = Number(result && result.longitude);
  if (!Number.isFinite(longitude)) throw new Error('சூரிய நிரயண தீர்க்கரேகை கிடைக்கவில்லை.');
  return signIndex(longitude);
}
async function tamilSolarMonthRange(anchorDate, location) {
  const sign = await sunSignAtSunrise(anchorDate, location);
  let start = anchorDate, end = anchorDate, foundStart = false, foundEnd = false;
  for (let day = 1; day <= 35; day++) {
    const candidate = addCivilDays(anchorDate, -day);
    if (await sunSignAtSunrise(candidate, location) !== sign) {
      start = addCivilDays(candidate, 1);
      foundStart = true;
      break;
    }
  }
  for (let day = 1; day <= 35; day++) {
    const candidate = addCivilDays(anchorDate, day);
    if (await sunSignAtSunrise(candidate, location) !== sign) {
      end = addCivilDays(candidate, -1);
      foundEnd = true;
      break;
    }
  }
  if (!foundStart || !foundEnd) throw new Error('தற்போதைய தமிழ் மாதத்தின் தொடக்கம் / முடிவைக் கண்டறிய முடியவில்லை.');
  return { sign, start, end };
}
function escaped(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

export function mountCalendarRasiPalanAdmin(container, adminAuth) {
  if (!container || container.querySelector('#smvCalendarRasiPalanAdmin')) return;
  const root = document.createElement('section');
  root.id = 'smvCalendarRasiPalanAdmin';
  root.className = 'wb-inline-section';
  root.innerHTML = `
    <style>
      #smvCalendarRasiPalanAdmin{margin:18px 0;padding:0;border:0;border-radius:0;background:transparent;color:#292328}
      #smvCalendarRasiPalanAdmin *{box-sizing:border-box}
      #smvCalendarRasiPalanAdmin h4{margin:0 0 7px;color:#7c1936}
      #smvCalendarRasiPalanAdmin .crpa-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
      #smvCalendarRasiPalanAdmin label{display:block;margin:0 0 9px;font-size:14px;font-weight:650}
      #smvCalendarRasiPalanAdmin input,#smvCalendarRasiPalanAdmin select,#smvCalendarRasiPalanAdmin textarea{display:block;width:100%;min-width:0;min-height:42px;margin-top:5px;padding:8px 9px;border:1px solid #ccb9a5;border-radius:6px;background:#fff;color:#292328;font:inherit}
      #smvCalendarRasiPalanAdmin textarea{min-height:130px;line-height:1.7;resize:vertical}
      #smvCalendarRasiPalanAdmin .crpa-actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
      #smvCalendarRasiPalanAdmin button{border:0;border-radius:7px;background:#7c1f35;color:#fff;padding:9px 12px;min-height:40px;font:inherit;cursor:pointer}
      #smvCalendarRasiPalanAdmin button.crpa-secondary{background:#ece5d9;color:#392a2d}
      #smvCalendarRasiPalanAdmin button:disabled{opacity:.6;cursor:not-allowed}
      #smvCalendarRasiPalanAdmin .crpa-hint{margin:6px 0 12px;font-size:13px;line-height:1.65;color:#665b59}
      #smvCalendarRasiPalanAdmin .crpa-draft-list{display:grid;gap:7px;margin:10px 0 14px}
      #smvCalendarRasiPalanAdmin .crpa-draft-row{display:flex;align-items:center;gap:8px;min-width:0;padding:7px 0;border-bottom:1px solid #eadfd4}
      #smvCalendarRasiPalanAdmin .crpa-draft-row code{flex:1;min-width:0;overflow-wrap:anywhere;font-size:12px;color:#59434a}
      #smvCalendarRasiPalanAdmin .crpa-draft-row button{flex:0 0 auto;min-height:32px;padding:5px 10px}
      #smvCalendarRasiPalanAdmin .crpa-status{min-height:24px;margin:8px 0 0;white-space:pre-wrap;font-size:13px;line-height:1.6;color:#155a37}
      #smvCalendarRasiPalanAdmin .crpa-status[data-error="1"]{color:#a41020}
      #smvCalendarRasiPalanAdmin [hidden]{display:none}
      @media(max-width:680px){#smvCalendarRasiPalanAdmin .crpa-grid{grid-template-columns:1fr 1fr}#smvCalendarRasiPalanAdmin .crpa-actions button{flex:1 1 100%}}
      @media(max-width:380px){#smvCalendarRasiPalanAdmin .crpa-grid{grid-template-columns:1fr}}
    </style>
    <h4>ராசி பலன்கள் & கிரக கோச்சார நிர்வாகம்</h4>
    <p class="crpa-hint">இது SMV HOROSCOPE-இன் ஏற்கெனவே உள்ள Admin அனுமதிக்குள் இணைக்கப்பட்டுள்ளது. தினசரி / வார / மாத / தமிழ் வருட / ஆங்கில வருட பலன்களுக்கு சந்திரன் உட்பட ஒன்பது கிரகங்களின் தமிழ், ஆங்கில உரைகளைத் திருத்தலாம். குரு, சனி, ராகு–கேது பெயர்ச்சி பதிவுகளும் இதே இடத்தில் நிர்வகிக்கப்படும்.</p>
    <div class="crpa-grid">
      <label>பலன் வகை / Prediction type<select id="crpaType"></select></label>
      <label id="crpaDateWrap">தேதி / Date<input id="crpaDate" type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="DD/MM/YYYY"></label>
      <label id="crpaPeriodChoiceWrap" hidden>காலத் தேர்வு / Select period<select id="crpaPeriodChoice"></select></label>
      <label id="crpaMonthKindWrap" hidden>மாத வகை / Month type<select id="crpaMonthKind"><option value="tamil">தமிழ் மாதம் / Tamil month</option><option value="english">ஆங்கில மாதம் / English month</option></select></label>
      <label id="crpaYearWrap" hidden>வருடத் தேர்வு / Select year<select id="crpaYear"></select></label>
      <label id="crpaEventDateWrap" hidden>பெயர்ச்சி தேதி / Ingress date<input id="crpaEventDate" type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="DD/MM/YYYY"></label>
      <label id="crpaIngressChoiceWrap" hidden>பெயர்ச்சி தேர்வு / Select ingress<select id="crpaIngressChoice"></select></label>
      <label>ராசி / Rasi<select id="crpaRasi"></select></label>
      <label>கிரகம் / Planet<select id="crpaPlanet"></select></label>
      <label>மொழி / Language<select id="crpaLanguage"><option value="ta">தமிழ்</option><option value="en">English</option></select></label>
      <label>பலன் முறை / Prediction mode<select id="crpaMode"><option value="automatic">Automatic</option><option value="manual">Manual only</option><option value="hybrid">Hybrid · Manual first</option></select></label>
    </div>
    <label>கையேடு ராசி பலன் / Manual prediction<textarea id="crpaPrediction" maxlength="4000" rows="6" spellcheck="true" placeholder="தேர்ந்தெடுத்த காலம், ராசி, கிரகம், மொழிக்கான பலனை எழுதவும்."></textarea></label>
    <p id="crpaEntryKey" class="crpa-hint"></p>
    <div id="crpaDraftList" class="crpa-draft-list" aria-live="polite"></div>
    <div class="crpa-actions">
      <button type="button" class="crpa-secondary" id="crpaSaveDraft">Save local draft</button>
      <button type="button" class="crpa-secondary" id="crpaRemoveEntry">Remove selected entry</button>
      <button type="button" id="crpaPublish">Publish forecasts</button>
    </div>
    <p class="crpa-hint">கையேடு உரை கிடைக்கும் இடங்களில் Hybrid முறை அதை முதலில் காட்டும்; உரை இல்லாத இடங்களில் தானியங்கி Swiss Ephemeris பலன் தொடரும். Publish செய்வது பொதுக் Calendar-ல் ஆன்லைனில் கிடைக்கும் பதிவை மட்டும் புதுப்பிக்கும்.</p>
    <p id="crpaStatus" class="crpa-status" role="status" aria-live="polite">Admin உரிமைச் சரிபார்ப்பு தயாராகிறது…</p>`;
  container.appendChild(root);

  const $ = id => root.querySelector('#' + id);
  function selectedMonthKind() {
    return $('crpaMonthKind')?.value === 'english' ? 'english' : 'tamil';
  }
  let fsApi = null;
  let db = null;
  let workingEntries = {};
  let remoteEntries = {};
  let localDraftKeys = new Set();
  let publishedMode = 'hybrid';
  let remoteData = {};
  let busy = false;
  let monthKind = 'tamil';
  let periodOffset = 0;
  let yearBase = Number(localToday().slice(0, 4));
  let weeklyReferenceDate = localToday();
  let monthReferenceDate = localToday();
  let tamilMonthWindowsCache = null;
  let ingressPeriodsCache = new Map();
  let activeIngressType = '';
  const status = (message, error = false) => {
    const el = $('crpaStatus');
    if (el) { el.textContent = message || ''; el.dataset.error = error ? '1' : '0'; }
  };
  const selectedType = () => $('crpaType').value;
  const typeInfo = () => TYPES[selectedType()] || TYPES.daily;
  function saveLocalDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        mode: $('crpaMode').value,
        targetDate: normalizeAdminDate($('crpaDate').value),
        targetYear: Number($('crpaYear').value),
        yearBase,
        weeklyReferenceDate,
        monthReferenceDate,
        targetType: selectedType(),
        targetEventDate: normalizeAdminDate($('crpaEventDate').value),
        monthKind: selectedMonthKind(),
        periodOffset,
        rasiIndex: Number($('crpaRasi').value),
        planet: $('crpaPlanet').value,
        language: $('crpaLanguage').value,
        localEntryKeys: [...localDraftKeys],
        entries: workingEntries
      }));
      return true;
    } catch (_) { return false; }
  }
  function allowedPlanets() {
    return typeInfo().planets || ['Moon', ...RASI_PALAN_PLANETS.map(p => p.key)];
  }
  function updatePlanetOptions() {
    const previous = $('crpaPlanet').value;
    const available = allowedPlanets();
    $('crpaPlanet').innerHTML = available.map(key =>
      '<option value="' + escaped(key) + '">' +
      escaped($('crpaLanguage').value === 'ta' ? (PLANET_TA[key] || key) : key) + '</option>'
    ).join('');
    $('crpaPlanet').value = available.includes(previous) ? previous : (available[0] || 'Moon');
  }
  function updateRasiOptions() {
    const selected = $('crpaRasi').value;
    $('crpaRasi').innerHTML = signs.map((sign, index) =>
      '<option value="' + index + '">' + escaped(sign[$('crpaLanguage').value === 'ta' ? 1 : 0]) + '</option>'
    ).join('');
    if (selected !== '') $('crpaRasi').value = selected;
  }
  async function getTamilMonthWindows() {
    const anchorDate = monthReferenceDate || localToday();
    const location = getCalendarLocation();
    const cacheKey = [anchorDate, location.lat, location.lon, offsetAt(location, anchorDate), location.timezone].join('|');
    if (tamilMonthWindowsCache?.key === cacheKey) return tamilMonthWindowsCache.windows;
    const current = await tamilSolarMonthRange(anchorDate, location);
    const previous = await tamilSolarMonthRange(addCivilDays(current.start, -1), location);
    const next = await tamilSolarMonthRange(addCivilDays(current.end, 1), location);
    const windows = [previous, current, next];
    tamilMonthWindowsCache = { key: cacheKey, windows };
    return windows;
  }
  const INGRESS_BODIES = {
    jupiterTransit: { body: SWE.JUPITER, lookbackDays: 950 },
    saturnTransit: { body: SWE.SATURN, lookbackDays: 1600 },
    rahuKetuTransit: { body: SWE.MEAN_NODE, lookbackDays: 900 }
  };
  const ingressSignCache = new Map();
  function dateSerial(date) {
    return utcMillisFromParts(...String(date).slice(0,10).split('-').map(Number),12);
  }
  function serialDate(milliseconds) {
    return new Date(milliseconds).toISOString().slice(0, 10);
  }
  function serialTime(milliseconds) {
    const d = new Date(milliseconds);
    return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  }
  async function ingressSignAt(body, date, time, location) {
    const match = String(time || '').match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
    if (!validDate(date) || !match) throw new Error('பெயர்ச்சி தேதி / நேரம் செல்லுபடியாகவில்லை.');
    const offset = offsetAt(location, date);
    const cacheKey = [body, date, time, location.lat, location.lon, offset].join('|');
    if (ingressSignCache.has(cacheKey)) return ingressSignCache.get(cacheKey);
    const hour = Number(match[1]), minute = Number(match[2]), second = Number(match[3] || 0);
    const localSeconds = hour * 3600 + minute * 60 + second;
    if (hour > 23) throw new Error('பெயர்ச்சி நேரம் 00:00–23:59 வரம்பில் இருக்க வேண்டும்.');
    const utcSeconds = localSeconds - offset * 60;
    const dayShift = Math.floor(utcSeconds / 86400);
    const normalized = ((utcSeconds % 86400) + 86400) % 86400;
    const utcDate = utcDateFromParts(Number(date.slice(0, 4)), Number(date.slice(5, 7)), Number(date.slice(8, 10)));
    utcDate.setUTCDate(utcDate.getUTCDate() + dayShift);
    const swe = await getSwe();
    swe.setSiderealLahiri();
    const jd = swe.utcToJd(utcDate.getUTCFullYear(), utcDate.getUTCMonth() + 1, utcDate.getUTCDate(),
      Math.floor(normalized / 3600), Math.floor(normalized % 3600 / 60), normalized % 60);
    if (!jd || !Number.isFinite(Number(jd.et))) throw new Error('பெயர்ச்சி கணக்கீட்டிற்கான Julian date கிடைக்கவில்லை.');
    const result = swe.calc(jd.et, body, swe.siderealSpeedFlags());
    const longitude = Number(result && result.longitude);
    if (!Number.isFinite(longitude)) throw new Error('கிரக நிரயண தீர்க்கரேகை கிடைக்கவில்லை.');
    const sign = signIndex(longitude);
    ingressSignCache.set(cacheKey, sign);
    if (ingressSignCache.size > 1200) ingressSignCache.delete(ingressSignCache.keys().next().value);
    return sign;
  }
  async function refineIngressBoundary(body, olderMs, newerMs, olderSign, location) {
    let lo = olderMs, hi = newerMs;
    for (let iteration = 0; iteration < 18 && hi - lo > 60000; iteration++) {
      const mid = Math.floor((lo + hi) / 2);
      const midSign = await ingressSignAt(body, serialDate(mid), serialTime(mid), location);
      if (midSign === olderSign) lo = mid;
      else hi = mid;
    }
    return { date: serialDate(hi), time: serialTime(hi) };
  }
  async function findIngressPeriods(type) {
    const config = INGRESS_BODIES[type];
    if (!config) return { previous: null, current: null, next: null };
    const today = localToday();
    const location = getCalendarLocation();
    const cacheKey = [type, today, location.lat, location.lon, offsetAt(location, today), location.timezone].join('|');
    if (ingressPeriodsCache.has(cacheKey)) return ingressPeriodsCache.get(cacheKey);
    const pending = (async () => {
      const baseMs = dateSerial(today);
      const stepMs = 10 * 86400000;
      const earliestMs = baseMs - config.lookbackDays * 86400000;
      const latestMs = baseMs + config.lookbackDays * 86400000;
      const initialSign = await ingressSignAt(config.body, today, '12:00', location);
      const past = [];
      let newerMs = baseMs, newerSign = initialSign;
      for (let olderMs = baseMs - stepMs; olderMs >= earliestMs; olderMs -= stepMs) {
        const olderSign = await ingressSignAt(config.body, serialDate(olderMs), '12:00', location);
        if (olderSign !== newerSign) {
          past.push(await refineIngressBoundary(config.body, olderMs, newerMs, olderSign, location));
          newerMs = olderMs;
          newerSign = olderSign;
          if (past.length === 2) break;
        } else {
          newerMs = olderMs;
          newerSign = olderSign;
        }
      }
      let next = null, olderMs = baseMs, olderSign = initialSign;
      for (let newerMs = baseMs + stepMs; newerMs <= latestMs; newerMs += stepMs) {
        const newerSign = await ingressSignAt(config.body, serialDate(newerMs), '12:00', location);
        if (newerSign !== olderSign) {
          next = await refineIngressBoundary(config.body, olderMs, newerMs, olderSign, location);
          break;
        }
        olderMs = newerMs;
        olderSign = newerSign;
      }
      return {
        current: past[0] || null,
        previous: past[1] || null,
        next
      };
    })();
    ingressPeriodsCache.set(cacheKey, pending);
    try {
      const periods = await pending;
      if (ingressPeriodsCache.size > 12) ingressPeriodsCache.delete(ingressPeriodsCache.keys().next().value);
      return periods;
    } catch (error) {
      ingressPeriodsCache.delete(cacheKey);
      throw error;
    }
  }
  async function updatePeriodChoices() {
    const type = selectedType();
    const kind = typeInfo().kind;
    const choice = $('crpaPeriodChoice');
    if (kind === 'period' && type === 'monthly') monthKind = selectedMonthKind();
    if (kind === 'period' && type === 'weekly') {
      const current = currentWeek(weeklyReferenceDate || localToday());
      const options = [-1, 0, 1].map(offset => {
        const start = addCivilDays(current.start, offset * 7);
        const end = addCivilDays(start, 6);
        const label = offset < 0 ? 'முந்தைய வாரம் / Previous week'
          : offset > 0 ? 'அடுத்த வாரம் / Next week' : 'நடப்பு வாரம் / Current week';
        return { value: String(offset), label: label + ' · ' + formatCalendarDate(start) + ' – ' + formatCalendarDate(end) };
      });
      choice.innerHTML = options.map(item => '<option value="' + item.value + '">' + escaped(item.label) + '</option>').join('');
      choice.value = String(periodOffset);
    } else if (kind === 'period' && type === 'monthly' && monthKind === 'tamil') {
      const windows = await getTamilMonthWindows();
      const options = [-1, 0, 1].map(offset => {
        const range = windows[offset + 1];
        const name = TAMIL_SOLAR_MONTH_LABELS[range.sign] || TAMIL_SOLAR_MONTH_LABELS[0];
        const prefix = offset < 0 ? 'முந்தைய / Previous' : offset > 0 ? 'அடுத்த / Next' : 'நடப்பு / Current';
        return { value: String(offset), label: prefix + ' ' + name[0] + ' / ' + name[1] + ' · ' + formatCalendarDate(range.start) + ' – ' + formatCalendarDate(range.end) };
      });
      choice.innerHTML = options.map(item => '<option value="' + item.value + '">' + escaped(item.label) + '</option>').join('');
      choice.value = String(periodOffset);
    } else if (kind === 'period' && type === 'monthly') {
      const options = [-1, 0, 1].map(offset => {
        const start = addCivilMonths(monthReferenceDate || localToday(), offset);
        const range = periodReference('monthly', start);
        const prefix = offset < 0 ? 'முந்தைய / Previous' : offset > 0 ? 'அடுத்த / Next' : 'நடப்பு / Current';
        return { value: String(offset), label: prefix + ' ' + monthLabel(start, $('crpaLanguage').value) + ' · ' + formatCalendarDate(range.start) + ' – ' + formatCalendarDate(range.end) };
      });
      choice.innerHTML = options.map(item => '<option value="' + item.value + '">' + escaped(item.label) + '</option>').join('');
      choice.value = String(periodOffset);
    } else if (kind === 'year') {
      const options = [-1, 0, 1].map(offset => yearBase + offset)
        .filter(year => year >= 1800 && year <= 2399)
        .map(year => {
          const offset = year - yearBase;
          const prefix = offset < 0 ? 'முந்தைய ஆண்டு / Previous year'
            : offset > 0 ? 'அடுத்த ஆண்டு / Next year' : 'நடப்பு ஆண்டு / Current year';
          return { value: String(year), label: prefix + ' · ' + year };
        });
      const desired = Number($('crpaYear').dataset.selected || yearBase);
      $('crpaYear').innerHTML = options.map(item => '<option value="' + item.value + '">' + escaped(item.label) + '</option>').join('');
      $('crpaYear').value = String(options.some(item => Number(item.value) === desired) ? desired : yearBase);
    } else if (kind === 'transit') {
      const periods = await findIngressPeriods(type);
      const options = [
        ...(periods.previous ? [{value:periods.previous.date,label:'கடைசி பெயர்ச்சி / Previous ingress · '+formatCalendarDate(periods.previous.date)}] : []),
        ...(periods.current ? [{value:periods.current.date,label:'நடப்பு பெயர்ச்சி / Current ingress · '+formatCalendarDate(periods.current.date)}] : []),
        ...(periods.next ? [{value:periods.next.date,label:'அடுத்த பெயர்ச்சி / Next ingress · '+formatCalendarDate(periods.next.date)}] : [])
      ];
      const existing = normalizeAdminDate($('crpaEventDate').value);
      const keepExisting = activeIngressType === type && !!existing;
      const selected = keepExisting ? existing : (periods.current?.date || localToday());
      if (!options.some(item => item.value === selected)) {
        options.push({value:selected,label:'தேர்ந்தெடுத்த தேதி / Selected date · '+formatCalendarDate(selected)});
      }
      $('crpaEventDate').value = formatCalendarDate(selected);
      $('crpaIngressChoice').innerHTML = options.map(item => '<option value="' + item.value + '">' + escaped(item.label) + '</option>').join('');
      $('crpaIngressChoice').value = selected;
      activeIngressType = type;
    }
  }
  async function updateTypeControls() {
    const kind = typeInfo().kind;
    const type = selectedType();
    $('crpaDateWrap').hidden = kind !== 'period' || type !== 'daily';
    $('crpaPeriodChoiceWrap').hidden = !(kind === 'period' && (type === 'weekly' || type === 'monthly'));
    $('crpaMonthKindWrap').hidden = kind !== 'period' || type !== 'monthly';
    $('crpaYearWrap').hidden = kind !== 'year';
    $('crpaEventDateWrap').hidden = kind !== 'transit';
    $('crpaIngressChoiceWrap').hidden = kind !== 'transit';
    $('crpaMonthKind').value = monthKind;
    updatePlanetOptions();
    await updatePeriodChoices();
    refreshEntry();
  }
  function currentKey() {
    const type = selectedType();
    const activeMonthKind = selectedMonthKind();
    let periodKey;
    if (typeInfo().kind === 'period' && type === 'daily') {
      const date = normalizeAdminDate($('crpaDate').value);
      if (!date) throw new Error('செல்லுபடியாகும் தேதியை DD/MM/YYYY வடிவில் உள்ளிடவும்.');
      periodKey = periodReference('daily', date).key;
    } else if (typeInfo().kind === 'period' && type === 'weekly') {
      const current = currentWeek(weeklyReferenceDate || localToday());
      const start = addCivilDays(current.start, Number($('crpaPeriodChoice').value || 0) * 7);
      periodKey = periodReference('weekly', start).key;
    } else if (typeInfo().kind === 'period' && type === 'monthly') {
      const offset = Number($('crpaPeriodChoice').value || 0);
      let start;
      if (activeMonthKind === 'tamil') {
        if (!tamilMonthWindowsCache?.windows) throw new Error('தமிழ் மாதத் தேர்வுகள் இன்னும் கணக்கிடப்படுகின்றன.');
        start = tamilMonthWindowsCache.windows[offset + 1].start;
      } else {
        start = periodReference('monthly', addCivilMonths(monthReferenceDate || localToday(), offset)).start;
      }
      periodKey = (activeMonthKind === 'tamil' ? 'tamil:' : 'english:') + periodReference('monthly', start).key;
    } else if (typeInfo().kind === 'year') {
      const year = Number($('crpaYear').value);
      if (!Number.isInteger(year) || year < 1800 || year > 2399) throw new Error('1800–2399 வரம்புக்குள் வருடத்தைத் தேர்ந்தெடுக்கவும்.');
      periodKey = String(year);
    } else {
      periodKey = normalizeAdminDate($('crpaEventDate').value);
      if (!validDate(periodKey)) throw new Error('பெயர்ச்சி நிகழ்வு தேதியை DD/MM/YYYY வடிவில் உள்ளிடவும்.');
    }
    const rasi = Number($('crpaRasi').value);
    if (!Number.isInteger(rasi) || rasi < 0 || rasi >= signs.length) throw new Error('ராசியைத் தேர்ந்தெடுக்கவும்.');
    return readingKey(type, periodKey, rasi, $('crpaPlanet').value, $('crpaLanguage').value);
  }
  function renderLocalDrafts() {
    const target = $('crpaDraftList');
    if (!target) return;
    const keys = [...localDraftKeys].filter(key => Object.hasOwn(workingEntries, key)).sort();
    if (!keys.length) {
      target.innerHTML = '<p class="crpa-hint">உள்ளூர் வரைவு பதிவுகள் இல்லை / No local drafts saved.</p>';
      return;
    }
    target.innerHTML = '<strong class="crpa-hint">சேமித்த Local drafts</strong>' + keys.map(key =>
      '<div class="crpa-draft-row"><code>' + escaped(key) + '</code><button type="button" class="crpa-secondary" data-edit-local-draft="' + escaped(key) + '">Edit</button><button type="button" class="crpa-secondary" data-delete-local-draft="' + escaped(key) + '">Delete</button></div>'
    ).join('');
  }
  async function editLocalDraft(key) {
    if (!localDraftKeys.has(key) || !Object.hasOwn(workingEntries, key)) return false;
    const parts = key.split('|');
    if (parts.length !== 5 || !Object.hasOwn(TYPES, parts[0])) throw new Error('இந்த Draft key-ஐ மீண்டும் திறக்க முடியவில்லை.');
    const [type, rawPeriod, rasi, planet, language] = parts;
    const kind = TYPES[type].kind;
    $('crpaType').value = type;
    $('crpaLanguage').value = language === 'en' ? 'en' : 'ta';
    updateRasiOptions();
    $('crpaRasi').value = rasi;
    updatePlanetOptions();
    $('crpaPlanet').value = planet;
    if (kind === 'period' && type === 'daily') {
      const date = normalizeAdminDate(rawPeriod);
      if (!date) throw new Error('Draft தேதி செல்லுபடியாகவில்லை.');
      $('crpaDate').value = formatCalendarDate(date);
    } else if (kind === 'period' && type === 'weekly') {
      const date = normalizeAdminDate(rawPeriod);
      if (!date) throw new Error('Draft வாரத் தேதி செல்லுபடியாகவில்லை.');
      weeklyReferenceDate = currentWeek(date).start;
      periodOffset = 0;
    } else if (kind === 'period' && type === 'monthly') {
      const match = rawPeriod.match(/^(tamil|english):(\d{4}-\d{2})$/);
      monthKind = match ? match[1] : 'english';
      const ym = match ? match[2] : rawPeriod;
      if (!/^\d{4}-\d{2}$/.test(ym)) throw new Error('Draft மாதம் செல்லுபடியாகவில்லை.');
      monthReferenceDate = ym + '-15';
      periodOffset = 0;
      $('crpaMonthKind').value = monthKind;
    } else if (kind === 'year') {
      const year = Number(rawPeriod);
      if (!Number.isInteger(year) || year < 1800 || year > 2399) throw new Error('Draft ஆண்டு செல்லுபடியாகவில்லை.');
      yearBase = year;
      $('crpaYear').dataset.selected = String(year);
    } else if (kind === 'transit') {
      const date = normalizeAdminDate(rawPeriod);
      if (!date) throw new Error('Draft பெயர்ச்சி தேதி செல்லுபடியாகவில்லை.');
      $('crpaEventDate').value = formatCalendarDate(date);
      activeIngressType = type;
    }
    await updateTypeControls();
    if (kind === 'period' && type === 'monthly' && monthKind === 'tamil') {
      const windows = await getTamilMonthWindows();
      const targetMonth = rawPeriod.replace(/^tamil:/, '');
      const targetKey = periodReference('monthly', targetMonth + '-01').key;
      const found = windows.findIndex(item => periodReference('monthly', item.start).key === targetKey);
      if (found < 0) throw new Error('இந்த தமிழ் மாத Draft தற்போது முந்தைய / நடப்பு / அடுத்த மாதத் தேர்வில் இல்லை.');
      periodOffset = found - 1;
      $('crpaPeriodChoice').value = String(periodOffset);
    }
    if (kind === 'period' && type === 'weekly') $('crpaPeriodChoice').value = '0';
    if (kind === 'period' && type === 'monthly' && monthKind === 'english') $('crpaPeriodChoice').value = '0';
    if (kind === 'year') $('crpaYear').value = String(yearBase);
    const targetKey = currentKey();
    if (targetKey !== key) {
      if (!localDraftKeys.has(key)) throw new Error('இந்த Draft-ன் பழைய key-ஐ புதிய selector key-ஆக மாற்ற முடியவில்லை.');
      workingEntries[targetKey] = workingEntries[key];
      localDraftKeys.delete(key);
      if (!Object.hasOwn(remoteEntries, key)) delete workingEntries[key];
      localDraftKeys.add(targetKey);
      if (!saveLocalDraft()) throw new Error('பழைய Draft key மாற்றம் Local storage-ல் சேமிக்கப்படவில்லை.');
    }
    refreshEntry();
    $('crpaPrediction').value = String(workingEntries[targetKey] || '');
    status((targetKey === key ? 'Draft editor-ல் திறக்கப்பட்டது: ' : 'Draft புதிய period key-க்கு மாற்றப்பட்டு திறக்கப்பட்டது: ') + targetKey);
    return true;
  }
  function deleteLocalDraft(key) {
    if (!localDraftKeys.has(key)) return false;
    localDraftKeys.delete(key);
    if (Object.hasOwn(remoteEntries, key)) workingEntries[key] = remoteEntries[key];
    else delete workingEntries[key];
    if (!saveLocalDraft()) throw new Error('Local draft நீக்கப்பட்டாலும் storage புதுப்பிக்கப்படவில்லை.');
    renderLocalDrafts();
    try { if (currentKey() === key) refreshEntry(); } catch (_) {}
    return true;
  }
  function refreshEntry() {
    if (!root.isConnected) return;
    updatePlanetOptions();
    try {
      const key = currentKey();
      $('crpaEntryKey').textContent = 'Entry key: ' + key + (Object.hasOwn(workingEntries, key) ? ' · பதிவு உள்ளது / saved' : ' · புதிய பதிவு / new entry');
      $('crpaPrediction').value = String(workingEntries[key] || '');
    } catch (error) {
      $('crpaEntryKey').textContent = error.message || String(error);
      $('crpaPrediction').value = '';
    }
    renderLocalDrafts();
  }
  function commit(remove = false) {
    const key = currentKey();
    if (remove) {
      localDraftKeys.delete(key);
      if (Object.hasOwn(remoteEntries, key)) workingEntries[key] = remoteEntries[key];
      else delete workingEntries[key];
    } else {
      const prediction = String($('crpaPrediction').value || '').trim();
      if (!prediction) throw new Error('முதலில் பலன் உரையை எழுதவும்.');
      if (prediction.length > 4000) throw new Error('பலன் உரை 4000 எழுத்துகளுக்குள் இருக்க வேண்டும்.');
      workingEntries[key] = prediction;
      localDraftKeys.add(key);
    }
    if (!saveLocalDraft()) throw new Error('Local draft சேமிக்கப்படவில்லை. Browser storage-ஐச் சரிபார்க்கவும்.');
    refreshEntry();
    return key;
  }
  async function initialize() {
    try {
      if (!adminAuth?.currentUser) throw new Error('SMV HOROSCOPE Admin session இல்லை. Admin-ல் மீண்டும் உள்நுழையவும்.');
      const [appModule, firestoreModule] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/12.1.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js')
      ]);
      const app = appModule.getApps().find(x => x.name === 'smv-horoscope-local');
      if (!app) throw new Error('ஏற்கெனவே உள்ள SMV HOROSCOPE Admin Firebase session கிடைக்கவில்லை.');
      fsApi = firestoreModule;
      db = firestoreModule.getFirestore(app);
      // Reconfirm the same server-enforced role gate before reading or publishing Calendar data.
      await fsApi.getDocFromServer(fsApi.doc(db, 'smv_settings', 'prediction_editor_access'));
      const snap = await fsApi.getDocFromServer(fsApi.doc(db, 'smv_content', 'calendar_rasi_palan_v1'));
      if (adminAuth.currentUser == null) throw new Error('Admin session முடிந்துவிட்டது. மீண்டும் உள்நுழையவும்.');
      if (snap.exists()) {
        remoteData = snap.data() || {};
        const entries = remoteData.entries;
        remoteEntries = entries && typeof entries === 'object' && !Array.isArray(entries) ? { ...entries } : {};
        workingEntries = { ...remoteEntries };
        publishedMode = MODES.includes(remoteData.mode) ? remoteData.mode : 'hybrid';
      }
      const draft = readDraft();
      if (draft.entries && typeof draft.entries === 'object' && !Array.isArray(draft.entries)) {
        workingEntries = { ...workingEntries, ...draft.entries };
        const savedKeys = Array.isArray(draft.localEntryKeys) ? draft.localEntryKeys.filter(key => typeof key === 'string') : [];
        if (savedKeys.length) localDraftKeys = new Set(savedKeys);
        else {
          localDraftKeys = new Set(Object.keys(draft.entries).filter(key =>
            !Object.hasOwn(remoteEntries, key) || remoteEntries[key] !== draft.entries[key]
          ));
        }
      }
      $('crpaType').innerHTML = Object.entries(TYPES).map(([key, item]) =>
        '<option value="' + key + '">' + escaped(item.ta + ' / ' + item.en) + '</option>'
      ).join('');
      $('crpaRasi').innerHTML = signs.map((sign, index) =>
        '<option value="' + index + '">' + escaped(sign[1] + ' / ' + sign[0]) + '</option>'
      ).join('');
      $('crpaDate').value = formatCalendarDate(normalizeAdminDate(draft.targetDate) || localToday());
      const savedYear = Number(draft.targetYear);
      yearBase = Number.isInteger(Number(draft.yearBase)) && Number(draft.yearBase) >= 1800 && Number(draft.yearBase) <= 2399
        ? Number(draft.yearBase)
        : Number.isInteger(savedYear) && savedYear >= 1800 && savedYear <= 2399
          ? savedYear
          : Number(remoteData.targetYear) >= 1800 && Number(remoteData.targetYear) <= 2399
            ? Number(remoteData.targetYear) : Number(localToday().slice(0, 4));
      $('crpaYear').dataset.selected = String(savedYear >= 1800 && savedYear <= 2399 ? savedYear : yearBase);
      $('crpaEventDate').value = formatCalendarDate(normalizeAdminDate(draft.targetEventDate) || localToday());
      activeIngressType = Object.hasOwn(TYPES, draft.targetType) && TYPES[draft.targetType].kind === 'transit' ? draft.targetType : '';
      monthKind = draft.monthKind === 'english' ? 'english' : 'tamil';
      periodOffset = [-1, 0, 1].includes(Number(draft.periodOffset)) ? Number(draft.periodOffset) : 0;
      weeklyReferenceDate = normalizeAdminDate(draft.weeklyReferenceDate) || localToday();
      monthReferenceDate = normalizeAdminDate(draft.monthReferenceDate) || localToday();
      if (Object.hasOwn(TYPES, draft.targetType)) $('crpaType').value = draft.targetType;
      $('crpaMode').value = MODES.includes(draft.mode) ? draft.mode : publishedMode;
      updateRasiOptions();
      if (Number.isInteger(Number(draft.rasiIndex)) && Number(draft.rasiIndex) >= 0 && Number(draft.rasiIndex) < signs.length) $('crpaRasi').value = String(draft.rasiIndex);
      if (typeof draft.planet === 'string') $('crpaPlanet').value = draft.planet;
      if (draft.language === 'en' || draft.language === 'ta') $('crpaLanguage').value = draft.language;
      updatePlanetOptions();
      await updateTypeControls();
      refreshEntry();
      status('Calendar editor தயாராக உள்ளது. தமிழிலும் ஆங்கிலத்திலும் தனித்தனி பதிவுகளைச் சேமிக்கவும்.');
    } catch (error) {
      status('Calendar Admin: ' + (error?.message || String(error)), true);
      root.querySelectorAll('button').forEach(button => { button.disabled = true; });
    }
  }
  async function publish() {
    if (busy) return;
    const button = $('crpaPublish');
    busy = true;
    button.disabled = true;
    try {
      if (!adminAuth?.currentUser) throw new Error('Admin session இல்லை. மீண்டும் உள்நுழையவும்.');
      await fsApi.getDocFromServer(fsApi.doc(db, 'smv_settings', 'prediction_editor_access'));
      if (String($('crpaPrediction').value || '').trim()) commit(false);
      const type = selectedType();
      const entryPeriodKey = currentKey().split('|')[1];
      const year = typeInfo().kind === 'year' ? Number($('crpaYear').value) : Number(String(entryPeriodKey).slice(0, 4));
      const payload = {
        schemaVersion: 1,
        published: true,
        mode: MODES.includes($('crpaMode').value) ? $('crpaMode').value : 'hybrid',
        targetYear: year,
        targetType: type,
        targetEventDate: typeInfo().kind === 'transit' ? $('crpaEventDate').value : null,
        entries: workingEntries,
        updatedBy: adminAuth.currentUser.uid,
        updatedAt: fsApi.serverTimestamp()
      };
      await fsApi.setDoc(fsApi.doc(db, 'smv_content', 'calendar_rasi_palan_v1'), payload);
      remoteData = payload;
      remoteEntries = { ...workingEntries };
      publishedMode = payload.mode;
      localDraftKeys.clear();
      if (!saveLocalDraft()) status('வெளியிட்டது; ஆனால் local draft சேமிக்க முடியவில்லை.', true);
      else {
        renderLocalDrafts();
        status('Calendar ராசி பலன்கள் / கோச்சார உரைகள் வெளியிடப்பட்டன.', false);
      }
    } catch (error) {
      status(error?.message || String(error), true);
    } finally {
      busy = false;
      button.disabled = false;
    }
  }
  $('crpaType').addEventListener('change', () => { void updateTypeControls(); });
  $('crpaDate').addEventListener('input', () => { $('crpaDate').value = maskCalendarDate($('crpaDate').value); });
  $('crpaDate').addEventListener('change', () => {
    const date = normalizeAdminDate($('crpaDate').value);
    if (date) { $('crpaDate').value = formatCalendarDate(date); refreshEntry(); }
    else status('சரியான தேதியை DD/MM/YYYY வடிவில் உள்ளிடவும்.', true);
  });
  $('crpaPeriodChoice').addEventListener('change', () => {
    periodOffset = Number($('crpaPeriodChoice').value) || 0;
    saveLocalDraft();
    refreshEntry();
  });
  $('crpaMonthKind').addEventListener('change', () => {
    monthKind = selectedMonthKind();
    periodOffset = 0;
    void updatePeriodChoices().then(refreshEntry).catch(error => status(error?.message || String(error), true));
    saveLocalDraft();
  });
  $('crpaYear').addEventListener('change', () => {
    $('crpaYear').dataset.selected = $('crpaYear').value;
    refreshEntry();
    saveLocalDraft();
  });
  $('crpaEventDate').addEventListener('input', () => { $('crpaEventDate').value = maskCalendarDate($('crpaEventDate').value); });
  $('crpaEventDate').addEventListener('change', () => {
    const date = normalizeAdminDate($('crpaEventDate').value);
    if (date) {
      $('crpaEventDate').value = formatCalendarDate(date);
      void updatePeriodChoices().then(refreshEntry);
    } else status('பெயர்ச்சி தேதியை DD/MM/YYYY வடிவில் உள்ளிடவும்.', true);
  });
  $('crpaIngressChoice').addEventListener('change', () => {
    const date = normalizeAdminDate($('crpaIngressChoice').value);
    if (date) { $('crpaEventDate').value = formatCalendarDate(date); refreshEntry(); }
  });
  $('crpaDraftList').addEventListener('click', async event => {
    const editButton = event.target.closest('[data-edit-local-draft]');
    const deleteButton = event.target.closest('[data-delete-local-draft]');
    try {
      if (editButton) {
        await editLocalDraft(editButton.dataset.editLocalDraft);
        return;
      }
      if (deleteButton) {
        const key = deleteButton.dataset.deleteLocalDraft;
        if (deleteLocalDraft(key)) status('Local draft நீக்கப்பட்டது: ' + key);
      }
    } catch (error) { status(error?.message || String(error), true); }
  });
  $('crpaRasi').addEventListener('change', () => {
    const draft = readDraft(); draft.rasiIndex = Number($('crpaRasi').value); saveLocalDraft();
    refreshEntry();
  });
  $('crpaPlanet').addEventListener('change', refreshEntry);
  $('crpaLanguage').addEventListener('change', () => { updateRasiOptions(); updatePlanetOptions(); refreshEntry(); });
  $('crpaMode').addEventListener('change', () => { if (saveLocalDraft()) status('பலன் முறை local draft-ல் சேமிக்கப்பட்டது.'); else status('Local draft சேமிக்கப்படவில்லை.', true); });
  $('crpaSaveDraft').addEventListener('click', () => {
    try {
      const key = commit(false);
      saveLocalDraft();
      renderLocalDrafts();
      status('Local draft சேமிக்கப்பட்டது: ' + key);
    } catch (error) { status(error?.message || String(error), true); }
  });
  $('crpaRemoveEntry').addEventListener('click', () => {
    try {
      const key = commit(true);
      renderLocalDrafts();
      status('Local draft-இலிருந்து நீக்கப்பட்டது: ' + key + '. நிரந்தரமாக நீக்க Publish செய்யவும்.');
    } catch (error) { status(error?.message || String(error), true); }
  });
  $('crpaPublish').addEventListener('click', publish);
  initialize();
}
