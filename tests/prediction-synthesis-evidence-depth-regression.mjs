import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const engine=require('../prediction-synthesis.js');
const browserEngine=require('../public/horoscope/prediction-synthesis.js');
const evidenceBuilder=fs.readFileSync(new URL('../public/horoscope/horoscope-predictions.js',import.meta.url),'utf8');
const onlineClient=fs.readFileSync(new URL('../public/horoscope/prediction-online.js',import.meta.url),'utf8');
assert.equal(engine.VERSION,'smv-deterministic-synthesis-v263');
assert.equal(browserEngine.VERSION,engine.VERSION);
assert.ok(evidenceBuilder.includes('relatedHouseEvidence.map(x=>x.lord)'),'all connected-house lords enter the strength/varga evidence set');
assert.ok(evidenceBuilder.includes('relatedHouseEvidence.flatMap(x=>x.occupants||[])'),'all connected-house occupants enter the divisional evidence set');
assert.ok(evidenceBuilder.includes('planetEvidence=testedPlanets.map'),'the evidence builder passes Shadbala ratios');
assert.ok(evidenceBuilder.includes('vargaPlanets=vargaNumber?testedPlanets.map'),'the evidence builder passes divisional planet signs');
assert.ok(onlineClient.includes("HOROSCOPE_VERSION='v263-non-ai'")&&onlineClient.includes('smv-deterministic-synthesis-v263'),'online cache and engine contract is V263');
assert.equal(
  fs.readFileSync(new URL('../prediction-synthesis.js',import.meta.url),'utf8'),
  fs.readFileSync(new URL('../public/horoscope/prediction-synthesis.js',import.meta.url),'utf8'),
  'Render backend and browser fallback must use the same prediction engine source'
);

const makeHouse=(house,lord,lordHouse,state='mixed',occupants=[],supportAspects=[],pressureAspects=[])=>({
  house,lord,lordHouse,state,occupants,supportAspects,pressureAspects,neutralAspects:[],
  rulerCondition:{dignityKnown:true,exalted:false,ownSign:false,moolatrikona:false,debilitated:false,ratio:1.1},
  assessment:{support:0,pressure:0,varga:[]}
});
const houses=[
 makeHouse(1,'Jupiter',6,'mixed'),
 makeHouse(2,'Mars',3,'mixed'),
 makeHouse(3,'Venus',5,'mixed',['Mars']),
 makeHouse(4,'Mercury',5,'mixed'),
 makeHouse(5,'Moon',6,'mixed',['Sun','Mercury','Venus']),
 makeHouse(6,'Sun',5,'mixed',['Moon','Jupiter'],[],['Mars']),
 makeHouse(7,'Mercury',5,'mixed'),
 makeHouse(8,'Venus',5,'mixed'),
 makeHouse(9,'Mars',3,'mixed'),
 makeHouse(10,'Jupiter',6,'mixed',['Rahu'],['Jupiter']),
 makeHouse(11,'Saturn',11,'support',['Saturn']),
 makeHouse(12,'Saturn',11,'mixed')
];
const related=[2,6,10,11].map(h=>houses[h-1]);
const career={
 id:'career',house:10,lord:'Jupiter',lordHouse:6,occupants:['Rahu'],state:'mixed',
 varga:10,vargaStrength:2,vargaAvailable:true,
 events:{en:['career stability and professional responsibility'],ta:['தொழில் நிலைத்தன்மை மற்றும் தொழில்முறை பொறுப்பு']},
 context:{en:'Career context fixture',ta:'தொழில் சூழல் சோதனை'},
 timing:null,
 depth:{
  en:['Career depth: responsibility and skill must develop together.','Career depth: compare role quality and autonomy.','Career depth: avoid treating workload alone as advancement.','Career consequence: build durable skill and authority.','Career consequence: review income quality and time cost.'],
  ta:['தொழில் ஆழம்: பொறுப்பும் திறனும் ஒன்றாக வளர வேண்டும்.','தொழில் ஆழம்: பணி தரத்தையும் சுயாதீனத்தையும் ஒப்பிடுங்கள்.','தொழில் ஆழம்: பணிச்சுமையை மட்டும் முன்னேற்றம் எனக் கருத வேண்டாம்.','தொழில் விளைவு: நிலையான திறனையும் அதிகாரத்தையும் வளர்த்திடுங்கள்.','தொழில் விளைவு: வருமானத் தரத்தையும் நேரச் சுமையையும் மதிப்பிடுங்கள்.']
 },
 relatedHouseEvidence:related.map(h=>({...h})),
 planetEvidence:[
  {planet:'Jupiter',house:6,shadbalaRatio:0.95,signDignity:'other'},
  {planet:'Moon',house:6,shadbalaRatio:1.28,signDignity:'other'},
  {planet:'Mars',house:3,shadbalaRatio:1.47,signDignity:'other'},
  {planet:'Sun',house:5,shadbalaRatio:1.47,signDignity:'other'},
  {planet:'Saturn',house:11,shadbalaRatio:1.32,signDignity:'own-sign',retrograde:true},
  {planet:'Mercury',house:5,shadbalaRatio:0.93,signDignity:'other',retrograde:true,combustion:true}
 ],
 vargaPlanets:[
  {planet:'Jupiter',signTa:'மீனம்',sign:'Pisces',signIndex:11,dignity:2},
  {planet:'Moon',signTa:'விருச்சிகம்',sign:'Scorpio',signIndex:7,dignity:-2},
  {planet:'Rahu',signTa:'மகரம்',sign:'Capricorn',signIndex:9,dignity:0},
  {planet:'Sun',signTa:'கடகம்',sign:'Cancer',signIndex:3,dignity:0},
  {planet:'Saturn',signTa:'மேஷம்',sign:'Aries',signIndex:0,dignity:-2},
  {planet:'Mercury',signTa:'கன்னி',sign:'Virgo',signIndex:5,dignity:2},
  {planet:'Mars',signTa:'மேஷம்',sign:'Aries',signIndex:0,dignity:2}
 ]
};
const evidence={
 referenceDate:'2026-12-08',
 context:{age:34,birthPlace:'Perambalur',work:'other',marital:'unmarried'},
 positions:[],houses,domains:[career],dashas:[],transits:[]
};
const report=engine.synthesize('horoscope',evidence);
const en=report.en.life.find(x=>x.id==='career');
const ta=report.ta.life.find(x=>x.id==='career');
assert.ok(en,'English career chapter exists');
assert.ok(ta,'Tamil career chapter exists');
const enText=en.sections.flatMap(s=>s.paragraphs).join(' ');
const taText=ta.sections.flatMap(s=>s.paragraphs).join(' ');
assert.ok(enText.includes('For career & professional direction, house 10 is ruled by Jupiter, placed in house 6.'),'English primary-house reading is grammatically structured');

// The career result must explain the actual 2/6/10/11 house chain, not only the 10th house.
for(const fragment of ['House 2','Mars','house 3','House 6','Sun','house 5','House 11','Saturn']) {
  assert.ok(enText.includes(fragment),`English career reading includes linked evidence: ${fragment}`);
}
assert.ok(enText.includes('Shadbala ratio 0.95'),'below-threshold 10th lord strength is disclosed');
assert.ok(enText.includes('Shadbala ratio 1.32'),'supporting 11th lord strength is disclosed');
assert.ok(enText.includes('Shadbala ratio 1.47'),'related 2nd-house lord strength is disclosed');
assert.ok(enText.includes('recorded condition: own sign and retrograde'),'D1 own-sign and retrograde qualifiers are disclosed');
assert.ok(enText.includes('recorded condition: retrograde and combust'),'combustion and retrograde qualifiers are disclosed');
assert.ok(en.sections.some(s=>s.title==='D10 divisional-chart planetary cross-check'),'D10 cross-check section is present');
assert.ok(enText.includes('Jupiter is in Pisces; own or exalted sign support'),'D10 Jupiter own-sign support is disclosed');
assert.ok(enText.includes('Moon is in Scorpio; debilitated sign'),'D10 Moon dignity is disclosed');
assert.ok(enText.includes('Rahu is in Capricorn; no special exaltation/own-sign/debilitation status is recorded'),'D10 node position is disclosed without inventing dignity');
assert.ok(enText.includes('Saturn is in Aries; debilitated sign'),'D10 Saturn dignity is disclosed');
assert.ok(enText.includes('Mercury is in Virgo; own or exalted sign support'),'D10 Mercury dignity is disclosed');
assert.ok(enText.includes('Career depth: responsibility and skill'),'domain-specific authored depth is included');
assert.ok(enText.includes('Career consequence: build durable skill'),'domain-specific consequence is included');
assert.ok(taText.includes('2-ஆம் பாவ'),'Tamil related-house chain is present');
assert.ok(taText.includes('Shadbala விகிதம் 0.95'),'Tamil Shadbala evidence is present');
assert.ok(taText.includes('D10-இல் குரு மீனம் ராசியில் உள்ளது'),'Tamil D10 sign names are localized');
assert.ok(taText.includes('ராசி பலநிலை ஆதரவு'),'Tamil divisional terminology is localized');
assert.ok(!taText.includes('dignity'),'English dignity terminology does not leak into Tamil prose');
assert.ok(!taText.includes('Pisces'),'English sign names do not leak into Tamil D10 prose');

// Missing evidence must stay missing: no invented related houses, Shadbala or divisional claims.
const sparse=engine.synthesize('horoscope',{
 referenceDate:'2026-12-08',context:{age:34},positions:[],houses,
 domains:[{id:'career',house:10,lord:'Jupiter',lordHouse:6,occupants:[],state:'mixed',varga:10,vargaAvailable:false,events:{en:[],ta:[]}}],
 dashas:[],transits:[]
});
const sparseCareer=sparse.en.life.find(x=>x.id==='career');
const sparseText=sparseCareer.sections.flatMap(s=>s.paragraphs).join(' ');
assert.ok(!sparseText.includes('Connected-house evidence chain'),'missing cross-house data is not fabricated');
assert.ok(!sparseText.includes('Shadbala ratio'),'missing Shadbala data is not fabricated');
assert.ok(!sparseCareer.sections.some(s=>s.title==='D10 divisional-chart planetary cross-check'),'missing D10 data is not fabricated');
assert.ok(!sparseText.includes('undefined'),'missing values never leak into prose');

// Repeated full sentences across separate domains must appear once, while distinct chart facts remain.
const repeatedEn='A repeated generic sentence should be shown only once in the complete reading.';
const repeatedTa='ஒரே பொதுவான வாக்கியம் முழுப் பலனிலும் ஒருமுறை மட்டுமே வர வேண்டும்.';
const duplicateDomain={...career,id:'finance',house:2,lord:'Mars',lordHouse:3,occupants:[],varga:9,vargaAvailable:true,
 depth:{en:[repeatedEn],ta:[repeatedTa]},events:{en:[],ta:[]},relatedHouseEvidence:related.map(h=>({...h})),
 planetEvidence:career.planetEvidence,vargaPlanets:career.vargaPlanets};
const deduped=engine.synthesize('horoscope',{...evidence,domains:[
 {...career,depth:{en:[repeatedEn],ta:[repeatedTa]}},duplicateDomain
]});
const dedupedEn=deduped.en.life.flatMap(x=>x.paragraphs||[]).join(' ');
const dedupedTa=deduped.ta.life.flatMap(x=>x.paragraphs||[]).join(' ');
assert.equal(dedupedEn.split(repeatedEn).length-1,1,'repeated English sentence is kept once across domains');
assert.equal(dedupedTa.split(repeatedTa).length-1,1,'repeated Tamil sentence is kept once across domains');
assert.ok(dedupedEn.includes('Jupiter in house 6')&&dedupedEn.includes('Saturn in house 11'),
 'distinct planet/house evidence is retained while repeated prose is removed');

// The same evidence architecture must serve other life domains with their own house groups and vargas.
const makeDomain=(id,house,lord,lordHouse,varga,relatedHouses)=>({
 id,house,lord,lordHouse,occupants:houses[house-1].occupants,state:'mixed',
 varga,vargaStrength:0,vargaAvailable:true,events:{en:[],ta:[]},timing:null,
 depth:{en:[`${id} structure paragraph.`,`${id} context paragraph.`,`unused middle paragraph.`,`${id} consequence paragraph.`],
       ta:[`${id} கட்டமைப்பு விளக்கம்.`,`${id} சூழல் விளக்கம்.`,`பயன்படுத்தாத இடை விளக்கம்.`,`${id} நடைமுறை விளைவு.`]},
 relatedHouseEvidence:relatedHouses.map(h=>({...houses[h-1]})),planetEvidence:[],vargaPlanets:[]
});
const otherDomains=[
 makeDomain('marriage',7,'Mercury',5,9,[2,7,8,11]),
 makeDomain('children',5,'Moon',6,7,[2,5,9,11]),
 {...makeDomain('education',5,'Moon',6,9,[2,4,5,9]),vargaStrength:-2},
 makeDomain('business',7,'Mercury',5,10,[2,3,7,10,11])
];
const otherReport=engine.synthesize('horoscope',{...evidence,domains:otherDomains});
for(const d of otherDomains){
 const chapter=otherReport.en.life.find(x=>x.id===d.id);
 assert.ok(chapter,`${d.id} chapter exists`);
 assert.ok(chapter.sections.some(s=>s.title==='Connected-house evidence chain'),`${d.id} uses its connected-house evidence`);
 assert.ok(chapter.sections.some(s=>s.title===`D${d.varga}`),`${d.id} uses its relevant D${d.varga} cross-check`);
 assert.ok(chapter.sections.some(s=>s.title==='Deeper interpretation of this life area'),`${d.id} includes authored depth`);
 assert.ok(!chapter.sections.some(s=>s.title==='Planetary Shadbala evidence'),`${d.id} does not invent missing Shadbala evidence`);
}
console.log('V263 CAREER ENGLISH SAMPLE\n'+enText);
console.log('V263 CAREER TAMIL SAMPLE\n'+taText);
console.log(JSON.stringify({
 pass:true,
 engine:engine.VERSION,
 regressions:9,
 coverage:['2/6/10/11 career chain','related-house lord placements','planet Shadbala thresholds','D10 planet-sign dignity','domain-specific depth/consequences','Tamil and English','missing-evidence fail-closed','browser/backend source parity','marriage/children/education/business pathways']
},null,2));
