import { PROVENANCE } from '../src/lib/constants.js';
import { enforceSmsLimit } from './hitl.js';

export const SEED_ALERTS = [
  {
    id: 'del-flood-01',
    scenario: 'Delhi (Fast-Onset)',
    hazard_type: 'Flash Flood & Waterlogging',
    title: 'Minto Bridge & ITO Underpass Waterlogging',
    severity: 'HIGH',
    status: 'APPROVED',
    provenance: PROVENANCE.HUMAN_VERIFIED,
    geo_zone: 'Central Delhi — Minto Bridge, ITO, Vikas Marg (2 km radius)',
    radius_km: 2.0,
    duration: 'Next 3 hours (09:30–12:30 IST)',
    evidence_count: 4,
    confidence: 'HIGH',
    hold_reason: null,
    sources_summary: 'IMD radar (simulated), PWD drain gauge, traffic camera #14, 18 citizen reports',
    is_simulated: 1,
    approver: 'Duty Officer — DDMA Central',
    approved_at: '2026-12-21T03:45:00.000Z',
    supersedes_id: null,
    card_en: {
      what: 'Heavy rainfall has caused 1.5–2 ft waterlogging across Minto Bridge and the ITO underpass approach. Vehicles are stalling in the low dip.',
      where_duration: 'Central Delhi: Minto Bridge, ITO Crossing, Vikas Marg approach (2 km radius). Expected next 3 hours.',
      actions: [
        'Use Barakhamba Road or DDU Marg elevated detour instead of Minto Bridge.',
        'Do not walk or drive through standing water near subway dividers.',
        'Move two-wheelers and parked cars out of basement ramps immediately.',
      ],
      help_next: 'Helplines: 112 (Emergency), 1077 (DDMA Control), 155305 (MCD Drain). Next update at 10:15 IST.',
    },
    card_hi: {
      what: 'तेज बारिश से मिंटो ब्रिज और आईटीओ अंडरपास में 1.5–2 फीट जलभराव हो गया है। निचले हिस्से में वाहन बंद हो रहे हैं।',
      where_duration: 'मध्य दिल्ली: मिंटो ब्रिज, आईटीओ क्रॉसिंग, विकास मार्ग (2 किमी क्षेत्र)। अगले 3 घंटे तक संभावित।',
      actions: [
        'मिंटो ब्रिज के बजाय बाराखंभा रोड या डीडीयू मार्ग का ऊंचा रास्ता लें।',
        'सबवे डिवाइडर के पास जमा पानी में पैदल या वाहन से न जाएं।',
        'बेसमेंट रैंप में खड़े दोपहिया और कार तुरंत ऊंचे स्थान पर हटाएं।',
      ],
      help_next: 'हेल्पलाइन: 112 (आपातकाल), 1077 (डीडीएमए नियंत्रण), 155305 (एमसीडी)। अगला अपडेट सुबह 10:15 बजे।',
    },
    card_mr: {
      what: 'मुसळधार पावसामुळे मिंटो ब्रिज आणि आयटीओ अंडरपासमध्ये १.५–२ फूट पाणी साचले आहे. सखल भागात वाहने बंद पडत आहेत.',
      where_duration: 'मध्य दिल्ली: मिंटो ब्रिज, आयटीओ चौक, विकास मार्ग (२ किमी परिसर). पुढील ३ तास अपेक्षित.',
      actions: [
        'मिंटो ब्रिजऐवजी बाराखंबा रोड किंवा डीडीयू मार्ग या उंच पर्यायी मार्गाचा वापर करा.',
        'सबवे डिव्हायडरजवळील साचलेल्या पाण्यातून पायी किंवा वाहनाने जाऊ नका.',
        'बेसमेंट रॅम्पमधील दुचाकी आणि कार तात्काळ उंच ठिकाणी हलवा.',
      ],
      help_next: 'हेल्पलाइन: 112 (आपत्कालीन), 1077 (डीडीएमए नियंत्रण), 155305 (एमसीडी). पुढील अद्यतन सकाळी १०:१५ वाजता.',
    },
    sms_en: enforceSmsLimit(
      'SAFE SOS [HIGH]: Waterlogging at Minto Bridge/ITO (2km). Avoid underpass; use DDU Marg. Help: 112 / 1077. Next upd 10:15 IST.'
    ),
    sms_hi: enforceSmsLimit(
      'SAFE SOS [HIGH]: Minto Bridge/ITO jalbharav (2km). Underpass na jayen; DDU Marg len. Help: 112/1077. Next upd 10:15 IST.'
    ),
    sms_mr: enforceSmsLimit(
      'SAFE SOS [HIGH]: Minto Bridge/ITO pani sachle (2km). Underpass tala; DDU Marg vapra. Help: 112/1077. Next upd 10:15 IST.'
    ),
    created_at: '2026-12-21T03:40:00.000Z',
    updated_at: '2026-12-21T03:45:00.000Z',
  },
  {
    id: 'del-heat-aqi-02',
    scenario: 'Delhi (Fast-Onset)',
    hazard_type: 'Heat & AQI-GRAP Commute Advisory',
    title: 'Severe AQI-GRAP III & Peak Heat Commute Window',
    severity: 'MODERATE',
    status: 'DRAFT',
    provenance: PROVENANCE.AI_DRAFT,
    geo_zone: 'East & Central Delhi — Anand Vihar, Laxmi Nagar, Preet Vihar (4 km radius)',
    radius_km: 4.0,
    duration: 'Today 11:00–17:00 IST',
    evidence_count: 3,
    confidence: 'HIGH',
    hold_reason: null,
    sources_summary: 'CPCB station feed (simulated), IMD heat outlook, metro ridership surge notice',
    is_simulated: 1,
    approver: null,
    approved_at: null,
    supersedes_id: null,
    card_en: {
      what: 'AQI has crossed GRAP Stage III threshold alongside elevated afternoon heat stress. Prolonged outdoor exposure affects commuters, elders, and school travel.',
      where_duration: 'East & Central Delhi: Anand Vihar, Laxmi Nagar, Preet Vihar (4 km radius). Today 11:00–17:00 IST.',
      actions: [
        'Shift non-urgent outdoor errands before 11:00 or after 17:00 IST.',
        'Wear a fitted N95/cloth mask outdoors and carry oral hydration.',
        'Use Metro Blue Line corridors to reduce roadside exhaust exposure.',
      ],
      help_next: 'Helplines: 112 (Emergency), 104 (Health Advisory), 1077 (DDMA). Next update at 13:00 IST.',
    },
    card_hi: {
      what: 'एक्यूआई GRAP चरण III से ऊपर चला गया है और दोपहर में गर्मी का तनाव बढ़ा है। लंबे समय तक बाहर रहना बुजुर्गों और बच्चों के लिए जोखिमपूर्ण है।',
      where_duration: 'पूर्वी और मध्य दिल्ली: आनंद विहार, लक्ष्मी नगर, प्रीत विहार (4 किमी क्षेत्र)। आज 11:00–17:00 बजे।',
      actions: [
        'गैर-जरूरी बाहरी काम 11:00 बजे से पहले या 17:00 बजे के बाद करें।',
        'बाहर N95/मास्क पहनें और पीने का पानी साथ रखें।',
        'सड़क के धुएं से बचने के लिए मेट्रो ब्लू लाइन का उपयोग करें।',
      ],
      help_next: 'हेल्पलाइन: 112 (आपातकाल), 104 (स्वास्थ्य सलाह), 1077 (डीडीएमए)। अगला अपडेट दोपहर 1:00 बजे।',
    },
    card_mr: {
      what: 'AQI GRAP टप्पा III च्या वर गेला असून दुपारी उष्णतेचा ताण वाढला आहे. जास्त वेळ बाहेर राहिल्यास ज्येष्ठ आणि मुलांवर परिणाम होऊ शकतो.',
      where_duration: 'पूर्व व मध्य दिल्ली: आनंद विहार, लक्ष्मी नगर, प्रीत विहार (४ किमी परिसर). आज ११:००–१७:०० वाजता.',
      actions: [
        'अत्यावश्यक नसलेली बाहेरची कामे ११:०० पूर्वी किंवा १७:०० नंतर करा.',
        'बाहेर जाताना मास्क वापरा आणि पिण्याचे पाणी सोबत ठेवा.',
        'रस्त्यावरील धुरापासून वाचण्यासाठी मेट्रो ब्लू लाइनचा वापर करा.',
      ],
      help_next: 'हेल्पलाइन: 112 (आपत्कालीन), 104 (आरोग्य सल्ला), 1077 (डीडीएमए). पुढील अद्यतन दुपारी १:०० वाजता.',
    },
    sms_en: enforceSmsLimit(
      'SAFE SOS [MOD]: GRAP-III AQI & heat in East Delhi (4km), 11-17h. Wear mask, hydrate, use Metro. Help:104/112. Upd 13:00.'
    ),
    sms_hi: enforceSmsLimit(
      'SAFE SOS [MOD]: East Delhi AQI GRAP-III & garmi (11-17h). Mask pahnen, pani rakhen, Metro len. Help:104/112.'
    ),
    sms_mr: enforceSmsLimit(
      'SAFE SOS [MOD]: East Delhi AQI GRAP-III va ushnata (11-17h). Mask vapra, pani theva, Metro vapra. Help:104/112.'
    ),
    created_at: '2026-12-21T03:50:00.000Z',
    updated_at: '2026-12-21T03:50:00.000Z',
  },
  {
    id: 'mh-water-03',
    scenario: 'North Maharashtra (Slow-Onset)',
    hazard_type: 'Water Stress & Tanker Dispatch',
    title: 'Jalgaon–Dhule Ward Tanker Schedule & Rationing',
    severity: 'MODERATE',
    status: 'DRAFT',
    provenance: PROVENANCE.AI_DRAFT,
    geo_zone: 'Jalgaon & Dhule — Amalner Ward 3, Bhusawal North, Dhule Ward 4 (6 km radius)',
    radius_km: 6.0,
    duration: 'Next 48 hours (scheduled dispatch windows)',
    evidence_count: 5,
    confidence: 'HIGH',
    hold_reason: null,
    sources_summary: 'Reservoir level log (simulated), Zilla Parishad tanker GPS, 3 ward officer confirmations',
    is_simulated: 1,
    approver: null,
    approved_at: null,
    supersedes_id: null,
    card_en: {
      what: 'Pipeline pressure has dropped due to low reservoir reserve. Drinking water tankers are dispatched on fixed 2-hour windows across Amalner Ward 3, Bhusawal North, and Dhule Ward 4.',
      where_duration: 'Jalgaon & Dhule districts (6 km cluster). Next 48 hours; morning slot 07:00–09:00, evening slot 17:30–19:30.',
      actions: [
        'Keep clean covered containers ready 15 minutes before your ward slot.',
        'Reserve priority access for elderly residents, infants, and local clinics.',
        'Use the "Need Tanker" feedback ping if your lane is missed for over 2 hours.',
      ],
      help_next: 'Helplines: 1077 (District Control), 1800-120-8040 (Water Supply Desk). Next update at 18:00 IST.',
    },
    card_hi: {
      what: 'जलाशय स्तर कम होने से पाइपलाइन दबाव घटा है। अमलनेर वार्ड 3, भुसावल उत्तर और धुले वार्ड 4 में तय 2 घंटे के स्लॉट पर टैंकर भेजे जा रहे हैं।',
      where_duration: 'जलगांव और धुले जिले (6 किमी क्षेत्र)। अगले 48 घंटे; सुबह 07:00–09:00, शाम 17:30–19:30।',
      actions: [
        'वार्ड स्लॉट से 15 मिनट पहले साफ ढके बर्तन तैयार रखें।',
        'बुजुर्गों, शिशुओं और स्थानीय क्लीनिक को पहली प्राथमिकता दें।',
        'यदि 2 घंटे से अधिक समय तक टैंकर न आए तो "Need Tanker" फीडबैक भेजें।',
      ],
      help_next: 'हेल्पलाइन: 1077 (जिला नियंत्रण), 1800-120-8040 (जलापूर्ति डेस्क)। अगला अपडेट शाम 6:00 बजे।',
    },
    card_mr: {
      what: 'धरणातील पाणीसाठा कमी झाल्यामुळे नळपाण्याचा दाब घटला आहे. अमळनेर प्रभाग ३, भुसावळ उत्तर आणि धुळे प्रभाग ४ येथे निश्चित २ तासांच्या वेळेत टँकर सोडण्यात येत आहेत.',
      where_duration: 'जळगाव आणि धुळे जिल्हे (६ किमी परिसर). पुढील ४८ तास; सकाळी ०७:००–०९:००, संध्याकाळी १७:३०–१९:३०.',
      actions: [
        'आपल्या प्रभागाच्या वेळेपूर्वी १५ मिनिटे स्वच्छ झाकलेली भांडी तयार ठेवा.',
        'ज्येष्ठ नागरिक, लहान मुले आणि दवाखान्यांना प्रथम प्राधान्य द्या.',
        '२ तासांपेक्षा जास्त उशीर झाल्यास "Need Tanker" अभिप्राय पाठवा.',
      ],
      help_next: 'हेल्पलाइन: 1077 (जिल्हा नियंत्रण), 1800-120-8040 (पाणीपुरवठा कक्ष). पुढील अद्यतन संध्याकाळी ६:०० वाजता.',
    },
    sms_en: enforceSmsLimit(
      'SAFE SOS [MOD]: Jalgaon/Dhule water tanker slots 07-09h & 17:30-19:30h. Missed lane? Send Need Tanker. Help: 1077.'
    ),
    sms_hi: enforceSmsLimit(
      'SAFE SOS [MOD]: Jalgaon/Dhule tanker samay 07-09h & 17:30-19:30h. Deri ho to Need Tanker bhejen. Help: 1077.'
    ),
    sms_mr: enforceSmsLimit(
      'SAFE SOS [MOD]: Jalgaon/Dhule tanker vel 07-09h va 17:30-19:30h. Ushir zalyas Need Tanker pathva. Help: 1077.'
    ),
    created_at: '2026-12-21T03:52:00.000Z',
    updated_at: '2026-12-21T03:52:00.000Z',
  },
  {
    id: 'del-false-alarm-04',
    scenario: 'False-Alarm Safeguard',
    hazard_type: 'Flash Flood Sensor Spike',
    title: 'Rohini Sector 7 Drain Level Spike (Single Sensor)',
    severity: 'HIGH',
    status: 'HELD',
    provenance: PROVENANCE.AI_DRAFT,
    geo_zone: 'North-West Delhi — Rohini Sector 7 (1.5 km radius)',
    radius_km: 1.5,
    duration: 'Unconfirmed — Pending verification',
    evidence_count: 1,
    confidence: 'LOW',
    hold_reason: 'Single-source spike (1 source). Automated acoustic drain gauge jumped 90% with zero rain radar or citizen corroboration. Held by HITL gate.',
    sources_summary: 'Acoustic drain sensor #R7-02 only (simulated noisy outlier)',
    is_simulated: 1,
    approver: null,
    approved_at: null,
    supersedes_id: null,
    card_en: {
      what: 'HELD FOR REVIEW: A single drain-level sensor reported sudden rise without radar rainfall or field reports. No public alert has been sent.',
      where_duration: 'North-West Delhi: Rohini Sector 7 (1.5 km radius). Unconfirmed.',
      actions: [
        'Coordinator: Cross-check nearby CCTV feed and rainfall gauge.',
        'Coordinator: Contact field ward volunteer for visual confirmation.',
        'Do not dispatch mass SMS until corroborated or manually overridden.',
      ],
      help_next: 'Internal hold — not visible to citizens until human verification is complete.',
    },
    card_hi: {
      what: 'समीक्षा के लिए रोका गया: केवल एक नाला सेंसर ने अचानक वृद्धि दिखाई है, कोई बारिश रडार या नागरिक पुष्टि नहीं है। कोई सार्वजनिक अलर्ट नहीं भेजा गया है।',
      where_duration: 'उत्तर-पश्चिम दिल्ली: रोहिणी सेक्टर 7 (1.5 किमी)। अपुष्ट।',
      actions: [
        'समन्वयक: निकटवर्ती सीसीटीवी फीड और वर्षा मापक जांचें।',
        'समन्वयक: दृश्य पुष्टि के लिए स्थानीय स्वयंसेवक से संपर्क करें।',
        'पुष्टि या मैन्युअल ओवरराइड के बिना मास एसएमएस न भेजें।',
      ],
      help_next: 'आंतरिक होल्ड — मानव सत्यापन तक नागरिकों को दृश्य नहीं।',
    },
    card_mr: {
      what: 'पुनरावलोकनासाठी थांबवले: केवळ एका नाला सेन्सरने अचानक वाढ दाखवली आहे; रडार किंवा नागरिकांची पुष्टी नाही. कोणताही सार्वजनिक इशारा पाठवलेला नाही.',
      where_duration: 'वायव्य दिल्ली: रोहिणी सेक्टर ७ (१.५ किमी). अपुष्ट.',
      actions: [
        'समन्वयक: जवळचे सीसीटीव्ही फीड आणि पर्जन्यमानक तपासा.',
        'समन्वयक: प्रत्यक्ष खात्रीसाठी प्रभाग स्वयंसेवकाशी संपर्क साधा.',
        'खात्री किंवा मॅन्युअल ओव्हरराइडशिवाय मास एसएमएस पाठवू नका.',
      ],
      help_next: 'अंतर्गत होल्ड — मानवी पडताळणी होईपर्यंत नागरिकांना दिसणार नाही.',
    },
    sms_en: enforceSmsLimit(
      'DRAFT HELD: Rohini Sec-7 single sensor spike unconfirmed. Do not broadcast until corroborated. Ref: R7-02.'
    ),
    sms_hi: enforceSmsLimit(
      'DRAFT HELD: Rohini Sec-7 ek sensor spike apusht hai. Pushti tak broadcast na karen. Ref: R7-02.'
    ),
    sms_mr: enforceSmsLimit(
      'DRAFT HELD: Rohini Sec-7 eka sensor chi nond apusht aahe. Khatri shivay prasaran naka. Ref: R7-02.'
    ),
    created_at: '2026-12-21T03:54:00.000Z',
    updated_at: '2026-12-21T03:54:00.000Z',
  },
];

export const SEED_FEEDBACK = [
  {
    id: 'fb-01',
    client_id: 'seed-fb-01',
    alert_id: 'del-flood-01',
    type: 'Waterlogged',
    zone: 'ITO Slip Road near Metro Gate 4',
    note: 'Ankle-deep water near bus stop; two-wheelers moving slowly.',
    provenance: PROVENANCE.COMMUNITY_UNVERIFIED,
    status: 'OPEN',
    created_at: '2026-12-21T03:48:00.000Z',
    synced_at: '2026-12-21T03:48:00.000Z',
  },
  {
    id: 'fb-02',
    client_id: 'seed-fb-02',
    alert_id: 'mh-water-03',
    type: 'Need Tanker',
    zone: 'Dhule Ward 4 — Lane 6',
    note: 'Evening tanker skipped last turn; 12 households waiting.',
    provenance: PROVENANCE.COMMUNITY_UNVERIFIED,
    status: 'OPEN',
    created_at: '2026-12-21T03:51:00.000Z',
    synced_at: '2026-12-21T03:51:00.000Z',
  },
  {
    id: 'fb-03',
    client_id: 'seed-fb-03',
    alert_id: 'del-false-alarm-04',
    type: 'False Report',
    zone: 'Rohini Sector 7 Market Drain',
    note: 'Drain is dry; maintenance worker was cleaning sensor housing.',
    provenance: PROVENANCE.COMMUNITY_UNVERIFIED,
    status: 'OPEN',
    created_at: '2026-12-21T03:55:00.000Z',
    synced_at: '2026-12-21T03:55:00.000Z',
  },
];

export const SEED_HELPLINES = [
  { id: 'hl-1', label: 'National Emergency', number: '112', scope: 'All India' },
  { id: 'hl-2', label: 'District Disaster Control (DDMA / Collectorate)', number: '1077', scope: 'Delhi & Maharashtra' },
  { id: 'hl-3', label: 'Health Advisory & Heat Support', number: '104', scope: 'All India' },
  { id: 'hl-4', label: 'MCD Drainage & Waterlogging', number: '155305', scope: 'Delhi' },
  { id: 'hl-5', label: 'Jalgaon/Dhule Water Supply Desk', number: '1800-120-8040', scope: 'North Maharashtra' },
];
