/* SMV ASTRO - Deep Predictions English glossary and sentence-bank translations.
   Used only by the Deep Predictions UI; calculation modules and their Tamil source text remain unchanged. */
(function(root){
'use strict';
const NS=root.SMVDeepEnglish=root.SMVDeepEnglish||{};
const PAIRS=[
["வேகமும் நேரடிச் செயல்பாடும்","Speed and direct action"],
["நிதானமும் நிலைத்தன்மையும்","Patience and stability"],
["பேச்சு, தகவல், பலமுனை அணுகுமுறை","Communication, information and a versatile approach"],
["உணர்வுப் பிணைப்பும் பாதுகாப்பு நாட்டமும்","Emotional bonding and a need for security"],
["கம்பீரமும் மதிப்பை நாடும் குணமும்","Dignity and a desire for recognition"],
["நுணுக்கமும் பகுப்பாய்வுத் திறனும்","Precision and analytical ability"],
["சமநிலையும் பிறருடன் இணைந்த முடிவும்","Balance and collaborative decision-making"],
["தீவிரமும் மறைமுக ஆழமும்","Intensity and hidden depth"],
["நம்பிக்கையும் நெறிசார்ந்த பார்வையும்","Optimism and an ethical outlook"],
["கட்டுப்பாடும் நீண்டகாலத் திட்டமிடலும்","Discipline and long-term planning"],
["தனித்துவச் சிந்தனையும் சமூகப் பார்வையும்","Original thinking and a social outlook"],
["உள்ளுணர்வும் இரக்கமும் கற்பனையும்","Intuition, compassion and imagination"],
["சுயமுயற்சியும் தனித்த அடையாளமும்","Self-effort and a distinct identity"],
["குடும்பமும் சேமிப்பும் வாக்கும்","Family, savings and speech"],
["துணிவும் தொடர்பும் தனி முயற்சியும்","Courage, communication and individual initiative"],
["வீடும் மன அமைதியும் தாய்வழி ஆதரவும்","Home, peace of mind and support from the maternal side"],
["புத்தியும் படைப்பாற்றலும் பூர்வ புண்ணியமும்","Intellect, creativity and past-life merit"],
["போட்டியும் சேவையும் உழைப்பும்","Competition, service and hard work"],
["கூட்டாளிகளும் வாழ்க்கைத் துணையும்","Partners and life partner"],
["மறைவான, திடீர் மாற்றங்களும் ஆராய்ச்சியும்","Hidden matters, sudden changes and research"],
["பாக்கியமும் பெரியோர் ஆசியும்","Fortune and the blessings of elders"],
["தொழிலும் சமூக நிலையும்","Career and social standing"],
["லாபமும் நட்பு வட்டமும்","Gains and social networks"],
["செலவும் தொலைவும் ஓய்வும்","Expenses, distance and retreat"],
["{n} விஷயங்களின் முடிவு உங்கள் சொந்த முயற்சியையும் தனித்த அடையாளத்தையும் நேரடியாகச் சார்ந்திருக்கும்","The outcome of {n} matters depends directly on your own effort and individual identity."],
["{n} சார்ந்த வெற்றி பிறரை நம்புவதைவிட உங்கள் சுய ஆளுமையாலேயே நிர்ணயமாகும்","Success in {n} depends more on your own initiative than on relying on others."],
["{n} பலன்கள் குடும்பம், பேச்சு, சேமிப்பு ஆகியவற்றின் வழியாகப் பணமாகவும் பாதுகாப்பாகவும் வெளிப்படும்","Results related to {n} are likely to translate into income and security through family support, communication and savings."],
["{n} விஷயங்கள் குடும்ப ஆதரவு, வாக்கு நயம், சேமிப்பு ஆகியவற்றுடன் பிணைந்து செல்லும்","Matters related to {n} are closely linked with family support, persuasive communication and savings."],
["{n} முன்னேற்றம் உங்கள் தொடர் முயற்சி, துணிவு, தொடர்புத் திறன் ஆகியவற்றின் பலனாகக் கிடைக்கும்","Progress in {n} comes through consistent effort, courage and communication skills."],
["{n} சார்ந்த வளர்ச்சி இளைய சகோதரர், நண்பர், பயணம், எழுத்து-பேச்சு போன்ற தனி முயற்சி வழிகளில் வரும்","Growth in {n} may come through personal initiatives such as support from younger siblings, friends, travel, writing and communication."],
["{n} விஷயங்கள் வீடு, தாய்வழி ஆதரவு, மன அமைதி ஆகியவற்றுடன் நெருங்கிய தொடர்பு கொள்ளும்","Matters related to {n} are closely connected with home, maternal support and peace of mind."],
["{n} பலன்கள் சொந்த ஊர், குடும்பச் சூழல், மனநிம்மதி ஆகியவற்றை அடித்தளமாகக் கொண்டு அமையும்","Results in {n} are built on one's hometown, family environment and emotional well-being."],
["{n} சார்ந்த பலன்கள் புத்தி கூர்மை, படைப்பாற்றல், பூர்வ புண்ணியம், குழந்தைகள் வழியாக மலரும்","Results in {n} may develop through intelligence, creativity, past-life merit and children."],
["{n} விஷயத்தில் முன்னேற்றம் உங்கள் அறிவுத்திறனையும் பூர்வ புண்ணிய பலத்தையும் ஒட்டியே அமையும்","Progress in {n} depends on your intellectual abilities and accumulated merit."],
["{n} விஷயங்கள் போட்டி, சேவை, உழைப்பு ஆகியவற்றைக் கடந்த பிறகே நிலைபெறும்; தடைகளை வெல்லும் திறனும் இதே அமைப்பால் வருகிறது","Matters related to {n} become stable only after competition, service and sustained effort; this same pattern can also develop the ability to overcome obstacles."],
["{n} சார்ந்த பலன் எளிதில் கிடைக்காமல் போராடி வெல்லும் வடிவில் வரும்; ஆனால் வென்ற பின் நிலைத்து நிற்கும்","Results in {n} may require struggle rather than arrive easily, but gains achieved this way can be lasting."],
["{n} விஷயங்கள் கூட்டாளி, வாடிக்கையாளர், வாழ்க்கைத் துணை போன்ற பிறருடன் இணைந்த உறவுகள் மூலம் வளரும்","Matters related to {n} develop through relationships with others, including partners, clients and a spouse."],
["{n} சார்ந்த முன்னேற்றம் ஒப்பந்தங்கள், கூட்டு முயற்சி, துணையின் ஆதரவு ஆகியவற்றின் வழியாகத் திறக்கும்","Progress in {n} may open up through agreements, joint ventures and support from a partner."],
["{n} பலன்கள் எதிர்பாராத மாற்றம், மறைமுகத் தொடர்பு, ஆழ்ந்த ஆராய்ச்சி வழியாக வரும்; ஆரம்பத் தடுமாற்றத்துக்குப் பின் திடீர்த் திருப்பம் தெரியும்","Results in {n} may emerge through unexpected changes, indirect connections and in-depth research; a sudden turning point may follow an initial period of uncertainty."],
["{n} சார்ந்த விஷயங்கள் வெளிப்படையான பாதையைவிட மறைவான, திடீர் வழிகளிலேயே திறக்கும் தன்மை கொண்டவை","Matters related to {n} are more likely to open through indirect or unexpected routes than through an obvious path."],
["{n} விஷயங்களுக்குப் பாக்கிய பலம், பெரியோர் ஆசி, நெறிசார்ந்த வாழ்க்கை ஆகியவை துணை நிற்கும்","Matters related to {n} receive support from good fortune, the blessings of elders and an ethical way of life."],
["{n} சார்ந்த வளர்ச்சியில் குருமார், தந்தைவழி ஆதரவு, உயர்கல்வி, அதிர்ஷ்டம் ஆகியவை பங்கு வகிக்கும்","Teachers, paternal support, higher education and good fortune may contribute to growth in {n}."],
["{n} விஷயங்கள் உங்கள் தொழில், சமூக நிலை, பொது அடையாளம் ஆகியவற்றுடன் பிணைந்து வெளிப்படும்","Matters related to {n} are expressed through your career, social position and public identity."],
["{n} சார்ந்த பலன்கள் உங்கள் செயல்பாடுகளின் வழியாகப் பிறர் கண்ணில் படும் அளவுக்கு வெளிப்படையாக அமையும்","Results in {n} may become visible to others through your actions and public activities."],
["{n} விஷயங்கள் லாபம், நண்பர் வட்டம், இலக்கு நிறைவேற்றம் ஆகிய இடங்களில் நன்கு பலன் தரும்","Matters related to {n} can produce good results through gains, friendships and the fulfilment of goals."],
["{n} சார்ந்த ஆசைகள் நண்பர்கள், மூத்த சகோதரர், சமூகத் தொடர்புகளின் உதவியால் நிறைவேறும் வாய்ப்பு அதிகம்","Aspirations related to {n} are more likely to be fulfilled with help from friends, elder siblings and social networks."],
["{n} பலன்கள் செலவு, வெளியூர் அல்லது வெளிநாடு, தனிமை, ஆன்மிக ஓய்வு ஆகியவற்றுடன் தொடர்புடையவை","Results in {n} are connected with expenses, distant or foreign places, solitude and spiritual retreat."],
["{n} சார்ந்த விஷயங்கள் சொந்த இடத்தைவிடத் தொலைவிலும் மறைவிலும் அதிகம் செயல்படும்; செலவையும் கட்டுப்படுத்த வேண்டும்","Matters related to {n} may operate more strongly away from one's native place or behind the scenes; expenses should also be managed carefully."],
["{P} உச்ச பலத்தில் இருப்பதால் இந்த விஷயத்தில் உயர்ந்த தரமும் தடையற்ற செயல்பாடும் வெளிப்பட வாய்ப்பு அதிகம்","Because {P} is exalted, this area has a stronger possibility of high-quality and relatively unhindered results."],
["உச்சம் பெற்ற {P} இந்த அமைப்புக்குக் கூடுதல் வலிமையைத் தருகிறார்","Exalted {P} adds extra strength to this configuration."],
["{P} உச்ச நிலையில் இருப்பது பிறருக்குக் கிடைக்காத ஒரு தனி அனுகூலமாகக் கருதப்படுகிறது","The exalted position of {P} is considered a special advantage that may not be available to everyone."],
["{P} மூலத்திரிகோண பலத்தில் இருப்பதால் இந்த அம்சம் தெளிவான நோக்குடனும் உறுதியுடனும் செயல்படும்","With {P} in Moolatrikona strength, this factor operates with a clearer purpose and greater steadiness."],
["மூலத்திரிகோணத்தில் உள்ள {P} ஆட்சிக்கு இணையான நிலைத்த ஆதரவை வழங்குகிறார்","{P} in Moolatrikona provides stable support comparable to own-sign strength."],
["{P} தன் சொந்த வீட்டில் ஆட்சி பலத்துடன் இருப்பதால் பலன்கள் நிலையானவையாகவும் தாமாக நிலைத்து நிற்பவையாகவும் அமையும்","As {P} occupies its own sign with dignity, results are more likely to be stable and self-sustaining."],
["ஆட்சி பெற்ற {P} இந்த விஷயத்துக்கு உறுதியான அடித்தளத்தை அமைக்கிறார்","{P} in its own sign provides a firm foundation for this area."],
["{P} ஆட்சி நிலையில் இருப்பதால் வெளிச்சூழல் மாறினாலும் இந்த அம்சம் உங்கள் கையைவிட்டுப் போகாது","With {P} in its own sign, this factor is less likely to slip away even when external circumstances change."],
["{P} நட்பு வீட்டில் இருப்பதால் ஆதரவு கிடைக்கும்; முழு வலிமை பெற முயற்சியும் தேவைப்படும்","{P} in a friendly sign receives support, although effort is still needed to realise its full potential."],
["நட்பு ராசியில் உள்ள {P} இயல்பாகவே இணக்கமான பலன்களை வழங்குவார்","{P} in a friendly sign tends to give cooperative and favourable results."],
["{Pd} இந்த ராசி நட்பு என்பதால் தடை வந்தாலும் அது பெரிய இடையூறாக மாறாது","Because this sign is friendly to {Pd}, an obstacle is less likely to become a major disruption."],
["{P} சம ராசியில் இருப்பதால் பலன் கிரகத்தின் இடத்தைவிடப் பிற அம்சங்களையே அதிகம் சார்ந்திருக்கும்","As {P} is in a neutral sign, the outcome depends more on other factors than on this placement alone."],
["{P} பெரிய ஆதரவும் பெரிய எதிர்ப்பும் இல்லாத நடுநிலை ராசியில் உள்ளார்; ஆகவே முடிவு உங்கள் முயற்சியால் தீர்மானமாகும்","{P} is in a neutral sign without strong support or opposition; therefore, your effort plays a decisive role."],
["நடுநிலை ராசியில் அமர்ந்த {P} உழைப்புக்கேற்ற விகிதாசாரப் பலனையே தருவார்","{P} in a neutral sign tends to give results in proportion to the effort invested."],
["{P} பகை வீட்டில் இருப்பதால் பலன்கள் சற்றுத் தாமதமாகவும் போராடிப் பெறும் வகையிலும் வரும்","As {P} is in an inimical sign, results may be delayed and require additional effort."],
["பகை ராசியில் உள்ள {P} இந்த அம்சத்தில் உராய்வையும் சோதனையையும் தருவார்; பொறுமையால் இது சமநிலைக்கு வரும்","{P} in an inimical sign may create friction and tests in this area; patience can help restore balance."],
["{Pd} இந்த ராசி பகை என்பதால் எதிர்பார்த்த வேகம் குறையலாம்; தொடர்ந்த முயற்சி இதை ஈடுசெய்யும்","As this sign is hostile to {Pd}, progress may be slower than expected; consistent effort can help compensate."],
["{P} நீசம் பெற்றிருப்பதால் இயல்பான ஆற்றல் குறைந்து இந்த விஷயத்தில் கூடுதல் முயற்சி தேவைப்படும்","Because {P} is debilitated, its natural strength is reduced and extra effort may be required in this area."],
["நீச நிலையில் உள்ள {P} ஆரம்பத் தடுமாற்றத்தையும் பின்னர் அனுபவத்தால் வரும் முதிர்ச்சியையும் குறிக்கிறார்","Debilitated {P} can indicate initial uncertainty followed by maturity gained through experience."],
["{P} நீசமாக இருப்பது இப்பகுதியில் எதிர்பார்ப்பைக் குறைத்து நிதானமாகத் திட்டமிட வேண்டியதைக் காட்டுகிறது","The debilitation of {P} suggests keeping expectations realistic and planning carefully in this area."],
["{P} நிழல் கிரகம் என்பதால் அவரது பலன் அவர் நிற்கும் ராசியின் அதிபதியின் நிலையையும் சார்ந்தே அமையும்","As {P} is a shadow planet, its results also depend on the condition of the lord of the sign it occupies."],
["{P} ஒரு நிழல் கிரகம்; அவர் தம் சொந்த வீடு இல்லாததால் தான் அமர்ந்த ராசிநாதனின் தன்மையைப் பிரதிபலிப்பார்","{P} is a shadow planet without an independent sign of its own, so it reflects the condition of the lord of the sign it occupies."],
["{P} சூரியனுக்கு மிக அருகில் அஸ்தங்கம் பெற்றிருப்பதால் தன் காரகப் பலனைத் தனியாக வெளிப்படுத்துவதில் சிரமம் உண்டு; சூரிய தசை-புக்தி காலங்களில் இந்த அம்சம் தெளிவாகும்","Because {P} is combust due to its proximity to the Sun, it may have difficulty expressing its significations independently; this may become more noticeable during Sun Dasha and Bhukti periods."],
["அஸ்தங்க நிலையில் உள்ள {Pg} ஒளி மங்குவதால் அவர் குறிக்கும் பலன்கள் சற்று மறைவாகவும் தாமதமாகவும் வெளிப்படலாம்","When {Pg} is combust, its reduced strength may cause the results it signifies to emerge less directly or with delay."],
["{P} வக்ரம் பெற்றிருப்பதால் முதல் முயற்சியைவிட மறுபரிசீலனையும் இரண்டாம் முயற்சியும் அதிகப் பலன் தரும்","Because {P} is retrograde, review and a second attempt may prove more productive than the first attempt."],
["வக்ர கதியில் உள்ள {P} இந்த விஷயத்தில் உள்நோக்கிய சிந்தனையையும் காலதாமதத்துக்குப் பின் வரும் உறுதியான பலனையும் காட்டுகிறார்","Retrograde {P} indicates introspection in this area and the possibility of steadier results after some delay."],
["{P} வர்கோத்தமம் பெற்றுள்ளார் (ராசியிலும் நவாம்சத்திலும் ஒரே ராசி); இதனால் அவரது பலம் இரட்டிப்பு நம்பகத்தன்மையுடன் செயல்படும்","{P} is Vargottama (occupying the same sign in the Rasi and Navamsa charts); this can make its strength more consistent."],
["ராசி-நவாம்சம் இரண்டிலும் ஒரே ராசியில் நிற்கும் {P} வர்கோத்தம பலத்தால் தன் வாக்குறுதியை நிறைவேற்றும் ஆற்றல் பெறுகிறார்","As {P} occupies the same sign in both Rasi and Navamsa, Vargottama strength can help it deliver more consistently."],
["இது இந்த ஸ்தானத்துக்கு ஆதரவான, வளர்ச்சி தரும் சக்தியாகச் செயல்படும்","This acts as a supportive influence that promotes growth in this house."],
["இவ்வமைப்பு இந்த ஸ்தானத்தை உயர்த்தும் கூடுதல் துணையாக அமைகிறது","This configuration provides additional support and strengthens this house."],
["இவரது பார்வை இந்த ஸ்தானத்தைப் பாதுகாக்கும் கவசமாகவும் வாய்ப்புகளைத் திறக்கும் துணையாகவும் வருகிறது","This planet's aspect can act as a protective influence and help open up opportunities for this house."],
["இவரது பார்வை விழுவதால் ஸ்தானத்தின் பலம் சீர்ப்படும்","This aspect helps improve the strength of the house."],
["இந்தச் சேர்க்கை அதிபதிக்குக் கூடுதல் ஆதரவைத் தரும்","This conjunction provides additional support to the house lord."],
["இணைந்துள்ள இந்தக் கிரகம் அதிபதியின் பலனை மென்மையாக்கி உயர்த்தும்","The conjunct planet softens and enhances the results of the house lord."],
["இது ஆரம்பத்தில் அழுத்தத்தையும் உழைப்பையும் கோரினாலும் உறுதியான பலனையும் விட்டுச் செல்லும்","Although this may demand pressure and hard work initially, it can leave behind lasting results."],
["இது சவால்களை எழுப்பினாலும் உங்களைத் துணிவாகவும் தன்னிறைவு உடையவராகவும் மாற்றும்","Although this creates challenges, it can make you more courageous and self-reliant."],
["இவரது பார்வை அழுத்தமாக இருப்பதால் இந்த ஸ்தானத்தில் விழிப்புணர்வும் பொறுமையும் அவசியமாகும்","As this planet's aspect is intense, awareness and patience are essential in this house."],
["இவரது பார்வை இந்த ஸ்தானத்தின் மீது கடுமையான சோதனைகளைக் கொண்டுவந்து பின்னர் பாடமாக மாறும்","This aspect may bring demanding tests to the house, which can later become valuable lessons."],
["இந்தச் சேர்க்கை அதிபதியின் பலனில் சிறிய இடையூறையும் அழுத்தத்தையும் சேர்க்கிறது","This conjunction adds some pressure and minor obstacles to the house lord's results."],
["இணைந்துள்ள இந்தக் கிரகம் அதிபதியின் இயல்பான வேகத்தைக் கட்டுப்படுத்தி உழைப்பைக் கோருகிறது","The conjunct planet restricts the natural pace of the house lord and demands additional effort."],
["இந்த இடத்தில் இவர் அமர்வது அழுத்தமும் தடுமாற்றமும் தரக்கூடும்; எனவே நிதானமான அணுகுமுறை தேவை","This placement may create pressure and uncertainty, so a measured approach is advisable."],
["இவ்வமைப்பு இந்த ஸ்தானத்தில் தாமதத்தையும் மனக் கலக்கத்தையும் ஏற்படுத்தும் வாய்ப்பு உண்டு","This configuration may cause delays and mental restlessness in this house."],
["இவரது பார்வை இந்த ஸ்தானத்தின் அமைதியைக் குலைக்கக்கூடும்; அவசர முடிவுகளைத் தவிர்ப்பது நல்லது","This planet's aspect may disturb the stability of this house; avoiding rushed decisions is advisable."],
["இவரது பார்வை விழுவதால் ஸ்தானத்தில் உராய்வு உண்டாகும் காலங்கள் வரலாம்","Periods of friction may arise in this house due to this aspect."],
["இந்தச் சேர்க்கை அதிபதியின் பலனை மங்கச் செய்யும் அழுத்தத்தைத் தருகிறது","This conjunction places pressure on the house lord and may weaken the clarity of its results."],
["இணைந்துள்ள இந்தக் கிரகம் அதிபதியின் ஆற்றலைச் சிதறடிக்கும் தன்மை கொண்டது","The conjunct planet may disperse the strength of the house lord."],
["இது வழக்கத்துக்கு மாறான, திடீர் வளர்ச்சியும் குழப்பமும் கலந்த தாக்கத்தைத் தரும்","This can bring an unusual influence that combines sudden growth with uncertainty."],
["இவ்வமைப்பு இந்த ஸ்தானத்தில் ஆசையையும் புதுமையையும் அதிகரித்து, நிலையற்ற தன்மையையும் உண்டாக்கும்","This configuration increases ambition and innovation in this house, but may also create instability."],
["இவரது நிழல் பார்வை எதிர்பாராத திருப்பங்களையும் மாயத் தோற்றங்களையும் கொண்டுவரலாம்","This shadow influence may bring unexpected turns and misleading impressions."],
["இவரது பார்வை இந்த ஸ்தானத்தில் வழக்கத்துக்கு மாறான வாய்ப்புகளையும் குழப்பங்களையும் ஒன்றாகத் தருகிறது","This aspect can bring unusual opportunities along with uncertainty in this house."],
["இந்தச் சேர்க்கை அதிபதியின் பலனை வழக்கத்துக்கு மாறான திசையில் திருப்பக்கூடும்","This conjunction may redirect the house lord's results in an unconventional way."],
["நிழல் கிரகத்துடன் இணைந்ததால் அதிபதியின் பலன் திடீர் ஏற்ற இறக்கங்களுடன் வெளிப்படும்","Conjunction with a shadow planet may cause the house lord's results to fluctuate suddenly."],
["குரு-சந்திர கஜகேசரி அமைப்பு இருப்பதால் {n} விஷயங்களில் நெருக்கடியான நேரத்திலும் மதிப்பும் ஆதரவும் மீண்டு வரும்","The Jupiter–Moon Gajakesari configuration can help restore respect and support in {n}, even during difficult periods."],
["சூரியனும் புதனும் இணையும் புதாதித்ய அமைப்பு {n} சார்ந்த முடிவுகளில் அறிவுக் கூர்மையையும் தெளிவான பேச்சையும் சேர்க்கிறது","The Sun–Mercury Budha Aditya configuration adds sharp intellect and clear communication to decisions related to {n}."],
["பாக்கிய-தொழில் அதிபதிகளின் தர்மகர்மாதிபதித் தொடர்பு {n} விஷயங்களை நேர்மையான உழைப்பின் வழியே உயர்த்தும் அமைப்பாகும்","The Dharma-Karmadhipati connection between the lords of fortune and career can elevate {n} through honest effort."],
["பாக்கியமும் தொழிலும் ஒரே கிரகத்தின் ஆளுகையில் இருப்பதால் {n} விஷயங்களில் அதிர்ஷ்டமும் உழைப்பும் ஒரே திசையில் இயங்கும்","When fortune and career are governed by the same planet, luck and hard work can work in the same direction for {n}."],
["கேந்திர-கோண அதிபதிகளின் ராஜ யோகத் தொடர்பு {n} விஷயத்தில் அந்தஸ்தையும் தடையற்ற உயர்வையும் தர வல்லது","A Raja Yoga connection between Kendra and Trikona lords can bring status and progress in {n}."],
["கேந்திரத்துக்கும் கோணத்துக்கும் ஒரே கிரகம் அதிபதியாவதால் உருவாகும் இந்த ராஜ யோகம் {n} விஷயங்களில் தன்னம்பிக்கை மிக்க உயர்வைத் தருகிறது","This Raja Yoga, formed when one planet rules both a Kendra and a Trikona, can support confident progress in {n}."],
["மறைவு ஸ்தான அதிபதி மறைவு ஸ்தானத்திலேயே இருக்கும் விபரீத ராஜ யோக அமைப்பு {n} விஷயத்தில் இழப்பாகத் தோன்றுவதை லாபமாக மாற்றும் திறன் கொண்டது","Viparita Raja Yoga, formed when a dusthana lord occupies another dusthana, can turn apparent setbacks into gains in {n}."],
["இரு கிரகங்களிடையே ராசி பரிவர்த்தனை இருப்பதால் {n} விஷயங்களில் அந்த இரு வீடுகளின் பலன்களும் ஒன்றோடொன்று பிணைந்து இயங்கும்","A sign exchange between two planets links the results of their respective houses in matters related to {n}."],
["நீசமான கிரகத்துக்குப் பரிகார நிலை (நீசபங்கம்) உள்ளதால் ஆரம்பத் தடுமாற்றம் பிந்தைய உயர்வாக மாறும் தன்மை கிடைக்கிறது","Cancellation of debilitation (Neecha Bhanga) can help turn initial uncertainty into later improvement."],
["நீசமான கிரகத்துக்கு நீசபங்க நிவர்த்தி தெளிவாக அமையாததால் அந்தக் கிரகம் குறிக்கும் அம்சங்களில் முயற்சிக்கு அதிகப் பங்கு உண்டு","As clear cancellation of debilitation is absent, matters signified by this planet depend more heavily on personal effort."],
["சந்திர–மங்கள தொடர்பு {n} விஷயங்களில் துணிவான முயற்சியையும் பொருளாதார ஈட்டலையும் ஊக்குவிக்கிறது","The Moon–Mars connection encourages decisive action and financial initiative in {n}."],
["குரு–மங்கள தொடர்பு {n} சார்ந்த முடிவுகளில் அறிவும் செயல்திறனும் இணைந்து செயல்படுவதைக் காட்டுகிறது","The Jupiter–Mars connection combines judgement and practical initiative in decisions related to {n}."],
["ருசக மகாபுருஷ யோகம் {n} விஷயத்தில் தைரியத்தையும் தலைமைத் திறனையும் தருகிறது","Ruchaka Mahapurusha Yoga supports courage and leadership in {n}."],
["பத்ர மகாபுருஷ யோகம் {n} சார்ந்த விஷயங்களில் வணிக அறிவையும் தெளிவான உரையாடல் திறனையும் உயர்த்துகிறது","Bhadra Mahapurusha Yoga enhances business acumen and clear communication in {n}."],
["ஹம்ச மகாபுருஷ யோகம் {n} விஷயங்களில் நற்பெயரையும் நெறிசார்ந்த ஆதரவையும் வழங்குகிறது","Hamsa Mahapurusha Yoga brings goodwill and ethical support to {n}."],
["மாளவ்ய மகாபுருஷ யோகம் {n} விஷயத்தில் வசதி, கலைநயம், இனிய உறவுகள் ஆகியவற்றை அதிகரிக்கிறது","Malavya Mahapurusha Yoga increases comfort, refinement and harmonious relationships in {n}."],
["சச மகாபுருஷ யோகம் {n} விஷயங்களில் பொறுமையான உழைப்பால் உறுதியான உயர்வைத் தரும்","Shasha Mahapurusha Yoga can bring steady progress in {n} through patient hard work."],
["அமல யோகம் {n} சார்ந்த வாழ்க்கையில் களங்கமற்ற நற்பெயரைத் தருகிறது","Amala Yoga supports an unblemished reputation in areas related to {n}."],
["லட்சுமி யோகம் {n} விஷயங்களில் செல்வமும் மதிப்பும் இணைந்து வளர உதவுகிறது","Lakshmi Yoga supports the growth of both prosperity and recognition in {n}."],
["செல்வ ஸ்தான அதிபதிகளுக்கிடையிலான தன யோகத் தொடர்பு {n} விஷயங்களில் பொருள் வரவுக்கான பாதையைத் திறந்து வைக்கிறது","A Dhana Yoga connection between wealth-house lords can open avenues for financial gains related to {n}."],
["செல்வ ஸ்தானங்கள் இரண்டையும் ஒரே கிரகம் ஆள்வதால் {n} சார்ந்த பொருள் வளர்ச்சி அந்தக் கிரகத்தின் தசா-புக்தி காலங்களில் தெளிவாக வெளிப்படும்","When one planet rules both wealth houses, financial growth related to {n} may become clearer during its Dasha and Bhukti periods."],
["சந்திரனுக்கு இருபுறமும் துணைக் கிரகங்கள் இல்லாத கேமத்ரும அமைப்பு மன உறுதியைச் சோதிக்கும்; நம்பகமான ஆதரவு வட்டம் {n} விஷயங்களில் பாதுகாப்பைத் தரும்","Kemadruma Yoga, when the Moon has no planets on either side, can test emotional resilience; a reliable support network provides protection in {n}."],
["சந்திரனுக்கு 2-ஆம் இடத்தில் கிரகம் இருப்பதால் (சுனபா) {n} சார்ந்த விஷயங்களில் சுய முயற்சியால் ஈட்டும் பலம் கூடும்","Sunapha Yoga, formed by a planet in the 2nd house from the Moon, supports gains through self-effort in {n}."],
["சந்திரனுக்கு 12-ஆம் இடத்தில் கிரகம் இருப்பதால் (அனபா) {n} விஷயங்களில் நற்குணமும் மன நிறைவும் உங்களுக்குப் பெயர் சேர்க்கும்","Anapha Yoga, formed by a planet in the 12th house from the Moon, supports good character and inner fulfilment in {n}."],
["சந்திரனுக்கு இருபுறமும் கிரகங்கள் இருப்பதால் (துருதுரா) {n} விஷயங்களில் இருபுறத்திலிருந்தும் உதவி வரும்","Durudhara Yoga, formed by planets on both sides of the Moon, can bring support from multiple directions in {n}."]
];
const NOUNS={
career:"career",jobchange:"job changes",skills:"skill development",turning:"life changes",business:"business",finance:"income",marriage:"married life",children:"childbirth and children",education:"education",property:"property",debt:"debt and financial pressure",health:"health",family:"family life",parents:"parents' well-being and relationships",siblings:"sibling relationships",travel:"travel",status:"social standing and reputation",fortune:"fortune",spiritual:"spiritual growth",foreign:"life abroad",govjob:"government service",love:"romantic relationships",spouse:"the life partner's nature",highered:"higher education",exams:"competitive exam success",invest:"investments and speculative gains",inherit:"ancestral property and inheritance",vehicle:"vehicles",legal:"legal and court matters",mind:"peace of mind",expense:"expense management",friends:"friendship networks",politics:"public life",arts:"arts and creativity",teaching:"teaching and writing",tech:"technology",medprof:"medical and healthcare professions",agri:"agriculture",later:"later life",personality:"personality",doshas:"dosha combinations",father:"the father relationship",mother:"the mother relationship"
};
const TITLES={
career:"Career & Employment",jobchange:"Job Change & Relocation",skills:"Skills & Talents",turning:"Life Turning Points",business:"Business & Self-Employment",finance:"Money, Income & Savings",marriage:"Marriage",children:"Children & Childbirth",education:"Education",property:"Property & Real Estate",debt:"Debt & Financial Pressure",health:"Health",family:"Family",parents:"Parents",siblings:"Siblings",travel:"Travel",status:"Social Standing",fortune:"Luck & Fortune",spiritual:"Spirituality",foreign:"Foreign Residence",govjob:"Government Job & Authority",love:"Love & Relationships",spouse:"Spouse Characteristics",highered:"Higher Education & Research",exams:"Competitive Examinations",invest:"Investments & Speculation",inherit:"Ancestral Property & Inheritance",vehicle:"Vehicles",legal:"Legal Matters & Litigation",mind:"Mental Well-being",expense:"Expenses & Savings",friends:"Friends & Social Network",politics:"Politics & Public Life",arts:"Arts & Creativity",teaching:"Teaching, Writing & Speaking",tech:"Technology & IT",medprof:"Medicine & Healthcare",agri:"Agriculture & Land",later:"Later Life & Retirement",personality:"Personality & Character",doshas:"Dosha Analysis",father:"Father",mother:"Mother"
};
const SECTION_TITLES={summary:"Horoscope Summary",primary:"Primary House Analysis",secondary:"Supporting Houses",karaka:"Natural Significators",varga:"Divisional Chart Confirmation",yogas:"Relevant Yogas",md:"Dasha Periods",current:"Current Period",windows:"Bhukti Timing",doubleTransit:"Double Transit",convergence:"Dasha–Transit Convergence",transits:"Transit Analysis",guidance:"Guidance",reliability:"Prediction Reliability",evidence:"Calculation Evidence"};
const TERMS={
"ஆழ்ந்த ஜாதகப் பலன்கள்":"In-depth Horoscope Predictions","ஜாதகச் சுருக்கம்":"Horoscope Summary","வழிகாட்டுதல்":"Guidance","கணிப்பின் நம்பகத்தன்மை":"Prediction Reliability","கணக்கீட்டுக் காரணிகள்":"Calculation Factors",
"ஜாதக ஆதரவு நிலை":"Horoscope Support Level","வலிமை நிலை":"Strength Level","உங்கள் ஜாதகத்தில்":"In your horoscope","இந்த ஜாதகத்தில்":"In this horoscope","ஜாதகத்தில்":"In the horoscope","உங்கள் ஜாதகம்":"Your horoscope","ஜாதக ஆற்றல்":"horoscope strength",
"லக்னம்":"Ascendant","லக்னக்காரர்":"Ascendant native","லக்னத்திலிருந்து":"from the Ascendant","லக்ன":"Ascendant","ராசி":"sign","ராசியில்":"in the sign","ராசியின்":"of the sign","நட்சத்திரம்":"Nakshatra","நட்சத்திர":"Nakshatra",
"முதன்மை ஸ்தானம்":"primary house","முதன்மை வீட்டின்":"of the primary house","முதன்மை வீடு":"primary house","துணை ஸ்தானம்":"supporting house","துணை வீடு":"supporting house","ஸ்தானம்":"house","ஸ்தானத்தில்":"in the house","வீட்டின்":"of the house","வீட்டில்":"in the house","வீடு":"house","அதிபதி":"lord","அதிபதியின்":"of the lord","அதிபதியாக":"as lord","அமர்ந்துள்ளார்":"is placed","அமர்ந்தவர்":"occupant","நிற்கிறார்":"is placed","நிற்கும்":"occupying",
"கிரக நிலை":"planetary position","கிரகங்கள்":"planets","கிரகம்":"planet","காரகர்":"significator","காரகம்":"signification","இயல்பான காரகர்":"natural significator","பார்வை":"aspect","பார்க்கிறார்":"aspects","இணைவு":"conjunction","இணைந்தவர்":"conjoined","இணைந்துள்ள":"conjoined","சேர்க்கை":"combination",
"உச்சம்":"exaltation","உச்ச நிலையில்":"in exaltation","நீசம்":"debilitation","நீச நிலையில்":"in debilitation","ஆட்சி":"own-sign dignity","நட்பு":"friendship","பகை":"enmity","நடுநிலை":"neutrality","மூலத்திரிகோணம்":"Moolatrikona","வக்ரம்":"retrograde","வக்கிரம்":"retrograde","அஸ்தமனம்":"combustion","அஸ்தங்கம்":"combustion","வர்கோத்தமம்":"Vargottama",
"தசா":"Dasha","தசை":"Dasha","மகாதசை":"Mahadasha","மகாதசை":"Mahadasha","புக்தி":"Bhukti","அந்தர்தசை":"Antardasha","அந்தரம்":"Antara","தசா-புக்தி":"Dasha–Bhukti","கோச்சாரம்":"transit","இரட்டைக் கோச்சாரம்":"double transit","விம்சோத்தரி":"Vimshottari","காலக் கணிப்பு":"timing analysis","காலம்":"period","காலங்களில்":"during periods",
"அஷ்டகவர்க்கம்":"Ashtakavarga","வர்க்கம்":"divisional chart","வர்க்கச் சக்கரம்":"divisional chart","நவாம்சம்":"Navamsa","தசாம்சம்":"Dasamsa","ராசி ஜாதகம்":"Rasi chart","யோகம்":"Yoga","ராஜ யோகம்":"Raja Yoga","விபரீத ராஜ யோகம்":"Viparita Raja Yoga","தன யோகம்":"Dhana Yoga","கஜகேசரி":"Gajakesari","புதாதித்ய":"Budha Aditya",
"மிக வலிமையாக":"very strong","மிகவும் வலிமை":"very strong","வலிமையாக":"strongly","வலிமை":"strength","வலிமையான":"strong","நடுத்தரமான":"moderate","நடுத்தரம்":"moderate","சவாலான":"challenging","சவால்":"challenge","சாதகமான":"favourable","சாதகமாக":"favourably","நல்ல":"good","ஆதரவு":"support","ஆதரவாக":"supportively","அழுத்தம்":"pressure","தடைகள்":"obstacles","தடை":"obstacle","தாமதம்":"delay","முயற்சி":"effort","உழைப்பு":"hard work","வெற்றி":"success","முன்னேற்றம்":"progress","வளர்ச்சி":"growth","பலன்":"result","பலன்கள்":"results","நிலை":"status","நிலைத்த":"stable","நிலையான":"stable","மாற்றம்":"change","வாய்ப்பு":"opportunity","வாய்ப்புகள்":"opportunities","பிரச்சினை":"difficulty","சிக்கல்":"difficulty",
"குடும்பம்":"family","திருமணம்":"marriage","வாழ்க்கைத் துணை":"life partner","குழந்தைகள்":"children","கல்வி":"education","தொழில்":"career","வேலை":"job","பணம்":"money","வருமானம்":"income","சேமிப்பு":"savings","சொத்து":"property","உடல்நலம்":"health","உறவு":"relationship","பயணம்":"travel","வெளிநாடு":"foreign country","ஆன்மிகம்":"spirituality","சமூகம்":"society","நட்பு":"friendship","அரசு":"government","மருத்துவம்":"medicine","சட்டம்":"law","வழக்கு":"litigation","முதுமை":"old age","ஓய்வு":"retirement",
"பெரியோர்":"elders","ஆசி":"blessings","ஆசிரியர்":"teacher","வாடிக்கையாளர்":"client","கூட்டாளி":"partner","ஒப்பந்தம்":"agreement","திட்டமிடல்":"planning","பொறுப்பு":"responsibility","பொறுமை":"patience","துணிவு":"courage","பேச்சு":"communication","எழுத்து":"writing","திறன்":"skill","அறிவு":"knowledge","ஆலோசனை":"guidance","நிபுணர்":"expert","மருத்துவர்":"doctor","ஆவணம்":"document","முதலீடு":"investment","கடன்":"debt","செலவு":"expense","சேவை":"service","ஆராய்ச்சி":"research","படைப்பாற்றல்":"creativity","அதிர்ஷ்டம்":"fortune","பாக்கியம்":"good fortune","மன அமைதி":"peace of mind","மனநிலை":"state of mind","உறக்கம்":"sleep","நிதானம்":"measured approach","தெளிவு":"clarity","தொலைவு":"distance","தனிமை":"solitude","வெளிப்படையாக":"openly","மறைமுகமாக":"indirectly","எதிர்பாராத":"unexpected","வழக்கத்துக்கு மாறான":"unconventional","அவசியம்":"essential","தேவை":"need","உதவும்":"helps","வழியாக":"through","போன்ற":"such as"
};
const RASI={"மேஷம்":"Aries","ரிஷபம்":"Taurus","மிதுனம்":"Gemini","கடகம்":"Cancer","சிம்மம்":"Leo","கன்னி":"Virgo","துலாம்":"Libra","விருச்சிகம்":"Scorpio","தனுசு":"Sagittarius","மகரம்":"Capricorn","கும்பம்":"Aquarius","மீனம்":"Pisces"};
const NAK={"அஸ்வினி":"Ashwini","பரணி":"Bharani","கார்த்திகை":"Krittika","ரோகிணி":"Rohini","மிருகசீரிடம்":"Mrigashira","மிருகசீரிஷம்":"Mrigashira","திருவாதிரை":"Ardra","புனர்பூசம்":"Punarvasu","பூசம்":"Pushya","ஆயில்யம்":"Ashlesha","மகம்":"Magha","பூரம்":"Purva Phalguni","உத்திரம்":"Uttara Phalguni","ஹஸ்தம்":"Hasta","சித்திரை":"Chitra","சுவாதி":"Swati","விசாகம்":"Vishakha","அனுஷம்":"Anuradha","கேட்டை":"Jyeshtha","மூலம்":"Mula","பூராடம்":"Purva Ashadha","உத்திராடம்":"Uttara Ashadha","திருவோணம்":"Shravana","அவிட்டம்":"Dhanishta","சதயம்":"Shatabhisha","பூரட்டாதி":"Purva Bhadrapada","உத்திரட்டாதி":"Uttara Bhadrapada","ரேவதி":"Revati"};
const PLANETS={"சூரியன்":"Sun","சூரியனின்":"Sun's","சூரியனை":"Sun","சூரியனுக்கு":"to the Sun","சூரியனால்":"by the Sun","சந்திரன்":"Moon","சந்திரனின்":"Moon's","சந்திரனை":"Moon","சந்திரனுக்கு":"to the Moon","சந்திரனால்":"by the Moon","செவ்வாய்":"Mars","செவ்வாயின்":"Mars's","செவ்வாயுடன்":"with Mars","செவ்வாய்க்கு":"to Mars","செவ்வாயால்":"by Mars","புதன்":"Mercury","புதனின்":"Mercury's","புதனுடன்":"with Mercury","புதனுக்கு":"to Mercury","குரு":"Jupiter","குருவின்":"Jupiter's","குருவுடன்":"with Jupiter","குருவுக்கு":"to Jupiter","சுக்கிரன்":"Venus","சுக்கிரனின்":"Venus's","சுக்கிரனை":"Venus","சுக்கிரனுடன்":"with Venus","சுக்கிரனுக்கு":"to Venus","சுக்கிரனால்":"by Venus","சனி":"Saturn","சனியின்":"Saturn's","சனியுடன்":"with Saturn","சனிக்கு":"to Saturn","ராகு":"Rahu","ராகுவின்":"Rahu's","ராகுவுடன்":"with Rahu","ராகுவுக்கு":"to Rahu","கேது":"Ketu","கேதுவின்":"Ketu's","கேதுவுடன்":"with Ketu","கேதுவுக்கு":"to Ketu"};
function escapeRegExp(s){return s.replace(/[.*+?^\$\{}()|[\]\\]/g,'\\$&')}
const PAIRS_SORTED=PAIRS.slice().sort((a,b)=>b[0].length-a[0].length);
const TERM_KEYS=Object.keys(TERMS).sort((a,b)=>b.length-a.length);
const PLANET_KEYS=Object.keys(PLANETS).sort((a,b)=>b.length-a.length);
function applyPairs(text,areaId){
 let out=text;
 for(const pair of PAIRS_SORTED){
  const source=pair[0],translated=pair[1];
  if(!/\{(?:n|P|Pd|Pg)\}/.test(source)){if(out.indexOf(source)>=0)out=out.split(source).join(translated);continue}
  const re=new RegExp(source.split(/(\{(?:n|P|Pd|Pg)\})/).map(part=>/^\{(?:n|P|Pd|Pg)\}$/.test(part)?'(.+?)':escapeRegExp(part)).join(''),'gu');
  out=out.replace(re,(...args)=>{
   let i=1;
   return translated.replace(/\{(n|P|Pd|Pg)\}/g,(_m,key)=>{
    const value=args[i++]||'';
    return key==='n'&&NOUNS[areaId]?NOUNS[areaId]:value;
   });
  });
 }
 return out;
}
function translate(value,areaId){
 let out=applyPairs(String(value==null?'':value),areaId);
 for(const key of PLANET_KEYS)if(out.includes(key))out=out.split(key).join(PLANETS[key]);
 for(const key of Object.keys(RASI).sort((a,b)=>b.length-a.length))if(out.includes(key))out=out.split(key).join(RASI[key]);
 for(const key of Object.keys(NAK).sort((a,b)=>b.length-a.length))if(out.includes(key))out=out.split(key).join(NAK[key]);
 for(const key of TERM_KEYS)if(out.includes(key))out=out.split(key).join(TERMS[key]);
 if(typeof window!=='undefined'&&typeof window.__smvEnglishTextNode==='function')out=window.__smvEnglishTextNode(out);
 out=out.replace(/(\d+)-ம் வீடு/g,(_m,n)=>n+'th house').replace(/(\d+)-ஆம் வீடு/g,(_m,n)=>n+'th house').replace(/(\d+)-ஆம் இடம்/g,(_m,n)=>n+'th house').replace(/(\d+)-ஆம் பாவம்/g,(_m,n)=>n+'th Bhava');
 return out;
}
NS.translate=translate;NS.titles=TITLES;NS.nouns=NOUNS;NS.sections=SECTION_TITLES;NS.rasi=RASI;NS.nakshatra=NAK;
})(typeof window!=='undefined'?window:globalThis);
