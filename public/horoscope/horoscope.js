
/* Tamil Horoscope Generator - V121: server-side astronomical calculation engine. */
(function(){
  const $=id=>document.getElementById(id);
  function requiredBirthUtcOffsetMinutes(){
    const field=document.getElementById('birthUtcOffset');
    const raw=String(field?.value??'').trim();
    const hours=Number(raw);
    if(raw===''||!Number.isFinite(hours)||hours< -14||hours>14)
      throw new RangeError('Birth UTC offset is missing or invalid. Select the birth place and date/time, or enter the exact historical UTC offset.');
    if(field?.dataset?.offsetVerified!=='1')
      throw new RangeError('Birth UTC offset has not been verified for this date and place.');
    return hours*60;
  }
  // Shared shape-normalizer used by both Advanced Analysis and the Phase-4 Dasa renderer.
  // Keep it in the enclosing horoscope module scope; Phase-4 renders in a separate function.
  const arr=v=>Array.isArray(v)?v:(v&&typeof v==='object'?Object.values(v):[]);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Keep full numeric precision in the ephemeris; format only the value shown in the report.
  const formatAyanamsa=v=>{if(v==null||String(v).trim()==='')return '—';const n=Number(v);return Number.isFinite(n)?n.toFixed(6):String(v)};
  const rasiList=['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];
  const rasiIndex=r=>rasiList.indexOf(r);
  const signIcon=['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓'];
  const PLANET_SHORT_TA={'சூரியன்':'சூ','சந்திரன்':'சந்','செவ்வாய்':'செ','புதன்':'பு','குரு':'கு','சுக்கிரன்':'சு','சனி':'ச','ராகு':'ரா','கேது':'கே','லக்னம்':'லக்'};
  const PLANET_SHORT_EN={'சூரியன்':'Su','சந்திரன்':'Mo','செவ்வாய்':'Ma','புதன்':'Me','குரு':'Ju','சுக்கிரன்':'Ve','சனி':'Sa','ராகு':'Ra','கேது':'Ke','லக்னம்':'Asc'};
  function shortPlanetName(name,lang){return (lang==='en'?PLANET_SHORT_EN:PLANET_SHORT_TA)[name]||name;}
  const RASI_SHORT_EN=['Ari','Tau','Gem','Can','Leo','Vir','Lib','Sco','Sag','Cap','Aqu','Pis'];
  const RASI_SHORT_TA=['மே','ரி','மி','க','சி','க','து','வி','த','ம','கு','மீ'];
  function compactRasiName(name,lang){
    const i=rasiIndex(name);
    if(i<0) return name||'';
    return (lang==='en'?RASI_SHORT_EN:RASI_SHORT_TA)[i];
  }
  function getHoroscopeLang(){return document.documentElement.lang==='ta'?'ta':'en';}
  function bhavaPositionLabel(planet){
    const sandhi=planet?.bhavaSandhi;
    if(sandhi){
      const label=getHoroscopeLang()==='en'?'Sandhi':'பாவசந்தி';
      return label+' ('+sandhi.precedingHouse+'/'+sandhi.followingHouse+')';
    }
    return planet?.bhava??'—';
  }
  const EN={
    'மேஷம்':'Aries','ரிஷபம்':'Taurus','மிதுனம்':'Gemini','கடகம்':'Cancer','சிம்மம்':'Leo','கன்னி':'Virgo','துலாம்':'Libra','விருச்சிகம்':'Scorpio','தனுசு':'Sagittarius','மகரம்':'Capricorn','கும்பம்':'Aquarius','மீனம்':'Pisces',
    'கேது':'Ketu','சுக்கிரன்':'Venus','சூரியன்':'Sun','சந்திரன்':'Moon','செவ்வாய்':'Mars','ராகு':'Rahu','குரு':'Jupiter','சனி':'Saturn','புதன்':'Mercury','லக்னம்':'Ascendant',
    'அஸ்வினி':'Ashwini','பரணி':'Bharani','கார்த்திகை':'Krittika','ரோகிணி':'Rohini','மிருகசீரிடம்':'Mrigashira','திருவாதிரை':'Ardra','புனர்பூசம்':'Punarvasu','பூசம்':'Pushya','ஆயில்யம்':'Ashlesha','மகம்':'Magha','பூரம்':'Purva Phalguni','உத்திரம்':'Uttara Phalguni','ஹஸ்தம்':'Hasta','சித்திரை':'Chitra','சுவாதி':'Swati','விசாகம்':'Vishakha','அனுஷம்':'Anuradha','கேட்டை':'Jyeshtha','மூலம்':'Mula','பூராடம்':'Purva Ashadha','உத்திராடம்':'Uttara Ashadha','திருவோணம்':'Shravana','அவிட்டம்':'Dhanishta','சதயம்':'Shatabhisha','பூரட்டாதி':'Purva Bhadrapada','உத்திரட்டாதி':'Uttara Bhadrapada','ரேவதி':'Revati',
    'பாதம்':'Pada','பிறந்த தேதி':'Date of Birth','நேரம்':'Time','பிறந்த இடம்':'Place of Birth','ராசி':'Rasi','நட்சத்திரம்':'Nakshatra','நெடுவரை':'Longitude','சந்திர ராசி':'Moon Rasi','அயனாம்சம்':'Ayanamsa','பாவம்':'Bhava','பாவக':'Bhava','கட்டம்':'Chart','ஆரம்பம்':'Arambha','மத்தியம்':'Madhya','முடிவு':'Antya','ஸ்புடம்':'Sphuta','ஸ்புட ராசி':'Sphuta Rasi','கிரகங்கள்':'Planets','கிரகம்':'Planet','பாகை':'Degree','நவாம்சம்':'Navamsa','நவாம்ச பாதம்':'Navamsa Pada','நவாம்ச நிலைகள்':'Navamsa Positions','பிறப்பு விவரங்கள்':'Birth Details','கிரக நிலைகள்':'Planetary Positions','விம்சோத்தரி தசா':'Vimshottari Dasha','தற்போதைய / அடுத்த தசா':'Current / Next Dasha','அடுத்தது':'Next','அடுத்த புக்தி':'Next Bhukti','அடுத்த அந்தரம்':'Next Antara','மகாதசை':'Mahadasha','புக்தி':'Bhukti','அந்தர்தசை':'Antardasha','அந்தரம்':'Antara','பிரத்யந்தர்தசை':'Pratyantara Dasha','தொடக்கம்':'Start','முடிவு':'End','அடுத்த நிலை தகவல் இல்லை.':'No next-level information.','புக்தி தகவல் இல்லை.':'No Bhukti information.','அந்தர காலங்கள் இல்லை.':'No Antara periods.','9 துணைக் காலங்கள்':'9 sub-periods',
    'தமிழ் ஜாதக கணக்கீடு':'Horoscope Calculation','D-1 ராசி':'Rasi Chart (D-1)','நவாம்ச கட்டம் (D9)':'Navamsa Chart ( D-9)','ஒவ்வொரு கிரகத்தின் D9 நவாம்ச ராசி, லக்ன நவாம்சம் உட்பட.':'D9 Navamsa sign for each planet, including the Navamsa Ascendant.','பாவக கட்டம்':'Bhava Chart','பாவக கட்டம் (Bhava Table)':'Bhava Chart','நவாம்ச நிலைகள்':'Navamsa Positions','குறிப்பு':'Note','ஜாதக கணக்கீட்டு உரை நகலெடுக்கப்பட்டது.':'Horoscope calculation text copied.','நகலெடுக்க முடியவில்லை.':'Unable to copy.','மீட்டமை':'Reset','தமிழில் ஜாதகம் உருவாக்குக':'Create Horoscope in Tamil','தமிழ் ஜாதகம்':'Tamil Horoscope','தமிழ் ஜோதிட வழிகாட்டி':'Tamil Astrology Guide',
    'உங்கள் பெயர்':'Your name','நகரம், மாநிலம்':'City, State','எ.கா. 13.0827':'e.g. 13.0827','எ.கா. 80.2707':'e.g. 80.2707','எ.கா. ரோகிணி':'e.g. Rohini','நட்சத்திரம் (விருப்பம்)':'Nakshatra (Optional)','பெயர்':'Name','பிறந்த தேதி':'Date of Birth','பிறந்த நேரம்':'Birth Time','பிறந்த இடம்':'Birth Place','ராசி':'Rasi',
    'பிறந்த நேரம் சரியாக உள்ளிடவும். உதாரணம்: 22:05 (10:05 PM).':'Enter the birth time correctly. Example: 22:05 (10:05 PM).','பிறந்த தேதி மற்றும் பிறந்த நேரத்தை உள்ளிடவும்.':'Enter the date and time of birth.','முதலில் Birth Place-ல் காட்டப்படும் location suggestion-ஐ தேர்வு செய்யவும். Latitude மற்றும் Longitude தானாக நிரப்பப்படும்.':'First select the location suggestion shown for Birth Place. Latitude and Longitude will be filled automatically.','Birth Place-ஐ தேர்வு செய்யவும்; Latitude மற்றும் Longitude தானாக நிரப்பப்படும்.':'Select the Birth Place; Latitude and Longitude will be filled automatically.',
    'ஒவ்வொரு கிரகமும் தனி வரியில்: ராசி · பாகை · நட்சத்திரம் · பாதம்.':'Each planet is shown on a separate row: Rasi · Degree · Nakshatra · Pada.','மகாதசையை touch செய்தால்':'Tap a Mahadasha to open','புக்தியை touch செய்தால்':'Tap a Bhukti to open','பிறந்த நேர சந்திரனின் நட்சத்திரத்தை அடிப்படையாகக் கொண்ட ஆரம்ப மகாதசா balance':'Initial Mahadasha balance based on the Moon’s birth Nakshatra','ஆண்டுகள்':'years',
    'Phase 2 — மேம்பட்ட கிரக வலிமை':'Phase 2 — Advanced Planetary Strength','நிலை, திசை, காலம், இயக்கம், இயற்கை மற்றும் பார்வை ஆகிய 6 வெளிப்படையான strength indicators.':'Six transparent strength indicators: positional, directional, temporal, motion, natural and aspect strength.','இது ஒரு SMV composite index; பாரம்பரிய Shadbala-வாகக் கருத வேண்டாம்.':'This is an SMV composite index; it should not be treated as classical Shadbala.','ஸ்தானம் / திசை':'Sthana / Dig','காலம் / இயக்கம்':'Kala / Cheshta','இயற்கை / பார்வை':'Naisargika / Drik','மொத்தம்':'Total','Phase 3 — Classical Parashari Shadbala':'Phase 3 — Classical Parashari Shadbala','ஸ்தான பலம்':'Sthana Bala','திக் பலம்':'Dig Bala','கால பலம்':'Kala Bala','சேஷ்டா பலம்':'Cheshta Bala','நைசர்கிக பலம்':'Naisargika Bala','த்ரிக் பலம்':'Drik Bala','தேவையானது':'Required','உச்ச':'Uccha','வர்க':'Saptavargaja','நாதோ':'Nathonnatha','பக்ஷ':'Paksha','அயன':'Ayana','வலிமை':'Strong','தேவையான அளவுக்கு குறைவு':'Below required','குறிப்பு':'Note','Classical-style Shadbala கணக்கீடு':'Classical-style Shadbala calculation','சூரியன் முதல் சனி வரை 7 கிரகங்களுக்கு':'For the seven classical planets from Sun through Saturn','Rahu/Ketu இந்த classical Shadbala total-ல் சேர்க்கப்படவில்லை.':'Rahu/Ketu are excluded from the classical Shadbala total.','இது ஒரு astronomical ephemeris அடிப்படையிலான கணக்கீட்டு layer.':'This is an astronomical ephemeris-based calculation layer.','பாரம்பரிய ஜோதிட பலன்கள் விளக்க/நம்பிக்கை சார்ந்தவை; முக்கிய வாழ்க்கை முடிவுகளுக்கு இதை ஒரே ஆதாரமாக பயன்படுத்த வேண்டாம்.':'Traditional astrology interpretations are belief-based; do not use them as the sole basis for important life decisions.',
    'இங்கு பாவ ஸ்புடம்':'Here Bhava Sphuta'
  };
  // V160: complete English-language cleanup for the English horoscope result.
  // The English result is rendered from the Tamil calculation DOM, so every
  // calculation label/value that can originate in Tamil must be translated.
  Object.assign(EN,{
    'ராசி நிலை':'Rasi Status',
    'கிரக வலிமை & நிலை':'Planetary Strength & Status',
    'கிரக நிலைகள்':'Planetary Positions',
    'கிரகம்':'Planet',
    'கிரகங்கள்':'Planets',
    'பாகை':'Degree',
    'வக்கிரம்':'Retrograde',
    'அஸ்தமனம்':'Combustion',
    'சூரிய தூரம்':'Sun Distance',
    'ஆம்':'Yes',
    'இல்லை':'No',
    'உச்சம்':'Exaltation',
    'நீசம்':'Debilitation',
    'ஆட்சி':'Own Sign',
    'உச்ச ராசி':'Exalted Sign',
    'நீச ராசி':'Debilitated Sign',
    'சுய ராசி':'Own Sign',
    'மூலத்திரிகோணம்':'Moolatrikona',
    'நட்பு':'Friend',
    'பகை':'Enemy',
    'நடுநிலை':'Neutral',
    'ஸ்தானம்':'Sthana',
    'திசை':'Direction',
    'காலம்':'Kala',
    'இயக்கம்':'Cheshta',
    'இயற்கை':'Naisargika',
    'பார்வை':'Drik',
    'கிரக வலிமை':'Planetary Strength',
    'நிலை':'Status',
    'உச்சம்/நீசம்':'Exaltation/Debilitation',
    'பாரம்பரிய':'Classical',
    'சூரியன் முதல் சனி வரை 7 கிரகங்களுக்கு':'For the seven classical planets from Sun through Saturn',
    'ஸ்தான பலம்':'Sthana Bala',
    'திக் பலம்':'Dig Bala',
    'கால பலம்':'Kala Bala',
    'சேஷ்டா பலம்':'Cheshta Bala',
    'நைசர்கிக பலம்':'Naisargika Bala',
    'த்ரிக் பலம்':'Drik Bala',
    'மொத்தம் / தேவையானது':'Total / Required',
    'தேவையான அளவுக்கு குறைவு':'Below Required',
    'வலிமை':'Strong',
    'குறிப்பு':'Note',
    'உச்ச':'Uccha',
    'வர்க':'Saptavargaja',
    'நாதோ':'Nathonnatha',
    'பக்ஷ':'Paksha',
    'அயன':'Ayana',
    'விம்சோத்தரி தசா':'Vimshottari Dasha',
    'மகாதசையை touch செய்தால்':'Tap a Mahadasha to open',
    'புக்தியை touch செய்தால்':'Tap a Bhukti to open',
    'புக்தி / அந்தர்தசை':'Bhukti / Antardasha',
    'அந்தரம்':'Antara',
    'அந்தர காலங்கள் இல்லை.':'No Antara periods.',
    'புக்தி தகவல் இல்லை.':'No Bhukti information.',
    'அடுத்த நிலை தகவல் இல்லை.':'No next-level information.',
    'தொடக்கம்':'Start',
    'முடிவு':'End',
    'ராசி':'Rasi',
    'பாதம்':'Pada',
    'நட்சத்திரம்':'Nakshatra',
    'பிறந்த தேதி':'Date of Birth',
    'பிறந்த நேரம்':'Birth Time',
    'பிறந்த இடம்':'Birth Place',
    'அயனாம்சம்':'Ayanamsa',
    'பாவம்':'Bhava',
    'பாவக':'Bhava',
    'கட்டம்':'Chart',
    'ஆரம்பம்':'Arambha',
    'மத்தியம்':'Madhya',
    'ஸ்புடம்':'Sphuta',
    'முடிவு':'Antya',
    'ஸ்புட ராசி':'Sphuta Rasi',
    'நவாம்ச நிலைகள்':'Navamsa Positions',
    'நவாம்ச பாதம்':'Navamsa Pada',
    'நவாம்சம்':'Navamsa',
    'நவாம்ச கட்டம் (D9)':'Navamsa Chart ( D-9)',
    'பாவக கட்டம்':'Bhava Chart',
    'பாவக கட்டம் (Bhava Table)':'Bhava Chart',
    'ராசி நிலை':'Rasi Status',
    'சூரியன் முதல் சனி வரை':'Sun through Saturn',
    'சுய ராசி மற்றும் மூலத்திரிகோணம்':'own sign and Moolatrikona',
    'அடிப்படை நிலைகள்':'basic status indicators'
  });


  // V28: English Horoscope — remove the remaining Tamil labels/text that
  // can appear in the calculation result, including mobile table headers
  // and Dasha labels. Tamil Horoscope remains unchanged.
  Object.assign(EN,{
    'பாவம்':'Bhava',
    'ஆரம்பம்':'Start',
    'மத்தியம்':'Middle',
    'முடிவு':'End',
    'ராசி':'Rasi',
    'கிரகங்கள்':'Planets',
    'கிரகம்':'Planet',
    'D1 ராசி':'D1 Rasi',
    'D9 நவாம்ச ராசி':'D9 Navamsa Rasi',
    'நவாம்ச ராசி':'Navamsa Rasi',
    'நவாம்ச பாதம்':'Navamsa Pada',
    'பாவக கட்டம்':'Bhava Chart',
    'பாவக':'Bhava',
    'கட்டம்':'Chart',
    'நவாம்ச நிலைகள்':'Navamsa Positions',
    'விம்சோத்தரி தசா':'Vimshottari Dasha',
    'மகாதசை':'Mahadasha',
    'புக்தி':'Bhukti',
    'அந்தர்தசை':'Antardasha',
    'அந்தரம்':'Antara',
    'பிரத்யந்தர்தசை':'Pratyantara Dasha',
    'புக்தி / அந்தர்தசை':'Bhukti / Antardasha',
    'அந்தரம் / பிரத்யந்தரம்':'Antara / Pratyantara',
    'தொடக்கம்':'Start',
    'முடிவு':'End',
    '9 துணைக் காலங்கள்':'9 sub-periods',
    'அடுத்த நிலை தகவல் இல்லை.':'No next-level information.',
    'புக்தி தகவல் இல்லை.':'No Bhukti information.',
    'அந்தர காலங்கள் இல்லை.':'No Antara periods.',
    'திறக்கும்.':'opens.',
    'பிறந்த நேர சந்திரனின் நட்சத்திரத்தை அடிப்படையாகக் கொண்ட ஆரம்ப மகாதசா balance':'Initial Mahadasha balance based on the Moon’s birth Nakshatra',
    'ஆண்டுகள்':'years',
    'சூரியன் முதல் சனி வரை 7 கிரகங்களுக்கு':'For the seven classical planets from Sun through Saturn',
    'இந்த classical Shadbala total-ல் சேர்க்கப்படவில்லை.':'are excluded from the classical Shadbala total.',
    'Phase 3-ல்':'In Phase 3,',
    'ஆறு classical components தனித்தனியாகக் கணக்கிடப்படுகின்றன.':'six classical components are calculated separately.',
    'காலக் கணக்கீட்டில் பயன்படுத்தப்படும் சில':'Some conventions used in time calculation',
    'மற்றும்':'and',
    'ஆகிய':'the',
    'Cheshta/காலக் கணக்கீட்டில் பயன்படுத்தப்படும் சில time/mean-motion conventions lineage-க்கு ஏற்ப மாறக்கூடும்; ஆகவே இதை reference-grade software parity என்று கூறவில்லை.':'Some time/mean-motion conventions used in Cheshta/Kala calculations may vary by lineage; therefore this should not be considered reference-grade software parity.',
    'இது astronomical ephemeris அடிப்படையிலான கணக்கீட்டு layer.':'This is an astronomical ephemeris-based calculation layer.',
    'பாரம்பரிய ஜோதிட பலன்கள் விளக்க/நம்பிக்கை சார்ந்தவை; முக்கிய வாழ்க்கை முடிவுகளுக்கு இதை ஒரே ஆதாரமாக பயன்படுத்த வேண்டாம்.':'Traditional astrology interpretations are belief-based; do not use them as the sole basis for important life decisions.',
    'வக்கிரம்':'Retrograde',
    'அஸ்தமனம்':'Combustion',
    'சூரிய தூரம்':'Sun Distance',
    'ராசி நிலை':'Rasi Status',
    'ஆம்':'Yes',
    'இல்லை':'No',
    'சூரிய தூரம்':'Sun Distance',
    'வலிமை':'Strong',
    'தேவையான அளவுக்கு குறைவு':'Below Required',
    'உச்சம்':'Exaltation',
    'நீசம்':'Debilitation',
    'சுய ராசி':'Own Sign',
    'நட்பு':'Friend',
    'பகை':'Enemy',
    'நடுநிலை':'Neutral',
    'பிறந்த தேதி':'Date of Birth',
    'பிறந்த நேரம்':'Birth Time',
    'பிறந்த இடம்':'Birth Place',
    'நட்சத்திரம்':'Nakshatra',
    'பாதம்':'Pada',
    'அயனாம்சம்':'Ayanamsa',
    'பாகை':'Degree',
    'நெடுவரை':'Longitude',
    'சந்திர ராசி':'Moon Rasi',
    'ஸ்புடம்':'Sphuta',
    'ஸ்புட ராசி':'Sphuta Rasi',
    'நிலை':'Status',
    'கிரக வலிமை & நிலை':'Planetary Strength & Status',
    'ஒவ்வொரு கிரகமும் தனி வரியில்: ராசி · பாகை · நட்சத்திரம் · பாதம்.':'Each planet is shown on a separate row: Rasi · Degree · Nakshatra · Pada.',
    'வக்கிரம், அஸ்தமனம் (Combustion), உச்சம்/நீசம், சுய ராசி மற்றும் மூலத்திரிகோணம் ஆகிய அடிப்படை நிலைகள்.':'Basic status indicators: Retrograde, Combustion, Exaltation/Debilitation, Own Sign and Moolatrikona.',
    'மகாதசையை touch செய்தால்':'Tap a Mahadasha to open',
    'புக்தியை touch செய்தால்':'Tap a Bhukti to open',
    'பிறந்த நேர சந்திரனின் நட்சத்திரத்தை அடிப்படையாகக் கொண்ட ஆரம்ப மகாதசா balance:':'Initial Mahadasha balance based on the Moon’s birth Nakshatra:',
    'குறிப்பு':'Note',
    'சேஷ்டா பலம்':'Cheshta Bala',
    'நைசர்கிக பலம்':'Naisargika Bala',
    'த்ரிக் பலம்':'Drik Bala',
    'ஸ்தான பலம்':'Sthana Bala',
    'திக் பலம்':'Dig Bala',
    'கால பலம்':'Kala Bala',
    'மொத்தம் / தேவையானது':'Total / Required',
    'தேவையானது':'Required',
    'உச்ச':'Uccha',
    'வர்க':'Saptavargaja',
    'நாதோ':'Nathonnatha',
    'பக்ஷ':'Paksha',
    'அயன':'Ayana'
  });

  function fmtDate(v){if(!v)return '—';try{return new Date(v+'T00:00:00').toLocaleDateString(getHoroscopeLang()==='ta'?'ta-IN':'en-IN',{day:'2-digit',month:'long',year:'numeric'});}catch{return v;}}
  function englishTextNode(text){
    let out=String(text||'');
    Object.keys(EN).sort((a,b)=>b.length-a.length).forEach(k=>{out=out.split(k).join(EN[k]);});
    out=out.replace(/(\d+)-ம் பாவம்/g,(_,n)=>{const ord=n==='1'?'1st':n==='2'?'2nd':n==='3'?'3rd':n+'th';return ord+' Bhava';});
    out=out.replace(/பா\.(\d+)/g,'Bhava $1');
    out=out.replace(/உறவு/g,'Rasi Status').replace(/ராசி நிலை/g,'Rasi Status').replace(/வக்கிரம்/g,'Retrograde').replace(/அஸ்தமனம்/g,'Combustion').replace(/சூரிய தூரம்/g,'Sun Distance').replace(/ஆம்/g,'Yes').replace(/இல்லை/g,'No');
    return out;
  }
  window.__smvEnglishTextNode=englishTextNode;
  function applyEnglishToHoroscope(root){
    if(!root)return;
    root.classList.add('english-horoscope');
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    let n; while(n=walker.nextNode()){ if(!n.nodeValue.trim()||n.parentElement?.closest('script,style,.mm-basic-report'))continue; n.nodeValue=englishTextNode(n.nodeValue); }
    root.querySelectorAll('th,button,[aria-label]').forEach(el=>{
      if(el.closest('.mm-basic-report'))return;
      if(el.childNodes.length===1&&el.firstChild.nodeType===3)el.firstChild.nodeValue=englishTextNode(el.firstChild.nodeValue);
      if(el.hasAttribute('aria-label'))el.setAttribute('aria-label',englishTextNode(el.getAttribute('aria-label')));
    });
  }
  function applyHoroscopeLanguage(lang){
    const ta=lang!=='en';
    const heading=document.querySelector('#tamil-horoscope h2');
    const sectionRule=document.querySelector('#tamil-horoscope .home-rule span:nth-child(2)');
    const btn=$('generateTamilHoroscope'), clear=$('clearTamilHoroscope');
    const labels=[...document.querySelectorAll('#tamil-horoscope label b')];
    const texts=ta?['பெயர்','ராசி','பிறந்த தேதி','பிறந்த நேரம்','பிறந்த இடம்','அட்சரேகை (Latitude)','தீர்க்கரேகை (Longitude)','நட்சத்திரம் (விருப்பம்)','தற்போதைய தொழில் நிலை (விருப்பம்)','திருமண நிலை (விருப்பம்)','தற்போதைய வசிப்பிடம் (விருப்பம்)']:['Name','Rasi','Date of Birth','Birth Time','Birth Place','Latitude','Longitude','Nakshatra (Optional)','Current Work Status (Optional)','Marital Status (Optional)','Current Residence (Optional)'];
    labels.forEach((el,i)=>{if(texts[i])el.textContent=texts[i];});
    if(heading)heading.textContent=ta?'தமிழில் ஜாதகம் உருவாக்குக':'Create Horoscope';
    if(sectionRule)sectionRule.textContent=ta?'தமிழ் ஜோதிட வழிகாட்டி':'Horoscope';
    if(btn){
      btn.textContent=window.__smvAdminPaidQuickMode
        ? (ta?'அடிப்படை ஜாதகம் கணிக்க':'Calculate Basic Horoscope')
        : (ta?'தமிழில் ஜாதகம் உருவாக்குக':'Create Horoscope');
    }
    if(clear)clear.textContent=ta?'மீட்டமை':'Reset';
    const fields={tamilAstroName:ta?'உங்கள் பெயர்':'Your name',tamilBirthPlace:ta?'நகரம், மாநிலம்':'City, State',tamilNakshatra:ta?'எ.கா. ரோகிணி':'e.g. Rohini',tamilLat:ta?'எ.கா. 13.0827':'e.g. 13.0827',tamilLon:ta?'எ.கா. 80.2707':'e.g. 80.2707',tamilCurrentResidence:ta?'நகரம், மாநிலம், நாடு':'City, State, Country'};
    Object.entries(fields).forEach(([id,v])=>{const el=$(id);if(el)el.placeholder=v;});
    const workLabels=ta?{'':'குறிப்பிடவில்லை',employed:'வேலை / பணியாளர்',business:'வியாபாரம் / சுயதொழில்',student:'மாணவர்',homemaker:'இல்லத்தரசி / இல்லப் பொறுப்பு',unemployed:'தற்போது வேலை இல்லை',retired:'ஓய்வு',other:'மற்றவை'}:{'':'Not specified',employed:'Job / Employed',business:'Business / Self-employed',student:'Student',homemaker:'Homemaker',unemployed:'Currently not working',retired:'Retired',other:'Other'};
    const maritalLabels=ta?{'':'குறிப்பிடவில்லை',unmarried:'திருமணம் ஆகாதவர்',married:'திருமணமானவர்',separated:'பிரிந்து வாழ்பவர்',divorced:'விவாகரத்து',widowed:'துணையை இழந்தவர்',prefer_not_say:'குறிப்பிட விரும்பவில்லை'}:{'':'Not specified',unmarried:'Unmarried',married:'Married',separated:'Separated',divorced:'Divorced',widowed:'Widowed',prefer_not_say:'Prefer not to say'};
    for(const [id,map] of [['tamilCurrentWork',workLabels],['tamilMaritalStatus',maritalLabels]]){const el=$(id);if(el)[...el.options].forEach(o=>{if(Object.prototype.hasOwnProperty.call(map,o.value))o.textContent=map[o.value];});}
    const r=$('tamilRasi');
    if(r){
      const vals=['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];
      [...r.options].forEach((o,i)=>o.textContent=ta?vals[i]:EN[vals[i]]);
    }
    const result=$('tamilHoroscopeResult');
    if(result){
      if(lang==='en') applyEnglishToHoroscope(result);
      else result.classList.remove('english-horoscope');
    }
    window.__smvApplyHoroscopeLanguage=applyHoroscopeLanguage;
  }
  function degreeOnly(p){
    const lon=Number(p?.longitude);
    if(Number.isFinite(lon)) return `<span class="rasi-degree">${Math.floor((((lon%30)+30)%30))}°</span>`;
    const m=String(p?.degree||'').match(/(\d+)/); return m?`<span class="rasi-degree">${Number(m[1])}°</span>`:'—';
  }
  function fullDms(v){
    const lon=Number(v?.longitude);
    if(Number.isFinite(lon)){ let x=((lon%30)+30)%30,d=Math.floor(x),mf=(x-d)*60,m=Math.floor(mf),sec=Math.round((mf-m)*60); if(sec>=60){sec=0;m++;} if(m>=60){m=0;d++;} return `${d}°${String(m).padStart(2,'0')}'${String(sec).padStart(2,'0')}\"`; }
    const raw=String(v?.degree??'').trim(), nums=raw.match(/\d+(?:\.\d+)?/g)||[];
    if(nums.length>=3)return `${Math.floor(Number(nums[0]))}°${String(Math.floor(Number(nums[1]))).padStart(2,'0')}'${String(Math.round(Number(nums[2]))).padStart(2,'0')}\"`;
    if(nums.length===2)return `${Math.floor(Number(nums[0]))}°${String(Math.round(Number(nums[1]))).padStart(2,'0')}'00\"`;
    return nums.length?`${Math.floor(Number(nums[0]))}°00'00\"`:'—';
  }
  function statusMarks(p){ const s=p?.strength||{}; return `${s.combustion?'<span class="status-combust">(C)</span>':''}${s.retrograde?'<span class="status-retro">(R)</span>':''}`; }
  function planetDisplayName(p,lang){return `${esc(p.name||'—')}${statusMarks(p)}`;}
  function rows(items,lagna,maandi){
    const asc=lagna?{...lagna,name:'லக்னம்',rasi:lagna.rasi,longitude:lagna.longitude,degree:lagna.degree,nakshatra:lagna.nakshatra,pada:lagna.pada,strength:{}}:null;
    const md=maandi?{...maandi,name:'மாந்தி',displayShort:'Md',rasi:maandi.rasi,longitude:maandi.longitude,degree:maandi.degree,nakshatra:maandi.nakshatra,pada:maandi.pada,strength:{}}:null;
    const all=[...(asc?[asc]:[]),...(items||[]),...(md?[md]:[])]; const lang=getHoroscopeLang();
    return all.map(x=>{const isMaandi=['மாந்தி','Maandi','Mandi'].includes(String(x.name||''));const label=isMaandi?esc(lang==='en'?'Maandi':'மாந்தி'):(x.displayShort?esc(lang==='en'?'Maandi':x.displayShort):planetDisplayName(x,lang));return `<tr><td><b>${label}</b></td><td>${esc(x.rasi||'—')}</td><td class="full-degree">${fullDms(x)}</td><td>${esc(x.nakshatra||'—')}</td><td>${x.pada??'—'}</td></tr>`;}).join('');
  }

  function buildBhavaSpecialFeatures(d,birthPanchang=null){
    const ta = getHoroscopeLang() !== 'en';
    const escv = v => esc(String(v ?? '—'));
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
    return `<div class="adv-section bhava-special-features"><h3>🔎 ${ta?'பாவ சிறப்பு அம்சங்கள்':'Bhava Special Features'}</h3><div class="adv-table-wrap"><table class="adv-wide bhava-special-table"><thead><tr><th>${ta?'அம்சம்':'Feature'}</th><th>${ta?'கிரகங்கள் / முடிவு':'Planets / Result'}</th></tr></thead><tbody>${rows.map(r=>`<tr><th>${escv(r[0])}</th><td>${escv(r[1])}</td></tr>`).join('')}</tbody></table></div></div>`;
  }

  function mountBhavaSpecialFeatures(d,birthPanchang,rootId){
    const root=document.getElementById(rootId);
    if(!root) return;
    // Always remove an older instance before mounting the current one.
    root.querySelectorAll('.bhava-special-features').forEach(el=>el.remove());
    const host=root.querySelector('.part1-chart-analysis') || root.querySelector('.smv-advanced-part') || root;
    // buildBhavaSpecialFeatures() returns an HTML STRING, not a DOM Node.
    // appendChild(string) throws TypeError, so the old code silently failed
    // inside loadAdvancedAstrology's catch blocks and the whole module vanished.
    host.insertAdjacentHTML('beforeend', buildBhavaSpecialFeatures(d,birthPanchang));
    const mounted=root.querySelector('.bhava-special-features');
    // If Advanced Analysis has already been organized, ensure this newly
    // mounted section is routed into Part I / Chart Analysis immediately.
    try{
      const advancedBox=root.classList?.contains('advanced-astro-grid')
        ? root
        : (root.querySelector('.advanced-astro-grid') || root.querySelector('.smv-advanced-shell')?.parentElement);
      const route=advancedBox?.__smvRouteAdvancedSections;
      if(typeof route==='function') route();
    }catch(_routeErr){ /* rendering must not fail because of organization */ }
    return mounted;
  }

  // V339: show sign dignity before friendly/enemy relationship. This is a
  // display-layer reconciliation; no longitude, Shadbala or house is altered.
  function smvV339Dignity(p){
    const names={'சூரியன்':'Sun','சந்திரன்':'Moon','செவ்வாய்':'Mars','புதன்':'Mercury','குரு':'Jupiter','சுக்கிரன்':'Venus','சனி':'Saturn'};
    const name=names[p?.name], s=p?.strength||{},lon=Number(p?.longitude);
    const exalt={Sun:0,Moon:1,Mars:9,Mercury:5,Jupiter:3,Venus:11,Saturn:6};
    const owns={Sun:[4],Moon:[3],Mars:[0,7],Mercury:[2,5],Jupiter:[8,11],Venus:[1,6],Saturn:[9,10]};
    const mula={Sun:[4,0,20],Moon:[1,4,30],Mars:[0,0,12],Mercury:[5,15,20],Jupiter:[8,0,10],Venus:[6,0,15],Saturn:[10,0,20]};
    if(name&&Number.isFinite(lon)){
      const sign=Math.floor(((lon%360)+360)%360/30),degree=((lon%30)+30)%30,m=mula[name];
      if(m&&sign===m[0]&&degree>=m[1]&&degree<m[2])return 'மூலத்திரிகோணம்';
      if(sign===exalt[name])return 'உச்சம்';
      if(sign===(exalt[name]+6)%12)return 'நீசம்';
      if(owns[name]?.includes(sign))return 'ஆட்சி';
    }
    return s.exalted?'உச்சம்':s.debilitated?'நீசம்':s.moolatrikona?'மூலத்திரிகோணம்':s.ownSign?'ஆட்சி':s.relationship||'—';
  }
  function smvShadbalaDisplayRows(planets){
    const data=(planets||[]).filter(p=>p?.strength6?.available===true&&p.strength6?.components)
      .map(planet=>{
        const strength=planet.strength6;
        return {planet,strength,components:strength.components||{},
          total:Number.isFinite(strength.totalVirupa)?strength.totalVirupa:null,
          required:Number.isFinite(strength.requiredVirupa)?strength.requiredVirupa:null,
          rankDenominator:Number.isInteger(strength.rankDenominator)?strength.rankDenominator:null};
      });
    const displayRows=data.map(row=>{
      const totalRupa=Number.isFinite(row.strength.totalRupa)?row.strength.totalRupa:
        (row.total===null?null:row.total/60);
      const requiredRupa=row.required===null?null:row.required/60;
      const ratio=totalRupa!==null&&requiredRupa!==null&&requiredRupa>0?totalRupa/requiredRupa:null;
      return {...row,ratio,totalRupa,requiredRupa};
    });
    const ranked=displayRows.slice().sort((a,b)=>(b.ratio??-Infinity)-(a.ratio??-Infinity));
    const ranks=new Map();
    let lastRatio=null,rank=0;
    ranked.forEach((row,index)=>{
      if(row.ratio!==null&&(lastRatio===null||Math.abs(row.ratio-lastRatio)>1e-9))rank=index+1;
      if(row.ratio!==null)ranks.set(row.planet.name,rank);
      lastRatio=row.ratio;
    });
    const order=new Map(['சூரியன்','சந்திரன்','செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி'].map((name,index)=>[name,index]));
    return displayRows.sort((a,b)=>(order.get(a.planet.name)??99)-(order.get(b.planet.name)??99))
      .map(row=>({...row,rank:ranks.get(row.planet.name)??null,
        ratioPercent:row.ratio===null?null:Math.round(row.ratio*100)}));
  }
  function smvShadbalaSubResultHeadings(ta){
    return ta
      ?['கிரகம்','உச்சம்','சப்தவர்க்கஜம்','ஓஜ-யுக்மம்','கேந்திராதி','த்ரேக்காணம்','மொத்த ஸ்தான பலம்','திக் பலம்','நதோன்னதம்','பக்ஷம்','த்ரிபாகம்','அப்தம்','மாஸம்','வாரம்','ஹோரா','அயனம்','மொத்த கால பலம்','சேஷ்டா பலம்','நைசர்கிக பலம்','த்ரிக் பலம்','மொத்த ஷட்பலம்']
      :['Planet','Uchcha','Saptavargaja','Oja-Yugma','Kendradi','Drekkana','Total Sthana Bala','Dig Bala','Natonnata','Paksha','Tribhaga','Abda','Masa','Vara','Hora','Ayana','Total Kala Bala','Cheshta Bala','Naisargika Bala','Drig Bala','Total Shadbala'];
  }
  function smvShadbalaSubResultRows(rows,ta,number){
    const keys=['uccha','saptavargaja','ojayugma','kendradi','drekkana'];
    const kala=['natonnatha','paksha','tribhaga','abda','masa','vara','hora','ayana'];
    return rows.map(row=>{
      const c=row.components||{};
      const sthanaValues=keys.map(key=>c.sthana?.[key]);
      const kalaValues=kala.map(key=>c.kala?.[key]);
      const sum=values=>values.every(Number.isFinite)?values.reduce((total,value)=>total+value,0):null;
      const sthanaTotal=sum(sthanaValues);
      const kalaTotal=sum(kalaValues);
      const totalShadbala=sum([sthanaTotal,c.dig,kalaTotal,c.cheshta,c.naisargika,c.drik]);
      const values=[...sthanaValues,sthanaTotal,c.dig,...kalaValues,kalaTotal,c.cheshta,c.naisargika,c.drik,totalShadbala];
      return '<tr><td><b>'+esc(row.planet.name)+'</b></td>'+values.map((value,index)=>'<td'+([5,15,19].includes(index)?' class="smv-shadbala-total-value"':'')+'>'+number(value)+'</td>').join('')+'</tr>';
    }).join('');
  }
  function render(d){
    const ta=getHoroscopeLang()!=='en';
    const result=$('tamilHoroscopeResult');
    const name=($('tamilAstroName')?.value||'அன்பார்ந்தவர்').trim()||'அன்பார்ந்தவர்';
    const created=new Date().toLocaleDateString('ta-IN',{day:'2-digit',month:'long',year:'numeric'});
    const current=d.planets.find(x=>x.name==='சந்திரன்');
    result.setAttribute('aria-busy','false');
    const shadbalaDisplayRows=smvShadbalaDisplayRows(d.planets);
    const shadbalaTa=getHoroscopeLang()!=='en';
    const shadbalaNumber=(value,digits=1)=>Number.isFinite(value)?value.toFixed(digits):'—';
    const shadbalaHeadings=shadbalaTa
      ?['கிரகம்','ஸ்தான பலம்','திக் பலம்','கால பலம்','சேஷ்டா பலம்','நைசர்கிக பலம்','த்ரிக் பலம்','மொத்த ஷட்பலம் (விரூபம்)','மொத்த ரூபா','தேவையான ரூபா','விகிதம்','தரவரிசை']
      :['Planet','Sthana Bala','Dig Bala','Kala Bala','Cheshta Bala','Naisargika Bala','Drig Bala','Total Shadbala (Virupa)','Total Rupa','Required Rupa','Ratio','Rank'];
    const shadbalaRows=shadbalaDisplayRows.map(row=>{
      const c=row.components;
      return '<tr><td><b>'+esc(row.planet.name)+'</b></td>'+
        '<td>'+shadbalaNumber(c.sthana?.total)+'</td>'+
        '<td>'+shadbalaNumber(c.dig)+'</td>'+
        '<td>'+shadbalaNumber(c.kala?.total)+'</td>'+
        '<td>'+shadbalaNumber(c.cheshta)+'</td>'+
        '<td>'+shadbalaNumber(c.naisargika)+'</td>'+
        '<td>'+shadbalaNumber(c.drik)+'</td>'+
        '<td><b>'+shadbalaNumber(row.total)+'</b></td>'+
        '<td>'+shadbalaNumber(row.totalRupa,3)+'</td>'+
        '<td>'+shadbalaNumber(row.requiredRupa,2)+'</td>'+
        '<td>'+shadbalaNumber(row.ratio,2)+'</td>'+
        '<td>'+(row.rank===null?'—':row.rank+' / '+(row.rankDenominator??shadbalaDisplayRows.length))+'</td></tr>';
    }).join('');
    const bhavaBalaSection=(()=>{
      const data=d.bhavaBala,ta=getHoroscopeLang()!=='en';
      const periodLabel=kind=>kind==='twilight'?(ta?'அந்தி':'Twilight'):kind==='day'?(ta?'பகல்':'Day'):kind==='night'?(ta?'இரவு':'Night'):(ta?'கிடைக்கவில்லை':'Unavailable');
      const headings=ta
        ?[['பாவம்','பாவ மத்திய ராசி','பாவாதிபதி','பாவ திக் பலம்','பார்வை காலாண்டு மாற்றம்','பார்வை தரும் கிரகங்கள்'],['குரு/புதன் த்ரிக் பலம்','பாவாதிபதி ஷட்பலம்','கிரக இருப்பு மாற்றம்','நேரச் சேர்க்கை','மொத்த விரூபம்','ரூபா']]
        :[['House','Bhava Madhya Sign','Bhava Lord','Bhava Dig Bala','Aspect Quarter','Aspecting Grahas'],['Jupiter/Mercury Drik','Lord Shadbala','Occupant Adjustment','Time Addition','Total Virupa','Rupa']];
      if(!Array.isArray(data?.rows))return '<section class="smv-bhava-bala-section"><h3>'+(ta?'🪷 பாவ பலம்':'🪷 Bhava Bala')+'</h3><p class="small">'+esc(data?.reason||(ta?'பாவ பலத் தரவு கிடைக்கவில்லை.':'Bhava Bala data is unavailable.'))+'</p></section>';
      const firstRows=[],secondRows=[];
      data.rows.forEach(row=>{
        const aspects=(row.aspects||[]).map(a=>(ta?a.planet:(EN[a.planet]||a.planet))+' '+shadbalaNumber(a.virupa,1)).join(', ');
        const aspectEvidence=(row.aspects||[]).map(a=>(ta?a.planet:(EN[a.planet]||a.planet))+' '+shadbalaNumber(a.virupa,1)+' '+(a.benefic?(ta?'சுப':'benefic'):(ta?'பாப':'malefic'))).join(', ')||(ta?'தகுந்த பார்வை இல்லை':'No qualifying aspect');
        firstRows.push('<tr><td><b>'+row.house+'</b></td><td>'+esc((ta?row.signName:(EN[row.signName]||row.signName))||'—')+' · '+shadbalaNumber(row.longitude,3)+'°</td><td>'+esc(ta?row.lord:(EN[row.lord]||row.lord))+'</td><td>'+shadbalaNumber(row.digBalaVirupa,2)+'</td><td>'+shadbalaNumber(row.aspectQuarterAdjustmentVirupa,2)+'</td><td>'+esc(aspectEvidence)+'</td></tr>');
        secondRows.push('<tr><td>'+shadbalaNumber(row.jupiterMercuryDrikBalaVirupa,2)+'</td><td>'+shadbalaNumber(row.lordShadbalaVirupa,2)+'</td><td>'+shadbalaNumber(row.occupantAdjustmentVirupa,2)+'</td><td>'+periodLabel(row.birthPeriod)+' · '+shadbalaNumber(row.timeBonusVirupa,0)+'</td><td><b>'+shadbalaNumber(row.totalVirupa,2)+'</b></td><td>'+shadbalaNumber(row.totalRupa,3)+'</td></tr>');
      });
      const period=periodLabel(data.birthPeriod?.kind);
      const table=(heads,rows)=>'<div class="adv-table-wrap"><table class="adv-wide"><thead><tr>'+heads.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
      return '<section class="smv-bhava-bala-section"><h3>'+(ta?'🪷 பாவ பலம்':'🪷 Bhava Bala')+'</h3><p class="small">'+(ta?'BPHS அத்தியாயம் 27, ஸ்லோகங்கள் 26–31 அடிப்படையில் 12 Sripati Bhava Madhya-வைப் பயன்படுத்திய தனிக் கணக்கீடு. இது Shadbala-வின் ஏழாவது கூறு அல்ல.':'Separate calculation from the 12 Sripati Bhava Madhya values under BPHS Chapter 27, verses 26–31. This is not a seventh Shadbala component.')+'</p><p class="small">'+(ta?'பிறப்பு நேர வகை: ':'Birth period: ')+period+(data.birthPeriod?.kind==='twilight'?(ta?' · 3 நாடிகை (72 நிமிடம்), BPHS அத்தியாயம் 9, ஸ்லோகம் 14.':' · 3 Nadikas (72 minutes), BPHS Chapter 9, verse 14.'):'')+'</p><h4>'+(ta?'பாவ அடிப்படை மற்றும் பார்வை':'Bhava & Aspect Components')+'</h4>'+table(headings[0],firstRows)+'<p class="small">'+(ta?'பார்வை காலாண்டு மாற்றம் 0.00 என்றால் தகுந்த சுப/பாப பார்வை இல்லாமையாலோ, இரண்டும் சம அளவில் ஈடு செய்ததாலோ இருக்கலாம். அடுத்துள்ள பார்வை கிரகங்கள் நெடுவரிசை காரணத்தைத் தெளிவுபடுத்தும்.':'An Aspect Quarter of 0.00 can mean no qualifying aspect, or equal benefic and malefic quarter adjustments cancelling. The adjacent Aspecting Grahas column shows the evidence.')+'</p><h4>'+(ta?'பலக் கூறுகள் மற்றும் மொத்தம்':'Strength Components & Total')+'</h4>'+table(headings[1],secondRows)+'<p class="small">'+(ta?'குறிப்பு: குரு/புதன் த்ரிக் பலம் ஏற்கனவே கணக்கிடப்பட்ட Shadbala முடிவிலிருந்து பெறப்படுகிறது. Shadbala கணக்கீடு மாற்றப்படவில்லை.':'Note: Jupiter/Mercury Drik Bala is reused from the existing six-component Shadbala result. No Shadbala calculation is changed.')+'</p></section>';
    })();
    result.innerHTML=`<div class="card" style="background:linear-gradient(180deg,#fffaf0,#fff)">
      <div class="home-rule"><span>☾</span><span>தமிழ் ஜாதக கணக்கீடு</span><span>☀</span></div>
      <h2 class="smv-horoscope-person-name" style="text-align:center" data-name-ta="${esc(name)}" data-name-en="${esc($('englishAstroName')?.value||name)}">${esc(name)}</h2>
      <p class="small" style="text-align:center">பிறந்த தேதி: ${esc(fmtDate(d.birth.date))} · நேரம்: ${esc(d.birth.time)} · பிறந்த இடம்: ${esc($('tamilBirthPlace')?.value||d.birth?.place||'—')}</p>
      <div class="grid" style="margin-top:15px">
        <div class="stat"><span class="small">🔱 லக்னம்</span><p><b>${esc(d.lagna.rasi)}</b> · ${esc(d.lagna.degree)}</p><p class="small">${esc(d.lagna.nakshatra)} · பாதம் ${d.lagna.pada}<br>நெடுவரை: ${Number(d.lagna.longitude).toFixed(4)}°</p></div>
        <div class="stat"><span class="small">🌙 சந்திர ராசி</span><p><b>${esc(d.moonRasi)}</b> · ${esc(d.moonNakshatra)}<br>பாதம் ${d.moonPada}</p></div>
        </div>
      <div id="birthTimePanchangSlot" class="birth-panchang-before-rasi"></div>
      <div id="tamilDailyTransitPanchangSlot" class="daily-transit-panchang-slot"></div>
      <div class="smv-navagraha-prayer">
        <div class="smv-prayer-title">🕉️ NAVAGRAHA STOTRAM</div>
        <div class="smv-prayer-mantra">Om Namah Suryaya Chandraya<br/>Mangalaya Budhaya Cha |<br/>Guru Shukra Shanibhyashcha<br/>Rahave Ketave Namah ||</div>
      </div>
      <h3 style="margin-top:22px">${ta?'ராசிக் கட்டம் (D-1)':'Rasi Chart (D-1)'}</h3>
      <div id="rasiChart" class="south-indian-chart" aria-label="${ta?'ராசிக் கட்டம்':'Rasi Chart'}"></div>
      <h3 style="margin-top:22px">${ta?'நவாம்சக் கட்டம் (D-9)':'Navamsa Chart (D-9)'}</h3>
      <p class="small">${ta?'ஒவ்வொரு கிரகத்தின் D9 நவாம்ச ராசி, லக்ன நவாம்சம் உட்பட.':'D9 Navamsa sign for each planet, including the Navamsa Ascendant.'}</p>
      <div id="navamsaChart" class="south-indian-chart" aria-label="${ta?'நவாம்சக் கட்டம்':'Navamsa Chart'}"></div>
      <div id="specialLagnasNextToNavamsa"></div>
      <h3 style="margin-top:22px">🪐 ${ta?'கிரக நிலைகள்':'Planetary Positions'}</h3><p class="small">${ta?'ஒவ்வொரு கிரகமும் தனி வரியில்: ராசி · பாகை · நட்சத்திரம் · பாதம்.':'Each planet is listed separately: Rasi · Degree · Nakshatra · Pada.'}</p>
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>${ta?'கிரகம்':'Planet'}</th><th>${ta?'ராசி':'Rasi'}</th><th>${ta?'பாகை':'Degree'}</th><th>${ta?'நட்சத்திரம்':'Nakshatra'}</th><th>${ta?'பாதம்':'Pada'}</th></tr></thead><tbody>${rows(d.planets,d.lagna,d.upagrahas?.maandi)}</tbody></table></div>
      <h3 style="margin-top:22px" class="bhava-chart-title">${ta?'பாவகக் கட்டம்':'Bhava Chart'}</h3>
      <div id="bhavaChart" class="south-indian-chart bhava-chart" aria-label="${ta?'பாவகக் கட்டம்':'Bhava Chart'}"></div>
      <h3 style="margin-top:22px" class="bhava-table-title">${ta?'📋 பாவ அட்டவணை':'📋 Bhava Table'}</h3>
      <div class="data-table-wrap bhava-table-wrap"><table class="data-table bhava-table"><thead><tr><th>${ta?'பாவம்':'House'}</th><th>${ta?'ஆரம்பம்':'Start'}</th><th>${ta?'மத்தியம்':'Middle'}</th><th>${ta?'முடிவு':'End'}</th><th>${ta?'கிரகங்கள்':'Planets'}</th></tr></thead><tbody>${(d.bhavas||[]).map(b=>{const ps=(d.planets||[]).filter(p=>p.bhava===b.house).map(p=>p.name).join(', ');const cuspLabel=longitude=>{const value=Number(longitude);if(!Number.isFinite(value))return '—';const normalized=((value%360)+360)%360;const signNumber=Math.floor(normalized/30);const arcSeconds=Math.round((normalized-signNumber*30)*3600);const degrees=Math.floor(arcSeconds/3600);const minutes=Math.floor((arcSeconds%3600)/60);const seconds=arcSeconds%60;const two=n=>String(n).padStart(2,'0');return signNumber+'s '+two(degrees)+'°'+two(minutes)+'′'+two(seconds)+'″';};return `<tr><td><b>${b.house}</b></td><td>${esc(cuspLabel(b.arambhaLongitude))}</td><td><b>${esc(cuspLabel(b.madhyaLongitude))}</b></td><td>${esc(cuspLabel(b.antyaLongitude))}</td><td>${esc(ps||'—')}</td></tr>`}).join('')}</tbody></table></div>
      <h3 class="base-planet-strength" style="margin-top:22px">💪 கிரக வலிமை & நிலை</h3>
      <p class="small">வக்கிரம், அஸ்தமனம் (Combustion), உச்சம்/நீசம், சுய ராசி மற்றும் மூலத்திரிகோணம் ஆகிய அடிப்படை நிலைகள்.</p>
      <div class="data-table-wrap"><table class="data-table strength-table"><thead><tr><th>கிரகம்</th><th>வக்கிரம்</th><th>அஸ்தமனம்</th><th>சூரிய தூரம்</th><th>ராசி நிலை</th></tr></thead><tbody>${(d.planets||[]).map(p=>{const s=p.strength||{};return `<tr><td><b>${esc(p.name)}</b></td><td>${s.retrograde?'ஆம்':'இல்லை'}</td><td>${s.combustion?'ஆம்':'இல்லை'}</td><td>${Number(s.sunDistance||0).toFixed(2)}°</td><td>${esc(smvV339Dignity(p))}</td></tr>`}).join('')}</tbody></table></div>
      <section class="smv-shadbala-section">
      <h3 class="base-shadbala" style="margin-top:22px">${shadbalaTa?'💪 ஷட்பலம்':'💪 Shadbala'}</h3>
      <p class="small">${shadbalaTa?'ஆறு பலங்களின் மதிப்புகள் தனித்தனியாகக் காட்டப்படுகின்றன. பொருந்தும் கிரக யுத்தத்தில், BPHS விதிப்படி வெற்றியாளர்/தோல்வியாளர் மொத்தத்தில் மட்டும் திருத்தம் சேர்க்கப்படும்; அது கால பலத்தின் பகுதி அல்ல.':'The six Bala components are shown separately. Where Graha Yuddha applies, the BPHS adjustment is applied to the final total only; it is not included in Kala Bala.'}</p>
      <div class="data-table-wrap smv-shadbala-scroll"><table class="data-table phase3-shadbala-table smv-shadbala-table"><thead><tr>${shadbalaHeadings.map(label=>'<th>'+esc(label)+'</th>').join('')}</tr></thead><tbody>${shadbalaRows}</tbody></table></div>
      <h4 class="smv-shadbala-subheading">${shadbalaTa?'ஷட்பல ஆறு கூறுகளின் உள் விவரங்கள்':'Shadbala Six-Component Sub Results'}</h4>
      <div class="data-table-wrap smv-shadbala-scroll"><table class="data-table phase3-shadbala-table smv-shadbala-table smv-shadbala-subtable"><thead><tr>${smvShadbalaSubResultHeadings(shadbalaTa).map((label,index)=>'<th'+([6,16,20].includes(index)?' class="smv-shadbala-total-heading"':'')+'>'+esc(label)+'</th>').join('')}</tr></thead><tbody>${smvShadbalaSubResultRows(shadbalaDisplayRows,shadbalaTa,shadbalaNumber)}</tbody></table></div>
      </section>
      ${bhavaBalaSection}
      <div class="transit-before-vimsottari"></div>
      <h3 style="margin-top:22px">📅 விம்சோத்தரி தசா</h3>
      <p class="small">மகாதசையை touch செய்தால் <b>புக்தி / அந்தர்தசை</b> திறக்கும். புக்தியை touch செய்தால் <b>அந்தரம் / பிரத்யந்தர்தசை</b> திறக்கும்.</p>
      <p class="small">பிறந்த நேர சந்திரனின் நட்சத்திரத்தை அடிப்படையாகக் கொண்ட ஆரம்ப மகாதசா balance: <b>${d.dashas.balanceYears} ஆண்டுகள்</b>.</p>
      <div id="dashaTree" class="dasha-tree"></div>
      <div id="smvShaniGocharaHoroscope" class="smv-shani-gochara-horoscope" aria-live="polite"></div>
      <p class="small" style="margin-top:15px"><b>குறிப்பு:</b> இது astronomical ephemeris அடிப்படையிலான கணக்கீட்டு layer. பாரம்பரிய ஜோதிட பலன்கள் விளக்க/நம்பிக்கை சார்ந்தவை; முக்கிய வாழ்க்கை முடிவுகளுக்கு இதை ஒரே ஆதாரமாக பயன்படுத்த வேண்டாம்.</p>
      <div class="action-row horoscope-export-actions"><button class="btn gray" type="button" id="copyTamilHoroscope">📋 Copy Text</button></div>
    </div>`;
    const advHost=document.createElement('div');
    advHost.id='tamilAdvancedAstrology';
    advHost.className='hidden';
    advHost.style.marginTop='20px';
    result.appendChild(advHost);
    // Bhava Special Features is mounted only after Advanced Analysis is ready.
    // It is intentionally not placed in the core horoscope DOM, so an old copy
    // can never flash below Bhava Table while Transit/Panchang is loading.
    const chart=result.querySelector('#rasiChart');
    if(chart){
      // V165: display dynamic HOUSE numbers instead of zodiac symbols.
      // The sign boxes remain fixed; house 1 starts at the calculated D-1 Lagna sign.
      const signOrder=[11,0,1,2,10,null,null,3,9,null,null,4,8,7,6,5];
      const lagnaIndex=rasiIndex(d.lagna?.rasi);
      const houseForSign=si=>lagnaIndex>=0?((si-lagnaIndex+12)%12)+1:null;
      const bySign=Array.from({length:12},()=>[]);
      (d.planets||[]).forEach(p=>{const si=rasiIndex(p.rasi); if(si>=0) bySign[si].push({type:'planet',p});});
      if(d.upagrahas?.maandi?.rasi){ const si=rasiIndex(d.upagrahas.maandi.rasi); if(si>=0) bySign[si].push({type:'maandi',p:{...d.upagrahas.maandi,name:'மாந்தி',displayShort:'Md'}}); }
      let html='';
      signOrder.forEach((si,pos)=>{
        if(si===null){
          if(pos===5){
            html+=`<div class="south-chart-center">Rasi</div>`;
          }
          return;
        }
        const houseNo=houseForSign(si);
        const isLagna=si===lagnaIndex;
        const items=bySign[si].slice();
        const rasiPlanetCount=items.length;
        const rasiCompactClass=rasiPlanetCount>=3?' smv-chart-cell-compact':'';
        const chartLang=getHoroscopeLang();
        const planetLines=items.map(item=>{ const p=item.p; const nm=item.type==='maandi'?'<span class="maandi-mark">Md</span>':`${esc(shortPlanetName(p.name,chartLang))}${statusMarks(p)}`; return `<div class="planet-line"><span class="planet-glyph">${nm}${degreeOnly(p)}</span></div>`; }).join('');
        html+=`<div class="south-rasi-cell${rasiCompactClass}" data-chart-planet-count="${rasiPlanetCount}"><div class="dynamic-rasi-number">${isLagna?'':(houseNo??'—')}</div>${isLagna?'<div class="lagna">'+(chartLang==='ta'?'ல':'As')+'</div>':''}${planetLines}</div>`;
      });
      chart.innerHTML=html;
    }
    const navChart=result.querySelector('#navamsaChart');
    if(navChart){
      // V165: D9 house numbers also start from the calculated Navamsa Lagna.
      const order=[11,0,1,2,10,null,null,3,9,null,null,4,8,7,6,5];
      const bySign=Array.from({length:12},()=>[]);
      (d.planets||[]).forEach(p=>{const r=p.navamsa?.rasi; const si=rasiIndex(r); if(si>=0)bySign[si].push(p);});
      const lagnaD9=rasiIndex(d.navamsa?.lagna?.rasi);
      const houseForD9=si=>lagnaD9>=0?((si-lagnaD9+12)%12)+1:null;
      let h='';
      order.forEach((si,pos)=>{
        if(si===null){if(pos===5)h+=`<div class="south-chart-center">Navamsa</div>`;return;}
        const houseNo=houseForD9(si);
        const isLagna=si===lagnaD9;
        const chartLang=getHoroscopeLang();
        const ps=bySign[si].map(p=>`<div class="planet-line navamsa-planet-only"><span class="planet-glyph">${esc(shortPlanetName(p.name,chartLang))}</span></div>`).join('');
        const navamsaPlanetCount=bySign[si].length;
        const navamsaCompactClass=navamsaPlanetCount>=3?' smv-chart-cell-compact':'';
        h+=`<div class="south-rasi-cell${navamsaCompactClass}" data-chart-planet-count="${navamsaPlanetCount}"><div class="dynamic-rasi-number">${isLagna?'':(houseNo??'—')}</div>${isLagna?'<div class="lagna">'+(chartLang==='ta'?'ல':'As')+'</div>':''}${ps}</div>`;
      });
      navChart.innerHTML=h;
    }
    const bhChart=result.querySelector('#bhavaChart');
    if(bhChart){
      // Bhava Chalit: keep the 12 sidereal Rasi boxes fixed, but place each
      // planet in the Rasi/sign belonging to its calculated Bhava.  The
      // Bhava number is shown separately as a Roman numeral (I-XII).
      // Do NOT append the Bhava number to the planet name: e.g. Rahu in the
      // 3rd Bhava must render as "III" + "Ra" inside the Scorpio box, not "Ra III"
      // inside the 2nd-house/Rasi box.
      const bhavas=d.bhavas||[];
      // Display-only Rasi coverage: every sign with positive overlap of the
      // Bhava Arambha–Antya arc receives that Bhava number. Madhya remains the
      // authoritative sign for the calculated house and planet assignment.
      const signsForBhavaInterval=(b,fallback)=>{
        if(b.arambhaLongitude==null||b.antyaLongitude==null)return fallback>=0?[fallback]:[];
        const start=((Number(b.arambhaLongitude)%360)+360)%360;
        const end=((Number(b.antyaLongitude)%360)+360)%360;
        if(!Number.isFinite(start)||!Number.isFinite(end))return fallback>=0?[fallback]:[];
        const span=(end-start+360)%360;
        if(span<=1e-8)return fallback>=0?[fallback]:[];
        const stop=start+span,signs=[];
        for(let sign=0;sign<12;sign++){
          for(let wrap=0;wrap<=1;wrap++){
            const left=sign*30+wrap*360,right=left+30;
            if(Math.min(stop,right)-Math.max(start,left)>1e-8){signs.push(sign);break;}
          }
        }
        return signs.length?signs:(fallback>=0?[fallback]:[]);
      };
      const bhavaHouseBySign=Array.from({length:12},()=>[]);
      const bhavaSignByHouse=Array(13).fill(-1);
      const bhavaSignsByHouse=Array.from({length:13},()=>[]);
      bhavas.forEach(b=>{
        const house=Number(b.house);
        const midSign=Number.isInteger(b.rasiIndex)&&b.rasiIndex>=0&&b.rasiIndex<12?b.rasiIndex:rasiIndex(b.rasi);
        if(house>=1&&house<=12&&midSign>=0&&midSign<12){
          bhavaSignByHouse[house]=midSign;
          const coveredSigns=signsForBhavaInterval(b,midSign);
          bhavaSignsByHouse[house]=coveredSigns;
          for(const sign of coveredSigns){
            if(!bhavaHouseBySign[sign].includes(house))bhavaHouseBySign[sign].push(house);
          }
        }
      });
      const planetsByBhavaSign=Array.from({length:12},()=>[]);
      // IMPORTANT: Bhava Chart placement is driven by the Bhava Table.
      // Example: Bhava I -> Sphuta Rasi Virgo, Bhava II -> Libra,
      // Bhava III -> Scorpio. A planet's p.bhava determines the house;
      // the Bhava Table determines which fixed Rasi box receives it.
      // Therefore Jupiter with p.bhava=2 goes to Libra/II, while Rahu
      // with p.bhava=3 goes to Scorpio/III. Never append the house number
      // to the planet label (no "Ju II" or "Ra III").
      (d.planets||[]).forEach(p=>{
        const house=Number(p.bhava);
        const bhava=bhavas.find(b=>Number(b.house)===house);
        const si=house>=1&&house<=12&&bhava?bhavaSignByHouse[house]:-1;
        if(si>=0)planetsByBhavaSign[si].push(p);
      });
      const bhOrder=[11,0,1,2,10,null,null,3,9,null,null,4,8,7,6,5];
      const romanHouse=n=>['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][Number(n)-1]||'—';
      let h='';
      bhOrder.forEach((si,pos)=>{
        if(si===null){ if(pos===5) h+=`<div class="south-chart-center">Bhava</div>`; return; }
        const chartLang=getHoroscopeLang();
        const houseMetadata=bhavaHouseBySign[si].map(n=>`<span class="bhava-house-meta" data-bhava-house="${n}" data-bhava-sign="${bhavaSignByHouse[n]+1}" data-bhava-signs="${bhavaSignsByHouse[n].map(sign=>sign+1).join(',')}"></span>`).join('');
        const houseMarker=si===bhavaSignByHouse[1]?`<div class="bhava-cusp"><span class="bhava-lagna-marker">${chartLang==='ta'?'ல':'As'}</span></div>`:'';
        const ps=planetsByBhavaSign[si].map(p=>`<div class="planet-line" data-bhava-house="${Number(p.bhava)}"><span class="planet-glyph">${esc(shortPlanetName(p.name,chartLang))}</span></div>`).join('');
        const bhavaPlanetCount=planetsByBhavaSign[si].length;
        const bhavaCompactClass=bhavaPlanetCount>=3?' smv-chart-cell-compact':'';
        h+=`<div class="south-rasi-cell bhava-rasi-cell${bhavaCompactClass}" data-chart-planet-count="${bhavaPlanetCount}">${houseMetadata}${houseMarker}${ps}</div>`;
      });
      bhChart.innerHTML=h;
    }
    let shaniDashaActiveForResult={mahadasha:false,bhukti:false,jupiterMahadasha:false,jupiterBhukti:false};
    const dashaTree=result.querySelector('#dashaTree');
    if(dashaTree){
      const planetTa={
        'கேது':'கேது','சுக்கிரன்':'சுக்கிரன்','சூரியன்':'சூரியன்','சந்திரன்':'சந்திரன்','செவ்வாய்':'செவ்வாய்','ராகு':'ராகு','குரு':'குரு','சனி':'சனி','புதன்':'புதன்'
      };
      const periodHtml=(p,level,path)=>{
        const child=level===1?(p.antardashas||[]):[];
        const has=child.length>0;
        const mdName=planetTa[p.lord]||p.lord;
        return `<div class="dasha-node" data-level="1" data-path="${esc(path+'>'+p.lord)}">
          <button type="button" class="dasha-head" aria-expanded="false"><span><span class="dasha-title">${esc(mdName)}</span> <span class="dasha-dates">${esc(p.start)} → ${esc(p.end)}</span></span><span class="dasha-arrow">▶</span></button>
          <div class="dasha-body"><div class="dasha-breadcrumb">${esc(mdName+' Dasa')}</div>
            ${has?`<div class="small" style="margin-bottom:8px">Bhukthi — 9 துணைக் காலங்கள்</div>${child.map(x=>`<div class="dasha-node" data-level="2" data-path="${esc(p.lord+'>'+x.lord)}"><button type="button" class="dasha-head" aria-expanded="false"><span><span class="dasha-title">${esc(planetTa[x.lord]||x.lord)}</span> <span class="dasha-dates">${esc(x.start)} → ${esc(x.end)}</span></span><span class="dasha-arrow">▶</span></button><div class="dasha-body"><div class="dasha-breadcrumb">${esc((planetTa[p.lord]||p.lord)+' Dasa - '+(planetTa[x.lord]||x.lord)+' Bhukthi')}</div>${x.pratyantars?.length?`<table class="dasha-subtable"><thead><tr><th data-antara-header="1">Antharam</th><th>தொடக்கம்</th><th>முடிவு</th></tr></thead><tbody>${x.pratyantars.map(y=>`<tr><td><b>${esc(planetTa[y.lord]||y.lord)}</b></td><td>${esc(y.start)}</td><td>${esc(y.end)}</td></tr>`).join('')}</tbody></table>`:'<div class="dasha-empty">அந்தர காலங்கள் இல்லை.</div>'}</div></div>`).join('')}`:'<div class="dasha-empty">புக்தி தகவல் இல்லை.</div>'}
          </div></div>`;
      };
      const periods=d.dashas.periods||[];
      dashaTree.innerHTML=periods.map(p=>periodHtml(p,1,'மகாதசை')).join('');
      // Dasha interaction handlers are bound by bindHoroscopeInteractions(), including copied English results.
      // V147: show the current/next Bhukti and Antara immediately, while retaining full tap-to-expand details.
      const now=new Date();
      const contains=(x)=>{const a=new Date(String(x.start)+'T00:00:00');const b=new Date(String(x.end)+'T23:59:59');return a<=now&&now<=b;};
      let curMd=periods.find(contains)||periods[0];
      let curBi=curMd?.antardashas?.find(contains)||curMd?.antardashas?.[0];
      const mdIndex=Math.max(0,periods.indexOf(curMd));
      const biIndex=curMd?.antardashas?Math.max(0,curMd.antardashas.indexOf(curBi)):-1;
      const nextMd=periods[mdIndex+1]||null;
      const nextBi=(curMd?.antardashas?.[biIndex+1])||nextMd?.antardashas?.[0]||null;
      const nextAnt=curBi?.pratyantars?.find(contains);
      const antIndex=curBi?.pratyantars?Math.max(0,curBi.pratyantars.indexOf(nextAnt)):-1;
      const nextAntNext=(curBi?.pratyantars?.[antIndex+1])||nextBi?.pratyantars?.[0]||null;
      // V34: mark only the CURRENT Dasa / Bhukthi / Antharam for visual indication.
      const mdNodes=[...dashaTree.querySelectorAll(':scope > .dasha-node[data-level="1"]')];
      const currentMdNode=mdNodes[mdIndex]||null;
      if(currentMdNode) currentMdNode.classList.add('smv-current-dasha');
      const biNodes=currentMdNode?[...currentMdNode.querySelectorAll(':scope > .dasha-body > .dasha-node[data-level="2"]')]:[];
      const currentBiNode=biIndex>=0?(biNodes[biIndex]||null):null;
      if(currentBiNode) currentBiNode.classList.add('smv-current-bhukthi');
      const antRows=currentBiNode?[...currentBiNode.querySelectorAll(':scope > .dasha-body .dasha-subtable tbody tr')]:[];
      if(antIndex>=0 && antRows[antIndex]) antRows[antIndex].classList.add('smv-current-antharam');

      const summary=document.createElement('div'); summary.className='smv-dasha-next';
      const lord=(x)=>x?.lord||'—', dates=x=>x?`${x.start} → ${x.end}`:'—';
      summary.innerHTML=`<b>Current / Next Dasha</b><br>Mahadasha: <b>${esc(lord(curMd))}</b> (${esc(dates(curMd))})<br>Bhukti: <b>${esc(lord(curBi))}</b> (${esc(dates(curBi))}) → Next: <b>${esc(lord(nextBi))}</b> (${esc(dates(nextBi))})<br>Antara: <b>${esc(lord(nextAnt))}</b> (${esc(dates(nextAnt))}) → Next: <b>${esc(lord(nextAntNext))}</b> (${esc(dates(nextAntNext))})`;
      dashaTree.prepend(summary);
      // Keep Shani Gochar directly below the Current / Next Dasha summary.
      const shaniSlot=result.querySelector('#smvShaniGocharaHoroscope');
      if(shaniSlot)summary.after(shaniSlot);
      // Open the current Mahadasha and current Bhukti so the next levels are visible without requiring multiple taps.
      const mdNode=dashaTree.querySelector('.dasha-node.smv-current-dasha')||dashaTree.querySelector('.dasha-node[data-level="1"]');
      if(mdNode){mdNode.classList.add('open');mdNode.querySelector(':scope > .dasha-head')?.setAttribute('aria-expanded','true');}
      const firstOpen=mdNode?.querySelector('.dasha-node.smv-current-bhukthi')||mdNode?.querySelector('.dasha-node[data-level="2"]');
      if(firstOpen){firstOpen.classList.add('open');firstOpen.querySelector(':scope > .dasha-head')?.setAttribute('aria-expanded','true');}
      const isSaturnLord=value=>/^(?:saturn|shani|சனி)$/i.test(String(value||'').trim());
      const isJupiterLord=value=>/^(?:jupiter|guru|brihaspati|குரு)$/i.test(String(value||'').trim());
      shaniDashaActiveForResult={
        mahadasha:contains(curMd)&&isSaturnLord(curMd?.lord)?{start:curMd.start,end:curMd.end}:null,
        bhukti:contains(curBi)&&isSaturnLord(curBi?.lord)?{start:curBi.start,end:curBi.end}:null,
        jupiterMahadasha:Boolean(contains(curMd)&&isJupiterLord(curMd?.lord)),
        jupiterBhukti:Boolean(contains(curBi)&&isJupiterLord(curBi?.lord))
      };
    }
    result.classList.remove('hidden');
    if(getHoroscopeLang()==='en') applyEnglishToHoroscope(result);
    renderHoroscopeShaniGochara(result,d,getHoroscopeLang(),shaniDashaActiveForResult);
    // V171: export actions are bound once at document level in capture phase.
    // This survives result re-renders and copied English DOM without relying on
    // inline onclick handlers or a specific result element.
    if(!window.__smvExportGlobalBound){
      window.__smvExportGlobalBound=true;
      const showExportToast=(msg,ok=true,scope=null)=>{
        const host=scope||document.body;
        let t=host.querySelector?.('.smv-export-toast');
        if(!t){
          t=document.createElement('div');
          t.className='smv-export-toast';
          t.setAttribute('role','status');
          host.appendChild(t);
        }
        t.textContent=msg;
        t.classList.toggle('error',!ok);
        t.classList.add('show');
        clearTimeout(t._timer);
        t._timer=setTimeout(()=>t.classList.remove('show'),2200);
      };
      const copyTextFallback=async(text)=>{
        try{
          if(navigator.clipboard && typeof navigator.clipboard.writeText==='function'){
            await navigator.clipboard.writeText(text);
            return true;
          }
        }catch(_e){}
        try{
          const ta=document.createElement('textarea');
          ta.value=text;
          ta.setAttribute('readonly','');
          ta.style.position='fixed';ta.style.left='-10000px';ta.style.top='0';
          ta.style.width='1px';ta.style.height='1px';ta.style.opacity='0';
          document.body.appendChild(ta);
          ta.focus();ta.select();ta.setSelectionRange(0,ta.value.length);
          const ok=document.execCommand('copy');
          ta.remove();
          return !!ok;
        }catch(_e){return false;}
      };
      document.addEventListener('click',async(ev)=>{
        const btn=ev.target?.closest?.('#downloadTamilHoroscopePdf,#copyTamilHoroscope');
        if(!btn)return;
        ev.preventDefault();ev.stopImmediatePropagation();
        const scope=btn.closest('#tamilHoroscopeResult,#englishHoroscopeResult')||document.body;
        if(btn.id==='copyTamilHoroscope'){
          const text=scope.innerText||scope.textContent||'';
          const ok=await copyTextFallback(text);
          showExportToast(ok?'✓ Horoscope text copied':'Copy is not available in this browser. Long-press the text to copy.',ok,scope);
          return;
        }
        showExportToast(document.documentElement.lang==='ta'?'Browser PDF / Print திறக்கப்படுகிறது…':'Opening browser PDF / Print…',true,scope);
        setTimeout(()=>window.print(),100);
      },true);
    }
    bindHoroscopeInteractions(result,d,name,getHoroscopeLang());
    result.scrollIntoView({behavior:'auto',block:'start'});
  }
  function bindHoroscopeInteractions(root,d,name,lang){
    if(!root)return;
    // V151: use delegated interaction for BOTH Tamil and copied English results.
    // The English result is a newly-created DOM tree; direct listeners can be lost
    // when the result is copied/re-rendered. Delegation keeps the handler alive.
    if(root.dataset.smvDashaDelegated!=='1'){
      root.dataset.smvDashaDelegated='1';
      let lastToggleAt=0;
      const toggleFromEvent=(ev)=>{
        const btn=ev.target?.closest?.('.dasha-head');
        if(!btn || !root.contains(btn))return;
        if(ev.type==='pointerup' && ev.pointerType==='mouse')return;
        if(ev.type==='click' && Date.now()-lastToggleAt<450)return;
        ev.preventDefault(); ev.stopPropagation();
        const node=btn.closest('.dasha-node');
        if(!node)return;
        const open=!node.classList.contains('open');
        node.classList.toggle('open',open);
        btn.setAttribute('aria-expanded',String(open));
        if(ev.type!=='click')lastToggleAt=Date.now();
      };
      root.addEventListener('pointerup',toggleFromEvent,true);
      root.addEventListener('click',toggleFromEvent,true);
      root.addEventListener('keydown',(ev)=>{
        if(ev.key!=='Enter' && ev.key!==' ')return;
        const btn=ev.target?.closest?.('.dasha-head');
        if(!btn || !root.contains(btn))return;
        ev.preventDefault(); ev.stopPropagation();
        const node=btn.closest('.dasha-node');
        if(!node)return;
        const open=!node.classList.contains('open');
        node.classList.toggle('open',open);
        btn.setAttribute('aria-expanded',String(open));
      },true);
    }
    // Keep the buttons explicitly interactive on mobile browsers.
    root.querySelectorAll('.dasha-head').forEach(btn=>{
      btn.type='button';
      btn.style.pointerEvents='auto';
      btn.style.touchAction='manipulation';
      btn.tabIndex=0;
    });
    const mdNode=root.querySelector('.dasha-node.smv-current-dasha')||root.querySelector('.dasha-node[data-level="1"]');
    if(mdNode){
      mdNode.classList.add('open');
      mdNode.querySelector(':scope > .dasha-head')?.setAttribute('aria-expanded','true');
      const bhuktiNode=mdNode.querySelector(':scope > .dasha-body .dasha-node.smv-current-bhukthi')||mdNode.querySelector(':scope > .dasha-body .dasha-node[data-level="2"]');
      if(bhuktiNode){
        bhuktiNode.classList.add('open');
        bhuktiNode.querySelector(':scope > .dasha-head')?.setAttribute('aria-expanded','true');
      }
    }
  }



/* SMV V8 NUMEROLOGY — source: user-provided Numerology.pdf (pp. 1–8).
   Body Number = birth-day digit total; Life Number = full DOB digit total;
   Name Number = source A–Z value table. Source pair matrix is keyed by Body-Life. */
(function(){
  const MATRIX={"1-1":[["1,10,19,28","6,15,24","4,13,22,31"],["மஞ்சள்","இளம் நீலம்"],["கனகபுஷ்பராகம்","மாணிக்கம்","தங்கபுஷ்பராகம்"],["கருப்பு","சிகப்பு","காப்பிகலர்"],["8,17,26"]],"1-2":[["1,10,19,28","6,15,24","7,16,25"],["இளம்மஞ்சள்","லேசான நீலம்","இளம்பச்சை"],["கனகபுஷ்பராகம்","முத்து","வைடுரியம்"],["கருப்பு","சிகப்பு"],["8,17,26","9,18,27"]],"1-3":[["1,10,19,28","3,12,21,30","5,14,23"],["இளம்மஞ்சள்","இளம்நீலம்","ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ நிறம்"],["கனகபுஷ்பராகம்","எமிதிஸ்ட்"],["கருப்பு","பச்சை"],["8,17,26"]],"1-4":[["1,10,19,28","6,15,24"],["மஞ்சள்","இளம்நீலம்"],["கனகபுஷ்பராகம்","இளம்நீலக்கல்"],["கருப்பு","சிவப்பு"],["8,17,26"]],"1-5":[["1,10,19,28","5,14,23","6,15,24"],["மஞ்சள்","இளம்நீலம்","சாம்பல்நிறம்"],["மாணிக்கம்","வைரம்","கனகபுஷ்பராகம்"],["கருப்பு","காப்பிகலர்"],["8,17,26"]],"1-6":[["1,10,19,28","6,15,24","9,18,27"],["மஞ்சள்","இளம்நீலம்","பச்சை"],["கனகபுஷ்பராகம்","மாணிக்கம்","மரகதம்"],["கருப்பு","ஆரஞ்சு","கத்தரிப்பூ"],["3,12,21,30","8,17,26"]],"1-7":[["1,10,19,28","2,11,20,29","6,15,24"],["மஞ்சள்","இளம்நீலம்","இளம்பச்சை"],["கனகபுஷ்பராகம்","தங்கபுஷ்பராகம்","வைடுரியம்","முத்து"],["கருப்பு","சிவப்பு"],["9,18,27","8,17,26"]],"1-8":[["1,10,19,28","5,14,23","6,15,24"],["மஞ்சள்","நீலம்"],["தங்கபுஷ்பராகம்","கனகபுஷ்பராகம்"],["கருப்பு","சிவப்பு"],["8,17,26"]],"1-9":[["1,10,19,28","9,18,27","6,15,24"],["மஞ்சள்","நீலம்"],["கனகபுஷ்பராகம்","மாணிக்கம்","தங்கபுஷ்பராகம்"],["கருப்பு","பச்சை"],["7,16,25","8,17,26"]],"2-1":[["7,16,25","6,15,24","1,10,19,28"],["மஞ்சள்","வெளிர்நீலம்","இளம்பச்சை"],["தங்கபுஷ்பராகம்","வைடுரியம்","முத்து"],["கருப்பு","சிவப்பு"],["9,18,27","8,17,26"]],"2-2":[["7,16,25","6,15,24"],["பச்சை","இளநீலம்"],["வைடுரியம்","முத்து"],["சிகப்பு"],["9,18,27"]],"2-3":[["7,16,25","3,12,21,30","5,14,23"],["இளம்மஞ்சள்","இளநீலம்"],["வைடுரியம்","முத்து"],["சிகப்பு"],["9,18,27","6,15,24"]],"2-4":[["6,15,24","2,11,20,29","1,10,19,28"],["இளம்மஞ்சள்","இளநீலம்","பச்சை"],["வைடுரியம்","முத்து"],["கருப்பு","சிவப்பு"],["9,18,27","8,17,26"]],"2-5":[["7,16,25","5,14,23","6,15,24"],["பச்சை","சாம்பல்நிறம்"],["வைடுரியம்","முத்து","சந்திரகாந்தக்கல்"],["சிவப்பு"],["9,18,27"]],"2-6":[["7,16,25","6,15,24"],["இளநீலம்","பச்சை"],["வைடுரியம்","சந்திரகாந்தக்கல்","ஜேட்"],["சிவப்பு","ஆரஞ்சு","ரோஸ்","கத்தரிப்பூ"],["9,18,27"]],"2-7":[["6,15,24","7,16,25"],["இளம்மஞ்சள்","வெளிர்நீலம்","பச்சை"],["வைடுரியம்","முத்து","சந்திரகாந்தக்கல்","ஜேட்"],["சிவப்பு"],["9,18,27"]],"2-8":[["7,16,25","5,14,23","6,15,24"],["பச்சை","கருநீலம்","மஞ்சள்"],["வைடுரியம்","முத்து","சந்திரகாந்தக்கல்"],["கருப்பு","சிவப்பு"],["9,18,27"]],"2-9":[["6,15,24","5,14,23"],["இளநீலம்","இளம்மஞ்சள்"],["வைடுரியம்","முத்து","சந்திரகாந்தக்கல்"],["சிவப்பு"],["9,18,27"]],"3-1":[["3,12,21,30","9,18,27","1,10,19,28"],["ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ","நீலம்","மஞ்சள்"],["தங்கபுஷ்பராகம்","கனகபுஷ்பராகம்","எமிதிஸ்ட்"],["கருப்பு","பச்சை"],["6,15,24"]],"3-2":[["3,12,21,30","7,16,25","5,14,23"],["ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ"],["எமிதிஸ்ட்","சந்திரகாந்தக்கல்","டைகர்ஸ் ஐ"],["பச்சை","சிகப்பு"],["6,15,24","9,18,27"]],"3-3":[["3,12,21,30","9,18,27","5,14,23"],["ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ"],["எமிதிஸ்ட்"],["பச்சை"],["6,15,24"]],"3-4":[["3,12,21,30","1,10,19,28"],["ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ","இளம்மஞ்சள்","இளம்நீலம்"],["கனகபுஷ்பராகம்","எமிதிஸ்ட்"],["பச்சை"],["6,15,24"]],"3-5":[["3,12,21,30","5,14,23","9,18,27"],["ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ","சாம்பல்நிறம்","இளம்நீலம்"],["எமிதிஸ்ட்","வைரம்","சிர்கான்"],["பச்சை"],["6,15,24"]],"3-6":[["1,10,19,28","9,18,27"],["இளநீலம்","இளமஞ்சள்"],["தங்கபுஷ்பராகம்","கனகபுஷ்பராகம்","வெண்புஷ்பராகம்"],[],[]],"3-7":[["2,11,20,29","3,12,21,30"],["இளநீலம்","ஆரஞ்சு","கத்தரிப்பூ","மஞ்சள்"],["எமிதிஸ்ட்","வைடுரியம்"],["சிகப்பு"],["6,15,24"]],"3-8":[["3,12,21,30","5,14,23","1,10,19"],["ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ","மஞ்சள்"],["எமிதிஸ்ட்","நீலக்கல்"],["சிகப்பு","கருப்பு","பச்சை"],["6,15,24","8,17,26"]],"3-9":[["3,12,21,30","5,14,23","1,10,19"],["ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ","சிகப்பு"],["எமிதிஸ்ட்","பவளம்","நவரத்தினம்"],["பச்சை"],["6,15,24","2,11,20,29","7,16,25"]],"4-1":[["1,10,19,28","6,15,24"],["மஞ்சள்","நீலம்"],["கோமேதகம்","இளம்நீலக்கல்"],["கருப்பு","சிகப்பு"],["8,17,26"]],"4-2":[["6,15,24","1,10,19,28"],["மஞ்சள்","இளம்நீலம்","சந்தனகலர்","வெளிர்பச்சை"],["கோமேதகம்","இளம்நீலக்கல்"],["கருப்பு","சிகப்பு","காபிகலர்"],["8,17,26"]],"4-3":[["1,10,19,28","3,12,21,30"],["மஞ்சள்","இளம்நீலம்","கத்தரிப்பூ","ரோஸ்","ஆரஞ்சு"],["கோமேதகம்","இளம்நீலக்கல்"],["கருப்பு","சிகப்பு","பச்சை"],["8,17,26","6,15,24"]],"4-4":[["1,10,19,28","6,15,24"],["மஞ்சள்","இளம்நீலம்","சந்தனகலர்"],["கோமேதகம்","வெளிர்நீலக்கல்"],["கருப்பு","சிகப்பு","காபிகலர்"],["8,17,26"]],"4-5":[["1,10,19,28","6,15,24","5,14,23"],["மஞ்சள்","இளம்நீலம்","சந்தனகலர்","சாம்பல்நிறம்"],["கோமேதகம்","வைரம்","இளம்நீலக்கல்"],["கருப்பு","சிகப்பு","காபிகலர்"],["8,17,26"]],"4-6":[["1,10,19,28","6,15,24"],["மஞ்சள்","இளம்நீலம்","இளம்பச்சை"],["கோமேதகம்","இளம்நீலக்கல்"],["கருப்பு","சிகப்பு","கத்தரிப்பூ"],["8,17,26","3,12,21,30"]],"4-7":[["6,15,24","1,10,19,28"],["மஞ்சள்","இளம்நீலம்","இளம்பச்சை"],["கோமேதகம்","இளம்நீலக்கல்"],["கருப்பு","சிகப்பு","காபிகலர்"],["8,17,26","9,18,27"]],"4-8":[["1,10,19,28","6,15,24","5,14,23"],["மஞ்சள்","நீலம்","இளம்நீலம்"],["கோமேதகம்","நீலக்கல்"],["கருப்பு","சிகப்பு","காபிகலர்"],["8,17,26"]],"4-9":[["6,15,24","1,10,19,28","5,14,23"],["மஞ்சள்","நீலம்","சிவப்பு"],["கோமேதகம்","இளம்நீலக்கல்"],["கருப்பு","காபிகலர்"],["8,17,26","2,11,20,29","7,16,25"]],"5-1":[["5,14,23","1,10,19,28","6,15,24"],["சாம்பல்நிறம்","மஞ்சள்","இளநீலம்"],["வைரம்","ஜிர்கான்","கனகபுஷ்பராகம்"],["கருப்பு"],[]],"5-2":[["5,14,23","7,16,25"],["சாம்பல்நிறம்","இளம்பச்சை","இளநீலம்"],["வைரம்","ஜிர்கான்","டைகர்ஸ் ஐ","மூன்ஸ்டோன்"],["சிகப்பு"],["9,18,27"]],"5-3":[["5,14,23","3,12,21,30","9,18,27"],["இளநீலம்","சாம்பல்நிறம்","ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ"],["வைரம்","ஜிர்கான்","எமிதிஸ்ட்"],["பச்சை"],["6,15,24"]],"5-4":[["5,14,23","1,10,19,28","6,15,24"],["இளமஞ்சள்","இளநீலம்","சாம்பல்நிறம்"],["வைரம்","ஜிர்கான்","கோமேதகம்"],["கருப்பு"],[]],"5-5":[["5,14,23","9,18,27","3,12,21,30"],["சாம்பல்நிறம்"],["வைரம்","ஜிர்கான்"],[],[]],"5-6":[["5,14,23","6,15,24","1,10,19,28"],["சாம்பல்நிறம்","இளம்பச்சை","இளநீலம்"],["வைரம்","ஜிர்கான்","மரகதம்"],["ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ"],["3,12,21,30"]],"5-7":[["5,14,23","2,11,20,29","6,15,24"],["சாம்பல்நிறம்","பச்சை","இளநீலம்","இளமஞ்சள்"],["வைரம்","ஜிர்கான்"],["சிகப்பு"],["9,18,27"]],"5-8":[["5,14,23","6,15,24","1,10,19,28"],["நீலம்","சாம்பல்நிறம்"],["வைரம்","ஜிர்கான்"],["கருப்பு","சிகப்பு"],[]],"5-9":[["5,14,23","9,18,27","6,15,24","3,12,21,30"],["சிகப்பு","சாம்பல்நிறம்"],["வைரம்","ஜிர்கான்","பவளம்"],["பச்சை"],["2,11,20,29","7,16,25"]],"6-1":[["1,10,19,28","6,15,24","9,18,27"],["மஞ்சள்","பச்சை"],["எமரால்ட் (மரகதம்)"],["ஆரஞ்சு","ரோஸ்"],["3,12,21,30"]],"6-2":[["6,15,24","7,16,25","1,10,19,28"],["பச்சை","இளநீலம்"],["மரகதம்","ஜேட்","டைகர்ஸ் ஐ","மூன்ஸ்டோன்"],["சிகப்பு","ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ"],["3,12,21,30"]],"6-3":[["1,10,19,28","9,18,27"],["இளம்மஞ்சள்","இளநீலம்"],["தங்கபுஷ்பராகம்","கனகபுஷ்பராகம்"],[],[]],"6-4":[["6,15,24","1,10,19,28"],["பச்சை","இளநீலம்","மஞ்சள்"],["மரகதம்","கோமேதகம்"],["ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ","கருப்பு","சிவப்பு"],["3,12,21,30"]],"6-5":[["6,15,24","1,10,19,28","5,14,23"],["பச்சை","நீலம்","சாம்பல்நிறம்","மஞ்சள்"],["மரகதம்"],["ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ"],["3,12,21,30"]],"6-6":[["1,10,19,28","6,15,24","9,18,27"],["பச்சை","வெளிர்நீலம்"],["மரகதம்"],["ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ"],["3,12,21,30"]],"6-7":[["6,15,24","2,11,20,29"],["பச்சை","இளநீலம்","இளம்மஞ்சள்"],["மரகதம்","ஜேட்"],["ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ","சிவப்பு"],["3,12,21,30","9,18,27"]],"6-8":[["6,15,24","5,14,23"],["நீலம்","பச்சை","மஞ்சள்"],["மரகதம்","நீலக்கல்"],["கருப்பு","சிவப்பு","ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ"],["3,12,21,30"]],"6-9":[["6,15,24","9,18,27"],["இளம்பச்சை","சிகப்பு","இளநீலம்"],["மரகதம்","பவளம்"],["ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ"],["3,12,21,30"]],"7-1":[["6,15,24","1,10,19,28","2,11,20,29"],["பச்சை","மஞ்சள்","நீலம்","சந்தனநிறம்"],["மூன்ஸ்டோன்","முத்து","வைடுரியம்","தங்கபுஷ்பராகம்","கனகபுஷ்பராகம்"],["கருப்பு","சிகப்பு"],["9,18,27","8,17,26"]],"7-2":[["6,15,24","2,11,20,29"],["பச்சை","இளநீலம்","மஞ்சள்"],["வைடுரியம்","சந்திரகாந்தக்கல்","டைகர்ஸ் ஐ"],["சிகப்பு"],["9,18,27"]],"7-3":[["2,11,20,29","5,14,23","3,12,21,30"],["இளநீலம்","இளம்மஞ்சள்"],["வைடுரியம்","முத்து","மூன்ஸ்டோன்","டைகர்ஸ் ஐ"],["சிகப்பு"],["9,18,27","6,15,24"]],"7-4":[["6,15,24","1,10,19,28","2,11,20,29"],["பச்சை","மஞ்சள்","நீலம்"],["வைடுரியம்","மூன்ஸ்டோன்","கோமேதகம்","டைகர்ஸ் ஐ"],["சிகப்பு","கருப்பு"],["9,18,27","8,17,26"]],"7-5":[["2,11,20,29","5,14,23","6,15,24"],["பச்சை","மஞ்சள்","சாம்பல்நிறம்","லேசானநீலம்"],["வைடுரியம்","டைகர்ஸ் ஐ","மூன்ஸ்டோன்","வைரம்"],["சிகப்பு","கருப்பு"],["9,18,27"]],"7-6":[["2,11,20,29","6,15,24","1,10,19,28"],["பச்சை","இளநீலம்","இளம்மஞ்சள்"],["வைடுரியம்","மூன்ஸ்டோன்","டைகர்ஸ் ஐ"],["ரோஸ்","ஆரஞ்சு","சிகப்பு","கத்தரிப்பூ"],["9,18,27","3,12,21,30"]],"7-7":[["2,11,20,29","6,15,24","5,14,23"],["பச்சை","இளநீலம்","இளம்மஞ்சள்"],["வைடுரியம்","முத்து","மூன்ஸ்டோன்","டைகர்ஸ் ஐ"],["சிகப்பு"],["9,18,27"]],"7-8":[["2,11,20,29","5,14,23","6,15,24"],["பச்சை","நீலம்","மஞ்சள்"],["வைடுரியம்","மூன்ஸ்டோன்","டைகர்ஸ் ஐ"],["சிகப்பு"],["9,18,27","8,17,26"]],"7-9":[["6,15,24","5,14,23"],["இளநீலம்","இளம்மஞ்சள்","மஞ்சள்"],["வைடுரியம்","மூன்ஸ்டோன்","டைகர்ஸ் ஐ"],[],[]],"8-1":[["5,14,23","6,15,24","1,10,19,28"],["நீலம்","மஞ்சள்"],["நீலக்கல்","கனகபுஷ்பராகம்","நீல அக்வாமரின்"],["கருப்பு","சிகப்பு"],["8,17,26"]],"8-2":[["5,14,23","6,15,24","7,16,25"],["நீலம்","பச்சை","மஞ்சள்"],["நீலக்கல்","வைடுரியம்","சந்திரகாந்தக்கல்","டைகர்ஸ் ஐ"],["கருப்பு","சிகப்பு"],["9,18,27","8,17,26"]],"8-3":[["5,14,23","3,12,21,30","1,10,19,28"],["நீலம்","மஞ்சள்","கத்தரிப்பூ"],["நீலக்கல்","எமிதிஸ்ட்"],["கருப்பு","சிகப்பு","பச்சை"],["8,17,26","6,15,24"]],"8-4":[["5,14,23","6,15,24","1,10,19,28"],["நீலம்","மஞ்சள்"],["நீலக்கல்","இளம்நீலக்கல்","கோமேதகம்"],["கருப்பு","சிகப்பு"],["9,18,27"]],"8-5":[["5,14,23","6,15,24","1,10,19,28"],["நீலம்","மஞ்சள்","சாம்பல்நிறம்"],["நீலக்கல்","வைரம்"],["கருப்பு","சிகப்பு"],["8,17,26"]],"8-6":[["5,14,23","6,15,24","1,10,19,28"],["நீலம்","பச்சை","மஞ்சள்"],["நீலக்கல்","மரகதம்"],["கருப்பு","சிகப்பு"],["3,12,21,30","8,17,26"]],"8-7":[["5,14,23","6,15,24"],["நீலம்","மஞ்சள்","பச்சை"],["முத்து","நீலக்கல்","வைடுரியம்","மூன்ஸ்டோன்"],["கருப்பு","சிகப்பு"],["8,17,26"]],"8-8":[["5,14,23","6,15,24","1,10,19,28"],["நீலம்","மஞ்சள்"],["நீலக்கல்"],["கருப்பு","சிகப்பு"],["9,18,27"]],"8-9":[["5,14,23","6,15,24","9,18,27","1,10,19,28"],["நீலம்","மஞ்சள்"],["நீலக்கல்","நீல அக்வாமரின்"],["கருப்பு","பச்சை"],["8,17,26","7,16,25","2,11,20,29"]],"9-1":[["5,14,23","6,15,24","9,18,27","1,10,19,28"],["இளநீலம்","மஞ்சள்","சிகப்பு"],["பவளம்","மாணிக்கம்","கனகபுஷ்பராகம்","தங்கபுஷ்பராகம்","நவரத்தினம்"],["கருப்பு","பச்சை"],["2,11,20,29","7,16,25"]],"9-2":[["6,15,24","5,14,23"],["இளநீலம்","மஞ்சள்","நீலம்"],["மூன்ஸ்டோன்","வைடுரியம்","டைகர்ஸ் ஐ"],[],[]],"9-3":[["9,18,27","5,14,23","3,12,21,30"],["இளநீலம்","மஞ்சள்","சிகப்பு","கத்தரிப்பூ","ரோஸ்","ஆரஞ்சு"],["பவளம்","எமிதிஸ்ட்","நவரத்தினம்"],["பச்சை"],["2,11,20,29","7,16,25"]],"9-4":[["9,18,27","5,14,23","1,10,19,28","6,15,24"],["இளநீலம்","சிகப்பு","இளம்மஞ்சள்"],["பவளம்","கோமேதகம்","இளம்நீலக்கல்","நவரத்தினம்"],["பச்சை","கருப்பு"],["2,11,20,29","7,16,25"]],"9-5":[["9,18,27","5,14,23","6,15,24"],["இளநீலம்","சிகப்பு","சாம்பல்நிறம்"],["பவளம்","வைரம்","நவரத்தினம்"],["பச்சை"],["2,11,20,29","7,16,25"]],"9-6":[["9,18,27","1,10,19,28","6,15,24"],["இளநீலம்","சிகப்பு","இளம்மஞ்சள்"],["பவளம்"],["கரும்பச்சை","ரோஸ்","ஆரஞ்சு","கத்தரிப்பூ"],["2,11,20,29","7,16,25"]],"9-7":[["6,15,24"],["இளநீலம்","மஞ்சள்"],["மூன்ஸ்டோன்","வைடுரியம்"],[],[]],"9-8":[["6,15,24","5,14,23","9,18,27"],["சிகப்பு","நீலம்","மஞ்சள்"],["பவளம்","நீலக்கல்"],["கருப்பு","காப்பிகலர்","பச்சை"],["2,11,20,29","7,16,25","8,17,26"]],"9-9":[["6,15,24","5,14,23","9,18,27"],["சிகப்பு","நீலம்","மஞ்சள்"],["பவளம்"],["பச்சை"],["2,11,20,29","7,16,25"]]};
  const PLANETS={1:['Sun','சூரியன்'],2:['Moon','சந்திரன்'],3:['Jupiter','குரு'],4:['Rahu','ராகு'],5:['Mercury','புதன்'],6:['Venus','சுக்கிரன்'],7:['Ketu','கேது'],8:['Saturn','சனி'],9:['Mars','செவ்வாய்']};
  const LETTER={A:1,J:1,I:1,Y:1,Q:1,B:2,K:2,R:2,C:3,G:3,L:3,S:3,D:4,M:4,T:4,E:5,H:5,N:5,X:5,U:6,V:6,W:6,O:7,Z:7,F:8,P:8};
  const COLOR_EN={'மஞ்சள்':'Yellow','இளம் நீலம்':'Light Blue','இளநீலம்':'Light Blue','இளம்மஞ்சள்':'Light Yellow','இளமஞ்சள்':'Light Yellow','லேசான நீலம்':'Pale Blue','லேசானநீலம்':'Pale Blue','வெளிர்நீலம்':'Pale Blue','பச்சை':'Green','இளம்பச்சை':'Light Green','வெளிர்பச்சை':'Pale Green','நீலம்':'Blue','கருநீலம்':'Dark Blue','சாம்பல்நிறம்':'Grey','ரோஸ்':'Rose / Pink','ஆரஞ்சு':'Orange','கத்தரிப்பூ':'Violet','கத்தரிப்பூ நிறம்':'Violet','சிகப்பு':'Red','சிவப்பு':'Red','சந்தனகலர்':'Sandal','சந்தனநிறம்':'Sandal','கருப்பு':'Black','காப்பிகலர்':'Coffee / Brown','கரும்பச்சை':'Dark Green'};
  const GEM_EN={'கனகபுஷ்பராகம்':'Kanaka Pushparagam','மாணிக்கம்':'Ruby','தங்கபுஷ்பராகம்':'Thanga Pushparagam','முத்து':'Pearl','வைடுரியம்':"Cat's Eye",'எமிதிஸ்ட்':'Amethyst','இளம்நீலக்கல்':'Light Blue Stone','வெளிர்நீலக்கல்':'Pale Blue Stone','மரகதம்':'Emerald','எமரால்ட் (மரகதம்)':'Emerald','சந்திரகாந்தக்கல்':'Moonstone','மூன்ஸ்டோன்':'Moonstone','ஜேட்':'Jade','டைகர்ஸ் ஐ':"Tiger's Eye",'கோமேதகம்':'Hessonite','வைரம்':'Diamond','சிர்கான்':'Zircon','ஜிர்கான்':'Zircon','பவளம்':'Coral','நவரத்தினம்':'Navaratna','நீலக்கல்':'Blue Sapphire','நீல அக்வாமரின்':'Blue Aquamarine','வெண்புஷ்பராகம்':'White Pushparagam'};
  const reduce=n=>{n=Math.abs(Number(n)||0); while(n>9)n=String(n).split('').reduce((a,c)=>a+(+c||0),0); return n||0;};
  const tamilToLatin=(src)=>{
    let s=String(src||'').normalize('NFC');
    const indep={'அ':'A','ஆ':'A','இ':'I','ஈ':'I','உ':'U','ஊ':'U','எ':'E','ஏ':'E','ஐ':'AI','ஒ':'O','ஓ':'O','ஔ':'AU'};
    const cons={'க':'K','ங':'N','ச':'S','ஞ':'N','ட':'T','ண':'N','த':'T','ந':'N','ப':'P','ம':'M','ய':'Y','ர':'R','ல':'L','வ':'V','ழ':'L','ள':'L','ற':'R','ன':'N','ஜ':'J','ஷ':'S','ஸ':'S','ஹ':'H'};
    const vowel={'ா':'A','ி':'I','ீ':'I','ு':'U','ூ':'U','ெ':'E','ே':'E','ை':'AI','ொ':'O','ோ':'O','ௌ':'AU'};
    let out='';
    for(let i=0;i<s.length;i++){
      const ch=s[i];
      if(indep[ch]){out+=indep[ch];continue;}
      if(cons[ch]){
        const nx=s[i+1]||''; out+=cons[ch];
        if(nx==='்'){i++;continue;}
        if(vowel[nx]){out+=vowel[nx];i++;continue;}
        out+='A'; continue;
      }
      if(/[A-Za-z]/.test(ch))out+=ch.toUpperCase();
    }
    return out;
  };
  const calc=(name,dob)=>{
    const parts=String(dob||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(!parts)return null;
    const y=parts[1],m=parts[2],d=parts[3];
    const body=reduce(Number(d));
    const life=reduce((y+m+d).split('').reduce((a,c)=>a+(+c||0),0));
    const latin=/[\u0B80-\u0BFF]/.test(String(name||''))?tamilToLatin(name):String(name||'').toUpperCase();
    const nameTotal=[...latin].reduce((a,c)=>a+(LETTER[c]||0),0);
    const nameNumber=nameTotal?reduce(nameTotal):0;
    return {body,life,nameNumber,nameTotal,latin,profile:MATRIX[body+'-'+life]||null};
  };
  const esc=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const list=(arr,lang,kind)=>{if(!arr||!arr.length)return lang==='ta'?'இல்லை':'None'; return arr.map(x=>lang==='ta'?x:(kind==='color'?(COLOR_EN[x]||x):kind==='gem'?(GEM_EN[x]||x):x)).join(', ');};
  window.__smvRenderNumerologyModule=function(name,dob,lang){
    const ta=lang==='ta', r=calc(name,dob);
    if(!r)return `<div class="adv-section numerology-module"><p class="small">${ta?'எண் கணிதத்திற்கு பிறந்த தேதி தேவை.':'Date of birth is required for Numerology.'}</p></div>`;
    const p=r.profile||[[],[],[],[],[]];
    const planet=n=>n?(ta?PLANETS[n][1]:PLANETS[n][0]):'—';
    const num=n=>n?`${n} (${planet(n)})`:'—';
    const rows=[
      [ta?'பிறந்த தேதி':'Date of Birth',dob],
      [ta?'பெயர்':'Name',name||'—'],
      [ta?'உடல் எண்':'Body Number',num(r.body)],
      [ta?'உயிர் எண்':'Life Number',num(r.life)],
      [ta?'பெயர் எண்':'Name Number',num(r.nameNumber)],
      [ta?'யோகமான தேதிகள்':'Lucky Dates',list(p[0],lang)],
      [ta?'யோகமான நிறங்கள்':'Lucky Colors',list(p[1],lang,'color')],
      [ta?'யோகமான மோதிரக்கல்':'Lucky Gemstones',list(p[2],lang,'gem')],
      [ta?'ஆகாத நிறங்கள்':'Unfavourable Colors',list(p[3],lang,'color')],
      [ta?'ஆகாத தேதிகள்':'Unfavourable Dates',list(p[4],lang)]
    ];
    const trs=rows.map(x=>`<tr><th style="text-align:left;white-space:normal">${esc(x[0])}</th><td>${esc(x[1])}</td></tr>`).join('');
    const translit=/[\u0B80-\u0BFF]/.test(String(name||''))?`<p class="small" style="margin-top:10px">${ta?'குறிப்பு: PDF-இல் பெயர் எண் A–Z எழுத்து மதிப்புகளால் கொடுக்கப்பட்டுள்ளது. தமிழ் பெயர் உள்ளீட்டில் phonetic transliteration செய்து அதே A–Z மதிப்புகள் பயன்படுத்தப்படுகின்றன.':'Note: the source defines Name Number with A–Z values. Tamil-script names are phonetically transliterated before applying the same A–Z values.'}</p>`:'';
    return `<div class="adv-section numerology-module"><h3>🔢 ${ta?'எண் கணித முடிவு':'Numerology Result'}</h3><div class="adv-table-wrap"><table class="adv-wide"><tbody>${trs}</tbody></table></div>${translit}</div>`;
  };
})();

  function mountTrueBphsIshtaKashta(chart, language, rootId){
    const root=document.getElementById(rootId);
    if(!root||!chart||!Array.isArray(chart.planets))return;
    const ishtaHost=root.querySelector('.smv-advanced-part.chart-analysis > .smv-advanced-part-content');
    if(!ishtaHost)return;
    ishtaHost.querySelectorAll('[data-smv-ishta-kashta="1"]').forEach(node=>node.remove());
    const ta=language!=='en';
    const escText=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const tamilToEnglish=Object.freeze({'சூரியன்':'Sun','சந்திரன்':'Moon','செவ்வாய்':'Mars','புதன்':'Mercury','குரு':'Jupiter','சுக்கிரன்':'Venus','சனி':'Saturn'});
    const grahas=['சூரியன்','சந்திரன்','செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி'].map(name=>chart.planets.find(p=>p?.name===name)).filter(Boolean);
    if(grahas.length!==7)return;
    // Render the integrated engine output only. Do not independently reconstruct
    // Chesta-for-Phala or recompute Ishta/Kashta in the presentation layer.
    const rows=grahas.map(p=>{
      const result=p.strength6?.ishtaKashta;
      const ready=result?.available===true;
      return {
        name:p.name,
        uchcha:ready&&Number.isFinite(result.uchchaBala)?result.uchchaBala:null,
        cheshta:ready&&Number.isFinite(result.cheshtaForPhala)?result.cheshtaForPhala:null,
        ishta:ready&&Number.isFinite(result.ishtaPhala)?result.ishtaPhala:null,
        kashta:ready&&Number.isFinite(result.kashtaPhala)?result.kashtaPhala:null
      };
    });
    const fmt=v=>Number.isFinite(v)?Number(v).toFixed(2):'—';
    const heads=ta?['கிரகம்','உச்ச பலம்','சேஷ்டா-பலன் உள்ளீடு','இஷ்ட பலம்','கஷ்ட பலம்']:['Planet','Uchcha Bala','Chesta-for-Phala input','Ishta Phala','Kashta Phala'];
    const body=rows.map(row=>'<tr><td><b>'+escText(ta?row.name:tamilToEnglish[row.name])+'</b></td><td>'+fmt(row.uchcha)+'</td><td>'+fmt(row.cheshta)+'</td><td><b>'+fmt(row.ishta)+'</b></td><td><b>'+fmt(row.kashta)+'</b></td></tr>').join('');
    const note=ta
      ?'BPHS அத்தியாயம் 28, சுலோகங்கள் 2–6: இஷ்ட பலம் = (உச்ச பலம் + சேஷ்டா-பலன் உள்ளீடு) ÷ 2; கஷ்ட பலம் = 60 − இஷ்ட பலம். சூரியனுக்கு தனி 90° விதியும், சந்திரனுக்கு சந்திரன் − நிரயண சூரியன் விதியும் உண்டு. செவ்வாய் முதல் சனி வரை BPHS அத்தியாயம் 27-இன் அதே Effective Lahiri சேஷ்டா கெந்திரம் பயன்படுத்தப்படுகிறது.'
      :'BPHS Chapter 28, verses 2–6: Ishta = (Uchcha Bala + Cheshta-for-Phala) / 2; Kashta = 60 − Ishta. The Sun uses its separate 90° rule; the Moon uses Moon minus the effective-Lahiri sidereal Sun. Mars–Saturn use the same effective-Lahiri Cheshta Kendra as BPHS Chapter 27.';
    const html='<div class="adv-section part1-ishta-kashta" data-smv-ishta-kashta="1" data-engine-source="TRUE_BPHS_CH28_RASMI_ISHTA_KASHTA" data-reference-frame="NAELOS_TRUE_ECLIPTIC_OF_DATE_EFFECTIVE_LAHIRI_V1"><h4>🌗 '+(ta?'இஷ்ட பலம் / கஷ்ட பலம் (BPHS 28)':'Ishta Bala / Kashta Bala (BPHS Ch.28)')+'</h4><div class="adv-table-wrap smv-ishta-kashta-scroll"><table class="adv-wide smv-ishta-kashta-table"><thead><tr>'+heads.map(x=>'<th>'+escText(x)+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div><p class="small smv-ishta-kashta-note">'+escText(note)+'</p></div>';
    const shadbala=ishtaHost.querySelector('.part1-planetary-strength');
    if(shadbala)shadbala.insertAdjacentHTML('afterend',html);else ishtaHost.insertAdjacentHTML('beforeend',html);
    const ishtaSection=ishtaHost.querySelector('[data-smv-ishta-kashta="1"]');
    const bhavaSection=root.querySelector('.smv-bhava-bala-section');
    if(ishtaSection&&bhavaSection)ishtaSection.insertAdjacentElement('afterend',bhavaSection);
  }

  function renderAdvancedAstrology(data, lang, rootId){
    window.__smvDeitiesData=data;
    const box=document.getElementById(rootId); if(!box)return;
    const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    // Shared rendering helpers must be initialized before any Phase 1/2/3 section uses them.
    const escSafe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const ta=lang==='ta';
    const R=ta?['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்']:['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
    const planetMap={சூரியன்:'Sun',சந்திரன்:'Moon',செவ்வாய்:'Mars',புதன்:'Mercury',குரு:'Jupiter',சுக்கிரன்:'Venus',சனி:'Saturn',ராகு:'Rahu',கேது:'Ketu'};
    const nakMap={அஸ்வினி:'Ashwini',பரணி:'Bharani',கார்த்திகை:'Krittika',ரோகிணி:'Rohini',மிருகசீரிஷம்:'Mrigashira',திருவாதிரை:'Ardra',புனர்பூசம்:'Punarvasu',பூசம்:'Pushya',ஆயில்யம்:'Ashlesha',மகம்:'Magha',பூரம்:'Purva Phalguni',உத்திரம்:'Uttara Phalguni',ஹஸ்தம்:'Hasta',சித்திரை:'Chitra',சுவாதி:'Swati',விசாகம்:'Vishakha',அனுஷம்:'Anuradha',கேட்டை:'Jyeshtha',மூலம்:'Mula',பூராடம்:'Purva Ashadha',உத்திராடம்:'Uttara Ashadha',திருவோணம்:'Shravana',அவிட்டம்:'Dhanishtha',சதயம்:'Shatabhisha',பூரட்டாதி:'Purva Bhadrapada',உத்திரட்டாதி:'Uttara Bhadrapada',ரேவதி:'Revati'};
    const raw=v=>{if(v&&typeof v==='object'){return v.name??v.label??v.value??v.rasi??v.planet??v.nakshatra??'';}return v??'';};
    const P=v=>{const q=raw(v);const rev={Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது'};return ta?(rev[q]||String(q)):planetMap[q]||String(q);}; const PS=v=>{const q=raw(v);const m={சூரியன்:'Su',சந்திரன்:'Mo',செவ்வாய்:'Ma',புதன்:'Me',குரு:'Ju',சுக்கிரன்:'Ve',சனி:'Sa',ராகு:'Ra',கேது:'Ke',Sun:'Su',Moon:'Mo',Mars:'Ma',Mercury:'Me',Jupiter:'Ju',Venus:'Ve',Saturn:'Sa',Rahu:'Ra',Ketu:'Ke'};return m[q]||String(q||'');};
    const N=v=>nakEnglish(raw(v));
    const nakEnglish=v=>{const q=String(v??'').trim().replace('மிருகசீரிடம்','மிருகசீரிஷம்');const en=['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishtha','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];const ta=['அஸ்வினி','பரணி','கார்த்திகை','ரோகிணி','மிருகசீரிஷம்','திருவாதிரை','புனர்பூசம்','பூசம்','ஆயில்யம்','மகம்','பூரம்','உத்திரம்','ஹஸ்தம்','சித்திரை','சுவாதி','விசாகம்','அனுஷம்','கேட்டை','மூலம்','பூராடம்','உத்திராடம்','திருவோணம்','அவிட்டம்','சதயம்','பூரட்டாதி','உத்திரட்டாதி','ரேவதி'];let i=en.findIndex(n=>q.toLowerCase()===n.toLowerCase()||q.toLowerCase().includes(n.toLowerCase()));if(i>=0)return en[i];i=ta.findIndex(n=>q===n||q.includes(n));return i>=0?(en[i]||q):q||'—'};
    const rasiMap={மேஷம்:'Aries',ரிஷபம்:'Taurus',மிதுனம்:'Gemini',கடகம்:'Cancer',சிம்மம்:'Leo',கன்னி:'Virgo',துலாம்:'Libra',விருச்சிகம்:'Scorpio',தனுசு:'Sagittarius',மகரம்:'Capricorn',கும்பம்:'Aquarius',மீனம்:'Pisces'};
    const S=v=>{const q=raw(v);return ta?String(q):rasiMap[q]||String(q);};
    const labels=ta?{bav:'BAV — பின்னாஷ்டகவர்க்கம்',sav:'SAV — சர்வாஷ்டகவர்க்கம்',refs:'கணக்கீட்டில் பயன்படுத்திய ஆதாரங்கள்',total:'மொத்தம்',validate:'சரிபார்ப்பு',varga:'வர்க்க கட்டங்கள்',avas:'அவஸ்தை',avk:'அவகஹடா சக்கரம்',kota:'கோட்டா சக்கரம்',sud:'சுதர்சன சக்கரம்',sbc:'சர்வதோபத்ர சக்கரம்',planet:'கிரகம்',rasi:'ராசி',degree:'பாகை',nak:'நட்சத்திரம்',pada:'பாதம்',house:'பாவம்',motion:'நிலை'}:{bav:'BAV — Bhinnashtakavarga',sav:'SAV — Sarvashtakavarga',total:'Total',varga:'Divisional Charts',avas:'Avastha',avk:'Avakhada Chakra',kota:'Kota Chakra',sud:'Sudarshana Chakra',sbc:'Sarvatobhadra Chakra',planet:'Planet',rasi:'Rasi',degree:'Degree',nak:'Nakshatra',pada:'Pada',house:'House',motion:'Motion'};
    const title=(en,taText)=>ta?taText:en;
    const dmsLocal=v=>{const x=((Number(v)%30)+30)%30;if(!Number.isFinite(x))return '—';const d=Math.floor(x);const mf=(x-d)*60;const m=Math.floor(mf);let sec=Math.round((mf-m)*60);if(sec>=60)return `${d}°${String(m+1).padStart(2,'0')}′00″`;return `${d}°${String(m).padStart(2,'0')}′${String(sec).padStart(2,'0')}″`;};
    const englishPlanetNames={சூரியன்:'Sun',சந்திரன்:'Moon',செவ்வாய்:'Mars',புதன்:'Mercury',குரு:'Jupiter',சுக்கிரன்:'Venus',சனி:'Saturn',ராகு:'Rahu',கேது:'Ketu',Sun:'Sun',Moon:'Moon',Mars:'Mars',Mercury:'Mercury',Jupiter:'Jupiter',Venus:'Venus',Saturn:'Saturn',Rahu:'Rahu',Ketu:'Ketu'};
    const englishizePlanets=v=>{let q=String(v??'—');for(const [taName,enName] of Object.entries(englishPlanetNames)){if(/[\u0B80-\u0BFF]/.test(taName))q=q.split(taName).join(enName);}return q;};
    const av=data.ashtakavarga||{}, bh=Array.isArray(av.bhinna)?av.bhinna:[], sav=Array.isArray(av.sarva)?av.sarva:Array(12).fill(0);
    const signs=R.map((x,i)=>`<th>${i+1}<br>${x}</th>`).join('');
    let h='';
    h+=`<div class="adv-section"><h3>🪐 ${labels.bav}</h3><div class="adv-table-wrap adv-bav-wrap"><table class="adv-wide adv-bav"><thead><tr><th>${labels.planet}</th>${signs}<th>${labels.total}</th></tr></thead><tbody>${bh.map(x=>`<tr><th>${P(x.planet)}</th>${(x.bindus||[]).map(v=>`<td>${v}</td>`).join('')}<td><b>${x.total??''}</b></td></tr>`).join('')}</tbody></table></div>`;
    h+=`<div class="adv-table-wrap adv-sav-wrap"><table class="adv-wide adv-sav"><thead><tr><th>${ta?'ராசி':'Rasi'}</th>${signs}<th>${labels.total}</th></tr></thead><tbody><tr><th>${ta?'SAV':'SAV'}</th>${sav.map(v=>`<td><b>${v}</b></td>`).join('')}<td><b>${av.sarvaTotal??sav.reduce((a,b)=>a+Number(b||0),0)}</b></td></tr></tbody></table></div>`;


    // Book-based Prastaara Ashtakavarga (PAV) and Kakshya presentation.
    const pRefs=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Lagna'];
    const pavBlocks=bh.map(x=>{
      const grid=Array.isArray(x.prastara)?x.prastara:[];
      const rows=pRefs.map((ref,j)=>`<tr><th>${esc(ref)}</th>${Array.from({length:12},(_,si)=>`<td>${grid?.[si]?.[j]?'✓':'·'}</td>`).join('')}</tr>`).join('');
      return `<h4>${P(x.planet)} — ${title('PAV','PAV')}</h4><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${title('From','இருந்து')}</th>${R.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
    }).join('');
    h+=`<div class="adv-section v5-module"><h3>📋 ${title('Prastaara Ashtakavarga (PAV)','பிரஸ்தார அஷ்டகவர்க்கம் (PAV)')}</h3>${pavBlocks}</div>`;
    const kitems=arr(av.kakshya?.items);
    h+=`<div class="adv-section v5-module"><h3>🔢 ${title('Kakshya Chart','கக்ஷ்யா அட்டவணை')}</h3><p class="small">${title('Each sign is divided into eight 3°45′ kakshyas; the first is ruled by Saturn.','ஒவ்வொரு ராசியும் 3°45′ கொண்ட 8 கக்ஷ்யாக்களாகப் பிரிக்கப்படுகிறது; முதல் கக்ஷ்யா சனியால் ஆளப்படுகிறது.')}</p>${simpleTable([labels.planet,labels.rasi,title('Degree','பாகை'),title('Kakshya','கக்ஷ்யா'),title('Lord','அதிபதி'),title('Rekha','ரேகை')],kitems.map(x=>`<tr><td>${P(x.planet)}</td><td>${S(x.rasi)}</td><td>${esc((()=>{const v=Number(x.degree);return Number.isFinite(v)?(dmsLocal(v)):x.degree})())}</td><td>${esc(x.kakshyaIndex)}</td><td>${String(x.lord||'')==='லக்கினம்'?'Lagna':P(x.lord)}</td><td>${x.hasRekha?'✓':'·'}</td></tr>`))}</div>`;
    const rel=data.planetRelations||{};
    const relNames=arr(rel.planets);
    const relText={friend:ta?'நட்பு':'Friend',enemy:ta?'பகை':'Enemy',neutral:ta?'சமம்':'Neutral',adhimitra:ta?'அதிமித்திரம்':'Adhimitra',mitra:ta?'மித்திரம்':'Mitra',sama:ta?'சமம்':'Sama',satru:ta?'சத்ரு':'Satru',adhisatru:ta?'அதிசத்ரு':'Adhisatru'};
    const relLookup=new Map(arr(rel.rows).map(x=>[x.from+'|'+x.to,x]));
    const relationHouse=value=>{if(value==null||String(value).trim()==='')return '—';const n=Number(value);if(!Number.isInteger(n))return title('House','வீடு')+' '+esc(value);const house=n===0?12:n;if(ta)return house+' ம் வீடு';const suffix=house%100>=11&&house%100<=13?'th':house%10===1?'st':house%10===2?'nd':house%10===3?'rd':'th';return house+suffix+' House';};
    const relationMatrix=(field,heading)=>'<section class="smv-relation-matrix-block"><h4>'+heading+'</h4><div class="adv-table-wrap smv-relation-matrix-wrap"><table class="adv-wide smv-relation-matrix"><thead><tr><th>'+title('From / To','இருந்து / வரை')+'</th>'+relNames.map(n=>'<th>'+P(n)+'</th>').join('')+'</tr></thead><tbody>'+relNames.map(from=>'<tr><th>'+P(from)+'</th>'+relNames.map(to=>{if(from===to)return '<td class="smv-rel-diagonal">—</td>';const x=relLookup.get(from+'|'+to);if(!x)return '<td>—</td>';const value=x[field]||'neutral';return '<td class="smv-rel-cell smv-rel-'+value+'"><b>'+relText[value]+'</b><small>'+relationHouse(x.houseFrom)+'</small></td>';}).join('')+'</tr>').join('')+'</tbody></table></div></section>';
    h+='<div class="adv-section v5-module smv-planet-relations"><h3>🤝 '+title('Planet Relations','கிரக உறவுகள்')+'</h3><p class="smv-relation-note">'+title('Rows and columns use the same planet order. Each cell shows the relationship and the house counted from the row planet.','வரிசையும் நெடுவரிசையும் ஒரே கிரக வரிசையில் உள்ளன. ஒவ்வொரு செல்லிலும் வரிசைக் கிரகத்திலிருந்து கணக்கிடப்படும் வீடும் உறவும் காட்டப்படும்.')+'</p>'+relationMatrix('temporary',title('Temporary Relationship','தற்காலிக உறவு'))+relationMatrix('natural',title('Natural / Naisargika Relationship','நைசர்கிக உறவு'))+relationMatrix('compound',title('Panchadha / Compound Relationship','பஞ்சத / கூட்டு உறவு'))+'<p class="smv-relation-note">'+title('Panchadha relationship uses the seven classical planets defined by the source rule table; Rahu and Ketu are not assigned invented natural relationships.','ஆதார விதிகளில் வரையறுக்கப்பட்ட ஏழு பாரம்பரிய கிரகங்களுக்கே பஞ்சத உறவு கணக்கிடப்படுகிறது; ராகு, கேதுவுக்கு ஆதாரமற்ற இயற்கை உறவுகள் கற்பிக்கப்படவில்லை.')+'</p></div>';
    const rem=data.remedies||{};
    const remRows=arr(rem.rows).map(x=>`<tr><td><b>${P(x.planet)}</b></td><td>${esc(x.gemstone)}</td><td>${esc(x.metal)}</td><td>${esc(x.goodDeed)}</td><td>${esc(x.grain)}</td><td>${esc(x.deity)}</td></tr>`).join('');
    h+=`<div class="adv-section v5-module remedial-module"><h3>🪔 ${title('Remedial Measures','பரிகார நடவடிக்கைகள்')}</h3>${simpleTable([title('Planet','கிரகம்'),title('Gemstone','ரத்தினம்'),title('Metal','உலோகம்'),title('Good Deed / Service','நல்ல செயல் / சேவை'),title('Grain','தானியம்'),title('Deity','தெய்வம்')],remRows)}</div>`;

    const avc=av.validation||{}, checks=avc.checks||{};

    const vargaList=arr(data.vargas);
    const vargaOrder=['சூரியன்','சந்திரன்','செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி','ராகு','கேது'];
    const vargaByDivision=new Map(vargaList.map(v=>[v.division,new Map(arr(v.planets).map(p=>[p.planet,p]))]));
    const vargaPlanets=vargaOrder.filter(n=>vargaList.some(v=>arr(v.planets).some(p=>p.planet===n)));
    const vargaCell=(p)=>p?'<div class="smv-varga-cell"><b>'+S(p.rasi||'—')+'</b><span>'+esc(p.degree||'—')+'</span><small>'+esc(p.nakshatra||'—')+' · '+esc(p.pada??'—')+'</small>'+(p.shashtiamsa?.name?'<small>'+esc(p.shashtiamsa.name)+'</small>':'')+'</div>':'<span class="smv-varga-empty">—</span>';
    h+='<div class="adv-section smv-divisional-section"><h3>📊 '+labels.varga+'</h3><p class="smv-varga-note">'+title('One row per planet; each column is a divisional chart. Scroll horizontally to compare D1–D60.','ஒவ்வொரு கிரகத்திற்கும் ஒரே வரி; ஒவ்வொரு நெடுவரிசையும் ஒரு வர்க்கம். D1–D60 ஒப்பிட கிடைமட்டமாக நகர்த்தவும்.')+'</p><div class="adv-table-wrap smv-varga-matrix-wrap"><table class="adv-wide smv-varga-matrix"><thead><tr><th>'+labels.planet+'</th>'+vargaList.map(v=>'<th><b>'+esc(String(v.division||'').replace('-',''))+'</b><small>'+esc(v.name||'')+'</small></th>').join('')+'</tr></thead><tbody>'+vargaPlanets.map(planet=>'<tr><th>'+P(planet)+'</th>'+vargaList.map(v=>'<td>'+vargaCell(vargaByDivision.get(v.division)?.get(planet))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></div>';
    h+=`<div class="adv-section"><h3>🌟 ${labels.avas}</h3><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${labels.planet}</th><th>${labels.rasi}</th><th>${labels.degree}</th><th>Avastha</th><th>Dignity</th><th>${labels.nak}</th><th>${labels.pada}</th></tr></thead><tbody>${arr(data.avastha).map(p=>`<tr><td>${P(p.planet)}</td><td>${S(p.rasi||"—")}</td><td>${esc(p.degree)}</td><td><b>${esc(p.balaAvastha)}</b></td><td>${esc(p.dignity)}</td><td>${esc(nakEnglish(p.nakshatra))}</td><td>${p.pada??''}</td></tr>`).join('')}</tbody></table></div></div>`;
    // §15.4.2–15.4.4: book-based Avastha predictions. Existing §15.4.1 table above is preserved.
    const av154=Array.isArray(data.avastha154?.activity)?data.avastha154:(window.__smvAvastha154?window.__smvAvastha154(data,lang):null);
    const av154Data=av154||null;
    if(av154Data){
      const aLabel=lang==='ta'?{alert:'விழிப்பு நிலை (Alertness)',mood:'மனநிலை / அணுகுமுறை (Attitude & Mood)',act:'⭐ செயல்நிலை / Sayanaadi Avastha',initial:'பெயர் ஆரம்ப ஒலி',sound:'ஒலி எண்',state:'நிலை',meaning:'பொருள்',strength:'செயல் வலிமை',result:'பலன் அளவு',prediction:'தானியங்கி பலன்',calc:'கணக்கீட்டு விவரம்'}:{alert:'Alertness-related Avastha',mood:'Attitude & Mood Avastha',act:'⭐ Activity-related / Sayanaadi Avastha',initial:'Native Initial / Name Sound',sound:'Sound No.',state:'State',meaning:'Meaning',strength:'Activity Strength',result:'Result Level',prediction:'Automatic Prediction',calc:'Calculation Details'};
      const alertRows=arr(av154Data.alertness).map(x=>`<tr><td>${P(x.planet)}</td><td><b>${esc(x.alertState)}</b></td></tr>`).join('');
      h+=`<div class="adv-section avastha154-section"><h3>👁️ ${aLabel.alert}</h3><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${labels.planet}</th><th>${aLabel.state}</th></tr></thead><tbody>${alertRows}</tbody></table></div></div>`;
      h+=`<div class="adv-section avastha154-section"><h3>🧠 ${aLabel.mood}</h3><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${labels.planet}</th><th>${aLabel.state}</th><th>${ta?'விளக்கம்':'Interpretation'}</th></tr></thead><tbody>${arr(av154Data.alertness).map(x=>{const desc={Deepta:ta?'பிரகாசம் / உயர்ந்த வெளிப்பாடு':'Bright / elevated expression',Svastha:ta?'சுயநிலை / இயல்பு':'Comfortable / natural',Mudita:ta?'மகிழ்ச்சி':'Delighted',Saanta:ta?'அமைதி':'Peaceful',Deena:ta?'சோர்வு / தாழ்வு':'Sad / depressed',Duhkhita:ta?'துயரம்':'Distressed',Vikala:ta?'குழப்பம் / குறைபாடு':'Confused / constrained',Khala:ta?'தந்திரமான போக்கு':'Scheming tendency',Kopita:ta?'கோபம்':'Angry',Lajjita:ta?'வெட்கம்':'Ashamed',Garvita:ta?'பெருமை':'Proud',Kshudhita:ta?'பசி / திருப்தியின்மை':'Hungry / dissatisfied',Trishita:ta?'தாகம்':'Thirsty',Kshobhita:ta?'அதிர்ச்சி / கலக்கம்':'Agitated'};return `<tr><td>${P(x.planet)}</td><td><b>${esc(x.moodState)}</b></td><td>${desc[x.moodState]||'—'}</td></tr>`}).join('')}</tbody></table></div></div>`;
      const rows=arr(av154Data.activity).filter(x=>x&&!x.error).map(x=>`<tr><td><b>${P(x.planet)}</b></td><td>${x.house??'—'}</td><td>${esc(x.state)}</td><td>${esc(ta?(x.stateTa||x.meaning||'—'):(x.state||x.meaning||'—'))}</td><td>${esc(x.activityStrength)}</td><td><b>${esc(x.resultLevel)}</b></td><td>${esc(x.prediction)}</td></tr>`).join('');
      h+=`<div class="adv-section avastha154-section avastha154-important"><h3>${aLabel.act}</h3><div class="kota-name-details"><div><b>${aLabel.initial}</b><span>${esc(av154Data.nativeInitial||'—')}</span></div><div><b>${aLabel.sound}</b><span>${av154Data.soundNumber??arr(av154Data.activity)[0]?.sound??'—'}</span></div></div><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${labels.planet}</th><th>${labels.house}</th><th>${aLabel.state}</th><th>${aLabel.meaning}</th><th>${aLabel.strength}</th><th>${aLabel.result}</th><th>${aLabel.prediction}</th></tr></thead><tbody>${rows}</tbody></table></div><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${labels.planet}</th><th>C</th><th>P</th><th>A</th><th>M</th><th>G</th><th>L</th><th>Index</th><th>Activity</th><th>Result</th></tr></thead><tbody>${arr(av154Data.activity).filter(x=>x&&!x.error).map(x=>`<tr><td>${P(x.planet)}</td><td>${x.C}</td><td>${x.P}</td><td>${x.A}</td><td>${x.M}</td><td>${x.G}</td><td>${x.L}</td><td>${x.index}</td><td>${esc(x.activityStrength)}</td><td>${esc(x.resultLevel)}</td></tr>`).join('')}</tbody></table></div><p class="small"><b>${aLabel.calc}:</b> ${ta?'Cheshta = முழுப் பலன் · Drishti = மிதமான பலன் · Vicheshta = மிகக் குறைந்த பலன்.':'Cheshta = full results · Drishti = medium results · Vicheshta = very little results.'}</p></div>`;
    }
    h+=`<div class="adv-section"><h3>🏰 ${labels.kota}</h3><div class="kota-summary-grid">
      <div><b>${ta?'ஜன்ம ராசி':'Janma Rashi'}</b><span>${S(data.kota?.moonRasi||'—')}</span></div>
      <div><b>${ta?'ஜன்ம நட்சத்திரம்':'Janma Nakshatra'}</b><span>${N(data.kota?.janmaNakshatra||'—')} · ${data.kota?.janmaNakshatraPada??'—'}</span></div>
      <div><b>${ta?'கோட்டா சுவாமி':'Kota Swami / Durgapati'}</b><span><strong>${P(data.kota?.kotaSwami?.planet||'—')}</strong></span></div>
      <div><b>${ta?'கோட்டா பாலா':'Kota Paala'}</b><span><strong>${data.kota?.kotaPala?.planet?P(data.kota.kotaPala.planet):'—'}</strong></span></div>
    </div><div class="kota-zones-grid">
      <div><b>Stambha</b><span>4, 11, 18, 25</span></div><div><b>Durgantara / Madhya</b><span>3, 5, 10, 12, 17, 19, 24, 26</span></div><div><b>Prakaara</b><span>2, 6, 9, 13, 16, 20, 23, 27</span></div><div><b>Bahya</b><span>1, 7, 8, 14, 15, 21, 22, 28</span></div>
    </div><div class="kota-path-grid"><div><b>${ta?'நுழைவு பாதை':'Entry Path'}</b><span>${(data.kota?.entryPath||[]).join(' · ')}</span></div><div><b>${ta?'வெளியேறும் பாதை':'Exit Path'}</b><span>${(data.kota?.exitPath||[]).join(' · ')}</span></div></div>
    <div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>#</th><th>${ta?'நட்சத்திரம்':'Nakshatra'}</th><th>${ta?'பகுதி':'Zone'}</th><th>${ta?'கிரகங்கள்':'Planets'}</th></tr></thead><tbody>${arr(data.kota?.nakshatras).map(x=>{const occ=arr(data.kota?.planets).filter(p=>p.relativeNakshatra===x.relative);return `<tr><td>${x.relative}</td><td>${N(x.nakshatra)}</td><td>${esc(x.zone)}</td><td>${occ.map(p=>`${P(p.planet)} ${esc(p.degree||'')}`).join(', ')||'—'}</td></tr>`}).join('')}</tbody></table></div>
    <div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${labels.planet}</th><th>${labels.rasi}</th><th>${labels.nak}</th><th>${labels.pada}</th><th>${labels.degree}</th><th>${ta?'பகுதி':'Zone'}</th></tr></thead><tbody>${arr(data.kota?.planets).map(p=>`<tr><td>${P(p.planet)}</td><td>${S(p.rasi||'—')}</td><td>${esc(nakEnglish(p.nakshatra))}</td><td>${p.pada??'—'}</td><td>${esc(p.degree||'—')}</td><td>${esc(p.zone||'—')}</td></tr>`).join('')}</tbody></table></div>
    <div class="kota-name-details"><div><b>${ta?'பெயர்':'Native Name'}</b><span>${esc(data.kota?.nativeName||'—')}</span></div><div><b>${ta?'பெயர் ஆரம்ப ஒலி':'Name Initial'}</b><span>${esc(data.kota?.nameInitial||'—')}</span></div><div><b>${ta?'ஜன்ம பாத ஒலி':'Janma Pada Sound'}</b><span>${esc(data.kota?.janmaNakshatraSound||'—')}</span></div><div><b>${ta?'பெயர் நட்சத்திரம்':'Name Nakshatra'}</b><span>${N(data.kota?.nameNakshatra||'—')} · ${data.kota?.nameNakshatraPada??'—'}</span></div><div><b>${ta?'பெயர் ஒலி':'Matched Sound'}</b><span>${esc(data.kota?.nameSyllable||'—')}</span></div><div><b>${ta?'பொருத்த விதி':'Match Rule'}</b><span>${esc(data.kota?.nameMatchType||'—')}</span></div></div></div>`;
    h+=`<div class="adv-section"><h3>🕉️ ${labels.sud}</h3><p class="small">${ta?'லக்னம், சந்திரன், சூரியன் ஆகிய மூன்று reference points-லிருந்து 12 பாவங்கள் பார்க்கப்படுகின்றன.':'Three reference points are used: Lagna, Moon and Sun. Each ring shows the 12 houses from that reference.'}</p>`;
    arr(data.sudarshana?.rings).forEach(r=>{const sn=ta?({ 'Lagna Chakra':'லக்ன சக்கரம்','Chandra Chakra':'சந்திர சக்கரம்','Surya Chakra':'சூரிய சக்கரம்'}[r.name]||r.name):r.name;const sc=ta?({Lagna:'லக்னம்',Moon:'சந்திரன்',Sun:'சூரியன்','லக்னம்':'லக்னம்','சந்திரன்':'சந்திரன்','சூரியன்':'சூரியன்'}[r.center]||r.center):r.center;h+=`<h4>${esc(sn)} — ${esc(sc)}</h4><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${labels.house}</th><th>${labels.rasi}</th><th>${labels.planet}</th><th>${labels.degree}</th><th>${labels.nak}</th><th>${labels.pada}</th></tr></thead><tbody>${arr(r.houses).map(x=>`<tr><td>${x.house}</td><td>${S(x.rasi)}</td><td>${arr(x.planetDetails).map(p=>P(p.planet)).join(', ')||'—'}</td><td>${arr(x.planetDetails).map(p=>esc(p.degree)).join(', ')||'—'}</td><td>${arr(x.planetDetails).map(p=>N(p.nakshatra)).join(', ')||'—'}</td><td>${arr(x.planetDetails).map(p=>p.pada??'').join(', ')||'—'}</td></tr>`).join('')}</tbody></table></div>`}); h+=`</div>`;
    const sb=data.sarvatobhadra||{};
    h+=`<div class="adv-section sbc-section"><h3>🔯 ${labels.sbc}</h3><div class="sbc-info"><b>${ta?'ஜன்ம நட்சத்திரம்':'Janma Nakshatra'}:</b> ${N(sb.centerNakshatra||'')}<br><b>${ta?'கிரகங்கள்':'Planets'}:</b> ${arr(sb.planetMarks).map(p=>P(p.planet)).join(', ')}<br><span class="small">${ta?'81 கட்டங்கள்: 28 நட்சத்திரங்கள் (அபிஜித் உட்பட) + 12 ராசிகள் + 16 உயிரெழுத்து இடங்கள் + 20 மெய்/அக்ஷர இடங்கள் + 5 திதி/வாரக் குழுக்கள்.':'81 cells: 28 Nakshatras including Abhijit + 12 Rashis + 16 vowel cells + 20 consonant cells + 5 Tithi/weekday groups.'}</span></div><div class="sbc-traditional-meta"><div><b>${ta?'வெளிப்புற வளையம்':'Outer Ring'}</b><span>${ta?'28 நட்சத்திரங்கள் + மூலை உயிரெழுத்துகள்':'28 Nakshatras + corner vowels'}</span></div><div><b>${ta?'அக்ஷர வளையம்':'Akshara Ring'}</b><span>${ta?'20 மெய்/பெயர் ஒலி இடங்கள்':'20 consonant/name-sound cells'}</span></div><div><b>${ta?'ராசி வளையம்':'Rasi Ring'}</b><span>${ta?'12 ராசிகள்':'12 Rashis'}</span></div><div><b>${ta?'திதி வளையம்':'Tithi Ring'}</b><span>${ta?'நந்தா · பத்ரா · ஜயா · ரிக்தா · பூர்ணா':'Nanda · Bhadra · Jaya · Rikta · Poorna'}</span></div><div><b>${ta?'கிரக அமைப்பு':'Planet Placement'}</b><span>${ta?'நட்சத்திர பெட்டி + பாதம் விவரம்':'Nakshatra cell + Pada detail'}</span></div></div><div class="sbc-wrap"><div class="sbc-edge-wrap"><span class="sbc-edge-label sbc-edge-north">North</span><span class="sbc-edge-label sbc-edge-south">South</span><span class="sbc-edge-label sbc-edge-east">East</span><span class="sbc-edge-label sbc-edge-west">West</span><div class="sbc-grid-full">${arr(sb.grid).flatMap(row=>arr(row)).map(x=>`<div class="sbc-cell sbc-${x.type||'other'}${arr(x.planets).length?' has-planet':''}${(x.vedha||[]).length?' has-vedha':''}"><span class="sbc-main">${esc(x.label||'—')}</span>${arr(x.planets).length?`<em class="sbc-planet-row">${arr(x.planets).map(p=>PS(p)).join(', ')}</em>`:''}${arr(x.vedha).map(v=>`<small>${PS(v.planet)}</small>`).join('')}</div>`).join('')}</div></div></div><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${labels.planet}</th><th>#</th><th>${labels.nak}</th><th>${labels.pada}</th><th>${labels.rasi}</th><th>${labels.degree}</th><th>${ta?'வக்கிரம்':'Motion'}</th></tr></thead><tbody>${arr(sb.planetMarks).map(p=>`<tr><td>${P(p.planet)}</td><td>${p.nakshatraIndex}</td><td>${esc(nakEnglish(p.nakshatra))}</td><td>${p.pada??''}</td><td>${esc(p.rasi||"—")}</td><td>${esc(p.degree)}</td><td>${p.retrograde?(ta?'வக்கிரம்':'Retrograde'):(ta?'நேர்கதி':'Direct')}</td></tr>`).join('')}</tbody></table></div><div class="adv-detail-grid"><div><b>${ta?'திதி குழுக்கள்':'Tithi groups'}</b><ul>${arr(sb.tithiGroups).map(t=>`<li><b>${esc(t.name)}</b>: ${esc(t.tithis)} · ${esc(t.weekdays)}</li>`).join('')}</ul></div><div><b>${ta?'வேத விதி':'Vedha rule'}</b><p class="small">${esc(sb.vedhaRules?.lines||'')}</p><p class="small">${esc(sb.vedhaRules?.special||'')}</p></div></div></div>`;
    // V5 optional modules: each section is rendered independently and tolerates missing data.
    const vx=data.v5||{};
    const p1=data?.v5?.phase1||{};
    const safeRows=v=>arr(v).filter(x=>x&&typeof x==='object');
    function simpleTable(heads,rows){ const rr=Array.isArray(rows)?rows:(rows==null?[]:[rows]); const body=rr.map(r=>{ if(typeof r==='string') return r; if(Array.isArray(r)) return `<tr>${r.map(x=>`<td>${escSafe(x??'—')}</td>`).join('')}</tr>`; if(r&&typeof r==='object') return `<tr>${Object.values(r).map(x=>`<td>${escSafe(x??'—')}</td>`).join('')}</tr>`; return `<tr><td>${escSafe(r??'—')}</td></tr>`; }).join(''); return `<div class="adv-table-wrap"><table class="adv-wide"><thead><tr>${heads.map(x=>`<th>${escSafe(x)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`; }
    const p1Title=(en,taText)=>lang==='en'?en:taText;
    const p1Esc=v=>escSafe(v??'—');
    const p1ArudhaNames={
      en:{
        1:'Arudha Lagna (Pada Lagna)',
        2:'Dhana (Vitta) Pada',
        3:'Vikrama (Bhratri) Pada',
        4:'Matru (Sukha) Pada',
        5:'Mantra (Putra) Pada',
        6:'Roga (Shatru) Pada',
        7:'Dara (Kalatra) Pada',
        8:'Marana (Mrityu) Pada',
        9:'Pitru (Bhagya) Pada',
        10:'Karma (Rajya) Pada',
        11:'Labha Pada',
        12:'Upapada Lagna (Vyaya / Gauna Pada)'
      },
      ta:{
        1:'ஆரூட லக்னம் (லக்ன பதம்)',
        2:'தன பதம் (வித்த பதம்)',
        3:'விக்ரம பதம் (சகோதர பதம்)',
        4:'மாத்ரு பதம் (சுக பதம்)',
        5:'மந்திர பதம் (புத்திர பதம்)',
        6:'ரோக பதம் (சத்ரு பதம்)',
        7:'தார பதம் (களத்திர பதம்)',
        8:'மரண பதம் (மிருத்யு பதம்)',
        9:'பித்ரு பதம் (பாக்ய பதம்)',
        10:'கர்ம பதம் (ராஜ்ய பதம்)',
        11:'லாப பதம்',
        12:'உபபதம் (வியய பதம் / கௌண பதம்)'
      }
    };
    const p1ArudhaLabel=(x,i=0)=>{const h=Number(x?.house);const house=Number.isInteger(h)&&h>=1&&h<=12?h:i+1;return p1Title(p1ArudhaNames.en[house],p1ArudhaNames.ta[house]);};
    const p1P=v=>{
  const q=raw(v);
  const planetEnglish={
    'சூரியன்':'Sun',
    'சந்திரன்':'Moon',
    'செவ்வாய்':'Mars',
    'புதன்':'Mercury',
    'குரு':'Jupiter',
    'சுக்கிரன்':'Venus',
    'சனி':'Saturn',
    'ராகு':'Rahu',
    'கேது':'Ketu',
    'Sun':'Sun',
    'Moon':'Moon',
    'Mars':'Mars',
    'Mercury':'Mercury',
    'Jupiter':'Jupiter',
    'Venus':'Venus',
    'Saturn':'Saturn',
    'Rahu':'Rahu',
    'Ketu':'Ketu'
  };
  return escSafe(planetEnglish[String(q).trim()]||q||'—');
};
    // The 12-Lagna display is intentionally rendered once, immediately below D-9 Navamsa.
    // Do not render the old separate Phase-1 Special Lagnas cards here.
    if(p1.arudhas){
      h+=`<div class="adv-section phase1-module"><h3>🔱 ${p1Title('Arudha Padas','ஆரூட பதங்கள்')}</h3><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${p1Title('Arudha / Pada','ஆரூடம் / பதம்')}</th><th>${p1Title('Source sign','மூல ராசி')}</th><th>${p1Title('Lord','அதிபதி')}</th><th>${p1Title('Lord sign','அதிபதி ராசி')}</th><th>${p1Title('Result','பலன் ராசி')}</th></tr></thead><tbody>${safeRows(p1.arudhas.items).map((x,i)=>`<tr><td><b>${p1Esc(p1ArudhaLabel(x,i))}</b></td><td>${S(x.sourceSign)}</td><td>${p1P(x.lord)}</td><td>${S(x.lordSign)}</td><td><b>${S(x.rasi)}</b></td></tr>`).join('')}</tbody></table></div><p class="small">${p1Esc(p1.arudhas.method)}</p></div>`;;
    }
    if(p1.grahaArudhas){
      h+=`<div class="adv-section phase1-module"><h3>🪐 ${p1Title('Graha Arudhas','கிரக ஆரூடங்கள்')}</h3>${simpleTable([p1Title('Planet','கிரகம்'),p1Title('Source sign','மூல ராசி'),p1Title('Lord','அதிபதி'),p1Title('Arudha','ஆரூட ராசி')],safeRows(p1.grahaArudhas.items).map(x=>`<tr><td>${p1P(x.planet)}</td><td>${S(x.sourceSign)}</td><td>${p1P(x.lord)}</td><td>${S(x.arudha)}</td></tr>`))}<p class="small">${p1Esc(p1.grahaArudhas.method)}</p></div>`;
    }
    if(p1.grahaDrishti){
      h+=`<div class="adv-section phase1-module"><h3>👁️ ${p1Title('Graha Drishti','கிரக பார்வை')}</h3>${simpleTable([p1Title('Planet','கிரகம்'),p1Title('From','இருந்து'),p1Title('Aspects','பார்வைகள்')],safeRows(p1.grahaDrishti.items).map(x=>`<tr><td>${p1P(x.planet)}</td><td>${S(x.from)}</td><td>${arr(x.aspects).map(a=>`${p1Esc(a.house)} → ${S(a.rasi)}`).join(' · ')}</td></tr>`))}<p class="small">${p1Esc(p1.grahaDrishti.method)}</p></div>`;
    }
    if(p1.rasiDrishti){
      h+=`<div class="adv-section phase1-module"><h3>♈ ${p1Title('Rasi Drishti','ராசி பார்வை')}</h3>${simpleTable([p1Title('Planet','கிரகம்'),p1Title('From','இருந்து'),p1Title('Type','வகை'),p1Title('Aspected signs','பார்க்கும் ராசிகள்')],safeRows(p1.rasiDrishti.items).map(x=>`<tr><td>${p1P(x.planet)}</td><td>${S(x.from)}</td><td>${p1Esc(x.type)}</td><td>${arr(x.aspects).map(S).join(' · ')}</td></tr>`))}<p class="small">${p1Esc(p1.rasiDrishti.method)}</p></div>`;
    }
    if(p1.argala){
      h+=`<div class="adv-section phase1-module"><h3>⚖️ ${p1Title('Argala & Virodhargala','ஆர்கலா & விரோதார்கலா')}</h3>${simpleTable([p1Title('Target sign','இலக்கு ராசி'),p1Title('Argala sources','ஆர்கலா ஆதாரங்கள்'),p1Title('Obstructions','தடைகள்')],safeRows(p1.argala.items).map(x=>`<tr><td><b>${S(x.targetSign)}</b>${x.ketuReversed?`<br><span class="small">${p1Title('Ketu reversal','கேது எதிர்திசை கணக்கு')}</span>`:''}</td><td>${arr(x.argala).map(a=>`<div><b>${p1Esc(a.position)}</b>: ${S(a.sourceSign)}${arr(a.planets).length?' — '+a.planets.map(p1P).join(', '):''}</div>`).join('')}</td><td>${arr(x.virodhargala).map(a=>`<div>${p1Esc(a.blocksPosition)} ← ${S(a.sourceSign)}${arr(a.planets).length?' — '+a.planets.map(p1P).join(', '):''}</div>`).join('')}</td></tr>`))}<p class="small">${p1Esc(p1.argala.method)}</p></div>`;
    }
    const planetLabel=v=>P(v);
    const upagrahaItems=arr(vx.upagrahas?.items?.length?vx.upagrahas.items:(data.upagrahas?.items||data.legacyUpagrahas?.items));
    const baseUpRows=upagrahaItems.map(x=>'<tr><td><b>'+esc(x.name||x.englishName||'—')+'</b></td><td>'+S(x.rasi||'—')+'</td><td>'+esc(fullDms(x))+'</td><td>'+esc(nakEnglish(x.nakshatra||'—'))+'</td><td>'+esc(x.pada??'—')+'</td></tr>');
    const bookUpagrahas=vx.bookUpagrahas||data.bookUpagrahas||data.upagrahas?.book||data.upagrahas||null;
    const missingBookUpagrahas=[];
    const addBookUpagrahaRow=(key,en,taName)=>{
      const point=bookUpagrahas?.[key];
      if(!point||!Number.isFinite(Number(point.longitude))){
        missingBookUpagrahas.push(en);
        baseUpRows.push('<tr><td><b>'+title(en,taName)+'</b></td><td>—</td><td>—</td><td>—</td><td>—</td></tr>');
        return;
      }
      baseUpRows.push('<tr><td><b>'+title(en,taName)+'</b></td><td>'+S(point.rasi||'—')+'</td><td>'+esc(fullDms(point))+'</td><td>'+esc(nakEnglish(point.nakshatra||'—'))+'</td><td>'+esc(point.pada??'—')+'</td></tr>');
    };
    addBookUpagrahaRow('kala','Kala','காலன்');
    addBookUpagrahaRow('mrityu','Mrityu','மிருத்யு');
    addBookUpagrahaRow('yamagantaka','Yamagantaka','யமகண்டகன்');
    addBookUpagrahaRow('ardhaprahara','Ardhaprahara','அர்த்தப்பிரஹரம்');
    addBookUpagrahaRow('gulika','Gulika','குளிகை');
    addBookUpagrahaRow('maandi','Maandi','மாந்தி');
    h+=`<div class="adv-section v5-module"><h3>🪐 ${title('Upagrahas','உபகிரகங்கள்')}</h3>${simpleTable([title('Upagraha','உபகிரகம்'),title('Rasi','ராசி'),title('Degree','பாகை'),title('Nakshatra','நட்சத்திரம்'),title('Pada','பாதம்')],baseUpRows)}${missingBookUpagrahas.length?'<p class="small">'+(ta?'சில BPHS காலவேளைப் புள்ளிகளுக்கான கணக்கீட்டுத் தரவு கிடைக்கவில்லை: ':'BPHS Kala Vela position data unavailable for: ')+esc(missingBookUpagrahas.join(', '))+'</p>':''}</div>`;

    const sodhyaPindaRows=safeRows(vx.sodhyaPinda?.planetPindas).map(x=>`<tr><td>${P(x.planet)}</td><td>${S(x.rasi)}</td><td>${esc(x.bindus)}</td><td>${esc(x.rasiPinda)}</td><td>${esc(x.grahaPinda)}</td><td><b>${esc(x.sodyaPinda)}</b></td></tr>`);
    h+=`<div class="adv-section v5-module"><h3>📿 ${title('Sodhya Pinda','சோத்ய பிண்டம்')}</h3><p class="small">${esc(vx.sodhyaPinda?.method||'')}</p>${simpleTable([labels.planet,title('Graha Rasi','கிரக ராசி'),title('Reduced BAV at Graha Rasi','கிரக ராசியில் குறைக்கப்பட்ட பிந்துக்கள்'),title('Rasi Pinda','ராசி பிண்டம்'),title('Graha Pinda','கிரக பிண்டம்'),title('Sodhya Pinda','சோத்ய பிண்டம்')],sodhyaPindaRows)}</div>`;
    h+=`<div class="adv-section v5-module"><h3>⭐ ${title('Sahams','சஹம்கள்')}</h3>${simpleTable([title('Saham','சஹம்'),labels.rasi,labels.degree],safeRows(vx.sahams?.items).map(x=>{const sl=Number(x.longitude);const rr=Number.isFinite(sl)?R[Math.floor((((sl%360)+360)%360)/30)]:((x.rasi&&x.rasi!=='—')?S(x.rasi):'—');return`<tr><td>${esc(x.name)}</td><td>${esc(rr)}</td><td>${esc(x.degreeDms??x.degree??'—')}</td></tr>`}))}</div>`;
    const tj=data.tajaka||{};
    if(tj && (tj.returnInfo||tj.muntha||tj.yogas||tj.annualDasas)){
      const tRows=arr(tj.aspects).map(x=>`<tr><td>${P(x.a)}</td><td>${P(x.b)}</td><td>${esc(title(x.aspect,({'Semi-sextile':'அரை அறுபதாம் பார்வை','Sextile':'அறுபதாம் பார்வை','Square':'சதுர பார்வை','Trine':'திரிகோண பார்வை','Opposition':'எதிர் பார்வை'}[x.aspect]||x.aspect)))}</td><td>${esc(title(x.ithasala?'Ithasala':x.eesarpha?'Eesarpha':'—',x.ithasala?'இத்தசால':x.eesarpha?'ஈஸர்பா':'—'))}</td></tr>`).join('');
      // Tajaka's reason/meaning values are generated by astro_advanced.browser.mjs
      // in the requested language. Do not run a reverse planet-name dictionary
      // here: it used to turn Tamil reasons back into mixed English/Tamil text.
      const yRows=arr(tj.yogas).map(x=>`<tr><td><b>${esc(x.name)}</b></td><td>${esc(x.reason)}</td><td>${esc(x.meaning)}</td></tr>`).join('');
      const pRows=arr(tj.annualDasas?.patyayini).map(x=>`<tr><td>${P(x.name)}</td><td>${esc(x.krisamsa)}</td><td>${esc(x.patyamsa)}</td><td>${esc(x.days)}</td><td>${esc(x.start)}</td><td>${esc(x.end)}</td></tr>`).join('');
      const hRows=arr(tj.harshaBala).map(x=>`<tr><td>${P(x.planet)}</td><td>${esc(x.units)}</td></tr>`).join('');
      h+=`<div class="adv-section v5-module tajaka-module"><h3>☀️ ${title('Tajaka Analysis','தாஜக பகுப்பாய்வு')}</h3>
        <div class="kota-summary-grid"><div><b>${title('Solar Return','சூரிய திரும்புகை')}</b><span>${esc(tj.returnInfo?.returnDate||'—')} ${esc(tj.returnInfo?.returnTime||'')}</span></div><div><b>${title('Muntha','முன்தா')}</b><span>${S(tj.muntha?.rasi||'—')} · ${esc(tj.muntha?.house||'—')}</span></div><div><b>${title('Year Lord','வருட அதிபதி')}</b><span><strong>${P(tj.yearLord||'—')}</strong></span></div><div><b>${title('Trirasi Lord','திரிராசி அதிபதி')}</b><span>${P(tj.trirasiLord||'—')}</span></div></div>
        <h4>${title('Tajaka Aspects','தாஜக பார்வைகள்')}</h4>${simpleTable([title('Planet A','கிரகம் A'),title('Planet B','கிரகம் B'),title('Aspect','பார்வை'),title('Relationship','தொடர்பு')],tRows||`<tr><td colspan="4">${title('No supported Tajaka aspect detected.','ஆதரிக்கப்படும் தாஜக பார்வை கண்டறியப்படவில்லை.')}</td></tr>`)}
        <h4>${title('Tajaka Yogas','தாஜக யோகங்கள்')}</h4>${simpleTable([title('Yoga','யோகம்'),title('Rule detected','கண்டறியப்பட்ட விதி'),title('Indication','குறிப்பு')],yRows||`<tr><td colspan="3">${title('No fully matched Tajaka Yoga.','முழுமையாகப் பொருந்திய தாஜக யோகம் இல்லை.')}</td></tr>`)}
        <h4>${title('Harsha Bala','ஹர்ஷ பலம்')}</h4>${simpleTable([title('Planet','கிரகம்'),title('Units','அலகுகள்')],hRows)}
        <h4>${title('Patyayini Dasa','பத்யாயினி தசா')}</h4>${simpleTable([title('Lagna / Planet','லக்னம் / கிரகம்'),title('Krisamsa','கிரிசாம்சம்'),title('Patyamsa','பத்யாம்சம்'),title('Days','நாட்கள்'),title('Start','தொடக்கம்'),title('End','முடிவு')],pRows)}
        </div>`;
    }


    const p2=data.phase2||{}; const ys=Array.isArray(p2.yogas?.items)?p2.yogas.items:[];
    h+=`<div class="adv-section v5-module phase2-yoga-engine"><h3>🕉️ ${title('Yogas','யோகங்கள்')}</h3>${simpleTable([title('Yoga','யோகம்'),title('Category','வகை'),title('Detected rule','கண்டறியப்பட்ட விதி'),title('Indication','குறிப்பு')],ys.length?ys.map(x=>`<tr><td><b>${esc(x.name||'—')}</b></td><td>${esc(x.category||'—')}</td><td>${esc(ta?(x.reason||'—'):englishizePlanets(x.reason||'—'))}</td><td>${esc(x.meaning||'—')}</td></tr>`):[`<tr><td><b>—</b></td><td>—</td><td>${title('No fully matched Yoga condition','முழுமையாகப் பொருந்திய யோக விதி இல்லை')}</td><td>—</td></tr>`])}<p class="small"><b>${title('Detected','கண்டறியப்பட்டது')}:</b> ${esc(p2.yogas?.summary?.count??0)} · <b>${title('Seven-planet distinct signs','ஏழு கிரக தனித்த ராசிகள்')}:</b> ${esc(p2.yogas?.summary?.sevenPlanetDistinctSigns??'—')}</p></div>`;
    h+=`<div class="adv-section v5-module"><h3>🔱 ${title('Jaimini / Karakamsha','ஜைமினி / காரகாம்சம்')}</h3>${simpleTable([title('Chara Karaka','சர காரகம்'),labels.planet,title('Degree in Sign','ராசி பாகை')],safeRows(p2.charaKarakas).map(x=>`<tr><td>${esc(x.karaka)}</td><td>${planetLabel(x.planet)}</td><td>${esc(x.degreeInSignDms??x.degreeInSign??'—')}</td></tr>`))}<p><b>${title('Atmakaraka → Karakamsha','ஆத்மகாரக → காரகாம்சம்')}:</b> ${S(p2.karakamsha||'—')}</p><p class="small">${title('Karakamsa is the Navamsa sign occupied by Atmakaraka, following the supplied reference.','வழங்கப்பட்ட reference படி, ஆத்மகாரகன் D-9 Navamsa-வில் இருக்கும் ராசியே காரகாம்சம்.')}</p></div>`;

    // V8.6 / Phase 4 — source-based Dasa expansion.
    // Kept inside the existing renderer so no backend change is required.
    // The supplied reference explicitly separates Nakshatra and Rasi dasas and
    // defines their intended uses; low-level longevity timing is displayed as
    // an astrological reference, not as a certainty.
    try{
      const d4=(()=>{
        const vv=arr(data.vargas);
        const d1=vv.find(v=>/^(D?1|RASI|D-1)$/i.test(String(v.division||'').replace(/\s+/g,'')))||vv.find(v=>/rasi/i.test(String(v.division||'')))||vv[0]||{};
        return {rows:arr(d1.planets), division:d1.division||'D1'};
      })();
      const rNames=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
      const rShort=['Ar','Ta','Ge','Cn','Le','Vi','Li','Sc','Sg','Cp','Aq','Pi'];
      const normR=v=>{const q=String(raw(v)||'').trim().toLowerCase();const maps={aries:0,mesha:0,ar:0,மேஷம்:0,taurus:1,vrishabha:1,vrisha:1,ta:1,ரிஷபம்:1,gemini:2,mithuna:2,ge:2,மிதுனம்:2,cancer:3,karkata:3,karka:3,cn:3,கடகம்:3,leo:4,simha:4,le:4,சிம்மம்:4,virgo:5,kanya:5,vi:5,கன்னி:5,libra:6,thula:6,li:6,துலாம்:6,scorpio:7,vrischika:7,sc:7,விருச்சிகம்:7,sagittarius:8,dhanus:8,sg:8,தனுசு:8,capricorn:9,makara:9,cp:9,மகரம்:9,aquarius:10,kumbha:10,aq:10,கும்பம்:10,pisces:11,meena:11,pi:11,மீனம்:11};return maps[q]??-1;};
      const lordOf=[0,5,2,2,4,4,6,7,8,9,10,11];
      const planetByName={Sun:0,Moon:1,Mars:2,Mercury:3,Jupiter:4,Venus:5,Saturn:6,Rahu:7,Ketu:8};
      const d1Rows=d4.rows.map(x=>({name:P(x.planet), idx:normR(x.rasi), degree:Number(String(x.degree??'').match(/[0-9]+(?:\.[0-9]+)?/)?.[0]||0), longitude:normR(x.rasi)>=0?normR(x.rasi)*30+Number(String(x.degree??'').match(/[0-9]+(?:\.[0-9]+)?/)?.[0]||0):NaN})).filter(x=>x.idx>=0);
      const planetR=Object.fromEntries(d1Rows.map(x=>[x.name,x.idx]));
      const moonRow=d1Rows.find(x=>x.name==='Moon')||{};
      const lagnaItem=arr(p1.specialLagnas?.items).find(x=>/^(lagna|ascendant)$/i.test(String(x.name||'')))||{};
      const lagnaIdx=normR(lagnaItem.rasi)>=0?normR(lagnaItem.rasi):normR(data.lagna||data.rasiLagna);
      const moonLon=Number.isFinite(moonRow.longitude)?moonRow.longitude:NaN;
      const slItem=arr(p1.specialLagnas?.items).find(x=>/sree\s*lagna|sri\s*lagna|ஸ்ரீ லக்னம்|ஸ்ரீ லக்ன/i.test(String(x.name||'')))||{};
      const slIdx=normR(slItem.rasi);
      const alIdx=normR(p2.karakamsha?.arudhaLagna||p2.arudhaLagna||vx.jaimini?.arudhaLagna||'');
      const ulItem=arr(p1.arudhas?.items).find(x=>/upapada|ul\b/i.test(String(x.name||'')))||{};
      const ulIdx=normR(ulItem.rasi);
      const hIdx=(r,h,dir=1)=>((r+(h-1)*dir)%12+12)%12;
      const oddSign=i=>[0,2,4,6,8,10].includes(i);
      const signType=i=>[0,3,6,9].includes(i)?'movable':([1,4,7,10].includes(i)?'fixed':'dual');
      const rasiAspects=i=>{
        if(i<0)return[]; if([1,4,7,10].includes(i))return [0,3,6,9].filter(x=>x!==i); if([0,3,6,9].includes(i))return [1,4,7,10].filter(x=>x!==i); return [((i+4)%12),((i+8)%12)];
      };
      const occupied=i=>d1Rows.filter(x=>x.idx===i);
      const strongerRasi=(a,b)=>{
        if(a<0)return b;if(b<0)return a;
        const oa=occupied(a).length,ob=occupied(b).length;if(oa!==ob)return oa>ob?a:b;
        const score=i=>{const l=lordOf[i];let n=0;if(planetR.Jupiter===i)n++;if(planetR.Mercury===i)n++;if(planetR[rNames[l]]===i)n++;if(rasiAspects(i).includes(planetR.Jupiter))n++;if(rasiAspects(i).includes(planetR.Mercury))n++;if(rasiAspects(i).includes(planetR[rNames[l]]))n++;return n};
        const sa=score(a),sb=score(b);if(sa!==sb)return sa>sb?a:b;return a;
      };
      const lordRasi=i=>{if(i<0)return-1;const l=lordOf[i];const pn=['Sun','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'][i];return planetR[pn]??-1;};
      const exalted={Sun:0,Moon:1,Mars:9,Mercury:5,Jupiter:3,Venus:11,Saturn:6}; const debilitated={Sun:6,Moon:7,Mars:3,Mercury:11,Jupiter:9,Venus:5,Saturn:0};
      const narayanaLen=i=>{const lr=lordRasi(i);if(lr<0)return 1;const dir=oddSign(i)?1:-1;let c=((lr-i)*dir%12+12)%12+1;let y=c-1;if(c===1)y=12;const pn=['Sun','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'][i];if(exalted[pn]===lr)y++;if(debilitated[pn]===lr)y--;return Math.max(1,Math.min(12,y));};
      const seqStep=(seed,step,dir)=>Array.from({length:12},(_,k)=>((seed+(k*step*dir))%12+12)%12);
      const narayanaSeq=seed=>{const t=signType(seed),dir=oddSign(hIdx(seed,9))?1:-1;if(t==='movable')return seqStep(seed,1,dir);if(t==='fixed'){let base=seqStep(seed,5,dir);const sat=planetR.Saturn===seed,ket=planetR.Ketu===seed;if(sat)base=seqStep(seed,1,dir);if(ket)base=seqStep(seed,1,-dir);return base;}const out=[];let cur=seed;for(let k=0;k<12;k++){out.push(cur);cur=k===0?((seed+4*dir)%12+12)%12:k===1?((seed+4*dir*2)%12+12)%12:((cur+1*dir)%12+12)%12;}return out;};
      const addYears=(date,years)=>{const d=new Date(date);d.setUTCDate(d.getUTCDate()+Math.round(years*365.2425));return d;};
      const fmtDate=d=>{if(!(d instanceof Date)||isNaN(d))return'—';return d.toISOString().slice(0,10);};
      const birthDate=(document.getElementById('birthDate')?.value)||data.birthDate||data.date||new Date().toISOString().slice(0,10);
      const makeRasiPeriods=(name,seq,lengthFn,firstFrac=1,cycle=1)=>{let cur=new Date(birthDate+'T00:00:00Z'),rows=[];seq.forEach((r,i)=>{const full=lengthFn(r,i),years=i===0?full*firstFrac:full;const st=new Date(cur),en=addYears(cur,years);rows.push({r,years,start:fmtDate(st),end:fmtDate(en),full});cur=en;});return rows;};
      const subRasi=(rows,seedFn)=>rows.map(md=>{const seed=seedFn(md.r);const ar=seed>=0?seqStep(seed,1,oddSign(seed)?1:-1):[];let cur=new Date(md.start+'T00:00:00Z');const each=md.years/12;return {...md,antardasas:ar.map((r)=>{const st=new Date(cur),en=addYears(cur,each);cur=en;const adSeed=strongerRasi(r,(r+6)%12);let pdSeed=lordRasi(adSeed);if(pdSeed<0)pdSeed=adSeed;let pdDir=oddSign(pdSeed)?1:-1;if(planetR.Saturn===pdSeed)pdDir=1;if(planetR.Ketu===pdSeed)pdDir=-pdDir;const pdSeq=seqStep(pdSeed,1,pdDir);let pc=new Date(st),pds=[];const pe=each/12;pdSeq.forEach(pr=>{const pst=new Date(pc),pen=addYears(pc,pe);pds.push({r:pr,start:fmtDate(pst),end:fmtDate(pen),years:pe});pc=pen;});return{r,start:fmtDate(st),end:fmtDate(en),years:each,pratyantars:pds};})};});
      const ashtOrder=['Sun','Moon','Mars','Mercury','Saturn','Jupiter','Rahu','Venus'],ashtYears={Sun:6,Moon:15,Mars:8,Mercury:17,Saturn:10,Jupiter:19,Rahu:12,Venus:21};
      const ashtArcs=[[66+40/60,120,'Sun'],[120,160,'Moon'],[160,213+20/60,'Mars'],[213+20/60,253+20/60,'Mercury'],[253+20/60,293+20/60,'Saturn'],[293+20/60,333+20/60,'Jupiter'],[333+20/60,386+40/60,'Rahu'],[26+40/60,66+40/60,'Venus']];
      const findAsht=lon=>{let L=((lon%360)+360)%360;let z=L<26+40/60?L+360:L;for(const a of ashtArcs){if(z>=a[0]&&z<a[1])return a;}return ashtArcs[0];};
            // Phase 4 is loaded asynchronously after the existing Advanced report is painted.
      // This prevents Dasa calculation/rendering from blocking the main Horoscope UI.
      h+=`<div id="smvPhase4DasaSlot" class="adv-section phase4-dasa-slot"><h3>🕉️ ${ta?'Special Dasa System':'Special Dasa System'}</h3><div class="small">⏳ ${ta?'தசா கணக்கீடு ஏற்றப்படுகிறது...':'Loading Dasa calculations...'}</div></div>`;
    }catch(e){
      h+=`<div class="adv-section"><h3>⚠️ ${ta?'Special Dasa System':'Special Dasa System'}</h3><p class="small">${esc(e?.message||e)}</p></div>`;
    }


    /* PART 1 — Chart Analysis additions.
       Existing calculation data is reused; presentation is split into separate
       Chart Analysis modules so every requested item is independently visible.
    */
    try{
      const caTitle=(en,taText)=>ta?taText:en;
      const caPlanetTa={Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது'};
      const caP=v=>ta?(caPlanetTa[String(raw(v))]||String(raw(v)||'—')):(planetMap[String(raw(v))]||String(raw(v)||'—'));
      const caPlanets=Array.isArray(data.planets)?data.planets:[];
      const shadbalaDisplayRows=smvShadbalaDisplayRows(caPlanets);
      const shadbalaRowsCount=shadbalaDisplayRows.length;
      const shadbalaRows=shadbalaDisplayRows.map(row=>{
        const c=row.components,n=(v,d=1)=>Number.isFinite(v)?Number(v).toFixed(d):'—';
        return '<tr><td><b>'+caP(row.planet.name)+'</b></td>'+
          '<td>'+n(c.sthana?.total)+'</td><td>'+n(c.dig)+'</td><td>'+n(c.kala?.total)+'</td>'+
          '<td>'+n(c.cheshta)+'</td><td>'+n(c.naisargika)+'</td><td>'+n(c.drik)+'</td>'+
          '<td><b>'+n(row.total)+'</b></td><td>'+n(row.totalRupa,3)+'</td>'+
          '<td>'+n(row.requiredRupa,2)+'</td><td>'+n(row.ratio,2)+'</td>'+
          '<td>'+(row.rank===null?'—':row.rank+' / '+shadbalaRowsCount)+'</td></tr>';
      }).join('');
      if(shadbalaRows) h+='<div class="adv-section part1-planetary-strength"><h4>'+caTitle('Shadbala','ஷட்பலம்')+'</h4><div class="adv-table-wrap smv-shadbala-scroll"><table class="adv-wide smv-shadbala-table"><thead><tr><th>'+caTitle('Planet','கிரகம்')+'</th><th>'+caTitle('Sthana','ஸ்தான பலம்')+'</th><th>'+caTitle('Dig','திக் பலம்')+'</th><th>'+caTitle('Kala','கால பலம்')+'</th><th>'+caTitle('Cheshta','சேஷ்டா பலம்')+'</th><th>'+caTitle('Naisargika','நைசர்கிக பலம்')+'</th><th>'+caTitle('Drig','த்ரிக் பலம்')+'</th><th>'+caTitle('Total Shadbala (Virupa)','மொத்த ஷட்பலம் (விரூபம்)')+'</th><th>'+caTitle('Total Rupa','மொத்த ரூபா')+'</th><th>'+caTitle('Required Rupa','தேவையான ரூபா')+'</th><th>'+caTitle('Ratio','விகிதம்')+'</th><th>'+caTitle('Rank','தரவரிசை')+'</th></tr></thead><tbody>'+shadbalaRows+'</tbody></table></div></div>';





    }catch(_part1ChartAnalysisError){ console.warn('Part 1 Chart Analysis additions failed:',_part1ChartAnalysisError); }

    // V166: Preserve the single Bhava Special Features node created by the
    // core renderer, then place it into the correct Advanced Analysis part.

    /* SMV V8 NUMEROLOGY MODULE APPEND */
    try{
      const __numName=(lang==='ta'?document.getElementById('tamilAstroName')?.value:document.getElementById('englishAstroName')?.value)||'';
      const __numDob=(lang==='ta'?document.getElementById('tamilDob')?.value:document.getElementById('englishDob')?.value)||data?.birthDate||data?.date||'';
      if(typeof window.__smvRenderNumerologyModule==='function') h+=window.__smvRenderNumerologyModule(__numName,__numDob,lang);
    }catch(__numErr){console.warn('Numerology section failed:',__numErr);}

    const pendingBhavaSpecial=box.querySelector('.bhava-special-features');
    box.innerHTML=h;
    if(pendingBhavaSpecial) box.appendChild(pendingBhavaSpecial);
    // V159: Present the complete Advanced report in five orderly parts without
    // changing any calculation/rendering logic. Existing section nodes are only
    // moved into containers after they have been generated, so IDs and handlers
    // remain intact. This also keeps Acode/mobile output deterministic.
    const organizeAdvancedSections=(advancedBox, language, resultHost)=>{
      if(!advancedBox) return;
      const rootHost=resultHost || advancedBox.closest('.horoscope-result') || advancedBox.parentElement;
      const direct=Array.from(advancedBox.children).filter(n=>
        n.nodeType===1 &&
        n.classList?.contains('adv-section') &&
        !n.classList?.contains('smv-internal-placeholder')
      );

      const shell=document.createElement('div');
      shell.className='smv-advanced-shell';
      shell.setAttribute('data-scope','advanced-analysis');
      shell.setAttribute('data-version','V12-six-part-with-numerology');

      const quickNav=document.createElement('div');
      quickNav.className='smv-advanced-quick-nav';
      quickNav.setAttribute('aria-label',language==='ta'?'மேம்பட்ட ஜாதக பகுதிகள்':'Advanced horoscope sections');

      const makePart=(cls,en,taText,roman)=>{
        const p=document.createElement('section');
        p.className=`smv-advanced-part ${cls}`;
        p.dataset.smvAccordion='1'; p.dataset.smvOpen='0';
        const partId=`smv-${cls}-panel`; p.id=partId;
        const head=document.createElement('div');
        head.className='smv-advanced-part-title smv-accordion-trigger';
        head.setAttribute('role','button'); head.setAttribute('tabindex','0');
        head.setAttribute('aria-expanded','false'); head.setAttribute('aria-controls',partId+'-content');
        head.innerHTML=`<span class="smv-part-medallion" aria-hidden="true">${roman}</span><span class="smv-part-heading"><h3>${language==='ta'?taText:en}</h3><span class="smv-part-tap">☝ ${language==='ta'?'தொடுவதன் மூலம் பார்க்கவும்':'Tap to view'}</span></span><span class="smv-part-chevron" aria-hidden="true">⌄</span>`;
        const content=document.createElement('div');
        content.className='smv-advanced-part-content'; content.id=partId+'-content'; content.hidden=true;
        p.appendChild(head); p.appendChild(content); p.__smvContent=content;
        const card=document.createElement('button'); card.type='button';
        card.className='smv-advanced-quick-card'; card.dataset.smvTarget=cls;
        card.innerHTML=`<span class="smv-quick-medallion">${roman}</span><span class="smv-quick-title"><b>${language==='ta'?taText:en}</b><small>☝ ${language==='ta'?'தொடுவதன் மூலம் பார்க்கவும்':'Tap to view'}</small></span><span class="smv-quick-chevron">⌄</span>`;
        quickNav.appendChild(card);
        return p;
      };

      const advTitle=document.createElement('div');
      advTitle.className='smv-advanced-title';
      advTitle.innerHTML=language==='ta'?'<h2>மேம்பட்ட பகுப்பாய்வு</h2>':'<h2>ADVANCED ANALYSIS</h2>';
      shell.appendChild(advTitle);

      const chartPart=makePart('chart-analysis','CHART ANALYSIS','ஜாதக பகுப்பாய்வு','I');
      const dasaPart=makePart('dasa-analysis','DASA ANALYSIS','தசா பகுப்பாய்வு','II');
      const tajakaPart=makePart('tajaka-analysis','TAJAKA ANALYSIS','தாஜக பகுப்பாய்வு','III');
      const transitPart=makePart('transit-analysis','TRANSIT ANALYSIS','கோச்சார பகுப்பாய்வு','IV');
      const remedyPart=makePart('remedial-analysis','REMEDIAL MEASURES','பரிகார நடவடிக்கைகள்','V');
      const numerologyPart=makePart('numerology-analysis','NUMEROLOGY','எண் கணிதம்','VI');
      const mantraPart=makePart('daily-mantras-analysis','DAILY LIFE MANTRAS','தினசரி வாழ்க்கையில் சொல்ல வேண்டிய மந்திரங்கள்','VII');
      const adhidevataPart=makePart('adhidevata-analysis','ADHIDEVATAS','அதிதேவதைகள்','VIII');
      const deitiesPart=makePart('deities-analysis','DEITIES','தெய்வங்கள்','IX');
      // X. Predictions: I = natal D1 only; II = D1 + actual MD/AD + age;
      // III = D1 + actual dated Jupiter/Saturn/Rahu/Ketu transits + age.
      // No legacy Integrated Predictions renderer is revived.
      const predictionsPart=makePart('life-predictions','PREDICTIONS','பலன்கள்','X');
      [chartPart,dasaPart,tajakaPart,transitPart,remedyPart,numerologyPart,mantraPart,adhidevataPart,deitiesPart,predictionsPart].forEach(p=>shell.appendChild(p));
      const accordionParts=[chartPart,dasaPart,tajakaPart,transitPart,remedyPart,numerologyPart,mantraPart,adhidevataPart,deitiesPart,predictionsPart];

      const parts={chart:chartPart,dasa:dasaPart,tajaka:tajakaPart,transit:transitPart,remedy:remedyPart,numerology:numerologyPart,mantras:mantraPart,adhidevata:adhidevataPart,deities:deitiesPart,predictions:predictionsPart};
      window.__smvRenderDeitiesV92?.(deitiesPart,language,data);

      const textOf=n=>String(
        n.querySelector?.('h2,h3,h4,h5')?.textContent || n.textContent || ''
      ).toLowerCase();

      const classify=(node)=>{
        if(!node || node.classList?.contains('smv-advanced-part') ||
           node.classList?.contains('smv-advanced-title')) return null;
        const txt=textOf(node);

        // DASA — all eight special-dasa systems stay together in Part II.
        if(node.classList.contains('phase4-dasa-slot') ||
           node.classList.contains('phase4-dasa-module') ||
           node.classList.contains('phase4-warning') ||
           /special dasa system|ashtottari|narayana dasa|narayana|lagna kendradi|kendradi|sudasa|drigdasa|niryaana shoola|shoola dasa|kalachakra/.test(txt))
          return dasaPart;

        // TAJAKA — the complete Tajaka module stays together in Part III.
        if(node.classList.contains('tajaka-module') ||
           /tajaka analysis|tajaka aspects|tajaka yogas|harsha bala|pratyayini|patyayini/.test(txt))
          return tajakaPart;

        // TRANSIT — all three chakras and transit modules go to Part IV.
        if(node.classList.contains('book-transit-analysis') ||
           node.classList.contains('topic26-special') ||
           /kota chakra|கோட்டா சக்கரம்|sudarshana|sudharsana|sarvatobhadra|சுதர்சன|சர்வதோபத்ர|planetary transit|transit analysis|special nakshatra transit/.test(txt))
          return transitPart;

        // REMEDIAL — only the actual remedial module goes to Part V.
        if(node.classList.contains('remedial-module') ||
           /remedial measures|பரிகார|remedial/.test(txt))
          return remedyPart;

        // NUMEROLOGY — source-based Body/Life/Name number result.
        if(node.classList.contains('numerology-module') || /numerology|எண் கணித/.test(txt))
          return numerologyPart;

        return chartPart;
      };

      // Move ONLY the modules that existed directly under advancedBox.
      // This is deterministic and prevents nested "part inside part" layers.
      direct.forEach(n=>{
        const target=classify(n);
        if(target) (target.__smvContent||target).appendChild(n);
      });
      (mantraPart.__smvContent||mantraPart).insertAdjacentHTML('beforeend', `
<div class="smv-fixed-text-section smv-vii-text">
<h3>🙏 Daily Life Mantras</h3>

<h4>For recovery from illness</h4>
<div class="smv-mantra">Om Namo Bhagavate Vasudevaya Dhanvantaraye Amrita Kalasha Hastaya<br>
Sarva Amaya Nashanaya Trailokya Nathaya Sri Maha Vishnave Namah.</div>

<h4>Sri Sudarshana Mala Mantra for success in undertakings</h4>
<div class="smv-mantra">Om Shreem Hreem Kleem Krishnaya Govindaya Gopijana Vallabhaya ... Sri Maha Sudarshanaya ... Hum Phat ... Svaha.</div>

<h4>Sri Santana Gopala Mantra for child blessing</h4>
<div class="smv-mantra">Om Devaki Suta Govinda Vasudeva Jagatpate |<br>
Dehime Tanayam Krishna Tvamaham Sharanam Gatah ||<br>
Deva Deva Jagannatha Gotra Vriddhi Karo Prabhu |<br>
Dehime Tanayam Sheeghram Ayushmantam Yashasvinam ||</div>

<h4>Sri Ashta Lakshmi Mala Mantra</h4>
<div class="smv-mantra">Om Namo Bhagavate Loka Vashikara Mohini, Om Shreem Hreem Kleem; Adi Lakshmi, Santana Lakshmi, Gaja Lakshmi, Dhana Lakshmi, Dhanya Lakshmi, Vijaya Lakshmi, Veera Lakshmi, Aishwarya Lakshmi ... Svaha.</div>

<h4>Lakshmi Hayagriva Mantra for education and knowledge</h4>
<div class="smv-mantra">Jnanandamayam Devam Nirmala Sphatikakritim |<br>
Adharam Sarva Vidyanam Hayagrivam Upasmahe ||</div>

<h4>Swayamvara Parvati Mantra for marriage</h4>
<div class="smv-mantra">Om Hreem Yogini Yogini Yogeshwari Yoga Bhayankari |<br>
Sakala Sthavara Jangamasya Mukha Hridayam Mamavasham Akarshaya Svaha ||</div>

<h4>Mahalakshmi Moola Mantra</h4>
<div class="smv-mantra">Om Shreem Hreem Shreem Kamale Kamalalaye |<br>
Praseeda Praseeda Shreem Hreem Shreem Om Mahalakshmyai Namah ||</div>

<h4>Mahalakshmi Gayatri</h4>
<div class="smv-mantra">Om Mahadevyai Cha Vidmahe Vishnupatnyai Cha Dheemahi |<br>
Tanno Lakshmih Prachodayat ||</div>

<h4>Panchamukha Hanuman Mala Mantra</h4>
<div class="smv-mantra">Om Ramadutaya Anjaneyaya Vayuputraya Mahabalaya ...<br>
Sita Hanumat Ramachandra Paramatmane ... Panchamukhi Hanumate Namah.</div>

<h4>Sri Narasimha Maha Mantra</h4>
<div class="smv-mantra">Om Ugram Veeram Maha Vishnum Jvalantam Sarvato Mukham |<br>
Nrisimham Bhishanam Bhadram Mrityor Mrityum Namamyaham ||</div>

<h4>Maha Mrityunjaya Mantra</h4>
<div class="smv-mantra">Om Tryambakam Yajamahe Sugandhim Pushtivardhanam |<br>
Urvarukamiva Bandhanan Mrityor Mukshiya Maamritat ||</div>

<p class="smv-note-fixed">Section VII is fixed and is shown identically for every horoscope.</p>
</div>
`);
      (adhidevataPart.__smvContent||adhidevataPart).insertAdjacentHTML('beforeend', `
<div class="smv-fixed-text-section smv-viii-adhidevata">
<h3>🕉️ ADHIDEVATAS</h3>
<p>A fixed reference of the associated deities for Nakshatra, Tithi, Yoga and Karana.</p>

<h4>27 Nakshatras – Adhidevatas</h4>
<div class="adv-table-wrap smv-viii-table-scroll"><table class="smv-ref-table"><tr><th>Nakshatra</th><th>Adhidevata / Worship Deity</th></tr><tr><td>Ashwini</td><td>Sri Saraswati Devi</td></tr><tr><td>Bharani</td><td>Sri Durga Devi (Ashtabhuja)</td></tr><tr><td>Krittika</td><td>Sri Saravanabhava / Lord Muruga</td></tr><tr><td>Rohini</td><td>Sri Krishna / Vishnu</td></tr><tr><td>Mrigashira</td><td>Sri Chandra Choodeshwara / Shiva</td></tr><tr><td>Ardra</td><td>Lord Shiva</td></tr><tr><td>Punarvasu</td><td>Sri Rama / Vishnu</td></tr><tr><td>Pushya</td><td>Sri Dakshinamurti / Shiva</td></tr><tr><td>Ashlesha</td><td>Sri Adishesha / Naga Devi</td></tr><tr><td>Magha</td><td>Surya Bhagavan / Surya Narayana</td></tr><tr><td>Purva Phalguni</td><td>Sri Andal Devi</td></tr><tr><td>Uttara Phalguni</td><td>Sri Mahalakshmi Devi</td></tr><tr><td>Hasta</td><td>Sri Gayatri Devi</td></tr><tr><td>Chitra</td><td>Sri Chakrathazhwar</td></tr><tr><td>Swati</td><td>Sri Narasimha</td></tr><tr><td>Vishakha</td><td>Lord Muruga</td></tr><tr><td>Anuradha</td><td>Sri Lakshmi Narayana</td></tr><tr><td>Jyeshtha</td><td>Sri Varaha Perumal / Hayagriva</td></tr><tr><td>Mula</td><td>Sri Anjaneya</td></tr><tr><td>Purva Ashadha</td><td>Sri Jambukeshwara / Shiva</td></tr><tr><td>Uttara Ashadha</td><td>Sri Vinayaka</td></tr><tr><td>Shravana</td><td>Sri Hayagriva / Vishnu</td></tr><tr><td>Dhanishtha</td><td>Sri Anantha Sayana Perumal / Vishnu</td></tr><tr><td>Shatabhisha</td><td>Sri Mrityunjayeshwara / Shiva</td></tr><tr><td>Purva Bhadrapada</td><td>Sri Ekapada / Shiva</td></tr><tr><td>Uttara Bhadrapada</td><td>Sri Maha Ishwara / Shiva</td></tr><tr><td>Revati</td><td>Sri Ranganatha</td></tr></table></div>

<h4>Tithis – Adhidevatas</h4><h4>Shukla Paksha</h4><div class="adv-table-wrap smv-tithi-table-scroll"><table class='smv-ref-table smv-tithi-table'><tr><th>Tithi</th><th>Adhidevata / Deity</th></tr><tr><td>Pratipada</td><td>Kubera and Brahma</td></tr><tr><td>Dwitiya</td><td>Brahma</td></tr><tr><td>Tritiya</td><td>Shiva and Gauri Mata</td></tr><tr><td>Chaturthi</td><td>Yama and Ganesha</td></tr><tr><td>Panchami</td><td>Tripurasundari</td></tr><tr><td>Shashti</td><td>Mars</td></tr><tr><td>Saptami</td><td>Rishi and Indra</td></tr><tr><td>Ashtami</td><td>Kala Bhairava</td></tr><tr><td>Navami</td><td>Saraswati</td></tr><tr><td>Dashami</td><td>Veerabhadra and Dharmaraja</td></tr><tr><td>Ekadashi</td><td>Maha Rudra and Maha Vishnu</td></tr><tr><td>Dwadashi</td><td>Maha Vishnu</td></tr><tr><td>Trayodashi</td><td>Manmatha</td></tr><tr><td>Chaturdashi</td><td>Kali</td></tr><tr><td>Purnima</td><td>Lalitambika</td></tr></table></div><h4>Krishna Paksha</h4><div class="adv-table-wrap smv-tithi-table-scroll"><table class='smv-ref-table smv-tithi-table'><tr><th>Tithi</th><th>Adhidevata / Deity</th></tr><tr><td>Pratipada</td><td>Durga</td></tr><tr><td>Dwitiya</td><td>Vayu</td></tr><tr><td>Tritiya</td><td>Agni</td></tr><tr><td>Chaturthi</td><td>Yama and Ganesha</td></tr><tr><td>Panchami</td><td>Naga Devata</td></tr><tr><td>Shashti</td><td>Muruga</td></tr><tr><td>Saptami</td><td>Surya</td></tr><tr><td>Ashtami</td><td>Maha Rudra and Durga</td></tr><tr><td>Navami</td><td>Saraswati</td></tr><tr><td>Dashami</td><td>Yama and Durga</td></tr><tr><td>Ekadashi</td><td>Maha Rudra and Maha Vishnu</td></tr><tr><td>Dwadashi</td><td>Shukra</td></tr><tr><td>Trayodashi</td><td>Nandi</td></tr><tr><td>Chaturdashi</td><td>Rudra</td></tr><tr><td>Amavasya</td><td>Pitrs and Kali</td></tr></table></div>

<h4>27 Yogas – Adhidevatas</h4>
<div class="adv-table-wrap smv-viii-table-scroll"><table class="smv-ref-table"><tr><th>Yoga</th><th>Adhidevata</th></tr><tr><td>Vishkumbha</td><td>Yama</td></tr><tr><td>Priti</td><td>Vishnu</td></tr><tr><td>Ayushman</td><td>Chandra Deva</td></tr><tr><td>Saubhagya</td><td>Brahma</td></tr><tr><td>Shobhana</td><td>Brihaspati</td></tr><tr><td>Atiganda</td><td>Chandra Deva</td></tr><tr><td>Sukarma</td><td>Indra</td></tr><tr><td>Dhriti</td><td>Jala / Water deity</td></tr><tr><td>Shoola</td><td>Naga Deva</td></tr><tr><td>Ganda</td><td>Agni</td></tr><tr><td>Vriddhi</td><td>Surya Deva</td></tr><tr><td>Dhruva</td><td>Bhumi / Earth deity</td></tr><tr><td>Vyaghata</td><td>Vayu</td></tr><tr><td>Harshana</td><td>Bhaga Deva</td></tr><tr><td>Vajra</td><td>Varuna</td></tr><tr><td>Siddhi</td><td>Ganesha</td></tr><tr><td>Vyatipata</td><td>Rudra</td></tr><tr><td>Variyana</td><td>Kubera</td></tr><tr><td>Parigha</td><td>Vishvakarma</td></tr><tr><td>Shiva</td><td>Mitra Deva</td></tr><tr><td>Siddha</td><td>Kartikeya</td></tr><tr><td>Sadhya</td><td>Savitri</td></tr><tr><td>Shubha</td><td>Lakshmi</td></tr><tr><td>Shukla</td><td>Parvati</td></tr><tr><td>Brahma</td><td>Ashvini Devas</td></tr><tr><td>Indra</td><td>Pitrs</td></tr><tr><td>Vaidhriti</td><td>Dhriti</td></tr></table></div>

<h4>11 Karanas – Lord, Animal, Adhidevata & Temple</h4>
<div class="adv-table-wrap smv-viii-table-scroll"><table class="smv-ref-table smv-karana-source-table"><tr><th>Karana</th><th>Planet / Karana Lord</th><th>Animal</th><th>Adhidevata</th><th>Temple for Worship</th></tr><tr><td>Bava</td><td>Mars</td><td>Lion</td><td>Narasimha</td><td>Namakkal Lakshmi Narasimha Temple</td></tr><tr><td>Balava</td><td>Rahu</td><td>Tiger</td><td>Ayyappa</td><td>Sabarimala Ayyappa Temple / village deities</td></tr><tr><td>Kaulava</td><td>Saturn</td><td>Boar</td><td>Sri Varaha Murti</td><td>Srimushnam Sri Varaha Murti Temple, Cuddalore district</td></tr><tr><td>Taitila</td><td>Venus</td><td>Donkey</td><td>Jyeshtha Devi</td><td>Jyeshtha Devi at Brahmapureeswarar Temple, Perunagar, Kanchipuram district</td></tr><tr><td>Gara</td><td>Moon</td><td>Elephant</td><td>Ganesha</td><td>Pillaiyarpatti Ganesha Temple</td></tr><tr><td>Vanija</td><td>Sun</td><td>Bull</td><td>Nandi</td><td>Nandi Bhagavan at the Shiva temple in Thirumazhapadi, Ariyalur district</td></tr><tr><td>Vishti / Bhadra</td><td>Ketu</td><td>Rooster</td><td>Muruga</td><td>Tiruchendur Muruga Temple</td></tr><tr><td>Shakuni</td><td>Saturn</td><td>Crow</td><td>Shaneeswara</td><td>Thirunallar Shaneeswara Temple</td></tr><tr><td>Chatushpada</td><td>Jupiter</td><td>Dog</td><td>Bhairava</td><td>Kala Bhairava at Kshetrapalapuram, Kumbakonam–Kuthalam</td></tr><tr><td>Naga</td><td>Rahu</td><td>Snake</td><td>Nagaraja</td><td>Nagaraja Temple, Nagercoil</td></tr><tr><td>Kimstughna</td><td>Mercury</td><td>Worm / leech</td><td>Srirangam Ranganatha or Dhanvantari</td><td>Srirangam Ranganatha Temple or Dhanvantari Jeeva Samadhi at Vaitheeswaran Temple</td></tr></table></div>


</div>
`);

      const lagnaSlot=rootHost?.querySelector?.('#specialLagnasNextToNavamsa');
      if(lagnaSlot && lagnaSlot.parentElement!==(chartPart.__smvContent||chartPart)){
        const wrap=document.createElement('div');
        wrap.className='adv-section phase1-module special-lagnas-moved';
        wrap.appendChild(lagnaSlot);
        (chartPart.__smvContent||chartPart).appendChild(wrap);
      }

      const bhavaSpecial=rootHost?.querySelector?.('.bhava-special-features');
      if(bhavaSpecial && bhavaSpecial.parentElement!==(chartPart.__smvContent||chartPart)){
        (chartPart.__smvContent||chartPart).insertBefore(bhavaSpecial,(chartPart.__smvContent||chartPart).children[1]||null);
      }

      const chartKey=n=>{
        const t=textOf(n);
        if(n.classList.contains('part1-chart-analysis')) return 0;
        if(n.classList.contains('bhava-special-features')) return 1;
        if(n.classList.contains('special-lagnas-moved')||t.includes('special lagnas')||t.includes('சிறப்பு லக்ன')) return 2;
        if(t.includes('arudha padas')) return 3;
        if(t.includes('graha arudhas')) return 4;
        if(t.includes('graha drishti')) return 5;
        if(t.includes('rasi drishti')) return 6;
        if(t.includes('argala')) return 7;
        if(t.includes('ashtakavarga')||t.includes('bav')) return 8;
        if(t.includes('pav')||t.includes('prastaara')) return 9;
        if(t.includes('kakshya')) return 10;
        if(t.includes('planet relations')) return 11;
        if(t.includes('strength')||t.includes('shadbala')) return 12;
        if(t.includes('divisional')||t.includes('varga')) return 13;
        if(t.includes('upagraha')) return 14;
        if(t.includes('yogas')) return 15;
        if(t.includes('sahams')) return 16;
        return 50;
      };

      Array.from(chartPart.__smvContent.children)
        .sort((a,b)=>chartKey(a)-chartKey(b))
        .forEach(n=>chartPart.__smvContent.appendChild(n));

      Object.values(parts).forEach(p=>p.classList.add('smv-advanced-part-ready'));

      const setAccordion=(target,open)=>{
        accordionParts.forEach(part=>{
          const isOpen=target===null?open:(part===target?open:part.dataset.smvOpen==='1');
          part.dataset.smvOpen=isOpen?'1':'0';
          const trigger=part.querySelector('.smv-accordion-trigger');
          const content=part.__smvContent;
          if(trigger) trigger.setAttribute('aria-expanded',isOpen?'true':'false');
          if(content) content.hidden=!isOpen;
          part.classList.toggle('is-expanded',isOpen);
        });
        quickNav.querySelectorAll('.smv-advanced-quick-card').forEach(card=>card.classList.toggle('is-active',!!target&&card.dataset.smvTarget===target.classList[1]&&open));
        if(target&&open) setTimeout(()=>target.scrollIntoView({behavior:'auto',block:'start'}),20);
      };
      quickNav.querySelectorAll('.smv-advanced-quick-card').forEach(card=>card.addEventListener('click',()=>{
        const target=accordionParts.find(x=>x.classList.contains(card.dataset.smvTarget));
        if(target) setAccordion(target,target.dataset.smvOpen!=='1');
      }));
      accordionParts.forEach(part=>{
        const trigger=part.querySelector('.smv-accordion-trigger'); if(!trigger) return;
        const toggle=()=>setAccordion(part,part.dataset.smvOpen!=='1');
        trigger.addEventListener('click',toggle);
        trigger.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}});
      });

      advancedBox.innerHTML='';
      advancedBox.appendChild(shell);
      advancedBox.dataset.smvAdvancedOrganized='1';

      // Public helper used by async Dasa/Tajaka/Transit renderers.
      advancedBox.__smvRouteAdvancedSections=()=>{
        const movable=Array.from(advancedBox.querySelectorAll('.adv-section'));
        const seen=new Set();
        movable.forEach(n=>{
          if(seen.has(n)) return;
          seen.add(n);
          // Never move the five containers or anything nested inside a Dasa/Tajaka
          // module; their internal tables/modules belong to that parent.
          if(n.classList.contains('smv-advanced-part')) return;
          if(n.parentElement?.classList.contains('phase4-dasa-slot')) return;
          if(n.parentElement?.classList.contains('tajaka-module')) return;
          if(n.parentElement?.closest('.tajaka-module,.phase4-dasa-slot,.numerology-module,.remedial-module,.book-transit-analysis,.topic26-special'))return;
          const owner=n.closest('.smv-advanced-part');
          const target=classify(n);
          if(target && n.parentElement!==(target.__smvContent||target)) (target.__smvContent||target).appendChild(n);
          else if(owner && target && owner!==target) target.appendChild(n);
        });
        // Ensure Part I's Ayurdaya appendix stays after all late-loaded
        // Chart Analysis features; do not create any additional section.
        const partI=advancedBox.querySelector('.smv-advanced-part.chart-analysis > .smv-advanced-part-content');
        const appendix=partI?.querySelector('[data-smv-cg-rajan-ayurdaya]');
        if(appendix)partI.appendChild(appendix);
        // Keep Bhava Bala inside Advanced Analysis Part I, immediately after
        // Ishta/Kashta when present; otherwise place it after the main strength table.
        const bhavaSection=rootHost?.querySelector('.smv-bhava-bala-section');
        const ishtaSection=partI?.querySelector('.part1-ishta-kashta,[data-smv-ishta-kashta="1"]');
        if(bhavaSection&&partI){
          if(ishtaSection)ishtaSection.insertAdjacentElement('afterend',bhavaSection);
          else partI.appendChild(bhavaSection);
        }
      };
      advancedBox.__smvRouteAdvancedSections();
      // V60: all Advanced Analysis sections I-X start minimized.
      // Results remain fully rendered; only visibility is collapsed until the user opens a section.
      setAccordion(null,false);
    };

    const refreshAdvancedLateSections=(advancedBox)=>{
      const route=advancedBox?.__smvRouteAdvancedSections;
      if(typeof route==='function') route();
    };
    const _advancedResultHost=box.closest('.horoscope-result')||box.parentElement;
    box.classList.remove('hidden');
    // Render the single 12-Lagna table into the actual Navamsa slot AFTER the
    // horoscope DOM has been painted. The previous implementation tried to
    // write to the slot before box.innerHTML=h, so the slot was never populated.
    try{
      const specialLagnasForNavamsa=data?.v5?.phase1?.specialLagnas;
      const resultHost=box.closest('.horoscope-result')||box.parentElement;
      const navamsaLagnaSlot=resultHost?.querySelector?.('#specialLagnasNextToNavamsa');
      if(navamsaLagnaSlot && specialLagnasForNavamsa){
        const sourceItems=Array.isArray(specialLagnasForNavamsa.items)?specialLagnasForNavamsa.items:[];
        const aliases=[
          ['Lagna','லக்னம்'],['Bhava Lagna','பாவ லக்னம்'],['Hora Lagna','ஹோரா லக்னம்'],
          ['Ghati Lagna','கதி லக்னம்'],['Vighati Lagna','விகதி லக்னம்'],['Varnada Lagna','வர்ணத லக்னம்'],
          ['Sree Lagna','ஸ்ரீ லக்னம்'],['Indu Lagna','இந்து லக்னம்'],['Arudha Lagna (A1)','ஆரூட லக்னம் (A1)'],
          ['Pranapada Lagna','பிராணபத லக்னம்'],['Karakamsa Lagna','காரகாம்ச லக்னம்'],['Upapada Lagna (A12)','உபபத லக்னம் (A12)'],['Paaka Lagna','பாக லக்னம்'],['Chandra Lagna','சந்திர லக்னம்'],['Ravi Lagna','ரவி லக்னம்']
        ];
        const findItem=(en,taName)=>sourceItems.find(x=>{
          const n=String(x?.englishName||x?.name||'').trim().toLowerCase();
          return n===en.toLowerCase() || n===taName.toLowerCase() || n.replace(/\s+/g,' ')===en.toLowerCase();
        })||{};
        const purposeFallback={
          'Lagna':'Self, body and primary chart reference','Bhava Lagna':'Bhava / body reference','Hora Lagna':'Wealth, money and prosperity','Ghati Lagna':'Fame, power and authority',
          'Vighati Lagna':'Fine-grained time-sensitive reference','Varnada Lagna':'Social / professional reference','Sree Lagna':'Prosperity and wealth','Indu Lagna':'Special wealth / prosperity reference',
          'Arudha Lagna (A1)':'Public image / manifest perception','Pranapada Lagna':'Life-force and fine birth-time reference','Karakamsa Lagna':'Jaimini / Atmakaraka reference','Upapada Lagna (A12)':'Marriage / spouse reference','Paaka Lagna':'Physical self reference (textbook)','Chandra Lagna':'Mind / mental perspective reference (textbook)','Ravi Lagna':'Soul / physical vitality reference (textbook)'
        };
        const purposeTa={
          'Lagna':'சுயம் / உடல் / வாழ்க்கையின் அடிப்படை','Bhava Lagna':'பாவ / உடல் சார்ந்த குறிப்பு','Hora Lagna':'செல்வம், பணம், வளம்','Ghati Lagna':'புகழ், அதிகாரம், ஆட்சி',
          'Vighati Lagna':'மிக நுணுக்கமான நேரக் குறிப்பு','Varnada Lagna':'சமூக நிலை / தொழில் சார்ந்த குறிப்பு','Sree Lagna':'செழிப்பு / வளம்','Indu Lagna':'செல்வம் மற்றும் வளம் சார்ந்த சிறப்பு லக்னம்',
          'Arudha Lagna (A1)':'உலகப் பார்வை / வெளிப்படையான உருவம்','Pranapada Lagna':'உயிர்சக்தி / பிறப்பு நேர நுணுக்கம்','Karakamsa Lagna':'ஜைமினி / ஆத்மகாரக ஆய்வு','Upapada Lagna (A12)':'திருமணம் / துணை சார்ந்த ஆய்வு','Paaka Lagna':'உடல் / பௌதிக சுயத்தின் குறிப்பு (பாடநூல்)','Chandra Lagna':'மனம் / மனப்பாங்கின் குறிப்பு (பாடநூல்)','Ravi Lagna':'ஆத்மா / உடல் உயிர்சக்தியின் குறிப்பு (பாடநூல்)'
        };
        const rows12=aliases.map(([en,taName],i)=>{
          const x=findItem(en,taName);
          const displayName=ta?taName:en;
          const purpose=String(x.purpose||'').trim() || (ta?purposeTa[en]:purposeFallback[en]);
          return `<tr><td>${i+1}</td><td><b>${escSafe(displayName)}</b></td><td>${S(x.rasi||'—')}</td><td>${escSafe(x.degree||'—')}</td><td>${N(x.nakshatra||'—')}</td><td>${escSafe(x.pada??'—')}</td><td>${escSafe(purpose)}</td></tr>`;
        }).join('');
        navamsaLagnaSlot.innerHTML=`<div class="adv-section special-lagnas-next-navamsa"><h3>🧭 ${title('Special Lagnas','சிறப்பு லக்னங்கள்')}</h3><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>#</th><th>${title('Lagna','லக்னம்')}</th><th>${title('Rasi','ராசி')}</th><th>${title('Degree','பாகை')}</th><th>${title('Nakshatra','நட்சத்திரம்')}</th><th>${title('Pada','பாதம்')}</th><th>${title('Purpose','பயன்பாடு')}</th></tr></thead><tbody>${rows12}</tbody></table></div>${(Array.isArray(specialLagnasForNavamsa.indusKalas)&&specialLagnasForNavamsa.indusKalas.length)||(Array.isArray(specialLagnasForNavamsa.indusSteps)&&specialLagnasForNavamsa.indusSteps.length)||(Array.isArray(specialLagnasForNavamsa.indusResults)&&specialLagnasForNavamsa.indusResults.length)?`<div class="indu-results"><h4>${title('Indu Lagna / Special Dhana Lagna','இந்து லக்னம் / சிறப்பு தன லக்னம்')}</h4><h5>${title('Kalas (Root Numbers)','கலா (மூல எண்கள்)')}</h5><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${title('Planet','கிரகம்')}</th><th>${title('Kalas','கலா')}</th></tr></thead><tbody>${(specialLagnasForNavamsa.induKalas||[]).map(r=>`<tr><td>${escSafe(r[0])}</td><td>${escSafe(r[1])}</td></tr>`).join('')}</tbody></table></div><h5>${title('How to find Indu Lagna?','இந்து லக்னத்தை எவ்வாறு கண்டறிவது?')}</h5><ol>${(specialLagnasForNavamsa.induSteps||[]).map(x=>`<li>${escSafe(x)}</li>`).join('')}</ol><h5>${title('Results','பலன்கள்')}</h5><ul>${(specialLagnasForNavamsa.induResults||[]).map(x=>`<li>${escSafe(x)}</li>`).join('')}</ul></div>`:''}</div>`;
      }
    }catch(_lagnaRenderError){ console.warn('12-Lagna Navamsa slot render failed:',_lagnaRenderError); }
    try{
      organizeAdvancedSections(box,lang,_advancedResultHost);
      box.__smvRefreshAdvancedLateSections=refreshAdvancedLateSections;
      // Dasa/Tajaka/Transit modules are asynchronous. Re-run the non-cloning
      // organizer after those modules finish so their actual tables always land
      // under II/III/IV instead of remaining at the bottom of Chart Analysis.
      refreshAdvancedLateSections(box);
    }catch(_advancedOrganizationError){ console.warn('Advanced section organization failed:',_advancedOrganizationError); }

  }
  // V8.3: expose the advanced renderer globally because some legacy horoscope
  // generator handlers run outside this ES-module scope. Without this bridge,
  // Vimshottari Dasha and everything after it stops with:
  // "renderAdvancedAstrology is not defined".
  window.renderAdvancedAstrology = renderAdvancedAstrology;
  function renderHoroscopeShaniGochara(root,chart,language,saturnDashaState){
    const slot=root?.querySelector('#smvShaniGocharaHoroscope');
    if(!slot)return;
    try{window.__smvSaturnTransitWorker?.terminate?.();}catch(_){}
    const requestId=String((Number(slot.dataset.smvShaniRequest)||0)+1);
    slot.dataset.smvShaniRequest=requestId;
    slot.classList.remove('is-dasha-overlap','is-dasha-both');
    slot.classList.toggle('is-english',language!=='ta');
    slot.innerHTML='<h4>'+(language==='ta'?'🪐 சனி கோச்சாரக் காலங்கள்':'🪐 Saturn Transit Periods')+'</h4>'+
      '<p class="smv-shani-gochara-loading">'+(language==='ta'?'சனி பெயர்ச்சிக் காலங்கள் கணக்கிடப்படுகின்றன…':'Calculating Saturn transit periods…')+'</p>';
    const moon=(chart?.planets||[]).find(item=>['சந்திரன்','Moon','Chandra'].includes(String(item?.name||'').trim()));
    const longitude=Number(moon?.longitude);
    const rasiIndex=Number.isFinite(longitude)
      ?Math.floor((((longitude%360)+360)%360)/30)
      :(['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'].indexOf(String(chart?.moonRasi||'').trim()));
    if(!Number.isInteger(rasiIndex)||rasiIndex<0||rasiIndex>11){
      slot.innerHTML='<h4>'+(language==='ta'?'🪐 சனி கோச்சாரக் காலங்கள்':'🪐 Saturn Transit Periods')+'</h4><p class="small">'+(language==='ta'?'ஜென்ம சந்திர ராசி கிடைக்கவில்லை.':'Natal Moon sign is unavailable.')+'</p>';
      return;
    }
    const now=new Date(),pad=value=>String(value).padStart(2,'0');
    const date=String(now.getFullYear()).padStart(4,'0')+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate());
    const time=pad(now.getHours())+':'+pad(now.getMinutes())+':'+pad(now.getSeconds());
    const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||'';
    const input={date,time,timezone,utcOffsetMinutes:-now.getTimezoneOffset(),janmaRasiIndex:rasiIndex};
    const isCurrent=()=>slot.isConnected&&slot.dataset.smvShaniRequest===requestId;
    const fail=message=>{
      if(!isCurrent())return;
      slot.innerHTML='<h4>'+(language==='ta'?'🪐 சனி கோச்சாரக் காலங்கள்':'🪐 Saturn Transit Periods')+'</h4><p class="small">'+message+'</p>';
    };
    const displayDate=value=>{
      const parts=String(value||'').split('-');
      return parts.length===3?[parts[2],parts[1],parts[0]].join('/'):'—';
    };
    const dateTime=point=>point?displayDate(point.date)+' '+String(point.time||'—'):'—';
    const renderResult=async(result,transitModule)=>{
      if(!isCurrent())return;
      if(!result?.available)throw new Error('Saturn transit result is unavailable.');
      const periods=Array.isArray(result.periods)?result.periods:[];
      if(typeof transitModule?.getSaturnTransitCurrentPeriodIndex!=='function'||typeof transitModule?.getSaturnDashaTransitOverlap!=='function'||typeof transitModule?.selectSaturnSpecialTransitPeriods!=='function')throw new Error('Saturn transit validation helpers are unavailable.');
      const currentIndex=transitModule.getSaturnTransitCurrentPeriodIndex(periods);
      if(!Number.isInteger(result.currentPeriodIndex)||result.currentPeriodIndex!==currentIndex)throw new Error('Current Saturn period index does not match the calculated timeline.');
      const selectedPeriods=transitModule.selectSaturnSpecialTransitPeriods(periods,currentIndex);
      const currentPeriod=selectedPeriods.current;
      const predictions={
        vyaya:['செலவுகள் மற்றும் சேமிப்பு, தூக்கம், வெளிநாடு/தொலைதூரப் பயணப் பொறுப்புகளில் கவனம் தேவை.','Pay attention to expenses and savings, sleep, and responsibilities involving travel or distant places.'],
        janma:['உடல் நலம், மன அமைதி, வேலைப்பளு மற்றும் தனிப்பட்ட பொறுப்புகளை பொறுமையுடன் கையாள வேண்டும்.','Take extra care with health routines, mental rest, workload, and personal responsibilities.'],
        paadha:['குடும்ப ஒற்றுமை, பேச்சு, சேமிப்பு மற்றும் பணப் பரிவர்த்தனைகளில் கவனம் தேவை.','Pay attention to family harmony, speech, savings, and financial transactions.'],
        arthashtama:['வீடு, சொத்து, வாகனம், தாயார் மற்றும் குடும்ப அமைதி தொடர்பான முடிவுகளை அவசரப்படாமல் எடுக்க வேண்டும்.','Avoid rushed decisions involving home, property, vehicles, mother, and domestic peace.'],
        kantaka:['திருமண வாழ்க்கை, துணைவர், கூட்டாண்மை, ஒப்பந்தங்கள் மற்றும் உறவுகளில் பொறுமை தேவை.','Exercise patience in marriage, partnerships, contracts, and close relationships.'],
        ashtama:['எதிர்பாராத மாற்றங்கள், பகிரப்பட்ட நிதி, காப்பீடு, வாரிசுச் சொத்து மற்றும் உடல்நலப் பழக்கங்களில் கவனம் தேவை.','Take care with unexpected changes, shared finances, insurance, inheritance matters, and health routines.']
      };
      const renderRow=(period,current)=>{
        const classification=period?.classification||null;
        const mahadashaOverlap=current&&classification?transitModule.getSaturnDashaTransitOverlap(period,saturnDashaState?.mahadasha):null;
        const bhuktiOverlap=current&&classification?transitModule.getSaturnDashaTransitOverlap(period,saturnDashaState?.bhukti):null;
        const bothOverlap=Boolean(mahadashaOverlap&&bhuktiOverlap);
        const activeOverlap=mahadashaOverlap||bhuktiOverlap;
        const isOverlap=Boolean(classification&&activeOverlap);
        if(current){
          slot.classList.toggle('is-dasha-overlap',isOverlap);
          slot.classList.toggle('is-dasha-both',bothOverlap);
        }
        const signName=language==='ta'?period.rasiTamil:period.rasiEnglish;
        const label=classification?(language==='ta'?classification.tamil:classification.english)
          :(language==='ta'?'சிறப்புச் சனி காலம் இல்லை':'Not a selected special period');
        const house=Number(period.houseFromMoon);
        const houseLabel=house?(language==='ta'?house+'ஆம் இடம்':'House '+house):'';
        const rowClass='smv-shani-period-row'+(current?' is-current':'')+(isOverlap?' is-dasha-overlap':'')+(bothOverlap?' is-dasha-both':'');
        let html='<article class="'+rowClass+'"><div class="smv-shani-period-heading"><strong>'+String(signName||'—')+'</strong><span>'+label+'</span></div>'+
          (houseLabel?'<small class="smv-shani-period-house">'+houseLabel+'</small>':'')+
          '<p class="smv-shani-period-dates"><span>'+dateTime(period.start)+'</span><b>→</b><span>'+dateTime(period.end)+'</span></p>';
        if(current&&isOverlap){
          const both=Boolean(bothOverlap);
          const caution=both?(language==='ta'?'அதிக கவனம் தேவை':'Extra caution required')
            :(language==='ta'?'கவனம் தேவை':'Caution required');
          const dashaLabel=both?(language==='ta'?'சனி மகாதசை + சனி புக்தி':'Saturn Mahadasha + Saturn Bhukti')
            :mahadashaOverlap?(language==='ta'?'சனி மகாதசை':'Saturn Mahadasha')
            :(language==='ta'?'சனி புக்தி':'Saturn Bhukti');
          const ranges=[mahadashaOverlap,bhuktiOverlap].filter(Boolean);
          const starts=[period.start.date,...ranges.map(item=>item.start)].sort();
          const ends=[period.end.date,...ranges.map(item=>item.end)].sort();
          const overlapStart=starts[starts.length-1],overlapEnd=ends[0];
          const advice=predictions[classification.key]?.[language==='ta'?0:1]||'';
          html+='<div class="smv-shani-gochara-alert'+(both?' is-both':'')+'"><strong class="smv-shani-gochara-caution">'+caution+'</strong><p>'+dashaLabel+'</p>'+
            '<p class="smv-shani-gochara-overlap-dates">'+(language==='ta'?'ஒத்திசைவு காலம்: ':'Dasha overlap: ')+displayDate(overlapStart)+' → '+displayDate(overlapEnd)+'</p><p>'+advice+'</p></div>';
        }
        return html+'</article>';
      };
      let currentHtml=currentPeriod?renderRow(currentPeriod,true):'';
      let saturnEventDetails='',jupiterEventDetails='';
      const transitDisplayModule=await import('./offline/transit-event-display.browser.mjs?v=20261206-transit-display-v1');
      const eventItemsHtml=(events,className)=>transitDisplayModule.sortTransitEvents(events).map(item=>
        '<div class="smv-transit-event-item '+className+'">'+
        transitDisplayModule.localizeTransitEventLabel(item.type,language)+': '+String(item.dateTime??'')+'</div>'
      ).join('');
      if(currentPeriod&&Number.isFinite(Number(currentPeriod.startTimestamp))&&Number.isFinite(Number(currentPeriod.endTimestamp))){
        try{
          const saturnEventsModule=await import('./offline/saturn-transit-events.browser.mjs?v=20261206-shani-events-v1');
          const saturnEvents=await saturnEventsModule.calculateSaturnTransitEvents({startTimestamp:Number(currentPeriod.startTimestamp),endTimestamp:Number(currentPeriod.endTimestamp)});
          if(!isCurrent())return;
          const heading=language==='ta'?'சனி கோச்சார நிகழ்வு நிலைகள்':'Saturn transit conditions';
          const eventText=eventItemsHtml(saturnEvents.events,'smv-saturn-event-item');
          saturnEventDetails='<div class="smv-saturn-current-events"><strong>'+heading+'</strong><div class="smv-transit-event-list">'+(eventText||'<div class="smv-transit-event-item">'+(language==='ta'?'இந்தக் காலத்தில் தனிப்பட்ட நிகழ்வு இல்லை':'No distinct event in this period')+'</div>')+'</div></div>';
        }catch(saturnEventError){
          if(!isCurrent())return;
          saturnEventDetails='<div class="smv-saturn-current-events"><small><strong>'+(language==='ta'?'சனி கோச்சார நிகழ்வு நிலைகள்':'Saturn transit conditions')+'</strong>: '+(language==='ta'?'நிகழ்வுகளைக் கணக்கிட முடியவில்லை':'Unable to calculate events')+'</small></div>';
        }
        currentHtml=currentHtml.replace('</article>',saturnEventDetails+'</article>');
      }
      try{
        const jupiterModule=await import('./offline/jupiter-transit.browser.mjs?v=20261206-jupiter-events-v2');
        const jupiterPeriods=await jupiterModule.calculateJupiterFavourablePeriods({nowTimestamp:Date.now(),janmaRasiIndex:rasiIndex,lookAheadDays:1460});
        if(!isCurrent())return;
        const heading=language==='ta'?'குரு கோச்சாரச் சிறப்பு நிலைகள்':'Jupiter Favourable Transit Periods';
        const jupiterDashaActive=Boolean(saturnDashaState?.jupiterMahadasha||saturnDashaState?.jupiterBhukti);
        const favourableClass=jupiterDashaActive?'smv-jupiter-favourable-strong':'smv-jupiter-favourable';
        const houseLabel=house=>language==='ta'?'ஜென்ம சந்திர ராசியிலிருந்து '+house+'ஆம் இடம்':'House '+house+' from natal Moon';
        const favourableLabel=language==='ta'?'சுப கோச்சாரம்':'Favourable transit';
        const currentLabel=language==='ta'?'தற்போதைய நல்ல குரு கோச்சாரக் காலம்':'Current favourable Jupiter transit';
        const nextLabel=language==='ta'?'அடுத்த நல்ல குரு கோச்சாரக் காலம்':'Next favourable Jupiter transit';
        const noCurrent=language==='ta'?'தற்போது குருவுக்கு நல்ல கோச்சாரச் சிறப்புக் காலம் இல்லை.':'No favourable Jupiter transit period is active currently.';
        const noNext=language==='ta'?'அடுத்த நல்ல குரு கோச்சாரக் காலம் கணக்கீட்டு வரம்பில் இல்லை.':'No upcoming favourable Jupiter period was found in the calculation range.';
        const periodCard=(period,label,isCurrentPeriod)=>'<div class="smv-jupiter-period-card"><strong>'+label+'</strong><div class="smv-jupiter-current-house"><span class="'+(isCurrentPeriod?favourableClass:'smv-jupiter-favourable')+'">'+houseLabel(period.house)+' · '+favourableLabel+(isCurrentPeriod&&jupiterDashaActive?(language==='ta'?' · குரு தசை/புக்தி':' · Jupiter Dasha/Bhukti'):'')+'</span></div><div class="smv-jupiter-period-dates">'+(language==='ta'?'தொடக்கம்: ':'Start: ')+period.start+' · '+(language==='ta'?'முடிவு: ':'End: ')+period.end+'</div></div>';
        let jupiterBody='';
        if(jupiterPeriods.current){
          jupiterBody+=periodCard(jupiterPeriods.current,currentLabel,true);
          const jupiterEvents=await jupiterModule.calculateJupiterTransitEvents({startTimestamp:Number(jupiterPeriods.current.startTimestamp),endTimestamp:Number(jupiterPeriods.current.endTimestamp),janmaRasiIndex:rasiIndex});
          if(!isCurrent())return;
          const eventText=eventItemsHtml(jupiterEvents.events,'smv-jupiter-event-item');
          jupiterBody+='<div class="smv-transit-event-list">'+(eventText||'<div class="smv-transit-event-item">'+(language==='ta'?'நடப்பு நல்ல குரு காலத்தில் தனிப்பட்ட நிகழ்வு இல்லை':'No distinct event in the current favourable period')+'</div>')+'</div>';
        }else{
          jupiterBody+='<p class="smv-shani-gochara-status"><strong>'+noCurrent+'</strong></p>';
        }
        if(jupiterPeriods.next)jupiterBody+=periodCard(jupiterPeriods.next,nextLabel,false);
        else jupiterBody+='<p class="smv-shani-gochara-status">'+noNext+'</p>';
        jupiterEventDetails='<section class="smv-jupiter-transit-layer"><strong>'+heading+'</strong>'+jupiterBody+'</section>';
      }catch(jupiterError){
        if(!isCurrent())return;
        jupiterEventDetails='<section class="smv-jupiter-transit-layer"><strong>'+(language==='ta'?'குரு கோச்சாரச் சிறப்பு நிலைகள்':'Jupiter Favourable Transit Periods')+'</strong><small>: '+(language==='ta'?'குரு கோச்சாரக் காலங்களைக் கணக்கிட முடியவில்லை':'Unable to calculate favourable Jupiter periods')+'</small></section>';
      }
      const group=(title,items)=>items.length
        ?'<section class="smv-shani-period-group"><h5>'+title+'</h5><div class="smv-shani-period-list">'+items.map(item=>renderRow(item,false)).join('')+'</div></section>':'';
      const pastTitle=language==='ta'?'முந்தைய '+selectedPeriods.previous.length+' சிறப்பு சனி காலங்கள்':'Previous '+selectedPeriods.previous.length+' special Saturn periods';
      const futureTitle=language==='ta'?'அடுத்த '+selectedPeriods.next.length+' சிறப்பு சனி காலங்கள்':'Next '+selectedPeriods.next.length+' special Saturn periods';
      const currentTitle=language==='ta'?'தற்போதைய சிறப்பு சனி காலம்':'Current special Saturn period';
      const noCurrentSpecial=language==='ta'?'தற்போது சிறப்பு சனி காலம் இல்லை.':'No special Saturn period is active currently.';
      slot.innerHTML='<h4>'+(language==='ta'?'🪐 சிறப்பு சனி கோச்சாரக் காலங்கள்':'🪐 Special Saturn Transit Periods')+'</h4>'+
        (currentHtml?'<section class="smv-shani-period-group smv-shani-current-group"><h5>'+currentTitle+'</h5>'+currentHtml+'</section>':'<p class="smv-shani-gochara-status"><strong>'+noCurrentSpecial+'</strong></p>')+
        jupiterEventDetails+
        group(pastTitle,selectedPeriods.previous)+
        group(futureTitle,selectedPeriods.next);
    };
    // swiss_vedic.browser.mjs and this module share the same ESM provider instance
    // in the Horoscope page realm; this avoids a second Worker/WASM initialization.
    import('./offline/saturn-transit.browser.mjs?v=20261206-shani-timeline-v1')
      .then(async module=>{const result=await module.calculateSaturnTransitWindow(input);return renderResult(result,module);})
      .catch(error=>fail((language==='ta'?'சனி கோச்சாரக் கணக்கீடு தோல்வியடைந்தது: ':'Saturn transit calculation failed: ')+String(error?.message||error||'Unknown error')));
  }
  async function loadPhase4Dasa(chartOrPayload,lang,rootId){
    const root=document.getElementById(rootId);if(!root)return;const slot=root.querySelector('#smvPhase4DasaSlot');if(!slot)return;const escSafe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));try{await window.SMVEngineReady;let chart=chartOrPayload;if(!chart||!Array.isArray(chart.planets)||!chart.lagna){const f=await window.SMVOffline.full(chartOrPayload||{});chart=f.chart;const dasaData=f.phase4||{};completePvrTransitCalendar(dasaData,lang,slot);renderPhase4Dasa(dasaData,lang,slot);return;}const [mod,advMod]=await Promise.all([import('./offline/dasa_engine.browser.mjs'),import('./offline/astro_advanced.browser.mjs?v=20261121-p2-yoga-localization-v2')]);const dasaData=mod.phase4Dasa(chart,advMod.advanced(chart,lang))||{};completePvrTransitCalendar(dasaData,lang,slot);renderPhase4Dasa(dasaData,lang,slot);}catch(e){slot.innerHTML=`<h3>⚠️ Special Dasa System</h3><p class="small error">${escSafe(e?.message||e)}</p>`;}
  }

  async function completePvrTransitCalendar(data,lang,slot){
    const timing=data?.pvrResearch?.sodhyaPindaEventTiming;
    if(!Array.isArray(timing?.rows)||!timing.rows.length||timing.transitCalendar||timing.transitCalendarStatus==='loading')return;
    timing.transitCalendarStatus='loading';
    try{
      const mod=await import('./offline/pvr-longevity-sodhya-timing.browser.mjs');
      timing.transitCalendar=await mod.calculateSodhyaPindaTransitWindows(timing.rows,{utcOffsetMinutes:330});
      timing.transitCalendarStatus='complete';
    }catch(error){
      timing.transitCalendarStatus='failed';
      timing.transitCalendarError=String(error?.message||error||'Transit calculation failed');
    }
    if(slot?.isConnected)renderPhase4Dasa(data,lang,slot);
  }

  function renderPhase4Dasa(data,lang,slot){
    const ta=lang==='ta', escSafe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const englishValue=value=>typeof window.__smvEnglishTextNode==='function'?window.__smvEnglishTextNode(value):String(value??'—');
    const names=ta?['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்']:['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
    const planetNames=ta?{Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது'}:{};
    const label=x=>{
      if(typeof x==='number'&&x>=0&&x<12)return names[x];
      const raw=String(x??'—');
      return ta?(planetNames[raw]||raw):englishValue(raw);
    };
    const modules=[['ashtottari','🌙','Ashtottari Dasa','108-year Nakshatra Dasa'],['narayana','🪐','Narayana Dasa','Rasi Dasa'],['lagnaKendradi','🧭','Lagna Kendradi Rasi Dasa','Kendra → Panaphara → Apoklima'],['sudasa','💰','Sudasa','Sree Lagna based'],['drigdasa','👁️','Drigdasa','9th/10th/11th house groups'],['niryaanaShoola','⚔️','Niryaana Shoola Dasa','longevity timing reference'],['shoola','🕉️','Shoola Dasa','9-year rasi Dasa'],['kalachakra','⏳','Kalachakra Dasa','Nakshatra/Savya-Apasavya']];
    let h=`<h3>🕉️ ${ta?'Special Dasa System':'Special Dasa System'}</h3>`;
    for(const [key,icon,title,desc] of modules){const d=data[key]; if(!d?.available)continue; const seq=Array.isArray(d.sequence)?d.sequence:[]; const sid='smv_dasa_'+key; const ashtApplicability=d.applicabilityAudit?.applicability||'undetermined'; const applicabilityNote=key==='ashtottari'&&d.applicabilityAudit?`<p class="small phase4-warning">${ta?'தேர்ந்தெடுத்த முதன்மை விதி: BPHS அத்தியாயம் 46, சுலோகம் 17 — ராகு லக்னத்தில் இருக்கக்கூடாது; லக்னாதிபதியிலிருந்து கேந்திரம் அல்லது திரிகோணத்தில் இருக்க வேண்டும். நிலை':'Selected primary rule: BPHS chapter 46 verse 17 — Rahu must not be in Lagna and must be in a kendra/trikona from the Lagna lord. Status'}: ${escSafe(ta?(ashtApplicability==='applicable'?'பொருந்தும்':ashtApplicability==='not_applicable'?'தேர்ந்தெடுத்த விதிப்படி பொருந்தாது':'தீர்மானிக்கத் தரவு போதவில்லை'):ashtApplicability)}. ${ta?'எல்லா ஜாதகங்களிலும் பொருந்தும், பகல்/இரவு–பக்ஷம் என்ற கருத்துகள் மாற்று மரபுகளாக மட்டும் உள்ளன; அவை தேர்ந்தெடுத்த விதியை மாற்றாது.':'The universal and day/night–paksha views remain alternate lineages; they do not override the selected rule.'} ${ta?'பகல்/இரவு–பக்ஷ மாற்று ஒப்பீடு':'Alternate day/night–paksha evidence'}: ${escSafe(d.applicabilityAudit.views?.[2]?.status||'not_evaluated')} (${escSafe(d.applicabilityAudit.views?.[2]?.birthPeriod||'unknown')}, ${escSafe(d.applicabilityAudit.views?.[2]?.paksha||'unknown')}).</p>`:''; h+=`<div class="adv-section phase4-dasa-module"><h4>${icon} ${title}</h4><p class="small">${desc}</p>${applicabilityNote}${d.seed!=null&&d.seed>=0?`<p class="small"><b>${ta?'தொடக்கம்':'Seed'}:</b> ${label(d.seed)}</p>`:''}<div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>#</th><th>${ta?'ராசி / அதிபதி':'Rasi / Lord'}</th><th>${ta?'ஆண்டுகள்':'Years'}</th><th>${ta?'தொடக்கம்':'Start'}</th><th>${ta?'முடிவு':'End'}</th><th>${ta?'உள் காலம்':'Sub-periods'}</th></tr></thead><tbody>`; seq.forEach((x,i)=>{const nm=x.rasi!=null?label(typeof x.rasi==='string'?(({'Ar':0,'Ta':1,'Ge':2,'Cn':3,'Le':4,'Vi':5,'Li':6,'Sc':7,'Sg':8,'Cp':9,'Aq':10,'Pi':11}[x.rasi] ?? x.rasi)):x.rasi):label(x.lord); h+=`<tr><td>${i+1}</td><td><b>${escSafe(nm)}</b></td><td>${escSafe(Number(x.years||0).toFixed(2))}</td><td>${escSafe(x.start)}</td><td>${escSafe(x.end)}</td><td>${Array.isArray(x.antardasas)?`<button type="button" class="btn gray smv-dasa-expand" data-key="${key}" data-index="${i}">${ta?'Antardasa காட்டு':'Show Antardasas'}</button><div class="smv-dasa-sub hidden"></div>`:'—'}</td></tr>`;}); h+=`</tbody></table></div>${key==='kalachakra'&&d.meta?`<p class="small">${escSafe(JSON.stringify(d.meta))}</p>`:''}</div>`;}

    const narayanaSourceWarning=(data.narayana?.sourceWarnings||[]).map(w=>escSafe(ta
      ?('நாராயண தசா விதி ஒப்புமை: '+label(w.rasi)+'-க்கு PVR விதிகளை நேரடியாகப் பயன்படுத்தினால் '+w.uncappedYears+' ஆண்டுகள் வரும். Sanjay Rath, Narayana Dasa, ப.42-இல் கூறும் அதிகபட்சம் 12 ஆண்டு விதியால் '+w.firstCycleYears+' ஆண்டுகள்; இரண்டாம் சுற்று '+w.secondCycleYears+' ஆண்டுகள். இது இரு நூல்களுக்கிடையிலான வெளிப்படையான ஒப்புமை.')
      :(w.message||w.resolution||'Narayana Dasa source reconciliation: the selected 12-year cap is from Sanjay Rath, not a literal PVR rule.')
    )).join(' · ');
    const pvr=data.pvrResearch;
    if(pvr){
      const longevity=pvr.longevity||{},timing=pvr.sodhyaPindaEventTiming||{};
      const catName=c=>ta?({short:'குறுகிய ஆயுள் வகை',middle:'மத்திய ஆயுள் வகை',long:'நீண்ட ஆயுள் வகை'}[c]||'—'):(c||'—');
      const pairRows=(longevity.pairs||[]).map(x=>`<tr><td>${escSafe(ta?x.label:englishValue(x.label))}</td><td>${escSafe(catName(x.category))}</td></tr>`).join('');
      const special=longevity.specialIndicators;
      const specialPlanetName=name=>(ta?({'Sun':'சூரியன்','Moon':'சந்திரன்','Mars':'செவ்வாய்','Mercury':'புதன்','Jupiter':'குரு','Venus':'சுக்கிரன்','Saturn':'சனி','Rahu':'ராகு','Ketu':'கேது'}[name]||name):englishValue(name));
      const rudraText=(special?.rudra||[]).map(x=>`${specialPlanetName(x.planet)} (${escSafe(label(x.signIndex))})`).join(' · ');
      const trishoolaText=(special?.trishoola||[]).map(x=>`${specialPlanetName(x.rudraPlanet)}: ${x.signIndices.map(i=>label(i)).map(escSafe).join(', ')}`).join(' · ');
      const mahText=special?.maheswara?.planet?`${specialPlanetName(special.maheswara.planet)} (${escSafe(label(special.maheswara.signIndex))})`:'—';
      const matchingRows=(special?.niryaanaShoolaMatches||[]).map(x=>`<tr><td>${escSafe(label(x.rasi))}</td><td>${escSafe(Number(x.ageStartYears).toFixed(2))}–${escSafe(Number(x.ageEndYears).toFixed(2))}</td><td>${escSafe(x.start)}</td><td>${escSafe(x.end)}</td></tr>`).join('');
      const specialResultPanel=special?.available
        ?`<div class="adv-section pvr-special-results"><h4>${ta?'ஜாதக முடிவுகள்':'Chart Results'}</h4><p><b>${ta?'ருத்ரன்':'Rudra'}:</b> ${rudraText||'—'}</p><p><b>${ta?'திரிசூல ராசிகள்':'Trishoola Signs'}:</b> ${trishoolaText||'—'}</p><p><b>${ta?'மகேஸ்வரன்':'Maheshwara'}:</b> ${mahText}</p><h5>${ta?'பொருந்தும் நிர்யாண சூல தசைக் காலங்கள்':'Matching Niryaana Shoola Periods'}</h5><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${ta?'ராசி':'Rasi'}</th><th>${ta?'வயது வரம்பு':'Age range'}</th><th>${ta?'தொடக்கம்':'Start'}</th><th>${ta?'முடிவு':'End'}</th></tr></thead><tbody>${matchingRows||`<tr><td colspan="4">${ta?'தேர்ந்தெடுக்கப்பட்ட ஆயுள் வகை வரம்பில் பொருந்தும் தசைக் காலம் இல்லை.':'No matching Dasa period in the selected longevity category.'}</td></tr>`}</tbody></table></div></div>`
        :`<p class="small">${ta?'தேவையான ஜாதகத் தரவு இல்லாததால் ருத்ரன், திரிசூலம், மகேஸ்வரன் முடிவுகளைக் கணக்கிட முடியவில்லை.':'Required natal chart data is missing; Rudra, Trishoola and Maheshwara results cannot be calculated.'}</p>`;
      const dt=longevity.dasaTiming;
      const ageBand=dt?.ageBandYears;
      const focusRows=(system,block)=>arr(block?.periods).map(x=>{
        const signCodes={Ar:0,Ta:1,Ge:2,Cn:3,Le:4,Vi:5,Li:6,Sc:7,Sg:8,Cp:9,Aq:10,Pi:11};
        const rs=typeof x.rasi==='string'?(signCodes[x.rasi]??x.rasi):x.rasi;
        return `<tr><td>${escSafe(system)}</td><td>${escSafe(label(rs))}</td><td>${escSafe(Number(x.ageStartYears).toFixed(2))}–${escSafe(Number(x.ageEndYears).toFixed(2))}</td><td>${escSafe(Number(x.years).toFixed(2))}</td><td>${escSafe(x.start)}</td><td>${escSafe(x.end)}</td></tr>`;
      }).join('');
      const timingRowsByDasa=dt?focusRows('Niryaana Shoola',dt.niryaanaShoola)+focusRows('Shoola Dasa',dt.shoola):'';
      const dasaTimingPanel=dt?`<h4>${ta?'ஆயுள் வகைக்கு ஏற்ப தசா காலச் சாளரம்':'Dasa timing windows by longevity category'}</h4><p class="small">${ta?'வயது வரம்பு':'Age band'}: ${escSafe(ageBand?.start)}–${escSafe(ageBand?.end)} ${ta?'ஆண்டுகள்':'years'}</p><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${ta?'தசா முறை':'Dasa system'}</th><th>${ta?'ராசி':'Rasi'}</th><th>${ta?'வயது இடைவெளி':'Age interval'}</th><th>${ta?'ஆண்டுகள்':'Years'}</th><th>${ta?'தொடக்கம்':'Start'}</th><th>${ta?'முடிவு':'End'}</th></tr></thead><tbody>${timingRowsByDasa||`<tr><td colspan="6">${ta?'இந்த வயது வரம்பில் தசா காலம் இல்லை.':'No Dasa interval overlaps this age band.'}</td></tr>`}</tbody></table></div><p class="small">${escSafe(ta?'இவை தேர்ந்தெடுக்கப்பட்ட வயது வரம்புடன் ஒப்பிட்ட தசா காலக் கணக்குகள் மட்டுமே; உறுதியான ஆயுள் முடிவைக் குறிக்காது.':(dt.caution||'Dasa timing windows are not a certain lifespan prediction.'))}</p>`:'';
      const elon=longevity.eighthLordMethod;
      const eLord=elon?`<p class="small">${ta?'எட்டாம் அதிபதி முறை':'Eighth Lord Method'}: ${escSafe(ta?(elon.referenceSignTamil||elon.referenceSign):englishValue(elon.referenceSign))} · ${escSafe(ta?elon.eighthLord:englishValue(elon.eighthLord))} · ${escSafe(catName(elon.category))}. ${ta?'ராசி பல மதிப்பீடு SMV heuristic என்பதால் இது சான்றளிக்கப்பட்ட விதி முடிவு அல்ல.':'Sign-strength comparison uses an SMV heuristic and is not book-certified.'}</p>`:'';
      const transitCalendar=timing.transitCalendar;
      const formatTransitWindows=windows=>windows?.length?windows.map(w=>`${escSafe(w.startLocal)} → ${escSafe(w.endLocal)}${w.startClipped?(ta?' (வரம்பின் தொடக்கம்)':' (range start)'):''}${w.endClipped?(ta?' (வரம்பின் முடிவு)':' (range end)'):''}`).join('<br>'):(ta?'இந்த காலவரம்பில் சஞ்சாரம் இல்லை':'No crossing in range');
      const transitCell=(item,bodyName)=>{
        const body=item?.transits?.[bodyName];
        if(!body)return `<span class="small">${ta?'கணக்கிடப்படுகிறது…':'Calculating…'}</span>`;
        const pick=key=>body.nakshatras?.find(n=>n.key===key);
        const primary=pick('primary'),tenth=pick('10th'),nineteenth=pick('19th');
        const nLabel=n=>ta?(n?.nameTamil||n?.name||'—'):englishValue(n?.name||n?.nameTamil||'—');
        return `<div class="small"><b>${escSafe(ta?(bodyName==='Saturn'?'சனி':'குரு'):bodyName)}</b><br>${escSafe(ta?'முதன்மை நட்சத்திரம்':'Target nakshatra')} (${escSafe(nLabel(primary))}):<br>${formatTransitWindows(primary?.windows)}<br>${escSafe(ta?'10-ஆம் நட்சத்திர மாற்று':'10th-star alternative')} (${escSafe(nLabel(tenth))}):<br>${formatTransitWindows(tenth?.windows)}<br>${escSafe(ta?'19-ஆம் நட்சத்திர மாற்று':'19th-star alternative')} (${escSafe(nLabel(nineteenth))}):<br>${formatTransitWindows(nineteenth?.windows)}<br>${escSafe(ta?'இலக்கு ராசி':'Target rasi')} (${escSafe(ta?(body.rasi?.nameTamil||body.rasi?.name):body.rasi?.name)}):<br>${formatTransitWindows(body.rasi?.windows)}</div>`;
      };
      const eventRows=(timing.rows||[]).map(x=>{const trow=transitCalendar?.rows?.find(r=>r.planet===x.planet);return `<tr><td>${escSafe(ta?x.planetTamil:englishValue(x.planet))}</td><td>${escSafe(ta?x.topicTamil:englishValue(x.topic))}</td><td>${escSafe(x.houseFromPlanet)}</td><td>${escSafe(x.rawBavRekhas)}</td><td>${escSafe(x.sodhyaPinda)}</td><td><b>${escSafe(x.product)}</b></td><td>${escSafe(ta?x.targetNakshatraTamil:englishValue(x.targetNakshatra))}</td><td>${escSafe(ta?x.targetRasiTamil:englishValue(x.targetRasi))}</td><td>${transitCell(trow,'Saturn')}</td><td>${transitCell(trow,'Jupiter')}</td></tr>`;}).join('');
      const caution=ta
        ?'இந்தக் காலக் குறிகள் உறுதியான நிகழ்வு தேதி அல்லது ஆயுள் முடிவைக் குறிக்காது.'
        :englishValue(dt?.caution||'These timing indicators are not certain event dates or a lifespan prediction.');
      let panel=`<div class="adv-section v5-module pvr-research-panel"><h3>🕉️ ${ta?'ஜாதக அடிப்படையிலான ஆயுள் கணக்கீடு':'Chart-based Longevity Calculation'}</h3>
      ${narayanaSourceWarning?`<p class="small phase4-warning">${narayanaSourceWarning}</p>`:''}
      <h4>${ta?'மூன்று ஜோடி ஆயுள் வகை':'Method of Three Pairs — Longevity Category'}</h4>
      ${pairRows?`<div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${ta?'ஜோடி விதி':'Pair Rule'}</th><th>${ta?'வகை':'Category'}</th></tr></thead><tbody>${pairRows}</tbody></table></div>`:`<p class="small">${ta?'லக்னம், ஹோரா லக்னம் அல்லது கிரக உள்ளீடுகள் கிடைக்காததால் மூன்று ஜோடி விதியை கணக்கிட முடியவில்லை.':'Three-pair method is unavailable because required Lagna/Hora Lagna inputs are missing.'}</p>`}
      <p class="small"><b>${ta?'தேர்ந்தெடுக்கப்பட்ட ஆயுள் வகை':'Selected category'}:</b> ${escSafe(catName(longevity.combinedCategory))} · <b>${ta?'பரமாயுள் அட்டவணை மதிப்பு':'Paramaayush table value'}:</b> ${escSafe(longevity.paramaayushYears??'—')} ${ta?'ஆண்டுகள்':'years'}</p>${eLord}
      ${dasaTimingPanel}
      ${specialResultPanel}
      <h4>${ta?'அஷ்டகவர்க்க ஆயுர்த்தாயம் — சோத்ய பிண்ட நிகழ்வு காலக் குறிகள்':'Ashtakavarga Ayurdaya — Sodhya Pinda Event-Timing References'}</h4>
      
      ${timing.rows?.length?`<div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>${ta?'கிரகம்':'Planet'}</th><th>${ta?'நிகழ்வு வகை':'Topic'}</th><th>${ta?'பாவம்':'House'}</th><th>${ta?'BAV ரேகை':'BAV Rekhas'}</th><th>${ta?'சோத்ய பிண்டம்':'Sodhya Pinda'}</th><th>${ta?'பெருக்கல்':'Product'}</th><th>${ta?'இலக்கு நட்சத்திரம்':'Target Nakshatra'}</th><th>${ta?'இலக்கு ராசி':'Target Rasi'}</th><th>${ta?'சனி சஞ்சார காலங்கள் (IST)':'Saturn transit windows (IST)'}</th><th>${ta?'குரு சஞ்சார காலங்கள் (IST)':'Jupiter transit windows (IST)'}</th></tr></thead><tbody>${eventRows}</tbody></table></div><p class="small">${transitCalendar?`${ta?'சஞ்சார வரம்பு':'Transit horizon'}: ${escSafe(transitCalendar.horizon.startDate)} – ${escSafe(transitCalendar.horizon.endDate)} (${escSafe(transitCalendar.horizon.timezoneLabel)}; ${ta?'இறுதி நாள் சேர்க்கப்படாது':'end date exclusive'}). ${escSafe(transitCalendar.ephemeris)}.`:timing.transitCalendarStatus==='failed'?`${ta?'சஞ்சாரக் கணக்கீடு தோல்வி':'Transit calendar failed'}: ${escSafe(timing.transitCalendarError)}`:ta?'அடுத்த 15 ஆண்டுகளுக்கான சனி/குரு சஞ்சார நுழைவு நேரங்கள் கணக்கிடப்படுகின்றன…':'Calculating actual Saturn/Jupiter ingress windows for the next 15 years…'}</p>`:`<p class="small">${ta?'தேவையான ஏழு BAV வரிசைகள் கிடைக்கவில்லை; காலக் குறிகள் காட்டப்படவில்லை.':'The required seven BAV rows are not available; timing references are not shown.'}</p>`}
      <p class="small">${escSafe(caution)}</p><p class="small">${ta?'சான்றளிக்கப்பட்ட ஆயுள் முடிவு அல்லது மரணத் தேதி கணக்கிடப்படவில்லை.':'No certified lifespan or death date is calculated.'}</p></div>`;
      h+=panel;
    }
    h+=`<div class="adv-section phase4-warning"><p class="small"><b>${ta?'குறிப்பு':'Important:'}</b> ${ta?'இந்த தசா முறைகள் பாரம்பரிய ஜோதிட timing systems. குறிப்பாக Kalachakra மற்றும் longevity-related systems-ஐ உறுதியான எதிர்கால முடிவாகக் கருத வேண்டாம்.':'These are traditional astrological timing systems. Kalachakra and longevity-related systems should not be treated as certainty.'}</p></div>`;
    const previousResearch=(slot.closest('.horoscope-result')||slot.parentElement)?.querySelector('.pvr-research-panel');
    previousResearch?.remove();
    slot.innerHTML=h;
    if(!ta)window.__smvApplyEnglishToHoroscope?.(slot);
    const researchPanel=slot.querySelector('.pvr-research-panel');
    const reportRoot=slot.closest('.horoscope-result')||slot.parentElement;
    const advancedTarget=reportRoot?.querySelector('.smv-advanced-part.chart-analysis > .smv-advanced-part-content');
    const sodhyaSection=Array.from(advancedTarget?.querySelectorAll('.adv-section')||[]).find(n=>String(n.querySelector('h3')?.textContent||'').toLowerCase().includes('sodhya pinda')||String(n.querySelector('h3')?.textContent||'').includes('சோத்ய பிண்டம்'));
    if(researchPanel&&sodhyaSection) sodhyaSection.insertAdjacentElement('afterend',researchPanel);
    slot.querySelectorAll('.smv-dasa-expand').forEach(btn=>btn.addEventListener('click',()=>{const key=btn.dataset.key,idx=Number(btn.dataset.index),md=data[key]?.sequence?.[idx],box=btn.nextElementSibling;if(!md||!box)return; if(!box.classList.contains('hidden')){box.classList.add('hidden');return;} const subs=Array.isArray(md.antardasas)?md.antardasas:[]; box.innerHTML=subs.map((a,j)=>{const nm=a.rasi!=null?label(typeof a.rasi==='string'?(({'Ar':0,'Ta':1,'Ge':2,'Cn':3,'Le':4,'Vi':5,'Li':6,'Sc':7,'Sg':8,'Cp':9,'Aq':10,'Pi':11}[a.rasi] ?? a.rasi)):a.rasi):label(a.lord);return `<div class="small" style="padding:4px 0;border-bottom:1px solid #eee">${j+1}. <b>${escSafe(nm)}</b> · ${escSafe(a.start)} → ${escSafe(a.end)}</div>`;}).join('')||`<div class="small">${ta?'தரவு இல்லை':'No sub-period data.'}</div>`;if(!ta)window.__smvApplyEnglishToHoroscope?.(box);window.__smvLocalizeTamilResult?.(box,lang);box.classList.remove('hidden');}));
  }
  window.__smvLoadPhase4Dasa=loadPhase4Dasa;
  window.__smvRenderPhase4Dasa=(data,lang,rootId)=>{const root=document.getElementById(rootId);const slot=root?.querySelector('#smvPhase4DasaSlot');if(slot){const result=data||{};completePvrTransitCalendar(result,lang,slot);renderPhase4Dasa(result,lang,slot);}};


  async function loadTransitPanchang({date,time,lat,lon,lang,rootId}){
    const root=document.getElementById(rootId); if(!root)return;
    const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const ta=lang!=='en'; const R=ta?['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்']:['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
    const payload={date,time,lat:Number(lat),lon:Number(lon),language:lang,utcOffsetMinutes:requiredBirthUtcOffsetMinutes()};
    try{
      await window.SMVEngineReady;const td=window.SMVOffline.transit(payload),pd=window.SMVOffline.panchang(payload);if(!td?.planets)throw new Error('Transit calculation failed');
      let h=`<div class="adv-section"><h3 class="cal-centered-heading">🪐 ${ta?'கிரக கோச்சாரம்':'Planetary Transit'}</h3><div class="adv-scroll"><table class="adv-wide"><thead><tr><th>${ta?'கிரகம்':'Planet'}</th><th>${ta?'ராசி':'Rasi'}</th><th>${ta?'பாகை':'Degree'}</th><th>${ta?'நட்சத்திரம்':'Nakshatra'}</th><th>${ta?'பாதம்':'Pada'}</th><th>${ta?'நிலை':'Status'}</th></tr></thead><tbody>`;
      (td.planets||[]).forEach(x=>h+=`<tr><td>${esc(x.name)}</td><td>${S(x.rasi)}</td><td>${esc(x.degree)}</td><td>${esc(x.nakshatra)}</td><td>${esc(x.pada)}</td><td>${x.retrograde?'↶ Retrograde':'Direct'}</td></tr>`); h+=`</tbody></table></div></div>`;
      h+=`<div class="adv-section"><h3>📅 ${ta?'தினசரி பஞ்சாங்கம்':'Daily Panchang'}</h3><div class="adv-scroll"><table class="adv-wide"><tbody><tr><th>${ta?'சூரிய ராசி':'Sun Sign'}</th><td>${S(pd.solarSign)}</td><th>${ta?'சந்திர ராசி':'Moon Sign'}</th><td>${S(pd.moonSign)}</td></tr><tr><th>${ta?'திதி':'Tithi'}</th><td>${esc(pd.tithi?.number)} — ${esc(pd.tithi?.name)}</td><th>${ta?'பக்ஷம்':'Paksha'}</th><td>${esc(pd.tithi?.half)}</td></tr><tr><th>${ta?'நட்சத்திரம்':'Nakshatra'}</th><td>${esc(pd.nakshatra?.number)} — ${esc(pd.nakshatra?.name)} / ${esc(pd.nakshatra?.pada)}</td><th>${ta?'யோகம்':'Yoga'}</th><td>${esc(pd.yoga?.number)} — ${esc(pd.yoga?.name)}</td></tr><tr><th>${ta?'கரணம்':'Karana'}</th><td>${esc(pd.karana?.name)}</td><th>${ta?'சூரிய உதயம்':'Sunrise'}</th><td>${esc(pd.sunrise)}</td></tr><tr><th>${ta?'சூரிய அஸ்தமனம்':'Sunset'}</th><td>${esc(pd.sunset)}</td><th>${ta?'அயனாம்சம்':'Ayanamsa'}</th><td>${esc(formatAyanamsa(pd.ayanamsa))}</td></tr></tbody></table></div></div>`;
      root.insertAdjacentHTML('beforeend',h);
    }catch(e){root.insertAdjacentHTML('beforeend',`<div class="error"><b>${ta?'கோச்சாரம் / பஞ்சாங்கம் உருவாக்க முடியவில்லை.':'Transit / Panchang could not be calculated.'}</b><p class="small">${esc(e?.message||e)}</p></div>`);}
  }
  function renderBookTransitAnalysis(natal, transit, lang, rootId){
    const root=document.getElementById(rootId); if(!root)return;
    const ta=lang==='ta';
    const esc=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const table=(headers,rows)=>`<div class="adv-table-wrap"><table class="adv-wide"><thead><tr>${headers.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows||''}</tbody></table></div>`;
    const planets=Array.isArray(transit?.planets)?transit.planets:[];
    const natalPlanets=Array.isArray(natal?.planets)?natal.planets:[];
    const pmap={சூரியன்:'Sun',சந்திரன்:'Moon',செவ்வாய்:'Mars',புதன்:'Mercury',குரு:'Jupiter',சுக்கிரன்:'Venus',சனி:'Saturn',ராகு:'Rahu',கேது:'Ketu'};
    const nmap={Sun:'Sun',Moon:'Moon',Mars:'Mars',Mercury:'Mercury',Jupiter:'Jupiter',Venus:'Venus',Saturn:'Saturn',Rahu:'Rahu',Ketu:'Ketu'};
    const rmap={மேஷம்:'Aries',ரிஷபம்:'Taurus',மிதுனம்:'Gemini',கடகம்:'Cancer',சிம்மம்:'Leo',கன்னி:'Virgo',துலாம்:'Libra',விருச்சிகம்:'Scorpio',தனுசு:'Sagittarius',மகரம்:'Capricorn',கும்பம்:'Aquarius',மீனம்:'Pisces'};
    const R=ta?['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்']:['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
    const P_EN=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'];
    const pLabel=x=>{const q=typeof x==='object'?(x?.name??x?.planet??''):x; const en=pmap[q]||nmap[q]||q||'—'; return ta?({Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது'}[en]||en):en;};
    const rLabel=x=>{const q=typeof x==='object'?(x?.name??x?.rasi??x?.sign??''):x; return ta?String(q||'—'):(rmap[q]||q||'—');};
    const lonOf=x=>Number(x?.longitude);
    const signOf=lon=>Number.isFinite(lon)?Math.floor((((lon%360)+360)%360)/30):null;
    const houseFrom=(baseLon,targetLon)=>{const a=signOf(baseLon),b=signOf(targetLon);return a==null||b==null?'—':((b-a+12)%12)+1;};
    const natalMoon=natalPlanets.find(x=>(pmap[x.name]||x.name)==='Moon');
    const natalLagnaLon=lonOf(natal?.lagna);
    const moonLon=lonOf(natalMoon);
    const snapshot={
      Sun:[['Bad','Financial loss, many travels, discomfort'],['Bad','Unhappiness, eye troubles, fear'],['Good','Wealth, good health, victory'],['Bad','Marital disharmony, loss of name'],['Bad','Bad health, fear from enemies'],['Good','Success over enemies, good health'],['Bad','Travels, physical pain'],['Bad','Disease, setbacks in marriage'],['Bad','Mental worries, obstacles'],['Good','Success, honors, gains'],['Good','Good health, prosperity, honors'],['Bad','Expenditure, losses']],
      Moon:[['Good','Comfort, good spirits'],['Bad','Obstacles, losses'],['Good','Gains, happiness'],['Bad','Lack of peace of mind, distrust'],['Bad','Failures, disappointments, sadness'],['Good','Happiness, health, wealth'],['Good','Respect, gains'],['Bad','Losses, tension, worries'],['Bad','Mental uneasiness'],['Good','Success, gains, authority'],['Good','Prosperity, comforts, gains'],['Bad','Injuries, expenditure, sadness']],
      Mars:[['Bad','Troubles, bodily afflictions'],['Bad','Accidents, losses, thefts, quarrels'],['Good','Gains, power, wealth'],['Bad','Stomach problems, fevers, bad health'],['Bad','Troubles from enemies, trouble with children'],['Good','Success over enemies, wealth, success, well-being'],['Bad','Quarrels, marital troubles, eye problems'],['Bad','Worries, accidents, bad name, losses'],['Bad','Losses, insults, illness'],['Bad','Change of place, unexpected wealth'],['Good','Authority, gains, good name'],['Bad','Expenses, quarrels with wife, diseases']],
      Mercury:[['Bad','Quarrels, imprisonment, losses, poor advice'],['Good','Success, wealth, gains'],['Bad','Wandering, losses, trouble from authorities'],['Good','Prosperity in family, gains'],['Bad','Quarrels with wife and children, suffering'],['Good','Renown, success, ornaments'],['Bad','Quarrels, mental discomfort, addictions'],['Good','Childbirth, happiness, gains, success'],['Bad','Mental worries, obstacles'],['Good','Money, happiness, domestic harmony, success'],['Good','Childbirth, happiness, wealth'],['Bad','Disease, domestic disharmony, disease, losses']],
      Jupiter:[['Bad','Loss of money and intelligence, wandering'],['Good','Happiness, domestic harmony, success'],['Bad','Obstacles, loss of position, travels'],['Bad','Troubles, defeat, losses'],['Good','Childbirth, intelligence, prosperity, wealth'],['Bad','Mental uneasiness, enemies, worries'],['Good','Health, happiness, erotic pleasures, sense of well-being'],['Bad','Disease, imprisonment, illness, grief'],['Good','Success, wealth, childbirth, religiousness'],['Bad','Loss of position and money, ill-health, wandering'],['Good','Recovery of health and position, happiness'],['Bad','Fall from grace, misconduct, grief']],
      Venus:[['Good','Comforts, pleasures, happiness, good spirits'],['Good','Money, fortune, erotic pleasures, childbirth'],['Good','Respect, wealth, good spirits'],['Good','Prosperity, success of enemies, comforts'],['Good','Fame, power, good name'],['Bad','Loss of fame, bad name, quarrels'],['Bad','Humiliation, disease, troubles'],['Bad','Fears, mental worries, injuries, troubles from women'],['Good','Fortune, luxuries, marital happiness'],['Bad','Virtuous acts, troubles, unpleasant events, disgrace'],['Good','Gains, happiness, prosperity, comforts'],['Bad','New friends, money, pleasures, gains']],
      Saturn:[['Bad','Fear of incarceration, worries, foreign trips'],['Bad','Physical weakness, discomfort, wealth, unhappiness'],['Good','Wealth, health, happiness, all-round success'],['Bad','Stomach problems, wickedness, separation from family'],['Bad','Separation from children, uneasiness, quarrels'],['Good','Freedom from disease and enemies, success'],['Bad','Wandering, quarrels with spouse, trouble from authorities'],['Bad','Suffering, loss of status and balance, imprisonment'],['Bad','Diseases, suffering, loss of status'],['Bad','Loss of money, bad name, changes in career, laziness'],['Good','Wealth, success, gains'],['Bad','Grief, misery, losses, ill-health, frustration']]
    };
    // Janma-Rasi transit configuration requested by the user:
    // Rahu uses Saturn's house-wise result pattern; Ketu uses Mars' result pattern.
    const snapFor=(en,house)=>{
      const mapped=en==='Rahu'?'Saturn':en==='Ketu'?'Mars':en;
      const x=snapshot[mapped]?.[Math.max(0,house-1)];
      return x||['—','—'];
    };
    const moonRows=planets.map(x=>{const en=pmap[x.name]||x.name; const h=houseFrom(moonLon,lonOf(x)); const ss=snapFor(en,h); return `<tr><td>${pLabel(x.name)}</td><td>${rLabel(x.rasi)}</td><td>${esc(h)}</td><td><b>${esc(ss[0])}</b></td><td>${esc(ss[1])}</td></tr>`;}).join('');
    const lagnaRows=planets.map(x=>{const h=houseFrom(natalLagnaLon,lonOf(x)); return `<tr><td>${pLabel(x.name)}</td><td>${rLabel(x.rasi)}</td><td>${esc(h)}</td><td>${esc(lonOf(x).toFixed(4))}°</td></tr>`;}).join('');
    const contacts=[];
    for(const t of planets){const tl=lonOf(t);if(!Number.isFinite(tl))continue;for(const n of natalPlanets){const nl=lonOf(n);if(!Number.isFinite(nl))continue;let d=Math.abs(((tl-nl+540)%360)-180);if(d<=3)contacts.push(`<tr><td>${pLabel(t.name)}</td><td>${pLabel(n.name)}</td><td>${esc(d.toFixed(2))}°</td><td>${esc(t.retrograde?'Retrograde':'Direct')}</td></tr>`);}}
    const divs=[];
    const natalD9=natalPlanets.map(n=>({planet:pLabel(n.name),sign:signOf(lonOf(n))==null?null:Math.floor((((((lonOf(n)%30)+30)%30))/ (30/9))),lon:lonOf(n)}));
    for(const t of planets){const tl=lonOf(t);if(!Number.isFinite(tl))continue;const s=signOf(tl),within=((tl%30)+30)%30;const p9=Math.min(8,Math.floor(within/(30/9)));const start=s%3===0?s:s%3===1?(s+8)%12:(s+4)%12;const d9=(start+p9)%12;const hit=natalPlanets.filter(n=>{const nl=lonOf(n);if(!Number.isFinite(nl))return false;const ns=signOf(nl),nw=((nl%30)+30)%30,np9=Math.min(8,Math.floor(nw/(30/9))),nst=ns%3===0?ns:ns%3===1?(ns+8)%12:(ns+4)%12;return (nst+np9)%12===d9;}).map(n=>pLabel(n.name));divs.push(`<tr><td>${pLabel(t.name)}</td><td>${R[d9]}</td><td>${hit.length?hit.join(', '):'—'}</td></tr>`);}
    const currentSpecial=[];
    const sahams=(natal?.sahams?.items||[]); for(const s of sahams){const sl=Number(s.longitude);if(!Number.isFinite(sl))continue;for(const t of planets){const tl=lonOf(t);if(!Number.isFinite(tl))continue;const d=Math.abs(((tl-sl+540)%360)-180);if(d<=1)currentSpecial.push(`<tr><td>${pLabel(t.name)}</td><td>${esc(s.name)}</td><td>${esc(d.toFixed(2))}°</td><td>${rLabel(s.rasi||R[signOf(sl)])}</td></tr>`);}}
    const body=`<div class="adv-section v5-module book-transit-analysis"><h3>🧭 ${ta?'Transit Analysis':'Transit Analysis'}</h3>
      <h4>${ta?'ஜன்ம ராசியிலிருந்து கோச்சாரம்':'Transits from Janma Rasi'}</h4>${table([ta?'கிரகம்':'Planet',ta?'கோச்சார ராசி':'Transit Rasi',ta?'சந்திரனிலிருந்து பாவம்':'House from Moon',ta?'நிலை':'Snapshot',ta?'பாடநூல் குறிப்பிட்ட பொதுப் பலன்':'Textbook Typical Result'],moonRows||`<tr><td colspan="5">${ta?'தரவு இல்லை':'No transit data.'}</td></tr>`)}
      <h4>${ta?'லக்னத்திலிருந்து கோச்சாரம்':'Transits from Natal Lagna'}</h4>${table([ta?'கிரகம்':'Planet',ta?'கோச்சார ராசி':'Transit Rasi',ta?'லக்னத்திலிருந்து பாவம்':'House from Lagna',ta?'நீளவியல்':'Longitude'],lagnaRows)}
      <h4>${ta?'நடப்பு கிரகம் ↔ பிறப்பு கிரகம் நெருக்கம்':'Transit → Natal Planet Contacts'}</h4>${table([ta?'கோச்சார கிரகம்':'Transit Planet',ta?'பிறப்பு கிரகம்':'Natal Planet',ta?'தூரம்':'Orb',ta?'நிலை':'Motion'],contacts.join('')||`<tr><td colspan="4">${ta?'3°க்குள் குறிப்பிடத்தக்க நெருக்கம் இல்லை.':'No major contact within 3°.'}</td></tr>`)}
      <h4>${ta?'D-9 கோச்சார செயல்படுத்தல்':'Natal Rasi ↔ Transit Navamsa (D-9)'}</h4>${table([ta?'கோச்சார கிரகம்':'Transit Planet',ta?'கோச்சார D-9 ராசி':'Transit D-9 Sign',ta?'அதே D-9 ராசியில் பிறப்பு கிரகங்கள்':'Natal planets activated'],divs.join(''))}
      <h4>${ta?'சஹம் அருகாமை':'Transit Near Natal Sahams'}</h4>${table([ta?'கோச்சார கிரகம்':'Transit Planet',ta?'சஹம்':'Saham',ta?'தூரம்':'Orb',ta?'ராசி':'Rasi'],currentSpecial.join('')||`<tr><td colspan="4">${ta?'1°க்குள் சஹம் நெருக்கம் இல்லை.':'No transit planet is within 1° of a natal Saham.'}</td></tr>`)}
</div>`;
    const target=root.querySelector?.('.smv-advanced-part.transit-analysis')||root; target.insertAdjacentHTML('beforeend',body);
  }

  function renderTopic26SpecialNakshatraDetails(natal, transit, lang, rootId){
    const root=document.getElementById(rootId); if(!root)return; const ta=lang==='ta';
    const esc=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const nakNames=['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishtha','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
    const pmap={சூரியன்:'Sun',சந்திரன்:'Moon',செவ்வாய்:'Mars',புதன்:'Mercury',குரு:'Jupiter',சுக்கிரன்:'Venus',சனி:'Saturn',ராகு:'Rahu',கேது:'Ketu'};
    const pkey=v=>{const q=typeof v==='object'?(v?.name??v?.planet??''):v;return pmap[q]||q||''};
    const natalPlanets=Array.isArray(natal?.planets)?natal.planets:[], transitPlanets=Array.isArray(transit?.planets)?transit.planets:[];
    const nakIndex=x=>{const q=String(x?.nakshatra?.name??x?.nakshatra??'').toLowerCase();let i=nakNames.findIndex(n=>q===n.toLowerCase()||q.includes(n.toLowerCase())); if(i>=0)return i; const lon=Number(x?.longitude); return Number.isFinite(lon)?Math.floor((((lon%360)+360)%360)/(360/27)):-1;};
    const moon=natalPlanets.find(x=>pkey(x.name)==='Moon')||{}, janma=nakIndex(moon), lagnaNak=nakIndex(natal?.lagna||{}), countFrom=(a,b)=>a>=0&&b>=0?((b-a+27)%27)+1:null;
    const taraNames=['Janma Tara','Sampat Tara','Vipat Tara','Kshema Tara','Pratyak Tara','Saadhana Tara','Naidhana/Vadha Tara','Mitra Tara','Parama Mitra Tara'];
    const special=[['Janma Nakshatra',1,'General well-being'],['Jaati Nakshatra',4,'Community / class / nature / profession'],['Naidhana Nakshatra',7,'Death / suffering'],['Desa Nakshatra',12,'Country'],['Abhisheka / Raajya Nakshatra',13,'Power / authority'],['Sanghaatika Nakshatra',16,'Group / social activities'],['Saamudaayika Nakshatra',18,'Crowd / group activities'],['Aadhaana Nakshatra',19,'Family well-being'],['Vainaasika / Vinaasana Nakshatra',22,'Destruction'],['Maanasa Nakshatra',25,'Mental state'],['Karma Nakshatra',10,'Profession / workplace']];
    const taraInfo=i=>{const c=countFrom(janma,i);if(!c)return['—','—'];const k=(c-1)%9;return[taraNames[k],[1,2,4,6,8,9].includes(k+1)?'Favorable':k===0?'Mixed':'Unfavorable']};
    const specialRows=special.map(([n,c,m])=>{const ni=janma>=0?(janma+c-1)%27:-1;return`<tr><td>${esc(n)}</td><td>${c}</td><td><b>${esc(nakNames[ni]||'—')}</b></td><td>${esc(m)}</td></tr>`}).join('');
    const rasiNames=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
    const rasiAliases={மேஷம்:0,ரிஷபம்:1,மிதுனம்:2,கடகம்:3,சிம்மம்:4,கன்னி:5,துலாம்:6,விருச்சிகம்:7,தனுசு:8,மகரம்:9,கும்பம்:10,மீனம்:11,aries:0,taurus:1,gemini:2,cancer:3,leo:4,virgo:5,libra:6,scorpio:7,sagittarius:8,capricorn:9,aquarius:10,pisces:11};
    const rasiIndex=x=>{const lon=Number(x?.longitude);if(Number.isFinite(lon))return Math.floor((((lon%360)+360)%360)/30);const q=String(x?.rasi??'').trim().toLowerCase();if(Object.prototype.hasOwnProperty.call(rasiAliases,q))return rasiAliases[q];return rasiNames.findIndex(r=>q.includes(r.toLowerCase()))};
    const natalMoonRasi=rasiIndex(moon);
    const vedha={Sun:{3:9,6:12,10:4,11:5},Moon:{1:5,3:9,6:12,7:2,10:4,11:8},Mars:{3:12,6:9,11:5},Mercury:{2:5,4:3,6:9,8:1,10:8,11:12},Jupiter:{2:12,5:4,7:3,9:10,11:8},Venus:{1:8,2:7,3:1,4:10,5:9,8:5,9:11,11:6,12:3},Saturn:{3:12,6:9,11:5}};
    const gochRows=transitPlanets.filter(x=>vedha[pkey(x.name)]).map(x=>{const ti=rasiIndex(x),from=natalMoonRasi>=0&&ti>=0?((ti-natalMoonRasi+12)%12)+1:null,vh=from?vedha[pkey(x.name)]?.[from]:null;const blockers=vh?transitPlanets.filter(y=>{const yi=rasiIndex(y);return yi>=0&&natalMoonRasi>=0&&((yi-natalMoonRasi+12)%12)+1===vh&&pkey(y.name)!==pkey(x.name)&&!((pkey(x.name)==='Sun'&&pkey(y.name)==='Saturn')||(pkey(x.name)==='Saturn'&&pkey(y.name)==='Sun')||(pkey(x.name)==='Moon'&&pkey(y.name)==='Mercury')||(pkey(x.name)==='Mercury'&&pkey(y.name)==='Moon'))}).map(y=>pkey(y.name)):[];return`<tr><td>${esc(pkey(x.name))}</td><td>${esc(x.rasi||'—')}</td><td>${from??'—'}</td><td>${vh??'—'}</td><td>${esc(blockers.join(', ')||'—')}</td></tr>`}).join('');
    const aspectOffsets={Sun:[14,15],Moon:[14,15],Mars:[1,3,7,8,15],Mercury:[1,15],Venus:[1,15],Jupiter:[10,15,19],Saturn:[3,5,15,19]};
    const aspRows=transitPlanets.filter(x=>aspectOffsets[pkey(x.name)]).flatMap(x=>aspectOffsets[pkey(x.name)].map(o=>{const ni=nakIndex(x),target=ni>=0?(ni+o-1)%27:-1;return`<tr><td>${esc(pkey(x.name))}</td><td>${esc(nakNames[ni]||'—')}</td><td>${o}</td><td>${esc(nakNames[target]||'—')}</td><td>${['Moon','Mercury','Jupiter','Venus'].includes(pkey(x.name))?'Benefic':'Malefic'}</td></tr>`})).join('');
    const latta={Sun:[12,1],Mars:[3,1],Jupiter:[6,1],Saturn:[8,1],Moon:[22,-1],Mercury:[7,-1],Venus:[5,-1],Rahu:[9,-1]};
    const latRows=transitPlanets.filter(x=>latta[pkey(x.name)]).map(x=>{const ni=nakIndex(x),[n,dir]=latta[pkey(x.name)],target=ni>=0?(ni+dir*(n-1)+270)%27:-1;return`<tr${target===janma||target===lagnaNak?' class="highlight-row"':''}><td>${esc(pkey(x.name))}</td><td>${esc(nakNames[ni]||'—')}</td><td>${n}</td><td>${dir>0?'Forward':'Backward'}</td><td>${esc(nakNames[target]||'—')}</td><td>${target===janma||target===lagnaNak?'Hits Janma/Lagna Nakshatra':'—'}</td></tr>`}).join('');
    const body=[['Sun',[['1','Mouth / Face','Destruction'],['2–5','Head','Influx of wealth'],['6–9','Chest','Victory'],['10–13','Right hand','Wealth'],['14–19','Two feet','Poverty'],['20–23','Left hand','Physical ailments'],['24–25','Eyes','Gains'],['26–27','Private parts','Death']]],['Moon',[['1–2','Face','Great fear'],['3–6','Head','Well-being'],['7–8','Back','Victory over enemies'],['9–10','Eyes','Money'],['11–15','Heart','Comforts and peace'],['16–18','Left hand','Quarrels'],['19–24','Two feet','Going abroad'],['25–27','Right hand','Financial gains']]],['Mars',[['1–2','Mouth / Face','Death'],['3–8','Two feet','Separation'],['9–11','Chest','Victory'],['12–15','Left hand','Poverty'],['16–17','Head','Gains'],['18–21','Face','Great fear'],['22–25','Right hand','Well-being'],['26–27','Eyes','Going abroad']]],['Mercury / Jupiter / Venus',[['1–3','Head','Grief'],['4–6','Face','Gains'],['7–12','Two hands','Misfortune'],['13–17','Stomach','Amassing of wealth'],['18–19','Private parts','Destruction'],['20–27','Two feet','Honor and fame']]],['Saturn / Rahu / Ketu',[['1','Face','Grief'],['2–5','Right hand','Comforts'],['6–8','Right leg','Travels'],['9–11','Left leg','Destruction'],['12–15','Left hand','Gains'],['16–20','Stomach','Pleasures'],['21–23','Head','Comforts'],['24–25','Eyes','Comforts'],['26–27','Back','Death']]]];
    const bodyHtml=body.map(([pn,rs])=>`<h5>${esc(pn)}</h5><div class="adv-table-wrap"><table class="adv-wide"><thead><tr><th>Janma-star count</th><th>Body part</th><th>Standard result</th></tr></thead><tbody>${rs.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table></div>`).join('');
    const murthiRows=transitPlanets.map(x=>{const ti=rasiIndex(x),h=natalMoonRasi>=0&&ti>=0?((ti-natalMoonRasi+12)%12)+1:null;const m=h&&[1,6,11].includes(h)?['Swarna','Highly favorable']:h&&[2,5,9].includes(h)?['Rajata','Favorable']:h&&[3,7,10].includes(h)?['Taamra','Unfavorable']:h&&[4,8,12].includes(h)?['Loha','Highly unfavorable']:['—','—'];return`<tr><td>${esc(pkey(x.name))}</td><td>${esc(x.rasi||'—')}</td><td>${h??'—'}</td><td>${m[0]}</td><td>${m[1]}</td></tr>`}).join('');
    const transitRows=transitPlanets.map(x=>{const ni=nakIndex(x),c=countFrom(janma,ni),[tara,result]=taraInfo(ni),hit=special.filter(s=>c===s[1]).map(s=>s[0]).join(', ');return`<tr${hit?' class="highlight-row"':''}><td>${esc(pkey(x.name))}</td><td>${esc(nakNames[ni]||'—')}</td><td>${c??'—'}</td><td>${esc(tara)}</td><td>${esc(result)}</td><td>${esc(hit||'—')}</td></tr>`}).join('');
    const simple=(heads,body)=>`<div class="adv-table-wrap"><table class="adv-wide"><thead><tr>${heads.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
    const html=`<div class="adv-section v5-module topic26-special"><h3>🌟 ${ta?'சிறப்பு நட்சத்திர கோச்சார விவரங்கள்':'Special Nakshatra Transit Details'}</h3><h4>Murthis</h4>${simple(['Planet','Rasi','House from Natal Moon','Murthi','Result'],murthiRows)}<h4>Rasi Gochara Vedha</h4>${simple(['Planet','Transit Rasi','House','Vedha House','Obstructors'],gochRows||'<tr><td colspan="5">No supported vedha detected.</td></tr>')}<h4>Taras & Special Nakshatras</h4>${simple(['Transit Planet','Transit Nakshatra','Count from Janma','Tara','Result','Special Nakshatra'],transitRows)}<h5>Special Nakshatra Definitions</h5>${simple(['Name','Count','Nakshatra Name','Area'],specialRows)}<h4>Nakshatra-based Aspects</h4>${simple(['Planet','From Nakshatra','Offset','Aspected Nakshatra','Nature'],aspRows)}<h4>Constellations & Body Parts</h4>${bodyHtml}<h4>Latta</h4>${simple(['Planet','Transit Nakshatra','Count','Direction','Latta Nakshatra','Janma/Lagna Hit'],latRows)}<p class="small"><b>Janma Nakshatra:</b> ${esc(nakNames[janma]||'—')} · <b>Lagna Nakshatra:</b> ${esc(nakNames[lagnaNak]||'—')}</p></div>`;
    const transitTarget =
      root.querySelector?.('.smv-advanced-part.transit-analysis') ||
      root.querySelector?.('.smv-advanced-shell .transit-analysis') ||
      root;
    transitTarget.insertAdjacentHTML('beforeend',html);
  }

    async function loadAdvancedAstrology({date,time,lat,lon,lang,rootId,name='',chart=null,generationId=null,cachedFull=null,cachedBasic=null,birthPlace='',currentWork='',maritalStatus='',currentResidence=''}){
    const root=document.getElementById(rootId); if(!root)return;
    const escSafe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const isCurrent=()=>generationId==null || Number(generationId)===Number(window.__smvHoroscopeGenerationId||generationId);

    // FAST/SAFE FIX: cancel any older advanced horoscope request before starting
    // a new one.  This prevents hidden Tamil/English copies from continuing to
    // consume the Render server after a newer horoscope has taken over.
    try{ window.__smvAdvancedAbortController?.abort(); }catch(_e){}
    const advancedAbortController=new AbortController();
    window.__smvAdvancedAbortController=advancedAbortController;
    if(root){ root.innerHTML=''; root.classList.add('hidden'); }

    let reportContext={};try{reportContext=window.__smvGetReportContext?.('advanced_analysis')||{}}catch(_e){}
    const useEnglish=rootId==='englishAdvancedAstrology',dom=id=>document.getElementById((useEnglish?'english':'tamil')+id);
    const contextWork=String(currentWork||reportContext.currentWork||dom('CurrentWork')?.value||'').trim(),contextMarital=String(maritalStatus||reportContext.maritalStatus||dom('MaritalStatus')?.value||'').trim(),contextResidence=String(currentResidence||reportContext.currentResidence||dom('CurrentResidence')?.value||'').trim(),contextBirthPlace=String(birthPlace||reportContext.birthPlace||dom('BirthPlace')?.value||'').trim();
    const placeField=dom('BirthPlace');
    const birthMetadata={gender:String(reportContext.gender||document.querySelector('input[name="tamilBirthGender"]:checked')?.value||''),name:String(reportContext.name||name||'').trim(),village:String(reportContext.village||dom('BirthVillage')?.value||'').trim(),motherName:String(reportContext.motherName||dom('MotherName')?.value||'').trim(),fatherName:String(reportContext.fatherName||dom('FatherName')?.value||'').trim(),placeName:String(reportContext.placeName||placeField?.dataset?.name||''),district:String(reportContext.district||placeField?.dataset?.admin2||''),state:String(reportContext.state||placeField?.dataset?.admin1||''),country:String(reportContext.country||placeField?.dataset?.country||''),timezone:String(reportContext.timezone||placeField?.dataset?.timezone||dom('BirthTimezone')?.value||''),birthPlace:contextBirthPlace};
    const payload={date,time,lat:Number(lat),lon:Number(lon),height:0,utcOffsetMinutes:requiredBirthUtcOffsetMinutes(),houseSystem:'S',language:lang,name:String(name||''),birthPlace:contextBirthPlace,currentWork:contextWork,maritalStatus:contextMarital,currentResidence:contextResidence,timezone:birthMetadata.timezone};
    // Keep the Advanced host hidden until the first advanced response is ready.
    // This prevents an old/partial module from flashing below the fresh horoscope.
    root.classList.add('hidden');
    const post=async(_path,body=payload)=>{await window.SMVEngineReady;return window.SMVOffline.full(body);};

    // Birth Panchang is calculated for the native's birth date/time.
    // Daily Panchang + Planetary Transit are calculated for TODAY/NOW.
    const now=new Date();
    const pad=n=>String(n).padStart(2,'0');
    const dailyDate=cachedBasic?.referenceDate||`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
    const dailyTime=cachedBasic?.referenceTime||`${pad(now.getHours())}:${pad(now.getMinutes())}`;
    payload.referenceDate=dailyDate;
    const dailyPayload={...payload,date:dailyDate,time:dailyTime};
    const resultHost=root.closest('.horoscope-result')||root.parentElement;
    const birthSlot=resultHost?.querySelector?.('#birthTimePanchangSlot');
    if(birthSlot) birthSlot.innerHTML=await renderBirthTimePanchang({requested:{date,time}},lang,date,time,'',birthMetadata.name);
    let transitSlot=resultHost?.querySelector?.('.daily-transit-panchang-slot');
    if(!transitSlot && birthSlot){
      transitSlot=document.createElement('div');
      transitSlot.className='daily-transit-panchang-slot';
      birthSlot.insertAdjacentElement('afterend',transitSlot);
    }
    if(transitSlot) transitSlot.id=rootId==='englishAdvancedAstrology'?'englishDailyTransitPanchangSlot':'tamilDailyTransitPanchangSlot';

    // FINAL LOADING FIX: start ALL calculations at the same time.
    // The existing page loading/progress UI remains untouched.  Nothing is
    // released individually; Birth Panchang, Daily Panchang, Transit and all
    // Advanced features are rendered together only after every calculation
    // has completed.  This makes the results appear as one single batch.
    // Render the entire horoscope as one server-side batch. The browser does
    // not reveal any section until core chart + advanced astrology + birth
    // panchang + daily panchang + transit + special dasha are all complete.
    const response=cachedFull?Promise.resolve({...cachedFull,advanced:(await import('./offline/astro_advanced.browser.mjs?v=20261121-p2-yoga-localization-v2')).advanced(cachedFull.chart,lang)}):post('full',{...payload,dailyDate,dailyTime,tajakaYear:new Date().getFullYear(),__smvPrecomputedChart:(chart&&Array.isArray(chart.planets)&&chart.lagna)?chart:undefined,__smvPrecomputedBasic:cachedBasic||undefined});
    return response.then(async (full)=>{
      if(full?.ok!==true || full?.meta?.complete!==true) throw new Error(full?.error||'Full horoscope calculation was not completed.');
      window.__smvLastFullReport=full;
      let advancedData=full?.advanced||{};
  /* SMV KOTA NAME SOUND / NAME NAKSHATRA */
try{
  advancedData=window.__smvApplyKotaNameCalculation(
    advancedData,
    name,
    lang
  );
}catch(_e){}
      // Backward-compatible fallback: older Render deployments may not yet expose
      // §15.4.2–15.4.4 are included in the bundled full offline calculation.
      // chart once and merge only the new Avastha block; all existing features stay intact.
      // Strict offline: advancedData is produced by the bundled engine in the same full calculation.
      const required=['ashtakavarga','vargas','avastha','avakhada','kota','sudarshana','sarvatobhadra','planetRelations','remedies','phase2','tajaka'];
      const missing=required.filter(k=>!Object.prototype.hasOwnProperty.call(advancedData,k));
      if(missing.length) throw new Error('Full horoscope is incomplete. Missing features: '+missing.join(', '));

      // KOTA NAME-SOUND COMPATIBILITY FIX:
      // Accept both Tamil-script and English/Roman names. The backend remains
      // the source of truth; this only fills missing name-sound fields so the
      // Kota/Sarvatobhadra presentation never depends on the input script.
      const kotaPadaSounds=[
        {en:"Ashwini",p:["Chu", "Che", "Cho", "La"],ta:["\u0b9a\u0bc2", "\u0b9a\u0bc7", "\u0b9a\u0bcb", "\u0bb2\u0bbe"]},{en:"Bharani",p:["Li", "Lu", "Le", "Lo"],ta:["\u0bb2\u0bbf", "\u0bb2\u0bc1", "\u0bb2\u0bc7", "\u0bb2\u0bcb"]},{en:"Krittika",p:["A", "E", "U", "Ae"],ta:["\u0b85", "\u0b88", "\u0b89", "\u0b8f"]},{en:"Rohini",p:["O", "Va", "Vi", "Vu"],ta:["\u0b93", "\u0bb5\u0bbe", "\u0bb5\u0bbf", "\u0bb5\u0bc1"]},{en:"Mrigashira",p:["Ve", "Vo", "Ka", "Ki"],ta:["\u0bb5\u0bc7", "\u0bb5\u0bcb", "\u0b95\u0bbe", "\u0b95\u0bbf"]},{en:"Ardra",p:["Ku", "Gha", "Na", "Cha"],ta:["\u0b95\u0bc1", "\u0b95", "\u0ba8", "\u0b9a"]},{en:"Punarvasu",p:["Ke", "Ko", "Ha", "Hi"],ta:["\u0b95\u0bc7", "\u0b95\u0bcb", "\u0bb9", "\u0bb9\u0bbf"]},{en:"Pushya",p:["Hu", "He", "Ho", "Da"],ta:["\u0bb9\u0bc1", "\u0bb9\u0bc7", "\u0bb9\u0bcb", "\u0b9f"]},{en:"Ashlesha",p:["Di", "Du", "De", "Do"],ta:["\u0b9f\u0bbf", "\u0b9f\u0bc1", "\u0b9f\u0bc7", "\u0b9f\u0bcb"]},{en:"Magha",p:["Ma", "Mi", "Mu", "Me"],ta:["\u0bae", "\u0bae\u0bbf", "\u0bae\u0bc1", "\u0bae\u0bc7"]},{en:"Purva Phalguni",p:["Mo", "Ta", "Ti", "Tu"],ta:["\u0bae\u0bcb", "\u0b9f", "\u0b9f\u0bbf", "\u0b9f\u0bc1"]},{en:"Uttara Phalguni",p:["Te", "To", "Pa", "Pi"],ta:["\u0ba4\u0bc7", "\u0ba4\u0bcb", "\u0baa", "\u0baa\u0bbf"]},{en:"Hasta",p:["Pu", "Sha", "Na", "Tha"],ta:["\u0baa\u0bc1", "\u0bb7", "\u0ba3", "\u0ba4"]},{en:"Chitra",p:["Pe", "Po", "Ra", "Ri"],ta:["\u0baa\u0bc7", "\u0baa\u0bcb", "\u0bb0\u0bbe", "\u0bb0\u0bbf"]},{en:"Swati",p:["Ru", "Re", "Ro", "Ta"],ta:["\u0bb0\u0bc1", "\u0bb0\u0bc7", "\u0bb0\u0bcb", "\u0ba4"]},{en:"Vishakha",p:["Ti", "Tu", "Te", "To"],ta:["\u0ba4\u0bbf", "\u0ba4\u0bc1", "\u0ba4\u0bc7", "\u0ba4\u0bcb"]},{en:"Anuradha",p:["Na", "Ni", "Nu", "Ne"],ta:["\u0ba8", "\u0ba8\u0bbf", "\u0ba9\u0bc1", "\u0ba8\u0bc7"]},{en:"Jyeshtha",p:["No", "Ya", "Yi", "Yu"],ta:["\u0ba8\u0bcb", "\u0baf", "\u0baf\u0bbf", "\u0baf\u0bc1"]},{en:"Mula",p:["Ye", "Yo", "Bha", "Bhi"],ta:["\u0baf\u0bc7", "\u0baf\u0bcb", "\u0baa", "\u0baa\u0bbf"]},{en:"Purva Ashadha",p:["Bhu", "Dha", "Pha", "Da"],ta:["\u0baa\u0bc2", "\u0ba4", "\u0baa", "\u0b9f"]},{en:"Uttara Ashadha",p:["Bhe", "Bho", "Ja", "Ji"],ta:["\u0baa\u0bc7", "\u0baa\u0bcb", "\u0b9c", "\u0b9c\u0bbf"]},{en:"Shravana",p:["Ju", "Je", "Jo", "Gha"],ta:["\u0b9c\u0bc1", "\u0b9c\u0bc7", "\u0b9c\u0bcb", "\u0b95"]},{en:"Dhanishtha",p:["Ga", "Gi", "Gu", "Ge"],ta:["\u0b95", "\u0b95\u0bbf", "\u0b95\u0bc1", "\u0b95\u0bc7"]},{en:"Shatabhisha",p:["Go", "Sa", "Si", "Su"],ta:["\u0b95\u0bcb", "\u0b9a", "\u0b9a\u0bbf", "\u0b9a\u0bc1"]},{en:"Purva Bhadrapada",p:["Se", "So", "Da", "Di"],ta:["\u0b9a\u0bc7", "\u0b9a\u0bcb", "\u0ba4", "\u0ba4\u0bbf"]},{en:"Uttara Bhadrapada",p:["Du", "Tha", "Jha", "Na"],ta:["\u0ba4\u0bc1", "\u0ba4", "\u0b9c", "\u0ba8"]},{en:"Revati",p:["De", "Do", "Cha", "Chi"],ta:["\u0ba4\u0bc7", "\u0ba4\u0bcb", "\u0b9a", "\u0b9a\u0bbf"]}
      ];
      const kotaFindNameSound=(value)=>{
        const q=String(value??'').trim();
        if(!q)return null;
        const tamil=/[\u0B80-\u0BFF]/.test(q);
        const list=kotaPadaSounds.flatMap((x,ni)=>x.p.map((s,pi)=>({nak:x.en,pada:pi+1,en:s,ta:x.ta[pi],ni})));
        list.sort((a,b)=>(tamil?b.ta.length-a.ta.length:b.en.length-a.en.length));
        const low=q.toLowerCase();
        return list.find(x=>tamil?q.startsWith(x.ta):low.startsWith(x.en.toLowerCase()))||null;
      };
      const kotaSoundForBirth=(nak,pada)=>{
        const q=String(nak??'').trim().toLowerCase();
        const i=kotaPadaSounds.findIndex(x=>x.en.toLowerCase()===q || q.includes(x.en.toLowerCase()));
        const p=Math.max(1,Math.min(4,Number(pada)||1));
        if(i<0)return null;
        return {en:kotaPadaSounds[i].p[p-1],ta:kotaPadaSounds[i].ta[p-1],nak:kotaPadaSounds[i].en,pada:p};
      };
      const kotaInputName=String(name||'').trim();
      const kotaNameMatch=kotaFindNameSound(kotaInputName);
      const birthMoon=(full?.chart||chart)?.planets?.find(p=>['சந்திரன்','Moon'].includes(p.name));
      const birthMoonLongitude=((Number(birthMoon?.longitude)%360)+360)%360,birthNakIndex=Math.floor(birthMoonLongitude/(360/27)),birthPada=Math.floor((birthMoonLongitude%(360/27))/(360/108))+1;
      const birthSounds=kotaPadaSounds[birthNakIndex];
      const kotaBirthMatch=birthSounds?{en:birthSounds.p[birthPada-1],ta:birthSounds.ta[birthPada-1],nak:birthSounds.en,pada:birthPada}:null;
      if(advancedData?.kota){
        advancedData.kota.nativeName=kotaInputName||advancedData.kota.nativeName||'';
        if(kotaNameMatch){
          if(!advancedData.kota.nameInitial) advancedData.kota.nameInitial=kotaNameMatch.en;
          if(!advancedData.kota.nameNakshatra) advancedData.kota.nameNakshatra=kotaNameMatch.en;
          if(!advancedData.kota.nameNakshatraPada) advancedData.kota.nameNakshatraPada=kotaNameMatch.pada;
          if(!advancedData.kota.nameSyllable) advancedData.kota.nameSyllable=lang==='ta'?kotaNameMatch.ta:kotaNameMatch.en;
        }
        if(kotaBirthMatch)
          advancedData.kota.janmaNakshatraSound=lang==='ta'?kotaBirthMatch.ta:kotaBirthMatch.en;
      }
      const bp=full?.birthPanchang||{};
      const pr=full?.dailyPanchang||{};
      const tr=full?.transit||{};
      const fullChart=full?.chart||chart;
      if(full?.phase4) window.__smvPhase4DataByRoot=window.__smvPhase4DataByRoot||{}, window.__smvPhase4DataByRoot[rootId]=full.phase4;
      if(!isCurrent()) return;

      // Prepare every section first; do not reveal any individual result.
      const {buildSubhaJanana}=await import('./subha-janana.mjs');
      const subhaJanana=await buildSubhaJanana(bp||{requested:{date,time}},fullChart,{...birthMetadata,date,time,lat:Number(lat),lon:Number(lon)},lang);
      if(birthSlot) birthSlot.innerHTML=await renderBirthTimePanchang(bp||{requested:{date,time}},lang,date,time,subhaJanana,birthMetadata.name);
      if(bp) mountBhavaSpecialFeatures({...((chart&&typeof chart==='object')?chart:{}), ...((bp&&typeof bp==='object')?bp:{})},bp,rootId);

      window.__smvAdvancedDataByRoot=window.__smvAdvancedDataByRoot||{};
      window.__smvAdvancedDataByRoot[rootId]=advancedData;
      try{
       renderAdvancedAstrology(
  window.__smvApplyKotaNameCalculation(
    {
      ...((chart&&typeof chart==='object')?chart:{}),
      ...((advancedData&&typeof advancedData==='object')?advancedData:{})
    },
    name,
    lang
  ),
  lang,
  rootId
);
        if(full?.phase4?.pvrResearch && typeof window.__smvRenderPhase4Dasa==='function') window.__smvRenderPhase4Dasa(full.phase4,lang,rootId);
        else await window.__smvLoadPhase4Dasa(fullChart||payload,lang,rootId);

        if(transitSlot){
          transitSlot.innerHTML='';
          renderTransitPanchang(tr||{},pr||{},lang,transitSlot.id);
          const _natalForTransit={...(chart||{}),sahams:advancedData?.v5?.sahams||chart?.sahams||{}};
          renderTopic26SpecialNakshatraDetails(_natalForTransit,tr||{},lang,rootId);
          renderBookTransitAnalysis(_natalForTransit,tr||{},lang,rootId);
        }

        root.__smvRouteAdvancedSections?.();
        root.querySelectorAll('.smv-advanced-part').forEach(part=>{const content=part.querySelector('.smv-advanced-part-content');if(content)[...part.children].filter(n=>n!==content&&!n.classList.contains('smv-advanced-part-title')).forEach(n=>content.appendChild(n));});
        try{await mountTrueBphsIshtaKashta(fullChart,lang,rootId);}
        catch(ishtaError){console.warn('BPHS Ishta/Kashta result unavailable:',ishtaError);}
        // INSIDE Advanced Analysis > I. Chart Analysis, as its final child.
        // Never attach it to Predictions X or the retired integrated-predictions
        // container. The markup is part of the normal Saved / Print snapshot.
        // It intentionally contains NO combined lifespan or death date.
        try{
          const sectionI=root.querySelector('.smv-advanced-part.chart-analysis > .smv-advanced-part-content');
          if(!sectionI)throw new Error('Advanced Analysis Part I content not found');
          const {cgRajanAyurdayaReportHtml}=await import('./offline/cg-rajan-ayurdaya-pinda.browser.mjs?v=20261019-shadbala-ayurdaya-single-method-v1');
          const {bvRamanAyurdayaReportHtml}=await import('./offline/bv-raman-ayurdaya-report.browser.mjs?v=20261019-ayurdaya-rules-duration-v2');
          const cgHtml=cgRajanAyurdayaReportHtml({planets:fullChart.planets,lagna:fullChart.lagna,language:lang});
          const bvHtml=bvRamanAyurdayaReportHtml({
            chart:fullChart,
            bavRows:advancedData?.ashtakavarga?.bhinna,
            language:lang
          });
          // Keep the existing C.G. Rajan section unchanged; render the two
          // B.V. Raman result tables as a separate adjacent block underneath.
          const html=cgHtml+bvHtml;
          sectionI.querySelectorAll('[data-smv-cg-rajan-ayurdaya]').forEach(node=>node.remove());
          sectionI.querySelectorAll('[data-smv-bv-raman-ayurdaya-section]').forEach(node=>node.remove());
          sectionI.insertAdjacentHTML('beforeend',html);
          // Any async routed sub-module may update I; preserve the original
          // C.G. Rajan section first, followed by the separate B.V. Raman block.
          root.__smvRouteAdvancedSections?.();
          const ayur=sectionI.querySelector('[data-smv-cg-rajan-ayurdaya]');
          if(ayur)sectionI.appendChild(ayur);
          const bvAyur=sectionI.querySelector('[data-smv-bv-raman-ayurdaya-section]');
          if(bvAyur)sectionI.appendChild(bvAyur);
        }catch(ayurError){
          console.warn('CG Rajan Part I Ayurdaya appendix unavailable:',ayurError);
        }
        // V266: Put the already-calculated D1 life reading under
        // X. Predictions > I. Complete Life Predictions (12 topics).
        // The prior deleted 'Integrated Predictions' code remains removed.
        // No extra API/Firestore request or calculation is introduced.
        if (!window.SMVLifePredictionD1 || typeof window.SMVLifePredictionD1.html!=='function')
          throw new Error('D1 life reading engine is missing. Check d1-life-reading.js deployment.');
        const lifeSlot=root.querySelector('.smv-advanced-part.life-predictions .smv-advanced-part-content');
        if(!lifeSlot) throw new Error('Predictions section X is missing. Check the Advanced report deployment.');
        // V302: The twelve houses are the ONLY prediction headings.
        // Merge stable D1, bodily associations and real 15-year Swiss/Dasha
        // observations IN each house; do not append legacy separate II/III/80y.
        const v302=window.SMVD1IntegratedV303;
        if(!v302?.build||!v302?.html)throw new Error('Missing d1-integrated-reading.js and strength dependency');
        delete lifeSlot.dataset.smvPredictionV2;
        delete root.dataset.smvPredictionV2;
        delete root.__smvPredictionV2Result;
        const context={currentWork:contextWork,maritalStatus:contextMarital,currentResidence:contextResidence,birthPlace:contextBirthPlace};
        const natalOnly=v302.build(fullChart,lang,context,null);
        lifeSlot.innerHTML=v302.html(natalOnly);
        const c=full?.chart||full;
        const fifteenKey=JSON.stringify([dailyDate,c?.birthDate||c?.birth?.date||payload?.date,payload?.time||'',payload?.lat??payload?.latitude,payload?.lon??payload?.longitude,(c?.planets||[]).map(p=>Number(p.longitude).toFixed(5))]);
        const fifteenCache=window.__smvIntegrated15Cache||(window.__smvIntegrated15Cache=new Map());
        root.dataset.smvLongPending='1';
        const forecastPending=document.createElement('p');
        forecastPending.className='small smv-v303-pending';
        forecastPending.dataset.smvLongPendingMessage='1';
        forecastPending.textContent=lang==='ta'
          ?'அடுத்த 15 ஆண்டுகளின் தசை–கோச்சார விவரங்கள் கணக்கிடப்படுகின்றன…'
          :'Calculating the next 15 years of Dasha and transit details…';
        const forecastIntro=lifeSlot.querySelector('.smv-v303-intro');
        if(forecastIntro)forecastIntro.after(forecastPending);else lifeSlot.prepend(forecastPending);
        const requestKey=fifteenKey+'|'+lang;root.__smvV302RequestKey=requestKey;
        const stillCurrent=()=>root.__smvV302RequestKey===requestKey&&lifeSlot.isConnected;
        const job=import('./d1-15-year-reading.mjs').then(async mod=>{
          let entry=fifteenCache.get(fifteenKey);
          if(!entry){
            entry=mod.build15Year(full,{...payload,referenceDate:dailyDate},{lang:'ta'});
            fifteenCache.set(fifteenKey,entry);
          }
          let base;try{base=await entry;}catch(error){if(fifteenCache.get(fifteenKey)===entry)fifteenCache.delete(fifteenKey);throw error;}
          if(!stillCurrent())return;
          const report=base.language===lang?base:mod.translate15Year(full,base,lang);
          // No recalculation on Tamil/English toggle: cached Swiss dates and
          // same original natal chart are reused; only narrative translation runs.
          const legacyNext=v302.build(fullChart,lang,context,report);
          // Show only two report entry headings. Each opens a full-screen,
          // single-column reader; report calculations and original text remain intact.
          const makeReportChooser=(items)=>{
            const chooser=document.createElement('div');
            chooser.className='smv-prediction-report-chooser';
            const choices=document.createElement('div');
            choices.className='smv-report-choice-list';
            const reader=document.createElement('div');
            reader.className='smv-reading-window';
            reader.id='smv-reading-window-'+String(rootId).replace(/[^a-z0-9_-]/gi,'');
            reader.hidden=true;
            reader.setAttribute('role','dialog');
            reader.setAttribute('aria-modal','true');
            reader.setAttribute('aria-label',lang==='ta'?'பலன் வாசிப்பு':'Prediction reading');
            reader.tabIndex=-1;
            const surface=document.createElement('div');
            surface.className='smv-reading-window__surface';
            const toolbar=document.createElement('header');
            toolbar.className='smv-reading-window__toolbar';
            // Cream reading header with a deep pink title for reliable contrast.
            toolbar.style.setProperty('background','#fff9ed','important');
            toolbar.style.setProperty('background-color','#fff9ed','important');
            toolbar.style.setProperty('background-image','none','important');
            toolbar.style.setProperty('border-bottom','1px solid #d8c5a5','important');
            const readerTitle=document.createElement('h2');
            readerTitle.className='smv-reading-window__title';
            readerTitle.style.setProperty('color','#8f1749','important');
            readerTitle.style.setProperty('background','transparent','important');
            const closeButton=document.createElement('button');
            closeButton.type='button';
            closeButton.className='smv-reading-window__close';
            closeButton.textContent='×';
            closeButton.setAttribute('aria-label',lang==='ta'?'மூடு':'Close');
            toolbar.append(readerTitle,closeButton);
            const readerBody=document.createElement('div');
            readerBody.className='smv-reading-window__body';
            const panels=items.map(item=>{
              const panel=document.createElement('section');
              panel.className='smv-reading-window-panel smv-reading-window-panel--'+item.kind;
              panel.hidden=true;
              const printTitle=document.createElement('h2');
              printTitle.className='smv-reading-window__print-title';
              printTitle.textContent=item.title;
              const documentBody=document.createElement('div');
              documentBody.className='smv-reading-window__document';
              documentBody.innerHTML=item.html;
              panel.append(printTitle,documentBody);
              readerBody.append(panel);
              return {item,panel};
            });
            surface.append(toolbar,readerBody);
            reader.append(surface);
            let activeOpener=null;
            let priorBodyOverflow='';
            const closeReader=()=>{
              if(reader.hidden)return;
              reader.hidden=true;
              document.body.style.overflow=priorBodyOverflow;
              document.removeEventListener('keydown',onReaderKeyDown);
              activeOpener?.focus();
            };
            const onReaderKeyDown=event=>{
              if(event.key==='Escape')closeReader();
            };
            closeButton.addEventListener('click',closeReader);
            reader.addEventListener('click',event=>{
              if(event.target===reader)closeReader();
            });
            items.forEach(item=>{
              const button=document.createElement('button');
              button.type='button';
              button.className='smv-report-choice';
              // Inline important colors override any global red Horoscope button theme.
              button.style.setProperty('background','#fff9ed','important');
              button.style.setProperty('background-color','#fff9ed','important');
              button.style.setProperty('background-image','none','important');
              button.style.setProperty('color','#211a16','important');
              button.style.setProperty('border','1px solid #c9b38c','important');
              button.textContent=item.title;
              button.setAttribute('aria-haspopup','dialog');
              button.setAttribute('aria-controls',reader.id);
              button.addEventListener('click',()=>{
                readerTitle.textContent=item.title;
                panels.forEach(entry=>{entry.panel.hidden=entry.item!==item;});
                activeOpener=button;
                priorBodyOverflow=document.body.style.overflow;
                document.body.style.overflow='hidden';
                readerBody.scrollTop=0;
                reader.hidden=false;
                document.addEventListener('keydown',onReaderKeyDown);
                closeButton.focus();
              });
              choices.append(button);
            });
            chooser.append(choices,reader);
            return chooser;
          };
          try{
            const [v2Engine,v2View]=await Promise.all([
              import('./prediction-v2/index.mjs'),
              import('./prediction-v2/report.mjs')
            ]);
            const v2=v2Engine.buildPredictionV2FromWebsiteFullResult(full,{
              referenceDate:dailyDate,language:lang,lifeTimeline:base,context
            });
            if(v2?.ok!==true || v2?.policy?.websiteCalculationReused!==true ||
               v2?.websiteSourceCoverage?.hasTransitTimeline!==true ||
               !(v2?.inputCoverage?.transitWindows>0)){
              throw new Error('V2 preview requires a date-matched V1 chart and validated 15-year transit timeline.');
            }
            const v2Html=v2View.buildPredictionV2ReportHtml(v2,lang);
            const chooser=makeReportChooser([
              {
                kind:'complete',
                title:lang==='ta'?'முழுமையான வாழ்க்கைப் பலன்கள்':'Complete Life Predictions',
                html:v302.html(legacyNext)
              },
              {
                kind:'events',
                title:lang==='ta'?'நிகழ்வு சார்ந்த பலன்கள்':'Event-specific Predictions',
                html:v2Html
              }
            ]);
            lifeSlot.replaceChildren(chooser);
            lifeSlot.dataset.smvPredictionV2='active';
            root.dataset.smvPredictionV2='active';
            root.__smvPredictionV2Result=v2;
          }catch(v2Error){
            const fallbackChooser=makeReportChooser([{
              kind:'complete',
              title:lang==='ta'?'முழுமையான வாழ்க்கைப் பலன்கள்':'Complete Life Predictions',
              html:v302.html(legacyNext)
            }]);
            lifeSlot.replaceChildren(fallbackChooser);
            lifeSlot.dataset.smvPredictionV2='v1-fallback';
            root.dataset.smvPredictionV2='v1-fallback';
            const note=document.createElement('p');
            note.className='small smv-prediction-v2-fallback';
            note.textContent=lang==='ta'
              ?'புதிய பலன் முன்னோட்டத்திற்குத் தேவையான ஜாதக/காலத் தரவு கிடைக்காததால், பழைய V1 பலன் மட்டும் காட்டப்படுகிறது.'
              :'The chart or timing data required for the new prediction preview was unavailable. The original V1 reading is shown.';
            fallbackChooser.querySelector('.smv-reading-window__document')?.prepend(note);
            console.warn('[SMV Prediction V2 preview fallback]',v2Error);
          }
          window.dispatchEvent(new CustomEvent('smv:horoscope-long-ready',{detail:{rootId,lang,meta:report.meta}}));
        }).catch(error=>{
          if(!stillCurrent())return;
          lifeSlot.querySelector('[data-smv-long-pending-message]')?.remove();
          const intro=lifeSlot.querySelector('.smv-v303-intro');
          if(intro){const p=document.createElement('p');p.className='smv-v302-unavailable';
            p.textContent=(lang==='ta'?'அடுத்த 15 ஆண்டுகளுக்கான உண்மையான தசை–பெயர்ச்சிக் கணக்கீடு கிடைக்கவில்லை. கணிக்கப்படாத காலப்பலன்கள் ஊகித்துச் சேர்க்கப்படவில்லை. காரணம்: ':'The computed 15-year period/transit results could not be loaded; no uncomputed dates were invented. Cause: ')+String(error?.message||error);
            intro.after(p);
          }
          console.error('[SMV V303 integrated]',error);
        }).finally(()=>{if(stillCurrent())root.dataset.smvLongPending='0';});
        root.__smvLongTimelineReady=job;
        // Preserve Save/Print waiting until all 12 topics include calculated
        // 15-year detail; no change to auth, quotas, payment or print engines.
        // Save/Print controls are attached to the outer result host, not this
        // Advanced child. Use one delegated capture guard so every current
        // Horoscope report button waits for its own Section-X timeline.
        if(!document.__smvLongSaveGateBound){
          document.__smvLongSaveGateBound=true;
          document.addEventListener('click',async event=>{
            const button=event.target?.closest?.('[data-save],[data-print]');
            if(!button)return;
            const resultHost=button.closest('#englishHoroscopeResult, #tamilHoroscopeResult');
            if(!resultHost)return;
            const advancedRoot=resultHost.querySelector('#englishAdvancedAstrology, #tamilAdvancedAstrology');
            if(!advancedRoot)return;
            const readiness=()=>{
              const section=advancedRoot.querySelector('.smv-advanced-part.life-predictions');
              const v2Report=section?.querySelector('.smv-prediction-v2-report[data-smv-prediction-v2-ready="1"]');
              if(v2Report)return {ready:true,failure:''};
              const integrated=section?.querySelector('.smv-v303-integrated[data-smv-integrated="12"]');
              const topics=integrated?.querySelectorAll('.smv-v303-house[data-d1-topic]')||[];
              const ids=new Set(Array.from(topics,t=>Number(t.getAttribute('data-d1-topic'))));
              const twelve=topics.length===12&&Array.from({length:12},(_,i)=>i+1).every(i=>ids.has(i));
              const failure=section?.querySelector('.smv-v302-unavailable')?.textContent?.trim()||'';
              return {ready:!!integrated&&twelve&&integrated.getAttribute('data-smv-15-year-ready')==='1'&&!failure,failure};
            };
            const pendingNow=advancedRoot.dataset.smvLongPending==='1';
            const initial=readiness();
            // Ready reports go straight through. Still-pending and failed timelines
            // both fail closed: a completed-but-incomplete result is not printable.
            if(!pendingNow&&initial.ready&&!initial.failure)return;
            event.preventDefault();event.stopImmediatePropagation();button.disabled=true;
            let ready=false;
            try{
              const pending=advancedRoot.__smvLongTimelineReady;
              if(pendingNow&&pending)await pending;
              // The generation may have been replaced while the async timeline ran.
              if(!button.isConnected||!advancedRoot.isConnected||
                 resultHost.querySelector('#englishAdvancedAstrology, #tamilAdvancedAstrology')!==advancedRoot)return;
              const result=readiness();
              ready=advancedRoot.dataset.smvLongPending!=='1'&&result.ready&&!result.failure;
              if(!ready)alert(document.documentElement.lang==='ta'
                ?'15 வருட தசை–கோச்சார விவரங்கள் முழுமையாகத் தயாராகவில்லை. முழு கணக்கீடு முடிந்த பிறகு மீண்டும் முயற்சிக்கவும்.'
                :'The 15-year Dasha/transit details are incomplete. Please retry after the calculation finishes.');
            }finally{
              if(button.isConnected)button.disabled=false;
              if(ready&&button.isConnected)button.click();
            }
          },true);
        }

        window.dispatchEvent(new CustomEvent('smv:horoscope-full-ready',{detail:{full,payload,lang,rootId}}));
        // SINGLE RELEASE: all new features become visible in the same tick.
        root.classList.remove('hidden');
        if(transitSlot) transitSlot.classList.remove('hidden');
      }catch(e){
        root.classList.remove('hidden');
        if(transitSlot) transitSlot.classList.remove('hidden');
        throw e;
      }
    }).catch(e=>{
      if(!isCurrent()) return;
      if(birthSlot) birthSlot.innerHTML=`<div class="card birth-time-panchang" style="margin:0 0 18px"><h3>📅 ${lang==='ta'?'பிறந்த பஞ்சாங்கம்':'Birth Panchang'}</h3><div class="error"><b>${lang==='en'?'Horoscope calculation could not be completed.':'ஜாதக கணக்கீடு முடிக்க முடியவில்லை.'}</b><p class="small">${escSafe(e?.message||e||'Calculation failed')}</p></div></div>`;
      if(transitSlot) transitSlot.innerHTML='';
      root.classList.remove('hidden');
      throw e;
    });

  }
  
  window.__smvLoadBasicPanchang=async function(payload,root){
    const now=new Date(),offset=Number(payload.utcOffsetMinutes??330),local=new Date(now.getTime()+offset*60000),dailyDate=local.toISOString().slice(0,10),dailyTime=local.toISOString().slice(11,16),daily={...payload,date:dailyDate,time:dailyTime};
    await window.SMVEngineReady;const bp=window.SMVOffline.panchang(payload);const dp=window.SMVOffline.panchang(daily),trans=window.SMVOffline.transit(daily);
    const {buildSubhaJanana}=await import('./subha-janana.mjs');
    const birthMetadata=window.__smvGetReportContext?.('advanced_analysis')||{};
    const subhaJanana=await buildSubhaJanana(bp,root.__smvBirthChart||{},{...payload,...birthMetadata,date:payload.date,time:payload.time,lat:payload.lat,lon:payload.lon,timezone:birthMetadata.timezone||payload.timezone},payload.language);
    const slot=root.querySelector('#birthTimePanchangSlot');if(slot)slot.innerHTML=await renderBirthTimePanchang(bp,payload.language,payload.date,payload.time,subhaJanana,payload.name||birthMetadata.name);
    const transitSlot=root.querySelector('.daily-transit-panchang-slot');if(transitSlot)renderTransitPanchang(trans,dp,payload.language,transitSlot.id);
    root.__smvBasicData={birthPanchang:bp,dailyPanchang:dp,transit:trans,subhaJanana,referenceDate:dailyDate,referenceTime:dailyTime,language:payload.language==='en'?'en':'ta'};
  };
async function renderBirthTimePanchang(p,lang,fallbackDate='',fallbackTime='',subhaJananaHtml='',birthName=''){
    const ta=lang==='ta',
      enM=['January','February','March','April','May','June','July','August','September','October','November','December'],
      taM=['ஜனவரி','பிப்ரவரி','மார்ச்','ஏப்ரல்','மே','ஜூன்','ஜூலை','ஆகஸ்ட்','செப்டம்பர்','அக்டோபர்','நவம்பர்','டிசம்பர்'];

    const date=String(p?.requested?.date||fallbackDate||''),
          tm=String(p?.requested?.time||fallbackTime||'');
    let text=date,dm=date.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    const e=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const f=v=>{if(v&&typeof v==='object')v=v.name??v.label??v.value??'';return e(v)};
    const valueOf=v=>{if(v&&typeof v==='object')return v.name??v.label??v.value??'';return v??''};

    let gy=null,gm=null,gd=null;
    if(dm){
      gy=+dm[1]; gm=+dm[2]; gd=+dm[3];
      const ts=p?.tamilSolar;
      if(ts && ts.monthTa && Number.isFinite(Number(ts.day))){
        text=`${ta?ts.monthTa:ts.monthEn} - ${ts.day}, ${ta?taM[gm-1]:enM[gm-1]} ${gd}, ${gy}`;
      } else {
        text='—';
      }
    }

    const traditionalStart=(gy==null)?null:((gm>4||(gm===4&&gd>=14))?gy:gy-1);
    const delta=(traditionalStart==null)?0:traditionalStart-2026;
    const range=(n)=>`${n}\u2013${n+1}`;

    const cycleEn=[
      'Prabhava','Vibhava','Shukla','Pramodoota','Prajotpatti','Angirasa','Srimukha','Bhava','Yuva','Dhata',
      'Ishvara','Bahudhanya','Pramadi','Vikrama','Vrisha','Chitrabhanu','Svabhanu','Tarana','Parthiva','Vyaya',
      'Sarvajit','Sarvadhari','Virodhi','Vikruti','Khara','Nandana','Vijaya','Jaya','Manmatha','Durmukhi',
      'Hevilambi','Vilambi','Vikari','Sharvari','Plava','Shubhakrit','Shobhakrit','Krodhi','Vishvavasu','Parabhava',
      'Plavanga','Kilaka','Saumya','Sadharana','Virodhikrit','Paridhavi','Pramadicha','Ananda','Rakshasa','Nala',
      'Pingala','Kalayukti','Siddharthi','Raudri','Durmati','Dundubhi','Rudhirodgari','Raktakshi','Krodhana','Akshaya'
    ];
    const cycleTa=[
      'பிரபவ','விபவ','சுக்ல','பிரமோதூத','பிரசோற்பத்தி','ஆங்கீரச','ஸ்ரீமுக','பவ','யுவ','தாது',
      'ஈஸ்வர','வெகுதானிய','பிரமாதி','விக்கிரம','விஷு','சித்திரபானு','சுபானு','தாரண','பார்த்திப','விய',
      'சர்வஜித்','சர்வதாரி','விரோதி','விகிருதி','கர','நந்தன','விஜய','ஜய','மன்மத','துன்முகி',
      'ஹேவிளம்பி','விளம்பி','விகாரி','சார்வரி','பிலவ','சுபகிருது','சோபகிருது','குரோதி','விசுவாவசு','பராபவ',
      'பிலவங்க','கீலக','சௌமிய','சாதாரண','விரோதிகிருது','பரிதாபி','பிரமாதீச','ஆனந்த','ராட்சச','நள',
      'பிங்கள','காளயுக்தி','சித்தார்த்தி','ரௌத்திரி','துன்மதி','துந்துபி','ருத்ரோத்காரி','ரக்தாட்சி','குரோதன','அட்சய'
    ];
    const mod=(n,m)=>((n%m)+m)%m;
    const southIndex=traditionalStart==null?39:mod(traditionalStart-1987,60);
    const northIndex=traditionalStart==null?50:mod(50+delta,60);

    const eraRows=[
      [ta?'கலியுகாதி':'Kali Yuga', 5128+delta],
      [ta?'சாலிவாகன':'Salivahana (Shaka)', 1948+delta],
      [ta?'கொல்லமாண்டு':'Kollam Era', range(1201+delta)],
      [ta?'திருவள்ளுவர்':'Thiruvalluvar Year', range(2057+delta)],
      [ta?'விக்கிரம சகாப்தம்':'Vikrama Sakabda', range(2083+delta)],
      [ta?'தென்னிந்திய ஆண்டு':'South Indian Year', ta?cycleTa[southIndex]:cycleEn[southIndex]],
      [ta?'சௌராஷ்டிர விஜயம்':'Saurashtra Vijaya', 714+delta],
      [ta?'ஸ்ரீராமானுஜப்தம்':'Sri Ramanujabdam', 1010+delta],
      [ta?'ஆங்கில ஆண்டு':'English Year', range(2026+delta)],
      [ta?'பசலி':'Fasli', range(1435+delta)],
      [ta?'பிரபவாதி':'Prabhavadi', `${southIndex+1}${ta?'வது':'th'}`],
      [ta?'வட இந்திய ஆண்டு':'North Indian Year', ta?cycleTa[northIndex]:cycleEn[northIndex]]
    ];

    const horaNames=ta
      ?{Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி'}
      :{Sun:'Sun',Moon:'Moon',Mars:'Mars',Mercury:'Mercury',Jupiter:'Jupiter',Venus:'Venus',Saturn:'Saturn'};
    const birthTimeMinutes=(()=>{
      const m=tm.match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
      if(!m)return null;
      const hh=Number(m[1]),mm=Number(m[2]),ss=Number(m[3]||0);
      return hh>=0&&hh<24?hh*60+mm+ss/60:null;
    })();
    const horaForBirth=Array.isArray(p?.hora)&&birthTimeMinutes!=null
      ?p.hora.find(h=>{
        const st=Number(h?.start),en=Number(h?.end);
        if(!Number.isFinite(st)||!Number.isFinite(en))return false;
        return st<=en?birthTimeMinutes>=st&&birthTimeMinutes<en:birthTimeMinutes>=st||birthTimeMinutes<en;
      }):null;
    const horaHtml=`<span class="birth-hora-result">${e(horaNames[horaForBirth?.planetEn]||horaForBirth?.planetEn||'—')}</span>`;
    const splitDateTime=v=>{const m=String(v??'—').match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):([0-5]\d)(?::([0-5]\d))?/);return m?{date:`${m[3]}-${m[2]}-${m[1]}`,time:`${m[4]}:${m[5]}:${m[6]||'00'}`}:{date:String(v??'—'),time:''};};
    const eventRangeHtml=o=>{const a=splitDateTime(o?.start),b=splitDateTime(o?.end);return `<small class="panchang-event-range"><span class="event-range-line"><strong class="event-label">${ta?'தொடக்கம் :':'Start :'}</strong> <span class="event-date" style="color:#FF1493!important;-webkit-text-fill-color:#FF1493!important">${e(a.date)}</span> <span class="event-time" style="color:#4B0082!important;-webkit-text-fill-color:#4B0082!important">${e(a.time)}</span></span><br/><span class="event-range-line"><strong class="event-label">${ta?'முடிவு :':'End :'}</strong> <span class="event-date" style="color:#FF1493!important;-webkit-text-fill-color:#FF1493!important">${e(b.date)}</span> <span class="event-time" style="color:#4B0082!important;-webkit-text-fill-color:#4B0082!important">${e(b.time)}</span></span></small>`;};

    const ts=p?.tamilSolar||{};
    const tamilDate=(ts?.monthTa&&Number.isFinite(Number(ts?.day)))
      ?`${ta?ts.monthTa:(ts.monthEn||ts.monthTa)} ${ts.day}`:'—';
    const vara=valueOf(p?.vara)||'—',
          tithi=valueOf(p?.tithi?.name||p?.tithi?.group)||'—',
          paksha=valueOf(p?.tithi?.half)||'—',
          nak=valueOf(p?.nakshatra?.name)||'—',
          pada=p?.nakshatra?.pada||'—',
          yoga=valueOf(p?.yoga?.name)||'—',
          karana=valueOf(p?.karana?.name)||'—',
          sunSign=valueOf(p?.solarSign)||'—',
          moonSign=valueOf(p?.moonSign)||'—';

    const invocation=ta?'ஓம் ஸ்ரீ மதுரை வீரன் துணை':'Om Sri Madurai Veeran Thunai';


    const prelude=`<div class="smv-birth-prelude">
      <div class="smv-ganesha-prayer">
        <img class="smv-ganesha-img" src="assets/vinayagar-report.png" alt="Lord Ganesha"/>
        <div class="smv-prayer-title">🕉️ Lord Vinayakar Prayer</div>
        <div class="smv-prayer-mantra">Om Gam Ganapataye Namah</div>
        <div class="smv-prayer-mantra">Vakratunda Mahakaya<br/>Surya Koti Samaprabha<br/>Nirvighnam Kurume Deva<br/>Sarva Karyeshu Sarvada</div>
        <div class="smv-prayer-meaning"><b>Meaning:</b> O Lord Ganesha, with the curved trunk and mighty form, shining like a crore suns, remove all obstacles from all our endeavors and bless us with success always.</div>
      </div>
      <div class="smv-invocation">${e(invocation)}</div>
      ${subhaJananaHtml||''}
      <div class="smv-year-reckoning">
        <h3>📜 ${ta?'வருட-வர்த்தமானங்கள்':'Traditional Year Reckoning'}</h3>
        <div class="smv-year-grid">${eraRows.map(r=>`<div><b>${e(r[0])}</b><span>${e(r[1])}</span></div>`).join('')}</div>
      </div>

    </div>`;

    const birthRows=[
      [ta?'தேதி':'Date',`<span class="panchang-date-result" style="color:#111!important;-webkit-text-fill-color:#111!important">${e(text)}</span>`],
      [ta?'பிறந்த நேரம்':'Birth Time',`<span class="panchang-time-result" style="color:#FF1493!important;-webkit-text-fill-color:#FF1493!important">${e(tm)}</span>`],
      [ta?'வாரம்':'Vara',f(p?.vara)], [ta?'சூரிய ராசி':'Sun Sign',f(p?.solarSign)],
      [ta?'சந்திர ராசி':'Moon Sign',f(p?.moonSign)],
      [ta?'திதி':'Tithi',`${f(p?.tithi?.name||p?.tithi?.group)} · ${f(p?.tithi?.half)}${eventRangeHtml(p?.tithi)}`],
      [ta?'நட்சத்திரம்':'Nakshatra',`${f(p?.nakshatra?.name)} · ${e(p?.nakshatra?.pada||'')}${eventRangeHtml(p?.nakshatra)}`],
      [ta?'யோகம்':'Yoga',`${f(p?.yoga?.name)}${eventRangeHtml(p?.yoga)}`],
      [ta?'கரணம்':'Karana',`${f(p?.karana?.name)}${eventRangeHtml(p?.karana)}`],
      [ta?'சூரிய உதயம்':'Sunrise',`<span class="panchang-time-result">${e(p?.sunrise)}</span>`],
      [ta?'சூரிய அஸ்தமனம்':'Sunset',`<span class="panchang-time-result">${e(p?.sunset)}</span>`],
      [ta?'அயனாம்சம்':'Ayanamsa',e(formatAyanamsa(p?.ayanamsa))],
      [ta?'ராகு காலம்':'Rahu Kalam',`<span class="panchang-time-result">${e(p?.rahuKalam)}</span>`],
      [ta?'எமகண்டம்':'Yamagandam',`<span class="panchang-time-result">${e(p?.yamagandam)}</span>`],
      [ta?'குளிகை':'Gulikai',`<span class="panchang-time-result">${e(p?.gulikai)}</span>`],
      [ta?'நல்ல நேரம்':'Nalla Neram',`<span class="nalla-neram-time">${Array.isArray(p?.nallaNeram)?p.nallaNeram.map(e).join(' · '):e(p?.nallaNeram)}</span>`]
    ];
    const {BIRDS,starBird,nameBird}=await import('./calendar-pancha-pakshi.mjs');
    const birthStarNumber=Number(p?.nakshatra?.number);
    const birthTithiNumber=Number(p?.tithi?.number);
    let birthPaksha=null,janmaBird=null,personNameBird=null;
    if(Number.isInteger(birthTithiNumber)&&birthTithiNumber>=1&&birthTithiNumber<=30){
      birthPaksha=birthTithiNumber<=15?'valar':'thei';
      if(Number.isInteger(birthStarNumber)&&birthStarNumber>=1&&birthStarNumber<=27){
        const idx=starBird(birthStarNumber,birthPaksha);
        janmaBird=BIRDS[idx]||null;
      }
      const rawName=String(birthName||'').trim();
      if(rawName){
        const firstName=rawName.split(/\s+/u)[0];
        const hasTamil=/[\u0B80-\u0BFF]/u.test(firstName);
        let result;
        if(hasTamil){
          result=nameBird(firstName,birthPaksha);
        }else{
          const firstVowel=firstName.toLowerCase().match(/[aeiou]/u)?.[0]||'';
          const group=({a:0,i:0,e:1,u:2,o:4})[firstVowel];
          if(group!==undefined){
            const order=birthPaksha==='thei'?[3,0,1,4,2]:[0,1,2,3,4];
            result={bird:order[group],letter:firstVowel,group};
          }else result={bird:-1,letter:''};
        }
        personNameBird=BIRDS[result?.bird]||null;
      }
    }
    const birthTable=`<div class="adv-table-wrap"><table class="data-table panchang-data-table"><thead><tr><th>${ta?'விவரம்':'Details'}</th><th>${ta?'முடிவு':'Result'}</th></tr></thead><tbody>${birthRows.map(r=>`<tr><td><b>${r[0]}</b></td><td>${r[1]}</td></tr>`).join('')}</tbody></table></div>`;
    return `${prelude}<div class="card birth-time-panchang" style="margin:0 0 18px"><h3>📅 ${ta?'பிறந்த பஞ்சாங்கம்':'Birth Panchang'}</h3><div class="small">${ta?'திருக்கணித பஞ்சாங்க கணிப்பு':'Thirukanitha Panchang calculation'}</div>${birthTable}<div class="hora-section birth-current-hora"><b>${ta?'ஹோரா :':'Hora :'}</b>${horaHtml}</div><div class="birth-pancha-pakshi-summary">${janmaBird?`<div><b>${ta?'ஜென்ம நட்சத்திர பஞ்ச பட்சி :':'Janma Nakshatra Pancha Pakshi:'}</b> ${e(ta?janmaBird.ta:janmaBird.en)}</div>`:''}${personNameBird?`<div><b>${ta?'பெயர்ப்பட்சி :':'Name Bird:'}</b> ${e(ta?personNameBird.ta:personNameBird.en)}</div>`:''}</div></div>`;
  }

window.SMVRenderDaily=renderTransitPanchang;
function renderTransitPanchang(t,p,lang,rootId,horaOverride=null){
    const box=document.getElementById(rootId); if(!box)return;
    const ta=lang==='ta';
    const rmap={மேஷம்:'Aries',ரிஷபம்:'Taurus',மிதுனம்:'Gemini',கடகம்:'Cancer',சிம்மம்:'Leo',கன்னி:'Virgo',துலாம்:'Libra',விருச்சிகம்:'Scorpio',தனுசு:'Sagittarius',மகரம்:'Capricorn',கும்பம்:'Aquarius',மீனம்:'Pisces'};
    const pmap={சூரியன்:'Sun',சந்திரன்:'Moon',செவ்வாய்:'Mars',புதன்:'Mercury',குரு:'Jupiter',சுக்கிரன்:'Venus',சனி:'Saturn',ராகு:'Rahu',கேது:'Ketu',Maandi:'Maandi',மாந்தி:'Maandi'};
    const nmap={அஸ்வினி:'Ashwini',அசுவினி:'Ashwini',பரணி:'Bharani',கார்த்திகை:'Krittika',கிருத்திகை:'Krittika',ரோகிணி:'Rohini',மிருகசீரிஷம்:'Mrigashira',மிருகசீரிடம்:'Mrigashira',மிருகசீரிடம்‌:'Mrigashira',திருவாதிரை:'Ardra',ஆதிரை:'Ardra',புனர்பூசம்:'Punarvasu',புனர்வசு:'Punarvasu',பூசம்:'Pushya',புஷ்யம்:'Pushya',ஆயில்யம்:'Ashlesha',ஆசிலேஷா:'Ashlesha',மகம்:'Magha',மகா:'Magha',பூரம்:'Purva Phalguni',பூர்வபல்குனி:'Purva Phalguni',உத்திரம்:'Uttara Phalguni',உத்தரபல்குனி:'Uttara Phalguni',ஹஸ்தம்:'Hasta',அஸ்தம்:'Hasta',சித்திரை:'Chitra',சித்ரா:'Chitra',சுவாதி:'Swati',ஸ்வாதி:'Swati',விசாகம்:'Vishakha',விசாகா:'Vishakha',அனுஷம்:'Anuradha',அனுராதா:'Anuradha',கேட்டை:'Jyeshtha',ஜ்யேஷ்டா:'Jyeshtha',மூலம்:'Mula',மூலா:'Mula',பூராடம்:'Purva Ashadha',பூர்வாஷாடா:'Purva Ashadha',உத்திராடம்:'Uttara Ashadha',உத்தராஷாடா:'Uttara Ashadha',திருவோணம்:'Shravana',ஸ்ரவணம்:'Shravana',அவிட்டம்:'Dhanishtha',தனிஷ்டா:'Dhanishtha',சதயம்:'Shatabhisha',சதபிஷா:'Shatabhisha',பூரட்டாதி:'Purva Bhadrapada',பூர்வபாத்ரபதா:'Purva Bhadrapada',உத்திரட்டாதி:'Uttara Bhadrapada',உத்தரபாத்ரபதா:'Uttara Bhadrapada',ரேவதி:'Revati'};
    // English-only normalization for the Transit table. Backend Tamil spellings/variants
    // are canonicalized here without changing any horoscope calculation.
    const transitKey=v=>String(v??'').normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g,'').trim();
    const transitPlanetEn=v=>{const q=transitKey(v);return pmap[q]||({Surya:'Sun',Chandra:'Moon',Kuja:'Mars',Budha:'Mercury',Guru:'Jupiter',Shukra:'Venus',Sukra:'Venus',Shani:'Saturn',Maandi:'Maandi'}[q])||q||'—';};
    const transitRasiEn=v=>{const q=transitKey(v);return rmap[q]||({Mesha:'Aries',Vrishabha:'Taurus',Rishabha:'Taurus',Mithuna:'Gemini',Karka:'Cancer',Kataka:'Cancer',Simha:'Leo',Kanya:'Virgo',Tula:'Libra',Vrischika:'Scorpio',Dhanu:'Sagittarius',Dhanus:'Sagittarius',Makara:'Capricorn',Kumbha:'Aquarius',Meena:'Pisces'}[q])||q||'—';};
    const transitNakEn=v=>{const q=transitKey(v);return nmap[q]||q||'—';};
    const varamap={ஞாயிறு:'Sunday',திங்கள்:'Monday',செவ்வாய்:'Tuesday',புதன்:'Wednesday',வியாழன்:'Thursday',வெள்ளி:'Friday',சனி:'Saturday'};
    const yogamap={விஷ்கம்பம்:'Vishkambha',ப்ரீதி:'Priti',ஆயுஷ்மான்:'Ayushman',சௌபாக்யம்:'Saubhagya',சோபனம்:'Shobhana',அதிகண்டம்:'Atiganda',சுகர்மம்:'Sukarma',திருதி:'Dhruti',சூலம்:'Shula',கண்டம்:'Ganda',விருத்தி:'Vriddhi',துருவம்:'Dhruva',வியாகாதம்:'Vyaghata',ஹர்ஷணம்:'Harshana',வஜ்ரம்:'Vajra',சித்தி:'Siddhi',வ்யதீபாதம்:'Vyatipata',வரீயான்:'Variyan',பரிகம்:'Parigha',சிவம்:'Shiva',சித்தம்:'Siddha',சாத்யம்:'Sadhya',சுபம்:'Shubha',சுப்பிரம்:'Shukra',பிராம்யம்:'Brahmya',ஐந்திரம்:'Aindra',வைதிருதி:'Vaidhriti'};
    const karanamap={கிம்ஸ்துக்னம்:'Kimstughna',பவம்:'Bava',பாலவம்:'Balava',கௌலவம்:'Kaulava',தைதுலை:'Taitula',கரசை:'Karasai',வணிசை:'Vanisai',பத்திரை:'Bhadra',சகுனி:'Shakuni',சதுஷ்பாதம்:'Chatushpada',நாகவம்:'Naga'};
    const esc2=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const splitDateTime=v=>{const raw=String(v??'—').trim();const m=raw.match(/^(\d{3,4})-(\d{2})-(\d{2})[ T](\d{2}):([0-5]\d)(?::([0-5]\d))?/);if(m)return {date:String(Number(m[3])).padStart(2,'0')+'/'+m[2]+'/'+m[1],time:m[4]+':'+m[5]+':'+(m[6]||'00')};const legacy=raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{3,4})[, T]+(\d{1,2}):([0-5]\d)(?::([0-5]\d))?/);return legacy?{date:String(Number(legacy[1])).padStart(2,'0')+'/'+String(Number(legacy[2])).padStart(2,'0')+'/'+legacy[3],time:legacy[4]+':'+legacy[5]+':'+(legacy[6]||'00')}:{date:raw,time:''};};
    const calendarPresentation = rootId === 'calDaily';
    const eventDateClass=calendarPresentation?'event-date smv-calendar-neutral-date-time':'event-date';
    const eventTimeClass=calendarPresentation?'event-time smv-calendar-neutral-date-time':'event-time';
    const eventDateStyle=calendarPresentation?'':' style="color:#00BFFF!important;-webkit-text-fill-color:#00BFFF!important"';
    const eventTimeStyle=calendarPresentation?'':' style="color:#FF1493!important;-webkit-text-fill-color:#FF1493!important"';
    const eventConnectorClass=calendarPresentation?'event-to smv-calendar-normal-connector':'event-to';
    const compactCalendarDate=v=>{const m=String(v??'—').match(/^(\d{1,2})\/(\d{1,2})\/(\d{3,4})$/);return m?String(Number(m[1])).padStart(2,'0')+'/'+String(Number(m[2])).padStart(2,'0'):String(v??'—');};
    const compactCalendarTime=value=>{const match=String(value??'').match(/^(\d{2}:\d{2})(?::\d{2})?$/);return match?match[1]:String(value??'—');};
    const compactCalendarBoundary=(point,rangeEnd=false)=>'<span class="smv-calendar-event-boundary">'+(rangeEnd?'<strong class="smv-calendar-range-separator">-</strong>':'')+'<span class="smv-calendar-event-time">'+esc2(compactCalendarTime(point.time))+'</span><span class="smv-calendar-event-date">('+esc2(compactCalendarDate(point.date))+')</span></span>';
    const eventRangeHtml=o=>{const a=splitDateTime(o?.start),b=splitDateTime(o?.end);if(calendarPresentation)return '<small class="panchang-event-range smv-calendar-event-range">'+compactCalendarBoundary(a)+compactCalendarBoundary(b,true)+'</small>';return '<small class="panchang-event-range"><span class="'+eventDateClass+'"'+eventDateStyle+'>'+esc2(a.date)+'</span> <span class="'+eventTimeClass+'"'+eventTimeStyle+'>'+esc2(a.time)+'</span> <strong class="'+eventConnectorClass+'">to</strong> <span class="'+eventDateClass+'"'+eventDateStyle+'>'+esc2(b.date)+'</span> <span class="'+eventTimeClass+'"'+eventTimeStyle+'>'+esc2(b.time)+'</span></small>';};
    const yogaTaByEn=Object.fromEntries(Object.entries(yogamap).map(([taName,enName])=>[enName,taName])); const karanaTaByEn=Object.fromEntries(Object.entries(karanamap).map(([taName,enName])=>[enName,taName])); const fmt=v=>{if(v&&typeof v==='object')v=v.name??v.label??v.value??v.rasi??v.planet??v.nakshatra??'';if(ta)return yogaTaByEn[v]||karanaTaByEn[v]||String(v??'');return pmap[v]||rmap[v]||nmap[v]||varamap[v]||yogamap[v]||karanamap[v]||String(v??'')}; const horaNames=ta?{Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி'}:{Sun:'Sun',Moon:'Moon',Mars:'Mars',Mercury:'Mercury',Jupiter:'Jupiter',Venus:'Venus',Saturn:'Saturn'};
    const horaClass={Sun:'hora-sun',Moon:'hora-moon',Mars:'hora-mars',Mercury:'hora-mercury',Jupiter:'hora-jupiter',Venus:'hora-venus',Saturn:'hora-saturn'};
    const currentClock=String(t?.requested?.time||p?.requested?.time||'');
    const clockMinutes=v=>{const m=String(v||'').match(/(\d{1,2}):(\d{2})/);return m?(Number(m[1])*60+Number(m[2])):null;};
    // Current Hora must follow the visitor/device clock, not the horoscope/birth requested time.
    const deviceNow=new Date();
    const nowMinutes=(deviceNow.getHours()*60)+deviceNow.getMinutes();
    const isCurrentHora=h=>{const parts=String(h?.range||'').split('-').map(x=>clockMinutes(x.trim()));if(parts.length!==2||parts.some(x=>x==null)||nowMinutes==null)return false;let [a,b]=parts,n=nowMinutes;if(b<=a)b+=1440;if(n<a)n+=1440;return n>=a&&n<b;};
    // Hora indication: waxing Moon/Mercury/Jupiter/Venus = green; waning Moon/Sun/Mars/Saturn = red.
    // The weekday's own Hora is shown brighter. Only the TIME result is coloured.
    const horaP=horaOverride&&Array.isArray(horaOverride.hora)&&horaOverride.hora.length?horaOverride:p;
    const phaseText=String(horaP?.tithi?.half||horaP?.tithi?.paksha||horaP?.tithi?.group||'').toLowerCase();
    const waxingMoon=/shukla|waxing|வளர்பிறை|சுக்ல/.test(phaseText);
    const waningMoon=/krishna|waning|தேய்பிறை|கிருஷ்ண/.test(phaseText);
    const varaEn=varamap[horaP?.vara]||String(horaP?.vara||'');
    const weekdayLord={Sunday:'Sun',Monday:'Moon',Tuesday:'Mars',Wednesday:'Mercury',Thursday:'Jupiter',Friday:'Venus',Saturday:'Saturn'}[varaEn]||'';
    const horaNature=planet=>planet==='Moon'?(waxingMoon?'green':(waningMoon?'red':'')):(['Mercury','Jupiter','Venus'].includes(planet)?'green':(['Sun','Mars','Saturn'].includes(planet)?'red':''));
    const horaTimeClass=h=>{const nature=horaNature(h?.planetEn);if(!nature)return '';const own=h?.planetEn===weekdayLord;const current=isCurrentHora(h);if(own)return nature==='green'?' smv-hora-bright-green':' smv-hora-bright-red';if(current)return nature==='green'?' smv-hora-current-green':' smv-hora-current-red';return '';};
    const horaBlock=(items,title)=>`<div class="hora-vertical-block"><div class="hora-band">${title}</div><div class="hora-table-wrap"><table class="data-table hora-table hora-vertical"><thead><tr><th>${ta?'எண்':'No.'}</th><th>${ta?'கிரகம்':'Planet'}</th><th>${ta?'நேரம்':'Time'}</th></tr></thead><tbody>${items.map(h=>`<tr><td>${esc2(h.number)}</td><td class="${horaClass[h.planetEn]||''}"><b>${esc2(horaNames[h.planetEn]||h.planetEn||'—')}</b></td><td class="hora-time${horaTimeClass(h)}">${esc2(h.range||'—')}</td></tr>`).join('')}</tbody></table></div></div>`;
    const horaHtml=Array.isArray(horaP?.hora)&&horaP.hora.length?`${horaBlock(horaP.hora.slice(0,12),ta?'பகல் ஹோரா (1 - 12)':'Day Hora (1 - 12)')}${horaBlock(horaP.hora.slice(12,24),ta?'இரவு ஹோரா (13 - 24)':'Night Hora (13 - 24)')}`:'—';
    const planets=[...(Array.isArray(t?.planets)?t.planets:[])];if(t?.maandi&&Number.isFinite(Number(t.maandi.longitude)))planets.push({...t.maandi,name:'Maandi'});
    const dailyTamilDate=(()=>{const v=String(p?.requested?.date||t?.requested?.date||'');const m=v.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return '—';const y=+m[1],mi=+m[2]-1,d=+m[3];const en=['January','February','March','April','May','June','July','August','September','October','November','December'];const taM=['ஜனவரி','பிப்ரவரி','மார்ச்','ஏப்ரல்','மே','ஜூன்','ஜூலை','ஆகஸ்ட்','செப்டம்பர்','அக்டோபர்','நவம்பர்','டிசம்பர்'];const ts=p?.tamilSolar;if(ts?.monthTa&&Number.isFinite(Number(ts.day)))return ta?`${ts.monthTa} - ${ts.day}, ${taM[mi]} ${d}, ${y}`:`${ts.monthEn}-${ts.day}, ${en[mi]} ${d}, ${y}`;return '—';})();
    const calendarNeutralTimeClass=rootId==='calDaily'?' smv-calendar-neutral-time':'';
    const calendarBrightRedTimeClass=rootId==='calDaily'?' smv-calendar-bright-red-time':'';
    const calendarQuality=(kind,number)=>{
      const n=Number(number);if(!Number.isInteger(n))return '';
      const tag=(tone,en,taText)=>' <small class="smv-calendar-quality-tag '+tone+'">'+(ta?taText:en)+'</small>';
      const auspicious=isGood=>tag(isGood?'is-auspicious':'is-inauspicious',isGood?'Auspicious':'Inauspicious',isGood?'சுபம்':'அசுபம்');
      if(kind==='yoga')return auspicious([2,3,4,5,7,11,14,15,16,18,20,21,22,23,24,25,26].includes(n));
      if(kind==='karana'){const ordinal=n===1||n>=57?1:((n-2)%7)+2;return auspicious([2,3,4,5,6].includes(ordinal));}
      if(kind==='tithi'){
        const base=n>15?n-15:n;
        const isAuspicious=n===15||n!==30&&([2,3,5,7,10,11,13].includes(base)||[6,12].includes(base));
        return auspicious(isAuspicious);
      }
      if(kind==='nakshatra'){
        if([4,5,7,8,12,13,15,17,21,22,27].includes(n))return tag('is-uttama','Excellent','உத்தமம்');
        if([1,14,19,23,24,26].includes(n))return tag('is-madhyama','Moderate','மத்திமம்');
        return tag('is-adhama','Poor','அதமம்');
      }
      return '';
    };
    const dailyRows=[
      [ta?'தேதி':'Date',dailyTamilDate],
      [ta?'சூரிய ராசி':'Sun Sign',fmt(p?.solarSign)], [ta?'சந்திர ராசி':'Moon Sign',fmt(p?.moonSign)], [ta?'வாரம்':'Vara',fmt(p?.vara||'—')],
      [ta?'திதி':'Tithi',`${fmt(p?.tithi?.name||p?.tithi?.group||'')}${calendarPresentation?calendarQuality('tithi',p?.tithi?.number):' · '+fmt(p?.tithi?.half||'')}${calendarPresentation?' · '+fmt(p?.tithi?.half||''):''}${eventRangeHtml(p?.tithi)}`],
      [ta?'நட்சத்திரம்':'Nakshatra',`${fmt(p?.nakshatra?.name)}${calendarPresentation?calendarQuality('nakshatra',p?.nakshatra?.number):''} · ${esc2(p?.nakshatra?.pada||'')}${eventRangeHtml(p?.nakshatra)}`],
      [ta?'யோகம்':'Yoga',`${fmt(p?.yoga?.name||'—')}${calendarPresentation?calendarQuality('yoga',p?.yoga?.number):''}${eventRangeHtml(p?.yoga)}`], [ta?'கரணம்':'Karana',`${fmt(p?.karana?.name||'—')}${calendarPresentation?calendarQuality('karana',p?.karana?.number):''}${eventRangeHtml(p?.karana)}`],
      ...(p?.moonrise!==undefined||p?.moonset!==undefined?[
        [ta?'சந்திர உதயம்':'Moonrise',`<span class="panchang-time-result${calendarNeutralTimeClass}">${esc2(p?.moonrise||'—')}</span>`],
        [ta?'சந்திர அஸ்தமனம்':'Moonset',`<span class="panchang-time-result${calendarNeutralTimeClass}">${esc2(p?.moonset||'—')}</span>`]
      ]:[]),
      [ta?'சூரிய உதயம்':'Sunrise',`<span class="panchang-time-result${calendarNeutralTimeClass}">${esc2(p?.sunrise||'—')}</span>`], [ta?'சூரிய அஸ்தமனம்':'Sunset',`<span class="panchang-time-result${calendarNeutralTimeClass}">${esc2(p?.sunset||'—')}</span>`],
      [ta?'அயனாம்சம்':'Ayanamsa',esc2(formatAyanamsa(p?.ayanamsa))], [ta?'ராகு காலம்':'Rahu Kalam',`<span class="panchang-time-result${calendarBrightRedTimeClass}">${esc2(p?.rahuKalam||'—')}</span>`],
      [ta?'எமகண்டம்':'Yamagandam',`<span class="panchang-time-result${calendarBrightRedTimeClass}">${esc2(p?.yamagandam||'—')}</span>`], [ta?'குளிகை':'Gulikai',`<span class="panchang-time-result${calendarNeutralTimeClass}">${esc2(p?.gulikai||'—')}</span>`],
      [ta?'நல்ல நேரம்':'Nalla Neram',`<span class="nalla-neram-time">${Array.isArray(p?.nallaNeram)?p.nallaNeram.map(esc2).join(' · '):esc2(p?.nallaNeram||'—')}</span>`]
    ];
    const dailyTable=`<div class="adv-table-wrap"><table class="data-table panchang-data-table"><thead><tr><th>${ta?'விவரம்':'Details'}</th><th>${ta?'முடிவு':'Result'}</th></tr></thead><tbody>${dailyRows.map((r,i)=>`<tr${rootId==='calDaily'&&i<=11?' class="smv-calendar-primary-result-row"':''}><td><b>${r[0]}</b></td><td>${r[1]}</td></tr>`).join('')}</tbody></table></div>`;
    const calendarPanchangSlot=calendarPresentation?document.getElementById('calPanchangSource'):null;
    if(calendarPanchangSlot)calendarPanchangSlot.innerHTML=dailyTable;
    let h='';
    if(calendarPresentation)h+='<div class="hora-card" data-smv-screen-only="daily-hora"><h3 class="cal-centered-heading">🕐 '+(ta?'தினசரி ஹோரா':'Daily Hora')+'</h3><div class="hora-section">'+horaHtml+'</div></div>';
    const signIndex=v=>{const en=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];const taR=['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];let i=en.indexOf(String(v));return i>=0?i:taR.indexOf(String(v));};
    const short={Sun:'Su',Moon:'Mo',Mars:'Ma',Mercury:'Me',Jupiter:'Ju',Venus:'Ve',Saturn:'Sa',Rahu:'Ra',Ketu:'Ke',Maandi:'Md','மாந்தி':'மா','சூரியன்':'சூ','சந்திரன்':'சந்','செவ்வாய்':'செ','புதன்':'பு','குரு':'கு','சுக்கிரன்':'சு','சனி':'ச','ராகு':'ரா','கேது':'கே'};
    const bySign=Array.from({length:12},()=>[]); planets.forEach(x=>{const i=signIndex(x.rasi);if(i>=0)bySign[i].push(x);});
    const planetRank={Sun:0,Moon:1,Mars:2,Mercury:3,Jupiter:4,Venus:5,Saturn:6,Rahu:7,Ketu:8,Maandi:9};
    bySign.forEach(list=>list.sort((a,b)=>(planetRank[transitPlanetEn(a.name)]??99)-(planetRank[transitPlanetEn(b.name)]??99)));
    const maxPlanetsPerSign=Math.max(0,...bySign.map(list=>list.length));
    const transitChartDensity=maxPlanetsPerSign>=4?' transit-chart-dense transit-chart-dense-4plus':maxPlanetsPerSign>=3?' transit-chart-dense':'';
    const lagnaIndex=signIndex(t?.lagna?.rasi); const order=[11,0,1,2,10,null,null,3,9,null,null,4,8,7,6,5];
    let transitChart=''; order.forEach((si,pos)=>{if(si===null){if(pos===5)transitChart+=`<div class="south-chart-center">${ta?'கோச்சாரம்':'Transit'}</div>`;return;}const isLagna=si===lagnaIndex;const houseNo=lagnaIndex>=0?((si-lagnaIndex+12)%12)+1:null;const ps=bySign[si].map(x=>{const enName=transitPlanetEn(x.name);const nm=ta?(enName==='Maandi'?'மா':(short[x.name]||short[fmt(x.name)]||esc2(fmt(x.name)))):(short[enName]||esc2(enName));const isCombust=Boolean(x?.combustion??x?.strength?.combustion);const c=isCombust?`<span class="rasi-status-marker status-c">(${calendarPresentation&&ta?'அ':'C'})</span>`:'';const isNode=['Rahu','Ketu'].includes(enName);const isRetrograde=Boolean(x.retrograde||isNode);const r=isRetrograde?`<span class="rasi-status-marker status-r">(${calendarPresentation&&ta?'வ':'R'})</span>`:'';const lon=Number(x.longitude??x.lon??x.degreeLongitude);let deg='';if(Number.isFinite(lon)){const d=((lon%30)+30)%30,dd=Math.floor(d);deg=`<span class="rasi-degree transit-degree">${dd}°</span>`;}else if(x.degree!=null&&String(x.degree).trim()){deg=`<span class="rasi-degree transit-degree">${esc2(x.degree)}</span>`;}return `<div class="planet-line"><span class="planet-glyph"><span class="planet-short">${nm}</span>${c?'<span class="planet-status-slot">'+c+'</span>':''}${r?'<span class="planet-status-slot">'+r+'</span>':''}${deg}</span></div>`;}).join('');const transitPlanetCount=bySign[si].length;const compactPlanetCell=transitPlanetCount>=3;transitChart+=`<div class="south-rasi-cell${compactPlanetCell?' south-rasi-cell-compact smv-chart-cell-compact':''}" data-transit-planet-count="${transitPlanetCount}" data-chart-planet-count="${transitPlanetCount}"><div class="dynamic-rasi-number">${isLagna?'':(houseNo??'')}</div><div class="transit-cell-planets${compactPlanetCell?' transit-cell-planets-compact':''}">${isLagna?'<div class="planet-line transit-lagna-line"><span class="planet-glyph"><span class="planet-short" data-transit-lagna="true">'+(document.documentElement.lang==='ta'?'ல':'As')+'</span></span></div>':''}${ps}</div></div>`;});
    const dms=v=>{const n=Number(v);if(!Number.isFinite(n))return esc2(v??'—');let d=((n%30)+30)%30,dd=Math.floor(d),mf=(d-dd)*60,mm=Math.floor(mf),ss=Math.round((mf-mm)*60);if(ss>=60){ss=0;mm+=1}if(mm>=60){mm=0;dd=(dd+1)%30}return `${String(dd).padStart(2,'0')}° ${String(mm).padStart(2,'0')}′ ${String(ss).padStart(2,'0')}″`;};
    const transitRows=[];
    if(t?.lagna){const ll=Number(t.lagna.longitude??t.lagna.lon??t.lagna.degreeLongitude??t.lagna.degree);transitRows.push({rank:-1,name:ta?'லக்னம்':'Ascendant',rasi:transitRasiEn(t.lagna.rasi),degree:dms(ll),nak:transitNakEn(t.lagna.nakshatra?.name||t.lagna.nakshatra),pada:t.lagna.nakshatra?.pada||t.lagna.pada||'—'});}
    planets.forEach(x=>{const enName=transitPlanetEn(x.name);const isNode=['Rahu','Ketu'].includes(enName);const isRetrograde=Boolean(x.retrograde||isNode);const isCombust=Boolean(x?.combustion??x?.strength?.combustion);const lon=Number(x.longitude??x.lon??x.degreeLongitude??x.degree);const enRasi=transitRasiEn(x.rasi);const rawNak=x.nakshatra?.name||x.nakshatra||'—';const enNak=transitNakEn(rawNak);const fullPlanetTamil={Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது',Maandi:'மாந்தி'};const planetLabel=ta?(fullPlanetTamil[enName]||String(x.name||enName)):enName;const combustionMarker=calendarPresentation&&isCombust?(ta?'(அ)':'(C)'):'';const retroMarker=isRetrograde?(calendarPresentation&&ta?'(வ)':'(R)'):'';const name=calendarPresentation?planetLabel+combustionMarker+retroMarker:planetLabel+retroMarker;transitRows.push({rank:planetRank[enName]??99,name,rasi:enRasi,degree:dms(lon),nak:enNak,pada:x.nakshatra?.pada||x.pada||'—',status:isRetrograde?'Retrograde':'Direct'});});
    transitRows.sort((a,b)=>a.rank-b.rank);
    const transitHeaderCells=calendarPresentation?`<th>${ta?'கிரகங்கள்':'Planets'}</th><th>${ta?'ராசி':'Rasi'}</th><th>${ta?'பாகை':'Degree'}</th><th>${ta?'நட்சத்திரம்':'Nakshatra'}</th><th>${ta?'பாதம்':'Pada'}</th>`:'<th>Planet</th><th>Rasi</th><th>Degree</th><th>Nakshatra</th><th>Pada</th><th>Status</th>';
    const transitBodyRows=transitRows.map(r=>`<tr><td><b>${esc2(r.name)}</b></td><td>${esc2(r.rasi)}</td><td class="transit-table-degree${rootId==='calDaily'?' smv-calendar-degree-normal':''}">${r.degree}</td><td>${esc2(r.nak)}</td><td>${esc2(r.pada)}</td>${calendarPresentation?'':`<td>${esc2(r.status||'—')}</td>`}</tr>`).join('');
    const transitTable=`<section class="transit-table-card"><h3 class="cal-centered-heading">🪐 ${ta?'கோச்சார கிரக நிலைகள்':'Transit Planetary Positions'}</h3><div class="adv-scroll"><table class="data-table transit-position-table"><thead><tr>${transitHeaderCells}</tr></thead><tbody>${transitBodyRows}</tbody></table></div></section>`;
    h+=`<div class="${calendarPresentation?'transit-card':'card transit-card'}"><h3 class="cal-centered-heading">🪐 ${ta?'கோச்சாரக் கட்டம்':'Transit Chart'}</h3><div class="south-indian-chart transit-chart${transitChartDensity}">${transitChart}</div><p class="small">${calendarPresentation&&ta?'கோச்சார தேதி/நேரம்:':ta?'Transit தேதி/நேரம்:':'Transit date/time:'} ${esc2(t?.requested?.date||'')} ${esc2(t?.requested?.time||'')}</p>${transitTable}</div></div>`;
    // IMPORTANT: replace the slot instead of appending. The Daily Panchang
    // response can arrive before Transit; appending both versions created
    // duplicate Daily Panchang / Planetary Transit cards on mobile.
    box.innerHTML=h;
    // Calendar Daily Panchang is integrated from its hidden source slot; Daily Hora
    // is rendered only for Calendar. Keep Transit before Vimsottari Dasa in both reports.
    const reportHost=box.closest('.horoscope-result')||box.parentElement;
    const transitTarget=reportHost?.querySelector?.('.transit-before-vimsottari');
    const transitCard=box.querySelector('.transit-card');
    if(transitTarget&&transitCard) transitTarget.replaceChildren(transitCard);
  }
  // V2.1 FIX: expose advanced loader because the English horoscope module runs in a separate IIFE.
 /* ============================================================
   SMV ASTRO — KOTA CHAKRA NAME SOUND / NAME NAKSHATRA
   ENGLISH + TAMIL NAME SUPPORT
   Surgical patch — does not replace existing calculations
   ============================================================ */

(function(){

  const SMV_KOTA_NAKSHATRAS = [
    {
      en:"Ashwini", ta:"அசுவினி",
      sounds:["Chu","Che","Cho","La"],
      taSounds:["சு","சே","சோ","லா"]
    },
    {
      en:"Bharani", ta:"பரணி",
      sounds:["Li","Lu","Le","Lo"],
      taSounds:["லி","லு","லே","லோ"]
    },
    {
      en:"Krittika", ta:"கார்த்திகை",
      sounds:["A","E","U","Ae"],
      taSounds:["அ","ஈ","உ","ஏ"]
    },
    {
      en:"Rohini", ta:"ரோகிணி",
      sounds:["O","Va","Vi","Vu"],
      taSounds:["ஓ","வா","வி","வு"]
    },
    {
      en:"Mrigashira", ta:"மிருகசீரிடம்",
      sounds:["Ve","Vo","Ka","Ki"],
      taSounds:["வே","வோ","கா","கி"]
    },
    {
      en:"Ardra", ta:"திருவாதிரை",
      sounds:["Ku","Gha","Nga","Chha"],
      taSounds:["கு","க","ங","ச"]
    },
    {
      en:"Punarvasu", ta:"புனர்பூசம்",
      sounds:["Ke","Ko","Ha","Hi"],
      taSounds:["கே","கோ","ஹ","ஹி"]
    },
    {
      en:"Pushya", ta:"பூசம்",
      sounds:["Hu","He","Ho","Da"],
      taSounds:["ஹு","ஹே","ஹோ","ட"]
    },
    {
      en:"Ashlesha", ta:"ஆயில்யம்",
      sounds:["Di","Du","De","Do"],
      taSounds:["டி","டு","டே","டோ"]
    },
    {
      en:"Magha", ta:"மகம்",
      sounds:["Ma","Mi","Mu","Me"],
      taSounds:["மா","மி","மு","மே"]
    },
    {
      en:"Purva Phalguni", ta:"பூரம்",
      sounds:["Mo","Ta","Ti","Tu"],
      taSounds:["மோ","ட","டி","டு"]
    },
    {
      en:"Uttara Phalguni", ta:"உத்திரம்",
      sounds:["Te","To","Pa","Pi"],
      taSounds:["தே","தோ","பா","பி"]
    },
    {
      en:"Hasta", ta:"ஹஸ்தம்",
      sounds:["Pu","Sha","Na","Tha"],
      taSounds:["பு","ஷ","ண","த"]
    },
    {
      en:"Chitra", ta:"சித்திரை",
      sounds:["Pe","Po","Ra","Ri"],
      taSounds:["பே","போ","ரா","ரி"]
    },
    {
      en:"Swati", ta:"சுவாதி",
      sounds:["Ru","Re","Ro","Ta"],
      taSounds:["ரு","ரே","ரோ","த"]
    },
    {
      en:"Vishakha", ta:"விசாகம்",
      sounds:["Ti","Tu","Te","To"],
      taSounds:["தி","து","தே","தோ"]
    },
    {
      en:"Anuradha", ta:"அனுஷம்",
      sounds:["Na","Ni","Nu","Ne"],
      taSounds:["நா","நி","நு","நே"]
    },
    {
      en:"Jyeshtha", ta:"கேட்டை",
      sounds:["No","Ya","Yi","Yu"],
      taSounds:["நோ","ய","யி","யு"]
    },
    {
      en:"Mula", ta:"மூலம்",
      sounds:["Ye","Yo","Ba","Bi"],
      taSounds:["யே","யோ","ப","பி"]
    },
    {
      en:"Purva Ashadha", ta:"பூராடம்",
      sounds:["Bu","Dha","Bha","Da"],
      taSounds:["பு","த","ப","த"]
    },
    {
      en:"Uttara Ashadha", ta:"உத்திராடம்",
      sounds:["Be","Bo","Ja","Ji"],
      taSounds:["பே","போ","ஜ","ஜி"]
    },
    {
      en:"Shravana", ta:"திருவோணம்",
      sounds:["Ju","Je","Jo","Gha"],
      taSounds:["ஜு","ஜே","ஜோ","க"]
    },
    {
      en:"Dhanishtha", ta:"அவிட்டம்",
      sounds:["Ga","Gi","Gu","Ge"],
      taSounds:["க","கி","கு","கே"]
    },
    {
      en:"Shatabhisha", ta:"சதயம்",
      sounds:["Go","Sa","Si","Su"],
      taSounds:["கோ","ச","சி","சு"]
    },
    {
      en:"Purva Bhadrapada", ta:"பூரட்டாதி",
      sounds:["Se","So","Da","Di"],
      taSounds:["சே","சோ","த","தி"]
    },
    {
      en:"Uttara Bhadrapada", ta:"உத்திரட்டாதி",
      sounds:["Du","Tha","Jha","Na"],
      taSounds:["து","த","ஜ","ந"]
    },
    {
      en:"Revati", ta:"ரேவதி",
      sounds:["De","Do","Cha","Chi"],
      taSounds:["தே","தோ","ச","சி"]
    }
  ];

  /* ------------------------------------------------------------
     Normalise English names
     ------------------------------------------------------------ */
  function smvKotaEnglishName(v){

    return String(v || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g,"")
      .toLowerCase()
      .replace(/[^a-z]/g,"");
  }

  /* ------------------------------------------------------------
     Normalise Tamil names
     Keep Tamil Unicode characters.
     ------------------------------------------------------------ */
  function smvKotaTamilName(v){

    return String(v || "")
      .normalize("NFC")
      .replace(/[\u200C\u200D\uFEFF]/g,"")
      .replace(/\s+/g,"")
      .trim();
  }

  /* ------------------------------------------------------------
     Tamil → comparable phonetic form

     This is intentionally conservative.
     We don't modify the customer's original name.
     ------------------------------------------------------------ */
  function smvKotaTamilPhonetic(v){

    let s=smvKotaTamilName(v);

    const map=[
      ["க்ஷ","ksha"],
      ["ஸ்ரீ","sri"],
      ["ஸ","sa"],
      ["ஷ","sha"],
      ["ஜ","ja"],
      ["ஹ","ha"],
      ["ற","ra"],
      ["ள","la"],
      ["ழ","la"],
      ["ண","na"],
      ["ங","nga"],
      ["ஞ","nya"],
      ["ந","na"],
      ["ன","na"],
      ["ம","ma"],
      ["ப","pa"],
      ["வ","va"],
      ["ய","ya"],
      ["ர","ra"],
      ["ல","la"],
      ["ச","cha"],
      ["க","ka"],
      ["ட","ta"],
      ["த","tha"],
      ["அ","a"],
      ["ஆ","aa"],
      ["இ","i"],
      ["ஈ","ee"],
      ["உ","u"],
      ["ஊ","oo"],
      ["எ","e"],
      ["ஏ","ae"],
      ["ஐ","ai"],
      ["ஒ","o"],
      ["ஓ","oo"],
      ["ஔ","au"]
    ];

    for(const [a,b] of map){
      s=s.replaceAll(a,b);
    }

    return s.toLowerCase();
  }

  /* ------------------------------------------------------------
     Remove common English pronunciation differences.
     ------------------------------------------------------------ */
  function smvKotaEnglishPhonetic(v){

    let s=smvKotaEnglishName(v);

    const replacements=[
      ["sh","sha"],
      ["sch","sha"],
      ["ch","cha"],
      ["th","tha"],
      ["dh","dha"],
      ["ph","pha"],
      ["bh","bha"],
      ["kh","kha"],
      ["gh","gha"],
      ["j","ja"],
      ["c","k"],
      ["q","k"],
      ["x","ks"],
      ["w","v"]
    ];

    for(const [a,b] of replacements){
      s=s.replaceAll(a,b);
    }

    return s;
  }

  /* ------------------------------------------------------------
     Match name against traditional Nakshatra pada sounds.
     ------------------------------------------------------------ */
  function smvKotaFindNameNakshatra(name){

    const original=String(name || "").trim();

    if(!original){
      return {
        name:original,
        initial:"",
        nakshatra:"",
        nakshatraTamil:"",
        pada:null,
        sound:"",
        tamilSound:"",
        matchType:"No name"
      };
    }

    const isTamil=/[\u0B80-\u0BFF]/.test(original);

    const normalized=isTamil
      ? smvKotaTamilName(original)
      : smvKotaEnglishName(original);

    const phonetic=isTamil
      ? smvKotaTamilPhonetic(original)
      : smvKotaEnglishPhonetic(original);

    let best=null;

    for(const nak of SMV_KOTA_NAKSHATRAS){

      for(let p=0;p<4;p++){

        const enSound=nak.sounds[p].toLowerCase();
        const taSound=nak.taSounds[p];

        let matched=false;

        if(isTamil){

          const ts=smvKotaTamilName(original);

          matched=
            ts.startsWith(taSound) ||
            phonetic.startsWith(
              smvKotaEnglishPhonetic(enSound)
            );

        }else{

          const en=smvKotaEnglishName(original);

          matched=
            en.startsWith(enSound) ||
            phonetic.startsWith(
              smvKotaEnglishPhonetic(enSound)
            );

        }

        if(matched){

          best={
            name:original,
            initial:original.trim().slice(0,1),
            nakshatra:nak.en,
            nakshatraTamil:nak.ta,
            pada:p+1,
            sound:nak.sounds[p],
            tamilSound:nak.taSounds[p],
            matchType:isTamil
              ? "Tamil name sound"
              : "English name sound"
          };

          return best;
        }
      }
    }

    /* ----------------------------------------------------------
       Safe first-letter fallback.
       This prevents the Kota section from remaining blank when
       a modern spelling is not an exact traditional syllable.
       ---------------------------------------------------------- */

    const first=isTamil
      ? smvKotaTamilPhonetic(original)
      : smvKotaEnglishPhonetic(original);

    const fallbackGroups=[
      [["a","e","u","ae"],0],
      [["ka","ki","ku","ke","k"],4],
      [["ga","gi","gu","ge","go"],22],
      [["ma","mi","mu","me","mo"],9],
      [["na","ni","nu","ne","no"],16],
      [["pa","pi","pu","pe","po"],11],
      [["ra","ri","ru","re","ro"],13],
      [["sa","si","su","se","so"],23],
      [["ta","ti","tu","te","to"],15],
      [["va","vi","vu","ve","vo"],3],
      [["ya","yi","yu","ye","yo"],17],
      [["la","li","lu","le","lo"],1]
    ];

    for(const [sounds,index] of fallbackGroups){

      for(let p=0;p<sounds.length;p++){

        if(first.startsWith(sounds[p])){

          const nak=SMV_KOTA_NAKSHATRAS[index];

          return {
            name:original,
            initial:original.trim().slice(0,1),
            nakshatra:nak.en,
            nakshatraTamil:nak.ta,
            pada:p+1,
            sound:nak.sounds[p],
            tamilSound:nak.taSounds[p],
            matchType:isTamil
              ? "Tamil phonetic match"
              : "English phonetic match"
          };
        }
      }
    }

    return {
      name:original,
      initial:original.trim().slice(0,1),
      nakshatra:"",
      nakshatraTamil:"",
      pada:null,
      sound:"",
      tamilSound:"",
      matchType:"No traditional syllable match"
    };
  }

  /* ------------------------------------------------------------
     PUBLIC helper
     ------------------------------------------------------------ */
  window.__smvKotaNameNakshatra=smvKotaFindNameNakshatra;

  /* ------------------------------------------------------------
     Merge calculated name information into existing Kota data.

     IMPORTANT:
     Existing backend Kota values are preserved when available.
     We only fill missing/incorrect name fields.
     ------------------------------------------------------------ */
  window.__smvApplyKotaNameCalculation=function(data,name,lang){

    try{

      if(!data || typeof data!=="object"){
        return data;
      }

      const original=String(
        name ??
        data?.kota?.nativeName ??
        ""
      ).trim();

      if(!original){
        return data;
      }

      const result=smvKotaFindNameNakshatra(original);

      data.kota=data.kota || {};

      /* Keep customer's original name */
      data.kota.nativeName=original;

      /* Always update name input-derived fields */
      data.kota.nameInitial=result.initial || "";

      data.kota.nameNakshatra=
        lang==="ta"
          ? (result.nakshatraTamil || result.nakshatra || "")
          : (result.nakshatra || "");

      data.kota.nameNakshatraPada=
        result.pada ?? null;

      data.kota.nameSyllable=
        lang==="ta"
          ? (result.tamilSound || result.sound || "")
          : (result.sound || "");

      data.kota.nameSound=
        lang==="ta"
          ? (result.tamilSound || result.sound || "")
          : (result.sound || "");

      data.kota.nameMatchType=result.matchType || "";

      /*
       * Do not change Janma Nakshatra.
       * It comes from birth Moon calculation.
       */
      return data;

    }catch(err){

      console.warn(
        "SMV Kota name calculation:",
        err
      );

      return data;
    }
  };

})();
  window.__smvLoadAdvancedAstrology=loadAdvancedAstrology;


  async function generate(loadAdvanced=true,fullReportLaunch=false){
    const date=$('tamilDob')?.value||'', time=$('tamilTob')?.value||'';
    const lat=$('tamilLat')?.value||'', lon=$('tamilLon')?.value||'';
    if(!date||!time){alert('பிறந்த தேதியை DD/MM/YYYY வடிவிலும், நேரத்தை hh:mm:ss வடிவிலும் உள்ளிட்டு AM அல்லது PM தேர்வு செய்யவும்.');return;}
   const placeValue=String($('tamilBirthPlace')?.value||'').trim(),currentWork=String($('tamilCurrentWork')?.value||'').trim(),maritalStatus=String($('tamilMaritalStatus')?.value||'').trim(),currentResidence=String($('tamilCurrentResidence')?.value||'').trim();
   const birthGender=String(document.querySelector('input[name="tamilBirthGender"]:checked')?.value||'').trim();
   if(!['male','female'].includes(birthGender)){alert('பாலினத்தைத் தேர்வு செய்யவும்.');return;}

if(!placeValue){
  alert('பிறந்த இடத்தை உள்ளிடவும்.');
  return;
}

if(lat===''||lon===''){
  alert('Location பட்டியலில் இடம் கிடைக்கவில்லை என்றால், Place of Birth, Latitude மற்றும் Longitude-ஐ கைமுறையாக உள்ளிடவும்.');
  return;
      }
    if(window.__smvHoroscopeGenerating) return;
    window.__smvHoroscopeGenerating=true;
    const generationId=(window.__smvHoroscopeGenerationId=Number(window.__smvHoroscopeGenerationId||0)+1);
    const btn=$('generateTamilHoroscope');
    const resultBox=$('tamilHoroscopeResult');
    // FINAL HOROSCOPE RELEASE RULE: while calculating, keep the entire horoscope
    // result (chart + all advanced/new features) hidden. Only the Create Horoscope
    // button shows the loading state. Nothing is revealed until every calculation
    // in the advanced batch has completed.
    if(resultBox){
      resultBox.classList.add('hidden');
      resultBox.setAttribute('aria-busy','true');
      resultBox.innerHTML='';
    }
    if(btn){btn.disabled=true;btn.textContent='⏳ ஜாதகம் உருவாக்கப்படுகிறது…';}
    let progress=$('tamilHoroscopeProgress'); if(!progress&&btn){progress=document.createElement('div');progress.id='tamilHoroscopeProgress';progress.className='smv-horoscope-progress';progress.innerHTML='<span class="spin"></span><span>ஜாதகம் உருவாக்கப்படுகிறது…<br>அனைத்து கணக்கீடுகளும் தயார் செய்யப்படுகின்றன…</span>';btn.insertAdjacentElement('afterend',progress);}
    try{
      // Let the browser paint the progress indicator before the calculation task.
      await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
      // Native mobile time inputs normally return HH:mm (for example 22:05 for 10:05 PM).
      // Normalize legacy minute-only values, but pass HH:mm:ss to every birth calculation.
      function normalizeHoroscopeTime(value){
        const s=String(value||'').trim();
        if(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/.test(s))return s;
        if(/^([01]\d|2[0-3]):([0-5]\d)$/.test(s))return s+':00';
        return '';
      }
      const normalizedTime=normalizeHoroscopeTime(time);
      if(!normalizedTime) throw new Error('பிறந்த நேரத்தை hh:mm:ss வடிவில் உள்ளிட்டு AM அல்லது PM தேர்வு செய்யவும்.');
      let zone=String($('tamilBirthTimezone')?.value||$('tamilBirthPlace')?.dataset.timezone||'').trim();
      if(!zone&&$('tamilBirthPlace')?.dataset.timezoneSource==='unverified')throw new Error('GeoNames நேர மண்டலம் உறுதியாகவில்லை. சரியான IANA timezone-ஐ உள்ளிடவும்.');
      if(typeof window.__smvResolveBirthUtcOffsetMinutes!=='function')throw new Error('Birth UTC-offset resolver is not ready. Reload the Horoscope page.');
      const offsetResult=await window.__smvResolveBirthUtcOffsetMinutes(zone,date,normalizedTime,'tamil');
      zone=offsetResult.timezone||zone;
      const historicalOffset=offsetResult.minutes;
      window.__smvSetBirthUtcOffsetFields?.(historicalOffset,{manual:offsetResult.manual});
      const {localizeTamilText}=await import('./offline/places/tamil-transliteration.mjs');
      for(const [sourceId,targetId] of [['tamilAstroName','englishAstroName'],['tamilBirthVillage','englishBirthVillage'],['tamilMotherName','englishMotherName'],['tamilFatherName','englishFatherName']]){
        const source=document.getElementById(sourceId),target=document.getElementById(targetId);
        if(source&&target)target.value=localizeTamilText(source.value,'en');
      }
      const tamilPlace=$('tamilBirthPlace');
      window.__smvSetReportContext?.('advanced_analysis',{date,time:normalizedTime,lat,lon,birthPlace:placeValue,currentWork,maritalStatus,currentResidence,utcOffsetMinutes:requiredBirthUtcOffsetMinutes(),utcOffsetManual:offsetResult.manual,language:getHoroscopeLang(),gender:birthGender,name:String($('tamilAstroName')?.value||'').trim(),village:String($('tamilBirthVillage')?.value||'').trim(),motherName:String($('tamilMotherName')?.value||'').trim(),fatherName:String($('tamilFatherName')?.value||'').trim(),placeName:String(tamilPlace?.dataset?.name||''),district:String(tamilPlace?.dataset?.admin2||''),state:String(tamilPlace?.dataset?.admin1||''),country:String(tamilPlace?.dataset?.country||''),timezone:zone});
      // Core pass needs only the natal chart. Advanced/Tajaka/Panchang/Transit/Dasa
      // are calculated once later, after access/gating is resolved.
      await window.SMVEngineReady;const core=await window.SMVOffline.full({date,time:normalizedTime,lat:Number(lat),lon:Number(lon),height:0,utcOffsetMinutes:requiredBirthUtcOffsetMinutes(),houseSystem:'S',language:'ta',name:($('tamilAstroName')?.value||'').trim(),basicOnly:true});const d=core.chart;if(!d)throw new Error(core?.error||'Calculation failed');
      // Render the core horoscope into the hidden result container first.
      render(d);
      // Apply the selected chart layout and Tamil Roman Bhava labels to every
      // generated result, including basic-only reports without smv:report-ready.
      window.SMVChartPresentationV342?.apply(resultBox);
      if(resultBox)resultBox.__smvBirthChart=d;
      const advRoot=$('tamilAdvancedAstrology');
      if(loadAdvanced && advRoot && typeof window.__smvLoadAdvancedAstrology==='function'){
        const runAdvancedAfterAccess=async()=>{
          resultBox?.classList.add('hidden');
          resultBox?.setAttribute('aria-busy','true');
          advRoot.innerHTML='';
          await window.__smvLoadAdvancedAstrology({date,time:normalizedTime,lat,lon,lang:getHoroscopeLang(),rootId:'tamilAdvancedAstrology',name:($('tamilAstroName')?.value||'').trim(),chart:d,generationId,birthPlace:placeValue,currentWork,maritalStatus,currentResidence});
          resultBox?.classList.remove('hidden');
          resultBox?.setAttribute('aria-busy','false');
          window.dispatchEvent(new CustomEvent('smv:report-ready',{detail:{
            feature:'advanced_analysis',
            root:resultBox,
            generationLanguage:getHoroscopeLang(),
            birthIdentity:window.__smvGetReportContext?.('advanced_analysis'),
            name:($('tamilAstroName')?.value||'Horoscope').trim(),
            calculation:window.__smvLastFullReport||d
          }}));
        };
        if(typeof window.__smvRequireHoroscopeFeatureAccess!=='function')
          throw new Error('Horoscope payment policy is not ready. Please reload the page.');
        window.__smvPaidFullReportLaunch=fullReportLaunch===true;
        const allowed=await window.__smvRequireHoroscopeFeatureAccess('advanced_analysis',advRoot,runAdvancedAfterAccess);
        window.__smvPaidFullReportLaunch=false;
        if(allowed)await runAdvancedAfterAccess();
      }
      // SINGLE RELEASE: chart + all new features become visible together.
      if(resultBox){
        resultBox.classList.remove('hidden');
        resultBox.setAttribute('aria-busy','false');
        requestAnimationFrame(()=>resultBox.scrollIntoView({behavior:'auto',block:'start'}));
      }
      return d;
    }catch(e){
      if(e?.name==='AbortError') alert('Horoscope calculation timed out after 120 seconds. Please check the Render server and try again.');
      else alert(e?.message||String(e));
    }
    finally{
      if(resultBox) resultBox.setAttribute('aria-busy','false');
      if(btn){btn.disabled=false;btn.textContent=window.__smvAdminPaidQuickMode?'அடிப்படை ஜாதகம் கணிக்க':'தமிழில் ஜாதகம் உருவாக்குக';} if(progress) progress.remove();
      window.__smvHoroscopeGenerating=false;
      window.__smvPaidFullReportLaunch=false;
    }
  }
  $('generateTamilHoroscope')?.addEventListener('click',()=>{
    const button=$('generateTamilHoroscope');
    const fullReportLaunch=button?.dataset.smvFullReportLaunch==='1';
    if(button)delete button.dataset.smvFullReportLaunch;
    try{localStorage.setItem('smvLanguage','ta');}catch(_e){}
    $('englishHoroscopeResult')?.classList.add('hidden');
    if($('englishHoroscopeResult'))$('englishHoroscopeResult').innerHTML='';
    generate(true,fullReportLaunch);
  });
  $('clearTamilHoroscope')?.addEventListener('click',()=>{['tamilAstroName','tamilBirthVillage','tamilMotherName','tamilFatherName','tamilBirthUtcOffsetDisplay','tamilDob','tamilTob','tamilDobDisplay','tamilTobClock','tamilBirthPlace','tamilBirthTimezone','tamilNakshatra','tamilLat','tamilLon','tamilCurrentResidence'].forEach(id=>{if($(id))$(id).value='';});if($('tamilTobMeridiem'))$('tamilTobMeridiem').value='AM';document.querySelectorAll('input[name="tamilBirthGender"]').forEach(input=>{input.checked=false;});if($('tamilBirthPlace')){const p=$('tamilBirthPlace');p.dataset.locationSelected='0';p.dataset.latitude='';p.dataset.longitude='';p.dataset.name='';p.dataset.admin2='';p.dataset.admin1='';p.dataset.country='';p.dataset.timezone='';p.dataset.timezoneSource='';}if($('tamilRasi'))$('tamilRasi').value='மேஷம்';if($('tamilCurrentWork'))$('tamilCurrentWork').value='';if($('tamilMaritalStatus'))$('tamilMaritalStatus').value='';if($('tamilHoroscopeResult')){$('tamilHoroscopeResult').classList.add('hidden');$('tamilHoroscopeResult').innerHTML='';}if($('englishHoroscopeResult')){$('englishHoroscopeResult').classList.add('hidden');$('englishHoroscopeResult').innerHTML='';}});
  // V149: expose horoscope helpers so the separate English section can safely
  // reuse the renderer without relying on JavaScript lexical scope from another IIFE.
  window.__smvHoroscopeEnglishDictionary = EN;
  window.__smvApplyEnglishToHoroscope = applyEnglishToHoroscope;
  window.__smvBindHoroscopeInteractions = bindHoroscopeInteractions;
  window.__smvGenerateHoroscopeEngine=generate;
  window.__smvRenderCachedCore=render;
  window.__smvRenderBasicSnapshot=async(data,root,lang,birth)=>{const {buildSubhaJanana}=await import('./subha-janana.mjs');const birthMetadata=window.__smvGetReportContext?.('advanced_analysis')||{};const subha=await buildSubhaJanana(data.birthPanchang,root.__smvBirthChart||{},{...birthMetadata,...birth},lang);const slot=root.querySelector('#birthTimePanchangSlot');if(slot)slot.innerHTML=await renderBirthTimePanchang(data.birthPanchang,lang,birth.date,birth.time,subha,birthMetadata.name||birth.name);const tr=root.querySelector('.daily-transit-panchang-slot');if(tr)renderTransitPanchang(data.transit,data.dailyPanchang,lang,tr.id);};
})();
