/* SMV ASTRO Deep Predictions — native English report source.
   English reports are composed directly from the calculated chart model.
   No Tamil sentence, word or substring translation is used in this file. */
(function(root){
'use strict';
const NS=root.SMVDeepEnglish=root.SMVDeepEnglish||{};
const Deep=root.SMVDeep||{};
const TITLES={
 career:'Career & Employment',jobchange:'Job Change & Relocation',govjob:'Government Job & Authority',
 business:'Business & Self-Employment',tech:'Technology & IT',medprof:'Medicine & Healthcare',
 politics:'Politics & Public Life',teaching:'Teaching, Writing & Speaking',arts:'Arts & Creativity',
 skills:'Skills & Talents',finance:'Money, Income & Savings',invest:'Investments & Speculation',
 expense:'Expenses & Savings',debt:'Debt & Financial Pressure',agri:'Agriculture & Land',
 marriage:'Marriage',spouse:'Spouse Characteristics',love:'Love & Relationships',children:'Children & Childbirth',
 family:'Family',parents:'Parents',father:'Father',mother:'Mother',siblings:'Siblings',
 friends:'Friends & Social Network',education:'Education',highered:'Higher Education & Research',
 exams:'Competitive Examinations',property:'Property & Real Estate',vehicle:'Vehicles',
 inherit:'Ancestral Property & Inheritance',health:'Health',mind:'Mental Well-being',
 personality:'Personality & Character',travel:'Travel',foreign:'Foreign Residence',
 status:'Social Standing',fortune:'Luck & Fortune',spiritual:'Spirituality',
 turning:'Life Turning Points',legal:'Legal Matters & Litigation',doshas:'Dosha Analysis',
 later:'Later Life & Retirement'
};
const SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const NAKSHATRAS=['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishta','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
const PLANETS={Su:'Sun',Mo:'Moon',Ma:'Mars',Me:'Mercury',Ju:'Jupiter',Ve:'Venus',Sa:'Saturn',Ra:'Rahu',Ke:'Ketu'};
const KARAKA={
 Su:'authority, leadership and recognition',Mo:'emotions, care and public response',
 Ma:'drive, courage and decisive action',Me:'learning, communication and analysis',
 Ju:'wisdom, counsel and expansion',Ve:'relationships, comfort and creative expression',
 Sa:'discipline, work and long-term responsibility',Ra:'unconventional paths, technology and foreign links',
 Ke:'research, detachment and inner reflection'
};
const HOUSE_THEMES=[
 '', 'identity, vitality and personal initiative','family, speech, savings and accumulated resources',
 'effort, communication, skills and siblings','home, property, education and emotional foundations',
 'learning, creativity, children and prior merit','competition, service, debts and health routines',
 'marriage, agreements, clients and partnerships','transformation, shared resources, research and uncertainty',
 'higher learning, mentors, father and long-distance fortune','career, responsibility, authority and public contribution',
 'income, networks, gains and long-term goals','expenses, rest, foreign connections and withdrawal'
];
const DIGNITY={exalted:'exalted',debilitated:'debilitated',moolatrikona:'in its Moolatrikona sign',own:'in its own sign',friend:'in a friendly sign',enemy:'in an inimical sign',neutral:'in a neutral sign',node:'as a shadow planet'};
const YOGA_NAMES={
 gajakesari:'Gaja Kesari Yoga',budhaditya:'Budha Aditya Yoga',dharmakarma:'Dharma-Karmadhipati Yoga',
 dharmakarmaSame:'Dharma-Karmadhipati association',raja:'Raja Yoga',rajaSame:'Raja Yoga association',
 vipareeta:'Vipareeta Raja Yoga',parivartana:'Planetary Exchange Yoga',neecha:'Neecha Bhanga Yoga',
 chandramangala:'Chandra-Mangala Yoga',gurumangala:'Guru-Mangala Yoga',ruchaka:'Ruchaka Mahapurusha Yoga',
 bhadra:'Bhadra Mahapurusha Yoga',hamsa:'Hamsa Mahapurusha Yoga',malavya:'Malavya Mahapurusha Yoga',
 shasha:'Shasha Mahapurusha Yoga',amala:'Amala Yoga',lakshmi:'Lakshmi Yoga',dhana:'Dhana Yoga',
 dhanaSame:'Dhana Yoga association',kemadruma:'Kemadruma Yoga',sunapha:'Sunapha Yoga',
 anapha:'Anapha Yoga',durudhara:'Durudhara Yoga',kalasarpa:'Kala Sarpa configuration',punarphoo:'Punarphoo configuration'
};
const VARGAS={1:'D1 Rasi chart',3:'Drekkana (D3)',4:'Chaturthamsa (D4)',7:'Saptamsa (D7)',9:'Navamsa (D9)',10:'Dasamsa (D10)',12:'Dwadasamsa (D12)',16:'Shodasamsa (D16)',24:'Siddhamsa (D24)'};
const VARGA_PURPOSE={3:'siblings, courage and initiative',4:'property, home and fixed assets',7:'children and lineage',9:'marriage, fortune and inner strength',10:'career and public contribution',12:'parents and ancestry',16:'vehicles and comforts',24:'education and learning'};
const DOMAIN={
 career:{noun:'career and employment',good:['documented career applications','skill development','well-defined responsibilities','professional networking'],care:['impulsive resignation','workplace conflict','verbal-only promises','expansion funded by excessive debt']},
 jobchange:{noun:'job change and relocation',good:['targeted job applications','interview preparation','written role negotiations','recognised skill certificates'],care:['resigning before a written offer','relying on verbal promises','emotion-led decisions','signing without reviewing the contract']},
 govjob:{noun:'government service and authority',good:['structured examination preparation','timely applications','interview readiness','documented promotion requests'],care:['middlemen promises','unverified claims','irregular preparation','application-document errors']},
 business:{noun:'business and self-employment',good:['a documented business plan','carefully reviewed partnership terms','measured market expansion','accurate accounts'],care:['excessive borrowing','trust-only agreements','unresolved partner disputes','neglecting financial records']},
 tech:{noun:'technology and IT',good:['technical certification','portfolio development','measured product releases','continuous learning'],care:['unreviewed system changes','overpromising delivery','security shortcuts','rapid expansion without support']},
 medprof:{noun:'medicine and healthcare professions',good:['formal qualifications','supervised clinical experience','careful documentation','continuing professional education'],care:['working beyond safe limits','unverified treatment claims','incomplete records','neglecting personal health']},
 politics:{noun:'politics and public life',good:['service-oriented public engagement','transparent communication','coalition building','consistent local work'],care:['public disputes','unverified statements','personal attacks','avoidable conflicts of interest']},
 teaching:{noun:'teaching, writing and speaking',good:['structured study','publishing useful material','clear lesson planning','public speaking practice'],care:['inconsistent preparation','unverified claims','missed deadlines','scattered commitments']},
 arts:{noun:'arts and creative work',good:['a consistent creative practice','portfolio presentation','collaboration','public showcases'],care:['abandoning work midway','unplanned spending','comparison with peers','unclear ownership agreements']},
 skills:{noun:'skills and talents',good:['structured training','recognised certification','practical workshops','demonstrating specialist ability'],care:['distraction','leaving courses unfinished','unhelpful comparison','shortcuts that weaken fundamentals']},
 finance:{noun:'income, money and savings',good:['regular savings','measured investment planning','income diversification','repaying costly debt'],care:['debt accumulation','speculative decisions','guaranteeing another person’s loan','unplanned luxury spending']},
 invest:{noun:'investments and speculation',good:['diversified holdings','long-term planning','independent due diligence','reviewing risk before committing'],care:['borrowed-money speculation','following rumours','concentrating all funds in one asset','undocumented agreements']},
 expense:{noun:'expenses and savings',good:['a monthly budget','an emergency reserve','reviewing recurring subscriptions','planned charitable giving'],care:['status-driven spending','emotional purchases','unmanaged credit-card balances','unnecessary travel costs']},
 debt:{noun:'debt and financial pressure',good:['restructuring costly debt','negotiating interest terms','a realistic repayment schedule','increasing stable income'],care:['taking new loans to repay old ones','guaranteeing loans casually','speculative investments','hiding account obligations']},
 agri:{noun:'agriculture and land',good:['soil and water planning','modern cultivation methods','documented sales agreements','diversifying suitable crops'],care:['depending on weather alone','high-interest farm borrowing','single-crop concentration','unreviewed middlemen agreements']},
 marriage:{noun:'marriage and marital commitments',good:['family discussions','compatibility consultation','clear expectations','mutual consent'],care:['rushed consent','ignoring serious family concerns','reviving old grievances','judging a match only by money or appearance']},
 spouse:{noun:'spouse characteristics and partnership',good:['mutual understanding','sharing responsibilities','joint financial planning','respectful communication'],care:['comparison with others','public criticism','concealing important matters','ego-driven disputes']},
 love:{noun:'love and relationships',good:['open communication','clarifying expectations','honest family discussion when appropriate','shared plans'],care:['emotion-led commitments','misunderstandings','outside interference','unclear promises']},
 children:{noun:'children and childbirth matters',good:['qualified medical consultation','thoughtful family planning','shared preparation','supportive parenting routines'],care:['untreated stress','rushed medical decisions','unqualified remedial claims','avoiding necessary conversations']},
 family:{noun:'family relationships',good:['regular family time','listening to elders','shared household planning','constructive reconciliation'],care:['arguments over money','accusatory speech','unkept financial promises','ignoring elders’ needs']},
 parents:{noun:'parents and family responsibilities',good:['spending time together','appropriate health appointments','sharing caregiving duties','planned family visits'],care:['letting disagreements escalate','neglecting health concerns','financial arguments','prolonged avoidable distance']},
 father:{noun:'father and the paternal relationship',good:['respectful conversation','sharing responsibilities','appropriate health check-ups','seeking guidance when welcome'],care:['allowing disagreements to harden','neglecting contact','unresolved financial issues','prolonged silence']},
 mother:{noun:'mother and the maternal relationship',good:['quality time','appropriate health care','sharing feelings','family support'],care:['neglecting emotional needs','avoidable distance','limited communication','leaving all responsibilities to one person']},
 siblings:{noun:'siblings and sibling relationships',good:['cooperative projects','sharing support','family unity','transparent financial help'],care:['informal loans without terms','property disputes','unclear verbal agreements','competitive resentment']},
 friends:{noun:'friendships and social networks',good:['reliable friendships','professional networking','shared service','clear mutual expectations'],care:['peer pressure','financial entanglements without terms','gossip','one-sided commitments']},
 education:{noun:'education and academic progress',good:['choosing a suitable subject','consistent study','exam preparation','guidance from qualified teachers'],care:['distraction','last-minute study','unhelpful peer pressure','exam anxiety left unmanaged']},
 highered:{noun:'higher education and research',good:['careful course selection','scholarship applications','research planning','finding a suitable supervisor'],care:['unmanageable education debt','poorly researched course choices','missed application dates','unverified institutions']},
 exams:{noun:'competitive examinations',good:['a daily study schedule','practice tests','systematic revision','healthy exam routines'],care:['last-minute preparation','untreated exam stress','unqualified coaching claims','neglecting exam instructions']},
 property:{noun:'property, land and real estate',good:['title verification','careful construction planning','proper registration','independent legal review'],care:['buying without document checks','excessive housing debt','verbal-only agreements','unresolved co-owner disputes']},
 vehicle:{noun:'vehicles and conveyances',good:['careful vehicle selection','affordable financing','valid insurance','scheduled maintenance'],care:['speeding','overstretching loan capacity','incomplete paperwork','neglecting maintenance']},
 inherit:{noun:'ancestral property and inheritance',good:['document verification','family discussions','independent legal advice','written partition terms'],care:['verbal-only settlements','rushed division','family hostility','missing title records']},
 health:{noun:'health and well-being',good:['routine medical check-ups','balanced food and sleep','appropriate exercise','stress-management practices'],care:['ignoring symptoms','self-medicating without medical advice','excessive workload','chronic sleep loss']},
 mind:{noun:'mental well-being and peace of mind',good:['a stable sleep routine','mindfulness or meditation','trusted conversations','time in nature'],care:['rumination','social isolation','sleep deprivation','unhelpful comparison']},
 personality:{noun:'personality and character',good:['honest self-reflection','using strengths constructively','continuous learning','healthy relationships'],care:['excessive self-criticism','stubbornness','impulsive reactions','persistent self-doubt']},
 travel:{noun:'travel and journeys',good:['advance travel planning','pilgrimage planning when desired','work-related travel preparation','checking documents'],care:['last-minute bookings','missing documents','unplanned travel costs','ignoring health needs']},
 foreign:{noun:'foreign residence and overseas opportunities',good:['visa and document preparation','verified overseas employment','education applications','language development'],care:['relying entirely on agents','document errors','high-interest relocation loans','decisions based only on relatives’ assurances']},
 status:{noun:'social standing and recognition',good:['public service','responsible leadership','community contribution','building a consistent reputation'],care:['ego conflicts','blaming others publicly','status competition','showy spending']},
 fortune:{noun:'fortune, guidance and opportunities',good:['taking qualified guidance','learning from mentors','ethical service','preparing for new opportunities'],care:['relying on luck alone','gambling attitudes','ignoring sound advice','unrealistic expectations']},
 spiritual:{noun:'spirituality and inner development',good:['regular meditation','mantra practice if personally meaningful','pilgrimage planning','voluntary service'],care:['unverified spiritual claims','performative practice','suppressing emotional needs','neglecting ordinary responsibilities']},
 turning:{noun:'major life transitions',good:['thoughtful new beginnings','deep learning','reviewing old habits','measured changes'],care:['irreversible decisions made in haste','rushed investments','secretive agreements','unnecessary isolation']},
 legal:{noun:'legal matters and litigation',good:['qualified legal advice','documented settlement discussions','organised records','choosing a suitable lawyer'],care:['emotional replies','poor document handling','unnecessary hostility','verbal-only settlements']},
 doshas:{noun:'dosha considerations',good:['understanding the calculation','seeking a trusted second opinion','measured traditional observances','keeping perspective'],care:['fear-based decisions','high-cost unverified remedies','superstition-driven choices','postponing important decisions without reason']},
 later:{noun:'later life and retirement',good:['retirement planning','preventive health care','meaningful interests','sharing family responsibilities'],care:['social isolation','unclear financial arrangements','neglecting health','carrying every responsibility alone']}
};
const ORD=['','1st','2nd','3rd','4th','5th','6th','7th','8th','9th','10th','11th','12th'];
const ordinal=h=>ORD[h]||String(h)+'th';
const planet=k=>PLANETS[k]||String(k||'');
const sign=s=>SIGNS[s]||'';
const date=ms=>new Date(ms).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const span=(a,b)=>date(a)+' to '+date(b);
const house=h=>ordinal(h)+' house';
const dignity=p=>DIGNITY[p?.dig?.state]||'in an assessed sign condition';
const join=list=>list.filter(Boolean).join(', ');
const supportBand=idx=>['Very Strong','Strong','Moderate','Needs Careful Handling'][idx]||'Moderate';
function evidenceText(row,M){
 const id=String(row.id||'');
 let m=id.match(/^lord(\d+)$/);
 if(m){const h=Number(m[1]),k=M.H[h].lord,p=M.P[k];return 'The ruler of the '+house(h)+' is '+planet(k)+', placed in the '+house(p.house)+' in '+sign(p.sign)+' ('+dignity(p)+').';}
 m=id.match(/^sav(\d+)$/);
 if(m){const h=Number(m[1]),points=M.av.sav[M.H[h].sign];return 'The '+house(h)+' receives '+points+' Sarvashtakavarga points.';}
 m=id.match(/^occ(\d+)([A-Za-z]+)$/);
 if(m)return planet(m[2])+' occupies the '+house(Number(m[1]))+'.';
 m=id.match(/^asp(\d+)([A-Za-z]+)$/);
 if(m)return planet(m[2])+' casts an aspect on the '+house(Number(m[1]))+'.';
 m=id.match(/^kar([A-Za-z]+)$/);
 if(m){const p=M.P[m[1]];return 'The natural significator '+planet(m[1])+' is placed in the '+house(p.house)+' ('+dignity(p)+').';}
 if(id==='sec')return 'The rulers of the supporting houses provide an additional layer of influence.';
 if(id==='varga')return 'The relevant divisional chart provides corroborating evidence for this area.';
 if(id.startsWith('yoga'))return (YOGA_NAMES[id.slice(4)]||'A relevant planetary combination')+' is part of the chart assessment.';
 return 'This factor is included in the calculated assessment.';
}
function section(id,title,paragraphs){return {id,title,paragraphs:paragraphs.filter(Boolean)};}
function build(input){
 const id=input.id,M=input.M,dom=input.dom,X=input.X,ws=input.ws,dt=input.dt,cv=input.cv,years=input.years||10;
 const info=DOMAIN[id]||{noun:'this area',good:[],care:[]},noun=info.noun,ev=X.ev,primary=dom.h||[],support=dom.h2||[],karakas=dom.k||[];
 const main=primary[0]||1,mainHouse=M.H[main],mainLord=mainHouse.lord,mainLordPos=M.P[mainLord];
 const score=Number(ev.score||0),band=supportBand(ev.band);
 const rowText=ev.rows.map(r=>({id:r.id,w:r.w,pos:r.pos,label:evidenceText(r,M),text:evidenceText(r,M)}));
 const positives=rowText.filter(r=>r.pos).slice(0,3).map(r=>r.text);
 const cautions=rowText.filter(r=>!r.pos).slice(0,3).map(r=>r.text);
 const bestWindows=(ws?.windows||[]).filter(w=>w.end>M.refMs).sort((a,b)=>{
  const rank=x=>x.cls==='peak'?0:x.cls==='steady'?1:2;
  return rank(a)-rank(b)||a.start-b.start;
 }).slice(0,8).sort((a,b)=>a.start-b.start);
 const sections=[];
 const summary=[
  'The primary indicator of '+noun+' is the '+house(main)+' in '+sign(mainHouse.sign)+'. Its ruler, '+planet(mainLord)+', is placed in the '+house(mainLordPos.house)+' in '+sign(mainLordPos.sign)+' ('+dignity(mainLordPos)+').',
  'The calculated support level for '+noun+' is '+band+' (assessment score '+score.toFixed(2)+').',
  positives.length?'Main supporting factors: '+positives.join(' '):'No single supporting factor dominates this assessment.',
  cautions.length?'Factors requiring care: '+cautions.join(' '):'No major adverse factor dominates the selected indicators.'
 ];
 if(bestWindows.length){const next=bestWindows[0];summary.push('One upcoming period to review is '+span(next.start,next.end)+', during the '+planet(next.md)+' major period and '+planet(next.ad)+' sub-period.');}
 sections.push(section('summary','Horoscope Summary',summary));

 const primaryParagraphs=[];
 for(const h of primary){
  const houseData=M.H[h],lord=houseData.lord,p=M.P[lord],occupants=houseData.occ.map(planet),aspects=houseData.aspBy.map(planet);
  primaryParagraphs.push('The '+house(h)+' is in '+sign(houseData.sign)+' and is ruled by '+planet(lord)+'. The ruler is placed in the '+house(p.house)+' in '+sign(p.sign)+' ('+dignity(p)+').');
  primaryParagraphs.push('Its natural themes include '+HOUSE_THEMES[h]+'. '+(occupants.length?'Occupying planets: '+join(occupants)+'.':'There are no planets occupying this house.')+' '+(aspects.length?'Planetary aspects on this house: '+join(aspects)+'.':'No listed planetary aspect falls on this house.'));
 }
 sections.push(section('primary','Primary House Analysis',primaryParagraphs));

 if(support.length){
  const p=[];
  for(const h of support){const data=M.H[h],lord=data.lord,lp=M.P[lord];p.push('The '+house(h)+' supports this topic. It is in '+sign(data.sign)+', ruled by '+planet(lord)+', whose placement is the '+house(lp.house)+' ('+dignity(lp)+'). '+(data.occ.length?'Occupants: '+join(data.occ.map(planet))+'.':'The house is unoccupied.'));}
  sections.push(section('secondary','Supporting Houses',p));
 }

 if(karakas.length){
  const p=karakas.map(k=>{const x=M.P[k];return planet(k)+' is considered a natural significator for '+KARAKA[k]+'. It is placed in the '+house(x.house)+' in '+sign(x.sign)+' ('+dignity(x)+'). '+(x.retro?'It is retrograde. ':'')+(x.comb?'It is combust. ':'')+(x.sb!=null?'Its recorded strength is '+x.sb.toFixed(1)+'%.':'');});
  sections.push(section('karaka','Natural Significators',p));
 }

 const vpair=dom.v||[9,main],vargaNo=vpair[0],vargaHouse=vpair[1],vargaModel=Deep.engine?._h?.varga?.(M,vargaNo);
 if(vargaModel){
  const lagSign=vargaModel.lag,vd=vargaModel.H[vargaHouse],vl=vd?.lord,vlp=vl?vargaModel.P[vl]:null,occupants=vd?.occ||[];
  sections.push(section('varga','Divisional Chart Confirmation',[
   'The '+(VARGAS[vargaNo]||('D'+vargaNo+' divisional chart'))+' is used here to review '+(VARGA_PURPOSE[vargaNo]||noun)+'. Its Ascendant falls in '+sign(lagSign)+'.',
   'The '+house(vargaHouse)+' of this divisional chart falls in '+sign(vd.sign)+' and is ruled by '+planet(vl)+'. '+(vlp?'That ruler occupies the '+house(vlp.house)+' and is '+dignity(vlp)+'.':''),
   occupants.length?'Planets occupying this divisional house: '+join(occupants.map(planet))+'.':'No planet occupies the selected divisional house.',
   'The divisional chart is read as supporting evidence alongside the D1 chart; it is not used in isolation.'
  ]));
 }

 const sav=M.av.sav[mainHouse.sign];
 sections.push(section('ashtakavarga','Ashtakavarga Support',[
  'The '+house(main)+' receives '+sav+' Sarvashtakavarga points. The conventional reference average is 28 points.',
  sav>=30?'This is above the reference average and adds support to the selected house.':sav>=28?'This is close to or slightly above the reference average.':'This is below the reference average, so this house needs more deliberate effort and planning.',
  support.map(h=>ordinal(h)+' house: '+M.av.sav[M.H[h].sign]+' points.').join(' ')
 ]));

 const relevant=Deep.engine?._h?.relevantYogas?.(M,dom)||[];
 const yogaParagraphs=relevant.map(y=>{
  const name=YOGA_NAMES[y.id]||'Relevant planetary combination',planets=join((y.planets||[]).map(planet));
  let text=name+(planets?' involving '+planets:'')+' is present in the chart.';
  if(y.muted)text+=' Its expression may be reduced by the associated weakness or placement.';
  if(y.combust)text+=' Combustion is also recorded for Mercury in this combination.';
  return text;
 });
 if(!yogaParagraphs.length)yogaParagraphs.push('No major yoga directly associated with '+noun+' is identified by the selected rules. The assessment therefore relies more heavily on house strength, significators and timing.');
 sections.push(section('yogas','Relevant Yoga Influences',yogaParagraphs));

 if(bestWindows.length){
  sections.push(section('windows','Dasha and Bhukti Timing',[
   'The following are calculated Vimshottari major-period and sub-period windows within the next '+years+' years. They are potential periods for activity in '+noun+', not guaranteed event dates.',
   ...bestWindows.map(w=>span(w.start,w.end)+' — '+planet(w.md)+' major period / '+planet(w.ad)+' sub-period. Assessment: '+(w.cls==='peak'?'stronger support':w.cls==='care'?'a period requiring care':'a comparatively steady period')+'.')
  ]));
 }else{
  sections.push(section('windows','Dasha and Bhukti Timing',[
   'No qualifying future major-period/sub-period window falls inside the age range selected for '+noun+' during the next '+years+' years. The natal assessment remains available; timing should be reviewed when the relevant life-stage window approaches.'
  ]));
 }

 const cur=Deep.core.periodAt(M,M.refMs);
 if(cur){
  const pds=Deep.timing?.pdList?.(M,cur.md,cur.ad)||[];
  const evaluated=pds.map(p=>({lord:p.lord,start:p.start,end:p.end,score:Deep.timing?.pScore?.(M,cur.ad.lord,p.lord,dom)?.total??0})).sort((a,b)=>b.score-a.score);
  sections.push(section('now','Current Dasha and Bhukti',[
   'At the reference date, the running major period is '+planet(cur.md.lord)+' and the sub-period is '+planet(cur.ad.lord)+' ('+span(cur.ad.start,cur.ad.end)+').',
   evaluated.length?'Among the upcoming sub-sub-periods within this Bhukti, '+planet(evaluated[0].lord)+' has the higher relative score in this area ('+span(evaluated[0].start,evaluated[0].end)+').':'No additional sub-sub-period detail is available for the current period.'
  ]));
 }

 const runs=dt?.runs||[];
 sections.push(section('double','Jupiter and Saturn Double Transit',[
  'This method checks periods when Jupiter and Saturn simultaneously influence the primary house or its ruler. These are transit triggers, not event guarantees.',
  ...(runs.length?runs.slice(0,6).map(r=>span(r.start,r.end)+' — Jupiter in '+sign(r.pts?.[0]?.sj)+' and Saturn in '+sign(r.pts?.[0]?.ss)+'.'):['No sustained simultaneous Jupiter–Saturn activation of the primary house or its ruler was identified within the selected '+years+'-year window.'])
 ]));

 const windows=cv?.windows||[];
 sections.push(section('converge','Dasha and Transit Convergence',[
  'The strongest timing windows are those where a supportive sub-period overlaps a Jupiter–Saturn activation.',
  ...(windows.length?windows.slice(0,4).map(w=>span(w.start,w.end)+' — '+planet(w.md)+' major period and '+planet(w.ad)+' sub-period overlap with the double-transit trigger; this is classified as '+(w.cls==='peak'?'a stronger support window':'a steady support window')+'.'):['No clear overlap between the selected Bhukti windows and the double-transit runs was identified in this forecast interval.'])
 ]));

 const refDate=Deep.core.dateInt(M.refMs),futureTo=M.refMs+Math.min(Number(years)||10,6)*Deep.core.YEAR_MS;
 const currentTransits=['Sa','Ju','Ra','Ke'].map(k=>[k,Deep.core.transitSign(k,refDate)]).filter(x=>x[1]!=null);
 const relevantTransit=[];
 for(const body of ['Sa','Ju']){
  for(const w of Deep.core.transitWindows(body,M.refMs,futureTo)){
   const affects=Deep.timing?.influences?.(body,w.sign,mainHouse.sign)||Deep.timing?.influences?.(body,w.sign,mainLordPos.sign);
   if(affects)relevantTransit.push({body,...w});
  }
 }
 relevantTransit.sort((a,b)=>a.start-b.start);
 sections.push(section('transit','Transit Outlook',[
  currentTransits.length?'At the reference date: '+currentTransits.map(([k,s])=>planet(k)+' in '+sign(s)).join('; ')+'.':'Current sign-level transit data is unavailable.',
  ...(relevantTransit.length?relevantTransit.slice(0,6).map(w=>planet(w.body)+' moves through '+sign(w.sign)+' from '+span(w.start,w.end)+'; this sign activates the primary house or its ruler.'):['No selected Jupiter or Saturn transit window directly activates the primary house or its ruler in the shorter transit review interval.'])
 ]));

 const advice=DOMAIN[id]||{good:[],care:[]};
 const guidance=[
  advice.good.length?'Practical actions to prioritise: '+advice.good.join('; ')+'.':'Prioritise consistent, documented effort in this area.',
  advice.care.length?'Matters to handle carefully: '+advice.care.join('; ')+'.':'Avoid rushed decisions and review important commitments.',
  'The chart indicates tendencies and periods for reflection. It does not guarantee that an event will occur.'
 ];
 if(id==='health'||id==='mind')guidance.push('For persistent symptoms or distress, seek qualified medical or mental-health support; astrology is not a substitute for professional care.');
 if(id==='legal')guidance.push('For an active dispute, rely on a qualified legal professional and the relevant documents.');
 if(id==='finance'||id==='debt'||id==='invest')guidance.push('For consequential financial decisions, use independent financial due diligence and assess affordability.');
 sections.push(section('guidance','Practical Guidance',guidance));

 const lagSensitivity=Math.round(M.sens?.[0]?.minutes||0),divisionPart=30/Math.max(1,vargaNo);
 const position=((M.lagDeg%divisionPart)+divisionPart)%divisionPart;
 const divisionEdge=Math.round(Math.min(position,divisionPart-position)*4);
 sections.push(section('reliability','Method and Birth-Time Sensitivity',[
  'This assessment combines the D1 chart, the relevant divisional chart, Sarvashtakavarga, planetary dignity and strength, Vimshottari periods, and selected Jupiter–Saturn transits.',
  'The Ascendant is approximately '+lagSensitivity+' minutes from its nearest sign boundary. The selected '+(VARGAS[vargaNo]||('D'+vargaNo+' divisional chart'))+' Ascendant is approximately '+divisionEdge+' minutes from its nearest division boundary. A birth-time difference near these boundaries can alter the divisional confirmation.',
  'Astrology is a traditional interpretive framework. Timing windows are not certain event dates or empirically calibrated probabilities.'
 ]));

 const paragraphs=sections.flatMap(s=>s.paragraphs);
 const evidence=rowText.map(r=>({id:r.id,label:r.label,text:r.text,w:r.w,pos:r.pos}));
 return {
  id,title:TITLES[id]||id,noun,band,bandIdx:ev.band,score,evidence,sections,
  audit:Deep.common?.audit?.(paragraphs)||{sentences:paragraphs.length},
  meta:{lagna:sign(M.lagSign),moon:sign(M.P.Mo.sign),nakshatra:NAKSHATRAS[M.P.Mo.nakIdx]||'',refMs:M.refMs,name:M.name}
 };
}
NS.build=build;
NS.titles=TITLES;
NS.nouns=Object.fromEntries(Object.entries(DOMAIN).map(([id,v])=>[id,v.noun]));
NS.signs=SIGNS;
NS.planets=PLANETS;
NS.nakshatras=NAKSHATRAS;
})(typeof window!=='undefined'?window:globalThis);
