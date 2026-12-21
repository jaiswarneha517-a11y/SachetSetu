import { enforceSmsLimit, evaluateConfidence } from './hitl.js';

/**
 * Deterministic local AI drafting service (zero external API keys required).
 * Optionally calls an OpenAI-compatible endpoint if SACHETSETU_LLM_URL is set.
 * Falls back cleanly to deterministic drafting if the env var is unset or unreachable.
 */
export async function draftAdvisory({
  title,
  scenario,
  hazardType,
  severity,
  zone,
  duration,
  evidenceCount,
  sources,
  nextUpdateMinutes = 30,
}) {
  const confidenceInfo = evaluateConfidence(evidenceCount);

  const llmResult = await tryOptionalLlmDraft({
    title,
    scenario,
    hazardType,
    severity,
    zone,
    duration,
    evidenceCount,
    sources,
    nextUpdateMinutes,
  });

  if (llmResult) {
    return {
      ...llmResult,
      confidenceInfo,
      draftOrigin: 'llm_hook',
    };
  }

  const nextUpdateTextEn = `Next update in ${nextUpdateMinutes} min`;
  const nextUpdateTextHi = `अगला अपडेट ${nextUpdateMinutes} मिनट में`;
  const nextUpdateTextMr = `पुढील अद्यतन ${nextUpdateMinutes} मिनिटांत`;

  const isWaterStress = String(hazardType).toLowerCase().includes('water') &&
    String(hazardType).toLowerCase().includes('tanker');
  const isHeatOrAqi = String(hazardType).toLowerCase().includes('heat') ||
    String(hazardType).toLowerCase().includes('aqi');

  let actionsEn;
  let actionsHi;
  let actionsMr;

  if (isWaterStress) {
    actionsEn = [
      'Store drinking water in clean covered vessels for 48 hours.',
      'Check assigned ward tanker arrival slot before queuing.',
      'Prioritize elders, infants, and clinics for first distribution.',
    ];
    actionsHi = [
      'साफ ढके बर्तनों में 48 घंटे के लिए पीने का पानी जमा करें।',
      'कतार में लगने से पहले अपने वार्ड का टैंकर समय जांचें।',
      'पहले वितरण में बुजुर्गों, शिशुओं और क्लीनिक को प्राथमिकता दें।',
    ];
    actionsMr = [
      'स्वच्छ झाकलेल्या भांड्यांत ४८ तासांसाठी पिण्याचे पाणी साठवा.',
      'रांगेत थांबण्यापूर्वी आपल्या प्रभागाची टँकर वेळ तपासा.',
      'प्रथम वितरणात ज्येष्ठ नागरिक, लहान मुले आणि दवाखान्यांना प्राधान्य द्या.',
    ];
  } else if (isHeatOrAqi) {
    actionsEn = [
      'Limit outdoor travel between 12:00 and 16:00 hours.',
      'Wear a fitted mask outdoors and carry drinking water.',
      'Use public transit or metro corridors where available.',
    ];
    actionsHi = [
      'दोपहर 12:00 से 4:00 बजे के बीच बाहर निकलने से बचें।',
      'बाहर निकलते समय मास्क पहनें और पीने का पानी साथ रखें।',
      'जहां संभव हो मेट्रो या सार्वजनिक परिवहन का उपयोग करें।',
    ];
    actionsMr = [
      'दुपारी १२:०० ते ४:०० दरम्यान बाहेर जाणे टाळा.',
      'बाहेर जाताना मास्क वापरा आणि पिण्याचे पाणी सोबत ठेवा.',
      'शक्य असल्यास मेट्रो किंवा सार्वजनिक वाहतुकीचा वापर करा.',
    ];
  } else {
    actionsEn = [
      'Avoid underpasses, low-lying roads, and open drains.',
      'Do not walk or drive through moving water.',
      'Move electronics and vehicles to higher ground immediately.',
    ];
    actionsHi = [
      'अंडरपास, निचली सड़कों और खुले नालों से दूर रहें।',
      'बहते पानी में पैदल या वाहन से न जाएं।',
      'इलेक्ट्रॉनिक सामान और वाहन तुरंत ऊंचे स्थान पर ले जाएं।',
    ];
    actionsMr = [
      'अंडरपास, सखल रस्ते आणि उघड्या नाल्यांपासून दूर राहा.',
      'वाहत्या पाण्यातून पायी किंवा वाहनाने जाऊ नका.',
      'इलेक्ट्रॉनिक साहित्य आणि वाहने तात्काळ उंच जागी हलवा.',
    ];
  }

  const card_en = {
    what: `${title} (${severity}). Based on ${evidenceCount} source(s): ${sources || 'Local monitoring feed'}.`,
    where_duration: `${zone}. Expected duration: ${duration}.`,
    actions: actionsEn,
    help_next: `Helplines: 112 (Emergency), 1077 (District Control). ${nextUpdateTextEn}.`,
  };

  const card_hi = {
    what: `${title} (${severity})। ${evidenceCount} स्रोत के आधार पर: ${sources || 'स्थानीय निगरानी फीड'}।`,
    where_duration: `${zone}। संभावित अवधि: ${duration}।`,
    actions: actionsHi,
    help_next: `हेल्पलाइन: 112 (आपातकाल), 1077 (जिला नियंत्रण)। ${nextUpdateTextHi}।`,
  };

  const card_mr = {
    what: `${title} (${severity}). ${evidenceCount} स्रोतांवर आधारित: ${sources || 'स्थानिक निरीक्षण फीड'}.`,
    where_duration: `${zone}. अंदाजित कालावधी: ${duration}.`,
    actions: actionsMr,
    help_next: `हेल्पलाइन: 112 (आपत्कालीन), 1077 (जिल्हा नियंत्रण). ${nextUpdateTextMr}.`,
  };

  const sms_en = enforceSmsLimit(
    `SAFE SOS [${severity}]: ${title} at ${zone}. ${actionsEn[0]} Help:112/1077. Upd:${nextUpdateMinutes}m`
  );
  const sms_hi = enforceSmsLimit(
    `SAFE SOS [${severity}]: ${zone} - ${title}. ${actionsHi[0]} Help:112/1077`
  );
  const sms_mr = enforceSmsLimit(
    `SAFE SOS [${severity}]: ${zone} - ${title}. ${actionsMr[0]} Help:112/1077`
  );

  return {
    card_en,
    card_hi,
    card_mr,
    sms_en,
    sms_hi,
    sms_mr,
    confidenceInfo,
    draftOrigin: 'deterministic_local',
  };
}

async function tryOptionalLlmDraft(payload) {
  const url = process.env.SACHETSETU_LLM_URL?.trim();
  const model = process.env.SACHETSETU_LLM_MODEL?.trim();
  if (!url || !model) return null;

  const headers = { 'Content-Type': 'application/json' };
  const apiKey = process.env.SACHETSETU_LLM_API_KEY?.trim();
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content:
              'You draft concise civic emergency advisories in JSON with keys card_en, card_hi, card_mr (each having what, where_duration, actions[3], help_next) and sms_en, sms_hi, sms_mr (each <= 160 characters). Output raw JSON only.',
          },
          { role: 'user', content: JSON.stringify(payload) },
        ],
      }),
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return null;
    const parsed = JSON.parse(content);
    if (!parsed.card_en || !parsed.sms_en) return null;
    return {
      card_en: parsed.card_en,
      card_hi: parsed.card_hi || parsed.card_en,
      card_mr: parsed.card_mr || parsed.card_en,
      sms_en: enforceSmsLimit(parsed.sms_en),
      sms_hi: enforceSmsLimit(parsed.sms_hi || parsed.sms_en),
      sms_mr: enforceSmsLimit(parsed.sms_mr || parsed.sms_en),
    };
  } catch {
    return null;
  }
}

/**
 * Generate a correction, downgrade, or all-clear broadcast linked to a parent alert.
 */
export function buildCorrectionPayload(parentAlert, type, note) {
  const mode = type === 'ALL_CLEAR' ? 'ALL CLEAR' : type === 'DOWNGRADE' ? 'DOWNGRADE' : 'CORRECTION';
  const severity = type === 'ALL_CLEAR' ? 'ALL_CLEAR' : type === 'DOWNGRADE' ? 'LOW' : parentAlert.severity;
  const cleanNote = String(note || 'Situation updated following field verification.').trim();

  const card_en = {
    what: `${mode}: ${parentAlert.title}. ${cleanNote}`,
    where_duration: `${parentAlert.geo_zone}. Effective immediately.`,
    actions:
      type === 'ALL_CLEAR'
        ? [
            'Normal movement may resume; remain attentive to road debris.',
            'Report any lingering damage using citizen feedback.',
            'Keep emergency numbers saved for future advisories.',
          ]
        : [
            'Follow this updated guidance instead of the previous notice.',
            'Avoid spreading outdated screenshots or unverified messages.',
            'Check the next scheduled update time below.',
          ],
    help_next: 'Helplines: 112 (Emergency), 1077 (District Control). Supersedes previous notice.',
  };

  const card_hi = {
    what: `${mode}: ${parentAlert.title}। ${cleanNote}`,
    where_duration: `${parentAlert.geo_zone}। तुरंत प्रभावी।`,
    actions:
      type === 'ALL_CLEAR'
        ? [
            'सामान्य आवाजाही शुरू की जा सकती है; सड़क पर मलबे से सावधान रहें।',
            'किसी भी बचे हुए नुकसान की सूचना नागरिक फीडबैक से दें।',
            'आपातकालीन नंबर सुरक्षित रखें।',
          ]
        : [
            'पिछली सूचना के स्थान पर इस अद्यतन निर्देश का पालन करें।',
            'पुरानी या असत्यापित सूचनाएं आगे न भेजें।',
            'नीचे दिए गए अगले अपडेट समय की जांच करें।',
          ],
    help_next: 'हेल्पलाइन: 112 (आपातकाल), 1077 (जिला नियंत्रण)। पिछली सूचना निरस्त।',
  };

  const card_mr = {
    what: `${mode}: ${parentAlert.title}. ${cleanNote}`,
    where_duration: `${parentAlert.geo_zone}. तात्काळ लागू.`,
    actions:
      type === 'ALL_CLEAR'
        ? [
            'सामान्य वाहतूक सुरू करता येईल; रस्त्यावरील अडथळ्यांबाबत सतर्क राहा.',
            'उर्वरित नुकसानीची माहिती नागरिक अभिप्रायाद्वारे द्या.',
            'आपत्कालीन क्रमांक जतन करून ठेवा.',
          ]
        : [
            'मागील सूचनेऐवजी या सुधारित सूचनांचे पालन करा.',
            'जुने किंवा असत्यपित संदेश पुढे पाठवू नका.',
            'खालील पुढील अद्यतन वेळ तपासा.',
          ],
    help_next: 'हेल्पलाइन: 112 (आपत्कालीन), 1077 (जिल्हा नियंत्रण). मागील सूचना रद्द.',
  };

  const sms_en = enforceSmsLimit(
    `SAFE SOS ${mode}: ${parentAlert.geo_zone} - ${parentAlert.title}. ${cleanNote} Help:112`
  );
  const sms_hi = enforceSmsLimit(
    `SAFE SOS ${mode}: ${parentAlert.geo_zone} - ${cleanNote} Help:112`
  );
  const sms_mr = enforceSmsLimit(
    `SAFE SOS ${mode}: ${parentAlert.geo_zone} - ${cleanNote} Help:112`
  );

  return { mode, severity, card_en, card_hi, card_mr, sms_en, sms_hi, sms_mr };
}
