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
  { id: 'spirituality', ta: 'ஆன்மிகம் மற்றும் உள்நோக்கு', en: 'Spirituality and inner development', houses: [9, 12, 5, 8], vargas: ['D20'], karakas: ['Jupiter', 'Ketu', 'Saturn'] }
]);

export const DOMAIN_BY_ID = new Map(DOMAIN_DEFINITIONS.map(domain => [domain.id, domain]));
