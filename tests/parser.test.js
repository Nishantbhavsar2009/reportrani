import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReport, matchAnalyte } from '../src/parser.js';
import { analyse, anaemiaSeverity } from '../src/analyze.js';
import { SAMPLES, sampleText } from '../src/samples.js';

const F = { sex: 'F', pregnant: false };
const get = (res, id) => res.items.find((i) => i.id === id);

test('every sample value parses back exactly', () => {
  for (const s of SAMPLES) {
    const res = parseReport(sampleText(s));
    const expected = s.sections.flatMap(([, rows]) => rows);
    assert.equal(res.items.length, expected.length, s.id + ' parsed count; unreadable=' + JSON.stringify(res.unreadable) + ' got=' + res.items.map((i) => i.id));
  }
});

test('hemoglobin vs HbA1c vs MCH are not confused', () => {
  const r = parseReport('Hemoglobin  10.2 g/dL  12.0 - 15.0\nGlycosylated Hemoglobin  6.8 %\nMean Corpuscular Hemoglobin  22.1 pg\nMean Corpuscular Hemoglobin Concentration  31.0 g/dL');
  assert.equal(get(r, 'hb').value, 10.2);
  assert.equal(get(r, 'hba1c').value, 6.8);
  assert.equal(get(r, 'mch').value, 22.1);
  assert.equal(get(r, 'mchc').value, 31.0);
});

test('unit conversions', () => {
  const r = parseReport('Haemoglobin  98 g/L\nVitamin D 25-OH  40 nmol/L\nGlucose Fasting  5.6 mmol/L\nPlatelet Count  2.5 lakh/cumm\nTotal WBC  7500 /cumm');
  assert.equal(get(r, 'hb').value, 9.8);
  assert.ok(Math.abs(get(r, 'vitd').value - 16.026) < 0.1);
  assert.ok(Math.abs(get(r, 'fbs').value - 100.9) < 0.5);
  assert.equal(get(r, 'plt').value, 250);
  assert.equal(get(r, 'wbc').value, 7.5);
});

test('vitamin D line does not read 25 as the value', () => {
  const r = parseReport('Vitamin D (25-OH)  14.2 ng/mL  30 - 100');
  assert.equal(get(r, 'vitd').value, 14.2);
  assert.deepEqual(get(r, 'vitd').labRange, { low: 30, high: 100 });
});

test('ignores ratio / non-HDL / garbage lines', () => {
  const r = parseReport('Chol/HDL Ratio  4.2\nNon-HDL Cholesterol  150\nHello world 12');
  assert.equal(r.items.length, 0);
});

test('implausible values are reported unreadable, not used', () => {
  const r = parseReport('Haemoglobin  4000 g/dL');
  assert.equal(r.items.length, 0);
  assert.equal(r.unreadable.length, 1);
});

test('iron-deficiency anaemia pattern is detected on sample 1', () => {
  const a = analyse(parseReport(sampleText(SAMPLES[0])).items, F);
  assert.ok(a.patterns.some((p) => p.id === 'iron-anaemia'));
  assert.ok(a.patterns.some((p) => p.id === 'vitd'));
  assert.equal(a.rows.find((r) => r.id === 'hb').severity, 'moderate');
});

test('thyroid + sugar patterns on sample 2; no anaemia flag', () => {
  const a = analyse(parseReport(sampleText(SAMPLES[1])).items, F);
  const ids = a.patterns.map((p) => p.id);
  assert.ok(ids.includes('thyroid-high'));
  assert.ok(ids.includes('sugar'));
  assert.ok(!ids.some((i) => i.includes('anaemia')));
});

test('sample 3: macrocytic anaemia, b12, lipids, sugar', () => {
  const ids = analyse(parseReport(sampleText(SAMPLES[2])).items, F).patterns.map((p) => p.id);
  for (const x of ['macrocytic', 'b12', 'lipids', 'sugar']) assert.ok(ids.includes(x), x);
});

test('sex-specific ranges: Hb 12.5 normal for female, low for male', () => {
  const items = parseReport('Haemoglobin 12.5 g/dL').items;
  assert.equal(analyse(items, F).rows[0].status, 'normal');
  assert.equal(analyse(items, { sex: 'M' }).rows[0].status, 'low');
  assert.equal(analyse(parseReport('HDL Cholesterol 45 mg/dL').items, F).rows[0].status, 'low');
  assert.equal(analyse(parseReport('HDL Cholesterol 45 mg/dL').items, { sex: 'M' }).rows[0].status, 'normal');
});

test('pregnancy cut-off for Hb is 11.0', () => {
  const items = parseReport('Haemoglobin 11.4 g/dL').items;
  assert.equal(analyse(items, { sex: 'F', pregnant: true }).rows[0].status, 'normal');
  assert.equal(analyse(items, F).rows[0].status, 'low');
});

test('WHO severity bands', () => {
  assert.equal(anaemiaSeverity(11.5, F), 'mild');
  assert.equal(anaemiaSeverity(9.0, F), 'moderate');
  assert.equal(anaemiaSeverity(7.5, F), 'severe');
  assert.equal(anaemiaSeverity(12.0, F), null);
});

test('borderline bands: ferritin 22 borderline-low, vit D 24 borderline-low, HbA1c 5.9 borderline-high', () => {
  const r = (t) => analyse(parseReport(t).items, F).rows[0].status;
  assert.equal(r('Ferritin 22 ng/mL'), 'borderline-low');
  assert.equal(r('Ferritin 9 ng/mL'), 'low');
  assert.equal(r('Vitamin D 24 ng/mL'), 'borderline-low');
  assert.equal(r('HbA1c 5.9 %'), 'borderline-high');
  assert.equal(r('HbA1c 6.7 %'), 'high');
});

test('matchAnalyte only matches near line start', () => {
  assert.equal(matchAnalyte('Note: the patient was advised ferritin testing'), null);
});

test('iron alias does not swallow unrelated lines; glycated Hb is HbA1c', () => {
  const r = parseReport('Iron Stores Protein 9 ng/mL\nIron Binding Capacity 300\nGlycated Hb  6.2 %\nSerum Iron  28 ug/dL');
  assert.deepEqual(r.items.map((i) => i.id + ':' + i.value).sort(), ['hba1c:6.2', 'iron:28', 'tibc:300']);
});
