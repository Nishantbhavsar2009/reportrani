import { ANALYTES, GROUPS, SOURCES, NFHS5_FIGURE } from './analytes.js';
import { parseReport, manualItems, parseStrictNumber } from './parser.js';
import { analyse } from './analyze.js';
import { SAMPLES } from './samples.js';
import { formatLabRange } from './lab-range.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const UI = {
  en: {
    h1: 'Understand your blood report. Privately.',
    lead: 'Photograph or upload a lab report. ReportRani reads it on your device, flags each value against cited reference ranges, explains it in plain English and Hindi, and suggests questions to ask your doctor. Nothing is uploaded.',
    priv: 'Runs on your device. Nothing uploaded.',
    sex: 'Reference ranges for', F: 'Female', M: 'Male', preg: 'I am pregnant',
    tri: 'Trimester', triNone: 'Select', tri1: '1st', tri2: '2nd', tri3: '3rd',
    checked: (f, n) => `Checked ${n} supported tests; found ${f}.`, notFound: 'Supported tests not found in this report:', rejHead: 'Lines recognised but NOT used:', recov: 'Other readings of tests that were recovered from the second pass (not used)',
    unmatchedHead: 'Other lines with numbers that ReportRani does not interpret (not assessed):', notFull: 'This is not an assessment of your whole report: only the supported tests listed here were checked.',
    confHead: 'Please confirm these numbers before we interpret them', confBody: 'The readings, units or printed range need checking, so we will not guess. Pick the number that matches your report, or type the right number in the unit shown.', confOther: 'Other value:', confGo: 'Confirm and explain',
    confInvalid: (lo, hi, unit) => `Enter a number from ${lo} to ${hi} ${unit}. This reading remains unconfirmed.`,
    typedErr: 'Please fix these entries:', typed: 'typed by you', confirmed: 'confirmed by you',
    sevNone: '', readFrom: 'Read from your report as',
    verify: 'Check every number below against your paper report. Educational only, not medical advice or a diagnosis.', discMore: 'Full disclaimer', yourImage: 'Your report image (stays on this device)',
    step: 'Step 1: add your report',
    tabUp: 'Upload or photo', tabSample: 'Try a sample', tabManual: 'Type values',
    dropBig: 'Tap to choose a photo or screenshot of your report', dropSmall: 'JPG or PNG. Or drag it here. It stays in this browser tab.',
    cam: 'Take a photo with camera',
    sampleNote: 'These are SYNTHETIC reports with fictional patients and invented numbers, made for testing. They go through the same real OCR pipeline as a photo.',
    syn: 'SYNTHETIC',
    manualNote: 'Enter only the values you have; leave the rest blank. Use the units shown.',
    manualGo: 'Explain my values',
    sem: 'Optional AI boost: use a small in-browser language model (MiniLM, about 25 MB one-time download) to recognise unusual test names. Your report text is never uploaded.',
    ocrLoad: 'Loading reader...', ocrRead: 'Reading your report', analysing: 'Analysing...', semLoad: 'Downloading small language model (one time)...',
    noneFound: 'I could not find any known test values. Try a sharper, straight-on photo, edit the text below, or use "Type values".',
    errOcr: 'Could not read that image. Try another photo, or type your values.',
    resTitle: 'Your results', found: (n) => `${n} values found`,
    normal: 'In range', watch: 'Borderline', out: 'Out of range',
    patterns: 'Patterns worth discussing with your doctor', none: 'No specific patterns flagged from the values found.',
    nfhs: `Context: in India, NFHS-5 (2019-21) found ${NFHS5_FIGURE} of women aged 15-49 were anaemic. It is common and treatable, and worth checking properly.`,
    allValues: 'All values', questions: 'Questions to ask your doctor', range: 'Reference', yourLab: 'Your lab prints',
    labDiff: (l, o) => `Your lab's printed range marks this as ${l}, while our generic cited range says ${o}. Labs differ in method, so go by your lab's range and your doctor.`,
    ocrText: 'What the reader saw (edit if a number is wrong, then re-analyse)', reanalyse: 'Re-analyse', unread: 'Could not read reliably (skipped):',
    sources: 'Sources for reference ranges', print: 'Save / print as PDF', clear: 'Clear and start over',
    disc: 'ReportRani is an educational tool, not medical advice and not a diagnosis. Reference ranges are generic adult values and your lab may use different ones. OCR can misread numbers: check every value against your report. Always talk to a doctor or qualified health professional about your results. If you feel very unwell, seek care now.',
    ai: 'Built with Claude Code and Codex; the team reviewed, directed and tested all code.',
    low: 'Low', high: 'High', 'borderline-low': 'Borderline low', 'borderline-high': 'Borderline high', normalS: 'In range',
    mild: 'mild', moderate: 'moderate', severe: 'severe', sevLbl: 'Anaemia severity (WHO)',
    privDetail: 'The OCR engine, its language data and all analysis run in this page. No report image or text is sent anywhere.',
    semFound: (n) => `AI matched ${n} unusual test name(s).`,
    demo: 'See it work on a sample report',
    demoNote: 'One tap. A synthetic report (fictional patient) goes through the same on-device reader as your photo. The first run downloads the reader once.',
    howTitle: 'How the AI works, and when it pauses',
    how1t: 'It reads on your device. ', how1: 'Tesseract OCR, a neural-network text reader, runs inside this page and reads the image twice with two different image treatments. Nothing is uploaded.',
    how2t: 'It checks against cited ranges. ', how2: 'Transparent rules match each number and its unit to published adult ranges (WHO, ADA, NIH and others) and look for patterns worth raising, such as low haemoglobin with low ferritin.',
    how3t: 'It pauses when unsure. ', how3: 'Conflicting readings and supported ambiguous units need your confirmation. Lines with unknown units, implausible numbers or multiple measurements are not interpreted; edit the reader text and re-analyse. Health explanations follow fixed rules, not a chatbot.',
    jumpQ: 'Jump to questions for your doctor',
    details: 'Details: what was checked and what the reader saw',
    verifyTitle: 'Check these values first', verifyHelp: 'These accepted values are used below. Compare the number and unit with your report before reading the explanation.',
    imageFull: 'Open image at full size', firstQuestion: 'A question to start with',
  },
  hi: {
    h1: 'अपनी ब्लड रिपोर्ट समझें। निजी तौर पर।',
    lead: 'लैब रिपोर्ट की फ़ोटो लें या अपलोड करें। ReportRani उसे आपके डिवाइस पर ही पढ़ता है, हर मान को स्रोत-सहित सामान्य सीमाओं से मिलाता है, सरल हिंदी और अंग्रेज़ी में समझाता है और डॉक्टर से पूछने के सवाल सुझाता है। कुछ भी अपलोड नहीं होता।',
    priv: 'आपके डिवाइस पर चलता है। कुछ अपलोड नहीं।',
    sex: 'सामान्य सीमाएँ किसके लिए', F: 'महिला', M: 'पुरुष', preg: 'मैं गर्भवती हूँ',
    tri: 'तिमाही', triNone: 'चुनें', tri1: 'पहली', tri2: 'दूसरी', tri3: 'तीसरी',
    checked: (f, n) => `${n} समर्थित टेस्ट जाँचे गए; ${f} मिले।`, notFound: 'इस रिपोर्ट में नहीं मिले समर्थित टेस्ट:', rejHead: 'पहचानी गईं पर इस्तेमाल नहीं की गईं पंक्तियाँ:', recov: 'दूसरे पास से सुधारे गए टेस्ट की अन्य रीडिंग (इस्तेमाल नहीं)',
    unmatchedHead: 'अन्य पंक्तियाँ जिनमें संख्याएँ हैं पर ReportRani उनकी व्याख्या नहीं करता (आँकी नहीं गईं):', notFull: 'यह आपकी पूरी रिपोर्ट का आकलन नहीं है: केवल यहाँ सूचीबद्ध समर्थित टेस्ट जाँचे गए हैं।',
    confHead: 'व्याख्या से पहले कृपया ये संख्याएँ पक्की करें', confBody: 'रीडिंग, यूनिट या छपी सीमा की जाँच चाहिए, इसलिए हम अंदाज़ा नहीं लगाएँगे। जो संख्या आपकी रिपोर्ट से मिले उसे चुनें, या दिखाई गई यूनिट में सही संख्या लिखें।', confOther: 'अन्य मान:', confGo: 'पक्का करें और समझाएँ',
    confInvalid: (lo, hi, unit) => `${lo} से ${hi} ${unit} के बीच संख्या डालें। इस रीडिंग की अभी पुष्टि नहीं हुई है।`,
    typedErr: 'कृपया ये प्रविष्टियाँ सुधारें:', typed: 'आपने डाला', confirmed: 'आपने पुष्टि की',
    verify: 'नीचे की हर संख्या अपनी कागज़ी रिपोर्ट से मिलाएँ। केवल शैक्षिक, चिकित्सा सलाह या निदान नहीं।', discMore: 'पूरी चेतावनी', yourImage: 'आपकी रिपोर्ट की इमेज (इसी डिवाइस पर रहती है)',
    sevNone: '', readFrom: 'आपकी रिपोर्ट से इस रूप में पढ़ा गया',
    step: 'चरण 1: अपनी रिपोर्ट जोड़ें',
    tabUp: 'अपलोड या फ़ोटो', tabSample: 'नमूना आज़माएँ', tabManual: 'मान खुद डालें',
    dropBig: 'रिपोर्ट की फ़ोटो या स्क्रीनशॉट चुनने के लिए टैप करें', dropSmall: 'JPG या PNG। या यहाँ खींचकर छोड़ें। यह इसी ब्राउज़र टैब में रहता है।',
    cam: 'कैमरे से फ़ोटो लें',
    sampleNote: 'ये काल्पनिक (SYNTHETIC) रिपोर्ट हैं: मरीज़ काल्पनिक और संख्याएँ गढ़ी हुई हैं, सिर्फ़ टेस्ट के लिए। ये भी असली फ़ोटो की तरह ही OCR से गुज़रती हैं।',
    syn: 'काल्पनिक',
    manualNote: 'जो मान आपके पास हैं वही भरें, बाकी खाली छोड़ें। दिए गए यूनिट इस्तेमाल करें।',
    manualGo: 'मेरे मान समझाएँ',
    sem: 'वैकल्पिक AI बूस्ट: असामान्य टेस्ट नाम पहचानने के लिए एक छोटा ब्राउज़र-भीतर भाषा मॉडल (MiniLM, लगभग 25 MB, एक बार डाउनलोड)। आपकी रिपोर्ट का टेक्स्ट कभी अपलोड नहीं होता।',
    ocrLoad: 'रीडर लोड हो रहा है...', ocrRead: 'आपकी रिपोर्ट पढ़ी जा रही है', analysing: 'विश्लेषण हो रहा है...', semLoad: 'छोटा भाषा मॉडल डाउनलोड हो रहा है (एक बार)...',
    noneFound: 'कोई जाना-पहचाना टेस्ट मान नहीं मिला। साफ़, सीधी फ़ोटो आज़माएँ, नीचे का टेक्स्ट सुधारें, या "मान खुद डालें" इस्तेमाल करें।',
    errOcr: 'यह इमेज पढ़ी नहीं जा सकी। दूसरी फ़ोटो आज़माएँ या मान खुद डालें।',
    resTitle: 'आपके नतीजे', found: (n) => `${n} मान मिले`,
    normal: 'सामान्य सीमा में', watch: 'सीमा पर', out: 'सीमा से बाहर',
    patterns: 'डॉक्टर से बात करने लायक पैटर्न', none: 'मिले मानों से कोई खास पैटर्न नहीं दिखा।',
    nfhs: `संदर्भ: भारत में NFHS-5 (2019-21) के अनुसार 15-49 वर्ष की ${NFHS5_FIGURE} महिलाएँ एनीमिया से पीड़ित थीं। यह आम और इलाज योग्य है, और ठीक से जाँच कराने लायक है।`,
    allValues: 'सभी मान', questions: 'डॉक्टर से पूछने के सवाल', range: 'सामान्य सीमा', yourLab: 'आपकी लैब की सीमा',
    labDiff: (l, o) => `आपकी लैब की छपी सीमा इसे "${l}" दिखाती है, जबकि हमारी सामान्य सीमा "${o}" कहती है। लैब की विधि अलग हो सकती है, इसलिए अपनी लैब की सीमा और डॉक्टर की राय मानें।`,
    ocrText: 'रीडर ने क्या पढ़ा (कोई संख्या गलत हो तो सुधारें, फिर दोबारा विश्लेषण करें)', reanalyse: 'दोबारा विश्लेषण', unread: 'भरोसे से नहीं पढ़ा जा सका (छोड़ दिया):',
    sources: 'सामान्य सीमाओं के स्रोत', print: 'PDF के रूप में सहेजें / प्रिंट करें', clear: 'साफ़ करें और दोबारा शुरू करें',
    disc: 'ReportRani एक शैक्षिक उपकरण है, यह चिकित्सा सलाह या निदान नहीं है। सामान्य सीमाएँ वयस्कों के औसत मान हैं और आपकी लैब अलग सीमाएँ इस्तेमाल कर सकती है। OCR संख्याएँ गलत पढ़ सकता है: हर मान अपनी रिपोर्ट से मिलाएँ। नतीजों के बारे में हमेशा डॉक्टर या योग्य स्वास्थ्यकर्मी से बात करें। बहुत बीमार लगे तो तुरंत इलाज लें।',
    ai: 'Built with Claude Code and Codex; the team reviewed, directed and tested all code. (Claude Code और Codex की मदद से बनाया गया; टीम ने सारा कोड देखा, निर्देशित किया और जाँचा।)',
    low: 'कम', high: 'ज़्यादा', 'borderline-low': 'सीमा पर, कम', 'borderline-high': 'सीमा पर, ज़्यादा', normalS: 'सामान्य',
    mild: 'हल्का', moderate: 'मध्यम', severe: 'गंभीर', sevLbl: 'एनीमिया की गंभीरता (WHO)',
    privDetail: 'OCR इंजन, उसका भाषा डेटा और पूरा विश्लेषण इसी पेज में चलता है। कोई रिपोर्ट इमेज या टेक्स्ट कहीं नहीं भेजा जाता।',
    semFound: (n) => `AI ने ${n} असामान्य टेस्ट नाम पहचाने।`,
    demo: 'नमूना रिपोर्ट पर इसे काम करते देखें',
    demoNote: 'एक टैप। एक काल्पनिक रिपोर्ट (काल्पनिक मरीज़) उसी ऑन-डिवाइस रीडर से पढ़ी जाती है जिससे आपकी फ़ोटो। पहली बार रीडर एक बार डाउनलोड होता है।',
    howTitle: 'AI कैसे काम करता है, और कब रुकता है',
    how1t: 'यह आपके डिवाइस पर पढ़ता है। ', how1: 'Tesseract OCR, एक न्यूरल-नेटवर्क टेक्स्ट रीडर, इसी पेज में चलता है और इमेज को दो अलग तरीकों से दो बार पढ़ता है। कुछ भी अपलोड नहीं होता।',
    how2t: 'यह स्रोत-सहित सीमाओं से मिलाता है। ', how2: 'साफ़, जाँचे जा सकने वाले नियम हर संख्या और उसकी यूनिट को प्रकाशित वयस्क सीमाओं (WHO, ADA, NIH आदि) से मिलाते हैं और ऐसे पैटर्न ढूँढते हैं जिन पर बात करनी चाहिए, जैसे कम हीमोग्लोबिन के साथ कम फ़ेरिटिन।',
    how3t: 'शक होने पर यह रुकता है। ', how3: 'अलग रीडिंग और समर्थित अस्पष्ट यूनिट के लिए आपकी पुष्टि चाहिए। अज्ञात यूनिट, असंभव संख्याएँ या एक से अधिक माप वाली पंक्तियों की व्याख्या नहीं होती; रीडर का टेक्स्ट सुधारें और दोबारा विश्लेषण करें। स्वास्थ्य की व्याख्या तय नियमों से होती है, चैटबॉट से नहीं।',
    jumpQ: 'डॉक्टर से पूछने के सवालों पर जाएँ',
    details: 'विवरण: क्या जाँचा गया और रीडर ने क्या पढ़ा',
    verifyTitle: 'पहले इन मानों को मिलाएँ', verifyHelp: 'नीचे की व्याख्या में इन स्वीकार किए गए मानों का इस्तेमाल हुआ है। व्याख्या पढ़ने से पहले संख्या और यूनिट अपनी रिपोर्ट से मिलाएँ।',
    imageFull: 'इमेज पूरे आकार में खोलें', firstQuestion: 'बात शुरू करने का एक सवाल',
  },
};

const state = { lang: 'en', sex: 'F', pregnant: false, trimester: '', text: '', mode: 'ocr', items: [], conflicts: [], rejected: [], unmatched: [], typedErrors: [], resolved: {}, semNote: '', imageUrl: '', runId: 0 };
const L = () => UI[state.lang];
const tr = (o) => o[state.lang];

function applyChrome() {
  const l = L();
  document.documentElement.lang = state.lang === 'hi' ? 'hi' : 'en';
  $('h1').textContent = l.h1; $('lead').textContent = l.lead;
  $('demoBtn').textContent = l.demo; $('demoNote').textContent = l.demoNote; $('howTitle').textContent = l.howTitle;
  for (const k of ['how1', 'how2', 'how3']) { $(k + 't').textContent = l[k + 't']; $(k).textContent = l[k]; }
  $('privBadge').textContent = l.priv; $('privBadge').title = l.privDetail;
  $('legSex').textContent = l.sex; $('sexF').textContent = l.F; $('sexM').textContent = l.M;
  $('pregLbl').textContent = l.preg;
  $('triLbl').textContent = l.tri; $('triNone').textContent = l.triNone; $('tri1').textContent = l.tri1; $('tri2').textContent = l.tri2; $('tri3').textContent = l.tri3;
  $('triWrap').hidden = !(state.sex === 'F' && state.pregnant);
  buildManualForm();
  $('stepTitle').textContent = l.step;
  $('tabUp').textContent = l.tabUp; $('tabSample').textContent = l.tabSample; $('tabManual').textContent = l.tabManual;
  $('dropBig').textContent = l.dropBig; $('dropSmall').textContent = l.dropSmall; $('camBtn').textContent = l.cam;
  $('sampleNote').textContent = l.sampleNote; $('manualNote').textContent = l.manualNote; $('manualGo').textContent = l.manualGo;
  $('semLbl').textContent = l.sem; $('clearTop').textContent = l.clear;
  $('footDisc').textContent = l.disc; $('footAi').textContent = l.ai;
  $('langEn').classList.toggle('on', state.lang === 'en'); $('langHi').classList.toggle('on', state.lang === 'hi');
  $('langEn').setAttribute('aria-pressed', state.lang === 'en'); $('langHi').setAttribute('aria-pressed', state.lang === 'hi');
  $('pregWrap').hidden = state.sex !== 'F';
  renderSamples();
  if (state.items.length || state.text || state.conflicts.length || state.typedErrors.length) renderResults();
}

function renderSamples() {
  $('samples').innerHTML = SAMPLES.map((s) => `
    <button class="sample" type="button" data-id="${s.id}">
      <img src="${import.meta.env.BASE_URL}samples/thumbs/${s.id}.jpg" alt="" loading="lazy" width="800" height="345" />
      <span class="s"><span class="tag">${L().syn}</span><b>${esc(state.lang === 'hi' ? s.title_hi : s.title)}</b><small>${esc(state.lang === 'hi' ? s.blurb_hi : s.blurb)}</small></span>
    </button>`).join('');
  document.querySelectorAll('.sample').forEach((b) => b.addEventListener('click', () => runSample(b.dataset.id)));
}

function buildManualForm() {
  const form = $('manualForm');
  const old = {};
  form.querySelectorAll('input').forEach((i) => { old[i.dataset.id] = i.value; });
  let html = '';
  let last = '';
  for (const a of ANALYTES) {
    if (a.group !== last) { last = a.group; html += `<div class="grp">${esc(tr(GROUPS[a.group]))}</div>`; }
    html += `<label>${esc(tr(a.name))} (${esc(a.unit)})<input inputmode="decimal" data-id="${a.id}" autocomplete="off" /></label>`;
  }
  form.innerHTML = html;
  form.querySelectorAll('input').forEach((i) => { if (old[i.dataset.id]) i.value = old[i.dataset.id]; });
}

function setStatus(msg, pct) {
  const s = $('status');
  s.hidden = !msg;
  $('statusTxt').textContent = msg || '';
  if (pct != null) { $('fill').style.width = Math.round(pct * 100) + '%'; $('bar').setAttribute('aria-valuenow', Math.round(pct * 100)); }
}

// Every operation owns a run id taken at its very start (before any await, including the sample fetch).
// Clear/manual-entry/a newer operation bump state.runId, and every await point, progress callback, error and
// completion below checks ownership, so a cancelled operation can never repaint, set errors or restore results.
function releaseImage() {
  if (state.imageUrl) URL.revokeObjectURL(state.imageUrl);
  state.imageUrl = '';
}

function startReport() {
  const run = ++state.runId;
  releaseImage();
  Object.assign(state, { text: '', items: [], conflicts: [], rejected: [], unmatched: [], typedErrors: [], resolved: {}, semNote: '' });
  $('results').hidden = true; $('results').innerHTML = '';
  document.querySelector('.err')?.remove();
  setStatus(L().ocrLoad, 0.02);
  return run;
}

async function runOcr(blob, run = startReport()) {
  const mine = () => run === state.runId;
  try {
    if (!mine()) return;
    releaseImage();
    state.imageUrl = URL.createObjectURL(blob);
    setStatus(L().ocrLoad, 0.02);
    const { recognise } = await import('./ocr.js');
    if (!mine()) return;
    const text = await recognise(blob, (m) => {
      if (!mine()) return;
      if (m.status === 'recognizing text') setStatus(L().ocrRead + ' ' + Math.round(m.progress * 100) + '%', 0.1 + m.progress * 0.85);
      else if (m.status) setStatus(L().ocrLoad, 0.05);
    });
    if (!mine()) return;
    state.text = text; state.mode = 'ocr'; state.resolved = {};
    await analyseText(text, run);
  } catch (e) {
    if (!mine()) return;
    console.error(e);
    setStatus('');
    showError(L().errOcr);
  }
}

async function runSample(id) {
  const run = startReport();
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}samples/${id}.png`);
    if (run !== state.runId) return;
    if (!res.ok) throw new Error('Sample image unavailable');
    const blob = await res.blob();
    if (run !== state.runId) return; // cleared or superseded while fetching
    const sample = SAMPLES.find((s) => s.id === id);
    state.sex = sample.sex; syncSex();
    await runOcr(blob, run);
  } catch (e) {
    if (run === state.runId) { console.error(e); setStatus(''); showError(L().errOcr); }
  }
}

async function analyseText(text, run = ++state.runId) {
  if (run !== state.runId) return;
  setStatus(L().analysing, 0.97);
  let matcher, semNote = '';
  if ($('semOn').checked) {
    try {
      const sem = await import('./semantic.js');
      if (run !== state.runId) return;
      setStatus(L().semLoad, 0.5);
      await sem.loadModel();
      if (run !== state.runId) return;
      const built = await sem.buildMatcher(text);
      if (run !== state.runId) return;
      matcher = built.matcher;
      if (built.matchedLines.length) semNote = L().semFound(built.matchedLines.length);
    } catch (e) {
      if (run !== state.runId) return;
      console.error('semantic matcher unavailable', e);
      semNote = 'AI boost unavailable (could not load model); used rule-based reading only.';
    }
  }
  if (run !== state.runId) return;
  state.semNote = semNote;
  const res = parseReport(text, { ...(matcher ? { matcher } : {}), resolved: state.resolved });
  state.items = res.items; state.conflicts = res.conflicts; state.rejected = res.rejected; state.unmatched = res.unmatched; state.typedErrors = [];
  setStatus('');
  renderResults();
}

function showError(msg) {
  let e = document.querySelector('.err');
  if (!e) { e = document.createElement('div'); e.className = 'err'; e.setAttribute('role', 'alert'); $('inputCard').appendChild(e); }
  e.textContent = msg;
}

function gauge(r, value) {
  const { low, high } = r;
  const alertHigh = r.alertHigh ?? high;
  const hiEdge = Math.max(high, alertHigh === high ? high : high);
  const span = (hiEdge - low) || hiEdge || 1;
  let d0 = low > 0 ? Math.max(0, low - span * 0.9) : 0;
  let d1 = hiEdge + span * 0.9;
  if (low === 0) d1 = Math.max(hiEdge * 1.6, value * 1.1);
  if (high >= 400 && low > 0) d1 = Math.max(low * 2.5, value * 1.1);
  const pos = (x) => Math.max(0, Math.min(100, ((x - d0) / (d1 - d0)) * 100));
  const zl = pos(low), zr = pos(Math.min(hiEdge, d1));
  return `<div class="gauge" aria-hidden="true"><div class="zone" style="left:${zl}%;width:${Math.max(2, zr - zl)}%"></div><div class="mk" style="left:${pos(value)}%"></div></div>`;
}

function fmtRange(r, unit) {
  if (r.low === 0) return `< ${r.high} ${unit}`;
  if (r.high >= 400 && r.low > 0 && unit === 'mg/dL') return `≥ ${r.low} ${unit}`;
  return `${r.low} - ${r.high} ${unit}`;
}

function badge(status) {
  const l = L();
  if (status === 'normal') return `<span class="badge normal">${l.normalS}</span>`;
  if (status.startsWith('borderline')) return `<span class="badge bl">${l[status]}</span>`;
  return `<span class="badge out">${l[status]}</span>`;
}

function checkCard() {
  const l = L();
  const found = new Set([...state.items.map((i) => i.id), ...state.conflicts.map((c) => c.id)]);
  const missing = ANALYTES.filter((a) => !found.has(a.id)).map((a) => tr(a.name).replace(/\s*\(.*\)/, ''));
  const rej = state.rejected;
  const li = (x) => `<li>${esc(x)}</li>`;
  return `<div class="chk-card"><b>${l.checked(found.size, ANALYTES.length)}</b> ${l.notFull}
    ${rej.filter((r) => !r.recovered).length ? `<p><b>${l.rejHead}</b></p><ul>${rej.filter((r) => !r.recovered).map((r) => li(`${r.line}: ${r.reason}`)).join('')}</ul>` : ''}
    ${rej.some((r) => r.recovered) ? `<details><summary>${l.recov}</summary><ul>${rej.filter((r) => r.recovered).map((r) => li(`${r.line}: ${r.reason}`)).join('')}</ul></details>` : ''}
    <details><summary>${l.notFound}</summary><p>${esc(missing.join(', ') || '-')}</p></details>
    ${state.unmatched.length ? `<details class="unmatched-lines"><summary>${l.unmatchedHead}</summary><ul>${state.unmatched.map(li).join('')}</ul></details>` : ''}
  </div>`;
}

function conflictCard() {
  const l = L();
  if (!state.conflicts.length) return '';
  return `<div class="card"><div class="conf" role="alert"><h3>${l.confHead}</h3><p>${l.confBody}</p>
    <form id="confForm">${state.conflicts.map((c) => {
      const a = ANALYTES.find((x) => x.id === c.id);
      return `<fieldset><legend><b>${esc(tr(a.name))}</b> (${esc(a.unit)})</legend>${c.candidates.map((k, n) => `<label><input type="radio" name="c-${c.id}" value="${k.value}" ${n === 0 ? '' : ''}/> <b>${+k.value.toFixed(4)}</b> <code>${esc(k.line)}</code></label>`).join('')}
      <label><input type="radio" name="c-${c.id}" value="other" /> ${l.confOther} <input type="text" inputmode="decimal" data-other="${c.id}" aria-label="${esc(tr(a.name))}" /></label></fieldset>`;
    }).join('')}<div class="row"><button class="btn" type="submit">${l.confGo}</button></div></form></div></div>`;
}

function sourceImage(open = false) {
  return state.imageUrl ? `<details class="source-image" ${open ? 'open' : ''}><summary>${L().yourImage}</summary><div class="source-preview" role="region" tabindex="0" aria-label="${esc(L().yourImage)}"><img class="srcimg" src="${state.imageUrl}" alt="${esc(L().yourImage)}" /></div><a class="image-full" href="${state.imageUrl}" target="_blank" rel="noopener noreferrer">${L().imageFull}</a></details>` : '';
}

function verificationCard(rows) {
  const l = L();
  const ironRows = rows.filter((r) => r.a.id === 'hb' || r.a.id === 'ferritin');
  const selected = ironRows.length ? ironRows : rows.slice(0, 2);
  return `<div class="card verify-values"><h2>${l.verifyTitle}</h2><p class="note">${l.verifyHelp}</p>
    <div class="verification-grid"><div>${selected.map((r) => {
      const provenance = state.mode === 'manual' ? l.typed : r.source === 'confirmed by you' ? l.confirmed : `${l.readFrom}: ${r.source}`;
      return `<div class="verify-value"><b>${esc(tr(r.a.name))}</b><span class="check-number">${+r.value.toFixed(4)} ${esc(r.a.unit)}</span><p class="what">${esc(provenance)}</p></div>`;
    }).join('')}</div>${sourceImage(true)}</div></div>`;
}

function renderResults() {
  const l = L();
  const profile = { sex: state.sex, pregnant: state.pregnant, trimester: state.trimester };
  const res = $('results');
  res.hidden = false;
  if (state.typedErrors.length) {
    res.innerHTML = `<div class="card"><div class="err" role="alert"><b>${l.typedErr}</b><ul>${state.typedErrors.map((e) => `<li>${esc(tr(ANALYTES.find((a) => a.id === e.id).name))}: "${esc(e.str)}" (${esc(e.reason)})</li>`).join('')}</ul></div>${checkCard()}</div>`;
    return;
  }
  if (!state.items.length) {
    res.innerHTML = `<div class="card"><div class="disc" role="note">${l.verify}</div>${sourceImage()}</div>${conflictCard()}<div class="card">${state.conflicts.length ? '' : `<div class="err" role="alert">${l.noneFound}</div>`}${checkCard()}${state.mode === 'ocr' ? ocrBox() : ''}</div>`;
    bindOcrBox(); bindConflicts();
    return;
  }
  const hbIssue = state.conflicts.some((c) => c.id === 'hb') ? 'unconfirmed' : state.rejected.some((r) => r.id === 'hb' && !r.recovered) ? 'unreadable' : null;
  const { rows, patterns, questions } = analyse(state.items, profile, { hbIssue });
  const nNormal = rows.filter((r) => r.status === 'normal').length;
  const nWatch = rows.filter((r) => r.status.startsWith('borderline')).length;
  const nOut = rows.length - nNormal - nWatch;
  const usedSources = new Set();
  rows.forEach((r) => r.a.src.forEach((s) => usedSources.add(s)));
  if (patterns.some((p) => p.nfhs)) usedSources.add('nfhs5');

  const groups = Object.keys(GROUPS)
    .map((g) => {
      const rs = rows.filter((r) => r.a.group === g);
      if (!rs.length) return '';
      return `<div class="grp-h">${esc(tr(GROUPS[g]))}</div><div class="rows">${rs.map(rowHtml).join('')}</div>`;
    }).join('');

  // Check accepted values against their source before interpreting a pattern.
  res.innerHTML = `
  <div class="card">
    <h2 id="resTitle" tabindex="-1">${l.resTitle} <small style="font-weight:400;color:var(--mut)">(${l.found(rows.length)})</small></h2>
    <div class="summary"><span class="chip normal">${nNormal} ${l.normal}</span><span class="chip watch">${nWatch} ${l.watch}</span><span class="chip out">${nOut} ${l.out}</span></div>
    <div class="disc" role="note"><b>${l.verify}</b><details><summary>${l.discMore}</summary><p>${l.disc}</p></details></div>
    ${state.semNote ? `<p class="note">${esc(state.semNote)}</p>` : ''}
  </div>
  ${conflictCard()}
  ${verificationCard(rows)}
  <div class="card"><h2>${l.patterns}</h2>
    ${patterns.length ? patterns.map((p, i) => `<div class="pat ${p.level}"><h3>${esc(tr(p.title))}</h3><p>${esc(tr(p.body))}</p>${p.nfhs ? `<p class="src">${l.nfhs}</p>` : ''}</div>${i === 0 && questions.length ? `<div class="first-question"><b>${l.firstQuestion}</b><p>${esc(tr(questions[0]))}</p></div>` : ''}`).join('') : `<p>${l.none}</p><div class="first-question"><b>${l.firstQuestion}</b><p>${esc(tr(questions[0]))}</p></div>`}
    <p class="noprint"><a href="#questions">${l.jumpQ}</a></p>
  </div>
  <div class="card"><h2 id="questions">${l.questions}</h2><ol class="q">${questions.map((q) => `<li>${esc(tr(q))}</li>`).join('')}</ol>
    <div class="row noprint"><button class="btn" id="printBtn" type="button">${l.print}</button><button class="btn ghost" id="clearBtn" type="button">${l.clear}</button></div>
  </div>
  <div class="card"><h2>${l.allValues}</h2>${groups}</div>
  <div class="card"><h2>${l.details}</h2>
    ${checkCard()}
    ${state.mode === 'ocr' ? ocrBox() : ''}
    <details><summary>${l.sources}</summary><ul class="src-list">${[...usedSources].map((s) => `<li><a href="${SOURCES[s].url}" target="_blank" rel="noopener noreferrer">${esc(SOURCES[s].label)}</a></li>`).join('')}</ul></details>
  </div>`;
  bindOcrBox(); bindConflicts();
  $('printBtn').addEventListener('click', () => window.print());
  $('clearBtn').addEventListener('click', clearAll);
  res.scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('resTitle')?.focus?.({ preventScroll: true });
}

function rowHtml(r) {
  const l = L();
  const a = r.a;
  const note = r.status === 'borderline-low' ? a.borderlineLowNote : r.status === 'borderline-high' ? a.borderlineHighNote : null;
  const expl = r.status.includes('low') ? a.lowT : r.status.includes('high') ? a.highT : null;
  const sev = r.severity ? `<p class="what"><b>${l.sevLbl}:</b> ${l[r.severity]}</p>` : '';
  const labn = r.labNote ? `<div class="lab-note">${esc(l.labDiff(l[r.labNote.labStatus] || r.labNote.labStatus, l[r.labNote.ours] || r.labNote.ours))}</div>` : '';
  const same = r.labRange && r.labRange.low != null && r.labRange.high != null && Math.abs(r.labRange.low - r.range.low) < 0.01 && Math.abs(r.labRange.high - r.range.high) < 0.01;
  const labR = r.labRange && !same ? ` &nbsp;|&nbsp; ${l.yourLab}: ${esc(formatLabRange(r.labRange))}` : '';
  return `<div class="rw st-${r.status}">
    <div class="rw-h"><span><b>${esc(tr(a.name))}</b>${badge(r.status)}</span><span class="val">${+r.value.toFixed(4)} <small>${esc(a.unit)}</small></span></div>
    ${gauge(r.range, r.value)}
    <div class="rng"><span>${l.range}: ${esc(fmtRange(r.range, a.unit))}${labR}</span></div>
    <p class="what">${esc(tr(a.what))}</p>
    ${state.mode === 'ocr' && r.source && r.source !== 'confirmed by you' ? `<p class="what">${l.readFrom}: <code>${esc(r.source)}</code></p>` : ''}
    ${expl ? `<p>${esc(tr(expl))}</p>` : ''}${note ? `<p class="what">${esc(tr(note))}</p>` : ''}${sev}${labn}
  </div>`;
}

function ocrBox() {
  const l = L();
  return `<details ${state.items.length ? '' : 'open'}><summary>${l.ocrText}</summary><textarea id="ocrText" spellcheck="false" aria-label="${esc(l.ocrText)}"></textarea><div class="row"><button class="btn ghost" id="reBtn">${l.reanalyse}</button></div></details>`;
}
function bindConflicts() {
  const f = document.getElementById('confForm');
  if (!f) return;
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const resolved = { ...state.resolved };
    for (const c of state.conflicts) {
      const pick = f.querySelector(`input[name="c-${c.id}"]:checked`);
      if (!pick) return alert(L().confBody);
      const v = pick.value === 'other' ? parseStrictNumber(f.querySelector(`input[data-other="${c.id}"]`).value) : parseFloat(pick.value);
      const a = ANALYTES.find((a) => a.id === c.id);
      if (!Number.isFinite(v) || v < a.plaus[0] || v > a.plaus[1]) {
        showError(L().confInvalid(...a.plaus, a.unit));
        return;
      }
      resolved[c.id] = v;
    }
    state.resolved = resolved;
    document.querySelector('.err')?.remove();
    await analyseText(state.text);
  });
}
function bindOcrBox() {
  const ta = $('ocrText');
  if (!ta) return;
  ta.value = state.text;
  $('reBtn').addEventListener('click', async () => { state.text = ta.value; state.resolved = {}; await analyseText(state.text); });
}

function clearAll() {
  state.runId++; // cancels any fetch/OCR/model-load/analysis still in flight
  Object.assign(state, { text: '', mode: 'ocr', items: [], conflicts: [], rejected: [], unmatched: [], typedErrors: [], resolved: {}, semNote: '', sex: 'F', pregnant: false, trimester: '' });
  releaseImage();
  $('results').hidden = true; $('results').innerHTML = '';
  $('file').value = ''; $('cam').value = '';
  $('preg').checked = false; $('tri').value = '';
  document.querySelectorAll('#manualForm input').forEach((i) => { i.value = ''; });
  $('semOn').checked = false;
  syncSex(); setStatus('');
  document.querySelector('.err')?.remove();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function syncSex() {
  $('sexF').classList.toggle('on', state.sex === 'F'); $('sexM').classList.toggle('on', state.sex === 'M');
  $('sexF').setAttribute('aria-pressed', state.sex === 'F'); $('sexM').setAttribute('aria-pressed', state.sex === 'M');
  $('pregWrap').hidden = state.sex !== 'F';
  if (state.sex !== 'F') { state.pregnant = false; $('preg').checked = false; state.trimester = ''; $('tri').value = ''; }
  $('triWrap').hidden = !(state.sex === 'F' && state.pregnant);
}

const TABS = [['tabSample', 'paneSample'], ['tabUp', 'paneUp'], ['tabManual', 'paneManual']];
function showTab(which, focus = false) {
  for (const [t, p] of TABS) {
    const on = t === which;
    $(t).classList.toggle('on', on); $(t).setAttribute('aria-selected', on); $(t).setAttribute('tabindex', on ? '0' : '-1'); $(p).hidden = !on;
  }
  if (focus) $(which).focus?.();
}
// WAI-ARIA tabs pattern: arrow keys / Home / End move between tabs.
function tabKeys(e) {
  const ids = TABS.map(([t]) => t);
  const i = ids.indexOf(e.currentTarget?.id ?? e.target?.id);
  const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ids.length - 1 }[e.key];
  if (i < 0 || next == null) return;
  e.preventDefault();
  showTab(ids[(next + ids.length) % ids.length], true);
}

function init() {
  buildManualForm();
  applyChrome();
  $('langEn').onclick = () => { state.lang = 'en'; applyChrome(); };
  $('langHi').onclick = () => { state.lang = 'hi'; applyChrome(); };
  $('sexF').onclick = () => { state.sex = 'F'; syncSex(); if (state.items.length) renderResults(); };
  $('sexM').onclick = () => { state.sex = 'M'; syncSex(); if (state.items.length) renderResults(); };
  $('preg').onchange = (e) => { state.pregnant = e.target.checked; if (!state.pregnant) { state.trimester = ''; $('tri').value = ''; } $('triWrap').hidden = !(state.sex === 'F' && state.pregnant); if (state.items.length) renderResults(); };
  $('tri').onchange = (e) => { state.trimester = e.target.value; if (state.items.length) renderResults(); };
  $('tabUp').onclick = () => showTab('tabUp'); $('tabSample').onclick = () => showTab('tabSample'); $('tabManual').onclick = () => showTab('tabManual');
  for (const [t] of TABS) $(t).addEventListener('keydown', tabKeys);
  $('demoBtn').onclick = () => {
    showTab('tabSample');
    runSample('sample-iron');
    $('status').scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  };
  const pick = (f) => { if (f && f.type.startsWith('image/')) runOcr(f); else if (f) showError('Please choose an image (JPG or PNG).'); };
  $('file').onchange = (e) => pick(e.target.files[0]);
  $('cam').onchange = (e) => pick(e.target.files[0]);
  $('camBtn').onclick = () => $('cam').click();
  const drop = $('drop');
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); } });
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => pick(e.dataTransfer.files[0]));
  $('manualGo').onclick = (e) => {
    e.preventDefault();
    state.runId++;
    releaseImage(); setStatus('');
    const entries = [...document.querySelectorAll('#manualForm input')].map((i) => ({ id: i.dataset.id, str: i.value }));
    const { items, errors } = manualItems(entries);
    Object.assign(state, { mode: 'manual', text: '', items, conflicts: [], rejected: [], unmatched: [], resolved: {}, typedErrors: errors, semNote: '' });
    renderResults();
  };
  $('manualForm').addEventListener('submit', (e) => e.preventDefault());
  $('clearTop').onclick = clearAll;
}
init();
