import '../date-utc-fix.js';
import {calculateVedicChart,findTajakaAnnualChart} from './server-wrapper.browser.mjs?v=20261201-maandi-midpoint-upagraha-solar-seconds-v1';
export async function full(body){
 // Phase 4: the Horoscope UI already calculated this natal chart once for the
 // core result. Reuse that same-generation chart for Advanced Analysis instead
 // of running Swiss/WASM natal calculation a second time. Other callers (for
 // example Marriage Matching) do not provide this internal field and retain
 // the original calculation path.
 const reusable=body?.__smvPrecomputedChart;
 const chart=(reusable&&Array.isArray(reusable.planets)&&reusable.lagna)?reusable:await calculateVedicChart(body);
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
 const [{advanced},{phase4Dasa},{calculateNumerology},{buildAdditionalReferences},{buildAdvancedTransitDetails},{buildBhavaSpecialFeatures}]=await Promise.all([
  import('./astro_advanced.browser.mjs?v=20261201-bphs-eleven-upagrahas-v1'),
  import('./dasa_engine.browser.mjs'),
  import('./numerology.browser.mjs?v=20261215-shared-numerology-v1'),
  import('./advanced-reference.browser.mjs?v=20261215-advanced-reference-v1'),
  import('./advanced-transit-details.browser.mjs?v=20261215-advanced-transit-v1'),
  import('./bhava-special-features.browser.mjs?v=20261215-bhava-v1')
 ]);
 const adv=advanced(chart,lang);
 // Reuse the Website's shared SMV Numerology formula/matrix, and the Website's
 // existing D20/Varga placements for deity-reference output.
 const extras=buildAdditionalReferences(chart,adv,lang);
 adv.numerology=calculateNumerology(body?.name||body?.nativeName||chart.nativeName,body?.date||chart?.birthDate||'',lang);
 adv.dailyMantras=extras.dailyMantras;
 adv.adhidevatas=extras.adhidevatas;
 adv.deities=extras.deities;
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
  adv.bhavaSpecialFeatures=buildBhavaSpecialFeatures(chart,null,lang);
  const phase4=phase4Dasa(chart,adv);
  return {ok:true,meta:{complete:true,matchingOnly:true,version:'SMV-matching-1'},chart,advanced:adv,phase4};
 }
 const {panchang,transit}=await import('./transit_panchang.browser.mjs');
 const cachedBasic=body?.__smvPrecomputedBasic;
 const cacheLanguage=!cachedBasic?.language||cachedBasic.language===lang;
 const birthPanchang=cacheLanguage&&cachedBasic?.birthPanchang?cachedBasic.birthPanchang:panchang({...body,date:body.date,time:body.time});
 adv.bhavaSpecialFeatures=buildBhavaSpecialFeatures(chart,birthPanchang,lang);
 const dailyDate=String(body.dailyDate||body.date||''),dailyTime=String(body.dailyTime||body.time||'');
 const sameDaily=cacheLanguage&&String(cachedBasic?.referenceDate||'')===dailyDate&&String(cachedBasic?.referenceTime||'')===dailyTime;
 const dailyPanchang=sameDaily&&cachedBasic?.dailyPanchang?cachedBasic.dailyPanchang:panchang({...body,date:dailyDate,time:dailyTime});
 const tr=sameDaily&&cachedBasic?.transit?cachedBasic.transit:transit({...body,date:dailyDate,time:dailyTime});
 adv.transitDetails=buildAdvancedTransitDetails(chart,tr,lang,adv?.v5?.sahams?.items||[]);
 const phase4=phase4Dasa(chart,adv,birthPanchang);
 return{ok:true,meta:{complete:true,version:'SMV-full-1'},chart,advanced:adv,birthPanchang,dailyPanchang,transit:tr,phase4};
}
globalThis.SMVOfflineEngine={full};
