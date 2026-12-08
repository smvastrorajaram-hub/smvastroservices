# SMV ASTRO Prediction Engine V2 — Unified Life-Domain and Prediction Architecture

**Status:** Master architecture specification; design/documentation only  
**Date:** 2026-12-08  
**Target branch:** feature/prediction-engine-v2  
**Current PR:** #765 — draft, open, not merged  
**Scope:** This document supersedes any interpretation that V2 is a Career-only project. Career is one example domain, not the product boundary. No production code, V1 files, Horoscope UI, Firebase flow, customer/admin output or main branch is changed by this document.

## 1. Product vision

SMV ASTRO Prediction Engine V2 is intended to be a unified life-domain prediction system. It must cover the 19 broad areas already present in the V2 domain catalogue and expand them into a much richer set of specific life topics and event types.

The objective is not to generate more paragraphs by repeating generic phrases. The objective is to identify distinct, chart-supported life themes; distinguish long-term promise from period activation and transit triggers; resolve conflicting factors internally; and provide carefully bounded time windows where the independently calculated data supports them. The user-facing report must present the prediction itself, not an explanation of the astrological evidence behind it.

Career is only a worked example for designing a deep domain module. The same shared Prediction Core must serve all life areas. No domain gets a separate incompatible chart engine or its own unrelated score system.

V1 may be used only as an offline benchmark during validation. V2 must produce its own chart facts, rule evidence, domain assessments, timing and narratives without using V1's interpreted results.

### Product principles

1. **Unified core, many domains:** one chart-calculation, rule, evidence, timing, conflict and narrative infrastructure.
2. **Broad coverage, deep subtopics:** the existing 19 broad domains remain a compatibility layer; new topics and event types are added through a hierarchical ontology.
3. **Internal evidence before wording:** no prediction sentence without traceable chart/rule evidence internally. Evidence explanations are not displayed in the user-facing report.
4. **Specific but restrained:** describe a particular life theme or event class only when its conditions are met; do not force a prediction when evidence is insufficient.
5. **No false precision:** date ranges and confidence must reflect calculation precision, birth-time quality and the actual timing method.
6. **No repetition:** semantically duplicate predictions are merged or cross-referenced, not rewritten with synonyms.
7. **Contradictions stay visible:** supportive and challenging factors are both reported.
8. **Accuracy is measured, not advertised:** no “many times more accurate” or percentage claim without an independent, labelled, blind evaluation.
9. **V2 independence:** V1 is a comparator only, never a source of V2 output.
10. **Production isolation:** remain shadow-only until a separate release review and explicit approval.

## 2. Existing 19 broad domains — preserved as the base catalogue

The current 19 V2 domains are retained as broad parent categories:

| Existing ID | Broad area | Expansion direction |
|---|---|---|
| career | தொழில் மற்றும் பணிப்பாதை | Job types, promotion, authority, work conditions, vocation and career transitions |
| jobchange | வேலை மாற்றம் மற்றும் பதவி மாற்றம் | New job, transfer, role change, unemployment/re-entry, retirement transition |
| skills | திறன்கள், தொடர்பு மற்றும் முயற்சி | Communication, technical skills, initiative, writing, learning and applied ability |
| turningpoints | வாழ்க்கை திருப்பங்கள் | Major transitions, relocation, new phases and major decisions |
| business | வணிகம் மற்றும் சுயதொழில் | Start-up, partnership, clients, expansion, investment of effort, closure/restructuring |
| finance | பணம், வருமானம் மற்றும் சேமிப்பு | Earnings, savings, cash flow, debt pressure, asset building and financial stability |
| marriage | திருமணம் மற்றும் துணைவர் உறவு | Marriage prospects, relationship quality, adjustment, partnership and shared responsibilities |
| children | குழந்தைகள் மற்றும் பெற்றோர் பொறுப்பு | Progeny-related traditional indications, parenthood, child development and responsibilities |
| education | கல்வி மற்றும் அறிவுத் திறன் | School, higher studies, subject direction, exams, research and qualifications |
| property | வீடு, நிலம் மற்றும் சொத்து | Purchase, sale, construction, renovation, land, home and vehicles |
| debtcompetition | கடன், போட்டி மற்றும் எதிர்ப்புகள் | Borrowing, repayment pressure, competition, litigation, disputes and obstacles |
| health | உடல்நலம் மற்றும் நலவாழ்வு | Traditional wellbeing indications and periods requiring care; never a medical diagnosis |
| family | குடும்பம் மற்றும் இல்லச் சூழல் | Family relationships, household responsibilities and home environment |
| parents | பெற்றோர் மற்றும் வழிகாட்டுதல் | Parent-related responsibilities, support, changes and guidance |
| siblings | சகோதரர்கள் மற்றும் உடன்பிறப்புகள் | Sibling relationships, cooperation, responsibilities and disputes |
| foreigntravel | வெளிநாடு, பயணம் மற்றும் இடமாற்றம் | Short/long travel, overseas work/study, relocation and settlement |
| status | புகழ், அங்கீகாரம் மற்றும் சமூக நிலை | Public recognition, reputation, authority and social standing |
| fortune | பாக்கியம் மற்றும் வாழ்க்கை வாய்ப்புகள் | Opportunity, support, higher purpose and fortunate openings |
| spirituality | ஆன்மிகம் மற்றும் உள்நோக்கு | Spiritual study, practice, introspection, retreat and inner development |

The current IDs are not the limit of the engine. They are top-level compatibility labels. The engine must support a deeper taxonomy beneath them.

## 3. Expanded life-domain taxonomy

The following areas are proposed as the first expansion map. They are not all independent scoring buckets. Some are parent domains, some are subdomains, and some are event types that can be linked to more than one parent.

### A. Self, personality and life direction

- temperament, motivation and personal approach
- self-confidence, initiative and self-development
- life direction and major life phases
- resilience, pressure management and recovery themes
- personal independence and responsibility
- major change periods and turning points

### B. Education, knowledge and intellectual work

- basic and school education
- higher education and postgraduate study
- subject/discipline suitability
- examination attempts and competitive examinations
- professional qualifications and certifications
- research, teaching and academic work
- languages, communication and writing
- technical, analytical and creative learning

### C. Employment, profession and vocation

- salaried employment and service
- government/public-sector and private-sector work indications
- professional/technical/advisory/creative vocation themes
- first employment and re-entry into work
- job change, transfer, department change and relocation
- promotion, leadership, authority and responsibility
- recognition, appraisal and professional reputation
- work pressure, workplace disputes and unstable phases
- career breaks, unemployment/recovery and retirement transitions
- remote, international or travel-linked work
- work partnerships, clients and professional networks

### D. Business, trade and enterprise

- independent profession and self-employment
- business formation and launch periods
- partnership and co-founder dynamics
- trading, services, manufacturing, technology and consulting themes
- customer/client acquisition and networks
- expansion, additional branches and new markets
- cash-flow pressure, restructuring and business continuity
- business transfer, succession and closure indications

### E. Income, wealth and financial responsibilities

- salary and professional income
- independent/business income
- multiple income channels
- savings and accumulation
- cash-flow fluctuation and financial pressure
- debt creation and repayment periods
- family resources and shared finances
- inheritance-related traditional indications
- purchase/sale of valuable assets
- financial stability and responsibility cycles

Astrological interpretations in this area must not be presented as individualized investment, tax, loan or legal advice. V2 should not instruct a user to buy/sell a security, borrow money or make a financial commitment.

### F. Marriage, partnership and close relationships

- marriage promise and readiness themes
- marriage timing windows where supported
- spouse/partner-related traditional indications, stated cautiously
- adjustment, communication and shared responsibilities
- relationship harmony and pressure periods
- business partnership, kept distinct from marital partnership
- separation/conflict indications, never stated as certain outcomes

### G. Children and parenting

- traditional progeny-related indications
- parenting responsibilities and family expansion
- children’s education and development themes
- responsibilities or pressure connected with children
- supportive periods and periods requiring patience

No fertility diagnosis, pregnancy guarantee or medical conclusion may be generated.

### H. Family, parents, siblings and social relationships

- family stability and household responsibilities
- relationship with parents and elders
- parent-care responsibilities
- sibling cooperation, distance or conflict themes
- relatives and extended-family responsibilities
- friendships, networks, mentors and benefactors
- community relationships and social support

### I. Home, property, land and vehicles

- house/land purchase and sale
- construction, renovation and home improvement
- residence change and relocation
- rental/lease and household arrangements
- vehicle acquisition/change and transport assets
- agricultural land, buildings and immovable assets
- property-related responsibilities or disputes

### J. Travel, foreign links and settlement

- short-distance travel
- long-distance journeys
- overseas work and business connections
- foreign education and training
- travel for family or professional reasons
- relocation between cities/regions
- overseas residence and settlement themes
- return, repeated movement and travel-related responsibilities

Visa, immigration and legal outcomes must never be guaranteed from a chart interpretation.

### K. Health and wellbeing

- traditional vitality and wellbeing indicators
- periods when rest and health-care attention may be prudent
- stress, routine and recovery themes
- supportive lifestyle and care reminders

V2 must not diagnose illness, predict a medical emergency or death, replace a clinician, or recommend changing medication/treatment. Health-related text must carry a clear medical limitation and encourage qualified care when symptoms or concerns exist.

### L. Competition, debt, conflict and legal matters

- competition and selection processes
- examinations, contests and professional rivalry
- debt and repayment pressure
- disputes with colleagues, partners or relatives
- litigation and legal-process stress themes
- opposition, obstacles and resolution periods
- negotiation, settlement and conflict-management themes

The engine must not predict guaranteed victory, defeat, arrest, conviction or legal outcome.

### M. Social standing, authority and public contribution

- recognition and awards
- professional reputation
- public-facing roles and influence
- leadership and administrative responsibility
- community service and public contribution
- networks, patrons and institutional support
- reputation repair and pressure periods

### N. Creativity, communication, media and publication

- writing and authorship
- teaching, speaking and public communication
- performing and visual arts
- publishing and content creation
- media, broadcasting and digital platforms
- design, craft and creative enterprise
- recognition for creative work

### O. Technical, scientific and specialist pursuits

- engineering and applied technology
- computing, digital systems and data-oriented work
- scientific/research work
- invention, innovation and problem-solving
- specialist consulting and technical service
- skill development and professional mastery

### P. Agriculture, natural resources and production

- agriculture and cultivation
- livestock and allied activity
- land-based enterprise
- manufacturing and production
- logistics, transport and supply chain
- natural resources and environmental work

These are vocation themes, not deterministic job labels.

### Q. Spiritual, philosophical and inward development

- spiritual study and disciplined practice
- meditation, retreat and introspection
- philosophical learning and self-inquiry
- service, charity and voluntary contribution
- pilgrimage or retreat-related travel where relevant
- detachment, simplification and inner reorientation

The engine must not infer a user's religion, caste or belief identity. Describe only the chart factors and optional life themes relevant to this domain.

## 4. Hierarchical domain and event ontology

The domain catalogue must use three levels:

1. **Parent domain:** broad life area such as finance, family, career or health.
2. **Subdomain:** a more precise topic such as income, savings, promotion, property purchase or higher education.
3. **Event type:** a defined class of potential change such as starting employment, changing role, beginning a course, relocating, acquiring property or entering a repayment phase.

A new topic should not automatically become a new scored domain. It must be placed in the hierarchy and linked to the chart factors and events that genuinely support it. This prevents the same chart indication from being counted as ten independent predictions.

Every event definition must include:
- stable event ID and taxonomy version
- parent domain and subdomain
- event description in Tamil and English
- required astrological facts
- supporting and counter-indicator rule groups
- relevant divisional charts and timing methods
- minimum data-quality conditions
- prohibited claims and wording limitations
- known overlapping event IDs for de-duplication

Example:
- Parent: Career
- Subdomain: Employment transition
- Event type: Job change / transfer / promotion / career break / re-entry

These are distinct events and must not be collapsed into one vague statement such as “career changes are possible.”

## 5. Unified Prediction Core

All domains use the same shared engine:

### Layer 1 — Input, birth data and provenance

Required data:
- birth date and time with explicit timezone/UTC offset
- latitude and longitude
- birth-time quality: exact, rounded, estimated or unknown
- prediction reference date/time and timezone
- selected ayanamsa and version
- house-system and calculation convention
- ephemeris provider/data version
- declared Jyotisha method profile

Reject invalid or missing mandatory birth data. Never substitute the current date/time. Keep personal names, phone, email, residence and account details outside the chart/prediction payload. Store enough precision and source metadata to reproduce every calculation.

### Layer 2 — V2-owned chart calculation

V2 independently calculates or validates:
- D1 planetary longitudes, sign, degree, speed, retrograde and Ascendant
- house cusps/house placements using the declared house model
- house lords, occupants, conjunctions, aspects and dispositors
- D9, D10 and the vargas required by each domain
- dignity, avastha and Shadbala components with declared units/conventions
- functional lordship by Lagna under the selected Parashari rule profile
- Jaimini Chara Karakas with the selected seven/eight-karaka convention
- Bhinna Ashtakavarga and Sarva Ashtakavarga, with table/convention version
- yoga formation, cancellation and strength conditions
- Maandi/Gulika or other special points only when their calculation convention is declared and tested
- Vimshottari MD/AD/PD and any separately supported alternate Dasha systems
- transit positions, ingresses, retrograde stations and relevant reference points
- optional specialist modules such as Jaimini, Tajaka, Sahams, Soola Dasha, Kala Chakra Dasha, Sodhya Pinda and Ayurdaya only after their own independent calculation and test contracts exist

Parashari, Jaimini, Tajaka and other systems must be recorded as distinct evidence streams. The engine must not silently mix rules from different traditions. Cross-system agreement may be reported as corroboration; disagreement must remain visible.

### Layer 3 — Domain-specific chart map

Each parent/subdomain declares which chart factors are relevant. Example mappings (to be reviewed and versioned):

| Topic | Main chart evidence | Corroborating evidence |
|---|---|---|
| General life direction | D1 Lagna, Lagna lord, Moon, key houses | D9 and applicable Dasha |
| Career/profession | D1 houses 10/6/2/11, 10th lord | D10, D9 support, relevant karakas |
| Business | D1 houses 7/10/2/11 and their lords | D10 and relevant Dasha |
| Wealth/income | D1 houses 2/11 and related lords | D2 and appropriate Ashtakavarga |
| Marriage/partnership | D1 7th house/lord and relationship factors | D9 and marriage-relevant timing |
| Children/parenting | D1 5th house/lord and Jupiter | D7 and relevant periods |
| Education | D1 houses 4/5/9 and Mercury/Jupiter | D24 and relevant periods |
| Property/home | D1 4th house/lord and property factors | D4 and relevant periods |
| Siblings/initiative | D1 3rd house/lord and Mars | D3 and relevant periods |
| Parents | D1 relevant parent houses/karakas | D12 and relevant periods |
| Health/wellbeing | D1 vitality and relevant houses/karakas | D6/D30 only under a reviewed method and strict health wording |
| Spiritual practice | D1 5/9/12, Jupiter/Ketu as method requires | D20 and relevant periods |
| Travel/relocation | D1 3/4/7/9/12 and lords | D4/D9 as appropriate and transit/Dasha |
| Disputes/competition | D1 6/8/11 and relevant lords | D6 or other validated method, relevant timing |

This table is a starting mapping, not a claim that every topic can be determined by one chart alone. Each mapping must have rule-specific tests and limitations. Missing divisional chart data must be reported as missing, never invented.

### Layer 4 — Versioned Jyotisha rule registry

Every rule must include:
- rule ID and semantic version
- parent domain, subdomain and event IDs
- tradition/method profile
- prerequisite facts and precision requirements
- explicit formation condition
- supportive/challenging/mixed/neutral/unknown result
- provisional contribution and cap
- correlation/de-duplication group
- evidence references and Tamil/English explanation
- cancellation, exception and counter-indicator rules
- positive, negative, boundary, missing-data and contradiction tests

Rules must be reviewed as complete combinations, not isolated slogans. For example, the presence of one planet in one house must not by itself produce a specific career or marriage event.

### Layer 5 — Internal evidence graph and causality (not displayed)

Build an evidence graph rather than a flat list of repeated factors. This is an internal engine component only. It is used for calculation, rule evaluation, de-duplication, conflict handling, confidence and validation. It must not be rendered as an evidence explanation in the user-facing prediction report.

Nodes represent chart facts, rules, subdomains and event hypotheses. Edges explain internally how a rule connects its inputs to a possible event.

Each evidence record should carry:
- evidence ID
- event and domain IDs
- rule ID/version and method profile
- chart/varga and exact source fact
- involved planets, houses, lords and aspects
- exact values and calculation provenance
- polarity and provisional contribution
- correlation group
- timing relevance
- birth-time/data quality
- supporting and counter-evidence
- Tamil and English rationale

One underlying planetary configuration may support multiple life themes, but it must not be counted as multiple independent confirmations. Use a single causal evidence record and let distinct event rules reference it where justified.

### Layer 6 — Separate promise, capacity, activation and trigger (internal assessment)

For each event class, evaluate separate stages:

1. **Natal promise:** whether the relevant life theme is supported in the birth chart.
2. **Capacity/condition:** relevant strengths, dignity, varga support and constraints.
3. **Activation:** whether MD/AD/PD or a supported alternate Dasha activates the rule.
4. **Trigger:** whether a dated transit or other validated timing factor contributes.
5. **Outcome window:** whether these layers align sufficiently to justify a time-bounded interpretation.

Do not use a current Dasha alone to claim an event. Do not use a transit alone to claim a life outcome. The engine must distinguish:
- long-term promise
- present activation
- likely period of change
- supportive versus challenging expression
- insufficient or conflicting evidence

### Layer 7 — Scoring, confidence and uncertainty (internal assessment)

Keep these dimensions separate:
- chart-data reliability
- birth-time sensitivity
- rule/evidence coverage
- cross-chart corroboration
- Dasha activation
- transit confirmation
- contradiction level
- empirical probability, only when independently calibrated

Aggregate support and pressure separately. Cap correlated evidence. Do not let a large count of duplicated rules inflate the score. An 80/100 evidence score is not an 80% probability of an event. Until calibration exists, labels such as Strong/Moderate/Insufficient describe evidence coverage only.

### Layer 8 — Event ranking and prioritisation

The report should prioritise:
- the most clearly supported distinct event themes
- meaningful upcoming periods
- important counter-indicators
- events that overlap across life domains
- topics where data is insufficient and no conclusion should be stated

The engine must not generate a fixed number of predictions just to fill a report. Fewer well-supported, distinct predictions are preferable to many repetitive or invented ones.

## 6. Prediction language: meaningful, detailed and non-repetitive output

The narrative engine must not simply select a paragraph from a planet/house text bank and repeat it under multiple headings.

### 6.0 User-facing output contract — prediction narrative only

The customer-facing report must contain **prediction content only**. It must not show:
- planet/house/aspect combinations as justification paragraphs
- rule IDs, evidence IDs, score formulas, technical calculation traces or provenance
- “why this prediction was generated” explanations
- internal support/pressure ledgers or evidence summaries
- any statement or label saying evidence is present, absent, insufficient, weak, unavailable, incomplete or not found
- any meta-commentary that says the engine could not find enough evidence, that a topic was not supported, or that an explanation is being withheld

Do not print phrases such as “ஆதாரம் இல்லை”, “ஆதாரம் கிடைக்கவில்லை”, “போதுமான ஆதாரம் இல்லை”, “தகவல் போதவில்லை” or equivalent wording in the prediction report. Do not add an evidence-status section, footnote, disclaimer or placeholder.

The report must show only the actual life prediction in clear, natural Tamil or English, its justified timeframe, the possible outcomes and useful practical guidance. Uncertainty may be expressed naturally as part of the prediction itself, but it must never be framed as an evidence-status explanation.

Evidence, rules, provenance, confidence checks and contradiction handling remain mandatory inside the engine. They are strictly internal implementation details and must never be rendered or described in the current customer-facing report.

### 6.1 Prediction statement structure

Each prediction statement is built internally from a structured event object:
- life topic and distinct event type
- natal promise and chart-data quality
- internal supportive and challenging assessments
- Dasha activation and transit trigger status
- justified period/window and uncertainty bounds
- a natural Tamil/English narrative plan

The user-facing text contains only the prediction, its relevant period, the possible range of outcomes and practical non-deterministic guidance. It must not contain evidence IDs, rule names, chart-factor explanations, technical score details, evidence-status wording or any statement about evidence being missing or insufficient. Internally, the statement remains linked to its evidence IDs.

### 6.1.1 Event-level renderer contract

The current `narrative.mjs` renderer accepts only `assessment.eventPredictions[]` entries that pass the internal `readyForReport: true` gate and contain both Tamil and English values for `title` and `prediction`. It may additionally render valid event-specific `timeWindows` and bilingual `practicalGuidance`.

The renderer returns a strict allow-list only: domain label, event title, prediction text, supported time windows and practical guidance. It never copies event IDs, rule IDs, evidence IDs, source references, scores, confidence labels, planetary factors, or any other internal metadata. Technical or evidence-status wording in narrative text causes the item to be excluded rather than displayed.

A broad domain score, raw Dasha/transit list or V1 comparison window is not itself a customer prediction. When there is no qualified event-level prediction, the renderer silently omits that domain; it does not create a generic paragraph or an “insufficient information/evidence” placeholder.

**Current implementation status (feature branch):** an initial event-rule layer now defines 38 distinct event classes across all 19 life domains (two event classes per domain). The event evaluator uses V2-owned chart evidence, requires at least two distinct directional D1 houses plus confirmation from the event's explicitly required divisional chart, and creates an internal event assessment with a private evidence trace. The customer renderer receives only the approved bilingual title, prediction, valid event timing windows and practical guidance.

These 38 rules are an initial, conservative rule catalogue—not a claim of validated predictive accuracy. The house combinations, divisional-chart assignments, interpretation text and trigger thresholds require review by qualified Jyotisha reviewers and validation against de-identified, outcome-labelled cases. The current tests prove software behaviour using synthetic fixtures; they do not prove that the forecasts are astrologically correct, calibrated or comprehensive. Continue expanding the event taxonomy and improve rule quality before any production activation.

### 6.2 Duplicate prevention

Implement a semantic de-duplication stage before text generation:
- Assign a stable event key from domain + event type + timeframe + causal evidence group.
- Merge repeated instances of the same event, even if they originate from multiple rules or chart layers.
- Keep one primary explanation and link other relevant domain sections to it.
- Do not repeat the same generic “supportive period” paragraph in Career, Finance and Status.
- Do not disguise duplicates by changing a few adjectives or word order.
- Maintain report-wide semantic fingerprints and a repeated-claim audit.
- Allow repeated facts only when the later section adds a genuinely different consequence, independent evidence or timeframe.

### 6.3 Specificity and natural Tamil/English

Narrative variants should be chosen from the actual internally assessed event pattern, not randomly. Two reports with different event assessments should produce meaningfully different predictions. Two reports with overlapping events must not repeat the same paragraph in multiple domains.

Tamil output must use natural, fluent Tamil, not literal machine translation. English and Tamil versions must preserve the same prediction meaning, timeframe, outcome range and uncertainty. Terminology and phrase banks are language resources only; they cannot create predictions.

### 6.4 Internal abstention — silent omission from the customer report

When the engine cannot form a sufficiently reliable event prediction, it must abstain internally. The unsupported event is simply omitted from the customer-facing report. Do not fill the gap with generic wording, and do not tell the customer that evidence, information or chart support is missing, insufficient or unavailable.

Internal abstention conditions include:
- essential birth/chart input is missing or unreliable
- a required divisional chart is unavailable
- a required Dasha/transit calculation is unavailable
- supportive and challenging assessments cannot be resolved
- the specific event rule has not been validated
- the time window would be more precise than the input supports

If mandatory birth inputs are invalid, stop report generation with an input-validation error outside the prediction narrative. Never turn that technical validation state into an “evidence unavailable” paragraph in the report.

Never invent a concrete date, salary, number of children, diagnosis, court outcome, spouse identity, employer, country or other personal fact merely to make the report sound detailed.

## 7. Cross-domain synthesis without duplicate predictions

Life events often affect multiple domains. V2 must represent relationships between events without printing the same forecast repeatedly.

Examples:
- A job change may have a separate professional consequence and an income consequence. These are linked events, not the same sentence copied under Career and Finance.
- Overseas employment may connect Career and Foreign Links. The report should state the primary event once, then describe a distinct relocation consequence only when separately supported.
- Property purchase may connect Finance and Home/Property. The financial-capacity reasoning and property-event reasoning must be distinct.
- Marriage may change family responsibilities and shared finances. These are consequences, not automatic guarantees derived from the marriage indication alone.
- Business partnership and marital partnership must remain separate event types.

Create a cross-domain event graph with:
- primary event
- related/secondary impacts
- causal evidence
- independent confirmation requirements
- timing relationship
- duplicated-claim suppression

## 8. Timing engine for all domains

A shared timing service must:
- calculate MD/AD/PD from independently validated astronomical inputs and a declared convention
- support alternate Dasha methods as separate, versioned modules
- store exact timestamps, timezone and boundary convention
- use half-open Dasha intervals where specified by the selected method and test all boundaries
- verify period sequence continuity, no gaps and no unintended overlaps
- calculate transits and ingress windows from a versioned ephemeris source
- treat retrograde re-entry and stations explicitly where relevant
- identify whether a transit reference is from Lagna, natal Moon or another basis
- never mix reference-house systems without labelling them
- avoid extending predictions beyond the available ephemeris horizon
- return separate natal promise, activation, trigger and combined window outputs

Time windows should be broad enough to reflect actual timing precision. A birth-time uncertainty that changes a divisional chart or house cusp must reduce the confidence or show alternate scenarios.

## 9. Validation: how V2 earns trust

### 9.1 Calculation validation

Use independent golden charts to verify:
- UTC/local time and timezone conversion
- sidereal longitudes and ayanamsa
- Ascendant and house model
- D1 and required divisional placements
- aspect calculation and orbs where applicable
- dignity and functional lordship
- Shadbala components and units
- BAV/SAV tables and totals
- Chara Karaka rankings and tie handling
- yoga formation/cancellation
- Maandi/Gulika and other special points
- MD/AD/PD and alternate Dasha boundaries
- transit ingress, retrograde, re-entry and source coverage

### 9.2 Domain rule validation

For every event rule, test:
- a chart where the complete conditions are present
- a chart where one required condition is absent
- a chart with a cancellation or exception
- a chart with contradictory evidence
- a chart near a divisional or timing boundary
- missing birth-time or calculation provenance
- whether correlated evidence is counted only once

### 9.3 Outcome-based prediction validation

Build a privacy-safe, anonymized corpus containing:
- chart calculation provenance and birth-time quality
- prediction reference date
- domain/event labels defined before testing
- independently checked real event dates and outcome windows
- records where the event did not occur during the tested window
- independent astrologer review and adjudication

Separate development, validation and blind holdout data by person/chart. Freeze the rule registry and weights before each holdout evaluation. Do not tune on holdout results and then report the same holdout as independent.

Measure event precision/recall/F1, top-k ranking quality, calibration/Brier/log-loss only where probability outputs are justified, false positives/negatives, timing-window hit rates, sample size and confidence intervals. Compare with V1 separately, plus simple baselines. Publish exclusions and limitations.

A syntactically valid engine, a passing unit test suite or one successful sample chart does not prove accurate predictions. No claim of superiority over V1 should be made until a properly designed blind evaluation supports it.

## 10. Suggested technical module structure

These are target boundaries for the complete engine. The feature branch now has an initial V2-owned calculation implementation under `public/horoscope/prediction-v2/`; the remaining strength, aspect, karaka, yoga and validated interpretation layers are still roadmap items.

- core/input/ — strict birth, location, reference-time and provenance contracts
- core/ephemeris/ — V2-owned astronomical calculation layer
- core/chart/ — D1, houses, lords, aspects and chart snapshots
- core/vargas/ — divisional chart calculations and validation
- core/strength/ — dignity, avastha and Shadbala
- core/karakas/ — natural and Jaimini karakas
- core/ashtakavarga/ — BAV/SAV and reductions
- core/yogas/ — formation, cancellation and strength
- core/dashas/ — Vimshottari and separately versioned alternate systems
- core/transits/ — positions, ingress, retrograde and triggers
- ontology/ — parent domains, subdomains and event taxonomy
- rules/registry/ — versioned rules and method profiles
- rules/domains/ — topic-specific rule families for every life area
- evidence/ — causal graph, provenance and de-duplication
- scoring/ — family caps, support/pressure and confidence
- timing/ — event-window synthesis
- narrative/ — Tamil/English evidence-to-language compiler
- validation/ — golden charts, rule tests, backtesting and blind evaluation
- benchmark/v1/ — isolated V1 comparison only

## 11. Implementation roadmap — whole-engine first

| Phase | Deliverable | Exit condition |
|---|---|---|
| 0 | Unified domain ontology and event taxonomy | Existing 19 preserved; new subdomains mapped; duplicates and cross-links defined |
| 1 | Strict input and calculation provenance | No silent birth-data fallback; reproducible calculation snapshots |
| 2 | V2-owned chart calculation core | Golden-chart tests pass for required chart facts |
| 3 | Shared Jyotisha rule and evidence framework | Every rule is versioned, explainable and tested |
| 4 | Domain rule packs across all major areas | Every enabled event has clear prerequisites and counter-rules |
| 5 | Shared MD/AD/PD, transit and event-window engine | Boundary, precision and horizon tests pass |
| 6 | Shared scoring and cross-domain synthesis | Correlated causes are deduplicated; conflicts remain visible |
| 7 | Tamil/English narrative compiler | No duplicate claims; every important statement is evidence-linked |
| 8 | Historical outcome validation | Blind, reproducible, independently reviewed metrics |
| 9 | Shadow-only integrated evaluation | V2 runs independently without production output |
| 10 | Separate release review | Explicit approval before any customer-facing connection |

Career can be used as one complete example while validating the shared architecture. It must not block or define the scope of the other domain packs. Once the shared core is stable, domain packs should be built in parallel where their calculation prerequisites and test data are available.

## 12. Release and safety gates

Before any production connection:
- V2 operates without importing or calling V1.
- V1 comparison is test/benchmark-only.
- No invalid birth data silently falls back to the current date/time.
- Every material prediction is internally traceable to evidence and a versioned rule; those explanations are not shown in the customer report.
- Every relevant chart and timing source is identified.
- Missing facts are never invented.
- Contradictions and confidence limitations remain visible.
- Duplicate predictions are merged across the full report.
- Tamil/English meaning and uncertainty are equivalent.
- Backtesting is blind, privacy-safe and independently reviewed.
- V1, Horoscope UI, Firebase, customer/admin output and main branch remain unchanged until separately approved.

## 13. Current implementation status

This document is the master design specification for a comprehensive, multi-domain V2. It does **not** mean that the expanded ontology, independent chart calculations, rule packs, narrative engine or predictive accuracy have already been implemented.

The current feature branch now has a first independent calculation path, invoked through `buildPredictionV2FromBirthData()`:

- Local Swiss Ephemeris WASM 2.10.03 and date-appropriate local `.se1` files; Lahiri sidereal positions; Mean Rahu with Ketu exactly opposite.
- Natal D1 planetary positions and Sripati house cusps/placements.
- Fifteen BPHS Parashari divisional transformations (D2, D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30, D40, D45 and D60), plus a separately attributed D6/Narasimha Rao convention. D6 is not counted among the BPHS sixteen Vargas.
- Each divisional chart receives its own calculated Varga Lagna, nine planet positions and twelve whole-sign houses.
- Vimshottari MD/AD/PD generated from the sidereal Moon and the within-Nakshatra balance.
- Dated transit sign windows sampled by Swiss Ephemeris at 12:00 UTC each day; the current implementation reports date-level ingress windows, not exact ingress clock times.
- V2 calculation code does not invoke V1 calculation, V1 narrative, or the production Horoscope entry path.

On the 15 June 1994, 13:03, Perambalur regression input at reference date 8 December 2026, CI produced nine D1 planets, twelve D1 houses, sixteen divisional charts in addition to D1, 819 flattened MD/AD/PD periods and 59 transit sign windows. The unique current-period check found one MD, one AD and one PD, plus nine current transit sign windows. The Varga mappings passed comparison against the repository's independently maintained boundary oracle, and the suite completed 26/26 tests successfully in GitHub Actions run 97.

**Historical calculation-only boundary (superseded by Section 14):** the first calculation milestone retained neutral polarity and deliberately emitted zero event predictions. That earlier run validated calculation/input/timing only. The branch has since added a versioned V2 Jyotisha interpretation and evidence/event pipeline; its current draft-only result is recorded in Section 14 below.

All new calculation modules and tests remain branch-only. The production Horoscope UI, V1 engine, Firebase and customer/admin paths remain untouched.

**Core requirement:** SMV ASTRO V2 should produce detailed, specific and distinct predictions rather than repeated generic statements. Internal evidence is compulsory for calculation quality, but evidence explanations are not part of the customer-facing report. The number of sections is not the measure of quality; meaningful, non-repetitive and independently validated event predictions are.


## 14. Current V2 Jyotisha interpretation milestone — draft only

The feature branch now contains `public/horoscope/prediction-v2/jyotisha-interpretation.mjs`. This V2-owned module is executed between birth-chart normalization and event evidence generation. It derives:
- BPHS sign-based graha drishti for the seven visible grahas: quarter strength at the 3rd/10th, half at the 5th/9th, three-quarters at the 4th/8th and full at the 7th; Mars/Jupiter/Saturn receive their special full aspects. Each complete chart records 49 sign-based aspect entries. Exact degree-based aspect virupas remain out of scope.
- Functional ownership from each chart's Lagna, with trinal and Trishadaya ownership treated separately and mixed ownership left mixed.
- Natural graha nature, including a D1 Moon-paksha determination reused consistently across Varga interpretation.
- Exaltation, debilitation, own-sign, natural-friend and natural-enemy dignity labels.
- A conservative per-house disposition combining functional lordship, natural nature, dignity, occupants and graha drishti. Kendra-only lords are not automatically assigned natural benefic/malefic polarity; D1 Moon paksha is inherited by Vargas; mixed votes remain in the audit while clear weighted majorities may resolve a house.

The registry uses five source-tagged draft interpretation rules and maps each of the existing 38 event classes to the rule set with an explicit `draft-needs-qualified-jyotisha-review` status. Source anchors are recorded in the module: BPHS Chapters 3, 26, 34 and the joint house-evaluation principles in Chapters 14/18. This is a traceable implementation draft, not a claim that every school or textual interpretation has been adjudicated.

### 14.1 Real-chart shadow regression result

On the existing de-identified regression chart (reference date 8 December 2026), the latest verified run interpreted D1 plus all 16 configured divisional charts and audited every one of the 19 domains / 38 event classes. The current rule version produced **4 shadow event candidates across 4 domains**, with four bilingual narrative candidates. The event IDs were:
- Turning points: `residence_and_life_phase_change`
- Parents: `parental_support_and_care`
- Foreign travel: `overseas_work_or_study`
- Fortune: `long_term_support_and_openings`

The other 15 domains emitted no candidate for this sample chart: Career, Job change, Skills, Business, Finance, Marriage, Children, Education, Property, Debt/competition, Health, Family, Siblings, Status and Spirituality. The internal audit records all 19 domains and their zero/nonzero counts without adding placeholders to customer-facing output.

The interpretation ran across 17 charts (D1 plus 16 divisional charts), with 49 sign-based graha-drishti entries per complete chart. The D1 house disposition count was 3 support, 2 pressure and 7 neutral. The calculation output included 819 unique Vimshottari periods and 59 unique transit windows in the 90-day test horizon.

This result proves only that the independent chart → draft interpretation → evidence → event → bilingual-renderer code path runs for this fixture and that the software tests pass. **It does not establish that the four candidates are astrologically correct, that omitted events will not occur, or that the engine has predictive accuracy.**

### 14.2 Explicit review boundary

The current interpretation version is `smv-jyotisha-interpretation-v2.2.0-draft.1`. Five source-tagged rule families underpin the 38 event mappings; all remain marked `draft-needs-qualified-jyotisha-review`, and the customer report approval flag remains false.

The current rules include sign-based fractional graha drishti, functional lordship with Kendra-only neutral handling, natural graha nature, dignity classification and composite house disposition with mixed evidence retained. Still excluded are Shadbala, combustion, avasthas, planetary war, neecha-bhanga cancellation, Jaimini rasi drishti, Rahu/Ketu aspects and dignity, exact degree-based aspect virupas, outcome-based predictive calibration and event-specific timing validation.

GitHub Actions run for commit `a26e3b865f5b98dcd626e48e98713688ec51a8a9` passed syntax validation and **34/34** V2 tests. Regression coverage includes the full 49-aspect mapping, Kendra-only neutrality, D1 Moon paksha inheritance, real-chart event generation, 19-domain abstention, Dasha window clipping and bilingual wording. The latest v2.2.0 artifact contains the four bilingual candidate narratives and their internal evidence audits.

- [Latest CI run](https://github.com/smvastrorajaram-hub/smvastroservices/actions/runs/48091081736)
- [Latest real-chart QA artifact](https://github.com/smvastrorajaram-hub/smvastroservices/actions/runs/48091081736/artifacts/16181557854)

A passing software suite proves code behaviour only. It does not establish Jyotisha correctness or predictive accuracy. Each event rule still needs qualified review and a de-identified, outcome-labelled blind validation programme. No V1, production Horoscope, Firebase, customer/admin or main-branch code has been changed.
