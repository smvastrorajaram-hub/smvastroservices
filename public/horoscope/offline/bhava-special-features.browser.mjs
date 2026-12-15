/* Shared Bhava Special Features calculation.
 * Extracted from the existing Website implementation and returns structured data
 * so Website and Native render the same calculation rows without duplicating rules.
 */
const esc = value => String(value ?? '—');
export function buildBhavaSpecialFeatures(d,birthPanchang=null,language='ta'){
    const ta = language !== 'en';
    
    const ps = Array.isArray(d?.planets) ? d.planets : [];
    const enR = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
    const taR = ['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];
    const rmap = {மேஷம்:'Aries',ரிஷபம்:'Taurus',மிதுனம்:'Gemini',கடகம்:'Cancer',சிம்மம்:'Leo',கன்னி:'Virgo',துலாம்:'Libra',விருச்சிகம்:'Scorpio',தனுசு:'Sagittarius',மகரம்:'Capricorn',கும்பம்:'Aquarius',மீனம்:'Pisces'};
    const planetEN={Sun:'Sun',Moon:'Moon',Mars:'Mars',Mercury:'Mercury',Jupiter:'Jupiter',Venus:'Venus',Saturn:'Saturn',Rahu:'Rahu',Ketu:'Ketu',சூரியன்:'Sun',சந்திரன்:'Moon',செவ்வாய்:'Mars',புதன்:'Mercury',குரு:'Jupiter',சுக்கிரன்:'Venus',சனி:'Saturn',ராகு:'Rahu',கேது:'Ketu'};
    const planetTA={Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது'};
    const nakEN=['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishtha','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
    const nakTA=['அஸ்வினி','பரணி','கார்த்திகை','ரோகிணி','மிருகசீரிஷம்','திருவாதிரை','புனர்பூசம்','பூசம்','ஆயில்யம்','மகம்','பூரம்','உத்திரம்','ஹஸ்தம்','சித்திரை','சுவாதி','விசாகம்','அனுஷம்','கேட்டை','மூலம்','பூராடம்','உத்திராடம்','திருவோணம்','அவிட்டம்','சதயம்','பூரட்டாதி','உத்திரட்டாதி','ரேவதி'];
    const nakLordEN=['Ketu','Venus','Sun','Moon','Mars','Rahu','Jupiter','Saturn','Mercury','Ketu','Venus','Sun','Moon','Mars','Rahu','Jupiter','Saturn','Mercury','Ketu','Venus','Sun','Moon','Mars','Rahu','Jupiter','Saturn','Mercury'];
    const lordEN=['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
    const signIndex=r=>{const q=rmap[String(r)]||String(r);return enR.indexOf(q);};
    const canonSign=i=>ta?taR[((i%12)+12)%12]:enR[((i%12)+12)%12];
    const pName=p=>{const en=planetEN[String(p?.name??p??'')];return ta?(planetTA[en]||en||'—'):(en||'—');};
    const pByEN=en=>ps.find(p=>planetEN[String(p?.name||'')]===en);
    const lon=p=>Number(p?.longitude);
    const signOfLon=L=>Number.isFinite(L)?Math.floor((((L%360)+360)%360)/30):-1;
    const nakIndexOfLon=L=>Number.isFinite(L)?Math.max(0,Math.min(26,Math.floor((((L%360)+360)%360)/(360/27)))):-1;
    const nakName=i=>i>=0?(ta?nakTA[i]:nakEN[i]):'—';
    const uniqJoin=a=>[...new Set(a.filter(Boolean))].join(', ')||'—';

    // Pushkara Navamsa is determined from the exact D1 longitude, not by
    // trusting a possibly missing/stale D9 field.  Two 3°20′ zones occur in
    // every sign.  This follows the user's supplied table: Fire→Libra/Sagittarius,
    // Earth→Pisces/Taurus, Air→Pisces/Taurus, Water→Cancer/Virgo.
    const pushZones={
      Aries:[[20,23+20/60,'Libra'],[26+40/60,30,'Sagittarius']],
      Leo:[[20,23+20/60,'Libra'],[26+40/60,30,'Sagittarius']],
      Sagittarius:[[20,23+20/60,'Libra'],[26+40/60,30,'Sagittarius']],
      Taurus:[[6+40/60,10,'Pisces'],[13+20/60,16+40/60,'Taurus']],
      Virgo:[[6+40/60,10,'Pisces'],[13+20/60,16+40/60,'Taurus']],
      Capricorn:[[6+40/60,10,'Pisces'],[13+20/60,16+40/60,'Taurus']],
      Gemini:[[16+40/60,20,'Pisces'],[23+20/60,26+40/60,'Taurus']],
      Libra:[[16+40/60,20,'Pisces'],[23+20/60,26+40/60,'Taurus']],
      Aquarius:[[16+40/60,20,'Pisces'],[23+20/60,26+40/60,'Taurus']],
      Cancer:[[0,3+20/60,'Cancer'],[6+40/60,10,'Virgo']],
      Scorpio:[[0,3+20/60,'Cancer'],[6+40/60,10,'Virgo']],
      Pisces:[[0,3+20/60,'Cancer'],[6+40/60,10,'Virgo']]
    };
    const push=ps.filter(p=>{
      const L=lon(p), si=signOfLon(L); if(si<0)return false;
      const a=enR[si], deg=((L%30)+30)%30; return (pushZones[a]||[]).some(z=>deg>=z[0] && deg<z[1]);
    }).map(p=>{
      const L=lon(p),si=signOfLon(L),deg=((L%30)+30)%30,zone=(pushZones[enR[si]]||[]).find(z=>deg>=z[0]&&deg<z[1]);
      return `${pName(p)} (${zone?.[2]||'—'} Navamsa)`;
    });
    const vargo=ps.filter(p=>{const a=signIndex(p.rasi),b=signIndex(p.navamsa?.rasi);return a>=0&&a===b;}).map(pName);

    // BPHS II Ch.79 v.9: only Mars, Mercury, Jupiter, Venus and Saturn
    // can enter Graha Yuddha; circular geocentric separation must be <= 1 degree.
    // Venus always wins. Among the other four, the northern planet wins over the southern.
    // Same-sign pairs outside the one-degree limit are Yuti only. Overlapping
    // pairwise wars are withheld because BPHS does not specify a multi-war tie-break.
    const tara=['Mars','Mercury','Jupiter','Venus','Saturn'];
    const yuthaPlanets=ps.filter(p=>tara.includes(planetEN[String(p?.name||'')])&&Number.isFinite(lon(p)));
    const yuthaCandidates=[],yuthaUndetermined=[],yuthaYutis=[];
    const yuthaPairKey=row=>[planetEN[String(row.a?.name||'')],planetEN[String(row.b?.name||'')]].sort().join('|');
    for(let i=0;i<yuthaPlanets.length;i++){
      for(let j=i+1;j<yuthaPlanets.length;j++){
        const a=yuthaPlanets[i],b=yuthaPlanets[j],la=((lon(a)%360)+360)%360,lb=((lon(b)%360)+360)%360;
        const separation=Math.abs(((la-lb+540)%360)-180);
        const sa=signOfLon(la),sb=signOfLon(lb),sameSign=sa===sb;
        const place=sameSign?canonSign(sa):`${canonSign(sa)} / ${canonSign(sb)}`;
        if(separation>1+1e-9){
          if(sameSign)yuthaYutis.push(`${place}: ${pName(a)}, ${pName(b)} — ${ta?'யுதி மட்டும்; யுத்தம் இல்லை':'Yuti only; no Yuddha'} (${separation.toFixed(3)}°)`);
          continue;
        }
        let winner=null,loser=null;
        if(planetEN[String(a.name||'')]==='Venus'||planetEN[String(b.name||'')]==='Venus'){
          winner=planetEN[String(a.name||'')]==='Venus'?a:b;loser=winner===a?b:a;
        }else{
          const latA=a.eclipticLatitude,latB=b.eclipticLatitude;
          if(typeof latA==='number'&&Number.isFinite(latA)&&typeof latB==='number'&&Number.isFinite(latB)){
            if(latA>0&&latB<0){winner=a;loser=b;}
            else if(latB>0&&latA<0){winner=b;loser=a;}
          }
        }
        const pair={a,b,separation,place,winner,loser};
        if(winner)yuthaCandidates.push(pair);else yuthaUndetermined.push(pair);
      }
    }
    // Count all within-one-degree pair participation, including pairs whose
    // winner is unknown. Never report a winner if a graha has overlapping wars.
    const yuthaParticipation=new Map();
    for(const pair of [...yuthaCandidates,...yuthaUndetermined]){
      for(const p of [pair.a,pair.b]){
        const name=planetEN[String(p?.name||'')];
        yuthaParticipation.set(name,(yuthaParticipation.get(name)||0)+1);
      }
    }
    const yuthaUnresolved=new Map(yuthaUndetermined.map(pair=>[yuthaPairKey(pair),pair]));
    for(const pair of yuthaCandidates){
      const a=planetEN[String(pair.a?.name||'')],b=planetEN[String(pair.b?.name||'')];
      if((yuthaParticipation.get(a)||0)>1||(yuthaParticipation.get(b)||0)>1)yuthaUnresolved.set(yuthaPairKey(pair),pair);
    }
    const yuthaResolved=yuthaCandidates.filter(pair=>!yuthaUnresolved.has(yuthaPairKey(pair)));
    const yuthaUnresolvedText=[...yuthaUnresolved.values()].map(pair=>`${pair.place}: ${pName(pair.a)} – ${pName(pair.b)} — ${ta?'யுத்தம் பொருந்தும்; வெற்றியாளர் தீர்மானிக்கப்படவில்லை':'War eligible; winner is undetermined under the BPHS pairwise rule'} (${pair.separation.toFixed(3)}°)`);
    const yuthaResolvedText=yuthaResolved.map(pair=>`${pair.place}: ${pName(pair.a)} – ${pName(pair.b)} — ${ta?pName(pair.winner)+' வெற்றி; '+pName(pair.loser)+' தோல்வி':pName(pair.winner)+' wins; '+pName(pair.loser)+' loses'} (${pair.separation.toFixed(3)}°)`);
    const yuthaGroups=[...yuthaYutis,...yuthaUnresolvedText,...yuthaResolvedText];

    // Yogi / Saha Yogi / Ava Yogi: Yoga point = Sun + Moon + 93°20′;
    // Saha Yogi is the Yoga-point sign lord; Ava Yogi is the Nakshatra lord
    // at Yoga point + 186°40′.
    const sun=pByEN('Sun'), moon=pByEN('Moon');
    let yogi='—', sahyogi='—', avayogi='—';
    let yogaPoint=NaN, avayogaPoint=NaN;
    if(Number.isFinite(lon(sun))&&Number.isFinite(lon(moon))){
      yogaPoint=((lon(sun)+lon(moon)+93+20/60)%360+360)%360;
      const yi=nakIndexOfLon(yogaPoint), ys=signOfLon(yogaPoint);
      const avp=((yogaPoint+186+40/60)%360+360)%360, ai=nakIndexOfLon(avp);
      yogi=ta?planetTA[nakLordEN[yi]]:nakLordEN[yi];
      sahyogi=ta?planetTA[lordEN[ys]]:lordEN[ys];
      avayogi=ta?planetTA[nakLordEN[ai]]:nakLordEN[ai];
    }

    // Thithi Shunya (Daghda) Rashis.
    // IMPORTANT: Only Tithi 15 (Purnima) and Tithi 30 (Amavasya)
    // have no Shunya Rasis. Do not treat every unmapped value as Purnima/Amavasya.
    // Dagdha / Thithi Shunya is based on the Tithi at the native's birth
    // date + birth time.  Krishna Paksha 1-14 repeats the same Dagdha-Rasi
    // rule as Shukla Paksha 1-14; only Purnima (15) and Amavasya (30) have none.
    // Sign indexes: Aries=0 ... Pisces=11.
    const tsMap={
      1:[6,9],  // Libra, Capricorn
      2:[8,11], // Sagittarius, Pisces
      3:[4,9],  // Leo, Capricorn
      4:[1,10], // Taurus, Aquarius
      5:[2,5],  // Gemini, Virgo
      6:[0,4],  // Aries, Leo
      7:[3,8],  // Cancer, Sagittarius
      8:[2,5],  // Gemini, Virgo
      9:[4,7],  // Leo, Scorpio
      10:[4,7], // Leo, Scorpio
      11:[8,11],// Sagittarius, Pisces
      12:[6,9], // Libra, Capricorn
      13:[1,4], // Taurus, Leo
      14:[2,5,8,11] // Gemini, Virgo, Sagittarius, Pisces
    };
    const tithiNamesEn=['Pratipada','Dwitiya','Tritiya','Chaturthi','Panchami','Shashthi','Saptami','Ashtami','Navami','Dashami','Ekadashi','Dwadashi','Trayodashi','Chaturdashi','Purnima','Pratipada','Dwitiya','Tritiya','Chaturthi','Panchami','Shashthi','Saptami','Ashtami','Navami','Dashami','Ekadashi','Dwadashi','Trayodashi','Chaturdashi','Amavasya'];
    const tithiNamesTa=['பிரதமை','துவிதியை','திரிதியை','சதுர்த்தி','பஞ்சமி','ஷஷ்டி','சப்தமி','அஷ்டமி','நவமி','தசமி','ஏகாதசி','துவாதசி','திரயோதசி','சதுர்த்தசி','பௌர்ணமி','பிரதமை','துவிதியை','திரிதியை','சதுர்த்தி','பஞ்சமி','ஷஷ்டி','சப்தமி','அஷ்டமி','நவமி','தசமி','ஏகாதசி','துவாதசி','திரயோதசி','சதுர்த்தசி','அமாவாசை'];
    const calcSpecialTithi=(diff,multiplier)=>{
      if(!Number.isFinite(diff)) return null;
      const angle=((diff*multiplier)%360+360)%360;
      const n=Math.min(30,Math.floor(angle/12)+1);
      return {number:n,angle,name:ta?tithiNamesTa[n-1]:tithiNamesEn[n-1],paksha:n<=15?(ta?'சுக்ல பக்ஷம்':'Shukla Paksha'):(ta?'கிருஷ்ண பக்ஷம்':'Krishna Paksha')};
    };
    let tithiNo=0, shunyaSigns=[], baseDiff=NaN;
    if(Number.isFinite(lon(sun))&&Number.isFinite(lon(moon))){
      baseDiff=((lon(moon)-lon(sun))%360+360)%360;
      tithiNo=Math.min(30,Math.floor(baseDiff/12)+1);
    }
    // Use the Panchang calculated for the entered birth date + birth time as
    // the authoritative Tithi. This prevents today's Tithi or a stale value
    // from being used in Bhava Special Features.
    const bpTithi=Number(birthPanchang?.tithi?.number);
    if(Number.isFinite(bpTithi) && bpTithi>=1 && bpTithi<=30) tithiNo=bpTithi;
    // Krishna Paksha Tithis 16-29 correspond to numbered Tithis 1-14 for the
    // Dagdha/Shunya table. Purnima (15) and Amavasya (30) have no Shunya Rasi.
    const dagdhaTithiNo=tithiNo>15&&tithiNo<30?tithiNo-15:tithiNo;
    shunyaSigns=tsMap[dagdhaTithiNo]||[];
    const shunyaPlanets=ps.filter(p=>shunyaSigns.includes(signOfLon(lon(p)))).map(pName);
    const shunyaText=tithiNo?(
      shunyaSigns.length
        ? `${ta?'திதி':'Tithi'} · ${tithiNo>15&&tithiNo<30?(ta?'கிருஷ்ண பக்ஷம்':'Krishna Paksha'):(tithiNo<=15?(ta?'சுக்ல பக்ஷம்':'Shukla Paksha'):'')} · ${ta?'சூன்ய ராசிகள்':'Shunya Rasis'}: ${shunyaSigns.map(canonSign).join(', ')} · ${ta?'உள்ள கிரகங்கள்':'Planets'}: ${uniqJoin(shunyaPlanets)}`
        : (tithiNo===15
            ? (ta?'பௌர்ணமி — திதி சூன்யம் இல்லை':'Purnima — no Thithi Shunya')
            : tithiNo===30
              ? (ta?'அமாவாசை — திதி சூன்யம் இல்லை':'Amavasya — no Thithi Shunya')
              : `${ta?'திதி':'Tithi'} · ${ta?'சூன்ய ராசிகள் இல்லை':'No Shunya Rasis in the configured table'}`
          )
    ):'—';

    // Special tithis used for specific matters:
    // Santana = 5× Moon-Sun arc, Dana/Dhana = 2×, Karma = 10×.
    // Each produces a 1–30 lunar-day number.
    const santanaTithi=calcSpecialTithi(baseDiff,5);
    const danaTithi=calcSpecialTithi(baseDiff,2);
    const karmaTithi=calcSpecialTithi(baseDiff,10);
    const specialTithiText=(x)=>x
      ? `${ta?'திதி':'Tithi'} ${x.number} · ${x.name} · ${x.paksha}`
      : '—';

    // Mudakku is calculated from the natal Sun Nakshatra using the supplied
    // South-Indian Mudakku reference: count Moola from Sun's star, then the
    // same count from Purva Ashadha; Mudakku Rasi is derived from Sagittarius.
    const mudakkuBySunNak={
      'Ashwini':['Purva Phalguni','Leo'],'Bharani':['Magha','Leo'],'Krittika':['Ashlesha','Cancer'],'Rohini':['Pushya','Cancer'],
      'Mrigashira':['Punarvasu','Gemini'],'Ardra':['Ardra','Gemini'],'Punarvasu':['Mrigashira','Taurus'],'Pushya':['Rohini','Taurus'],
      'Ashlesha':['Krittika','Aries'],'Magha':['Bharani','Aries'],'Purva Phalguni':['Ashwini','Aries'],'Uttara Phalguni':['Revati','Pisces'],
      'Hasta':['Uttara Bhadrapada','Pisces'],'Chitra':['Purva Bhadrapada','Aquarius'],'Swati':['Shatabhisha','Aquarius'],'Vishakha':['Dhanishtha','Capricorn'],
      'Anuradha':['Shravana','Capricorn'],'Jyeshtha':['Uttara Ashadha','Sagittarius'],'Mula':['Purva Ashadha','Sagittarius'],'Purva Ashadha':['Mula','Sagittarius'],
      'Uttara Ashadha':['Jyeshtha','Scorpio'],'Shravana':['Anuradha','Scorpio'],'Dhanishtha':['Vishakha','Libra'],'Shatabhisha':['Swati','Libra'],
      'Purva Bhadrapada':['Chitra','Virgo'],'Uttara Bhadrapada':['Hasta','Virgo'],'Revati':['Uttara Phalguni','Leo']
    };
    const sunNakIdx=nakIndexOfLon(lon(sun));
    let sunNak=sunNakIdx>=0?nakEN[sunNakIdx]:'';
    if(sun?.nakshatra){
      const q=String(sun.nakshatra).toLowerCase().replace(/[\s_-]+/g,'');
      const nakAliases={mrigashira:'Mrigashira',mrigashirsha:'Mrigashira',mriga:'Mrigashira',punarvasu:'Punarvasu',pushya:'Pushya',ashlesha:'Ashlesha',magha:'Magha',purvaphalguni:'Purva Phalguni',uttaraphalguni:'Uttara Phalguni',chitra:'Chitra',vishakha:'Vishakha',anuradha:'Anuradha',jyeshtha:'Jyeshtha',mula:'Mula',purvaashadha:'Purva Ashadha',uttaraashadha:'Uttara Ashadha',shravan:'Shravana',shravana:'Shravana',dhanishtha:'Dhanishtha',shatabhisha:'Shatabhisha',purvabhadrapada:'Purva Bhadrapada',uttarabhadrapada:'Uttara Bhadrapada',revati:'Revati'};
      const ix=nakEN.findIndex(n=>q.includes(n.toLowerCase().replace(/\s+/g,'')));
      if(ix>=0)sunNak=nakEN[ix]; else if(nakAliases[q])sunNak=nakAliases[q];
    }
    const md=mudakkuBySunNak[sunNak]||null;
    const mudNak=md?.[0]||'—', mudRasi=md?.[1]||'—';
    const mudNakPlanets=ps.filter(p=>{const ni=nakIndexOfLon(lon(p));return ni>=0&&nakEN[ni]===mudNak;}).map(pName);
    const mudRasiIndex=enR.indexOf(mudRasi);
    const mudRasiPlanets=ps.filter(p=>signOfLon(lon(p))===mudRasiIndex).map(pName);
    const mudRasiText=md?`${ta?taR[enR.indexOf(mudRasi)]:mudRasi} · ${ta?'உள்ள கிரகங்கள்':'Planets'}: ${uniqJoin(mudRasiPlanets)}`:'—';
    const mudNakText=md?`${ta?nakTA[nakEN.indexOf(mudNak)]:mudNak} · ${ta?'உள்ள கிரகங்கள்':'Planets'}: ${uniqJoin(mudNakPlanets)}`:'—';

    const rows=[
      [ta?'புஷ்கர நவாம்சம்':'Pushkara Navamsa',uniqJoin(push)],
      [ta?'வர்க்கோத்தமம்':'Vargottama',uniqJoin(vargo)],
      [ta?'கிரக யுத்தம் / யுதி':'Graha Yutha',yuthaGroups.join(' · ')||(ta?'கிரக யுத்தம் இல்லை':'No Graha Yuddha')],
      [ta?'யோகி':'Yogi',yogi],
      [ta?'சஹ யோகி':'Saha Yogi',sahyogi],
      [ta?'அவ யோகி':'Ava Yogi',avayogi],
      [ta?'சந்தான திதி':'Santana Thithi',specialTithiText(santanaTithi)],
      [ta?'தான திதி':'Dana Thithi',specialTithiText(danaTithi)],
      [ta?'கர்ம திதி':'Karma Thithi',specialTithiText(karmaTithi)],
      // Keep Bhava Special Features intact. Only the Thithi NUMBER is hidden
      // in the Thithi Soonyam result; the section itself must remain visible.
      [ta?'திதி சூன்யம்':'Thithi Soonyam',shunyaText],
      [ta?'முடக்கு ராசி':'Mudakku Rasi',mudRasiText],
      [ta?'முடக்கு நட்சத்திரம்':'Mudakku Nakshatra',mudNakText]
    ];
    return {
      rows: rows.map(([feature, result]) => ({ feature, result })),
      tithiNumber: tithiNo || null,
      shunyaSigns: shunyaSigns.map(canonSign),
      mudakkuNakshatra: mudNak,
      mudakkuRasi: mudRasi,
      method: ta
        ? 'Website-இன் ஏற்கனவே உள்ள Pushkara, Vargottama, Graha Yuddha, Yogi மற்றும் Thithi/Mudakku விதிகள்.'
        : 'Existing Website Pushkara, Vargottama, Graha Yuddha, Yogi and Thithi/Mudakku rules.'
    };
  }

