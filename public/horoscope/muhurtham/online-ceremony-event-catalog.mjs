/**
 * Online-source ceremony catalogue for SMV ASTRO Muhurtham.
 *
 * This registry expands the event vocabulary using independent institutional,
 * educational, Panchanga and ritual websites. A website listing an occasion
 * does NOT by itself establish a universally executable Muhurta rule.
 * Each source therefore remains a separate, reviewable provenance record.
 */
export const ONLINE_CEREMONY_WEBSITE_SOURCES = Object.freeze({
  ncf16: Object.freeze({
    id: 'ncf-shodasha-samskaras',
    title: 'The 16 Saṁskāras — National Culture Fund, Ministry of Culture, Government of India',
    url: 'https://ncf.nic.in/annual_reports/Shodasha_Samskaras_Full_Book.pdf',
    scope: 'Official culture publication listing prenatal, childhood, educational, marriage and final-life samskaras. Occasion taxonomy only; individual regional timing rules are not inferred from the list.'
  }),
  inflibnet16: Object.freeze({
    id: 'inflibnet-sixteen-samskaras',
    title: 'Sixteen Saṁskāras — INFLIBNET educational chapter',
    url: 'https://ebooks.inflibnet.ac.in/icp05/chapter/sixteen-sa%E1%B9%83skaras-%E1%B9%A3o%E1%B8%8Dasasa%E1%B9%81skara%E1%B8%A5/',
    scope: 'Educational overview of samskaras and Vedavratas; it describes variation between Gṛhyasūtra traditions.'
  }),
  igncaSamskara: Object.freeze({
    id: 'ignca-hindu-samskars',
    title: 'Hindu Samskars — Indira Gandhi National Centre for the Arts',
    url: 'https://ignca.gov.in/Asi_data/8232.pdf',
    scope: 'Academic description of multiple Gṛhya Sūtra traditions, including Upākarmā, Utsarjana and other rites. Supports event discovery, not a single pan-Indian rule set.'
  }),
  igncaUpakarma: Object.freeze({
    id: 'ignca-upakarma-utsarjana',
    title: 'Upākarman and Utsarjana — Indira Gandhi National Centre for the Arts',
    url: 'https://ignca.gov.in/Asi_data/8253.pdf',
    scope: 'Textual/academic discussion of annual Vedic-study opening and suspension rites and differing timing traditions.'
  }),
  shreekundliVehicle: Object.freeze({
    id: 'shreekundli-vehicle-purchase-muhurat',
    title: 'Vehicle Purchase Muhurat 2026–27 — ShreeKundli',
    url: 'https://www.shreekundli.com/muhurat/vehicle',
    scope: 'A current event-specific online muhurta page listing vehicle nakshatras, tithi exclusions, weekdays and Kharmas avoidance. Secondary website guidance only; it is not treated as a primary scripture edition.'
  }),
  avyaniPujaCatalogue: Object.freeze({
    id: 'avyani-puja-catalogue',
    title: 'Puja Catalogue — Avyani',
    url: 'https://avyani.com/en/explore/book-a-puja',
    scope: 'A contemporary ritual directory with separate temple seva, festival, Vastu, business, marriage, health, children and education ritual categories. Used for event discovery only.'
  }),
  shreekundli: Object.freeze({
    id: 'shreekundli-event-muhurats',
    title: 'Shubh Muhurat — ShreeKundli',
    url: 'https://www.shreekundli.com/muhurat',
    scope: 'Contemporary online event directory: vehicle, house entry, business, travel, treatment, job joining, property, education, naming, engagement, feeding, tonsure, ear piercing, construction, contracts and legal filing. Website taxonomy only; no rules imported as authoritative.'
  }),
  tempora: Object.freeze({
    id: 'tempora-muhurta-findings',
    title: 'Muhurta: time selection — Tempora / Findings',
    url: 'https://www.tempora.ltd/findings/muhurta',
    scope: 'Contemporary event directory for business launch, property purchase, travel, loan signing, court filing, education-start and selected samskara occasions. Uses its own stated ayanamsa; no rules or dates are imported into the Lahiri calculation.'
  }),
  avyani: Object.freeze({
    id: 'avyani-vastu-business-rituals',
    title: 'Vastu and Business Rituals — Avyani',
    url: 'https://www.avyani.com/en/explore/puja-catalogue/vastu-and-business-rituals',
    scope: 'Contemporary ritual-service directory listing Bhumi Puja, Shilanyas, land purchase, Vastu Shanti, renovation, well/borewell, office/shop/factory/warehouse openings, account books, machinery, vehicle and signboard rites. Category discovery only.'
  }),
  chila: Object.freeze({
    id: 'chilakamarthi-panchangam',
    title: 'Chilakamarthi Panchangam — construction, land purchase and journey',
    url: 'https://chilakamarthi.com/files/documents/CHILAKAMARTHI-PRABHAKAR-CHAKRAVARTHY-SHARMA-PANCHANGAM.pdf',
    scope: 'South Indian Panchangam website publication listing separate muhurta sections for house construction stages, agricultural land purchase and journeys. Its rules require their own edition/tradition audit.'
  }),
  shubhanti: Object.freeze({
    id: 'swastishanti-muhurat',
    title: 'Muhurat — Swastishanti',
    url: 'https://swastishanti.com/muhurat',
    scope: 'Contemporary website separates Griha Pravesh, vehicle, business, Bhoomi Puja, naming, Upanayana and Mundan occasions. Used only to discover event categories.'
  }),
  tnau: Object.freeze({
    id: 'tnau-krishi-panchangam',
    title: 'Almanac / Krishi Panchangam — Tamil Nadu Agricultural University',
    url: 'https://agritech.tnau.ac.in/itk/almanac_types.html',
    scope: 'Defines Krishi Panchangam as a region-, season- and crop-specific agricultural almanac covering farm operations and calendrical guidance. It does not supply one universal crop timing rule.'
  }),
  igncaAgriculture: Object.freeze({
    id: 'ignca-ritual-of-agriculture',
    title: 'The Ritual of Agriculture — Indira Gandhi National Centre for the Arts',
    url: 'https://ignca.gov.in/Asi_data/7224.pdf',
    scope: 'Ethnographic/academic account of sowing rituals, local deity worship and agricultural calendar practices; local customs must remain region-specific.'
  }),
  parasharaManual: Object.freeze({
    id: 'parashara-muhurta-manual',
    title: 'Shri Muhurta Manual — Parashara Software',
    url: 'https://www.parasharasoftware.com/Muhurta/Download/SM%20English%20manual.pdf',
    scope: 'A contemporary compiled Muhurta manual with separate headings for pillars, house construction, bridges, temples, farming, tree work, graha appeasement and Havan. It is a discovery/index source, not primary-text proof.'
  }),
  sanatanShraddha: Object.freeze({
    id: 'sanatan-sanstha-shraddha-dates',
    title: 'When should the Shraddha be performed? — Sanatan Sanstha',
    url: 'https://www.sanatan.org/en/a/85.html',
    scope: 'Online ritual guidance describing annual death-tithi Shraddha, Amavasya and other occasions. Family and sampradaya differences are explicitly material.'
  }),
  smsosabha: Object.freeze({
    id: 'smso-sabha-mahalaya-tarpana',
    title: 'SMSO Sabha Journal — Mahalaya Paksha and Sarva Pitru Amavasya Tarpana',
    url: 'https://www.smsosabha.org/book/1-Sep-15.pdf',
    scope: 'A published community ritual journal with a Sarva Pitru Amavasya Tarpana procedure. It is a specific community witness, not a universal procedure.'
  }),
  navaPitru: Object.freeze({
    id: 'nava-panchangam-pitru-paksha',
    title: 'Pitru Paksha — Nava Panchangam',
    url: 'https://navapanchangam.com/festivals/pitru-paksha',
    scope: 'Explains tithi selection at Aparahna, Mahabharani, Mahalaya and regional variations; used as online comparative guidance.'
  }),
  sanatanaPitru: Object.freeze({
    id: 'sanatana-pitru-paksha',
    title: 'Pitru Paksha and Mahalaya Amavasya — Sanatana',
    url: 'https://sanatana.ekatantra.com/rituals/pitru-paksha-and-mahalaya-amavasya',
    scope: 'Online overview of daily Tarpana, death-tithi Shraddha, Kutapa period and Mahalaya Amavasya; its guidance is comparative, not an automatic family prescription.'
  }),
  kamakotiDharma: Object.freeze({
    id: 'kamakoti-dharma-bindu',
    title: 'Dharma Bindu — Kanchi Kamakoti source article/PDF',
    url: 'https://www.kamakoti.org/kamakoti/articles/Dharma%20Bindu.pdf',
    scope: 'Contains traditional post-death rite references including Masika, Sapindikarana and Shraddha sequences; timing variants need sect/family-specific review.'
  }),
  garudaPeople: Object.freeze({
    id: 'garuda-purana-preta-khanda-online',
    title: 'Garuda Purana, Preta Khaṇḍa, Chapter 4 — Vedic People online translation',
    url: 'https://vedicpeople.com/puranas/maha-puranas/garuda-purana/preta-khanda/read/as-is-translation/chapter-004/',
    scope: 'Online translation of verses 176–183 describing Dhanishtha-half-to-Revati Pañcaka and special cremation/śānti procedure. Translation and regional practice require independent review before operational use.'
  }),
  oxfordDeath: Object.freeze({
    id: 'oxford-death-rituals-india',
    title: 'Death Rituals in India — Oxford Research Archive extract',
    url: 'https://ora.ox.ac.uk/objects/uuid:85f22493-a5cf-4611-aa49-a7cf179993ad',
    scope: 'Academic comparative discussion citing Uttarakhanda 4:176–182 and Saravali 10:25–32 on death/cremation during Pañcaka and associated rites.'
  })
});

const lifecycle = 'வாழ்க்கைச் சடங்குகள்';
const home = 'வீடு, நிலம், கட்டுமானம்';
const work = 'தொழில், வேலை, பரிவர்த்தனை';
const travel = 'பயணம் மற்றும் வாகனம்';
const agriculture = 'வேளாண்மை';
const pitru = 'பித்ரு கர்மா / இறுதிச் சடங்குகள்';
const worship = 'விரதம், வேதம், வழிபாடு';
const health = 'ஆரோக்கியம் மற்றும் தனிப்பட்ட நிகழ்ச்சிகள்';

const event = (id, ta, en, groupTa, groupEn, sourceIds, extra = {}) =>
  Object.freeze({ id, ta, en, groupTa, groupEn, sourceIds: Object.freeze(sourceIds), ...extra });

export const ONLINE_CEREMONY_EVENT_TYPES = Object.freeze([
  event('garbhadhana','கர்ப்பாதானம்','Garbhadhana','வாழ்க்கைச் சடங்குகள்','Life-cycle samskaras',['ncf16','inflibnet16']),
  event('pumsavana','பும்ஸவனம்','Pumsavana',lifecycle,'Life-cycle samskaras',['ncf16','inflibnet16']),
  event('simantonnayana','சீமந்தம் / சீமந்தோன்னயனம்','Simantonnayana',lifecycle,'Life-cycle samskaras',['ncf16','inflibnet16']),
  event('jatakarma','ஜாதகர்மம்','Jatakarma',lifecycle,'Life-cycle samskaras',['ncf16','inflibnet16']),
  event('nishkramana','நிஷ்க்ரமணம்','Nishkramana',lifecycle,'Life-cycle samskaras',['ncf16','inflibnet16']),
  event('karnavedha','கர்ணவேதம் / காது குத்துதல்','Karnavedha',lifecycle,'Life-cycle samskaras',['ncf16','inflibnet16','shreekundli']),
  event('vedarambha','வேதாரம்பம்','Vedarambha',lifecycle,'Life-cycle samskaras',['ncf16','inflibnet16']),
  event('keshanta','கேசாந்தம் / கோதானம்','Keshanta / Godana',lifecycle,'Life-cycle samskaras',['ncf16','inflibnet16']),
  event('samavartana','சமாவர்த்தனம்','Samavartana',lifecycle,'Life-cycle samskaras',['ncf16','inflibnet16']),
  event('vedavrata','வேத விரதங்கள்','Veda Vrata',worship,'Veda and worship',['inflibnet16','igncaSamskara']),
  event('upakarma','உபாகர்மம் / ஆவணி அவிட்டம்','Upakarma',worship,'Veda and worship',['igncaUpakarma','igncaSamskara']),
  event('utsarjana','உத்ஸர்ஜனம் / வேத அத்யயன நிறைவு','Utsarjana',worship,'Veda and worship',['igncaUpakarma','igncaSamskara']),
  event('engagement','நிச்சயதார்த்தம் / மோதிர விழா','Engagement / Ring Ceremony',lifecycle,'Life-cycle and family occasions',['shreekundli','shubhanti']),
  event('education-admission','கல்வி தொடக்கம் / சேர்க்கை','Education Start / Admission',lifecycle,'Life-cycle and family occasions',['shreekundli','tempora']),
  event('bhumi-pujan','பூமி பூஜை','Bhumi Puja',home,'Home, property and construction',['avyani','shreekundli','shubhanti']),
  event('shilanyas','அடிக்கல் நாட்டு விழா','Shilanyas / Foundation Stone',home,'Home, property and construction',['avyani','chila']),
  event('foundation-laying','கட்டுமான அஸ்திவாரம் அமைத்தல்','Foundation Laying',home,'Home, property and construction',['chila']),
  event('well-borewell-opening','கிணறு / ஆழ்துளைக் கிணறு தொடக்கம்','Well / Borewell Opening',home,'Home, property and construction',['avyani','chila']),
  event('door-frame-installation','வாசற்கால் / கதவு சட்டம் பொருத்துதல்','Door-frame Installation',home,'Home, property and construction',['chila']),
  event('house-renovation','வீடு பழுது / புதுப்பித்தல்','House Renovation',home,'Home, property and construction',['avyani','chila']),
  event('house-reentry','பயணம் / பழுதுபார்ப்புக்குப் பின் வீட்டில் மீண்டும் நுழைதல்','House Re-entry',home,'Home, property and construction',['shreekundli','chila']),
  event('property-purchase','சொத்து வாங்குதல் / பதிவு','Property Purchase / Registration',home,'Home, property and construction',['shreekundli','chila']),
  event('land-purchase','நிலம் வாங்குதல்','Land Purchase',home,'Home, property and construction',['avyani','chila','shreekundli']),
  event('office-opening','அலுவலகம் திறப்பு','Office Opening',work,'Business, work and transactions',['avyani','shreekundli']),
  event('shop-opening','கடை திறப்பு','Shop Opening',work,'Business, work and transactions',['avyani','shreekundli']),
  event('factory-opening','தொழிற்சாலை தொடக்கம்','Factory Opening',work,'Business, work and transactions',['avyani']),
  event('warehouse-opening','கிடங்கு திறப்பு','Warehouse Opening',work,'Business, work and transactions',['avyani']),
  event('machinery-installation','இயந்திரம் நிறுவுதல்','Machinery Installation',work,'Business, work and transactions',['avyani']),
  event('vishwakarma-puja','விஸ்வகர்மா பூஜை','Vishwakarma Puja',work,'Business, work and transactions',['avyani']),
  event('account-books-puja','கணக்குப் புத்தகம் / சோப்டா பூஜை','Account Books / Chopda Puja',work,'Business, work and transactions',['avyani']),
  event('signboard-puja','பெயர்ப்பலகை / நிறுவனப் பெயர் விழா','Signboard / Enterprise Naming Puja',work,'Business, work and transactions',['avyani']),
  event('new-job-joining','புதிய வேலை / பதவியில் சேருதல்','Joining a New Job',work,'Business, work and transactions',['shreekundli','tempora']),
  event('contract-signing','ஒப்பந்தம் கையெழுத்திடுதல்','Signing a Contract',work,'Business, work and transactions',['shreekundli','tempora']),
  event('court-filing','வழக்கு / சட்ட மனு தாக்கல்','Court Filing / Legal Petition',work,'Business, work and transactions',['shreekundli','tempora']),
  event('vehicle-delivery','புதிய வாகனம் வாங்குதல் / டெலிவரி','Vehicle Purchase / Delivery',travel,'Travel and vehicles',['shreekundliVehicle','shreekundli','shubhanti','avyani']),
  event('journey-start','பயணம் தொடங்குதல்','Journey Commencement',travel,'Travel and vehicles',['shreekundli','chila','tempora']),
  event('long-distance-travel','நீண்ட தூர / வெளிநாட்டு பயணம்','Long-distance / Overseas Journey',travel,'Travel and vehicles',['shreekundli','tempora']),
  event('agricultural-land-purchase','விவசாய நிலம் வாங்குதல்','Agricultural Land Purchase',agriculture,'Agriculture and land operations',['chila','tnau']),
  event('ploughing-start','உழவு தொடக்கம்','Ploughing Commencement',agriculture,'Agriculture and land operations',['tnau','igncaAgriculture']),
  event('seed-sowing','விதைப்பு / விதை விதைத்தல்','Seed Sowing',agriculture,'Agriculture and land operations',['tnau','igncaAgriculture','tempora']),
  event('transplanting','நாற்று நடுதல் / பயிர் நடவு','Transplanting / Planting',agriculture,'Agriculture and land operations',['tnau','igncaAgriculture']),
  event('harvest-start','அறுவடை தொடக்கம்','Harvest Commencement',agriculture,'Agriculture and land operations',['tnau','igncaAgriculture','tempora']),
  event('grain-storage','தானியம் சேமித்தல்','Grain Storage',agriculture,'Agriculture and land operations',['tempora']),
  event('antyeshti','அந்த்யேஷ்டி / இறுதிச் சடங்கு','Antyeshti / Funeral Rites',pitru,'Pitru and post-death rites',['ncf16','sanatanShraddha','garudaPeople']),
  event('asthi-visarjana','அஸ்தி விசர்ஜனம்','Asthi Visarjana / Bone Immersion',pitru,'Pitru and post-death rites',['garudaPeople','kamakotiDharma']),
  event('ekoddishta-shraddha','ஏகோத்திஷ்ட சிராத்தம்','Ekoddishta Shraddha',pitru,'Pitru and post-death rites',['kamakotiDharma','navaPitru']),
  event('masika-shraddha','மாதாந்திர மாசிக சிராத்தம்','Masika Shraddha',pitru,'Pitru and post-death rites',['kamakotiDharma','sanatanShraddha']),
  event('sapindikarana','சபிண்டீகரணம்','Sapindikarana',pitru,'Pitru and post-death rites',['kamakotiDharma','garudaPeople']),
  event('annual-shraddha','ஆண்டு திதி / ஆப்திக சிராத்தம்','Annual / Abdika Shraddha',pitru,'Pitru and post-death rites',['sanatanShraddha','navaPitru','sanatanaPitru']),
  event('parvana-shraddha','பார்வண சிராத்தம்','Parvana Shraddha',pitru,'Pitru and post-death rites',['navaPitru','sanatanaPitru']),
  event('mahalaya-shraddha','மகாளய பக்ஷ சிராத்தம்','Mahalaya Paksha Shraddha',pitru,'Pitru and post-death rites',['navaPitru','smsosabha','sanatanaPitru']),
  event('mahalaya-amavasya-tarpana','மகாளய அமாவாசை தர்ப்பணம்','Mahalaya Amavasya Tarpana',pitru,'Pitru and post-death rites',['smsosabha','navaPitru','sanatanaPitru']),
  event('amavasya-tarpana','அமாவாசை தர்ப்பணம்','Amavasya Tarpana',pitru,'Pitru and post-death rites',['sanatanShraddha','smsosabha']),
  event('nitya-tarpana','தினசரி பித்ரு தர்ப்பணம்','Daily Pitru Tarpana',pitru,'Pitru and post-death rites',['sanatanaPitru','smsosabha']),
  event('tripindi-shraddha','திரிபிண்டி சிராத்தம்','Tripindi Shraddha',pitru,'Pitru and post-death rites',['sanatanaPitru','kamakotiDharma']),
  event('narayana-bali','நாராயண பலி','Narayana Bali',pitru,'Pitru and post-death rites',['kamakotiDharma','garudaPeople']),
  event('pinda-dana','பிண்டதானம்','Pinda Dana',pitru,'Pitru and post-death rites',['sanatanaPitru','navaPitru','garudaPeople']),
  event('gaya-shraddha','கயா சிராத்தம் / பிண்டதானம்','Gaya Shraddha / Pinda Dana',pitru,'Pitru and post-death rites',['navaPitru','sanatanaPitru']),
  event('mahabharani-shraddha','மகாபரணி சிராத்தம்','Mahabharani Shraddha',pitru,'Pitru and post-death rites',['navaPitru']),
  event('yama-tarpana','யம தர்ப்பணம்','Yama Tarpana',pitru,'Pitru and post-death rites',['smsosabha','navaPitru']),
  event('dhanishta-panchaka-review','தனிஷ்டா பஞ்சமி / பஞ்சக கால இறப்பு–தகனம் ஆய்வு','Dhanishtha Panchaka Death / Cremation Review',pitru,'Pitru and post-death rites',['garudaPeople','oxfordDeath']),
  event('panchaka-shanti','பஞ்சக சாந்தி ஹோமம்','Panchaka Shanti Homa',pitru,'Pitru and post-death rites',['garudaPeople','oxfordDeath']),
  event('vastu-shanti','வாஸ்து சாந்தி பூஜை','Vastu Shanti Puja',home,'Home, property and construction',['avyani','shubhanti']),
  event('apartment-handover-puja','அடுக்குமாடி வீடு ஒப்படைப்பு பூஜை','Apartment Handover Puja',home,'Home, property and construction',['avyani']),
  event('dwar-puja','வாசல் / வாயில் பூஜை','Dwar Puja',home,'Home, property and construction',['avyani']),
  event('real-estate-project-start','ரியல் எஸ்டேட் திட்டத் தொடக்க பூஜை','Real Estate Project Opening Puja',home,'Home, property and construction',['avyani']),
  event('office-vastu-puja','அலுவலக வாஸ்து பூஜை','Office Vastu Puja',work,'Business, work and transactions',['avyani']),
  event('export-import-consignment-puja','ஏற்றுமதி / இறக்குமதி சரக்கு பூஜை','Export / Import Consignment Puja',work,'Business, work and transactions',['avyani']),
  event('software-launch','மென்பொருள் / IT வெளியீடு','Software / IT Launch',work,'Business, work and transactions',['avyani']),
  event('vehicle-puja','வாகன பூஜை','Vehicle Puja',travel,'Travel and vehicles',['avyani','shubhanti']),
  event('agricultural-equipment-puja','விவசாய கருவி / இயந்திர பூஜை','Agricultural Equipment Puja',agriculture,'Agriculture and land operations',['avyani']),
  event('loan-application','கடன் விண்ணப்பம்','Loan Application',work,'Business, work and transactions',['shreekundli','tempora']),
  event('financial-investment-entry','முதலீடு / நிதி ஒப்பந்தத் தொடக்கம்','Financial Investment Entry',work,'Business, work and transactions',['shreekundli','tempora']),
  event('godh-bharai','கோத்பராய் / வளைகாப்பு','Godh Bharai / Baby Shower',lifecycle,'Life-cycle samskaras',['shreekundli','ncf16']),
  event('pillar-laying','தூண் நிறுவுதல்','Pillar Laying',home,'Home, property and construction',['parasharaManual','chila']),
  event('havan-start','ஹோமம் / ஹவன் தொடக்கம்','Havan Commencement',worship,'Veda and worship',['parasharaManual']),
  event('graha-shanti','கிரக சாந்தி பூஜை','Graha Shanti Puja',worship,'Veda and worship',['parasharaManual']),
  event('shodasha-shraddha','ஷோடச சிராத்தம்','Shodasha Shraddha',pitru,'Pitru and post-death rites',['kamakotiDharma','garudaPeople']),
  event('unamashika-shraddha','ஊனமாசிக சிராத்தம்','Unamashika Shraddha',pitru,'Pitru and post-death rites',['kamakotiDharma']),
  event('traipakshika-shraddha','திரைபக்ஷிக சிராத்தம்','Traipakshika Shraddha',pitru,'Pitru and post-death rites',['kamakotiDharma']),
  event('vrishotsarga','வ்ருஷோத்ஸர்கம்','Vrishotsarga',pitru,'Pitru and post-death rites',['kamakotiDharma','garudaPeople']),
  event('preta-kriya','பிரேத கிரியை / மரணத்திற்குப் பிந்தைய கிரியைகள்','Preta Kriya / Post-death Rites',pitru,'Pitru and post-death rites',['garudaPeople','kamakotiDharma']),
  event('panchaka-water-offering-review','பஞ்சக கால தர்ப்பணம் / நீர்க்கடன் ஆய்வு','Panchaka Water-offering Review',pitru,'Pitru and post-death rites',['garudaPeople','oxfordDeath']),
  event('gold-purchase','தங்கம் / நகை வாங்குதல்','Gold / Jewellery Purchase',work,'Business, work and transactions',['shreekundli']),
  event('trading-market-entry','பங்கு / வர்த்தக முதலீடு தொடக்கம்','Trading / Market Entry',work,'Business, work and transactions',['shreekundli','tempora']),
  event('vehicle-booking-payment','வாகன முன்பதிவு / முன்பணம்','Vehicle Booking / Advance Payment',travel,'Travel and vehicles',['shreekundliVehicle','shreekundli']),
  event('medical-treatment-start','மருத்துவ சிகிச்சை / therapy தொடக்கம்','Medical Treatment / Therapy Start',health,'Health and personal rites',['shreekundli','avyaniPujaCatalogue'],{safetyTa:'ஜோதிட நேரத் தேர்வு காரணமாக மருத்துவர் பரிந்துரைத்த சிகிச்சையைத் தாமதிக்கவோ அவசர சிகிச்சையை நிறுத்தவோ கூடாது.',safetyEn:'Never delay clinician-recommended treatment or emergency care to wait for an astrological time.'}),
  event('surgery-start','திட்டமிட்ட அறுவைச் சிகிச்சை','Planned Surgery',health,'Health and personal rites',['shreekundli'],{safetyTa:'அறுவைச் சிகிச்சை நேரத்தை மருத்துவக் குழுவே தீர்மானிக்க வேண்டும். ஜோதிட நேரம் காரணமாக சிகிச்சையைத் தாமதிக்கவோ மாற்றவோ கூடாது.',safetyEn:'The treating medical team must determine surgery timing. Do not delay or reschedule surgery for an astrological time.'}),
  event('patha-parayana','பாராயணம் / வேத–புராணப் பாராயணம்','Paatha / Scriptural Recitation',worship,'Veda, temple and festival rites',['avyaniPujaCatalogue','inflibnet16']),
  event('temple-seva','கோவில் சேவை / நித்ய–நைமித்திக பூஜை','Temple Seva / Periodic Worship',worship,'Veda, temple and festival rites',['avyaniPujaCatalogue']),
  event('festival-puja','திருவிழா / பண்டிகைச் சடங்கு','Festival / Seasonal Puja',worship,'Veda, temple and festival rites',['avyaniPujaCatalogue']),
  event('health-ayushya-puja','ஆயுஷ்ய / ஆரோக்கிய / நீண்ட ஆயுள் பூஜை','Ayushya / Health / Longevity Puja',health,'Health and personal rites',['avyaniPujaCatalogue','parasharaManual']),
  event('children-milestone-ritual','குழந்தைகளுக்கான வளர்ச்சி நிலைச் சடங்கு','Children’s Milestone Ritual',lifecycle,'Life-cycle samskaras',['avyaniPujaCatalogue','ncf16']),
  event('education-ritual','கல்வி / கலை / குருகுலச் சடங்கு','Education / Arts / Gurukula Ritual',worship,'Education, Veda and temple rites',['avyaniPujaCatalogue','inflibnet16']),
  event('marriage-family-ritual','திருமணத்திற்கு முந்தைய / பிந்தைய குடும்பச் சடங்கு','Pre- / Post-marriage Family Ritual',lifecycle,'Life-cycle and family occasions',['avyaniPujaCatalogue','shreekundli']),
  event('ayudha-puja','ஆயுத பூஜை','Ayudha Puja',work,'Business, work and transactions',['avyaniPujaCatalogue','avyani']),
  event('dhanteras-purchase','தன்தேரஸ் / தீபாவளி வாங்குதல்','Dhanteras / Diwali Purchase',work,'Business, work and transactions',['shreekundli','avyaniPujaCatalogue'])
]);
