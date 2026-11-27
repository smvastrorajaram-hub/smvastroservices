import {calculateVedicChart,findTajakaAnnualChart} from './server-wrapper.browser.mjs?v=20261128-precomputed-chart-reuse-v1';
import {initializeSwissEphemeris} from './swiss_vedic.browser.mjs?v=20261128-dmy-hms-swiss-runtime-v6';
export async function full(body){
 // Keep the full report entry safe even when it is invoked outside the page boot.
 await initializeSwissEphemeris();
 // Phase 4: the Horoscope UI already calculated this natal chart once for the
 // core result. Reuse that same-generation chart for Advanced Analysis instead
 // of running Swiss/WASM natal calculation a second time. Other callers (for
 // example Marriage Matching) do not provide this internal field and retain
 // the original calculation path.
 const reusable=body?.__smvPrecomputedChart;
 const chart=(reusable&&Array.isArray(reusable.planets)&&reusable.lagna)?reusable:await calculateVedicChart(body);
 // The precomputed chart is a position-only object in some UI paths and may not
 // carry its civil birth date. Phase-4 Rasi Dasa must always receive the same
 // birth date used to calculate this chart; never substitute today's date.
 const birthDateRaw=String(body?.date||body?.birthDate||body?.birth?.date||chart.birthDate||chart.birth?.date||'').trim();
 const toIsoBirthDate=value=>{
  const raw=String(value??'').trim();
  let day,month,year,match;
  if((match=raw.match(/^(\d{2})\/(\d{2})\/(\d{3,4})$/))){day=Number(match[1]);month=Number(match[2]);year=Number(match[3]);}
  else if((match=raw.match(/^(\d{3,4})-(\d{2})-(\d{2})$/))){year=Number(match[1]);month=Number(match[2]);day=Number(match[3]);}
  else return '';
  if(!Number.isInteger(year)||year<600||year>2999||month<1||month>12||day<1||day>31)return '';
  const check=new Date(0);check.setUTCHours(0,0,0,0);check.setUTCFullYear(year,month-1,day);
  if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)return '';
  return String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
 };
 const internalBirthDate=toIsoBirthDate(birthDateRaw);
 if(internalBirthDate)chart.birthDate=internalBirthDate;
 chart.nativeName=String(body.name||body.nativeName||'');
 chart.nameInitial=String(body.nameInitial||body.nativeNameInitial||'');
 if(!chart.nameInitial&&chart.nativeName){try{const seg=new Intl.Segmenter(undefined,{granularity:'grapheme'});chart.nameInitial=seg.segment(chart.nativeName)[Symbol.iterator]().next().value?.segment||Array.from(chart.nativeName)[0]||'';}catch{chart.nameInitial=Array.from(chart.nativeName)[0]||'';}}
 // Phase 3: Nakshatra-only public matching needs the natal chart/Moon only.
 // Skip Tajaka, Advanced, Panchang, Transit and Dasa work for this explicit path.
 if(body?.basicOnly===true)return{ok:true,meta:{complete:false,basicOnly:true,version:'SMV-basic-1'},chart};
 if(body?.matchingOnly!==true){try{const targetYear=Number(body?.tajakaYear)||new Date().getFullYear();chart.tajakaAnnual=await findTajakaAnnualChart(body,targetYear);}catch(e){chart.tajakaAnnualError=String(e?.message||e);}}
 const lang=body.language==='en'?'en':'ta';
 // Load advanced and Dasa code only after the Basic-only exit. Public
 // Nakshatra Porutham should not pay to parse modules it never calculates.
 // Keep the Advanced module URL versioned so deployed PWAs/WebViews do not
 // reuse a cached calculation module after report-language changes.
 const [{advanced},{phase4Dasa}]=await Promise.all([
  import('./astro_advanced.browser.mjs?v=20261127-upagraha-birth-text-v1'),
  import('./dasa_engine.browser.mjs?v=20261127-phase4-birth-date-v1')
 ]);
 const adv=advanced(chart,lang);
 // Full Marriage Matching needs natal advanced evidence and Vimshottari Dasa,
 // but it does not consume this engine's birth/daily Panchang or daily Transit.
 // Avoid those independent calculations here; the report calculates its own
 // review-date transit and 15-year timeline through the matching path.
 if(body?.matchingOnly===true){
  const phase4=phase4Dasa(chart,adv);
  return {ok:true,meta:{complete:true,matchingOnly:true,version:'SMV-matching-1'},chart,advanced:adv,phase4};
 }
 const {panchang,transit}=await import('./transit_panchang.browser.mjs?v=20261128-dmy-hms-panchang-v5');
 const cachedBasic=body?.__smvPrecomputedBasic;
 const cacheLanguage=!cachedBasic?.language||cachedBasic.language===lang;
 const birthDate=String(body?.date||body?.birthDate||body?.birth?.date||chart.birth?.date||chart.birthDate||'').trim();
 const birthTime=String(body?.time||body?.birthTime||body?.birth?.time||chart.birth?.time||chart.birthTime||'').trim();
 const birthInput={...body,date:birthDate,time:birthTime};
 const birthPanchang=cacheLanguage&&cachedBasic?.birthPanchang?cachedBasic.birthPanchang:panchang(birthInput,chart);
 const dailyDate=String(body.dailyDate||body.date||birthDate||''),dailyTime=String(body.dailyTime||body.time||birthTime||'');
 const sameDaily=cacheLanguage&&String(cachedBasic?.referenceDate||'')===dailyDate&&String(cachedBasic?.referenceTime||'')===dailyTime;
 const dailyPanchang=sameDaily&&cachedBasic?.dailyPanchang?cachedBasic.dailyPanchang:panchang({...body,date:dailyDate,time:dailyTime});
 const tr=sameDaily&&cachedBasic?.transit?cachedBasic.transit:transit({...body,date:dailyDate,time:dailyTime});
 const phase4=phase4Dasa(chart,adv,birthPanchang);
 return{ok:true,meta:{complete:true,version:'SMV-full-1'},chart,advanced:adv,birthPanchang,dailyPanchang,transit:tr,phase4};
}
globalThis.SMVOfflineEngine={full};
