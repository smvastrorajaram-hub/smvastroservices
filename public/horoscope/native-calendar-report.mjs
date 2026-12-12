// SMV CALENDAR — native report model.
// Builds every SMV CALENDAR website result section as plain JSON (no DOM) so the
// standalone Android app can draw them with native views. All calculations come
// from the same Calendar worker and the same shared rule modules the website uses;
// this file only arranges their results and localises the labels (Tamil + English).
import {offsetMinutesAt} from './offline/places/timezone.mjs';
import {getSwe, C as SWE} from './offline/wasm-provider.mjs';
import {solarNoaa} from './offline/transit_panchang.browser.mjs';
import {signs, stars, holidays2026, holidays2027, festivalObservances2027, bankAnnualClosing2027,
  additionalGovernmentHolidays2026, transitReading} from './calendar-data.mjs';
import {getTamilCalendarDayFlags, getNakshatraDirection, getNethiramJeevan} from './tamil-day-classifications.mjs';
import {classifySubhaMuhurtham} from './calendar-muhurta-classification.mjs';
import {getChandrashtamaRasiIndex, getBirthStarPadasInRasi, getNakshatraPadaAtLongitude,
  getChandrashtamaPadaProjection} from './calendar-chandrashtama.mjs';
import {BIRDS, ACTIVITIES, BIRD_RELATIONS, starBird, pakshaKey, buildPakshiDay, pakshiAt} from './calendar-pancha-pakshi.mjs';
import {renderPanchangActivities} from './calendar-panchang-activities.mjs';
import {MUHURTHAM_EVENT_CATEGORIES, MUHURTHAM_EVENTS, EVENT_PROFILE_SPECS, eligibleMuhurthamEvents,
  COMPUTED_EVENT_IDS, EVENT_PROFILE_IDS, CATEGORY_BY_ID} from './calendar-muhurtham-event-catalog.mjs';
import {getPushkaraMuhurtham} from './calendar-muhurtham-pushkara-2026-2027.mjs';
import {TAMIL_GRAHA_PLANETS, TAMIL_GRAHA_TYPES, TAMIL_GRAHA_YEAR_DATA} from './calendar-graha-periods-data.mjs';
import {RASI_PALAN_PLANETS, signIndex as palanSignIndex, houseFromRasi} from './calendar-rasi-palan-rules.mjs';

const MINUTE = 60000, DAY_MS = 86400000;
const TAMIL_CYCLE_EN = ['Prabhava','Vibhava','Shukla','Pramodoota','Prajotpatti','Angirasa','Srimukha','Bhava','Yuva','Dhata','Ishvara','Bahudhanya','Pramadi','Vikrama','Vrisha','Chitrabhanu','Svabhanu','Tarana','Parthiva','Vyaya','Sarvajit','Sarvadhari','Virodhi','Vikruti','Khara','Nandana','Vijaya','Jaya','Manmatha','Durmukhi','Hevilambi','Vilambi','Vikari','Sharvari','Plava','Shubhakrit','Shobhakrit','Krodhi','Vishvavasu','Parabhava','Plavanga','Kilaka','Saumya','Sadharana','Virodhikrit','Paridhavi','Pramadicha','Ananda','Rakshasa','Nala','Pingala','Kalayukti','Siddharthi','Raudri','Durmati','Dundubhi','Rudhirodgari','Raktakshi','Krodhana','Akshaya'];
const TAMIL_CYCLE_TA = ['பிரபவ','விபவ','சுக்ல','பிரமோதூத','பிரசோற்பத்தி','ஆங்கீரச','ஸ்ரீமுக','பவ','யுவ','தாது','ஈஸ்வர','வெகுதானிய','பிரமாதி','விக்கிரம','விஷு','சித்திரபானு','சுபானு','தாரண','பார்த்திப','விய','சர்வஜித்','சர்வதாரி','விரோதி','விகிருதி','கர','நந்தன','விஜய','ஜய','மன்மத','துன்முகி','ஹேவிளம்பி','விளம்பி','விகாரி','சார்வரி','பிலவ','சுபகிருது','சோபகிருது','குரோதி','விசுவாவசு','பராபவ','பிலவங்க','கீலக','சௌமிய','சாதாரண','விரோதிகிருது','பரிதாபி','பிரமாதீச','ஆனந்த','ராட்சச','நள','பிங்கள','காளயுக்தி','சித்தார்த்தி','ரௌத்திரி','துன்மதி','துந்துபி','ருத்ரோத்காரி','ரக்தாட்சி','குரோதன','அட்சய'];
const WEEKDAY_EN = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const WEEKDAY_TA = ['ஞாயிறு','திங்கள்','செவ்வாய்','புதன்','வியாழன்','வெள்ளி','சனி'];
const MONTH_EN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const MONTH_TA = ['ஜனவரி','பிப்ரவரி','மார்ச்','ஏப்ரல்','மே','ஜூன்','ஜூலை','ஆகஸ்ட்','செப்டம்பர்','அக்டோபர்','நவம்பர்','டிசம்பர்'];
const PLANET_TA = {Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது',Maandi:'மாந்தி'};
const PLANET_SHORT = {Sun:['Su','சூ'],Moon:['Mo','சந்'],Mars:['Ma','செ'],Mercury:['Me','பு'],Jupiter:['Ju','கு'],Venus:['Ve','சு'],Saturn:['Sa','ச'],Rahu:['Ra','ரா'],Ketu:['Ke','கே'],Maandi:['Md','மா']};
const PLANET_RANK = {Sun:0,Moon:1,Mars:2,Mercury:3,Jupiter:4,Venus:5,Saturn:6,Rahu:7,Ketu:8,Maandi:9};
const RASI_TA_TO_INDEX = new Map(signs.map((s, i) => [s[1], i]));
const NAK_TA_ALIASES = {'அஸ்வினி':0,'அசுவினி':0,'கிருத்திகை':2,'மிருகசீரிஷம்':4,'மிருகசீரிடம்':4};
const ACTIVITY_STRENGTH = [0.80, 0.60, 1.00, 0.40, 0.20];
const BIRD_ICONS = ['🦅','🦉','🐦','🐓','🦚'];
const RATING_TA = {'Very Good':'மிகவும் நல்லது','Good':'நல்லது','Average':'சுமாரானது','Bad':'மோசமானது','Very Bad':'மிகவும் மோசமானது'};
const TARA_NAMES = [['Janma · birth','ஜன்மம்'],['Sampat · prosperity','சம்பத்து'],['Vipat · caution','விபத்து'],['Kshema · wellbeing','க்ஷேமம்'],['Pratyak · obstacles','பிரத்தியக்கு'],['Sadhana · achievement','சாதனம்'],['Naidhana · caution','நைதனம்'],['Mitra · friendship','மித்திரம்'],['Parama Mitra · support','பரம மித்திரம்']];
const SHOOL = [
  ['West','மேற்கு','Jaggery','வெல்லம்'], ['East','கிழக்கு','Curd','தயிர்'], ['North','வடக்கு','Milk','பால்'],
  ['North','வடக்கு','Milk','பால்'], ['South','தெற்கு','Sesame oil','தைலம்'], ['West','மேற்கு','Jaggery','வெல்லம்'],
  ['East','கிழக்கு','Curd','தயிர்']];

// ------------------------------------------------------------------ small helpers
const pad = n => String(n).padStart(2, '0');
const L = (tamil, en, ta) => tamil ? ta : en;
const nameOf = (pair, tamil) => pair ? pair[tamil ? 1 : 0] : '—';
const fmtDate = iso => { const m = String(iso || '').match(/^(\d{3,4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(iso || '—'); };
const fmtTime12 = clock => {
  const m = String(clock || '').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return '—';
  const h = Number(m[1]);
  return pad(h % 12 || 12) + ':' + m[2] + ':' + (m[3] || '00') + ' ' + (h >= 12 ? 'PM' : 'AM');
};
const clockMinutes = v => { const m = String(v ?? '').match(/(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const clockText = v => { const m = ((Math.round(Number(v)) % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
const addDays = (date, days) => { const d = new Date(String(date).slice(0, 10) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + Number(days)); return d.toISOString().slice(0, 10); };
const weekdayOf = date => new Date(String(date).slice(0, 10) + 'T12:00:00Z').getUTCDay();
const nameValues = value => Array.isArray(value) ? value : [value];
const normaliseObservance = value => String(value ?? '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/^diwali$/, 'deepavali');
const uniqueObservances = values => values.filter((name, index, all) => all.findIndex(other =>
  nameValues(name).some(value => nameValues(other).some(otherValue => normaliseObservance(value) === normaliseObservance(otherValue)))) === index);

function localStamp(date, time, offsetMinutes) {
  const m = String(time || '').match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
  if (!m) throw new Error('Calendar solar time is unavailable.');
  const [y, mo, d] = String(date).split('-').map(Number);
  return Date.UTC(y, mo - 1, d, Number(m[1]), Number(m[2]), Number(m[3] || 0)) - Number(offsetMinutes) * MINUTE;
}
function zoneOffset(input, date, clock = '12:00') {
  if (input.timezone) { try { return offsetMinutesAt(input.timezone, date, String(clock).slice(0, 5)); } catch (_) {} }
  return Number.isFinite(Number(input.utcOffsetMinutes)) ? Number(input.utcOffsetMinutes) : 330;
}
function localParts(ts, offset) {
  const d = new Date(Number(ts) + Number(offset) * MINUTE);
  return {date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 19)};
}
function localClock(ts, offset, seconds = true) { const t = localParts(ts, offset).time; return seconds ? t : t.slice(0, 5); }
function dayInput(base, date, time) {
  const clock = /^\d{2}:\d{2}(:\d{2})?$/.test(String(time || '')) ? String(time) : '12:00';
  return {date, time: clock, lat: Number(base.lat), lon: Number(base.lon), timezone: base.timezone || '',
    utcOffsetMinutes: zoneOffset(base, date, clock), language: 'en'};
}
function starName(number1, tamil) { return nameOf(stars[Number(number1) - 1], tamil); }
function rasiFromAny(value) {
  const raw = String(value ?? '').trim();
  const en = signs.findIndex(s => s[0].toLowerCase() === raw.toLowerCase());
  return en >= 0 ? en : (RASI_TA_TO_INDEX.has(raw) ? RASI_TA_TO_INDEX.get(raw) : -1);
}
function planetKey(name) {
  const raw = String(name ?? '').trim();
  if (PLANET_RANK[raw] !== undefined) return raw;
  const found = Object.entries(PLANET_TA).find(([, ta]) => ta === raw);
  return found ? found[0] : raw;
}
function nakIndex(raw) {
  const text = String(raw ?? '').trim();
  const en = stars.findIndex(s => s[0].toLowerCase() === text.toLowerCase() || (text === 'Dhanishtha' && s[0] === 'Dhanishta'));
  if (en >= 0) return en;
  const ta = stars.findIndex(s => s[1] === text);
  return ta >= 0 ? ta : (NAK_TA_ALIASES[text] ?? -1);
}
function dms(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '—';
  let d = ((n % 30) + 30) % 30, dd = Math.floor(d), mf = (d - dd) * 60, mm = Math.floor(mf), ss = Math.round((mf - mm) * 60);
  if (ss >= 60) { ss = 0; mm += 1; } if (mm >= 60) { mm = 0; dd = (dd + 1) % 30; }
  return pad(dd) + '° ' + pad(mm) + '′ ' + pad(ss) + '″';
}
function boundaryLabel(value, selected) {
  // Same rule as the website: compact only HH:MM boundaries; full timestamps are shown as given.
  const m = String(value ?? '').match(/^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}:\d{2})$/);
  if (!m) return String(value ?? '—');
  return m[4] + ((m[3] + '-' + m[2] + '-' + m[1]) === selected ? '' : ' (' + m[1] + '/' + m[2] + ')');
}
function compactRange(factor) {
  const pick = raw => { const m = String(raw ?? '').match(/^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}:\d{2})/); return m ? m[4] + ' (' + m[1] + '/' + m[2] + ')' : String(raw ?? '—'); };
  return factor?.start || factor?.end ? pick(factor.start) + ' - ' + pick(factor.end) : '';
}
function tamilYearName(date, tamil) {
  const m = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '—';
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const start = (mo > 4 || (mo === 4 && d >= 14)) ? y : y - 1;
  return (tamil ? TAMIL_CYCLE_TA : TAMIL_CYCLE_EN)[((start - 1987) % 60 + 60) % 60] || '—';
}
function quality(kind, number, tamil) {
  const n = Number(number);
  if (!Number.isInteger(n)) return null;
  const good = ok => ({label: ok ? L(tamil, 'Auspicious', 'சுபம்') : L(tamil, 'Inauspicious', 'அசுபம்'), tone: ok ? 'good' : 'bad'});
  if (kind === 'yoga') return good([2,3,4,5,7,11,14,15,16,18,20,21,22,23,24,25,26].includes(n));
  if (kind === 'karana') { const o = n === 1 || n >= 57 ? 1 : ((n - 2) % 7) + 2; return good([2,3,4,5,6].includes(o)); }
  if (kind === 'tithi') { const b = n > 15 ? n - 15 : n; return good(n === 15 || n !== 30 && ([2,3,5,7,10,11,13].includes(b) || [6,12].includes(b))); }
  if ([4,5,7,8,12,13,15,17,21,22,27].includes(n)) return {label: L(tamil, 'Excellent', 'உத்தமம்'), tone: 'good'};
  if ([1,14,19,23,24,26].includes(n)) return {label: L(tamil, 'Moderate', 'மத்திமம்'), tone: 'info'};
  return {label: L(tamil, 'Poor', 'அதமம்'), tone: 'bad'};
}
function holidaysOn(date) {
  return date.startsWith('2026-') ? (holidays2026[date.slice(5)] || []) : date.startsWith('2027-') ? (holidays2027[date.slice(5)] || []) : [];
}
function isOffGazetteDate2027(date, name) {
  return date.startsWith('2027-') && nameValues(name).some(value => {
    const expected = Object.entries(holidays2027).find(([, items]) => items.some(item => nameValues(item).some(o => normaliseObservance(o) === normaliseObservance(value))));
    return Boolean(expected && date.slice(5) !== expected[0]);
  });
}
function observanceTags(date, events, tamil) {
  const official = holidaysOn(date);
  const local = date.startsWith('2026-') ? (additionalGovernmentHolidays2026[date.slice(5)] || []) : [];
  const govKeys = new Set([...official, ...local].flatMap(nameValues).map(normaliseObservance));
  const festivals = date.startsWith('2027-') ? (festivalObservances2027[date.slice(5)] || []) : [];
  const daily = uniqueObservances([...festivals, ...(events || []).map(e => e.name).filter(n => !isOffGazetteDate2027(date, n))])
    .filter(name => !nameValues(name).some(v => govKeys.has(normaliseObservance(v))));
  const tags = [
    ...official.map(n => ({label: nameOf(n, tamil) + ' · ' + L(tamil, 'Government holiday', 'அரசு விடுமுறை'), kind: 'holiday'})),
    ...local.map(n => ({label: nameOf(n, tamil) + ' · ' + L(tamil, 'Government local holiday', 'அரசு உள்ளூர் விடுமுறை'), kind: 'holiday'})),
    ...daily.map(n => ({label: nameOf(n, tamil), kind: 'observance'}))
  ];
  if (date === '2026-04-01') tags.push({label: L(tamil, 'Bank annual closing · banks only', 'வங்கிக் கணக்கு ஆண்டு முடிவு · வங்கிகளுக்கு மட்டும்'), kind: 'observance'});
  if (date.startsWith('2027-')) tags.push(...(bankAnnualClosing2027[date.slice(5)] || []).map(n => ({label: nameOf(n, tamil), kind: 'observance'})));
  return tags;
}
const section = (id, title, blocks) => ({id, title, blocks: blocks.filter(Boolean)});
const kv = rows => ({type: 'kv', rows: rows.filter(Boolean)});
const cards = items => ({type: 'cards', items: items.filter(Boolean)});
const table = (head, rows, rowTones) => ({type: 'table', head, rows, rowTones: rowTones || []});
const text = (value, tone) => ({type: 'text', text: value, tone: tone || ''});

// ------------------------------------------------------------------ Month grid
export async function buildMonth(call, base) {
  const date = String(base.date || '').slice(0, 7) + '-01';
  const input = dayInput(base, date, '12:00');
  const month = await call('month', input);
  const [y, m] = date.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const selected = String(base.selectedDate || base.date || '');
  const selectedEntry = month.find(d => d.date === selected) || month[Math.min(month.length - 1, 14)];
  const solar = selectedEntry && selectedEntry.tamilSolar;
  const present = tamil => ({
    title: (tamil ? MONTH_TA : MONTH_EN)[m - 1] + ' ' + y,
    subtitle: solar ? (tamil ? solar.monthTa : solar.monthEn) + ' · ' + tamilYearName(selected || date, tamil) : '',
    weekdays: tamil ? ['ஞா','தி','செ','பு','வி','வெ','ச'] : ['SU','MO','TU','WE','TH','FR','SA'],
    firstWeekday: first,
    days: month.map(d => {
      const tithis = Array.isArray(d.calendarTithis) ? d.calendarTithis.filter(n => Number.isInteger(n) && n >= 1 && n <= 30) : [];
      const names = uniqueObservances([...holidaysOn(d.date), ...(d.date.startsWith('2027-') ? (festivalObservances2027[d.date.slice(5)] || []) : []),
        ...(d.events || []).map(e => e.name).filter(n => !isOffGazetteDate2027(d.date, n))]);
      return {date: d.date, day: Number(d.date.slice(8)), tamilDay: d.tamilSolar?.day ?? '—', tithis,
        events: names.map(n => nameOf(n, tamil)), holiday: holidaysOn(d.date).length > 0 ||
          (d.date.startsWith('2026-') && (additionalGovernmentHolidays2026[d.date.slice(5)] || []).length > 0),
        sunday: weekdayOf(d.date) === 0};
    })
  });
  return {ok: true, year: y, month: m, ta: present(true), en: present(false)};
}

// ------------------------------------------------------------------ Daily report
async function pakshiDayInfo(call, base, date, daily, selectedDate) {
  const p = date === selectedDate ? daily?.en?.p : null;
  let sunrise = String(p?.sunrise || ''), sunset = String(p?.sunset || '');
  if (!sunrise || !sunset) {
    const noon = await call('panchang-at', dayInput(base, date, '12:00:00'));
    sunrise = String(noon?.sunrise || ''); sunset = String(noon?.sunset || '');
  }
  if (!sunrise || !sunset) throw new Error('Sunrise or sunset could not be calculated for this location.');
  const riseInput = dayInput(base, date, sunrise);
  const risePanchang = await call('panchang-at', riseInput);
  const setInput = dayInput(base, date, sunset);
  return {date, sunrise, sunset, tithi: Number(risePanchang?.tithi?.number),
    sunriseTs: localStamp(date, sunrise, riseInput.utcOffsetMinutes), sunsetTs: localStamp(date, sunset, setInput.utcOffsetMinutes),
    sunriseOffset: riseInput.utcOffsetMinutes};
}
async function pakshiModel(call, base, selectedDate, selectedTime, daily) {
  const selectedInput = dayInput(base, selectedDate, selectedTime);
  const selectedTs = localStamp(selectedDate, selectedTime, selectedInput.utcOffsetMinutes);
  const selectedDay = await pakshiDayInfo(call, base, selectedDate, daily, selectedDate);
  const before = selectedTs < selectedDay.sunriseTs;
  const anchorDate = before ? addDays(selectedDate, -1) : selectedDate;
  const anchorDay = before ? await pakshiDayInfo(call, base, anchorDate, daily, selectedDate) : selectedDay;
  const nextDate = addDays(anchorDate, 1);
  let nextSunrise, nextOffset;
  if (nextDate === selectedDate) { nextSunrise = selectedDay.sunrise; nextOffset = selectedDay.sunriseOffset; }
  else if (anchorDate === selectedDate && daily?.nextSunrise) { nextSunrise = String(daily.nextSunrise); nextOffset = dayInput(base, nextDate, nextSunrise).utcOffsetMinutes; }
  else { const nd = await pakshiDayInfo(call, base, nextDate, daily, selectedDate); nextSunrise = nd.sunrise; nextOffset = nd.sunriseOffset; }
  const paksha = pakshaKey(anchorDay.tithi);
  const model = buildPakshiDay({weekday: weekdayOf(anchorDate), paksha, sunriseTs: anchorDay.sunriseTs, sunsetTs: anchorDay.sunsetTs,
    nextSunriseTs: localStamp(nextDate, nextSunrise, nextOffset)});
  return {model, paksha, selectedTs, offset: selectedInput.utcOffsetMinutes};
}
function ratingFor(factor, relationType) {
  const key = Number(factor).toFixed(2);
  const known = {'1.00':{self:'Very Good'},'0.80':{friend:'Very Good',enemy:'Good'},'0.64':{self:'Good'},'0.60':{friend:'Good',enemy:'Average'},
    '0.48':{friend:'Good',enemy:'Average'},'0.40':{friend:'Average',enemy:'Average'},'0.36':{self:'Average'},'0.32':{friend:'Average',enemy:'Bad'},
    '0.24':{friend:'Average',enemy:'Very Bad'},'0.20':{friend:'Average',enemy:'Very Bad'},'0.16':{self:'Bad',friend:'Average',enemy:'Very Bad'},
    '0.12':{friend:'Bad',enemy:'Very Bad'},'0.08':{friend:'Bad',enemy:'Very Bad'},'0.04':{self:'Very Bad'}}[key]?.[relationType];
  if (known) return known;
  const base = {'1.00':'Very Good','0.80':'Very Good','0.64':'Good','0.60':'Good','0.48':'Good','0.40':'Average','0.36':'Average',
    '0.32':'Average','0.24':'Average','0.20':'Average','0.16':'Bad','0.12':'Bad','0.08':'Bad','0.04':'Very Bad'}[key];
  return base || '';
}

function deriveJanma(daily) {
  const p = daily?.en?.p;
  const moon = daily?.en?.t?.planets?.find(x => String(x?.name || '').toLowerCase() === 'moon');
  const pos = Number.isFinite(Number(moon?.longitude)) ? getNakshatraPadaAtLongitude(Number(moon.longitude)) : null;
  const rasi = Number.isInteger(Number(p?.moonRasiIndex)) ? Number(p.moonRasiIndex) : (pos?.signIndex ?? rasiFromAny(p?.moonSign));
  const star = Number.isInteger(Number(p?.nakshatraIndex)) ? Number(p.nakshatraIndex) : (pos?.nakshatraIndex ?? nakIndex(p?.nakshatra?.name));
  const pada = Number.isInteger(Number(p?.nakshatraPada)) ? Number(p.nakshatraPada) : Number(p?.nakshatra?.pada ?? pos?.pada);
  return {rasi, star, pada};
}

export async function buildDaily(call, base) {
  const date = String(base.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new RangeError('Calendar date must use YYYY-MM-DD.');
  let time = String(base.time || '');
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(time)) {
    // Selected (non-live) dates open at local sunrise, as on the website.
    const noon = await call('panchang-at', dayInput(base, date, '12:00:00'));
    const rise = String(noon?.sunrise || '');
    time = /^\d{2}:\d{2}(:\d{2})?$/.test(rise) ? rise : '12:00:00';
  }
  if (time.length === 5) time += ':00';
  const input = dayInput(base, date, time);
  const daily = await call('daily', input);
  if (!daily?.en?.p || !daily?.ta?.p) throw new Error('Existing SMV Calendar worker did not return complete Panchangam data.');

  // Janma selection: website "live" mode follows the transit Moon; otherwise the chosen Rasi / Star / Pada.
  let janma = {rasi: Number(base.rasi), star: Number(base.star), pada: Number(base.starPada ?? 0)};
  if (base.autoJanma !== false || !Number.isInteger(janma.rasi) || janma.rasi < 0 || janma.rasi > 11) janma = deriveJanma(daily);
  const validStars = stars.map((s, i) => ({i, padas: getBirthStarPadasInRasi(i, janma.rasi)})).filter(x => x.padas.length);
  if (!validStars.some(x => x.i === janma.star)) janma.star = validStars[0]?.i ?? 0;
  const validPadas = validStars.find(x => x.i === janma.star)?.padas || [];
  if (janma.pada !== 0 && !validPadas.includes(janma.pada)) janma.pada = 0;

  const settle = promise => promise.then(value => ({value}), error => ({error: String(error?.message || error)}));
  const [chandra, shani, rasiMana, muhurtha, pakshi] = await Promise.all([
    settle(call('chandrashtama-windows', {...input, janmaRasiIndex: janma.rasi, horizonDays: 30})),
    settle(call('shani-gochara', input)),
    settle(call('solar-sign-rasi-mana', input)),
    settle(call('muhurta-day', {...input, profile: null})),
    settle(pakshiModel(call, base, date, time, daily))
  ]);
  const data = {base, date, time, input, daily, janma, validStars, validPadas, chandra, shani, rasiMana, muhurtha, pakshi,
    nowTs: Number(base.nowTimestamp) || Date.now()};
  return {ok: true, date, time, utcOffsetMinutes: input.utcOffsetMinutes,
    janma: {rasi: janma.rasi, star: janma.star, pada: janma.pada, validStars: validStars.map(x => x.i), validPadas},
    ta: presentDaily(data, true), en: presentDaily(data, false)};
}

function presentDaily(data, tamil) {
  const {date, time, input, daily, janma} = data;
  const p = daily.en.p, pl = tamil ? daily.ta.p : daily.en.p;
  const out = [];
  const nowLocal = localParts(data.nowTs, input.utcOffsetMinutes);
  const selectedIsToday = nowLocal.date === date;

  // Festivals / vrats / holidays
  const tags = observanceTags(date, daily.events, tamil);
  out.push(section('festivals', L(tamil, 'Festivals, vrats & holidays', 'பண்டிகைகள், விரதங்கள் & விடுமுறைகள்'),
    [tags.length ? {type: 'tags', items: tags} : text(L(tamil, 'No listed observance for this date.', 'இத்தேதியில் பட்டியலிட்ட சிறப்பு நாள் இல்லை.'))]));

  // Status / location line
  const place = String(data.base.place || '').trim();
  out.push(section('status', L(tamil, 'Today', 'இன்று'), [text((place ? place + ' · ' : '') + fmtDate(date) + ' · ' + time + ' · UTC ' + (input.utcOffsetMinutes / 60), 'info')]));

  // Date details: Tamil date, Amanta month, Amirthadi yogas
  const solar = p.tamilSolar, yearName = tamilYearName(date, tamil);
  const lunar = daily.lunarMonth || p.lunarMonth || null;
  const lunarName = lunar ? (tamil ? lunar.monthTa : lunar.monthEn) : '—';
  const tithiSun = Number(daily.tithiAtSunrise);
  const lunarDisplay = Number.isInteger(tithiSun) && tithiSun >= 1 && tithiSun <= 30 && lunarName !== '—' ? tithiSun + '-' + lunarName : lunarName;
  const lunarNumber = lunar?.status === 'adhika-month' ? lunar.baseMonthNumber : lunar?.monthNumber;
  const dayStar = Number(daily.dayStar), sunStar = Number(daily.sunStar);
  const yogaCards = (Array.isArray(daily.amirthadiYogaSegments) ? daily.amirthadiYogaSegments : []).map((seg, i) => ({
    label: tamil ? seg.ta : seg.en,
    value: starName(seg.nakshatraNumber, tamil) + ' · ' + (tamil ? seg.resultTa : seg.resultEn),
    sub: boundaryLabel(seg.start, date) + ' – ' + boundaryLabel(seg.end, date) +
      (i === 0 ? '\n' + L(tamil, 'Sunrise star: ', 'உதய நட்சத்திரம்: ') + starName(dayStar, tamil) + (Number.isInteger(dayStar) ? ' (' + dayStar + ')' : '') : ''),
    tone: seg.bad ? 'bad' : seg.key === 'unknown' ? '' : 'good'}));
  out.push(section('dateDetails', L(tamil, 'Date details', 'தேதி விவரங்கள்'), [cards([
    {label: L(tamil, 'Tamil date · month · year', 'தமிழ் தேதி · மாதம் · ஆண்டு'),
      value: Number.isFinite(Number(solar?.day)) ? solar.day + ' · ' + (tamil ? solar.monthTa : solar.monthEn) + ' · ' + yearName : '—',
      sub: (tamil ? solar?.monthTa : solar?.monthEn || '—') + ' · ' + yearName, tone: 'info'},
    {label: L(tamil, 'Amanta lunar month', 'அமாந்த சந்திர மாதம்'), value: lunarDisplay,
      sub: L(tamil, 'Lunar month number', 'சந்திர மாத எண்') + ' · ' + (Number.isInteger(Number(lunarNumber)) ? lunarNumber : '—'), tone: 'info'},
    ...yogaCards])]));

  // Daily Panchang table
  const ts = p.tamilSolar, [yy, mm, dd] = date.split('-').map(Number);
  const tamilDateRow = ts?.monthTa && Number.isFinite(Number(ts.day))
    ? (tamil ? ts.monthTa + ' - ' + ts.day + ', ' + MONTH_TA[mm - 1] + ' ' + dd + ', ' + yy : ts.monthEn + '-' + ts.day + ', ' + MONTH_EN[mm - 1] + ' ' + dd + ', ' + yy) : '—';
  const row = (label, value, tag, sub, tone) => ({label, value: String(value ?? '—'), tag: tag?.label || '', tagTone: tag?.tone || '', sub: sub || '', tone: tone || ''});
  out.push(section('panchang', L(tamil, 'Daily Panchang', 'தினசரி பஞ்சாங்கம்'), [kv([
    row(L(tamil, 'Date', 'தேதி'), tamilDateRow),
    row(L(tamil, 'Sun Sign', 'சூரிய ராசி'), pl.solarSign),
    row(L(tamil, 'Moon Sign', 'சந்திர ராசி'), pl.moonSign),
    row(L(tamil, 'Vara', 'வாரம்'), pl.vara),
    row(L(tamil, 'Tithi', 'திதி'), pl.tithi?.name + ' · ' + (pl.tithi?.half || ''), quality('tithi', p.tithi?.number, tamil), compactRange(p.tithi)),
    row(L(tamil, 'Nakshatra', 'நட்சத்திரம்'), pl.nakshatra?.name + ' · ' + (p.nakshatra?.pada ?? ''), quality('nakshatra', p.nakshatra?.number, tamil), compactRange(p.nakshatra)),
    row(L(tamil, 'Namah Yoga', 'நாம யோகம்'), pl.yoga?.name, quality('yoga', p.yoga?.number, tamil), compactRange(p.yoga)),
    row(L(tamil, 'Karana', 'கரணம்'), pl.karana?.name, quality('karana', p.karana?.number, tamil), compactRange(p.karana)),
    p.moonrise !== undefined ? row(L(tamil, 'Moonrise', 'சந்திர உதயம்'), p.moonrise || '—') : null,
    p.moonset !== undefined ? row(L(tamil, 'Moonset', 'சந்திர அஸ்தமனம்'), p.moonset || '—') : null,
    row(L(tamil, 'Sunrise', 'சூரிய உதயம்'), p.sunrise),
    row(L(tamil, 'Sunset', 'சூரிய அஸ்தமனம்'), p.sunset),
    row(L(tamil, 'Ayanamsa', 'அயனாம்சம்'), Number.isFinite(Number(p.ayanamsa)) ? Number(p.ayanamsa).toFixed(6) : '—'),
    row(L(tamil, 'Rahu Kalam', 'ராகு காலம்'), p.rahuKalam, null, '', 'bad'),
    row(L(tamil, 'Yamagandam', 'எமகண்டம்'), p.yamagandam, null, '', 'bad'),
    row(L(tamil, 'Gulikai', 'குளிகை'), p.gulikai),
    row(L(tamil, 'Nalla Neram', 'நல்ல நேரம்'), Array.isArray(p.nallaNeram) ? p.nallaNeram.join(' · ') : (p.nallaNeram || '—'), null, '', 'good')
  ])]));

  // Day timings cards (Thyajyam … Travel Shoolam)
  const weekday = weekdayOf(date);
  const flags = getTamilCalendarDayFlags(solar);
  const nj = getNethiramJeevan(sunStar, dayStar), dir = getNakshatraDirection(dayStar);
  const sunrise = clockMinutes(p.sunrise), sunset = clockMinutes(p.sunset), priorSunset = clockMinutes(daily.previousSunset);
  const nightLength = sunrise != null && priorSunset != null ? sunrise + 1440 - priorSunset : null;
  const nightMuhurta = nightLength > 0 ? nightLength / 15 : null;
  const brahma = nightMuhurta ? clockText(sunrise + 1440 - nightMuhurta * 2) + ' – ' + clockText(sunrise + 1440 - nightMuhurta) : '—';
  const daylight = sunrise != null && sunset != null ? (sunset - sunrise + 1440) % 1440 : null;
  const abhijit = daylight > 0 ? clockText(sunrise + daylight * 7 / 15) + ' – ' + clockText(sunrise + daylight * 8 / 15) : '—';
  const nz = obj => obj?.available ? obj.nazhigai + ' ' + L(tamil, 'Nazhigai', 'நாழி') + ' ' + obj.vinazhigai + ' ' + L(tamil, 'Vinazhigai', 'விநாழிகை') + ' ' + (obj.tharparai ?? 0) + ' ' + L(tamil, 'Tharparai', 'தற்பரை') : '—';
  const thy = daily.thyajyamAvailable ? (daily.thyajyamIntervals || []).map(item => ({
    label: L(tamil, 'Nakshatra Thyajyam', 'நட்சத்திர தியாஜ்யம்'), value: starName(item.nakshatraNumber, tamil),
    sub: L(tamil, 'Avoid this 4-ghati period', 'இந்த 4 நாழிகை காலத்தைத் தவிர்க்கவும்') + '\n' + boundaryLabel(item.start, date) + ' – ' + boundaryLabel(item.end, date), tone: 'bad'})) : [];
  if (!thy.length) thy.push({label: L(tamil, 'Nakshatra Thyajyam', 'நட்சத்திர தியாஜ்யம்'), value: '—', sub: daily.thyajyamAvailable
    ? L(tamil, 'No Thyajyam period overlaps this local sunrise day.', 'இந்த உள்ளூர் சூரிய உதய நாளில் தியாஜ்ய நேரம் இல்லை.')
    : L(tamil, 'Thyajyam timing unavailable.', 'தியாஜ்ய நேரத்தைக் கணக்கிட முடியவில்லை.')});
  const kariEnd = flags.kari && sunrise != null ? clockText(sunrise + 144) : null;
  const shool = SHOOL[weekday];
  out.push(section('dayTimings', L(tamil, 'Day timings', 'நாள் நேரங்கள்'), [cards([
    ...thy,
    {label: L(tamil, 'Ahas : Day length', 'அகஸ் :- பகல் மானம்'), value: nz(daily.ahasNazhigai),
      sub: L(tamil, 'Sunrise: ', 'சூரிய உதயம்: ') + (daily.ahasNazhigai?.sunrise || '—') + ' · ' + L(tamil, 'Sunset: ', 'சூரிய அஸ்தமனம்: ') + (daily.ahasNazhigai?.sunset || '—')},
    {label: L(tamil, 'Ahas : Night length', 'அகஸ் :- இரவு மானம்'), value: nz(daily.ratriNazhigai),
      sub: L(tamil, 'Sunset: ', 'சூரிய அஸ்தமனம்: ') + (p.sunset || '—') + ' · ' + L(tamil, 'Next sunrise: ', 'மறுநாள் சூரிய உதயம்: ') + (daily.nextSunrise || '—')},
    {label: L(tamil, 'Dinantham / Night reference', 'தினாந்தம் (இரவு)'), value: daily.dinantham?.available ? String(daily.dinantham.time || '—') : '—',
      sub: L(tamil, 'Midpoint of the third night yama', 'இரவு மூன்றாம் யாமத்தின் நடுப்புள்ளி')},
    {label: L(tamil, 'Nethiram', 'நேத்திரம்'), value: nj.available ? String(nj.nethiram) : '—',
      sub: L(tamil, 'Sun star: ', 'சூரிய நட்சத்திரம்: ') + starName(sunStar, tamil) + ' · ' + L(tamil, 'Day star at sunrise: ', 'உதய நட்சத்திரம்: ') + starName(dayStar, tamil)},
    {label: L(tamil, 'Jeevan', 'ஜீவன்'), value: nj.available ? String(nj.jeevan) : '—',
      sub: L(tamil, 'Calculated from the Sun and sunrise Nakshatras', 'சூரிய மற்றும் உதய நட்சத்திர அடிப்படையில்')},
    {label: L(tamil, 'Nakshatra day direction', 'நட்சத்திர நோக்கு நாள்'), value: dir.available ? dir.symbol + ' ' + (tamil ? dir.ta : dir.en) : '—', sub: starName(dayStar, tamil)},
    {label: L(tamil, 'Brahma Muhurtham', 'பிரம்ம முகூர்த்தம்'), value: brahma,
      sub: L(tamil, '14th of 15 equal parts of the preceding night', 'முந்தைய இரவின் 15 சம முகூர்த்தங்களில் 14-வது'), tone: 'good'},
    {label: L(tamil, 'Kari Naal', 'கரி நாள்'), value: !flags.available ? '—' : flags.kari ? L(tamil, 'Yes', 'உள்ளது') : L(tamil, 'No', 'இல்லை'),
      sub: flags.kari ? L(tamil, 'Monthly Tyajyam ends ', 'மாதத் தியாஜ்ய முடிவு ') + (kariEnd || '—') : '', tone: flags.kari ? 'bad' : ''},
    {label: L(tamil, 'Thaniya Naal', 'தனிய நாள்'), value: !flags.thaniyaAvailable ? '—' : flags.thaniya ? L(tamil, 'Yes', 'உள்ளது') : L(tamil, 'No', 'இல்லை'),
      sub: L(tamil, 'Sri Thanigai calculation', 'ஸ்ரீ தணிகை கணிதம்'), tone: flags.thaniya ? 'bad' : ''},
    {label: L(tamil, 'Abhijit Muhurtham', 'அபிஜித் முகூர்த்தம்'), value: abhijit,
      sub: L(tamil, 'The 8th of 15 equal daytime Muhurtas', 'பகல் நேரத்தின் 15 சம முகூர்த்தங்களில் 8-வது'), tone: 'good'},
    {label: L(tamil, 'Travel Shoolam', 'பயண சூலம்'), value: tamil ? shool[1] : shool[0], sub: L(tamil, 'Pariharam', 'பரிகாரம்') + ': ' + (tamil ? shool[3] : shool[2])}
  ])]));

  // Subha Muhurtham day + local timings + Lagna times + Rasi Mana
  const cls = classifySubhaMuhurtham({date});
  const verdict = cls.available ? (cls.isSubhaMuhurtham ? (cls.paksha === 'valarpirai'
    ? L(tamil, 'Valarpirai Subha Muhurtham day', 'வளர்பிறை சுபமுகூர்த்த நாள்') : L(tamil, 'Theipirai Subha Muhurtham day', 'தேய்பிறை சுபமுகூர்த்த நாள்'))
    : L(tamil, 'No', 'இல்லை')) : L(tamil, 'Annual Muhurtham list unavailable', 'இந்த ஆண்டிற்கான வெளியிடப்பட்ட பட்டியல் கிடைக்கவில்லை');
  const dayTimes = Array.isArray(data.muhurtha.value) ? data.muhurtha.value.find(x => x?.id === 'localSelectedDayTimes') : null;
  const gowri = (dayTimes?.localNallaNeram?.windows || []).map(w => (w.half === 'morning' ? L(tamil, 'Morning', 'காலை') : L(tamil, 'Afternoon', 'பிற்பகல்')) +
    ' · ' + (w.periodLabel?.[tamil ? 1 : 0] || w.period) + ': ' + localClock(w.startTs, input.utcOffsetMinutes, false) + '–' + localClock(w.endTs, input.utcOffsetMinutes, false));
  const pdfRow = getPushkaraMuhurtham(date, cls.available && cls.isSubhaMuhurtham);
  const intervals = Array.isArray(daily.lagnaIntervals?.intervals) ? daily.lagnaIntervals.intervals : [];
  const pdfLagna = Number.isInteger(pdfRow?.lagnaIndex) ? intervals.find(x => x.signIndex === pdfRow.lagnaIndex) : null;
  const localCards = [
    {label: L(tamil, 'Subha Muhurtham day', 'சுபமுகூர்த்த நாள்'), value: verdict,
      sub: cls.available && cls.isSubhaMuhurtham ? (cls.paksha === 'valarpirai' ? L(tamil, 'Valarpirai', 'வளர்பிறை') : L(tamil, 'Theipirai', 'தேய்பிறை')) : '',
      tone: cls.available ? (cls.isSubhaMuhurtham ? 'good' : 'bad') : ''},
    {label: L(tamil, 'Gowri Nalla Neram', 'கௌரி நல்ல நேரம்'), value: gowri.length ? gowri.join('\n')
      : (dayTimes ? L(tamil, 'No favourable Gowri interval remains after exclusions.', 'இந்த நாளில் தடைக்காலங்களை நீக்கிய பின் நல்ல நேரம் கிடைக்கவில்லை.') : '—'),
      sub: L(tamil, 'Selected date local timings', 'தேர்ந்தெடுத்த நாளின் உள்ளூர் நேரங்கள்'), tone: 'good'}];
  if (pdfLagna) localCards.push({label: L(tamil, 'Lagna time · ', 'லக்ன நேரம் · ') + nameOf(signs[pdfLagna.signIndex], tamil), value: pdfLagna.startTime + '–' + pdfLagna.endTime});
  const pushkara = dayTimes?.pushkara;
  if (pushkara) localCards.push({label: L(tamil, 'Thali-tying Pushkara Navamsa', 'தாலி முடிச்சிடும் புஷ்கர நவாம்ச நேரம்'),
    value: pushkara.available ? pushkara.localTime : (pushkara.printedTime || '—'),
    sub: pushkara.available ? '' : L(tamil, 'Salem printed time; local ascendant adjustment was not verified.', 'சேலம் அச்சு நேரம்; உள்ளூர் லக்ன மாற்றம் உறுதிப்படுத்தப்படவில்லை.')});
  const nowKey = nowLocal.date + 'T' + nowLocal.time;
  const lagnaRows = [], lagnaTones = [];
  for (const item of intervals) {
    const sd = String(item.startDate || date), ed = String(item.endDate || date);
    lagnaRows.push([nameOf(signs[Number(item.signIndex)], tamil), (sd === date ? '' : fmtDate(sd) + ' ') + (item.startTime || '—'), (ed === date ? '' : fmtDate(ed) + ' ') + (item.endTime || '—')]);
    lagnaTones.push(selectedIsToday && nowKey >= sd + 'T' + item.startTime && nowKey < ed + 'T' + item.endTime ? 'current' : '');
  }
  const bal = data.rasiMana.value;
  let balanceValue = L(tamil, 'Lagna balance is unavailable for this location/date.', 'இந்த ஊர் / தேதிக்கான லக்ன இருப்பைக் கணக்கிட முடியவில்லை.'), balanceSub = '';
  if (bal) {
    const deg = v => { const t = Math.max(0, Math.round(Number(v || 0) * 3600)); return Math.floor(t / 3600) + '°' + pad(Math.floor(t % 3600 / 60)) + '′' + pad(t % 60) + '″'; };
    const sunPos = bal.sunriseMonthBoundaryApplied
      ? L(tamil, 'Sun at sunrise: ' + deg(bal.sunriseSunDegreeInSign) + ' · Tamil-month start used: 0°', 'உதயத்தில் சூரியன்: ' + deg(bal.sunriseSunDegreeInSign) + ' · தமிழ் மாதத் தொடக்கக் கணக்கு: 0°')
      : L(tamil, 'Sun at sunrise: ' + deg(bal.sunriseSunDegreeInSign), 'உதயத்தில் சூரியன்: ' + deg(bal.sunriseSunDegreeInSign));
    const sign = nameOf(signs[Number(bal.sunSignIndex)], tamil);
    balanceValue = L(tamil, sign + ' Lagna balance: ' + (bal.balanceNazhigai ?? 0) + ' na ' + (bal.balanceVinazhigai ?? 0) + ' vi',
      sign + ' லக்ன இருப்பு: ' + (bal.balanceNazhigai ?? 0) + ' நா ' + (bal.balanceVinazhigai ?? 0) + ' வி');
    balanceSub = L(tamil, 'Solar ingress: ' + (bal.ingressTime || '—') + ' · ' + sunPos + ' · Remaining sign arc: ' + deg(bal.remainingSignDegrees) +
      ' · Full 30° Rasi Mana: ' + (bal.fullBalanceNazhigai ?? 0) + ' na ' + (bal.fullBalanceVinazhigai ?? 0) + ' vi · Sunrise: ' + (bal.sunrise || p.sunrise) + ' · Fixed until next sunrise',
      'சூரிய பெயர்ச்சி: ' + (bal.ingressTime || '—') + ' · ' + sunPos + ' · மீத ராசிப் பாகை: ' + deg(bal.remainingSignDegrees) +
      ' · முழு 30° ராசி மானம்: ' + (bal.fullBalanceNazhigai ?? 0) + ' நா ' + (bal.fullBalanceVinazhigai ?? 0) + ' வி · சூ.உதயம்: ' + (bal.sunrise || p.sunrise) + ' · அடுத்த சூ.உதயம் வரை மாறாது');
  }
  out.push(section('muhurtaLagna', L(tamil, 'Selected date local timings', 'தேர்ந்தெடுத்த நாளின் உள்ளூர் நேரங்கள்'), [
    cards(localCards),
    {type: 'subtitle', text: L(tamil, 'Lagna Times', 'லக்ன நேரங்கள்')},
    lagnaRows.length ? table([L(tamil, 'Lagna', 'லக்னம்'), L(tamil, 'Start', 'தொடக்கம்'), L(tamil, 'End', 'முடிவு')], lagnaRows, lagnaTones)
      : text(L(tamil, 'Lagna intervals are unavailable for this location/date.', 'இந்த இடம் / தேதிக்கான லக்ன நேரங்களைக் கணக்கிட முடியவில்லை.')),
    {type: 'subtitle', text: L(tamil, 'Rasi Mana Lagna Balance', 'ராசி மான லக்ன இருப்பு')},
    cards([{label: L(tamil, 'Rasi Mana Lagna Balance', 'ராசி மான லக்ன இருப்பு'), value: balanceValue, sub: balanceSub, tone: 'info'}])
  ]));

  // Today's Panchang activities (same rule tables as the website)
  const html = renderPanchangActivities({date, time: fmtTime12(time), p: pl, tamil});
  const acts = [];
  const re = /<article class="cal-panchang-activity-item"><div class="cal-panchang-activity-head"><strong>(.*?)<\/strong><span>(.*?)<\/span><\/div><p>(.*?)<\/p>(?:<small>(.*?)<\/small>)?<\/article>/g;
  for (let m; (m = re.exec(html));) acts.push({label: m[1], value: m[2], sub: [m[3], m[4]].filter(Boolean).join('\n')});
  out.push(section('activities', L(tamil, 'Today’s Panchang Activities', 'இன்றைய பஞ்சாங்க விஷயங்கள்'),
    [text(fmtDate(date) + ' · ' + fmtTime12(time), 'info'), cards(acts.map(a => ({...a, tone: 'good'})))]));

  // Muhurtham selection placeholder (rendered interactively by the app)
  out.push(section('muhurtham', L(tamil, 'Muhurtham selection', 'முகூர்த்தத் தேர்வு'), [{type: 'muhurtham'}]));

  // Chandrashtama
  const moon = daily.en.t.planets.find(x => x.name === 'Moon');
  const moonPos = moon ? getNakshatraPadaAtLongitude(moon.longitude) : null;
  const target = getChandrashtamaRasiIndex(janma.rasi);
  const chBlocks = [], ch = data.chandra.value;
  let present = false;
  if (ch?.available) {
    const birthStarPadas = getBirthStarPadasInRasi(janma.star, janma.rasi);
    const selectedPadas = janma.pada === 0 ? birthStarPadas : birthStarPadas.filter(x => x === janma.pada);
    const overlaps = item => String(item?.startDate || '') <= date && (String(item?.endDate || '') > date || (String(item?.endDate || '') === date && String(item?.endTime || '00:00:00') > '00:00:00'));
    const windows = Array.isArray(ch.windows) ? ch.windows : [];
    const selectedWindow = windows.find(item => selectedIsToday ? item?.active === true : overlaps(item));
    const upcoming = selectedWindow ? null : windows.filter(item => Number(item?.startTimestamp) >= Number(ch.requestedStartTimestamp))
      .sort((a, b) => Number(a.startTimestamp) - Number(b.startTimestamp))[0];
    present = Boolean(selectedWindow);
    const item = selectedWindow || upcoming;
    if (item) {
      const segments = Array.isArray(item.segments) ? item.segments : [];
      const proj = pada => { const pr = getChandrashtamaPadaProjection(janma.star, pada); const seg = pr && segments.find(v => Number(v.nakshatraIndex) === pr.targetNakshatraIndex && Number(v.pada) === pr.targetPada); return seg ? {pada, pr, seg} : null; };
      const all = birthStarPadas.map(proj).filter(Boolean), chosen = selectedPadas.map(proj).filter(Boolean);
      if (all.length) {
        if (upcoming) chBlocks.push({type: 'subtitle', text: L(tamil, 'Next Chandrashtama', 'அடுத்த சந்திராஷ்டமம்')});
        const firstSeg = all[0].seg, lastSeg = all[all.length - 1].seg;
        chBlocks.push(cards([
          {label: L(tamil, 'Rasi period', 'ராசி காலம்'), value: nameOf(signs[target], tamil), sub: fmtDate(item.startDate) + ' ' + item.startTime + ' – ' + fmtDate(item.endDate) + ' ' + item.endTime, tone: 'bad'},
          {label: L(tamil, 'Birth star', 'ஜன்ம நட்சத்திரம்'), value: nameOf(stars[janma.star], tamil), sub: fmtDate(firstSeg.startDate) + ' ' + firstSeg.startTime + ' – ' + fmtDate(lastSeg.endDate) + ' ' + lastSeg.endTime, tone: 'bad'},
          ...chosen.map(e => ({label: nameOf(stars[janma.star], tamil) + ' · ' + L(tamil, 'Pada ', 'பாதம் ') + e.pada + ' → ' + nameOf(stars[e.pr.targetNakshatraIndex], tamil) + ' · ' + L(tamil, 'Pada ', 'பாதம் ') + e.pr.targetPada,
            value: fmtDate(e.seg.startDate) + ' ' + e.seg.startTime + ' – ' + fmtDate(e.seg.endDate) + ' ' + e.seg.endTime}))]));
      }
    }
  } else {
    chBlocks.push(text(ch?.reason || data.chandra.error || L(tamil, 'Chandrashtama timing unavailable.', 'சந்திராஷ்டம நேரம் கிடைக்கவில்லை.')));
  }
  out.push(section('chandrashtama', L(tamil, 'Chandrashtama', 'சந்திராஷ்டமம்'), [
    text(present ? L(tamil, 'Chandrashtama: Yes', 'சந்திராஷ்டமம் : உண்டு') : L(tamil, 'Chandrashtama: No', 'சந்திராஷ்டமம் : இல்லை'), present ? 'bad' : 'good'),
    kv([row(L(tamil, 'Your Janma Rasi', 'ஜன்ம ராசி'), nameOf(signs[janma.rasi], tamil)),
      row(L(tamil, 'Chandrashtama Rasi', 'சந்திராஷ்டம ராசி'), nameOf(signs[target], tamil)),
      row(L(tamil, 'Moon Nakshatra / Pada', 'சந்திர நட்சத்திரம் / பாதம்'), moonPos ? nameOf(stars[moonPos.nakshatraIndex], tamil) + ' · ' + L(tamil, 'Pada ', 'பாதம் ') + moonPos.pada : '—')]),
    ...chBlocks]));

  // Tara Bala
  const tara = ((p.nakshatra.number - 1 - janma.star + 27) % 27) % 9;
  out.push(section('taraBala', L(tamil, 'Tara Bala', 'தாராபலம்'), [kv([
    row(L(tamil, 'Tara', 'தாரை'), TARA_NAMES[tara][tamil ? 1 : 0], null, '', [1,3,5,7,8].includes(tara) ? 'good' : 'bad'),
    row(L(tamil, 'Transit Moon Rasi', 'கோச்சார சந்திர ராசி'), moonPos ? nameOf(signs[moonPos.signIndex], tamil) : '—')]),
    text([1,3,5,7,8].includes(tara) ? L(tamil, 'Supportive star relationship for planned efforts.', 'திட்டமிட்ட முயற்சிகளுக்கு ஆதரவான நட்சத்திர உறவு.')
      : L(tamil, 'Give important work extra preparation and review.', 'முக்கிய பணிகளில் கூடுதல் தயாரிப்பும் சரிபார்ப்பும் தேவை.'))]));

  // Janma Pancha Pakshi
  const ppBlocks = [];
  if (data.pakshi.value) {
    const entry = data.pakshi.value, star1 = janma.star + 1;
    const bird = starBird(star1, entry.paksha);
    const at = bird >= 0 ? pakshiAt(entry.model, bird, entry.selectedTs) : null;
    if (at) {
      const rel = BIRD_RELATIONS[entry.paksha][bird];
      const bn = i => BIRDS[i]?.[tamil ? 'ta' : 'en'] || '—';
      const an = i => ACTIVITIES[i]?.[tamil ? 'ta' : 'en'] || '—';
      const ruling = entry.model.birds.find(r => pakshiAt(entry.model, r.bird, entry.selectedTs)?.period.activity === 2)?.bird;
      const relation = ruling === bird ? L(tamil, 'Same as Janma bird', 'ஜென்மப் பட்சியே') : rel.friend.includes(ruling) ? L(tamil, 'Friend', 'மித்துரு') : rel.enemy.includes(ruling) ? L(tamil, 'Enemy', 'சத்துரு') : '—';
      const status = ratingFor(ACTIVITY_STRENGTH[at.period.activity] * ACTIVITY_STRENGTH[at.sub.activity], 'self');
      const off = entry.offset;
      ppBlocks.push(kv([
        row(L(tamil, 'Janma Nakshatra', 'ஜென்ம நட்சத்திரம்'), nameOf(stars[janma.star], tamil)),
        row(L(tamil, 'Janma bird', 'ஜென்மப் பட்சி'), BIRD_ICONS[bird] + ' ' + bn(bird)),
        row(L(tamil, 'Paksha', 'பட்சம்'), entry.paksha === 'valar' ? L(tamil, 'Valarpirai', 'வளர்பிறை') : L(tamil, 'Theipirai', 'தேய்பிறை')),
        row(L(tamil, 'Padu Pakshi', 'படுபட்சி'), bn(entry.model.paduPakshi)),
        row(L(tamil, 'Friends', 'மித்துரு'), rel.friend.map(bn).join(' · ')),
        row(L(tamil, 'Enemies', 'சத்துரு'), rel.enemy.map(bn).join(' · ')),
        row(L(tamil, 'Selected date and time', 'தேர்ந்தெடுக்கப்பட்ட தேதி மற்றும் நேரம்'), fmtDate(date) + ' ; ' + fmtTime12(time).toLowerCase()),
        row(L(tamil, 'Janma bird main activity', 'ஜென்மப் பட்சியின் முக்கியத் தொழில்'), an(at.period.activity), null, localClock(at.period.startTs, off) + ' – ' + localClock(at.period.endTs, off)),
        row(L(tamil, 'Janma bird sookshma activity', 'ஜென்மப் பட்சியின் சூட்சுமத் தொழில்'), an(at.sub.activity), null, localClock(at.sub.startTs, off) + ' – ' + localClock(at.sub.endTs, off)),
        row(L(tamil, 'Relation with current ruling bird', 'நடப்பு பட்சியுடனான உறவு'), (ruling == null ? '—' : BIRD_ICONS[ruling] + ' ' + bn(ruling)) + ' · ' + relation)]));
      ppBlocks.push(text([ACTIVITIES[at.period.activity], ACTIVITIES[at.sub.activity]].map(a => tamil ? a?.meaningTa : a?.meaningEn).filter(Boolean).join('\n')));
      ppBlocks.push(text(L(tamil, 'Janma bird time status', 'ஜென்மப் பட்சியின் நேர நிலை') + ': ' + (tamil ? (RATING_TA[status] || '—') : (status || '—')),
        status === 'Very Good' || status === 'Good' ? 'good' : status === 'Average' ? 'info' : 'bad'));
    } else ppBlocks.push(text(L(tamil, 'The selected instant is outside the calculated Pakshi day.', 'தேர்ந்தெடுத்த நேரம் கணக்கிடப்பட்ட பட்சி நாளுக்கு வெளியே உள்ளது.')));
  } else ppBlocks.push(text(data.pakshi.error || '—'));
  out.push(section('panchaPakshi', L(tamil, 'Janma Pancha Pakshi', 'ஜென்ம பஞ்சபட்சி'), ppBlocks));

  // Daily Hora (before sunrise the previous night's Hora applies, as on the website)
  const selMin = clockMinutes(time), sunriseMin = clockMinutes(p.sunrise);
  const horaP = selMin !== null && sunriseMin !== null && selMin < sunriseMin && daily.en.previousNight?.hora?.length ? daily.en.previousNight : p;
  const lord = {Sunday:'Sun',Monday:'Moon',Tuesday:'Mars',Wednesday:'Mercury',Thursday:'Jupiter',Friday:'Venus',Saturday:'Saturn'}[horaP.vara];
  const horaSunset = clockMinutes(horaP.sunset) ?? 0;
  const nowMin = clockMinutes(nowLocal.time), beforeRiseNow = selectedIsToday && sunriseMin !== null && nowMin < sunriseMin;
  const timeline = beforeRiseNow ? nowMin + 1440 : nowMin;
  const horaRows = [], horaTones = [];
  (horaP.hora || []).forEach((h, i) => {
    let a = Number(h.start), b = Number(h.end);
    if (i >= 12 && a < horaSunset) a += 1440;
    if (b <= a) b += 1440;
    const current = selectedIsToday && timeline >= a && timeline < b;
    const green = ['Mercury','Jupiter','Venus'].includes(h.planetEn) || (h.planetEn === 'Moon' && horaP.tithi.number <= 15);
    horaRows.push([String(h.number), (current ? '● ' : '') + (tamil ? PLANET_TA[h.planetEn] : h.planetEn), h.range || '—']);
    horaTones.push(h.planetEn === lord ? (green ? 'good' : 'bad') : current ? 'current' : '');
  });
  const hHead = [L(tamil, 'No.', 'எண்'), L(tamil, 'Planet', 'கிரகம்'), L(tamil, 'Time', 'நேரம்')];
  out.push(section('hora', '🕐 ' + L(tamil, 'Daily Hora', 'தினசரி ஹோரா'), [
    {type: 'subtitle', text: L(tamil, 'Day Hora (1 - 12)', 'பகல் ஹோரா (1 - 12)')}, table(hHead, horaRows.slice(0, 12), horaTones.slice(0, 12)),
    {type: 'subtitle', text: L(tamil, 'Night Hora (13 - 24)', 'இரவு ஹோரா (13 - 24)')}, table(hHead, horaRows.slice(12), horaTones.slice(12))]));

  // Transit chart + positions
  const t = daily.en.t;
  const bodies = [...(t.planets || [])];
  if (t.maandi && Number.isFinite(Number(t.maandi.longitude))) bodies.push({...t.maandi, name: 'Maandi'});
  const bySign = Array.from({length: 12}, () => []);
  const lagnaSign = rasiFromAny(t.lagna?.rasi);
  bodies.map(x => ({...x, key: planetKey(x.name)})).sort((a, b) => (PLANET_RANK[a.key] ?? 99) - (PLANET_RANK[b.key] ?? 99)).forEach(x => {
    const si = rasiFromAny(x.rasi);
    if (si < 0) return;
    const node = x.key === 'Rahu' || x.key === 'Ketu';
    const mark = (x.combustion ? (tamil ? '(அ)' : '(C)') : '') + (x.retrograde || node ? (tamil ? '(வ)' : '(R)') : '');
    bySign[si].push((PLANET_SHORT[x.key]?.[tamil ? 1 : 0] || x.key) + mark + ' ' + Math.floor(((Number(x.longitude) % 30) + 30) % 30) + '°');
  });
  if (lagnaSign >= 0) bySign[lagnaSign].unshift(tamil ? 'ல' : 'As');
  const posRows = [];
  if (t.lagna) posRows.push([L(tamil, 'Ascendant', 'லக்னம்'), nameOf(signs[lagnaSign], tamil), dms(t.lagna.longitude), nameOf(stars[nakIndex(t.lagna.nakshatra)], tamil), String(t.lagna.pada ?? '—')]);
  bodies.forEach(x => {
    const key = planetKey(x.name), node = key === 'Rahu' || key === 'Ketu';
    const mark = (x.combustion ? (tamil ? '(அ)' : '(C)') : '') + (x.retrograde || node ? (tamil ? '(வ)' : '(R)') : '');
    posRows.push([(tamil ? PLANET_TA[key] : key) + mark, nameOf(signs[rasiFromAny(x.rasi)], tamil), dms(x.longitude), nameOf(stars[nakIndex(x.nakshatra?.name || x.nakshatra)], tamil), String(x.pada ?? '—')]);
  });
  out.push(section('transit', '🪐 ' + L(tamil, 'Transit Chart', 'கோச்சாரக் கட்டம்'), [
    {type: 'chart', lagna: lagnaSign, title: L(tamil, 'Transit', 'கோச்சாரம்'), signs: bySign},
    text(L(tamil, 'Transit date/time: ', 'கோச்சார தேதி/நேரம்: ') + (t.requested?.date || '') + ' ' + (t.requested?.time || ''), 'info'),
    {type: 'subtitle', text: '🪐 ' + L(tamil, 'Transit Planetary Positions', 'கோச்சார கிரக நிலைகள்')},
    table([L(tamil, 'Planets', 'கிரகங்கள்'), L(tamil, 'Rasi', 'ராசி'), L(tamil, 'Degree', 'பாகை'), L(tamil, 'Nakshatra', 'நட்சத்திரம்'), L(tamil, 'Pada', 'பாதம்')], posRows)]));

  // Saturn transit periods
  const sh = data.shani.value;
  if (sh?.available) {
    const period = sh.period || {};
    const at = point => point ? fmtDate(point.date) + ' ' + fmtTime12(point.time) : '—';
    out.push(section('saturn', L(tamil, 'Saturn Transit Periods', 'சனி கோச்சாரக் காலங்கள்'), [
      kv([row(L(tamil, 'Saturn in', 'சனி இருக்கும் ராசி'), (tamil ? sh.transitRasiTamil : sh.transitRasiEnglish) || '—', null, '',
        ''), row(L(tamil, 'Motion', 'கதி'), sh.retrograde ? L(tamil, 'Retrograde', 'வக்கிரம்') : L(tamil, 'Direct', 'நேர்கதி')),
        row(L(tamil, 'Transit start', 'நுழைவு'), at(period.start)), row(L(tamil, 'Transit end', 'வெளியேற்றம்'), at(period.end))]),
      table([L(tamil, 'Janma Rasi', 'ஜென்ம ராசி'), L(tamil, 'Period', 'காலம்')],
        (sh.affectedJanmaRasis || []).map(item => [nameOf(signs[item.janmaRasiIndex], tamil), tamil ? item.tamil : item.english]))]));
  } else {
    out.push(section('saturn', L(tamil, 'Saturn Transit Periods', 'சனி கோச்சாரக் காலங்கள்'),
      [text(L(tamil, 'Saturn transit calculation is unavailable.', 'சனி கோச்சாரக் கணக்கீடு தற்போது கிடைக்கவில்லை.'))]));
  }

  // Five-planet periods use the supplied, source-backed Tamil-year table only.
  // Render each period as a vertical card so dates remain readable on narrow native screens.
  const year = TAMIL_GRAHA_YEAR_DATA.find(item => date >= String(item[3] || '').slice(0, 10) && date < String(item[4] || '').slice(0, 10));
  const enNames = ['Mars','Mercury','Jupiter','Venus','Saturn'];
  const grahaBlocks = [];
  if (year) {
    const dt = raw => {
      const value = String(raw || '');
      return (value.length >= 10 ? value.slice(8, 10) + '-' + value.slice(5, 7) + '-' + value.slice(0, 4) : '—') +
        ' · ' + (value.slice(11, 16) || '—');
    };
    grahaBlocks.push(text(tamil ? year[0] + ' ' + year[1] + ' ஆண்டு' : year[0] + ' ' + year[2] + ' Year', 'info'));
    TAMIL_GRAHA_PLANETS.forEach((name, index) => {
      grahaBlocks.push({type: 'subtitle', text: tamil ? name : enNames[index]});
      TAMIL_GRAHA_TYPES.forEach((type, typeIndex) => {
        const events = year[5].filter(event => event[0] === index && event[1] === typeIndex);
        const label = tamil ? type : ['Retrograde','Combustion'][typeIndex];
        const items = events.length ? events.map(event => ({
          label,
          value: dt(event[2]) + ' – ' + dt(event[3]),
          sub: event[4] && event[5]
            ? L(tamil, 'முந்தைய தமிழ் ஆண்டிலிருந்து தொடர்ந்து அடுத்த ஆண்டிலும் நீடிக்கிறது', 'Continues from the previous Tamil year into the next')
            : event[4]
              ? L(tamil, 'முந்தைய தமிழ் ஆண்டிலிருந்து தொடர்கிறது', 'Continues from the previous Tamil year')
              : event[5]
                ? L(tamil, 'அடுத்த தமிழ் ஆண்டிலும் தொடர்கிறது', 'Continues into the next Tamil year')
                : ''
        })) : [{label, value: '—'}];
        grahaBlocks.push(cards(items));
      });
    });
  } else {
    const firstDate = String(TAMIL_GRAHA_YEAR_DATA[0]?.[3] || '').slice(0, 10);
    const lastDate = String(TAMIL_GRAHA_YEAR_DATA[TAMIL_GRAHA_YEAR_DATA.length - 1]?.[4] || '').slice(0, 10);
    grahaBlocks.push(text(
      L(tamil,
        'ஐந்து கிரகங்களின் வக்ரம் / அஸ்தமனத்திற்கான வழங்கப்பட்ட மூலத் தரவு ' + firstDate + ' முதல் ' + lastDate + ' வரை மட்டுமே உள்ளது. இந்த வரம்பிற்கு வெளியே தேதிகள் ஊகித்து காட்டப்படவில்லை.',
        'The supplied five-planet retrograde/combustion source data covers ' + firstDate + ' through ' + lastDate + ' only. Periods outside this range are not inferred.'),
      'info'));
  }
  out.push(section('grahaPeriods', L(tamil, 'Five Planet Retrograde and Combustion Periods', 'ஐந்து கிரகங்களின் வக்ரம் மற்றும் அஸ்தமன காலங்கள்'), grahaBlocks));

  // Rasi Palan placeholder (rendered interactively by the app)
  out.push(section('rasiPalan', L(tamil, 'Rasi Palan & Planetary Transits', 'ராசி பலன் & கிரகப் பெயர்ச்சிகள்'), [
    text(L(tamil, 'Daily, weekly, monthly, Tamil New Year, English New Year and dedicated ingress predictions.',
      'தினசரி, வாராந்திர, மாதாந்திர, தமிழ் வருடப் பிறப்பு, ஆங்கில வருடப் பிறப்பு மற்றும் கிரகப் பெயர்ச்சி பலன்கள்.')), {type: 'rasiPalan'}]));
  return out;
}

// ------------------------------------------------------------------ Muhurtham selection
const REASONS = {
  profile: ['Enter the required participant or event details.', 'இந்த நிகழ்ச்சிக்குத் தேவையான நபர் / நிகழ்ச்சி விவரங்களை நிரப்பவும்.'],
  yajamanaTara: ['Tara Bala is not favourable for the Yajamana.', 'யஜமானருக்கான தாராபலம் அனுகூலமாக இல்லை.'],
  janmaStar: ['The participant’s Janma Nakshatra is excluded for this event.', 'ஜன்ம நட்சத்திரம் இந்நிகழ்ச்சிக்கு விலக்கப்பட்டுள்ளது.'],
  akashaPatalaYogini: ['This time is excluded because Agni-vasa is Akasha or Patala.', 'ஆகாச / பாதாள நிலை காரணமாக இந்த நேரம் விலக்கப்படுகிறது.'],
  soolam: ['Weekday Shoola blocks the selected travel direction.', 'தேர்ந்தெடுத்த பயணத் திசைக்கு வார சூலம் பொருந்துகிறது.'],
  yogini: ['The Yogini is ahead or to the left of the travel direction.', 'யோகினி முன் அல்லது இடப்புறத் திசையில் இருப்பதால் பயணம் விலக்கப்படுகிறது.'],
  yoginiUnresolved: ['The diagonal Yogini direction is not classified for this tithi.', 'இந்தத் திதிக்கான மூலைத் திசை யோகினி விதி வகைப்படுத்தப்படவில்லை.'],
  weekday: ['This weekday is excluded for this event.', 'இந்த வாரநாள் இந்நிகழ்ச்சிக்கு விலக்கப்பட்டுள்ளது.'],
  janmaVara: ['Starting work on the owner’s birth weekday is excluded.', 'ஜன்ம வாரத்தில் தொழில் தொடங்குவது விலக்கப்பட்டுள்ளது.'],
  weekdayGive: ['Giving cattle is excluded on Wednesday and Friday.', 'மாடு கொடுத்தலுக்கு புதன் மற்றும் வெள்ளி விலக்கப்பட்டுள்ளன.'],
  pregnancyMonth: ['Pumsavanam must be performed in the third month of pregnancy.', 'பும்சவனம் மூன்றாம் கர்ப்ப மாதத்தில் மட்டுமே செய்யப்பட வேண்டும்.'],
  vedaGraha: ['The planet for the selected Veda is combust or debilitated.', 'தேர்ந்தெடுத்த வேதப் பிரிவுக்குரிய கிரகம் அஸ்தமனம் அல்லது நீசத்தில் உள்ளது.'],
  wearerGender: ['This jewellery rule is specific to women.', 'இந்த ஆபரண விதி பெண்களுக்கானது.'],
  ritualWitness: ['A Sumangali or maiden is not confirmed as present.', 'சுமங்கலி அல்லது கன்னி முன்னிலையில் ஏற்பாடு செய்யப்படவில்லை.'],
  houseOwnerMruta: ['The house owner’s 22nd Mrityu Nakshatra is active.', 'வீட்டு உரிமையாளரின் 22வது ம்ருத நட்சத்திரம் இந்நேரத்தில் உள்ளது.'],
  venusRetrograde: ['Griha Pravesam is excluded while Venus is retrograde.', 'சுக்கிரன் வக்ர நிலையில் இருப்பதால் கிரகப்பிரவேச நேரம் விலக்கப்படுகிறது.'],
  planetStateUnavailable: ['Venus motion could not be verified; this time is not classified.', 'சுக்கிரனின் நேரநிலை உறுதியாகக் கணக்கிடப்படவில்லை; இந்த நேரம் வகைப்படுத்தப்படவில்லை.'],
  astaDataUnavailable: ['Jupiter / Venus combustion source data is unavailable for this date; this event cannot be classified.', 'இந்தத் தேதிக்கான குரு / சுக்கிர அஸ்தமன ஆதாரத் தரவு கிடைக்கவில்லை; இந்த நிகழ்ச்சிக்கு நேரம் வகைப்படுத்தப்படவில்லை.'],
  lunarMonth: ['The Amanta lunar month is not permitted for this event.', 'இந்த நிகழ்ச்சிக்கு ஏற்ற அமாந்த சந்திர மாதம் இல்லை.'],
  adhikaLunarMonth: ['An Adhika lunar month is not classified for this event.', 'அதிக சந்திர மாதம் என்பதால் நேரம் வகைப்படுத்தப்படவில்லை.'],
  month: ['The solar-month rule for this event is not satisfied.', 'இந்த நிகழ்ச்சிக்கான சூரிய மாத விதி பொருந்தவில்லை.']
};

/** Catalogue for the app's category / sub-category / profile pickers. */
export function muhurthamCatalog() {
  const choice = (tamil) => ({
    categories: MUHURTHAM_EVENT_CATEGORIES.map(c => ({id: c.id, label: tamil ? c.ta : c.en})),
    events: MUHURTHAM_EVENTS.filter(e => COMPUTED_EVENT_IDS.has(e.id)).map(e => ({id: e.id, category: e.category, label: tamil ? e.ta : e.en,
      profile: e.id === 'vivaham' ? 'wedding' : EVENT_PROFILE_IDS.has(e.id) ? 'event' : ''})),
    profiles: Object.fromEntries(Object.entries(EVENT_PROFILE_SPECS).map(([id, spec]) => [id, {
      title: tamil ? spec.titleTa : spec.titleEn, note: tamil ? spec.noteTa : spec.noteEn,
      fields: spec.fields.map(f => ({id: f.id, type: f.type, label: tamil ? f.ta : f.en,
        options: f.type === 'star' ? stars.map((s, i) => ({value: String(i), label: s[tamil ? 1 : 0]}))
          : f.type === 'month' ? Array.from({length: 9}, (_, i) => ({value: String(i + 1), label: tamil ? (i + 1) + 'ம் மாதம்' : 'Month ' + (i + 1)}))
          : f.type === 'weekday' ? WEEKDAY_EN.map((d, i) => ({value: String(i), label: tamil ? WEEKDAY_TA[i] : d}))
          : f.type === 'choice' ? f.options.map(o => ({value: o.value, label: tamil ? o.ta : o.en})) : []}))}])),
    signs: signs.map(s => s[tamil ? 1 : 0]), stars: stars.map(s => s[tamil ? 1 : 0])
  });
  return {ta: choice(true), en: choice(false)};
}

/** Builds the wedding / event profile exactly as the website controls do. */
export function muhurthamProfile(eventId, values) {
  const v = values || {};
  if (eventId === 'vivaham') {
    const f = ['brideRasi','brideLagna','brideStar','groomRasi','groomLagna','groomStar'].map(k => Number(v[k]));
    if (f.some((n, i) => !Number.isInteger(n) || n < 0 || n > [11,11,26,11,11,26][i])) return null;
    const s1 = [f[2] + 1, f[5] + 1];
    return {scope: 'vivaham', rasis: [f[0], f[3]], lagnas: [f[1], f[4]], stars: s1,
      eldestStars: [v.brideEldest ? s1[0] : null, v.groomEldest ? s1[1] : null].filter(Number.isInteger), eldest: Boolean(v.brideEldest || v.groomEldest)};
  }
  const spec = EVENT_PROFILE_SPECS[eventId];
  if (!spec) return null;
  for (const field of spec.fields) if (field.type !== 'checkbox' && (v[field.id] === undefined || v[field.id] === '')) return null;
  switch (eventId) {
    case 'kumbabhishekam': return {scope: eventId, yajamanaStar: Number(v.yajamanaStar) + 1, deityGender: v.deityGender};
    case 'nishekam': return {scope: eventId, stars: [Number(v.personStar) + 1]};
    case 'pumsavanam': return {scope: eventId, pregnancyMonth: Number(v.pregnancyMonth)};
    case 'upanayanam': return {scope: eventId, veda: v.veda};
    case 'vidhai': return {scope: eventId, stars: [Number(v.farmerStar) + 1]};
    case 'maadu': return {scope: eventId, transactionType: v.transactionType};
    case 'aabaranam': return {scope: eventId, wearerGender: v.wearerGender};
    case 'kathirarukka': return {scope: eventId, ritualWitnessPresent: Boolean(v.ritualWitnessPresent)};
    case 'prayanam': return {scope: eventId, travelDirection: v.travelDirection};
    case 'thozhil': return {scope: eventId, weekdays: [Number(v.birthWeekday)]};
    case 'grihaPravesam': return {scope: eventId, homeOwnerStar: Number(v.homeOwnerStar) + 1};
    default: return null;
  }
}

export async function buildMuhurtham(call, base) {
  const date = String(base.date || ''), time = String(base.time || '12:00:00');
  const input = dayInput(base, date, time);
  const eventId = String(base.eventId || '');
  const profile = eventId ? muhurthamProfile(eventId, base.profileValues) : null;
  const results = await call('muhurta-day', {...input, profile});
  const eligible = eligibleMuhurthamEvents(results, profile);
  const off = input.utcOffsetMinutes;
  const fl = ts => localParts(ts, off);
  const present = tamil => {
    const category = String(base.category || 'subha');
    const categoryEvents = MUHURTHAM_EVENTS.filter(e => e.category === category && COMPUTED_EVENT_IDS.has(e.id));
    const selected = eligible.find(e => e.id === eventId);
    const visible = selected ? [selected] : [];
    const blocks = [text(L(tamil, 'Selected date and time', 'தேர்ந்தெடுக்கப்பட்ட தேதி மற்றும் நேரம்') + ': ' + fmtDate(date) + ' ; ' + fmtTime12(time).toLowerCase(), 'info')];
    blocks.push(text(category === 'caution'
      ? (eventId ? L(tamil, 'Caution rule', 'கவன விதி') : (tamil ? categoryEvents.length + ' கவன விதிகள்' : categoryEvents.length + ' caution rules'))
      : (tamil ? visible.length + ' தகுதியான நிகழ்ச்சிகள்' : visible.length + ' eligible events')));
    if (!selected) {
      blocks.push(text(category === 'caution' ? L(tamil, 'Select one of the restriction and caution rules.', 'தடை / கவன விதிகளில் ஒன்றைத் தேர்ந்தெடுக்கவும்.')
        : eventId === 'vivaham' && !profile ? L(tamil, 'Enter bride and groom details for marriage.', 'திருமணத்திற்கு மணமகள் / மணமகன் விவரங்களைத் தேர்ந்தெடுக்கவும்.')
        : L(tamil, 'No eligible events for this date.', 'இந்தத் தேதிக்கு பொருந்தும் நிகழ்ச்சிகள் இல்லை.')));
      return blocks;
    }
    const title = tamil ? selected.ta : selected.en;
    blocks.push({type: 'subtitle', text: title + ' · ' + (tamil ? CATEGORY_BY_ID.get(selected.category)?.ta : CATEGORY_BY_ID.get(selected.category)?.en)});
    if (selected.needsProfile) blocks.push(text(L(tamil, 'Enter the event-specific details above before calculating eligible times.', 'இந்த நிகழ்ச்சிக்கான தனிப்பட்ட உள்ளீடுகளை மேலே நிரப்பிய பிறகே நேரம் கணக்கிடப்படும்.')));
    else if (selected.notClassified) {
      const codes = [...new Set((selected.reasons || []).map(item => item?.code).filter(Boolean))];
      blocks.push(text(codes.length
        ? codes.map(code => (REASONS[code] || ['A required rule could not be interpreted reliably.', 'ஒரு முக்கிய விதியை உறுதிப்படுத்த முடியாததால் இந்த நிகழ்ச்சி வகைப்படுத்தப்படவில்லை.'])[tamil ? 1 : 0]).join(' ')
        : L(tamil, 'ஒரு முக்கிய விதியின் பொருள் / கணித முறை உறுதிப்படுத்தப்படாததால் இந்த நிகழ்ச்சிக்கு சுப நேரம் வகைப்படுத்தப்படவில்லை.', 'A required rule could not be interpreted reliably, so no auspicious time is classified for this event.')));
    }
    else if (selected.noWindows) {
      const codes = [...new Set((selected.reasons || []).map(x => x?.code).filter(Boolean))];
      blocks.push(text(codes.length ? codes.map(c => (REASONS[c] || ['This time does not satisfy the event rule.', 'குறிப்பிட்ட விதி காரணமாக நேரம் தகுதியற்றது.'])[tamil ? 1 : 0]).join(' ')
        : L(tamil, 'No time on this date satisfies the event rules.', 'இந்தத் தேதியில் விதிகளுக்கு ஏற்ற நேரம் இல்லை.'), 'bad'));
    } else if (selected.id === 'dhanishtaPanchami' && selected.details?.nakshatraNumber) {
      const it = selected.details, s = fl(it.selectedTs), e = fl(it.nakshatraEndTs), pe = it.applies ? fl(it.periodEndTs) : null;
      blocks.push(cards([{label: L(tamil, 'Selected death date and time', 'தேர்ந்தெடுத்த மரண நேரம்'), value: fmtDate(s.date) + ' · ' + s.time.slice(0, 5),
        sub: L(tamil, 'Nakshatra', 'நட்சத்திரம்') + ': ' + starName(it.nakshatraNumber, tamil) + ' · ' + L(tamil, 'Nakshatra ends', 'நட்சத்திரம் முடியும் நேரம்') + ': ' + fmtDate(e.date) + ' · ' + e.time.slice(0, 5)},
        it.applies ? {label: L(tamil, 'Dosha period', 'தோஷக் காலம்') + ': ' + it.durationMonths + L(tamil, ' months', ' மாதங்கள்'),
          value: L(tamil, 'Period ends', 'தோஷக் காலம் முடியும் நாள்') + ': ' + fmtDate(pe.date) + ' · ' + pe.time.slice(0, 5), tone: 'bad'}
          : {label: '', value: L(tamil, 'No Dhanishta Panchami Dosha', 'தனிஷ்டா பஞ்சமி தோஷம் இல்லை'), tone: 'good'}]));
    } else if (selected.category === 'caution') {
      blocks.push(text(tamil ? (selected.noteTa || 'இந்த விதிக்கான விவரம் மூல நூலில் குறிப்பிடப்பட்டுள்ளது.') : (selected.noteEn || 'See the source rule for this restriction.')));
    } else if (selected.id === 'tithiTarpanam' && selected.details) {
      const it = selected.details, death = fl(it.selectedTs);
      const items = [{label: L(tamil, 'Date and time of death', 'இறந்த தேதி மற்றும் நேரம்'), value: fmtDate(death.date) + ' · ' + death.time.slice(0, 5),
        sub: L(tamil, 'Tithi at death', 'இறந்த நேரத் திதி') + ': ' + (it.deathTithiName || it.deathTithiNumber) + ' · ' +
          (it.paksha === 'shukla' ? L(tamil, 'Shukla Paksha', 'சுக்ல பட்சம்') : L(tamil, 'Krishna Paksha', 'கிருஷ்ண பட்சம்')) + ' · ' +
          L(tamil, 'Amanta month', 'அமாந்த மாதம்') + ': ' + (it.lunarMonthTa || it.lunarMonthNumber || '—')}];
      (Array.isArray(it.observances) ? it.observances.slice(0, 2) : []).forEach(o => {
        const role = o.role === 'last-completed' ? L(tamil, 'Last completed annual tithi', 'கடைசியாக முடிந்த வருடாந்திரத் திதி')
          : o.role === 'first-annual' ? L(tamil, 'First annual tithi', 'முதல் வருடாந்திரத் திதி') : L(tamil, 'Next annual tithi', 'அடுத்த வருடாந்திரத் திதி');
        const c = o.chosen;
        if (!c || o.status !== 'calculated') { items.push({label: role + ' · ' + Number(o.year || 0), value: L(tamil, 'The annual tithi date could not be classified from the available rules.', 'இந்த ஆண்டிற்கான திதி தர்ப்பண நாளை ஆதாரங்களுடன் வகைப்படுத்த முடியவில்லை.')}); return; }
        const span = (a, b) => fl(a).time.slice(0, 5) + '–' + fl(b).time.slice(0, 5);
        items.push({label: role + ' · ' + Number(o.year || 0), value: fmtDate(c.date), tone: 'good',
          sub: L(tamil, 'Kutapa', 'குடபம்') + ': ' + span(c.kutapaStartTs, c.kutapaEndTs) + ' · ' + L(tamil, 'Aparahna', 'அபராஹ்ணம்') + ': ' + span(c.aparahnaStartTs, c.aparahnaEndTs) +
            '\n' + L(tamil, 'Tithi during Aparahna', 'அபராஹ்ணத்தில் திதி நேரம்') + ': ' + span(c.tithiStartTs, c.tithiEndTs) + ' · ' + L(tamil, 'Overlap', 'நீடிப்பு') + ': ' + (c.tithiOverlapMs / 3600000).toFixed(2) + L(tamil, ' h', ' மணி') +
            '\n' + (o.selectionRule === 'kutapa-to-aparahna-end' ? L(tamil, 'Tithi spans Kutapa through Aparahna end.', 'குடப காலம் முதல் அபராஹ்ணம் முடிவு வரை திதி நிலைத்திருந்ததால் தேர்வு.') : L(tamil, 'Selected by tithi pervasion during Aparahna.', 'அபராஹ்ணத்தில் திதி நிலை அடிப்படையில் தேர்வு.'))});
      });
      blocks.push(cards(items));
    } else {
      blocks.push(cards((selected.windows || []).map(w => {
        const s = fl(w.startTs), e = fl(w.endTs);
        const pushkara = Array.isArray(w.tags) && w.tags.some(tag => tag.code === 'pushkaraNavamsa');
        return {label: (s.date === e.date ? fmtDate(s.date) : fmtDate(s.date) + ' – ' + fmtDate(e.date)) + ' · ' + s.time.slice(0, 5) + '–' + e.time.slice(0, 5),
          value: L(tamil, 'Tithi ', 'திதி ') + w.tithi + ' · ' + starName(w.nak, tamil) + ' · ' + L(tamil, 'Lagna ', 'லக்னம் ') + nameOf(signs[Number(w.lagna)], tamil),
          sub: pushkara ? L(tamil, 'Pushkara Navamsa', 'புஷ்கர நவாம்சம்') : '', tone: 'good'};
      })));
    }
    return blocks;
  };
  return {ok: true, profileComplete: Boolean(profile), ta: present(true), en: present(false)};
}

// ------------------------------------------------------------------ Rasi Palan
const TRANSIT_BODIES = [['Sun', SWE.SUN], ['Moon', SWE.MOON], ['Mars', SWE.MARS], ['Mercury', SWE.MERCURY],
  ['Jupiter', SWE.JUPITER], ['Venus', SWE.VENUS], ['Saturn', SWE.SATURN], ['Rahu', SWE.MEAN_NODE]];
const serialDate = ms => new Date(ms).toISOString().slice(0, 10);
const serialTime = ms => { const d = new Date(ms); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); };
const dateSerial = s => Date.parse(String(s).slice(0, 10) + 'T12:00:00Z');
const chartCache = new Map();

async function chartAt(cfg, date, time) {
  const tm = String(time || '').match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
  const offset = zoneOffset(cfg, date);
  const key = [date, time, cfg.lat, cfg.lon, offset].join('|');
  if (chartCache.has(key)) return chartCache.get(key);
  const utc = Number(tm[1]) * 3600 + Number(tm[2]) * 60 + Number(tm[3] || 0) - offset * 60;
  const shift = Math.floor(utc / 86400), norm = ((utc % 86400) + 86400) % 86400;
  const d = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))));
  d.setUTCDate(d.getUTCDate() + shift);
  const swe = await getSwe();
  swe.setSiderealLahiri();
  const jd = swe.utcToJd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), Math.floor(norm / 3600), Math.floor(norm % 3600 / 60), norm % 60);
  const flags = swe.siderealSpeedFlags();
  const found = {};
  for (const [name, body] of TRANSIT_BODIES) {
    const r = swe.calc(jd.et, body, flags);
    found[name] = ((Number(r?.longitude) % 360) + 360) % 360;
  }
  found.Ketu = (found.Rahu + 180) % 360;
  const value = {moonSign: palanSignIndex(found.Moon), sun: found.Sun,
    planets: RASI_PALAN_PLANETS.map(p => ({key: p.key, longitude: found[p.key], sign: palanSignIndex(found[p.key])}))};
  chartCache.set(key, value);
  while (chartCache.size > 600) chartCache.delete(chartCache.keys().next().value);
  return value;
}
async function sunriseOf(cfg, date) {
  await getSwe();
  const rise = solarNoaa(date, cfg.lat, cfg.lon, zoneOffset(cfg, date), true);
  return rise && /^\d{1,2}:\d{2}/.test(String(rise)) ? {time: String(rise), fallback: false} : {time: '12:00', fallback: true};
}
async function chartAtSunrise(cfg, date) {
  const rise = await sunriseOf(cfg, date);
  return {chart: await chartAt(cfg, date, rise.time), sunrise: rise.time, fallback: rise.fallback};
}
async function sunSignAtSunrise(cfg, date) { return palanSignIndex((await chartAtSunrise(cfg, date)).chart.sun); }
async function tamilMonthRange(cfg, anchor) {
  const sign = await sunSignAtSunrise(cfg, anchor);
  let start = anchor, end = anchor;
  for (let day = 1; day <= 35; day++) { const c = addDays(anchor, -day); if (await sunSignAtSunrise(cfg, c) !== sign) { start = addDays(c, 1); break; } }
  for (let day = 1; day <= 35; day++) { const c = addDays(anchor, day); if (await sunSignAtSunrise(cfg, c) !== sign) { end = addDays(c, -1); break; } }
  return {sign, start, end};
}
async function ingressSign(cfg, body, date, time) {
  const c = await chartAt(cfg, date, time);
  return c.planets.find(p => p.key === body)?.sign;
}
async function ingressEvent(cfg, body, olderMs, newerMs, olderSign) {
  let lo = olderMs, hi = newerMs;
  for (let i = 0; i < 18 && hi - lo > 60000; i++) {
    const mid = Math.floor((lo + hi) / 2);
    if (await ingressSign(cfg, body, serialDate(mid), serialTime(mid)) === olderSign) lo = mid; else hi = mid;
  }
  const positions = await chartAt(cfg, serialDate(hi), serialTime(hi));
  const planet = positions.planets.find(p => p.key === body);
  return planet ? {body, date: serialDate(hi), time: serialTime(hi), previousSign: olderSign, newSign: planet.sign, positions} : null;
}
async function ingressPeriods(cfg, body, asOf) {
  const horizon = {Jupiter: 1100, Saturn: 2400, Rahu: 1500}[body] * DAY_MS, step = 10 * DAY_MS, base = dateSerial(asOf);
  const initial = await ingressSign(cfg, body, asOf, '12:00');
  const past = [], future = [];
  let newerMs = base, newerSign = initial;
  for (let olderMs = base - step; olderMs >= base - horizon; olderMs -= step) {
    const olderSign = await ingressSign(cfg, body, serialDate(olderMs), '12:00');
    if (olderSign !== newerSign) { const e = await ingressEvent(cfg, body, olderMs, newerMs, olderSign); if (e) past.push(e); if (past.length >= 2) break; }
    newerMs = olderMs; newerSign = olderSign;
  }
  let olderMs = base, olderSign = initial;
  for (let nMs = base + step; nMs <= base + horizon; nMs += step) {
    const nSign = await ingressSign(cfg, body, serialDate(nMs), '12:00');
    if (nSign !== olderSign) { const e = await ingressEvent(cfg, body, olderMs, nMs, olderSign); if (e) future.push(e); if (future.length >= 2) break; }
    olderMs = nMs; olderSign = nSign;
  }
  return {current: past[0] || null, previous: past[1] || null, next: future[0] || null, following: future[1] || null};
}

export async function buildRasiPalan(base) {
  const cfg = {lat: Number(base.lat), lon: Number(base.lon), timezone: base.timezone || '', utcOffsetMinutes: base.utcOffsetMinutes};
  const today = String(base.today || base.date);
  const rasi = Math.max(0, Math.min(11, Number(base.rasiIndex) || 0));
  const kind = String(base.period || 'daily');
  const offset = Math.max(-1, Math.min(1, Number(base.offset) || 0));
  let result;
  if (kind === 'ingress') {
    const groups = {};
    for (const body of ['Jupiter', 'Saturn', 'Rahu']) {
      const periods = await ingressPeriods(cfg, body, today);
      const key = offset < 0 ? 'previous' : offset > 0 ? 'next' : 'current';
      const end = offset < 0 ? periods.current : offset > 0 ? periods.following : periods.next;
      groups[body] = periods[key] ? {...periods[key], endDate: end?.date || null, endTime: end?.time || null} : null;
    }
    result = {kind, groups};
  } else {
    let ref, calc, monthKind = '', tamilMonthSign = null;
    if (kind === 'weekly') {
      const sunday = addDays(today, -weekdayOf(today));
      const start = addDays(sunday, offset * 7);
      ref = {date: start, start, end: addDays(start, 6)};
    } else if (kind === 'monthlyTamil') {
      let cur = await tamilMonthRange(cfg, today);
      if (offset < 0) cur = await tamilMonthRange(cfg, addDays(cur.start, -1));
      if (offset > 0) cur = await tamilMonthRange(cfg, addDays(cur.end, 1));
      ref = {date: cur.start, start: cur.start, end: cur.end}; monthKind = 'tamil'; tamilMonthSign = cur.sign;
    } else if (kind === 'monthlyEnglish') {
      const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - 1 + offset;
      const first = new Date(Date.UTC(y, m, 1, 12)).toISOString().slice(0, 10);
      const last = new Date(Date.UTC(y, m + 1, 0, 12)).toISOString().slice(0, 10);
      ref = {date: first, start: first, end: last}; monthKind = 'english';
    } else if (kind === 'tamilNewYear') {
      const year = Number(today.slice(0, 4)) + offset;
      let found = null;
      for (let day = 8; day <= 20 && !found; day++) {
        const d = year + '-04-' + pad(day);
        if (palanSignIndex((await chartAtSunrise(cfg, d)).chart.sun) === 0 && palanSignIndex((await chartAtSunrise(cfg, addDays(d, -1))).chart.sun) !== 0) found = d;
      }
      ref = {date: found || year + '-04-14'};
    } else if (kind === 'englishNewYear') {
      ref = {date: (Number(today.slice(0, 4)) + offset) + '-01-01'};
    } else {
      const d = /^\d{4}-\d{2}-\d{2}$/.test(String(base.date || '')) ? String(base.date) : today;
      ref = {date: d, start: d, end: d};
    }
    calc = await chartAtSunrise(cfg, ref.date);
    result = {kind, ref, calc, monthKind, tamilMonthSign};
  }
  const tamilMonths = [['Chithirai','சித்திரை'],['Vaikasi','வைகாசி'],['Aani','ஆனி'],['Aadi','ஆடி'],['Avani','ஆவணி'],['Purattasi','புரட்டாசி'],['Aippasi','ஐப்பசி'],['Karthigai','கார்த்திகை'],['Margazhi','மார்கழி'],['Thai','தை'],['Maasi','மாசி'],['Panguni','பங்குனி']];
  const planetName = (k, tamil) => tamil ? (PLANET_TA[k] || k) : k;
  const planetCard = (p, tamil) => ({label: planetName(p.key, tamil), value: transitReading(p.key, houseFromRasi(p.sign, rasi), tamil),
    sub: L(tamil, 'House ', 'பாவம் ') + houseFromRasi(p.sign, rasi) + ' · ' + nameOf(signs[p.sign], tamil) + ' · ' + L(tamil, 'Swiss Ephemeris · programmed rules', 'Swiss Ephemeris · நிரலாக்கப்பட்ட விதிகள்'),
    tone: 'info'});
  const present = tamil => {
    const blocks = [];
    if (result.kind === 'ingress') {
      blocks.push({type: 'subtitle', text: L(tamil, 'Jupiter, Saturn and Rahu–Ketu Transit Predictions', 'குரு, சனி, ராகு–கேது பெயர்ச்சி பலன்கள்')});
      blocks.push(text(L(tamil, 'Actual sign-to-sign transit periods are shown for each planet group. Reference date: ', 'ஒவ்வொரு கிரகத்திற்கும் உண்மையான ராசி மாறும் பெயர்ச்சி காலம் காட்டப்படுகிறது. கணக்கீட்டு நாள்: ') + fmtDate(today)));
      for (const [body, label] of [['Jupiter', ['Jupiter', 'குரு']], ['Saturn', ['Saturn', 'சனி']], ['Rahu', ['Rahu–Ketu', 'ராகு–கேது']]]) {
        const e = result.groups[body];
        blocks.push({type: 'subtitle', text: label[tamil ? 1 : 0] + ' · ' + nameOf(signs[rasi], tamil)});
        if (!e) { blocks.push(text(L(tamil, 'No matching ingress was found in the supported calculation range.', 'கணக்கீட்டு வரம்பில் பொருந்தும் பெயர்ச்சி எதுவும் கிடைக்கவில்லை.'))); continue; }
        const signsText = s => body === 'Rahu' ? L(tamil, 'Rahu ', 'ராகு ') + nameOf(signs[s], tamil) + ' / ' + L(tamil, 'Ketu ', 'கேது ') + nameOf(signs[(s + 6) % 12], tamil) : nameOf(signs[s], tamil);
        blocks.push(text(L(tamil, 'Transit period: ', 'பெயர்ச்சி காலம்: ') + fmtDate(e.date) + ' ' + e.time + ' – ' +
          (e.endDate ? fmtDate(e.endDate) + ' ' + (e.endTime || '') : L(tamil, 'end date unavailable', 'முடிவு தேதி கிடைக்கவில்லை')) +
          ' · ' + L(tamil, 'From ', 'முந்தைய ராசி ') + signsText(e.previousSign) + ' ' + L(tamil, 'to ', '→ புதிய ராசி ') + signsText(e.newSign), 'info'));
        blocks.push(cards((body === 'Rahu' ? ['Rahu', 'Ketu'] : [body]).map(k => e.positions.planets.find(p => p.key === k)).filter(Boolean).map(p => planetCard(p, tamil))));
      }
      return blocks;
    }
    const {ref, calc} = result;
    const title = result.kind === 'tamilNewYear' ? L(tamil, 'Tamil New Year Rasi Palan', 'தமிழ் வருடப் பிறப்பு ராசி பலன்கள்')
      : result.kind === 'englishNewYear' ? L(tamil, 'English New Year Rasi Palan', 'ஆங்கில வருடப் பிறப்பு ராசி பலன்கள்')
      : result.kind === 'weekly' ? L(tamil, 'Weekly Rasi Palan', 'வாரம் பலன்கள்')
      : result.monthKind === 'tamil' ? L(tamil, 'Tamil Month Rasi Palan', 'தமிழ் மாத ராசி பலன்கள்')
      : result.monthKind === 'english' ? L(tamil, 'English Month Rasi Palan', 'ஆங்கில மாத ராசி பலன்கள்') : L(tamil, 'Daily Rasi Palan', 'தினசரி ராசி பலன்கள்');
    let context = result.kind === 'daily' ? L(tamil, 'Day: ', 'நாள்: ') + (tamil ? WEEKDAY_TA : WEEKDAY_EN)[weekdayOf(ref.date)] + ' · ' + fmtDate(ref.date)
      : result.kind === 'weekly' ? L(tamil, 'Week: ', 'வாரம்: ') + fmtDate(ref.start) + ' – ' + fmtDate(ref.end)
      : result.monthKind === 'tamil' ? L(tamil, 'Tamil solar month: ', 'தமிழ் மாதம்: ') + nameOf(tamilMonths[result.tamilMonthSign], tamil) + ' · ' + fmtDate(ref.start) + ' – ' + fmtDate(ref.end)
      : result.monthKind === 'english' ? L(tamil, 'English calendar month: ', 'ஆங்கில மாதம்: ') + fmtDate(ref.start) + ' – ' + fmtDate(ref.end)
      : L(tamil, 'Reference: ', 'கணக்கீட்டு அடிப்படை: ') + fmtDate(ref.date) + (result.kind === 'tamilNewYear' ? ' · ' + L(tamil, 'Chithirai 1', 'சித்திரை 1') : ' · ' + L(tamil, 'January 1', 'ஜனவரி 1'));
    context += ' · ' + L(tamil, 'local sunrise', 'உள்ளூர் சூரிய உதயம்') + ' ' + calc.sunrise +
      (calc.fallback ? ' · ' + L(tamil, 'Sunrise unavailable; local noon used as fallback.', 'சூரிய உதயம் கிடைக்காததால் உள்ளூர் நண்பகல் மாற்றாகப் பயன்படுத்தப்பட்டது.') : '') +
      ' · ' + L(tamil, 'Moon sign at sunrise: ', 'சூரிய உதயச் சந்திர ராசி: ') + nameOf(signs[calc.chart.moonSign], tamil);
    blocks.push({type: 'subtitle', text: title});
    blocks.push(text(context, 'info'));
    const moonHouse = houseFromRasi(calc.chart.moonSign, rasi);
    blocks.push(cards([{label: L(tamil, 'Moon Transit Prediction', 'சந்திரன் கோச்சார பலன்'), value: transitReading('Moon', moonHouse, tamil),
      sub: L(tamil, 'House ', 'பாவம் ') + moonHouse + ' · ' + nameOf(signs[calc.chart.moonSign], tamil), tone: 'good'}]));
    blocks.push({type: 'subtitle', text: nameOf(signs[rasi], tamil)});
    blocks.push(cards(calc.chart.planets.map(p => planetCard(p, tamil))));
    return blocks;
  };
  return {ok: true, ta: present(true), en: present(false)};
}
