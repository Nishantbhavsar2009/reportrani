// Classification, pattern detection and doctor-question generation. Pure functions.
import { ANALYTE_BY_ID, NFHS5_FIGURE } from './analytes.js';
import { labStatus } from './lab-range.js';

const t = (en, hi) => ({ en, hi });

// WHO 2024 haemoglobin cut-offs in pregnancy depend on trimester: 11.0 g/dL (1st, 3rd), 10.5 g/dL (2nd).
// If the trimester is not given, 11.0 is the line but 10.5 to 10.9 is reported as "borderline" and explained.
export function rangeFor(a, profile) {
  if (a.id === 'hb' && profile.pregnant && profile.sex === 'F') {
    const t = String(profile.trimester || '');
    if (t === '2') return { low: 10.5, high: 15.0 };
    if (t === '1' || t === '3') return { low: 11.0, high: 15.0 };
    return { low: 11.0, high: 15.0, alertLow: 10.5 };
  }
  return a.ranges[profile.sex] || a.ranges.F;
}

export function classify(a, value, profile) {
  const r = rangeFor(a, profile);
  const alertLow = r.alertLow ?? r.low;
  const alertHigh = r.alertHigh ?? r.high;
  let status = 'normal';
  if (value < alertLow) status = 'low';
  else if (value < r.low) status = 'borderline-low';
  else if (r.exclusiveHigh ? value >= alertHigh : value > alertHigh) status = 'high';
  else if (r.exclusiveHigh ? value >= r.high : value > r.high) status = 'borderline-high';
  return { status, range: r };
}

// WHO 2011 severity of anaemia from haemoglobin (g/dL).
export function anaemiaSeverity(hb, profile) {
  const pregnant = profile.pregnant && profile.sex === 'F';
  const cuts = pregnant ? (String(profile.trimester) === '2' ? [7, 9.5, 10.5] : [7, 10, 11]) : profile.sex === 'M' ? [8, 11, 13] : [8, 11, 12];
  if (hb >= cuts[2]) return null;
  if (hb >= cuts[1]) return 'mild';
  if (hb >= cuts[0]) return 'moderate';
  return 'severe';
}

export function analyse(items, profile, ctx = {}) {
  const rows = items.map((it) => {
    const a = ANALYTE_BY_ID[it.id];
    const { status, range } = classify(a, it.value, profile);
    let labNote = null;
    if (it.labRange) {
      const printedStatus = labStatus(it.value, it.labRange);
      const ours = status.includes('low') ? 'low' : status.includes('high') ? 'high' : 'normal';
      if (printedStatus !== ours) labNote = { labStatus: printedStatus, ours };
    }
    return { ...it, a, status, range, labNote, severity: it.id === 'hb' && status === 'low' ? anaemiaSeverity(it.value, profile) : null };
  });
  const by = Object.fromEntries(rows.map((r) => [r.id, r]));
  const low = (id) => by[id] && by[id].status === 'low';
  const lowish = (id) => by[id] && (by[id].status === 'low' || by[id].status === 'borderline-low');
  const high = (id) => by[id] && by[id].status === 'high';
  const highish = (id) => by[id] && (by[id].status === 'high' || by[id].status === 'borderline-high');
  const patterns = [];

  // Iron / anaemia
  const ironEvidence = ['ferritin', 'mcv', 'mch', 'tsat', 'iron'].filter((id) => lowish(id));
  const ironNames = ironEvidence.map((id) => ANALYTE_BY_ID[id].name);
  if (low('hb')) {
    const sev = by.hb.severity;
    if (ironEvidence.length) {
      patterns.push({
        id: 'iron-anaemia', level: 'attention', nfhs: true,
        title: t('Anaemia with signs of low iron', 'एनीमिया, आयरन की कमी के संकेतों के साथ'),
        body: t(`Your haemoglobin is low${sev ? ' (' + sev + ' by WHO cut-offs)' : ''} and ${ironNames.map((n) => n.en.split(' (')[0]).join(', ')} also point${ironNames.length === 1 ? 's' : ''} towards low iron. This combination is the classic pattern of iron-deficiency anaemia, but only a doctor can confirm it and look for the cause (for example heavy periods, diet or absorption problems).`,
          `आपका हीमोग्लोबिन कम है${sev ? ' (WHO के अनुसार ' + { mild: 'हल्का', moderate: 'मध्यम', severe: 'गंभीर' }[sev] + ')' : ''} और ${ironNames.map((n) => n.hi.split(' (')[0]).join(', ')} भी आयरन की कमी की ओर इशारा करते हैं। यह आयरन-कमी वाले एनीमिया का आम पैटर्न है, पर पुष्टि और कारण (जैसे भारी माहवारी, खान-पान या अवशोषण की समस्या) डॉक्टर ही पता कर सकते हैं।`),
      });
    } else if (high('mcv')) {
      patterns.push({
        id: 'macrocytic', level: 'attention',
        title: t('Anaemia with large red cells', 'एनीमिया, बड़ी लाल कोशिकाओं के साथ'),
        body: t('Low haemoglobin with a high MCV can go with low vitamin B12 or folate, thyroid problems or alcohol use. Ask your doctor about B12 and folate tests.', 'कम हीमोग्लोबिन के साथ ज़्यादा MCV, विटामिन B12 या फोलेट की कमी, थायरॉइड समस्या या शराब से जुड़ा हो सकता है। डॉक्टर से B12 और फोलेट जाँच के बारे में पूछें।'),
      });
    } else {
      patterns.push({
        id: 'anaemia-unclear', level: 'attention', nfhs: true,
        title: t('Low haemoglobin (anaemia)', 'कम हीमोग्लोबिन (एनीमिया)'),
        body: t(`Your haemoglobin is below the cut-off${sev ? ' (' + sev + ' by WHO cut-offs)' : ''}. The iron-related results available in this report (if any) do not show low iron, so they do not explain why. Ask your doctor which tests to do next.`, `आपका हीमोग्लोबिन सीमा से कम है${sev ? ' (WHO के अनुसार ' + { mild: 'हल्का', moderate: 'मध्यम', severe: 'गंभीर' }[sev] + ')' : ''}। इस रिपोर्ट में उपलब्ध आयरन-संबंधी नतीजे (यदि कोई हों) कम आयरन नहीं दिखाते, इसलिए वे कारण नहीं समझाते। डॉक्टर से पूछें कि आगे कौन सी जाँच करवानी चाहिए।`),
      });
    }
  } else if (by.hb && by.hb.status === 'borderline-low') {
    // Only reachable in pregnancy with the trimester unknown: Hb is between the 2nd-trimester (10.5) and 1st/3rd (11.0) cut-offs.
    const fer = low('ferritin');
    patterns.push({
      id: 'anaemia-undetermined', level: 'attention', nfhs: true,
      title: t('Anaemia cannot be assessed until the trimester is known', 'तिमाही पता होने तक एनीमिया का आकलन नहीं हो सकता'),
      body: t(`Your haemoglobin (${by.hb.value} g/dL) is between the WHO 2024 pregnancy cut-offs: below 11.0 g/dL counts as anaemia in the first and third trimester, but 10.5 g/dL or above does not in the second. Select your trimester above to continue.${fer ? ' Your ferritin is also low, which points to low iron stores whatever the trimester.' : ''} Please discuss this with your obstetrician.`,
        `आपका हीमोग्लोबिन (${by.hb.value} g/dL) WHO 2024 की गर्भावस्था सीमाओं के बीच है: पहली और तीसरी तिमाही में 11.0 g/dL से कम एनीमिया माना जाता है, पर दूसरी तिमाही में 10.5 g/dL या ऊपर नहीं। आगे बढ़ने के लिए ऊपर अपनी तिमाही चुनें।${fer ? ' आपका फेरिटिन भी कम है, जो तिमाही कोई भी हो आयरन भंडार कम होने की ओर इशारा करता है।' : ''} कृपया अपनी स्त्री-रोग विशेषज्ञ से बात करें।`),
    });
  } else if (low('ferritin') && by.hb) {
    patterns.push({
      id: 'iron-no-anaemia', level: 'attention', nfhs: true,
      title: t('Low iron stores, haemoglobin not below the anaemia cut-off', 'आयरन भंडार कम, हीमोग्लोबिन एनीमिया की सीमा से कम नहीं'),
      body: t('Your ferritin is low, which points to iron deficiency, while your haemoglobin is not below the anaemia cut-off. Iron deficiency can cause tiredness and hair fall before anaemia appears. This is worth raising with your doctor.', 'आपका फेरिटिन कम है, जो आयरन की कमी की ओर इशारा करता है, जबकि हीमोग्लोबिन एनीमिया की सीमा से कम नहीं। एनीमिया दिखने से पहले भी आयरन की कमी से थकान और बाल झड़ना हो सकता है। इसे डॉक्टर से ज़रूर पूछें।'),
    });
  } else if (low('ferritin')) {
    const why = ctx.hbIssue === 'unconfirmed' ? 'The haemoglobin readings disagreed and are not confirmed yet' : ctx.hbIssue === 'unreadable' ? 'The haemoglobin line could not be read reliably' : 'No haemoglobin value was provided';
    const whyHi = ctx.hbIssue === 'unconfirmed' ? 'हीमोग्लोबिन की रीडिंग आपस में मेल नहीं खाईं और अभी पुष्टि नहीं हुई' : ctx.hbIssue === 'unreadable' ? 'हीमोग्लोबिन की पंक्ति भरोसे से नहीं पढ़ी जा सकी' : 'हीमोग्लोबिन का मान नहीं दिया गया';
    patterns.push({
      id: 'iron-hb-missing', level: 'attention', nfhs: true,
      title: t('Low iron stores (anaemia cannot be assessed without haemoglobin)', 'आयरन भंडार कम (हीमोग्लोबिन के बिना एनीमिया का आकलन नहीं हो सकता)'),
      body: t(`Your ferritin is low, which points to iron deficiency. ${why}, so this report cannot tell whether you are anaemic. Add or confirm haemoglobin, and ask your doctor.`, `आपका फेरिटिन कम है, जो आयरन की कमी की ओर इशारा करता है। ${whyHi}, इसलिए यह रिपोर्ट नहीं बता सकती कि आपको एनीमिया है या नहीं। हीमोग्लोबिन जोड़ें या पुष्टि करें, और डॉक्टर से पूछें।`),
    });
  }

  // Thyroid
  if (high('tsh')) {
    const ft4 = by.ft4;
    const sub = ft4 && ft4.status === 'normal';
    patterns.push({
      id: 'thyroid-high', level: 'attention',
      title: t('Raised TSH: thyroid may be underactive', 'TSH बढ़ा हुआ: थायरॉइड कम सक्रिय हो सकता है'),
      body: t(`TSH is above range${ft4 ? (sub ? ' while Free T4 is normal, a pattern called subclinical hypothyroidism' : ft4.status.includes('low') ? ' and Free T4 is low, which fits an underactive thyroid' : '') : ''}. Thyroid conditions are more common in women, and can affect energy, weight, periods and fertility. A doctor will decide whether to repeat the test or treat.`,
        `TSH सीमा से ऊपर है${ft4 ? (sub ? ' जबकि Free T4 सामान्य है, इसे सबक्लिनिकल हाइपोथायरॉइडिज़्म कहते हैं' : ft4.status.includes('low') ? ' और Free T4 कम है, जो कम सक्रिय थायरॉइड से मेल खाता है' : '') : ''}। थायरॉइड की समस्याएँ महिलाओं में ज़्यादा आम हैं और ऊर्जा, वज़न, माहवारी और गर्भधारण को प्रभावित कर सकती हैं। जाँच दोहरानी है या इलाज करना है, यह डॉक्टर तय करेंगे।`),
    });
  } else if (low('tsh')) {
    patterns.push({
      id: 'thyroid-low', level: 'attention',
      title: t('Low TSH: thyroid may be overactive', 'TSH कम: थायरॉइड ज़्यादा सक्रिय हो सकता है'),
      body: t('A low TSH can mean an overactive thyroid or too much thyroid medicine. Ask your doctor to check Free T4 and Free T3.', 'कम TSH का मतलब ज़्यादा सक्रिय थायरॉइड या थायरॉइड की दवा ज़्यादा होना हो सकता है। डॉक्टर से Free T4 और Free T3 जाँच के लिए कहें।'),
    });
  }

  // Vitamins
  if (lowish('vitd')) {
    patterns.push({
      id: 'vitd', level: 'watch',
      title: t('Vitamin D below the commonly printed cut-off', 'विटामिन डी आमतौर पर छपी सीमा से कम'),
      body: t('Your vitamin D is below the 20 or 30 ng/mL cut-offs that many labs still print (these come from the 2011 Endocrine Society guideline; current guidance no longer sets one universal target). Low readings are common. Ask your doctor whether you need anything, rather than self-dosing.', 'आपका विटामिन डी उन 20 या 30 ng/mL सीमाओं से कम है जो कई लैब अब भी छापती हैं (ये 2011 की एंडोक्राइन सोसाइटी गाइडलाइन से हैं; मौजूदा मार्गदर्शन में अब कोई एक सार्वभौमिक लक्ष्य नहीं है)। कम रीडिंग आम हैं। खुद से डोज़ लेने के बजाय डॉक्टर से पूछें कि आपको कुछ चाहिए या नहीं।'),
    });
  }
  if (lowish('b12')) {
    patterns.push({
      id: 'b12', level: low('b12') ? 'attention' : 'watch',
      title: t('Low or low-normal vitamin B12', 'विटामिन B12 कम या सीमा पर'),
      body: t('B12 is needed for healthy blood and nerves, and is low in many vegetarians. Ask whether you need treatment or a follow-up test.', 'B12 स्वस्थ खून और नसों के लिए ज़रूरी है और कई शाकाहारियों में कम होता है। डॉक्टर से पूछें कि इलाज या दोबारा जाँच चाहिए या नहीं।'),
    });
  }

  // Sugar
  if (highish('hba1c') || highish('fbs')) {
    const diab = high('hba1c') || high('fbs');
    patterns.push({
      id: 'sugar', level: diab ? 'attention' : 'watch',
      title: diab ? t('Blood sugar in the diabetes range', 'ब्लड शुगर डायबिटीज़ की सीमा में') : t('Blood sugar in the prediabetes range', 'ब्लड शुगर प्रीडायबिटीज़ की सीमा में'),
      body: t(diab ? 'One or more sugar results are in the range used to diagnose diabetes. A diagnosis needs confirmation by repeat testing and a doctor’s assessment, so please book a visit.' : 'Your sugar results are above normal but below the diabetes range. This is a window where food, activity and sleep changes can make a real difference. Discuss a follow-up plan with your doctor.',
        diab ? 'एक या ज़्यादा शुगर रिपोर्ट उस सीमा में हैं जिसमें डायबिटीज़ का निदान होता है। निदान के लिए दोबारा जाँच और डॉक्टर का आकलन चाहिए, कृपया डॉक्टर से मिलें।' : 'आपकी शुगर सामान्य से ऊपर है पर डायबिटीज़ की सीमा से नीचे। यह वह मौका है जब खान-पान, गतिविधि और नींद में बदलाव से सच में फ़र्क़ पड़ सकता है। फॉलो-अप योजना के लिए डॉक्टर से बात करें।'),
    });
  }

  // Lipids / metabolic
  const lipidFlags = [low('hdl'), highish('tg'), highish('chol'), highish('ldl')].filter(Boolean).length;
  if (lipidFlags) {
    patterns.push({
      id: 'lipids', level: 'watch',
      title: t('Cholesterol results to discuss', 'कोलेस्ट्रॉल रिपोर्ट पर बात करें'),
      body: t('One or more cholesterol results are outside the desirable range' + (highish('hba1c') || highish('fbs') ? ', and together with raised sugar this is worth a conversation about metabolic health' : '') + '. Heart risk depends on many things; your doctor can put these numbers in context.', 'एक या ज़्यादा कोलेस्ट्रॉल मान वांछित सीमा से बाहर हैं' + (highish('hba1c') || highish('fbs') ? ', और बढ़ी शुगर के साथ यह मेटाबॉलिक सेहत पर बात करने लायक है' : '') + '। हृदय जोखिम कई बातों पर निर्भर है; डॉक्टर इन मानों को आपके संदर्भ में समझा सकते हैं।'),
    });
  }

  if (profile.pregnant && profile.sex === 'F') {
    const tri = String(profile.trimester || '');
    const known = ['1', '2', '3'].includes(tri);
    const cut = tri === '2' ? '10.5' : '11.0';
    patterns.push({
      id: 'pregnancy', level: 'info',
      title: t('You said you are pregnant', 'आपने बताया कि आप गर्भवती हैं'),
      body: t(known ? `Haemoglobin is judged against the WHO 2024 pregnancy cut-off for your trimester (${cut} g/dL). Many other ranges (thyroid, ferritin, glucose) change in pregnancy and are NOT adjusted here. Please rely on your obstetrician’s interpretation.` : 'Trimester not selected: haemoglobin is judged against 11.0 g/dL (first and third trimester) and values from 10.5 to 10.9 are marked borderline, because the second-trimester cut-off is 10.5 (WHO 2024). Other ranges (thyroid, ferritin, glucose) change in pregnancy and are NOT adjusted here. Please rely on your obstetrician’s interpretation.',
        known ? `हीमोग्लोबिन को आपकी तिमाही के लिए WHO 2024 की गर्भावस्था सीमा (${cut} g/dL) से आँका गया है। थायरॉइड, फेरिटिन, ग्लूकोज़ जैसी कई सीमाएँ गर्भावस्था में बदलती हैं और यहाँ समायोजित नहीं हैं। कृपया अपनी स्त्री-रोग विशेषज्ञ की व्याख्या पर भरोसा करें।` : 'तिमाही नहीं चुनी गई: हीमोग्लोबिन को 11.0 g/dL (पहली और तीसरी तिमाही) से आँका गया है और 10.5 से 10.9 को सीमा पर माना गया है, क्योंकि दूसरी तिमाही की सीमा 10.5 है (WHO 2024)। थायरॉइड, फेरिटिन, ग्लूकोज़ जैसी अन्य सीमाएँ गर्भावस्था में बदलती हैं और यहाँ समायोजित नहीं हैं। कृपया अपनी स्त्री-रोग विशेषज्ञ की व्याख्या पर भरोसा करें।'),
    });
  }

  return { rows, patterns, questions: doctorQuestions(rows, patterns, profile) };
}

export function doctorQuestions(rows, patterns, profile) {
  const q = [];
  const ids = new Set(patterns.map((p) => p.id));
  const flagged = rows.filter((r) => r.status !== 'normal');
  if (ids.has('iron-anaemia') || ids.has('anaemia-unclear') || ids.has('iron-no-anaemia') || ids.has('iron-hb-missing') || ids.has('anaemia-undetermined')) {
    q.push(t('What is causing my low iron or haemoglobin? Should we look at my periods, diet or absorption?', 'मेरे कम आयरन या हीमोग्लोबिन का कारण क्या है? क्या हमें मेरी माहवारी, खान-पान या अवशोषण की जाँच करनी चाहिए?'));
    q.push(t('Which iron treatment is right for me, at what dose, and for how long? When should I repeat the blood test?', 'मेरे लिए कौन सा आयरन इलाज सही है, कितनी मात्रा में और कितने समय के लिए? खून की जाँच दोबारा कब करानी चाहिए?'));
    q.push(t('Which foods or habits help or block iron absorption (for example tea or coffee with meals)?', 'कौन से खाद्य पदार्थ या आदतें आयरन के अवशोषण में मदद या रुकावट करती हैं (जैसे खाने के साथ चाय या कॉफ़ी)?'));
  }
  if (ids.has('macrocytic') || ids.has('b12')) q.push(t('Should I get B12 and folate tested or treated? Could my diet be the reason?', 'क्या मुझे B12 और फोलेट की जाँच या इलाज करवाना चाहिए? क्या मेरा खान-पान इसका कारण हो सकता है?'));
  if (ids.has('thyroid-high') || ids.has('thyroid-low')) {
    q.push(t('Do I need a repeat TSH, Free T4 or thyroid antibody test? Is treatment needed now or can we monitor?', 'क्या मुझे TSH, Free T4 या थायरॉइड एंटीबॉडी की दोबारा जाँच करानी चाहिए? इलाज अभी चाहिए या निगरानी काफ़ी है?'));
    q.push(t('Could my thyroid be affecting my periods, weight or plans for pregnancy?', 'क्या मेरा थायरॉइड मेरी माहवारी, वज़न या गर्भधारण की योजना को प्रभावित कर सकता है?'));
  }
  if (ids.has('vitd')) q.push(t('What vitamin D dose and duration do you advise, and when should I retest?', 'आप विटामिन डी की कितनी मात्रा और कितने समय के लिए सुझाते हैं, और दोबारा जाँच कब करानी चाहिए?'));
  if (ids.has('sugar')) q.push(t('Should I repeat the sugar test or get further tests? What lifestyle changes would help most?', 'क्या मुझे शुगर जाँच दोहरानी या और जाँच करानी चाहिए? कौन से जीवनशैली बदलाव सबसे ज़्यादा मदद करेंगे?'));
  if (ids.has('lipids')) q.push(t('How do my cholesterol numbers fit with my overall heart risk? What target should I aim for?', 'मेरे कोलेस्ट्रॉल के मान मेरे कुल हृदय जोखिम से कैसे जुड़ते हैं? मुझे कौन सा लक्ष्य रखना चाहिए?'));
  if (flagged.length && !q.length) q.push(t('Which of my out-of-range results matter, and which can simply be re-checked later?', 'मेरे सीमा से बाहर के कौन से नतीजे मायने रखते हैं, और कौन से बाद में दोबारा जाँचे जा सकते हैं?'));
  if (!flagged.length) q.push(t('My results look within range. Are there any tests missing that I should have for my age and symptoms?', 'मेरे नतीजे सामान्य सीमा में दिखते हैं। क्या मेरी उम्र और लक्षणों के हिसाब से कोई जाँच छूट गई है?'));
  q.push(t('Do these results explain how I have been feeling (tiredness, hair fall, mood, periods)?', 'क्या ये नतीजे मेरे महसूस होने (थकान, बाल झड़ना, मूड, माहवारी) को समझाते हैं?'));
  q.push(t('Are any of the medicines or supplements I take affecting these results?', 'क्या मेरी ली जा रही दवाइयाँ या सप्लीमेंट इन नतीजों को प्रभावित कर रहे हैं?'));
  return q;
}
