/**
 * First event taxonomy for Prediction Engine V2.
 * The copy is life-event language only; rule evidence and chart reasoning
 * remain in the internal event assessment and are never rendered.
 * Rule mappings are provisional Jyotisha hypotheses and require expert
 * review and outcome validation before production use.
 */
export const EVENT_CATALOG_VERSION = 'smv-life-events-v2.2.0';

export const EVENT_RULES = Object.freeze([
  {
    "id": "career_advancement",
    "domain": "career",
    "subdomain": "career_advancement",
    "title": {
      "ta": "தொழில் முன்னேற்றம் மற்றும் பதவி உயர்வு",
      "en": "Career advancement and promotion"
    },
    "houses": [
      10,
      11,
      9
    ],
    "varga": "D10",
    "positive": {
      "ta": "பதவி உயர்வு, முக்கியப் பொறுப்பு அல்லது பணியில் அங்கீகாரம் பெறும் வாய்ப்புகள் உருவாகலாம். உங்கள் திறன்கள் வெளிப்படும் பணிகள் மூலம் அடுத்த நிலைக்கு நகரும் சூழல் அமையலாம்.",
      "en": "Opportunities may emerge for promotion, greater responsibility or recognition at work. Visible delivery of your skills may help you move to the next professional level."
    },
    "pressure": {
      "ta": "பதவி உயர்வு அல்லது அங்கீகாரம் எதிர்பார்த்ததைவிட மெதுவாக அமையலாம். பொறுப்புகள் அதிகரித்தாலும் அதற்கேற்ற முடிவுகள் கிடைக்க கூடுதல் முயற்சி தேவைப்படலாம்.",
      "en": "Promotion or recognition may take longer than expected. Responsibilities may increase before the corresponding results become clear."
    },
    "guidance": {
      "ta": "செய்த பணிகளின் விளைவுகளைப் பதிவு செய்து, அடுத்த நிலைக்குத் தேவையான திறன்களை முறையாக வளர்த்துக்கொள்ளுங்கள்.",
      "en": "Document measurable work outcomes and deliberately develop the skills needed for the next level."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "professional_role_evolution",
    "domain": "career",
    "subdomain": "professional_role_evolution",
    "title": {
      "ta": "பணிப்பாதை மற்றும் தொழில்முறை மாற்றம்",
      "en": "Professional role and career transition"
    },
    "houses": [
      6,
      10,
      12
    ],
    "varga": "D10",
    "positive": {
      "ta": "புதிய பணிப்பங்கு, துறைமாற்றம் அல்லது வேலை செய்யும் முறையில் மாற்றம் ஏற்படும் வாய்ப்பு உள்ளது. தற்போதைய அனுபவத்தை வேறு பொறுப்பில் பயன்படுத்தும் சூழல் உருவாகலாம்.",
      "en": "A new role, department shift or change in working arrangement may become possible. Your existing experience may be applied in a different responsibility."
    },
    "pressure": {
      "ta": "மாற்றம் தொடர்பான முடிவுகள் தாமதமாகலாம்; பழைய பொறுப்புகளிலிருந்து புதிய நிலைக்கு மாறும்போது கூடுதல் ஒத்துழைப்பும் தெளிவான திட்டமிடலும் தேவைப்படலாம்.",
      "en": "Decisions around a transition may be delayed. Moving from existing duties into a new role may require extra coordination and careful planning."
    },
    "guidance": {
      "ta": "மாற்று வாய்ப்புகளை ஒப்பிட்டு, நிபந்தனைகள் மற்றும் பொறுப்புகளைத் தெளிவுபடுத்திய பிறகே முடிவு எடுங்கள்.",
      "en": "Compare alternatives and clarify duties and terms before committing to a change."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "job_transfer_or_role_change",
    "domain": "jobchange",
    "subdomain": "job_transfer_or_role_change",
    "title": {
      "ta": "வேலை மாற்றம் மற்றும் இடமாற்றம்",
      "en": "Job change, transfer and role shift"
    },
    "houses": [
      3,
      6,
      10
    ],
    "varga": "D10",
    "positive": {
      "ta": "புதிய வேலை, பணியிடம் மாற்றம் அல்லது வேறு பொறுப்புக்குச் செல்லும் வாய்ப்பு உருவாகலாம். தொடர்புகள் மற்றும் முன் அனுபவம் இந்த மாற்றத்தில் உதவக்கூடும்.",
      "en": "A new job, workplace transfer or move into a different responsibility may become possible. Professional contacts and prior experience may help the transition."
    },
    "pressure": {
      "ta": "விண்ணப்பம், தேர்வு அல்லது இடமாற்ற ஒப்புதல் போன்ற கட்டங்களில் காத்திருப்பு நீளலாம். மாற்றத்தைத் தேர்வு செய்யும்போது வேலைச் சூழல் மற்றும் நீண்டகால நிலைத்தன்மையை கவனிக்க வேண்டும்.",
      "en": "Waiting may extend through applications, selection or transfer approval. Consider the work environment and long-term stability when choosing a change."
    },
    "guidance": {
      "ta": "வாய்ப்புகளைத் தொடர்ந்து கண்காணித்து, ஆவணங்கள் மற்றும் நேர்காணல் தயாரிப்பை முன்கூட்டியே வைத்திருங்கள்.",
      "en": "Track opportunities consistently and keep documents and interview preparation ready."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "employment_reentry",
    "domain": "jobchange",
    "subdomain": "employment_reentry",
    "title": {
      "ta": "வேலை வாய்ப்பு மற்றும் மீண்டும் பணியில் இணைதல்",
      "en": "Employment opportunity and return to work"
    },
    "houses": [
      6,
      10,
      11
    ],
    "varga": "D10",
    "positive": {
      "ta": "வேலை தேடல் அல்லது இடைவேளைக்குப் பிறகு மீண்டும் பணியில் இணைவதற்கான வாய்ப்புகள் திறக்கலாம். பொருத்தமான தொடர்பு அல்லது தேர்வு செயல்முறை மூலம் முன்னேற்றம் கிடைக்கலாம்.",
      "en": "Opportunities to secure work or return after a break may open. Progress may come through a suitable contact or selection process."
    },
    "pressure": {
      "ta": "வேலை கிடைக்கும் செயல்முறை படிப்படியாக நகரலாம்; ஆரம்ப வாய்ப்புகள் எதிர்பார்த்த நிலை அல்லது வருமானத்துடன் பொருந்தாமல் இருக்கலாம்.",
      "en": "The employment process may move gradually, and initial opportunities may not fully match the role or income you expect."
    },
    "guidance": {
      "ta": "திறன்களைப் புதுப்பித்து, பொருத்தமான பணிகளுக்கு தொடர்ச்சியாக விண்ணப்பியுங்கள்.",
      "en": "Refresh your skills and apply consistently to roles that fit your experience."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "qualification_and_skill_growth",
    "domain": "skills",
    "subdomain": "qualification_and_skill_growth",
    "title": {
      "ta": "திறன் மேம்பாடு மற்றும் தகுதி பெறுதல்",
      "en": "Skill development and qualifications"
    },
    "houses": [
      3,
      5,
      9
    ],
    "varga": "D24",
    "positive": {
      "ta": "புதிய திறனை கற்றல், சான்றிதழ் பெறுதல் அல்லது தொழில்முறை தகுதியை மேம்படுத்துதல் போன்ற முயற்சிகள் பலன் தரக்கூடும். கற்றதை நடைமுறையில் பயன்படுத்தும் வாய்ப்பும் உருவாகலாம்.",
      "en": "Efforts to learn a new skill, earn a certification or strengthen professional qualifications may be productive. Opportunities may arise to apply what you learn."
    },
    "pressure": {
      "ta": "கற்றல் அல்லது தேர்வு முயற்சிகளில் கவனம் சிதறல், காலதாமதம் அல்லது மீண்டும் பயிற்சி தேவைப்படும் நிலை வரலாம்.",
      "en": "Learning or examination efforts may face distraction, delay or a need for repeated practice."
    },
    "guidance": {
      "ta": "ஒரு தெளிவான கற்றல் இலக்கை அமைத்து, பயிற்சி மற்றும் மதிப்பீட்டிற்கு நிரந்தர நேரம் ஒதுக்குங்கள்.",
      "en": "Set one clear learning goal and reserve regular time for practice and assessment."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "communication_and_project_delivery",
    "domain": "skills",
    "subdomain": "communication_and_project_delivery",
    "title": {
      "ta": "தொடர்புத்திறன் மற்றும் திட்ட நிறைவேற்றம்",
      "en": "Communication and project delivery"
    },
    "houses": [
      3,
      10,
      11
    ],
    "varga": "D24",
    "positive": {
      "ta": "எழுத்து, பேச்சு, கற்பித்தல் அல்லது தொழில்நுட்பத் தொடர்பு மூலம் உங்கள் திறனை வெளிப்படுத்தும் வாய்ப்பு அமையலாம். குழுப் பணியில் உங்கள் பங்களிப்பு கவனிக்கப்படலாம்.",
      "en": "Writing, speaking, teaching or technical communication may provide ways to demonstrate your abilities. Your contribution to team projects may receive attention."
    },
    "pressure": {
      "ta": "கருத்துப் பரிமாற்றத்தில் தவறான புரிதல் அல்லது கடைசி நேரப் பணிமாற்றம் நிகழலாம். முக்கிய முடிவுகளை முன்கூட்டியே எழுத்தில் உறுதிப்படுத்தினால் திட்டத்தின் ஓட்டத்தைப் பாதுகாக்கலாம்.",
      "en": "Last-minute changes or misunderstandings may interrupt project delivery. Confirm key decisions in writing and keep updates timely."
    },
    "guidance": {
      "ta": "முக்கிய முடிவுகள் மற்றும் ஒப்பந்தங்களை எழுத்தில் உறுதிப்படுத்தி, பணிநிலையைத் தொடர்ந்து பகிருங்கள்.",
      "en": "Confirm important decisions in writing and keep stakeholders updated on progress."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "residence_and_life_phase_change",
    "domain": "turningpoints",
    "subdomain": "residence_and_life_phase_change",
    "title": {
      "ta": "வசிப்பிடம் மற்றும் வாழ்க்கைச் சூழல் மாற்றம்",
      "en": "Residence and life-setting transition"
    },
    "houses": [
      1,
      4,
      9,
      12
    ],
    "varga": "D4",
    "positive": {
      "ta": "வீடு, நகரம் அல்லது குடும்பச் சூழலை மாற்றும் முடிவு முன்னேறலாம். புதிய சூழல் வாழ்க்கையின் அடுத்த கட்டத்திற்கு வழிவகுக்கும் வாய்ப்பு உள்ளது.",
      "en": "A decision involving home, city or family circumstances may move forward. A new setting may open the way to the next phase of life."
    },
    "pressure": {
      "ta": "மாற்றத்திற்கான ஏற்பாடுகள் பல கட்டங்களாக நீளலாம்; குடும்ப ஒத்துழைப்பு, செலவு அல்லது நடைமுறை பொறுப்புகள் கவனமாக கையாளப்பட வேண்டும்.",
      "en": "Arrangements for a transition may take several stages. Family coordination, costs and practical responsibilities will need careful handling."
    },
    "guidance": {
      "ta": "மாற்றத்திற்கு முன் செலவு, காலஅட்டவணை மற்றும் குடும்பத் தேவைகளை ஒருங்கிணைத்து திட்டமிடுங்கள்.",
      "en": "Plan costs, timing and family needs together before making the transition."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "major_responsibility_transition",
    "domain": "turningpoints",
    "subdomain": "major_responsibility_transition",
    "title": {
      "ta": "முக்கிய பொறுப்பு மற்றும் வாழ்க்கைத் திருப்பம்",
      "en": "Major responsibility and life transition"
    },
    "houses": [
      8,
      10,
      12
    ],
    "varga": "D9",
    "positive": {
      "ta": "நீண்டகால முடிவு அல்லது புதிய பொறுப்பு வாழ்க்கையின் முன்னுரிமைகளை மாற்றக்கூடும். பழைய நிலையை மறுசீரமைத்து புதிய பாதையைத் தேர்வு செய்யும் வாய்ப்பு இருக்கலாம்.",
      "en": "A long-term decision or new responsibility may reshape your priorities. There may be an opportunity to reorganize an existing situation and choose a new direction."
    },
    "pressure": {
      "ta": "மாற்றத்தின் போது பழைய பொறுப்புகளை முடிப்பதும் புதிய பொறுப்புகளை ஏற்றுக்கொள்வதும் ஒரே நேரத்தில் சுமையாக உணரப்படலாம்.",
      "en": "Closing old responsibilities while taking on new ones may feel demanding during the transition."
    },
    "guidance": {
      "ta": "முடிவுகளை அவசரப்படுத்தாமல், மாற்றத்தைச் சிறு கட்டங்களாகப் பிரித்து செயல்படுத்துங்கள்.",
      "en": "Avoid rushing decisions; break the transition into manageable stages."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "business_start_or_partnership",
    "domain": "business",
    "subdomain": "business_start_or_partnership",
    "title": {
      "ta": "வணிகத் தொடக்கம் மற்றும் கூட்டாண்மை",
      "en": "Business start and partnership"
    },
    "houses": [
      7,
      10,
      11
    ],
    "varga": "D10",
    "positive": {
      "ta": "புதிய வணிக முயற்சி, சுயதொழில் அல்லது கூட்டாண்மை தொடர்பான வாய்ப்பு உருவாகலாம். சரியான வாடிக்கையாளர் வட்டம் அல்லது தொழில்முறை இணைப்பு வளர்ச்சிக்கு உதவலாம்.",
      "en": "An opportunity may emerge for a new venture, self-employment or partnership. The right client network or professional connection may support progress."
    },
    "pressure": {
      "ta": "தொடக்கச் செலவுகள், பொறுப்புப் பகிர்வு அல்லது கூட்டாளிகளின் எதிர்பார்ப்புகள் தெளிவாக இல்லாவிட்டால் முன்னேற்றம் தாமதமாகலாம்.",
      "en": "Progress may slow if start-up costs, division of responsibilities or partner expectations are unclear."
    },
    "guidance": {
      "ta": "எழுத்துப்பூர்வ ஒப்பந்தம், செலவுத் திட்டம் மற்றும் பொறுப்புப் பகிர்வை முன்கூட்டியே வரையறுக்குங்கள்.",
      "en": "Define written agreements, budgets and responsibilities before proceeding."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "client_growth_and_market_expansion",
    "domain": "business",
    "subdomain": "client_growth_and_market_expansion",
    "title": {
      "ta": "வாடிக்கையாளர் வளர்ச்சி மற்றும் சந்தை விரிவாக்கம்",
      "en": "Client growth and market expansion"
    },
    "houses": [
      2,
      7,
      11
    ],
    "varga": "D10",
    "positive": {
      "ta": "புதிய வாடிக்கையாளர்கள், மீண்டும் வரும் வர்த்தகம் அல்லது புதிய சந்தையை அடையும் வாய்ப்பு உருவாகலாம். சேவைத் தரம் மற்றும் தொடர்பு வட்டம் விரிவடையக்கூடும்.",
      "en": "New clients, repeat business or access to a new market may become possible. Service quality and professional networks may expand."
    },
    "pressure": {
      "ta": "வாடிக்கையாளர் வருகை சீரற்றதாக இருக்கலாம்; வருவாய் கிடைக்கும் நேரமும் செலவுகளைச் சமாளிக்கும் நேரமும் ஒத்துப்போகாமல் போகலாம்.",
      "en": "Client demand may fluctuate, and the timing of receipts may not match operating expenses."
    },
    "guidance": {
      "ta": "வாடிக்கையாளர் பின்தொடர்பு, பணப்புழக்கக் கண்காணிப்பு மற்றும் சேவைத் தரத்தை ஒரே முறையில் பராமரியுங்கள்.",
      "en": "Maintain consistent client follow-up, cash-flow tracking and service quality."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "income_and_earning_growth",
    "domain": "finance",
    "subdomain": "income_and_earning_growth",
    "title": {
      "ta": "வருமானம் மற்றும் சம்பாதிக்கும் வாய்ப்பு",
      "en": "Income and earning opportunities"
    },
    "houses": [
      2,
      10,
      11
    ],
    "varga": "D2",
    "positive": {
      "ta": "பணி, தொழில் அல்லது கூடுதல் பொறுப்பின் மூலம் வருமானம் மேம்படும் வாய்ப்பு இருக்கலாம். முன்பு செய்த முயற்சிகளுக்கான பொருளாதார பலன் படிப்படியாக கிடைக்கலாம்.",
      "en": "Income may improve through employment, business or additional responsibilities. Earlier efforts may begin to produce financial returns."
    },
    "pressure": {
      "ta": "வருமான உயர்வு தாமதமாகலாம் அல்லது கிடைக்கும் தொகை எதிர்பார்த்த அளவிற்கு நிலையாக இருக்காமல் போகலாம். செலவுகளைக் கட்டுப்படுத்த வேண்டிய சூழல் இருக்கலாம்.",
      "en": "An income increase may be delayed or less consistent than expected. Expense control may remain important."
    },
    "guidance": {
      "ta": "வருமானம் மற்றும் செலவுகளை மாதந்தோறும் பதிவு செய்து, அவசரத் தேவைக்கான சேமிப்பை முன்னுரிமைப்படுத்துங்கள்.",
      "en": "Track income and expenses monthly and prioritize an emergency reserve."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "savings_and_asset_building",
    "domain": "finance",
    "subdomain": "savings_and_asset_building",
    "title": {
      "ta": "சேமிப்பு மற்றும் சொத்து சேர்த்தல்",
      "en": "Savings and asset accumulation"
    },
    "houses": [
      2,
      4,
      11
    ],
    "varga": "D2",
    "positive": {
      "ta": "சேமிப்பை ஒழுங்குபடுத்துதல் அல்லது குடும்பத்திற்கான நீண்டகால சொத்து இலக்கை முன்னேற்றுதல் சாத்தியமாகலாம். சிறிய தொகைகளை தொடர்ந்து ஒதுக்கும் பழக்கம் உதவும்.",
      "en": "You may be able to organize savings or advance a long-term family asset goal. Consistently setting aside manageable amounts may help."
    },
    "pressure": {
      "ta": "குடும்பச் செலவுகள் அல்லது எதிர்பாராத பொறுப்புகள் சேமிப்பின் வேகத்தை குறைக்கலாம். நீண்டகால இலக்கை அடைய கூடுதல் ஒழுங்கு தேவைப்படலாம்.",
      "en": "Family expenses or unexpected responsibilities may slow savings. Greater structure may be needed to stay on track with long-term goals."
    },
    "guidance": {
      "ta": "அத்தியாவசிய செலவுகள், கடன் பொறுப்புகள் மற்றும் சேமிப்பை தனித்தனியாகத் திட்டமிடுங்கள்.",
      "en": "Plan essential expenses, debt obligations and savings separately."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "marriage_commitment_and_formalization",
    "domain": "marriage",
    "subdomain": "marriage_commitment_and_formalization",
    "title": {
      "ta": "திருமண உறுதி மற்றும் உறவு அடுத்த கட்டம்",
      "en": "Marriage commitment and formalizing a relationship"
    },
    "houses": [
      2,
      7,
      11
    ],
    "varga": "D9",
    "positive": {
      "ta": "உறவை அடுத்த கட்டத்திற்கு கொண்டு செல்லும் பேச்சுவார்த்தை அல்லது குடும்ப ஒப்புதல் முன்னேறலாம். நிலையான இணைப்பை உருவாக்கும் வாய்ப்பு இருக்கலாம்.",
      "en": "Discussions or family agreement to take a relationship to the next stage may progress. There may be an opportunity to build a stable partnership."
    },
    "pressure": {
      "ta": "உறுதி தொடர்பான பேச்சுகளில் காலதாமதம் அல்லது குடும்ப எதிர்பார்ப்புகளில் வேறுபாடு வரலாம். முடிவெடுக்க முன் கருத்துகளைத் தெளிவுபடுத்துவது அவசியம்.",
      "en": "Discussions about commitment may be delayed or family expectations may differ. Clarifying views before deciding will be important."
    },
    "guidance": {
      "ta": "இருவரின் விருப்பம், வாழ்க்கை நோக்கம் மற்றும் பொறுப்புகளை திறந்த மனதுடன் பேசுங்கள்.",
      "en": "Discuss both partners' wishes, life goals and responsibilities openly."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "relationship_adjustment_and_shared_life",
    "domain": "marriage",
    "subdomain": "relationship_adjustment_and_shared_life",
    "title": {
      "ta": "உறவு ஒத்துழைப்பு மற்றும் குடும்ப வாழ்க்கை",
      "en": "Relationship adjustment and shared life"
    },
    "houses": [
      4,
      7,
      8
    ],
    "varga": "D9",
    "positive": {
      "ta": "இணைந்து வாழும் திட்டங்கள், குடும்பப் பொறுப்புகள் அல்லது பரஸ்பர புரிதல் மேம்படும் வாய்ப்பு இருக்கலாம். முன்பு பேசப்படாத விஷயங்களைத் தீர்மானிக்க நல்ல சந்தர்ப்பம் அமையலாம்.",
      "en": "Shared-life plans, family responsibilities or mutual understanding may improve. There may be a useful opportunity to settle matters that were previously left unspoken."
    },
    "pressure": {
      "ta": "உணர்ச்சி சார்ந்த எதிர்பார்ப்புகள் மற்றும் அன்றாடப் பொறுப்புகள் இடையே சமநிலை தேவைப்படலாம். சிறிய கருத்து வேறுபாடுகள் நீளாமல் பார்த்துக்கொள்ள வேண்டும்.",
      "en": "A balance may be needed between emotional expectations and everyday responsibilities. Small disagreements should be addressed before they grow."
    },
    "guidance": {
      "ta": "கேட்பதற்கும் பேசுவதற்கும் நேரம் ஒதுக்கி, முக்கிய முடிவுகளை இணைந்து எடுங்கள்.",
      "en": "Make time to listen and communicate, and take important decisions together."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "parenting_and_family_growth",
    "domain": "children",
    "subdomain": "parenting_and_family_growth",
    "title": {
      "ta": "பெற்றோர் பொறுப்பு மற்றும் குடும்ப விரிவாக்கம்",
      "en": "Parenting responsibilities and family growth"
    },
    "houses": [
      2,
      5,
      9
    ],
    "varga": "D7",
    "positive": {
      "ta": "குடும்பத்தில் குழந்தைகள் தொடர்பான திட்டங்கள் அல்லது பெற்றோர் பொறுப்புகள் முக்கியத்துவம் பெறலாம். குடும்ப ஆதரவு மற்றும் நீண்டகாலத் திட்டமிடல் முன்னேற வாய்ப்பு இருக்கலாம்.",
      "en": "Plans involving children or parenting responsibilities may become more prominent. Family support and long-term planning may move forward."
    },
    "pressure": {
      "ta": "குழந்தைகள் தொடர்பான பொறுப்புகள் நேரம், செலவு அல்லது குடும்ப ஒத்துழைப்பை அதிகம் தேவைப்படுத்தலாம். திட்டங்களை நடைமுறைக்கு ஏற்றவாறு அமைக்க வேண்டும்.",
      "en": "Responsibilities involving children may require more time, expense or family coordination. Plans may need practical adjustment."
    },
    "guidance": {
      "ta": "குடும்பத் தேவைகள், நேரம் மற்றும் வளங்களை முன்கூட்டியே பகிர்ந்து திட்டமிடுங்கள்.",
      "en": "Plan family needs, time and available resources together in advance."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "child_learning_and_development",
    "domain": "children",
    "subdomain": "child_learning_and_development",
    "title": {
      "ta": "குழந்தைகளின் கல்வி மற்றும் வளர்ச்சி",
      "en": "Children's learning and development"
    },
    "houses": [
      2,
      4,
      5
    ],
    "varga": "D7",
    "positive": {
      "ta": "குழந்தைகளின் கல்வி, திறன் வளர்ச்சி அல்லது புதிய செயல்பாடுகளுக்கான ஆதரவு கிடைக்கலாம். பெற்றோர் வழிகாட்டுதல் நல்ல முன்னேற்றத்தை உருவாக்க உதவலாம்.",
      "en": "Support may become available for children's education, skill development or new activities. Parental guidance may help create steady progress."
    },
    "pressure": {
      "ta": "கல்வி அல்லது வளர்ச்சி தொடர்பான முடிவுகளில் கூடுதல் கவனம் தேவைப்படலாம்; குழந்தையின் வேகம் மற்றும் தேவைக்கு ஏற்ப திட்டங்களை மாற்ற வேண்டியிருக்கலாம்.",
      "en": "Education or development decisions may require extra attention, and plans may need to adapt to the child's pace and needs."
    },
    "guidance": {
      "ta": "ஒப்பீடு செய்வதைவிட குழந்தையின் தனித்திறன் மற்றும் முன்னேற்றத்தை கவனியுங்கள்.",
      "en": "Focus on the child's individual strengths and progress rather than comparisons."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "higher_study_and_specialization",
    "domain": "education",
    "subdomain": "higher_study_and_specialization",
    "title": {
      "ta": "உயர்கல்வி மற்றும் சிறப்புப் பயிற்சி",
      "en": "Higher education and specialization"
    },
    "houses": [
      4,
      5,
      9
    ],
    "varga": "D24",
    "positive": {
      "ta": "மேற்படிப்பு, புதிய பாடப்பிரிவு அல்லது தொழில்முறைப் பயிற்சியில் முன்னேறும் வாய்ப்பு உருவாகலாம். கல்வி வழிகாட்டுதல் மற்றும் சரியான தேர்வு உதவக்கூடும்.",
      "en": "An opportunity may emerge to progress into higher studies, a new subject area or professional training. Guidance and a well-considered choice may help."
    },
    "pressure": {
      "ta": "சேர்க்கை, நிதி அல்லது பாடத் தேர்வு தொடர்பான முடிவுகள் தாமதமாகலாம். தேவையான ஆவணங்கள் மற்றும் காலக்கெடுகளை கவனமாக கையாள வேண்டும்.",
      "en": "Decisions about admission, funding or subject selection may be delayed. Documents and deadlines will need careful attention."
    },
    "guidance": {
      "ta": "பாடத்திட்டம், செலவு மற்றும் எதிர்காலப் பயன்பாட்டை ஒப்பிட்டு திட்டமிடுங்கள்.",
      "en": "Compare the curriculum, cost and future usefulness before choosing."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "examinations_and_research",
    "domain": "education",
    "subdomain": "examinations_and_research",
    "title": {
      "ta": "தேர்வு முயற்சி மற்றும் ஆராய்ச்சி",
      "en": "Examinations and research"
    },
    "houses": [
      3,
      5,
      9
    ],
    "varga": "D24",
    "positive": {
      "ta": "தேர்வு, போட்டித் தேர்வு அல்லது ஆராய்ச்சி முயற்சியில் முன்னேற்றம் காணும் வாய்ப்பு இருக்கலாம். தொடர்ந்து மேற்கொள்ளும் தயாரிப்பு அறிவை வெளிப்படுத்த உதவும்.",
      "en": "Progress may be possible in examinations, competitive tests or research work. Consistent preparation may help demonstrate your knowledge."
    },
    "pressure": {
      "ta": "தயாரிப்பில் இடைவெளி அல்லது செயல்முறைத் தாமதம் காரணமாக திட்டமிட்ட முடிவு நீளலாம். மீளாய்வு மற்றும் பயிற்சிக்கு கூடுதல் நேரம் தேவைப்படலாம்.",
      "en": "Gaps in preparation or process delays may extend the expected outcome. More time may be needed for revision and practice."
    },
    "guidance": {
      "ta": "பாடப்பகுதிகளைச் சிறு இலக்குகளாகப் பிரித்து, மாதிரி தேர்வுகள் மூலம் முன்னேற்றத்தைச் சரிபாருங்கள்.",
      "en": "Break the syllabus into small goals and measure progress through practice tests."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "home_or_property_acquisition",
    "domain": "property",
    "subdomain": "home_or_property_acquisition",
    "title": {
      "ta": "வீடு அல்லது நிலம் வாங்கும் முயற்சி",
      "en": "Home or property acquisition"
    },
    "houses": [
      2,
      4,
      11
    ],
    "varga": "D4",
    "positive": {
      "ta": "வீடு, நிலம் அல்லது நீண்டகால குடும்பச் சொத்து தொடர்பான முயற்சி முன்னேறலாம். தேவையான பேச்சுவார்த்தை அல்லது ஆவணச் செயல்கள் நகரும் வாய்ப்பு உள்ளது.",
      "en": "An effort involving a home, land or a long-term family asset may progress. Necessary discussions or documentation may move forward."
    },
    "pressure": {
      "ta": "விலை, ஆவணம் அல்லது நிதி ஏற்பாடுகளில் தாமதம் ஏற்படலாம். உறுதி செய்யப்படாத தகவலின் அடிப்படையில் விரைவாக முடிவு எடுக்கக் கூடாது.",
      "en": "Price, documentation or funding arrangements may cause delays. Avoid rushing a decision based on unverified information."
    },
    "guidance": {
      "ta": "சட்ட ஆவணங்கள், உரிமை விவரங்கள் மற்றும் செலவுகளைத் தகுதியான நிபுணரிடம் சரிபாருங்கள்.",
      "en": "Have legal documents, ownership details and costs checked by qualified professionals."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "residence_change_or_home_improvement",
    "domain": "property",
    "subdomain": "residence_change_or_home_improvement",
    "title": {
      "ta": "வீடு மாற்றம் மற்றும் புதுப்பிப்பு",
      "en": "Residence change and home improvement"
    },
    "houses": [
      4,
      8,
      12
    ],
    "varga": "D4",
    "positive": {
      "ta": "வசிப்பிட மாற்றம், வீடு புதுப்பித்தல் அல்லது குடும்பத் தேவைக்கேற்ற இடவசதி ஏற்படுத்தும் முயற்சி முன்னேறலாம்.",
      "en": "A move, home renovation or effort to create living space suited to family needs may progress."
    },
    "pressure": {
      "ta": "பணிகள் பல கட்டங்களாக நீளலாம்; கூடுதல் செலவு அல்லது தற்காலிக இடமாற்றம் தேவைப்படலாம்.",
      "en": "Work may extend across several stages and may require extra expense or temporary relocation."
    },
    "guidance": {
      "ta": "பணிச்செலவு, ஒப்பந்தம் மற்றும் மாற்று வசதிகளை முன்கூட்டியே உறுதிசெய்யுங்கள்.",
      "en": "Confirm the work budget, contract and temporary arrangements in advance."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "repayment_and_financial_resolution",
    "domain": "debtcompetition",
    "subdomain": "repayment_and_financial_resolution",
    "title": {
      "ta": "கடன் திருப்பிச் செலுத்துதல் மற்றும் நிதி சீரமைப்பு",
      "en": "Debt repayment and financial reorganization"
    },
    "houses": [
      6,
      8,
      11
    ],
    "varga": "D6",
    "positive": {
      "ta": "கடன் பொறுப்புகளை ஒழுங்குபடுத்தி, தவணைகளைச் சீராகக் குறைக்கும் வாய்ப்பு அமையலாம். பேச்சுவார்த்தை அல்லது திட்டமிட்ட செலவுக் கட்டுப்பாடு உதவக்கூடும்.",
      "en": "There may be an opportunity to organize debt obligations and reduce installments steadily. Negotiation or planned expense control may help."
    },
    "pressure": {
      "ta": "நிலுவைத் தொகைகள் சில காலம் தொடரக்கூடும். புதிய பொறுப்புகளை ஏற்கும் முன் மாதாந்திர செலுத்தும் திறனை மதிப்பிட்டு, கட்டண வரிசையைத் திட்டமிடுங்கள்.",
      "en": "Outstanding balances or payment demands may continue for a time. Assess monthly repayment capacity and set a clear payment order before taking on new obligations."
    },
    "guidance": {
      "ta": "அனைத்து கடன்களையும் வட்டி மற்றும் காலக்கெடுவுடன் பட்டியலிட்டு, நடைமுறை திருப்பிச் செலுத்தும் திட்டத்தை அமைக்குங்கள்.",
      "en": "List debts with interest and due dates, then make a realistic repayment plan."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "competition_and_dispute_management",
    "domain": "debtcompetition",
    "subdomain": "competition_and_dispute_management",
    "title": {
      "ta": "போட்டி மற்றும் கருத்து வேறுபாடு கையாளுதல்",
      "en": "Competition and dispute management"
    },
    "houses": [
      6,
      7,
      11
    ],
    "varga": "D6",
    "positive": {
      "ta": "போட்டி அல்லது நீண்டகால கருத்து வேறுபாட்டை பேச்சுவார்த்தை மூலம் கையாளும் வாய்ப்பு உருவாகலாம். சரியான ஆதரவு மற்றும் ஆவண ஒழுங்கு முன்னேற்றத்திற்கு உதவலாம்.",
      "en": "An opportunity may arise to manage competition or a prolonged disagreement through negotiation. Appropriate support and organized documentation may help."
    },
    "pressure": {
      "ta": "எதிர்பார்ப்புகள் மோதுவதால் செயல்முறை நீளலாம். எந்த முடிவும் உறுதி எனக் கருதாமல், உண்மைத் தகவல்களைச் சரிபார்த்து செயல்பட வேண்டும்.",
      "en": "Conflicting expectations may prolong the process. Avoid assuming any outcome is certain; verify facts and proceed carefully."
    },
    "guidance": {
      "ta": "தேவையான இடத்தில் தகுதியான சட்ட அல்லது தொழில்முறை ஆலோசனையைப் பெறுங்கள்.",
      "en": "Seek qualified legal or professional advice when appropriate."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "wellbeing_and_daily_routine",
    "domain": "health",
    "subdomain": "wellbeing_and_daily_routine",
    "title": {
      "ta": "நலவாழ்வு மற்றும் அன்றாட ஒழுங்கு",
      "en": "Wellbeing and daily routine"
    },
    "houses": [
      1,
      6,
      12
    ],
    "varga": "D6",
    "positive": {
      "ta": "உடல் நலம் மற்றும் அன்றாட பழக்கங்களை மேம்படுத்துவதில் கவனம் செலுத்த நல்ல வாய்ப்பு இருக்கலாம். ஒழுங்கான ஓய்வு, உணவு மற்றும் செயல்பாட்டு பழக்கங்கள் வாழ்க்கைத் தரத்தை ஆதரிக்கலாம்.",
      "en": "There may be a useful opportunity to focus on wellbeing and daily habits. Consistent rest, meals and activity routines may support quality of life."
    },
    "pressure": {
      "ta": "வேலைச்சுமை அல்லது ஒழுங்கற்ற அட்டவணை ஓய்வையும் தனிப்பட்ட கவனத்தையும் பாதிக்கலாம். பழக்கங்களை சீர்படுத்த நேரம் ஒதுக்க வேண்டியிருக்கும்.",
      "en": "Workload or an irregular schedule may affect rest and personal care. Time may need to be set aside to restore routine."
    },
    "guidance": {
      "ta": "கவலைக்குரிய அறிகுறிகள் இருந்தால் மருத்துவ நிபுணரை அணுகி, தனிப்பட்ட நலத் திட்டத்தைப் பின்பற்றுங்கள்.",
      "en": "Consult a medical professional for health concerns and follow an individualized wellbeing plan."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "rest_and_recovery_balance",
    "domain": "health",
    "subdomain": "rest_and_recovery_balance",
    "title": {
      "ta": "ஓய்வு மற்றும் மீள்சீரமைப்பு",
      "en": "Rest and recovery balance"
    },
    "houses": [
      1,
      8,
      12
    ],
    "varga": "D30",
    "positive": {
      "ta": "வேலை மற்றும் தனிப்பட்ட பொறுப்புகளுக்கு இடையே ஓய்வைச் சேர்த்து சமநிலையை மேம்படுத்தும் வாய்ப்பு இருக்கலாம். இடைவெளி எடுத்துச் செயல்படுவது தொடர்ச்சியைப் பாதுகாக்க உதவலாம்.",
      "en": "There may be an opportunity to improve balance by making room for rest alongside work and personal responsibilities. Taking breaks may help sustain consistency."
    },
    "pressure": {
      "ta": "ஒரே நேரத்தில் பல பொறுப்புகளை ஏற்றால் சோர்வு அதிகரிக்கலாம். அட்டவணையை எளிமைப்படுத்தி உதவி கேட்பது அவசியமாகலாம்.",
      "en": "Taking on too many responsibilities at once may increase fatigue. Simplifying the schedule and asking for support may become necessary."
    },
    "guidance": {
      "ta": "ஓய்வைத் திட்டமிட்டு, உடல் நலக் கவலைகளுக்கு தகுதியான மருத்துவ உதவியைப் பெறுங்கள்.",
      "en": "Schedule adequate rest and seek qualified medical support for health concerns."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "household_stability_and_planning",
    "domain": "family",
    "subdomain": "household_stability_and_planning",
    "title": {
      "ta": "குடும்ப நிலைத்தன்மை மற்றும் இல்லத் திட்டமிடல்",
      "en": "Family stability and household planning"
    },
    "houses": [
      2,
      4,
      11
    ],
    "varga": "D12",
    "positive": {
      "ta": "குடும்பச் சூழலை ஒழுங்குபடுத்துதல், இல்லத் தேவைகளை நிறைவேற்றுதல் அல்லது குடும்ப இலக்கில் ஒன்றுபடுதல் சாத்தியமாகலாம்.",
      "en": "It may be possible to organize the home environment, meet household needs or bring family members together around a shared goal."
    },
    "pressure": {
      "ta": "குடும்பச் செலவுகள் அல்லது கருத்து வேறுபாடுகள் காரணமாக திட்டங்கள் மெதுவாக நகரலாம். பொறுப்புகளை சமமாகப் பகிர்வது முக்கியமாகும்.",
      "en": "Family expenses or differing views may slow plans. Sharing responsibilities fairly will be important."
    },
    "guidance": {
      "ta": "குடும்ப உறுப்பினர்களுடன் செலவு, பொறுப்பு மற்றும் எதிர்பார்ப்புகளைத் தெளிவாகப் பேசுங்கள்.",
      "en": "Discuss expenses, responsibilities and expectations clearly with family members."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "extended_family_responsibilities",
    "domain": "family",
    "subdomain": "extended_family_responsibilities",
    "title": {
      "ta": "உறவினர் பொறுப்புகள் மற்றும் குடும்ப ஒத்துழைப்பு",
      "en": "Extended-family responsibilities and cooperation"
    },
    "houses": [
      2,
      3,
      4
    ],
    "varga": "D12",
    "positive": {
      "ta": "உறவினர்களுடன் தொடர்பு மேம்படுதல் அல்லது குடும்பப் பொறுப்புகளை ஒருங்கிணைத்து முடித்தல் போன்ற வாய்ப்புகள் உருவாகலாம்.",
      "en": "Opportunities may arise to improve communication with relatives or coordinate shared family responsibilities."
    },
    "pressure": {
      "ta": "பொறுப்புகள் அல்லது கருத்து வேறுபாடுகள் காரணமாக உங்கள் நேரம் அதிகம் செலவாகலாம். உதவக்கூடிய பணிகளைப் பகிர்ந்து, உங்களால் ஏற்கக்கூடிய வரம்பைத் தெளிவாகச் சொல்லுங்கள்.",
      "en": "Responsibilities or differences of opinion may take more of your time. Share tasks where possible and be clear about what you can reasonably take on."
    },
    "guidance": {
      "ta": "உதவி செய்யும் வரம்பையும் உங்கள் நேரத்தையும் முன்கூட்டியே தெளிவுபடுத்துங்கள்.",
      "en": "Clarify the limits of your support and the time you can reasonably offer."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "parental_support_and_care",
    "domain": "parents",
    "subdomain": "parental_support_and_care",
    "title": {
      "ta": "பெற்றோர் ஆதரவு மற்றும் பராமரிப்பு",
      "en": "Parental support and care"
    },
    "houses": [
      4,
      9,
      10
    ],
    "varga": "D12",
    "positive": {
      "ta": "பெற்றோருடன் தொடர்புடைய பொறுப்புகளைச் சிறப்பாக ஒருங்கிணைக்க அல்லது குடும்ப ஆதரவைப் பெற வாய்ப்பு இருக்கலாம். தேவையான ஏற்பாடுகள் படிப்படியாக முடிவடையலாம்.",
      "en": "There may be an opportunity to coordinate responsibilities involving parents or receive family support. Necessary arrangements may gradually fall into place."
    },
    "pressure": {
      "ta": "பெற்றோர் தொடர்பான பொறுப்புகள் நேரம் மற்றும் செலவை அதிகரிக்கலாம். குடும்ப உறுப்பினர்களிடையே பணிகளைப் பகிர்ந்து கொள்வது தேவைப்படலாம்.",
      "en": "Responsibilities involving parents may increase demands on time and finances. Tasks may need to be shared among family members."
    },
    "guidance": {
      "ta": "பராமரிப்பு, செலவு மற்றும் நேர அட்டவணையை குடும்பத்துடன் இணைந்து திட்டமிடுங்கள்.",
      "en": "Plan care, expenses and schedules together with the family."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "guidance_and_family_decisions",
    "domain": "parents",
    "subdomain": "guidance_and_family_decisions",
    "title": {
      "ta": "வழிகாட்டுதல் மற்றும் குடும்ப முடிவுகள்",
      "en": "Guidance and family decisions"
    },
    "houses": [
      2,
      4,
      9
    ],
    "varga": "D12",
    "positive": {
      "ta": "மூத்தோர் அல்லது பெற்றோரின் அனுபவம் முக்கிய முடிவுகளில் வழிகாட்ட உதவலாம். குடும்பத்தின் நீண்டகால நலனை மையமாகக் கொண்ட தீர்மானம் உருவாக வாய்ப்பு உள்ளது.",
      "en": "The experience of parents or elders may help guide important decisions. A decision focused on the family's long-term wellbeing may take shape."
    },
    "pressure": {
      "ta": "கருத்து வேறுபாடு காரணமாக முடிவெடுப்பது தாமதமாகலாம். அனைவரின் தேவைகளையும் கேட்டறிந்து சமநிலையான அணுகுமுறை தேவைப்படும்.",
      "en": "Different opinions may delay decisions. A balanced approach that considers everyone's needs may be required."
    },
    "guidance": {
      "ta": "முடிவுகளைப் பற்றி அமைதியாகப் பேசிக் கொண்டு, தேவையான பொறுப்புகளைத் தெளிவாகப் பகிருங்கள்.",
      "en": "Discuss decisions calmly and assign responsibilities clearly."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "sibling_cooperation_and_support",
    "domain": "siblings",
    "subdomain": "sibling_cooperation_and_support",
    "title": {
      "ta": "சகோதரர்கள் ஒத்துழைப்பு மற்றும் ஆதரவு",
      "en": "Sibling cooperation and support"
    },
    "houses": [
      3,
      11,
      4
    ],
    "varga": "D3",
    "positive": {
      "ta": "சகோதரர்கள் அல்லது நெருங்கிய உறவினர்களுடன் இணைந்து ஒரு குடும்ப இலக்கை முன்னேற்றும் வாய்ப்பு இருக்கலாம். பரஸ்பர உதவி தொடர்பை வலுப்படுத்தலாம்.",
      "en": "There may be an opportunity to advance a family goal together with siblings or close relatives. Mutual support may strengthen the relationship."
    },
    "pressure": {
      "ta": "நேரம், கருத்து அல்லது குடும்பப் பொறுப்புகளில் வேறுபாடு தோன்றலாம். சிறிய விஷயங்கள் நீண்டகால இடைவெளியாக மாறாமல் கவனிக்க வேண்டும்.",
      "en": "Differences over time, opinions or family duties may arise. Small matters should not be allowed to become lasting distance."
    },
    "guidance": {
      "ta": "பொறுப்புகள் மற்றும் எதிர்பார்ப்புகளை நேரடியாகப் பேசி தெளிவுபடுத்துங்கள்.",
      "en": "Discuss responsibilities and expectations directly and clearly."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "shared_duties_and_communication",
    "domain": "siblings",
    "subdomain": "shared_duties_and_communication",
    "title": {
      "ta": "உடன்பிறப்புகளுடன் பகிர்ந்த பொறுப்புகள்",
      "en": "Shared responsibilities and communication with siblings"
    },
    "houses": [
      3,
      6,
      8
    ],
    "varga": "D3",
    "positive": {
      "ta": "குடும்பப் பணிகள் அல்லது பொதுவான தேவைகளில் உடன்பிறப்புகளுடன் இணைந்து செயல்பட வாய்ப்பு இருக்கலாம். பகிர்ந்த முயற்சி சுமையை குறைக்க உதவலாம்.",
      "en": "There may be an opportunity to work with siblings on family tasks or shared needs. Joint effort may help reduce the burden."
    },
    "pressure": {
      "ta": "பொறுப்புப் பகிர்வில் சமநிலை இல்லாததால் அதிருப்தி உருவாகலாம். ஒவ்வொருவரின் பங்களிப்பும் தெளிவாக இருக்க வேண்டும்.",
      "en": "Uneven sharing of duties may create dissatisfaction. Each person's contribution should be clear."
    },
    "guidance": {
      "ta": "யார் எந்தப் பொறுப்பை ஏற்கிறார்கள் என்பதை முன்கூட்டியே ஒப்புக்கொள்ளுங்கள்.",
      "en": "Agree in advance on who will take responsibility for each task."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "overseas_work_or_study",
    "domain": "foreigntravel",
    "subdomain": "overseas_work_or_study",
    "title": {
      "ta": "வெளிநாட்டு வேலை அல்லது கல்வி வாய்ப்பு",
      "en": "Overseas work or study opportunity"
    },
    "houses": [
      9,
      10,
      12
    ],
    "varga": "D4",
    "positive": {
      "ta": "வெளிநாட்டு நிறுவனம், கல்வி நிறுவனம் அல்லது தொலைதூர இணைப்பின் மூலம் புதிய வாய்ப்பு கிடைக்கலாம். தயாரிப்பும் தொடர்புகளும் அடுத்த கட்டத்திற்கு உதவக்கூடும்.",
      "en": "A new opportunity may arise through an overseas employer, educational institution or distant connection. Preparation and professional contacts may help move matters forward."
    },
    "pressure": {
      "ta": "விண்ணப்பம், ஆவணங்கள் அல்லது அனுமதி செயல்முறைகள் எதிர்பார்த்ததைவிட நீளலாம். பயண அல்லது இடமாற்றத் திட்டத்தில் மாற்று ஏற்பாடுகள் தேவைப்படலாம்.",
      "en": "Applications, documents or approval processes may take longer than expected. Travel or relocation plans may need alternatives."
    },
    "guidance": {
      "ta": "ஆவணங்கள், செலவுகள் மற்றும் சட்ட/குடியேற்ற நிபந்தனைகளை அதிகாரப்பூர்வமாகச் சரிபாருங்கள்.",
      "en": "Verify documents, costs and legal or immigration requirements through official channels."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "long_distance_travel_or_relocation",
    "domain": "foreigntravel",
    "subdomain": "long_distance_travel_or_relocation",
    "title": {
      "ta": "நீண்டதூரப் பயணம் மற்றும் இடமாற்றம்",
      "en": "Long-distance travel and relocation"
    },
    "houses": [
      3,
      4,
      9
    ],
    "varga": "D4",
    "positive": {
      "ta": "நீண்டதூரப் பயணம் அல்லது வேறு நகரத்தில் தங்கும் திட்டம் முன்னேற வாய்ப்பு இருக்கலாம். குடும்பம் அல்லது தொழில் காரணமாக புதிய இடத்துடன் தொடர்பு உருவாகலாம்.",
      "en": "Plans for long-distance travel or staying in another city may progress. Family or professional needs may create links with a new place."
    },
    "pressure": {
      "ta": "பயணத் திட்டம், செலவு அல்லது குடும்ப ஏற்பாடுகள் காரணமாக கால அட்டவணை மாறலாம். தேவையற்ற அவசரத்தைத் தவிர்க்க வேண்டும்.",
      "en": "Travel plans, expenses or family arrangements may change the schedule. Avoid unnecessary urgency."
    },
    "guidance": {
      "ta": "பயண ஆவணங்கள், தங்குமிடம் மற்றும் செலவுத் திட்டத்தை முன்கூட்டியே உறுதிசெய்யுங்கள்.",
      "en": "Confirm travel documents, accommodation and budget well in advance."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "recognition_and_public_reputation",
    "domain": "status",
    "subdomain": "recognition_and_public_reputation",
    "title": {
      "ta": "அங்கீகாரம் மற்றும் சமூக மதிப்பு",
      "en": "Recognition and public reputation"
    },
    "houses": [
      1,
      10,
      11
    ],
    "varga": "D10",
    "positive": {
      "ta": "உங்கள் பணியின் தரம் அல்லது சமூகப் பங்களிப்பு மூலம் அங்கீகாரம் கிடைக்கும் வாய்ப்பு இருக்கலாம். முக்கியமானவர்களின் கவனத்திற்கு உங்கள் முயற்சிகள் வரலாம்.",
      "en": "Your work quality or community contribution may bring recognition. Your efforts may come to the attention of influential people."
    },
    "pressure": {
      "ta": "அங்கீகாரம் கிடைப்பதில் தாமதம் இருக்கலாம்; செய்த பணியை பிறரிடம் சரியாக எடுத்துரைக்க வேண்டியிருக்கும்.",
      "en": "Recognition may be delayed, and you may need to communicate your contributions more clearly."
    },
    "guidance": {
      "ta": "உங்கள் பங்களிப்புகளைத் தெளிவாகப் பதிவு செய்து, தொழில்முறை நற்பெயரைத் தொடர்ந்து பேணுங்கள்.",
      "en": "Record your contributions clearly and maintain a consistent professional reputation."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "leadership_and_network_influence",
    "domain": "status",
    "subdomain": "leadership_and_network_influence",
    "title": {
      "ta": "தலைமைப் பொறுப்பு மற்றும் தொடர்பு வட்டம்",
      "en": "Leadership responsibility and network influence"
    },
    "houses": [
      7,
      10,
      11
    ],
    "varga": "D10",
    "positive": {
      "ta": "குழு, நிறுவனம் அல்லது சமூக வட்டத்தில் வழிநடத்தும் பொறுப்பு கிடைக்கலாம். புதிய இணைப்புகள் மூலம் உங்கள் செல்வாக்கு விரிவடையும் வாய்ப்பு உள்ளது.",
      "en": "A leadership role may become available within a team, organization or community. New connections may broaden your influence."
    },
    "pressure": {
      "ta": "பிறரின் எதிர்பார்ப்புகள் ஒன்றுக்கொன்று மாறுபடலாம். முடிவுகளை விளக்கி, பொறுப்புகளைப் பகிர்ந்து ஒத்துழைப்பை உருவாக்க வேண்டியிருக்கும்.",
      "en": "Others may have differing expectations. Explain decisions and share responsibilities clearly to build cooperation."
    },
    "guidance": {
      "ta": "பொறுப்புகளைப் பகிர்ந்து, முடிவெடுக்கும் முறையில் வெளிப்படைத்தன்மையைப் பேணுங்கள்.",
      "en": "Share responsibilities and keep decision-making transparent."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "mentor_and_learning_opportunities",
    "domain": "fortune",
    "subdomain": "mentor_and_learning_opportunities",
    "title": {
      "ta": "வழிகாட்டி மற்றும் கற்றல் வாய்ப்புகள்",
      "en": "Mentor and learning opportunities"
    },
    "houses": [
      5,
      9,
      11
    ],
    "varga": "D9",
    "positive": {
      "ta": "ஒரு வழிகாட்டி, ஆசிரியர் அல்லது அனுபவமுள்ள நபர் மூலம் புதிய வாய்ப்பு திறக்கலாம். அறிவு மற்றும் தொடர்புகளை விரிவுபடுத்தும் சந்தர்ப்பம் கிடைக்கலாம்.",
      "en": "A new opportunity may open through a mentor, teacher or experienced person. There may be a chance to expand knowledge and useful connections."
    },
    "pressure": {
      "ta": "சரியான வழிகாட்டுதலைத் தேர்வு செய்வதில் குழப்பம் அல்லது வாய்ப்பை பயன்படுத்துவதில் தாமதம் ஏற்படலாம்.",
      "en": "There may be uncertainty in choosing the right guidance or delay in making use of an opportunity."
    },
    "guidance": {
      "ta": "ஆலோசனைகளை ஒப்பிட்டு, உங்கள் நீண்டகால இலக்குடன் பொருந்துவதைத் தேர்ந்தெடுங்கள்.",
      "en": "Compare advice and choose what aligns with your long-term goals."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "long_term_support_and_openings",
    "domain": "fortune",
    "subdomain": "long_term_support_and_openings",
    "title": {
      "ta": "நீண்டகால ஆதரவு மற்றும் புதிய வாய்ப்புகள்",
      "en": "Long-term support and new openings"
    },
    "houses": [
      1,
      9,
      12
    ],
    "varga": "D9",
    "positive": {
      "ta": "நீண்டகால முயற்சிக்கு வெளிப்புற ஆதரவு அல்லது எதிர்பாராத புதிய வாயில் கிடைக்கலாம். முன்பு உருவாக்கிய நல்ல தொடர்புகள் உதவக்கூடும்.",
      "en": "External support or an unexpected opening may emerge for a long-term effort. Useful relationships built earlier may help."
    },
    "pressure": {
      "ta": "வாய்ப்புகள் வந்தாலும் அவற்றை நடைமுறைப்படுத்த நேரமும் கூடுதல் பொறுப்பும் தேவைப்படலாம். எல்லா வாய்ப்புகளையும் ஒரே நேரத்தில் ஏற்க வேண்டியதில்லை.",
      "en": "Even when opportunities arise, acting on them may require time and added responsibility. You do not need to accept every option at once."
    },
    "guidance": {
      "ta": "வாய்ப்பின் நிபந்தனைகள் மற்றும் உங்கள் வளங்களை மதிப்பிட்டு முன்னுரிமை நிர்ணயியுங்கள்.",
      "en": "Assess the terms and your available resources before setting priorities."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "spiritual_study_and_regular_practice",
    "domain": "spirituality",
    "subdomain": "spiritual_study_and_regular_practice",
    "title": {
      "ta": "ஆன்மிகக் கல்வி மற்றும் ஒழுங்கான பயிற்சி",
      "en": "Spiritual study and regular practice"
    },
    "houses": [
      5,
      9,
      12
    ],
    "varga": "D20",
    "positive": {
      "ta": "ஆன்மிக அல்லது தத்துவக் கல்வியில் ஈடுபாடு அதிகரிக்கலாம். தொடர்ச்சியான தனிப்பயிற்சி, வாசிப்பு அல்லது சேவை மனநிறைவை அளிக்கக்கூடும்.",
      "en": "Interest in spiritual or philosophical study may deepen. Regular personal practice, reading or service may bring a sense of fulfillment."
    },
    "pressure": {
      "ta": "நேர ஒழுங்கு இல்லாததால் தொடங்கிய பயிற்சியைத் தொடர்வது சிரமமாகலாம். பல முறைகளை ஒரே நேரத்தில் முயல்வதைவிட ஒன்றில் நிலைத்திருப்பது உதவும்.",
      "en": "An irregular schedule may make it difficult to sustain a practice. Staying consistent with one approach may be more useful than trying many at once."
    },
    "guidance": {
      "ta": "உங்கள் விருப்பத்திற்கேற்ற எளிய பயிற்சியைத் தேர்ந்தெடுத்து தொடர்ந்து கடைப்பிடியுங்கள்.",
      "en": "Choose a simple practice that suits you and follow it consistently."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  },
  {
    "id": "retreat_and_inner_reorientation",
    "domain": "spirituality",
    "subdomain": "retreat_and_inner_reorientation",
    "title": {
      "ta": "தனிமை நேரம் மற்றும் உள்நோக்கு மாற்றம்",
      "en": "Retreat and inner reorientation"
    },
    "houses": [
      8,
      9,
      12
    ],
    "varga": "D20",
    "positive": {
      "ta": "சுயபரிசீலனை, அமைதியான ஓய்வு அல்லது சேவைச் செயல்களில் ஈடுபட விருப்பம் உருவாகலாம். வாழ்க்கையின் முன்னுரிமைகளை மறுபரிசீலனை செய்யும் நேரமாக அமையலாம்.",
      "en": "There may be a desire for reflection, quiet retreat or service activities. This may be a time to reconsider personal priorities."
    },
    "pressure": {
      "ta": "அதிகமான தனிமை அல்லது பல பொறுப்புகளிலிருந்து விலகும் எண்ணம் சமநிலையை பாதிக்கலாம். அன்றாட உறவுகளுடனும் பொறுப்புகளுடனும் தொடர்பைத் தக்கவைத்தல் நல்லது.",
      "en": "Too much isolation or a wish to withdraw from responsibilities may affect balance. Maintaining connection with everyday relationships and duties is helpful."
    },
    "guidance": {
      "ta": "தனிநேரத்தையும் குடும்ப/சமூகப் பொறுப்புகளையும் சமநிலைப்படுத்துங்கள்.",
      "en": "Balance personal quiet time with family and community responsibilities."
    },
    "minD1Signals": 2,
    "minVargaSignals": 1
  }
  {
    id: "career_field_specialisation", domain: "career", subdomain: "career_field_specialisation",
    title: { ta: "தொழில் துறைத் தேர்வு மற்றும் நிபுணத்துவம்", en: "Career specialisation and field fit" },
    houses: [3,5,9,10], varga: "D10",
    positive: { ta: "தற்போதைய அனுபவத்தை ஒரு குறிப்பிட்ட துறையில் ஆழப்படுத்தும் அல்லது புதிய நிபுணத்துவத்தை வெளிப்படுத்தும் வாய்ப்பு உருவாகலாம். திறன், பயிற்சி மற்றும் பணிச்சூழல் ஒன்றிணைந்தால் பணியின் தனித்துவம் தெளிவாகலாம்.", en: "A chance may arise to deepen expertise in a particular field or demonstrate a more specialised skill. When training, ability and the work setting align, your professional contribution may become clearer." },
    pressure: { ta: "ஒரே நேரத்தில் பல துறைகளைத் தேர்வு செய்வதால் கவனம் சிதறலாம். புதிய திசையை முடிவு செய்வதற்கு முன் பயிற்சி, தகுதி மற்றும் வேலைத் தேவைகளை ஒப்பிடுவது அவசியம்.", en: "Trying to pursue several fields at once may divide attention. Compare training, qualifications and actual role requirements before choosing a new direction." },
    guidance: { ta: "உங்கள் திறன்களுக்கு பொருந்தும் இரண்டு அல்லது மூன்று துறைகளை ஆராய்ந்து, நடைமுறைத் திட்டத்துடன் ஒன்றைத் தேர்ந்தெடுங்கள்.", en: "Explore two or three fields that fit your abilities, then choose one with a practical development plan." },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "career_service_or_independent_path", domain: "career", subdomain: "career_service_or_independent_path",
    title: { ta: "நிறுவனப் பணி மற்றும் சுயதொழில் பாதை", en: "Employment and independent-work direction" },
    houses: [2,7,10,11], varga: "நிறுவனப் பொறுப்பு, வாடிக்கையாளர் பணி அல்லது தனித்த முயற்சி ஆகியவற்றில் புதிய அமைப்பை உருவாக்கும் வாய்ப்பு இருக்கலாம். வருமான ஓட்டம் மற்றும் பொறுப்புப் பகிர்வு தெளிவாக இருந்தால் பாதையை நிலைநிறுத்தலாம்.",
    positive: { ta: "சுயமாகச் செயல்படுவதற்கான விருப்பம் இருந்தாலும் வருமானத் தொடர்ச்சி, ஒப்பந்தம் அல்லது குழு ஆதரவு குறித்து கூடுதல் ஆய்வு தேவைப்படலாம். மாற்றத்தை அவசரப்படுத்த வேண்டாம்.", en: "Even when independence is attractive, income continuity, contracts or team support may need closer review. Avoid rushing a transition." },
    pressure: { ta: "நிலையான வருமானம், செலவுகள், வாடிக்கையாளர் தேவை மற்றும் பொறுப்புகளை ஒப்பிட்டு முடிவு எடுங்கள்.", en: "Compare stable income, costs, client demand and responsibilities before committing." },
    guidance: { ta: "An opportunity may arise to reshape your path through an employed role, client-based work or an independent venture. Clear income arrangements and responsibilities can help make the path sustainable.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "public_service_and_government_exam_path", domain: "govjob", subdomain: "public_service_and_government_exam_path",
    title: { ta: "அரசுப் பணி மற்றும் பொதுத்துறைத் தேர்வு முயற்சி", en: "Public service and government career pathway" },
    houses: [6,9,10,11], varga: "பொதுத்துறைப் பணி, நிர்வாகப் பொறுப்பு அல்லது போட்டித் தேர்வு தொடர்பான முயற்சியில் முன்னேற்ற வாய்ப்பு உருவாகலாம். தொடர்ச்சியான தயாரிப்பும் முறையான ஆவணங்களும் உதவக்கூடும்.",
    positive: { ta: "தேர்வு அல்லது பணியமர்த்தல் நடைமுறை பல கட்டங்களாக நீளலாம். அறிவிப்பு, தகுதி, வயது வரம்பு மற்றும் காலக்கெடுவைத் துல்லியமாகச் சரிபார்க்க வேண்டும்.", en: "Selection or recruitment may take several stages. Check official notices, eligibility, age limits and deadlines carefully." },
    pressure: { ta: "அதிகாரப்பூர்வ அறிவிப்பை அடிப்படையாகக் கொண்டு பாடத்திட்டம், தேர்வு அட்டவணை மற்றும் ஆவணங்களைத் திட்டமிடுங்கள்.", en: "Use the official notification to plan the syllabus, examination schedule and required documents." },
    guidance: { ta: "Progress may become possible in public-sector work, administration or a competitive examination pathway. Consistent preparation and accurate documentation may help.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "overseas_opportunity_and_settlement", domain: "foreign", subdomain: "overseas_opportunity_and_settlement",
    title: { ta: "வெளிநாட்டு வாய்ப்பு மற்றும் குடியேற்ற ஏற்பாடு", en: "Overseas opportunity and settlement arrangements" },
    houses: [4,9,12], varga: "வெளிநாட்டு வேலை, படிப்பு அல்லது குடியேற்றம் தொடர்பான பேச்சுவார்த்தை முன்னேறலாம். சரியான தகவலும் குடும்பத் திட்டமிடலும் முடிவை நடைமுறைப்படுத்த உதவலாம்.",
    positive: { ta: "ஆவணங்கள், அனுமதி அல்லது குடும்ப ஏற்பாடுகள் காரணமாக தாமதம் ஏற்படலாம். உறுதிசெய்யப்படாத முகவர் தகவல் அல்லது வாய்மொழி வாக்குறுதியை மட்டும் நம்ப வேண்டாம்.", en: "Documents, permits or family arrangements may cause delays. Do not rely only on an agent's unverified claims or verbal promises." },
    pressure: { ta: "விசா, வேலை அல்லது படிப்பு அனுமதி மற்றும் செலவுகளை உரிய அதிகாரப்பூர்வ வழிகளில் சரிபாருங்கள்.", en: "Verify visas, work or study permissions and costs through the appropriate official channels." },
    guidance: { ta: "Discussions about overseas work, study or relocation may progress. Reliable information and family planning can help make arrangements practical.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "pay_growth_and_additional_income", domain: "income", subdomain: "pay_growth_and_additional_income",
    title: { ta: "ஊதிய உயர்வு மற்றும் கூடுதல் வருமானம்", en: "Pay growth and additional income" },
    houses: [2,10,11], varga: "பணிப்பொறுப்பு, கூடுதல் சேவை அல்லது வாடிக்கையாளர் பணியின் மூலம் வருமானத்தை மேம்படுத்தும் வாய்ப்பு உருவாகலாம். முன்பு செய்த உழைப்பின் மதிப்பு பேச்சுவார்த்தையில் வெளிப்படலாம்.",
    positive: { ta: "கூடுதல் வருமானம் கிடைத்தாலும் செலவுகள் அல்லது குடும்பப் பொறுப்புகள் அதனை உறிஞ்சக்கூடும். கிடைக்கும் தொகை மற்றும் உண்மையில் கைக்கு வரும் தொகையை வேறுபடுத்திப் பார்க்க வேண்டும்.", en: "Even when extra income appears, expenses or family obligations may absorb it. Distinguish the stated amount from what is actually received." },
    pressure: { ta: "ஊதியம், கூடுதல் செலவுகள் மற்றும் வரி/கட்டணப் பிடித்தங்களை கணக்கிட்டு நிகர வருமானத்தை மதிப்பிடுங்கள்.", en: "Estimate net income after pay terms, additional costs and applicable deductions." },
    guidance: { ta: "An opportunity may arise to improve earnings through responsibility, additional services or client work. The value of earlier effort may become clearer in negotiations.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "investment_discipline_and_risk_review", domain: "investment", subdomain: "investment_discipline_and_risk_review",
    title: { ta: "முதலீட்டு ஒழுங்கு மற்றும் அபாய மறுஆய்வு", en: "Investment discipline and risk review" },
    houses: [2,5,8,11], varga: "சேமிப்பு, சொத்து ஒதுக்கீடு அல்லது முதலீட்டு முறையை மறுபரிசீலனை செய்யும் வாய்ப்பு இருக்கலாம். கணக்குகள் மற்றும் அபாயங்களைத் தெளிவுபடுத்துவது நிதி ஒழுங்கை மேம்படுத்தலாம்.",
    positive: { ta: "சந்தை மாற்றம் அல்லது ஊக எதிர்பார்ப்பு காரணமாக முடிவுகள் நிலையற்றதாக இருக்கலாம். ஜோதிடக் குறியீடுகள் முதலீட்டு வருமானத்தையோ லாபத்தையோ உறுதி செய்யாது.", en: "Market changes or speculative expectations can make outcomes unstable. Astrological indicators cannot guarantee investment returns or profit." },
    pressure: { ta: "முதலீட்டு முடிவுகளை தனிப்பட்ட நிதி நிலை, கால எல்லை, பல்வகைப்படுத்தல் மற்றும் தகுதியான நிதி ஆலோசனையின் அடிப்படையில் மட்டும் மதிப்பிடுங்கள்; இந்தக் கணிப்பு முதலீட்டு ஆலோசனை அல்ல.", en: "Assess investment decisions only against your financial circumstances, time horizon, diversification and qualified financial advice; this forecast is not investment advice." },
    guidance: { ta: "There may be an opportunity to review savings, asset allocation or investment habits. Clear accounts and risk awareness can improve financial discipline.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "inheritance_and_estate_resolution", domain: "inheritance", subdomain: "inheritance_and_estate_resolution",
    title: { ta: "பரம்பரைச் சொத்து மற்றும் வாரிசுரிமை விவகாரம்", en: "Inheritance and estate matters" },
    houses: [2,4,8,11], varga: "குடும்பச் சொத்து, வாரிசுரிமை அல்லது பகிர்ந்த வளங்கள் தொடர்பான பேச்சுவார்த்தை தெளிவடையலாம். ஆவணங்களை ஒழுங்குபடுத்துவது அடுத்த கட்டத்தை எளிதாக்கும்.",
    positive: { ta: "குடும்ப உறுப்பினர்களின் எதிர்பார்ப்புகள் அல்லது உரிமை ஆவணங்களில் வேறுபாடு இருக்கலாம். எந்தப் பகிர்வும் முன்கூட்டியே உறுதி எனக் கருத முடியாது.", en: "Family expectations or ownership documents may differ. No distribution or entitlement should be assumed in advance." },
    pressure: { ta: "உயில், உரிமைச் சான்று, கடன் மற்றும் வரி விவரங்களைத் தகுதியான சட்ட நிபுணரிடம் சரிபாருங்கள்.", en: "Have wills, title records, liabilities and tax matters reviewed by a qualified legal professional." },
    guidance: { ta: "Discussions involving family property, inheritance or shared resources may become clearer. Organising records can make the next step easier.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "legal_dispute_or_contract_resolution", domain: "legal", subdomain: "legal_dispute_or_contract_resolution",
    title: { ta: "சட்ட விவகாரம் அல்லது ஒப்பந்தத் தீர்வு", en: "Legal matter or contract resolution" },
    houses: [6,7,8,12], varga: "ஒப்பந்தம், நிலுவைத் தீர்வு அல்லது கருத்து வேறுபாட்டை நடைமுறைப்படுத்தும் பேச்சுவார்த்தை முன்னேறலாம். பதிவுகள் மற்றும் காலக்கெடு தெளிவாக இருந்தால் முடிவு செயல்முறை சீராகலாம்.",
    positive: { ta: "சட்ட நடைமுறை தாமதமாகலாம் அல்லது எதிர்பாராத ஆவணங்கள் தேவைப்படலாம். முடிவு எப்படியாகும் என்பதை இந்தக் கணிப்பு உறுதி செய்யாது.", en: "Legal procedures may take time or require additional documents. This forecast cannot determine the outcome of a case." },
    pressure: { ta: "ஆதார ஆவணங்களைப் பாதுகாத்து, வழக்கின் விவரங்களைத் தகுதியான வழக்கறிஞருடன் பரிசீலியுங்கள்.", en: "Preserve supporting documents and review the matter with a qualified lawyer." },
    guidance: { ta: "Negotiations around a contract, outstanding matter or disagreement may progress. Clear records and deadlines can help the process move in an orderly way.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "competition_and_opposition_management", domain: "rivals", subdomain: "competition_and_opposition_management",
    title: { ta: "போட்டி மற்றும் எதிர்ப்பை கையாளுதல்", en: "Competition and opposition management" },
    houses: [6,7,11], varga: "போட்டி சூழலில் உங்கள் திறன், ஒழுங்கு மற்றும் ஆவண ஆதாரம் வெளிப்படும் வாய்ப்பு இருக்கலாம். பிரச்சினையைப் பிரித்து அணுகினால் தீர்வு காண உதவும்.",
    positive: { ta: "எதிர்பார்ப்புகள் மோதலாம் அல்லது செயல்முறை நீளலாம். மற்றவர்களின் நோக்கத்தை ஆதாரமின்றி ஊகிப்பதைத் தவிர்க்க வேண்டும்.", en: "Expectations may conflict or the process may take longer. Avoid assuming other people's motives without evidence." },
    pressure: { ta: "உண்மைத் தகவல்களைப் பதிவு செய்து, தேவையான இடத்தில் நடுநிலைமையான ஆலோசனையைப் பெறுங்கள்.", en: "Record verifiable facts and seek neutral advice where appropriate." },
    guidance: { ta: "Your skills, consistency and documented work may become more visible in a competitive setting. Breaking a problem into manageable parts may help.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "vehicle_or_comfort_acquisition", domain: "vehicles", subdomain: "vehicle_or_comfort_acquisition",
    title: { ta: "வாகனம் அல்லது முக்கிய வசதி வாங்கும் முயற்சி", en: "Vehicle or major comfort purchase" },
    houses: [2,4,11], varga: "வாகனம் அல்லது குடும்ப வசதிக்கான பெரிய வாங்கும் முடிவு முன்னேறலாம். தேவையும் செலவுத்திறனும் பொருந்தினால் ஏற்பாடு சீராக அமையலாம்.",
    positive: { ta: "விலை, பராமரிப்பு அல்லது நிதி நிபந்தனைகள் எதிர்பார்த்ததை விட அதிகமாகலாம். வாங்கும் முன் மொத்தச் செலவை மதிப்பிட வேண்டும்.", en: "Price, maintenance or financing terms may exceed expectations. Estimate the full cost before deciding." },
    pressure: { ta: "காப்பீடு, பராமரிப்பு, கடன் செலவு மற்றும் உரிமை ஆவணங்களைச் சரிபார்த்து முடிவு எடுங்கள்.", en: "Check insurance, maintenance, financing costs and ownership documents before deciding." },
    guidance: { ta: "A major purchase involving a vehicle or household comfort may move forward. Arrangements may work better when need and affordability are aligned.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "romantic_relationship_development", domain: "love", subdomain: "romantic_relationship_development",
    title: { ta: "காதல் உறவு மற்றும் உணர்ச்சி நெருக்கம்", en: "Romantic relationship development" },
    houses: [5,7,11], varga: "புதிய அறிமுகம் அல்லது ஏற்கெனவே உள்ள உறவில் நெருக்கமான உரையாடல் வளர வாய்ப்பு இருக்கலாம். பரஸ்பர எதிர்பார்ப்புகளைப் புரிந்துகொள்வது உறவை தெளிவாக்கும்.",
    positive: { ta: "உணர்ச்சி ஈர்ப்பு இருந்தாலும் வாழ்க்கை நோக்கம், நேரம் அல்லது குடும்ப எதிர்பார்ப்புகளில் வேறுபாடு இருக்கலாம். ஒருதலைப்பட்சமான முடிவைத் தவிர்க்க வேண்டும்.", en: "Emotional attraction may coexist with differences in life goals, timing or family expectations. Avoid assuming the other person's intentions." },
    pressure: { ta: "இருவரின் விருப்பம், சம்மதம், எல்லைகள் மற்றும் எதிர்கால நோக்கங்களைத் திறந்த மனதுடன் பேசுங்கள்.", en: "Discuss both people's wishes, consent, boundaries and future expectations openly." },
    guidance: { ta: "A new connection or more meaningful conversation within an existing relationship may develop. Understanding mutual expectations can bring clarity.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "spouse_and_shared_life_context", domain: "spouse", subdomain: "spouse_and_shared_life_context",
    title: { ta: "வாழ்க்கைத் துணை மற்றும் இணைந்த வாழ்க்கைச் சூழல்", en: "Spouse and shared-life context" },
    houses: [2,7,9], varga: "துணைவரின் குடும்பம், வாழ்க்கை நோக்கம் அல்லது பொறுப்புகளைப் புரிந்துகொள்ளும் வாய்ப்பு அமையலாம். இணைந்த முடிவுகளில் பரஸ்பர மரியாதை முக்கியமாகலாம்.",
    positive: { ta: "பின்னணி அல்லது பழக்கங்களில் வேறுபாடு இருக்கலாம். ஜாதகத்தின் அடிப்படையில் ஒருவரின் குணம் அல்லது குடும்பத்தைத் தீர்மானமாகக் கூற முடியாது.", en: "Differences in background or habits may exist. A chart cannot conclusively define a person's character or family." },
    pressure: { ta: "நிஜமான உரையாடல், அனுபவம் மற்றும் இருவரின் விருப்பத்தின் அடிப்படையில் புரிதலை வளர்த்துக்கொள்ளுங்கள்.", en: "Build understanding through real conversations, shared experience and both people's preferences." },
    guidance: { ta: "There may be an opportunity to understand a partner's family context, priorities or responsibilities. Mutual respect matters in shared decisions.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "marital_harmony_and_shared_duties", domain: "harmony", subdomain: "marital_harmony_and_shared_duties",
    title: { ta: "இல்லற இணக்கம் மற்றும் பொறுப்புப் பகிர்வு", en: "Marital harmony and shared responsibilities" },
    houses: [2,4,7,8], varga: "குடும்பச் செலவு, நேரம் அல்லது வீட்டு பொறுப்புகளை இணைந்து ஒழுங்குபடுத்தும் வாய்ப்பு இருக்கலாம். பேசப்படாத எதிர்பார்ப்புகளை வெளிப்படுத்துவது நெருக்கத்தை மேம்படுத்தலாம்.",
    positive: { ta: "பொறுப்புப் பகிர்வு அல்லது குடும்ப எல்லைகள் குறித்த கருத்து வேறுபாடு நீளலாம். ஒரே உரையாடலில் அனைத்தையும் தீர்க்க முயல வேண்டாம்.", en: "Differences about responsibilities or family boundaries may take time to resolve. Avoid trying to settle everything in one conversation." },
    pressure: { ta: "செலவு, நேரம், குடும்ப எல்லைகள் மற்றும் பராமரிப்பு பொறுப்புகளை தெளிவாகப் பகிர்ந்து கொள்ளுங்கள்.", en: "Agree clearly on expenses, time, family boundaries and care responsibilities." },
    guidance: { ta: "There may be an opportunity to organise household costs, time or duties together. Expressing unspoken expectations may improve understanding.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "emotional_balance_and_support_routines", domain: "mind", subdomain: "emotional_balance_and_support_routines",
    title: { ta: "உணர்ச்சி சமநிலை மற்றும் ஆதரவு பழக்கங்கள்", en: "Emotional balance and support routines" },
    houses: [1,4,5,12], varga: "அமைதியான அட்டவணை, ஓய்வு மற்றும் நம்பகமானவர்களுடன் உரையாடுவதற்கு இடம் உருவாகலாம். தனிப்பட்ட தேவைகளை உணர்ந்து நேரம் ஒதுப்பது உதவியாக இருக்கலாம்.",
    positive: { ta: "பொறுப்புகள் அதிகரிக்கும்போது ஓய்வு அல்லது உணர்ச்சி ஆதரவு பின்தள்ளப்படலாம். ஜோதிடக் கணிப்பு மனநல நிலையை கண்டறியாது.", en: "As responsibilities grow, rest or emotional support may be postponed. Astrology does not diagnose mental-health conditions." },
    pressure: { ta: "தொடர்ச்சியான மனநலக் கவலை இருந்தால் தகுதியான நிபுணரிடம் உதவி பெறுங்கள்; நம்பகமான ஆதரவு வட்டத்தையும் பேணுங்கள்.", en: "Seek qualified professional support for persistent concerns and maintain a trusted support network." },
    guidance: { ta: "A calmer routine, adequate rest and conversation with trusted people may become easier to establish. Making room for personal needs can help.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "memory_and_analytical_learning", domain: "intellect", subdomain: "memory_and_analytical_learning",
    title: { ta: "நினைவாற்றல் மற்றும் பகுப்பாய்வுக் கற்றல்", en: "Memory and analytical learning" },
    houses: [3,4,5,9], varga: "கற்ற தகவலை ஒழுங்குபடுத்தி நடைமுறையில் பயன்படுத்தும் வாய்ப்பு அமையலாம். குறிப்பெடுப்பு மற்றும் மீள்பயிற்சி மூலம் புரிதலை வலுப்படுத்தலாம்.",
    positive: { ta: "தகவல் அதிகரிப்பதால் முக்கியத்துவத்தைத் தேர்வு செய்வது சிரமமாகலாம். ஓய்வின்றி பல இலக்குகளை ஒரே நேரத்தில் மேற்கொள்வது பயனைக் குறைக்கலாம்.", en: "A large volume of information may make prioritisation difficult. Pursuing too many goals without rest can reduce effectiveness." },
    pressure: { ta: "கற்றலைச் சிறு பகுதிகளாகப் பிரித்து, மீள்பார்வை மற்றும் பயிற்சிக்கு நிரந்தர நேரம் ஒதுக்குங்கள்.", en: "Break learning into manageable units and reserve regular time for review and practice." },
    guidance: { ta: "There may be an opportunity to organise information and apply it practically. Notes and repeated practice can strengthen understanding.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "creative_work_and_publication", domain: "creativity", subdomain: "creative_work_and_publication",
    title: { ta: "படைப்புப் பணி மற்றும் வெளியீடு", en: "Creative work and publication" },
    houses: [3,5,10,11], varga: "கலை, வடிவமைப்பு, எழுத்து அல்லது படைப்புத் திட்டத்தை வெளிப்படுத்தும் வாய்ப்பு உருவாகலாம். தொடர்ந்து உருவாக்கும் பணிகள் பார்வையாளர்களை அடைய உதவலாம்.",
    positive: { ta: "முழுமையாக்குவதற்கு முன் தன்னைத்தானே கடுமையாக மதிப்பிடுவது அல்லது திட்டத்தை அடிக்கடி மாற்றுவது முன்னேற்றத்தைத் தாமதப்படுத்தலாம்.", en: "Harshly judging unfinished work or frequently changing direction may delay progress." },
    pressure: { ta: "ஒரு படைப்பைத் தேர்ந்தெடுத்து காலக்கெடு அமைத்து முடித்து, கருத்துக்களைப் பெற்று மேம்படுத்துங்கள்.", en: "Choose one project, set a completion date, then refine it using feedback." },
    guidance: { ta: "An opportunity may emerge to present creative work in art, design, writing or a project. Consistent output may help the work reach an audience.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "specialist_research_and_deep_study", domain: "research", subdomain: "specialist_research_and_deep_study",
    title: { ta: "ஆராய்ச்சி மற்றும் ஆழ்ந்த படிப்பு", en: "Research and specialist study" },
    houses: [5,8,9,12], varga: "ஒரு குறிப்பிட்ட தலைப்பில் ஆழமாக ஆய்வு செய்து நிபுணத்துவத்தை வளர்க்கும் வாய்ப்பு இருக்கலாம். முறையான ஆதார சேகரிப்பு மற்றும் அமைதியான கவனம் உதவலாம்.",
    positive: { ta: "ஆய்வு நீளலாம் அல்லது ஆரம்பக் கருதுகோள் மாற்றப்பட வேண்டியிருக்கும். உறுதிப்படுத்தப்படாத தகவலை முடிவாக ஏற்கக் கூடாது.", en: "Research may take time or require revising an initial hypothesis. Do not treat unverified information as a conclusion." },
    pressure: { ta: "ஆதாரங்களைச் சரிபார்த்து, ஆய்வு குறிப்புகளை ஒழுங்குபடுத்தி, இடைக்கால முடிவுகளை மறுபரிசீலனை செய்யுங்கள்.", en: "Verify sources, organise research notes and review interim findings." },
    guidance: { ta: "There may be an opportunity to research a subject deeply and develop specialist knowledge. Systematic evidence gathering and focused work may help.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "friendship_and_support_networks", domain: "friends", subdomain: "friendship_and_support_networks",
    title: { ta: "நட்பு மற்றும் ஆதரவு வலையமைப்பு", en: "Friendship and support networks" },
    houses: [3,7,11], varga: "நம்பகமான நண்பர்கள் அல்லது தொழில்முறை தொடர்புகள் வழியாக ஒத்துழைப்பு உருவாகலாம். தரமான தொடர்புகள் நீண்டகாலத் திட்டங்களுக்கு உதவலாம்.",
    positive: { ta: "அனைத்து அழைப்புகளுக்கும் ஒப்புக்கொள்வதால் நேரம் மற்றும் கவனம் சிதறலாம். நட்பு மற்றும் பணப் பரிவர்த்தனைகளுக்கு தெளிவான எல்லைகள் தேவை.", en: "Agreeing to every invitation may divide time and attention. Clear boundaries are needed around friendship and financial dealings." },
    pressure: { ta: "நேரம், உதவி மற்றும் பணம் தொடர்பான எதிர்பார்ப்புகளைத் தெளிவுபடுத்தி நம்பகமான உறவுகளை வளர்த்துக் கொள்ளுங்கள்.", en: "Clarify expectations around time, help and money, and invest in dependable relationships." },
    guidance: { ta: "Cooperation may develop through trusted friends or professional contacts. Strong relationships can support longer-term plans.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "public_reputation_and_visibility", domain: "fame", subdomain: "public_reputation_and_visibility",
    title: { ta: "பொது நற்பெயர் மற்றும் தெரிவு", en: "Public reputation and visibility" },
    houses: [1,10,11], varga: "செயல்களின் விளைவு அதிகமானோருக்கு தெரியவரும் அல்லது உங்கள் பணிக்கு அங்கீகாரம் கிடைக்கும் வாய்ப்பு இருக்கலாம். தொடர்ச்சியான நம்பகமான செயல்பாடு நற்பெயரை வலுப்படுத்தும்.",
    positive: { ta: "அங்கீகாரம் தாமதமாகலாம் அல்லது பொதுமக்கள் பார்வையில் தவறான புரிதல் உருவாகலாம். உடனடி பாராட்டை மட்டும் முன்னேற்ற அளவுகோலாகக் கொள்ள வேண்டாம்.", en: "Recognition may be delayed or public communication may be misunderstood. Do not use immediate praise as the only measure of progress." },
    pressure: { ta: "செய்த பணிகளை ஆதாரத்துடன் பதிவு செய்து, பொதுத் தொடர்புகளில் தெளிவும் பொறுப்பும் பேணுங்கள்.", en: "Document your work and communicate with clarity and accountability." },
    guidance: { ta: "Your work may become more visible or receive wider recognition. Consistent and dependable conduct can strengthen reputation.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "leadership_and_team_responsibility", domain: "leadership_and_team_responsibility", subdomain: "தலைமைப் பொறுப்பு மற்றும் குழு மேலாண்மை",
    title: { ta: "Leadership responsibility and team management", en: [1,6,10,11] },
    houses: "குழுவை வழிநடத்துதல் அல்லது முடிவெடுக்கும் பொறுப்பை ஏற்கும் வாய்ப்பு உருவாகலாம். பொறுப்புகளைச் சரியாகப் பகிர்ந்தால் குழுவின் செயல்திறன் உயரலாம்.", varga: "அனைத்து முடிவுகளையும் தனியாக ஏற்றுக்கொள்வதால் சுமை அதிகரிக்கலாம். அதிகாரம், பொறுப்பு மற்றும் ஆதரவு ஒன்றாக இருக்கிறதா எனப் பார்க்க வேண்டும்.",
    positive: { ta: "பொறுப்புகளைத் தெளிவுபடுத்தி, குழுவின் திறனைப் பயன்படுத்தி, முடிவுகளுக்கான பின்னூட்டத்தை ஏற்றுக்கொள்ளுங்கள்.", en: "Clarify responsibilities, use the team's capabilities and invite feedback on decisions." },
    pressure: { ta: "An opportunity may arise to lead a team or take decision-making responsibility. Clear delegation can improve the group's effectiveness.", en: undefined },
    guidance: { ta: "Carrying every decision alone may increase strain. Check whether authority, responsibility and support are aligned.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "initiative_and_physical_resilience", domain: "stamina", subdomain: "initiative_and_physical_resilience",
    title: { ta: "முன்முயற்சி மற்றும் உடல் தாங்குதிறன்", en: "Initiative and physical resilience" },
    houses: [1,3,6,10], varga: "தொடர்ச்சியான முயற்சி மற்றும் ஒழுங்கான செயல்பாடு மூலம் பணிகளை முடிக்கும் திறனை வலுப்படுத்தலாம். அளவான பயிற்சி மற்றும் ஓய்வு உதவலாம்.",
    positive: { ta: "அவசரமாகப் பல பொறுப்புகளை ஏற்றால் சோர்வு ஏற்படலாம். ஜோதிடக் குறியீடுகள் உடல்நலத்தையோ உடல் திறனையோ மருத்துவ ரீதியாக மதிப்பிடாது.", en: "Taking on too many duties at once may lead to fatigue. Astrological indicators do not medically assess health or physical capacity." },
    pressure: { ta: "உடற்பயிற்சி அல்லது தினசரி செயல்பாட்டை உங்கள் உடல்நிலைக்கு ஏற்பத் திட்டமிட்டு, தேவையான இடைவெளியையும் கொடுங்கள்.", en: "Plan activity in line with your personal condition and allow adequate recovery." },
    guidance: { ta: "Consistent effort and an organised routine may strengthen the ability to complete tasks. Balanced practice and rest can help.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "dharma_service_and_pilgrimage", domain: "dharma_service_and_pilgrimage", subdomain: "தர்மச் சேவை மற்றும் புனிதப் பயணம்",
    title: { ta: "Dharma, service and pilgrimage", en: [5,9,12] },
    houses: "கற்றல், சேவை அல்லது ஆன்மிகப் பயணம் மீது ஆர்வம் வளரலாம். நோக்கத்துடன் செய்யப்படும் சிறிய செயல்கள் உள்ளார்ந்த நிறைவைத் தரலாம்.", varga: "நம்பிக்கை சார்ந்த கடமைகளுக்கும் குடும்ப/வேலைப் பொறுப்புகளுக்கும் இடையே நேர ஒதுக்கீடு சிரமமாகலாம். செலவு மற்றும் பயண ஏற்பாடுகளை நிதானமாக மதிப்பிட வேண்டும்.",
    positive: { ta: "உங்கள் நம்பிக்கைக்கு ஏற்ற நடைமுறையைத் தேர்ந்து, நேரம், செலவு மற்றும் பொறுப்புகளுடன் சமநிலைப்படுத்துங்கள்.", en: "Choose a practice consistent with your beliefs and balance it with time, cost and responsibilities." },
    pressure: { ta: "Interest in learning, service or spiritual travel may grow. Small actions carried out with purpose may bring a sense of fulfilment.", en: undefined },
    guidance: { ta: "Time may be difficult to balance between faith-related commitments and family or work duties. Review travel costs and arrangements carefully.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "technology_skill_and_innovation", domain: "tech", subdomain: "technology_skill_and_innovation",
    title: { ta: "தொழில்நுட்பத் திறன் மற்றும் புதுமை", en: "Technology skills and innovation" },
    houses: [3,5,10,11], varga: "புதிய தொழில்நுட்பத்தை கற்றல் அல்லது பணியில் புதுமையான முறையைப் பயன்படுத்தும் வாய்ப்பு உருவாகலாம். கற்றதைச் செயல்பாட்டில் காட்டினால் பங்களிப்பு தெளிவாகலாம்.",
    positive: { ta: "தொழில்நுட்ப மாற்றம் வேகமாக இருப்பதால் தொடர்ந்து கற்றல் தேவைப்படலாம். பயிற்சி இல்லாமல் கருவிகளை மாற்றுவது குழப்பத்தை ஏற்படுத்தலாம்.", en: "Rapid technical change may require continuous learning. Switching tools without adequate practice can create confusion." },
    pressure: { ta: "ஒரு தொழில்நுட்பத் திறனைத் தேர்ந்தெடுத்து, சிறு திட்டம் மூலம் கற்றதைச் சோதித்து, தேவையான பாதுகாப்பு முறைகளையும் பின்பற்றுங்கள்.", en: "Choose one technical skill, test it in a small project and follow the necessary safety practices." },
    guidance: { ta: "An opportunity may emerge to learn new technology or apply an innovative method at work. Demonstrating what you learn can make your contribution clearer.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
  {
    id: "retirement_and_later_life_planning", domain: "laterlife", subdomain: "retirement_and_later_life_planning",
    title: { ta: "ஓய்வு மற்றும் பிற்கால வாழ்க்கைத் திட்டமிடல்", en: "Retirement and later-life planning" },
    houses: [4,9,10,12], varga: "வாழ்க்கையின் அடுத்த கட்டத்திற்கான இருப்பிடம், நேர ஒழுங்கு அல்லது பொறுப்புகளைப் பற்றி திட்டமிடும் வாய்ப்பு இருக்கலாம். நீண்டகாலத் தயாரிப்பு அமைதியை அளிக்கலாம்.",
    positive: { ta: "குடும்பத் தேவைகள் அல்லது பொருளாதார மாற்றங்கள் காரணமாக திட்டம் திருத்தப்படலாம். குறிப்பிட்ட வயது அல்லது ஆயுள் முடிவை ஜோதிடக் கணிப்பு உறுதி செய்யாது.", en: "Family needs or financial changes may require revisions. Astrology cannot determine a specific lifespan or age of retirement." },
    pressure: { ta: "சேமிப்பு, சுகாதாரத் தேவைகள், இருப்பிடம் மற்றும் குடும்ப ஆதரவை நிஜமான தகவல்களின் அடிப்படையில் திட்டமிடுங்கள்.", en: "Plan savings, healthcare needs, living arrangements and family support using real-world information." },
    guidance: { ta: "There may be an opportunity to plan living arrangements, routines or responsibilities for a later stage of life. Long-term preparation can provide clarity.", en: undefined },
    minD1Signals: 2, minVargaSignals: 1
  },
].map(rule => Object.freeze({
  ...rule,
  houses: Object.freeze(rule.houses),
  title: Object.freeze(rule.title),
  positive: Object.freeze(rule.positive),
  pressure: Object.freeze(rule.pressure),
  guidance: Object.freeze(rule.guidance)
})));
