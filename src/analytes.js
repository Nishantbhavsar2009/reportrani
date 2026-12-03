// Catalogue of supported lab tests: aliases for matching, units, plausibility,
// sourced reference bands, and plain-language explanations (English + Hindi).
//
// IMPORTANT: ranges below are generic adult intervals. They are for education only.
// Labs differ; the range printed on the user's own report always takes precedence.

export const SOURCES = {
  who_anaemia: {
    label: 'WHO (2024). Guideline on haemoglobin cutoffs to define anaemia in individuals and populations (pregnancy cut-offs by trimester; non-pregnant adult thresholds as in WHO 2011, WHO/NMH/NHD/MNM/11.1)',
    url: 'https://www.who.int/publications/i/item/9789240088542',
  },
  who_ferritin: {
    label: 'WHO (2020). Guideline on use of ferritin concentrations to assess iron status in individuals and populations',
    url: 'https://www.who.int/publications/i/item/9789240000124',
  },
  medlineplus: {
    label: 'MedlinePlus Lab Tests (US National Library of Medicine): typical adult reference intervals, which vary by lab',
    url: 'https://medlineplus.gov/lab-tests/',
  },
  ada: {
    label: 'American Diabetes Association. Standards of Care in Diabetes: diagnosis and classification of diabetes and prediabetes',
    url: 'https://professional.diabetes.org/standards-of-care',
  },
  endocrine_vitd: {
    label: 'HISTORICAL thresholds (below 20 / 20-29 / 30 and above ng/mL, still printed by many labs): Holick MF et al. (2011), Endocrine Society, J Clin Endocrinol Metab 96(7):1911-1930. The Society\'s 2024 prevention guideline no longer endorses universal sufficiency/insufficiency cut-offs',
    url: 'https://www.endocrine.org/clinical-practice-guidelines/vitamin-d-for-prevention-of-disease',
  },
  nih_b12: {
    label: 'NIH Office of Dietary Supplements. Vitamin B12 fact sheet for health professionals',
    url: 'https://ods.od.nih.gov/factsheets/VitaminB12-HealthProfessional/',
  },
  ata_thyroid: {
    label: 'Garber JR et al. (2012). ATA/AACE guidelines for hypothyroidism in adults. Thyroid 22(12):1200-1235',
    url: 'https://doi.org/10.1089/thy.2012.0205',
  },
  ncep: {
    label: 'NCEP ATP III (2001). Executive summary of the third report. JAMA 285(19):2486-2497',
    url: 'https://doi.org/10.1001/jama.285.19.2486',
  },
  aha_mets: {
    label: 'Grundy SM et al. (2005). Diagnosis and management of the metabolic syndrome (AHA/NHLBI). Circulation 112:2735-2752 (HDL below 50 mg/dL in women)',
    url: 'https://doi.org/10.1161/CIRCULATIONAHA.105.169404',
  },
  nfhs5: {
    label: 'IIPS & ICF (2021). National Family Health Survey (NFHS-5), 2019-21: India. Anaemia among women aged 15-49: 57.0% (PIB summary of key findings)',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1795421',
  },
};

export const NFHS5_FIGURE = '57.0%';

const f = (low, high, extra = {}) => ({ low, high, ...extra });
const t = (en, hi) => ({ en, hi });



// Explicit units control conversion. The unit token is normalised (lower-case, no spaces, no ^ or *, micro -> u)
// before matching. A few explicit OCR-garble variants of the canonical unit are listed (x1073/uL for x10^3/uL,
// mlUuL for mIU/L). ug/L on iron/TIBC is a REAL unit (converted /10) that OCR also produces when it drops the d of ug/dL,
// so it carries an alternative reading and the user is asked to confirm. An absent unit is read as the canonical unit (never guessed from magnitude);
// an unrecognised unit is rejected. First entry of each list is the canonical unit.
const id = (v) => v;
const per = (rx, fn = id, alt = null, cuts = null) => ({ re: rx, f: fn, alt, cuts });
// cuts: [published cut-off in THIS unit, the same cut-off in the canonical unit]. Published SI equivalents are rounded
// (ADA: 100 mg/dL = 5.6 mmol/L, but 5.58 mmol/L converts to 100.5 mg/dL), so a value between the two is ambiguous
// and is refused by the parser rather than classified either way.
const COUNT_PER_UL = /^(\/?(c?u?mm|ul|mm3|cmm)|cells\/(c?u?mm|ul|mm3|cmm))$/;
export const UNITS = {
  hb: [per(/^(g\/?dl|gm\/?dl|gms?%|gm%)$/), per(/^g\/l$/, (v) => v / 10)],
  rbc: [per(/^((million|millions|mill|mil)\/(c?u?mm|ul|mm3|cmm)|x?10(6\/ul|12\/l)|m\/ul)$/)],
  hct: [per(/^(%|percent)$/), per(/^l\/l$/, (v) => v * 100)],
  mcv: [per(/^(fl|um3|u?m3)$/)],
  mch: [per(/^pg$/)],
  mchc: [per(/^(g\/?dl|gm\/?dl|%)$/), per(/^g\/l$/, (v) => v / 10)],
  rdw: [per(/^(%|percent)$/)],
  wbc: [per(/^(x?107?3\/ul|x?109\/l|k\/ul|thou(sand)?\/ul|10e3\/ul)$/), per(COUNT_PER_UL, (v) => v / 1000)],
  plt: [per(/^(x?107?3\/ul|x?109\/l|k\/ul|thou(sand)?\/ul|10e3\/ul)$/), per(COUNT_PER_UL, (v) => v / 1000), per(/^lakhs?(\/(c?u?mm|ul|mm3|cmm))?$/, (v) => v * 100)],
  ferritin: [per(/^(ng\/ml|ug\/l|mcg\/l)$/), per(/^pmol\/l$/, (v) => v / 2.247)],
  iron: [per(/^(ug\/dl|mcg\/dl|ug%)$/), per(/^umol\/l$/, (v) => v * 5.585), per(/^ug\/l$/, (v) => v / 10, id)],
  tibc: [per(/^(ug\/dl|mcg\/dl|ug%)$/), per(/^umol\/l$/, (v) => v * 5.585), per(/^ug\/l$/, (v) => v / 10, id)],
  tsat: [per(/^(%|percent)$/)],
  tsh: [per(/^(miu\/l|uiu\/ml|mu\/l|m[il1]u[\/ul1]?l)$/)], // last form: common OCR garbles of mIU/L
  ft4: [per(/^ng\/dl$/), per(/^(pg\/ml|ng\/l)$/, (v) => v / 10), per(/^pmol\/l$/, (v) => v / 12.87)],
  ft3: [per(/^(pg\/ml|ng\/l)$/), per(/^pmol\/l$/, (v) => v / 1.536), per(/^ng\/dl$/, (v) => v * 10)],
  vitd: [per(/^(ng\/ml|ug\/l)$/), per(/^nmol\/l$/, (v) => v / 2.496, null, [[50, 20], [75, 30]])], // Holick 2011: 20 ng/mL (50 nmol/L), 30 ng/mL (75 nmol/L)
  b12: [per(/^(pg\/ml|ng\/l)$/), per(/^pmol\/l$/, (v) => v * 1.355)],
  hba1c: [per(/^(%|percent)$/), per(/^mmol\/mol$/, (v) => v / 10.929 + 2.15, null, [[39, 5.7], [48, 6.5]])], // ADA: 5.7% (39 mmol/mol), 6.5% (48 mmol/mol)
  fbs: [per(/^(mg\/dl|mg%)$/), per(/^mmol\/l$/, (v) => v * 18.016, null, [[5.6, 100], [7.0, 126]])], // ADA: 100 mg/dL (5.6 mmol/L), 126 mg/dL (7.0 mmol/L)
  chol: [per(/^(mg\/dl|mg%)$/), per(/^mmol\/l$/, (v) => v * 38.67)],
  ldl: [per(/^(mg\/dl|mg%)$/), per(/^mmol\/l$/, (v) => v * 38.67)],
  hdl: [per(/^(mg\/dl|mg%)$/), per(/^mmol\/l$/, (v) => v * 38.67)],
  tg: [per(/^(mg\/dl|mg%)$/), per(/^mmol\/l$/, (v) => v * 88.57)],
};

export function normaliseUnit(u) {
  return String(u || '').toLowerCase().replace(/[\s^*]/g, '').replace(/[µμ]/g, 'u');
}

// Returns the value in the analyte's canonical unit, or null if the unit is not recognised.
export function toCanonical(a, value, unitTok) {
  const d = toCanonicalDetail(a, value, unitTok);
  return d ? d.v : null;
}

// Like toCanonical but also returns `alt` (a second justified reading) when the unit token is ambiguous.
export function toCanonicalDetail(a, value, unitTok) {
  const u = normaliseUnit(unitTok);
  if (!u) return { v: value, alt: null };
  for (const x of a.units) if (x.re.test(u)) return { v: x.f(value), alt: x.alt ? x.alt(value) : null, cuts: x.cuts };
  return null;
}

export const GROUPS = {
  blood: t('Blood count', 'ब्लड काउंट'),
  iron: t('Iron studies', 'आयरन जाँच'),
  thyroid: t('Thyroid', 'थायरॉइड'),
  vitamins: t('Vitamins', 'विटामिन'),
  sugar: t('Blood sugar', 'ब्लड शुगर'),
  lipids: t('Cholesterol', 'कोलेस्ट्रॉल'),
};

// ranges: F = female (non-pregnant adult), M = male. alertLow/alertHigh create a "borderline" band:
//   value < alertLow  -> low        alertLow <= value < low  -> borderline-low
//   value > alertHigh -> high       high < value <= alertHigh -> borderline-high
// With exclusiveHigh the cut-offs are the published "at or above" values and apply to continuous numbers:
//   value >= alertHigh -> high      high <= value < alertHigh -> borderline-high   (e.g. HbA1c >= 6.5, fasting glucose >= 126, >= 5.7 / >= 100 prediabetes range)
export const ANALYTES = [
  {
    id: 'hb', group: 'blood', unit: 'g/dL', plaus: [3, 25], dec: 1,
    name: t('Haemoglobin', 'हीमोग्लोबिन'),
    aliases: ['h(a)?emoglobin', 'hgb', 'hb(?![a-z0-9])'],
    ranges: { F: f(12.0, 15.0), M: f(13.0, 17.0) },
    src: ['who_anaemia', 'medlineplus'],
    units: UNITS.hb,
    what: t('Haemoglobin is the protein in red blood cells that carries oxygen around your body.',
      'हीमोग्लोबिन लाल रक्त कोशिकाओं का वह प्रोटीन है जो शरीर में ऑक्सीजन पहुँचाता है।'),
    lowT: t('Low haemoglobin means anaemia: your blood carries less oxygen. It can cause tiredness, breathlessness, dizziness, pale skin or hair fall. Common reasons include low iron, heavy periods, low B12 or folate, and pregnancy. A doctor needs to find the cause.',
      'कम हीमोग्लोबिन का मतलब एनीमिया (खून की कमी) है: खून कम ऑक्सीजन ले जाता है। इससे थकान, साँस फूलना, चक्कर, पीली त्वचा या बाल झड़ना हो सकता है। आम कारण: आयरन की कमी, भारी माहवारी, B12 या फोलेट की कमी, गर्भावस्था। कारण डॉक्टर ही पता कर सकते हैं।'),
    highT: t('Slightly high haemoglobin can come from dehydration, living at altitude or smoking. If it stays high, a doctor should review it.',
      'थोड़ा ज़्यादा हीमोग्लोबिन पानी की कमी, ऊँचाई पर रहने या धूम्रपान से हो सकता है। लगातार ज़्यादा रहे तो डॉक्टर को दिखाएँ।'),
  },
  {
    id: 'rbc', group: 'blood', unit: 'million/uL', plaus: [1, 9], dec: 2,
    name: t('RBC count (red cells)', 'आरबीसी (लाल रक्त कोशिकाएँ)'),
    aliases: ['total\\s+rbc(\\s+count)?', 'rbc(\\s+count)?', 'red\\s+(blood\\s+)?cell(s)?(\\s+count)?'],
    ranges: { F: f(3.9, 5.1), M: f(4.3, 5.7) },
    src: ['medlineplus'],
    units: UNITS.rbc,
    what: t('The number of red blood cells in a measured volume of blood.', 'खून की एक निश्चित मात्रा में लाल रक्त कोशिकाओं की संख्या।'),
    lowT: t('A low red cell count goes with anaemia. Read it together with haemoglobin and MCV.', 'लाल कोशिकाएँ कम होना एनीमिया से जुड़ा है। इसे हीमोग्लोबिन और MCV के साथ देखें।'),
    highT: t('A high red cell count can be due to dehydration or smoking, and sometimes to other conditions. Ask your doctor.', 'लाल कोशिकाएँ ज़्यादा होना पानी की कमी या धूम्रपान से हो सकता है, कभी-कभी अन्य कारण भी होते हैं। डॉक्टर से पूछें।'),
  },
  {
    id: 'hct', group: 'blood', unit: '%', plaus: [10, 70], dec: 1,
    name: t('Haematocrit (PCV)', 'हेमेटोक्रिट (पीसीवी)'),
    aliases: ['h(a)?ematocrit', 'pcv', 'packed\\s+cell\\s+volume', 'hct'],
    ranges: { F: f(35, 45), M: f(39, 49) },
    src: ['medlineplus'],
    units: UNITS.hct,
    what: t('The share of your blood volume made up of red cells.', 'आपके खून की मात्रा में लाल कोशिकाओं का हिस्सा।'),
    lowT: t('Low haematocrit usually moves together with low haemoglobin (anaemia).', 'कम हेमेटोक्रिट आमतौर पर कम हीमोग्लोबिन (एनीमिया) के साथ चलता है।'),
    highT: t('High haematocrit can be due to dehydration; persistent high values need a doctor’s review.', 'ज़्यादा हेमेटोक्रिट पानी की कमी से हो सकता है; लगातार ज़्यादा रहे तो डॉक्टर को दिखाएँ।'),
  },
  {
    id: 'mcv', group: 'blood', unit: 'fL', plaus: [40, 140], dec: 1,
    name: t('MCV (red cell size)', 'एमसीवी (कोशिका का आकार)'),
    aliases: ['mean\\s+corpuscular\\s+volume', 'mcv'],
    ranges: { F: f(80, 100), M: f(80, 100) },
    src: ['medlineplus'],
    units: UNITS.mcv,
    what: t('The average size of your red blood cells.', 'आपकी लाल रक्त कोशिकाओं का औसत आकार।'),
    lowT: t('Small red cells (low MCV) are typical of iron deficiency, and sometimes of thalassaemia trait. Ferritin helps tell them apart.', 'छोटी लाल कोशिकाएँ (कम MCV) आयरन की कमी में आम हैं, और कभी-कभी थैलेसीमिया ट्रेट में भी। फेरिटिन से फ़र्क़ समझने में मदद मिलती है।'),
    highT: t('Large red cells (high MCV) can point to low B12 or folate, thyroid problems or alcohol use. Ask your doctor.', 'बड़ी लाल कोशिकाएँ (ज़्यादा MCV) B12/फोलेट की कमी, थायरॉइड की समस्या या शराब से जुड़ी हो सकती हैं। डॉक्टर से पूछें।'),
  },
  {
    id: 'mch', group: 'blood', unit: 'pg', plaus: [10, 50], dec: 1,
    name: t('MCH', 'एमसीएच'),
    aliases: ['mean\\s+corpuscular\\s+h(a)?emoglobin(?!\\s+conc)', 'mch(?![a-z])'],
    ranges: { F: f(27, 33), M: f(27, 33) },
    src: ['medlineplus'],
    units: UNITS.mch,
    what: t('The average amount of haemoglobin in each red cell.', 'हर लाल कोशिका में हीमोग्लोबिन की औसत मात्रा।'),
    lowT: t('Low MCH (pale red cells) often goes with iron deficiency.', 'कम MCH (पीली कोशिकाएँ) अक्सर आयरन की कमी के साथ होता है।'),
    highT: t('High MCH often travels with large red cells; see MCV.', 'ज़्यादा MCH अक्सर बड़ी कोशिकाओं के साथ होता है; MCV देखें।'),
  },
  {
    id: 'mchc', group: 'blood', unit: 'g/dL', plaus: [20, 45], dec: 1,
    name: t('MCHC', 'एमसीएचसी'),
    aliases: ['mean\\s+corpuscular\\s+h(a)?emoglobin\\s+conc(entration)?\\.?', 'mchc'],
    ranges: { F: f(32, 36), M: f(32, 36) },
    src: ['medlineplus'],
    units: UNITS.mchc,
    what: t('How concentrated haemoglobin is inside red cells.', 'लाल कोशिकाओं के अंदर हीमोग्लोबिन कितना सघन है।'),
    lowT: t('Low MCHC fits with pale red cells, as in iron deficiency.', 'कम MCHC पीली कोशिकाओं से मेल खाता है, जैसे आयरन की कमी में।'),
    highT: t('High MCHC is uncommon and sometimes a lab artefact. Ask your doctor if it persists.', 'ज़्यादा MCHC कम ही होता है और कभी-कभी लैब की त्रुटि भी। बना रहे तो डॉक्टर से पूछें।'),
  },
  {
    id: 'rdw', group: 'blood', unit: '%', plaus: [8, 30], dec: 1,
    name: t('RDW (size variation)', 'आरडीडब्ल्यू (आकार में अंतर)'),
    aliases: ['rdw(\\s*[-–]?\\s*cv)?', 'red\\s+cell\\s+distribution\\s+width'],
    ranges: { F: f(11.5, 14.5), M: f(11.5, 14.5) },
    src: ['medlineplus'],
    units: UNITS.rdw,
    what: t('How much red cells vary in size.', 'लाल कोशिकाओं के आकार में कितना अंतर है।'),
    lowT: t('A low RDW is usually not a concern.', 'कम RDW आमतौर पर चिंता की बात नहीं है।'),
    highT: t('A high RDW means red cells are uneven in size. It often rises early in iron deficiency.', 'ज़्यादा RDW का मतलब कोशिकाओं के आकार में असमानता है। आयरन की कमी में यह अक्सर शुरू में ही बढ़ जाता है।'),
  },
  {
    id: 'wbc', group: 'blood', unit: 'x10^3/uL', plaus: [0.5, 100], dec: 1,
    name: t('WBC count (white cells)', 'डब्ल्यूबीसी (श्वेत कोशिकाएँ)'),
    aliases: ['total\\s+(leu[ck]o?cyte|wbc)(\\s+count)?', 'wbc(\\s+count)?', 'white\\s+(blood\\s+)?cell(s)?(\\s+count)?', 'tlc'],
    ranges: { F: f(4.0, 11.0), M: f(4.0, 11.0) },
    src: ['medlineplus'],
    units: UNITS.wbc,
    what: t('White blood cells fight infection.', 'श्वेत रक्त कोशिकाएँ संक्रमण से लड़ती हैं।'),
    lowT: t('A low white count has many possible causes (infections, medicines, nutrition). Ask your doctor.', 'श्वेत कोशिकाएँ कम होने के कई कारण हो सकते हैं (संक्रमण, दवाइयाँ, पोषण)। डॉक्टर से पूछें।'),
    highT: t('A high white count often means your body is fighting an infection or inflammation.', 'श्वेत कोशिकाएँ ज़्यादा होना अक्सर संक्रमण या सूजन का संकेत है।'),
  },
  {
    id: 'plt', group: 'blood', unit: 'x10^3/uL', plaus: [10, 1500], dec: 0,
    name: t('Platelets', 'प्लेटलेट्स'),
    aliases: ['platelet(s)?(\\s+count)?', 'plt'],
    ranges: { F: f(150, 450), M: f(150, 450) },
    src: ['medlineplus'],
    units: UNITS.plt,
    what: t('Platelets help your blood to clot.', 'प्लेटलेट्स खून जमाने में मदद करती हैं।'),
    lowT: t('Low platelets can cause easy bruising or bleeding. Ask your doctor soon, especially if you are bleeding.', 'कम प्लेटलेट्स से आसानी से नील पड़ना या खून बहना हो सकता है। डॉक्टर से जल्द पूछें, खासकर अगर खून बह रहा हो।'),
    highT: t('High platelets can occur with iron deficiency or inflammation. Ask your doctor.', 'ज़्यादा प्लेटलेट्स आयरन की कमी या सूजन में हो सकती हैं। डॉक्टर से पूछें।'),
  },
  {
    id: 'ferritin', group: 'iron', unit: 'ng/mL', plaus: [0.5, 5000], dec: 1,
    name: t('Ferritin (iron stores)', 'फेरिटिन (आयरन भंडार)'),
    aliases: ['(serum\\s+)?ferritin'],
    ranges: { F: f(30, 150, { alertLow: 15 }), M: f(30, 400, { alertLow: 15 }) },
    src: ['who_ferritin', 'medlineplus'],
    units: UNITS.ferritin,
    what: t('Ferritin shows how much iron your body has stored. It is usually the first iron marker to drop.', 'फेरिटिन बताता है कि शरीर में कितना आयरन जमा है। आयरन की कमी में यह सबसे पहले गिरता है।'),
    lowT: t('Low ferritin means your iron stores are low (iron deficiency), even before anaemia shows up. Tiredness, hair fall and brittle nails can go with it. Your doctor will look for the cause (diet, heavy periods, absorption) and advise on treatment.', 'कम फेरिटिन का मतलब है कि आयरन का भंडार कम है (आयरन की कमी), एनीमिया दिखने से पहले भी। थकान, बाल झड़ना और कमज़ोर नाखून साथ हो सकते हैं। डॉक्टर कारण (खान-पान, भारी माहवारी, अवशोषण) देखकर इलाज बताएँगे।'),
    highT: t('Ferritin also rises with infection, inflammation, fatty liver or alcohol, so a high value does not always mean extra iron. Ask your doctor.', 'संक्रमण, सूजन, फैटी लिवर या शराब से भी फेरिटिन बढ़ता है, इसलिए ज़्यादा मान का मतलब हमेशा ज़्यादा आयरन नहीं होता। डॉक्टर से पूछें।'),
    borderlineLowNote: t('Between 15 and 30 µg/L iron stores may already be low-normal; some doctors treat this range as low, particularly if you have symptoms.', '15 से 30 µg/L के बीच आयरन भंडार पहले से कम हो सकता है; लक्षण हों तो कई डॉक्टर इसे कम मानते हैं।'),
  },
  {
    id: 'iron', group: 'iron', unit: 'ug/dL', plaus: [5, 600], dec: 0,
    name: t('Serum iron', 'सीरम आयरन'),
    aliases: ['(serum\\s+)?iron(?=\\s*(,\\s*serum)?\\s*[:=]?\\s*(\\(|\\[|[<>]?\\d|\\s|$)|,\\s*(u|mc)g(\\/|%)|,\\s*umol\\/)(?!\\s+(binding|sat|stor|defic|studies|profile))'],
    ranges: { F: f(40, 150), M: f(65, 175) },
    src: ['medlineplus'],
    units: UNITS.iron,
    what: t('The amount of iron circulating in your blood right now. It changes through the day and with meals.', 'अभी खून में घूम रहे आयरन की मात्रा। यह दिन भर और खाने के साथ बदलती रहती है।'),
    lowT: t('Low serum iron supports iron deficiency, but is best read with ferritin and TIBC.', 'कम सीरम आयरन आयरन की कमी की ओर इशारा करता है, पर इसे फेरिटिन और TIBC के साथ देखना बेहतर है।'),
    highT: t('High serum iron can follow iron tablets taken shortly before the test. Ask your doctor.', 'टेस्ट से ठीक पहले आयरन की गोली लेने से यह ज़्यादा आ सकता है। डॉक्टर से पूछें।'),
  },
  {
    id: 'tibc', group: 'iron', unit: 'ug/dL', plaus: [50, 900], dec: 0,
    name: t('TIBC', 'टीआईबीसी'),
    aliases: ['total\\s+iron\\s+binding\\s+capacity', 'iron\\s+binding\\s+capacity', 'tibc'],
    ranges: { F: f(250, 450), M: f(250, 450) },
    src: ['medlineplus'],
    units: UNITS.tibc,
    what: t('TIBC measures how much iron your blood proteins could carry. It rises when the body is short of iron.', 'TIBC बताता है कि खून के प्रोटीन कितना आयरन ले जा सकते हैं। शरीर में आयरन कम होने पर यह बढ़ता है।'),
    lowT: t('A low TIBC can occur with inflammation or low protein. Ask your doctor.', 'कम TIBC सूजन या कम प्रोटीन में हो सकता है। डॉक्टर से पूछें।'),
    highT: t('A high TIBC fits with iron deficiency.', 'ज़्यादा TIBC आयरन की कमी से मेल खाता है।'),
  },
  {
    id: 'tsat', group: 'iron', unit: '%', plaus: [1, 100], dec: 1,
    name: t('Transferrin saturation', 'ट्रांसफ़रिन सैचुरेशन'),
    // Saturation alone can mean oxygen saturation: only explicit iron names or TSAT identify this assay.
    aliases: ['transferrin\\s+saturation\\b', 'iron\\s+saturation\\b', 'tsat(?![a-z0-9])'],
    ranges: { F: f(20, 50), M: f(20, 50) },
    src: ['medlineplus'],
    units: UNITS.tsat,
    what: t('The percentage of your iron-carrying protein that is actually loaded with iron.', 'आयरन ले जाने वाले प्रोटीन का कितना प्रतिशत असल में आयरन से भरा है।'),
    lowT: t('Low saturation supports iron deficiency.', 'कम सैचुरेशन आयरन की कमी की ओर इशारा करता है।'),
    highT: t('High saturation needs a doctor’s review.', 'ज़्यादा सैचुरेशन पर डॉक्टर की राय लें।'),
  },
  {
    id: 'tsh', group: 'thyroid', unit: 'mIU/L', plaus: [0.001, 150], dec: 2,
    name: t('TSH (thyroid stimulating hormone)', 'टीएसएच (थायरॉइड हार्मोन)'),
    aliases: ['tsh(\\s*(3rd\\s+generation|ultra\\s*sensitive|ultrasensitive))?', 'thyroid\\s+stimulating\\s+hormone', 'thyrotropin'],
    ranges: { F: f(0.4, 4.0), M: f(0.4, 4.0) },
    src: ['ata_thyroid', 'medlineplus'],
    units: UNITS.tsh,
    what: t('TSH is the signal your brain sends to your thyroid. When the thyroid is underactive, TSH goes up.', 'TSH वह संकेत है जो दिमाग थायरॉइड को भेजता है। थायरॉइड कम काम करे तो TSH बढ़ जाता है।'),
    lowT: t('A low TSH can mean an overactive thyroid (or too much thyroid medicine). Ask your doctor, and look at Free T4/T3.', 'कम TSH का मतलब थायरॉइड ज़्यादा सक्रिय होना (या थायरॉइड की दवा ज़्यादा होना) हो सकता है। डॉक्टर से पूछें और Free T4/T3 देखें।'),
    highT: t('A high TSH suggests an underactive thyroid (hypothyroidism), which is more common in women. It can bring tiredness, weight gain, feeling cold, constipation, irregular periods or hair fall. Your doctor will confirm with Free T4 and symptoms.', 'ज़्यादा TSH कम सक्रिय थायरॉइड (हाइपोथायरॉइडिज़्म) का संकेत है, जो महिलाओं में ज़्यादा आम है। इससे थकान, वज़न बढ़ना, ठंड लगना, कब्ज़, अनियमित माहवारी या बाल झड़ना हो सकता है। डॉक्टर Free T4 और लक्षणों से पुष्टि करेंगे।'),
  },
  {
    id: 'ft4', group: 'thyroid', unit: 'ng/dL', plaus: [0.05, 10], dec: 2,
    name: t('Free T4', 'फ्री टी4'),
    aliases: ['free\\s+(thyroxine|t4)(\\s*\\(ft4\\))?', 'ft4', 't4\\s*[,-]?\\s*free'],
    ranges: { F: f(0.8, 1.8), M: f(0.8, 1.8) },
    src: ['medlineplus'],
    units: UNITS.ft4,
    what: t('Free T4 is the active thyroid hormone circulating in your blood.', 'Free T4 खून में घूम रहा सक्रिय थायरॉइड हार्मोन है।'),
    lowT: t('Low Free T4 together with high TSH points to an underactive thyroid.', 'कम Free T4 के साथ ज़्यादा TSH कम सक्रिय थायरॉइड की ओर इशारा करता है।'),
    highT: t('High Free T4 together with low TSH points to an overactive thyroid.', 'ज़्यादा Free T4 के साथ कम TSH ज़्यादा सक्रिय थायरॉइड की ओर इशारा करता है।'),
  },
  {
    id: 'ft3', group: 'thyroid', unit: 'pg/mL', plaus: [0.3, 30], dec: 2,
    name: t('Free T3', 'फ्री टी3'),
    aliases: ['free\\s+(triiodothyronine|t3)(\\s*\\(ft3\\))?', 'ft3', 't3\\s*[,-]?\\s*free'],
    ranges: { F: f(2.3, 4.2), M: f(2.3, 4.2) },
    src: ['medlineplus'],
    units: UNITS.ft3,
    what: t('Free T3 is another active thyroid hormone.', 'Free T3 एक और सक्रिय थायरॉइड हार्मोन है।'),
    lowT: t('Low Free T3 can occur with an underactive thyroid or with illness.', 'कम Free T3 कम सक्रिय थायरॉइड या बीमारी में हो सकता है।'),
    highT: t('High Free T3 can point to an overactive thyroid; read with TSH.', 'ज़्यादा Free T3 ज़्यादा सक्रिय थायरॉइड की ओर इशारा कर सकता है; TSH के साथ देखें।'),
  },
  {
    id: 'vitd', group: 'vitamins', unit: 'ng/mL', plaus: [1, 300], dec: 1,
    name: t('Vitamin D (25-OH)', 'विटामिन डी (25-OH)'),
    aliases: ['(total\\s+)?vit(amin)?\\.?\\s*d(\\s*[-,]?\\s*(total|25[-\\s]*(oh|hydroxy)[a-z\\s]*))?', '25[-\\s]*(oh|hydroxy)[a-z\\s]*vit(amin)?\\.?\\s*d', '25[-\\s]*hydroxy\\s*(cholecalciferol)?'],
    ranges: { F: f(30, 100, { alertLow: 20 }), M: f(30, 100, { alertLow: 20 }) },
    src: ['endocrine_vitd'],
    units: UNITS.vitd,
    what: t('Vitamin D helps your body absorb calcium and keeps bones and muscles strong.', 'विटामिन डी शरीर को कैल्शियम सोखने में मदद करता है और हड्डियों व मांसपेशियों को मज़बूत रखता है।'),
    lowT: t('Low vitamin D readings are common in India. A low level can go with bone and muscle aches and tiredness, and over time weaker bones, which matters for women’s long-term bone health. Your doctor will advise sunlight, food and a supplement dose.', 'भारत में विटामिन डी का कम स्तर आम है। इसके साथ हड्डी-मांसपेशियों में दर्द और थकान हो सकती है, और लंबे समय में हड्डियाँ कमज़ोर हो सकती हैं, जो महिलाओं की हड्डियों की सेहत के लिए अहम है। डॉक्टर धूप, खान-पान और सप्लीमेंट की मात्रा बताएँगे।'),
    highT: t('Very high vitamin D usually comes from too many supplements and can raise blood calcium. Tell your doctor what you take.', 'बहुत ज़्यादा विटामिन डी आमतौर पर ज़्यादा सप्लीमेंट से होता है और खून में कैल्शियम बढ़ा सकता है। डॉक्टर को बताएँ कि आप क्या ले रही हैं।'),
    borderlineLowNote: t('20 to 30 ng/mL was called “insufficient” in the Endocrine Society’s 2011 guideline. That universal cut-off is historical (the Society’s 2024 guideline dropped it) and some bodies consider 20 ng/mL and above adequate. Many labs still print 30. Ask your doctor which target applies to you.', '20 से 30 ng/mL को एंडोक्राइन सोसाइटी की 2011 गाइडलाइन में “अपर्याप्त” कहा गया था। यह सार्वभौमिक सीमा अब ऐतिहासिक है (2024 की गाइडलाइन में हटा दी गई) और कुछ संस्थाएँ 20 या ऊपर को पर्याप्त मानती हैं। कई लैब अब भी 30 छापती हैं। डॉक्टर से पूछें कि आपके लिए कौन सा लक्ष्य सही है।'),
  },
  {
    id: 'b12', group: 'vitamins', unit: 'pg/mL', plaus: [20, 5000], dec: 0,
    name: t('Vitamin B12', 'विटामिन बी12'),
    aliases: ['(serum\\s+)?vit(amin)?\\.?\\s*b[-\\s]?12', 'cobalamin', 'cyanocobalamin'],
    ranges: { F: f(300, 900, { alertLow: 200 }), M: f(300, 900, { alertLow: 200 }) },
    src: ['nih_b12', 'medlineplus'],
    units: UNITS.b12,
    what: t('Vitamin B12 is needed to make healthy red blood cells and for nerves to work well.', 'विटामिन B12 स्वस्थ लाल रक्त कोशिकाएँ बनाने और नसों के सही काम के लिए ज़रूरी है।'),
    lowT: t('Low B12 can cause anaemia, tiredness, tingling in hands and feet and memory problems. It is common in vegetarians and vegans. Your doctor will advise tablets or injections.', 'कम B12 से एनीमिया, थकान, हाथ-पैरों में झनझनाहट और याददाश्त की समस्या हो सकती है। शाकाहारियों में यह आम है। डॉक्टर गोलियाँ या इंजेक्शन बताएँगे।'),
    highT: t('A high B12 is often from supplements or injections. Tell your doctor if you did not take any.', 'ज़्यादा B12 अक्सर सप्लीमेंट या इंजेक्शन से होता है। अगर आपने कुछ नहीं लिया तो डॉक्टर को बताएँ।'),
    borderlineLowNote: t('Between 200 and 300 pg/mL is a grey zone: some people still have a deficiency. A doctor may check further if you have symptoms.', '200 से 300 pg/mL एक धुँधला क्षेत्र है: कुछ लोगों में कमी फिर भी हो सकती है। लक्षण हों तो डॉक्टर आगे जाँच कर सकते हैं।'),
  },
  {
    id: 'hba1c', group: 'sugar', unit: '%', plaus: [3, 20], dec: 1,
    name: t('HbA1c (3-month sugar)', 'HbA1c (3 महीने की शुगर)'),
    aliases: ['glyc(o)?(sylated|ated)\\s+(h(a)?emoglobin|hb)(\\s*a1c)?', 'h(a)?emoglobin\\s+a1c', 'hba1c', 'hb\\s*a1c', 'a1c'],
    ranges: { F: f(0, 5.7, { alertHigh: 6.5, exclusiveHigh: true }), M: f(0, 5.7, { alertHigh: 6.5, exclusiveHigh: true }) },
    src: ['ada'],
    units: UNITS.hba1c,
    what: t('HbA1c reflects your average blood sugar over the last 2 to 3 months.', 'HbA1c पिछले 2-3 महीनों की औसत ब्लड शुगर दर्शाता है।'),
    lowT: t('A low HbA1c is usually not a concern, but can occur with some types of anaemia.', 'कम HbA1c आमतौर पर चिंता की बात नहीं है, पर कुछ तरह के एनीमिया में हो सकता है।'),
    highT: t('A raised HbA1c means blood sugar has been higher than ideal. 5.7% up to below 6.5% is the prediabetes range and 6.5% or more is in the diabetes range. This is a result to discuss with your doctor, who will confirm with repeat tests.', 'HbA1c बढ़ा होने का मतलब है कि शुगर आदर्श से ज़्यादा रही है। 5.7% से 6.5% से कम प्रीडायबिटीज़ की सीमा है और 6.5% या ज़्यादा डायबिटीज़ की सीमा। इस पर डॉक्टर से बात करें; वे दोबारा जाँच से पुष्टि करेंगे।'),
    borderlineHighNote: t('5.7% up to below 6.5% is the prediabetes range (ADA). Food, activity and sleep changes can help; your doctor will guide you.', '5.7% से 6.5% से कम प्रीडायबिटीज़ की सीमा है (ADA)। खान-पान, गतिविधि और नींद में बदलाव से मदद मिल सकती है; डॉक्टर मार्गदर्शन करेंगे।'),
  },
  {
    id: 'fbs', group: 'sugar', unit: 'mg/dL', plaus: [20, 700], dec: 0,
    name: t('Fasting glucose', 'फास्टिंग ग्लूकोज़'),
    aliases: ['(fasting\\s+((blood|plasma|serum)\\s+)?(glucose|sugar)|fbs|fbg|fpg|(plasma\\s+)?glucose\\s*[-,]?\\s*fasting|blood\\s+sugar\\s*[-,]?\\s*fasting)'],
    ranges: { F: f(70, 100, { alertHigh: 126, exclusiveHigh: true }), M: f(70, 100, { alertHigh: 126, exclusiveHigh: true }) },
    src: ['ada'],
    units: UNITS.fbs,
    what: t('Blood sugar after at least 8 hours without food.', 'कम से कम 8 घंटे खाली पेट रहने के बाद की ब्लड शुगर।'),
    lowT: t('A low fasting glucose can cause shakiness, sweating or dizziness. Ask your doctor, especially if you take diabetes medicine.', 'कम फास्टिंग शुगर से कंपकंपी, पसीना या चक्कर आ सकते हैं। डॉक्टर से पूछें, खासकर अगर आप डायबिटीज़ की दवा लेती हैं।'),
    highT: t('Fasting glucose of 100 up to below 126 mg/dL is the prediabetes range; 126 or more on repeat tests is the diabetes range. Discuss with your doctor.', 'फास्टिंग ग्लूकोज़ 100 से 126 mg/dL से कम प्रीडायबिटीज़ की सीमा है; दोबारा जाँच में 126 या ज़्यादा डायबिटीज़ की सीमा है। डॉक्टर से बात करें।'),
    borderlineHighNote: t('100 up to below 126 mg/dL is the prediabetes range (ADA). One reading is not a diagnosis; your doctor may repeat it.', '100 से 126 mg/dL से कम प्रीडायबिटीज़ की सीमा है (ADA)। एक रीडिंग निदान नहीं है; डॉक्टर दोबारा जाँच कर सकते हैं।'),
  },
  {
    id: 'chol', group: 'lipids', unit: 'mg/dL', plaus: [50, 600], dec: 0,
    name: t('Total cholesterol', 'कुल कोलेस्ट्रॉल'),
    aliases: ['total\\s+cholesterol', 'cholesterol\\s*[-,]?\\s*total', 'serum\\s+cholesterol', 'cholesterol(?!\\s*[-,]?\\s*(hdl|ldl|vldl))'],
    ranges: { F: f(0, 200, { alertHigh: 240, exclusiveHigh: true }), M: f(0, 200, { alertHigh: 240, exclusiveHigh: true }) },
    src: ['ncep'],
    units: UNITS.chol,
    what: t('The total amount of cholesterol (a blood fat) in your blood.', 'आपके खून में कोलेस्ट्रॉल (खून की चर्बी) की कुल मात्रा।'),
    lowT: t('Very low cholesterol is uncommon; ask your doctor if it is far below range.', 'बहुत कम कोलेस्ट्रॉल कम ही होता है; बहुत कम हो तो डॉक्टर से पूछें।'),
    highT: t('High cholesterol raises long-term heart risk. Food, activity and sometimes medicine can bring it down; ask your doctor about your overall risk.', 'ज़्यादा कोलेस्ट्रॉल से लंबे समय में हृदय रोग का जोखिम बढ़ता है। खान-पान, गतिविधि और कभी-कभी दवा से यह घट सकता है; अपने कुल जोखिम के बारे में डॉक्टर से पूछें।'),
  },
  {
    id: 'ldl', group: 'lipids', unit: 'mg/dL', plaus: [10, 400], dec: 0,
    name: t('LDL cholesterol (“bad”)', 'एलडीएल कोलेस्ट्रॉल (“खराब”)'),
    aliases: ['ldl(\\s*[-,]?\\s*(cholesterol|chol\\.?|direct|calculated))?', 'cholesterol\\s*[-,]?\\s*ldl', 'low\\s+density\\s+lipoprotein'],
    ranges: { F: f(0, 130, { alertHigh: 160, exclusiveHigh: true }), M: f(0, 130, { alertHigh: 160, exclusiveHigh: true }) },
    src: ['ncep'],
    units: UNITS.ldl,
    what: t('LDL is the cholesterol that can build up in artery walls.', 'LDL वह कोलेस्ट्रॉल है जो धमनियों की दीवारों में जम सकता है।'),
    lowT: t('Low LDL is generally good.', 'कम LDL आमतौर पर अच्छा है।'),
    highT: t('High LDL raises long-term heart risk. Ask your doctor what target suits you.', 'ज़्यादा LDL से लंबे समय में हृदय रोग का जोखिम बढ़ता है। डॉक्टर से पूछें कि आपके लिए कौन सा लक्ष्य सही है।'),
  },
  {
    id: 'hdl', group: 'lipids', unit: 'mg/dL', plaus: [5, 150], dec: 0,
    name: t('HDL cholesterol (“good”)', 'एचडीएल कोलेस्ट्रॉल (“अच्छा”)'),
    aliases: ['hdl(\\s*[-,]?\\s*(cholesterol|chol\\.?|direct))?', 'cholesterol\\s*[-,]?\\s*hdl', 'high\\s+density\\s+lipoprotein'],
    ranges: { F: f(50, 400), M: f(40, 400) },
    src: ['aha_mets'],
    units: UNITS.hdl,
    what: t('HDL helps clear cholesterol from your blood. Higher is better.', 'HDL खून से कोलेस्ट्रॉल हटाने में मदद करता है। ज़्यादा होना बेहतर है।'),
    lowT: t('Low HDL (below 50 mg/dL in women) adds to heart and metabolic risk. Activity, not smoking and healthy fats help; ask your doctor.', 'कम HDL (महिलाओं में 50 mg/dL से कम) हृदय और मेटाबॉलिक जोखिम बढ़ाता है। व्यायाम, धूम्रपान न करना और सेहतमंद वसा मदद करते हैं; डॉक्टर से पूछें।'),
    highT: t('High HDL is generally good.', 'ज़्यादा HDL आमतौर पर अच्छा है।'),
  },
  {
    id: 'tg', group: 'lipids', unit: 'mg/dL', plaus: [10, 3000], dec: 0,
    name: t('Triglycerides', 'ट्राइग्लिसराइड्स'),
    aliases: ['triglyceride(s)?', 'tg(?![a-z])'],
    ranges: { F: f(0, 150, { alertHigh: 200, exclusiveHigh: true }), M: f(0, 150, { alertHigh: 200, exclusiveHigh: true }) },
    src: ['ncep'],
    units: UNITS.tg,
    what: t('Triglycerides are another blood fat, raised by sugar, refined carbs, alcohol and being overweight.', 'ट्राइग्लिसराइड्स खून की एक और चर्बी है, जो चीनी, रिफाइंड कार्ब, शराब और मोटापे से बढ़ती है।'),
    lowT: t('Low triglycerides are generally not a concern.', 'कम ट्राइग्लिसराइड्स आमतौर पर चिंता की बात नहीं हैं।'),
    highT: t('High triglycerides add to heart and metabolic risk and often come with high sugar and low HDL. Ask your doctor.', 'ज़्यादा ट्राइग्लिसराइड्स हृदय और मेटाबॉलिक जोखिम बढ़ाते हैं और अक्सर ज़्यादा शुगर व कम HDL के साथ आते हैं। डॉक्टर से पूछें।'),
  },
];

export const ANALYTE_BY_ID = Object.fromEntries(ANALYTES.map((a) => [a.id, a]));

// Compile alias regexes once.
for (const a of ANALYTES) a._re = a.aliases.map((s) => new RegExp('(?<![a-z0-9])(?:' + s + ')(?![a-z0-9]{3,})', 'i'));
