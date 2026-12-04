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
