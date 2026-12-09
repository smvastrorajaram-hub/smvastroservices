import {calculateVedicChart,findTajakaAnnualChart} from './server-wrapper.browser.mjs?v=20261201-maandi-midpoint-upagraha-solar-seconds-v1';
import {startHoroscopeTiming,endHoroscopeTiming} from './performance-debug.mjs';
export async function full(body){
 const engineTotalTiming=startHoroscopeTiming(body?.basicOnly===true?'D1 basic calculation total':'Full offline calculation total');
 // Phase 4: the Horoscope UI already calculated this natal chart once for the
 // core result. Reuse that same-generation chart for Advanced Analysis instead
 // of running Swiss/WASM natal calculation a second time. Other callers (for
 // example Marriage Matching) do not provide this internal field and retain
 // the original calculation path.
 const reusable=body?.__smvPrecomputedChart;
 const chartTiming=startHoroscopeTiming('D1 chart resolution');
 const chart=(reusable&&Array.isArray(reusable.planets)&&reusable.lagna)?reusable:await calculateVedicChart(body);
 endHoroscopeTiming(chartTiming,{note:reusable?'precomputed D1 reused':'D1 calculated'});
 chart.nativeName=String(body.name||body.nativeName||'');
 chart.nameInitial=String(body.nameInitial||body.nativeNameInitial||'');
 if(!chart.nameInitial&&chart.nativeName){try{const seg=new Intl.Segmenter(undefined,{granularity:'grapheme'});chart.nameInitial=seg.segment(chart.nativeName)[Symbol.iterator]().next().value?.segment||Array.from(chart.nativeName)[0]||'';}catch{chart.nameInitial=Array.from(chart.nativeName)[0]||'';}}
 // Phase 3: Nakshatra-only public matching needs the natal chart/Moon only.
 // Skip Tajaka, Advanced, Panchang, Transit and Dasa work for this explicit path.
 if(body?.basicOnly===true){
  endHoroscopeTiming(engineTotalTiming);
  return{ok:true,meta:{complete:false,basicOnly:true,version:'SMV-basic-1'},chart};
 }
 if(body?.matchingOnly!==true){
  const tajakaTiming=startHoroscopeTiming('Tajaka annual-return search');
  try{const targetYear=Number(body?.tajakaYear)||new Date().getFullYear();chart.tajakaAnnual=await findTajakaAnnualChart(body,targetYear);}
  catch(e){chart.tajakaAnnualError=String(e?.message||e);}
  finally{endHoroscopeTiming(tajakaTiming);}
 }
 const lang=body.language==='en'?'en':'ta';
 // Load advanced and Dasa code only after the Basic-only exit. Public
 // Nakshatra Porutham should not pay to parse modules it never calculates.
 // Keep the Advanced module URL versioned so deployed PWAs/WebViews do not
 // reuse a cached calculation module after report-language changes.
 const importTiming=startHoroscopeTiming('Advanced / Dasa module loading');
 const [{advanced},{phase4Dasa}]=await Promise.all([
  import('./astro_advanced.browser.mjs?v=20261201-bphs-eleven-upagrahas-v1'),
  import('./dasa_engine.browser.mjs')
 ]);
 endHoroscopeTiming(importTiming);
 const advancedTiming=startHoroscopeTiming('Advanced astrology calculations');
 const adv=advanced(chart,lang);
 endHoroscopeTiming(advancedTiming);
 // Preserve the chart-level BPHS Kala Vela payload explicitly through the
 // Advanced Analysis envelope; the solar-derived five remain in v5.upagrahas.
 const bookUpagrahas=chart?.upagrahas||adv?.v5?.bookUpagrahas||null;
 adv.bookUpagrahas=bookUpagrahas;
 if(adv.v5)adv.v5={...adv.v5,bookUpagrahas};
 // Full Marriage Matching needs natal advanced evidence and Vimshottari Dasa,
 // but it does not consume this engine's birth/daily Panchang or daily Transit.
 // Avoid those independent calculations here; the report calculates its own
 // review-date transit and 15-year timeline through the matching path.
 if(body?.matchingOnly===true){
  const phase4Timing=startHoroscopeTiming('Dasa / Phase 4 calculation');
  const phase4=phase4Dasa(chart,adv);
  endHoroscopeTiming(phase4Timing);
  endHoroscopeTiming(engineTotalTiming);
  return {ok:true,meta:{complete:true,matchingOnly:true,version:'SMV-matching-1'},chart,advanced:adv,phase4};
 }
 const {panchang,transit}=await import('./transit_panchang.browser.mjs');
 const cachedBasic=body?.__smvPrecomputedBasic;
 const cacheLanguage=!cachedBasic?.language||cachedBasic.language===lang;
 const birthPanchangTiming=startHoroscopeTiming('Birth-time Panchang');
 const birthPanchang=cacheLanguage&&cachedBasic?.birthPanchang?cachedBasic.birthPanchang:panchang({...body,date:body.date,time:body.time});
 endHoroscopeTiming(birthPanchangTiming,{note:cachedBasic?.birthPanchang?'cached Basic Panchang reused':'calculated'});
 const dailyDate=String(body.dailyDate||body.date||''),dailyTime=String(body.dailyTime||body.time||'');
 const sameDaily=cacheLanguage&&String(cachedBasic?.referenceDate||'')===dailyDate&&String(cachedBasic?.referenceTime||'')===dailyTime;
 const dailyPanchangTiming=startHoroscopeTiming('Daily Panchang');
 const dailyPanchang=sameDaily&&cachedBasic?.dailyPanchang?cachedBasic.dailyPanchang:panchang({...body,date:dailyDate,time:dailyTime});
 endHoroscopeTiming(dailyPanchangTiming,{note:sameDaily&&cachedBasic?.dailyPanchang?'cached Basic Panchang reused':'calculated'});
 const transitTiming=startHoroscopeTiming('Daily planetary transit');
 const tr=sameDaily&&cachedBasic?.transit?cachedBasic.transit:transit({...body,date:dailyDate,time:dailyTime});
 endHoroscopeTiming(transitTiming,{note:sameDaily&&cachedBasic?.transit?'cached Basic transit reused':'calculated'});
 const phase4Timing=startHoroscopeTiming('Dasa / Phase 4 calculation');
 const phase4=phase4Dasa(chart,adv,birthPanchang);
 endHoroscopeTiming(phase4Timing);
 endHoroscopeTiming(engineTotalTiming);
 return{ok:true,meta:{complete:true,version:'SMV-full-1'},chart,advanced:adv,birthPanchang,dailyPanchang,transit:tr,phase4};
}
globalThis.SMVOfflineEngine={full};
