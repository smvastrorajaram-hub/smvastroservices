/* SMV ASTRO - Deep prediction engine : ENTRY. Deterministic, rule based, no AI/network.
   SMVDeep.generateCareer(chart,{refMs,name,place}) -> structured Tamil career report. */
(function(root){'use strict';
const NS=root.SMVDeepMarriageV300=root.SMVDeepMarriageV300||{};
const VERSION='smv-deep-engine-v1';

function generateCareer(chart,opts){
  opts=opts||{};
  const C=NS.core,Tm=NS.common,CR=NS.career;
  const M=C.buildModel(chart,{refMs:opts.refMs||Date.now(),name:opts.name,place:opts.place});
  const N=new Tm.Narrator(chart.birth&&chart.birth.date+'|'+chart.birth.time);
  const natal=CR.natalSections(M,N);
  const sections=natal.sections.slice();
  const md=CR.mdSections(M,N);
  sections.push({id:'dasha',title:'தசா வரிசை — வாழ்நாள் தொழில் பாதை',paragraphs:[],items:md.paragraphs,rows:md.rows});
  const cur=C.periodAt(M,M.refMs);
  sections.push({id:'windows',title:'அடுத்த 10 ஆண்டுகளின் முக்கிய புக்திக் காலங்கள்',paragraphs:[],items:CR.windowSections(M,N)});
  sections.push({id:'transit',title:'கோச்சாரம் — சனி, குரு, ராகு–கேது (அடுத்த 6 ஆண்டுகள்)',paragraphs:[],items:CR.transitSections(M,N)});
  sections.push({id:'guidance',title:'வழிகாட்டுதல்',paragraphs:CR.guidance(M,N,natal)});
  sections.push({id:'reliability',title:'கணிப்பின் அடிப்படையும் நம்பகத்தன்மையும்',paragraphs:CR.reliability(M,N)});
  const texts=[];for(const s of sections){texts.push(...s.paragraphs);for(const it of (s.items||[]))texts.push(...it.paragraphs)}
  const doms=NS.domains?NS.domains.generateAllDomains(M,N,opts.domains).filter(d=>d.id!=='career'):[];
  return {version:VERSION,domain:'career',domains:doms,title:'தொழில் பலன் (விரிவான ஆய்வு)',lagna:C.RASI[M.lagSign],
    current:cur?{md:cur.md.lord,ad:cur.ad.lord}:null,band:natal.band,score:natal.strength.score,sections,audit:Tm.audit(texts),model:M};
}
function domainsText(rep){return (rep.domains||[]).map(d=>`■ ${d.ta}${d.isNew?' (புதியது)':''} — ${d.band}\n${d.paragraphs.join('\n')}`).join('\n\n')}
function toText(rep){
  const L=[rep.title,''];
  for(const s of rep.sections){L.push('■ '+s.title);for(const p of s.paragraphs)L.push(p);
    if(s.rows&&s.rows[0]&&s.id==='summary'){for(const r of s.rows)L.push('  • '+r.factor+' — '+r.note+' ['+r.effect+']')}
    if(s.rows&&s.id==='dasha'){for(const r of s.rows)L.push(`  ${r.lord} | ${r.from} – ${r.to} | வயது ${r.age} | ${r.level}`)}
    for(const it of (s.items||[])){L.push('  ▸ '+it.title);for(const p of it.paragraphs)L.push('    '+p)}
    L.push('')}
  return L.join('\n');
}
NS.VERSION=VERSION;NS.generateCareer=generateCareer;NS.toText=toText;NS.domainsText=domainsText;
if(typeof module!=='undefined'&&module.exports)module.exports=NS;
})(typeof globalThis!=='undefined'?globalThis:this);
