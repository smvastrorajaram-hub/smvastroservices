/** Domain map used only by Prediction Engine V2. House links indicate relevance, not good/bad results. */

export const DOMAIN_DEFINITIONS = Object.freeze([
  { id: 'career', ta: 'தொழில் மற்றும் பணிப்பாதை', en: 'Career and professional direction', houses: [10, 6, 2, 11], vargas: ['D10'], karakas: ['Sun', 'Saturn', 'Mercury'] },
  { id: 'jobchange', ta: 'வேலை மாற்றம் மற்றும் பதவி மாற்றம்', en: 'Job change and role transition', houses: [10, 6, 3, 11], vargas: ['D10'], karakas: ['Saturn', 'Mercury', 'Rahu'] },
  { id: 'skills', ta: 'திறன்கள், தொடர்பு மற்றும் முயற்சி', en: 'Skills, communication and self-effort', houses: [3, 5, 10], vargas: ['D10', 'D24'], karakas: ['Mercury', 'Mars', 'Jupiter'] },
  { id: 'turningpoints', ta: 'வாழ்க்கை திருப்பங்கள்', en: 'Major life transitions', houses: [1, 8, 9, 10], vargas: ['D9', 'D10'], karakas: ['Saturn', 'Rahu', 'Ketu'] },
  { id: 'business', ta: 'வணிகம் மற்றும் சுயதொழில்', en: 'Business and self-employment', houses: [7, 10, 2, 11], vargas: ['D10'], karakas: ['Mercury', 'Jupiter', 'Saturn'] },
  { id: 'finance', ta: 'பணம், வருமானம் மற்றும் சேமிப்பு', en: 'Finance, income and savings', houses: [2, 11, 5, 9], vargas: ['D2'], karakas: ['Jupiter', 'Venus', 'Mercury'] },
  { id: 'marriage', ta: 'திருமணம் மற்றும் துணைவர் உறவு', en: 'Marriage and partnership', houses: [7, 2, 11, 8], vargas: ['D9'], karakas: ['Venus', 'Jupiter'] },
  { id: 'children', ta: 'குழந்தைகள் மற்றும் பெற்றோர் பொறுப்பு', en: 'Children and parenting', houses: [5, 2, 9, 11], vargas: ['D7'], karakas: ['Jupiter'] },
  { id: 'education', ta: 'கல்வி மற்றும் அறிவுத் திறன்', en: 'Education and learning', houses: [4, 5, 9], vargas: ['D24'], karakas: ['Mercury', 'Jupiter'] },
  { id: 'property', ta: 'வீடு, நிலம் மற்றும் சொத்து', en: 'Home, land and property', houses: [4, 2, 11, 12], vargas: ['D4'], karakas: ['Mars', 'Venus', 'Moon'] },
  { id: 'debtcompetition', ta: 'கடன், போட்டி மற்றும் எதிர்ப்புகள்', en: 'Debt, competition and opposition', houses: [6, 8, 11], vargas: ['D6'], karakas: ['Mars', 'Saturn'] },
  { id: 'health', ta: 'உடல்நலம் மற்றும் நலவாழ்வு', en: 'Health and wellbeing', houses: [1, 6, 8, 12], vargas: ['D6', 'D30'], karakas: ['Sun', 'Moon', 'Saturn'] },
  { id: 'family', ta: 'குடும்பம் மற்றும் இல்லச் சூழல்', en: 'Family and domestic life', houses: [2, 4], vargas: ['D9', 'D12'], karakas: ['Moon', 'Jupiter'] },
  { id: 'parents', ta: 'பெற்றோர் மற்றும் வழிகாட்டுதல்', en: 'Parents and guidance', houses: [4, 9, 10], vargas: ['D12'], karakas: ['Sun', 'Moon', 'Jupiter'] },
  { id: 'siblings', ta: 'சகோதரர்கள் மற்றும் உடன்பிறப்புகள்', en: 'Siblings and close relatives', houses: [3, 11], vargas: ['D3'], karakas: ['Mars'] },
  { id: 'foreigntravel', ta: 'வெளிநாடு, பயணம் மற்றும் இடமாற்றம்', en: 'Foreign travel and relocation', houses: [9, 12, 7, 4], vargas: ['D4', 'D9'], karakas: ['Rahu', 'Moon', 'Jupiter'] },
  { id: 'status', ta: 'புகழ், அங்கீகாரம் மற்றும் சமூக நிலை', en: 'Recognition, reputation and standing', houses: [10, 11, 1], vargas: ['D10'], karakas: ['Sun', 'Jupiter', 'Saturn'] },
  { id: 'fortune', ta: 'பாக்கியம் மற்றும் வாழ்க்கை வாய்ப்புகள்', en: 'Fortune and opportunity', houses: [9, 5, 1], vargas: ['D9'], karakas: ['Jupiter', 'Sun'] },
  { id: 'spirituality', ta: 'ஆன்மிகம் மற்றும் உள்நோக்கு', en: 'Spirituality and inner development', houses: [9, 12, 5, 8], vargas: ['D20'], karakas: ['Jupiter', 'Ketu', 'Saturn'] },

  // Detailed life-area expansion adapted from the user-supplied Deep Prediction package.
  // These are V2-owned topic definitions: all polarity/evidence is recalculated by V2.
  { id: 'govjob', ta: 'அரசு வேலை மற்றும் பொதுத்துறை வாய்ப்பு', en: 'Government and public-sector career', primaryHouses:[10,6], secondaryHouses:[1,9,11], houses:[10,6,1,9,11], vargas:["D10"], karakas:["Sun","Saturn"] },
  { id: 'foreign', ta: 'வெளிநாட்டு வாய்ப்பு மற்றும் குடியேற்றம்', en: 'Overseas opportunity and settlement', primaryHouses:[12,9], secondaryHouses:[3,7,10], houses:[12,9,3,7,10], vargas:["D4","D10"], karakas:["Rahu","Saturn"] },
  { id: 'income', ta: 'ஊதிய உயர்வு மற்றும் வருமானப் பெருக்கம்', en: 'Pay growth and additional income', primaryHouses:[11,2], secondaryHouses:[10,9], houses:[11,2,10,9], vargas:["D2","D10"], karakas:["Jupiter","Mercury"] },
  { id: 'investment', ta: 'முதலீட்டு ஒழுங்கு மற்றும் அபாய மேலாண்மை', en: 'Investment discipline and risk management', primaryHouses:[5,8,11], secondaryHouses:[2,9], houses:[5,8,11,2,9], vargas:["D2"], karakas:["Jupiter","Rahu"] },
  { id: 'inheritance', ta: 'பரம்பரைச் சொத்து மற்றும் வாரிசுரிமை', en: 'Inheritance and estate matters', primaryHouses:[8,2], secondaryHouses:[4,9,11], houses:[8,2,4,9,11], vargas:["D2","D4"], karakas:["Saturn","Ketu"] },
  { id: 'legal', ta: 'சட்ட விவகாரங்கள் மற்றும் தீர்வு முயற்சிகள்', en: 'Legal matters and dispute resolution', primaryHouses:[6,8], secondaryHouses:[7,12], houses:[6,8,7,12], vargas:["D6"], karakas:["Saturn","Mars"] },
  { id: 'rivals', ta: 'போட்டியாளர்கள் மற்றும் எதிர்ப்பை கையாளுதல்', en: 'Competition and opposition management', primaryHouses:[6,7], secondaryHouses:[8,12], houses:[6,7,8,12], vargas:["D6"], karakas:["Mars","Rahu"] },
  { id: 'vehicles', ta: 'வாகனம் மற்றும் வசதிப் பொருட்கள்', en: 'Vehicles and material comforts', primaryHouses:[4,11], secondaryHouses:[2,7], houses:[4,11,2,7], vargas:["D4"], karakas:["Venus","Moon"] },
  { id: 'love', ta: 'காதல் மற்றும் மனம் சார்ந்த உறவு', en: 'Romantic relationships', primaryHouses:[5,7], secondaryHouses:[11,12], houses:[5,7,11,12], vargas:["D9"], karakas:["Venus","Moon"] },
  { id: 'spouse', ta: 'வாழ்க்கைத் துணையின் இயல்பு மற்றும் பின்னணி', en: 'Spouse and shared-life context', primaryHouses:[7], secondaryHouses:[2,1], houses:[7,2,1], vargas:["D9"], karakas:["Venus","Jupiter"] },
  { id: 'harmony', ta: 'திருமண வாழ்வின் இணக்கம் மற்றும் சவால்கள்', en: 'Marital harmony and shared responsibilities', primaryHouses:[7,2], secondaryHouses:[4,8,12], houses:[7,2,4,8,12], vargas:["D9"], karakas:["Venus","Jupiter"] },
  { id: 'mind', ta: 'மன அமைதி மற்றும் உணர்வு சமநிலை', en: 'Emotional balance and mental wellbeing', primaryHouses:[4,1], secondaryHouses:[5,12], houses:[4,1,5,12], vargas:["D30"], karakas:["Moon"] },
  { id: 'intellect', ta: 'அறிவுக்கூர்மை மற்றும் பகுப்பாய்வு திறன்', en: 'Intellect, memory and analytical ability', primaryHouses:[5,3], secondaryHouses:[2,4], houses:[5,3,2,4], vargas:["D24"], karakas:["Mercury","Jupiter"] },
  { id: 'creativity', ta: 'கலை மற்றும் படைப்பாற்றல் வெளிப்பாடு', en: 'Creativity and artistic expression', primaryHouses:[5,3], secondaryHouses:[2,11], houses:[5,3,2,11], vargas:["D24","D7"], karakas:["Venus","Mercury"] },
  { id: 'research', ta: 'ஆராய்ச்சி மற்றும் ஆழ்ந்த நிபுணத்துவம்', en: 'Research and specialist expertise', primaryHouses:[8,12], secondaryHouses:[5,9], houses:[8,12,5,9], vargas:["D24","D20"], karakas:["Ketu","Saturn"] },
  { id: 'friends', ta: 'நண்பர்கள் மற்றும் ஆதரவு வலையமைப்பு', en: 'Friendships and support networks', primaryHouses:[11,3], secondaryHouses:[7,5], houses:[11,3,7,5], vargas:["D3"], karakas:["Mercury","Jupiter"] },
  { id: 'fame', ta: 'புகழ் மற்றும் பொது அடையாளம்', en: 'Public reputation and visibility', primaryHouses:[10,1], secondaryHouses:[5,11], houses:[10,1,5,11], vargas:["D10"], karakas:["Sun","Rahu"] },
  { id: 'leadership', ta: 'தலைமை மற்றும் நிர்வாக ஆற்றல்', en: 'Leadership and management', primaryHouses:[1,10], secondaryHouses:[3,9], houses:[1,10,3,9], vargas:["D10"], karakas:["Sun","Mars"] },
  { id: 'stamina', ta: 'துணிவு மற்றும் செயல் தாங்குதிறன்', en: 'Initiative and physical resilience', primaryHouses:[3,1], secondaryHouses:[6,10], houses:[3,1,6,10], vargas:["D6"], karakas:["Mars","Sun"] },
  { id: 'dharma', ta: 'தர்மம் மற்றும் ஆன்மிகச் சேவை', en: 'Dharma, pilgrimage and service', primaryHouses:[9,12], secondaryHouses:[5,1], houses:[9,12,5,1], vargas:["D20"], karakas:["Jupiter","Ketu"] },
  { id: 'tech', ta: 'தொழில்நுட்பம் மற்றும் புதுமை முயற்சி', en: 'Technology and innovation', primaryHouses:[3,10,11], secondaryHouses:[5,8], houses:[3,10,11,5,8], vargas:["D10","D24"], karakas:["Mercury","Rahu"] },
  { id: 'laterlife', ta: 'மூப்புக் காலம் மற்றும் ஓய்வு வாழ்க்கை', en: 'Later life and retirement planning', primaryHouses:[12,4], secondaryHouses:[10,9], houses:[12,4,10,9], vargas:["D12","D9"], karakas:["Saturn","Ketu"] }
]);

export const DOMAIN_BY_ID = new Map(DOMAIN_DEFINITIONS.map(domain => [domain.id, domain]));
