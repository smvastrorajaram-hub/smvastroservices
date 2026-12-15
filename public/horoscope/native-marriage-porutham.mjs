/* SMV HOROSCOPE native Marriage Matching - Nakshatra / Tamil Porutham.
   The tables and rules below are copied verbatim from public/horoscope/marriage-matching.js
   (the website Marriage Matching page) so the Android result is identical to the website.
   test/native-marriage-matching.test.mjs re-checks every table against that source file.
   This module is calculation-only: no screen, storage or network code. */

const P={Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது'};
const SIGNS_EN=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const SIGNS_TA=['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];
const LORD=[P.Mars,P.Venus,P.Mercury,P.Moon,P.Sun,P.Mercury,P.Venus,P.Mars,P.Jupiter,P.Saturn,P.Saturn,P.Jupiter];
const OWN={ [P.Sun]:[4],[P.Moon]:[3],[P.Mars]:[0,7],[P.Mercury]:[2,5],[P.Jupiter]:[8,11],[P.Venus]:[1,6],[P.Saturn]:[9,10] };
const EXALT={ [P.Sun]:0,[P.Moon]:1,[P.Mars]:9,[P.Mercury]:5,[P.Jupiter]:3,[P.Venus]:11,[P.Saturn]:6 };
const DEBIL={ [P.Sun]:6,[P.Moon]:7,[P.Mars]:3,[P.Mercury]:11,[P.Jupiter]:9,[P.Venus]:5,[P.Saturn]:0 };
const KUJA=new Set([1,2,4,7,8,12]);
const STARS=['அசுவினி','பரணி','கார்த்திகை','ரோகிணி','மிருகசீரிடம்','திருவாதிரை','புனர்பூசம்','பூசம்','ஆயில்யம்','மகம்','பூரம்','உத்திரம்','ஹஸ்தம்','சித்திரை','சுவாதி','விசாகம்','அனுஷம்','கேட்டை','மூலம்','பூராடம்','உத்திராடம்','திருவோணம்','அவிட்டம்','சதயம்','பூரட்டாதி','உத்திரட்டாதி','ரேவதி'];
const GANA=['D','M','R','M','D','M','D','D','R','R','M','M','D','R','D','R','D','R','R','M','M','D','R','R','M','M','D'],NADI=['Adi','Madhya','Antya','Antya','Madhya','Adi','Adi','Madhya','Antya','Antya','Madhya','Adi','Adi','Madhya','Antya','Antya','Madhya','Adi','Adi','Madhya','Antya','Antya','Madhya','Adi','Adi','Madhya','Antya'];
const RAJJU=['P','O','N','K','S','K','N','O','P','P','O','N','K','S','K','N','O','P','P','O','N','K','S','K','N','O','P'];
const RAJJU_DIR=['A','A','A','A','S','V','V','V','V','A','A','A','A','S','V','V','V','V','A','A','A','A','S','V','V','V','V'];
const YONI=['Horse','Elephant','Sheep','Serpent','Serpent','Dog','Cat','Sheep','Cat','Rat','Rat','Cow','Buffalo','Tiger','Buffalo','Tiger','Deer','Deer','Dog','Monkey','Mongoose','Monkey','Lion','Horse','Lion','Cow','Elephant'];
const YONI_TA=['குதிரை','யானை','ஆடு','பாம்பு','பாம்பு','நாய்','பூனை','ஆடு','பூனை','எலி','எலி','பசு','எருமை','புலி','எருமை','புலி','மான்','மான்','நாய்','குரங்கு','கீரி','குரங்கு','சிங்கம்','குதிரை','சிங்கம்','பசு','யானை'];
const YONI_ENEMY=new Set(['Horse|Buffalo','Elephant|Lion','Sheep|Monkey','Sheep|Dog','Serpent|Mongoose','Cat|Rat','Cow|Tiger','Deer|Dog'].map(x=>x.split('|').sort().join('|')));
const RAJJU_NAME={P:['Pada','பாத'],O:['Ooru','ஊரு'],N:['Nabhi','நாபி'],K:['Kanta','கண்ட'],S:['Siro','சிரசு']};
const VEDHA=new Set(['0-17','1-16','2-15','3-14','4-13','4-22','13-22','5-21','6-20','7-19','8-18','9-26','10-25','11-24','12-23']);
const VASYA=[[4,7],[3,6],[5],[7,8],[6],[2,11],[9],[3,5],[11],[10,0],[0],[9]];
function naturalFriend(a,b){if(a===b)return true;const f={"சூரியன்":["சந்திரன்","செவ்வாய்","குரு"],"சந்திரன்":["சூரியன்","புதன்"],"செவ்வாய்":["சூரியன்","சந்திரன்","குரு"],"புதன்":["சூரியன்","சுக்கிரன்"],"குரு":["சூரியன்","சந்திரன்","செவ்வாய்"],"சுக்கிரன்":["புதன்","சனி"],"சனி":["புதன்","சுக்கிரன்"]};return (f[a]||[]).includes(b)}
const MM_STARS_EN=['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishta','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
const mmManualValid=(rasi,star)=>{if(rasi===''||star===''||rasi==null||star==null)return false;const r=Number(rasi),n=Number(star);if(!Number.isInteger(r)||r<0||r>11||!Number.isInteger(n)||n<0||n>26)return false;return Math.min((r+1)*30,(n+1)*360/27)-Math.max(r*30,n*360/27)>1e-7;};
const MM_V216_PORUTHAM=[
['Dina / Tara','தினம் / தாரா','daily adjustment, wellbeing and the ease with which ordinary life rhythm is shared','அன்றாட ஒத்திசைவு, உடல்/மன நிம்மதி மற்றும் தினசரி வாழ்க்கை ஓட்டத்தை பகிரும் எளிமை'],
['Gana','கணம்','temperament, instinctive behaviour and how two people react when pressured','குணநிலை, இயல்பான நடத்தை மற்றும் அழுத்தத்தில் இருவரும் எப்படி எதிர்வினை செய்கிறார்கள்'],
['Mahendra','மகேந்திரம்','growth, protection and the traditional idea of continuity and mutual development','வளர்ச்சி, பாதுகாப்பு மற்றும் பரஸ்பர முன்னேற்றம்/தொடர்ச்சி பற்றிய பாரம்பரிய சுட்டி'],
['Sthree Deergha','ஸ்திரீ தீர்க்கம்','traditional wellbeing and the capacity for the bride’s life rhythm to settle into the marriage','பெண் வாழ்க்கை ஓட்டம் திருமணத்தில் நிலைபெறுதல் மற்றும் பாரம்பரிய நலச் சுட்டி'],
['Yoni','யோனி','physical instinct, attraction, private comfort and the style of intimate responsiveness','உடல் ஈர்ப்பு, இயல்பான நெருக்கம், தனிப்பட்ட வசதி மற்றும் தாம்பத்ய எதிர்வினை முறை'],
['Rasi','ராசி','Moon-sign relationship, emotional rhythm, family habit and the way daily expectations meet','சந்திர ராசி உறவு, உணர்ச்சி ஓட்டம், குடும்ப பழக்கம் மற்றும் தினசரி எதிர்பார்ப்புகள் சந்திக்கும் விதம்'],
['Rasi Lord','ராசி அதிபதி','how the two Moon-sign rulers cooperate or compete, modifying emotional compatibility','இரு சந்திர ராசி அதிபதிகள் ஒத்துழைக்கிறார்களா/மோதுகிறார்களா என்பதன் மூலம் உணர்ச்சி பொருத்தம் மாறும் விதம்'],
['Vasya','வசியம்','mutual attraction, influence, willingness to respond and the balance of give-and-take','பரஸ்பர ஈர்ப்பு, ஒருவரின் தாக்கத்திற்கு மற்றவர் பதிலளிக்கும் தன்மை மற்றும் கொடுத்தல்–பெறுதல் சமநிலை'],
['Rajju','ரஜ்ஜு','a traditional sensitive factor connected with continuity and marital stability; it requires full-chart exceptions and protection checks','திருமண தொடர்ச்சி/நிலைத்தன்மை சார்ந்த பாரம்பரிய முக்கிய சுட்டி; முழு ஜாதக விலக்கு மற்றும் பாதுகாப்பு காரணிகளுடன் மட்டுமே முடிவு செய்ய வேண்டியது'],
['Vedha','வேதை','nakshatra-level obstruction or friction; it should be weighed with stronger chart factors rather than used alone','நட்சத்திர அளவிலான தடுப்பு/உராய்வு; தனியாக தீர்ப்பு கூறாமல் வலுவான முழு ஜாதக காரணிகளுடன் சேர்த்து வாசிக்க வேண்டியது']
];
const MMV253_PUBLIC=[["The Dina rule supports an easier shared daily rhythm. In practice, this is most useful when your routines leave time to listen and respond to each other.", "தினப் பொருத்த விதி அன்றாட ஒத்திசைவிற்கு ஆதரவாக உள்ளது. தினசரி வேலைகளுக்கு இடையில் ஒருவரை ஒருவர் கவனித்துப் பேச நேரம் வைத்துக்கொள்ளும்போது இந்த ஒத்திசைவு பயனுள்ளதாக இருக்கும்.", "The Dina rule is not satisfied, so an effortless shared routine should not be assumed. Differences in pace are worth discussing before they become a repeated complaint.", "தினப் பொருத்த விதி பொருந்தாததால் தினசரி ஒழுங்கு தானாகவே ஒத்துப்போகும் என்று கருத வேண்டாம். வேகத்தில் உள்ள வேறுபாடு அடிக்கடி குறையாகச் சொல்லப்படும் முன் அதைப் பேசித் தெளிவுபடுத்துவது நல்லது."], ["Gana adds support to accepting differences in basic temperament. You need not react identically to be compatible; understanding how the other person settles after a disagreement is valuable.", "கணப் பொருத்தம் அடிப்படை குணவேறுபாட்டை ஏற்றுக்கொள்ள உதவும் சுட்டியாக உள்ளது. இருவரும் ஒரே மாதிரி பதிலளிக்க வேண்டியதில்லை; கருத்து வேறுபாட்டிற்குப் பிறகு மற்றவர் எப்படி அமைதியாகிறார் என்பதைப் புரிவது உதவும்.", "The Gana comparison points to different styles of response. Give each other time to explain before interpreting quietness, speed or direct speech as a lack of respect.", "கண ஒப்பீட்டில் பதிலளிக்கும் முறையில் வேறுபாடு கவனிக்கப்படுகிறது. அமைதி, வேகம் அல்லது நேரடிப் பேச்சை மரியாதைக் குறைவாக எடுத்துக்கொள்வதற்கு முன் விளக்க நேரம் கொடுங்கள்."], ["Mahendra satisfies its traditional rule and adds a supporting factor to the family-life comparison. It cannot by itself promise children or a particular family outcome.", "மகேந்திரப் பொருத்தத்தின் பாரம்பரிய விதி பொருந்தி குடும்ப வாழ்க்கை ஒப்பீட்டிற்கு ஆதரவு சேர்க்கிறது. இதை மட்டும் வைத்து குழந்தைப்பேறு அல்லது குறிப்பிட்ட குடும்ப நிகழ்வை உறுதி செய்ய முடியாது.", "Mahendra does not satisfy this calculation. This calls for a wider family-life review and should not be translated into an infertility prediction.", "மகேந்திரப் பொருத்த விதி இந்தக் கணக்கில் பொருந்தவில்லை. குடும்ப வாழ்க்கையை விரிவாகப் பார்க்க வேண்டிய அம்சம் இது; குழந்தைப்பேறு இல்லை என்ற முடிவாக மாற்றக்கூடாது."], ["The star distance meets the Sthree Deergha rule. This is one traditional supporting point; the day-to-day quality of care and shared responsibility still needs to be understood.", "நட்சத்திர இடைவெளி ஸ்திரீ தீர்க்க விதிக்கு பொருந்துகிறது. இது ஒரு பாரம்பரிய ஆதரவு; அன்றாடப் பரிவும் கூட்டு பொறுப்பும் எவ்வாறு இருக்கும் என்பதையும் அறிய வேண்டும்.", "The star distance is below the Sthree Deergha threshold. Keep it as a specific review point rather than allowing it to stand in for the whole relationship assessment.", "நட்சத்திர இடைவெளி ஸ்திரீ தீர்க்க வரம்பை அடையவில்லை. இதை ஒரு குறிப்பிட்ட ஆய்வுப் புள்ளியாக வைத்துக்கொண்டு முழு உறவு மதிப்பீட்டையும் அதிலேயே முடித்துவிட வேண்டாம்."], ["The Yoni comparison is supportive in its traditional symbolism. Real closeness develops through mutual comfort, consent and the freedom to discuss preferences.", "யோனிப் பொருத்தம் பாரம்பரிய அடையாள ஒப்பீட்டில் ஆதரவாக உள்ளது. நடைமுறையில் பரஸ்பர வசதி, சம்மதம், விருப்பங்களைப் பேசும் சுதந்திரம் ஆகியவற்றின் மூலம் நெருக்கம் வளர்கிறது.", "The Yoni rule identifies a traditional difference. It does not establish anyone’s behaviour or desire; mutual consent and direct communication remain the way to understand private compatibility.", "யோனி விதி பாரம்பரிய வேறுபாட்டைக் காட்டுகிறது. இதனால் ஒருவரின் நடத்தை அல்லது விருப்பத்தைத் தீர்மானிக்க முடியாது; சம்மதமும் நேரடிப் பேச்சுமே தனிப்பட்ட ஒத்திசைவைப் புரிய உதவும்."], ["The Moon-sign relationship meets the Rasi rule. This offers a supporting point for emotional familiarity, while actual family habits and expectations still deserve discussion.", "சந்திர ராசிகளின் தொடர்பு ராசிப் பொருத்த விதிக்கு ஏற்றதாக உள்ளது. மனநிலைப் புரிதலுக்கு இது ஆதரவாகக் கொள்ளப்படுகிறது; நடைமுறை குடும்பப் பழக்கங்களையும் எதிர்பார்ப்புகளையும் பேசுவது அவசியம்.", "The Rasi relationship does not meet this traditional rule. Emotional needs may deserve closer attention, but the result does not determine whether the two people can build understanding.", "ராசிகளின் தொடர்பு இந்தப் பாரம்பரிய விதிக்கு பொருந்தவில்லை. உணர்ச்சித் தேவைகளை கவனமாகப் புரிந்துகொள்ள வேண்டும்; இருவரும் புரிதலை உருவாக்க முடியாது என்ற முடிவு இதிலிருந்து வராது."], ["The sign lords have a relationship accepted by this matching rule. This is a reason to explore common ground in values and decisions instead of expecting identical opinions.", "ராசி அதிபதிகளின் தொடர்பு இந்தப் பொருத்த விதியில் ஏற்கப்படுகிறது. ஒரே கருத்தையே எதிர்பார்க்காமல் மதிப்புகள் மற்றும் முடிவுகளில் பொதுவான நிலையைத் தேட இது ஆதரவாகக் கொள்ளலாம்.", "The sign-lord comparison gives less support under this rule. How you reason through a disagreement is a useful practical question to explore together.", "ராசி அதிபதி ஒப்பீடு இந்த விதியில் குறைந்த ஆதரவைத் தருகிறது. கருத்து வேறுபாட்டை இருவரும் எப்படிப் பேசித் தீர்க்கிறீர்கள் என்பதைக் கவனிப்பது நடைமுறையில் பயனுள்ளதாக இருக்கும்."], ["Vasya meets the traditional attraction rule. Attraction becomes a stronger foundation when both people retain an equal voice in decisions.", "வசியப் பொருத்தம் பாரம்பரிய ஈர்ப்பு விதிக்கு பொருந்துகிறது. முடிவுகளில் இருவருக்கும் சமமான இடம் இருந்தால் ஈர்ப்பு உறுதியான அடித்தளமாக வளரலாம்.", "The Vasya rule is not satisfied, which does not mean affection cannot develop. Look at voluntary interest, respect and shared time rather than trying to make one person adapt completely to the other.", "வசிய விதி பொருந்தாததால் அன்பு வளராது என்று பொருள் இல்லை. ஒருவர் முழுவதும் மற்றவருக்கேற்ப மாற வேண்டும் என்பதற்கு பதிலாக விருப்பம், மரியாதை, சேர்ந்து செலவிடும் நேரம் ஆகியவற்றைப் பாருங்கள்."], ["The Rajju check does not leave a blocking result under the rule used here. It is a supporting traditional check, not a guarantee about either person’s lifespan or safety.", "இங்கு பயன்படுத்தப்பட்ட விதியில் ரஜ்ஜு சோதனை தடையாக அமையவில்லை. இது பாரம்பரிய ஆதரவு மட்டுமே; ஒருவரின் ஆயுள் அல்லது பாதுகாப்பிற்கான உறுதி அல்ல.", "Rajju requires closer review of the applicable exceptions and the complete charts. This flag must not be presented as a prediction of a partner’s death or misfortune.", "ரஜ்ஜுவிற்கு பொருந்தும் விலக்குகளையும் முழு ஜாதகங்களையும் கவனமாக ஆராய வேண்டும். இந்தக் குறியைத் துணைவரின் மரணம் அல்லது துரதிர்ஷ்டம் பற்றிய கணிப்பாகக் கூறக்கூடாது."], ["The selected stars are not flagged as a Vedha pair by this rule. One traditional obstacle is therefore absent, while the rest of the matching evidence remains relevant.", "தேர்ந்தெடுத்த நட்சத்திரங்கள் இந்த விதியில் வேதை ஜோடியாகக் குறிக்கப்படவில்லை. அதனால் ஒரு பாரம்பரிய தடை இல்லை; மற்ற பொருத்த ஆதாரங்களையும் சேர்த்தே பார்க்க வேண்டும்.", "The stars form a Vedha pair in this calculation. Record the specific star relationship and review it with the complete charts; the label alone does not explain how the couple will live.", "இந்தக் கணக்கில் நட்சத்திரங்கள் வேதை ஜோடியாக வருகின்றன. அந்தக் குறிப்பிட்ட நட்சத்திரத் தொடர்பை முழு ஜாதகத்துடன் சேர்த்து ஆராய வேண்டும்; பெயரை மட்டும் வைத்து தம்பதிகளின் வாழ்க்கையைத் தீர்மானிக்க முடியாது."]];

const PLANET_EN = Object.fromEntries(Object.entries(P).map(([en, ta]) => [ta, en]));
export const STAR_NAMES_TA = STARS.slice();
export const STAR_NAMES_EN = MM_STARS_EN.slice();
export const SIGN_NAMES_TA = SIGNS_TA.slice();
export const SIGN_NAMES_EN = SIGNS_EN.slice();
export const isManualSelectionValid = mmManualValid;

/** Moon longitude used only to reuse the Porutham tables for a Rasi + Nakshatra selection. */
export function manualMoonLongitude(rasi, star) {
  const lang = () => 'en';
  const T = (en) => en;
  function mmMoonOnlyInner(rasi,star){
   if(!mmManualValid(rasi,star))throw Error(T('Selected Rasi and Nakshatra cannot occur together.','தேர்ந்தெடுத்த ராசி மற்றும் நட்சத்திரம் ஒன்றாக வர இயலாது.'));
   const lo=Math.max(Number(rasi)*30,Number(star)*360/27),hi=Math.min((Number(rasi)+1)*30,(Number(star)+1)*360/27);
   // Representative midpoint is used ONLY to reuse the existing Moon-sign/Nakshatra
   // Porutham table. It is not a calculated lunar longitude or birth chart.
   return {planets:[{name:P.Moon,longitude:(lo+hi)/2,nakshatra:STARS[Number(star)]}]};
  }
  return mmMoonOnlyInner(rasi, star).planets[0].longitude;
}

export function createPoruthamCalculator(language) {
  const lang = () => (language === 'en' ? 'en' : 'ta');
  const T = (en, ta) => (lang() === 'ta' ? ta : en);
  const sign = i => (lang() === 'ta' ? SIGNS_TA : SIGNS_EN)[(i + 12) % 12];
  const yoniName = index => (lang() === 'ta' ? YONI_TA[index] : YONI[index]);
  const PN = name => (lang() === 'ta' ? name : (PLANET_EN[name] || name));
  const esc = s => String(s ?? '');
  const validLongitude = v => v !== null && v !== undefined && String(v).trim() !== '' && Number.isFinite(Number(v));
  const norm = n => ((Number(n) % 360) + 360) % 360, si = lon => Math.floor(norm(lon) / 30);
  function porutham(b,g){const bm={longitude:b?.moonLongitude},gm={longitude:g?.moonLongitude};if(!validLongitude(bm?.longitude)||!validLongitude(gm?.longitude))throw new Error(T('Moon longitude is missing for one or both charts; matching was not calculated.','ஒருவர் அல்லது இருவரின் ஜாதகத்தில் சந்திர ஸ்புடம் இல்லை; பொருத்தம் கணக்கிடப்படவில்லை.'));const bi=Math.floor(norm(bm.longitude)/(360/27)),gi=Math.floor(norm(gm.longitude)/(360/27));if(bi<0||gi<0)throw new Error(T('Birth Moon nakshatra could not be identified for both charts. Matching was not calculated.','இரு ஜாதகங்களின் ஜன்ம சந்திர நட்சத்திரம் உறுதியாகக் கிடைக்கவில்லை. பொருத்தம் கணக்கிடப்படவில்லை.'));const d=((gi-bi+27)%27)+1,rev=((bi-gi+27)%27)+1,br=si(bm.longitude),gr=si(gm.longitude),rd=((gr-br+12)%12)+1,key=[Math.min(bi,gi),Math.max(bi,gi)].join('-');const ykey=[YONI[bi],YONI[gi]].sort().join('|');const sameRajju=RAJJU[bi]===RAJJU[gi],rajjuOpposite=sameRajju&&RAJJU_DIR[bi]!==RAJJU_DIR[gi]&&RAJJU_DIR[bi]!=='S'&&RAJJU_DIR[gi]!=='S';const rajjuOk=!sameRajju||rajjuOpposite;const lordOk=naturalFriend(LORD[br],LORD[gr])||naturalFriend(LORD[gr],LORD[br]);const rows=[[T('Dina','தினம்'),[0,2,4,6,8].includes(d%9),''],[T('Gana','கணம்'),GANA[bi]===GANA[gi]||(GANA[bi]==='D'&&GANA[gi]==='M')||(GANA[gi]==='D'&&GANA[bi]==='M'),''],[T('Mahendra','மகேந்திரம்'),[4,7,10,13,16,19,22,25].includes(d),''],[T('Sthree Deergha','ஸ்திரீ தீர்க்கம்'),d>=13,`${T('Bride to groom count','பெண்ணிலிருந்து ஆண் வரை எண்ணிக்கை')}: ${d}; ${T('threshold','வரம்பு')}: 13`],[T('Yoni','யோனி'),!YONI_ENEMY.has(ykey),`${yoniName(bi)} / ${yoniName(gi)}`],[T('Rasi','ராசி'),![2,6,8,12].includes(rd),rd===1?T('Moon-sign distance: 1 (same sign)','சந்திர ராசி இடைவெளி: 1 (ஒரே ராசி)'):`${T('Moon-sign distance','சந்திர ராசி இடைவெளி')}: ${rd} ${T('of 12 signs','(12 ராசிகளில்)')}`],[T('Rasi Lord','ராசி அதிபதி'),lordOk,`${PN(LORD[br])} / ${PN(LORD[gr])}`],[T('Vasya','வசியம்'),VASYA[br].includes(gr)||VASYA[gr].includes(br),`${sign(br)} / ${sign(gr)}`],[T('Rajju','ரஜ்ஜு'),rajjuOk,`${RAJJU_NAME[RAJJU[bi]][lang()==='ta'?1:0]} / ${RAJJU_NAME[RAJJU[gi]][lang()==='ta'?1:0]}${rajjuOpposite?' · '+T('Aroha/Avaroha exception','ஆரோகண/அவரோகண விதிவிலக்கு'):''}`],[T('Vedha','வேதை'),!VEDHA.has(key),'']];const critical=[];if(sameRajju&&!rajjuOpposite)critical.push(T('Rajju Dosha requires full-chart review.','ரஜ்ஜு தோஷத்திற்கு முழு ஜாதக ஆய்வு தேவை.'));if(VEDHA.has(key))critical.push(T('Vedha mismatch is present.','வேதைப் பொருத்தக் குறை உள்ளது.'));if([6,8].includes(rd))critical.push(T('Moon-sign 6/8 relationship is present.','சந்திர ராசி 6/8 உறவு உள்ளது.'));const nadiOk=NADI[bi]!==NADI[gi];return {rows,score:rows.filter(x=>x[1]).length,critical,nadi:{ok:nadiOk,detail:`${T(NADI[bi],{Adi:'ஆதி',Madhya:'மத்திய',Antya:'அந்த்ய'}[NADI[bi]])} / ${T(NADI[gi],{Adi:'ஆதி',Madhya:'மத்திய',Antya:'அந்த்ய'}[NADI[gi]])}`},star:{bi,gi},rasi:{br,gr,distance:rd,shashtashtaka:[6,8].includes(rd),lordFriendly:lordOk}};}
  function mmNakshatraHumanReading(pr){
 const rows=pr?.rows||[],yes=i=>rows[i]?.[1]===true;
 const lines=[];
 const day=yes(0),gana=yes(1),mah=yes(2),stree=yes(3),yoni=yes(4),rasi=yes(5),rasiLord=yes(6),vasya=yes(7),rajju=yes(8),vedha=yes(9);
 // Dina / Rasi / Rasi-adhipathi: the experience of daily routines.
 if(rasi&&day){
  lines.push(T('The Dina and Moon-sign links favour finding a shared daily rhythm. '+(rasiLord?'Friendly sign-lord indications add a route back to understanding after disagreements.':'Because the sign-lord layer differs, family conventions and the way decisions are explained may still need attention.'),
   'தினமும் சந்திர ராசியும் இணக்கமாக இருப்பதால் அன்றாடப் பழக்கங்களையும் மனநிலையையும் ஒத்திசைக்கும் பாரம்பரிய ஆதாரம் உள்ளது. '+(rasiLord?'ராசி அதிபதிகளின் பொருத்தமும் ஆதரவளிப்பதால் கருத்து வேறுபாட்டிற்குப் பிறகு மீண்டும் புரிந்துகொள்ளும் வாய்ப்பு வலுப்படுகிறது.':'ஆனால் ராசி அதிபதிப் பொருத்தம் வேறுபடுவதால் குடும்ப முடிவுகளை எப்படிப் பகிர்கிறார்கள் என்பதில் கவனம் தேவை.')));
 }else if(!rasi&&rasiLord){
  lines.push(T('The Moon-sign relationship is not favourable by the Rasi rule, yet the sign lords are compatible. That offers traditional mitigating evidence: habits and reactions may vary, but cooperation need not fail solely on that basis.',
   'சந்திர ராசித் தொடர்பு ராசிப் பொருத்த விதியில் பலவீனமாக இருந்தாலும் ராசி அதிபதிகள் பொருந்துகின்றனர். இதனால் மனநிலை மற்றும் பழக்கங்களில் வேறுபாடு இருந்தாலும் அவற்றை ஒருங்கிணைக்கக்கூடிய எதிர் ஆதாரம் உள்ளது; ராசிப் பொருத்தக் குறை மட்டும் திருமண மறுப்பாகாது.'));
 }else if(rasiLord){
  lines.push(T('The Moon-sign and its lords are compatible, while Dina alone is not favourable. Review daily rhythms and emotional pacing without implying a Rasi mismatch.',
   'சந்திர ராசியும் ராசி அதிபதிகளும் பொருந்துகின்றனர். தினப் பொருத்தத்தில் மட்டும் குறை இருப்பதால் அன்றாட ஒழுங்கு, உணர்ச்சி வெளிப்பாடு, குடும்பப் பழக்கங்களை இருவரின் முழு ஜாதகத்தோடு சேர்த்து மதிப்பிட வேண்டும்; ராசிப் பொருத்தத்தில் குறை என்று இதைக் கூறக்கூடாது.'));
 }else{
  lines.push(T('The Dina/Rasi/Rasi-lord group has limited support. This is a traditional caution about day-to-day adjustment, not proof of a particular personality or marriage outcome.',
   'தினம், ராசி, ராசி அதிபதி ஆகியவற்றின் கூட்டு ஆதரவு குறைவாக உள்ளது. அன்றாடப் பழக்கம், மனநிலை, குடும்ப முடிவு ஆகியவற்றில் ஒத்திசைவுக்கான ஆதாரத்தை முழு ஜாதகத்தில் தேட வேண்டும்; இது மட்டும் ஒருவரின் குணத்தையோ திருமண முடிவையோ நிர்ணயிக்காது.'));
 }
 // Gana / Yoni / Vasya: temperament and approach to closeness.
 const affinity=[gana,yoni,vasya].filter(Boolean).length;
 if(affinity===3){
  lines.push(T('Gana, Yoni and Vasya together support compatible ways of expressing temperament and affection in the traditional comparison; this adds to, rather than replaces, the relationship indications in D1 and D9.',
   'கணம், யோனி, வசியம் மூன்றும் பொருந்துவதால் குணநிலை, விருப்பத்தை வெளிப்படுத்தும் முறை, நெருக்கம் ஆகியவற்றில் ஒரே திசையான பாரம்பரிய ஆதாரம் கிடைக்கிறது. உண்மையான உறவின் வலிமையை D1 மற்றும் D9 ஆதாரங்களுடன்தான் முடிவு செய்ய வேண்டும்.'));
 }else if(affinity===0){
  lines.push(T('Gana, Yoni and Vasya do not agree. They describe distinct traditional adjustment points around expression and mutual expectations; they do not establish a lack of affection or consent.',
   'கணம், யோனி, வசியம் மூன்றிலும் வேறுபாடு இருப்பதால் விருப்பம், உணர்ச்சி வெளிப்பாடு, நெருக்கத்தை அணுகும் முறை போன்றவற்றில் ஒத்திசைவு குறித்த ஆதாரம் குறைவு. இதை அன்பு இருக்காது அல்லது பரஸ்பரச் சம்மதம் இருக்காது என்ற தீர்ப்பாக்க முடியாது.'));
 }else{
  const positives=[gana?'கணப் பொருத்தம்':null,yoni?'யோனிப் பொருத்தம்':null,vasya?'வசியப் பொருத்தம்':null].filter(Boolean).join(', ');
  const negatives=[!gana?'கணம்':null,!yoni?'யோனி':null,!vasya?'வசியம்':null].filter(Boolean).join(', ');
  lines.push(T('Gana, Yoni and Vasya give mixed indications: their agreements supply some traditional support, while the weaker factors point to differences in how the pair may approach closeness and expectations.',
   `${positives} ஆதரவாக உள்ளது; ${negatives} அம்சங்களில் குறை உள்ளது. இதனால் இருவரின் விருப்பங்கள் ஒரே மாதிரியாக இருக்கும் என்ற முடிவோ, முற்றிலும் வேறுபடும் என்ற முடிவோ சரியல்ல. நெருக்கம் மற்றும் குணநிலை தொடர்பான D1/D9 ஆதாரங்களே இந்தக் கலப்பு நிலையை விளக்க வேண்டும்.`));
 }
 // Mahendra / Sthree-deergha relate to traditional family-continuity themes;
 // neither can establish whether anyone will be able to conceive.
 if(mah||stree){
  lines.push(T('The Mahendra/Sthree-Deergha group supplies at least one traditional family-continuity support, but neither factor determines fertility, the number of children, or medical outcomes.',
   `குடும்ப வாழ்க்கைத் தொடர்ச்சி சார்ந்த ${mah&&stree?'மகேந்திரம், ஸ்திரீ தீர்க்கம் இரண்டும்':'மகேந்திரம் மற்றும் ஸ்திரீ தீர்க்கம் இரண்டில் ஒன்று'} ஆதரவாக உள்ளது. இவை குடும்ப வாழ்வுக்கான பாரம்பரியக் குறிகள் மட்டுமே; குழந்தைப்பேறு, குழந்தைகளின் எண்ணிக்கை அல்லது உடல்நல முடிவை நிர்ணயிப்பதில்லை.`));
 }else{
  lines.push(T('Mahendra and Sthree Deergha do not satisfy their traditional rules. Read this as a family-life comparison limitation; do not translate it into an infertility or marriage-failure prediction.',
   'மகேந்திரம், ஸ்திரீ தீர்க்கம் இரண்டிலும் பாரம்பரியக் கணக்கீட்டு ஆதரவு இல்லை. இது குடும்ப வாழ்க்கை ஆய்வில் கவனிக்க வேண்டிய காரணம்; குழந்தைப்பேறு இல்லை அல்லது திருமண வாழ்க்கை தோல்வியடையும் என்று கூறுவதற்கான ஆதாரம் அல்ல.'));
 }
 // Rajju / Vedha / Nadi require explicit exception processing in full mode.
 const flags=[];
 if(!rajju)flags.push(T('Rajju','ரஜ்ஜு'));
 if(!vedha)flags.push(T('Vedha','வேதை'));
 if(pr?.nadi?.ok===false)flags.push(T('Nadi','நாடி'));
 if(flags.length){
  lines.push(T(`${flags.join(', ')} needs its applicable exception and protection analysis. No star-level flag is silently treated as a final prohibition; the full report weighs remaining factors against D1/D9 and timing.`,
   `${flags.join(', ')} சார்ந்த குறிகள் இருப்பதால் அவற்றுக்கான விலக்கு, சுபப் பாதுகாப்பு மற்றும் மீதமுள்ள தோஷ நிலையை முழு ஜாதக ஆய்வில் கணக்கிட வேண்டும். நட்சத்திரக் குறியை மட்டும் தனியான இறுதி திருமண மறுப்பாக எடுத்துக்கொள்ளவில்லை.`));
 }else{
  lines.push(T('Rajju, Vedha and the Nadi check add no immediate star-level veto here. The wider seventh-house, divisional and period evidence remains a separate calculation.',
   'ரஜ்ஜு, வேதை, நாடி நிலைகளில் உடனடியாகத் தடையாகக் கொள்ளத்தக்க நட்சத்திரக் குறி இல்லை. இருப்பினும் ஏழாம் பாவம், D9 மற்றும் தசைக் காலங்களின் ஆதாரங்களைத் தனியாகக் கணக்கிட வேண்டும்.'));
 }
 return {title:T('Nakshatra compatibility — implications for married life','நட்சத்திரப் பொருத்தம் — திருமண வாழ்க்கையில் வெளிப்படும் பலன்கள்'),lines};
}
  /** Per-factor plain-language explanation (same text the website shows in Nakshatra-only mode). */
  function factorNotes(pr) {
    return pr.rows.map((r, i) => {
      const m = MM_V216_PORUTHAM[i], a = MMV253_PUBLIC[i];
      if (!m || !a) return null;
      return {name: T(m[0], m[1]), ok: r[1] === true, text: T(a[r[1] ? 0 : 2], a[r[1] ? 1 : 3]), detail: r[2] || ''};
    }).filter(Boolean);
  }
  return {porutham, reading: mmNakshatraHumanReading, factorNotes};
}

/** Shapes the website calculation into plain JSON for the Android screen. */
export function poruthamReport({brideMoonLongitude, groomMoonLongitude, language}) {
  const lang = language === 'en' ? 'en' : 'ta';
  const calc = createPoruthamCalculator(lang);
  const pr = calc.porutham({moonLongitude: brideMoonLongitude}, {moonLongitude: groomMoonLongitude});
  const reading = calc.reading(pr);
  const ta = lang === 'ta';
  const nadiNames = {Adi: ['Adi', 'ஆதி'], Madhya: ['Madhya', 'மத்திய'], Antya: ['Antya', 'அந்த்ய']};
  return {
    language: lang,
    total: 10,
    score: pr.score,
    rows: pr.rows.map(([name, ok, detail]) => ({name, ok: ok === true, detail: detail || ''})),
    nadi: {ok: pr.nadi.ok, detail: pr.nadi.detail,
      label: ta ? 'நாடி (கூடுதல் ஆய்வு)' : 'Nadi (additional review)',
      verdict: pr.nadi.ok ? (ta ? 'வேறு நாடி' : 'Different Nadi') : (ta ? 'ஒரே நாடி — தோஷ விலக்கு ஆய்வு தேவை' : 'Same Nadi — review cancellation')},
    critical: pr.critical,
    reading,
    notes: calc.factorNotes(pr),
    star: pr.star,
    rasi: {bride: pr.rasi.br, groom: pr.rasi.gr, distance: pr.rasi.distance, shashtashtaka: pr.rasi.shashtashtaka, lordFriendly: pr.rasi.lordFriendly}
  };
}

/**
 * Adds the already-calculated Aroha/Avaroha Rajju exception explanation to the
 * Deep Matching Porutham section. It reads the existing 10-Porutham result;
 * it does not recalculate or change the Deep Matching score.
 */
export function appendRajjuExceptionNote(deepReport, porutham) {
  if (!deepReport || !Array.isArray(deepReport.sections) || !porutham) return deepReport;
  const rajju = (porutham.rows || []).find(row => /^(Rajju|ரஜ்ஜு)$/i.test(String(row?.name || '').trim()));
  const detail = String(rajju?.detail || '');
  const exceptionMarker = porutham.language === 'en'
    ? 'Aroha/Avaroha exception'
    : 'ஆரோகண/அவரோகண விதிவிலக்கு';
  if (rajju?.ok !== true || !detail.includes(exceptionMarker)) return deepReport;

  const section = deepReport.sections.find(item => item?.id === 'porutham');
  if (!section) return deepReport;
  if (!Array.isArray(section.paragraphs)) section.paragraphs = [];

  const explanation = porutham.language === 'en'
    ? 'Rajju exception applied: Both birth stars belong to the same Rajju group, but one is in Arohana and the other is in Avarohana. Therefore, the Aroha/Avaroha exception is applied and this Rajju factor is treated as compatible. This exception does not apply to Shiro Rajju.'
    : 'ரஜ்ஜு விதிவிலக்கு பயன்படுத்தப்பட்டுள்ளது: இருவரின் ஜன்ம நட்சத்திரங்களும் ஒரே ரஜ்ஜு வகையைச் சேர்ந்தவை. ஆனால் ஒன்று ஆரோகணத் திசையிலும் மற்றொன்று அவரோகணத் திசையிலும் இருப்பதால் இந்த ஜோடிக்கு ஆரோகண–அவரோகண விதிவிலக்கு பொருந்துகிறது. எனவே ரஜ்ஜு அம்சம் பொருந்தும் எனக் கணக்கிடப்பட்டுள்ளது. சிரசு ரஜ்ஜுவுக்கு இந்த விதிவிலக்கு கிடையாது.';

  if (!section.paragraphs.includes(explanation)) section.paragraphs.push(explanation);
  return deepReport;
}
