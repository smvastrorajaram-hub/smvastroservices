import { calculateVedicChart } from "./horoscope/offline/server-wrapper.browser.mjs";
import { advanced } from "./horoscope/offline/astro_advanced.browser.mjs";
import { panchang, transit } from "./horoscope/offline/transit_panchang.browser.mjs";
import { phase4Dasa } from "./horoscope/offline/dasa_engine.browser.mjs";
import { offsetMinutesAt } from "./horoscope/offline/places/timezone.mjs";
import { searchPlaces } from "./horoscope/offline/places/place-search.mjs";

const $ = id => document.getElementById(id);
const SIGNS = ["மேஷம்","ரிஷபம்","மிதுனம்","கடகம்","சிம்மம்","கன்னி","துலாம்","விருச்சிகம்","தனுசு","மகரம்","கும்பம்","மீனம்"];
const PLANET_SHORT = {"சூரியன்":"சூ","சந்திரன்":"சந்","செவ்வாய்":"செ","புதன்":"பு","குரு":"கு","சுக்கிரன்":"சுக்","சனி":"ச","ராகு":"ரா","கேது":"கே","லக்னம்":"ல"};
const translations = {
  ta: {subtitle:"முழுமையான Offline ஜாதகக் கணக்கீடு",birthDetails:"பிறப்பு விவரங்கள்",date:"பிறந்த தேதி (DD/MM/YYYY)",time:"பிறந்த நேரம் (HH:MM:SS)",place:"பிறந்த இடம்",timezone:"IANA Time Zone",calculate:"கணக்கிடு",offlineHint:"இந்த App-ல் Internet, Login அல்லது Server தேவையில்லை.",calculating:"கணக்கீடு நடைபெறுகிறது…",ready:"கணக்கீடு முடிந்தது",error:"கணக்கீடு தோல்வியடைந்தது",lagna:"லக்னம்",planet:"கிரகம்",rasi:"ராசி",degree:"பாகை",nakshatra:"நட்சத்திரம்",pada:"பாதம்",bhava:"பாவம்",retrograde:"வக்கிரம்",strength:"ஷட்பலம்",total:"மொத்த விரூபம்",ratio:"விகிதம்",rank:"தரவரிசை",start:"தொடக்கம்",end:"முடிவு",sections:["பிறப்பு பஞ்சாங்கம்","ராசி கட்டம் (D-1)","நவாம்ச கட்டம் (D-9)","கிரக நிலைகள்","கிரக பலம் மற்றும் நிலை","பாவ கட்டம்","பாவ அட்டவணை","விம்சோத்தரி தசை","ஷட்பலம்","கோச்சார கட்டம்","கோச்சார கிரக நிலைகள்"]},
  en: {subtitle:"Standalone offline horoscope calculations",birthDetails:"Birth Details",date:"Birth Date (DD/MM/YYYY)",time:"Birth Time (HH:MM:SS)",place:"Birth Place",timezone:"IANA Time Zone",calculate:"Calculate",offlineHint:"No Internet, login or server is required.",calculating:"Calculating…",ready:"Calculation completed",error:"Calculation failed",lagna:"Ascendant",planet:"Planet",rasi:"Sign",degree:"Degree",nakshatra:"Nakshatra",pada:"Pada",bhava:"House",retrograde:"Retrograde",strength:"Shadbala",total:"Total Virupa",ratio:"Ratio",rank:"Rank",start:"Start",end:"End",sections:["Birth Panchang","Rasi Chart (D-1)","Navamsa Chart (D-9)","Planetary Positions","Planetary Strength & Status","Bhava Chart","Bhava Table","Vimshottari Dasha","Shadbala","Transit Chart","Transit Planetary Positions"]}
};
let language = "ta";
const resultCache = new Map(), placeRows = new Map();
let placeSearchTimer = null;
$("birth-place").addEventListener("input", () => {
  clearTimeout(placeSearchTimer);
  const query = $("birth-place").value.trim();
  if (query.length < 2) return;
  placeSearchTimer = setTimeout(async () => {
    try {
      const rows = await searchPlaces(query, 10), list = $("place-options");
      list.replaceChildren(); placeRows.clear();
      rows.forEach(row => { const option=document.createElement("option"); option.value=row.place; list.append(option); placeRows.set(row.place,row); });
    } catch (_) {}
  }, 220);
});
$("birth-place").addEventListener("change", () => {
  const row=placeRows.get($("birth-place").value); if(!row)return;
  $("latitude").value=String(row.latitude); $("longitude").value=String(row.longitude); $("timezone").value=row.timezone||"Asia/Kolkata";
});
function setLanguage(next) {
  language=next; document.documentElement.lang=next;
  document.querySelectorAll("[data-i18n]").forEach(el=>{const key=el.dataset.i18n;if(translations[next][key])el.textContent=translations[next][key];});
  $("language").textContent=next==="ta"?"English":"தமிழ்";
}
$("language").addEventListener("click",()=>setLanguage(language==="ta"?"en":"ta"));
function parseDate(value) {
  const m=/^(\d{1,2})\/(\d{1,2})\/(\d{3,4})$/.exec(value.trim());
  if(!m)throw new Error("Date must use DD/MM/YYYY.");
  const day=Number(m[1]),month=Number(m[2]),year=Number(m[3]),check=new Date(0);
  check.setUTCFullYear(year,month-1,day);check.setUTCHours(0,0,0,0);
  if(year<600||year>2999||check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)throw new Error("Supported date range is 600–2999. Check the entered date.");
  return [String(year).padStart(4,"0"),String(month).padStart(2,"0"),String(day).padStart(2,"0")].join("-");
}
function parseTime(value) {
  const m=/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/.exec(value.trim());
  if(!m||Number(m[1])>23)throw new Error("Time must use 24-hour HH:MM:SS format.");
  return String(Number(m[1])).padStart(2,"0")+":"+m[2]+":"+(m[3]||"00");
}
function el(tag,className,text) { const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined&&text!==null)node.textContent=String(text);return node; }
function display(value) {
  if(value===undefined||value===null||value==="")return "—";
  if(typeof value==="boolean")return value?(language==="ta"?"ஆம்":"Yes"):(language==="ta"?"இல்லை":"No");
  if(typeof value==="object")return Array.isArray(value)?value.map(display).join(", "):JSON.stringify(value);
  if(typeof value==="number"&&!Number.isFinite(value))return String(value);
  return String(value);
}
function card(title) { const node=el("article","result-card");node.append(el("h2","",title));return node; }
function table(parent,columns,rows) {
  if(!Array.isArray(rows)||!rows.length){parent.append(el("p","empty","—"));return;}
  const wrap=el("div","table-wrap"),t=el("table","data-table"),head=el("thead"),hr=el("tr");
  columns.forEach(c=>hr.append(el("th","",c.label)));head.append(hr);t.append(head);
  const body=el("tbody");
  rows.forEach(row=>{const tr=el("tr");columns.forEach(c=>tr.append(el("td","",display(c.value(row)))));body.append(tr);});
  t.append(body);wrap.append(t);parent.append(wrap);
}
function objectRows(value) {
  if(!value||typeof value!=="object")return [];
  return Object.entries(value).filter(([,v])=>v===null||["string","number","boolean"].includes(typeof v)).map(([key,value])=>({key,value}));
}
function keyValueTable(parent,value) {
  const rows=objectRows(value);
  table(parent,[{label:language==="ta"?"விவரம்":"Item",value:r=>r.key},{label:language==="ta"?"மதிப்பு":"Value",value:r=>r.value}],rows);
}
const ringSlots=[0,1,2,3,7,11,15,14,13,12,8,4];
function renderSouthChart(parent,planets,lagnaSign,title,useNavamsa=false) {
  const grid=el("div","south-chart");
  const bySign=new Map();
  (planets||[]).forEach(p=>{const sign=useNavamsa?(p?.navamsa?.rasi??p?.rasi):(p?.rasi??p?.navamsa?.rasi);if(!sign)return;const a=bySign.get(sign)||[];a.push(p);bySign.set(sign,a);});
  SIGNS.forEach((sign,index)=>{
    const cell=el("div","chart-cell");cell.style.gridArea=({0:"1 / 1",1:"1 / 2",2:"1 / 3",3:"1 / 4",4:"2 / 4",5:"3 / 4",6:"4 / 4",7:"4 / 3",8:"4 / 2",9:"4 / 1",10:"3 / 1",11:"2 / 1"})[index];
    cell.append(el("div","chart-sign",sign));
    if(sign===lagnaSign)cell.append(el("span","lagna-mark",language==="ta"?"ல":"Asc"));
    (bySign.get(sign)||[]).forEach(p=>cell.append(el("div","chart-planet",(PLANET_SHORT[p.name]||p.name)+" "+(useNavamsa?(p.navamsa?.rasi||p.degree||""):(p.degree||"")))));
    grid.append(cell);
  });
  const center=el("div","chart-center");center.style.gridArea="2 / 2 / 4 / 4";center.append(el("strong","",title),el("span","",language==="ta"?"தென்னிந்திய ராசி அமைப்பு":"South Indian chart"));
  grid.append(center);parent.append(grid);
}
function renderPanchang(parent,value) { keyValueTable(parent,value); }
function renderPlanetTable(parent,planets) {
  table(parent,[
    {label:translations[language].planet,value:r=>r.name},{label:translations[language].rasi,value:r=>r.rasi},
    {label:translations[language].degree,value:r=>r.degree},{label:translations[language].nakshatra,value:r=>r.nakshatra},
    {label:translations[language].pada,value:r=>r.pada},{label:translations[language].bhava,value:r=>r.bhava},
    {label:language==="ta"?"வக்கிரம்":"Retro",value:r=>r.retrograde}
  ],planets||[]);
}
function renderBala(parent,planets) {
  const rows=(planets||[]).map(p=>({name:p.name,bala:p.strength6||p.strength||{},avastha:p.avastha,retrograde:p.retrograde}));
  table(parent,[
    {label:translations[language].planet,value:r=>r.name},
    {label:translations[language].total,value:r=>r.bala?.totalVirupa??r.bala?.total??r.bala?.totalRupa},
    {label:translations[language].ratio,value:r=>r.bala?.ratio},
    {label:translations[language].rank,value:r=>r.bala?.rankText??r.bala?.rank},
    {label:language==="ta"?"நிலை":"Status",value:r=>r.avastha},
    {label:language==="ta"?"வக்கிரம்":"Retrograde",value:r=>r.retrograde}
  ],rows);
}
function renderBhava(parent,bhavas) {
  table(parent,[
    {label:translations[language].bhava,value:r=>r.house},
    {label:translations[language].rasi,value:r=>r.rasi},
    {label:language==="ta"?"ஆரம்பம்":"Start",value:r=>r.arambha??r.degree},
    {label:language==="ta"?"மத்தியம்":"Madhya",value:r=>r.madhya},
    {label:language==="ta"?"முடிவு":"End",value:r=>r.antya},
    {label:translations[language].nakshatra,value:r=>r.nakshatra}
  ],bhavas||[]);
}
function renderDasha(parent,value) {
  const rows=[];
  function walk(node,level=0,path="") {
    if(!node||typeof node!=="object"||level>4)return;
    if(Array.isArray(node)){node.forEach(x=>walk(x,level,path));return;}
    const lord=node.lord??node.planet??node.name??node.mahadasha;
    if(lord!==undefined&&(node.start!==undefined||node.startDate!==undefined||node.end!==undefined||node.endDate!==undefined))
      rows.push({level,lord,start:node.start??node.startDate,end:node.end??node.endDate,years:node.years??node.fullYears});
    Object.entries(node).forEach(([k,v])=>{if(v&&typeof v==="object")walk(v,level+1,k);});
  }
  walk(value);
  if(rows.length)table(parent,[{label:language==="ta"?"நிலை":"Level",value:r=>r.level+1},{label:language==="ta"?"தசாநாதன்":"Lord",value:r=>r.lord},{label:translations[language].start,value:r=>r.start},{label:translations[language].end,value:r=>r.end},{label:language==="ta"?"ஆண்டுகள்":"Years",value:r=>r.years}],rows);
  else keyValueTable(parent,value);
}
function renderTransit(parent,value) {
  const rows=Array.isArray(value)?value:(value?.planetaryPositions||value?.planets||value?.positions||[]);
  if(Array.isArray(rows)&&rows.length)renderPlanetTable(parent,rows);else keyValueTable(parent,value);
}
function renderResults(result,input) {
  const chart=result.chart||{},planets=Array.isArray(chart.planets)?chart.planets:[],transitResult=result.transit;
  const navPlanets=Array.isArray(chart.navamsa?.planets)?chart.navamsa.planets:planets;
  const sections=$("results");sections.replaceChildren();
  let c=card(translations[language].sections[0]);renderPanchang(c,result.birthPanchang);sections.append(c);
  c=card(translations[language].sections[1]);renderSouthChart(c,planets,chart.lagna?.rasi,translations[language].sections[1]);sections.append(c);
  c=card(translations[language].sections[2]);renderSouthChart(c,navPlanets,chart.navamsa?.lagna?.rasi||chart.navamsa?.lagna,translations[language].sections[2],true);sections.append(c);
  c=card(translations[language].sections[3]);renderPlanetTable(c,planets);sections.append(c);
  c=card(translations[language].sections[4]);renderBala(c,planets);sections.append(c);
  c=card(translations[language].sections[5]);renderSouthChart(c,planets,chart.lagna?.rasi,translations[language].sections[5]);sections.append(c);
  c=card(translations[language].sections[6]);renderBhava(c,chart.bhavas);sections.append(c);
  c=card(translations[language].sections[7]);renderDasha(c,result.phase4);sections.append(c);
  c=card(translations[language].sections[8]);renderBala(c,planets);sections.append(c);
  c=card(translations[language].sections[9]);renderSouthChart(c,transitResult?.planets||[],transitResult?.lagna?.rasi,translations[language].sections[9]);sections.append(c);
  c=card(translations[language].sections[10]);renderTransit(c,transitResult);sections.append(c);
  $("status").textContent=translations[language].ready+" · "+input.date+" "+input.time+" · "+input.place;
  sections.hidden=false;
}
async function runCalculation(event) {
  event.preventDefault();const button=$("calculate");button.disabled=true;$("results").hidden=true;$("status").textContent=translations[language].calculating;
  try {
    const date=parseDate($("birth-date").value),time=parseTime($("birth-time").value),latitude=Number($("latitude").value),longitude=Number($("longitude").value),timeZone=$("timezone").value.trim(),place=$("birth-place").value.trim();
    if(!place||!timeZone||!Number.isFinite(latitude)||latitude< -90||latitude>90||!Number.isFinite(longitude)||longitude< -180||longitude>180)throw new Error("Enter a valid place, latitude, longitude and IANA time zone.");
    const utcOffsetMinutes=offsetMinutesAt(timeZone,date,time),input={date,time,lat:latitude,lon:longitude,timeZone,timezone:timeZone,utcOffsetMinutes,language},key=JSON.stringify(input);
    let result=resultCache.get(key);
    if(!result){
      try{Object.defineProperty(navigator,"onLine",{configurable:true,get:()=>false});}catch(_){}
      const chart=await calculateVedicChart(input),adv=advanced(chart,language),birthPanchang=panchang(input),tr=transit(input),phase4=phase4Dasa(chart,adv,birthPanchang);
      result={ok:true,chart,advanced:adv,birthPanchang,transit:tr,phase4};resultCache.set(key,result);
      if(resultCache.size>3)resultCache.delete(resultCache.keys().next().value);
    }
    renderResults(result,input);
  } catch(error) {$("status").textContent=translations[language].error+": "+String(error?.message||error);$("results").hidden=true;}
  finally{button.disabled=false;}
}
$("birth-form").addEventListener("submit",runCalculation);
setLanguage("ta");
