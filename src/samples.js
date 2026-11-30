// SYNTHETIC sample reports. Fictional patients and invented numbers; not real people or real lab data.
// Each sample is rendered to a PNG by scripts/make-samples.mjs so the full OCR path can be tried in one click.
export const SAMPLES = [
  {
    id: 'sample-iron', title: 'Sample 1: tired, hair fall (iron pattern)', blurb: 'Anaemia with low iron stores',
    title_hi: 'नमूना 1: थकान, बाल झड़ना (आयरन पैटर्न)', blurb_hi: 'एनीमिया, आयरन भंडार कम',
    patient: 'Asha K. (fictional) | 29 y | Female', sex: 'F', date: '12-Nov-2026',
    sections: [
      ['COMPLETE BLOOD COUNT (CBC)', [
        ['Haemoglobin', '9.6', 'g/dL', '12.0 - 15.0', 'L'],
        ['Total RBC Count', '4.1', 'million/cumm', '3.9 - 5.1', ''],
        ['Haematocrit (PCV)', '31.2', '%', '35.0 - 45.0', 'L'],
        ['MCV', '71.4', 'fL', '80.0 - 100.0', 'L'],
        ['MCH', '21.8', 'pg', '27.0 - 33.0', 'L'],
        ['MCHC', '30.1', 'g/dL', '32.0 - 36.0', 'L'],
        ['RDW-CV', '17.2', '%', '11.5 - 14.5', 'H'],
        ['Total WBC Count', '7400', '/cumm', '4000 - 11000', '', '7.4'],
        ['Platelet Count', '398000', '/cumm', '150000 - 450000', '', '398'],
      ]],
      ['IRON STUDIES', [
        ['Serum Ferritin', '7.0', 'ng/mL', '15 - 150', 'L'],
        ['Serum Iron', '28', 'ug/dL', '40 - 150', 'L'],
        ['TIBC', '438', 'ug/dL', '250 - 450', ''],
        ['Transferrin Saturation', '6.4', '%', '20 - 50', 'L'],
      ]],
      ['VITAMINS', [
        ['Vitamin D, 25-OH', '17.5', 'ng/mL', '30 - 100', 'L'],
        ['Vitamin B12', '412', 'pg/mL', '200 - 900', ''],
      ]],
    ],
  },
  {
    id: 'sample-thyroid', title: 'Sample 2: thyroid and sugar check', blurb: 'Raised TSH, borderline sugar',
    title_hi: 'नमूना 2: थायरॉइड और शुगर जाँच', blurb_hi: 'TSH बढ़ा, शुगर सीमा पर',
    patient: 'Meera S. (fictional) | 36 y | Female', sex: 'F', date: '03-Nov-2026',
    sections: [
      ['THYROID PROFILE', [
        ['TSH (Ultrasensitive)', '8.92', 'mIU/L', '0.40 - 4.00', 'H'],
        ['Free T4', '0.74', 'ng/dL', '0.80 - 1.80', 'L'],
        ['Free T3', '3.1', 'pg/mL', '2.3 - 4.2', ''],
      ]],
      ['DIABETES SCREEN', [
        ['HbA1c (Glycosylated Hemoglobin)', '5.9', '%', '4.0 - 5.6', 'H'],
        ['Fasting Blood Sugar', '104', 'mg/dL', '70 - 99', 'H'],
      ]],
      ['BASIC BLOOD COUNT', [
        ['Haemoglobin', '12.6', 'g/dL', '12.0 - 15.0', ''],
        ['MCV', '88.0', 'fL', '80.0 - 100.0', ''],
        ['Platelet Count', '262000', '/cumm', '150000 - 450000', '', '262'],
      ]],
      ['VITAMINS', [
        ['Vitamin D, 25-OH', '24.1', 'ng/mL', '30 - 100', 'L'],
      ]],
    ],
  },
  {
    id: 'sample-metabolic', title: 'Sample 3: metabolic and B12 (vegetarian)', blurb: 'Lipids, sugar and low B12',
    title_hi: 'नमूना 3: मेटाबॉलिक और B12 (शाकाहारी)', blurb_hi: 'कोलेस्ट्रॉल, शुगर और कम B12',
    patient: 'Kavya R. (fictional) | 42 y | Female', sex: 'F', date: '21-Oct-2026',
    sections: [
      ['LIPID PROFILE', [
        ['Total Cholesterol', '226', 'mg/dL', '< 200', 'H'],
        ['LDL Cholesterol', '142', 'mg/dL', '< 130', 'H'],
        ['HDL Cholesterol', '38', 'mg/dL', '> 50', 'L'],
        ['Triglycerides', '212', 'mg/dL', '< 150', 'H'],
      ]],
      ['DIABETES SCREEN', [
        ['HbA1c', '6.1', '%', '4.0 - 5.6', 'H'],
        ['Fasting Blood Sugar', '112', 'mg/dL', '70 - 99', 'H'],
      ]],
      ['VITAMINS', [
        ['Vitamin B12', '176', 'pg/mL', '200 - 900', 'L'],
        ['Vitamin D, 25-OH', '33.0', 'ng/mL', '30 - 100', ''],
      ]],
      ['BLOOD COUNT', [
        ['Haemoglobin', '11.4', 'g/dL', '12.0 - 15.0', 'L'],
        ['MCV', '102.5', 'fL', '80.0 - 100.0', 'H'],
        ['RDW-CV', '14.1', '%', '11.5 - 14.5', ''],
      ]],
    ],
  },
];

export function sampleText(s) {
  const out = [s.patient];
  for (const [title, rows] of s.sections) {
    out.push(title);
    for (const [n, v, u, r, fl] of rows) out.push(`${n}  ${v} ${fl}  ${u}  ${r}`);
  }
  return out.join('\n');
}
