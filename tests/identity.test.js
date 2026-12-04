import test from 'node:test';
import assert from 'node:assert/strict';
import { matchAnalyte, parseReport } from '../src/parser.js';

test('transferrin saturation requires an explicit iron identity', () => {
  for (const name of ['Transferrin Saturation', 'Iron Saturation', 'TSAT', 'tsat']) {
    const line = `${name} 24 %`;
    assert.equal(matchAnalyte(line)?.a.id, 'tsat', name);
    assert.deepEqual(parseReport(line).items.map(({ id, value }) => ({ id, value })),
      [{ id: 'tsat', value: 24 }], name);
  }
});

test('unsupported near-neighbor names never become transferrin saturation', () => {
  for (const name of ['Oxygen Saturation', 'O2 Saturation', 'SpO2', 'SaO2', 'O2 Sat', 'Oxygen TSAT',
    'Saturation', '% Saturation', 'Serum Saturation', 'Creatinine', 'TSATx']) {
    const line = `${name} 98 %`;
    assert.equal(matchAnalyte(line), null, line);
    assert.equal(parseReport(line).items.length, 0, line);
  }
});

// REVIEW5 F1: the alias "fasting glucose" sits inside "Non-fasting glucose"; the negation must not be discarded.
test('non-fasting and random glucose are refused, never matched as fasting glucose', () => {
  for (const line of ['Non-fasting glucose 130 mg/dL', 'Non fasting blood sugar 130 mg/dL', 'Random blood sugar 130 mg/dL',
    'Glucose 130 mg/dL', 'Post prandial blood sugar 180 mg/dL']) {
    const m = matchAnalyte(line);
    assert.ok(m?.refuse && m.a === null, line);
    const r = parseReport(line);
    assert.deepEqual(r.items, [], line);
    assert.equal(r.rejected.length, 1, line);
    assert.equal(r.rejected[0].id, null, line);
    assert.match(r.rejected[0].reason, /not stated to be a fasting test/, line);
  }
  assert.deepEqual(parseReport('Fasting glucose 130 mg/dL').items.map(({ id, value }) => [id, value]), [['fbs', 130]]);
});

// REVIEW5 F2: "Active Vitamin B12" contains the total-B12 alias; holotranscobalamin contains "cobalamin".
test('active B12 / holotranscobalamin is refused, never matched as total B12', () => {
  for (const line of ['Active Vitamin B12 100 pmol/L', 'Holotranscobalamin 100 pmol/L', 'HoloTC 60 pmol/L', 'Active B12 40 pmol/L']) {
    const m = matchAnalyte(line);
    assert.ok(m?.refuse && m.a === null, line);
    const r = parseReport(line);
    assert.deepEqual(r.items, [], line);
    assert.match(r.rejected[0]?.reason || '', /active vitamin B12/, line);
  }
  assert.deepEqual(parseReport('Vitamin B12 100 pmol/L').items.map(({ id, value }) => [id, value]), [['b12', 135.5]]);
});

// 4 Dec pass: every ReportRani range is for BLOOD (serum, plasma or whole blood). The same test name measured in
// urine, CSF or another body fluid is a different test (e.g. "CSF Glucose Fasting 60 mg/dL" was read as a fasting
// blood glucose, "Urine ferritin 10 ng/mL" as low iron stores). Such lines must be refused visibly, never interpreted.
const SPECIMENS = ['Urine', 'Urinary', 'CSF', 'Cerebrospinal fluid', 'Pleural fluid', 'Ascitic fluid', 'Peritoneal fluid',
  'Synovial fluid', 'Body fluid', 'Stool'];
const BLOOD_LINES = [['Glucose Fasting', '60 mg/dL'], ['Fasting glucose', '60 mg/dL'], ['Ferritin', '10 ng/mL'],
  ['Haemoglobin', '9.6 g/dL'], ['RBC Count', '4.1 million/cumm'], ['Iron', '28 ug/dL']];

test('urine, CSF and body-fluid results are refused, never matched as the blood test', () => {
  let n = 0;
  for (const specimen of SPECIMENS) {
    for (const [name, value] of BLOOD_LINES) {
      for (const line of [`${specimen} ${name} ${value}`, `${name} (${specimen}) ${value}`, `${name}, ${specimen} ${value}`]) {
        const m = matchAnalyte(line);
        assert.ok(m?.refuse && m.a === null, `must refuse: ${line}`);
        const r = parseReport(line);
        assert.deepEqual(r.items, [], line);
        assert.deepEqual(r.conflicts, [], line);
        assert.equal(r.rejected.length, 1, line);
        assert.equal(r.rejected[0].id, null, line);
        assert.match(r.rejected[0].reason, /not a blood sample/, line);
        n++;
      }
    }
  }
  assert.equal(n, SPECIMENS.length * BLOOD_LINES.length * 3);
});

test('a refused body-fluid line does not disturb the blood reading of the same test', () => {
  const r = parseReport('Serum Ferritin 40 ng/mL\nUrine ferritin 10 ng/mL\nFasting blood sugar 92 mg/dL\nCSF glucose fasting 60 mg/dL');
  assert.deepEqual(r.items.map(({ id, value }) => [id, value]), [['ferritin', 40], ['fbs', 92]]);
  assert.deepEqual(r.conflicts, []);
  assert.deepEqual(r.rejected.map((x) => [x.id, x.recovered]), [[null, false], [null, false]]);
});

test('blood specimen words and look-alike units are still interpreted (controls)', () => {
  for (const [line, id, value] of [['Serum Ferritin 7.0 ng/mL', 'ferritin', 7], ['Fasting Blood Sugar (Plasma) 130 mg/dL', 'fbs', 130],
    ['Plasma Glucose Fasting 92 mg/dL', 'fbs', 92], ['Blood Haemoglobin 12.4 g/dL', 'hb', 12.4], ['MCV 71.4 fL', 'mcv', 71.4],
    ['Haematocrit (PCV) 31.2 %', 'hct', 31.2], ['Glucose Fasting (Fluoride) 92 mg/dL', 'fbs', 92]]) {
    assert.deepEqual(parseReport(line).items.map((i) => [i.id, i.value]), [[id, value]], line);
  }
});

// ECC review HIGH 1-3: Hindi specimen words, abbreviated/OCR-mangled urine markers, and specimen given on an
// earlier line (Specimen:/Sample type: line or a urine/CSF section heading) must also be refused.
const ids = (text) => parseReport(text).items.map((i) => [i.id, i.value]);
const fluidRefusals = (text) => parseReport(text).rejected.filter((r) => r.id === null && /not a blood sample/.test(r.reason)).length;

test('Hindi specimen words are refused (no \\b on Devanagari)', () => {
  for (const line of ['मूत्र Glucose Fasting 140 mg/dL', 'Glucose Fasting (मूत्र) 140 mg/dL', 'पेशाब Fasting glucose 140 mg/dL',
    'मल Haemoglobin 9.6 g/dL', 'थूक Ferritin 7 ng/mL', 'वीर्य Ferritin 7 ng/mL', 'मस्तिष्कमेरु द्रव Glucose Fasting 60 mg/dL',
    'द्रव Glucose Fasting 60 mg/dL']) {
    assert.deepEqual(ids(line), [], line);
    assert.equal(fluidRefusals(line), 1, line);
  }
  // Devanagari words that merely contain these letters are not specimens.
  assert.deepEqual(ids('मलेरिया\nHaemoglobin 12.4 g/dL'), [['hb', 12.4]]);
});

test('abbreviated and OCR-mangled urine markers are refused', () => {
  for (const line of ['U-Glucose Fasting 92 mg/dL', 'U. Glucose Fasting 92 mg/dL', 'U Sugar Fasting 92 mg/dL', 'Ur. Glucose Fasting 140 mg/dL',
    'Urlne Ferritin 7 ng/mL', 'Ur1ne Glucose Fasting 140 mg/dL', 'Urin Ferritin 7 ng/mL', 'Urinalysis Glucose Fasting 140 mg/dL']) {
    assert.deepEqual(ids(line), [], line);
    assert.equal(fluidRefusals(line), 1, line);
  }
});

test('urea, uric acid and urobilinogen do not trigger the body-fluid rule', () => {
  for (const text of ['Urea 25 mg/dL\nHaemoglobin 12.4 g/dL', 'Uric Acid 5.1 mg/dL\nHaemoglobin 12.4 g/dL',
    'Urobilinogen 1 mg/dL\nHaemoglobin 12.4 g/dL', 'Blood Urea Nitrogen 12 mg/dL\nFasting glucose 92 mg/dL']) {
    assert.equal(fluidRefusals(text), 0, text);
    assert.equal(parseReport(text).items.length, 1, text);
  }
});

test('a Specimen / Sample type line scopes the following lines', () => {
  for (const text of ['Specimen: Urine\nFasting Glucose 140 mg/dL', 'Sample type: CSF\nGlucose Fasting 60 mg/dL',
    'Sample: Pleural fluid\nFerritin 7 ng/mL', 'Specimen - Urine (spot)\nGlucose Fasting 140 mg/dL', 'नमूना: मूत्र\nGlucose Fasting 140 mg/dL']) {
    assert.deepEqual(ids(text), [], text);
    assert.equal(fluidRefusals(text), 1, text);
  }
  // A later blood specimen line ends the scope.
  assert.deepEqual(ids('Specimen: Urine\nGlucose Fasting 140 mg/dL\nSpecimen: Serum\nFerritin 7 ng/mL'), [['ferritin', 7]]);
  assert.deepEqual(ids('Specimen: Blood (EDTA)\nHaemoglobin 9.6 g/dL'), [['hb', 9.6]]);
});

test('a urine / CSF section heading scopes the following lines until a blood section heading', () => {
  for (const text of ['URINE EXAMINATION\nGlucose Fasting 140 mg/dL', 'URINE ROUTINE\nTEST NAME  RESULT  UNIT\nGlucose Fasting 140 mg/dL',
    'CSF ANALYSIS\nGlucose Fasting 60 mg/dL', 'Body Fluid Analysis\nFerritin 7 ng/mL']) {
    assert.deepEqual(ids(text), [], text);
    assert.equal(fluidRefusals(text), 1, text);
  }
  // Mirror: a urine section followed by blood sections; the blood values are still read.
  const report = 'URINE ROUTINE\nGlucose Fasting 140 mg/dL\nCOMPLETE BLOOD COUNT (CBC)\nHaemoglobin 9.6 g/dL\nIRON STUDIES\nSerum Ferritin 7.0 ng/mL\nBIOCHEMISTRY\nFasting Blood Sugar 92 mg/dL';
  assert.deepEqual(ids(report), [['hb', 9.6], ['ferritin', 7], ['fbs', 92]]);
  assert.equal(fluidRefusals(report), 1);
  // Blood first, urine after: only the urine line is refused.
  assert.deepEqual(ids('COMPLETE BLOOD COUNT\nHaemoglobin 9.6 g/dL\nURINE ROUTINE\nGlucose Fasting 140 mg/dL'), [['hb', 9.6]]);
});

test('blank lines do not end a body-fluid scope; a new OCR pass does', () => {
  // OCR output has blank lines inside tables, so a blank line must not silently turn urine rows back into blood rows.
  assert.deepEqual(ids('URINE EXAMINATION\n\nGlucose Fasting 140 mg/dL\n\n\nFerritin 7 ng/mL'), []);
  assert.deepEqual(ids('Specimen: Urine\n\nGlucose Fasting 140 mg/dL'), []);
  // Each OCR pass reads the page from the top again, so the scope restarts.
  assert.deepEqual(ids('URINE EXAMINATION\nGlucose Fasting 140 mg/dL\n=== second reading ===\nHaemoglobin 9.6 g/dL'), [['hb', 9.6]]);
});

test('a sentence mentioning urine or fluid is not a section heading', () => {
  assert.deepEqual(ids('Please bring an early morning urine sample at your next visit\nHaemoglobin 9.6 g/dL'), [['hb', 9.6]]);
  assert.deepEqual(ids('Drink plenty of fluid and rest before the next blood test\nSerum Ferritin 7.0 ng/mL'), [['ferritin', 7]]);
});
