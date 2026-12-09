/* SMV ASTRO - Deep prediction engine : MARRIAGE report composer (Tamil prose) + HTML renderer. */
(function(root){'use strict';
const NS=root.SMVDeepMarriageV300=root.SMVDeepMarriageV300||{};
const K=()=>NS.core,T=()=>NS.common,B=()=>NS.marriageBank,MM=()=>NS.marriage;
const sub=(s,o)=>String(s).replace(/\{(\w+)\}/g,(m,k)=>o[k]!=null?o[k]:m);

function personSection(R,N,p){
  const C=K(),Tm=T(),Bk=B(),M=p.M,P=M.P,isB=p.role==='bride',sp=isB?'கணவர்':'மனைவி',spG=isB?'கணவரின்':'மனைவியின்',who=isB?'பெண்':'ஆண்';
  const s7=p.seventh,pl=s7.pl,L=Tm.planet(s7.lord),pars=[];
  const kk=p.spec.k[0],kp=P[kk],kName=Tm.planet(kk);
  const st=Bk.SEVENTH_SIGN[s7.sign];
  pars.push(N.para([[`p7a-${p.role}`,
    `${who} ஜாதகத்தில் 7-ஆம் வீடு ${C.RASI[s7.sign]} ஆக அமைவதால் வருங்கால ${sp} ${st[0]} உடையவராக இருப்பார்; ${st[1]}.`,
    `${C.RASI[s7.sign]} ராசியில் அமைந்த 7-ஆம் வீடு ${who} ஜாதகத்தில் ${spG} இயல்பை வரையறுக்கிறது: ${st[0]}; ${st[1]}.`]]));
  pars.push(N.commit(sub(Bk.LORD7_IN[pl.house],{L})));
  const digTxt={exalted:'உச்சம் பெற்று',own:'ஆட்சி பெற்று',moolatrikona:'மூலத்திரிகோணம் பெற்று',friend:'நட்பு வீட்டில்',neutral:'சம வீட்டில்',enemy:'பகை வீட்டில்',debilitated:'நீசம் பெற்று'}[pl.dig.state];
  const savTxt=s7.sav>=30?'நல்ல ஆதரவு':s7.sav>=28?'சராசரிக்கு மேல் சற்று ஆதரவு':s7.sav>=25?'சராசரிக்குச் சற்றுக் குறைவு':'சராசரியைவிடக் குறைவு; திருமண வாழ்வில் முயற்சியும் புரிதலும் கூடுதலாகத் தேவை';
  pars.push(N.para([[`p7b-${p.role}`,
    `7-ஆம் அதிபதி ${L} ${digTxt} ${Tm.hLoc(pl.house)} நிற்கிறார்${pl.sb!=null?` (ஷட்பலம் ${pl.sb}%)`:''}; 7-ஆம் வீட்டுக்கு ${s7.sav} பரல்கள் (சராசரி 28) — ${savTxt}.`,
    `${L} 7-ஆம் அதிபதியாக ${Tm.hLoc(pl.house)} ${digTxt} இருப்பதுடன் ${pl.sb!=null?'ஷட்பலத்தில் '+pl.sb+'% பெற்றுள்ளார்; ':''}அஷ்டகவர்க்கத்தில் 7-ஆம் வீடு ${s7.sav} பரல்களுடன் ${savTxt}.`]]));
  const nodeOcc=s7.occ.filter(x=>x==='Ra'||x==='Ke');
  const aspList=s7.asp.filter(a=>!s7.occ.includes(a));
  const occTxt=s7.occ.map(o=>Bk.OCC7[o]).join(' ');
  const aspTxt=aspList.map(a=>Bk.ASP7[a]).join(' ');
  if(occTxt)pars.push(N.commit(occTxt));
  if(aspTxt)pars.push(N.commit(aspTxt));
  if(!occTxt&&!aspTxt)pars.push(N.commit('7-ஆம் வீட்டில் எந்தக் கிரகமும் அமரவில்லை; எனவே முடிவு முழுக்க அதன் அதிபதியின் நிலையையும் தசா காலத்தையும் சார்ந்தது.'));
  /* karaka */
  const kdig=kp.dig.state,kd9=C.dignityOf(kk,kp.d9);
  pars.push(N.para([[`pk-${p.role}`,
    `${isB?'கணவனைக் குறிக்கும் காரகன் குரு':'மனைவியைக் குறிக்கும் காரகன் சுக்கிரன்'} ${Tm.hLoc(kp.house)} ${kp.dig.label} நிலையில் உள்ளார்${kp.retro&&kk!=='Ra'?' (வக்ரம்)':''}${kp.comb?', சூரியனுக்கு அருகில் அஸ்தங்கமாக':''}; நவாம்சத்தில் ${Tm.RASI_LOC[kp.d9]} (${kd9.label}) இருப்பதால் ${kp.dig.score+kd9.score>=1.4?'காரக பலம் உறுதியாக உள்ளது':kp.dig.score+kd9.score<0?'காரக பலம் குறைவு; துணையுடனான உறவு முயற்சியால் வளர வேண்டியது':'காரக பலம் நடுத்தரமாக உள்ளது'}${p.d9.varg.includes(kk)?'; வர்கோத்தமம் பெற்றிருப்பதால் இது இரட்டிப்பாக உறுதிப்படுகிறது':''}.`,
    `${kName} ${isB?'கணவனுக்கான':'மனைவிக்கான'} இயற்கைக் காரகர்; அவர் ${Tm.hLoc(kp.house)} ${kp.dig.label} நிலையிலும், D9-இல் ${kd9.label} நிலையிலும் இருப்பதால் ${kp.dig.score+kd9.score>=1.4?'இல்லறச் சுகத்துக்கு வலுவான ஆதரவு உண்டு':kp.dig.score+kd9.score<0?'இல்லற நிறைவுக்கு அதிகப் புரிதல் தேவை':'இல்லறப் பலன் மிதமாக இருக்கும்'}.`]]));
  /* DK & UL */
  const dk=P[p.dk],ul=p.ul;
  const ulSecond=ul.mal2.length?`உபபதத்திற்கு 2-ஆம் இடத்தில் ${Tm.planetsTa(ul.mal2)} இருப்பதால் திருமண உறவின் நிலைப்பில் சில சோதனைகள் தோன்றி விலக வாய்ப்பு உண்டு`:ul.ben2.length?`உபபதத்திற்கு 2-ஆம் இடத்தில் ${Tm.planetsTa(ul.ben2)} இருப்பது உறவின் நிலைப்புக்குத் துணை செய்கிறது`:`உபபதத்திற்கு 2-ஆம் இடம் தூய்மையாக இருப்பதால் உறவின் நிலைப்பு பெரும்பாலும் உங்கள் நடத்தையையும் புரிதலையும் சார்ந்தது`;
  pars.push(N.para([[`pdk-${p.role}`,
    `ஜைமினி முறையில் தாரகாரகன் ${Tm.planet(p.dk)}; ${sp} ${Bk.DK[p.dk]} என்பதை இது காட்டுகிறது. அவர் ${Tm.hLoc(dk.house)} (${dk.dig.label}) இருக்கிறார். உபபத லக்னம் ${C.RASI[ul.sign]} (லக்னத்திலிருந்து ${ul.house}-ஆம் இடம்); அதன் அதிபதி ${Tm.planet(ul.lord)} ${ul.lordP.dig.label} நிலையில் உள்ளார்; ${ulSecond}.`,
    `தாரகாரகனாக ${Tm.planet(p.dk)} அமைவதால் ${sp} ${Bk.DK[p.dk]} ஆக இருக்க வாய்ப்புண்டு (D1-இல் ${Tm.hLoc(dk.house)}, ${dk.dig.label}). திருமண உறவைக் காட்டும் உபபத லக்னம் ${C.RASI[ul.sign]}; ${Tm.planet(ul.lord)} ${ul.lordP.dig.label} நிலையில் இருக்கிறார்; ${ulSecond}.`]]));
  /* D9 */
  const d9=p.d9;
  pars.push(N.para([[`pd9-${p.role}`,
    `நவாம்சத்தில் லக்னம் ${C.RASI[d9.lagSign]}, 7-ஆம் வீடு ${C.RASI[d9.h7]}; அதன் அதிபதி ${Tm.planet(d9.lord)} ${Tm.RASI_LOC[d9.lordSign]} (${d9.lordDig.label}) இருக்கிறார்${d9.occ.length?'; அங்கு '+Tm.planetsTa(d9.occ)+(d9.occ.length>1?' உள்ளனர்':' உள்ளார்'):''}. ${d9.lordDig.score>=0.7?'இது திருமண வாழ்வின் பிற்பகுதியில் உறவு வலுப்பெறும் அடையாளம்':d9.lordDig.score<0?'இது உறவின் ஆழ்ந்த பொருத்தத்தில் புரிதல் முயற்சி தேவை என்பதைக் குறிக்கிறது':'இது திருமண வாழ்வு சமநிலையாக அமையும் என்பதைக் குறிக்கிறது'}.`,
    `D9 படத்தில் 7-ஆம் வீடாக ${C.RASI[d9.h7]} வருகிறது; ${Tm.planet(d9.lord)} அங்கே ${d9.lordDig.label} பெற்று ${Tm.RASI_LOC[d9.lordSign]} உள்ளார்${d9.occ.length?'; '+Tm.planetsTa(d9.occ)+(d9.occ.length>1?' இடம்பெறுகின்றனர்':' இடம்பெறுகிறார்'):''}; ${d9.lordDig.score>=0.7?'திருமணத்தின் நீண்ட காலப் பலனுக்கு இது உறுதி':d9.lordDig.score<0?'இல்லறத்தின் நீண்ட காலப் பலனுக்குப் பொறுமை அவசியம்':'இல்லறத்தின் நீண்ட காலப் பலன் மிதமாக உள்ளது'}.`]]));
  /* spouse sketch */
  const work=Bk.SPOUSE_WORK[s7.lord],work2=Bk.SPOUSE_WORK[p.dk];
  const leanTxt={love:'காதல் அல்லது மனப்பொருத்த வழித் திருமணத்துக்கான சான்றுகள் மிகுதியாக உள்ளன',arranged:'பெரியோர் ஏற்பாட்டில் அமையும் திருமணத்துக்கான சான்றுகள் மிகுதியாக உள்ளன',mixed:'ஏற்பாட்டுத் திருமணமும் காதல் வழித் திருமணமும் இரண்டுக்கும் சமமான சான்றுகள் உள்ளன'}[p.lean];
  const reasons=(p.lean==='love'?p.love:p.lean==='arranged'?p.arr:[...p.love.slice(0,1),...p.arr.slice(0,1)]).slice(0,2).join('; ');
  const ageTxt={early:'திருமணம் பொதுவாக இளம் வயதிலேயே (சுமார் 21–27) அமையும் போக்கு காணப்படுகிறது',mid:'திருமணம் சராசரி வயதில் (சுமார் 24–30) அமையும் போக்கு காணப்படுகிறது',late:'திருமணம் சற்றுத் தாமதமாக (சுமார் 28 வயதுக்குப் பிறகு) அமையும் போக்கு காணப்படுகிறது'}[p.age];
  pars.push(N.para([[`psk-${p.role}`,
    `${spG} பணித்துறை ${work} சார்ந்ததாக இருக்கலாம்${work2!==work?'; தாரகாரகன் வழியாக '+work2+' சார்ந்த சாயலும் தெரிகிறது':''}. ${leanTxt}${reasons?' ('+reasons+')':''}. ${ageTxt}.`,
    `வருங்கால ${sp} ${work} சார்ந்த துறையில் இருக்க வாய்ப்புண்டு${work2!==work?'; தாரகாரகன் '+Tm.planet(p.dk)+' '+work2+' சார்ந்த திறனையும் காட்டுகிறார்':''}. ${ageTxt}; ${leanTxt}${reasons?' ('+reasons+')':''}.`]]));
  /* afflictions + kuja */
  const kj=p.kuja;
  const kujaTxt=kj.level===0?'செவ்வாய் தோஷக் குறிப்பு இந்த ஜாதகத்தில் இல்லை.':`செவ்வாய் தோஷக் குறிப்பு உள்ளது (${kj.hits.map(h=>({'லக்னம்':'லக்னத்திலிருந்து','சந்திரன்':'சந்திரனிலிருந்து','சுக்கிரன்':'சுக்கிரனிலிருந்து'}[h.ref])+' '+h.h+'-ஆம் இடம்').join(', ')}; தீவிர நிலை ${kj.level}/3). ${kj.full.length||kj.partial.length?'தணிப்புக் காரணங்கள்: '+[...kj.full,...kj.partial].join('; ')+'. ':''}${kj.agg.length?'கடினத்தன்மையைக் கூட்டுபவை: '+kj.agg.join('; ')+'.':''}`.trim();
  pars.push(N.commit(kujaTxt));
  if(p.afflict.length)pars.push(N.commit(`திருமண வாழ்வில் கவனிக்க வேண்டிய அமைப்புகள்: ${p.afflict.join('; ')}.`));
  return {id:'person-'+p.role,title:isB?'பெண் ஜாதகம் — கணவன் மற்றும் திருமண வாழ்வு':'ஆண் ஜாதகம் — மனைவி மற்றும் திருமண வாழ்வு',paragraphs:pars};
}

function synastrySection(R,N){
  const C=K(),Tm=T(),Bk=B(),S=R.syn,Mb=R.Mb,Mg=R.Mg,pars=[];
  pars.push(N.commit(Bk.MOON_DIST[S.moonDist]));
  const lr=S.lagnaRel;
  const lrTxt=[1,5,9].includes(lr)?'இணக்கமான திரிகோண உறவு':[4,7,10].includes(lr)?'ஒருவரை ஒருவர் நேரடியாக ஈர்க்கும் கேந்திர உறவு':[3,11].includes(lr)?'இணைந்து செயல்படும் உபஜய உறவு':[2,12].includes(lr)?'நெருக்கமும் செலவுப் பொறுப்பும் கலந்த அடுத்தடுத்த உறவு':'சவால்களிலிருந்து கற்கும் 6/8 உறவு';
  pars.push(N.commit(`இருவரின் லக்னங்கள் (பெண் ${C.RASI[Mb.lagSign]}, ஆண் ${C.RASI[Mg.lagSign]}) ${lr}-ஆம் இடத்தில் அமைவதால் இது ${lrTxt}.`));
  pars.push(N.commit(`ஆணின் சந்திரன் பெண்ணின் ஜாதகத்தில் ${S.brideSees.moon}-ஆம் வீட்டில் விழுகிறது: ${Bk.OVERLAY[S.brideSees.moon]}`));
  pars.push(N.commit(`பெண்ணின் சந்திரன் ஆணின் ஜாதகத்தில் ${S.groomSees.moon}-ஆம் வீட்டில் விழுகிறது: ${Bk.OVERLAY[S.groomSees.moon]}`));
  const good=[1,2,4,5,7,9,10,11];
  pars.push(N.commit(`காதல் ரசனையின் காரகர் சுக்கிரன்: ஆணின் சுக்கிரன் பெண்ணின் ${S.brideSees.venus}-ஆம் வீட்டிலும் ${good.includes(S.brideSees.venus)?'(ஆதரவான இடம்)':'(சவாலான இடம்)'}, பெண்ணின் சுக்கிரன் ஆணின் ${S.groomSees.venus}-ஆம் வீட்டிலும் ${good.includes(S.groomSees.venus)?'(ஆதரவான இடம்)':'(சவாலான இடம்)'} விழுகின்றன.`));
  const rel={friend:'இருவரின் 7-ஆம் அதிபதிகளும் ஒருவருக்கொருவர் நண்பர்கள் என்பதால் திருமண நோக்கங்கள் ஒன்றுபடும்',mixed:'இருவரின் 7-ஆம் அதிபதிகளில் ஒருவர் மட்டுமே மற்றவரை நட்பாகக் கருதுவதால் ஒருவர் அதிகம் விட்டுக்கொடுக்க வேண்டியிருக்கும்',neutral:'இருவரின் 7-ஆம் அதிபதிகளும் நடுநிலை உறவில் உள்ளதால் இணக்கம் முயற்சியைப் பொறுத்தது',enemy:'இருவரின் 7-ஆம் அதிபதிகளும் பகை உறவில் உள்ளதால் திருமணத்தைப் பற்றிய எதிர்பார்ப்புகளில் வேறுபாடு எழலாம்'}[S.lords7.rel];
  pars.push(N.commit(`${Tm.planet(S.lords7.b)} (பெண்), ${Tm.planet(S.lords7.g)} (ஆண்) ஆகிய இருவரும் 7-ஆம் அதிபதிகள்; ${rel}.`));
  pars.push(N.commit(`நவாம்ச லக்னங்களுக்கிடையிலான உறவு ${S.d9lagna}-ஆம் இடம் என்பதால் ${[1,5,9,4,7,10].includes(S.d9lagna)?'ஆழ்மன ஒற்றுமை உறுதியாக உள்ளது':[6,8].includes(S.d9lagna)?'ஆழ்மன இணக்கத்தில் வேறுபாடு எழலாம்; பேச்சு வழியே தீர்வு காண வேண்டும்':'ஆழ்மன இணக்கம் சீராக உள்ளது'}.`));
  return {id:'synastry',title:'இருவரின் ஜாதக இணைவு',paragraphs:pars};
}

function doshaSection(R,N){
  const Tm=T(),pb=R.pb,pg=R.pg,pars=[];
  const lv=k=>k.level===0?'தோஷம் இல்லை':`தீவிர நிலை ${k.level}/3${k.fullCancelled?' (முழுத் தணிப்பு உண்டு)':k.mitigated?' (பகுதித் தணிப்பு உண்டு)':''}`;
  pars.push(N.commit(`செவ்வாய் தோஷ நிலை: பெண் — ${lv(pb.kuja)}; ஆண் — ${lv(pg.kuja)}.`));
  pars.push(N.commit(R.ks.balanced?'இருவரின் செவ்வாய் தோஷ நிலை சமநிலையில் இருப்பதால் இது தோஷ சாம்யம் என்ற அளவில் ஏற்கத்தக்கது.':R.ks.severe?'இருவரின் செவ்வாய் தோஷ நிலை குறிப்பிடத்தக்க அளவில் சமமில்லாததால் இது முக்கியமாக ஆராய வேண்டிய அம்சம்; தணிப்புக் காரணங்கள், செவ்வாயின் தசா காலம் ஆகியவற்றை அனுபவம் வாய்ந்த ஜோதிடருடன் பார்க்க வேண்டும்.':'இருவரின் செவ்வாய் தோஷ நிலையில் சிறிய வேறுபாடு உள்ளது; அது தணிப்புக் காரணங்களுடன் ஈடுசெய்யத்தக்கதா என்று பார்க்கலாம்.'));
  pars.push(N.commit(`பாப சாம்யக் கணக்கில் (லக்னம், சந்திரன், சுக்கிரனிலிருந்து 1-2-4-7-8-12 இடங்களில் உள்ள பாப கிரகங்கள்) பெண்ணுக்கு ${pb.papa.pts}, ஆணுக்கு ${pg.papa.pts} புள்ளிகள் வருகின்றன; ${Math.abs(pb.papa.pts-pg.papa.pts)<=0.8?'இரு பக்கமும் ஏறக்குறைய சமம் என்பதால் சமநிலை உள்ளது':'வேறுபாடு உள்ளதால் அதிகப் புள்ளிகள் உள்ளவரிடம் கூடுதல் பொறுமையும் புரிதலும் தேவை'}.`));
  const nodes=[];for(const [k,M,w] of [['Ra',R.Mb,'பெண்'],['Ke',R.Mb,'பெண்'],['Ra',R.Mg,'ஆண்'],['Ke',R.Mg,'ஆண்']])if([1,7].includes(M.P[k].house))nodes.push(`${w} ஜாதகத்தில் ${Tm.planet(k)} ${M.P[k].house===1?'லக்னத்தில்':'7-ஆம் வீட்டில்'}`);
  if(nodes.length)pars.push(N.commit(`ராகு–கேது அச்சு 1/7 வீடுகளைத் தொடுவதால் (${nodes.join('; ')}) உறவில் எதிர்பாராத திருப்பங்களும் தெளிவற்ற கட்டங்களும் வரலாம்; திறந்த உரையாடலே இதற்கு நல்ல தீர்வு.`));
  return {id:'dosha',title:'தோஷ சமநிலை',paragraphs:pars};
}

function dashaSection(R,N){
  const C=K(),Tm=T(),pars=[],ref=R.refMs,YMS=C.YEAR_MS;
  const line=(M,p,w)=>{const cur=C.periodAt(M,ref);if(!cur)return '';const lv=w==='பெண்'?R.jt.now.b:R.jt.now.g;
    const up=lv===2?'திருமண மற்றும் இல்லற விஷயங்களுக்கு ஆதரவான':lv===0?'திருமண விஷயங்களில் மெதுவான அல்லது சோதனையான':'திருமண விஷயங்களில் நடுநிலையான';
    return `${w} ஜாதகத்தில் தற்போது ${Tm.planet(cur.md.lord)} தசை, ${Tm.planet(cur.ad.lord)} புக்தி (${Tm.dateTa(cur.ad.start)} – ${Tm.dateTa(cur.ad.end)}) நடைபெறுகிறது; இது ${up} கட்டம்.`};
  pars.push(N.commit(line(R.Mb,R.pb,'பெண்')));pars.push(N.commit(line(R.Mg,R.pg,'ஆண்')));
  /* sandhi */
  const san=[];for(const a of R.Mb.dasha.tree)for(const b of R.Mg.dasha.tree){const d=Math.abs(a.end-b.end)/86400000;if(a.end>ref-YMS&&a.end<ref+12*YMS&&d<=365)san.push({a,b,d:Math.round(d)})}
  if(san.length)pars.push(N.commit(`தசா சந்தி: ${san.slice(0,2).map(x=>`பெண்ணின் ${Tm.planet(x.a.lord)} தசை ${Tm.dateTa(x.a.end)}, ஆணின் ${Tm.planet(x.b.lord)} தசை ${Tm.dateTa(x.b.end)} முடிவதால் (${x.d} நாட்கள் இடைவெளி)`).join('; ')} இருவருக்கும் ஒரே காலத்தில் வாழ்க்கை மாற்றம் நிகழும்; இது தென்னிந்திய நடைமுறைக் கவனிப்பாகும், கட்டாயத் தடை அல்ல.`));
  else pars.push(N.commit('இருவரின் மகாதசை முடிவுகள் அடுத்த பன்னிரண்டு ஆண்டுகளில் ஒரு வருடத்துக்குள் ஒன்றாக அமையவில்லை; தசா சந்தி சிக்கல் இல்லை.'));
  const lab=['சவாலான காலம்','சீரான காலம்','ஆதரவான காலம்'];
  const rows=R.jt.yearly.map(y=>({year:Tm.dateTa(y.start)+' முதல் 12 மாதம்',bride:lab[y.lb],groom:lab[y.lg],note:y.lb===2&&y.lg===2?'இருவருக்கும் ஆதரவு — முக்கிய முடிவுகளுக்கு ஏற்றது':y.lb===0&&y.lg===0?'இருவருக்கும் சோதனை — பொறுமையும் ஆலோசனையும் தேவை':y.lb===0||y.lg===0?'ஒருவருக்குச் சோதனை — மற்றவர் துணை நிற்க வேண்டும்':y.lb===2||y.lg===2?'ஒருவருக்கு ஆதரவு — அவர் முன்னின்று நடத்தலாம்':'இருவருக்கும் சீரான போக்கு'}));
  return {id:'dasha',title:'இருவரின் தசா–புக்தி இணைவும் ஆண்டு வாரிப் போக்கும்',paragraphs:pars,rows};
}

function timingSection(R,N){
  const C=K(),Tm=T(),pars=[],items=[];
  const rolesOf=(M,p,w)=>{};
  const winTxt=(w,p,who)=>{const f=w.rel,Mx=p.M,spec=p.spec;
    const roles=[];if(f.owns.length)roles.push('7-ஆம் வீட்டின் அதிபதி');if(f.occ)roles.push('7-ஆம் வீட்டில் அமர்ந்தவர்');if(f.asp.length)roles.push('7-ஆம் வீட்டைப் பார்ப்பவர்');if(f.karaka)roles.push('திருமணக் காரகர்');if(f.ownsSec.length)roles.push(f.ownsSec.length===1?f.ownsSec[0]+'-ஆம் வீட்டின் அதிபதி':f.ownsSec.join(', ')+'-ஆம் வீடுகளின் அதிபதி');
    return N.pick(`tw-${who}-${w.md}${w.ad}`,[
      `${Tm.planet(w.md)}–${Tm.planet(w.ad)} புக்தி (${Tm.span(w.start,w.end)}) ${who} ஜாதகத்தில் திருமணத்துக்கு உகந்த காலம்: புக்திநாதன் ${Tm.planet(w.ad)} ${roles.length?roles.slice(0,2).join(', '):Tm.hLoc(p.M.P[w.ad].house)+' இருப்பவர்'}${w.dt>=0.5?'; அப்போது குரு–சனி கோச்சாரமும் 7-ஆம் வீட்டை ஆதரிக்கிறது':''}.`,
      `${who} ஜாதகத்தில் ${Tm.span(w.start,w.end)} நடக்கும் ${Tm.planet(w.md)} தசை, ${Tm.planet(w.ad)} புக்தி வலுவான திருமண வாய்ப்பைத் தருகிறது; ${Tm.planet(w.ad)} ${roles.length?roles.slice(0,2).join(', '):Tm.hLoc(p.M.P[w.ad].house)+' நிற்பவர்'}${w.dt>=0.5?'; கோச்சார குரு–சனி ஆதரவும் இணைகிறது':''}.`,
      `${Tm.planet(w.md)}–${Tm.planet(w.ad)} காலம் (${Tm.span(w.start,w.end)}) ${who} ஜாதகத்தில் முன்னிலை பெறுகிறது; இதில் ${Tm.planet(w.ad)} ${roles.length?roles.slice(0,2).join(', '):Tm.hLoc(p.M.P[w.ad].house)+' இருப்பவர்'} என்பதே முக்கியக் காரணம்${w.dt>=0.5?'; கோச்சாரமும் துணை செய்கிறது':''}.`]);};
  pars.push(N.commit('திருமணக் காலத்தைத் தீர்மானிக்க 7-ஆம் அதிபதி, சுக்கிரன்/குரு, 2-ஆம் அதிபதி ஆகியோரின் தசா–புக்தியையும், குரு–சனி இருவரும் 7-ஆம் வீட்டைத் தொடும் "இரட்டைக் கோச்சார" மாதங்களையும் இணைத்து இருவருக்கும் சேர்த்துக் கணக்கிடப்பட்டுள்ளது. இது துல்லியமான நாள் அல்ல; சாதகமான கட்டங்களைச் சுட்டும் மதிப்பீடு.'));
  const fmt=c=>Tm.span(c.start,c.end);
  if(R.jt.good.length)pars.push(N.commit(`இருவருக்கும் ஒரே நேரத்தில் ஆதரவான காலங்கள்: ${R.jt.good.map(fmt).join('; ')}. திருமண நிச்சயம், முகூர்த்தம், புதிய குடும்பத் தொடக்கம் போன்ற முக்கிய முடிவுகளுக்கு இக்கட்டங்களை முன்னுரிமையாகக் கொள்ளலாம்.`));
  else pars.push(N.commit('அடுத்த ஏழு ஆண்டுகளில் இருவருக்கும் ஒரே நேரத்தில் தெளிவாக ஆதரவு தரும் நீண்ட கட்டம் காணப்படவில்லை; ஒருவரின் ஆதரவான காலத்தைப் பயன்படுத்தி மற்றவர் துணை நிற்கும் அணுகுமுறை பொருந்தும்.'));
  if(R.jt.care.length)pars.push(N.commit(`இருவரில் ஒருவருக்காவது சோதனையான காலங்கள்: ${R.jt.care.map(fmt).join('; ')}. இக்காலத்தில் பெரிய தீர்மானங்களைத் தள்ளிவைத்து, பொறுமையுடன் உரையாடுவது நன்மை தரும்.`));
  const topB=R.wb.slice(0,2),topG=R.wg.slice(0,2);
  topB.forEach(w=>items.push({title:`பெண் ஜாதகம் · ${Tm.planet(w.md)}–${Tm.planet(w.ad)} · ${Tm.span(w.start,w.end)}`,paragraphs:[winTxt(w,R.pb,'பெண்')]}));
  topG.forEach(w=>items.push({title:`ஆண் ஜாதகம் · ${Tm.planet(w.md)}–${Tm.planet(w.ad)} · ${Tm.span(w.start,w.end)}`,paragraphs:[winTxt(w,R.pg,'ஆண்')]}));
  return {id:'timing',title:'திருமணக் காலம் — இருவருக்கும் இணைந்த சாதகக் கட்டங்கள்',paragraphs:pars,items};
}

function lifeSection(R,N){
  const C=K(),Tm=T(),pars=[];
  const kid=(M,w)=>{const l5=M.H[5].lord,p=M.P[l5],j=M.P.Ju;return `${w} ஜாதகத்தில் 5-ஆம் அதிபதி ${Tm.planet(l5)} ${Tm.hLoc(p.house)} (${p.dig.label}); புத்திரக்காரகன் குரு ${Tm.hLoc(j.house)} (${j.dig.label}); 5-ஆம் வீட்டுக்கு ${M.av.sav[M.H[5].sign]} பரல்கள்`};
  const strongK=m=>(m.P[m.H[5].lord].dig.score+m.P.Ju.dig.score>=0.7&&m.av.sav[m.H[5].sign]>=26);
  const mah=R.por.rows.find(r=>r.id==='mahendra').ok;
  pars.push(N.commit(`குழந்தை பாக்கியம்: ${kid(R.Mb,'பெண்')}; ${kid(R.Mg,'ஆண்')}. ${strongK(R.Mb)&&strongK(R.Mg)?'இரு ஜாதகங்களும் சந்ததி வளர்ச்சிக்கு ஆதரவாக உள்ளன':strongK(R.Mb)||strongK(R.Mg)?'ஒரு ஜாதகம் வலுவாக ஆதரிக்கிறது; மற்றதில் புத்திரக் காரகர் தசை காலம் மிக முக்கியம்':'இரு ஜாதகங்களிலும் தசா காலத்துக்கேற்ப நேரம் அமையும் என்பதால் பொறுமையும் மருத்துவ வழிகாட்டலும் துணை செய்யும்'}; மகேந்திரப் பொருத்தம் ${mah?'பொருந்துவதும் இதற்கு ஆதரவு':'பொருந்தாததால் கூடுதல் முயற்சி தேவைப்படலாம்'}${R.por.nadiOk?'':'; நாடி ஒன்றாக இருப்பதால் இதில் கூடுதல் ஆய்வு அவசியம்'}.`));
  const fin=(M,w)=>{const l2=M.H[2].lord,l11=M.H[11].lord;return `${w}: 2-ஆம் அதிபதி ${Tm.planet(l2)} ${Tm.hLoc(M.P[l2].house)}, 11-ஆம் அதிபதி ${Tm.planet(l11)} ${Tm.hLoc(M.P[l11].house)}`};
  pars.push(N.commit(`குடும்ப வருமானம் மற்றும் செல்வ வளர்ச்சி — ${fin(R.Mb,'பெண்')}; ${fin(R.Mg,'ஆண்')}. ${finTail(R)}`));
  const h4=(M,w)=>{const l4=M.H[4].lord;return `${w} ஜாதகத்தில் 4-ஆம் அதிபதி ${Tm.planet(l4)} ${Tm.hLoc(M.P[l4].house)} (${M.P[l4].dig.label})`};
  pars.push(N.commit(`வீடு, மன அமைதி, குடும்ப ஒற்றுமை — ${h4(R.Mb,'பெண்')}; ${h4(R.Mg,'ஆண்')}. ${[R.Mb,R.Mg].every(m=>m.P[m.H[4].lord].dig.score>=0)?'இரு பக்கமும் வீடு-சுகம் சார்ந்த ஆதரவு குறைவின்றி உள்ளது':'ஒரு பக்கம் வீடு-மன அமைதி சார்ந்த ஆதரவு குறைவாக இருப்பதால் தனிக் குடும்ப அமைதிக்குச் சிறிது முயற்சி தேவை'}.`));
  const e8=(M,w)=>{const l=M.H[8].lord,p=M.P[l];return `${w}: 8-ஆம் அதிபதி ${Tm.planet(l)} ${Tm.hLoc(p.house)} (${p.dig.label})`};
  const s8=R.Mb.P[R.Mb.H[8].lord].dig.score+R.Mg.P[R.Mg.H[8].lord].dig.score;
  pars.push(N.commit(`மங்கல ஸ்தானம் மற்றும் புகுந்த வீட்டு உறவு (8-ஆம் வீடு): ${e8(R.Mb,'பெண்')}; ${e8(R.Mg,'ஆண்')}. ${s8>=1.4?'இரு பக்கமும் இந்த ஸ்தானம் வலுவாக இருப்பதால் புகுந்த வீட்டு உறவும் மங்கல நிலைப்பும் ஆதரவாக அமையும்':s8<-0.2?'இந்த ஸ்தானங்கள் பலவீனமாக இருப்பதால் புகுந்த வீட்டு உறவுகளில் பொறுமையும் எல்லைகளைப் பேணுவதும் அவசியம்':'இந்த ஸ்தானங்கள் நடுநிலையில் இருப்பதால் புகுந்த வீட்டு உறவு பரஸ்பர மரியாதையால் இணக்கமாகும்'}.`));
  return {id:'life',title:'திருமணத்துக்குப் பிந்தைய வாழ்வு — குழந்தை, செல்வம், இல்லம்',paragraphs:pars};
}
function finTail(R){const a=R.Mb.av.sav[R.Mb.H[11].sign],b=R.Mg.av.sav[R.Mg.H[11].sign];
  if(a>=28&&b>=28)return `இருவரின் லாப ஸ்தானங்களும் (பரல்கள் ${a}, ${b}) வலுவாக இருப்பதால் இருவரின் உழைப்பும் சேர்ந்து குடும்பச் செல்வத்தைப் பெருக்கும்; செலவுக் கணக்கை வெளிப்படையாகப் பகிர்ந்துகொள்வது நன்மை தரும்.`;
  if(a<26&&b<26)return `இருவரின் லாப ஸ்தானங்களும் (பரல்கள் ${a}, ${b}) சராசரிக்குக் குறைவாக இருப்பதால் செல்வ வளர்ச்சி மெதுவாகவே இருக்கும்; சேமிப்பு, முதலீட்டில் ஒழுங்கு அவசியம்.`;
  return `லாப ஸ்தானப் பரல்கள் பெண்ணுக்கு ${a}, ஆணுக்கு ${b}; வலுவான ஜாதகத்தின் வருமானம் குடும்பத்தின் முக்கிய ஆதாரமாகும், மற்றவர் செலவையும் சேமிப்பையும் நிர்வகிக்கும்போது சமநிலை கிடைக்கும்.`}
function friendlyWord(R){const c=R.syn.lords7.rel;return c==='friend'?'நட்பும் நம்பிக்கையும் நிறைந்த':c==='enemy'?'விட்டுக்கொடுப்பும் தெளிவான எல்லைகளும் தேவைப்படும்':'நடுநிலையான, முயற்சியால் இணக்கமாகும்'}

function guidanceSection(R,N){
  const Tm=T(),pars=[],cau=[],MM=NS.marriage;
  R.ev.ev.filter(e=>e.v<-0.4).forEach(e=>cau.push(e.factor));
  pars.push(N.commit(R.band.k==='best'||R.band.k==='good'?'ஒட்டுமொத்தமாக இந்த இணைவு ஆதரவாக இருக்கிறது; ஆனால் எந்த ஜாதகப் பொருத்தமும் இருவரின் புரிதலுக்கும் முயற்சிக்கும் மாற்றாகாது.':'இந்த இணைவில் சில கவனிக்க வேண்டிய அம்சங்கள் இருப்பதால் முடிவெடுக்கும் முன் அனுபவம் வாய்ந்த ஜோதிடருடன் இருவரின் ஜாதகங்களையும் நேரில் ஆய்வு செய்வது நல்லது.'));
  if(cau.length)pars.push(N.commit(`குறிப்பாகக் கவனிக்க வேண்டியவை: ${cau.join(', ')}. இவற்றுக்கு முன்கூட்டிய உரையாடல், இருவரின் எதிர்பார்ப்புகளை எழுத்தில் பகிர்தல், தேவையானால் குடும்பப் பெரியோரின் வழிகாட்டல் ஆகியவை நடைமுறைத் தீர்வுகள்.`));
  if(R.ks.severe||!R.ks.balanced)pars.push(N.commit('செவ்வாய் தோஷ அமைப்பில் வேறுபாடு இருப்பதால் செவ்வாயின் தசா–புக்தி காலங்களில் வாக்குவாதம், அவசர முடிவு, வாகனம்-உடல்நலம் சார்ந்த கவனத்தைக் கூடுதலாக வைத்திருங்கள்.'));
  pars.push(N.commit('பாரம்பரிய வழிபாட்டில் நம்பிக்கை இருந்தால் குடும்ப தெய்வ வழிபாடும், திருமண நாளுக்குப் பின் இருவரும் சேர்ந்து செய்யும் கோயில் தரிசனமும் மன இணக்கத்தைத் தரும்; இவை துணைச் செயல்கள் மட்டுமே, உரையாடலுக்கும் புரிதலுக்கும் மாற்றல்ல.'));
  /* reliability */
  const mb=R.Mb.sens.find(s=>s.moon),mg=R.Mg.sens.find(s=>s.moon),w=[];
  for(const [m,nm] of [[mb,'பெண்'],[mg,'ஆண்']])if(m.minutes<90)w.push(`${nm} ஜாதகத்தில் சந்திரன் நட்சத்திர எல்லையிலிருந்து ${m.distDeg.toFixed(2)}° (சுமார் ${Math.max(1,Math.round(m.minutes))} நிமிடம்) தொலைவில் உள்ளது`);
  for(const [M,nm] of [[R.Mb,'பெண்'],[R.Mg,'ஆண்']]){const l=M.sens[0];if(l.minutes<10)w.push(`${nm} ஜாதகத்தின் லக்னம் ராசி எல்லைக்கு ${Math.max(1,Math.round(l.minutes))} நிமிட நேரத்துக்குள் உள்ளது`)}
  pars.push(N.commit(w.length?`பிறந்த நேரத் துல்லியம்: ${w.join('; ')}. லக்னம் மாறினால் 7-ஆம் வீடு சார்ந்த பகுதிகளும், சந்திரன் எல்லையில் இருந்தால் பத்துப் பொருத்தமும் மாறும் என்பதால் பிறந்த நேரத்தை மருத்துவமனைப் பதிவுடன் உறுதி செய்வது அவசியம்.`:'இரு ஜாதகங்களிலும் சந்திர நட்சத்திரமும் லக்னமும் எல்லைக்கு மிக அருகில் இல்லாததால் பிறந்த நேரத்தில் சில நிமிட வேறுபாடு இருந்தாலும் பொருத்த முடிவுகள் மாறாது.'));
  pars.push(N.commit('இந்த அறிக்கை விதி அடிப்படையிலான பாரம்பரியக் கணிப்பு; தேதிகள் காலப் போக்கைச் சுட்டுபவை, உறுதியான வாக்குறுதிகள் அல்ல. திருமண முடிவு இருவரின் குணம், குடும்பச் சூழல், விருப்பம் ஆகியவற்றையும் சார்ந்தது.'));
  return {id:'guidance',title:'வழிகாட்டுதலும் கணிப்பின் நம்பகத்தன்மையும்',paragraphs:pars};
}

function generateMarriage(bride,groom,opts){
  opts=opts||{};
  const R=NS.marriage.analyzePair(bride,groom,opts);
  const N=new (T().Narrator)(String(bride.birth&&bride.birth.date)+String(bride.birth&&bride.birth.time)+String(groom.birth&&groom.birth.date)+String(groom.birth&&groom.birth.time));
  const C=K(),Tm=T(),Bk=B(),secs=[];
  /* 1 summary */
  const ev=R.ev.ev,pos=ev.filter(e=>e.v>=0.3).sort((a,b)=>b.v-a.v).slice(0,3),neg=ev.filter(e=>e.v<=-0.4).sort((a,b)=>a.v-b.v).slice(0,3);
  const nb=R.Mb.P.Mo,ng=R.Mg.P.Mo;
  const sum=[N.para([[`ms1`,`இருவரின் ஜாதகங்களையும் ஒன்றாக ஆய்வு செய்தபோது இந்த இணைவு "${R.band.ta}" என்ற நிலையில் அமைகிறது.`,`பத்துப் பொருத்தம், 7-ஆம் வீடு, நவாம்சம், தோஷ சமநிலை, தசா–கோச்சாரம் ஆகியவற்றைச் சேர்த்து மதிப்பிடும்போது இந்த இணைவு "${R.band.ta}" என்ற முடிவைத் தருகிறது.`]]),
    N.commit(`பெண்ணின் ஜன்ம நட்சத்திரம் ${nb.nak} (${nb.pada}-ஆம் பாதம்), ராசி ${C.RASI[nb.sign]}; ஆணின் ஜன்ம நட்சத்திரம் ${ng.nak} (${ng.pada}-ஆம் பாதம்), ராசி ${C.RASI[ng.sign]}. பத்துப் பொருத்தத்தில் ${R.por.score}/10 பொருந்துகிறது.`),
    pos.length?N.commit(`இவ்விணைவுக்குப் பலம் சேர்ப்பவை: ${pos.map(e=>e.factor+' ('+e.note+')').join('; ')}.`):'',
    neg.length?N.commit(`கூடுதல் கவனம் தேவைப்படுபவை: ${neg.map(e=>e.factor+' ('+e.note+')').join('; ')}.`):N.commit('ஏற்கனவே கூறியவற்றைத் தவிர பெரிய எதிர்மறை அம்சங்கள் தெரியவில்லை.')];
  secs.push({id:'summary',title:'பொருத்தச் சுருக்கம்',paragraphs:sum.filter(Boolean),rows:ev.map(e=>({factor:e.factor,note:e.note,effect:e.v>=0.3?'சாதகம்':e.v<=-0.4?'சவால்':'நடுநிலை'}))});
  /* 2 porutham */
  const pt=Bk.PORUTHAM_TEXT,items=R.por.rows.map(r=>{const t=pt[r.id],txt=sub(r.ok?t[1]:t[2],{d:r.d,x:r.x});return {title:`${t[0]} — ${r.ok?'பொருந்தும்':'பொருந்தாது'}${r.x&&r.id!=='dina'?' · '+r.x:''}`,paragraphs:[N.commit(txt)]}});
  const sc=R.por.score,scTxt=sc>=8?'மிக உயர்ந்த பொருத்தம்':sc>=6?'ஏற்கத்தக்க பொருத்தம்':sc===5?'சராசரிப் பொருத்தம்; பிற ஆதாரங்கள் முடிவைத் தீர்மானிக்கும்':'குறைந்த பொருத்தம்; ஜாதகத்தின் பிற பலங்களைக் கூர்ந்து பார்க்க வேண்டும்';
  const critTxt={rajju:'ரஜ்ஜு ஒரே வகையாக வருவது முக்கியத் தோஷக் குறிப்பு',vedha:'வேதைத் தொடர்பு உள்ளது',rasi68:'சந்திர ராசிகள் 6/8 உறவில் உள்ளன',nadi:'நாடி ஒன்றாக உள்ளது'};
  secs.push({id:'porutham',title:`தமிழ்ப் பத்துப் பொருத்தம் — ${sc}/10`,paragraphs:[N.commit(`பத்துப் பொருத்தத்தில் ${sc} பொருந்துகின்றன; இது ${scTxt}.`),R.por.critical.length?N.commit(`முக்கியமாக ஆராய வேண்டியவை: ${R.por.critical.map(c=>critTxt[c]).join('; ')}.`):N.commit('ரஜ்ஜு, வேதை, நாடி, சந்திர ராசி 6/8 ஆகிய முக்கியத் தோஷக் குறிப்புகள் எதுவும் இல்லை.')],items});
  secs.push(personSection(R,N,R.pb));secs.push(personSection(R,N,R.pg));
  secs.push(synastrySection(R,N));secs.push(doshaSection(R,N));secs.push(dashaSection(R,N));secs.push(timingSection(R,N));secs.push(lifeSection(R,N));secs.push(guidanceSection(R,N));
  const texts=[];for(const s of secs){texts.push(...s.paragraphs);for(const it of (s.items||[]))texts.push(...it.paragraphs)}
  return {version:'smv-deep-marriage-v1',domain:'marriage',title:'திருமணப் பொருத்தம் — ஆழ்ந்த ஆய்வு',band:R.band,score:R.ev.total,porutham:R.por.score,sections:secs,audit:T().audit(texts),pair:R};
}

/* ---------- plain text + HTML ---------- */
function toText(rep){
  const L=[rep.title+' — '+rep.band.ta,''];
  for(const s of rep.sections){L.push('■ '+s.title);for(const p of s.paragraphs)L.push(p);
    if(s.id==='summary')for(const r of s.rows)L.push('  • '+r.factor+' — '+r.note+' ['+r.effect+']');
    if(s.id==='dasha')for(const r of s.rows)L.push(`  ${r.year} | பெண்: ${r.bride} | ஆண்: ${r.groom} | ${r.note}`);
    for(const it of (s.items||[])){L.push('  ▸ '+it.title);for(const p of it.paragraphs)L.push('    '+p)}L.push('')}
  return L.join('\n');
}
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function renderMarriageHtml(rep){
  const tb=(rows,cols)=>'<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em"><tr>'+cols.map(c=>'<th style="border:1px solid rgba(128,128,128,.35);padding:4px 6px;text-align:left">'+esc(c[0])+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+cols.map(c=>'<td style="border:1px solid rgba(128,128,128,.35);padding:4px 6px;vertical-align:top">'+esc(r[c[1]])+'</td>').join('')+'</tr>').join('')+'</table></div>';
  let h='<section class="mm-person-result mm-smv-deep" style="line-height:1.7"><h3>SMV ஆழ்ந்த திருமணப் பொருத்த ஆய்வு — '+esc(rep.band.ta)+'</h3><p style="opacity:.75;font-size:.85em">விதி அடிப்படையிலான கணிப்பு (AI அல்ல) · தமிழ் உரை</p>';
  for(const s of rep.sections){
    h+='<details'+(s.id==='summary'?' open':'')+' style="margin:6px 0;border:1px solid rgba(128,128,128,.3);border-radius:8px;padding:4px 8px"><summary style="cursor:pointer;font-weight:600">'+esc(s.title)+'</summary>';
    for(const p of s.paragraphs)h+='<p>'+esc(p)+'</p>';
    if(s.id==='summary')h+=tb(s.rows,[['ஆதாரம்','factor'],['நிலை','note'],['விளைவு','effect']]);
    if(s.id==='dasha')h+=tb(s.rows,[['ஆண்டு','year'],['பெண்','bride'],['ஆண்','groom'],['குறிப்பு','note']]);
    for(const it of (s.items||[])){h+='<details style="margin:4px 0 4px 8px"><summary>'+esc(it.title)+'</summary>';for(const p of it.paragraphs)h+='<p>'+esc(p)+'</p>';h+='</details>'}
    h+='</details>';
  }
  return h+'</section>';
}
NS.generateMarriage=generateMarriage;NS.marriageToText=toText;NS.renderMarriageHtml=renderMarriageHtml;
if(typeof module!=='undefined'&&module.exports)module.exports=NS;
})(typeof globalThis!=='undefined'?globalThis:this);
