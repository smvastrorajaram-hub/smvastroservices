import { calculateVedicChart } from "./horoscope/offline/server-wrapper.browser.mjs";
import { advanced } from "./horoscope/offline/astro_advanced.browser.mjs";
import { panchang, transit } from "./horoscope/offline/transit_panchang.browser.mjs";
import { phase4Dasa } from "./horoscope/offline/dasa_engine.browser.mjs";
import { offsetMinutesAt } from "./horoscope/offline/places/timezone.mjs";
import { searchPlaces } from "./horoscope/offline/places/place-search.mjs";

const $ = (id) => document.getElementById(id);
const translations = {
  ta: {
    subtitle:"முழுமையான Offline ஜாதகக் கணக்கீடு",birthDetails:"பிறப்பு விவரங்கள்",
    date:"பிறந்த தேதி (DD/MM/YYYY)",time:"பிறந்த நேரம் (HH:MM:SS)",place:"பிறந்த இடம்",
    timezone:"IANA Time Zone",calculate:"கணக்கிடு",offlineHint:"இந்த App-ல் Internet, Login அல்லது Server தேவையில்லை.",
    calculating:"கணக்கீடு நடைபெறுகிறது…",ready:"கணக்கீடு முடிந்தது",error:"கணக்கீடு தோல்வியடைந்தது",
    sections:["பிறப்பு பஞ்சாங்கம்","ராசி கட்டம் (D-1)","நவாம்ச கட்டம் (D-9)","கிரக நிலைகள்","கிரக பலம் மற்றும் நிலை","பாவ கட்டம்","பாவ அட்டவணை","விம்சோத்தரி தசை","ஷட்பலம்","கோச்சார கட்டம்","கோச்சார கிரக நிலைகள்"]
  },
  en: {
    subtitle:"Standalone offline horoscope calculations",birthDetails:"Birth Details",
    date:"Birth Date (DD/MM/YYYY)",time:"Birth Time (HH:MM:SS)",place:"Birth Place",
    timezone:"IANA Time Zone",calculate:"Calculate",offlineHint:"No Internet, login or server is required.",
    calculating:"Calculating…",ready:"Calculation completed",error:"Calculation failed",
    sections:["Birth Panchang","Rasi Chart (D-1)","Navamsa Chart (D-9)","Planetary Positions","Planetary Strength & Status","Bhava Chart","Bhava Table","Vimshottari Dasha","Shadbala","Transit Chart","Transit Planetary Positions"]
  }
};
let language = "ta";
const resultCache = new Map();
const placeRows = new Map();
let placeSearchTimer = null;
$("birth-place").addEventListener("input", () => {
  clearTimeout(placeSearchTimer);
  const query = $("birth-place").value.trim();
  if (query.length < 2) return;
  placeSearchTimer = setTimeout(async () => {
    try {
      const rows = await searchPlaces(query, 10);
      const list = $("place-options"); list.replaceChildren(); placeRows.clear();
      rows.forEach(row => {
        const option = document.createElement("option"); option.value = row.place;
        list.append(option); placeRows.set(row.place, row);
      });
    } catch (_) { /* The app remains usable with manually entered coordinates. */ }
  }, 220);
});
$("birth-place").addEventListener("change", () => {
  const row = placeRows.get($("birth-place").value);
  if (!row) return;
  $("latitude").value = String(row.latitude);
  $("longitude").value = String(row.longitude);
  $("timezone").value = row.timezone || "Asia/Kolkata";
});

function setLanguage(next) {
  language = next;
  document.documentElement.lang = next;
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    if (translations[next][key]) el.textContent = translations[next][key];
  });
  $("language").textContent = next === "ta" ? "English" : "தமிழ்";
}
$("language").addEventListener("click", () => setLanguage(language === "ta" ? "en" : "ta"));

function parseDate(value) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{3,4})$/.exec(value.trim());
  if (!m) throw new Error("Date must use DD/MM/YYYY.");
  const day = Number(m[1]), month = Number(m[2]), year = Number(m[3]);
  const check = new Date(0); check.setUTCFullYear(year, month - 1, day); check.setUTCHours(0,0,0,0);
  if (year < 600 || year > 2999 || check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day)
    throw new Error("Supported date range is 600–2999. Check the entered date.");
  return [String(year).padStart(4,"0"),String(month).padStart(2,"0"),String(day).padStart(2,"0")].join("-");
}
function parseTime(value) {
  const m = /^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/.exec(value.trim());
  if (!m || Number(m[1]) > 23) throw new Error("Time must use 24-hour HH:MM:SS format.");
  return String(Number(m[1])).padStart(2,"0")+":"+m[2]+":"+(m[3]||"00");
}
function safeJson(value) {
  if (value === undefined || value === null) return "Not available";
  return JSON.stringify(value, (key, item) => {
    if (typeof item === "number" && !Number.isFinite(item)) return String(item);
    return item;
  }, 2);
}
function makeCard(title, value) {
  const card = document.createElement("article");
  card.className = "result-card";
  const heading = document.createElement("h2"); heading.textContent = title;
  const pre = document.createElement("pre");
  if (value === undefined || value === null) {
    pre.className = "empty"; pre.textContent = "No result returned by the calculation module.";
  } else pre.textContent = safeJson(value);
  card.append(heading, pre);
  return card;
}
function renderResults(result, input) {
  const chart = result.chart || {};
  const planets = Array.isArray(chart.planets) ? chart.planets : [];
  const transitResult = result.transit;
  const sections = [
    result.birthPanchang,
    {lagna:chart.lagna, planets:planets.map(p=>({name:p.name,rasi:p.rasi,degree:p.degree,longitude:p.longitude,bhava:p.bhava,nakshatra:p.nakshatra,pada:p.pada}))},
    chart.navamsa,
    planets,
    planets.map(p=>({name:p.name,strength:p.strength,strength6:p.strength6,avastha:p.avastha,retrograde:p.retrograde,combustion:p.combustion})),
    {lagna:chart.lagna,bhavas:chart.bhavas},
    chart.bhavas,
    result.phase4,
    planets.map(p=>({name:p.name,shadbala:p.strength6})),
    transitResult,
    transitResult?.planetaryPositions || transitResult?.planets || transitResult
  ];
  const root = $("results"); root.replaceChildren();
  sections.forEach((value,index)=>root.append(makeCard(translations[language].sections[index],value)));
  root.hidden = false;
  $("status").textContent = translations[language].ready + " · " + input.date + " " + input.time + " · " + input.place;
}

async function runCalculation(event) {
  event.preventDefault();
  const button = $("calculate");
  button.disabled = true;
  $("results").hidden = true;
  $("status").textContent = translations[language].calculating;
  try {
    const date = parseDate($("birth-date").value);
    const time = parseTime($("birth-time").value);
    const latitude = Number($("latitude").value), longitude = Number($("longitude").value);
    const timeZone = $("timezone").value.trim();
    const place = $("birth-place").value.trim();
    if (!place || !timeZone || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180)
      throw new Error("Enter a valid place, latitude, longitude and IANA time zone.");
    const utcOffsetMinutes = offsetMinutesAt(timeZone,date,time);
    const input = {date,time,lat:latitude,lon:longitude,timeZone,timezone:timeZone,utcOffsetMinutes,language};
    const key = JSON.stringify(input);
    let result = resultCache.get(key);
    if (!result) {
      try { Object.defineProperty(navigator,"onLine",{configurable:true,get:()=>false}); } catch (_) {}
      const chart = await calculateVedicChart(input);
      const adv = advanced(chart,language);
      const birthPanchang = panchang(input);
      const dailyPanchang = birthPanchang;
      const tr = transit(input);
      const phase4 = phase4Dasa(chart,adv,birthPanchang);
      result = {ok:true,chart,advanced:adv,birthPanchang,dailyPanchang,transit:tr,phase4};
      resultCache.set(key,result);
      if (resultCache.size > 3) resultCache.delete(resultCache.keys().next().value);
    }
    renderResults(result,input);
  } catch (error) {
    $("status").textContent = translations[language].error + ": " + String(error?.message || error);
    $("results").hidden = true;
  } finally {
    button.disabled = false;
  }
}
$("birth-form").addEventListener("submit",runCalculation);
setLanguage("ta");
