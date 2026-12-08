// Exact V1 H_DOMAINS IDs mapped to the V2 canonical life-domain vocabulary.
const V1_ALIAS={turning:'turningpoints',debt:'debtcompetition',travel:'foreigntravel',spiritual:'spirituality'};
function key(x){const v=x?.domain??x?.domainId??x?.key??x?.id;if(typeof v!=='string')return null;const k=v.toLowerCase().replace(/[^a-z]/g,'');return V1_ALIAS[k]||k;}
const V1_STATE_TO_V2={support:'supportive-signals',pressure:'challenging-signals',mixed:'mixed-signals',neutral:'unresolved'};
export function comparePredictionVersions(v1,v2,v1Evidence=null){
 if(!v2||!Array.isArray(v2.domains))throw new TypeError('V2 result must contain a domains array.');
 const old=Array.isArray(v1?.domains)?v1.domains:Array.isArray(v1?.domainAssessments)?v1.domainAssessments:[...(v1?.ta?.life||[]),...(v1?.en?.life||[])];
 const reportMap=new Map(old.map(x=>[key(x),x]).filter(([k])=>k));
 const evidenceRows=Array.isArray(v1Evidence?.domains)?v1Evidence.domains:Array.isArray(v2?.legacyDomains)?v2.legacyDomains:[];
 const evidenceMap=new Map(evidenceRows.map(x=>[key(x),x]).filter(([k])=>k));
 const comparisons=v2.domains.map(n=>{
  const k=n.domain.replace(/[^a-z]/g,''),p=reportMap.get(k),baseline=evidenceMap.get(k);
  if(!p&&!baseline)return{domain:n.domain,comparable:false,v2Direction:n.direction,stateAgreement:'not-available',reason:'V1 has no matching report chapter or machine-readable domain evidence.'};
  const sections=Array.isArray(p?.sections)?p.sections:[],paragraphs=Array.isArray(p?.paragraphs)?p.paragraphs:sections.flatMap(s=>s.paragraphs||[]);
  const legacyState=baseline?.state??null,expected=legacyState?V1_STATE_TO_V2[legacyState]??null:null;
  const timingAvailable=Boolean(baseline?.timingStart&&baseline?.timingEnd)||sections.some(s=>/dasha|தசை/i.test(s.title||''))||Boolean(p?.provenance?.dasha);
  return{
   domain:n.domain,comparable:true,
   v1ChapterAvailable:Boolean(p),v1HasNarrative:paragraphs.length>0,v1ParagraphCount:paragraphs.length,
   v1State:legacyState,v2Direction:n.direction,
   stateAgreement:expected?(expected===n.direction?'agrees':'differs'):'not-available',
   v1TimingAvailable:timingAvailable,
   v1TimingWindow:baseline?.timingStart&&baseline?.timingEnd?{start:baseline.timingStart,end:baseline.timingEnd}:null,
   v2DashaWindowCount:n.timing?.dashaWindowCount??0,v2TransitWindowCount:n.timing?.transitWindowCount??0,
   v1House:baseline?.house??null,v1HouseLord:baseline?.lord??null
  };
 });
 return{mode:'read-only-evidence-and-report-comparison',comparableDomains:comparisons.filter(x=>x.comparable).length,domainsWithStateComparison:comparisons.filter(x=>x.stateAgreement==='agrees'||x.stateAgreement==='differs').length,agreements:comparisons.filter(x=>x.stateAgreement==='agrees').length,differences:comparisons.filter(x=>x.stateAgreement==='differs').length,unmappedDomains:comparisons.filter(x=>!x.comparable).map(x=>x.domain),comparisons,note:'V1 state comes from the supplied V1 evidence object. V1 prose is measured for coverage only; direction is never guessed from prose or translated titles.'};
}
