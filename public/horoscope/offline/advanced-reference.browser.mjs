/* Shared website-sourced Advanced Analysis reference content and D20 deity resolver.
 * Divisional placements are read from the existing buildVargas() output; this
 * module does not calculate a second set of charts.
 */
const STAR_EN = ['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishtha','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
const STAR_TA = ['அசுவினி','பரணி','கார்த்திகை','ரோகிணி','மிருகசீரிடம்','திருவாதிரை','புனர்பூசம்','பூசம்','ஆயில்யம்','மகம்','பூரம்','உத்திரம்','ஹஸ்தம்','சித்திரை','சுவாதி','விசாகம்','அனுஷம்','கேட்டை','மூலம்','பூராடம்','உத்திராடம்','திருவோணம்','அவிட்டம்','சதயம்','பூரட்டாதி','உத்திரட்டாதி','ரேவதி'];
const SIGN_EN = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const SIGN_TA = ['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];
const SIGN_LORD = ['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
const SIGN_LORD_TA = ['செவ்வாய்','சுக்கிரன்','புதன்','சந்திரன்','சூரியன்','புதன்','சுக்கிரன்','செவ்வாய்','குரு','சனி','சனி','குரு'];
const PLANET_ALIASES = {Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது', 'சூரியன்':'சூரியன்','சந்திரன்':'சந்திரன்','செவ்வாய்':'செவ்வாய்','புதன்':'புதன்','குரு':'குரு','சுக்கிரன்':'சுக்கிரன்','சனி':'சனி','ராகு':'ராகு','கேது':'கேது'};
const DEITY = {
  Sun:['Shiva','Rama'], Moon:['Parvati / Gauri','Krishna'],
  Mars:['Subramanya / Kartikeya','Narasimha'], Mercury:['Vishnu','Buddha'],
  Jupiter:['Guru / Samba Shiva','Vamana'], Venus:['Lakshmi','Parashurama'],
  Saturn:['Narayana','Kurma'], Rahu:['Durga','Varaha'], Ketu:['Ganesha','Matsya']
};
const DEITY_TA = {
  Sun:['சிவன்','ராமர்'], Moon:['பார்வதி / கௌரி','கிருஷ்ணர்'],
  Mars:['சுப்பிரமணியர் / கார்த்திகேயர்','நரசிம்மர்'], Mercury:['விஷ்ணு','புத்தர்'],
  Jupiter:['குரு / சாம்பசிவம்','வாமனர்'], Venus:['லட்சுமி','பரசுராமர்'],
  Saturn:['நாராயணர்','கூர்ம அவதாரம்'], Rahu:['துர்க்கை','வராகர்'], Ketu:['விநாயகர்','மத்ஸ்ய அவதாரம்']
};
const KARANA_ROWS = [
 ['Bava','பவம்','Mars','செவ்வாய்','Lion','சிங்கம்','Narasimha','நரசிம்மர்','Namakkal Lakshmi Narasimha Temple','நாமக்கல் லட்சுமி நரசிம்மர் கோயில்'],
 ['Balava','பாலவம்','Rahu','ராகு','Tiger','புலி','Ayyappa','ஐயப்பன்','Sabarimala Ayyappa Temple / village deities','சபரிமலை ஐயப்பன் கோயில் / கிராமத் தெய்வங்கள்'],
 ['Kaulava','கௌலவம்','Saturn','சனி','Boar','பன்றி','Sri Varaha Murti','ஸ்ரீ வராக மூர்த்தி','Srimushnam Sri Varaha Murti Temple, Cuddalore district','ஸ்ரீமுஷ்ணம் ஸ்ரீ வராக மூர்த்தி கோயில், கடலூர் மாவட்டம்'],
 ['Taitila','தைதுலம்','Venus','சுக்கிரன்','Donkey','கழுதை','Jyeshtha Devi','ஜேஷ்டா தேவி','Jyeshtha Devi at Brahmapureeswarar Temple, Perunagar, Kanchipuram district','காஞ்சிபுரம் மாவட்டம், பெருநகரில் உள்ள பிரம்மபுரீஸ்வரர் கோயில் ஜேஷ்டா தேவி சன்னதி'],
 ['Gara','கரஜை','Moon','சந்திரன்','Elephant','யானை','Ganesha','விநாயகர்','Pillaiyarpatti Ganesha Temple','பிள்ளையார்பட்டி விநாயகர் கோயில்'],
 ['Vanija','வணிசை','Sun','சூரியன்','Bull','காளை','Nandi','நந்தி','Nandi Bhagavan at the Shiva temple in Thirumazhapadi, Ariyalur district','அரியலூர் மாவட்டம், திருமழபாடி சிவன் கோயிலில் உள்ள நந்தி பகவான்'],
 ['Vishti / Bhadra','விஷ்டி / பத்ரை','Ketu','கேது','Rooster','சேவல்','Muruga','முருகன்','Tiruchendur Muruga Temple','திருச்செந்தூர் முருகன் கோயில்'],
 ['Shakuni','சகுனி','Saturn','சனி','Crow','காகம்','Shaneeswara','சனீஸ்வரர்','Thirunallar Shaneeswara Temple','திருநள்ளாறு சனீஸ்வரர் கோயில்'],
 ['Chatushpada','சதுஷ்பாதம்','Jupiter','குரு','Dog','நாய்','Bhairava','பைரவர்','Kala Bhairava at Kshetrapalapuram, Kumbakonam–Kuthalam','கும்பகோணம்–குத்தாலம் அருகிலுள்ள க்ஷேத்திரபாலபுரம் கால பைரவர் கோயில்'],
 ['Naga','நாகம்','Rahu','ராகு','Snake','பாம்பு','Nagaraja','நாகராஜர்','Nagaraja Temple, Nagercoil','நாகர்கோவில் நாகராஜர் கோயில்'],
 ['Kimstughna','கிம்ஸ்துக்னம்','Mercury','புதன்','Worm / leech','புழு / அட்டை','Srirangam Ranganatha or Dhanvantari','ஸ்ரீரங்கம் ரங்கநாதர் / தன்வந்திரி','Srirangam Ranganatha Temple or Dhanvantari Jeeva Samadhi at Vaitheeswaran Temple','ஸ்ரீரங்கம் ரங்கநாதர் கோயில் அல்லது வைத்தீஸ்வரன் கோயிலில் உள்ள தன்வந்திரி ஜீவ சமாதி']
];
const NAKSHATRA_DEITY = [
 ['Ashwini','அசுவினி','Sri Saraswati Devi','ஸ்ரீ சரஸ்வதி தேவி'],
 ['Bharani','பரணி','Sri Durga Devi (Ashtabhuja)','ஸ்ரீ துர்க்கை (அஷ்டபுஜை)'],
 ['Krittika','கார்த்திகை','Sri Saravanabhava / Lord Muruga','ஸ்ரீ சரவணபவா / முருகன்'],
 ['Rohini','ரோகிணி','Sri Krishna / Vishnu','ஸ்ரீ கிருஷ்ணர் / விஷ்ணு'],
 ['Mrigashira','மிருகசீரிடம்','Sri Chandra Choodeshwara / Shiva','ஸ்ரீ சந்திரசூடேஸ்வரர் / சிவன்'],
 ['Ardra','திருவாதிரை','Lord Shiva','சிவபெருமான்'],
 ['Punarvasu','புனர்பூசம்','Sri Rama / Vishnu','ஸ்ரீ ராமர் / விஷ்ணு'],
 ['Pushya','பூசம்','Sri Dakshinamurti / Shiva','ஸ்ரீ தட்சிணாமூர்த்தி / சிவன்'],
 ['Ashlesha','ஆயில்யம்','Sri Adishesha / Naga Devi','ஸ்ரீ ஆதிசேஷன் / நாகதேவி'],
 ['Magha','மகம்','Surya Bhagavan / Surya Narayana','சூரிய பகவான் / சூரிய நாராயணர்'],
 ['Purva Phalguni','பூரம்','Sri Andal Devi','ஸ்ரீ ஆண்டாள் தேவி'],
 ['Uttara Phalguni','உத்திரம்','Sri Mahalakshmi Devi','ஸ்ரீ மகாலட்சுமி தேவி'],
 ['Hasta','ஹஸ்தம்','Sri Gayatri Devi','ஸ்ரீ காயத்ரி தேவி'],
 ['Chitra','சித்திரை','Sri Chakrathazhwar','ஸ்ரீ சக்கரத்தாழ்வார்'],
 ['Swati','சுவாதி','Sri Narasimha','ஸ்ரீ நரசிம்மர்'],
 ['Vishakha','விசாகம்','Lord Muruga','முருகப்பெருமான்'],
 ['Anuradha','அனுஷம்','Sri Lakshmi Narayana','ஸ்ரீ லட்சுமி நாராயணர்'],
 ['Jyeshtha','கேட்டை','Sri Varaha Perumal / Hayagriva','ஸ்ரீ வராகப் பெருமாள் / ஹயக்ரீவர்'],
 ['Mula','மூலம்','Sri Anjaneya','ஸ்ரீ ஆஞ்சநேயர்'],
 ['Purva Ashadha','பூராடம்','Sri Jambukeshwara / Shiva','ஸ்ரீ ஜம்புகேஸ்வரர் / சிவன்'],
 ['Uttara Ashadha','உத்திராடம்','Sri Vinayaka','ஸ்ரீ விநாயகர்'],
 ['Shravana','திருவோணம்','Sri Hayagriva / Vishnu','ஸ்ரீ ஹயக்ரீவர் / விஷ்ணு'],
 ['Dhanishtha','அவிட்டம்','Sri Anantha Sayana Perumal / Vishnu','ஸ்ரீ அனந்தசயனப் பெருமாள் / விஷ்ணு'],
 ['Shatabhisha','சதயம்','Sri Mrityunjayeshwara / Shiva','ஸ்ரீ மிருத்யுஞ்ஜயேஸ்வரர் / சிவன்'],
 ['Purva Bhadrapada','பூரட்டாதி','Sri Ekapada / Shiva','ஸ்ரீ ஏகபாதர் / சிவன்'],
 ['Uttara Bhadrapada','உத்திரட்டாதி','Sri Maha Ishwara / Shiva','ஸ்ரீ மகேஸ்வரர் / சிவன்'],
 ['Revati','ரேவதி','Sri Ranganatha','ஸ்ரீ ரங்கநாதர்']
];
const SHUKLA = [
 ['Pratipada','பிரதமை','Kubera and Brahma','குபேரன் மற்றும் பிரம்மா'],
 ['Dwitiya','துவிதியை','Brahma','பிரம்மா'],
 ['Tritiya','திருதியை','Shiva and Gauri Mata','சிவன் மற்றும் கௌரி மாதா'],
 ['Chaturthi','சதுர்த்தி','Yama and Ganesha','எமன் மற்றும் விநாயகர்'],
 ['Panchami','பஞ்சமி','Tripurasundari','திரிபுரசுந்தரி'],
 ['Shashti','சஷ்டி','Mars','செவ்வாய்'],
 ['Saptami','சப்தமி','Rishi and Indra','ரிஷி மற்றும் இந்திரன்'],
 ['Ashtami','அஷ்டமி','Kala Bhairava','கால பைரவர்'],
 ['Navami','நவமி','Saraswati','சரஸ்வதி'],
 ['Dashami','தசமி','Veerabhadra and Dharmaraja','வீரபத்திரர் மற்றும் தர்மராஜர்'],
 ['Ekadashi','ஏகாதசி','Maha Rudra and Maha Vishnu','மகா ருத்ரர் மற்றும் மகாவிஷ்ணு'],
 ['Dwadashi','துவாதசி','Maha Vishnu','மகாவிஷ்ணு'],
 ['Trayodashi','திரயோதசி','Manmatha','மன்மதன்'],
 ['Chaturdashi','சதுர்த்தசி','Kali','காளி'],
 ['Purnima','பௌர்ணமி','Lalitambika','லலிதாம்பிகை']
];
const KRISHNA = [
 ['Pratipada','பிரதமை','Durga','துர்க்கை'],
 ['Dwitiya','துவிதியை','Vayu','வாயு'],
 ['Tritiya','திருதியை','Agni','அக்னி'],
 ['Chaturthi','சதுர்த்தி','Yama and Ganesha','எமன் மற்றும் விநாயகர்'],
 ['Panchami','பஞ்சமி','Naga Devata','நாகதேவன்'],
 ['Shashti','சஷ்டி','Muruga','முருகன்'],
 ['Saptami','சப்தமி','Surya','சூரியன்'],
 ['Ashtami','அஷ்டமி','Maha Rudra and Durga','மகா ருத்ரர் மற்றும் துர்க்கை'],
 ['Navami','நவமி','Saraswati','சரஸ்வதி'],
 ['Dashami','தசமி','Yama and Durga','எமன் மற்றும் துர்க்கை'],
 ['Ekadashi','ஏகாதசி','Maha Rudra and Maha Vishnu','மகா ருத்ரர் மற்றும் மகாவிஷ்ணு'],
 ['Dwadashi','துவாதசி','Shukra','சுக்கிரன்'],
 ['Trayodashi','திரயோதசி','Nandi','நந்தி'],
 ['Chaturdashi','சதுர்த்தசி','Rudra','ருத்ரர்'],
 ['Amavasya','அமாவாசை','Pitrs and Kali','பித்ருக்கள் மற்றும் காளி']
];
const YOGA = [
 ['Vishkumbha','விஷ்கம்பம்','Yama','எமன்'],
 ['Priti','ப்ரீதி','Vishnu','விஷ்ணு'],
 ['Ayushman','ஆயுஷ்மான்','Chandra Deva','சந்திரதேவன்'],
 ['Saubhagya','சௌபாக்கியம்','Brahma','பிரம்மா'],
 ['Shobhana','சோபனம்','Brihaspati','பிரகஸ்பதி'],
 ['Atiganda','அதிகண்டம்','Chandra Deva','சந்திரதேவன்'],
 ['Sukarma','சுகர்மம்','Indra','இந்திரன்'],
 ['Dhriti','திருதி','Jala / Water deity','நீர் தேவதை'],
 ['Shoola','சூலம்','Naga Deva','நாகதேவன்'],
 ['Ganda','கண்டம்','Agni','அக்னி'],
 ['Vriddhi','விருத்தி','Surya Deva','சூரியதேவன்'],
 ['Dhruva','துருவம்','Bhumi / Earth deity','பூமாதேவி'],
 ['Vyaghata','வியாகாதம்','Vayu','வாயு'],
 ['Harshana','ஹர்ஷணம்','Bhaga Deva','பகதேவன்'],
 ['Vajra','வஜ்ரம்','Varuna','வருணன்'],
 ['Siddhi','சித்தி','Ganesha','விநாயகர்'],
 ['Vyatipata','வியதீபாதம்','Rudra','ருத்ரர்'],
 ['Variyana','வரீயான்','Kubera','குபேரன்'],
 ['Parigha','பரிகம்','Vishvakarma','விஸ்வகர்மா'],
 ['Shiva','சிவம்','Mitra Deva','மித்ரதேவன்'],
 ['Siddha','சித்தம்','Kartikeya','கார்த்திகேயர்'],
 ['Sadhya','சாத்தியம்','Savitri','சாவித்திரி'],
 ['Shubha','சுபம்','Lakshmi','லட்சுமி'],
 ['Shukla','சுக்லம்','Parvati','பார்வதி'],
 ['Brahma','பிரம்மம்','Ashvini Devas','அசுவினி தேவர்கள்'],
 ['Indra','இந்திரம்','Pitrs','பித்ருக்கள்'],
 ['Vaidhriti','வைதிருதி','Dhriti','திருதி']
];
const MANTRAS = [
 ['For recovery from illness','நோயிலிருந்து நலம்பெறுவதற்கான மந்திரம்','Om Namo Bhagavate Vasudevaya Dhanvantaraye Amrita Kalasha Hastaya Sarva Amaya Nashanaya Trailokya Nathaya Sri Maha Vishnave Namah.'],
 ['Sri Sudarshana Mala Mantra for success in undertakings','செயல்களில் வெற்றி பெறுவதற்கான ஸ்ரீ சுதர்சன மாலை மந்திரம்','Om Shreem Hreem Kleem Krishnaya Govindaya Gopijana Vallabhaya ... Sri Maha Sudarshanaya ... Hum Phat ... Svaha.'],
 ['Sri Santana Gopala Mantra for child blessing','சந்தான பாக்கியத்திற்கான ஸ்ரீ சந்தான கோபால மந்திரம்','Om Devaki Suta Govinda Vasudeva Jagatpate | Dehime Tanayam Krishna Tvamaham Sharanam Gatah || Deva Deva Jagannatha Gotra Vriddhi Karo Prabhu | Dehime Tanayam Sheeghram Ayushmantam Yashasvinam ||'],
 ['Sri Ashta Lakshmi Mala Mantra','ஸ்ரீ அஷ்டலட்சுமி மாலை மந்திரம்','Om Namo Bhagavate Loka Vashikara Mohini, Om Shreem Hreem Kleem; Adi Lakshmi, Santana Lakshmi, Gaja Lakshmi, Dhana Lakshmi, Dhanya Lakshmi, Vijaya Lakshmi, Veera Lakshmi, Aishwarya Lakshmi ... Svaha.'],
 ['Lakshmi Hayagriva Mantra for education and knowledge','கல்வி மற்றும் அறிவைப் பெறுவதற்கான லட்சுமி ஹயக்ரீவர் மந்திரம்','Jnanandamayam Devam Nirmala Sphatikakritim | Adharam Sarva Vidyanam Hayagrivam Upasmahe ||'],
 ['Swayamvara Parvati Mantra for marriage','திருமணத்திற்கான சுயம்வர பார்வதி மந்திரம்','Om Hreem Yogini Yogini Yogeshwari Yoga Bhayankari | Sakala Sthavara Jangamasya Mukha Hridayam Mamavasham Akarshaya Svaha ||'],
 ['Mahalakshmi Moola Mantra','ஸ்ரீ மகாலட்சுமி மூல மந்திரம்','Om Shreem Hreem Shreem Kamale Kamalalaye | Praseeda Praseeda Shreem Hreem Shreem Om Mahalakshmyai Namah ||'],
 ['Mahalakshmi Gayatri','ஸ்ரீ மகாலட்சுமி காயத்ரி மந்திரம்','Om Mahadevyai Cha Vidmahe Vishnupatnyai Cha Dheemahi | Tanno Lakshmih Prachodayat ||'],
 ['Panchamukha Hanuman Mala Mantra','பஞ்சமுக ஆஞ்சநேயர் மாலை மந்திரம்','Om Ramadutaya Anjaneyaya Vayuputraya Mahabalaya ... Sita Hanumat Ramachandra Paramatmane ... Panchamukhi Hanumate Namah.'],
 ['Sri Narasimha Maha Mantra','ஸ்ரீ நரசிம்ம மகா மந்திரம்','Om Ugram Veeram Maha Vishnum Jvalantam Sarvato Mukham | Nrisimham Bhishanam Bhadram Mrityor Mrityum Namamyaham ||'],
 ['Maha Mrityunjaya Mantra','மகா மிருத்யுஞ்ஜய மந்திரம்','Om Tryambakam Yajamahe Sugandhim Pushtivardhanam | Urvarukamiva Bandhanan Mrityor Mukshiya Maamritat ||']
];
const localRows = (rows, ta, keys) => rows.map(row => {
  const obj = {};
  keys.forEach((key, i) => obj[key] = row[ta ? i * 2 + 1 : i * 2]);
  return obj;
});
function signIndex(value) {
  const raw = value && typeof value === 'object'
    ? (value.rasi ?? value.sign ?? value.name ?? value.value ?? '')
    : value;
  const q = String(raw ?? '').trim().toLowerCase();
  let i = SIGN_EN.findIndex(x => x.toLowerCase() === q);
  if (i >= 0) return i;
  return SIGN_TA.indexOf(String(raw ?? '').trim());
}
function planetKey(value) {
  const q = String(value ?? '').trim();
  const taToEn = {'சூரியன்':'Sun','சந்திரன்':'Moon','செவ்வாய்':'Mars','புதன்':'Mercury','குரு':'Jupiter','சுக்கிரன்':'Venus','சனி':'Saturn','ராகு':'Rahu','கேது':'Ketu'};
  if (taToEn[q]) return taToEn[q];
  const canonical = ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'];
  return canonical.find(name => name.toLowerCase() === q.toLowerCase()) || q;
}
function localPlanet(name, ta) {
  const canonical = planetKey(name);
  return ta ? (PLANET_ALIASES[canonical] || canonical) : canonical;
}
function signLord(sign, ta) { return ta ? SIGN_LORD_TA[sign] : SIGN_LORD[sign]; }
function deityPair(planet, ta) {
  const key = planetKey(planet);
  return (ta ? DEITY_TA : DEITY)[key] || ['—','—'];
}
function karakaPlanet(phase2, keyword) {
  const list = Array.isArray(phase2?.charaKarakas) ? phase2.charaKarakas : [];
  const aliases = {
    atmakaraka: ['atmakaraka', 'ஆத்மகாரக'],
    amatya: ['amatyakaraka', 'அமாத்யகாரக', 'அமாத்யகார'],
    bhratru: ['bhratrukaraka', 'bhratrikaraka', 'பிராத்ருகாரக', 'ப்ராத்ருகாரக', 'பிராத்ருகார']
  };
  const wanted = aliases[keyword.toLowerCase()] || [keyword.toLowerCase()];
  const norm = value => String(value ?? '').toLowerCase().replace(/\s/g, '');
  const row = list.find(x => wanted.some(alias => norm(x?.karaka).includes(norm(alias))));
  return row?.planet || '';
}
function d20HouseRow(chart, d20, house, label, basis, ta) {
  if (!d20?.lagna?.rasi) return {
    type:label,basis,indicator:'—',primaryDeity:'—',avatar:'—',
    explanation:ta?'D20 லக்னத் தரவு கிடைக்கவில்லை.':'D20 Lagna data is unavailable.'
  };
  const lagnaSign = signIndex(d20.lagna.rasi);
  if (lagnaSign < 0) return {
    type:label,basis,indicator:'—',primaryDeity:'—',avatar:'—',
    explanation:ta?'D20 ராசி அடையாளம் கிடைக்கவில்லை.':'Unable to identify the D20 sign.'
  };
  const sign = (lagnaSign + house - 1) % 12;
  const occupants = (d20.planets || []).filter(p => signIndex(p.rasi) === sign);
  const natal = Array.isArray(chart?.planets) ? chart.planets : [];
  let selected = null;
  if (occupants.length) {
    selected = [...occupants].sort((a,b) => {
      const score = p => {
        const key = planetKey(p.planet);
        const natalP = natal.find(x => planetKey(x.name) === key);
        const n = Number(natalP?.strength6?.totalVirupa);
        return Number.isFinite(n) ? n : -Infinity;
      };
      return score(b) - score(a);
    })[0];
  }
  const planet = selected?.planet || signLord(sign,ta);
  const pair = deityPair(planet,ta);
  const rasiName = ta ? SIGN_TA[sign] : SIGN_EN[sign];
  const indicator = [localPlanet(planet,ta),rasiName].join(' / ');
  const reason = occupants.length
    ? (ta ? (occupants.length > 1 ? 'அந்த D20 வீட்டில் உள்ள கிரகங்களில் கிடைக்கும் ஷட்பலத்தின் அடிப்படையில் வலுவான கிரகம் தேர்வு செய்யப்பட்டது.' : 'D20 வீட்டில் உள்ள கிரகம் முன்னுரிமையாக எடுத்துக்கொள்ளப்பட்டது.') : (occupants.length > 1 ? 'The strongest available Shadbala among D20 occupants is selected.' : 'The D20 house occupant takes priority.'))
    : (ta ? 'D20 வீடு காலியாக இருப்பதால் அந்த ராசியின் அதிபதி எடுத்துக்கொள்ளப்பட்டது.' : 'The D20 house is empty, so its sign lord is selected.');
  return {type:label,basis,indicator,primaryDeity:pair[0],avatar:pair[1],
    explanation:(ta ? 'D20 ' : 'D20 ')+rasiName+' — '+reason};
}
export function buildAdditionalReferences(chart, advanced, lang='ta') {
  const ta = lang !== 'en';
  const d20 = (advanced?.vargas || []).find(v => v?.division === 'D-20');
  const d9 = (advanced?.vargas || []).find(v => v?.division === 'D-9');
  const phase2 = advanced?.phase2 || {};
  const rows = [];
  rows.push(d20HouseRow(chart,d20,2,ta?'குல தெய்வச் சுட்டு':'Kula Devata Indication',ta?'D20 → 2ஆம் வீடு → அதிக வலிமையுள்ள கிரகம் / ராசி அதிபதி':'D20 → 2nd house → strongest occupant / sign lord',ta));
  rows.push(d20HouseRow(chart,d20,4,ta?'கிராம தெய்வச் சுட்டு':'Grama Devata Indication',ta?'D20 → 4ஆம் வீடு → அதிக வலிமையுள்ள கிரகம் / ராசி அதிபதி':'D20 → 4th house → strongest occupant / sign lord',ta));
  const karakamsha = signIndex(phase2.karakamsha);
  const atmakaraka = karakaPlanet(phase2,'atmakaraka');
  const amatyakaraka = karakaPlanet(phase2,'amatya');
  const bhratrukaraka = karakaPlanet(phase2,'bhratru');
  const karakamsha12 = karakamsha >= 0 ? (karakamsha + 11) % 12 : -1;
  const karakamsha9 = karakamsha >= 0 ? (karakamsha + 8) % 12 : -1;
  if (karakamsha >= 0) {
    const ishtaLord = signLord(karakamsha12,ta);
    const dharmaLord = signLord(karakamsha9,ta);
    rows.push({type:ta?'இஷ்ட தெய்வச் சுட்டு':'Ishta Devata Indication',
      basis:ta?'ஆத்மகாரக → D9 காரகாம்சம் → 12ஆம் வீடு':'Atmakaraka → D9 Karakamsha → 12th house',
      indicator:[localPlanet(ishtaLord,ta),ta?SIGN_TA[karakamsha12]:SIGN_EN[karakamsha12]].join(' / '),
      primaryDeity:deityPair(ishtaLord,ta)[0],avatar:deityPair(ishtaLord,ta)[1],
      explanation:ta?'காரகாம்சத்திலிருந்து 12ஆம் ராசியின் அதிபதி அடிப்படையாக எடுத்துக்கொள்ளப்பட்டது.':'The lord of the 12th sign from Karakamsha is used.'});
    rows.push({type:ta?'தர்ம தெய்வச் சுட்டு':'Dharma Devata Indication',
      basis:ta?'ஆத்மகாரக → D9 காரகாம்சம் → 9ஆம் வீடு':'Atmakaraka → D9 Karakamsha → 9th house',
      indicator:[localPlanet(dharmaLord,ta),ta?SIGN_TA[karakamsha9]:SIGN_EN[karakamsha9]].join(' / '),
      primaryDeity:deityPair(dharmaLord,ta)[0],avatar:deityPair(dharmaLord,ta)[1],
      explanation:ta?'காரகாம்சத்திலிருந்து 9ஆம் ராசியின் அதிபதி அடிப்படையாக எடுத்துக்கொள்ளப்பட்டது.':'The lord of the 9th sign from Karakamsha is used.'});
  } else {
    rows.push({type:ta?'இஷ்ட / தர்ம தெய்வச் சுட்டு':'Ishta / Dharma Devata Indication',
      basis:ta?'காரகாம்சத் தரவு தேவை':'Karakamsha required',indicator:'—',primaryDeity:'—',avatar:'—',
      explanation:ta?'காரகாம்சம் கிடைக்கவில்லை.':'Karakamsha is unavailable.'});
  }
  const amkPlanet = planetKey(amatyakaraka);
  const amkD9 = (d9?.planets || []).find(p => planetKey(p.planet) === amkPlanet);
  const amkSign = signIndex(amkD9?.rasi);
  if (amkSign >= 0) {
    const palanaSign = (amkSign + 5) % 12;
    const palanaLord = signLord(palanaSign,ta);
    rows.push({type:ta?'பாலன தெய்வச் சுட்டு':'Palana Devata Indication',
      basis:ta?'அமாத்யகாரக → D9 → 6ஆம் வீடு':'Amatyakaraka → D9 → 6th house',
      indicator:[localPlanet(palanaLord,ta),ta?SIGN_TA[palanaSign]:SIGN_EN[palanaSign]].join(' / '),
      primaryDeity:deityPair(palanaLord,ta)[0],avatar:deityPair(palanaLord,ta)[1],
      explanation:ta?'அமாத்யகாரகத்தின் D9 ராசியிலிருந்து 6ஆம் ராசி அதிபதி பயன்படுத்தப்பட்டது.':'The lord of the 6th sign from the Amatyakaraka D9 sign is used.'});
  }
  const bk = bhratrukaraka || '';
  const bkD9 = (d9?.planets || []).find(p => planetKey(p.planet) === planetKey(bk));
  rows.push({type:ta?'குரு தெய்வச் சுட்டு':'Guru Devata Indication',
    basis:ta?'பிராத்ரிகாரக → நவாம்ச ராசி':'Bhratrikaraka → Navamsa sign',
    indicator:[localPlanet(bk,ta),bkD9?.rasi || '—'].filter(Boolean).join(' / ') || '—',
    primaryDeity:ta?'குரு தத்துவச் சுட்டு':'Guru principle indication',avatar:'—',
    explanation:ta?'பிராத்ரிகாரக நவாம்சம் வழிகாட்டும் சுட்டு மட்டுமே; குறிப்பிட்ட தெய்வம் கட்டாயப்படுத்தப்படவில்லை.':'A Bhratrikaraka/Navamsa indication only; no fixed primary deity is forced.'});
  rows.push(d20HouseRow(chart,d20,5,ta?'உபாசனை தெய்வச் சுட்டு':'Upasana Devata Indication',ta?'D20 → 5ஆம் வீடு → பக்தி சுட்டு':'D20 → 5th house → devotional indication',ta));
  const loc = arr => arr.map(row => ta
    ? {name:row[1],deity:row[3]}
    : {name:row[0],deity:row[2]});
  return {
    dailyMantras: MANTRAS.map(row => ({title:row[ta?1:0], mantra:row[2]})),
    adhidevatas: {
      nakshatras: loc(NAKSHATRA_DEITY),
      shuklaTithis: loc(SHUKLA),
      krishnaTithis: loc(KRISHNA),
      yogas: loc(YOGA),
      karanas: KARANA_ROWS.map(row => ta
        ? {name:row[1],lord:row[3],animal:row[5],deity:row[7],temple:row[9]}
        : {name:row[0],lord:row[2],animal:row[4],deity:row[6],temple:row[8]})
    },
    deities: rows
  };
}
export { STAR_EN, STAR_TA, SIGN_EN, SIGN_TA };
